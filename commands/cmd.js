'use strict';

const { promisify } = require('node:util');
const { exec } = require('node:child_process');

const execAsync = promisify(exec);
const TIMEOUT_MS = 30_000;

module.exports = {
    command: '/cmd',
    icon: '💻',
    description: 'Esegui comando bash',
    usage: '/cmd <comando>',
    typing: true,
    enabled: () => process.env.CMD_ENABLED !== 'false',
    handler: async (bot, msg, args, { sendLongMessage }) => {
        const { stdout, stderr } = await execAsync(args, { timeout: TIMEOUT_MS });
        const output = stdout + (stderr ? `\n⚠️ stderr:\n${stderr}` : '');
        await sendLongMessage(msg.chat.id, output.trim() || '✅ Comando eseguito (nessun output)');
    },
};
