// Every piece of furniture as folded paper. Local space: front is y = d. Seen from any of four directions.
import { cut, cutPoly, dot, halo, line, mix, oval, path, rect, rng, round } from '../../core/paper.js';
import { drawHead } from './doll.js';
import { GOAL_MODELS } from './goal-art.js';
import { PET_MODELS } from './pet-furniture.js';

const WOOD = '#a8714c', WALNUT = '#6f4834', BRASS = '#e6bf62', CREAM = '#f2e4c8', INKY = '#3a3350';
const flat = { depth: 0, rim: .5 }, chip = { depth: 1.2, rim: .8 };
const legs = (w, d, h, c, t = .1, i = .08) => [[i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t]].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));
const posts = (w, d, h, c, t = .09, i = .05) => [[i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t]].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));
const leafBlob = (g, x, y, r, c, seed, n = 9) => { const q = rng(seed), pts = []; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, k = r * (i % 2 ? .82 + q() * .1 : 1 + q() * .14); pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k * .86]); } cut(g, cutPoly(pts, seed, .5, 6), c, { depth: 2.4, rim: .8, seed }); };
const leafCut = (g, x, y, len, ang, c, wide = .32) => { g.save(); g.translate(x, y); g.rotate(ang); cut(g, path(`M0 0Q${len * wide} ${-len * .5} 0 ${-len}Q${-len * wide} ${-len * .5} 0 0Z`, -len * wide, -len, len * wide * 2, len), c, { depth: 1.4, rim: .7 }); line(g, `M0 -2V${-len * .8}`, '#fff8ee', .7, .5); g.restore(); };

// Where a sleeping head lies in each bed, one [x, y, z] per place. The scene puts the mood flower and the Zzz above the same point.
const BED_HEADS = {
  bed: [[.5, .42, .6]], bed_iron: [[.5, .42, .6]], bed_deluxe: [[.5, .42, .66]],
  bed_double_basic: [[.55, .42, .6], [1.45, .42, .6]], bed_double_mod: [[.55, .42, .62], [1.45, .42, .62]], bed_double_deluxe: [[.55, .42, .66], [1.45, .42, .66]],
};
export const bedHead = (type, slot = 0) => { const h = BED_HEADS[type] || BED_HEADS.bed; return h[slot] || h[0]; };
// sleeper = one look per place in the bed, empty places are null
const sleepers = (type, looks) => (looks || []).flatMap((look, i) => { if (!look) return []; const [hx, hy, hz] = bedHead(type, i); return [{ b: [hx - .2, .24, hz - .1, hx + .2, .56, hz + .02], free: (g, P) => { g.save(); g.translate(...P(hx, hy, hz)); g.scale(.86, .86); drawHead(g, look, { asleep: true }); g.restore(); } }]; });

const M = {
  bed: ({ sleeper }) => ({ w: 1, d: 2, parts: [
    { b: [.06, .02, 0, .94, .14, .74], c: WOOD, front: (g, W, H) => cut(g, round(4, 4, W - 8, H - 8, 7), '#c08a60', flat) },
    { b: [.08, .14, .06, .92, 1.92, .3], c: WOOD },
    { b: [.1, .15, .3, .9, 1.9, .42], c: CREAM },
    { b: [.2, .2, .42, .8, .56, .5], c: '#fbf3e2' },
    { b: [.08, .72, .42, .92, 1.93, sleeper ? .6 : .47], c: '#5d7fa3', top: (g, W, H) => { cut(g, rect(0, 0, W, 9, 4), '#e8c98f', flat); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) dot(g, 5 + i * 8 + (j % 2) * 4, 16 + j * 7, 1.6, '#f6e8cc', .85); }, front: (g, W, H) => line(g, `M0 ${H * .6}H${W}`, '#f6e8cc', 1.4, .7) },
    ...sleepers('bed', sleeper),
  ] }),
  bed_deluxe: ({ sleeper }) => ({ w: 1, d: 2, pad: 14, parts: [
    ...posts(1, 2, 1.08, WALNUT, .09, .05),
    { b: [.08, .05, .1, .92, .15, .94], c: WALNUT, front: (g, W, H) => { cut(g, round(3, 4, W - 6, H - 10, 8), '#435d82', flat); line(g, `M6 ${H * .38}Q${W / 2} 6 ${W - 6} ${H * .38}`, BRASS, 1.5, .9); dot(g, W / 2, H * .44, 2.2, BRASS); } },
    { b: [.08, .15, .08, .92, 1.92, .34], c: WALNUT },
    { b: [.1, .16, .34, .9, 1.9, .48], c: '#fbf3e2' },
    { b: [.14, .2, .48, .48, .54, .58], c: '#fff8ec' },
    { b: [.52, .2, .48, .86, .54, .58], c: '#f6e7c8' },
    { b: [.08, .66, .48, .92, 1.94, sleeper ? .66 : .55], c: '#385175', top: (g, W, H) => { cut(g, rect(0, 0, W, 11, 4), '#f0d28b', flat); line(g, `M0 11H${W}`, BRASS, 1.6, .95); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) dot(g, 5 + i * 8 + (j % 2) * 4, 18 + j * 7, 1.5, '#f6d88b', .85); }, front: (g, W, H) => { line(g, `M0 ${H * .45}H${W}`, BRASS, 1.6, .9); line(g, `M0 ${H * .72}H${W}`, '#f6e8cc', 1.1, .65); } },
    ...[[.095, .095], [.905, .095], [.095, 1.905], [.905, 1.905]].map(([x, y]) => ({ b: [x - .05, y - .05, 1.08, x + .05, y + .05, 1.2], free: (g, P) => { const [px, py] = P(x, y, 1.12); cut(g, oval(px, py, 3.6, 3.4), BRASS, chip); } })),
    ...sleepers('bed_deluxe', sleeper),
  ] }),
  wardrobe: () => ({ w: 1, d: 1, shade: .85, parts: [
    ...legs(1, .86, .08, '#6f4a3a', .09, .1),
    { b: [.06, .08, .08, .94, .82, 1.56], c: WOOD, front: (g, W, H) => {
      cut(g, round(2.5, 3, W / 2 - 3.5, H - 18, 3), '#c48d60', flat);
      cut(g, round(W / 2 + 1, 3, W / 2 - 3.5, H - 18, 3), '#b9d2cb', flat);
      line(g, `M${W / 2 + 4} 10l6 -4M${W / 2 + 4} 18l8 -5`, '#fff8ee', 1.2, .7);
      cut(g, round(2.5, H - 13, W - 5, 10.5, 2.5), '#b87d50', flat);
      dot(g, W / 2 - 3.2, H * .42, 1.7, '#e6bf62'); dot(g, W / 2 + 3.2, H * .42, 1.7, '#e6bf62');
      dot(g, W / 2, H - 7.8, 1.8, '#e6bf62');
    } },
    { b: [.03, .05, 1.56, .97, .86, 1.65], c: '#8d5a3b' },
  ] }),
  sofa: () => ({ w: 2, d: 1, parts: [
    { b: [.05, .08, .05, 1.95, .92, .3], c: '#b5563f' }, { b: [.05, .05, .1, 1.95, .28, .78], c: '#c4644a', front: (g, W, H) => { for (let i = 1; i < 6; i++) dot(g, i * W / 6, 9, 1.5, '#7d3528', .8); } },
    { b: [.05, .28, .1, .25, .94, .52], c: '#c4644a' }, { b: [1.75, .28, .1, 1.95, .94, .52], c: '#c4644a' },
    { b: [.25, .28, .3, 1, .9, .4], c: '#dc8465' }, { b: [1, .28, .3, 1.75, .9, .4], c: '#dc8465' },
    { b: [.32, .28, .4, .62, .4, .66], c: '#e6bf62' },
  ] }),
  sofa_deluxe: () => ({ w: 2, d: 1, parts: [
    { b: [.05, .08, .05, 1.95, .92, .32], c: '#355c57' }, { b: [.05, .05, .1, 1.95, .28, .84], c: '#3f736b', front: (g, W) => { for (let i = 1; i < 6; i++) dot(g, i * W / 6, 10, 1.8, '#e6bf62', .9); } },
    { b: [.05, .28, .1, .25, .94, .56], c: '#3f736b' }, { b: [1.75, .28, .1, 1.95, .94, .56], c: '#3f736b' },
    { b: [.25, .28, .32, 1, .9, .43], c: '#5d988e' }, { b: [1, .28, .32, 1.75, .9, .43], c: '#5d988e' },
    { b: [.3, .28, .43, .6, .4, .69], c: '#e6bf62' }, { b: [1.4, .28, .43, 1.7, .4, .69], c: '#e08b6e' },
  ] }),
  armchair: () => ({ w: 1, d: 1, parts: [
    { b: [.1, .1, .05, .9, .9, .3], c: '#3f7f77' }, { b: [.1, .08, .1, .9, .3, .8], c: '#4b9087', front: (g, W) => { for (let i = 1; i < 4; i++) dot(g, i * W / 4, 9, 1.5, '#28564f', .8); } },
    { b: [.1, .3, .1, .26, .92, .52], c: '#4b9087' }, { b: [.74, .3, .1, .9, .92, .52], c: '#4b9087' }, { b: [.26, .3, .3, .74, .88, .4], c: '#7fb8a8' },
  ] }),
  chair: () => ({ w: 1, d: 1, shade: .6, parts: [...legs(1, 1, .36, '#8d5a3b', .09, .2), { b: [.18, .18, .36, .82, .82, .42], c: '#c58b5b' }, { b: [.2, .18, .42, .8, .26, .88], c: '#b0754a', front: (g, W, H) => { for (let i = 1; i < 4; i++) line(g, `M${i * W / 4} 4V${H - 1}`, '#7a4b30', 1.8, .7); } }] }),
  table: () => ({ w: 1, d: 1, shade: .7, parts: [...legs(1, 1, .5, '#8d5a3b'), { b: [.03, .03, .5, .97, .97, .58], c: '#c58b5b', top: (g, W, H) => { cut(g, rect(8, 0, W - 16, H, 6), '#f0dfbd', flat); line(g, `M11 0V${H}M${W - 11} 0V${H}`, '#c4644a', 1.5, .8); } }, { b: [.4, .4, .58, .6, .6, .82], free: (g, P) => { const [x, y] = P(.5, .5, .58); cut(g, path(`M${x - 5} ${y - 9}h10l-1.500 10h-7z`, x - 5, y - 9, 10, 10), '#5d7fa3', chip); for (const [a, c] of [[-.5, '#d9793d'], [.05, '#e6bf62'], [.55, '#cf6a80']]) { line(g, `M${x} ${y - 8}l${a * 10} -9`, '#4f7a4c', 1.4); dot(g, x + a * 10, y - 18, 3.2, c); dot(g, x + a * 10, y - 18, 1.1, '#fff3d1'); } } }] }),
  fridge: () => ({ w: 1, d: 1, parts: [{ b: [.1, .1, 0, .9, .88, 1.6], c: '#9cc0b4', front: (g, W, H) => { cut(g, round(2, 2, W - 4, H * .32, 3), '#b3d2c5', flat); cut(g, round(2, H * .32 + 4, W - 4, H * .64 - 4, 3), '#b3d2c5', flat); line(g, `M6 12v9M6 ${H * .32 + 10}v14`, '#57786e', 2.4); cut(g, rect(15, 30, 10, 9, 3), '#f7e6a8', chip); cut(g, rect(18, 42, 8, 8, 5), '#e99a86', chip); } }] }),
  stove: () => ({ w: 1, d: 1, parts: [{ b: [.06, .06, 0, .94, .9, .78], c: '#e8d5b0', front: (g, W, H) => { cut(g, round(5, 11, W - 10, H - 15, 4), INKY, flat); halo(g, W / 2, H - 9, 12, '255,170,80', .75); line(g, `M7 9H${W - 7}`, '#8a7560', 1.800); for (let i = 0; i < 4; i++) dot(g, 7 + i * 7, 4.500, 1.700, '#c4644a'); }, top: (g, W, H) => { for (const [x, y] of [[.28, .3], [.72, .3], [.28, .72], [.72, .72]]) { dot(g, x * W, y * H, 5.500, INKY); dot(g, x * W, y * H, 3, '#6a5f7c'); } } }, { b: [.16, .5, .78, .46, .8, 1], free: (g, P) => { const [x, y] = P(.3, .66, .8); cut(g, path(`M${x - 8} ${y - 9}h16v6q0 5 -8 5t-8 -5z`, x - 8, y - 9, 16, 12), '#c4644a', chip); cut(g, oval(x, y - 9, 8.500, 3), '#dc8465', chip); dot(g, x, y - 12.500, 1.700, INKY); } }] }),
  stove_deluxe: () => ({ w: 1, d: 1, pad: 12, parts: [
    { b: [.05, .05, 0, .95, .92, .82], c: '#48666a', front: (g, W, H) => { cut(g, round(4, 11, W - 8, H - 15, 5), INKY, flat); cut(g, round(6, 13, W - 12, H - 19, 4), '#252138', flat); halo(g, W / 2, H - 10, 13, '255,186,96', .85); line(g, `M6 9.5H${W - 6}`, BRASS, 2.2, .95); for (let i = 0; i < 4; i++) dot(g, 7 + i * 7, 4.5, 1.9, BRASS); }, top: (g, W, H) => { cut(g, rect(2, 2, W - 4, H - 4, 3), '#2e2a3f', flat); for (const [x, y] of [[.28, .3], [.72, .3], [.28, .72], [.72, .72]]) { dot(g, x * W, y * H, 6, '#1a1829'); dot(g, x * W, y * H, 3.2, BRASS); } } },
    { b: [.05, .04, .82, .95, .14, 1.18], c: '#3d585c', front: (g, W, H) => { cut(g, rect(2, 2, W - 4, H - 4, 4), '#e8d9be', flat); line(g, `M3 3H${W - 3}`, BRASS, 1.8, .9); dot(g, W / 2, H * .55, 2.4, '#c4644a'); } },
    { b: [.18, .48, .82, .52, .82, 1.06], free: (g, P) => { const [x, y] = P(.34, .66, .84); cut(g, path(`M${x - 9} ${y - 9}h18v7q0 5 -9 5t-9 -5z`, x - 9, y - 9, 18, 13), '#d27b48', chip); cut(g, oval(x, y - 9, 9.2, 3.2), '#e69b66', chip); dot(g, x, y - 12.8, 2, BRASS); } },
  ] }),
  counter: () => ({ w: 1, d: 1, parts: [{ b: [.06, .06, 0, .94, .9, .7], c: '#c99058', front: (g, W, H) => { cut(g, rect(3, 5, W / 2 - 4, H - 8, 4), '#dba970', flat); cut(g, rect(W / 2 + 1, 5, W / 2 - 4, H - 8, 5), '#dba970', flat); dot(g, W / 2 - 4, 15, 1.600, INKY); dot(g, W / 2 + 4, 15, 1.600, INKY); } }, { b: [.03, .03, .7, .97, .95, .78], c: '#f0e2c6' }, { b: [.3, .3, .78, .7, .7, 1.05], free: (g, P) => { const [x, y] = P(.5, .5, .8); cut(g, oval(x, y, 13, 5.500), '#a8714c', chip); for (const [a, b, c] of [[-5, -5, '#d9793d'], [4, -5, '#d9a441'], [0, -9, '#c4644a']]) cut(g, oval(x + a, y + b, 4.600), c, chip); } }] }),
  shower: () => ({ w: 1, d: 1, parts: [
    { b: [.05, .05, 0, .95, .95, .1], c: '#dfe9e2', top: (g, W, H) => { dot(g, W / 2, H / 2, 3, '#6a8f8c'); } }, { b: [.05, .02, .1, .95, .08, 1.6], c: '#8fc0b8', front: (g, W, H) => { for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) if ((i + j) % 3 === 0) cut(g, rect(j * 9, i * 7.500, 8, 6.500, i * 5 + j), '#b7dbd2', flat); line(g, `M${W / 2} 40V10q0 -4 5 -4`, '#6b7486', 2.600); cut(g, oval(W / 2 + 6, 9, 6, 3), '#e6bf62', chip); } },
    { b: [.02, .05, .1, .08, .95, 1.6], c: '#a9cfc6' }] }),
  shower_deluxe: () => ({ w: 1, d: 1, pad: 12, parts: [
    { b: [.04, .04, 0, .96, .96, .12], c: '#f2eadb', top: (g, W, H) => { cut(g, round(4, 4, W - 8, H - 8, 5), '#d9e7e2', flat); dot(g, W / 2, H / 2, 3.2, BRASS); } },
    { b: [.04, .02, .12, .96, .1, 1.72], c: '#4d7e7c', front: (g, W) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) cut(g, rect(j * 9.5, i * 8, 8.5, 7, i * 3 + j), '#6fa39e', flat); line(g, `M${W / 2} 44V10q0 -5 7 -5`, BRASS, 2.8, .95); cut(g, oval(W / 2 + 8, 10, 8, 3.5), BRASS, chip); } },
    { b: [.02, .04, .12, .09, .96, 1.72], c: '#cfe3df', right: (g, W, H) => { line(g, `M4 12l10 -8M6 26l14 -11`, '#fff8ee', 1.4, .75); line(g, `M1 2V${H - 2}M${W - 1} 2V${H - 2}`, BRASS, 1.5, .85); } },
    { b: [.04, .04, 1.68, .96, .96, 1.74], c: BRASS },
  ] }),
  sink: () => ({ w: 1, d: 1, parts: [{ b: [.14, .1, 0, .86, .8, .6], c: '#7da9a0', front: (g, W, H) => { cut(g, rect(3, 4, W - 6, H - 7, 4), '#97beb4', flat); dot(g, W / 2 + 7, 13, 1.700, INKY); } }, { b: [.06, .05, .6, .94, .88, .72], c: '#f3ead8', top: (g, W, H) => cut(g, oval(W / 2, H * .55, 12, 9), '#b5d5d2', flat) }, { b: [.46, .1, .72, .54, .2, .95], c: '#c9a24a' }] }),
  toilet: () => ({ w: 1, d: 1, shade: .55, parts: [
    { b: [.26, .28, 0, .74, .78, .36], c: '#e8e0cf' },
    { b: [.22, .32, .36, .78, .86, .46], c: '#f7f1e3', top: (g, W, H) => { cut(g, oval(W / 2, H * .52, 10, 11), '#cfe3df', flat); cut(g, oval(W / 2, H * .52, 6, 7), '#9cc2bd', flat); } },
    { b: [.2, .08, .36, .8, .34, .88], c: '#f3ead8', front: (g, W) => { line(g, `M4 5H${W - 4}`, '#d4c9b2', 1.4, .8); }, top: (g, W, H) => { dot(g, W * .75, H / 2, 2.2, BRASS); } },
  ] }),
  toilet_deluxe: () => ({ w: 1, d: 1, shade: .55, parts: [
    { b: [.24, .24, 0, .76, .82, .38], c: '#dce8e3' },
    { b: [.2, .3, .38, .8, .88, .48], c: '#fbf5e8', top: (g, W, H) => { cut(g, oval(W / 2, H * .52, 10.5, 11.5), '#b8d9d3', flat); cut(g, oval(W / 2, H * .52, 6.2, 7.2), '#7ab1aa', flat); } },
    { b: [.18, .08, .38, .82, .34, .92], c: '#f5eee0', front: (g, W) => { line(g, `M4 5H${W - 4}`, BRASS, 1.8, .95); }, top: (g, W, H) => { cut(g, round(W * .35, 3, W * .3, H - 6, 3), BRASS, flat); } },
    { b: [.78, .4, .38, .92, .62, .52], c: '#4d7e7c', top: (g, W, H) => { dot(g, W / 2, H * .35, 1.6, '#79d1c3'); dot(g, W / 2, H * .7, 1.6, BRASS); } },
  ] }),
  mirror: () => ({ w: 1, d: 1, shade: .45, pad: 12, parts: [
    { b: [.14, .16, 0, .86, .42, .12], c: WALNUT },
    { b: [.18, .22, .12, .82, .36, 1.54], c: WOOD, front: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 4), '#c4dfdb', flat); line(g, `M5 14l14 -10M7 30l18 -13M9 48l14 -10`, '#fff8ee', 1.6, .78); line(g, `M2 2H${W - 2}V${H - 2}H2Z`, BRASS, 1.4, .85); } },
    { b: [.16, .2, 1.54, .84, .38, 1.62], c: BRASS },
  ] }),
  gym_bench: () => ({ w: 1, d: 2, shade: .7, pad: 14, parts: [
    ...legs(1, 2, .36, INKY, .08, .12),
    { b: [.24, .22, .36, .76, 1.78, .48], c: '#3f736b', top: (g, W, H) => { cut(g, round(2, 3, W - 4, H - 6, 4), '#538e85', flat); line(g, `M4 ${H * .32}H${W - 4}`, '#2c524d', 1.5, .8); } },
    { b: [.12, .26, .36, .2, .36, 1.08], c: '#5a6073' }, { b: [.8, .26, .36, .88, .36, 1.08], c: '#5a6073' },
    { b: [.02, .28, .96, .98, .34, 1.03], c: '#cfd6e2' },
    { b: [.0, .22, .84, .12, .42, 1.15], free: (g, P) => { const [lx, ly] = P(.06, .32, 1.0), [rx, ry] = P(.94, .32, 1.0); cut(g, oval(lx, ly, 5.5, 9), '#33274a', chip); dot(g, lx, ly, 2, BRASS); cut(g, oval(rx, ry, 5.5, 9), '#33274a', chip); dot(g, rx, ry, 2, BRASS); } },
  ] }),
  toybox: () => ({ w: 1, d: 1, shade: .55, pad: 14, parts: [
    { b: [.1, .16, 0, .9, .86, .52], c: '#d99a5b', front: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 4), '#e8b679', flat); dot(g, W * .28, H * .52, 3.2, '#d06a4c'); dot(g, W * .5, H * .52, 3.2, '#5d7fa3'); dot(g, W * .72, H * .52, 3.2, '#5aa27c'); } },
    { b: [.08, .12, .52, .92, .88, .62], c: '#c4644a' },
    { b: [.24, .24, .62, .76, .76, .84], free: (g, P) => { const [x, y] = P(.5, .5, .62); cut(g, rect(x - 10, y - 9, 9, 9, 2), '#5d7fa3', chip); cut(g, rect(x + 1, y - 12, 9, 9, 3), '#e6bf62', chip); cut(g, oval(x - 2, y - 14, 5, 4.5), '#c98476', chip); } },
  ] }),
  dollhouse: () => ({ w: 1, d: 1, shade: .65, pad: 16, parts: [
    { b: [.12, .14, 0, .88, .82, .76], c: '#f2e4c8', front: (g, W, H) => { cut(g, rect(3, 3, W / 2 - 4, H / 2 - 4, 2), '#f2c3a7', flat); cut(g, rect(W / 2 + 1, 3, W / 2 - 4, H / 2 - 4, 3), '#b9d2cb', flat); cut(g, rect(3, H / 2 + 1, W / 2 - 4, H / 2 - 4, 4), '#e6d3a6', flat); cut(g, rect(W / 2 + 1, H / 2 + 1, W / 2 - 4, H / 2 - 4, 5), '#d8c2d8', flat); line(g, `M${W / 2} 2V${H - 2}M2 ${H / 2}H${W - 2}`, WOOD, 2.2, .9); } },
    { b: [.06, .1, .76, .94, .88, 1.05], free: (g, P) => { const [l, ly] = P(.06, .5, .76), [r, ry] = P(.94, .5, .76), [t, ty] = P(.5, .5, 1.12); cut(g, cutPoly([[l - 3, ly + 4], [t, ty], [r + 3, ry + 4]], 9, .3, 6), '#c4644a', { depth: 2, rim: .9 }); dot(g, t, ty + 11, 3.2, '#fbe082'); } },
  ] }),
  computer: () => ({ w: 1, d: 1, shade: .65, pad: 14, parts: [
    ...legs(1, .86, .54, WALNUT, .09, .1),
    { b: [.04, .06, .54, .96, .88, .62], c: WOOD, top: (g, W, H) => { cut(g, round(8, H * .56, W - 20, 9, 2), '#e8dfcd', flat); cut(g, oval(W - 7, H * .66, 3.2, 4.2), '#d8cfc0', flat); } },
    { b: [.38, .22, .62, .62, .42, .72], c: '#5a6073' },
    { b: [.16, .16, .72, .84, .46, 1.24], c: '#e6dcc8', front: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 8, 3), '#26424a', flat); halo(g, W / 2, H * .44, 13, '121,209,195', .75); line(g, `M6 9H${W - 9}M6 14H${W - 14}M6 19H${W - 11}`, '#9be3d6', 1.3, .85); dot(g, W - 6, H - 3.5, 1.4, '#6ad18c'); } },
  ] }),
  bar: () => ({ w: 2, d: 1, shade: .75, pad: 14, parts: [
    { b: [.06, .08, 0, 1.94, .88, .82], c: WALNUT, front: (g, W, H) => { cut(g, round(4, 4, W - 8, H - 10, 4), '#85553d', flat); for (let i = 1; i < 4; i++) line(g, `M${i * W / 4} 5V${H - 7}`, '#5a3827', 1.6, .85); line(g, `M4 ${H - 3.5}H${W - 4}`, BRASS, 2.4, .95); } },
    { b: [.03, .04, .82, 1.97, .94, .9], c: '#f2e4c8', top: (g, W, H) => { line(g, `M3 3H${W - 3}M3 ${H - 3}H${W - 3}`, BRASS, 1.4, .8); } },
    { b: [.18, .12, .9, 1.82, .34, 1.16], free: (g, P) => {
      for (const [bx, col, bh] of [[.34, '#3f8078', 14], [.52, '#d9793d', 12], [.72, '#8a4c6e', 15], [1.28, '#e6bf62', 13], [1.5, '#5d7fa3', 11]]) {
        const [x, y] = P(bx, .24, .9);
        cut(g, rect(x - 3.2, y - bh, 6.4, bh, 2), col, chip);
        cut(g, rect(x - 1.4, y - bh - 4, 2.8, 4, 1), '#f2e4c8', flat);
      }
      const [sx, sy] = P(1.0, .62, .9);
      cut(g, path(`M${sx - 5} ${sy - 11}h10l-2 11h-6z`, sx - 5, sy - 11, 10, 11), '#cfd6e2', chip);
      cut(g, oval(sx, sy - 11, 5.2, 2.4), BRASS, flat);
    } },
  ] }),
  piano: () => ({ w: 2, d: 1, shade: .8, pad: 14, parts: [
    { b: [.08, .06, 0, 1.92, .68, 1.18], c: '#2e273d', front: (g, W, H) => { cut(g, round(4, 4, W - 8, H * .42, 4), '#3d3452', flat); line(g, `M6 ${H * .42}H${W - 6}`, BRASS, 1.5, .85); for (const px of [.44, .5, .56]) cut(g, rect(W * px - 1.5, H - 7, 3, 6, 1), BRASS, flat); } },
    { b: [.08, .66, .58, 1.92, .94, .7], c: '#2e273d', top: (g, W, H) => { cut(g, rect(3, 2, W - 6, H - 4, 2), '#fbf5e8', flat); for (let x = 6; x < W - 7; x += 5) if ((Math.floor(x / 5)) % 7 !== 2 && (Math.floor(x / 5)) % 7 !== 6) cut(g, rect(x, 2, 2.6, H * .56, 1), INKY, flat); } },
    { b: [.05, .04, 1.18, 1.95, .72, 1.24], c: '#3d3452', top: (g, W, H) => { line(g, `M4 3H${W - 4}`, BRASS, 1.2, .7); } },
    { b: [.75, .28, 1.24, 1.25, .52, 1.48], free: (g, P) => { const [x, y] = P(1.0, .42, 1.24); cut(g, rect(x - 10, y - 13, 20, 13, 2), '#fdf4e1', chip); line(g, `M${x - 7} ${y - 9}h14M${x - 7} ${y - 6}h12M${x - 7} ${y - 3}h10`, '#6b627d', .9, .8); } },
  ] }),
  hottub: () => ({ w: 2, d: 2, shade: .85, pad: 18, parts: [
    { b: [.08, .08, 0, 1.92, 1.92, .72], c: '#8d5a3b', front: (g, W, H) => { for (let x = 6; x < W - 4; x += 8) line(g, `M${x} 2V${H - 2}`, '#6b422b', 1.4, .8); line(g, `M2 4H${W - 2}M2 ${H - 4}H${W - 2}`, BRASS, 2, .9); }, right: (g, W, H) => { for (let x = 6; x < W - 4; x += 8) line(g, `M${x} 2V${H - 2}`, '#6b422b', 1.4, .8); line(g, `M2 4H${W - 2}M2 ${H - 4}H${W - 2}`, BRASS, 2, .9); }, top: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 12), '#a8714c', flat); cut(g, round(9, 9, W - 18, H - 18, 10), '#5bb5b0', flat); cut(g, round(13, 13, W - 26, H - 26, 8), '#7dd2cc', flat); for (const [bx, by, r] of [[.32, .35, 3.8], [.66, .32, 3.2], [.5, .52, 4.4], [.38, .68, 3], [.68, .66, 3.6]]) dot(g, W * bx, H * by, r, '#e8faf8', .85); } },
    { b: [.4, .4, .72, 1.6, 1.6, 1.15], free: (g, P) => { const [x, y] = P(1, 1, .76); halo(g, x, y - 6, 32, '180,238,232', .55); line(g, `M${x - 14} ${y - 6}q-3 -8 2 -16M${x} ${y - 10}q4 -9 -2 -18M${x + 14} ${y - 6}q-3 -8 2 -15`, '#fff8ee', 1.6, .65); } },
  ] }),
  tombstone: () => ({ w: 1, d: 1, shade: .6, pad: 14, parts: [
    { b: [.18, .22, 0, .82, .78, .14], c: '#7a828f' },
    { b: [.24, .34, .14, .76, .64, .92], c: '#9ba3b0', front: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 6), '#adb5c2', flat); dot(g, W / 2, H * .34, 3.2, '#6d7585'); line(g, `M6 ${H * .58}H${W - 6}M8 ${H * .72}H${W - 8}`, '#6d7585', 1.3, .8); } },
    { b: [.52, .64, .14, .82, .86, .34], free: (g, P) => { const [x, y] = P(.64, .76, .14); cut(g, oval(x - 6, y, 7, 3.5), '#5a8f6a', flat); dot(g, x + 2, y - 4, 3.2, '#e6a84c'); dot(g, x + 2, y - 4, 1.3, '#fff3d1'); } },
  ] }),
  bookshelf: ({ rot = 0 }) => ({ w: 1, d: 1, shade: .8, parts: [{ b: [.05, .06, 0, .95, .5, 1.5], c: '#8d5a3b', front: (g, W, H) => { const r = rng(9), C = ['#c4644a', '#3f8078', '#e6bf62', '#5d7fa3', '#f0dfbd', '#8a6fa0']; cut(g, rect(2, 2, W - 4, H - 4, 3), '#5c3a30', flat); for (let j = 0; j < 4; j++) { const y = 15 + j * 14; for (let x = 4; x < W - 7;) { const w = 2.600 + r() * 2.800, h = 8 + r() * 3.500; cut(g, rect(x, y - h, w, h, x + j, .1), C[Math.floor(r() * 6)], { depth: 0, rim: .4 }); x += w + .6; } line(g, `M2 ${y + .8}H${W - 2}`, '#b0754a', 2.200); } } }, { b: [.2, .15, 1.5, .45, .4, 1.72], c: '#e6bf62' }] }),
  theatre: () => ({ w: 1, d: 1, pad: 14, parts: [{ b: [.08, .12, 0, .92, .8, .5], c: '#74547e', front: (g, W, H) => { cut(g, rect(3, 4, W - 6, H - 8, 4), '#8d6a97', flat); line(g, `M${W / 2} 7l2 4 4 .5-3 3 .8 4-3.800-2-3.800 2 .8-4-3-3 4-.5z`, '#e6bf62', 1.200); } }, { b: [.05, .16, .5, .95, .7, 1.24], c: '#c4644a', front: (g, W, H) => { cut(g, rect(4, 4, W - 8, H - 7, 3), '#26304f', flat); halo(g, W / 2, 14, 13, '255,215,130', .8); cut(g, path(`M4 ${H - 3}v-7q7 -6 13 -1t15 -2v10z`, 4, H - 13, 28, 10), '#4f8a6c', flat); cut(g, path(`M${W / 2 - 3} ${H - 7}l3 -10 3 10z`, W / 2 - 3, H - 17, 6, 10), CREAM, flat); cut(g, path(`M3 3h7q2 12 -5 ${H - 8}h-2z`, 3, 3, 9, H - 6), '#dc8465', flat); cut(g, path(`M${W - 3} 3h-7q-2 12 5 ${H - 8}h2z`, W - 12, 3, 9, H - 6), '#dc8465', flat); } }, { b: [.02, .12, 1.24, .98, .74, 1.33], c: '#e6bf62' }] }),
  radio: () => ({ w: 1, d: 1, parts: [{ b: [.12, .14, .08, .88, .72, .9], c: '#9c5f3f', front: (g, W, H) => { cut(g, round(3, 3, W - 6, 11, 4), '#f3d793', flat); line(g, 'M7 9h16', '#c4644a', 1.200); dot(g, 12, 9, 1.700, '#c4644a'); cut(g, oval(W / 2, 23, 8), '#5c3a30', flat); for (let i = 2; i < 8; i += 2) line(g, new Path2D(`M${W / 2 - i} 23a${i} ${i} 0 1 0 ${i * 2} 0a${i} ${i} 0 1 0 ${-i * 2} 0`), '#c9935f', .9); } }, ...legs(1, .85, .08, '#5c3a30', .1, .16), { b: [.4, .3, .9, .6, .5, 1.1], free: (g, P) => { const [x, y] = P(.5, .4, .9); cut(g, oval(x, y - 3, 9, 4.500), INKY, chip); dot(g, x, y - 3, 2.500, '#e6bf62'); } }] }),
  easel: () => ({ w: 1, d: 1, shade: .5, parts: [{ b: [.16, .5, 0, .24, .58, 1.25], c: '#a8714c' }, { b: [.76, .5, 0, .84, .58, 1.25], c: '#a8714c' }, { b: [.46, .18, 0, .54, .26, 1.15], c: '#8d5a3b' }, { b: [.1, .56, .42, .9, .68, .48], c: '#c58b5b' }, { b: [.12, .56, .48, .88, .62, 1.25], c: '#f6ecd8', front: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 4), '#a9cbd0', flat); cut(g, oval(W * .68, 10, 4), '#e6bf62', flat); cut(g, path(`M3 ${H - 3}v-9q8 -8 14 -2t${W - 20} -3v14z`, 3, H - 15, W - 6, 12), '#5a8f72', flat); cut(g, path(`M3 ${H - 3}v-3q12 -6 ${W - 6} -1v4z`, 3, H - 8, W - 6, 6), '#d9793d', flat); } }] }),
  lamp: () => ({ w: 1, d: 1, shade: .4, pad: 12, parts: [{ b: [.34, .34, 0, .66, .66, .06], c: '#5c3a30' }, { b: [.47, .47, .06, .53, .53, .7], c: '#8d5a3b' }, { b: [.25, .25, .7, .75, .75, 1.2], free: (g, P) => { const [x, y] = P(.5, .5, .95); cut(g, path(`M${x - 9} ${y - 12}h18q9 12 0 25h-18q-9 -13 0 -25z`, x - 14, y - 12, 28, 25), '#f6dfa6', { depth: 2, rim: 1 }); for (const k of [-7, 0, 7]) line(g, `M${x - 11.500 + Math.abs(k) * .2} ${y + k}q11 3 ${23 - Math.abs(k) * .4} 0`, '#cf9a4a', 1, .75); } }] }),
  alarm: ({ alert = false } = {}) => ({ w: 1, d: 1, shade: .35, pad: alert ? 24 : 14, parts: [{ b: [.44, .12, 0, .56, .22, 1.38], c: '#6b7285' }, { b: [.24, .1, 1.02, .76, .34, 1.46], c: '#e8dfcd', front: (g, W, H) => { cut(g, round(2, 2, W - 4, H - 4, 3), '#f6ecd8', flat); for (let y = 5; y <= 11; y += 2.6) line(g, `M4 ${y}H${W - 4}`, '#5a6073', 1.1, .8); dot(g, W / 2, H - 4, 2, alert ? '#c84232' : '#3f8078'); } }, { b: [.36, .14, 1.46, .64, .32, 1.64], free: (g, P) => { const [x, y] = P(.5, .24, 1.52); if (alert) halo(g, x, y - 4, 24, '235,72,62', .85); cut(g, path(`M${x - 7} ${y + 2}Q${x - 7} ${y - 10} ${x} ${y - 10}Q${x + 7} ${y - 10} ${x + 7} ${y + 2}Z`, x - 7, y - 10, 14, 12), alert ? '#e84c3d' : '#b84f36', chip); dot(g, x - 2, y - 5.5, 1.6, '#fff8ee', .85); if (alert) { line(g, `M${x - 13} ${y - 8}q-4 5 0 10`, '#f6c95f', 2, .95); line(g, `M${x - 18} ${y - 11}q-5 8 0 16`, '#e84c3d', 1.8, .85); line(g, `M${x + 13} ${y - 8}q4 5 0 10`, '#f6c95f', 2, .95); line(g, `M${x + 18} ${y - 11}q5 8 0 16`, '#e84c3d', 1.8, .85); } } }] }),
  smoke_alarm: ({ alert = false } = {}) => ({ w: 1, d: 1, shade: .3, pad: alert ? 24 : 14, parts: [{ b: [.46, .12, 0, .54, .2, 1.32], c: '#8d5a3b' }, { b: [.26, .1, 1.16, .74, .36, 1.44], free: (g, P) => { const [x, y] = P(.5, .24, 1.32); if (alert) halo(g, x, y - 2, 24, '255,148,64', .9); cut(g, oval(x, y, 13, 9), '#f6ecd8', { depth: 2, rim: .9 }); cut(g, oval(x, y, 9, 6), alert ? '#e84c3d' : '#c84232', flat); dot(g, x, y, 2.3, alert ? '#fbe082' : '#fff8ee'); if (alert) { line(g, `M${x - 16} ${y - 6}q-4 6 0 12`, '#fbe082', 2, .95); line(g, `M${x + 16} ${y - 6}q4 6 0 12`, '#fbe082', 2, .95); } } }] }),
  plant: () => ({ w: 1, d: 1, shade: .6, pad: 16, parts: [{ b: [.28, .28, 0, .72, .72, 1.1], free: (g, P) => { const [x, y] = P(.5, .5, 0); for (const [a, l, c] of [[-1.050, 24, '#3f7a5c'], [1, 25, '#3f7a5c'], [-.55, 33, '#4f9170'], [.5, 34, '#5aa27c'], [0, 38, '#6db48b'], [-.25, 26, '#7cc09a'], [.28, 24, '#4f9170']]) leafCut(g, x, y - 16, l, a, c); cut(g, path(`M${x - 11} ${y - 18}h22l-3.500 21h-15z`, x - 11, y - 18, 22, 21), '#d06a4c', { depth: 2, rim: .9 }); cut(g, rect(x - 12, y - 20, 24, 5, 4), '#dc8465', chip); } }] }),
  rug: () => ({ w: 2, d: 2, flat: true, parts: [{ b: [.1, .1, 0, 1.9, 1.9, .03], c: '#3f7378', top: (g, W, H) => { cut(g, round(4, 4, W - 8, H - 8, 9), '#e8d3a6', flat); cut(g, round(9, 9, W - 18, H - 18, 8), '#4f8f8c', flat); for (let j = 0; j < 4; j++) { let d = `M12 ${20 + j * 11}`; for (let i = 0; i < 4; i++) d += 'q6 -9 12 0'; line(g, d, j % 2 ? '#e6bf62' : '#f3e4c4', 2.200, .9); } } }] }),
  plot: ({ stage = 0, wet }) => ({ w: 1, d: 1, pad: 12, parts: [{ b: [.05, .05, 0, .95, .95, .16], c: '#a8714c', top0: wet ? '#5a3f38' : '#8a634c', top: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 6), wet ? '#4f3731' : '#83604b', flat); for (let i = 1; i < 4; i++) line(g, `M5 ${i * H / 4}H${W - 5}`, '#2f2430', 1.600, .4); } }, ...(stage ? [[.28, .28], [.72, .28], [.28, .72], [.72, .72]].map(([a, b], i) => ({ b: [a - .14, b - .14, .16, a + .14, b + .14, .3 + stage * .1], free: (g, P) => { const [x, y] = P(a, b, .16), l = [0, 7, 12, 15][stage]; if (stage === 3) { cut(g, oval(x, y - 4, 6.500, 6), i % 2 ? '#d9793d' : '#cf5b4a', chip); } for (const t of [-.7, 0, .7]) leafCut(g, x, y - (stage === 3 ? 7 : 0), l, t, t ? '#5aa27c' : '#7cc09a'); } })) : [])] }),
  bench: () => ({ w: 2, d: 1, shade: .6, parts: [...legs(2, .9, .34, '#6f4a3a', .1, .14), { b: [.08, .3, .34, 1.92, .84, .41], c: '#c58b5b', top: (g, W, H) => line(g, `M0 ${H / 3}H${W}M0 ${H * .66}H${W}`, '#7a4b30', 1.400, .7) }, { b: [.08, .14, .41, 1.92, .24, .78], c: '#b0754a', front: (g, W, H) => line(g, `M0 ${H / 2}H${W}`, '#7a4b30', 1.600, .7) }] }),
  tree: () => ({ w: 1, d: 1, pad: 34, shade: 1.3, parts: [{ b: [.3, .3, 0, .7, .7, 2.6], free: (g, P) => { const [x, y] = P(.5, .5, 0); cut(g, path(`M${x - 7} ${y}q4 -20 1 -44h12q-3 24 2 44z`, x - 8, y - 44, 18, 44), '#8d5a3b', { depth: 2 }); leafBlob(g, x + 14, y - 52, 24, '#356e5c', 3); leafBlob(g, x - 18, y - 56, 25, '#3f7f66', 5); leafBlob(g, x + 2, y - 78, 28, '#5a9a76', 7); leafBlob(g, x - 6, y - 90, 16, '#82b98c', 9); for (const [a, b] of [[-20, -50], [14, -58], [2, -74], [-8, -92], [20, -44]]) { cut(g, oval(x + a, y + b, 3.600), '#e07a4c', chip); } } }] }),
  bush: () => ({ w: 1, d: 1, pad: 12, parts: [{ b: [.15, .15, 0, .85, .85, .65], free: (g, P) => { const [x, y] = P(.5, .5, 0); leafBlob(g, x - 9, y - 8, 14, '#3f7f66', 4); leafBlob(g, x + 10, y - 7, 13, '#356e5c', 6); leafBlob(g, x, y - 16, 14, '#5a9a76', 8); for (const [a, b, c] of [[-10, -12, '#f0b8a8'], [9, -10, '#f3d793'], [1, -21, '#f0b8a8'], [-2, -8, '#fff3d1']]) { for (let i = 0; i < 5; i++) dot(g, x + a + Math.cos(i * 1.257) * 2.600, y + b + Math.sin(i * 1.257) * 2.400, 1.900, c); dot(g, x + a, y + b, 1.400, '#c4644a'); } } }] }),
  crib: ({ baby = false, crying = false } = {}) => {
    const parts = [
      ...posts(1, 1, .86, WOOD, .08, .06),
      { b: [.08, .08, .18, .92, .92, .34], c: WOOD },
      { b: [.12, .12, .34, .88, .88, .44], c: CREAM },
      { b: [.12, .42, .44, .88, .88, .52], c: '#f2c3a7', top: (g, W) => { cut(g, rect(0, 0, W, 6, 3), '#f7e5b4', flat); for (let i = 0; i < 3; i++) dot(g, 7 + i * 10, 14, 1.8, '#fff8ee', .9); } },
      { b: [.08, .86, .34, .92, .94, .82], c: '#c99364', front: (g, W, H) => { cut(g, rect(2, 3, W - 4, H - 6, 2), '#fdf4e1', { depth: 0, rim: 0 }); for (let x = 5; x < W - 4; x += 6) line(g, `M${x} 2V${H - 2}`, WOOD, 2.2, .95); } },
      { b: [.46, .08, .82, .54, .52, 1.24], free: (g, P) => { const [bx, by] = P(.5, .14, .82), [tx, ty] = P(.5, .42, 1.22); line(g, `M${bx} ${by}Q${bx} ${ty} ${tx} ${ty}`, '#8d5a3b', 1.6, .85); line(g, `M${tx} ${ty}V${ty + 9}`, '#fff8ee', 1, .8); cut(g, oval(tx, ty + 11, 4.5, 4.2), '#e6bf62', chip); } },
    ];
    if (baby) {
      parts.push({ b: [.3, .18, .44, .7, .48, .66], free: (g, P) => {
        const [x, y] = P(.5, .34, .52);
        cut(g, oval(x, y - 4, 8.5, 8), '#f3cfae', { depth: 1.4, rim: .85 });
        line(g, `M${x - 2} ${y - 12}q3 -4 5 0`, '#6b4331', 1.6);
        dot(g, x - 4.5, y - 2, 1.8, '#dd6f63', .45); dot(g, x + 4.5, y - 2, 1.8, '#dd6f63', .45);
        if (crying) {
          line(g, `M${x - 4.5} ${y - 5}l2.5 1.5l-2.5 1.5M${x + 4.5} ${y - 5}l-2.5 1.5l2.5 1.5`, INKY, 1.3);
          cut(g, oval(x, y - 1, 2.8, 2.3), '#c44638', flat);
          dot(g, x - 7, y - 3, 1.8, '#79b8d1'); dot(g, x + 7.5, y - 2.5, 1.8, '#79b8d1');
          line(g, `M${x - 13} ${y - 13}q-3 4 0 8M${x + 13} ${y - 13}q3 4 0 8`, '#e88236', 1.7, .9);
        } else {
          line(g, `M${x - 4} ${y - 4.5}q1.6 1.5 3.2 0M${x + 1} ${y - 4.5}q1.6 1.5 3.2 0`, INKY, 1.2);
          line(g, `M${x - 1.5} ${y - 1.5}q1.5 1.5 3 0`, '#7c3f3a', 1.1);
        }
      } });
    }
    return { w: 1, d: 1, shade: .65, pad: crying ? 22 : 16, parts };
  },
  // ---- v0.6.0 Classic Base Game Extended Catalog ----
  bed_iron: ({ sleeper }) => ({ w: 1, d: 2, parts: [
    ...posts(1, 2, .72, '#5e6678', .06, .06),
    { b: [.08, .08, .12, .92, 1.92, .32], c: '#7c8599' },
    { b: [.1, .12, .32, .9, 1.88, .42], c: CREAM },
    { b: [.18, .18, .42, .82, .52, .5], c: '#fff8ec' },
    { b: [.1, .68, .42, .9, 1.9, sleeper ? .58 : .47], c: '#7fa68a' },
    ...sleepers('bed_iron', sleeper),
  ] }),
  bed_double_basic: ({ sleeper }) => ({ w: 2, d: 2, parts: [
    { b: [.06, .04, 0, 1.94, .14, .74], c: WOOD },
    { b: [.08, .14, .06, 1.92, 1.92, .3], c: WOOD },
    { b: [.1, .16, .3, 1.9, 1.9, .42], c: CREAM },
    { b: [.18, .2, .42, .92, .54, .52], c: '#fbf3e2' },
    { b: [1.08, .2, .42, 1.82, .54, .52], c: '#fbf3e2' },
    { b: [.08, .7, .42, 1.92, 1.93, sleeper ? .6 : .48], c: '#c47b59', top: (g, W) => cut(g, rect(0, 0, W, 8, 3), '#e8c98f', flat) },
    ...sleepers('bed_double_basic', sleeper),
  ] }),
  bed_double_mod: ({ sleeper }) => ({ w: 2, d: 2, parts: [
    { b: [.05, .04, 0, 1.95, .16, .82], c: '#48596e', front: (g, W, H) => cut(g, round(4, 4, W - 8, H - 8, 5), '#687f96', flat) },
    { b: [.06, .16, .08, 1.94, 1.94, .32], c: '#48596e' },
    { b: [.1, .18, .32, 1.9, 1.9, .45], c: '#fff8ec' },
    { b: [.16, .2, .45, .94, .54, .55], c: '#f2e4c8' },
    { b: [1.06, .2, .45, 1.84, .54, .55], c: '#f2e4c8' },
    { b: [.08, .66, .45, 1.92, 1.94, sleeper ? .62 : .52], c: '#4d8a84', top: (g, W) => cut(g, rect(0, 0, W, 9, 3), '#e6bf62', flat) },
    ...sleepers('bed_double_mod', sleeper),
  ] }),
  bed_double_deluxe: ({ sleeper }) => ({ w: 2, d: 2, pad: 14, parts: [
    ...posts(2, 2, 1.12, WALNUT, .09, .05),
    { b: [.08, .05, .1, 1.92, .15, .96], c: WALNUT, front: (g, W, H) => { cut(g, round(4, 4, W - 8, H - 10, 8), '#435d82', flat); line(g, `M6 ${H * .4}Q${W / 2} 6 ${W - 6} ${H * .4}`, BRASS, 1.6, .95); } },
    { b: [.08, .15, .08, 1.92, 1.92, .34], c: WALNUT },
    { b: [.1, .16, .34, 1.9, 1.9, .48], c: '#fbf3e2' },
    { b: [.16, .2, .48, .92, .56, .58], c: '#fff8ec' },
    { b: [1.08, .2, .48, 1.84, .56, .58], c: '#fff8ec' },
    { b: [.08, .64, .48, 1.92, 1.94, sleeper ? .66 : .56], c: '#385175', top: (g, W) => { cut(g, rect(0, 0, W, 10, 4), '#f0d28b', flat); line(g, `M0 10H${W}`, BRASS, 1.6, .95); } },
    ...sleepers('bed_double_deluxe', sleeper),
  ] }),
  chair_dining: () => ({ w: 1, d: 1, shade: .6, parts: [
    ...legs(1, 1, .38, WALNUT, .09, .18),
    { b: [.16, .16, .38, .84, .84, .46], c: '#c4644a' },
    { b: [.18, .16, .46, .82, .26, .9], c: WALNUT, front: (g, W, H) => cut(g, round(3, 3, W - 6, H - 6, 4), '#dc8465', flat) },
  ] }),
  sofa_3: () => ({ w: 3, d: 1, parts: [
    { b: [.05, .08, .05, 2.95, .92, .3], c: '#547394' },
    { b: [.05, .05, .1, 2.95, .28, .82], c: '#6585a8', front: (g, W) => { for (let i = 1; i < 9; i++) dot(g, i * W / 9, 9, 1.5, '#3b536e', .8); } },
    { b: [.05, .28, .1, .25, .94, .54], c: '#6585a8' },
    { b: [2.75, .28, .1, 2.95, .94, .54], c: '#6585a8' },
    { b: [.25, .28, .3, 1.08, .9, .42], c: '#86a6c7' },
    { b: [1.08, .28, .3, 1.92, .9, .42], c: '#86a6c7' },
    { b: [1.92, .28, .3, 2.75, .9, .42], c: '#86a6c7' },
    { b: [.34, .28, .42, .64, .4, .66], c: '#e6bf62' },
    { b: [2.36, .28, .42, 2.66, .4, .66], c: '#dc8465' },
  ] }),
  counter_marble: () => ({ w: 1, d: 1, parts: [
    { b: [.06, .06, 0, .94, .9, .72], c: '#e8e2d5', front: (g, W, H) => { cut(g, rect(3, 5, W / 2 - 4, H - 8, 3), '#f6f1e6', flat); cut(g, rect(W / 2 + 1, 5, W / 2 - 4, H - 8, 3), '#f6f1e6', flat); dot(g, W / 2 - 4, 14, 1.6, BRASS); dot(g, W / 2 + 4, 14, 1.6, BRASS); } },
    { b: [.02, .02, .72, .98, .96, .8], c: '#dce4e6', top: (g, W, H) => line(g, `M4 8Q${W / 2} 14 ${W - 4} 6M6 ${H - 8}Q${W / 2} ${H - 14} ${W - 6} ${H - 6}`, '#a8b8bc', 1.1, .6) },
  ] }),
  table_family: () => ({ w: 2, d: 1, shade: .7, parts: [
    ...legs(2, 1, .52, '#8d5a3b'),
    { b: [.04, .04, .52, 1.96, .96, .6], c: '#c58b5b', top: (g, W, H) => cut(g, rect(14, 0, W - 28, H, 6), '#f0dfbd', flat) },
  ] }),
  table_deluxe: () => ({ w: 2, d: 1, shade: .7, parts: [
    ...legs(2, 1, .54, WALNUT),
    { b: [.03, .03, .54, 1.97, .97, .62], c: WALNUT, top: (g, W, H) => { cut(g, round(5, 4, W - 10, H - 8, 5), '#8c5a40', flat); line(g, `M6 6H${W - 6}M6 ${H - 6}H${W - 6}`, BRASS, 1.4, .85); } },
  ] }),
  end_table: () => ({ w: 1, d: 1, shade: .55, parts: [
    ...legs(1, 1, .44, '#8d5a3b', .08, .18),
    { b: [.14, .14, .32, .86, .86, .48], c: WOOD, front: (g, W, H) => dot(g, W / 2, H / 2, 1.7, BRASS) },
    { b: [.1, .1, .48, .9, .9, .54], c: '#c58b5b' },
  ] }),
  coffee_table: () => ({ w: 2, d: 1, shade: .5, parts: [
    ...legs(2, 1, .32, '#8d5a3b', .08, .16),
    { b: [.08, .1, .32, 1.92, .9, .4], c: '#c58b5b', top: (g, W, H) => cut(g, round(6, 5, W - 12, H - 10, 4), '#d8a675', flat) },
  ] }),
  desk: () => ({ w: 1, d: 1, shade: .65, parts: [
    { b: [.06, .08, 0, .28, .9, .56], c: WOOD, front: (g, W, H) => { dot(g, W / 2, H * .3, 1.5, BRASS); dot(g, W / 2, H * .7, 1.5, BRASS); } },
    { b: [.84, .08, 0, .94, .9, .56], c: WOOD },
    { b: [.03, .04, .56, .97, .94, .63], c: '#c58b5b' },
  ] }),
  fridge_deluxe: () => ({ w: 1, d: 1, parts: [
    { b: [.08, .08, 0, .92, .9, 1.68], c: '#b8c4cc', front: (g, W, H) => { cut(g, round(2, 2, W / 2 - 3, H - 4, 3), '#ced8df', flat); cut(g, round(W / 2 + 1, 2, W / 2 - 3, H - 4, 3), '#ced8df', flat); cut(g, round(5, 16, 10, 14, 2), INKY, flat); line(g, `M${W / 2 - 3} 14v24M${W / 2 + 3} 14v24`, '#5b6770', 2); } },
  ] }),
  microwave: () => ({ w: 1, d: 1, shade: .35, parts: [
    { b: [.18, .2, 0, .82, .76, .42], c: '#ece5d6', front: (g, W, H) => { cut(g, round(3, 3, W * .62, H - 6, 3), INKY, flat); dot(g, W * .82, H * .35, 2, '#c4644a'); dot(g, W * .82, H * .68, 2, '#5aa27c'); } },
  ] }),
  food_processor: () => ({ w: 1, d: 1, shade: .25, parts: [
    { b: [.28, .28, 0, .72, .72, .18], c: '#f0e8d8' },
    { b: [.34, .34, .18, .66, .66, .42], c: '#c7dfe3', front: (g, W, H) => line(g, `M4 ${H * .5}H${W - 4}`, '#7ea3ab', 1.4, .8) },
  ] }),
  coffee_maker: () => ({ w: 1, d: 1, shade: .25, parts: [
    { b: [.3, .28, 0, .7, .72, .4], c: '#484056', front: (g, W, H) => { cut(g, round(4, H * .35, W - 8, H * .55, 3), '#6e4532', flat); dot(g, W / 2, 4, 1.8, '#e84c3d'); } },
  ] }),
  espresso: () => ({ w: 1, d: 1, shade: .3, parts: [
    { b: [.22, .24, 0, .78, .76, .46], c: '#b84f36', front: (g, W, H) => { cut(g, round(4, H * .4, W - 8, H * .5, 3), '#3a3350', flat); dot(g, W * .35, 5, 2, BRASS); dot(g, W * .65, 5, 2, BRASS); } },
  ] }),
  pet_shop_cafe: () => ({ w: 1, d: 1, shade: .6, parts: [
    { b: [.06, .08, 0, .94, .9, .74], c: '#e8d7ba', top0: '#c79263' },
    { b: [.18, .22, .74, .82, .78, 1.15], c: '#b84f36', front: (g, W, H) => { cut(g, round(4, H * .36, W - 8, H * .5, 3), '#3a3350', flat); dot(g, W * .34, 5, 2, BRASS); dot(g, W * .66, 5, 2, BRASS); } },
  ] }),
  dishwasher: () => ({ w: 1, d: 1, parts: [
    { b: [.06, .06, 0, .94, .9, .78], c: '#d8e0e2', front: (g, W, H) => { cut(g, rect(3, 3, W - 6, 9, 2), '#48596e', flat); dot(g, W - 7, 7.5, 1.8, '#5aa27c'); line(g, `M6 16H${W - 6}`, '#8d99a6', 2); } },
  ] }),
  trash_bin: () => ({ w: 1, d: 1, shade: .35, parts: [
    { b: [.26, .26, 0, .74, .74, .5], c: '#7a8794', front: (g, W, H) => { for (let i = 1; i < 4; i++) line(g, `M${i * W / 4} 4V${H - 3}`, '#5a6470', 1.2, .7); } },
    { b: [.24, .24, .5, .76, .76, .56], c: '#5a6470' },
  ] }),
  compactor: () => ({ w: 1, d: 1, parts: [
    { b: [.12, .12, 0, .88, .86, .76], c: '#9ba8b0', front: (g, W, H) => { cut(g, round(4, 10, W - 8, H - 14, 3), '#b9c4cc', flat); line(g, `M6 14H${W - 6}`, INKY, 2); dot(g, W - 7, 5, 1.8, '#d9793d'); } },
  ] }),
  bbq: () => ({ w: 1, d: 1, shade: .55, parts: [
    ...legs(1, 1, .56, '#3a3350', .07, .2),
    { b: [.14, .14, .56, .86, .86, .82], c: '#c84232', top: (g, W, H) => { cut(g, oval(W / 2, H / 2, W * .4, H * .4), '#2d2838', flat); for (let i = 1; i < 5; i++) line(g, `M5 ${i * H / 5}H${W - 5}`, '#8d99a6', 1.1, .8); } },
  ] }),
  kitchen_sink: () => ({ w: 1, d: 1, parts: [
    { b: [.06, .06, 0, .94, .9, .72], c: '#c99058', front: (g, W, H) => { cut(g, rect(3, 5, W / 2 - 4, H - 8, 3), '#dba970', flat); cut(g, rect(W / 2 + 1, 5, W / 2 - 4, H - 8, 3), '#dba970', flat); } },
    { b: [.03, .03, .72, .97, .94, .8], c: '#e8e2d5', top: (g, W, H) => cut(g, round(5, 5, W - 10, H - 10, 4), '#a5c2c9', flat) },
    { b: [.46, .1, .8, .54, .22, 1.0], c: '#9ba8b0' },
  ] }),
  bathtub: () => ({ w: 2, d: 1, parts: [
    { b: [.06, .06, .06, 1.94, .94, .66], c: '#f3ead8', top: (g, W, H) => cut(g, round(6, 5, W - 12, H - 10, 10), '#a8d3d8', flat) },
    { b: [.12, .42, .66, .24, .58, .82], c: '#9ba8b0' },
  ] }),
  bathtub_deluxe: () => ({ w: 2, d: 1, parts: [
    ...legs(2, 1, .12, BRASS, .1, .14),
    { b: [.05, .05, .12, 1.95, .95, .7], c: '#fff8ec', top: (g, W, H) => { cut(g, round(6, 5, W - 12, H - 10, 11), '#7ec4cf', flat); line(g, `M4 4H${W - 4}`, BRASS, 1.5, .9); } },
    { b: [.1, .42, .7, .22, .58, .88], c: BRASS },
  ] }),
  tv_small: () => ({ w: 1, d: 1, shade: .35, parts: [
    { b: [.18, .2, 0, .82, .76, .48], c: '#5c5268', front: (g, W, H) => { cut(g, round(3, 3, W * .68, H - 6, 3), '#8ea8a6', flat); dot(g, W * .84, H * .35, 2, BRASS); dot(g, W * .84, H * .65, 2, '#d9793d'); } },
  ] }),
  tv_home: () => ({ w: 2, d: 1, parts: [
    { b: [.08, .12, 0, 1.92, .88, .44], c: WALNUT },
    { b: [.1, .2, .44, 1.9, .42, 1.36], c: '#2e2a3f', front: (g, W, H) => { cut(g, round(4, 4, W - 8, H - 8, 4), '#6999b5', flat); halo(g, W / 2, H / 2, 16, '255,240,180', .5); } },
  ] }),
  stereo: () => ({ w: 1, d: 1, parts: [
    { b: [.12, .14, 0, .88, .82, 1.18], c: '#3a3350', front: (g, W, H) => { cut(g, oval(W / 2, H * .34, 8, 8), '#5a526e', flat); cut(g, oval(W / 2, H * .72, 10, 10), '#5a526e', flat); dot(g, W / 2, H * .72, 3.5, BRASS); } },
  ] }),
  computer_pro: () => ({ w: 1, d: 1, shade: .35, parts: [
    { b: [.18, .22, 0, .82, .78, .14], c: '#48596e' },
    { b: [.22, .22, .14, .78, .42, .68], c: '#2e2a3f', front: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 3), '#70b8c9', flat); line(g, `M5 9H${W - 5}M5 14H${W - 9}`, '#fff8ee', 1.4, .8); } },
  ] }),
  phone: () => ({ w: 1, d: 1, shade: .2, parts: [
    { b: [.3, .3, 0, .7, .7, .24], c: '#c84232', front: (g, W, H) => cut(g, oval(W / 2, H / 2, 4, 4), '#fff8ec', flat) },
    { b: [.22, .36, .24, .78, .64, .34], c: '#a83326' },
  ] }),
  pinball: () => ({ w: 1, d: 2, parts: [
    ...legs(1, 2, .52, '#5c6678', .08, .1),
    { b: [.08, .08, .52, .92, 1.9, .86], c: '#d9793d', top: (g, W, H) => { cut(g, round(3, 3, W - 6, H - 6, 4), '#385175', flat); dot(g, W * .35, H * .35, 3, '#f6c95f'); dot(g, W * .65, H * .5, 3, '#e84c3d'); dot(g, W * .45, H * .7, 3, '#5aa27c'); } },
    { b: [.06, .06, .86, .94, .28, 1.38], c: '#c84232', front: (g, W, H) => cut(g, round(3, 3, W - 6, H - 6, 3), '#f6c95f', flat) },
  ] }),
  lamp_table: () => ({ w: 1, d: 1, shade: .2, pad: 10, parts: [
    { b: [.36, .36, 0, .64, .64, .22], c: '#5d7fa3' },
    { b: [.26, .26, .22, .74, .74, .5], c: '#f6dfa6' },
  ] }),
  lamp_deluxe: () => ({ w: 1, d: 1, shade: .4, pad: 12, parts: [
    { b: [.32, .32, 0, .68, .68, .08], c: BRASS },
    { b: [.46, .46, .08, .54, .54, .92], c: BRASS },
    { b: [.24, .24, .92, .76, .76, 1.36], c: '#fce8b8' },
  ] }),
  wall_lamp: () => ({ w: 1, d: 1, shade: .25, pad: 10, parts: [
    { b: [.42, .08, .84, .58, .22, 1.15], c: BRASS },
    { b: [.34, .18, .92, .66, .44, 1.24], c: '#fce8b8' },
  ] }),
  chandelier: () => ({ w: 1, d: 1, shade: .3, pad: 14, parts: [
    { b: [.47, .47, .92, .53, .53, 1.45], c: BRASS },
    { b: [.2, .2, .76, .8, .8, 1.05], c: '#fce8b8', front: (g, W, H) => line(g, `M2 ${H / 2}H${W - 2}`, BRASS, 1.6, .9) },
  ] }),
  garden_lamp: () => ({ w: 1, d: 1, shade: .4, pad: 12, parts: [
    { b: [.38, .38, 0, .62, .62, .12], c: '#3a3350' },
    { b: [.46, .46, .12, .54, .54, 1.0], c: '#3a3350' },
    { b: [.32, .32, 1.0, .68, .68, 1.34], c: '#fbe082' },
  ] }),
  poster: () => ({ w: 1, d: 1, shade: .2, parts: [
    { b: [.18, .08, .52, .82, .16, 1.22], c: '#e6bf62', front: (g, W, H) => { cut(g, rect(2, 2, W - 4, H - 4, 2), '#d9793d', flat); dot(g, W / 2, H / 2, 5, '#fff8ec'); } },
  ] }),
  painting_water: () => ({ w: 1, d: 1, shade: .25, parts: [
    { b: [.14, .08, .52, .86, .18, 1.25], c: WOOD, front: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 2), '#a9cbd0', flat); cut(g, oval(W * .65, 9, 4), '#f6c95f', flat); cut(g, rect(3, H - 10, W - 6, 7, 2), '#5a8f72', flat); } },
  ] }),
  painting_clown: () => ({ w: 1, d: 1, shade: .28, parts: [
    { b: [.13, .08, .5, .87, .18, 1.3], c: '#7a3f34', front: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 2), '#5c4a72', flat); const x = W / 2, y = H * .5; dot(g, x - 7, y - 2, 4, '#d8663a'); dot(g, x + 7, y - 2, 4, '#d8663a'); cut(g, oval(x, y, 6.5, 7), '#fffaf2', flat); dot(g, x - 2.5, y - 1, 1.1, INKY); dot(g, x + 2.5, y - 1, 1.1, INKY); dot(g, x, y + 1.4, 1.7, '#d9483b'); line(g, `M${x - 2.6} ${y + 5}q2.6 -2.4 5.2 0`, '#8e3832', 1.1); } },
  ] }),
  hourglass: () => ({ w: 1, d: 1, shade: .2, parts: [
    { b: [.36, .36, 0, .64, .64, .06], c: WALNUT },
    { b: [.36, .36, .06, .64, .64, .5], free: (g, P) => { const [x, y] = P(.5, .5, .06); line(g, `M${x - 7} ${y}V${y - 21}M${x + 7} ${y}V${y - 21}`, BRASS, 1.8); cut(g, path(`M${x - 5} ${y - 20}H${x + 5}Q${x + 5} ${y - 13} ${x + 1} ${y - 10}Q${x + 5} ${y - 7} ${x + 5} ${y}H${x - 5}Q${x - 5} ${y - 7} ${x - 1} ${y - 10}Q${x - 5} ${y - 13} ${x - 5} ${y - 20}Z`, x - 5, y - 20, 10, 20), '#cfe6e4', flat); cut(g, path(`M${x - 4} ${y - 1}Q${x} ${y - 8} ${x + 4} ${y - 1}Z`, x - 4, y - 7, 8, 6), '#e6bf62', flat); } },
    { b: [.36, .36, .5, .64, .64, .56], c: WALNUT },
  ] }),
  painting_oil: () => ({ w: 1, d: 1, shade: .3, parts: [
    { b: [.12, .08, .5, .88, .18, 1.3], c: BRASS, front: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 2), '#385175', flat); cut(g, oval(W * .5, H * .45, 7, 9), '#e6bf62', flat); cut(g, oval(W * .5, H * .72, 9, 5), '#c84232', flat); } },
  ] }),
  rug_persian: () => ({ w: 3, d: 2, flat: true, parts: [
    { b: [.08, .08, 0, 2.92, 1.92, .03], c: '#9e382e', top: (g, W, H) => { cut(g, round(5, 5, W - 10, H - 10, 6), '#e6bf62', flat); cut(g, round(10, 10, W - 20, H - 20, 5), '#b84236', flat); cut(g, oval(W / 2, H / 2, W * .24, H * .22), '#385175', flat); } },
  ] }),
  aquarium: () => ({ w: 1, d: 1, shade: .35, parts: [
    { b: [.14, .18, 0, .86, .8, .54], c: '#6cb9cc', front: (g, W, H) => { cut(g, rect(2, 2, W - 4, H - 6, 2), '#8ad0df', flat); dot(g, W * .35, H * .45, 2.6, '#e88236'); dot(g, W * .68, H * .6, 2.2, '#f6c95f'); cut(g, rect(2, H - 6, W - 4, 4, 1), '#d9c298', flat); } },
    { b: [.12, .16, .54, .88, .82, .6], c: '#3a3350' },
  ] }),
  fireplace: () => ({ w: 2, d: 1, pad: 14, parts: [
    { b: [.1, .06, 0, 1.9, .78, 1.38], c: '#b8614b', front: (g, W, H) => { cut(g, round(W * .25, H * .36, W * .5, H * .64, 6), INKY, flat); halo(g, W / 2, H * .75, 14, '255,160,64', .9); cut(g, oval(W / 2, H * .78, 8, 10), '#e88236', flat); } },
    { b: [.04, .04, 1.32, 1.96, .84, 1.44], c: WALNUT },
  ] }),
  clock_antique: () => ({ w: 1, d: 1, parts: [
    { b: [.22, .16, 0, .78, .78, 1.68], c: WALNUT, front: (g, W, H) => { cut(g, oval(W / 2, 14, 7.5, 7.5), '#fff8ec', flat); line(g, `M${W / 2} 14v-4M${W / 2} 14h3.5`, INKY, 1.3); cut(g, round(W * .3, 25, W * .4, H - 30, 3), '#4a3022', flat); dot(g, W / 2, H - 12, 3.2, BRASS); } },
  ] }),
  sculpture: () => ({ w: 1, d: 1, shade: .45, parts: [
    { b: [.24, .24, 0, .76, .76, .58], c: '#d8d2c7' },
    { b: [.28, .28, .58, .72, .72, 1.32], c: '#f2e8d5', front: (g, W, H) => line(g, `M4 ${H - 4}L${W / 2} 4L${W - 4} ${H - 4}Z`, '#a89f91', 1.4, .8) },
  ] }),
  flamingo: ({ down } = {}) => down ? ({ w: 1, d: 1, shade: .3, pad: 14, parts: [
    { b: [.2, .2, 0, .8, .8, .2], free: (g, P) => { const [x, y] = P(.5, .5, 0); line(g, `M${x - 5} ${y - 3}L${x - 24} ${y - 9}M${x - 5} ${y - 1}L${x - 23} ${y - 4}`, '#8d99a6', 1.5); cut(g, oval(x, y - 4, 8, 5.5, .15), '#eb7594', chip); line(g, `M${x + 6} ${y - 4}q10 -4 15 3`, '#eb7594', 3.2); cut(g, oval(x + 21, y - 1, 3.5, 2.8), '#eb7594', chip); dot(g, x + 22, y - 1.5, 1.4, INKY); } },
  ] }) : ({ w: 1, d: 1, shade: .3, pad: 12, parts: [
    { b: [.38, .38, 0, .62, .62, .92], free: (g, P) => { const [x, y] = P(.5, .5, 0); line(g, `M${x - 2} ${y}V${y - 20}M${x + 2} ${y}V${y - 18}`, '#8d99a6', 1.5); cut(g, oval(x, y - 24, 8, 5.5), '#eb7594', chip); line(g, `M${x + 5} ${y - 25}q4 -12 -2 -16`, '#eb7594', 3.2); cut(g, oval(x + 2, y - 41, 3.5, 2.8), '#eb7594', chip); dot(g, x - 1, y - 40, 1.8, INKY); } },
  ] }),
  bookshelf_deluxe: () => ({ w: 1, d: 1, parts: [
    { b: [.08, .08, 0, .92, .78, 1.65], c: WALNUT, front: (g, W, H) => { for (let r = 0; r < 4; r++) { const y = 6 + r * 14; cut(g, rect(4, y, W - 8, 10, 2), '#4a3022', flat); for (let i = 0; i < 5; i++) cut(g, rect(5 + i * 5.2, y + 1, 4.2, 8.5, 1), ['#c84232', '#385175', '#4f9170', '#e6bf62', '#8c5a40'][(r + i) % 5], flat); } } },
  ] }),
  chess: () => ({ w: 1, d: 1, shade: .55, parts: [
    ...legs(1, 1, .56, WALNUT, .09, .16),
    { b: [.1, .1, .56, .9, .9, .64], c: WALNUT, top: (g, W, H) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) cut(g, rect(3 + i * (W - 6) / 4, 3 + j * (H - 6) / 4, (W - 6) / 4, (H - 6) / 4, 1), (i + j) % 2 ? '#3a3350' : '#f6ecd8', flat); } },
  ] }),
  wardrobe_deluxe: () => ({ w: 1, d: 1, parts: [
    { b: [.05, .08, 0, .95, .84, 1.7], c: WALNUT, front: (g, W, H) => { cut(g, round(3, 4, W / 2 - 4, H - 12, 3), '#8c5a40', flat); cut(g, round(W / 2 + 1, 4, W / 2 - 4, H - 12, 3), '#b9d2cb', flat); dot(g, W / 2 - 3, H * .45, 2, BRASS); dot(g, W / 2 + 3, H * .45, 2, BRASS); } },
  ] }),
  pool_table: () => ({ w: 2, d: 3, parts: [
    ...legs(2, 3, .58, WALNUT, .12, .14),
    { b: [.06, .06, .58, 1.94, 2.94, .82], c: WALNUT, top: (g, W, H) => { cut(g, round(6, 6, W - 12, H - 12, 5), '#3c855e', flat); dot(g, W * .5, H * .3, 2.5, '#fff8ec'); dot(g, W * .45, H * .65, 2.5, '#c84232'); dot(g, W * .55, H * .68, 2.5, '#f6c95f'); } },
  ] }),
  basketball: () => ({ w: 1, d: 2, shade: .45, pad: 16, parts: [
    { b: [.44, .12, 0, .56, .24, 2.1], c: '#5c6678' },
    { b: [.18, .16, 1.55, .82, .26, 2.15], c: '#fff8ec', front: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 2), '#e8e2d5', flat); cut(g, rect(W * .32, H * .45, W * .36, H * .35, 1), '#c84232', flat); } },
    { b: [.36, .26, 1.62, .64, .54, 1.7], c: '#d9793d' },
  ] }),
  pool_ladder: () => ({ w: 1, d: 1, shade: .35, pad: 10, parts: [
    { b: [.24, .22, 0, .32, .32, .88], c: '#b8c4cc' },
    { b: [.68, .22, 0, .76, .32, .88], c: '#b8c4cc' },
    { b: [.24, .22, .78, .32, .72, .88], c: '#dce4e8' },
    { b: [.68, .22, .78, .76, .72, .88], c: '#dce4e8' },
    { b: [.3, .22, .22, .7, .32, .28], c: '#f2e4c8' },
    { b: [.3, .22, .48, .7, .32, .54], c: '#f2e4c8' },
  ] }),
  diving_board: () => ({ w: 1, d: 1, shade: .35, pad: 10, parts: [
    { b: [.22, .16, 0, .78, .54, .34], c: '#8d5a3b' },
    { b: [.28, .12, .34, .72, .98, .46], c: '#f6ebd4', top: (g, W, H) => { cut(g, rect(3, 3, W - 6, H - 6, 2), '#5aa2b8', flat); line(g, `M4 ${H - 8}H${W - 4}`, '#fff8ee', 2.2, .9); } },
  ] }),
  stairs_wood: () => {
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const y1 = 2 - i * .25, y0 = y1 - .25, z1 = (i + 1) * (2.19 / 8);
      parts.push({ b: [.1, y0, 0, .9, y1, z1], c: i % 2 ? '#c49264' : '#b88456', top0: '#e8c99e' });
    }
    // Side handrails + newel posts
    parts.push({ b: [.04, 1.88, 0, .12, 1.98, .85], c: '#8d5a3b', top0: '#e8c99e' });
    parts.push({ b: [.88, 1.88, 0, .96, 1.98, .85], c: '#8d5a3b', top0: '#e8c99e' });
    parts.push({ b: [.04, .02, 1.95, .12, .12, 2.75], c: '#8d5a3b', top0: '#e8c99e' });
    parts.push({ b: [.88, .02, 1.95, .96, .12, 2.75], c: '#8d5a3b', top0: '#e8c99e' });
    return { w: 1, d: 2, shade: .42, pad: 16, parts };
  },
  stairs_modern: () => {
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const y1 = 2 - i * .25, y0 = y1 - .25, z1 = (i + 1) * (2.19 / 8), z0 = Math.max(0, z1 - .14);
      parts.push({ b: [.1, y0, z0, .9, y1, z1], c: '#dfc094', top0: '#f8eed9' });
    }
    parts.push({ b: [.04, 1.88, 0, .11, 1.96, .88], c: '#31456a', top0: '#889bb8' });
    parts.push({ b: [.89, 1.88, 0, .96, 1.96, .88], c: '#31456a', top0: '#889bb8' });
    parts.push({ b: [.04, .04, 1.95, .11, .12, 2.78], c: '#31456a', top0: '#889bb8' });
    parts.push({ b: [.89, .04, 1.95, .96, .12, 2.78], c: '#31456a', top0: '#889bb8' });
    return { w: 1, d: 2, shade: .35, pad: 16, parts };
  },
  stairs_runner: () => {
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const y1 = 2 - i * .25, y0 = y1 - .25, z1 = (i + 1) * (2.19 / 8);
      parts.push({ b: [.08, y0, 0, .92, y1, z1], c: WALNUT, top: (g, W, H) => { cut(g, rect(W * .22, 0, W * .56, H, 1), '#b84236', flat); line(g, `M${W * .22} 0V${H}M${W * .78} 0V${H}`, '#e6bf62', 1.4, .9); } });
    }
    parts.push({ b: [.04, 1.86, 0, .13, 1.98, .92], c: WALNUT, top0: BRASS });
    parts.push({ b: [.87, 1.86, 0, .96, 1.98, .92], c: WALNUT, top0: BRASS });
    parts.push({ b: [.04, .02, 1.95, .13, .14, 2.82], c: WALNUT, top0: BRASS });
    parts.push({ b: [.87, .02, 1.95, .96, .14, 2.82], c: WALNUT, top0: BRASS });
    return { w: 1, d: 2, shade: .45, pad: 16, parts };
  },
};
// Reusable paper-cut status overlays (broken / dirty / fire / serving platter) baked into the furniture texture.
export function withStatus(baseModel, { broken = false, dirty = false, fire = false, serving = '', messy = false, burnt = false } = {}) {
  if (!broken && !dirty && !fire && !serving && !messy && !burnt) return baseModel;
  const h = Math.max(...baseModel.parts.map(p => p.b[5])), cx = baseModel.w * .5, cy = baseModel.d * .5;
  const frontTop = [baseModel.w - .05, baseModel.d - .05, h + .01, baseModel.w, baseModel.d, h + .45];
  const extra = [];
  if (serving) extra.push({ b: [cx - .35, cy - .35, Math.min(h, .78), cx + .35, cy + .35, Math.min(h, .78) + .24], free: (g, P) => {
    const [x, y] = P(cx, cy, Math.min(h, .78));
    const spoiled = serving.endsWith('_spoiled');
    if (serving.startsWith('pizza')) {
      cut(g, rect(x - 13, y - 9, 26, 16, 3), spoiled ? '#9b9178' : '#e0c08c', chip);
      cut(g, oval(x, y - 1, 9.5, 5.5), spoiled ? '#7a8a52' : '#f2c85b', flat);
      for (const [dx, dy] of [[-4, -2], [3, -2], [0, 1.5], [-3, 1]]) dot(g, x + dx, y + dy, 1.8, spoiled ? '#4f5c36' : '#c84232');
    } else {
      cut(g, oval(x, y - 1, 13, 7), '#f7f1e3', chip);
      cut(g, oval(x, y - 2, 9.5, 5), spoiled ? '#7a8a52' : '#d9793d', flat);
      dot(g, x - 3, y - 3, 2, spoiled ? '#4f5c36' : '#5aa27c'); dot(g, x + 3, y - 1, 1.8, '#f6e8cc');
    }
  } });
  if (messy) extra.push({ b: [cx - .4, cy - .1, .5, cx + .4, baseModel.d - .1, .74], free: (g, P) => {
    const [x, y] = P(cx, cy + .3, .5);
    cut(g, path(`M${x - 19} ${y + 3}Q${x - 20} ${y - 11} ${x - 7} ${y - 9}Q${x + 1} ${y - 18} ${x + 9} ${y - 8}Q${x + 22} ${y - 7} ${x + 18} ${y + 5}Q${x + 6} ${y + 13} ${x - 4} ${y + 8}Q${x - 14} ${y + 11} ${x - 19} ${y + 3}Z`, x - 20, y - 18, 42, 31), '#d9c7a4', chip);
    line(g, `M${x - 13} ${y + 2}q6 -7 11 -2M${x + 1} ${y + 5}q4 -10 12 -6`, '#a58d68', 1.5, .8);
    cut(g, oval(x + 14, y + 11, 8, 4.5, .4), '#fff3df', chip);
  } });
  if (burnt) extra.push({ b: frontTop, free: (g, P) => {
    const [x, y] = P(cx, cy, h * .6);
    for (const [dx, dy, r] of [[-9, 3, 7], [6, -5, 8], [9, 8, 5]]) { dot(g, x + dx, y + dy, r, '#2a2430', .5, r * .7); dot(g, x + dx, y + dy, r * .55, '#17131e', .5, r * .35); }
  } });
  if (dirty) extra.push({ b: frontTop, free: (g, P) => {
    const [x, y] = P(cx, cy, Math.min(h * .55, .6));
    cut(g, oval(x - 10, y + 6, 9, 4.5, -.2), '#6d624c', { depth: 0, rim: 0, wash: .9 });
    cut(g, oval(x + 9, y + 2, 7, 3.5, .25), '#5a503f', { depth: 0, rim: 0, wash: .9 });
    line(g, `M${x - 8} ${y - 8}q-3 -5 0 -10t0 -10`, '#6a7a42', 1.7, .9);
    line(g, `M${x + 6} ${y - 12}q3 -5 0 -10t0 -9`, '#6a7a42', 1.7, .9);
    dot(g, x - 12, y - 22, 1.9, INKY); dot(g, x + 11, y - 26, 1.8, INKY);
  } });
  if (broken) extra.push({ b: frontTop, free: (g, P) => {
    const [x, y] = P(cx, cy, h * .72);
    cut(g, oval(x - 7, y - 16, 8.5, 6.8), '#78738a', { depth: 1.4, rim: .7 });
    cut(g, oval(x + 5, y - 24, 7, 5.5), '#9a94ab', { depth: 1.2, rim: .7 });
    cut(g, cutPoly([[x - 3, y - 13], [x + 6, y - 6], [x + 1, y - 5], [x + 8, y + 3], [x - 2, y - 3], [x + 2, y - 4]], 11, .2, 4), '#f6c95f', { depth: 1.3, rim: .95 });
    const [bx, by] = P(cx + .12, baseModel.d - .06, .04);
    cut(g, oval(bx, by + 4, 11, 5), '#79a8b8', { depth: 0, rim: .6 }); dot(g, bx - 7, by + 6, 2, '#5a526e');
  } });
  if (fire) extra.push({ b: frontTop, free: (g, P) => {
    const [x, y] = P(cx, cy, h * .92);
    halo(g, x, y - 12, 28, '255,148,64', .88);
    cut(g, path(`M${x - 14} ${y + 3}Q${x - 17} ${y - 16} ${x - 2} ${y - 34}Q${x + 15} ${y - 16} ${x + 14} ${y + 3}Q${x} ${y + 8} ${x - 14} ${y + 3}Z`, x - 17, y - 34, 34, 42), '#c84232', chip);
    cut(g, path(`M${x - 9.5} ${y + 3}Q${x - 10.5} ${y - 11} ${x} ${y - 24}Q${x + 10.5} ${y - 11} ${x + 9.5} ${y + 3}Z`, x - 10.5, y - 24, 21, 27), '#e88236', { depth: 1, rim: .75 });
    cut(g, path(`M${x - 4.8} ${y + 2}Q${x - 5.2} ${y - 6} ${x} ${y - 14}Q${x + 5.2} ${y - 6} ${x + 4.8} ${y + 2}Z`, x - 5.2, y - 14, 10.4, 16), '#fbe082', flat);
  } });
  return { ...baseModel, pad: Math.max(baseModel.pad ?? 10, fire ? 28 : 22), parts: [...baseModel.parts, ...extra] };
}
export const model = (type, state = {}) => withStatus((M[type] || GOAL_MODELS[type] || PET_MODELS[type])(state), state);
export const MODELS = [...Object.keys(M), ...Object.keys(GOAL_MODELS), ...Object.keys(PET_MODELS)];
export { mix };
