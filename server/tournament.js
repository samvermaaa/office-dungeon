// How a crowd becomes one winner. Only lists of names in and out, so it is easy to test.
import { FINAL, MOST } from '../shared/rules.js';

export function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}

/** Share people out over as few arenas as possible, of nearly equal size. 25 people become 9, 8 and 8. */
export function arenas(ids, rnd, most = MOST) {
  const n = Math.ceil(ids.length / most), out = Array.from({ length: n }, () => []);
  shuffle(ids, rnd).forEach((id, i) => out[i % n].push(id));
  return out;
}

/** Last One Standing: the next match for the people still in. Two random teams, or everyone for themselves once three or fewer are left. */
export function nextRound(ids, rnd) {
  if (ids.length <= FINAL) return { kind: 'solo', players: shuffle(ids, rnd).map(id => ({ id })) };
  const mixed = shuffle(ids, rnd), half = Math.ceil(mixed.length / 2), first = rnd() < .5 ? 0 : 1;        // which side gets the extra player is random too
  return { kind: 'teams', players: mixed.map((id, i) => ({ id, team: i < half ? first : 1 - first })) };
}

/** Most Knockouts: how many from each arena reach the next stage, so that it fits in one arena if it can. */
export const through = count => (count <= 1 ? 1 : Math.max(1, Math.min(3, Math.floor(MOST / count))));
