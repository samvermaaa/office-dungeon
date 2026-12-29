// Everything flat that is drawn over the arena: names, hearts, the small map, the thumb sticks and short messages.
import { ARENA, STEP, TICKS, TIME, WANDS } from '../shared/rules.js';

const C = { friend: '#4fe39a', foe: '#ff5a5f', me: '#ffd75e', ink: '#120d1c', paper: '#fff6e0', dim: 'rgba(18,13,28,.62)' };
export const WAND_NAME = { spark: 'Spark', triple: 'Triple', long: 'Long shot', blast: 'Bomb' };
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createHud(canvas) {
  const g = canvas.getContext('2d');
  let ground = null, groundOf = null;
  const text = (s, x, y, size, colour = C.paper, align = 'center', edge = 3) => {
    g.font = `600 ${size}px "Pixelify Sans", monospace`; g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (edge) { g.lineWidth = edge; g.strokeStyle = C.ink; g.strokeText(s, x, y); }
    g.fillStyle = colour; g.fillText(s, x, y);
  };
  const heart = (x, y, px, colour) => { g.fillStyle = colour; HEART.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') g.fillRect(x + i * px, y + j * px, px, px); }); };

  /** The small map: green round dots are your team, red squares are opponents. */
  function smallMap(world, m, x, y, w) {
    const k = w / (ARENA.u * 2), h = ARENA.v * 2 * k, at = (u, v) => [x + (u + ARENA.u) * k, y + (ARENA.v - v) * k];
    if (groundOf !== `${m.name}${w}`) {
      groundOf = `${m.name}${w}`;
      ground = document.createElement('canvas');
      ground.width = w * 2; ground.height = h * 2;
      const c = ground.getContext('2d');
      c.scale(2, 2);
      c.fillStyle = 'rgba(18,13,28,.72)'; c.fillRect(0, 0, w, h);
      for (const [u, v, r] of m.map.solids) { c.fillStyle = 'rgba(255,246,224,.30)'; c.beginPath(); c.arc((u + ARENA.u) * k, (ARENA.v - v) * k, Math.max(1.2, r * k), 0, 7); c.fill(); }
    }
    g.drawImage(ground, x, y, w, h);
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (m.ring !== null && m.ring !== undefined) { g.strokeStyle = C.foe; g.lineWidth = 1.5; g.beginPath(); g.arc(...at(0, 0), Math.max(0, m.ring * k), 0, 7); g.stroke(); }
    for (const gift of m.gifts.values()) { const [a, b] = at(gift.u, gift.v); g.fillStyle = C.me; g.fillRect(a - 1, b - 1, 2, 2); }
    for (const p of m.players.values()) {
      if (!world.up(p) || p.fell !== null || p.id === m.me) continue;
      const [a, b] = at(p.u, p.v);
      if (world.friend(p)) { g.fillStyle = C.friend; g.beginPath(); g.arc(a, b, 3, 0, 7); g.fill(); } else { g.fillStyle = C.foe; g.fillRect(a - 2.6, b - 2.6, 5.2, 5.2); }
    }
    const me = world.self();
    if (me && world.up(me)) { const [a, b] = at(me.u, me.v); g.fillStyle = C.friend; g.strokeStyle = C.paper; g.lineWidth = 1.5; g.beginPath(); g.arc(a, b, 3.6, 0, 7); g.fill(); g.stroke(); }
    g.restore();
    g.strokeStyle = 'rgba(255,246,224,.55)'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
    return h;
  }

  return {
    WAND_NAME,
    /** size: [width, height, pixel ratio]; scale: page pixels in one drawn pixel; big: { title, line } in the middle, or null */
    draw({ size: [w, h, dpr], scale, view, world, controls, safe, big, lost }) {
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const m = world.match;
      if (!m) return;
      const me = world.self(), wide = w > 1000 && !controls.touch, S = wide ? 1.3 : 1, L = safe.left + 12, T = safe.top + 10, R = w - safe.right - 12;

      for (const p of m.players.values()) {
        if (p.fell !== null || big?.lines?.length) continue;
        const [x, y] = view.onScreen(p.u, p.v, 2.95).map(n => n * scale), mine = p.id === m.me, colour = mine ? C.me : world.friend(p) ? C.friend : C.foe;
        if (x < -40 || x > w + 40 || y < -20 || y > h + 30) continue;
        text(p.name, x, y - 9, 12 * S, colour);
        if (!mine) { const n = p.most, bw = Math.max(26, n * 7); g.fillStyle = C.ink; g.fillRect(x - bw / 2 - 1, y - 1, bw + 2, 5); for (let i = 0; i < n; i++) { g.fillStyle = i < p.hearts ? colour : '#4a4258'; g.fillRect(x - bw / 2 + i * bw / n + .5, y, bw / n - 1, 3); } }
      }

      // top left: my hearts and what I shoot with
      if (me) {
        const px = 3 * S, step = px * 8;
        for (let i = 0; i < me.most; i++) { heart(L + i * step - 1, T + 1, px, C.ink); heart(L + i * step, T, px, i < (me.fell === null ? me.hearts : 0) ? '#ff4d62' : '#4a4258'); }
        const y = T + px * 6 + 14;
        text(`${WAND_NAME[m.wand]}${m.ammo ? ` ×${m.ammo}` : ''}`, L, y, 14 * S, m.ammo ? C.me : C.paper, 'left');
        const ready = 1 - m.wait / WANDS[m.wand].wait;
        g.fillStyle = C.ink; g.fillRect(L - 1, y + 10 * S, 62, 5); g.fillStyle = ready >= 1 ? C.friend : C.paper; g.fillRect(L, y + 10 * S + 1, 60 * Math.max(0, ready), 3);
      }

      // top middle: how the match stands
      const alive = [...m.players.values()].filter(p => world.up(p)), t = Math.max(0, m.tick) * STEP, mid = w / 2;
      if (m.kind === 'knockouts') {
        text(clock(Math.max(0, m.length - t)), mid, T + 10, 22 * S, m.length - t < 15 ? C.foe : C.paper);
        const order = [...m.players.values()].sort((a, b) => b.ko - a.ko || a.falls - b.falls), top = order.slice(0, 3);
        if (me && !top.includes(me)) top.push(me);
        top.forEach((p, i) => { const y = T + 66 * S + i * 17 * S; text(`${order.indexOf(p) + 1}. ${p.name}`, L, y, 13 * S, p === me ? C.me : C.paper, 'left'); text(p.ko, L + 118 * S, y, 13 * S, p === me ? C.me : C.paper, 'right'); });
      } else {
        if (m.kind === 'teams') { const a = alive.filter(p => world.friend(p)).length; text(a, mid - 26 * S, T + 11, 26 * S, C.friend); text('v', mid, T + 12, 15 * S); text(alive.length - a, mid + 26 * S, T + 11, 26 * S, C.foe); } else text(`${alive.length} left`, mid, T + 11, 20 * S);
        const until = TIME.ring - t;
        if (until > 0 && until < 10) text(`Ring closes in ${Math.ceil(until)}`, mid, T + 34 * S, 13 * S, C.foe); else if (until <= 0 && !m.ended) text('Stay inside the ring!', mid, T + 34 * S, 13 * S, C.foe);
      }

      const mapW = Math.round(Math.min(wide ? 210 : 132, w * .2)), mapH = smallMap(world, m, R - mapW, T, mapW);
      m.feed.forEach((f, i) => { const a = m.players.get(f.by), b = m.players.get(f.id); g.globalAlpha = Math.min(1, f.t); text(a ? `${a.name} knocked out ${b.name}` : `${b.name} is out`, R, T + mapH + 13 + i * 15 * S, 11.5 * S, f.by === m.me || f.id === m.me ? C.me : C.paper, 'right'); g.globalAlpha = 1; });

      // messages in the middle
      const y = h * .30;
      if (m.scored > 0 && !big) text(`Knocked out ${m.scoredName}!`, mid, h * .34, 18 * S, C.me);
      if (big) {
        const lines = (big.lines ?? []).filter(Boolean);
        if (lines.length) { g.fillStyle = C.dim; g.fillRect(0, y - 32 * S, w, (58 + lines.length * 21) * S); }
        text(big.title, mid, y, (big.size ?? 34) * S, big.colour ?? C.paper, 'center', 6); lines.forEach((l, i) => text(l, mid, y + 34 * S + i * 21 * S, 15 * S, C.paper, 'center', 4));
      }
      if (lost) { g.fillStyle = C.dim; g.fillRect(0, h / 2 - 26, w, 52); text('Connection lost. Coming back…', mid, h / 2, 20 * S); }

      // thumb sticks
      if (controls.touch && me && world.up(me) && !m.ended) {
        const rest = { move: [safe.left + 92, h - safe.bottom - 78], aim: [w - safe.right - 92, h - safe.bottom - 78] };
        for (const side of ['move', 'aim']) {
          const s = controls.sticks[side], [x0, y0] = s ? [s.x0, s.y0] : rest[side], [x, y1] = s ? [s.x, s.y] : [x0, y0], colour = side === 'aim' ? '255,90,95' : '255,246,224';
          g.globalAlpha = s ? .9 : .5;
          g.fillStyle = `rgba(${colour},.14)`; g.strokeStyle = `rgba(${colour},.6)`; g.lineWidth = 2;
          g.beginPath(); g.arc(x0, y0, controls.REACH, 0, 7); g.fill(); g.stroke();
          g.fillStyle = `rgba(${colour},.6)`; g.beginPath(); g.arc(x, y1, 21, 0, 7); g.fill();
          if (!s) text(side === 'aim' ? 'shoot' : 'walk', x0, y0, 12, C.paper, 'center', 2);
          g.globalAlpha = 1;
        }
      }
    },
    seconds: tick => Math.ceil(-tick / TICKS),
  };
}
