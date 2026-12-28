'use strict';

const { escapeMarkdown } = require('../lib/telegram');

const fullName = (from) => [from.first_name, from.last_name].filter(Boolean).join(' ') || 'N/D';

module.exports = {
    command: '/info',
    icon: '📋',
    description: 'Le tue info Telegram',
    handler: async (bot, msg) => {
        const { from, chat } = msg;
        const info = [
            '📋 **Le tue info Telegram**',
            '',
            '👤 **User**',
            `🆔 ID: \`${from.id}\``,
            `📝 Username: ${from.username ? '@' + escapeMarkdown(from.username) : 'Nessuno'}`,
            `🧑 Nome: ${escapeMarkdown(fullName(from))}`,
            `🌐 Lingua: ${from.language_code || 'N/D'}`,
            '',
            '💬 **Chat**',
            `🆔 Chat ID: \`${chat.id}\``,
            `📌 Tipo: ${chat.type}`,
            `📛 Titolo: ${escapeMarkdown(chat.title || 'N/D')}`,
        ].join('\n');

        await bot.sendMessage(chat.id, info, { parse_mode: 'Markdown' });
    },
};
