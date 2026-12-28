'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const define = require('../commands/define');
const weather = require('../commands/weather');

const msg = { chat: { id: 1 } };

async function replyTo(command, args, response) {
    const original = globalThis.fetch;
    globalThis.fetch = async () => response;
    const sent = [];
    try {
        await command.handler({ sendMessage: async (id, text) => sent.push(text) }, msg, args);
    } finally {
        globalThis.fetch = original;
    }
    return sent[0];
}

test('/define distingue la parola inesistente da un guasto del servizio', async () => {
    assert.match(await replyTo(define, 'xyz', new Response('', { status: 404 })), /non trovata/);
    await assert.rejects(replyTo(define, 'casa', new Response('', { status: 503 })), /503/);
});

test('/weather neutralizza il Markdown nel nome della città', async () => {
    assert.match(await replyTo(weather, 'San_Remo', new Response('Sereno')), /San\\_Remo/);
});
