module.exports = {
    command: '/start',
    handler: async (bot, msg) => {
        await bot.sendMessage(msg.chat.id, '🤖 SwissKnifeBot attivo! Usa /help per i comandi.');
    }
};
