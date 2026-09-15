'use strict';

const { isEnabled } = require('../lib/commands');

module.exports = {
    command: '/help',
    icon: '❓',
    description: 'Questa guida',
    handler: async (bot, msg, args, { commands }) => {
        const lines = [...commands.values()]
            .filter((cmd) => cmd.description && isEnabled(cmd))
            .map((cmd) => `${cmd.icon || ''}\`${cmd.command}\` — ${cmd.description}`);

        const help = [
            '📋 **Comandi disponibili**',
            '',
            ...lines,
            '',
            'Invia qualunque altro testo per parlare con Copilot.',
        ].join('\n');

        await bot.sendMessage(msg.chat.id, help, { parse_mode: 'Markdown' });
    },
};
