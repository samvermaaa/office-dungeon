import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, createEvent, LIMIT } from '../server/event.js';
import { arenas, nextRound, through } from '../server/tournament.js';
import { random } from '../shared/seed.js';
import { TICKS } from '../shared/rules.js';

const ids = n => Array.from({ length: n }, (_, i) => i + 1);

test('12 people: 6 v 6, then 3 v 3, then the last 3', () => {
  const rnd = random(3), sizes = r => [0, 1].map(t => r.players.filter(p => p.team === t).length);
  const a = nextRound(ids(12), rnd);
  assert.deepEqual([a.kind, sizes(a)], ['teams', [6, 6]]);
  const b = nextRound(ids(6), rnd);
  assert.deepEqual([b.kind, sizes(b)], ['teams', [3, 3]]);
  assert.equal(nextRound(ids(3), rnd).kind, 'solo');
});

test('any crowd from 2 to 60 shrinks to one winner', () => {
  const rnd = random(5);
  for (let n = 2; n <= 60; n++) {
    let left = ids(n), stages = 0;
    while (left.length > 1) {
      const groups = arenas(left, rnd);
      assert.equal(groups.flat().length, left.length);
      assert.ok(groups.every(g => g.length <= 12 && g.length >= 1) && Math.max(...groups.map(g => g.length)) - Math.min(...groups.map(g => g.length)) <= 1);
      left = groups.map(g => { let q = g; while (q.length > 3) { const r = nextRound(q, rnd), t = rnd() < .5 ? 0 : 1; q = r.players.filter(p => p.team === t).map(p => p.id); assert.ok(q.length); } return q[0]; });
      assert.ok(++stages <= 3);
    }
  }
});

test('Most Knockouts: the next stage fits in one arena', () => { for (let n = 2; n <= 5; n++) assert.ok(through(n) * n <= 12); });

test('names are cleaned, and two people never share one', () => {
  assert.equal(cleanName('  <b>Asha</b>  '), 'bAshab');
  assert.equal(cleanName('आशा'), 'आशा');
  const e = createEvent({ seed: 1 });
  assert.deepEqual([e.join({ name: 'Asha' }).name, e.join({ name: 'asha' }).name, e.join({ name: '<>' }).name], ['Asha', 'asha2', 'Player']);
});

/** Play a whole event with computer players only, as fast as the computer can. */
function playOut(e) { let n = 0; while (e.phase === 'play') { e.tick(); assert.ok(++n < TICKS * 60 * 30, 'this event never ends'); } return n / TICKS; }

for (const mode of ['standing', 'knockouts']) test(`a whole event with computer players has one winner: ${mode}`, () => {
  const e = createEvent({ seed: 9 });
  e.set({ mode, bots: 11 });
  const p = e.join({ name: 'Sam' });
  assert.equal(e.start(), null);
  playOut(e);
  assert.equal(e.phase, 'done');
  assert.ok(e.people.has(e.champion));
  assert.ok(e.people.has(p.id));
});

test('coming back with your secret gives you the same player; the wrong one does not', () => {
  const e = createEvent({ seed: 2 }), p = e.join({ name: 'Meera', skin: 'fairy' });
  e.join({ name: 'Imran' });
  e.start();
  e.leave(p.id);
  for (let i = 0; i < TICKS * 8; i++) e.tick();
  assert.equal(e.join({ token: p.token }).id, p.id);
  assert.notEqual(e.join({ token: 'guess', name: 'X' }).id, p.id);
});

test('someone who stays away is out, and the event goes on', () => {
  const e = createEvent({ seed: 4 }), a = e.join({ name: 'A' }), b = e.join({ name: 'B' });
  e.start();
  for (let i = 0; i < TICKS * 6; i++) e.tick();
  e.leave(a.id);
  playOut(e);
  assert.equal(e.champion, b.id);
  assert.ok(e.clock < 6 + LIMIT.grace + 10);
});

test('secrets are never shown to others', () => {
  const e = createEvent({ hostKey: 'host-secret' }), p = e.join({ name: 'A', key: 'host-secret' });
  assert.ok(p.host);
  const seen = JSON.stringify(e.view());
  assert.ok(!seen.includes(p.token) && !seen.includes('host-secret'));
});

test('when the internet of the whole office fails between rounds, the final is still played', () => {
  const e = createEvent({ hostKey: 'k', seed: 5 }), ids = Array.from({ length: 24 }, (_, i) => e.join({ name: `P${i}` }).id);
  e.set({ mode: 'knockouts' });
  assert.equal(e.start(), null);
  for (const id of ids) e.leave(id);                         // away for the whole round, much longer than the grace time
  while (e.fields.length > 1) e.tick();
  for (let i = 0; i < TICKS; i++) e.tick();
  assert.equal(e.phase, 'play');
  assert.ok(e.fields[0].match.all.size > 1);
});
