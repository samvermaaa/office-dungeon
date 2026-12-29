// Draws an arena as pixel art, from above and at an angle. The picture is small and scaled up in whole steps.
// Everything is drawn as "which colour ramp, how light" first; outlines and colours are added at the end. Taken from Repo Dungeon, with a camera that follows you.
import * as THREE from 'three';
import { fieldAt } from '../shared/field.js';
import { createEffects } from './effects.js';
import { colours } from './palette.js';
import { bake, GROUP, STRIDE } from './pieces.js';
import { copyStill, depthOnly, FIELD_SPAN, flat, ink, paint, surface, tidy, vertex } from './shaders.js';

const PX = 16.4 / 270;                                       // ground units in one pixel of the picture
const PIXELS = 480 * 270;                                    // about how many pixels to draw; every phone gets the same amount of view
const V = (...a) => new THREE.Vector3(...a);
export const RT = V(1, 1, 0).normalize(), FW = V(-1, 1, 0).normalize(), UP = V(0, 0, 1);
export const place = (u, v, z = 0) => V().addScaledVector(RT, u).addScaledVector(FW, v).addScaledVector(UP, z);

export function createRenderer(canvas, library) {
  const { ramps, elev, pieces } = library.meta, sinE = Math.sin(elev), cosE = Math.cos(elev);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);
  const gl = renderer.getContext(), FULL = gl.getExtension('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;    // some older phones only have the smaller kind

  let W = 480, H = 270, at = { u: 0, v: 0 };
  const toCam = FW.clone().multiplyScalar(-cosE).addScaledVector(UP, sinE), camUp = V().crossVectors(toCam, RT).normalize();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90);
  cam.up.copy(UP);
  cam.position.copy(toCam).multiplyScalar(45);
  cam.lookAt(0, 0, 0);

  const sun = RT.clone().multiplyScalar(-.62).addScaledVector(FW, -.16).addScaledVector(UP, .86).normalize();
  const sunCam = new THREE.OrthographicCamera(-30, 30, 26, -26, 1, 110);
  sunCam.up.copy(UP);
  sunCam.position.copy(sun).multiplyScalar(60);
  sunCam.lookAt(0, 0, 0);
  sunCam.updateMatrixWorld();

  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const shadow = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.FloatType) });
  shadow.depthTexture.minFilter = shadow.depthTexture.magFilter = THREE.NearestFilter;
  const FIELD = 224, fieldData = new Uint16Array(FIELD * FIELD * 2);
  const fieldMap = new THREE.DataTexture(fieldData, FIELD, FIELD, THREE.RGFormat, THREE.HalfFloatType);
  fieldMap.minFilter = fieldMap.magFilter = THREE.LinearFilter;

  const U = {
    time: { value: 0 }, sun: { value: sun }, sunMat: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) },
    shadowMap: { value: shadow.depthTexture }, fieldMap: { value: fieldMap }, jitter: { value: new THREE.Vector2(13, 29) }, paved: { value: 0 },
    camPos: { value: cam.position }, viewDir: { value: toCam.clone().negate() }, RT: { value: RT }, FW: { value: FW },
  };
  const program = fragmentShader => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: U, vertexShader: vertex, fragmentShader });
  const seen = program(surface(ramps)), depth = program(depthOnly);

  const scene = new THREE.Scene(), moving = new THREE.Scene();   // what stands still, and what moves
  const geometry = data => {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(data, STRIDE);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3));
    g.setAttribute('info', new THREE.InterleavedBufferAttribute(b, 4, 6));
    return g;
  };
  const mesh = (g, material = seen) => { const m = new THREE.Mesh(g, material); m.frustumCulled = m.matrixAutoUpdate = false; return m; };
  const corner = (u, v) => [...place(u, v).toArray(), 0, 0, 1, 0, 0, GROUP.ground, 0];
  const ground = mesh(geometry(new Float32Array([[-42, -42], [42, -42], [42, 42], [-42, -42], [42, 42], [-42, 42]].flatMap(p => corner(...p)))));
  scene.add(ground);

  // ---- turning ramps and shades into the finished picture
  const target = o => new THREE.WebGLRenderTarget(W, H, { ...near, ...o });
  const gbuf = target({ type: FULL }), stillBuf = target({ type: FULL }), a = target({ depthBuffer: false }), b = target({ depthBuffer: false }), still = new THREE.Camera();
  const pal = { value: colours(ramps, 'summer').map(c => V(...c)) };
  const pass = (fragmentShader, extra = {}, withDepth = false) => {
    const uniforms = { g: { value: null }, ...extra };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: withDepth, depthWrite: withDepth, depthFunc: THREE.AlwaysDepth, uniforms, vertexShader: flat, fragmentShader }));
    m.frustumCulled = false;
    const s = new THREE.Scene().add(m);
    return (from, to) => { uniforms.g.value = from.texture; renderer.setRenderTarget(to); renderer.render(s, still); };
  };
  const doCopy = pass(copyStill, {}, true), doInk = pass(ink(ramps)), doTidy = pass(tidy), doPaint = pass(paint(pal.value.length), { pal });

  // ---- characters: one shared shape per part, moved with matrices
  const shapes = new Map(), white = Object.fromEntries(ramps.map(r => [r, 'petal']));
  const shape = (piece, group, swap) => {
    const key = `${piece}|${group}|${swap ? Object.entries(swap).join() : ''}`;
    if (!shapes.has(key)) shapes.set(key, geometry(bake(library, [{ piece, u: 0, v: 0, group, swap }])));
    return shapes.get(key);
  };
  const actor = (name, group, under = 'shade.hero', swap) => {
    const parts = {};
    for (const [piece, { pivot }] of Object.entries(pieces)) {
      if (piece !== name && !piece.startsWith(`${name}.`)) continue;
      const m = parts[piece.slice(name.length + 1) || 'body'] = mesh(shape(piece, group, swap));
      m.pivot = V(...pivot);
      m.piece = piece;
      moving.add(m);
    }
    const blob = under ? mesh(shape(under, GROUP.scene)) : null, all = Object.values(parts);
    if (blob) moving.add(blob);
    let lit = false;
    return {
      name, parts, blob,
      show(on) { for (const m of all) m.visible = on; if (blob) blob.visible = on; },
      /** All white for a moment, when somebody is hit. */
      flash(on) { if (on !== lit) { lit = on; for (const m of all) m.geometry = shape(m.piece, group, on ? white : swap); } },
      remove() { for (const m of [...all, ...(blob ? [blob] : [])]) moving.remove(m); },
    };
  };

  const effects = createEffects(library.meta, PX), sparkBuffer = new THREE.InterleavedBuffer(effects.out, STRIDE).setUsage(THREE.DynamicDrawUsage), sparks = mesh(new THREE.BufferGeometry());
  for (const [name, size, from] of [['position', 3, 0], ['normal', 3, 3], ['info', 4, 6]]) sparks.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(sparkBuffer, size, from));
  moving.add(sparks);

  let world = [], beat = null, moved = true;
  const view = {
    get W() { return W; }, get H() { return H; }, get at() { return at; }, camUp, px: PX, sinE, cosE, actor, effects,
    /** Fit the picture to a screen of this many real pixels. `wide` above 1 shows more of the arena. Returns how many real pixels one drawn pixel covers. */
    resize(width, height, wide = 1) {
      const zoom = Math.max(1, Math.round(Math.sqrt(width * height / (PIXELS * wide)))), w = Math.max(2, Math.ceil(width / zoom)), h = Math.max(2, Math.ceil(height / zoom));
      if (w !== W || h !== H || !cam.userData.ready) {
        [W, H] = [w, h];
        cam.userData.ready = true;
        renderer.setSize(W, H, false);
        for (const t of [gbuf, stillBuf, a, b]) t.setSize(W, H);
        Object.assign(cam, { left: -W * PX / 2, right: W * PX / 2, top: H * PX / 2, bottom: -H * PX / 2 });
        cam.updateProjectionMatrix();
        moved = true;
      }
      return zoom;
    },
    /** Point the camera at a place, on whole pixels so nothing shimmers. */
    look(u, v) {
      u = Math.round(u / PX) * PX; v = Math.round(v * sinE / PX) * PX / sinE;
      if (u === at.u && v === at.v && !moved) return;
      at = { u, v };
      cam.position.copy(place(u, v, 0)).addScaledVector(toCam, 45);
      cam.updateMatrixWorld();
      moved = true;
    },
    /** Where a spot in the arena is in the picture, in drawn pixels. */
    onScreen: (u, v, z = 0) => [W / 2 + (u - at.u) / PX, H / 2 - ((v - at.v) * sinE + z * cosE) / PX],
    /** Build everything that stands still. */
    setMap({ placements, field, mood, ground: paved }) {
      for (const m of world) { scene.remove(m); m.geometry.dispose(); }
      const cells = new Map(), C = 9;                        // in blocks, so what is out of sight is not drawn
      for (const p of placements) { const key = `${Math.floor(p.u / C)},${Math.floor(p.v / C)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(p); }
      world = [...cells.values()].map(list => { const m = mesh(geometry(bake(library, list))); m.frustumCulled = true; scene.add(m); return m; });
      for (let y = 0, i = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
        const f = fieldAt(field, ((x + .5) / FIELD - .5) * FIELD_SPAN, ((y + .5) / FIELD - .5) * FIELD_SPAN);
        fieldData[i++] = THREE.DataUtils.toHalfFloat(f.path);
        fieldData[i++] = THREE.DataUtils.toHalfFloat(f.water);
      }
      fieldMap.needsUpdate = true;
      U.paved.value = paved;
      pal.value = colours(ramps, mood).map(c => V(...c));
      ground.visible = false;
      scene.overrideMaterial = depth;
      renderer.setRenderTarget(shadow);
      renderer.clear();
      renderer.render(scene, sunCam);
      scene.overrideMaterial = null;
      ground.visible = true;
      beat = null;
    },
    /** `time` moves twelve times a second; what stands still is only drawn again when it or the camera changes. `count` is how many effect points to draw. */
    draw(time, count = 0) {
      if (time !== beat || moved) {
        beat = U.time.value = time;
        moved = false;
        renderer.setRenderTarget(stillBuf);
        renderer.render(scene, cam);
      }
      if (count) { sparkBuffer.clearUpdateRanges(); sparkBuffer.addUpdateRange(0, count * STRIDE); sparkBuffer.needsUpdate = true; }
      sparks.geometry.setDrawRange(0, count);
      doCopy(stillBuf, gbuf);
      renderer.autoClear = false;
      renderer.render(moving, cam);
      renderer.autoClear = true;
      doInk(gbuf, a);
      doTidy(a, b);
      doTidy(b, a);
      doPaint(a, null);
    },
    /** A small picture of one character on a see-through background. */
    portrait(pose, w = 56, h = 62) {
      const before = at, out = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = out.getContext('2d'), hidden = moving.children.filter(m => m.visible);
      hidden.forEach(m => { m.visible = false; });
      const shown = pose(500, 0);
      pal.value = colours(ramps, 'summer').map(c => V(...c));
      view.look(500, 1.95);
      view.draw(-1, 0);
      ctx.drawImage(canvas, Math.floor((W - w) / 2), Math.floor((H - h) / 2), w, h, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h), empty = colours(ramps, 'summer')[1].map(c => Math.round(c * 255));
      for (let i = 0; i < d.data.length; i += 4) if (empty.every((c, k) => Math.abs(d.data[i + k] - c) < 3)) d.data[i + 3] = 0;
      ctx.putImageData(d, 0, 0);
      shown.remove();
      hidden.forEach(m => { m.visible = true; });
      view.look(before.u, before.v);
      return out;
    },
    /** Milliseconds per picture, waiting for the graphics chip each time. */
    bench(n = 40) {
      const one = new Uint8Array(4), t = performance.now();
      for (let i = 0; i < n; i++) { moved = true; view.draw(i / 12); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); }
      return (performance.now() - t) / n;
    },
  };
  return view;
}
