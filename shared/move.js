// How bodies and shots move. The server uses this to decide, and the phone uses the same code to show your own steps at once.
import { ARENA, PLAYER, SHOT, STEP, WANDS } from './rules.js';

/** One step of walking. `x` and `y` say where the thumb points, from -1 to 1. Bodies slide along what they touch. */
export function walk(map, body, x, y) {
  const push = Math.hypot(x, y);
  if (push > 1) { x /= push; y /= push; }
  body.u += x * PLAYER.speed * STEP;
  body.v += y * PLAYER.speed * PLAYER.away * STEP;
  for (let turn = 0; turn < 3; turn++) {
    for (const list of [map.solids, map.water]) for (const [u, v, r] of list) {
      const du = body.u - u, dv = body.v - v, need = r + PLAYER.r, far = Math.hypot(du, dv);
      if (far >= need) continue;
      const k = far > .001 ? need / far : 0;
      body.u = far > .001 ? u + du * k : u + need;
      body.v = far > .001 ? v + dv * k : v;
    }
    body.u = Math.max(PLAYER.r - ARENA.u, Math.min(ARENA.u - PLAYER.r, body.u));
    body.v = Math.max(PLAYER.r - ARENA.v, Math.min(ARENA.v - PLAYER.r, body.v));
  }
  return body;
}

/** How far a shot flies before something solid stops it. Water does not. */
export function flight(map, u, v, du, dv, most = WANDS.spark.range) {
  let end = most;
  for (const [x, y, r] of map.solids) {
    const along = (x - u) * du + (y - v) * dv, need = r + SHOT.r, off2 = (x - u) ** 2 + (y - v) ** 2 - along * along;
    if (off2 >= need * need) continue;
    const half = Math.sqrt(need * need - off2);
    if (along + half < 0) continue;
    end = Math.min(end, Math.max(0, along - half));
  }
  if (du) end = Math.min(end, Math.max(0, ((du > 0 ? ARENA.u + 1 : -ARENA.u - 1) - u) / du));
  if (dv) end = Math.min(end, Math.max(0, ((dv > 0 ? ARENA.v + 1 : -ARENA.v - 1) - v) / dv));
  return end;
}

/** Does a shot at `s` that flies `go` further touch a body? Returns how far along, or null. The phone and the server both use this. */
export function touches(body, s, go) {
  const { side, below, above } = PLAYER.hit, k = side * 2 / (above + below);                // squeeze the depth, so the oval becomes a circle
  const u = body.u - s.u, v = (body.v + (above - below) / 2 - s.v) * k, dv = s.dv * k;
  const along = Math.max(0, Math.min(go, (u * s.du + v * dv) / (s.du * s.du + dv * dv)));
  return Math.hypot(u - s.du * along, v - dv * along) < side ? along : null;
}

/** Nothing solid between these two points? */
export function sees(map, a, b) {
  const du = b.u - a.u, dv = b.v - a.v, far = Math.hypot(du, dv);
  return far < .01 || flight(map, a.u, a.v, du / far, dv / far, far) >= far - .01;
}

/** The nearest opponent a tap would aim at: in range and in plain sight. */
export function nearest(map, from, others, range = WANDS.spark.range) {
  let best = null, least = range;
  for (const o of others) { const far = Math.hypot(o.u - from.u, o.v - from.v); if (far < least && sees(map, from, o)) { best = o; least = far; } }
  return best;
}
