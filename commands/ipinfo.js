'use strict';

const { fetchJson } = require('../lib/http');
const { escapeMarkdown } = require('../lib/telegram');

module.exports = {
    command: '/ipinfo',
    icon: '🌐',
    description: 'Mostra IP pubblico e posizione',
    typing: true,
    handler: async (bot, msg) => {
        const data = await fetchJson('https://ipinfo.io/json');
        const info = `
🌐 **IP Pubblico:** ${data.ip}
📍 **Posizione:** ${escapeMarkdown(`${data.city}, ${data.region}, ${data.country}`)}
🏢 **ISP:** ${escapeMarkdown(data.org || 'N/D')}
🗺️ **Coordinate:** ${data.loc || 'N/D'}
        `.trim();
        await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
    },
};
