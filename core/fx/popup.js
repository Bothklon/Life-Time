// PaperCut Core fx: pop-up book. A piece unfolds from its bottom edge, a hanging piece swings from its top edge. Shared damped springs.
import { createSpring } from '../spring.js';

export function createPopup({ reduced = () => false } = {}) {
  const folds = new Set(), swings = new Set();
  return {
    // node pivot must sit on the fold line
    unfold(node, { delay = 0, lean = .5, done } = {}) {
      if (reduced()) { done?.(); return; }
      const f = { node, wait: delay, up: createSpring(0, 170, 13), lean: createSpring(lean, 120, 11), done };
      f.up.target = 1; node.scale.y = .02; folds.add(f);
    },
    fold(node, done) { // fold away, then remove
      if (reduced()) return done?.();
      const f = { node, wait: 0, up: createSpring(1, 210, 26), lean: createSpring(0, 120, 14), done, gone: true };
      f.up.target = 0; f.lean.target = -.4; folds.add(f);
    },
    press(node, power = 1) { // finger taps the paper
      if (reduced()) return;
      const f = { node, wait: 0, up: createSpring(1, 320, 14), lean: createSpring(0, 200, 10) };
      f.up.kick(-1.6 * power); f.lean.kick(.5 * power); f.up.target = 1; folds.add(f);
    },
    hang(node, { power = .025, seed = 0 } = {}) { const s = { node, spring: createSpring(0, 46, 2.4), power, t: seed * 1.7, on: null }; swings.add(s); node.once?.('destroyed', () => swings.delete(s)); return { kick: v => s.spring.kick(v) }; },
    kickAll(v) { for (const s of swings) s.spring.kick(v * (.6 + Math.abs(Math.sin(s.t)) * .8)); },
    step(dt) {
      for (const f of folds) {
        if (f.node.destroyed) { folds.delete(f); continue; }
        if ((f.wait -= dt) > 0) continue;
        f.up.step(dt); f.lean.step(dt);
        f.node.scale.y = Math.max(.01, f.up.value); f.node.skew.x = f.lean.value * (f.gone ? 1 : Math.min(1, Math.abs(1 - f.up.value) + .35));
        if (Math.abs(f.up.target - f.up.value) < .004 && Math.abs(f.up.velocity) < .03) { folds.delete(f); if (!f.gone) { f.node.scale.y = 1; f.node.skew.x = 0; } f.done?.(); }
      }
      if (reduced()) return;
      for (const s of swings) { if (!s.node.visible || s.node.parent?.culledPaper) continue; s.t += dt; s.spring.step(dt); s.node.rotation = s.spring.value + Math.sin(s.t * 1.3) * s.power; }
    },
    get busy() { return folds.size; },
  };
}
