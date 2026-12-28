'use strict';

const os = require('node:os');
const { escapeMarkdown } = require('../lib/telegram');

const GB = 1024 ** 3;

module.exports = {
    command: '/sys',
    icon: '🖥️',
    description: 'Info sistema',
    handler: async (bot, msg) => {
        const uptimeHours = Math.floor(os.uptime() / 3600);
        const totalGb = (os.totalmem() / GB).toFixed(1);
        const freeGb = (os.freemem() / GB).toFixed(1);
        const load = os.loadavg().map((v) => v.toFixed(2)).join(', ');

        const info = [
            '🖥️ **Sistema**',
            `⏱️ Uptime: ${uptimeHours}h`,
            `🧠 RAM: ${freeGb}G / ${totalGb}G liberi`,
            `⚙️ CPU: ${os.cpus().length} core (load: ${load})`,
            `💻 Hostname: ${escapeMarkdown(os.hostname())}`,
            `🔄 Piattaforma: ${escapeMarkdown(`${os.platform()} ${os.arch()}`)}`,
        ].join('\n');

        await bot.sendMessage(msg.chat.id, info, { parse_mode: 'Markdown' });
    },
};
