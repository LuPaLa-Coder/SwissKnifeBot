'use strict';

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Esegue una fetch con timeout e solleva un errore leggibile su risposta non-OK.
 * @param {string} url
 * @param {RequestInit & { timeout?: number }} [options]
 * @returns {Promise<Response>}
 */
async function request(url, { timeout = DEFAULT_TIMEOUT_MS, ...init } = {}) {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) });
    if (!res.ok) {
        const error = new Error(`Richiesta fallita (${res.status} ${res.statusText})`);
        error.status = res.status;
        throw error;
    }
    return res;
}

const fetchJson = async (url, options) => (await request(url, options)).json();
const fetchText = async (url, options) => (await request(url, options)).text();

module.exports = { request, fetchJson, fetchText, DEFAULT_TIMEOUT_MS };
