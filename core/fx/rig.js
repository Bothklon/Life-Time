// PaperCut Core fx: jointed paper doll. Pure pose maths plus one small Pixi node per doll. Limbs turn on paper pins, stepped at 12 fps.
import { Container, Sprite, Texture } from '../../vendor/pixi.min.mjs';

const { sin, abs } = Math;
// Angles in radians. la/ra arms, ll/rl legs, head tilt, y lift, lean body turn. `props`: what to hold.
export const POSES = {
  stand: t => ({ la: .14 + sin(t * 2) * .04, ra: -.14 - sin(t * 2) * .04, head: sin(t * 1.1) * .04, sq: sin(t * 2) * .012 }),
  walk: t => { const s = sin(t * 11); return { la: s * .6, ra: -s * .6, ll: -s * .5, rl: s * .5, y: -abs(s) * 2.2, lean: s * .03 }; },
  sit: t => ({ la: .3, ra: -.3, ll: -1.1, rl: -1.0, legs: 6, head: sin(t * 1.2) * .06, sq: sin(t * 2) * .01 }),
  doze: t => ({ la: .2, ra: -.2, ll: -1.1, rl: -1.0, legs: 6, head: .3 + sin(t * 1.4) * .04, asleep: true, sq: sin(t * 1.4) * .02 }),
  eat: t => ({ la: -1.5, ra: -1.5 - abs(sin(t * 4)) * .7, head: abs(sin(t * 4)) * .08 }),
  use: t => ({ la: -1.15 + sin(t * 6) * .25, ra: -1.35 - sin(t * 6) * .25, head: .07, lean: .03 }),
  wash: t => ({ la: 2.6 + sin(t * 9) * .3, ra: -2.6 + sin(t * 9) * .3, head: sin(t * 4) * .1 }),
  read: t => ({ la: -1.2, ra: -1.2, head: .14 + sin(t * 1.2) * .03 }),
  dance: t => ({ la: 1.6 + sin(t * 6) * .9, ra: -1.6 + sin(t * 6) * .9, ll: sin(t * 6) * .25, rl: sin(t * 6) * .25, y: -abs(sin(t * 6)) * 5, lean: sin(t * 3) * .12, head: sin(t * 6) * .12 }),
  talk: t => ({ la: .2, ra: -.9 - sin(t * 5) * .5, head: sin(t * 3) * .08 }),
  cover: t => ({ la: 2.5, ra: -2.5, head: .22 + sin(t * 7) * .05, lean: .08, sq: -.03 }),
  wave: t => ({ la: .15, ra: -2.4 + sin(t * 9) * .4, head: .05 + sin(t * 3) * .04 }),
  fight: t => ({ la: -1.6 + sin(t * 17) * .8, ra: -1.4 - sin(t * 15) * .9, ll: sin(t * 13) * .4, rl: -sin(t * 13) * .4, y: -abs(sin(t * 12)) * 4, lean: sin(t * 11) * .2 }),
  frozen: () => ({ la: 2.7, ra: -2.7, ll: -.12, rl: .12, head: -.06 }),
  cuddle: t => ({ la: .1, ra: -.75 + sin(t * 1.5) * .05, ll: -1.1, rl: -1, lean: .1 + sin(t * 1.2) * .02, head: .17 + sin(t * 1.2) * .03, sq: sin(t * 2) * .01 }), // two side by side, leaning on each other
  hug: t => ({ la: -1.3, ra: -1.4, lean: .1, head: .16 + sin(t * 2) * .03 }),
};

/** The same pose leaning the other way, for the partner on the other side. */
export const mirrorPose = q => ({ ...q, la: -(q.ra || 0), ra: -(q.la || 0), lean: -(q.lean || 0), head: -(q.head || 0) });

// make(part) returns a sprite whose anchor is already on its pin.
export function createRig(make, joints, { hair = false } = {}) { // hair: a layer behind the body that follows the head
  const node = new Container(), flip = new Container(), upper = new Container(), p = {};
  for (const k of ['legL', 'legR']) flip.addChild(p[k] = make('leg'));
  flip.addChild(upper);
  p.armL = make('arm'); p.body = make('body'); p.head = make('head'); p.armR = make('arm');
  p.prop = new Sprite(Texture.EMPTY); p.prop.anchor.set(.5, .5); p.prop.position.set(0, joints.hand ?? 14); p.prop.visible = false;
  p.armR.addChild(p.prop);
  if (hair) upper.addChild(p.hair = make('hairBack'));
  upper.addChild(p.armL, p.body, p.armR, p.head);
  node.addChild(flip);
  p.legL.position.set(-joints.hip.x, joints.hip.y); p.legR.position.set(joints.hip.x, joints.hip.y);
  upper.position.set(0, joints.hip.y);
  p.armL.position.set(-joints.arm.x, joints.arm.y - joints.hip.y); p.armR.position.set(joints.arm.x, joints.arm.y - joints.hip.y); p.head.position.set(0, joints.head.y - joints.hip.y);
  p.hair?.position.copyFrom(p.head.position);
  return {
    node, parts: p,
    set(q, mirrored, { headScale = 1, wade = false } = {}) {
      flip.scale.x = mirrored ? -1 : 1; flip.y = q.y || 0;
      p.legL.rotation = q.ll || 0; p.legR.rotation = q.rl || 0; p.armL.rotation = q.la || 0; p.armR.rotation = q.ra || 0; p.head.rotation = q.head || 0;
      p.head.scale.set(headScale); if (p.hair) { p.hair.rotation = p.head.rotation; p.hair.scale.set(headScale); } p.legL.visible = p.legR.visible = !wade; // waist-deep in water
      p.prop.rotation = -(q.ra || 0) * .55;
      upper.rotation = q.lean || 0; upper.scale.y = 1 + (q.sq || 0); upper.y = joints.hip.y + (q.legs || 0);
      p.legL.y = p.legR.y = joints.hip.y + (q.legs || 0);
    },
  };
}
