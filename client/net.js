// The line to the game server. When it drops, it comes back by itself and picks up the same player.
const KEY = 'office-dungeon';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
let saved = load();
/** Small things this phone remembers: your name, your character, and the secret that proves a player is yours. */
export const memory = {
  get: name => saved[name],
  set(name, value) { saved = { ...load(), [name]: value }; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private window: works until the page is closed */ } },
};

export async function api(path, options) {
  const res = await fetch(path, options), body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error ?? 'Something went wrong. Please try again.'), { status: res.status });
  return body;
}

/**
 * on: { message(m), state('open' | 'lost' | 'ended', text), at() }
 * Two lines to two addresses are open. Both bring the picture of the match and both carry my steps, so one may be cut without a hiccup.
 * Addresses fail in groups. If both lines die together they were in the same group, and the second line moves to another address.
 * Everything else (who is here, a new round) goes over the first line. When that one is quiet, the second takes its place.
 */
export function connect(code, hello, on) {
  let ws = null, spare = null, where = [], second = 1, fell = 0, tries = 0, over = false, timer = 0, warn = 0, known = false, tested = false, picture = 0, token = memory.get(`token:${code}`);
  const hostKey = memory.get(`host:${code}`), say = (s, m) => { if (s?.readyState === 1) s.send(JSON.stringify(m)); };
  const heard = new WeakMap(), quiet = s => Date.now() - (heard.get(s) ?? 0);
  const stop = text => { over = true; clearTimeout(timer); clearTimeout(warn); clearInterval(watch); ws?.close(); spare?.close(); if (text) on.state('ended', text); };
  const dial = address => { const s = new WebSocket(address); heard.set(s, Date.now()); return s; };

  /** Make this the first line. */
  function use(socket) {
    ws = socket;
    known = false;
    tested = ws.readyState === 1;                            // it was the second line until now, so silence means the same as before
    ws.onmessage = e => {
      heard.set(socket, Date.now());
      if (socket !== ws) return;
      const m = JSON.parse(e.data);
      if (m.t === 's') picture = Date.now();
      if (m.t === 'you') { known = true; token = m.token; memory.set(`token:${code}`, token); tries = 0; clearTimeout(warn); warn = 0; on.state('open'); keepSpare(); }
      if (m.t === 'no' && (m.full || m.moved)) return stop(m.text);
      on.message(m);
    };
    ws.onclose = () => { if (socket === ws) next(); };
    const greet = () => { if (!tested) heard.set(socket, Date.now()); say(socket, { t: 'hello', token, key: hostKey, at: on.at(), ...hello }); };
    if (ws.readyState === 1) greet(); else ws.onopen = greet;
  }
  function keepSpare() {
    if (over || spare || !where[1]) return;
    const mine = spare = dial(ws?.url === where[second] ? where[0] : where[second]);
    mine.onopen = () => say(mine, { t: 'spare', token });
    mine.onmessage = e => { heard.set(mine, Date.now()); const m = JSON.parse(e.data); if (m.t === 's') { picture = Date.now(); on.message(m); } };
    mine.onclose = () => dropSpare(mine);
  }
  function dropSpare(mine) { if (spare !== mine) return; spare = null; fell = Date.now(); mine.onclose = null; mine.close(); setTimeout(keepSpare, 500); }
  /** The first line is gone: the second takes its place, or else open a new one. */
  function next() {
    if (over) return;
    const old = ws;
    ws = null;
    old?.close();
    if (!warn) warn = setTimeout(() => on.state('lost'), 1500);                               // short breaks are nobody's business
    if (spare?.readyState === 1 && quiet(spare) < 700) { const s = spare; spare = null; return use(s); }
    if (spare || Date.now() - fell < 2000) second = second % (where.length - 1) + 1;                          // both at once
    if (spare) dropSpare(spare);
    clearTimeout(timer);
    timer = setTimeout(open, tries++ ? Math.min(4000, 200 * 2 ** tries) : 0);
  }
  async function open() {
    try {
      // the first try after a cut goes straight back to the same address
      if (!where.length || tries !== 1) { const { url, spares = [] } = await api(`/api/find?code=${code}`); where = [url, ...spares].map(u => new URL(u, location.href.replace(/^http/, 'ws')).href); }
      if (!over && !ws) use(dial(where[0]));
    } catch (e) {
      if (e.status === 404) return stop('This game has ended, or the code is wrong.');
      next();
    }
  }
  // A dead line says nothing, not even goodbye. Both lines are asked for a sign of life twice a second.
  let looked = Date.now(), beat = 0;
  const watch = setInterval(() => {
    const slept = Date.now() - looked > 1800;                // a page in the background is woken rarely: ask first, judge later
    looked = Date.now();
    if (slept) { for (const s of [ws, spare]) if (s) heard.set(s, looked); }
    const match = Date.now() - picture < 3000;               // pictures come 15 times a second, so in a match silence is noticed sooner
    if (spare?.readyState === 1 && quiet(spare) > (match ? 1100 : 2500)) dropSpare(spare);
    if (ws && quiet(ws) > (ws.readyState !== 1 ? 5000 : (known || tested) && match ? 900 : 2500)) return next();
    if (++beat % 2) return;
    say(ws, { t: 'ping' });
    say(spare, { t: 'ping' });
  }, 250);
  addEventListener('online', () => { if (!over && !ws) { clearTimeout(timer); open(); } });
  open();
  return { send(m) { say(ws, m); if (m.t === 'i') say(spare, m); }, stop };
}
