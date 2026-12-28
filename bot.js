'use strict';

require('dotenv/config');
const path = require('node:path');
const { Bot } = require('node-telegram-bot-api');
const { CopilotClient } = require('@github/copilot-sdk');

const stayAwake = require('./services/stayAwake');
const claudeNotifier = require('./services/claudeNotifier');
const { loadCommands, runCommand } = require('./lib/commands');
const { createSender, listen, sendLongMessage } = require('./lib/telegram');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ALLOWED_CHAT_ID = process.env.ALLOWED_CHAT_ID;
const MODEL = process.env.MODEL || 'gpt-4o-mini';
const COPILOT_ENABLED = process.env.COPILOT_ENABLED === 'true';

if (!TOKEN) {
    console.error('❌ TELEGRAM_BOT_TOKEN mancante: configuralo nel file .env');
    process.exit(1);
}

const telegram = new Bot(TOKEN);
const bot = createSender(telegram.api);
const commands = loadCommands(path.join(__dirname, 'commands'));

const copilot = { client: null, session: null };

const ctx = {
    keepAliveProcess: { value: null },
    powercfgBackup: { value: {} },
    commands,
    sendLongMessage: (chatId, text, options) => sendLongMessage(bot, chatId, text, options),
};

const isAuthorized = (chatId) => Boolean(ALLOWED_CHAT_ID) && String(chatId) === ALLOWED_CHAT_ID;

async function sendAccessInfo(msg) {
    const { id: userId, username } = msg.from;
    const text = `
📋 **Accesso non configurato**

🆔 Il tuo Chat ID: \`${msg.chat.id}\`
👤 User ID: \`${userId}\`
📝 Username: ${username ? '`@' + username + '`' : 'Nessuno'}

⚙️ Per autorizzarti, aggiungi nel file .env:
\`ALLOWED_CHAT_ID=${msg.chat.id}\`
    `.trim();
    await bot.sendMessage(msg.chat.id, text, { parse_mode: 'Markdown' });
}

async function askCopilot(chatId, prompt) {
    if (!COPILOT_ENABLED || !copilot.session) {
        await bot.sendMessage(chatId, '❌ Copilot non disponibile (COPILOT_ENABLED=false)');
        return;
    }
    await bot.sendChatAction(chatId, 'typing');
    const response = await copilot.session.sendAndWait({ prompt });
    const content = response?.data?.content;
    if (content) {
        await ctx.sendLongMessage(chatId, content);
    } else {
        await bot.sendMessage(chatId, '⚠️ Nessuna risposta da Copilot');
    }
}

async function handleMessage(msg) {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text) return;

    console.log(`📩 [Chat ${chatId}] ${text}`);

    if (!isAuthorized(chatId)) {
        try {
            await sendAccessInfo(msg);
        } catch (error) {
            console.error('Errore invio info accesso:', error.message);
        }
        return;
    }

    const [, name, args] = /^(\S+)\s*([\s\S]*)$/.exec(text);
    // Nei gruppi Telegram aggiunge il nome del bot: /help@NomeBot.
    const cmd = commands.get(name.split('@')[0]);

    try {
        if (cmd) {
            await runCommand(cmd, bot, msg, args, ctx);
        } else {
            await askCopilot(chatId, text);
        }
    } catch (error) {
        console.error('Errore gestione messaggio:', error);
        await bot.sendMessage(chatId, `❌ Errore: ${error.message}`).catch((sendError) => {
            console.error('Errore non notificato:', sendError.message);
        });
    }
}

// Senza attendere la fine: Telegram consegna un messaggio alla volta e un comando
// lento o Copilot bloccherebbero quelli successivi.
telegram.on('message', ({ message }) => { handleMessage(message); });

async function initCopilot() {
    copilot.client = new CopilotClient();
    await copilot.client.start();
    console.log('✅ Copilot SDK avviato');
    copilot.session = await copilot.client.createSession({
        model: MODEL,
        onPermissionRequest: async () => ({ kind: 'approve-once' }),
    });
    console.log('✅ Sessione Copilot creata');
}

function startQuitOnKeypress() {
    if (!process.stdin.isTTY) return;
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (key) => {
        // Ctrl+C in raw mode arriva come '' e non genera più SIGINT da solo.
        if (key === 'q' || key === 'Q' || key === '') shutdown();
    });
    console.log('⌨️  Premi "q" per uscire.');
}

async function main() {
    if (COPILOT_ENABLED) {
        await initCopilot();
    } else {
        console.log('⏸️ Copilot disabilitato da COPILOT_ENABLED=false');
    }
    stayAwake.start();
    if (ALLOWED_CHAT_ID) claudeNotifier.start(bot, ALLOWED_CHAT_ID);
    startQuitOnKeypress();
    console.log('🤖 SwissKnifeBot in ascolto...');
    await listen(telegram);
}

async function shutdown() {
    telegram.stop();
    stayAwake.stop();
    if (typeof ctx.keepAliveProcess.value?.kill === 'function') ctx.keepAliveProcess.value.kill('SIGTERM');
    else if (ctx.keepAliveProcess.value) clearInterval(ctx.keepAliveProcess.value);
    claudeNotifier.stop();
    if (copilot.session) await copilot.session.disconnect();
    if (copilot.client) await copilot.client.stop();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);

main().catch((error) => {
    console.error('Avvio fallito:', error);
    process.exit(1);
});
