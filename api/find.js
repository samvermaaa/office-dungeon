// GET /api/find?code=ABCD: answers { url, spares }, the addresses where the phones of this event connect.
import { nameOf, PORT, reply, Sandbox, SPARES } from './_sandbox.js';

export async function GET(request) {
  const code = String(new URL(request.url).searchParams.get('code')).toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) return reply(404, { error: 'No game has this code.' });
  try {
    const box = await Sandbox.get({ name: nameOf(code) });
    if (box.status !== 'running') return reply(404, { error: 'This game has ended.' });
    const [url, ...spares] = [PORT, ...SPARES].map(port => `${box.domain(port).replace(/^http/, 'ws')}/play/${code}`);
    return reply(200, { url, spares });
  } catch (e) {
    if (e?.response?.status === 404) return reply(404, { error: 'No game has this code.' });
    console.error(e);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
}
