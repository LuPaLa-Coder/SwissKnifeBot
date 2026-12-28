'use strict';

const { spawn } = require('node:child_process');
const { getClaudeStatus, getOpencodeStatus } = require('./claudeUtils');

const CHECK_INTERVAL_MS = 10_000;
// Periodo di grazia dall'ultima attività reale (CPU della CLI o dei suoi figli): copre le
// attese I/O-bound (risposte API) senza tenere sveglio il Mac per sempre se una sessione
// resta aperta ma ferma. Configurabile con STAY_AWAKE_GRACE_MINUTES.
const GRACE_MS = (Number(process.env.STAY_AWAKE_GRACE_MINUTES) || 5) * 60_000;

let caffeinate = null;
let wasWorking = false;
let lastActivityAt = 0;
let intervalId = null;

function startCaffeinate() {
    if (caffeinate) return;
    try {
        // -w <pid>: caffeinate esce da solo se il processo del bot muore (crash, kill -9),
        // così non resta mai orfano a tenere sveglio il Mac all'infinito.
        const child = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
        caffeinate = child;
        // Confronto con `child`: l'exit di un vecchio caffeinate non deve azzerare quello nuovo.
        const clear = () => { if (caffeinate === child) caffeinate = null; };
        child.on('error', clear);
        child.on('exit', clear);
        console.log('[stayAwake] Sleep bloccato — Claude sta lavorando.');
    } catch {
        console.log('[stayAwake] caffeinate non disponibile, skip.');
    }
}

function stopCaffeinate() {
    if (!caffeinate) return;
    try {
        caffeinate.kill();
    } catch {
        // il processo potrebbe essere già terminato
    }
    caffeinate = null;
    console.log('[stayAwake] Sleep ri-abilitato.');
}

function tick() {
    const claude = getClaudeStatus();
    const opencode = getOpencodeStatus();
    const now = Date.now();

    if (claude.working || opencode.working) {
        lastActivityAt = now;
        if (!wasWorking) {
            wasWorking = true;
            const tools = [claude.working && 'Claude', opencode.working && 'OpenCode']
                .filter(Boolean).join(' e ');
            const verb = claude.working && opencode.working ? 'hanno' : 'ha';
            console.log(`[stayAwake] ${tools} ${verb} iniziato a lavorare.`);
        }
    }

    // Se caffeinate è caduto mentre c'è ancora attività/grazia, lo riavvia.
    if (wasWorking && now - lastActivityAt < GRACE_MS) {
        startCaffeinate();
        return;
    }

    if (!wasWorking) return;

    wasWorking = false;
    console.log(`[stayAwake] Nessuna attività reale da ${Math.round(GRACE_MS / 60_000)} min.`);
    stopCaffeinate();
}

function start() {
    if (intervalId) return;
    console.log(`[stayAwake] Monitoraggio attività Claude e OpenCode (check ogni ${CHECK_INTERVAL_MS / 1000}s).`);
    tick();
    intervalId = setInterval(tick, CHECK_INTERVAL_MS);
}

function stop() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
    stopCaffeinate();
    wasWorking = false;
    lastActivityAt = 0;
    console.log('[stayAwake] Monitoraggio fermato.');
}

const isActive = () => Boolean(caffeinate);

// Rete di sicurezza sincrona: qualunque uscita del bot (anche process.exit da errori) uccide caffeinate.
process.on('exit', () => {
    try { caffeinate?.kill('SIGKILL'); } catch { /* già terminato */ }
});

module.exports = { start, stop, isActive };
