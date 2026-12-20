import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const URL_ = 'https://dayzfeeds101.com/health';
const HISTORY = 'docs/status.json';
const KEEP_DAYS = 30;

async function check() {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const res = await fetch(URL_, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'kf101-status-check' } });
            const body = await res.json().catch(() => ({}));
            if (res.ok && body.status === 'ok') return 'up';
            if (res.ok && body.status === 'degraded') return 'partial';
        } catch {}
        await new Promise(r => setTimeout(r, 15000));
    }
    return 'down';
}

const now = new Date();
const state = await check();
const history = existsSync(HISTORY) ? JSON.parse(readFileSync(HISTORY, 'utf8')) : [];
history.push({ t: now.toISOString(), s: state });
const cutoff = now.getTime() - KEEP_DAYS * 864e5;
const kept = history.filter(h => Date.parse(h.t) >= cutoff);
writeFileSync(HISTORY, JSON.stringify(kept, null, 1) + '\n');

const upCount = kept.filter(h => h.s !== 'down').length;
const pct = Math.floor((upCount / kept.length) * 1000) / 10;
const since = new Date(kept[0].t);
const span = (now - since) / 864e5 >= KEEP_DAYS - 1 ? '30-day uptime' : `uptime since ${since.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
const label = { up: 'Online', partial: 'Online, some servers catching up', down: 'Offline' }[state];
const when = now.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false });
const line = `<!--status--><b>Bot status:</b> ${label} · ${span} ${pct}% · checked ${when} UTC<!--/status-->`;

const readme = readFileSync('README.md', 'utf8');
const next = readme.replace(/<!--status-->[\s\S]*?<!--\/status-->/, line);
if (next === readme && !readme.includes(line)) throw new Error('status marker missing from README');
writeFileSync('README.md', next);
console.log(line);
