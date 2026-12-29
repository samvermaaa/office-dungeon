import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { createHub } from '../server/hub.js';
import { PLAYER, TICKS } from '../shared/rules.js';

/** A pretend phone line. */
function line(hub) {
  const ws = Object.assign(new EventEmitter(), { readyState: 1, bufferedAmount: 0, got: [], ping() { ws.emit('pong'); }, send(text) { ws.got.push(JSON.parse(text)); }, close() { if (ws.readyState === 1) { ws.readyState = 3; ws.emit('close'); } }, terminate() { ws.close(); } });
  ws.say = m => ws.emit('message', JSON.stringify(m), false);
  ws.all = t => ws.got.filter(m => m.t === t);
  hub.connect(ws);
  return ws;
}
const run = (hub, seconds) => { for (let i = 0; i < seconds * TICKS; i++) hub.tick(); };
function playing() {
  const hub = createHub({ code: 'TEST', hostKey: 'k' }), a = line(hub), b = line(hub);
  a.say({ t: 'hello', name: 'A', key: 'k' }); b.say({ t: 'hello', name: 'B' });
  a.say({ t: 'set', mode: 'knockouts' }); a.say({ t: 'start' });
  run(hub, 10);
  const { token, id } = a.all('you')[0], { field: f, round: r } = a.all('match')[0], last = a.all('s').at(-1);
  return { hub, a, b, token, id, at: { f, r, k: last.k }, body: () => hub.event.fields[0].match.all.get(id) };
}

test('a cut line: the spare carries on in the same place, and nobody else notices', () => {
  const { hub, a, b, token, id, at, body } = playing(), spare = line(hub), { u, v } = body(), news = b.all('event').length;
  spare.say({ t: 'spare', token });
  run(hub, 12);
  assert.equal(spare.readyState, 1, 'a spare line may wait');
  at.k = a.all('s').at(-1).k;
  a.close();
  run(hub, 1);
  spare.say({ t: 'hello', token, at });
  run(hub, 1);
  assert.equal(spare.all('you')[0].id, id);
  assert.equal(spare.all('you')[0].same, true);
  assert.equal(spare.all('match').length, 0, 'the arena is not built again');
  assert.ok(spare.all('s').length > 10);
  assert.deepEqual([body().u, body().v, body().away], [u, v, false]);
  assert.equal(b.all('event').length, news);
});

test('both lines carry steps and pictures, and every step counts once', () => {
  const { hub, a, token, at, body } = playing(), second = line(hub), from = body().u;
  second.say({ t: 'spare', token });
  for (let i = 1; i <= TICKS; i++) { const m = { t: 'i', s: [[i, from > 0 ? -100 : 100, 0, 0, 0]] }; a.say(m); second.say(m); hub.tick(); }
  const once = Math.abs(body().u - from);
  assert.ok(once > 1 && once < PLAYER.speed * 1.05, `walked ${once}`);
  const [x, y] = [a, second].map(l => l.all('s').at(-1));
  assert.deepEqual(x.p, y.p);
  assert.deepEqual(y.q, [at.f, at.r]);
  a.close();                                                 // even while the first line is gone, the second plays on
  for (let i = TICKS + 1; i <= TICKS * 2; i++) { second.say({ t: 'i', s: [[i, 0, 0, 0, 0]] }); hub.tick(); }
  assert.equal(second.all('s').at(-1).a, TICKS * 2);
});

test('what happened during the cut is told exactly once', () => {
  const { hub, a, b, token, at } = playing();
  a.close();
  b.say({ t: 'i', s: [[1, 0, 0, 0, 1]] });
  run(hub, .5);
  const back = line(hub);
  back.say({ t: 'hello', token, at });
  run(hub, .5);
  assert.equal(back.all('s').flatMap(s => s.e ?? []).filter(e => e.e === 'shot').length, 1);
});

test('when the second line takes over, nothing is told twice', () => {
  const { hub, a, b, token, at } = playing(), second = line(hub);
  second.say({ t: 'spare', token });
  run(hub, .2);
  a.close();
  b.say({ t: 'i', s: [[1, 0, 0, 0, 1]] });
  run(hub, .2);                                              // the second line has told it; now it becomes the first, with an older `at`
  second.say({ t: 'hello', token, at });
  run(hub, .5);
  assert.equal(second.all('s').flatMap(s => s.e ?? []).filter(e => e.e === 'shot').length, 1);
});

test('gone for longer: the arena is sent again, and the others see that somebody left', () => {
  const { hub, a, b, token, at } = playing();
  a.close();
  run(hub, 5);
  assert.equal(b.all('event').at(-1).people.find(p => p.name === 'A').on, false);
  const back = line(hub);
  back.say({ t: 'hello', token, at });
  run(hub, 1);
  assert.equal(back.all('match').length, 1);
});

test('a stranger cannot keep an empty line open as a spare', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const hub = createHub({ code: 'TEST', hostKey: 'k' }), ws = Object.assign(new EventEmitter(), { readyState: 1, bufferedAmount: 0, send() {}, ping() {}, close() { ws.readyState = 3; ws.emit('close'); } });
  const real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms) => { const id = real(f, ms); return Object.assign(Object(id), { unref() {} }); };
  try { hub.connect(ws); } finally { globalThis.setTimeout = real; }
  ws.emit('message', JSON.stringify({ t: 'spare', token: 'guess' }), false);
  t.mock.timers.tick(10_001);
  assert.equal(ws.readyState, 3);
});
