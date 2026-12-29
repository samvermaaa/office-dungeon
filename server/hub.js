// Connects the phones of one event to its rules. Messages from a phone are never trusted: they are checked here.
//
// Phone to server:  { t: 'hello', token?, name, skin, watch, key? }   first message, also when coming back
//                   { t: 'i', s: [[number, x, y, aim, fire, seen], ...] }   steps of the thumbs
//                   { t: 'me', name?, skin? }  { t: 'set', mode?, map?, bots? }  { t: 'start' }  { t: 'lobby' }  { t: 'kick', id }  { t: 'watch', field }
// Server to phone:  { t: 'you', ... }  { t: 'event', ... }  { t: 'match', ... }  { t: 's', ... } where the match is now  { t: 'no', text }
import { packAngle, TICKS } from '../shared/rules.js';
import { createEvent } from './event.js';

const EVERY = 2;                                             // send where everybody is every second step, 15 times a second
const SILENT = 10;                                           // seconds without a word before a phone counts as gone
const AWAY = 3;                                             // seconds a cut line has to come back before anybody notices
const KEEP = 3 * TICKS;                                      // how many steps of what happened are kept, for phones that come back
const RATE = 60;                                             // messages a second from one phone before the rest are dropped
const r2 = n => Math.round(n * 100) / 100;

export function createHub({ code, hostKey }) {
  const event = createEvent({ code, hostKey }), lines = new Set(), gone = new Map(), logs = new WeakMap();
  let sent = -1, idle = 0, beats = 0, silent = 0;

  const send = (line, body) => { if (line.ws.readyState === 1 && line.ws.bufferedAmount < 200_000) line.ws.send(typeof body === 'string' ? body : JSON.stringify(body)); };

  function hello(line, m) {
    let p;
    try { p = event.join({ token: typeof m.token === 'string' ? m.token : undefined, name: m.name, skin: m.skin, watch: m.watch === true, key: m.key }); }
    catch (e) { return send(line, { t: 'no', text: e.message, full: true }); }
    for (const other of lines) if (other !== line && other.id === p.id) { other.id = null; send(other, { t: 'no', text: 'This player is now open on another screen.', moved: true }); other.ws.close(); }
    line.id = p.id;
    line.spare = null;
    gone.delete(p.id);
    // back within a moment, in the same round: carry on where the phone was, and tell it what it missed
    const f = event.fieldFor(p.id, line.wanted), log = logs.get(f?.match), at = m.at, same = !!log && at?.f === f.id && at.r === f.round && at.k <= f.match.tick && at.k >= f.match.tick - KEEP + TICKS;
    line.match = same ? f.match : null;
    line.since = same ? Math.max(at.k, line.told) : null;
    send(line, { t: 'you', same, id: p.id, token: p.token, name: p.name, skin: p.skin, host: p.host, watch: p.watch });
    send(line, { t: 'event', ...event.view() });
  }

  function hear(line, m) {
    if (m.t === 'hello') return hello(line, m);
    // A second line of the same phone. It carries the same steps and the same picture, so either line may be cut without anybody noticing.
    if (m.t === 'spare') { line.spare = [...event.people.values()].find(p => !p.bot && p.token === m.token)?.id ?? null; return; }
    if (m.t === 'ping') return send(line, { t: 'pong', at: m.at });
    const p = event.people.get(line.id ?? line.spare);
    if (!p || (line.id === null && m.t !== 'i')) return;
    if (m.t === 'i') return Array.isArray(m.s) && event.input(p.id, m.s.slice(0, 12));
    if (m.t === 'me') return event.change(p.id, m);
    if (m.t === 'watch') { line.wanted = String(m.field); return; }
    if (!p.host) return;                                     // everything below is only for the host
    if (m.t === 'set') return event.set(m);
    if (m.t === 'start') { const why = event.start(); if (why) send(line, { t: 'no', text: why }); return; }
    if (m.t === 'lobby') return event.lobby();
    if (m.t === 'kick') {
      const id = Number(m.id);
      if (event.remove(id)) for (const l of lines) if (l.id === id) { l.id = null; send(l, { t: 'no', text: 'The host removed you from this game.', full: true }); l.ws.close(); }
    }
  }

  /** The start of a match, or everything needed to walk in halfway. */
  const opening = (field, m) => ({
    t: 'match', field: field.id, kind: m.kind, map: m.map.id, tick: m.tick, length: m.length, round: field.round, left: r2(Math.max(0, field.until - event.clock)), state: field.state,
    who: [...m.all.values()].map(p => ({ id: p.id, team: p.team, most: p.most, ko: p.knockouts, falls: p.falls })),
    gifts: m.gifts.map(g => ({ ...g, u: r2(g.u), v: r2(g.v) })),
    shots: m.shots.map(s => ({ n: s.n, k: s.kind, id: s.by.id, u: r2(s.u), v: r2(s.v), aim: packAngle(Math.atan2(s.dv, s.du)), end: r2(s.end - s.gone) })),
  });
  /** Everybody's place: [id, u, v, aim, hearts, flags]. Flags: 1 out, 2 waiting to come back, 4 cannot be hurt, 8 away. */
  const places = m => [...m.all.values()].map(p => [p.id, Math.round(p.u * 100), Math.round(p.v * 100), packAngle(p.aim), p.hearts, (p.out ? 1 : 0) | (p.back ? 2 : 0) | (p.safe > 0 ? 4 : 0) | (p.away ? 8 : 0)]);
  const trim = e => (e.u === undefined ? e : { ...e, u: r2(e.u), v: r2(e.v), ...(e.end !== undefined ? { end: r2(e.end) } : {}) });

  return {
    event,
    get count() { return lines.size; }, get idle() { return idle; }, get silent() { return silent; },
    connect(ws) {
      const line = { ws, id: null, spare: null, match: null, since: null, told: -Infinity, wanted: null, heard: 0, last: beats };
      lines.add(line);
      ws.on('message', (data, binary) => {
        line.last = beats;
        if (binary || ++line.heard > RATE) return;
        let m;
        try { m = JSON.parse(data); } catch { return; }
        if (m && typeof m === 'object') hear(line, m);
      });
      ws.on('pong', () => { line.last = beats; });           // browsers answer a ping even when the page is in the background
      ws.on('error', () => {});
      ws.on('close', () => { lines.delete(line); if (line.id !== null && ![...lines].some(l => l.id === line.id)) gone.set(line.id, beats); });
      setTimeout(() => { if (line.id === null && line.spare === null) ws.close(); }, 10_000).unref();
    },
    tick() {
      beats++;
      event.tick();
      if (beats % TICKS === 0) { idle = lines.size ? 0 : idle + 1; for (const l of lines) l.heard = 0; }
      // Is everybody still there? A phone that lost its signal does not say goodbye.
      if (beats % (TICKS * 3) === 0) for (const l of lines) if (beats - l.last > SILENT * TICKS) { silent++; l.ws.terminate(); } else l.ws.ping();
      for (const [id, since] of gone) if (beats - since > AWAY * TICKS) { gone.delete(id); event.leave(id); }
      if (event.version !== sent) {
        sent = event.version;
        const text = JSON.stringify({ t: 'event', ...event.view() });
        for (const l of lines) if (l.id !== null) send(l, text);
      }
      if (beats % EVERY) return;
      const news = new Map();
      for (const f of event.fields) if (f.match) {
        const happened = f.match.take().map(trim), now = f.match.tick, log = (logs.get(f.match) ?? []).filter(([k]) => k > now - KEEP);
        for (const e of happened) log.push([now, e]);
        logs.set(f.match, log);
        news.set(f, { happened, where: places(f.match) });
      }
      const mine = me => (me ? { a: me.seq, w: r2(Math.min(me.wait, me.hold)), b: r2(me.back), g: me.wand === 'spark' ? undefined : [me.wand, me.ammo] } : {});
      for (const l of lines) {
        if (l.id === null) {                                 // a second line only repeats a match the phone already knows; q says which one
          const f = l.spare !== null && event.fieldFor(l.spare), m = f?.match;
          l.told = m?.tick ?? -Infinity;
          if (m?.all.has(l.spare)) { const { happened, where } = news.get(f); send(l, { t: 's', q: [f.id, f.round], k: m.tick, p: where, ...(happened.length ? { e: happened } : {}), ...mine(m.all.get(l.spare)) }); }
          continue;
        }
        const f = event.fieldFor(l.id, l.wanted), m = f?.match;
        if (!m) { l.match = null; continue; }
        const { where } = news.get(f), happened = l.since === null ? news.get(f).happened : logs.get(m).filter(([k]) => k > l.since).map(([, e]) => e), me = m.all.get(l.id), fresh = l.match !== m;
        l.since = null;
        if (fresh) { l.match = m; send(l, opening(f, m)); }
        send(l, { t: 's', k: m.tick, p: where, ...(happened.length && !fresh ? { e: happened } : {}), ...mine(me) });
      }
    },
    close() { for (const l of lines) l.ws.close(); },
  };
}
