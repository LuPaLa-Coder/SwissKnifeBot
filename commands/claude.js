'use strict';

const os = require('node:os');
const { getClaudeStatus } = require('../services/claudeUtils');
const { escapeMarkdown } = require('../lib/telegram');

const MAX_CHILDREN_SHOWN = 10;

function formatClaudeStatus(status) {
    if (!status.running) {
        return '🤖 **Claude Code** ⚫\n\n📊 **Stato:** Non in esecuzione';
    }

    const pids = status.pids.map((p) => `\`${p}\``).join(', ');
    const children = status.children.length
        ? status.children.slice(0, MAX_CHILDREN_SHOWN).map(escapeMarkdown).join(', ')
        : 'nessuno';

    return [
        `🤖 **Claude Code** ${status.working ? '🔴' : '🟡'}`,
        '',
        `📊 **Stato:** ${status.working ? 'Sta lavorando' : 'Aperto ma in idle'}`,
        `🆔 **PID:** ${pids}`,
        `⚡ **CPU:** ${status.cpu}%`,
        `👶 **Processi figli:** ${children}`,
    ].join('\n');
}

module.exports = {
    command: '/claude',
    icon: '🤖',
    description: 'Stato Claude Code',
    typing: true,
    handler: async (bot, msg) => {
        const uptimeHours = Math.floor(os.uptime() / 3600);
        const botMemoryMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

        const info = [
            formatClaudeStatus(getClaudeStatus()),
            '',
            `⏱️ Sistema attivo da: ${uptimeHours}h`,
            `🧠 Memoria bot: ${botMemoryMb} MB`,
        ].join('\n');

        await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
    },
};
