'use strict';

module.exports = {
    command: '/start',
    icon: '👤',
    description: 'Messaggio di benvenuto',
    handler: async (bot, msg) => {
        await bot.sendMessage(msg.chat.id, '🤖 SwissKnifeBot attivo! Usa /help per i comandi.');
    },
};
