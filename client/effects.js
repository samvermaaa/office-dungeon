// Shots, rings on the ground, sparks and dust, as triangles in the same format as the art. No browser code.
import { ahead } from './aim.js';
import { STRIDE } from './pieces.js';

const MAX = 24000, S2 = Math.SQRT1_2, TAU = Math.PI * 2, DITHER = 3;

export function createEffects({ ramps, elev }, px) {
  const out = new Float32Array(MAX * STRIDE), id = Object.fromEntries(ramps.map((r, i) => [r, i])), bits = [], waves = [];
  let n = 0;
  const point = (u, v, z, ramp, shade, flag) => {
    if (n >= MAX) return;
    out.set([(u - v) * S2, (u + v) * S2, z, 0, 0, 1, id[ramp], shade, 1, flag], n++ * STRIDE);
  };
  const quad = (a, b, c, d, ramp, shade = 0, flag = 0) => { for (const p of [a, b, c, a, c, d]) point(...p, ramp, shade, flag); };

  /** A flat ring on the ground. */
  function band(u, v, from, to, ramp, { flag = 0, z = .07, parts = 32 } = {}) {
    if (to <= from) return;
    for (let i = 0; i < parts; i++) {
      const a = i / parts * TAU, b = (i + 1) / parts * TAU, at = (k, r) => [u + Math.cos(k) * r, v + Math.sin(k) * r, z];
      quad(at(a, from), at(a, to), at(b, to), at(b, from), ramp, 0, flag);
    }
  }
  /** A little square that always covers whole pixels. */
  const c = Math.cos(elev), s = Math.sin(elev);
  function square(u, v, z, size, ramp, shade = 0) {
    const h = size * px / 2, at = (x, y) => [u + x, v + y * s, z + y * c];
    quad(at(-h, -h), at(h, -h), at(h, h), at(-h, h), ramp, shade);
  }

  return {
    out,
    /** Throw `count` sparks from a point. */
    burst(u, v, z, count, look, { speed = 5, up = 4, life = .5, size = 3, fall = 14, wide = TAU, face = 0 } = {}) {
      for (let i = 0; i < count; i++) {
        const [x, y] = ahead(face + (i / count - .5 + (i % 3) * .11) * wide * 180 / Math.PI), k = speed * (.45 + .55 * ((i * 7) % 5) / 4);
        bits.push({ u, v, z, du: x * k, dv: y * k, dz: up * (.5 + .5 * ((i * 3) % 4) / 3), t: 0, life: life * (.7 + .3 * ((i * 5) % 3) / 2), size, fall, ramp: look[i % look.length] });
      }
      if (bits.length > 400) bits.splice(0, bits.length - 400);
    },
    /** A ring that runs outward, for a blast or somebody coming back. */
    wave(u, v, r, ramp, life = .35) { waves.push({ u, v, r, ramp, life, t: 0 }); },
    clear() { bits.length = waves.length = 0; },
    tick(dt) {
      for (const b of bits) { b.t += dt; b.u += b.du * dt; b.v += b.dv * dt; b.dz -= b.fall * dt; b.z = Math.max(.1, b.z + b.dz * dt); if (b.z <= .1) { b.du *= .8; b.dv *= .8; } }
      for (const w of waves) w.t += dt;
      for (const list of [bits, waves]) for (let i = list.length - 1; i >= 0; i--) if (list[i].t > list[i].life) list.splice(i, 1);
    },
    /**
     * Write everything that is visible now; returns the number of points.
     * feet: [{ u, v, ramp, big }]  shots: [{ u, v, du, dv, kind, ramp }]  line: { u, v, du, dv, far } or null  ring: radius or null
     */
    build({ feet = [], shots = [], line = null, ring = null }, t) {
      n = 0;
      if (ring !== null) { band(0, 0, ring, ring + .35, 'error', { parts: 90 }); band(0, 0, ring + .35, ring + 40, 'error', { flag: DITHER, parts: 60 }); }
      for (const f of feet) band(f.u, f.v, f.big ? .62 : .66, f.big ? .86 : .8, f.ramp, { parts: 18 });
      if (line) for (let d = 1.3; d < line.far; d += .62) square(line.u + line.du * d, line.v + line.dv * d, .5, 2, 'petal', .1);
      for (const { u, v, du, dv, kind, ramp } of shots) {
        const big = kind === 'blast' ? 8 : kind === 'long' ? 5 : 6, tail = kind === 'long' ? 9 : 4;
        for (let i = tail; i > 0; i--) square(u - du * i * .24, v - dv * i * .24, .92, Math.max(1, Math.round(big * (1 - i / (tail + 1)))), ramp);
        square(u, v, .92, big, ramp);
        square(u, v, .94, Math.max(2, big - 4), 'petal', .2);
      }
      for (const w of waves) { const k = w.t / w.life, r = w.r * (.3 + .7 * k); band(w.u, w.v, r * (.55 + .4 * k), r, w.ramp, { z: .3 }); band(w.u, w.v, 0, r * .8, w.ramp, { flag: DITHER, z: .12 }); }
      for (const b of bits) square(b.u, b.v, b.z, Math.max(1, Math.round(b.size * (1 - .7 * b.t / b.life))), b.ramp);
      return n;
    },
  };
}
