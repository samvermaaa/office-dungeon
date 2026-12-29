// One match in one arena. It knows nothing about phones or tournaments: inputs go in, events come out.
import { openMap } from '../shared/maps.js';
import { flight, touches, walk } from '../shared/move.js';
import { BACK, GIFTS, HEAL, openAngle, packAngle, PLAYER, RING, SHOT, STEP, TICKS, TIME, WANDS } from '../shared/rules.js';
import { random } from '../shared/seed.js';

const PAST = 15;                                             // how many steps ago a shooter may have seen the others, at most: half a second
const QUEUE = 12, SPARE = 10;                                // steps a phone may fall behind, and then make up for

/**
 * kind:    'teams' | 'solo' (no coming back, last one standing) | 'knockouts' (coming back, most knockouts)
 * players: [{ id, team }] with team 0 or 1 in 'teams', otherwise left out
 */
export function createMatch({ kind, map: mapId, players, seed = 1 }) {
  const map = openMap(mapId), rnd = random(seed), forever = kind === 'knockouts', length = forever ? TIME.knockouts : TIME.ring + TIME.shut + 5;
  const size = [0, 1].map(t => players.filter(p => p.team === t).length), big = Math.max(...size);
  const heartsFor = p => (kind === 'teams' ? Math.max(PLAYER.hearts, Math.round(PLAYER.hearts * big / size[p.team])) : PLAYER.hearts);        // a smaller team gets tougher players
  const all = new Map(players.map((p, i) => [p.id, {
    id: p.id, team: kind === 'teams' ? p.team : i, u: 0, v: 0, aim: 0, most: heartsFor(p), hearts: heartsFor(p), out: false, wait: 0, hold: 0, safe: 0, back: 0, calm: 0, burn: 0,
    knockouts: 0, falls: 0, damage: 0, fellAt: null, seq: 0, queue: [], past: [], spare: SPARE, away: false, wand: 'spark', ammo: 0,
  }]));
  const shots = [], gifts = [], events = [];
  let tick = -TIME.count * TICKS, nextShot = 1, nextGift = 1, result = null;

  // ---- starting places
  const free = () => [...all.values()].filter(p => !p.out && !p.back), starts = [...map.spawns[0], ...map.spawns[1]];
  /** The starting place furthest from everybody else. */
  function apart(others) {
    let best = [], most = -1;
    for (const s of starts) {
      const far = Math.min(99, ...others.map(o => Math.hypot(o.u - s[0], o.v - s[1])));
      if (far > most + .01) { best = [s]; most = far; } else if (far > most - .01) best.push(s);
    }
    return best[Math.floor(rnd() * best.length)];
  }
  const put = (p, [u, v]) => Object.assign(p, { u, v, aim: Math.atan2(-v, -u) });
  if (kind === 'teams') for (const t of [0, 1]) [...all.values()].filter(p => p.team === t).forEach((p, i) => put(p, map.spawns[t][i % map.spawns[t].length]));
  else { const placed = []; for (const p of all.values()) { put(p, apart(placed)); placed.push(p); } }

  // ---- falling and winning
  const foes = (a, b) => a !== b && a.team !== b.team;
  function hurt(p, by, n = 1) {
    if (p.out || p.back || p.safe > 0 || result) return;
    n = Math.min(n, p.hearts);
    p.hearts -= n;
    p.calm = 0;
    if (by) by.damage += n;
    events.push({ e: 'hurt', id: p.id, by: by?.id ?? null, hearts: p.hearts, u: p.u, v: p.v });
    if (p.hearts > 0) return;
    p.falls++;
    p.fellAt = tick;
    p.wand = 'spark';
    if (by) by.knockouts++;
    if (forever) p.back = BACK.after; else p.out = true;
    events.push({ e: 'fall', id: p.id, by: by?.id ?? null, u: p.u, v: p.v });
  }
  /** Best first. For matches with no coming back, whoever lasted longest is best. */
  function ranking() {
    const luck = new Map([...all.keys()].map(id => [id, rnd()]));                             // only counts when everything else is equal
    const by = forever
      ? (a, b) => b.knockouts - a.knockouts || a.falls - b.falls || b.damage - a.damage || luck.get(a.id) - luck.get(b.id)
      : (a, b) => a.out - b.out || (b.fellAt ?? 0) - (a.fellAt ?? 0) || b.hearts - a.hearts || b.damage - a.damage || luck.get(a.id) - luck.get(b.id);
    return [...all.values()].sort(by);
  }
  function finish(winners, team = null) {
    result = { winners, team, ranking: ranking().map(p => ({ id: p.id, knockouts: p.knockouts, falls: p.falls, damage: p.damage })) };
    events.push({ e: 'end', winners, team });
  }
  function judge() {
    const late = tick >= length * TICKS;
    if (forever) { if (late || all.size < 2) finish([ranking()[0].id]); return; }
    const up = [...all.values()].filter(p => !p.out);
    if (kind === 'solo') { if (up.length <= 1 || late) finish([ranking()[0].id]); return; }
    const left = [0, 1].map(t => up.filter(p => p.team === t));
    if (left[0].length && left[1].length && !late) return;
    let team = left[0].length && !left[1].length ? 0 : left[1].length && !left[0].length ? 1 : null;
    if (team === null) {                                     // both fell in the same moment, or time ran out: more hearts, then more hits, then luck
      const sum = (t, k) => [...all.values()].filter(p => p.team === t).reduce((n, p) => n + p[k], 0), d = sum(1, 'hearts') - sum(0, 'hearts') || sum(1, 'damage') - sum(0, 'damage') || rnd() - .5;
      team = d > 0 ? 1 : 0;
    }
    finish([...all.values()].filter(p => p.team === team).map(p => p.id), team);
  }

  const ringNow = () => (forever ? RING : RING * (1 - Math.min(1, Math.max(0, (tick * STEP - TIME.ring) / TIME.shut))));

  /** Where somebody was `late` steps ago. A phone shows the others a little late, so a shot is judged by what its shooter saw. */
  const seenAt = (p, late) => (late ? p.past[Math.max(0, p.past.length - 1 - late)] ?? p : p);
  function act(p, [seq, x, y, aim, fire, seen]) {
    p.seq = seq;
    if (p.out || p.back || tick < 0) return;
    walk(map, p, x / 100, y / 100);
    p.aim = openAngle(aim);
    if (fire && Math.min(p.wait, p.hold) <= 0) shoot(p, seq, Math.max(0, Math.min(PAST, tick - (seen ?? tick))));
    p.hold = Math.max(0, p.hold - STEP);
  }
  function shoot(p, seq, late) {
    const kind = p.wand, wand = WANDS[kind];
    p.wait = p.hold = wand.wait;                             // counted in time and in the player's own steps, as the phone does: messages may arrive in bunches
    p.safe = 0;                                              // whoever shoots gives up being unharmed
    for (const turn of wand.fan) {
      const a = p.aim + turn, du = Math.cos(a), dv = Math.sin(a), u = p.u + du * SHOT.from, v = p.v + dv * SHOT.from;
      const s = { n: nextShot++, kind, by: p, late, u, v, du, dv, gone: 0, end: flight(map, u, v, du, dv, wand.range) };
      shots.push(s);
      events.push({ e: 'shot', n: s.n, k: kind, id: p.id, seq, u, v, aim: packAngle(a), end: s.end });
    }
    if (wand.ammo && --p.ammo <= 0) p.wand = 'spark';
  }

  // ---- weapons and hearts on the ground
  function leaveGifts() {
    if (tick % Math.round(GIFTS.every * TICKS) !== GIFTS.first * TICKS || gifts.length >= GIFTS.most) return;
    const open = map.gifts.filter(spots => !spots.some(([u, v]) => gifts.some(g => g.u === u && g.v === v)));
    if (!open.length) return;
    const kind = GIFTS.kinds[Math.floor(rnd() * GIFTS.kinds.length)];
    for (const [u, v] of open[Math.floor(rnd() * open.length)]) { const g = { n: nextGift++, kind, u, v }; gifts.push(g); events.push({ e: 'gift', ...g }); }
  }
  function pickUp(p) {
    const i = gifts.findIndex(g => Math.hypot(g.u - p.u, g.v - p.v) < GIFTS.reach);
    if (i < 0 || (gifts[i].kind === 'heart' && p.hearts >= p.most)) return;
    const [g] = gifts.splice(i, 1);
    if (g.kind === 'heart') p.hearts = Math.min(p.most, p.hearts + GIFTS.heal); else { p.wand = g.kind; p.ammo = WANDS[g.kind].ammo; }
    events.push({ e: 'take', n: g.n, id: p.id, kind: g.kind, hearts: p.hearts, u: g.u, v: g.v });
  }

  return {
    kind, map, all, shots, gifts, length,
    get tick() { return tick; }, get result() { return result; }, get ring() { return ringNow(); },
    /** Everything that happened since the last time you asked. */
    take: () => events.splice(0),
    /** Steps from a phone: [number, x, y, aim, fire], with x and y from -100 to 100. Each step is used once, in order. */
    input(id, steps) {
      const p = all.get(id);
      if (!p) return;
      for (const s of steps) {
        if (!Array.isArray(s) || (s.length !== 5 && s.length !== 6) || !s.every(Number.isFinite) || s[0] <= (p.queue.at(-1)?.[0] ?? p.seq)) continue;
        p.queue.push([Math.floor(s[0]), Math.max(-100, Math.min(100, s[1])), Math.max(-100, Math.min(100, s[2])), s[3], !!s[4], s[5]]);
      }
      if (p.queue.length > QUEUE) p.queue.splice(0, p.queue.length - QUEUE);
    },
    /** The connection was lost, or came back. While coming back is allowed, someone who is away is not on the field. */
    away(id, yes) {
      const p = all.get(id);
      if (!p || p.away === yes) return;
      p.away = yes;
      p.queue.length = 0;
      if (forever && yes && !p.back) p.back = .01;
    },
    /** Left for good. */
    drop(id) {
      const p = all.get(id);
      if (!p || p.out || forever || result) return;
      p.hearts = 0; p.out = true; p.fellAt = tick;
      events.push({ e: 'fall', id, by: null, u: p.u, v: p.v });
    },
    step() {
      if (result) return;
      tick++;
      if (tick === 0) events.push({ e: 'go' });
      const live = tick >= 0;
      for (const p of all.values()) {
        // One step for each tick. A phone that fell behind may take two, until it has caught up, but never more steps than time has passed.
        p.spare = Math.min(SPARE, p.spare + 1);
        for (let i = p.queue.length > 3 ? 2 : 1; i > 0 && p.queue.length && p.spare > 0; i--) { p.spare--; act(p, p.queue.shift()); }
        if (!live) continue;
        p.wait = Math.max(0, p.wait - STEP);
        p.safe = Math.max(0, p.safe - STEP);
        p.calm += STEP;
        if (p.back && !(p.away && p.back <= STEP)) {
          p.back = Math.max(0, p.back - STEP);
          if (!p.back) { put(p, apart(free().filter(o => o !== p))); p.hearts = p.most; p.safe = BACK.safe; p.calm = 0; p.wait = p.hold = 0; events.push({ e: 'back', id: p.id, u: p.u, v: p.v }); }
        }
        if (forever && !p.back && p.hearts < p.most && p.calm > HEAL.after) { p.calm -= HEAL.every; p.hearts++; events.push({ e: 'heal', id: p.id, hearts: p.hearts }); }
      }
      if (!live) return;
      for (const p of all.values()) { p.past.push({ u: p.u, v: p.v }); if (p.past.length > PAST + 1) p.past.shift(); }
      // shots, in the order they were fired
      for (let i = 0; i < shots.length; i++) {
        const s = shots[i], { speed, damage, splash } = WANDS[s.kind]; let go = Math.min(speed * STEP, s.end - s.gone);
        let hit = null, first = Infinity;
        for (const p of all.values()) {
          if (p.out || p.back || !foes(p, s.by)) continue;
          const along = touches(seenAt(p, s.late), s, go);
          if (along !== null && along < first) { hit = p; first = along; }
        }
        if (hit) go = first;
        s.u += s.du * go; s.v += s.dv * go; s.gone += go;
        if (!hit && s.gone < s.end - .001) continue;
        shots.splice(i--, 1);
        events.push({ e: 'hit', n: s.n, id: hit?.id ?? null, k: s.kind, u: s.u, v: s.v });
        if (hit) hurt(hit, s.by, damage);
        if (splash) for (const p of all.values()) if (p !== hit && foes(p, s.by) && Math.hypot(p.u - s.u, p.v - s.v) < splash) hurt(p, s.by, 1);
      }
      leaveGifts();
      for (const p of all.values()) if (!p.out && !p.back) pickUp(p);
      // the ring
      const ring = ringNow();
      if (ring < RING) for (const p of all.values()) {
        if (p.out || Math.hypot(p.u, p.v) <= ring) { p.burn = 0; continue; }
        if ((p.burn += STEP) >= TIME.burn) { p.burn = 0; hurt(p, null); }
      }
      judge();
    },
  };
}
