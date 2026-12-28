'use strict';

const { fetchText } = require('../lib/http');
const { escapeMarkdown } = require('../lib/telegram');

module.exports = {
    command: '/shorten',
    icon: '🔗',
    description: 'Accorcia URL',
    usage: '/shorten <url>',
    typing: true,
    handler: async (bot, msg, args) => {
        const short = await fetchText(`https://is.gd/api.php?format=simple&url=${encodeURIComponent(args)}`);
        await bot.sendMessage(msg.chat.id, `🔗 **URL abbreviato:**\n${escapeMarkdown(short)}`, { parse_mode: 'Markdown' });
    },
};
