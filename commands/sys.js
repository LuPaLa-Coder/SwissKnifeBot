const os = require('os');

module.exports = {
    command: '/sys',
    icon: '🖥️',
    description: 'Info sistema',
    handler: async (bot, msg) => {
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
        await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
    }
};
