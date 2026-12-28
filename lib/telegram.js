'use strict';

const { isPollConflict, isTransientError } = require('node-telegram-bot-api');

const TELEGRAM_MAX_LENGTH = 4096;
const CHUNK_DELAY_MS = 100;
const RETRY_DELAY_MS = 5_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Neutralizza i caratteri speciali del Markdown di Telegram nei testi non scritti da noi. */
const escapeMarkdown = (text) => String(text).replace(/[_*`[]/g, '\\$&');

/**
 * Metodi di invio usati dai comandi, sopra l'API di Telegram.
 * @param {import('node-telegram-bot-api').Api} api
 */
const createSender = (api) => ({
    sendMessage: (chatId, text, options) => api.sendMessage({ chat_id: chatId, text, ...options }),
    sendPhoto: (chatId, photo, options) => api.sendPhoto({ chat_id: chatId, photo, ...options }),
    sendChatAction: (chatId, action) => api.sendChatAction({ chat_id: chatId, action }),
});

/**
 * Riceve i messaggi finché il bot non viene fermato. La libreria riprende da sola dopo un
 * errore di rete, ma non se la rete manca all'avvio: in quel caso si riprova qui.
 * Gli errori definitivi, come un token non valido, arrivano al chiamante.
 */
async function listen(bot, { retryDelayMs = RETRY_DELAY_MS } = {}) {
    const onError = (error) => console.error('Polling error:', error.message);
    for (;;) {
        try {
            await bot.startPolling(undefined, { allowedUpdates: ['message'], onError });
            return;
        } catch (error) {
            if (!isTransientError(error) && !isPollConflict(error)) throw error;
            onError(error);
            await sleep(retryDelayMs);
        }
    }
}

/**
 * Invia un testo dividendolo in blocchi entro il limite di Telegram.
 * @param {ReturnType<typeof createSender>} bot
 * @param {number|string} chatId
 * @param {string} text
 * @param {object} [options] opzioni passate a bot.sendMessage
 */
async function sendLongMessage(bot, chatId, text, options) {
    for (let offset = 0; offset < text.length; offset += TELEGRAM_MAX_LENGTH) {
        await bot.sendMessage(chatId, text.slice(offset, offset + TELEGRAM_MAX_LENGTH), options);
        if (offset + TELEGRAM_MAX_LENGTH < text.length) {
            await sleep(CHUNK_DELAY_MS);
        }
    }
}

module.exports = { createSender, escapeMarkdown, listen, sendLongMessage, TELEGRAM_MAX_LENGTH };
