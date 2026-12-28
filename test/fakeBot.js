'use strict';

const Module = require('node:module');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const ROOT = path.join(__dirname, '..');
const inert = { start() {}, stop() {}, isActive: () => false };

/** Come Telegram: un delimitatore Markdown aperto e non chiuso fa rifiutare il messaggio. */
function assertMarkdown(text) {
    const plain = text.replace(/\\[_*`[]/g, '').replace(/`[^`]*`/g, '');
    for (const mark of ['_', '*', '`']) {
        if ((plain.split(mark).length - 1) % 2 !== 0) throw new Error("ETELEGRAM: 400 Bad Request: can't parse entities");
    }
}

/** Avvia bot.js con Telegram, Copilot e i servizi sostituiti; nessuna rete e nessun processo. */
function startFakeBot(env = {}) {
    Object.assign(process.env, {
        TELEGRAM_BOT_TOKEN: 'finto', ALLOWED_CHAT_ID: '1', COPILOT_ENABLED: 'false', CMD_ENABLED: '', ...env,
    });
    const sent = [];
    let instance;
    class FakeTelegram extends EventEmitter {
        constructor() {
            super();
            instance = this;
        }

        async sendMessage(chatId, text, options) {
            if (this.offline) throw new Error('EFATAL: rete assente');
            if (options?.parse_mode === 'Markdown') assertMarkdown(text);
            sent.push({ chatId, text });
        }

        async sendChatAction() {}
    }
    const stubs = {
        'node-telegram-bot-api': FakeTelegram,
        '@github/copilot-sdk': { CopilotClient: class {} },
        './services/stayAwake': inert,
        './services/claudeNotifier': inert,
    };
    const load = Module._load;
    Module._load = (request, ...rest) => stubs[request] ?? load(request, ...rest);
    try {
        delete require.cache[path.join(ROOT, 'bot.js')];
        require(path.join(ROOT, 'bot.js'));
    } finally {
        Module._load = load;
    }

    const receive = async (text, { chatId = 1, type = 'private', from = {} } = {}) => {
        const before = sent.length;
        const user = { id: chatId, first_name: 'Mario', ...from };
        instance.emit('message', { chat: { id: chatId, type }, from: user, text });
        await new Promise((resolve) => setTimeout(resolve, 80));
        return sent.slice(before).map((m) => m.text);
    };
    return { receive, telegram: instance };
}

module.exports = { startFakeBot };
