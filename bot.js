require('dotenv').config();
const { exec, spawn } = require('child_process');
const util = require('util');
const os = require('os');
const TelegramBot = require('node-telegram-bot-api');
const { CopilotClient } = require('@github/copilot-sdk');

const execAsync = util.promisify(exec);

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.ALLOWED_CHAT_ID;
const MODEL = process.env.MODEL || 'gpt-4o-mini';
const bot = new TelegramBot(TOKEN, { polling: { params: { allowed_updates: ['message'] } } });

let copilotClient = null;
let activeSession = null;
let keepAliveProcess = null;
let powercfgBackup = {};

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
    
    // Controllo autorizzazione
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
    
    if (userMessage === '/start') {
        await bot.sendMessage(chatId, '🤖 Bot Copilot attivo! Usa /help per i comandi.');
        return;
    }

    if (userMessage === '/help') {
        const help = `
📋 **Comandi disponibili**

👤 \`/start\` — Messaggio di benvenuto
❓ \`/help\` — Questa guida
🌐 \`/ipinfo\` — Mostra IP pubblico e posizione
🌤️ \`/weather <città>\` — Meteo
🔤 \`/translate <testo>\` — Traduci IT → EN
🔗 \`/shorten <url>\` — Accorcia URL
📱 \`/qr <testo>\` — Genera QR code
📖 \`/define <parola>\` — Definizione inglese
🖥️ \`/sys\` — Info sistema
⏰ \`/wakeon\` — Previene sospensione PC
⏹️ \`/wakeoff\` — Disattiva wakeon
💻 \`/cmd <comando>\` — Esegui comando bash

Invia qualunque altro testo per parlare con Copilot.
        `.trim();
        await bot.sendMessage(chatId, help, { parse_mode: 'Markdown' });
        return;
    }
    
    if (userMessage === '/ipinfo') {
        await bot.sendChatAction(chatId, 'typing');
        try {
            const res = await fetch('https://ipinfo.io/json');
            const data = await res.json();
            const info = `
🌐 **IP Pubblico:** ${data.ip}
📍 **Posizione:** ${data.city}, ${data.region}, ${data.country}
🏢 **ISP:** ${data.org || 'N/D'}
🗺️ **Coordinate:** ${data.loc || 'N/D'}
            `.trim();
            await bot.sendMessage(chatId, info, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }
    
    if (userMessage.startsWith('/weather ')) {
        await bot.sendChatAction(chatId, 'typing');
        const city = userMessage.slice(9);
        try {
            const res = await fetch(`https://wttr.in/${encodeURIComponent(city)}?format=%C+%t+💧%h+🌬️%w`);
            const text = await res.text();
            await bot.sendMessage(chatId, `🌤️ **Meteo ${city}**\n${text}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }

    if (userMessage.startsWith('/translate ')) {
        await bot.sendChatAction(chatId, 'typing');
        const text = userMessage.slice(11);
        try {
            const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=it|en`);
            const data = await res.json();
            const translated = data.responseData?.translatedText || 'N/D';
            await bot.sendMessage(chatId, `🔤 **Traduzione (IT → EN)**\n\`${translated}\``, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }

    if (userMessage.startsWith('/shorten ')) {
        await bot.sendChatAction(chatId, 'typing');
        const url = userMessage.slice(9);
        try {
            const res = await fetch(`https://is.gd/api.php?format=simple&url=${encodeURIComponent(url)}`);
            const short = await res.text();
            await bot.sendMessage(chatId, `🔗 **URL abbreviato:**\n${short}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }

    if (userMessage.startsWith('/qr ')) {
        const data = userMessage.slice(4);
        const url = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(data)}`;
        await bot.sendPhoto(chatId, url, { caption: `📱 QR code per: ${data}` });
        return;
    }

    if (userMessage === '/sys') {
        const uptime = Math.floor(os.uptime() / 3600);
        const mem = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
        const free = (os.freemem() / 1024 / 1024 / 1024).toFixed(1);
        const cpus = os.cpus().length;
        const load = os.loadavg().map(v => v.toFixed(2)).join(', ');
        const info = `
🖥️ **Sistema**
⏱️ Uptime: ${uptime}h
🧠 RAM: ${free}G / ${mem}G liberi
⚙️ CPU: ${cpus} core (load: ${load})
💻 Hostname: ${os.hostname()}
🔄 Piattaforma: ${os.platform()} ${os.arch()}
        `.trim();
        await bot.sendMessage(chatId, info, { parse_mode: 'Markdown' });
        return;
    }

    if (userMessage === '/wakeon') {
        if (keepAliveProcess) {
            await bot.sendMessage(chatId, '⚠️ Mantenimento PC già attivo');
            return;
        }
        const isWsl = os.release().toLowerCase().includes('wsl') || os.release().toLowerCase().includes('microsoft');
        const powercfg = '/mnt/c/Windows/System32/powercfg.exe';
        const fs = require('fs');

        if (isWsl && fs.existsSync(powercfg)) {
            try {
                const origStandby = (await execAsync(`"${powercfg}" /query SCHEME_CURRENT SUB_SLEEP STANDBYIDLE`)).stdout;
                const origHibernate = (await execAsync(`"${powercfg}" /query SCHEME_CURRENT SUB_SLEEP HYBRIDSLEEP`)).stdout;
                powercfgBackup = { standby: origStandby, hibernate: origHibernate };
                await execAsync(`"${powercfg}" /change standby-timeout-ac 0`);
                await execAsync(`"${powercfg}" /change hibernate-timeout-ac 0`);
                keepAliveProcess = setInterval(async () => {
                    try { await execAsync('echo keepalive'); } catch {}
                }, 45000);
                await bot.sendMessage(chatId, '✅ PC mantenuto attivo (WSL → powercfg)');
            } catch {
                keepAliveProcess = setInterval(async () => {
                    try { await execAsync('echo keepalive'); } catch {}
                }, 30000);
                await bot.sendMessage(chatId, '✅ PC mantenuto attivo (polling)');
            }
        } else {
            try {
                keepAliveProcess = spawn('systemd-inhibit', [
                    '--what=sleep', '--why=Copilot bot keepalive',
                    'sleep', '365d'
                ], { stdio: 'ignore' });
                keepAliveProcess.on('exit', () => { keepAliveProcess = null; });
                await bot.sendMessage(chatId, '✅ PC mantenuto attivo (systemd-inhibit)');
            } catch {
                keepAliveProcess = setInterval(async () => {
                    try { await execAsync('echo keepalive'); } catch {}
                }, 30000);
                await bot.sendMessage(chatId, '✅ PC mantenuto attivo (polling)');
            }
        }
        return;
    }

    if (userMessage === '/wakeoff') {
        if (!keepAliveProcess) {
            await bot.sendMessage(chatId, '⚠️ Mantenimento PC non attivo');
            return;
        }
        if (typeof keepAliveProcess.kill === 'function') {
            keepAliveProcess.kill('SIGTERM');
        } else {
            clearInterval(keepAliveProcess);
        }
        keepAliveProcess = null;
        const fs = require('fs');
        const powercfg = '/mnt/c/Windows/System32/powercfg.exe';
        if (fs.existsSync(powercfg) && powercfgBackup.standby) {
            try { await execAsync(`"${powercfg}" /change standby-timeout-ac 30`); } catch {}
            try { await execAsync(`"${powercfg}" /change hibernate-timeout-ac 0`); } catch {}
            powercfgBackup = {};
        }
        await bot.sendMessage(chatId, '✅ Mantenimento PC disattivato');
        return;
    }

    if (userMessage.startsWith('/define ')) {
        await bot.sendChatAction(chatId, 'typing');
        const word = userMessage.slice(8);
        try {
            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
            if (!res.ok) {
                await bot.sendMessage(chatId, `❌ Parola "${word}" non trovata`);
                return;
            }
            const data = await res.json();
            const meanings = data[0].meanings.slice(0, 3).map(m =>
                `• *${m.partOfSpeech}*: ${m.definitions[0].definition}`
            ).join('\n');
            await bot.sendMessage(chatId, `📖 **${data[0].word}**\n${meanings}`, { parse_mode: 'Markdown' });
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }

    if (userMessage.startsWith('/cmd ')) {
        await bot.sendChatAction(chatId, 'typing');
        const command = userMessage.slice(5);
        try {
            const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
            const output = stdout + (stderr ? `\n⚠️ stderr:\n${stderr}` : '');
            await sendLongMessage(chatId, output || '✅ Comando eseguito (nessun output)');
        } catch (error) {
            await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
        }
        return;
    }
    
    try {
        await bot.sendChatAction(chatId, 'typing');
        
        // Usa sendAndWait - molto più semplice!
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

async function main() {
    await initCopilot();
    console.log('🤖 Bot Telegram in ascolto...');
}

main().catch(console.error);

process.on('SIGINT', async () => {
    if (activeSession) await activeSession.disconnect();
    if (copilotClient) await copilotClient.stop();
    process.exit();
});
