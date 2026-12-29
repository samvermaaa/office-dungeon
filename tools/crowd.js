// Pretends to be a whole office: opens one event and plays it with many simulated phones over real connections.
// Some phones lose their connection in the middle and come back.
//
//   node tools/crowd.js [address] [players] [standing|knockouts]
import WebSocket from 'ws';
import { openAngle, packAngle, STEP } from '../shared/rules.js';

const [base = 'http://localhost:3000', many = '60', mode = 'standing'] = process.argv.slice(2), PLAYERS = Number(many);
const wait = ms => new Promise(r => setTimeout(r, ms)), post = async p => (await fetch(base + p, { method: 'POST' })).json();
const pct = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? Math.round(s[Math.min(s.length - 1, Math.floor(s.length * p))]) : null; };

let code = process.env.CODE, hostKey = process.env.HOST_KEY, address = process.env.ADDRESS, second = process.env.SECOND;      // set these to join an event that is already open
if (!address) {
  const made = await post('/api/create');
  if (made.error) throw new Error(made.error);
  ({ code, hostKey } = made);
  const { url, spares } = await (await fetch(`${base}/api/find?code=${code}`)).json();
  [address, second] = [url, spares?.[0]].map(u => u && new URL(u, base.replace(/^http/, 'ws')).href);
}
const rtt = [], gaps = [], problems = [], phones = [];
const closed = {}, story = [], tell = text => { const t = Math.round(performance.now() / 1000); if (story.at(-1)?.[1] === text) story.at(-1)[2]++; else story.push([t, text, 1]); };
let bytes = 0, drops = 0, back = 0, lostPlayer = 0, champion = null, stages = new Set(), over = null;
const finished = new Promise(r => { over = r; });

function phone(i) {
  const p = { i, id: null, token: undefined, ws: null, seq: 0, match: null, places: [], heard: 0, event: null, steps: [] };
  p.open = () => {
    const ws = p.ws = new WebSocket(address), at = performance.now();
    // like a real phone: when the line is cut and we did not do it, come back by ourselves
    ws.on('close', (c, why) => { if (ws.mine || over.done) return; const k = `${c} ${why} after ${Math.round((performance.now() - at) / 10000) * 10}s`; closed[k] = (closed[k] ?? 0) + 1; tell(`cut ${c}`); (over.stuck ??= []).push(ws.stuck ?? 0); setTimeout(p.open, 500); });
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', token: p.token, name: `Player ${i}`, key: i === 0 ? hostKey : undefined })));
    ws.on('error', e => problems.push(e.message));
    ws.on('message', data => {
      bytes += data.length;
      const m = JSON.parse(data);
      if (m.t === 'you') { p.also(m.token); if (p.id !== null) { if (p.id === m.id) back++; else lostPlayer++; } p.id = m.id; p.token = m.token; } else if (m.t === 'event') {
        p.event = m;
        if (i === 0) { const now = `${m.phase} ${m.fields.map(f => `${f.state}${f.ids.length}`).join(' ')}`; if (now !== p.last) { p.last = now; tell(now); } }
        if (m.phase === 'play') stages.add(`${m.stage}:${m.fields.length}`);
        if (m.phase === 'done' && i === 0) { champion = m.people.find(q => q.id === m.champion)?.name ?? null; over(); }
      } else if (m.t === 'match') { p.match = m; p.seq = 0; p.steps = []; p.heard = 0; } else if (m.t === 'pong') rtt.push(performance.now() - m.at);
      else if (m.t === 's') { const now = performance.now(); if (p.heard) gaps.push(now - p.heard); p.heard = now; p.places = m.p; p.tick = m.k; p.seq = Math.max(p.seq, m.a ?? 0); } else if (m.t === 'no') problems.push(m.text);
    });
  };
  p.step = () => {
    if (p.ws.readyState !== 1 || !p.match || p.tick < 0) return;
    const me = p.places.find(q => q[0] === p.id);
    if (!me || me[5] & 3) return;
    const team = id => p.match.who.find(w => w.id === id)?.team, foe = p.places.filter(q => q[0] !== p.id && !(q[5] & 3) && team(q[0]) !== team(p.id)).sort((a, b) => Math.hypot(a[1] - me[1], a[2] - me[2]) - Math.hypot(b[1] - me[1], b[2] - me[2]))[0];
    const a = foe ? Math.atan2(foe[2] - me[2], foe[1] - me[1]) + Math.sin(performance.now() / 700 + i) * .25 : openAngle(me[3]), walk = a + Math.sin(performance.now() / 1300 + i * 2) * 1.3;
    p.steps.push([++p.seq, Math.round(Math.cos(walk) * 100), Math.round(Math.sin(walk) * 100), packAngle(a), foe ? 1 : 0]);
    if (p.steps.length > 1) { const text = JSON.stringify({ t: 'i', s: p.steps.splice(0) }); p.ws.send(text); if (p.spare?.readyState === 1) p.spare.send(text); }
  };
  /** The second line of a phone: the same steps, the same picture. */
  p.also = token => {
    if (!second || p.spare) return;
    const s = p.spare = new WebSocket(second);
    s.on('open', () => s.send(JSON.stringify({ t: 'spare', token })));
    s.on('message', data => { bytes += data.length; });
    s.on('error', e => problems.push(e.message));
    s.on('close', () => { p.spare = null; if (!over.done) p.also(token); });
  };
  setInterval(() => { p.ws.stuck = p.ws.bufferedAmount + (p.ws._socket?.writableLength ?? 0); }, 500);
  phones.push(p);
  p.open();
}
for (let i = 0; i < PLAYERS; i++) { phone(i); await wait(15); }
for (let i = 0; i < 60 && phones.some(p => p.id === null); i++) await wait(250);
console.log(`${phones.filter(p => p.id !== null).length} of ${PLAYERS} phones joined event ${code}`);
phones[0].ws.send(JSON.stringify({ t: 'set', mode }));
await wait(100);
phones[0].ws.send('{"t":"start"}');

const began = performance.now(), timers = [
  setInterval(() => phones.forEach(p => p.step()), STEP * 1000),
  setInterval(() => phones.forEach(p => p.ws.readyState === 1 && p.ws.send(JSON.stringify({ t: 'ping', at: performance.now() }))), 1000),
  setInterval(() => { const p = phones[1 + Math.floor(Math.random() * (PLAYERS - 1))]; if (p.ws.readyState !== 1) return; drops++; p.ws.mine = true; p.ws.terminate(); setTimeout(p.open, 500 + Math.random() * 3000); }, 4000),
];
const health = async () => { try { return await (await fetch(new URL('/health', address.replace(/^ws/, 'http')))).json(); } catch { return null; } }, first = await health();
await Promise.race([finished, wait(20 * 60_000)]);
const seconds = (performance.now() - began) / 1000, last = await health();
timers.forEach(clearInterval);
if (process.env.STORY) console.log(story.map(s => s.join(' | ')).join('\n'), '\nserver', JSON.stringify(last), 'bytes that could not leave this computer, per cut line:', (over.stuck ?? []).sort((a, b) => b - a).filter((_, i, l) => i % Math.ceil(l.length / 12) === 0).join(' '));
over.done = true;
console.log(JSON.stringify({
  mode, players: PLAYERS, seconds: Math.round(seconds), champion, stages: [...stages], drops, cutByOthers: closed, cameBackAsSamePlayer: back, lostTheirPlayer: lostPlayer,
  roundTripMs: { typical: pct(rtt, .5), p95: pct(rtt, .95), worst: pct(rtt, 1) }, betweenUpdatesMs: { typical: pct(gaps, .5), p99: pct(gaps, .99), worst: pct(gaps, 1) },
  kilobytesPerSecondPerPhone: Math.round(bytes / seconds / PLAYERS / 102.4) / 10, serverCpuPercentOfOneCore: first && last ? Math.round((last.load.user + last.load.system - first.load.user - first.load.system) / 1e4 / seconds * 10) / 10 : null, problems: [...new Set(problems)],
}, null, 2));
await wait(200);
phones.forEach(p => p.ws.terminate());
process.exit(champion && !lostPlayer ? 0 : 1);
