// How long do matches last? Computer players fight on every map; prints seconds.
import { createBot } from '../server/bots.js';
import { createMatch } from '../server/match.js';
import { MAP_NAMES } from '../shared/maps.js';
import { STEP } from '../shared/rules.js';
import { random } from '../shared/seed.js';

for (const [kind, n] of [['teams', 12], ['teams', 6], ['solo', 3]]) {
  const times = [], left = [];
  for (const map of MAP_NAMES) for (let s = 1; s <= 8; s++) {
    const rnd = random(s * 99), m = createMatch({ kind, map, seed: s, players: Array.from({ length: n }, (_, i) => ({ id: i, team: i % 2 })) }), bots = Array.from({ length: n }, (_, i) => createBot(i, rnd));
    while (!m.result) { for (const b of bots) b.step(m); m.step(); }
    times.push(m.tick * STEP); left.push([...m.all.values()].filter(p => !p.out).length);
  }
  times.sort((a, b) => a - b);
  console.log(`${kind} ${n}: shortest ${times[0].toFixed(0)}, typical ${times[times.length >> 1].toFixed(0)}, longest ${times.at(-1).toFixed(0)} s; ${(left.reduce((a, b) => a + b) / left.length).toFixed(1)} still standing`);
}
