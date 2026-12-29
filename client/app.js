// The pages around the game: home, waiting room and results. It also runs the picture.
import qrcode from 'qrcode-generator';
import { MAPS } from '../shared/maps.js';
import { SKINS, STEP } from '../shared/rules.js';
import { portraitOf } from './actors.js';
import { createControls } from './controls.js';
import { createHud } from './hud.js';
import { api, connect, memory } from './net.js';
import { openLibrary } from './pieces.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { createWorld } from './world.js';

const $ = s => document.querySelector(s), stage = $('#stage'), page = $('#page'), picture = $('#picture');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), title = s => s[0].toUpperCase() + s.slice(1);
const MODE = { standing: ['Last One Standing', 'Two random teams. The winners split into new teams, until the last 3 fight each other.'], knockouts: ['Most Knockouts', 'Everyone against everyone for 3 minutes. Fall, and you are back in 3 seconds.'] };
const wantsCode = (new URLSearchParams(location.search).get('g') ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);

let toastTimer = 0;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3500); }

// ---- open the art and draw one picture of every character
async function loadArt() {
  const [meta, res] = await Promise.all([fetch('pieces.json').then(r => r.json()), fetch(globalThis.DecompressionStream ? 'pieces.bin.gz' : 'pieces.bin')]);
  if (!res.ok) throw new Error('art');
  // some servers unpack the file on the way, so look at its first two bytes
  const raw = await res.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
  return openLibrary(meta, head[0] === 0x1f && head[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw);
}
let view, world, hud, controls;
const sound = createSound({ on: memory.get('sound') !== false }), faces = {};
try {
  const library = await loadArt();
  view = createRenderer(picture, library);
  view.resize(480, 270);
  for (const s of SKINS) faces[s] = portraitOf(view, s).toDataURL();
  world = createWorld(view, sound);
  hud = createHud($('#over'));
} catch (e) {
  console.error(e);
  page.innerHTML = '<div class="panel"><h2>The game could not start</h2><p>Your browser needs WebGL for this. Please update it, or try Chrome or Safari.</p></div>';
  throw e;
}

// ---- the stage always lies on its side. On an upright phone the page turns it, so it also works with the screen locked.
let size = [0, 0, 1], turned = false, scale = 1, backdrop = false;
const safeBox = Object.assign(document.createElement('div'), { style: 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)' });
document.body.append(safeBox);
let safe = { left: 0, right: 0, top: 0, bottom: 0 };
function fit() {
  backdrop = false;
  const W = innerWidth, H = innerHeight, dpr = Math.min(3, devicePixelRatio || 1);
  turned = playing && H > W * 1.05 && matchMedia('(pointer: coarse)').matches;
  const [w, h] = turned ? [H, W] : [W, H], big = !world.self() && w > 1000 && playing;
  size = [w, h, dpr];
  stage.classList.toggle('turned', turned);
  stage.style.width = `${w}px`; stage.style.height = `${h}px`;
  scale = view.resize(Math.round(w * dpr), Math.round(h * dpr), big ? 2.35 : 1) / dpr;
  picture.style.width = `${view.W * scale}px`; picture.style.height = `${view.H * scale}px`;
  const c = getComputedStyle(safeBox), [t, r, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(c[`padding${k}`]) || 0);
  safe = turned ? { top: r, right: b, bottom: l, left: t } : { top: t, right: r, bottom: b, left: l };
}
const spot = e => (turned ? [e.clientY, innerWidth - e.clientX, ...size] : [e.clientX, e.clientY, ...size]);
controls = createControls(stage, spot);
addEventListener('resize', () => fit());

// ---- state
let line = null, code = null, me = null, event = null, lost = false, playing = false, watchOnly = false, matchAt = 0, screen = '', people = new Map(), lock = null;
const field = () => event?.fields.find(f => f.id === world.match?.id), host = () => event?.people.find(p => p.id === me?.id)?.host;

function show(name, html) { if (screen !== name || page.dataset.html !== html) { const focus = document.activeElement?.id, at = page.querySelector('.table')?.scrollTop; page.innerHTML = html; page.dataset.html = html; if (focus) document.getElementById(focus)?.focus(); if (at) page.querySelector('.table')?.scrollTo(0, at); } screen = name; page.hidden = false; }
function setPlaying(on) {
  if (playing === on) return;
  playing = on;
  page.hidden = on;
  controls.clear();
  if (on) { world.setMap(world.match.name); navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); } else { world.close(); lock?.release().catch(() => {}); lock = null; }
  fit();
  tools();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) navigator.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); });

// ---- home
let skin = SKINS.includes(memory.get('skin')) ? memory.get('skin') : SKINS[Math.floor(Math.random() * SKINS.length)];
const skinButtons = () => `<fieldset><legend>Your character</legend><div class="skins">${SKINS.map(s => `<button type="button" data-skin="${s}" aria-pressed="${s === skin}" aria-label="${title(s)}" title="${title(s)}"><img src="${faces[s]}" alt="" width="56" height="62"></button>`).join('')}</div></fieldset>`;
function home() {
  setPlaying(false);
  show('home', `<form class="panel" id="join"><h1>Office Dungeon</h1><p class="soft">A magic shooter for the whole office. Everyone plays on their own phone.</p>
    <div class="field"><label for="name">Your name</label><input id="name" maxlength="12" autocomplete="nickname" enterkeyhint="go" placeholder="What colleagues call you" value="${esc(memory.get('name') ?? '')}"></div>
    ${skinButtons()}
    <div class="field"><label for="code">Game code</label><div class="row"><input id="code" class="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(wantsCode)}"><button class="fit ${wantsCode ? 'main' : ''}" style="width:auto">Join</button></div></div>
    <div class="or">or</div><div class="row"><button type="button" id="create" class="${wantsCode ? '' : 'main'}">Start a new game</button></div>
    <p class="small soft" style="margin:14px 0 0">Showing the game on a TV? Type the code and <button type="button" id="watch" style="min-height:32px;padding:2px 8px;font-size:14px">just watch</button></p></form>`);
}
const nameNow = () => { const n = $('#name')?.value.trim() ?? ''; if (n) memory.set('name', n); return n; };
function enter(c, watch) {
  code = c; watchOnly = watch;
  history.replaceState(null, '', `?g=${c}`);
  show('wait', '<p class="loading panel" role="status">Joining…</p>');
  line?.stop();
  line = connect(c, { name: memory.get('name') ?? '', skin, watch }, {
    message: hear, at: () => world.place(),
    state(s, text) {
      lost = s === 'lost';
      if (s === 'ended') { line = null; event = null; me = null; world.close(); home(); toast(text); }
    },
  });
}
async function join(watch = false) {
  const c = $('#code').value.toUpperCase().replace(/[^A-Z]/g, '');
  if (!watch && !nameNow()) { $('#name').focus(); return toast('Type your name first.'); }
  if (c.length < 4) { $('#code').focus(); return toast('Type the 4 letters of the game.'); }
  enter(c, watch);
}
async function create() {
  if (!nameNow()) { $('#name').focus(); return toast('Type your name first.'); }
  const b = $('#create');
  b.disabled = true; b.textContent = 'Opening your game…';
  try { const g = await api('/api/create', { method: 'POST' }); memory.set(`host:${g.code}`, g.hostKey); enter(g.code, false); } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Start a new game'; }
}

// ---- waiting room
const link = () => `${location.origin}/?g=${code}`;
let qr = null;
function lobby() {
  const mine = event.people.find(p => p.id === me.id), isHost = host(), set = event.settings, players = event.people.filter(p => !p.watch), watching = event.people.length - players.length;
  if (qr?.code !== code) { const q = qrcode(0, 'M'); q.addData(link()); q.make(); qr = { code, svg: q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }) }; }
  const invite = `<section class="invite">${isHost || mine?.watch ? qr.svg : ''}<p class="soft small" style="margin:0">Game code</p><p class="code">${code}</p><button data-do="share">Share the link</button></section>`;
  const settings = isHost ? `<h2>How to play</h2><div class="modes field">${Object.entries(MODE).map(([k, [n, d]]) => `<button id="mode-${k}" data-mode="${k}" aria-pressed="${set.mode === k}">${n}<span>${d}</span></button>`).join('')}</div>
    <div class="row field"><div><label for="map">Map</label><select id="map"><option value="random">A new one each round</option>${Object.entries(MAPS).map(([k, m]) => `<option value="${k}" ${set.map === k ? 'selected' : ''}>${m.name}</option>`).join('')}</select></div>
    <div><label for="bots">Computer players</label><select id="bots">${Array.from({ length: 12 }, (_, i) => `<option ${set.bots === i ? 'selected' : ''}>${i}</option>`).join('')}</select></div></div>`
    : `<h2>${MODE[set.mode][0]}</h2><p class="soft">${MODE[set.mode][1]}</p>`;
  const list = players.map(p => `<li class="${p.id === me.id ? 'me' : ''} ${p.on ? '' : 'off'}"><img src="${faces[p.skin]}" alt=""><b>${esc(p.name)}</b>${p.wins ? `<span class="tag" title="wins">★${p.wins}</span>` : ''}${p.host ? '<span class="tag">host</span>' : ''}${isHost && !p.host && !p.bot ? `<button data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button>` : ''}</li>`).join('');
  const arenas = Math.ceil(players.length / 12), why = players.length < 2 ? 'You need 2 players or more. Add computer players to try it alone.' : arenas > 1 ? `${players.length} players: ${arenas} arenas at the same time, then a final.` : '';
  show('lobby', `<div class="panel wide"><div class="lobby">${invite}<div>${settings}
    <h2>${players.length} ${players.length === 1 ? 'player' : 'players'}${watching ? ` <span class="soft small">and ${watching} watching</span>` : ''}</h2><ul class="people">${list}</ul>
    ${isHost ? `${why ? `<p class="small soft">${why}</p>` : ''}<button class="main" data-do="start" id="start" ${players.length < 2 ? 'disabled' : ''}>Start</button>` : '<p class="soft" role="status">Waiting for the host to start…</p>'}
    ${mine && !mine.watch ? `<details style="margin-top:16px"><summary class="small soft">Change my character</summary><div style="margin-top:10px">${skinButtons()}</div></details>` : ''}</div></div></div>`);
}
function results() {
  const who = id => event.people.find(p => p.id === id), { champion, table = [], mode } = event.last ?? {}, c = who(champion), rows = table.map(([id, ko]) => [who(id), ko]).filter(([p]) => p);
  show('results', `<div class="panel"><div class="champion">${c ? `<img src="${faces[c.skin]}" alt="${title(c.skin)}"><h1>${esc(c.name)}</h1><p>${c.id === me.id ? 'You win!' : 'wins!'} <span class="soft">${MODE[mode][0]}</span></p>` : '<h1>Game over</h1>'}</div>
    <ol class="table">${rows.map(([p, ko], i) => `<li class="${p.id === me.id ? 'me' : ''}"><i>${i + 1}</i><img src="${faces[p.skin]}" alt=""><b>${esc(p.name)}</b><span>${ko} ${ko === 1 ? 'knockout' : 'knockouts'}</span></li>`).join('')}</ol>
    ${host() ? '<button class="main" data-do="lobby" id="again">Play again</button>' : '<p class="soft" role="status">Waiting for the host…</p>'}</div>`);
}

// ---- what the server says
function hear(m) {
  if (m.t === 'you') { me = m; skin = m.skin; if (m.same) { outbox = []; line.send({ t: 'i', s: world.unanswered() }); } } else if (m.t === 'event') {
    event = m;
    event.at = performance.now();
    people = new Map(m.people.map(p => [p.id, p]));
    if (m.phase === 'lobby') { setPlaying(false); lobby(); } else if (m.phase === 'done') { setPlaying(false); results(); } else if (playing) tools(); else if (!world.match) show('wait', '<p class="loading panel" role="status">Finding your arena…</p>');
  } else if (m.t === 'match') { outbox = []; world.open(m, me.id, people); matchAt = performance.now(); if (playing) { controls.clear(); fit(); tools(); } else setPlaying(true); } else if (m.t === 's') world.snapshot(m); else if (m.t === 'no') toast(m.text);
}

// ---- buttons over the arena
function tools() {
  const box = $('#tools'), out = playing && (!world.self() || !world.up(world.self()) && world.match.kind !== 'knockouts'), others = event?.fields.filter(f => f.state !== 'done') ?? [];
  const html = !playing ? '' : `${out ? '<button data-do="next">Watch someone else</button>' : ''}${!world.self() && others.length > 1 ? others.map(f => `<button data-field="${f.id}" aria-pressed="${f.id === world.match.id}">Arena ${f.number}</button>`).join('') : ''}${out && document.documentElement.requestFullscreen && !document.fullscreenElement ? '<button data-do="full">Full screen</button>' : ''}${out ? `<button data-do="sound">Sound ${sound.on ? 'on' : 'off'}</button>` : ''}`;
  if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
}

/** The big words in the middle of the arena. */
function message() {
  const m = world.match, f = field(), mine = world.self(), size = m.players.size, half = [...m.players.values()].filter(p => p.team === 0).length;
  const kind = m.kind === 'teams' ? `${half} v ${size - half}` : m.kind === 'solo' ? (size === 2 ? 'Final duel' : `Last ${size}`) : 'Most Knockouts';
  if (m.ended || f?.state === 'show') {
    const w = m.ended?.winners ?? f.score?.winners ?? [], names = w.map(id => m.players.get(id)?.name).filter(Boolean), won = w.includes(m.me), arenas = event.fields.length;
    const place = f?.score ? f.score.ranking.findIndex(r => r.id === m.me) + 1 : 0;
    if (m.kind === 'teams') return { title: won ? 'Your team wins!' : mine ? 'Your team is out' : `${m.ended?.team === 0 ? 'Green' : 'Red'} team wins!`, colour: won ? '#4fe39a' : '#fff6e0', lines: [won ? 'Next: the winners fight again' : names.join(', ')] };
    if (m.kind === 'solo') return { title: won ? 'You win!' : `${names[0]} wins!`, colour: '#ffd75e', lines: arenas > 1 ? ['This arena’s winner goes to the final'] : [] };
    return { title: won ? 'You win!' : `${names[0]} wins!`, colour: '#ffd75e', lines: place && !won ? [`You came ${place}${['st', 'nd', 'rd'][place - 1] ?? 'th'}`] : [] };
  }
  if (m.tick < 0) {
    const s = Math.ceil(-m.tick * STEP), wait = f?.state === 'break' ? Math.max(0, f.left - (performance.now() - event.at) / 1000) : 0;
    if (f?.state === 'break') return { title: kind, lines: [`${MAPS[m.name].name}${event.fields.length > 1 ? ` · Arena ${f.number}` : ''}`, mine ? (m.kind === 'teams' ? `With you: ${[...m.players.values()].filter(p => world.friend(p) && p !== mine).map(p => p.name).join(', ') || 'nobody, but you have more hearts'}` : 'Everyone else is an opponent') : 'You are watching', turned ? 'Hold your phone sideways' : wait > 0 ? `Starts in ${Math.ceil(wait) + 3}` : ''] };
    return { title: String(s), size: 64, colour: '#ffd75e' };
  }
  if (m.tick < 24) return { title: 'Go!', size: 52, colour: '#4fe39a' };
  if (mine && !world.up(mine)) return m.kind === 'knockouts' ? { title: `Back in ${Math.max(1, Math.ceil(m.back))}`, size: 28 } : mine.fell < 3 ? { title: 'You are out', size: 34, lines: m.kind === 'teams' ? ['Your team can still win it for you'] : [] } : null;
  return null;
}

// ---- clicks
document.addEventListener('click', e => {
  sound.unlock();
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'create') create();
  else if (b.id === 'watch') join(true);
  else if (b.dataset.skin) { skin = b.dataset.skin; memory.set('skin', skin); for (const o of page.querySelectorAll('[data-skin]')) o.setAttribute('aria-pressed', o === b); if (event) line.send({ t: 'me', skin }); } else if (b.dataset.mode) line.send({ t: 'set', mode: b.dataset.mode });
  else if (b.dataset.kick) line.send({ t: 'kick', id: Number(b.dataset.kick) });
  else if (b.dataset.field) line.send({ t: 'watch', field: b.dataset.field });
  else if (b.dataset.do === 'start' || b.dataset.do === 'lobby') line.send({ t: b.dataset.do });
  else if (b.dataset.do === 'next') world.nextView();
  else if (b.dataset.do === 'full') document.documentElement.requestFullscreen?.().then(tools, () => {});
  else if (b.dataset.do === 'sound') { memory.set('sound', sound.toggle()); tools(); } else if (b.dataset.do === 'share') { if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: 'Office Dungeon', url: link() }).catch(() => {}); else navigator.clipboard?.writeText(link()).then(() => toast('Link copied.'), () => toast(link())); }
});
stage.addEventListener('pointerdown', () => sound.unlock());
document.addEventListener('submit', e => { e.preventDefault(); sound.unlock(); join(); });
document.addEventListener('change', e => { if (e.target.id === 'map') line.send({ t: 'set', map: e.target.value }); if (e.target.id === 'bots') line.send({ t: 'set', bots: Number(e.target.value) }); });

// ---- the clock: my steps 30 times a second, the picture as often as the screen allows
let before = performance.now(), rest = 0, outbox = [];
function tickMe() {
  const input = controls.read();
  if (input.at) input.at = { px: input.at.x / scale, py: input.at.y / scale };
  const s = world.step(input);
  if (s) outbox.push(s);
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.1, (now - before) / 1000), t = now / 1000;
  before = now;
  if (playing && world.match) {
    rest = Math.min(rest + dt, STEP * 4);
    while (rest >= STEP) { rest -= STEP; tickMe(); }
    // two steps in one message, 15 messages a second: easier on the Wi-Fi
    if (outbox.length > 1) { line?.send({ t: 'i', s: outbox }); outbox = []; }
    world.frame(dt, t, rest / STEP, !world.self() && size[0] > 1000);
    hud.draw({ size, scale, view, world, controls, safe, big: message(), lost });
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) tools();
  } else {
    // behind the menus: one still picture. It costs nothing, so choosing a character is smooth on every phone
    if (backdrop) return;
    backdrop = true;
    view.look(0, 0);
    view.draw(0, 0);
    $('#over').getContext('2d').clearRect(0, 0, 9999, 9999);
  }
}
world.setMap('village');
fit();
await document.fonts.load('600 20px "Pixelify Sans"').catch(() => {});
if (wantsCode && memory.get(`token:${wantsCode}`)) enter(wantsCode, false); else home();
requestAnimationFrame(loop);
if (new URLSearchParams(location.search).has('debug')) globalThis.game = { view, world, controls, get event() { return event; } };
