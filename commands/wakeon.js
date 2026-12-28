'use strict';

const { promisify } = require('node:util');
const { exec, spawn } = require('node:child_process');
const os = require('node:os');
const fs = require('node:fs');

const execAsync = promisify(exec);

const POWERCFG_PATH = '/mnt/c/Windows/System32/powercfg.exe';
const POLL_INTERVAL_MS = 30_000;
const WSL_POLL_INTERVAL_MS = 45_000;
const SPAWN_SETTLE_MS = 200;

const isWsl = () => /wsl|microsoft/i.test(os.release());

/** Avvia un processo e lo restituisce dopo un breve assestamento, rigettando su errore immediato. */
function spawnSafe(cmd, args) {
    return new Promise((resolve, reject) => {
        const proc = spawn(cmd, args, { stdio: 'ignore' });
        proc.on('error', reject);
        setTimeout(() => resolve(proc), SPAWN_SETTLE_MS);
    });
}

function startPolling(keepAliveProcess, intervalMs = POLL_INTERVAL_MS) {
    keepAliveProcess.value = setInterval(() => {
        execAsync('echo keepalive').catch(() => {});
    }, intervalMs);
}

const liveProcs = new Set();
// Qualunque uscita del bot termina i processi keepalive, così non restano orfani.
process.on('exit', () => {
    for (const p of liveProcs) {
        try { p.kill('SIGKILL'); } catch { /* già terminato */ }
    }
});

async function keepAliveViaProcess(cmd, args, keepAliveProcess) {
    const proc = await spawnSafe(cmd, args);
    liveProcs.add(proc);
    proc.on('exit', () => {
        liveProcs.delete(proc);
        if (keepAliveProcess.value === proc) keepAliveProcess.value = null;
    });
    keepAliveProcess.value = proc;
}

async function enableWsl(keepAliveProcess, powercfgBackup) {
    try {
        const [standby, hibernate] = await Promise.all([
            execAsync(`"${POWERCFG_PATH}" /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE`),
            execAsync(`"${POWERCFG_PATH}" /query SCHEME_CURRENT SUB_SLEEP HYBRIDSLEEP`),
        ]);
        powercfgBackup.value = { standby: standby.stdout, hibernate: hibernate.stdout };
        await execAsync(`"${POWERCFG_PATH}" /change standby-timeout-ac 0`);
        await execAsync(`"${POWERCFG_PATH}" /change hibernate-timeout-ac 0`);
        startPolling(keepAliveProcess, WSL_POLL_INTERVAL_MS);
        return '✅ PC mantenuto attivo (WSL → powercfg)';
    } catch {
        startPolling(keepAliveProcess);
        return '✅ PC mantenuto attivo (polling)';
    }
}

async function enableGeneric(keepAliveProcess) {
    try {
        await keepAliveViaProcess('caffeinate', ['-i', '-d', '-m', '-w', String(process.pid)], keepAliveProcess);
        return '✅ PC mantenuto attivo (caffeinate)';
    } catch {
        // caffeinate non disponibile
    }
    try {
        await keepAliveViaProcess(
            'systemd-inhibit',
            ['--what=sleep', '--why=Copilot bot keepalive', 'sleep', '365d'],
            keepAliveProcess,
        );
        return '✅ PC mantenuto attivo (systemd-inhibit)';
    } catch {
        startPolling(keepAliveProcess);
        return '✅ PC mantenuto attivo (polling)';
    }
}

module.exports = {
    command: '/wakeon',
    icon: '⏰',
    description: 'Previene sospensione PC',
    handler: async (bot, msg, args, { keepAliveProcess, powercfgBackup }) => {
        if (keepAliveProcess.value) {
            await bot.sendMessage(msg.chat.id, '⚠️ Mantenimento PC già attivo');
            return;
        }

        const useWsl = isWsl() && fs.existsSync(POWERCFG_PATH);
        const message = useWsl
            ? await enableWsl(keepAliveProcess, powercfgBackup)
            : await enableGeneric(keepAliveProcess);

        await bot.sendMessage(msg.chat.id, message);
    },
};
