// The game server: one process holds one or more office events and talks to every phone over a WebSocket.
//
//   node server/main.js                     on your own computer: also serves the page, and anyone can open an event
//   EVENT_CODE, HOST_KEY set                on Vercel: runs exactly one event, opened by api/create.js
import { randomBytes, randomInt } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { TICKS } from '../shared/rules.js';
import { createHub } from './hub.js';

const PORT = Number(process.env.PORT) || 3000, DIST = join(import.meta.dirname ?? '.', '..', 'dist'), ONE = process.env.EVENT_CODE;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.gz': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
const LETTERS = 'BCDFGHJKLMNPQRSTVWX';                      // no vowels, so a code never spells a word, and no Z, which looks like a 2 in this font
const newCode = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

const hubs = new Map(), open = (code, hostKey) => { const h = createHub({ code, hostKey }); hubs.set(code, h); return h; };
if (ONE) open(ONE, process.env.HOST_KEY);

const json = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(body)); };
const answer = (req, res) => {
  const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname);
  if (path === '/health') return json(res, 200, { ok: true, people: [...hubs.values()].reduce((n, h) => n + h.count, 0), silent: [...hubs.values()].reduce((n, h) => n + h.silent, 0), up: Math.round(process.uptime()), slowest: Math.round(slowest), clock: [...hubs.values()][0]?.event.clock, load: process.cpuUsage() });
  if (ONE) return json(res, 404, { error: 'Not here.' });
  if (path === '/api/create' && req.method === 'POST') {
    if (hubs.size >= 20) return json(res, 503, { error: 'Too many games are open. Try again later.' });
    let code = newCode();
    while (hubs.has(code)) code = newCode();
    const hostKey = randomBytes(16).toString('hex');
    open(code, hostKey);
    return json(res, 200, { code, hostKey });
  }
  if (path === '/api/find') {
    const code = String(url.searchParams.get('code')).toUpperCase();
    return hubs.has(code) ? json(res, 200, { url: `/play/${code}`, spares: [1, 2, 3].map(n => `/play/${code}?${n}`) }) : json(res, 404, { error: 'No game has this code.' });
  }
  const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
  if (!file.startsWith(DIST + sep) || !existsSync(file) || !statSync(file).isFile()) return json(res, 404, { error: 'Not found.' });
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  createReadStream(file).pipe(res);
};

const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
const upgrade = (req, socket, head) => {
  const code = /^\/play\/([A-Z]{4,6})$/.exec(new URL(req.url, 'http://x').pathname)?.[1], hub = hubs.get(code);
  if (!hub) { socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); return; }
  sockets.handleUpgrade(req, socket, head, ws => hub.connect(ws));
};
/** The same game on a few more ports. On Vercel every port has its own address, so a phone can keep a spare line on another route. */
const serve = port => createServer(answer).on('upgrade', upgrade).listen(port);
for (const port of process.env.SPARE_PORTS?.split(',') ?? []) serve(port);

// A steady clock: if the computer was busy, the missed steps are made up, but never more than a quarter of a second.
let last = performance.now(), debt = 0, slowest = 0;
setInterval(() => {
  const now = performance.now();
  slowest = Math.max(slowest, now - last);
  debt = Math.min(debt + (now - last) / 1000 * TICKS, TICKS / 4);
  last = now;
  for (; debt >= 1; debt--) for (const h of hubs.values()) h.tick();
}, 1000 / TICKS / 2);

// Close what nobody uses. On Vercel the game stops here, and api/create.js frees the machine when it needs the place.
setInterval(() => {
  for (const [code, h] of hubs) if (h.idle > 10 * 60) { hubs.delete(code); h.close(); if (ONE) process.exit(0); }
}, 10_000).unref();

serve(PORT).on('listening', () => {
  if (ONE) return console.log(`Event ${ONE} is open on port ${PORT}`);
  const lan = Object.values(networkInterfaces()).flat().find(n => n.family === 'IPv4' && !n.internal)?.address;
  console.log(`On this computer:  http://localhost:${PORT}\nPhones on your Wi-Fi: http://${lan ?? 'your-ip'}:${PORT}`);
});
