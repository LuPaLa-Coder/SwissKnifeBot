require('dotenv').config();
const fs = require('fs');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');
const { CopilotClient } = require('@github/copilot-sdk');
const stayAwake = require('./services/stayAwake');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.ALLOWED_CHAT_ID;
const MODEL = process.env.MODEL || 'gpt-4o-mini';
const COPILOT_ENABLED = process.env.COPILOT_ENABLED === 'true';
const bot = new TelegramBot(TOKEN, { polling: { params: { allowed_updates: ['message'] } } });

let copilotClient = null;
let activeSession = null;

const ctx = {
    keepAliveProcess: { value: null },
    powercfgBackup: { value: {} },
    sendLongMessage: null,
    commands: null,
};

async function sendLongMessage(chatId, text) {
    const MAX_LENGTH = 4096;
    for (let i = 0; i < text.length; i += MAX_LENGTH) {
        const chunk = text.slice(i, i + MAX_LENGTH);
        await bot.sendMessage(chatId, chunk);
        if (i + MAX_LENGTH < text.length) {
            await new Promise(r => setTimeout(r, 100));
        }
    }
}
const commands = new Map();
const commandsDir = path.join(__dirname, 'commands');
fs.readdirSync(commandsDir).filter(f => f.endsWith('.js')).forEach(f => {
    const cmd = require(path.join(commandsDir, f));
    commands.set(cmd.command, cmd);
});

ctx.sendLongMessage = sendLongMessage;
ctx.commands = commands;

async function initCopilot() {
    copilotClient = new CopilotClient();
    await copilotClient.start();
    console.log('✅ Copilot SDK avviato');
    activeSession = await copilotClient.createSession({
        model: MODEL,
        onPermissionRequest: async () => ({ kind: "approve-once" }),
    });
    console.log('✅ Sessione Copilot creata');
}

bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const userMessage = msg.text;

    console.log(`📩 [Chat ${chatId}] ${userMessage}`);

    if (!userMessage) return;

    if (!CHAT_ID || chatId.toString() !== CHAT_ID) {
        const user = msg.from;
        const userInfo = `
📋 **Accesso non configurato**

🆔 Il tuo Chat ID: \`${chatId}\`
👤 User ID: \`${user.id}\`
📝 Username: ${user.username ? '@' + user.username : 'Nessuno'}

⚙️ Per autorizzarti, aggiungi nel file .env:
\`ALLOWED_CHAT_ID=${chatId}\`
        `.trim();
        await bot.sendMessage(chatId, userInfo, { parse_mode: 'Markdown' });
        return;
    }

    const [commandName, ...rest] = userMessage.split(' ');
    const args = rest.join(' ');

    if (commands.has(commandName)) {
        const cmd = commands.get(commandName);
        if (cmd.enabled && !cmd.enabled()) {
            await bot.sendMessage(chatId, `❌ Comando \`${commandName}\` disabilitato`);
            return;
        }
        await cmd.handler(bot, msg, args, ctx);
        return;
    }

    if (!COPILOT_ENABLED || !activeSession) {
        await bot.sendMessage(chatId, '❌ Copilot non disponibile (COPILOT_ENABLED=false)');
        return;
    }

    try {
        await bot.sendChatAction(chatId, 'typing');
        const response = await activeSession.sendAndWait({ prompt: userMessage });

        if (response && response.data && response.data.content) {
            await sendLongMessage(chatId, response.data.content);
        } else {
            await bot.sendMessage(chatId, '⚠️ Nessuna risposta da Copilot');
        }
    } catch (error) {
        console.error('Errore:', error);
        await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
    }
});

async function main() {
    if (COPILOT_ENABLED) {
        await initCopilot();
    } else {
        console.log('⏸️ Copilot disabilitato da COPILOT_ENABLED=false');
    }
    stayAwake.start();
    console.log('🤖 SwissKnifeBot in ascolto...');
}

main().catch(console.error);

process.on('SIGINT', async () => {
    stayAwake.stop();
    if (activeSession) await activeSession.disconnect();
    if (copilotClient) await copilotClient.stop();
    process.exit();
});
