'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { startFakeBot } = require('./fakeBot');

const { receive, push, telegram } = startFakeBot();

test('un estraneo con "_" nello username riceve le info di accesso', async () => {
    const [reply] = await receive('ciao', { chatId: 99, from: { username: 'mario_rossi' } });
    assert.match(reply, /Accesso non configurato/);
    assert.match(reply, /@mario_rossi/);
});

test('un errore di invio verso un estraneo non ferma il bot', async () => {
    telegram.blocked = true;
    await receive('ciao', { chatId: 99 });
    telegram.blocked = false;
    assert.equal((await receive('/start')).length, 1);
});

test('un errore di invio verso la chat autorizzata non ferma il bot', async () => {
    telegram.blocked = true;
    await receive('/start');
    telegram.blocked = false;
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

test('/qr invia la foto con la didascalia', async () => {
    assert.deepEqual(await receive('/qr ciao'), ['📱 QR code per: ciao']);
    const photo = telegram.sent.at(-1);
    assert.equal(photo.method, 'sendPhoto');
    assert.match(photo.photo, /^https:.*data=ciao$/);
});

test('un comando lento non blocca i messaggi successivi', async () => {
    process.env.CMD_ENABLED = 'true';
    const before = telegram.sent.length;
    push('/cmd sleep 0.4; echo lento');
    push('/start');
    await new Promise((resolve) => setTimeout(resolve, 900));
    const replies = telegram.sent.slice(before).map((m) => m.text);
    assert.equal(replies.length, 2);
    assert.match(replies[0], /SwissKnifeBot attivo/);
    assert.equal(replies[1], 'lento');
});

test('il bot chiede a Telegram solo i messaggi', () => {
    assert.deepEqual(JSON.parse(telegram.polls[0].allowed_updates), ['message']);
});
