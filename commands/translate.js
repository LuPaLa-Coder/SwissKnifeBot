'use strict';

const { fetchJson } = require('../lib/http');

module.exports = {
    command: '/translate',
    icon: '🔤',
    description: 'Traduci IT → EN',
    usage: '/translate <testo>',
    typing: true,
    handler: async (bot, msg, args) => {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(args)}&langpair=it|en`;
        const data = await fetchJson(url);
        const translated = data.responseData?.translatedText || 'N/D';
        await bot.sendMessage(msg.chat.id, `🔤 **Traduzione (IT → EN)**\n\`${translated.replaceAll('`', "'")}\``, { parse_mode: 'Markdown' });
    },
};
