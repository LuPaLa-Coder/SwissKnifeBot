'use strict';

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
            `📝 Username: ${from.username ? '@' + from.username : 'Nessuno'}`,
            `🧑 Nome: ${fullName(from)}`,
            `🌐 Lingua: ${from.language_code || 'N/D'}`,
            '',
            '💬 **Chat**',
            `🆔 Chat ID: \`${chat.id}\``,
            `📌 Tipo: ${chat.type}`,
            `📛 Titolo: ${chat.title || 'N/D'}`,
        ].join('\n');

        await bot.sendMessage(chat.id, info, { parse_mode: 'Markdown' });
    },
};
