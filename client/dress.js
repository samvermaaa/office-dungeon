// Dresses a map: grass, flowers and stones inside, and a forest, cave or castle around it. Only for the eyes; nothing here is solid.
import { fieldAt } from '../shared/field.js';
import { openMap } from '../shared/maps.js';
import { ARENA } from '../shared/rules.js';
import { hash, random } from '../shared/seed.js';
import { GROUP } from './pieces.js';

const LOOK = {
  forest: { hedge: ['bush_l_a', 'bush_l_b', 'bush_m_a'], tall: ['tree_mid_a', 'tree_mid_b'], thin: ['bush_l_a', 'bush_l_b'], back: ['tree_far_a', 'tree_far_b'], small: ['tuft_a', 'tuft_b', 'tuft_c', 'tuft_d'], extra: ['fern_a', 'fern_b', 'flower_a', 'flower_b', 'flower_c', 'mushrooms'], many: 460 },
  lair: { hedge: ['rock_l_a', 'rock_l_b', 'bush_l_a', 'crystal_b'], tall: ['crystal_a', 'rock_l_a', 'tree_mid_b'], thin: ['bush_l_a', 'rock_l_b'], back: ['tree_far_a', 'tree_far_b'], small: ['tuft_c', 'tuft_d'], extra: ['rock_s_b', 'fern_a', 'fallen_leaves'], many: 190 },
  ice: { hedge: ['snow_heap_a', 'rock_l_a', 'ice_spike_b', 'snow_heap_a'], tall: ['pine_snow', 'pine_snow', 'ice_spike_a'], thin: ['pine_snow', 'ice_spike_a', 'snow_heap_a'], back: ['ice_cliff'], small: ['snow_heap_a'], extra: ['rock_s_b'], many: 46 },
  castle: { hedge: [], tall: [], back: ['castle_back'], small: [], extra: [], many: 0 },
};

export function dressMap(id) {
  const map = openMap(id), look = LOOK[map.edge], rnd = random(hash(id)), any = l => l[Math.floor(rnd() * l.length)], span = (a, b) => a + (b - a) * rnd();
  const placements = map.placements.map(p => ({ ...p, group: GROUP.scene })), { u: U, v: V } = ARENA, gold = map.mood === 'autumn';
  const put = (piece, u, v, o = {}) => placements.push({ piece, u, v, group: GROUP.scene, mirror: rnd() < .5, ...o });
  const leaf = chance => (map.edge !== 'ice' && rnd() < chance ? { leaf: 'autumn', fern: 'autumn' } : undefined);

  if (map.edge === 'castle') {
    for (let i = -5; i <= 5; i++) put('castle_back', i * 6.1, V + 3.4, { mirror: false });
    for (const s of [-1, 1]) for (let v = -V; v <= V; v += 5.6) put('castle_pillar', s * (U + 1.7), v, { mirror: false });
    for (let u = -18; u <= 18; u += 6) put('candles', u, -V - 1.2, { mirror: false });
  } else {
    // a hedge right behind the edge shows where the arena ends
    for (let u = -U - 2; u <= U + 2; u += 1.7) { put(any(look.hedge), u + span(-.3, .3), V + 1.7 + span(0, .5), { swap: leaf(gold ? .6 : .05), scale: span(.75, 1.05) }); put(any(look.hedge), u + span(-.3, .3), -V - 1.9 - span(0, .5), { swap: leaf(gold ? .6 : .05), scale: span(.6, .85), shade: -.12 }); }
    for (let v = -V; v <= V; v += 1.8) for (const s of [-1, 1]) put(any(look.hedge), s * (U + 1.8 + span(0, .5)), v + span(-.3, .3), { swap: leaf(gold ? .6 : .05), scale: span(.75, 1.05) });
    for (let u = -U - 16, i = 0; u <= U + 16; u += 4.1) { put(any(i++ % 2 ? look.tall : look.back), u + span(-1, 1), V + 4.4 + span(-.4, 1), { swap: leaf(gold ? .8 : .1) }); put(any(look.back), u + span(-1, 1) + 2, V + 8 + span(-.6, 1.4), { shade: -.05 }); }
    for (let v = -V - 3; v <= V + 3; v += 4.4) for (const s of [-1, 1]) for (const d of [4.6, 8.6, 12.6, 16.6]) put(any(d < 5 ? look.tall : look.thin), s * (U + d + span(-.6, .8)), v + span(-1, 1), { swap: leaf(gold ? .8 : .1) });
    for (let i = 0; i < 90; i++) put(any(look.hedge), span(-U - 16, U + 16), -V - span(3.4, 8), { shade: -.22, swap: leaf(gold ? .5 : 0) });
  }

  // small things grow where nobody treads
  const clear = (u, v, gap) => { const f = fieldAt(map.field, u, v); return f.path > gap && f.water > .5 && map.solids.every(([x, y, r]) => Math.hypot(u - x, v - y) > r + .2); };
  const patches = Array.from({ length: 14 }, () => [span(-U, U), span(-V, V), span(1.8, 4)]);
  for (let i = 0; i < look.many; i++) {
    const near = rnd() < .75, [x, y, r] = any(patches), u = near ? x + span(-r, r) : span(-U - 1, U + 1), v = near ? y + span(-r, r) : span(-V - 1, V + 1);
    if (clear(u, v, .4)) put(any(look.small), u, v, { shade: span(-.1, .12), scale: map.edge === 'ice' ? span(.4, .8) : 1, swap: rnd() < .3 && map.edge === 'forest' ? { grass: 'fern' } : undefined });
  }
  for (let i = 0; i < look.many / 4; i++) { const [x, y, r] = any(patches), u = x + span(-r, r), v = y + span(-r, r); if (look.extra.length && clear(u, v, .9)) put(any(look.extra), u, v, { swap: leaf(gold ? .5 : 0) }); }
  if (gold) for (let i = 0; i < 40; i++) put('fallen_leaves', span(-U, U), span(-V, V));
  const slabs = map.edge === 'forest' ? 26 : 0;
  for (let i = 0; i < slabs; i++) { const u = span(-U, U), v = span(-V, V), f = fieldAt(map.field, u, v); if (f.path < -.2 && f.water > 1 && clear(u, v, -9)) put(any(['slab_a', 'slab_b', 'slab_c']), u, v, { turn: span(-12, 12), mirror: false }); }
  return { ...map, placements };
}
