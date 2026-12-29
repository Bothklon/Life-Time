// Every piece of furniture as folded paper. Local space: front is y = d. Seen from any of four directions.
import { cut, cutPoly, dot, halo, line, mix, oval, path, rect, rng, round } from '../../core/paper.js';
import { drawHead } from './doll.js';

const WOOD = '#a8714c', WALNUT = '#6f4834', BRASS = '#e6bf62', CREAM = '#f2e4c8', INKY = '#3a3350';
const flat = { depth: 0, rim: .5 }, chip = { depth: 1.2, rim: .8 };
const legs = (w, d, h, c, t = .1, i = .08) => [[i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t]].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));
const posts = (w, d, h, c, t = .09, i = .05) => [[i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t]].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));
const leafBlob = (g, x, y, r, c, seed, n = 9) => { const q = rng(seed), pts = []; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, k = r * (i % 2 ? .82 + q() * .1 : 1 + q() * .14); pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k * .86]); } cut(g, cutPoly(pts, seed, .5, 6), c, { depth: 2.4, rim: .8, seed }); };
const leafCut = (g, x, y, len, ang, c, wide = .32) => { g.save(); g.translate(x, y); g.rotate(ang); cut(g, path(`M0 0Q${len * wide} ${-len * .5} 0 ${-len}Q${-len * wide} ${-len * .5} 0 0Z`, -len * wide, -len, len * wide * 2, len), c, { depth: 1.4, rim: .7 }); line(g, `M0 -2V${-len * .8}`, '#fff8ee', .7, .5); g.restore(); };

const M = {
  bed: ({ sleeper }) => ({ w: 1, d: 2, parts: [
    { b: [.06, .02, 0, .94, .14, .74], c: WOOD, front: (g, W, H) => cut(g, round(4, 4, W - 8, H - 8, 7), '#c08a60', flat) },
    { b: [.08, .14, .06, .92, 1.92, .3], c: WOOD },
    { b: [.1, .15, .3, .9, 1.9, .42], c: CREAM },
    { b: [.2, .2, .42, .8, .56, .5], c: '#fbf3e2' },
    { b: [.08, .72, .42, .92, 1.93, sleeper ? .6 : .47], c: '#5d7fa3', top: (g, W, H) => { cut(g, rect(0, 0, W, 9, 4), '#e8c98f', flat); for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) dot(g, 5 + i * 8 + (j % 2) * 4, 16 + j * 7, 1.6, '#f6e8cc', .85); }, front: (g, W, H) => line(g, `M0 ${H * .6}H${W}`, '#f6e8cc', 1.4, .7) },
    ...(sleeper ? [{ b: [.3, .24, .5, .7, .56, .62], free: (g, P) => { const [x, y] = P(.5, .42, .6); g.save(); g.translate(x, y); g.scale(.86, .86); drawHead(g, sleeper, { asleep: true }); g.restore(); } }] : []),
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
    ...(sleeper ? [{ b: [.3, .24, .56, .7, .56, .68], free: (g, P) => { const [x, y] = P(.5, .42, .66); g.save(); g.translate(x, y); g.scale(.86, .86); drawHead(g, sleeper, { asleep: true }); g.restore(); } }] : []),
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
};
// Reusable paper-cut status overlays (broken / dirty / fire / serving platter) baked into the furniture texture.
export function withStatus(baseModel, { broken = false, dirty = false, fire = false, serving = '' } = {}) {
  if (!broken && !dirty && !fire && !serving) return baseModel;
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
export const model = (type, state = {}) => withStatus(M[type](state), state);
export const MODELS = Object.keys(M);
export { mix };
