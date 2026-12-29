// PaperCut Core fx: reusable active-actor mood crystal (Plumbob) and thought/speech paper bubbles.
import { Container, Sprite, Texture } from '../../vendor/pixi.min.mjs';
import { bakeCanvas, cut, mix, oval, path } from '../paper.js';
import { beatAt } from './puppet.js';

export const MOOD_TIERS = [
  { id: 'great', min: 70, hex: '#3fd47a', edge: '#1f8a4c' },
  { id: 'ok', min: 45, hex: '#f2c94c', edge: '#b88618' },
  { id: 'low', min: 25, hex: '#f2994a', edge: '#b85a18' },
  { id: 'crit', min: -Infinity, hex: '#eb5757', edge: '#a42323' },
];

export function moodTier(mood = 60) {
  const m = Number.isFinite(mood) ? mood : 60;
  return MOOD_TIERS.find(t => m >= t.min) || MOOD_TIERS[MOOD_TIERS.length - 1];
}

export function bakeCrystal(tier) {
  const { hex, edge } = typeof tier === 'string' ? (MOOD_TIERS.find(t => t.id === tier) || MOOD_TIERS[1]) : tier;
  return bakeCanvas(34, 48, g => {
    g.translate(17, 24);
    // Outer die-cut cream paper rim + shadow
    cut(g, path('M0 -20L12 0L0 20L-12 0Z', -12, -20, 24, 40), '#fffdf6', { depth: 2.2, rim: 1, wash: .15 });
    // Left bright facet
    cut(g, path('M0 -16L-9 0L0 16L0 -16Z', -9, -16, 9, 32), mix(hex, '#ffffff', .22), { depth: 0, rim: .6, wash: .2 });
    // Right rich facet
    cut(g, path('M0 -16L9 0L0 16L0 -16Z', 0, -16, 9, 32), hex, { depth: 0, rim: .5, wash: .25 });
    // Lower shadow facet for 2.5D paper-cut fold
    cut(g, path('M-9 0L0 16L9 0L0 3Z', -9, 0, 18, 16), mix(hex, edge, .42), { depth: 0, rim: 0, wash: .2 });
    // Specular paper crease highlight
    g.save();
    g.strokeStyle = 'rgba(255,253,246,.85)';
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 15); g.stroke();
    g.restore();
  }, 3);
}

export function bakeBubbleDisc(kind = 'thought') {
  const fill = kind === 'alert' ? '#fde1d8' : kind === 'speech' ? '#fff8ec' : '#fffdf6';
  const rimCol = kind === 'alert' ? '#c84232' : kind === 'speech' ? '#2f6b66' : '#5f5272';
  return bakeCanvas(44, 48, g => {
    if (kind === 'speech') {
      cut(g, { path: new Path2D('M22 4a17 15 0 0 1 6 29l-6 8-5-8a17 15 0 0 1 5-29z'), box: [5, 4, 34, 37] }, fill, { depth: 2.2, rim: 1, wash: .25 });
    } else {
      // Thought cloud + two trailing paper dots
      cut(g, oval(22, 18, 16, 13), fill, { depth: 2.2, rim: 1, wash: .25 });
      cut(g, oval(13, 18, 9, 8.5), fill, { depth: 0, rim: .5, wash: .15 });
      cut(g, oval(31, 18, 9, 8.5), fill, { depth: 0, rim: .5, wash: .15 });
      cut(g, oval(19, 36, 4, 3.2), fill, { depth: 1.2, rim: .8, wash: .2 });
      cut(g, oval(15, 42, 2.4, 2), fill, { depth: .9, rim: .7, wash: .2 });
    }
    g.save();
    g.strokeStyle = rimCol;
    g.globalAlpha = .35;
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(22, 18, 14.5, 11.5, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }, 3);
}

export function createCrystal(layer, { tex, reduced = () => false, stopMotion = () => true } = {}) {
  const sp = new Sprite(Texture.EMPTY);
  sp.anchor.set(.5, .9);
  sp.visible = false;
  layer.addChild(sp);
  let tierId = '', phase = 0, baseX = 0, baseY = 0;
  const poseAt = () => {
    const t = stopMotion() ? beatAt(phase) : phase;
    const bob = reduced() ? 0 : Math.sin(t * 3.4) * 3.2;
    sp.position.set(baseX, baseY + bob);
    sp.rotation = reduced() ? 0 : Math.sin(t * 2.1) * .06;
  };
  return {
    node: sp,
    get tier() { return tierId; },
    set(x, y, mood, visible = true) {
      sp.visible = Boolean(visible);
      if (!sp.visible) return;
      const t = moodTier(mood);
      if (t.id !== tierId) {
        tierId = t.id;
        tex.show(sp, `crystal|${t.id}`, () => bakeCrystal(t));
      }
      baseX = x; baseY = y;
      poseAt();
    },
    step(dt) {
      phase += dt;
      if (!sp.visible) return;
      poseAt();
    },
    destroy() { sp.destroy(); },
  };
}

export function createThoughtCues(layer, { tex, makeIcon, reduced = () => false, stopMotion = () => true } = {}) {
  const active = new Map();
  function remove(pid) {
    const cur = active.get(pid);
    if (!cur) return;
    cur.node.destroy({ children: true });
    active.delete(pid);
  }
  return {
    show(pid, { kind = 'thought', icon = 'star', duration = 1.8 } = {}) {
      remove(pid);
      const node = new Container();
      const disc = tex.sprite(`bdisc|${kind}`, () => bakeBubbleDisc(kind), .5, .95);
      const ic = makeIcon(icon, kind === 'alert' ? '#a42c22' : kind === 'speech' ? '#2f6b66' : '#5f5272');
      ic.y = -28; ic.scale.set(.78);
      node.addChild(disc, ic);
      layer.addChild(node);
      active.set(pid, { node, kind, icon, t: 0, duration });
    },
    has(pid) { return active.has(pid); },
    clear() { for (const pid of [...active.keys()]) remove(pid); },
    step(dt, posOf) {
      for (const [pid, c] of active) {
        c.t += dt;
        if (c.t >= c.duration) { remove(pid); continue; }
        const pos = posOf(pid);
        if (!pos) { c.node.visible = false; continue; }
        c.node.visible = true;
        const qt = stopMotion() ? beatAt(c.t) : c.t;
        const pop = reduced() ? 1 : Math.min(1, qt * 8);
        const fade = Math.min(1, (c.duration - qt) * 3.5);
        c.node.scale.set(0.8 + pop * 0.2);
        c.node.alpha = fade;
        c.node.position.set(pos.x, pos.y);
      }
    },
  };
}
