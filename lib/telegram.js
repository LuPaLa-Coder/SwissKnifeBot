'use strict';

const TELEGRAM_MAX_LENGTH = 4096;
const CHUNK_DELAY_MS = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Neutralizza i caratteri speciali del Markdown di Telegram nei testi non scritti da noi. */
const escapeMarkdown = (text) => String(text).replace(/[_*`[]/g, '\\$&');

/**
 * Invia un testo dividendolo in blocchi entro il limite di Telegram.
 * @param {import('node-telegram-bot-api')} bot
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

module.exports = { escapeMarkdown, sendLongMessage, TELEGRAM_MAX_LENGTH };
