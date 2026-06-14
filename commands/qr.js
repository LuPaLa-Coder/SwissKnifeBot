module.exports = {
    command: '/qr',
    icon: '📱',
    description: 'Genera QR code',
    handler: async (bot, msg, args) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /qr <testo>');
            return;
        }
        const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(args)}`;
        await bot.sendPhoto(msg.chat.id, url, { caption: `📱 QR code per: ${args}` });
    }
};
