module.exports = {
    command: '/help',
    icon: '❓',
    description: 'Questa guida',
    handler: async (bot, msg, args, { commands }) => {
        const lines = [];
        for (const [, cmd] of commands) {
            if (cmd.enabled && !cmd.enabled()) continue;
            if (!cmd.description) continue;
            const icon = cmd.icon || '';
            lines.push(`${icon}\`${cmd.command}\` — ${cmd.description}`);
        }
        const help = `
📋 **Comandi disponibili**

${lines.join('\n')}

Invia qualunque altro testo per parlare con Copilot.
        `.trim();
        await bot.sendMessage(msg.chat.id, help, { parse_mode: 'Markdown' });
    }
};
