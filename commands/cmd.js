const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);

module.exports = {
    command: '/cmd',
    icon: '💻',
    description: 'Esegui comando bash',
    enabled: () => process.env.CMD_ENABLED !== 'false',
    handler: async (bot, msg, args, { sendLongMessage }) => {
        if (!args) {
            await bot.sendMessage(msg.chat.id, '❌ Usa: /cmd <comando>');
            return;
        }
        await bot.sendChatAction(msg.chat.id, 'typing');
        try {
            const { stdout, stderr } = await execAsync(args, { timeout: 30000 });
            const output = stdout + (stderr ? `\n⚠️ stderr:\n${stderr}` : '');
            await sendLongMessage(msg.chat.id, output || '✅ Comando eseguito (nessun output)');
        } catch (error) {
            await bot.sendMessage(msg.chat.id, `❌ Errore: ${error.message}`);
        }
    }
};
