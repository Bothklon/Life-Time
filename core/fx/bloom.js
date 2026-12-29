// PaperCut Core fx: mood flower above the active actor. One petal per need, the face and the droop show the mood.
// Every piece is a small baked paper texture; the mood only moves, scales and tints sprites.
import { Container } from '../../vendor/pixi.min.mjs';
import { bakeCanvas, cut, line, mix, oval, path, SHADOW } from '../paper.js';
import { beatAt } from './puppet.js';

const CREAM = '#fff8ee', INK = '#4a2f3a'; export const LOW = .25; // a need below this makes its petal fade in and out
// Looks from best to worst. droop: 0 = petals open, 1 = petals hang down. lean: how far the head tips over.
// shut: petal width when the flower closes. grey: how much colour is lost.
// The HUD buttons use the same table; ring: petal length there. Sizes stay close, so no look hides a neighbour or gets lost in the room.
export const BLOOMS = [
  { id: 'joy', droop: 0, lean: 0, size: .8, shut: 1, ring: 1, grey: 0, tint: 0xffffff, face: '#ffd45e' },
  { id: 'calm', droop: 0, lean: 0, size: .8, shut: 1, ring: 1, grey: 0, tint: 0xffffff, face: '#f0c25c' },
  { id: 'dull', droop: .06, lean: 0, size: .78, shut: .8, ring: .92, grey: .35, tint: 0xd6cbd0, face: '#dcbb8c' },
  { id: 'wilt', droop: .2, lean: .34, size: .86, shut: .84, ring: .88, grey: .42, tint: 0xc9bdc4, face: '#cdb59c' },
];
// mins: lowest mood of each look, best first (the game passes its own mood table)
export function bloomOf(mood = 60, mins = [75, 55, 35, 0]) {
  const m = Number.isFinite(mood) ? mood : 60, i = mins.findIndex(v => m >= v);
  return BLOOMS[i < 0 ? BLOOMS.length - 1 : Math.min(i, BLOOMS.length - 1)];
}
// Petal i of n, in radians from the top. Droop folds each side down like a tired flower.
export function petalAngle(i, n, droop) {
  let a = i / n * Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2;
  return a + (a < 0 ? -1 : 1) * (Math.PI - Math.abs(a)) * droop * .8;
}

const PETAL = () => path('M0 0C-8-6-7.4-18 0-18S8-6 0 0Z', -7, -18, 14, 18);
// White sticker edge under every petal. It is never tinted, so a dull flower still stands out from wood and wallpaper.
const bakeRim = () => bakeCanvas(28, 32, g => {
  g.translate(14, 26);
  const s = PETAL(), k = g.getTransform().a;
  g.shadowColor = `rgba(${SHADOW},.5)`; g.shadowBlur = 2.8 * k; g.shadowOffsetY = 1.4 * k;
  g.strokeStyle = g.fillStyle = CREAM; g.lineWidth = 5.4; g.lineJoin = 'round'; g.stroke(s.path); g.shadowColor = 'transparent'; g.fill(s.path);
}, 4);
const bakePetal = color => bakeCanvas(24, 28, g => {
  g.translate(12, 23);
  cut(g, PETAL(), color, { depth: 0, rim: .5, wash: .5, grain: .4 });
  line(g, 'M0-4V-12', mix(color, '#1a1c3a', .35), .8, .45);
}, 4);
const bakeFace = b => bakeCanvas(24, 24, g => {
  g.translate(12, 12);
  cut(g, oval(0, 0, 8.6), CREAM, { depth: 1.2, rim: 0, wash: 0, grain: 0 });
  cut(g, oval(0, 0, 7.4), b.face, { depth: 0, rim: .6, wash: .35, grain: .35 });
  const ink = (d, w = 1.25) => line(g, d, INK, w);
  if (b.id === 'joy') { ink('M-4.4-.6Q-3-3-1.6-.6M1.6-.6Q3-3 4.4-.6'); ink('M-2.6 1.8Q0 5.4 2.6 1.8', 1.4); }
  else if (b.id === 'calm') { ink('M-2.8-1.4V-.6M2.8-1.4V-.6', 1.9); ink('M-2.2 2.2Q0 4 2.2 2.2'); }
  else if (b.id === 'dull') { ink('M-4-1H-1.8M1.8-1H4', 1.4); ink('M-1.9 3H1.9'); }
  else { ink('M-4.4-.4L-1.8-1.6M4.4-.4L1.8-1.6'); ink('M-2.2 4Q0 1.4 2.2 4'); }
}, 4);
const bakeStem = () => bakeCanvas(24, 32, g => {
  g.translate(12, 29);
  line(g, 'M0 0Q-1.6-12 0-24', CREAM, 4.4); line(g, 'M0 0Q-1.6-12 0-24', '#7d8f52', 2.2);
  const leaf = (d, x) => { const s = path(d, x, -9, 9, 7); g.strokeStyle = CREAM; g.lineWidth = 2; g.stroke(s.path); cut(g, s, '#8b9c5a', { depth: 0, rim: .4, wash: .4 }); };
  leaf('M0-2C2-8 6-9 9-8C8-4 4-1 0-2Z', 0); leaf('M0-1C-2-6-5-7-8-6C-7-2-4 0 0-1Z', -8);
}, 4);
const bakeSpark = () => bakeCanvas(14, 14, g => { g.translate(7, 7); cut(g, path('M0-5.4Q1 -1 5.4 0Q1 1 0 5.4Q-1 1-5.4 0Q-1-1 0-5.4Z', -5.4, -5.4, 10.8, 10.8), '#fff3c4', { depth: 1, rim: .4, wash: .1, grain: 0 }); }, 3);

// petals: [{ id, color }] in the same order as the HUD flower
export function createBloom(layer, { tex, petals, mins, reduced = () => false, stopMotion = () => true } = {}) {
  const root = new Container(), stalk = new Container(), head = new Container(), petal = (key, color) => tex.sprite(`bloom|${key}`, () => bakePetal(color), .5, 23 / 28);
  root.visible = false; layer.addChild(root); root.addChild(stalk);
  stalk.addChild(tex.sprite('bloom|stem', bakeStem, .5, 29 / 32), head); head.y = -26;
  const parts = petals.map((p, i) => ({ i, id: p.id, v: 1, sp: petal(p.id, p.color), rim: tex.sprite('bloom|rim', bakeRim, .5, 26 / 32) }));
  head.addChild(...parts.map(p => p.rim), ...parts.map(p => p.sp)); // a low need fades its colour and leaves the white edge
  const face = tex.sprite('bloom|face|calm', () => bakeFace(BLOOMS[1]), .5, .5), falling = petal(petals[0].id, petals[0].color);
  const sparks = [[-20, -40], [19, -46], [21, -20]].map(([x, y]) => { const s = tex.sprite('bloom|spark', bakeSpark, .5, .5); s.position.set(x, y); return s; });
  head.addChild(face); root.addChild(falling, ...sparks);
  let look = null, who = null, phase = 0, pop = 9, droop = 0, lean = 0, size = 1, shut = 1, x = 0, y = 0;
  function pose(dt) {
    const still = reduced(), t = stopMotion() ? beatAt(phase) : phase, k = still ? 1 : 1 - Math.exp(-dt * 5), joy = look.id === 'joy', wilt = look.id === 'wilt';
    droop += (look.droop - droop) * k; lean += (look.lean - lean) * k; size += (look.size - size) * k; shut += (look.shut - shut) * k;
    const spring = still || pop > 1 ? 0 : Math.sin(pop * 16) * Math.exp(-pop * 5) * .28;
    root.position.set(x, y);
    root.scale.set(size * (1 - spring), size * (1 + spring));
    stalk.rotation = lean * .8 + (still || !wilt ? 0 : Math.sin(t * 17) * .035); // only a crisis shakes
    head.rotation = lean * 1.1;
    const spin = joy && !still ? t * .4 : 0, blink = still ? .3 : .55 + .45 * Math.cos(t * 5); // only joy turns; the face stays upright
    for (const p of parts) {
      const s = .9 + .1 * p.v, a = petalAngle(p.i, parts.length, droop) + spin, low = p.v < LOW;
      p.sp.alpha = low ? blink : 1;
      for (const q of [p.rim, p.sp]) { q.rotation = a; q.scale.set(s * shut, s); q.position.set(Math.sin(a) * 4, -Math.cos(a) * 4); }
      p.sp.tint = look.tint;
    }
    const f = t % 3.2 / 1.6; // one loose petal drops now and then
    falling.visible = wilt && !still && f < 1;
    if (falling.visible) { falling.position.set(16 + Math.sin(f * 7) * 5, -16 + f * 34); falling.rotation = 2 + Math.sin(f * 6); falling.scale.set(.6); falling.tint = look.tint; falling.alpha = Math.min(1, (1 - f) * 3); }
    sparks.forEach((s, i) => { s.visible = joy; const q = still ? .8 : Math.max(0, Math.sin(t * 2.6 + i * 2.1)); s.scale.set(q); });
  }
  return {
    node: root,
    get look() { return look?.id || ''; },
    set(px, py, { id, mood, needs } = {}, visible = true) {
      root.visible = Boolean(visible && needs);
      if (!root.visible) return;
      const next = bloomOf(mood, mins), swap = id !== who;
      if (next !== look) { look = next; pop = swap ? 9 : 0; tex.show(face, `bloom|face|${next.id}`, () => bakeFace(next)); }
      if (swap) { who = id; pop = 0; droop = next.droop; lean = next.lean; size = next.size; shut = next.shut; }
      for (const p of parts) p.v = Math.round(Math.max(0, Math.min(100, needs[p.id] ?? 100)) / 5) / 20;
      x = px; y = py; pose(0);
    },
    step(dt) { phase += dt; pop += dt; if (root.visible) pose(dt); },
    destroy() { root.destroy({ children: true }); },
  };
}
