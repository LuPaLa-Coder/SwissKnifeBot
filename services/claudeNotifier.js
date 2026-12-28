'use strict';

const http = require('node:http');
const path = require('node:path');

const DEFAULT_PORT = 8787;
const HOST = '127.0.0.1';
const MAX_BODY_BYTES = 64 * 1024;

// Gli hook di Claude Code (UserPromptSubmit / Stop / Notification) fanno POST su questo
// endpoint locale: l'evento è esatto, niente euristiche sulla CPU.
// Per non inondare la chat, i lavori più brevi di MIN_WORK_SECONDS restano silenziosi:
// "inizio" parte solo se Claude sta ancora lavorando dopo la soglia, "fine" solo se era partito.
const MIN_WORK_MS = (Number.parseInt(process.env.CLAUDE_NOTIFY_MIN_SECONDS, 10) || 60) * 1000;

// Per sessione: { timer, announced, startedAt, project }
const sessions = new Map();

let bot = null;
let chatId = null;
let server = null;

// silent=true: il messaggio arriva senza suono né vibrazione (disable_notification di Telegram).
function notify(text, { silent = false } = {}) {
    if (!bot || !chatId) return;
    bot.sendMessage(chatId, text, { disable_notification: silent }).catch((error) => {
        console.error('[claudeNotifier] Invio messaggio fallito:', error.message);
    });
}

const formatDuration = (ms) => {
    const total = Math.round(ms / 1000);
    return total >= 60 ? `${Math.floor(total / 60)}m ${total % 60}s` : `${total}s`;
};

function onStart(key, project) {
    const previous = sessions.get(key);
    if (previous) clearTimeout(previous.timer);

    const session = { announced: false, startedAt: Date.now(), project };
    session.timer = setTimeout(() => {
        session.announced = true;
        notify(`🔴 Claude Code sta lavorando${project}`, { silent: true });
    }, MIN_WORK_MS);
    sessions.set(key, session);
}

function onStop(key, project) {
    const session = sessions.get(key);
    if (!session) return;
    clearTimeout(session.timer);
    sessions.delete(key);
    if (session.announced) {
        notify(`🟡 Claude Code ha finito${project} (${formatDuration(Date.now() - session.startedAt)})`);
    }
}

function handleEvent(event, payload) {
    const cwd = payload.cwd;
    const project = cwd ? ` (${path.basename(cwd)})` : '';
    const key = payload.session_id || cwd || 'default';
    console.log(`[claudeNotifier] ${event}${project}`);

    switch (event) {
        case 'start':
            onStart(key, project);
            return true;
        case 'stop':
            onStop(key, project);
            return true;
        case 'attention':
            // Solo le richieste di permesso: l'avviso "idle" dopo 60s di inattività è solo rumore.
            if (payload.notification_type === 'permission_prompt') {
                notify(`🟠 Claude Code attende un tuo permesso${project}`);
            }
            return true;
        default:
            return false;
    }
}

function handleRequest(req, res) {
    if (req.method !== 'POST') {
        res.writeHead(405).end();
        return;
    }
    let body = '';
    req.on('data', (chunk) => {
        body += chunk;
        if (body.length > MAX_BODY_BYTES) req.destroy();
    });
    req.on('end', () => {
        let payload;
        try {
            payload = JSON.parse(body);
        } catch {
            res.writeHead(400).end();
            return;
        }
        const event = new URL(req.url, 'http://localhost').searchParams.get('event');
        res.writeHead(handleEvent(event, payload) ? 204 : 400).end();
    });
}

function start(telegramBot, targetChatId) {
    if (server) return;
    bot = telegramBot;
    chatId = targetChatId;
    const port = Number.parseInt(process.env.CLAUDE_HOOK_PORT, 10) || DEFAULT_PORT;
    server = http.createServer(handleRequest);
    server.on('error', (error) => {
        console.error('[claudeNotifier] Server hook non avviato:', error.message);
        server = null;
    });
    server.listen(port, HOST, () => {
        console.log(`[claudeNotifier] In ascolto sugli hook di Claude su http://${HOST}:${port}`);
    });
}

function stop() {
    if (server) {
        server.close();
        server = null;
    }
    sessions.forEach((session) => clearTimeout(session.timer));
    sessions.clear();
    bot = null;
    chatId = null;
    console.log('[claudeNotifier] Monitoraggio fermato.');
}

module.exports = { start, stop };
