'use strict';

const { fetchText } = require('../lib/http');
const { escapeMarkdown } = require('../lib/telegram');

module.exports = {
    command: '/weather',
    icon: '🌤️',
    description: 'Meteo',
    usage: '/weather <città>',
    typing: true,
    handler: async (bot, msg, args) => {
        const url = `https://wttr.in/${encodeURIComponent(args)}?format=%C+%t+💧%h+🌬️%w`;
        const text = await fetchText(url);
        await bot.sendMessage(msg.chat.id, `🌤️ **Meteo ${escapeMarkdown(args)}**\n${escapeMarkdown(text)}`, { parse_mode: 'Markdown' });
    },
};
