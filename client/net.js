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

/** on: { message(m), state('open' | 'lost' | 'ended', text) } */
export function connect(code, hello, on) {
  let ws = null, tries = 0, over = false, timer = 0, heard = 0, address = null, token = memory.get(`token:${code}`);
  const hostKey = memory.get(`host:${code}`);
  const stop = text => { over = true; clearTimeout(timer); clearInterval(watch); ws?.close(); if (text) on.state('ended', text); };
  async function open() {
    try {
      // the first try after a cut goes straight back to the same address, so a short break costs very little
      if (!address || tries !== 1) address = new URL((await api(`/api/find?code=${code}`)).url, location.href.replace(/^http/, 'ws'));
      if (over) return;
      ws = new WebSocket(address);
      const mine = ws;
      ws.onopen = () => { heard = Date.now(); ws.send(JSON.stringify({ t: 'hello', token, key: hostKey, ...hello })); };
      ws.onmessage = e => {
        if (mine !== ws) return;
        heard = Date.now();
        const m = JSON.parse(e.data);
        if (m.t === 'you') { token = m.token; memory.set(`token:${code}`, token); tries = 0; on.state('open'); }
        if (m.t === 'no' && (m.full || m.moved)) return stop(m.text);
        on.message(m);
      };
      ws.onclose = () => { if (mine === ws) again(); };
    } catch (e) {
      if (e.status === 404) return stop('This game has ended, or the code is wrong.');
      again();
    }
  }
  function again() {
    if (over) return;
    ws = null;
    on.state('lost');
    clearTimeout(timer);
    timer = setTimeout(open, tries++ ? Math.min(4000, 200 * 2 ** tries) : 0);
  }
  // A phone that changed network may not notice that the line is dead.
  const watch = setInterval(() => {
    if (ws?.readyState !== 1) return;
    if (Date.now() - heard > 6000) { const old = ws; ws = null; old.close(); again(); } else ws.send('{"t":"ping"}');
  }, 2000);
  addEventListener('online', () => { if (!over && !ws) { clearTimeout(timer); open(); } });
  open();
  return { send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }, stop };
}
