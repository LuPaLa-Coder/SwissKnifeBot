const os = require('os');
const { getClaudeStatus } = require('../services/claudeUtils');

module.exports = {
    command: '/claude',
    icon: '🤖',
    description: 'Stato Claude Code',
    handler: async (bot, msg) => {
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const status = getClaudeStatus();
            const uptime = Math.floor(os.uptime() / 3600);
            const memUsage = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

            if (status.running) {
                const pidsLine = status.pids.map(p => `\`${p}\``).join(', ');
                const childrenLine = status.children.length > 0
                    ? status.children.slice(0, 10).join(', ')
                    : 'nessuno';
                const statusIcon = status.working ? '🔴' : '🟡';
                const statusText = status.working ? 'Sta lavorando' : 'Aperto ma in idle';

                const info = `
🤖 **Claude Code** ${statusIcon}

📊 **Stato:** ${statusText}
🆔 **PID:** ${pidsLine}
⚡ **CPU:** ${status.cpu}%
👶 **Processi figli:** ${childrenLine}

⏱️ Sistema attivo da: ${uptime}h
🧠 Memoria bot: ${memUsage} MB
                `.trim();
                await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
            } else {
                const info = `
🤖 **Claude Code** ⚫

📊 **Stato:** Non in esecuzione

⏱️ Sistema attivo da: ${uptime}h
🧠 Memoria bot: ${memUsage} MB
                `.trim();
                await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
            }
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
