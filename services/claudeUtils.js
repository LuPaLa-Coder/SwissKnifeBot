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
function getClaudePids() {
    const out = run('ps', ['-axo', 'pid=,comm=']);
    if (!out) return [];
    return out
        .split('\n')
        .map((line) => {
            const trimmed = line.trim();
            const spaceIdx = trimmed.indexOf(' ');
            if (spaceIdx === -1) return null;
            return { pid: trimmed.slice(0, spaceIdx), comm: trimmed.slice(spaceIdx + 1).trim() };
        })
        .filter((entry) => entry && entry.comm === 'claude')
        .map((entry) => Number.parseInt(entry.pid, 10))
        .filter((p) => !Number.isNaN(p));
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

function getCpuTimeSeconds(pid) {
    return parseCpuTimeSeconds(run('ps', ['-p', String(pid), '-o', 'time=']));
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
    const cpuSeconds = getCpuTimeSeconds(pid);
    const previous = cpuTimeSamples.get(pid);
    cpuTimeSamples.set(pid, { cpuSeconds, timestamp: now });

    if (!previous) return false;

    const elapsedSeconds = (now - previous.timestamp) / 1000;
    if (elapsedSeconds <= 0) return false;

    const cpuPercent = ((cpuSeconds - previous.cpuSeconds) / elapsedSeconds) * 100;
    return cpuPercent > CPU_THRESHOLD_PERCENT;
}

function getClaudeStatus() {
    const pids = getClaudePids();
    pruneCpuTimeSamples(pids);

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

module.exports = {
    getClaudeStatus,
    getClaudePids,
    getCpuUsage,
    isActivelyWorking,
    pruneCpuTimeSamples,
};
