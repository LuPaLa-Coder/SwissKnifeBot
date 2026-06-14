module.exports = {
    command: '/weather',
    icon: '🌤️',
    description: 'Meteo',
    handler: async (bot, msg, args) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /weather <città>');
            return;
        }
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const res = await fetch(`https://wttr.in/${encodeURIComponent(args)}?format=%C+%t+💧%h+🌬️%w`);
            const text = await res.text();
            await bot.sendMessage(msg.chat.id, `🌤️ **Meteo ${args}**\n${text}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
