'use strict';

const { promisify } = require('node:util');
const { exec } = require('node:child_process');
const fs = require('node:fs');
const stayAwake = require('../services/stayAwake');

const execAsync = promisify(exec);

const POWERCFG_PATH = '/mnt/c/Windows/System32/powercfg.exe';
const DEFAULT_STANDBY_MINUTES = 30;

/** Estrae i minuti di timeout AC dall'output di `powercfg /query` (indice in secondi, esadecimale). */
function parseAcTimeoutMinutes(queryOutput) {
    const match = /Current AC Power Setting Index:\s*0x([0-9a-f]+)/i.exec(queryOutput || '');
    if (!match) return null;
    const seconds = Number.parseInt(match[1], 16);
    return Number.isFinite(seconds) ? Math.round(seconds / 60) : null;
}

function stopKeepAlive(keepAliveProcess) {
    const handle = keepAliveProcess.value;
    if (typeof handle?.kill === 'function') {
        handle.kill('SIGTERM');
    } else {
        clearInterval(handle);
    }
    keepAliveProcess.value = null;
}

async function restorePowercfg(powercfgBackup) {
    if (!fs.existsSync(POWERCFG_PATH) || !powercfgBackup.value.standby) return;

    const standbyMinutes = parseAcTimeoutMinutes(powercfgBackup.value.standby) ?? DEFAULT_STANDBY_MINUTES;
    const hibernateMinutes = parseAcTimeoutMinutes(powercfgBackup.value.hibernate) ?? 0;

    await execAsync(`"${POWERCFG_PATH}" /change standby-timeout-ac ${standbyMinutes}`).catch(() => {});
    await execAsync(`"${POWERCFG_PATH}" /change hibernate-timeout-ac ${hibernateMinutes}`).catch(() => {});
    powercfgBackup.value = {};
}

module.exports = {
    command: '/wakeoff',
    icon: '⏹️',
    description: 'Disattiva wakeon',
    handler: async (bot, msg, args, { keepAliveProcess, powercfgBackup }) => {
        if (!keepAliveProcess.value) {
            const message = stayAwake.isActive()
                ? 'ℹ️ Nessun /wakeon manuale attivo — il PC è tenuto sveglio automaticamente perché Claude sta lavorando'
                : '⚠️ Mantenimento PC non attivo';
            await bot.sendMessage(msg.chat.id, message);
            return;
        }

        stopKeepAlive(keepAliveProcess);
        await restorePowercfg(powercfgBackup);

        await bot.sendMessage(msg.chat.id, '✅ Mantenimento PC disattivato');
    },
};
