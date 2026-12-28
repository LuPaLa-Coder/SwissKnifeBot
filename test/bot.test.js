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

test('un errore di rete verso la chat autorizzata non ferma il bot', async () => {
    telegram.offline = true;
    await receive('/start');
    telegram.offline = false;
    assert.equal((await receive('/start')).length, 1);
});

test('/info accetta caratteri speciali del Markdown in nome e username', async () => {
    const [reply] = await receive('/info', { from: { username: 'mario_rossi', first_name: 'M*rio [x' } });
    assert.match(reply, /Le tue info Telegram/);
});

test('i comandi accettano il suffisso @bot e l\'a capo prima degli argomenti', async () => {
    assert.match((await receive('/help@MioBot'))[0], /Comandi disponibili/);
    process.env.CMD_ENABLED = 'true';
    assert.deepEqual(await receive('/cmd\necho ciao'), ['ciao']);
});

test('/cmd è spento se non viene abilitato in modo esplicito', async () => {
    process.env.CMD_ENABLED = '';
    assert.match((await receive('/cmd echo ciao'))[0], /disabilitato/);
});

test('/cmd non funziona nei gruppi', async () => {
    process.env.CMD_ENABLED = 'true';
    const replies = await receive('/cmd echo ciao', { type: 'supergroup' });
    assert.equal(replies.length, 1);
    assert.match(replies[0], /solo in una chat privata/);
});
