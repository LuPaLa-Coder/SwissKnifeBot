module.exports = {
    command: '/define',
    icon: '📖',
    description: 'Definizione inglese',
    handler: async (bot, msg, args) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /define <parola>');
            return;
        }
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(args)}`);
            if (!res.ok) {
                await bot.sendMessage(msg.chat.id, `❌ Parola "${args}" non trovata`);
                return;
            }
            const data = await res.json();
            const meanings = data[0].meanings.slice(0, 3).map(m =>
                `• *${m.partOfSpeech}*: ${m.definitions[0].definition}`
            ).join('\n');
            await bot.sendMessage(msg.chat.id, `📖 **${data[0].word}**\n${meanings}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
