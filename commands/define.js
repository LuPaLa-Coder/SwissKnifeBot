'use strict';

const { fetchJson } = require('../lib/http');
const { escapeMarkdown } = require('../lib/telegram');

const MAX_MEANINGS = 3;

module.exports = {
    command: '/define',
    icon: '📖',
    description: 'Definizione inglese',
    usage: '/define <parola>',
    typing: true,
    handler: async (bot, msg, args) => {
        const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(args)}`;

        let entries;
        try {
            entries = await fetchJson(url);
        } catch (error) {
            // L'API risponde 404 quando la parola non esiste.
            if (error.status !== 404) throw error;
            await bot.sendMessage(msg.chat.id, `❌ Parola "${args}" non trovata`);
            return;
        }

        const [entry] = entries;
        const meanings = entry.meanings
            .slice(0, MAX_MEANINGS)
            .map((m) => `• *${m.partOfSpeech}*: ${escapeMarkdown(m.definitions[0].definition)}`)
            .join('\n');

        await bot.sendMessage(msg.chat.id, `📖 **${escapeMarkdown(entry.word)}**\n${meanings}`, { parse_mode: 'Markdown' });
    },
};
