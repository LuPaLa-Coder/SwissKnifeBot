const { spawn } = require('child_process');
const { getClaudePids, isActivelyWorking } = require('./claudeUtils');

let caffeinateProcess = null;
let wasWorking = false;
let intervalId = null;

const CHECK_INTERVAL = 10;

function startCaffeinate() {
    if (caffeinateProcess) return;
    try {
        caffeinateProcess = spawn('caffeinate', ['-i', '-d', '-m'], { stdio: 'ignore' });
        console.log('[stayAwake] Sleep bloccato — Claude sta lavorando.');
    } catch {
        console.log('[stayAwake] caffeinate non disponibile, skip.');
    }
}

function stopCaffeinate() {
    if (caffeinateProcess) {
        try { caffeinateProcess.kill(); } catch {}
        caffeinateProcess = null;
        console.log('[stayAwake] Sleep ri-abilitato.');
    }
}

function tick() {
    const pids = getClaudePids();
    const isWorking = pids.length > 0 && pids.some(pid => isActivelyWorking(pid));

    if (isWorking && !wasWorking) {
        wasWorking = true;
        console.log('[stayAwake] Claude ha iniziato a lavorare.');
        startCaffeinate();
    } else if (!isWorking && wasWorking) {
        wasWorking = false;
        console.log('[stayAwake] Claude non sta più lavorando.');
        stopCaffeinate();
    }
}

function start() {
    if (intervalId) return;
    console.log(`[stayAwake] Monitoraggio attività Claude (check ogni ${CHECK_INTERVAL}s).`);
    tick();
    intervalId = setInterval(tick, CHECK_INTERVAL * 1000);
}

function stop() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
    stopCaffeinate();
    wasWorking = false;
    console.log('[stayAwake] Monitoraggio fermato.');
}

module.exports = { start, stop };
