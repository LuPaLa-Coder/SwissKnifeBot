'use strict';

const QR_SIZE = '300x300';

module.exports = {
    command: '/qr',
    icon: '📱',
    description: 'Genera QR code',
    usage: '/qr <testo>',
    handler: async (bot, msg, args) => {
        const url = `https://api.qrserver.com/v1/create-qr-code/?size=${QR_SIZE}&data=${encodeURIComponent(args)}`;
        await bot.sendPhoto(msg.chat.id, url, { caption: `📱 QR code per: ${args}` });
    },
};
