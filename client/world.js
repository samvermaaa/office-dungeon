// The match as this phone sees it.
// Your own steps are shown at once and corrected when the server answers. Everybody else is shown a moment late, so they move smoothly.
import { openMap } from '../shared/maps.js';
import { flight, nearest, touches, walk } from '../shared/move.js';
import { openAngle, packAngle, PLAYER, RING, SHOT, STEP, TICKS, TIME, WANDS } from '../shared/rules.js';
import { makeActor, poseGift, posePlayer } from './actors.js';
import { faceTo, turnBetween } from './aim.js';
import { dressMap } from './dress.js';
import { GROUP } from './pieces.js';

const LATE = 3.6;                                            // others are shown this many steps behind, about 0.12 seconds
const OUT = 1, GONE = 2, SAFE = 4, AWAY = 8;
const buzz = pattern => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(pattern); };
const COLOUR = { heart: ['error', 'petal'], triple: ['mint', 'petal'], long: ['water', 'petal'], blast: ['lamp', 'autumn', 'shell'] };

export function createWorld(view, sound) {
  const fx = view.effects, dressed = new Map();
  let m = null, shown = null, last = 0, watching = null;

  function setMap(id) {
    if (shown === id) return;
    if (!dressed.has(id)) dressed.set(id, dressMap(id));
    view.setMap(dressed.get(id));
    shown = id;
  }
  function close() {
    if (!m) return;
    for (const p of m.players.values()) p.actor.remove();
    for (const g of m.gifts.values()) g.actor.remove();
    m = null;
    fx.clear();
  }

  /** `people`: id to { name, skin }. `me`: my own id. */
  function open(msg, me, people) {
    close();
    setMap(msg.map);
    m = {
      id: msg.field, round: msg.round, kind: msg.kind, map: openMap(msg.map), name: msg.map, length: msg.length, me, tick: msg.tick, seenTick: -1e9, clock: msg.tick, offset: null, moving: false, players: new Map(), gifts: new Map(), shots: [], late: [], feed: [],
      seq: 0, steps: [], ack: 0, wait: 0, back: 0, wand: 'spark', ammo: 0, body: null, slip: [0, 0], aim: 0, autoFor: 0, want: 0, shake: 0, cam: null, ended: null,
    };
    msg.who.forEach((w, i) => {
      const who = people.get(w.id) ?? { name: '?', skin: 'knight' };
      m.players.set(w.id, { ...w, i, name: who.name, skin: who.skin, bot: who.bot, hearts: w.most, flags: 0, hist: [], u: 0, v: 0, aim: 0, face: 0, run: 0, phase: i * 1.7, shot: 9, fell: null, flash: 0, hidden: false, cheer: false, actor: makeActor(view, who.skin, i) });
    });
    for (const g of msg.gifts) addGift(g);
    for (const s of msg.shots) addShot(s);
    watching = null;
  }
  const self = () => m?.players.get(m.me), up = p => p && !(p.flags & (OUT | GONE));
  const side = () => self()?.team ?? 0;
  const friend = p => p.id === m.me || (m.kind === 'teams' && p.team === side());

  function addGift(g) { if (!m.gifts.has(g.n)) m.gifts.set(g.n, { ...g, actor: view.actor(`gift_${g.kind}`, GROUP.monster, 'shade.gift') }); }
  function addShot({ n, k, id, u, v, aim, end, seq }) {
    const a = openAngle(aim), s = { n, kind: k, id, seq, u, v, du: Math.cos(a), dv: Math.sin(a), gone: 0, end, ramp: friend(m.players.get(id) ?? {}) ? 'mint' : 'error' };
    m.shots.push(s);
    return s;
  }
  function burst(kind, u, v, ramp) {
    if (kind === 'blast') { fx.wave(u, v, WANDS.blast.splash, 'lamp'); fx.burst(u, v, .8, 18, ['lamp', 'autumn', 'error'], { speed: 7, up: 6, size: 4 }); near('slam', u, v); m.shake = Math.max(m.shake, 5 - Math.hypot(u - m.cam?.u, v - m.cam?.v) * .3); }
    else fx.burst(u, v, .9, 6, [ramp, 'petal'], { speed: 4, up: 3, life: .3 });
  }
  const near = (name, u, v) => { if (!m.cam || Math.hypot(u - m.cam.u, v - m.cam.v) < 15) sound.play(name); };

  // ---- what the server says
  function happen(e) {
    const p = m.players.get(e.id), by = m.players.get(e.by);
    if (e.e === 'go') sound.play('wake');
    else if (e.e === 'shot') {
      if (e.id === m.me) { const s = m.shots.find(o => o.n === null && Math.abs(o.seq - e.seq) <= 3); if (s) { s.n = e.n; return; } }
      addShot(e);
      if (p) { p.shot = 0; near(e.k === 'blast' ? 'leap' : 'spit', e.u, e.v); }
    } else if (e.e === 'hit') {
      const i = m.shots.findIndex(s => s.n === e.n);
      if (i >= 0) { const [s] = m.shots.splice(i, 1); if (!s.spent) burst(e.k, e.u, e.v, s.ramp); }
    } else if (e.e === 'hurt') {
      if (!p) return;
      p.hearts = e.hearts;
      p.flash = .12;
      if (e.id === m.me) { sound.play('hurt'); m.shake = 4; buzz(40); } else near('hit', e.u, e.v);
      if (e.by === m.me) m.landed = .25;
    } else if (e.e === 'fall') {
      if (!p) return;
      p.fell = 0; p.falls++;
      if (by) by.ko++;
      fx.burst(e.u, e.v, 1, 16, [friend(p) ? 'mint' : 'error', 'petal', 'gold'], { speed: 5, up: 7, size: 4, life: .7 });
      m.feed.push({ by: by?.id ?? null, id: p.id, t: 4.5 });
      if (m.feed.length > 4) m.feed.shift();
      if (p.id === m.me) { sound.play('fall'); buzz([60, 40, 90]); } else if (e.by === m.me) { sound.play('chest'); m.scored = 1.2; m.scoredName = p.name; } else near('beaten', e.u, e.v);
    } else if (e.e === 'back') {
      if (!p) return;
      Object.assign(p, { fell: null, hearts: p.most, hist: p.hist.slice(-1), u: e.u, v: e.v });
      fx.wave(e.u, e.v, 1.6, friend(p) ? 'mint' : 'error');
      if (p.id === m.me) sound.play('revert');
    } else if (e.e === 'heal') { if (p) p.hearts = e.hearts; } else if (e.e === 'gift') { addGift(e); fx.wave(e.u, e.v, 1.1, 'gold'); } else if (e.e === 'take') {
      m.gifts.get(e.n)?.actor.remove();
      m.gifts.delete(e.n);
      if (p) p.hearts = Math.max(p.hearts, e.hearts);
      fx.burst(e.u, e.v, .7, 10, COLOUR[e.kind], { speed: 3, up: 6 });
      if (e.id === m.me) sound.play(e.kind === 'heart' ? 'revert' : 'commit');
    } else if (e.e === 'end') {
      m.ended = { winners: e.winners, team: e.team };
      for (const id of e.winners) { const w = m.players.get(id); if (w) w.cheer = true; }
      sound.play(e.winners.includes(m.me) ? 'win' : 'open');
    }
  }
  function snapshot(s) {
    if (!m || (s.q && (s.q[0] !== m.id || s.q[1] !== m.round)) || s.k <= m.seenTick) return;         // both lines bring every picture: the first one counts
    m.seenTick = s.k;
    const now = performance.now() / 1000 * TICKS, sample = now - s.k;
    m.moving = s.k !== m.tick;
    m.offset = m.offset === null || !m.moving || Math.abs(sample - m.offset) > 15 ? sample : m.offset + (sample - m.offset) * (sample < m.offset ? .25 : .04);
    m.tick = s.k;
    for (const [id, u, v, aim, hearts, flags] of s.p) {
      const p = m.players.get(id);
      if (!p) continue;
      p.hist.push([s.k, u / 100, v / 100, openAngle(aim), flags, hearts]);
      if (p.hist.length > 12) p.hist.shift();
    }
    // my own shots and wounds should not wait; the rest is shown together with the late picture of everybody else
    for (const e of s.e ?? []) if (e.id === m.me && e.e !== 'hit') happen(e); else if (e.e === 'hit' && m.shots.some(o => o.n === e.n && o.id === m.me)) happen(e); else m.late.push([s.k, e]);
    if (s.a !== undefined) correct(s);
  }

  // ---- my own steps, shown before the server answers
  const canWalk = () => m.tick >= -4 && up(self()) && !m.ended;
  function correct(s) {
    const p = self(), h = p.hist.at(-1), was = p.flags;
    p.flags = h[4]; p.hearts = h[5];
    m.steps = m.steps.filter(x => x[0] > s.a);
    m.seq = Math.max(m.seq, s.a);
    [m.wand, m.ammo] = s.g ?? ['spark', 0];
    m.back = s.b;
    m.wait = s.w;
    const before = m.body, body = { u: h[1], v: h[2] };
    if (!(p.flags & (OUT | GONE))) for (const [, x, y, , fire] of m.steps) { if (s.k >= 0) walk(m.map, body, x / 100, y / 100); if (fire && m.wait <= 0) m.wait = WANDS[m.wand].wait; m.wait = Math.max(0, m.wait - STEP); }
    if (before && !((was ^ p.flags) & (OUT | GONE))) {
      const du = before.u - body.u, dv = before.v - body.v;
      if (Math.hypot(du, dv) < 2.5) m.slip = [m.slip[0] + du, m.slip[1] + dv]; else m.slip = [0, 0];
    } else m.slip = [0, 0];
    if (!before) m.aim = h[3];
    m.prev = { ...body };
    m.body = body;
  }
  const foes = () => [...m.players.values()].filter(o => !friend(o) && up(o) && o.fell === null);
  /** One thirtieth of a second of my own playing. Returns the step to send, or null while there is nothing to do. */
  function step(input) {
    const p = self();
    if (!m?.body || !p || !canWalk()) { if (m) m.want = 0; return null; }
    const { range } = WANDS[m.wand], { sinE } = view;
    let { x, y, fire } = input, aim = m.aim, sure = false;
    if (input.aim) { aim = Math.atan2(-input.aim[1] / sinE, input.aim[0]); sure = true; } else if (input.at) { const [px, py] = view.onScreen(m.body.u, m.body.v, .9); aim = Math.atan2((py - input.at.py) / sinE, input.at.px - px); }
    else if (Math.hypot(x, y) > .15) aim = Math.atan2(y, x);
    if (sure) {                                              // thumbs are not precise: a shot that would nearly hit is turned a little
      let best = .15;
      for (const o of foes()) { const d = Math.hypot(o.u - m.body.u, o.v - m.body.v), a = Math.atan2(o.v - m.body.v, o.u - m.body.u), off = Math.abs(turnBetween(aim * 180 / Math.PI, a * 180 / Math.PI)) * Math.PI / 180; if (d < range && off < best && nearest(m.map, m.body, [o], range)) { best = off; input.lock = a; } }
      if (input.lock !== undefined) aim = input.lock;
    }
    if (input.auto) m.want = 8;
    if (m.want > 0) { const o = nearest(m.map, m.body, foes(), range); if (o) aim = Math.atan2(o.v - m.body.v, o.u - m.body.u); fire = true; m.want--; }
    m.aim = aim;
    m.aiming = sure || !!input.at;
    const s = [++m.seq, Math.round(x * 100), Math.round(y * 100), packAngle(aim), fire && m.tick >= 0 ? 1 : 0];
    if (s[4]) s.push(Math.round(m.clock));                   // which moment my screen shows, so the server can judge the shot by what I see
    m.steps.push(s);
    if (m.steps.length > 45) m.steps.shift();
    m.prev = { ...m.body };
    if (m.tick >= 0) walk(m.map, m.body, s[1] / 100, s[2] / 100);
    if (s[4] && m.wait <= 0) {
      const wand = WANDS[m.wand], a0 = openAngle(s[3]);
      m.wait = wand.wait;
      m.want = 0;
      p.shot = 0;
      sound.play(m.wand === 'blast' ? 'leap' : 'spit');
      for (const turn of wand.fan) {
        const a = a0 + turn, u = m.body.u + Math.cos(a) * SHOT.from, v = m.body.v + Math.sin(a) * SHOT.from;
        addShot({ n: null, k: m.wand, id: m.me, u, v, aim: packAngle(a), end: flight(m.map, u, v, Math.cos(a), Math.sin(a), wand.range), seq: s[0] });
      }
    }
    m.wait = Math.max(0, m.wait - STEP);
    return s;
  }

  // ---- drawing
  /** `part`: how far we are between two of my own steps, 0 to 1. */
  function frame(dt, t, part, big) {
    if (!m) return;
    const target = m.offset === null ? m.tick : Math.min(m.tick, performance.now() / 1000 * TICKS - m.offset - LATE);
    m.clock = Math.max(m.clock, target);
    if (!m.moving && m.clock < m.tick) m.clock = Math.min(m.tick, m.clock + dt * TICKS);
    while (m.late.length && m.late[0][0] <= m.clock + .01) happen(m.late.shift()[1]);
    for (const p of m.players.values()) {
      const from = [p.u, p.v];
      let aim = p.aim;
      if (p.id === m.me && m.body && up(p)) {
        const k = Math.exp(-dt * 14), a = m.prev ?? m.body;
        m.slip = [m.slip[0] * k, m.slip[1] * k];
        p.u = a.u + (m.body.u - a.u) * part + m.slip[0]; p.v = a.v + (m.body.v - a.v) * part + m.slip[1];
        aim = m.aim;
      } else if (p.hist.length) {
        let b = p.hist.length - 1;
        while (b > 0 && p.hist[b - 1][0] >= m.clock) b--;
        const B = p.hist[b], A = p.hist[b - 1] ?? B, far = Math.hypot(B[1] - A[1], B[2] - A[2]) > 3, k = far || B[0] === A[0] ? 1 : Math.max(0, Math.min(1, (m.clock - A[0]) / (B[0] - A[0])));
        p.u = A[1] + (B[1] - A[1]) * k; p.v = A[2] + (B[2] - A[2]) * k;
        aim = B[3];
        if (p.id !== m.me) { p.flags = B[4]; p.hearts = B[5]; }
      }
      const speed = Math.hypot(p.u - from[0], p.v - from[1]) / Math.max(dt, .001);
      p.run += (Math.min(1, speed > 40 ? 0 : speed / PLAYER.speed) - p.run) * Math.min(1, dt * 14);
      p.phase += dt * (4 + 9 * p.run);
      p.aim = aim;
      const goal = p.cheer ? faceTo(0, -1) : faceTo(Math.cos(aim), Math.sin(aim));
      p.face += turnBetween(p.face, goal) * Math.min(1, dt * 18);
      p.shot += dt;
      p.flash = Math.max(0, p.flash - dt);
      if (p.fell !== null) p.fell += dt; else if (p.flags & (OUT | GONE)) p.fell = 9;
      if (!(p.flags & (OUT | GONE)) && p.fell > 1.5) p.fell = null;
      p.hidden = p.fell > 1 || (!!(p.flags & AWAY) && Math.floor(t * 2) % 2 === 0) || (!!(p.flags & SAFE) && Math.floor(t * 12) % 2 === 0);
      p.actor.show(!p.hidden);
      if (!p.hidden) { p.actor.flash(p.flash > 0); posePlayer(view, p.actor, p, t); }
    }
    for (const s of m.shots) {
      const go = Math.min(WANDS[s.kind].speed * dt, s.end - s.gone);
      // my own shot is ahead of the server: let it stop where I see it hit
      const hit = s.id === m.me && !s.spent ? foes().map(o => touches(o, s, go)).filter(a => a !== null) : [], far = hit.length ? Math.min(...hit) : go;
      s.u += s.du * far; s.v += s.dv * far; s.gone += far;
      if (hit.length) { s.spent = true; burst(s.kind, s.u, s.v, s.ramp); }
      if (s.gone >= s.end - .001 && !s.spent) { s.spent = true; burst(s.kind, s.u, s.v, s.ramp); }
      if (s.spent) s.old = (s.old ?? 0) + dt;
    }
    m.shots = m.shots.filter(s => !(s.old > .8));
    for (const g of m.gifts.values()) poseGift(view, g.actor, g, t);
    for (const f of m.feed) f.t -= dt;
    m.feed = m.feed.filter(f => f.t > 0);
    m.landed = Math.max(0, (m.landed ?? 0) - dt);
    m.scored = Math.max(0, (m.scored ?? 0) - dt);
    m.shake = Math.max(0, m.shake - dt * 14);
    fx.tick(dt);

    // camera: me, or somebody still playing
    const me = self(), alive = [...m.players.values()].filter(p => up(p) || p.cheer);
    let eye = me && (up(me) || m.kind === 'knockouts' || me.fell < 1.4) ? me : null;
    if (!eye) { if (!alive.some(p => p.id === watching)) watching = (alive.find(p => friend(p)) ?? alive[0])?.id ?? null; eye = m.players.get(watching) ?? { u: 0, v: 0 }; }
    m.eye = eye.id ?? null;
    let goal = big && !me ? { u: 0, v: -.6 } : { u: eye.u, v: eye.v + .6 };
    if (eye === me && up(me) && m.aiming) goal = { u: goal.u + Math.cos(m.aim) * 1.4, v: goal.v + Math.sin(m.aim) * 1.4 };
    if (!m.cam || Math.hypot(goal.u - m.cam.u, goal.v - m.cam.v) > 16) m.cam = goal;
    const k = 1 - Math.exp(-dt * 9);
    m.cam = { u: m.cam.u + (goal.u - m.cam.u) * k, v: m.cam.v + (goal.v - m.cam.v) * k };
    const wobble = m.shake > 0 ? [Math.sin(t * 90) * m.shake * view.px * .6, Math.cos(t * 77) * m.shake * view.px * .6] : [0, 0];
    view.look(m.cam.u + wobble[0], m.cam.v + wobble[1]);

    const s = m.clock * STEP, ring = m.kind === 'knockouts' || s < TIME.ring - 4 ? null : RING * (1 - Math.min(1, Math.max(0, (s - TIME.ring) / TIME.shut)));
    m.ring = ring;
    const show = me && up(me) && m.aiming && m.tick >= 0 && !m.ended;
    const count = fx.build({
      feet: [...m.players.values()].filter(p => !p.hidden && p.fell === null).map(p => ({ u: p.u, v: p.v, ramp: p.id === m.me ? 'gold' : friend(p) ? 'mint' : 'error', big: p.id === m.me })),
      shots: m.shots.filter(o => !o.spent),
      line: show ? { u: me.u, v: me.v, du: Math.cos(m.aim), dv: Math.sin(m.aim), far: flight(m.map, me.u, me.v, Math.cos(m.aim), Math.sin(m.aim), WANDS[m.wand].range) } : null, ring,
    }, t);
    view.draw(Math.floor(t * 12) / 12, count);
  }
  /** Somebody else to look at, for those who are out. */
  const nextView = () => { const alive = m ? [...m.players.values()].filter(up) : []; if (alive.length) watching = alive[(alive.findIndex(p => p.id === watching) + 1) % alive.length].id; };
  /** Where I am in the match, so that a new line can carry on from here; and my steps that the server may not have. */
  const place = () => (m ? { f: m.id, r: m.round, k: m.tick } : undefined), unanswered = () => m?.steps.slice(-12) ?? [];
  return { place, unanswered, open, close, snapshot, step, frame, setMap, nextView, friend, up, self, get match() { return m; } };
}
