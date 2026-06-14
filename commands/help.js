module.exports = {
    command: '/help',
    handler: async (bot, msg) => {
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
🤖 \`/claude\` — Stato Claude Code
💻 \`/cmd <comando>\` — Esegui comando bash

Invia qualunque altro testo per parlare con Copilot.
        `.trim();
        await bot.sendMessage(msg.chat.id, help, { parse_mode: 'Markdown' });
    }
};
