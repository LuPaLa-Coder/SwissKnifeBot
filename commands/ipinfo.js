module.exports = {
    command: '/ipinfo',
    icon: '🌐',
    description: 'Mostra IP pubblico e posizione',
    handler: async (bot, msg) => {
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const res = await fetch('https://ipinfo.io/json');
            const data = await res.json();
            const info = `
🌐 **IP Pubblico:** ${data.ip}
📍 **Posizione:** ${data.city}, ${data.region}, ${data.country}
🏢 **ISP:** ${data.org || 'N/D'}
🗺️ **Coordinate:** ${data.loc || 'N/D'}
            `.trim();
            await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
