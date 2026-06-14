module.exports = {
    command: '/shorten',
    icon: '🔗',
    description: 'Accorcia URL',
    handler: async (bot, msg, args) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /shorten <url>');
            return;
        }
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const res = await fetch(`https://is.gd/api.php?format=simple&url=${encodeURIComponent(args)}`);
            const short = await res.text();
            await bot.sendMessage(msg.chat.id, `🔗 **URL abbreviato:**\n${short}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
