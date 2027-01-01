// PaperCut Core: reusable 2.5D layered Chibi paper-cut pet rig (shadow + tail + body + head).
// 3/4 standee silhouette matching Life Time paper dolls; stop-motion friendly, zero runtime filters.
import { Container } from '../../vendor/pixi.min.mjs';

export function createPetRig(makePart, { tailPos = [-8.5, -9.5], headPos = [2.2, -16.5] } = {}) {
  const node = new Container();
  const root = new Container();
  const tail = makePart('tail');
  const body = makePart('body');
  const head = makePart('head');

  tail.position.set(tailPos[0], tailPos[1]);
  head.position.set(headPos[0], headPos[1]);

  root.addChild(tail, body, head);
  node.addChild(root);

  function set({ walking = false, step = 0, tailBeat = 0, earTwitch = 0, flip = false, scale = 1, headScale = 1 } = {}) {
    root.scale.set(flip ? -scale : scale, scale);
    // 4-frame playful chibi paper-doll hop & rock (12 FPS stop-motion)
    const bob = walking ? [0, -2.4, 0, -1.7][step & 3] : [0, -0.4, 0, -0.2][step & 3];
    const tilt = walking ? [-0.055, 0.025, 0.055, -0.025][step & 3] : 0;
    root.y = bob;
    root.rotation = tilt;
    // 3-frame gentle tail wag
    tail.rotation = [-0.22, 0.06, 0.26][tailBeat % 3];
    // 2-frame subtle head tilt / ear perk
    head.scale.set(headScale);
    head.rotation = (earTwitch ? 0.065 : -0.015) + (walking ? tilt * 0.45 : 0);
  }

  return { node, root, parts: { tail, body, head }, set };
}
