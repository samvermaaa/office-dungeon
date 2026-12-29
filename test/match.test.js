import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch } from '../server/match.js';
import { BACK, packAngle, PLAYER, TICKS, TIME, WANDS } from '../shared/rules.js';

const teams = (a, b) => [...Array(a + b)].map((_, i) => ({ id: i + 1, team: i < a ? 0 : 1 }));
const open = o => { const m = createMatch({ map: 'lair', seed: 7, ...o }); while (m.tick < 0) m.step(); m.take(); return m; };
const aimAt = (a, b) => Math.round(Math.atan2(b.v - a.v, b.u - a.u) / (2 * Math.PI) * 1024 + 1024) % 1024;
const place = (m, id, u, v) => Object.assign(m.all.get(id), { u, v });
let seq = 0;
const shoot = (m, by, at) => { m.input(by, [[++seq, 0, 0, aimAt(m.all.get(by), m.all.get(at)), 1]]); for (let i = 0; i < TICKS; i++) m.step(); };

test('nobody moves or shoots during the countdown', () => {
  const m = createMatch({ kind: 'solo', map: 'lair', players: [{ id: 1 }, { id: 2 }] }), { u, v } = m.all.get(1);
  m.input(1, [[1, 100, 0, 0, 1]]);
  m.step();
  assert.deepEqual([m.all.get(1).u, m.all.get(1).v, m.shots.length], [u, v, 0]);
});

test('out when all hearts are gone; shots never hurt your own team', () => {
  const m = open({ kind: 'teams', players: teams(2, 2) });
  place(m, 1, -3, -2); place(m, 3, 2, -2); place(m, 2, 0, -2);
  shoot(m, 1, 3);
  assert.equal(m.all.get(2).hearts, PLAYER.hearts, 'a friend in the way is not hurt');
  assert.equal(m.all.get(3).hearts, PLAYER.hearts - 1, 'and the shot goes on');
  for (let i = 1; i < PLAYER.hearts; i++) shoot(m, 1, 3);
  assert.ok(m.all.get(3).out);
  assert.equal(m.all.get(1).knockouts, 1);
});

test('a wall stops a shot', () => {
  const m = open({ kind: 'solo', map: 'castle', players: [{ id: 1 }, { id: 2 }] });
  place(m, 1, 4.6, 7.5); place(m, 2, 4.6, 2.5);              // a pillar stands between them
  shoot(m, 1, 2);
  assert.equal(m.all.get(2).hearts, PLAYER.hearts);
});

test('shooting faster than allowed does nothing', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] });
  for (let i = 0; i < TICKS; i++) { m.input(1, [[++seq, 0, 0, 0, 1]]); m.step(); }
  assert.ok(m.take().filter(e => e.e === 'shot').length <= 3);
});

test('a phone cannot walk faster by sending more steps', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] });
  place(m, 1, -12, -.5);
  for (let i = 0; i < TICKS; i++) { m.input(1, Array.from({ length: 5 }, () => [++seq, 100, 0, 0, 0])); m.step(); }
  assert.ok(m.all.get(1).u + 12 < PLAYER.speed * 1.4, `went ${m.all.get(1).u + 12}`);
});

test('nonsense from a phone is ignored', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] }), { u, v } = m.all.get(1);
  m.input(1, [null, 'x', [1], [NaN, 0, 0, 0, 0], [++seq, Infinity, 0, 0, 0], { length: 5 }]);
  m.step();
  assert.deepEqual([m.all.get(1).u, m.all.get(1).v], [u, v]);
});

test('Most Knockouts: back after three seconds, unharmed for a moment', () => {
  const m = open({ kind: 'knockouts', players: [{ id: 1 }, { id: 2 }] });
  place(m, 1, -3, -2); place(m, 2, 0, -2);
  for (let i = 0; i < PLAYER.hearts; i++) shoot(m, 1, 2);
  const p = m.all.get(2);
  assert.ok(p.back > 0 && !p.out);
  assert.equal(m.all.get(1).knockouts, 1);
  const fell = m.take().find(e => e.e === 'fall');
  assert.ok(fell);
  let n = 0;
  while (p.back) { m.step(); n++; }
  assert.ok(n <= BACK.after * TICKS);
  assert.equal(p.hearts, PLAYER.hearts);
  assert.ok(p.safe > 1);
});

test('Most Knockouts ends after three minutes and the most knockouts win', () => {
  const m = open({ kind: 'knockouts', players: [{ id: 1 }, { id: 2 }, { id: 3 }] });
  m.all.get(2).knockouts = 2; m.all.get(3).knockouts = 1;
  while (!m.result) m.step();
  assert.equal(m.tick, TIME.knockouts * TICKS);
  assert.deepEqual(m.result.winners, [2]);
});

test('a match where nobody does anything still ends', () => {
  for (const kind of ['solo', 'teams']) {
    const m = open({ kind, players: kind === 'solo' ? [{ id: 1 }, { id: 2 }, { id: 3 }] : teams(3, 2) });
    while (!m.result) m.step();
    assert.ok(m.tick <= (TIME.ring + TIME.shut + 5) * TICKS);
    assert.ok(m.result.winners.length >= 1);
  }
});

test('a smaller team gets tougher players', () => {
  const m = createMatch({ kind: 'teams', map: 'lair', players: teams(3, 2) });
  assert.deepEqual([...m.all.values()].map(p => p.most), [6, 6, 6, 9, 9]);
});

test('a picked-up weapon is used up, then the spark is back', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] }), p = m.all.get(1);
  place(m, 1, -12, -.5); place(m, 2, 18, 0);
  m.gifts.push({ n: 99, kind: 'long', u: -12, v: -.5 });
  m.step();
  assert.deepEqual([p.wand, p.ammo], ['long', 5]);
  for (let i = 0; i < 5; i++) shoot(m, 1, 2);
  assert.equal(p.wand, 'spark');
});

test('a blast also hurts opponents standing close, but not the one who fired it', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }, { id: 3 }] });
  place(m, 1, -2, -2); place(m, 2, 1, -2); place(m, 3, 1, -.6);
  Object.assign(m.all.get(1), { wand: 'blast', ammo: 1 });
  shoot(m, 1, 2);
  assert.deepEqual([1, 2, 3].map(id => m.all.get(id).hearts), [6, 4, 5]);
});

test('weapons appear in the middle or on both sides at once', () => {
  const m = open({ kind: 'knockouts', players: [{ id: 1 }, { id: 2 }] });
  for (let i = 0; i < TICKS * 30; i++) m.step();
  const seen = m.take().filter(e => e.e === 'gift');
  assert.ok(seen.length >= 3);
  for (const g of seen) assert.ok(seen.some(o => o.kind === g.kind && Math.abs(o.u + g.u) < .001 && o.v === g.v));
});

/** A player shoots at somebody who walks past, aiming with what a late screen shows. Counts how many of 20 shots hurt. */
function lateShooter(late, tellsServer) {
  let counted = 0;
  for (let round = 0; round < 20; round++) {
    const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }], seed: round + 1 }), a = m.all.get(1), b = m.all.get(2), seen = [], when = 12 + round % 5;
    m.map.solids = []; m.map.water = [];
    place(m, 1, 0, 0); place(m, 2, -4, 3.2);
    let hurt = 0;
    for (let i = 0; i < 60; i++) {
      seen.push([b.u, b.v, m.tick]);
      const [u, v, tick] = seen[Math.max(0, seen.length - 1 - late)], lead = 3.2 / WANDS.spark.speed * PLAYER.speed;
      m.input(2, [[++seq, 100, 0, 0, 0]]);
      if (i === when) m.input(1, [[++seq, 0, 0, packAngle(Math.atan2(v, u + lead)), 1, ...(tellsServer ? [tick] : [])]]);
      m.step();
      hurt += m.take().filter(e => e.e === 'hurt' && e.id === 2).length;
    }
    if (hurt) counted++;
  }
  return counted;
}
test('a shot counts when it touches what the shooter saw, also on a slow line', () => {
  assert.equal(lateShooter(0, false), 20);
  assert.ok(lateShooter(8, false) <= 2, 'the old problem: the server only looks at where people are now');
  assert.equal(lateShooter(8, true), 20);
});

test('nobody can claim to see far into the past', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] }), b = m.all.get(2);
  m.map.solids = []; m.map.water = [];
  place(m, 1, 0, 0); place(m, 2, 3, 0);
  for (let i = 0; i < 5; i++) m.step();
  const long = m.tick;
  place(m, 2, 3, 9);
  for (let i = 0; i < TICKS; i++) m.step();
  m.input(1, [[++seq, 0, 0, 0, 1, long]]);
  for (let i = 0; i < TICKS; i++) m.step();
  assert.equal(b.hearts, PLAYER.hearts);
});

test('every shot the phone shows is also fired by the server, even when messages arrive in bunches', () => {
  const m = open({ kind: 'solo', players: [{ id: 1 }, { id: 2 }] }), steps = [];
  let wait = 0, shown = 0, fired = 0;
  for (let i = 0; i < 300; i++) {
    const fire = wait <= 0 ? 1 : 0;                          // taps at the first moment the phone allows it
    if (fire) { shown++; wait = WANDS.spark.wait; }
    wait = Math.max(0, wait - 1 / TICKS);
    steps.push([++seq, 0, 0, 512, fire]);
    if (i % 4 === 3 || i % 7 === 0) m.input(1, steps.splice(0));
    m.step();
    fired += m.take().filter(e => e.e === 'shot').length;
  }
  for (let i = 0; i < 20; i++) { m.step(); fired += m.take().filter(e => e.e === 'shot').length; }
  assert.ok(shown - fired <= 1, `the phone showed ${shown}, the server fired ${fired}`);
});
