// GET /api/find?code=ABCD: answers { url }, the address where the phones of this event connect.
import { nameOf, PORT, reply, Sandbox } from './_sandbox.js';

export async function GET(request) {
  const code = String(new URL(request.url).searchParams.get('code')).toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) return reply(404, { error: 'No game has this code.' });
  try {
    const box = await Sandbox.get({ name: nameOf(code) });
    if (box.status !== 'running') return reply(404, { error: 'This game has ended.' });
    return reply(200, { url: `${box.domain(PORT).replace(/^http/, 'ws')}/play/${code}` });
  } catch (e) {
    if (e?.response?.status === 404) return reply(404, { error: 'No game has this code.' });
    console.error(e);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
}
