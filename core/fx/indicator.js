// PaperCut Core fx: thought/speech paper bubbles above actors.
import { Container } from '../../vendor/pixi.min.mjs';
import { bakeCanvas, cut, oval } from '../paper.js';
import { beatAt } from './puppet.js';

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
      active.set(pid, { node, ic, kind, icon, t: 0, duration });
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
        c.node.position.set(pos.x, pos.y); c.node.rotation = pos.tilt || 0; c.ic.rotation = -c.node.rotation;
      }
    },
  };
}
