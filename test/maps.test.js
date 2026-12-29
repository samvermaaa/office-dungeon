import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isFree, MAP_NAMES, openMap } from '../shared/maps.js';
import { ARENA, PLAYER } from '../shared/rules.js';

const need = PLAYER.r + .02;
/** Every place you can walk to from here, on a fine grid. */
function reach(map, [u, v]) {
  const G = .5, key = (a, b) => `${a},${b}`, start = [Math.round(u / G), Math.round(v / G)], seen = new Set([key(...start)]), todo = [start];
  while (todo.length) { const [a, b] = todo.pop(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(a + x, b + y); if (!seen.has(k) && isFree(map, (a + x) * G, (b + y) * G, need)) { seen.add(k); todo.push([a + x, b + y]); } } }
  return { has: (p, q) => seen.has(key(Math.round(p / G), Math.round(q / G))), size: seen.size * G * G };
}

test('there are five maps', () => assert.equal(MAP_NAMES.length, 5));
for (const id of MAP_NAMES) test(`${id}: fair, open and connected`, () => {
  const map = openMap(id), all = [...map.spawns[0], ...map.spawns[1]], there = reach(map, all[0]);
  assert.equal(all.length, 12);
  for (const [u, v] of all) { assert.ok(isFree(map, u, v, need), `start ${u}, ${v} is blocked`); assert.ok(there.has(u, v), `start ${u}, ${v} is cut off`); }
  for (const [u, v, r] of map.solids) assert.ok(map.solids.some(([x, y, q]) => Math.abs(x + u) < .001 && Math.abs(y - v) < .001 && q === r), `nothing opposite ${u.toFixed(2)}, ${v.toFixed(2)}`);
  assert.ok(there.size > ARENA.u * ARENA.v * 4 * .55, `only ${there.size} open`);
});
