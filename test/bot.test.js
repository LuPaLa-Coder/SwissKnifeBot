'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startFakeBot } = require('./fakeBot');

const { receive, telegram } = startFakeBot();

test('un estraneo con "_" nello username riceve le info di accesso', async () => {
    const [reply] = await receive('ciao', { chatId: 99, from: { username: 'mario_rossi' } });
    assert.match(reply, /Accesso non configurato/);
    assert.match(reply, /@mario_rossi/);
});

test('un errore di invio verso un estraneo non ferma il bot', async () => {
    telegram.offline = true;
    await receive('ciao', { chatId: 99 });
    telegram.offline = false;
    assert.equal((await receive('/start')).length, 1);
});
