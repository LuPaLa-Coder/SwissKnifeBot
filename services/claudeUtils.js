'use strict';

const { execFileSync } = require('node:child_process');

// Il CLI di Claude Code ha un "rumore di fondo" (UI/spinner) di circa il 5% di CPU anche
// da fermo (misurato: 0.50s di CPU-time cumulato durante 10s di inattività reale), quindi
// la soglia deve stare ben sopra quel rumore per non scambiarlo per lavoro attivo.
const CPU_THRESHOLD_PERCENT = 20.0;

/** Esegue un comando e ne restituisce lo stdout ripulito; stringa vuota su qualunque errore. */
function run(file, args) {
    try {
        return execFileSync(file, args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
        return '';
    }
}

const toPids = (out) =>
    out
        ? out.split('\n').map((p) => Number.parseInt(p, 10)).filter((p) => !Number.isNaN(p))
        : [];

// `pgrep -x claude` esclude sistematicamente gli antenati del processo chiamante (bug noto
// di pgrep su macOS): se il bot viene lanciato come comando figlio da dentro una sessione
// Claude Code, quella sessione — proprio quella da monitorare — risulta invisibile. `ps`
// non ha questa esclusione, quindi filtriamo a mano sul nome del comando.
function parsePidsByCommand(out, command) {
    if (!out) return [];
    return out
        .split('\n')
        .map((line) => {
            const match = line.trim().match(/^(\d+)\s+(\S+)(?:\s+(.*))?$/);
            if (!match) return null;
            const [, pid, comm, args = ''] = match;
            const executable = args.split(/\s+/, 1)[0] || '';
            const commandName = (value) => value.split('/').pop();
            return { pid, commandNames: [commandName(comm), commandName(executable)] };
        })
        .filter((entry) => entry && entry.commandNames.includes(command))
        .map((entry) => Number.parseInt(entry.pid, 10))
        .filter((p) => !Number.isNaN(p));
}

function getPidsByCommand(command) {
    return parsePidsByCommand(run('ps', ['-axo', 'pid=,comm=,args=']), command);
}

function getClaudePids() {
    return getPidsByCommand('claude');
}

function getOpencodePids() {
    return getPidsByCommand('opencode');
}

const getChildPids = (pid) => toPids(run('pgrep', ['-P', String(pid)]));

/** %cpu istantaneo (media dalla nascita del processo, solo a scopo informativo/display). */
function getCpuUsage(pid) {
    return Number.parseFloat(run('ps', ['-p', String(pid), '-o', '%cpu='])) || 0;
}

function getChildProcessNames(pid) {
    const children = getChildPids(pid);
    if (children.length === 0) return [];
    const out = run('ps', ['-p', children.join(','), '-o', 'comm=']);
    return out ? out.split('\n').map((s) => s.trim()).filter(Boolean) : [];
}

/** Converte il formato tempo CPU di `ps -o time=` ([[dd-]hh:]mm:ss[.ss]) in secondi. */
function parseCpuTimeSeconds(timeStr) {
    if (!timeStr) return 0;
    const [dayPart, rest] = timeStr.includes('-') ? timeStr.split('-') : [null, timeStr];
    const parts = rest.split(':').map(Number.parseFloat);
    let seconds = 0;
    if (parts.length === 3) {
        seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
    } else if (parts.length === 2) {
        seconds = parts[0] * 60 + parts[1];
    } else {
        seconds = parts[0] || 0;
    }
    if (dayPart) seconds += Number.parseInt(dayPart, 10) * 86_400;
    return Number.isFinite(seconds) ? seconds : 0;
}

/** Parsa `ps -axo pid=,ppid=,time=` in una mappa pid -> { ppid, cpuSeconds }. */
function parseProcessTable(out) {
    const table = new Map();
    for (const line of (out || '').split('\n')) {
        const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\S+)$/);
        if (m) table.set(Number(m[1]), { ppid: Number(m[2]), cpuSeconds: parseCpuTimeSeconds(m[3]) });
    }
    return table;
}

/** Tempo CPU cumulato del processo e di tutti i suoi discendenti (build, test, tool lanciati dalla CLI). */
function treeCpuSeconds(table, rootPid) {
    const children = new Map();
    for (const [pid, { ppid }] of table) {
        if (!children.has(ppid)) children.set(ppid, []);
        children.get(ppid).push(pid);
    }
    let total = 0;
    const stack = [rootPid];
    const seen = new Set();
    while (stack.length) {
        const pid = stack.pop();
        if (seen.has(pid)) continue;
        seen.add(pid);
        total += table.get(pid)?.cpuSeconds ?? 0;
        stack.push(...(children.get(pid) || []));
    }
    return { total, count: seen.size };
}

function getTreeCpu(pid) {
    return treeCpuSeconds(parseProcessTable(run('ps', ['-axo', 'pid=,ppid=,time='])), pid);
}

// Tempo CPU cumulato campionato ad ogni chiamata, per pid: serve a calcolare il consumo
// nella finestra trascorsa dall'ultimo campione (il %cpu di `ps` è una media da sempre
// attiva e non torna mai giù, quindi è inutilizzabile per rilevare l'idle).
const cpuTimeSamples = new Map();

/** Rimuove i campioni dei pid non più in esecuzione, per non far crescere la mappa all'infinito. */
function pruneCpuTimeSamples(activePids) {
    const active = new Set(activePids);
    for (const pid of cpuTimeSamples.keys()) {
        if (!active.has(pid)) cpuTimeSamples.delete(pid);
    }
}

function isActivelyWorking(pid) {
    const now = Date.now();
    const { total: cpuSeconds, count } = getTreeCpu(pid);
    const previous = cpuTimeSamples.get(pid);
    cpuTimeSamples.set(pid, { cpuSeconds, count, timestamp: now });

    if (!previous) return false;
    // Un discendente è terminato (CPU cumulata scesa): un tool ha appena finito di lavorare.
    if (cpuSeconds < previous.cpuSeconds || count < previous.count) return true;

    const elapsedSeconds = (now - previous.timestamp) / 1000;
    if (elapsedSeconds <= 0) return false;

    const cpuPercent = ((cpuSeconds - previous.cpuSeconds) / elapsedSeconds) * 100;
    return cpuPercent > CPU_THRESHOLD_PERCENT;
}

function getStatus(pidsProvider, otherPidsProvider) {
    const pids = pidsProvider();
    pruneCpuTimeSamples([...pids, ...otherPidsProvider()]);

    if (pids.length === 0) {
        return { running: false, working: false, pids: [], cpu: 0, children: [] };
    }

    const cpu = pids.reduce((sum, pid) => sum + getCpuUsage(pid), 0);
    const children = pids.flatMap(getChildProcessNames);
    const working = pids.some(isActivelyWorking);

    return {
        running: true,
        working,
        pids,
        cpu: Number(cpu.toFixed(1)),
        children: [...new Set(children)],
    };
}

function getClaudeStatus() {
    return getStatus(getClaudePids, getOpencodePids);
}

function getOpencodeStatus() {
    return getStatus(getOpencodePids, getClaudePids);
}

module.exports = {
    getClaudeStatus,
    getClaudePids,
    getOpencodeStatus,
    getOpencodePids,
    parsePidsByCommand,
    parseProcessTable,
    treeCpuSeconds,
    getCpuUsage,
    isActivelyWorking,
    pruneCpuTimeSamples,
};
