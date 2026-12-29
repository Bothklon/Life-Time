// The residents: small jointed paper dolls with layered mix-and-match clothes.
import { bakeCanvas, cut, dot, line, mix, oval, path, round } from '../../core/paper.js';
import P from '../people-data.js';
import { drawPaperCrown, drawPartySwim, drawRoyalTop } from './goal-art.js';

const C = (l, L = P.looks) => ({
  skin: L.skin[l.skin] || L.skin[0],
  hair: L.hairColor[l.hairColor] || L.hairColor[0],
  style: L.hair[l.hair] || L.hair[0],
  hat: L.hat[l.hat] || 'none',
  top: L.top[l.top] || 'tee',
  topColor: L.topColor[l.topColor] || L.topColor[0],
  bottom: L.bottom[l.bottom] || 'pants',
  bottomColor: L.bottomColor[l.bottomColor] || L.bottomColor[0],
  shoes: L.shoes[l.shoes] || 'sneaker',
  shoeColor: L.shoeColor[l.shoeColor] || L.shoeColor[0],
  swimStyle: l.partySwim ? 'party' : (L.swimStyle?.[l.swimStyle] || 'onePiece'),
});

// Comma-delimited so 2-digit indices (10..23) never collide in the texture cache.
export const lookKey = l =>
  Object.keys(P.looks).map(k => l[k] ?? 0).join(',') +
  (l.npcRole ? `|${l.npcRole}` : '') +
  (l.swim ? '|swim' : '') +
  (l.partySwim ? '|ps' : '');

const o = { depth: 1.6, rim: .85 }, f = { depth: 0, rim: .5 }, soft = { depth: .9, rim: .8 };

function drawNpcHeadAccent(g, role, { back = false } = {}) {
  if (!role) return;
  if (role === 'maid') {
    cut(g, path('M-13 -7Q0 -20 13 -7Q6 -11 0 -11Q-6 -11 -13 -7Z', -13, -18, 26, 12), '#fffaf0', o);
    line(g, 'M-10 -9Q0 -15 10 -9', '#d8cdb8', 1, .75);
  } else if (role === 'gardener') {
    cut(g, oval(0, -10.5, 19.5, 5.2, -.05), '#e4c278', o);
    cut(g, path('M-11 -10C-11 -21 11 -21 11 -10Z', -11, -21, 22, 11), '#ebd08d', o);
    cut(g, round(-10.5, -13.2, 21, 3.2, 1.4), '#5d8250', f);
  } else if (role === 'burglar') {
    cut(g, path('M-13.5 -6C-13.5 -21 13.5 -21 13.5 -6Z', -13.5, -21, 27, 15), '#2c2938', o);
    cut(g, round(-14, -9.5, 28, 4.5, 2), '#3c384c', f);
    if (!back) {
      cut(g, path('M-10 0.5Q0 -2 11 0.5L10 6Q5 7.5 1.5 5Q-3 7.5 -9 6Z', -10, -2, 21, 9), '#1f1c2b', { depth: .8, rim: .4 });
      dot(g, -3, 3, 1.3, '#fff8ee'); dot(g, 6, 3, 1.3, '#fff8ee');
    }
  } else if (role === 'police') {
    cut(g, path('M-14 -7L-12 -18Q0 -21 12 -18L14 -7Z', -14, -21, 28, 14), '#2c3d63', o);
    cut(g, round(-13.5, -9, 27, 3, 1.2), '#1c243d', f);
    if (!back) {
      cut(g, path('M-6 -6.5Q6 -8.5 16 -4.5Q8 -1.5 -5 -4.5Z', -6, -8.5, 22, 7), '#161b33', o);
      dot(g, 1.5, -13.5, 2.3, '#e6bf62');
    }
  } else if (role === 'grim') {
    cut(g, path('M-14 6C-16 -20 16 -20 14 6Q0 11 -14 6Z', -16, -20, 32, 30), '#282540', o);
    if (!back) {
      cut(g, oval(0, 1, 9.2, 9.5), '#131120', f);
      dot(g, -3, 1.5, 1.7, '#f6c95f'); dot(g, 3.8, 1.5, 1.7, '#f6c95f');
    }
  } else if (role === 'repo') {
    cut(g, path('M-13 -8Q-12 -20 0 -20Q12 -20 13 -8Z', -13, -20, 26, 12), '#4b4a63', o);
    cut(g, round(-17, -9.5, 34, 3.6, 1.8), '#3a394f', o);
    if (!back) { line(g, 'M-6 1.6H9', '#23202f', 1.4); dot(g, -3, 2, 2.9, '#23202f'); dot(g, 5.5, 2, 2.9, '#23202f'); }
  } else if (role === 'social' || role === 'tutor') {
    if (!back) { line(g, 'M-7 2a3.6 3.6 0 1 0 7.200 0a3.600 3.600 0 1 0 -7.200 0M2 2a3.600 3.600 0 1 0 7.200 0a3.600 3.600 0 1 0 -7.200 0M.2 1.600h1.800', '#4a3022', 1.2); }
    if (role === 'social') { cut(g, oval(-9, -11, 4, 2.6, -.5), '#d9718a', f); cut(g, oval(-3, -13, 4, 2.6, .2), '#d9718a', f); dot(g, -6, -12, 1.5, '#fff3d1'); }
  } else if (role === 'boarding') {
    cut(g, path('M-17 -13L0 -20L17 -13L0 -7Z', -17, -20, 34, 13), '#2c3d63', o);
    line(g, 'M10 -12V-3', '#e6bf62', 1.4); dot(g, 10, -2, 1.8, '#e6bf62');
  } else if (role === 'firefighter') {
    cut(g, path('M-12 -8Q-11 -22 0 -22Q11 -22 12 -8Z', -12, -22, 24, 14), '#c84232', o);
    cut(g, round(-17, -9.5, 34, 4, 2), '#a93327', o);
    if (!back) cut(g, oval(1, -14, 4, 4.6), '#f6c95f', f);
  } else if (role === 'catcher') {
    cut(g, round(-15, -10, 30, 3.4, 1.6), '#4f7a4a', o);
  } else if (role === 'ghost') {
    cut(g, path('M-13 8C-15 -18 15 -18 13 8Q0 12 -13 8Z', -15, -18, 30, 30), '#c9ebe6', o);
    if (!back) {
      dot(g, -3.5, 2, 1.9, '#31456a'); dot(g, 4, 2, 1.9, '#31456a');
      dot(g, -6.5, 5.5, 2.2, '#e8a2a8', .45); dot(g, 7, 5.5, 2.2, '#e8a2a8', .45);
      cut(g, oval(.5, 7, 2.4, 2.8), '#4b6587', f);
    }
  } else if (role === 'clown') {
    cut(g, oval(-12, -2, 5.5, 6.2), '#d8663a', o);
    cut(g, oval(12, -2, 5.5, 6.2), '#d8663a', o);
    cut(g, path('M-5 -11L1 -22L7 -11Z', -5, -22, 12, 12), '#5c72b8', o);
    dot(g, 1, -22, 2.2, '#f6c95f');
    if (!back) {
      cut(g, oval(0, 2, 10.5, 9.8), '#fffaf2', f);
      dot(g, -3.2, 2, 1.5, '#2f2738'); dot(g, 5.2, 2, 1.5, '#2f2738');
      dot(g, 5.8, 5.2, 1.3, '#5ea6c8');
      dot(g, 1.2, 4.6, 2.6, '#d9483b');
      line(g, 'M-2.2 9.4Q1.2 6.8 4.6 9.4', '#8e3832', 1.3);
    }
  }
}

function drawNpcBodyAccent(g, role, { back = false } = {}) {
  if (!role || back) return;
  if (role === 'burglar') {
    for (let y = -17; y < 1; y += 5.5) cut(g, round(-8.5, y, 17, 2.6, .6), '#262333', f);
  } else if (role === 'police') {
    line(g, 'M0 -15V-3', '#1f2842', 2.2, .9);
    dot(g, 4.8, -11.5, 2.1, '#e6bf62');
  } else if (role === 'repairman') {
    cut(g, round(-9.5, -4, 19, 3.6, 1.2), '#6f4834', f);
    cut(g, round(-2.2, -4.2, 4.4, 4, .8), '#e6bf62', f);
  } else if (role === 'maid') {
    cut(g, round(-6, -13, 12, 13, 2), '#fffaf0', f);
    line(g, 'M-6 -12.5H6', '#d8cdb8', 1, .8);
  } else if (role === 'grim') {
    cut(g, path('M-11 -21Q0 -24 11 -21L13 5Q0 8 -13 5Z', -13, -24, 26, 32), '#232036', o);
    cut(g, path('M-6 -19H6L8 4H-8Z', -8, -19, 16, 23), '#35314f', f);
    line(g, 'M10 6L13 -24', '#6f4834', 2.2, .95);
    cut(g, path('M13 -24Q2 -26 -1 -17Q7 -20 13 -19Z', -1, -26, 15, 10), '#cfd6e2', { depth: 1.2, rim: .8 });
  } else if (role === 'repo') {
    cut(g, round(5, -13, 9, 12, 1), '#c58b5b', f); cut(g, round(6, -11.500, 7, 9.500, .6), '#fffaf0', f); line(g, 'M7.500 -9H11.500M7.500 -6.500H11.500M7.500 -4H10', '#c84232', 1);
  } else if (role === 'social' || role === 'tutor' || role === 'boarding') {
    line(g, 'M-5 -19L0 -12L5 -19', '#fffaf0', 1.4); cut(g, round(-3.500, -12, 7, 5, 1), role === 'social' ? '#fff3df' : '#e6bf62', f);
  } else if (role === 'firefighter') {
    cut(g, round(-9.500, -11, 19, 2.600, .6), '#f6e27a', f); cut(g, round(-9.500, -4, 19, 2.600, .6), '#f6e27a', f);
  } else if (role === 'catcher') {
    line(g, 'M11 4V-22', '#8d5a3b', 1.8); cut(g, oval(11, -26, 7, 6), '#e9efe6', f); line(g, 'M6 -28L16 -24M6 -24L16 -28M11 -32V-20', '#8a9a92', .8);
  } else if (role === 'ghost') {
    cut(g, path('M-11 -20Q0 -23 11 -20L13 7Q8 12 4 7Q0 13 -4 7Q-8 12 -13 7Z', -13, -23, 26, 36), '#c9ebe6', o);
  } else if (role === 'clown') {
    cut(g, path('M-10 -20Q-6 -15 -3 -19Q0 -15 3 -19Q6 -15 10 -20L8 -14Q0 -12 -8 -14Z', -10, -20, 20, 8), '#fffaf2', o);
    dot(g, 0, -10.5, 2.2, '#d9483b');
    dot(g, 0, -4.5, 2.2, '#5c72b8');
  }
}

// ---------------- HATS & HEADWEAR (20 styles) ----------------
function drawHat(g, { hat, topColor }, { back, asleep, swim }) {
  if (hat === 'none' || swim) return;
  if (asleep && hat !== 'sleepMask') return;
  const accent = mix(topColor, '#2a2142', .12);
  const dark = mix(topColor, '#161b33', .28);
  const cream = '#f6ebd6';

  if (hat === 'beret') {
    cut(g, oval(-1, -13.5, 13.5, 5.4, -.15), accent, o);
    line(g, 'M-1.5 -18.5L-2.5 -21.5', accent, 2.2);
  } else if (hat === 'cap') {
    cut(g, path('M-13 -6C-13 -19 13 -19 13 -6Z', -13, -19, 26, 13), accent, o);
    if (back) cut(g, round(-5, -8.5, 10, 2.8, 1.2), '#f0dfc0', f);
    else cut(g, path('M-2 -7Q11 -9 18 -4Q12 -1 -1 -5Z', -2, -9, 20, 8), dark, o);
  } else if (hat === 'bow') {
    const x = back ? -7 : 7;
    cut(g, oval(x - 4.2, -13, 4.5, 3.1, -.35), topColor, o);
    cut(g, oval(x + 4.2, -13, 4.5, 3.1, .35), topColor, o);
    cut(g, oval(x, -13, 2.4, 2.2), mix(topColor, '#fff8ee', .25), f);
  } else if (hat === 'flower') {
    const x = back ? -9.5 : 9.5, y = -5;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566;
      dot(g, x + Math.cos(a) * 3.1, y + Math.sin(a) * 3.1, 2.3, '#f8e6b8');
    }
    dot(g, x, y, 2, '#d06a4c');
  } else if (hat === 'glasses' && !back) {
    line(g, 'M-6.4 3a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0M2.6 3a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0M.4 3H2.6', '#33274a', 1.45);
    line(g, 'M-4.6 1.5l1.3 -1M4.4 1.5l1.3 -1', '#fff8ee', .9, .75);
  } else if (hat === 'crown') {
    drawPaperCrown(g);
  } else if (hat === 'beanie') {
    cut(g, path('M-13.5 -6C-14 -22 14 -22 13.5 -6Z', -14, -22, 28, 16), accent, o);
    cut(g, round(-14.2, -10.5, 28.4, 5.2, 2.4), mix(accent, '#fff8ee', .14), o);
    for (let x = -10; x <= 10; x += 4) line(g, `M${x} -10V-5.8`, dark, .9, .45);
    cut(g, oval(0, -21, 3.6, 3.4), cream, soft);
  } else if (hat === 'bucket') {
    cut(g, path('M-11.5 -9L-9.5 -19Q0 -21 9.5 -19L11.5 -9Z', -12, -21, 24, 12), accent, o);
    cut(g, path('M-18 -4.5Q0 -13 18 -4.5Q9 -7.5 0 -7.5Q-9 -7.5 -18 -4.5Z', -18, -13, 36, 9), mix(accent, '#fff8ee', .1), o);
    line(g, 'M-11 -9.5Q0 -11 11 -9.5', dark, 1.3, .65);
  } else if (hat === 'straw') {
    cut(g, oval(0, -9, 20.5, 5.4, -.04), '#e8c982', o);
    cut(g, path('M-11 -9.5C-10.5 -20.5 10.5 -20.5 11 -9.5Z', -11, -21, 22, 12), '#f0d696', o);
    cut(g, round(-11, -12.2, 22, 3.2, 1.4), topColor, f);
    if (back) {
      cut(g, path('M-3 -10L-7 -2L-2 -4Z', -7, -10, 5, 8), topColor, f);
      cut(g, path('M3 -10L7 -2L2 -4Z', 2, -10, 5, 8), topColor, f);
    }
  } else if (hat === 'fedora') {
    cut(g, oval(0, -8.5, 18.5, 4.4, -.06), '#433d54', o);
    cut(g, path('M-11.5 -9L-9.5 -20Q-4 -22 0 -19Q4 -22 9.5 -20L11.5 -9Z', -12, -22, 24, 13), '#524b66', o);
    cut(g, round(-11.2, -12, 22.4, 3, 1.2), topColor, f);
  } else if (hat === 'headband') {
    cut(g, path('M-13.2 -3C-13.5 -17 13.5 -17 13.2 -3C11.5 -12.5 -11.5 -12.5 -13.2 -3Z', -14, -17, 28, 15), topColor, soft);
    cut(g, oval(0, -13.5, 4.6, 2.8), mix(topColor, '#fff8ee', .18), soft);
    line(g, 'M0 -15.8V-11.2', dark, 1.1, .55);
  } else if (hat === 'catEars') {
    line(g, 'M-12 -5C-11 -16 11 -16 12 -5', '#3a3248', 2.2);
    for (const s of [-1, 1]) {
      cut(g, path(`M${s * 4} -12.5L${s * 10.5} -22.5L${s * 13} -10.5Z`, s < 0 ? -13 : 4, -23, 9, 13), '#3a3248', o);
      if (!back) cut(g, path(`M${s * 6.2} -12.5L${s * 10} -19L${s * 11.4} -11.5Z`, s < 0 ? -12 : 6, -19, 6, 8), '#e898a8', f);
    }
  } else if (hat === 'headphone') {
    line(g, 'M-13.5 1C-14.5 -18.5 14.5 -18.5 13.5 1', '#3b364d', 3.1);
    line(g, 'M-9 -12.5Q0 -15.5 9 -12.5', topColor, 2.2);
    cut(g, round(-16.2, -2.5, 5.2, 9.2, 2.4), topColor, o);
    cut(g, round(11, -2.5, 5.2, 9.2, 2.4), topColor, o);
    cut(g, round(-12.6, -1.5, 2.2, 7.2, 1), '#2a2438', f);
    cut(g, round(10.4, -1.5, 2.2, 7.2, 1), '#2a2438', f);
  } else if (hat === 'sunglasses' && !back) {
    cut(g, round(-7.4, -.2, 7.4, 5.8, 2.2), '#262135', { depth: .8, rim: .5 });
    cut(g, round(2.2, -.2, 7.4, 5.8, 2.2), '#262135', { depth: .8, rim: .5 });
    line(g, 'M0 1.8H2.2M-12 1.2L-7.4 1.8M9.6 1.8L12.5 1.2', '#262135', 1.6);
    line(g, 'M-5.8 1.2L-3.2 4.2M3.8 1.2L6.4 4.2', '#fff8ee', 1.1, .65);
  } else if (hat === 'roundGlasses' && !back) {
    line(g, 'M-7.2 3a3.9 3.9 0 1 0 7.8 0a3.9 3.9 0 1 0 -7.8 0M2 3a3.9 3.9 0 1 0 7.8 0a3.9 3.9 0 1 0 -7.8 0M.6 2.8Q1.3 2 2 2.8', '#cfa144', 1.4);
    line(g, 'M-5.2 1.2l1.4 -1M4.2 1.2l1.4 -1', '#fff8ee', .95, .8);
  } else if (hat === 'bandana') {
    cut(g, path('M-13 -4.5Q0 -9 13 -4.5L13 -9.5Q0 -13.5 -13 -9.5Z', -13, -13.5, 26, 9), topColor, soft);
    for (const x of [-7, 0, 7]) dot(g, x, -8.5, 1.3, '#fff8ee', .85);
    if (back) {
      cut(g, path('M0 -7L-6 2L-2 3Z', -6, -7, 6, 10), topColor, f);
      cut(g, path('M0 -7L6 2L2 3Z', 0, -7, 6, 10), topColor, f);
      cut(g, oval(0, -7.5, 2.8, 2.4), mix(topColor, '#fff8ee', .2), f);
    }
  } else if (hat === 'sleepMask') {
    if (back) {
      line(g, 'M-12.5 -4Q0 -3 12.5 -4', mix(topColor, '#fff8ee', .2), 2.2);
    } else {
      const y = asleep ? 3.2 : -6.2;
      cut(g, path(`M-9.2 ${y - 2.6}Q-4.5 ${y - 4.4} 0 ${y - 1.8}Q4.5 ${y - 4.4} 9.2 ${y - 2.6}Q10 ${y + 2.8} 4.8 ${y + 3.2}Q1.5 ${y + 3.4} 0 ${y + 1.5}Q-1.5 ${y + 3.4} -4.8 ${y + 3.2}Q-10 ${y + 2.8} -9.2 ${y - 2.6}Z`, -10, y - 5, 20, 9), topColor, soft);
      line(g, `M-5.5 ${y + .3}q2 1.8 4 0M2.2 ${y + .3}q2 1.8 4 0`, '#fff8ee', 1.15, .85);
    }
  } else if (hat === 'tiara') {
    if (back) return;
    cut(g, path('M-11 -9L-8 -16L-4 -12L0 -20L4 -12L8 -16L11 -9Q0 -6 -11 -9Z', -11, -20, 22, 13), '#e8c468', o);
    dot(g, 0, -14.5, 2, '#9fd6ee');
    dot(g, -6.5, -12, 1.3, '#fff8ee'); dot(g, 6.5, -12, 1.3, '#fff8ee');
  } else if (hat === 'chefHat') {
    cut(g, round(-11.5, -13.5, 23, 6.5, 1.8), '#f7f1e3', o);
    for (const [x, y, rx, ry] of [[-8, -16, 6.2, 5.8], [8, -16, 6.2, 5.8], [0, -19.5, 7.6, 6.4]]) {
      cut(g, oval(x, y, rx, ry), '#fffaf0', soft);
    }
    line(g, 'M-11 -8.5H11', '#d8cdb8', 1.1, .8);
  }
}

// ---------------- HAIRSTYLES (24 styles, front & back) ----------------
// Head centred on 0,0, about 28 px tall. Looks slightly to the right.
export function drawHead(g, look, { back = false, asleep = false } = {}) {
  const c = C(look), { skin, hair, style, topColor } = c;
  const hi = mix(hair, '#fff8ee', .16), lo = mix(hair, '#161b33', .18);
  const H = (d, x, y, w, h, op = o, col = hair) => cut(g, path(d, x, y, w, h), col, op);

  // Back hair layer
  if (style === 'bob') H('M-15 -2C-16 -18 16 -18 15 -2L15.5 10Q0 15 -15.5 10Z', -16, -15, 32, 28);
  else if (style === 'tail') H('M-9 -8C-24 -10 -23 8 -17 15C-15 8 -13 4 -8 2Z', -23, -10, 15, 25);
  else if (style === 'bun') cut(g, oval(-3, -16, 7, 6.5), hair, o);
  else if (style === 'curly') for (const [x, y, r] of [[-12, 0, 6], [12, 0, 6], [-11, -8, 7], [10, -9, 7], [0, -13, 8]]) cut(g, oval(x, y, r), hair, o);
  else if (style === 'longStraight') H('M-15.5 -4C-16.5 -18 16.5 -18 15.5 -4L16.5 16.5Q8 18.5 0 17.5Q-8 18.5 -16.5 16.5Z', -17, -18, 34, 37);
  else if (style === 'longWave') H('M-15 -4C-16.5 -18 16.5 -18 15 -4Q19 2 15.5 7Q19.5 12 14.5 16.8Q7 19 0 17Q-7 19 -14.5 16.8Q-19.5 12 -15.5 7Q-19 2 -15 -4Z', -19, -18, 38, 37);
  else if (style === 'twinBuns') {
    cut(g, oval(-13.5, -12, 6.4, 6.2), hair, o);
    cut(g, oval(13.5, -12, 6.4, 6.2), hair, o);
    dot(g, -10.5, -8.8, 1.8, topColor); dot(g, 10.5, -8.8, 1.8, topColor);
  } else if (style === 'twinTails') {
    H('M-11 -6C-22 -7 -23 9 -18 16.5C-14.5 11 -13 6 -10 2Z', -23, -7, 13, 24);
    H('M11 -6C22 -7 23 9 18 16.5C14.5 11 13 6 10 2Z', 10, -7, 13, 24);
    dot(g, -13, -5.5, 2.2, topColor); dot(g, 13, -5.5, 2.2, topColor);
  } else if (style === 'sideBraid') {
    H('M-14 -2C-15 -16 15 -16 14 -2L13 11Q0 14 -13 11Z', -15, -16, 30, 29);
    const bx = back ? 8 : -11.5;
    for (let i = 0; i < 4; i++) cut(g, oval(bx + (i % 2 ? 1.1 : -1.1), 4 + i * 3.4, 3.8, 2.7), i % 2 ? hi : hair, soft);
    dot(g, bx, 16.2, 2.2, topColor);
  } else if (style === 'twinBraids') {
    H('M-14 -2C-15 -16 15 -16 14 -2L13 9Q0 12 -13 9Z', -15, -16, 30, 27);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) cut(g, oval(s * (12.8 + (i % 2 ? .9 : -.4)), 4 + i * 3.3, 3.3, 2.5), i % 2 ? hi : hair, soft);
      dot(g, s * 13, 16, 2.1, topColor);
    }
  } else if (style === 'wolfCut') {
    H('M-15 -3C-16 -18 16 -18 15 -3L18 4L14.5 7L17.5 13L11 14L7 17L0 14.5L-7 17L-11 14L-17.5 13L-14.5 7L-18 4Z', -18, -18, 36, 36);
  } else if (style === 'himeCut') {
    H('M-15.5 -4C-16.5 -18 16.5 -18 15.5 -4L16 17Q0 19 -16 17Z', -17, -18, 34, 37);
  } else if (style === 'halfUp') {
    H('M-15 -3C-16 -18 16 -18 15 -3L15.8 16.2Q0 18.5 -15.8 16.2Z', -16, -18, 32, 36);
    cut(g, oval(0, -15.2, 6.2, 4.8), hair, o);
  } else if (style === 'highBun') {
    cut(g, oval(0, -17.5, 7.6, 6.8), hair, o);
    cut(g, round(-5.5, -13, 11, 2.6, 1.3), topColor, f);
  } else if (style === 'afro') {
    for (const [x, y, r] of [[-14, -1, 7.5], [14, -1, 7.5], [-13, -10, 8.2], [13, -10, 8.2], [-6, -16, 8.2], [6, -16, 8.2], [0, -17, 8.8], [-11, 7, 6.2], [11, 7, 6.2]]) {
      cut(g, oval(x, y, r), hair, o);
    }
  } else if (style === 'bowl') {
    H('M-15 -1C-16 -18 16 -18 15 -1L15 5Q0 8 -15 5Z', -16, -18, 32, 26);
  }

  // Ears & head oval
  if (!back) { cut(g, oval(-12, 2, 2.8, 3.4), skin, f); cut(g, oval(12, 2, 2.8, 3.4), skin, f); }
  cut(g, oval(0, 1, 12.5, 12), back ? (style === 'buzz' ? mix(skin, hair, .78) : style === 'undercut' ? mix(skin, hair, .65) : hair) : skin, o);

  if (back) {
    if (style === 'bun') cut(g, oval(0, -13, 7, 6), hi, o);
    if (style === 'highBun') cut(g, oval(0, -17, 7.4, 6.4), hi, o);
    if (style === 'halfUp') {
      cut(g, oval(0, -6.5, 5.4, 3.8), hi, soft);
      cut(g, oval(0, -6.5, 2.5, 1.8), topColor, f);
    }
    if (style === 'undercut') H('M-12.5 -1C-13.5 -16 13.5 -16 12.5 -1Q0 -3 -12.5 -1Z', -14, -16, 28, 16, soft);
    else if (style === 'pompadour') H('M-12 -2C-13 -20 13 -20 12 -2Q0 -5 -12 -2Z', -13, -20, 26, 18, soft);
    else if (style === 'spiky') H('M-13 0L-15 -8L-10 -11L-11 -18L-3 -14L2 -20L6 -13L13 -16L11 -8L15 -4L12 2Q0 -1 -13 0Z', -15, -20, 30, 22, soft);
    else if (style === 'pixie') H('M-13 0C-14 -16 14 -16 13 0L11 8Q0 10 -11 8Z', -14, -16, 28, 26, soft);
    if (style !== 'buzz') line(g, 'M-7 -4Q-5 5 -7 10M0 -7V11M7 -4Q5 5 7 10', '#fff8ee', 1, .2);
    drawHat(g, c, { back, asleep, swim: look.swim });
    drawNpcHeadAccent(g, look.npcRole, { back });
    return;
  }

  // Front hair / bangs
  if (style === 'curly') H('M-13 -1C-13 -17 13 -17 13 -1Q10 -8 5 -6Q1 -4 -2 -6Q-8 -7 -13 -1Z', -15, -15, 30, 19, soft);
  else if (style === 'short') H('M-13 0C-15 -18 15 -18 13 0Q12 -6 9 -7Q0 -3 -6 -8Q-11 -6 -13 0Z', -15, -15, 30, 19, soft);
  else if (style === 'bob') H('M-14 4C-16 -18 16 -18 14 4Q12 -5 10 -5H-9Q-12 -3 -14 4Z', -15, -15, 30, 19, soft);
  else if (style === 'longStraight') H('M-14 5C-15 -18 15 -18 14 5Q11 -3 8 -7Q1 -5 -1 -9Q-7 -4 -11 -2Q-12.5 1 -14 5Z', -15, -18, 30, 23, soft);
  else if (style === 'longWave') {
    H('M-14 6C-15 -18 15 -18 14 6Q11 -1 9 -6Q2 -3 -3 -8Q-8 -4 -11 -1Q-12 2 -14 6Z', -15, -18, 30, 24, soft);
    line(g, 'M-13.5 5Q-15.5 9 -13 13M13.5 5Q15.5 9 13 13', hi, 1.1, .45);
  } else if (style === 'twinBuns' || style === 'twinTails' || style === 'halfUp') {
    H('M-13.5 1C-15 -17 15 -17 13.5 1Q10 -5 6 -6H-6Q-10 -5 -13.5 1Z', -15, -17, 30, 18, soft);
    line(g, 'M-4 -9V-5.5M4 -9V-5.5', lo, .9, .35);
  } else if (style === 'sideBraid' || style === 'twinBraids') {
    H('M-13.5 2C-15 -17 15 -17 13.5 2Q10 -6 2 -8Q-6 -5 -10 -4Q-12 -2 -13.5 2Z', -15, -17, 30, 19, soft);
  } else if (style === 'pixie') {
    H('M-13.2 0C-14 -17 14.5 -17 13.5 -2Q10 -7 4 -5Q-3 -2 -9 -6Q-12 -4 -13.2 0Z', -14, -17, 29, 17, soft);
    H('M-12 -3L-9.5 3L-8 -3Z', -12, -3, 4, 6, f);
  } else if (style === 'wolfCut') {
    H('M-14 4C-15 -18 15 -18 14 4L11 -4L6 -1L2 -6L-3 -1L-8 -5L-11 -1Z', -15, -18, 30, 22, soft);
  } else if (style === 'himeCut') {
    H('M-14.5 1C-16 -18 16 -18 14.5 1V-4.5H-14.5Z', -16, -18, 32, 19, soft);
    cut(g, round(-14.2, -5.5, 4.4, 15.2, 1.2), hair, soft);
    cut(g, round(9.8, -5.5, 4.4, 15.2, 1.2), hair, soft);
  } else if (style === 'highBun') {
    H('M-13 1C-15 -17 15 -17 13 1Q10 -7 3 -9Q-5 -4 -10 -5Q-12 -3 -13 1Z', -15, -17, 30, 18, soft);
    line(g, 'M-11.5 1Q-13 6 -10.5 9M11.5 1Q13 5 11 8', hair, 1.6);
  } else if (style === 'afro') {
    H('M-12.5 -2C-12 -15 12 -15 12.5 -2Q8 -8 4 -6Q0 -9 -4 -6Q-8 -8 -12.5 -2Z', -13, -15, 26, 14, soft);
  } else if (style === 'pompadour') {
    H('M-12.5 -1C-13 -14 -8 -23 3 -22C13 -21 16 -12 13 -1Q10 -8 4 -8Q-5 -8 -12.5 -1Z', -13, -23, 29, 22, o);
    line(g, 'M-6 -15Q2 -19 9 -14', hi, 1.3, .55);
  } else if (style === 'spiky') {
    H('M-13 0L-15 -9L-9 -10L-10 -20L-2 -14L3 -22L7 -13L14 -18L11 -8L16 -6L12 0Q7 -6 1 -5Q-6 -7 -13 0Z', -16, -22, 32, 22, o);
  } else if (style === 'undercut') {
    H('M-12 -3C-11 -18 12 -19 14 -5Q9 -10 1 -7Q-7 -4 -12 -3Z', -12, -19, 26, 16, o);
    line(g, 'M-8 -11Q1 -14 9 -10', hi, 1.2, .45);
  } else if (style === 'curtain') {
    H('M-14 3C-15 -18 15 -18 14 3Q11 -3 7 -5Q3 -7 1 -10Q-1 -7 -5 -5Q-10 -3 -14 3Z', -15, -18, 30, 21, soft);
  } else if (style === 'bowl') {
    H('M-14.5 0C-15.5 -18 15.5 -18 14.5 0Q0 -3.5 -14.5 0Z', -16, -18, 32, 18, soft);
  } else if (style === 'slickBack') {
    H('M-13 -2C-14 -18 14 -18 13 -2Q9 -9 0 -9.5Q-9 -9 -13 -2Z', -14, -18, 28, 16, soft);
    line(g, 'M-7 -12Q0 -14.5 7 -12M-5 -9.5Q0 -11.5 5 -9.5', hi, 1, .5);
  } else if (style === 'buzz') {
    H('M-12.2 -3C-12.5 -14 12.5 -14 12.2 -3Q0 -8.5 -12.2 -3Z', -13, -14, 26, 12, { depth: 0, rim: .5 }, mix(hair, skin, .22));
  } else {
    H('M-13 1C-15 -17 15 -17 13 1Q11 -7 3 -9Q-5 -4 -10 -5Q-12 -3 -13 1Z', -15, -15, 30, 19, soft);
  }

  // Face
  if (asleep) line(g, 'M-5 3q2 2 4 0M4 3q2 2 4 0', '#2f2738', 1.3);
  else {
    dot(g, -3, 3, 1.5, '#2f2738', 1, 1.9); dot(g, 6, 3, 1.5, '#2f2738', 1, 1.9);
    dot(g, -2.5, 2.3, .5, '#ffffff'); dot(g, 6.5, 2.3, .5, '#ffffff');
  }
  dot(g, -6.5, 6.5, 2.6, '#dd6f63', .38); dot(g, 9, 6.5, 2.2, '#dd6f63', .38);
  line(g, 'M.2 7.2q1.7 1.7 3.4 0', '#7c3f3a', 1.2);
  drawHat(g, c, { back, asleep, swim: look.swim });
  drawNpcHeadAccent(g, look.npcRole, { back });
}

const isSkirt = b => b === 'skirt' || b === 'pleatedSkirt' || b === 'longSkirt';

function drawTorsoSkirt(g, bottom, bottomColor, top) {
  const dark = mix(bottomColor, '#161b33', .32);
  if (bottom === 'skirt') {
    cut(g, path('M-8.6 -3.5H8.6L11.8 8.2Q0 10.6 -11.8 8.2Z', -12, -4, 24, 15), bottomColor, o);
    line(g, 'M-4 -2L-5.5 8.5M4 -2L5.5 8.5', dark, .9, .55);
  } else if (bottom === 'pleatedSkirt') {
    cut(g, path('M-8.6 -3.8H8.6L12.4 7.8Q0 10 -12.4 7.8Z', -13, -4, 26, 14), bottomColor, o);
    cut(g, round(-8.8, -4.2, 17.6, 2.4, .8), dark, f);
    for (const [x1, x2] of [[-6, -9], [-3, -4.8], [0, 0], [3, 4.8], [6, 9]]) {
      line(g, `M${x1} -1.8L${x2} 8.4`, dark, 1, .6);
    }
  } else if (bottom === 'longSkirt') {
    cut(g, path('M-8.8 -3.8H8.8L11.6 11.2Q0 13.2 -11.6 11.2Z', -12, -4, 24, 18), bottomColor, o);
    if (top === 'thaiBlouse' || top === 'kimono') {
      line(g, 'M-10.8 9.2Q0 11 10.8 9.2', '#e6bf62', 1.6, .85);
    } else {
      line(g, 'M-3.5 -2L-4.5 11.4M3.5 -2L4.5 11.4', dark, .9, .45);
    }
  }
}

// ---------------- TOPS, DRESSES & SWIMWEAR (24 tops + 6 swim styles) ----------------
const torso = (g, l, back) => {
  const { skin, top, topColor, bottom, bottomColor, swimStyle } = C(l);
  const d = 'M-7 -20Q0 -23 7 -20L9.5 0Q0 3 -9.5 0Z';
  const cream = '#f6ebd6';
  const dark = mix(topColor, '#161b33', .28);
  const light = mix(topColor, '#fff8ee', .28);

  if (l.swim) {
    cut(g, path(d, -10, -22, 20, 24), skin, o);
    if (swimStyle === 'party') {
      drawPartySwim(g);
    } else if (swimStyle === 'bikini') {
      cut(g, path('M-8 -13.5Q-4 -10 0 -13Q4 -10 8 -13.5L8.6 -7.5Q0 -6 -8.6 -7.5Z', -9, -14, 18, 8), topColor, soft);
      line(g, 'M-5 -20V-12.5M5 -20V-12.5', topColor, 1.8);
      cut(g, path('M-9 -3.2H9L9.5 0Q0 3 -9.5 0Z', -10, -4, 20, 7), bottomColor, f);
    } else if (swimStyle === 'rashGuard') {
      cut(g, path(d, -10, -22, 20, 24), topColor, o);
      g.save(); g.clip(new Path2D(d));
      cut(g, path('M-10 -22H-5.5V2H-10Z', -10, -22, 5, 24), bottomColor, f);
      cut(g, path('M10 -22H5.5V2H10Z', 5, -22, 5, 24), bottomColor, f);
      if (!back) line(g, 'M-4 -11Q0 -14 4 -11', '#fff8ee', 1.6, .85);
      g.restore();
    } else if (swimStyle === 'trunks') {
      cut(g, path('M-9.2 -3.8H9.2L9.5 0Q0 3 -9.5 0Z', -10, -4, 20, 7), bottomColor, o);
      line(g, 'M-8.8 -2.8H8.8', '#fff8ee', 1.1, .75);
    } else if (swimStyle === 'vintageStripe') {
      const sd = 'M-8 -14H8L9.5 0Q0 3 -9.5 0Z';
      cut(g, path(sd, -10, -14, 20, 17), topColor, o);
      g.save(); g.clip(new Path2D(sd));
      for (let y = -11; y < 2; y += 4.5) cut(g, round(-10, y, 20, 2, .4), cream, f);
      g.restore();
      line(g, 'M-5 -20V-13M5 -20V-13', topColor, 2.2);
    } else {
      cut(g, path('M-8 -13H8L9.5 0Q0 3 -9.5 0Z', -10, -13, 20, 16), topColor, o);
      line(g, 'M-5 -20V-12M5 -20V-12', topColor, 2.2);
      line(g, 'M-8 -12.5H8', '#fff8ee', 1.1, .8);
    }
    return;
  }

  if (top === 'royal') {
    drawRoyalTop(g, back);
    drawTorsoSkirt(g, bottom, bottomColor, top);
    drawNpcBodyAccent(g, l.npcRole, { back });
    return;
  }

  if (top === 'sundress' || top === 'cropTank' || top === 'gown') {
    cut(g, path(d, -10, -22, 20, 24), skin, o);
    if (top === 'sundress') {
      const sd = 'M-7.8 -15.5Q0 -13.5 7.8 -15.5L9.5 0Q0 3 -9.5 0Z';
      cut(g, path(sd, -10, -16, 20, 19), topColor, o);
      g.save(); g.clip(new Path2D(sd));
      for (const [x, y] of [[-4, -10], [3, -11], [0, -6], [-5, -3], [5, -4]]) dot(g, x, y, 1.35, cream, .85);
      g.restore();
      line(g, 'M-5.2 -20.5V-14.5M5.2 -20.5V-14.5', topColor, 1.9);
      if (!isSkirt(bottom)) {
        cut(g, path('M-8.6 -2.5H8.6L11.5 7.2Q0 9.5 -11.5 7.2Z', -12, -3, 24, 13), topColor, o);
        line(g, 'M-10.5 5.6Q0 7.8 10.5 5.6', cream, 1.1, .7);
      }
    } else if (top === 'cropTank') {
      const td = 'M-7.2 -19Q0 -16 7.2 -19L8.8 -2.8Q0 -1.2 -8.8 -2.8Z';
      cut(g, path(td, -9, -19, 18, 18), topColor, o);
      g.save(); g.clip(new Path2D(td));
      cut(g, round(-9, -6, 18, 2.2, .4), cream, f);
      if (!back) line(g, 'M-3.5 -12H3.5', cream, 1.5, .85);
      g.restore();
    } else if (top === 'gown') {
      const gd = 'M-8.2 -16.5Q0 -13.5 8.2 -16.5L9.5 0Q0 3 -9.5 0Z';
      cut(g, path(gd, -10, -17, 20, 20), topColor, o);
      cut(g, round(-9, -4.5, 18, 3.2, 1), '#e6bf62', f);
      if (!back) {
        line(g, 'M-7.5 -15.8Q0 -12.8 7.5 -15.8', '#fff8ee', 1.2, .8);
        dot(g, 0, -2.9, 1.7, '#fff3c4');
      } else {
        cut(g, oval(-3.4, -2.8, 3.2, 2.1, -.3), '#e6bf62', f);
        cut(g, oval(3.4, -2.8, 3.2, 2.1, .3), '#e6bf62', f);
      }
      if (!isSkirt(bottom)) {
        cut(g, path('M-8.8 -2.2H8.8L12.6 10.2Q0 12.2 -12.6 10.2Z', -13, -2, 26, 14), topColor, o);
        line(g, 'M-4 -1L-5.5 10.2M4 -1L5.5 10.2', dark, .9, .45);
      }
    }
    drawTorsoSkirt(g, bottom, bottomColor, top);
    drawNpcBodyAccent(g, l.npcRole, { back });
    return;
  }

  const base =
    top === 'apron' || top === 'overall' || top === 'vest' ? '#f0dfc0' :
    (top === 'cardigan' || top === 'denimJacket') && !back ? cream :
    (top === 'blazer' || top === 'tuxedo') && !back ? '#fffaf0' :
    topColor;
  cut(g, path(d, -10, -22, 20, 24), base, o);
  g.save(); g.clip(new Path2D(d));
  if (top === 'stripe') {
    for (let y = -17; y < 2; y += 6) cut(g, round(-11, y, 22, 2.6, .5), '#f6e8cc', f);
  } else if (top === 'apron') {
    cut(g, path('M-6 -13H6L9 2H-9Z', -9, -13, 18, 15), topColor, f);
    if (back) line(g, 'M-8 -10H8M-6 -21L5 -12M6 -21L-5 -12', topColor, 2);
    else line(g, 'M-6 -21V-12M6 -21V-12', topColor, 2);
  } else if (top === 'tee' && !back) {
    cut(g, path('M0 -14l1.6 3.4 3.6.4-2.7 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.7-2.5 3.6-.4z', -5, -14, 10, 10), '#f6e0a0', f);
  } else if (top === 'sweater') {
    cut(g, round(-11, -3.5, 22, 4.5, .5), dark, f);
    for (let x = -7; x <= 7; x += 3.5) line(g, `M${x} -3V1`, '#fff8ee', .7, .3);
  } else if (top === 'cardigan' && !back) {
    cut(g, path('M-10 -22H-2.2L-3.2 2H-10Z', -10, -22, 8, 24), topColor, f);
    cut(g, path('M10 -22H2.2L3.2 2H10Z', 2, -22, 8, 24), topColor, f);
    dot(g, -4.4, -12, 1.1, '#f6e8cc'); dot(g, -4.6, -6, 1.1, '#f6e8cc');
  } else if (top === 'shirt' && !back) {
    line(g, 'M0 -18V2', dark, 1.2, .7);
    cut(g, path('M-5 -21L0 -15L-2.5 -14Z', -5, -21, 5, 7), '#fff6e5', f);
    cut(g, path('M5 -21L0 -15L2.5 -14Z', 0, -21, 5, 7), '#fff6e5', f);
    for (const y of [-12, -7.5, -3]) dot(g, 0, y, .95, '#fff6e5');
  } else if (top === 'hoodie') {
    cut(g, round(-11, -3, 22, 4, .5), dark, f);
    if (!back) {
      cut(g, path('M-6.2 -7.5H6.2L7.5 -2H-7.5Z', -8, -8, 16, 6), mix(topColor, '#161b33', .15), f);
      line(g, 'M-2.2 -19.5V-12.5M2.2 -19.5V-12.5', cream, 1.35);
      dot(g, -2.2, -12.2, 1, cream); dot(g, 2.2, -12.2, 1, cream);
    } else {
      cut(g, path('M-7.5 -22Q0 -13.5 7.5 -22Z', -8, -22, 16, 9), mix(topColor, '#161b33', .18), f);
    }
  } else if (top === 'denimJacket') {
    if (!back) {
      cut(g, path('M-10 -22H-2.6L-3.4 2H-10Z', -10, -22, 8, 24), topColor, f);
      cut(g, path('M10 -22H2.6L3.4 2H10Z', 2, -22, 8, 24), topColor, f);
      cut(g, round(-7.4, -12.5, 3.8, 3.8, .8), light, f);
      cut(g, round(3.6, -12.5, 3.8, 3.8, .8), light, f);
      for (const y of [-15, -9, -3.5]) dot(g, -3.8, y, .85, '#e6bf62');
    } else {
      line(g, 'M-8 -13H8M-4.5 -13V1M4.5 -13V1', light, 1, .65);
    }
  } else if (top === 'varsity') {
    cut(g, round(-11, -3.2, 22, 4.2, .5), dark, f);
    line(g, 'M-10 -1.4H10', cream, 1.1, .9);
    if (!back) {
      line(g, 'M0 -19V1', cream, 1.3, .85);
      cut(g, round(2.5, -14.5, 4.4, 5.2, 1), cream, f);
      line(g, 'M3.8 -13.5V-10.2H6', topColor, 1.2);
    } else {
      line(g, 'M-4 -14H4M-3 -10H3', cream, 1.4, .8);
    }
  } else if (top === 'blazer') {
    if (!back) {
      cut(g, path('M-10 -22H-4.5L0 -9.5L4.5 -22H10V2H-10Z', -10, -22, 20, 24), topColor, f);
      cut(g, path('M-1.3 -19H1.3L2 -10.5L0 -8L-2 -10.5Z', -2, -19, 4, 11), '#c4523b', f);
      line(g, 'M-5 -21L-1.2 -11M5 -21L1.2 -11', light, 1.4, .85);
      dot(g, 0, -5.5, 1.1, '#e6bf62'); dot(g, 0, -1.5, 1.1, '#e6bf62');
    } else {
      line(g, 'M0 -18V1', dark, 1, .45);
    }
  } else if (top === 'tuxedo') {
    if (!back) {
      cut(g, path('M-10 -22H-4L0 -8.5L4 -22H10V2H-10Z', -10, -22, 20, 24), topColor, f);
      line(g, 'M-5 -21L-.6 -9M5 -21L.6 -9', '#e6bf62', 1.35, .85);
      cut(g, path('M-4.2 -19.2L0 -17.4L-4.2 -15.6Z', -4.2, -19.2, 4.2, 3.6), '#c4523b', f);
      cut(g, path('M4.2 -19.2L0 -17.4L4.2 -15.6Z', 0, -19.2, 4.2, 3.6), '#c4523b', f);
      dot(g, 0, -17.4, 1.2, '#e6bf62');
      cut(g, round(-9.5, -3.6, 19, 3.6, .6), '#c4523b', f);
    } else {
      line(g, 'M-4 -19V1M4 -19V1', light, .9, .35);
    }
  } else if (top === 'pajamaTop') {
    for (let x = -8; x <= 8; x += 4) line(g, `M${x} -22V2`, cream, 1.2, .55);
    if (!back) {
      line(g, 'M0 -17V2', cream, 1.6, .95);
      cut(g, path('M-5.5 -21.5Q-3 -14.5 0 -16.5Q3 -14.5 5.5 -21.5Z', -6, -22, 12, 7), cream, f);
      cut(g, round(2.8, -11.5, 4, 4, 1), light, f);
      for (const y of [-12.5, -7.5, -2.5]) dot(g, 0, y, 1, dark);
    }
  } else if (top === 'sleepTee') {
    if (!back) {
      cut(g, oval(-.5, -10.5, 4.5), '#f6d98a', f);
      cut(g, oval(1.6, -11.6, 3.7), topColor, { depth: 0, rim: 0, wash: 0, grain: 0 });
      dot(g, 4.5, -13.5, 1.1, '#fff3c4'); dot(g, 5.2, -8, .85, '#fff3c4');
    }
  } else if (top === 'bathrobe') {
    if (!back) {
      cut(g, path('M-5.5 -22L1 -6.5L-2.5 -6.5L-8 -22Z', -8, -22, 9, 16), cream, f);
      cut(g, path('M5.5 -22L-1 -6.5L2.5 -6.5L8 -22Z', -1, -22, 9, 16), cream, f);
    }
    cut(g, round(-10, -5.2, 20, 3.2, 1), cream, f);
    if (!back) {
      cut(g, oval(-2, -3.6, 2.4, 1.7), cream, f);
      line(g, 'M-2 -3.6L-4.5 1.5M-1 -3.6L1.5 1.5', cream, 1.5);
    }
  } else if (top === 'overall') {
    for (let y = -18; y < -9; y += 4.5) cut(g, round(-10, y, 20, 2, .4), '#d8cdb8', f);
    cut(g, path('M-6.4 -13.5H6.4L9.5 2H-9.5Z', -10, -14, 20, 16), topColor, f);
    if (back) line(g, 'M-5.2 -21L4.5 -12.5M5.2 -21L-4.5 -12.5', topColor, 2.4);
    else {
      line(g, 'M-5 -21V-12.5M5 -21V-12.5', topColor, 2.4);
      dot(g, -5, -12.5, 1.25, '#e6bf62'); dot(g, 5, -12.5, 1.25, '#e6bf62');
      cut(g, round(-3.5, -10.5, 7, 4.8, 1), light, f);
    }
  } else if (top === 'sailor') {
    cut(g, path(d, -10, -22, 20, 24), '#fffaf0', f);
    if (!back) {
      cut(g, path('M-6.5 -21.5L0 -13L6.5 -21.5Z', -7, -22, 14, 9), topColor, f);
      cut(g, path('M-2.2 -13.5H2.2L3.2 -6.5L0 -4.8L-3.2 -6.5Z', -3.5, -14, 7, 10), '#c4523b', f);
      line(g, 'M-9 -2H9', topColor, 1.6);
    } else {
      cut(g, round(-7.2, -21, 14.4, 10.5, 1.4), topColor, f);
      line(g, 'M-5.6 -12.8H5.6M-5.6 -15H5.6', '#fffaf0', 1.1, .9);
    }
  } else if (top === 'kimono') {
    if (!back) {
      line(g, 'M-6.5 -21.5L2.5 -9.5', cream, 2.4);
      line(g, 'M6.5 -21.5L-1.5 -10.5', cream, 2.4);
      for (const [x, y] of [[-5, -14], [5, -15], [-6, -1], [6, -1]]) dot(g, x, y, 1.2, light, .8);
    }
    cut(g, round(-10, -8.2, 20, 5.8, .6), bottomColor, f);
    line(g, 'M-10 -5.3H10', '#e6bf62', 1.2, .9);
    if (back) {
      cut(g, round(-5.2, -9.2, 10.4, 7.2, 2), mix(bottomColor, '#fff8ee', .16), f);
      cut(g, round(-2, -8.2, 4, 5.2, 1), '#e6bf62', f);
    }
  } else if (top === 'vest') {
    cut(g, path('M-10 -22H-4.2L0 -13L4.2 -22H10V2H-10Z', -10, -22, 20, 24), topColor, f);
    if (!back) {
      line(g, 'M-4.6 -21L0 -12.8L4.6 -21', cream, 1.5, .95);
      cut(g, path('M-4.5 -21.5L0 -16.5L-2.5 -15.5Z', -5, -22, 5, 6), '#fffaf0', f);
      cut(g, path('M4.5 -21.5L0 -16.5L2.5 -15.5Z', 0, -22, 5, 6), '#fffaf0', f);
      cut(g, path('M0 -10L3.4 -5.5L0 -1L-3.4 -5.5Z', -4, -10, 8, 9), light, f);
    }
  } else if (top === 'polo') {
    if (!back) {
      cut(g, path('M-5.8 -21.5L0 -15.5L-3.2 -14Z', -6, -22, 6, 8), cream, f);
      cut(g, path('M5.8 -21.5L0 -15.5L3.2 -14Z', 0, -22, 6, 8), cream, f);
      line(g, 'M0 -16V-10.5', dark, 1.3);
      dot(g, 0, -13.5, .9, cream); dot(g, 0, -11, .9, cream);
    } else {
      cut(g, round(-6, -22, 12, 3.5, 1), cream, f);
    }
  } else if (top === 'thaiBlouse') {
    if (!back) {
      cut(g, path('M-7.5 -20.5L-1.5 -20.5L8.5 1.5L2.5 1.5Z', -8, -21, 17, 23), mix(topColor, '#e6bf62', .45), f);
      line(g, 'M-6 -19.5L4.5 1', '#fff8ee', 1, .75);
      cut(g, oval(-3.5, -16.5, 2.2), '#e6bf62', f);
      dot(g, -3.5, -16.5, .9, '#fffaf0');
    } else {
      cut(g, path('M-7 -20.5L-1.5 -20.5L5 1.5L-1 1.5Z', -7, -21, 12, 23), mix(topColor, '#e6bf62', .45), f);
    }
  }
  g.restore();

  if (top === 'sweater') cut(g, round(-5.2, -23, 10.4, 4, 1.8), mix(topColor, '#161b33', .12), { depth: .6, rim: .6 });
  else if (top === 'hoodie') cut(g, round(-6.8, -23.2, 13.6, 4.4, 2.2), mix(topColor, '#161b33', .15), { depth: .8, rim: .7 });
  else if (top === 'thaiBlouse') cut(g, round(-4.8, -23, 9.6, 3.6, 1.4), mix(topColor, '#fff8ee', .2), { depth: .6, rim: .7 });
  drawTorsoSkirt(g, bottom, bottomColor, top);
  drawNpcBodyAccent(g, l.npcRole, { back });
};

// ---------------- LEGS, SHOES & ARMS (10 bottoms + 8 shoes + custom sleeves) ----------------
const limb = (g, l, kind) => {
  const { skin, top, topColor, bottom, bottomColor, shoes, shoeColor, swimStyle } = C(l);
  const cream = '#f6ebd6';
  if (l.swim) {
    if (kind === 'leg') {
      cut(g, round(-2.8, -1, 5.6, 15, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.5, -1.2, 7.0, swimStyle === 'trunks' ? 7.4 : 5.2, 2.0), bottomColor, o);
      if (swimStyle === 'trunks') line(g, 'M-3.2 4.6H3.2', '#fff8ee', 1.1, .8);
      return;
    }
    cut(g, round(-2.4, 0, 4.8, 15, 2.4), skin, { depth: 1.2, rim: .7 });
    if (swimStyle === 'rashGuard') cut(g, round(-2.9, -1.5, 5.8, 12.2, 2.7), topColor, { depth: 0, rim: .8 });
    return;
  }
  if (kind === 'leg') {
    if (bottom === 'pants') {
      cut(g, round(-3.3, -1, 6.6, 14.5, 2.5), bottomColor, o);
    } else if (bottom === 'widePants') {
      cut(g, path('M-3.4 -1H3.4L4.7 13.6Q0 14.5 -4.7 13.6Z', -5, -1, 10, 16), bottomColor, o);
    } else if (bottom === 'cuffedJeans') {
      cut(g, round(-3.3, -1, 6.6, 14.2, 2.4), bottomColor, o);
      cut(g, round(-3.6, 9.8, 7.2, 3.4, 1.1), mix(bottomColor, '#fff8ee', .42), f);
    } else if (bottom === 'pajamaPants') {
      cut(g, round(-3.5, -1, 7, 14.2, 2.5), bottomColor, o);
      line(g, 'M-1.2 0V12.5M1.4 0V12.5', cream, 1.1, .6);
    } else if (bottom === 'shorts') {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.5, -1.2, 7.0, 7.8, 2.2), bottomColor, o);
    } else if (bottom === 'cargoShorts') {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.6, -1.2, 7.2, 8.2, 2.2), bottomColor, o);
      cut(g, round(-3.9, 2.2, 2.8, 3.6, .8), mix(bottomColor, '#161b33', .18), f);
    } else if (bottom === 'leggings') {
      cut(g, round(-2.9, -1, 5.8, 14.4, 2.3), bottomColor, o);
      line(g, 'M-2.2 .5V12.5', cream, 1.1, .7);
    } else if (bottom === 'longSkirt') {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.6, -1, 7.2, 11.8, 2), mix(bottomColor, '#161b33', .08), o);
    } else {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.0, 8.8, 6.0, 4.6, 1.3), cream, f);
    }

    if (shoes === 'boots') {
      cut(g, round(-3.5, 8.4, 7.6, 7.8, 2), shoeColor, o);
      cut(g, round(-3.5, 12.2, 9.2, 4.3, 2), shoeColor, f);
    } else if (shoes === 'slipper') {
      cut(g, round(-3.4, 13, 8.6, 3.5, 1.8), shoeColor, o);
      cut(g, round(-1.8, 12.5, 4.4, 1.8, .9), cream, f);
    } else if (shoes === 'loafer') {
      cut(g, round(-3.5, 12.2, 9.2, 4.3, 2), shoeColor, o);
      cut(g, round(-1.4, 12.1, 4.2, 1.5, .6), '#e6bf62', f);
    } else if (shoes === 'maryJane') {
      cut(g, round(-3.0, 9.6, 6.0, 3.4, 1), '#fffaf0', f);
      cut(g, round(-3.4, 12.4, 8.8, 4.1, 2), shoeColor, o);
      line(g, 'M-2.2 12.4H2.8', shoeColor, 1.4);
      dot(g, 2.2, 12.4, .8, cream);
    } else if (shoes === 'sandals') {
      cut(g, round(-3.4, 14.2, 8.8, 2.3, 1.1), shoeColor, o);
      line(g, 'M-2.5 14.2L1.5 12.6M-.5 14.2L3.5 12.8', shoeColor, 1.5);
    } else if (shoes === 'heels') {
      cut(g, path('M-3.5 12.4H2.5Q6 12.4 5.8 15.8H1L-1.2 14.6V16.6H-3.5Z', -3.5, 12.4, 9.5, 4.4), shoeColor, o);
    } else if (shoes === 'fuzzySlipper') {
      cut(g, round(-3.8, 12.2, 9.4, 4.4, 2.2), shoeColor, o);
      for (const [x, y] of [[-2.4, 12.2], [0, 11.7], [2.4, 12.3]]) cut(g, oval(x, y, 2.1, 1.6), cream, f);
    } else {
      cut(g, round(-3.5, 12, 9, 4.6, 2.2), shoeColor, o);
      line(g, 'M-2.5 15.6H4.6', cream, 1.2);
    }
    return;
  }

  cut(g, round(-2.4, 0, 4.8, 15, 2.4), skin, { depth: 1.2, rim: .7 });
  if (top === 'cropTank' || top === 'sundress' || top === 'gown') return;
  if (top === 'kimono') {
    cut(g, path('M-3.2 -1.5H3.2L4.6 11.2Q0 12.5 -4.2 10.6Z', -4.2, -1.5, 9, 14), topColor, { depth: 0, rim: .8 });
    return;
  }
  if (top === 'thaiBlouse' || top === 'sailor') {
    const col = top === 'sailor' ? '#fffaf0' : topColor;
    cut(g, round(-3.3, -1.6, 6.6, 7.6, 3.1), col, { depth: 0, rim: .8 });
    line(g, 'M-2.8 5.4H2.8', top === 'sailor' ? topColor : cream, 1.2);
    return;
  }
  const longSleeve =
    top === 'sweater' || top === 'cardigan' || top === 'shirt' || top === 'royal' ||
    top === 'hoodie' || top === 'denimJacket' || top === 'varsity' || top === 'blazer' ||
    top === 'tuxedo' || top === 'pajamaTop' || top === 'bathrobe' || top === 'vest';
  const sleeveCol =
    top === 'apron' || top === 'overall' || top === 'vest' ? '#f0dfc0' :
    top === 'varsity' ? cream :
    top === 'royal' ? '#8c3f4a' :
    topColor;
  cut(g, round(-2.9, -1.5, 5.8, longSleeve ? 12.2 : 8.4, 2.7), sleeveCol, { depth: 0, rim: .8 });
  if (top === 'pajamaTop' || top === 'bathrobe' || top === 'blazer' || top === 'tuxedo') {
    cut(g, round(-2.9, 9.2, 5.8, 2.1, .9), cream, f);
  } else if (top === 'varsity') {
    cut(g, round(-2.9, 9.2, 5.8, 2.2, .9), topColor, f);
  }
};

export const PARTS = {
  head: { w: 56, h: 54, x: 28, y: 34, draw: (g, l) => drawHead(g, l) },
  headBack: { w: 56, h: 54, x: 28, y: 34, draw: (g, l) => drawHead(g, l, { back: true }) },
  headSleep: { w: 56, h: 54, x: 28, y: 34, draw: (g, l) => drawHead(g, l, { asleep: true }) },
  body: { w: 32, h: 40, x: 16, y: 26, draw: (g, l) => torso(g, l, false) },
  bodyBack: { w: 32, h: 40, x: 16, y: 26, draw: (g, l) => torso(g, l, true) },
  leg: { w: 20, h: 25, x: 9, y: 4, draw: (g, l) => limb(g, l, 'leg') },
  arm: { w: 14, h: 24, x: 7, y: 5, draw: (g, l) => limb(g, l, 'arm') },
};
export const bakePart = (part, look) => { const p = PARTS[part]; return bakeCanvas(p.w, p.h, g => { g.translate(p.x, p.y); p.draw(g, look); }, 3); };

// Whole doll on a plain canvas (creator, wardrobe, portraits). Feet at 0,0.
export function drawDoll(g, look, { back = false } = {}) {
  const put = (x, y, fn, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); fn(); g.restore(); };
  put(-4, -16, () => limb(g, look, 'leg')); put(4, -16, () => limb(g, look, 'leg'));
  put(-8.5, -33, () => limb(g, look, 'arm'), .16);
  put(0, -15, () => torso(g, look, back));
  put(8.5, -33, () => limb(g, look, 'arm'), -.16);
  put(0, -47, () => drawHead(g, look, { back }));
}

export function portrait(canvas, look, full = false, { back = false } = {}) {
  const r = 3, w = canvas.clientWidth || 48, h = canvas.clientHeight || 48; canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext('2d'), k = full ? h / 86 : w / 42;
  g.scale(r * k, r * k); g.translate(w / k / 2, full ? h / k - 5 : h / k / 2 + 4);
  if (full) drawDoll(g, look, { back }); else drawHead(g, look, { back });
}
