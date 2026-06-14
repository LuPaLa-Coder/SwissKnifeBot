const { execSync } = require('child_process');

const CPU_THRESHOLD = 5.0;

function getClaudePids() {
    try {
        const out = execSync('pgrep -x claude 2>/dev/null || true', { shell: true }).toString().trim();
        return out ? out.split('\n').map(p => parseInt(p, 10)).filter(p => !isNaN(p)) : [];
    } catch {
        return [];
    }
}

function getCpuUsage(pid) {
    try {
        const out = execSync(`ps -p ${pid} -o %cpu= 2>/dev/null || true`, { shell: true }).toString().trim();
        return parseFloat(out) || 0;
    } catch {
        return 0;
    }
}

function getChildPids(pid) {
    try {
        const out = execSync(`pgrep -P ${pid} 2>/dev/null || true`, { shell: true }).toString().trim();
        return out ? out.split('\n').map(p => parseInt(p, 10)).filter(p => !isNaN(p)) : [];
    } catch {
        return [];
    }
}

function getChildProcessNames(pid) {
    try {
        const children = getChildPids(pid);
        if (children.length === 0) return [];
        const pids = children.join(',');
        const out = execSync(`ps -p ${pids} -o comm= 2>/dev/null || true`, { shell: true }).toString().trim();
        return out ? out.split('\n').map(s => s.trim()).filter(Boolean) : [];
    } catch {
        return [];
    }
}

function isActivelyWorking(pid) {
    const cpu = getCpuUsage(pid);
    if (cpu > CPU_THRESHOLD) return true;
    const children = getChildProcessNames(pid);
    return children.length > 0;
}

function getClaudeStatus() {
    const pids = getClaudePids();

    if (pids.length === 0) {
        return { running: false, working: false, pids: [], cpu: 0, children: [] };
    }

    const allCpu = pids.reduce((sum, pid) => sum + getCpuUsage(pid), 0);
    const allChildren = [];
    for (const pid of pids) {
        const names = getChildProcessNames(pid);
        allChildren.push(...names);
    }
    const working = pids.some(pid => isActivelyWorking(pid)) || allChildren.length > 0;

    return {
        running: true,
        working,
        pids,
        cpu: parseFloat(allCpu.toFixed(1)),
        children: [...new Set(allChildren)],
    };
}

module.exports = { getClaudeStatus, getClaudePids, getCpuUsage, isActivelyWorking };
