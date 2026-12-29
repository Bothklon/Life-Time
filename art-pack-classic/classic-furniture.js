// Classic Paper-Cut Art Pack: Tier-2 deluxe furniture & reusable object status overlays (broken, dirty, fire).
// Drop-in compatible with src/render/furniture.js and src/render/kit.js.
import { cut, cutPoly, dot, halo, line, mix, oval, path, rect, round } from '../core/paper.js';
import { drawHead } from '../src/render/doll.js';

const WALNUT = '#6f4834', BRASS = '#e6bf62', CREAM = '#fbf3e2', INKY = '#2e2744';
const flat = { depth: 0, rim: .55 }, chip = { depth: 1.3, rim: .85 };
const posts = (w, d, h, c, t = .09, i = .05) => [
  [i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t],
].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));

// Tier-2 Deluxe Furniture (distinct silhouettes + brass/watercolor accents, readable at 390px)
export const CLASSIC_MODELS = {
  bed_deluxe: ({ sleeper } = {}) => ({
    w: 1, d: 2, pad: 14,
    parts: [
      ...posts(1, 2, 1.08, WALNUT, .09, .05),
      { b: [.08, .05, .1, .92, .15, .94], c: WALNUT, front: (g, W, H) => {
        cut(g, round(3, 4, W - 6, H - 10, 8), '#435d82', flat);
        line(g, `M6 ${H * .38}Q${W / 2} 6 ${W - 6} ${H * .38}`, BRASS, 1.5, .9);
        dot(g, W / 2, H * .44, 2.2, BRASS);
      } },
      { b: [.08, .15, .08, .92, 1.92, .34], c: WALNUT },
      { b: [.1, .16, .34, .9, 1.9, .48], c: CREAM },
      // Double plump pillows
      { b: [.14, .2, .48, .48, .54, .58], c: '#fff8ec' },
      { b: [.52, .2, .48, .86, .54, .58], c: '#f6e7c8' },
      // Quilted indigo + gold trim duvet
      { b: [.08, .66, .48, .92, 1.94, sleeper ? .66 : .55], c: '#385175', top: (g, W, H) => {
        cut(g, rect(0, 0, W, 11, 4), '#f0d28b', flat);
        line(g, `M0 11H${W}`, BRASS, 1.6, .95);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
          dot(g, 5 + i * 8 + (j % 2) * 4, 18 + j * 7, 1.5, '#f6d88b', .85);
        }
      }, front: (g, W, H) => {
        line(g, `M0 ${H * .45}H${W}`, BRASS, 1.6, .9);
        line(g, `M0 ${H * .72}H${W}`, '#f6e8cc', 1.1, .65);
      } },
      // Brass finials on the 4 posts
      ...[
        [.095, .095], [.905, .095], [.095, 1.905], [.905, 1.905],
      ].map(([x, y]) => ({
        b: [x - .05, y - .05, 1.08, x + .05, y + .05, 1.2],
        free: (g, P) => { const [px, py] = P(x, y, 1.12); cut(g, oval(px, py, 3.6, 3.4), BRASS, chip); },
      })),
      ...(sleeper ? [{
        b: [.3, .24, .56, .7, .56, .68],
        free: (g, P) => { const [x, y] = P(.5, .42, .66); g.save(); g.translate(x, y); g.scale(.86, .86); drawHead(g, sleeper, { asleep: true }); g.restore(); },
      }] : []),
    ],
  }),

  stove_deluxe: () => ({
    w: 1, d: 1, pad: 12,
    parts: [
      { b: [.05, .05, 0, .95, .92, .82], c: '#48666a', front: (g, W, H) => {
        cut(g, round(4, 11, W - 8, H - 15, 5), INKY, flat);
        cut(g, round(6, 13, W - 12, H - 19, 4), '#252138', flat);
        halo(g, W / 2, H - 10, 13, '255,186,96', .85);
        line(g, `M6 9.5H${W - 6}`, BRASS, 2.2, .95);
        for (let i = 0; i < 4; i++) dot(g, 7 + i * 7, 4.5, 1.9, BRASS);
      }, top: (g, W, H) => {
        cut(g, rect(2, 2, W - 4, H - 4, 3), '#2e2a3f', flat);
        for (const [x, y] of [[.28, .3], [.72, .3], [.28, .72], [.72, .72]]) {
          dot(g, x * W, y * H, 6, '#1a1829');
          dot(g, x * W, y * H, 3.2, BRASS);
        }
      } },
      // Tall brass-trimmed backsplash hood strip
      { b: [.05, .04, .82, .95, .14, 1.18], c: '#3d585c', front: (g, W, H) => {
        cut(g, rect(2, 2, W - 4, H - 4, 4), '#e8d9be', flat);
        line(g, `M3 3H${W - 3}`, BRASS, 1.8, .9);
        dot(g, W / 2, H * .55, 2.4, '#c4644a');
      } },
      // Copper stew pot with brass lid knob
      { b: [.18, .48, .82, .52, .82, 1.06], free: (g, P) => {
        const [x, y] = P(.34, .66, .84);
        cut(g, path(`M${x - 9} ${y - 9}h18v7q0 5 -9 5t-9 -5z`, x - 9, y - 9, 18, 13), '#d27b48', chip);
        cut(g, oval(x, y - 9, 9.2, 3.2), '#e69b66', chip);
        dot(g, x, y - 12.8, 2, BRASS);
      } },
    ],
  }),

  shower_deluxe: () => ({
    w: 1, d: 1, pad: 12,
    parts: [
      { b: [.04, .04, 0, .96, .96, .12], c: '#f2eadb', top: (g, W, H) => {
        cut(g, round(4, 4, W - 8, H - 8, 5), '#d9e7e2', flat);
        dot(g, W / 2, H / 2, 3.2, BRASS);
      } },
      // Marble-teal back wall + brass rainfall shower arm
      { b: [.04, .02, .12, .96, .1, 1.72], c: '#4d7e7c', front: (g, W, H) => {
        for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
          if ((i + j) % 2 === 0) cut(g, rect(j * 9.5, i * 8, 8.5, 7, i * 3 + j), '#6fa39e', flat);
        }
        line(g, `M${W / 2} 44V10q0 -5 7 -5`, BRASS, 2.8, .95);
        cut(g, oval(W / 2 + 8, 10, 8, 3.5), BRASS, chip);
      } },
      // Left frosted-glass panel with brass frame
      { b: [.02, .04, .12, .09, .96, 1.72], c: '#cfe3df', right: (g, W, H) => {
        line(g, `M4 12l10 -8M6 26l14 -11`, '#fff8ee', 1.4, .75);
        line(g, `M1 2V${H - 2}M${W - 1} 2V${H - 2}`, BRASS, 1.5, .85);
      } },
      // Top brass rail
      { b: [.04, .04, 1.68, .96, .96, 1.74], c: BRASS },
    ],
  }),
};

// Reusable Paper-Cut Status Overlays: wrap ANY furniture model with { broken, dirty, fire }
export function withStatus(baseModel, { broken = false, dirty = false, fire = false } = {}) {
  if (!broken && !dirty && !fire) return baseModel;
  const h = Math.max(...baseModel.parts.map(p => p.b[5]));
  const cx = baseModel.w * .5, cy = baseModel.d * .5;
  const extra = [];

  const frontTop = [baseModel.w - .05, baseModel.d - .05, h + .01, baseModel.w, baseModel.d, h + .45];

  if (dirty) {
    extra.push({
      b: frontTop,
      free: (g, P) => {
        const [x, y] = P(cx, cy, Math.min(h * .55, .6));
        // Watercolor grime puddles
        cut(g, oval(x - 10, y + 6, 9, 4.5, -.2), '#6d624c', { depth: 0, rim: 0, wash: .9 });
        cut(g, oval(x + 9, y + 2, 7, 3.5, .25), '#5a503f', { depth: 0, rim: 0, wash: .9 });
        // Paper stink squiggles + tiny flies
        line(g, `M${x - 8} ${y - 8}q-3 -5 0 -10t0 -10`, '#6a7a42', 1.7, .9);
        line(g, `M${x + 6} ${y - 12}q3 -5 0 -10t0 -9`, '#6a7a42', 1.7, .9);
        dot(g, x - 12, y - 22, 1.9, INKY);
        dot(g, x + 11, y - 26, 1.8, INKY);
      },
    });
  }

  if (broken) {
    extra.push({
      b: frontTop,
      free: (g, P) => {
        const [x, y] = P(cx, cy, h * .72);
        // Dark paper smoke puffs
        cut(g, oval(x - 7, y - 16, 8.5, 6.8), '#78738a', { depth: 1.4, rim: .7 });
        cut(g, oval(x + 5, y - 24, 7, 5.5), '#9a94ab', { depth: 1.2, rim: .7 });
        // Zig-zag electric spark cutout
        const spark = [
          [x - 3, y - 13], [x + 6, y - 6], [x + 1, y - 5],
          [x + 8, y + 3], [x - 2, y - 3], [x + 2, y - 4],
        ];
        cut(g, cutPoly(spark, 11, .2, 4), '#f6c95f', { depth: 1.3, rim: .95 });
        // Water leak puddle + loose screw at front base
        const [bx, by] = P(cx + .12, baseModel.d - .06, .04);
        cut(g, oval(bx, by + 4, 11, 5), '#79a8b8', { depth: 0, rim: .6 });
        dot(g, bx - 7, by + 6, 2, '#5a526e');
      },
    });
  }

  if (fire) {
    extra.push({
      b: frontTop,
      free: (g, P) => {
        const [x, y] = P(cx, cy, h * .92);
        halo(g, x, y - 12, 28, '255,148,64', .88);
        // 3-layer paper-cut flame (crimson -> tangerine -> butter gold)
        cut(g, path(`M${x - 14} ${y + 3}Q${x - 17} ${y - 16} ${x - 2} ${y - 34}Q${x + 15} ${y - 16} ${x + 14} ${y + 3}Q${x} ${y + 8} ${x - 14} ${y + 3}Z`, x - 17, y - 34, 34, 42), '#c84232', chip);
        cut(g, path(`M${x - 9.5} ${y + 3}Q${x - 10.5} ${y - 11} ${x} ${y - 24}Q${x + 10.5} ${y - 11} ${x + 9.5} ${y + 3}Z`, x - 10.5, y - 24, 21, 27), '#e88236', { depth: 1, rim: .75 });
        cut(g, path(`M${x - 4.8} ${y + 2}Q${x - 5.2} ${y - 6} ${x} ${y - 14}Q${x + 5.2} ${y - 6} ${x + 4.8} ${y + 2}Z`, x - 5.2, y - 14, 10.4, 16), '#fbe082', flat);
      },
    });
  }

  return {
    ...baseModel,
    pad: Math.max(baseModel.pad ?? 10, fire ? 28 : 22),
    parts: [...baseModel.parts, ...extra],
  };
}

export const CLASSIC_MODEL_NAMES = Object.keys(CLASSIC_MODELS);
export { mix };
