// Shared by the two web functions. Every event runs in its own small machine (a Vercel Sandbox) named after its code.
import { Sandbox } from '@vercel/sandbox';

export const PORT = 3000, SPARES = [3001, 3002, 3003], TAG = { app: 'office-dungeon' }, MOST = 8;      // the free plan allows 10 machines at once
export const nameOf = code => `dungeon-${code.toLowerCase()}`;
export const health = async sandbox => { try { return await (await fetch(`${sandbox.domain(PORT)}/health`, { signal: AbortSignal.timeout(4000) })).json(); } catch { return null; } };
export const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export { Sandbox };
