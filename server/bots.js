// Computer players, so one person can try the game and a small team can fill an arena. They use the same inputs as a phone.
import { nearest } from '../shared/move.js';
import { isFree } from '../shared/maps.js';
import { ARENA, packAngle, PLAYER, WANDS } from '../shared/rules.js';

const G = 1, W = ARENA.u * 2 / G + 1, H = ARENA.v * 2 / G + 1, grids = new Map();
const cell = (u, v) => Math.round((v + ARENA.v) / G) * W + Math.round((u + ARENA.u) / G), spot = c => [c % W * G - ARENA.u, Math.floor(c / W) * G - ARENA.v];

function gridOf(map) {
  if (!grids.has(map.id)) grids.set(map.id, Uint8Array.from({ length: W * H }, (_, c) => (isFree(map, ...spot(c), PLAYER.r) ? 1 : 0)));
  return grids.get(map.id);
}
/** The next few steps of the shortest way from a to b, as a point to walk towards. */
function way(map, a, b) {
  const open = gridOf(map), from = cell(a.u, a.v), to = cell(b.u, b.v), prev = new Int16Array(W * H).fill(-1), todo = [to];
  prev[to] = to;
  for (let i = 0; i < todo.length && prev[from] < 0; i++) {
    const c = todo[i], x = c % W;
    for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W]) if (n >= 0 && n < W * H && prev[n] < 0 && (open[n] || n === from)) { prev[n] = c; todo.push(n); }
  }
  if (prev[from] < 0) return null;
  let c = from;
  for (let i = 0; i < 2; i++) c = prev[c];
  return spot(c);
}

/** `skill` from 0 to 1 decides how well it aims. */
export function createBot(id, rnd, skill = .15 + rnd() * .45) {
  let seq = 0, think = 0, x = 0, y = 0, aim = 0, fire = false, side = 1, stuck = 0, last = [0, 0];
  return {
    id,
    step(match) {
      const me = match.all.get(id);
      if (!me || me.out || me.back || match.tick < 0) return;
      if (--think <= 0) {
        think = 7 + Math.floor(rnd() * 8);
        const foes = [...match.all.values()].filter(p => p !== me && !p.out && !p.back && p.team !== me.team);
        const { range } = WANDS[me.wand], near = nearest(match.map, me, foes, range), goal = near ?? foes.sort((a, b) => Math.hypot(a.u - me.u, a.v - me.v) - Math.hypot(b.u - me.u, b.v - me.v))[0];
        const moved = Math.hypot(me.u - last[0], me.v - last[1]);
        stuck = moved < .3 ? stuck + 1 : 0;
        last = [me.u, me.v];
        if (rnd() < .18 || stuck > 2) side = -side;
        fire = false;
        x = y = 0;
        let to = null;
        const gift = match.gifts.find(g => Math.hypot(g.u - me.u, g.v - me.v) < (near ? 3 : 9) && (g.kind === 'heart' ? me.hearts < me.most : me.wand === 'spark'));
        if (match.ring < 24 && Math.hypot(me.u, me.v) > match.ring - 3) to = way(match.map, me, { u: 0, v: 4 }) ?? [0, 4];     // keep inside the ring
        else if (gift) to = way(match.map, me, gift);
        else if (near) {
          const du = near.u - me.u, dv = near.v - me.v, far = Math.hypot(du, dv), closer = far > 7.5 ? .8 : far < 4 ? -.7 : 0;
          x = (du * closer - dv * side * .8) / far; y = (dv * closer + du * side * .8) / far;
          fire = rnd() < .22 + skill * .55;
          aim = Math.atan2(dv, du) + (rnd() - .5) * (1.15 - skill) * 1.05;
        } else if (goal) to = way(match.map, me, goal);
        if (to) { const du = to[0] - me.u, dv = to[1] - me.v, far = Math.hypot(du, dv) || 1; x = du / far; y = dv / far; aim = Math.atan2(dv, du); }
      }
      match.input(id, [[++seq, Math.round(x * 100), Math.round(y * 100), packAngle(aim), fire ? 1 : 0]]);
    },
  };
}
