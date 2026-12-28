'use strict';

const { getOpencodeStatus } = require('../services/claudeUtils');
const { escapeMarkdown } = require('../lib/telegram');

const MAX_CHILDREN_SHOWN = 10;

function formatOpencodeStatus(status) {
    if (!status.running) {
        return '🧑‍💻 **OpenCode** ⚫\n\n📊 **Stato:** Non in esecuzione';
    }

    const pids = status.pids.map((p) => `\`${p}\``).join(', ');
    const children = status.children.length
        ? status.children.slice(0, MAX_CHILDREN_SHOWN).map(escapeMarkdown).join(', ')
        : 'nessuno';

    return [
        `🧑‍💻 **OpenCode** ${status.working ? '🔴' : '🟡'}`,
        '',
        `📊 **Stato:** ${status.working ? 'Sta lavorando' : 'Aperto ma in idle'}`,
        `🆔 **PID:** ${pids}`,
        `⚡ **CPU:** ${status.cpu}%`,
        `👶 **Processi figli:** ${children}`,
    ].join('\n');
}

module.exports = {
    command: '/opencode',
    icon: '🧑‍💻',
    description: 'Stato OpenCode',
    typing: true,
    handler: async (bot, msg) => {
        await bot.sendMessage(msg.chat.id, formatOpencodeStatus(getOpencodeStatus()), {
            parse_mode: 'Markdown',
        });
    },
};
