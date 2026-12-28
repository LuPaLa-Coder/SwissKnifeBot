'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { NetworkError, TelegramApiError } = require('node-telegram-bot-api');
const { listen } = require('../lib/telegram');

test('se all\'avvio manca la rete il bot riprova', async () => {
    let attempts = 0;
    const bot = {
        async startPolling() {
            attempts += 1;
            if (attempts < 3) throw new NetworkError('rete assente');
        },
    };
    await listen(bot, { retryDelayMs: 1 });
    assert.equal(attempts, 3);
});

test('con un token non valido il bot si ferma con l\'errore', async () => {
    const bot = { startPolling: async () => { throw new TelegramApiError(401, 'Unauthorized'); } };
    await assert.rejects(listen(bot, { retryDelayMs: 1 }), /Unauthorized/);
});
