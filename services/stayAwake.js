'use strict';

const { spawn } = require('node:child_process');
const { getClaudePids, isActivelyWorking, pruneCpuTimeSamples } = require('./claudeUtils');

const CHECK_INTERVAL_MS = 10_000;
// Tick idle consecutivi richiesti prima di rilasciare il blocco: assorbe un singolo
// campione rumoroso (es. una CPU-time in transizione) senza far lampeggiare caffeinate.
const IDLE_TICKS_BEFORE_RELEASE = 3;

let caffeinate = null;
let wasWorking = false;
let idleStreak = 0;
let intervalId = null;

function startCaffeinate() {
    if (caffeinate) return;
    try {
        // -w <pid>: caffeinate esce da solo se il processo del bot muore (crash, kill -9),
        // così non resta mai orfano a tenere sveglio il Mac all'infinito.
        caffeinate = spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
        caffeinate.on('error', () => { caffeinate = null; });
        caffeinate.on('exit', () => { caffeinate = null; });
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
    const pids = getClaudePids();
    pruneCpuTimeSamples(pids);
    const isWorking = pids.some(isActivelyWorking);

    if (isWorking) {
        idleStreak = 0;
        if (!wasWorking) {
            wasWorking = true;
            console.log('[stayAwake] Claude ha iniziato a lavorare.');
            startCaffeinate();
        }
        return;
    }

    if (!wasWorking) return;

    idleStreak += 1;
    if (idleStreak < IDLE_TICKS_BEFORE_RELEASE) return;

    wasWorking = false;
    idleStreak = 0;
    console.log('[stayAwake] Claude non sta più lavorando.');
    stopCaffeinate();
}

function start() {
    if (intervalId) return;
    console.log(`[stayAwake] Monitoraggio attività Claude (check ogni ${CHECK_INTERVAL_MS / 1000}s).`);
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
    idleStreak = 0;
    console.log('[stayAwake] Monitoraggio fermato.');
}

const isActive = () => Boolean(caffeinate);

module.exports = { start, stop, isActive };
