'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parsePidsByCommand } = require('./claudeUtils');

test('finds OpenCode when ps reports its executable as a truncated full path', () => {
    const processList = [
        '87086 /Users/utente/.op /Users/utente/.opencode/bin/opencode serve --service',
        '27476 opencode opencode -s ses_example',
        '63006 opencode opencode',
        '87090 node node server.js',
    ].join('\n');

    assert.deepEqual(parsePidsByCommand(processList, 'opencode'), [87086, 27476, 63006]);
});

test('treeCpuSeconds sums the CLI and its descendants', () => {
    const { parseProcessTable, treeCpuSeconds } = require('./claudeUtils');
    const table = parseProcessTable('10 1 0:01.00\n11 10 0:02.50\n12 11 1:00.00\n99 1 5:00.00\n');
    assert.deepEqual(treeCpuSeconds(table, 10), { total: 63.5, count: 3 });
});
