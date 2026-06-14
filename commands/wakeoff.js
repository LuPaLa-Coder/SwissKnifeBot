const { exec } = require('child_process');
const util = require('util');
const fs = require('fs');
const execAsync = util.promisify(exec);

module.exports = {
    command: '/wakeoff',
    icon: '⏹️',
    description: 'Disattiva wakeon',
    handler: async (bot, msg, args, { keepAliveProcess, powercfgBackup }) => {
        if (!keepAliveProcess.value) {
            await bot.sendMessage(msg.chat.id, '⚠️ Mantenimento PC non attivo');
            return;
        }
        if (typeof keepAliveProcess.value.kill === 'function') {
            keepAliveProcess.value.kill('SIGTERM');
        } else {
            clearInterval(keepAliveProcess.value);
        }
        keepAliveProcess.value = null;
        const powercfg = '/mnt/c/Windows/System32/powercfg.exe';
        if (fs.existsSync(powercfg) && powercfgBackup.value.standby) {
            try { await execAsync(`"${powercfg}" /change standby-timeout-ac 30`); } catch {}
            try { await execAsync(`"${powercfg}" /change hibernate-timeout-ac 0`); } catch {}
            powercfgBackup.value = {};
        }
        await bot.sendMessage(msg.chat.id, '✅ Mantenimento PC disattivato');
    }
};
