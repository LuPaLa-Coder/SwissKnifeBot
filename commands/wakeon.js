const { exec, spawn } = require('child_process');
const util = require('util');
const os = require('os');
const fs = require('fs');
const execAsync = util.promisify(exec);

function spawnSafe(cmd, args) {
    return new Promise((resolve, reject) => {
        const proc = spawn(cmd, args, { stdio: 'ignore' });
        proc.on('error', reject);
        proc.on('exit', () => { proc._exited = true; });
        setTimeout(() => resolve(proc), 200);
    });
}

function startPolling(keepAliveProcess, ms = 30000) {
    keepAliveProcess.value = setInterval(async () => {
        try { await execAsync('echo keepalive'); } catch {}
    }, ms);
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
        const isWsl = os.release().toLowerCase().includes('wsl') || os.release().toLowerCase().includes('microsoft');
        const powercfg = '/mnt/c/Windows/System32/powercfg.exe';

        if (isWsl && fs.existsSync(powercfg)) {
            try {
                const origStandby = (await execAsync(`"${powercfg}" /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE`)).stdout;
                const origHibernate = (await execAsync(`"${powercfg}" /query SCHEME_CURRENT SUB_SLEEP HYBRIDSLEEP`)).stdout;
                powercfgBackup.value = { standby: origStandby, hibernate: origHibernate };
                await execAsync(`"${powercfg}" /change standby-timeout-ac 0`);
                await execAsync(`"${powercfg}" /change hibernate-timeout-ac 0`);
                startPolling(keepAliveProcess, 45000);
                await bot.sendMessage(msg.chat.id, '✅ PC mantenuto attivo (WSL → powercfg)');
            } catch {
                startPolling(keepAliveProcess);
                await bot.sendMessage(msg.chat.id, '✅ PC mantenuto attivo (polling)');
            }
        } else {
            try {
                const proc = await spawnSafe('caffeinate', ['-i', '-d', '-m']);
                proc.on('exit', () => { keepAliveProcess.value = null; });
                keepAliveProcess.value = proc;
                await bot.sendMessage(msg.chat.id, '✅ PC mantenuto attivo (caffeinate)');
            } catch {
                try {
                    const proc = await spawnSafe('systemd-inhibit', [
                        '--what=sleep', '--why=Copilot bot keepalive',
                        'sleep', '365d'
                    ]);
                    proc.on('exit', () => { keepAliveProcess.value = null; });
                    keepAliveProcess.value = proc;
                    await bot.sendMessage(msg.chat.id, '✅ PC mantenuto attivo (systemd-inhibit)');
                } catch {
                    startPolling(keepAliveProcess);
                    await bot.sendMessage(msg.chat.id, '✅ PC mantenuto attivo (polling)');
                }
            }
        }
    }
};
