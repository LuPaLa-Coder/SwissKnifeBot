'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * @typedef {object} Command
 * @property {string} command            Nome del comando, es. "/weather"
 * @property {(bot, msg, args, ctx) => Promise<void>} handler
 * @property {string} [description]      Mostrato in /help (se assente, comando nascosto)
 * @property {string} [icon]
 * @property {string} [usage]            Se presente e mancano gli argomenti, risponde "❌ Usa: <usage>"
 * @property {boolean} [typing]          Invia l'azione "typing" prima di eseguire l'handler
 * @property {() => boolean} [enabled]   Se ritorna false il comando è disabilitato
 */

/**
 * Carica tutti i comandi da una cartella. I file che iniziano con "_" sono ignorati.
 * @param {string} dir
 * @returns {Map<string, Command>}
 */
function loadCommands(dir) {
    const commands = new Map();
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('_'));

    for (const file of files) {
        const cmd = require(path.join(dir, file));
        if (typeof cmd.command !== 'string' || typeof cmd.handler !== 'function') {
            throw new Error(`Comando non valido in ${file}: servono "command" e "handler"`);
        }
        if (commands.has(cmd.command)) {
            throw new Error(`Comando duplicato "${cmd.command}" in ${file}`);
        }
        commands.set(cmd.command, cmd);
    }
    return commands;
}

const isEnabled = (cmd) => typeof cmd.enabled !== 'function' || cmd.enabled();

/**
 * Esegue un comando applicando i controlli comuni (enabled/usage/typing) e
 * centralizzando la gestione degli errori.
 */
async function runCommand(cmd, bot, msg, args, ctx) {
    const chatId = msg.chat.id;

    if (!isEnabled(cmd)) {
        await bot.sendMessage(chatId, `❌ Comando \`${cmd.command}\` disabilitato`, { parse_mode: 'Markdown' });
        return;
    }
    if (cmd.usage && !args) {
        await bot.sendMessage(chatId, `❌ Usa: ${cmd.usage}`);
        return;
    }

    try {
        if (cmd.typing) await bot.sendChatAction(chatId, 'typing');
        await cmd.handler(bot, msg, args, ctx);
    } catch (error) {
        console.error(`[${cmd.command}]`, error);
        await bot.sendMessage(chatId, `❌ Errore: ${error.message}`);
    }
}

module.exports = { loadCommands, runCommand, isEnabled };
