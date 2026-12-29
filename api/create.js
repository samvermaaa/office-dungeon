// POST /api/create: starts a machine for a new event and answers { code, hostKey }.
import { randomBytes, randomInt } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { health, MOST, nameOf, PORT, reply, Sandbox, SPARES, TAG } from './_sandbox.js';

const LETTERS = 'BCDFGHJKLMNPQRSTVWX', MINUTES = 45;        // 45 minutes is the longest the free plan allows

/** How many events are running. Machines whose game has closed are stopped here, so they do not take up a place. */
async function running() {
  const { sandboxes } = await Sandbox.list({ tags: TAG, limit: 50 });
  const on = sandboxes.filter(s => s.status === 'running' || s.status === 'pending');
  if (on.length < MOST) return on.length;
  const alive = await Promise.all(on.map(async s => { const box = await Sandbox.get({ name: s.name }); if (await health(box)) return 1; await box.stop().catch(() => {}); return 0; }));
  return alive.reduce((a, b) => a + b, 0);
}

export async function POST() {
  let box = null;
  try {
    if (await running() >= MOST) return reply(503, { error: 'Too many games are open right now. Please try again in a few minutes.' });
    const code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''), hostKey = randomBytes(16).toString('hex');
    box = await Sandbox.create({ name: nameOf(code), region: 'bom1', ports: [PORT, ...SPARES], timeout: MINUTES * 60_000, resources: { vcpus: 1 }, persistent: false, tags: TAG });
    await box.writeFiles([{ path: 'server.mjs', content: await readFile(join(process.cwd(), 'build', 'server.mjs')) }]);
    await box.runCommand({ cmd: 'node', args: ['server.mjs'], detached: true, env: { EVENT_CODE: code, HOST_KEY: hostKey, PORT: String(PORT), SPARE_PORTS: SPARES.join() } });
    for (let i = 0; i < 40; i++) { if (await health(box)) return reply(200, { code, hostKey }); await new Promise(r => setTimeout(r, 250)); }
    throw new Error('The game server did not start');
  } catch (e) {
    console.error(e);
    await box?.stop().catch(() => {});
    return reply(500, { error: 'The game could not be opened. Please try again.' });
  }
}
