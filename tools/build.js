// Puts everything the phones need into dist/, and the game server into one file for the Vercel Sandbox.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dressMap } from '../client/dress.js';
import { MAP_NAMES } from '../shared/maps.js';
import { GIFTS, SKINS } from '../shared/rules.js';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['client/app.js'], bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari16'], outfile: 'dist/app.js', legalComments: 'none' });
await build({ entryPoints: ['server/main.js'], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: 'build/server.mjs', external: ['bufferutil', 'utf-8-validate'], banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
for (const f of ['index.html', 'style.css']) copyFileSync(`client/${f}`, `dist/${f}`);
copyFileSync('node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2', 'dist/font.woff2');

// only the pieces that are used travel to the phones
const meta = JSON.parse(readFileSync('assets/pieces.json')), bin = readFileSync('assets/pieces.bin'), used = new Set(MAP_NAMES.flatMap(id => dressMap(id).placements.map(p => p.piece)));
const parts = [...SKINS.map(s => (s === 'knight' ? 'hero' : s)), ...GIFTS.kinds.map(k => `gift_${k}`), 'shade'], keep = {}, chunks = [];
let at = 0;
for (const [name, p] of Object.entries(meta.pieces)) {
  if (!used.has(name) && !parts.some(x => name === x || name.startsWith(`${x}.`))) continue;
  chunks.push(bin.subarray(p.start * 12, (p.start + p.count) * 12));
  keep[name] = { ...p, start: at };
  at += p.count;
}
for (const name of used) if (!keep[name]) throw new Error(`A map uses "${name}", which was never made`);
const small = Buffer.concat(chunks), packed = gzipSync(small, { level: 9 });
writeFileSync('dist/pieces.json', JSON.stringify({ ...meta, pieces: keep }));
writeFileSync('dist/pieces.bin', small);
writeFileSync('dist/pieces.bin.gz', packed);
console.log(`dist: ${Object.keys(keep).length} pieces, ${(packed.length / 1e6).toFixed(2)} MB art, ${(readFileSync('dist/app.js').length / 1e6).toFixed(2)} MB code`);
