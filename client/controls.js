// Two thumbs on a phone: left walks, right aims and shoots, a quick tap on the right shoots the nearest opponent.
// On a computer: W A S D or arrows to walk, mouse to aim, button to shoot, space for the nearest opponent.
const REACH = 52, DEAD = 9;
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

/** `spot(e)` turns a pointer event into a place on the stage: [x, y, width, height]. */
export function createControls(stage, spot) {
  const sticks = { move: null, aim: null }, keys = new Set();
  let mouse = null, tap = false, touch = matchMedia('(pointer: coarse)').matches;
  const clear = () => { sticks.move = sticks.aim = null; keys.clear(); if (mouse) mouse.down = false; };
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    const [x, y, w] = spot(e);
    if (e.pointerType === 'mouse') { touch = false; mouse = { x, y, down: e.button === 0 }; return; }
    touch = true;
    const side = x < w / 2 ? 'move' : 'aim';
    if (!sticks[side]) sticks[side] = { id: e.pointerId, x0: x, y0: y, x, y, at: performance.now(), far: 0 };
  });
  addEventListener('pointermove', e => {
    const [x, y] = spot(e);
    if (e.pointerType === 'mouse') { mouse = { x, y, down: mouse?.down ?? false }; return; }
    for (const s of Object.values(sticks)) if (s?.id === e.pointerId) {
      s.x = x; s.y = y;
      const d = Math.hypot(x - s.x0, y - s.y0);
      s.far = Math.max(s.far, d);
      if (d > REACH) { s.x0 += (x - s.x0) * (1 - REACH / d); s.y0 += (y - s.y0) * (1 - REACH / d); }        // the stick follows a thumb that slides away
    }
  });
  const up = e => {
    if (e.pointerType === 'mouse') { if (mouse) mouse.down = false; return; }
    for (const side of ['move', 'aim']) { const s = sticks[side]; if (s?.id !== e.pointerId) continue; if (side === 'aim' && e.type === 'pointerup' && s.far < DEAD && performance.now() - s.at < 350) tap = true; sticks[side] = null; }
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  addEventListener('keydown', e => { if (stage.hidden || e.target.closest('input, select, button')) return; if (KEYS[e.code] || e.code === 'Space') e.preventDefault(); if (e.code === 'Space') tap = true; keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  return {
    REACH, sticks, clear,
    get touch() { return touch; },
    /** x, y: walking, -1 to 1, y is up the screen. aim: [x, y] on the screen or null. at: where the mouse is. auto: shoot the nearest. */
    read() {
      let x = 0, y = 0, aim = null, fire = false;
      const m = sticks.move, a = sticks.aim, auto = tap || keys.has('Space');
      tap = false;
      if (m) { const dx = m.x - m.x0, dy = m.y - m.y0, d = Math.hypot(dx, dy); if (d > DEAD) { const k = Math.min(1, d / (REACH * .7)) / d; x = dx * k; y = -dy * k; } }
      for (const [code, [kx, ky]] of Object.entries(KEYS)) if (keys.has(code)) { x += kx; y += ky; }
      const push = Math.hypot(x, y);
      if (push > 1) { x /= push; y /= push; }
      if (a && Math.hypot(a.x - a.x0, a.y - a.y0) > DEAD) { aim = [a.x - a.x0, a.y - a.y0]; fire = true; }
      return { x, y, aim, fire: fire || (!touch && !!mouse?.down), at: touch ? null : mouse, auto };
    },
  };
}
