module.exports = {
    command: '/translate',
    icon: '🔤',
    description: 'Traduci IT → EN',
    handler: async (bot, msg, args) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /translate <testo>');
            return;
        }
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(args)}&langpair=it|en`);
            const data = await res.json();
            const translated = data.responseData?.translatedText || 'N/D';
            await bot.sendMessage(msg.chat.id, `🔤 **Traduzione (IT → EN)**\n\`${translated}\``, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
