// One office event: who is here, which arenas are playing, and who goes through. It lives in the memory of one process.
import { randomBytes, randomInt } from 'node:crypto';
import { MAP_NAMES } from '../shared/maps.js';
import { MODES, SKINS, STEP } from '../shared/rules.js';
import { random } from '../shared/seed.js';
import { createBot } from './bots.js';
import { createMatch } from './match.js';
import { arenas, nextRound, shuffle, through } from './tournament.js';

export const LIMIT = { players: 60, people: 100, grace: 30 };   // someone away for longer than `grace` seconds misses the next round
const BREAK = 5, SHOW = 4;                                   // seconds before a round, and after it
const BOTS = ['Byte', 'Pixel', 'Widget', 'Gizmo', 'Sprocket', 'Cookie', 'Turbo', 'Biscuit', 'Nugget', 'Pickle', 'Waffle', 'Noodle'];

const letters = /[^\p{L}\p{M}\p{N} ._'-]/gu;
export const cleanName = text => String(text ?? '').normalize('NFC').replace(letters, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();

export function createEvent({ code = 'LOCAL', hostKey, seed = randomInt(2 ** 31) } = {}) {
  const rnd = random(seed), people = new Map(), settings = { mode: 'standing', map: 'random', bots: 0 };
  let phase = 'lobby', stage = 0, fields = [], champion = null, clock = 0, nextId = 1, version = 0, last = null;
  const touch = () => { version++; }, pick = list => list[Math.floor(rnd() * list.length)];
  const here = p => p.bot || p.online || clock - p.left < LIMIT.grace;
  const players = () => [...people.values()].filter(p => !p.watch);

  function nameFor(wanted, me) {
    const base = cleanName(wanted) || 'Player', taken = new Set([...people.values()].filter(p => p !== me).map(p => p.name.toLowerCase()));
    let name = base;
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base.slice(0, 12 - String(i).length)}${i}`;
    return name;
  }
  const skinFor = s => (SKINS.includes(s) ? s : pick(SKINS));

  // ---- people
  /** Join, or come back with the secret you were given the first time. */
  function join({ token, name, skin, watch, key } = {}) {
    const known = token && [...people.values()].find(p => p.token === token && !p.bot), host = !!hostKey && key === hostKey;
    if (known) {
      if (known.online && (known.host || !host)) return known;    // only changed lines: nothing new for the others
      Object.assign(known, { online: true, host: known.host || host });
      fields.forEach(f => f.match?.away(known.id, false));
      touch();
      return known;
    }
    if (people.size >= LIMIT.people) throw new Error('This event is full.');
    if (!watch && players().filter(p => !p.bot).length >= LIMIT.players) throw new Error(`This event already has ${LIMIT.players} players.`);
    const p = { id: nextId++, token: randomBytes(16).toString('hex'), name: nameFor(name), skin: skinFor(skin), watch: !!watch, host, bot: false, online: true, left: 0, knockouts: 0, wins: 0, inPlay: false };
    people.set(p.id, p);
    if (phase === 'lobby') setBots(settings.bots);
    touch();
    return p;
  }
  function leave(id) {
    const p = people.get(id);
    if (!p) return;
    p.online = false;
    p.left = clock;
    fields.forEach(f => f.match?.away(id, true));
    touch();
  }
  function remove(id) {
    const p = people.get(id);
    if (!p || p.host) return false;
    fields.forEach(f => { f.match?.drop(id); f.ids = f.ids.filter(x => x !== id); });
    people.delete(id);
    touch();
    return true;
  }
  function change(id, { name, skin }) {
    const p = people.get(id);
    if (!p || phase === 'play') return;
    if (name !== undefined && cleanName(name)) p.name = nameFor(name, p);
    if (SKINS.includes(skin)) p.skin = skin;
    touch();
  }

  // ---- computer players
  const minds = new Map();
  function setBots(n) {
    const room = Math.max(0, LIMIT.players - players().filter(p => !p.bot).length);
    n = Math.max(0, Math.min(11, room, Math.floor(Number(n) || 0)));
    settings.bots = n;
    const bots = [...people.values()].filter(p => p.bot);
    for (const b of bots.slice(n)) { people.delete(b.id); minds.delete(b.id); }
    for (let i = bots.length; i < n; i++) {
      const id = nextId++;
      people.set(id, { id, name: nameFor(BOTS[i % BOTS.length]), skin: pick(SKINS), watch: false, host: false, bot: true, online: true, left: 0, knockouts: 0, wins: 0, inPlay: false });
      minds.set(id, createBot(id, rnd));
    }
    touch();
  }
  function set({ mode, map, bots }) {
    if (phase === 'play') return;
    if (MODES.includes(mode)) settings.mode = mode;
    if (map === 'random' || MAP_NAMES.includes(map)) settings.map = map;
    if (bots !== undefined) setBots(bots);
    touch();
  }

  // ---- playing
  const mapFor = field => (settings.map !== 'random' ? settings.map : pick(MAP_NAMES.filter(m => m !== field.map)));
  function openStage(groups) {
    stage++;
    fields = groups.map((ids, i) => ({ id: `${stage}.${i + 1}`, number: i + 1, ids, all: [...ids], round: 0, map: null, match: null, state: 'break', until: 0, best: [], score: null, rounds: [] }));
    fields.forEach(prepare);
    touch();
  }
  function start() {
    if (phase === 'play') return 'The game is already running.';
    const ids = players().filter(here).map(p => p.id);
    if (ids.length < 2) return 'You need at least 2 players. You can add computer players.';
    for (const p of people.values()) { p.knockouts = 0; p.inPlay = ids.includes(p.id); }
    phase = 'play'; champion = null; stage = 0; last = null;
    openStage(arenas(ids, rnd));
    return null;
  }
  function done(field, best) { Object.assign(field, { state: 'done', best, match: null }); touch(); }
  /** Set up the next match of an arena, a few seconds before it begins. */
  function prepare(field) {
    const all = field.ids.filter(id => people.has(id)), ids = all.filter(id => here(people.get(id))), use = ids.length > 1 ? ids : all;       // if nearly everybody is away, the internet is down: wait for them instead of naming a winner
    if (use.length <= 1) return done(field, use);
    field.ids = use;
    field.round++;
    field.map = mapFor(field);
    const plan = settings.mode === 'standing' ? nextRound(use, rnd) : { kind: 'knockouts', players: shuffle(use, rnd).map(id => ({ id })) };
    field.match = createMatch({ ...plan, map: field.map, seed: Math.floor(rnd() * 2 ** 31) });
    for (const id of use) if (!people.get(id).online) field.match.away(id, true);
    field.state = 'break';
    field.until = clock + BREAK;
    touch();
  }
  function finished(field) {
    const { result, kind } = field.match;
    for (const r of result.ranking) { const p = people.get(r.id); if (p) p.knockouts += r.knockouts; }
    field.rounds.push({ kind, players: result.ranking.length, winners: result.winners });
    field.score = result;
    field.state = 'show';
    field.until = clock + SHOW;
    touch();
  }
  function advance(field) {
    const { kind, result } = field.match, still = ids => ids.filter(id => people.has(id));
    if (kind === 'teams') { field.ids = still(result.winners); field.match = null; return prepare(field); }
    const order = still(result.ranking.map(r => r.id));
    done(field, order.slice(0, kind === 'knockouts' ? through(fields.length) : 1));
  }
  function stageOver() {
    const best = fields.flatMap(f => f.best).filter(id => people.has(id));
    if (best.length > 1 && fields.length > 1) return openStage(arenas(best, rnd));
    champion = best[0] ?? null;
    const p = people.get(champion);
    if (p) p.wins++;
    last = { champion, mode: settings.mode, table: players().filter(q => q.inPlay).sort((a, b) => (b.id === champion) - (a.id === champion) || b.knockouts - a.knockouts).map(q => [q.id, q.knockouts]) };
    phase = 'done';
    touch();
  }
  function lobby() { if (phase === 'done') { phase = 'lobby'; fields = []; champion = null; for (const p of people.values()) p.inPlay = false; for (const p of [...people.values()]) if (!here(p) && !p.host) people.delete(p.id); setBots(settings.bots); touch(); } }

  return {
    code, settings, people, join, leave, remove, change, set, start, lobby,
    get phase() { return phase; }, get fields() { return fields; }, get version() { return version; }, get clock() { return clock; }, get champion() { return champion; },
    isHostKey: key => !!hostKey && key === hostKey,
    /** The arena someone should see: their own, or the best one to watch. */
    fieldFor(id, wanted) {
      const own = fields.find(f => f.match && f.match.all.has(id));
      return own ?? fields.find(f => f.id === wanted && f.match) ?? fields.find(f => f.match && f.all.includes(id)) ?? fields.find(f => f.match) ?? null;
    },
    input(id, steps) { for (const f of fields) if (f.match?.all.has(id)) f.match.input(id, steps); },
    tick() {
      clock += STEP;
      if (phase !== 'play') return;
      for (const f of fields) {
        if (f.state === 'break' && clock >= f.until) { f.state = 'live'; touch(); }
        else if (f.state === 'live') {
          for (const id of f.match.all.keys()) minds.get(id)?.step(f.match);
          f.match.step();
          // away for too long in a match without coming back: they are out, so the others need not hunt for them
          if (f.match.kind !== 'knockouts') for (const id of f.match.all.keys()) { const p = people.get(id); if (!p || !here(p)) f.match.drop(id); }
          if (f.match.result) finished(f);
        } else if (f.state === 'show' && clock >= f.until) advance(f);
      }
      if (phase === 'play' && fields.every(f => f.state === 'done')) stageOver();
    },
    /** What everybody may know. Never contains anybody's secret. */
    view() {
      return {
        code, phase, stage, champion, settings: { ...settings }, last,
        people: [...people.values()].map(p => ({ id: p.id, name: p.name, skin: p.skin, on: p.online, bot: p.bot, watch: p.watch, host: p.host, ko: p.knockouts, wins: p.wins, play: p.inPlay })),
        fields: fields.map(f => ({ id: f.id, number: f.number, state: f.state, round: f.round, map: f.map, ids: f.ids, all: f.all, best: f.best, left: Math.max(0, f.until - clock), rounds: f.rounds.map(r => ({ kind: r.kind, players: r.players, winners: r.winners.length })), score: f.state === 'show' ? f.score : null })),
      };
    },
  };
}
