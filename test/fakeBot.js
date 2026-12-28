'use strict';

const Module = require('node:module');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const inert = { start() {}, stop() {}, isActive: () => false };
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));

/** Come Telegram: un delimitatore Markdown aperto e non chiuso fa rifiutare il messaggio. */
function isValidMarkdown(text) {
    const plain = text.replace(/\\[_*`[]/g, '').replace(/`[^`]*`/g, '');
    return ['_', '*', '`'].every((mark) => (plain.split(mark).length - 1) % 2 === 0);
}

/** Avvia bot.js con la vera libreria Telegram: di finto c'è solo la rete. */
function startFakeBot(env = {}) {
    Object.assign(process.env, {
        TELEGRAM_BOT_TOKEN: '1:finto', ALLOWED_CHAT_ID: '1', COPILOT_ENABLED: 'false', CMD_ENABLED: '', ...env,
    });
    const telegram = { blocked: false, sent: [], polls: [] };
    const updates = [];
    let wakePoll = () => {};

    const ok = (result) => Response.json({ ok: true, result });
    const fail = (code, description) =>
        Response.json({ ok: false, error_code: code, description }, { status: code });

    globalThis.fetch = async (url, { body, signal } = {}) => {
        const method = String(url).split('/').pop();
        const params = Object.fromEntries(new URLSearchParams(body));
        if (method === 'getMe') return ok({ id: 1, is_bot: true, first_name: 'Bot', username: 'MioBot' });
        if (method === 'getUpdates') {
            telegram.polls.push(params);
            if (!updates.length) {
                await new Promise((resolve, reject) => {
                    wakePoll = resolve;
                    signal?.addEventListener('abort', () => reject(signal.reason));
                });
            }
            return ok(updates.splice(0));
        }
        if (telegram.blocked) return fail(403, 'Forbidden: bot was blocked by the user');
        const text = params.text ?? params.caption ?? '';
        if (params.parse_mode === 'Markdown' && !isValidMarkdown(text)) {
            return fail(400, "Bad Request: can't parse entities");
        }
        if (method !== 'sendChatAction') telegram.sent.push({ method, ...params });
        return ok(true);
    };

    const stubs = {
        '@github/copilot-sdk': { CopilotClient: class {} },
        './services/stayAwake': inert,
        './services/claudeNotifier': inert,
    };
    const load = Module._load;
    Module._load = (request, ...rest) => stubs[request] ?? load(request, ...rest);
    try {
        require(path.join(ROOT, 'bot.js'));
    } finally {
        Module._load = load;
    }

    let updateId = 0;
    const push = (text, { chatId = 1, type = 'private', from = {} } = {}) => {
        updateId += 1;
        const user = { id: chatId, first_name: 'Mario', ...from };
        updates.push({ update_id: updateId, message: { chat: { id: chatId, type }, from: user, text } });
        wakePoll();
    };
    const receive = async (text, options) => {
        const before = telegram.sent.length;
        push(text, options);
        await settle();
        return telegram.sent.slice(before).map((m) => m.text ?? m.caption);
    };
    return { receive, push, telegram };
}

module.exports = { startFakeBot };
