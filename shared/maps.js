// The five maps. Each is written as its right half and mirrored to the left, so both teams get exactly the same ground.
// Positions are [u, v]: u from -21 (left) to 21 (right), v from -14 (near you) to 14 (far away).
//
// items:  [piece, u, v, options]. Something at u = 0 is placed once, everything else twice.
// pools:  [u, v, radius]. You can shoot across water, but not walk on it.
// paths:  where the ground is worn. Only for the eyes.
// spawns: where the right-hand team starts. The left-hand team starts opposite.
import { ARENA } from './rules.js';

const S2 = Math.SQRT1_2;

export const MAPS = {
  forest: {
    name: 'Old Forest', mood: 'summer', ground: 0, edge: 'forest',
    clearings: [[0, 0, 9, 6]], paths: [{ points: [[-24, 0], [24, 0]], r: 1.5 }, { points: [[0, -20], [0, 18]], r: 1.3 }, { points: [[-15, 8], [-6, 3], [6, 3], [15, 8]], r: 1 }, { points: [[-15, -8], [-6, -3], [6, -3], [15, -8]], r: 1 }],
    pools: [[0, 0, 2.5]],
    items: [
      ['lily', 0, .2], ['reeds_a', 1.8, 1.6], ['tree_great', 0, 19.5], ['shrine', 0, 7.6], ['rock_l_a', 0, -7.6],
      ['rock_l_a', 6.2, 4.4], ['rock_m_a', 7.7, 3.2], ['menhir_a', 5.6, -4.6], ['stump', 9.6, -1], ['rock_l_b', 11.6, 7.6], ['rock_s_a', 10.2, 6.9],
      ['log', 11.4, -7.2, { turn: 90 }], ['menhir_b', 14.4, 2.6], ['menhir_b', 14.4, -3.4], ['rock_m_b', 6.8, -10.4], ['bush_l_a', 5.4, 11], ['bush_m_a', 16.6, -10.8], ['crate', 17, 6.6, { turn: 15 }], ['mushrooms', 8.6, -3.8], ['mushrooms', 12.8, 10.6],
      ['lantern', 3.4, 5.6], ['lantern', 3.4, -5.6],
    ],
    spawns: [[18.6, 0], [18.4, 3.4], [18.4, -3.4], [17, 9.6], [18.6, -7], [14, -11.6]],
  },

  village: {
    name: 'Village Fair', mood: 'autumn', ground: 0, edge: 'forest',
    clearings: [[0, -.5, 11, 6.6]], paths: [{ points: [[-24, -1], [24, -1]], r: 1.8 }, { points: [[0, -20], [0, 18]], r: 1.6 }, { points: [[-17, 6], [-17, -9]], r: 1.1 }, { points: [[17, 6], [17, -9]], r: 1.1 }],
    pools: [],
    items: [
      ['well', 0, -.4], ['flag', 0, 6.4], ['campfire', 0, -8.6], ['house_a', 9.4, 8.2], ['house_b', 10.6, -9.2], ['fence', 5.2, 4.2], ['fence', 5.8, -4.2, { turn: 90 }], ['crate', 6.6, 1.6, { turn: 12 }], ['crate', 7.4, .6, { turn: -20 }],
      ['pot', 4.4, -7.2], ['lantern', 3.6, 2.8], ['lantern', 13.4, -3.4], ['signpost', 13.6, 3.2], ['tent', 4.2, 11.4], ['stump', 12.2, -.4], ['log', 5.2, -11.6], ['pot', 14, 7], ['fence', 17.2, 8.4], ['bush_m_b', 18.8, -10.6],
    ],
    spawns: [[18.6, -1], [18.6, 2.4], [18.6, -4.4], [17, 5.4], [17.4, -7.6], [15.4, .8]],
  },

  lair: {
    name: 'Boss Lair', mood: 'dusk', ground: 0, edge: 'lair',
    clearings: [[0, 0, 19, 12]], paths: [{ points: [[-24, 0], [24, 0]], r: 2 }],
    pools: [],
    items: [
      ['skull', 0, 1, { scale: 1.7 }], ['crystal_a', 0, 9.4], ['crystal_a', 0, -8],
      ['crystal_a', 5.4, 4.6], ['crystal_b', 6.8, -4], ['ribs', 11, 7.4], ['rock_l_a', 10.4, 1], ['crystal_a', 11.8, -7.8], ['rock_l_b', 4.6, -11], ['crystal_b', 15, 3.6], ['crystal_b', 14.6, -2.6], ['rock_m_a', 4.2, -4.6], ['skull', 17.4, 10.6], ['rock_m_b', 16.6, -10], ['crystal_b', 6, 11.4],
    ],
    spawns: [[18.8, 0], [18.6, 3], [18.6, -3.2], [18.4, 6.4], [18.4, -6.6], [14.4, 11.4]],
  },

  ice: {
    name: 'Ice Cave', mood: 'frost', ground: 0, edge: 'ice',
    clearings: [[-9, 5, 4, 3], [9, 5, 4, 3], [9, -6, 4, 3], [-9, -6, 4, 3]], paths: [{ points: [[-24, 1], [-8, 0], [0, 6], [8, 0], [24, 1]], r: 1.1 }, { points: [[-24, -1], [-8, -2], [0, -6.5], [8, -2], [24, -1]], r: 1.1 }],
    pools: [[0, -.2, 2.9], [13.8, -10.4, 1.9], [-13.8, -10.4, 1.9]],
    items: [
      ['snowman', 0, 9], ['ice_wall', 0, -9.4, { turn: 45 }], ['ice_spike_a', 5.4, 2.6], ['ice_spike_b', 4.8, -5.4], ['ice_wall', 9.2, 9.2], ['ice_block', 9.8, 1.2], ['ice_block', 11.2, .4, { turn: 30 }], ['pine_snow', 14.6, 6.6], ['ice_spike_a', 9.6, -5.4], ['pine_snow', 6.6, -11.4], ['ice_spike_b', 14.6, -3.6], ['rock_l_a', 4.4, 12],
      ['ice_block', 15.4, 2.4, { turn: 15 }], ['snowman', 17.8, 10.8], ['rock_m_a', 17.6, -12.4],
    ],
    spawns: [[18.8, 0], [18.6, 3.4], [18.6, -3.4], [18.4, 7], [18.4, -6.8], [12.4, 11.4]],
  },

  castle: {
    name: "Dracula's Castle", mood: 'castle', ground: 1, edge: 'castle',
    clearings: [], paths: [{ points: [[-26, 0], [26, 0]], r: 1.5 }, { points: [[0, -22], [0, 14]], r: 1.5 }],
    pools: [],
    items: [
      ['throne', 0, 12.6], ['coffin', 0, 0, { turn: 45 }], ['castle_pillar', 4.6, 5], ['castle_pillar', 4.6, -5], ['castle_pillar', 11.4, 5], ['castle_pillar', 11.4, -5], ['castle_wall', 8, 9.4], ['castle_wall', 8, -9.4], ['coffin', 8, 0], ['candles', 3, 10.4], ['candles', 3.2, -2.6], ['gargoyle', 14.8, 9.4], ['coffin', 14.8, -10, { turn: 45 }], ['candles', 14.6, 2.2], ['castle_wall', 14.8, -2.6, { scale: .8 }], ['gargoyle', 4.4, -12.4],
    ],
    spawns: [[18.8, 0], [18.8, 3], [18.8, -3.6], [18.6, 6.6], [18.6, -7], [11.4, 12]],
  },
};
export const MAP_NAMES = Object.keys(MAPS);

const row = (from, to, r) => { const n = Math.ceil((to - from) / r); return Array.from({ length: n + 1 }, (_, i) => [from + (to - from) * i / n, 0, r]); };
/** What stops a body or a shot: circles [x, y, r] in the piece's own axes, before turning. Pieces that are not listed stop nothing. */
export const SOLIDS = {
  tree_great: [[0, 0, 3.4]], bush_l_a: [[0, 0, 1.4]], bush_l_b: [[0, 0, 1.3]], bush_m_a: [[0, 0, .9]], bush_m_b: [[0, 0, .9]],
  rock_l_a: [[0, 0, 1.6]], rock_l_b: [[0, 0, 1.35]], rock_m_a: [[0, 0, .85]], rock_m_b: [[0, 0, .8]], rock_s_a: [[0, 0, .5]],
  log: [[-1.0, -1.7, .6], [-.3, -.9, .6], [0, 0, .6], [.3, .9, .6], [1.0, 1.7, .6]].map(([x, y, r]) => [y * .7 + x * .35, y * .7 + x * -.35, r]),
  stump: [[0, 0, 1.1]], shrine: [[0, 0, 1.15]], crate: [[0, 0, .65]], pot: [[0, 0, .4]], lantern: [[0, 0, .45]], signpost: [[0, 0, .25]],
  house_a: [[-1.3, 0, 1.75], [0, 0, 1.8], [1.3, 0, 1.75], [-1.9, -1.2, .6], [-1.9, 1.2, .6], [1.9, -1.2, .6], [1.9, 1.2, .6]],
  house_b: [[-.9, 0, 1.6], [.9, 0, 1.6], [-1.5, -1.1, .5], [-1.5, 1.1, .5], [1.5, -1.1, .5], [1.5, 1.1, .5]],
  well: [[0, 0, 1.15]], fence: row(-1.2, 1.2, .3), flag: [[0, 0, .35]], menhir_a: [[0, 0, .75]], menhir_b: [[0, 0, .65]], campfire: [[0, 0, 1.1]], tent: [[-.8, 0, 1.3], [.8, 0, 1.3]],
  crystal_a: [[0, 0, 1.1]], crystal_b: [[0, 0, .8]], ribs: [[-1.7, 0, .9], [-.8, 0, .9], [.1, 0, .9], [1.0, 0, .8], [1.9, 0, .5]], skull: [[0, 0, 1.0]],
  ice_block: [[0, 0, .8]], ice_spike_a: [[0, 0, 1.15]], ice_spike_b: [[0, 0, .85]], ice_wall: row(-1.9, 1.9, .6), pine_snow: [[0, 0, .8]], snowman: [[0, 0, .85]],
  castle_wall: row(-2, 2, .55), castle_pillar: [[0, 0, .8]], coffin: [[0, -.75, .6], [0, 0, .65], [0, .75, .6]], candles: [[0, 0, .35]], throne: [[0, 0, 1.5]], gargoyle: [[0, 0, .95]],
};

const flip = ([u, ...rest]) => [-u, ...rest];

/** A map with both halves in place: what to draw, what is solid, and where people start. */
export function openMap(id) {
  const m = MAPS[id];
  if (!m) throw new Error(`There is no map called "${id}"`);
  const placements = [], solids = [];
  const put = (piece, u, v, o = {}) => {
    const { scale = 1, turn = 0, mirror = false } = o, a = turn * Math.PI / 180;
    placements.push({ piece, u, v, scale, turn, mirror });
    for (const [x, y, r] of SOLIDS[piece] ?? []) {
      let X = x * Math.cos(a) - y * Math.sin(a), Y = x * Math.sin(a) + y * Math.cos(a);
      if (mirror) [X, Y] = [-Y, -X];
      solids.push([u + (X + Y) * S2 * scale, v + (Y - X) * S2 * scale, r * scale]);
    }
  };
  for (const [piece, u, v, o] of m.items) { put(piece, u, v, o); if (u) put(piece, -u, v, { ...o, mirror: true }); }
  const water = m.pools.map(([u, v, r]) => [u, v, r + .15]);
  const field = { clearings: m.clearings, paths: m.paths, pools: m.pools.map(([u, v, r]) => [u, v, r, r]) };
  const map = { id, name: m.name, mood: m.mood, ground: m.ground, edge: m.edge, field, placements, solids, water, spawns: [m.spawns.map(flip), m.spawns.map(s => [...s])] };
  return { ...map, gifts: GIFT_SPOTS.map(spot => { const [u, v] = clearest(map, spot); return u ? [[u, v], [-u, v]] : [[0, v]]; }) };
}
// Where weapons and hearts appear: in the middle, or on both sides at once, so neither team is favoured.
const GIFT_SPOTS = [[0, 4.6], [0, -4.8], [8.4, 3.4], [8.4, -4], [15.6, 6], [15.6, -6]];
/** The free place nearest to a wish. A place in the middle stays in the middle. */
function clearest(map, [u, v]) {
  for (let r = 0; r < 8; r += .4) for (let a = 0; a < 16; a++) {
    const x = u ? u + r * Math.cos(a / 8 * Math.PI) : 0, y = v + r * (u ? Math.sin(a / 8 * Math.PI) : a % 2 ? 1 : -1);
    if ((!u || x > 1) && isFree(map, x, y, 1)) return [x, y];
  }
  throw new Error(`No room for a gift near ${u}, ${v} in ${map.id}`);
}

/** Is there space for a body here? */
export const isFree = (map, u, v, need) => Math.abs(u) <= ARENA.u - need && Math.abs(v) <= ARENA.v - need
  && map.solids.every(([x, y, r]) => Math.hypot(u - x, v - y) >= r + need) && map.water.every(([x, y, r]) => Math.hypot(u - x, v - y) >= r + need);
