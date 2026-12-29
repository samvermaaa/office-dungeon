// Poses characters. One set of movements fits all twelve. Positions snap to whole pixels, so nothing shimmers.
import * as THREE from 'three';
import { place, UP } from './render.js';
import { GROUP } from './pieces.js';

const M = () => new THREE.Matrix4(), { sin, abs, max, min, PI } = Math, clamp = x => max(0, min(1, x));
const PIECE = { knight: 'hero' };                            // the knight still has the name from Repo Dungeon
export const SIZE = 1.18;

/** `i` decides the group: neighbours with different groups get an outline between them. */
export const makeActor = (view, skin, i = 0) => view.actor(PIECE[skin] ?? skin, GROUP.hero + i % 5);

function pose(view, actor, { u, v, face = 0, scale = 1, lift = 0, high = 0, tilt = 0, flat = 1 }, turns = {}) {
  const { px, sinE, cosE, camUp } = view, at = place(Math.round(u / px) * px, Math.round(v * sinE / px) * px / sinE);
  const base = M().makeTranslation(at.clone().addScaledVector(UP, .05 + Math.round(high * cosE / px) * px / cosE).addScaledVector(camUp, Math.round(lift) * px)).multiply(M().makeRotationZ(face * PI / 180));
  if (tilt) base.multiply(M().makeRotationX(tilt));
  base.multiply(M().makeScale(scale * (2 - flat), scale * (2 - flat), scale * flat));
  for (const [name, m] of Object.entries(actor.parts)) {
    m.matrix.copy(base);
    if (turns[name]) m.matrix.multiply(M().makeTranslation(m.pivot)).multiply(M().makeRotationFromEuler(new THREE.Euler(...turns[name], 'ZXY'))).multiply(M().makeTranslation(m.pivot.clone().negate()));
    m.matrixWorldNeedsUpdate = true;
  }
  if (!actor.blob) return;
  const k = scale / 1.4 * (1 - min(.45, high * .09));
  actor.blob.matrix.makeTranslation(at).multiply(M().makeScale(k, k, 1));
  actor.blob.matrixWorldNeedsUpdate = true;
}

/** p: { u, v, face, run (0 to 1), phase, shot (seconds since the last shot), fell (seconds since falling, or null), cheer } */
export function posePlayer(view, actor, p, t) {
  const w = sin(p.phase), run = p.run, breath = sin(t * 3.2 + p.phase * .1), kick = clamp(1 - p.shot / .16), up = clamp(1.6 - p.shot / .5);
  const body = { u: p.u, v: p.v, face: p.face, scale: SIZE, lift: run > .1 ? abs(w) * 1.6 * run : breath > .3 ? 1 : 0, tilt: -.10 * kick };
  let legs = w * .85 * run, arm = [.16 * (1 - up) - .5 * kick - .15 * w * run * (1 - up), 0, .12 * up], hand = [-w * .6 * run, 0, 0];
  if (p.fell !== null) { const d = clamp(p.fell / .35); body.tilt = -1.5 * d * d; body.high = .25 * d; arm = [-1.2 * d, 0, -.8 * d]; hand = [-1.2 * d, 0, .8 * d]; legs = 0; }
  if (p.cheer) { const j = abs(sin(t * 5)); body.high = .5 * j; body.lift = 0; arm = [-1.5, 0, .15 * sin(t * 5)]; hand = [-2.3, 0, -.2 * sin(t * 5)]; legs = .3 * j; }
  const flap = (run > .1 ? .30 * sin(t * 16) : .14 * sin(t * 4)), sway = .16 * sin(t * (run > .1 ? 11 : 3));
  pose(view, actor, body, {
    legL: [legs, 0, 0], legR: [-legs, 0, 0], arm, hand, shield: [0, 0, .05 * breath + .3 * w * run], head: [-.02 * breath - .04 * run, 0, 0],
    cape: [.05 + .45 * run + .07 * sin(t * 6), 0, .04 * sin(t * 4)], tail: [.10 * run, 0, sway], wingL: [0, 0, -.10 - flap], wingR: [0, 0, .10 + flap],
  });
}

export const poseGift = (view, actor, g, t) => pose(view, actor, { u: g.u, v: g.v, scale: 1.25, face: 18 * sin(t * 2.4), lift: 2 + 2.4 * sin(t * 3 + g.u) });
export const portraitOf = (view, skin) => view.portrait((u, v) => {
  const a = makeActor(view, skin);
  posePlayer(view, a, { u, v, face: 45 - 22, run: 0, phase: 0, shot: .3, fell: null }, 0);
  return a;
});
