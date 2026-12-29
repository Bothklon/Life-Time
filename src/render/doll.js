// The residents: small jointed paper dolls with layered mix-and-match clothes.
import { bakeCanvas, cut, dot, line, mix, oval, path, round } from '../../core/paper.js';
import P from '../people-data.js';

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
});
export const lookKey = l => Object.keys(P.looks).map(k => l[k] ?? 0).join('') + (l.npcRole ? `|${l.npcRole}` : '') + (l.swim ? '|swim' : '');
const o = { depth: 1.6, rim: .85 }, f = { depth: 0, rim: .5 };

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

function drawHat(g, { hat, topColor }, { back, asleep, swim }) {
  if (hat === 'none' || asleep || swim) return;
  const accent = mix(topColor, '#2a2142', .12);
  if (hat === 'beret') {
    cut(g, oval(-1, -13.5, 13.5, 5.4, -.15), accent, o);
    line(g, 'M-1.5 -18.5L-2.5 -21.5', accent, 2.2);
  } else if (hat === 'cap') {
    cut(g, path('M-13 -6C-13 -19 13 -19 13 -6Z', -13, -19, 26, 13), accent, o);
    if (back) cut(g, round(-5, -8.5, 10, 2.8, 1.2), '#f0dfc0', f);
    else cut(g, path('M-2 -7Q11 -9 18 -4Q12 -1 -1 -5Z', -2, -9, 20, 8), mix(accent, '#161b33', .22), o);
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
  }
}

// Head centred on 0,0, about 28 px tall. Looks slightly to the right.
export function drawHead(g, look, { back = false, asleep = false } = {}) {
  const c = C(look), { skin, hair, style } = c, H = (d, x, y, w, h, op = o) => cut(g, path(d, x, y, w, h), hair, op);
  if (style === 'bob') H('M-15 -2C-16 -18 16 -18 15 -2L15.500 10Q0 15 -15.500 10Z', -16, -15, 32, 28);
  if (style === 'tail') { H('M-9 -8C-24 -10 -23 8 -17 15C-15 8 -13 4 -8 2Z', -23, -10, 15, 25); }
  if (style === 'bun') { cut(g, oval(-3, -16, 7, 6.500), hair, o); }
  if (style === 'curly') for (const [x, y, r] of [[-12, 0, 6], [12, 0, 6], [-11, -8, 7], [10, -9, 7], [0, -13, 8]]) cut(g, oval(x, y, r), hair, o);
  if (!back) { cut(g, oval(-12, 2, 2.800, 3.400), skin, f); cut(g, oval(12, 2, 2.800, 3.400), skin, f); }
  cut(g, oval(0, 1, 12.500, 12), back ? hair : skin, o);
  if (back) {
    if (style === 'bun') cut(g, oval(0, -13, 7, 6), mix(hair, '#ffffff', .1), o);
    line(g, 'M-7 -4Q-5 5 -7 10M0 -7V11M7 -4Q5 5 7 10', '#fff8ee', 1, .2);
    drawHat(g, c, { back, asleep, swim: look.swim });
    drawNpcHeadAccent(g, look.npcRole, { back });
    return;
  }
  H(style === 'curly' ? 'M-13 -1C-13 -17 13 -17 13 -1Q10 -8 5 -6Q1 -4 -2 -6Q-8 -7 -13 -1Z' : style === 'short' ? 'M-13 0C-15 -18 15 -18 13 0Q12 -6 9 -7Q0 -3 -6 -8Q-11 -6 -13 0Z' : style === 'bob' ? 'M-14 4C-16 -18 16 -18 14 4Q12 -5 10 -5H-9Q-12 -3 -14 4Z' : 'M-13 1C-15 -17 15 -17 13 1Q11 -7 3 -9Q-5 -4 -10 -5Q-12 -3 -13 1Z', -15, -15, 30, 19, { depth: .8, rim: .8 });
  if (asleep) line(g, 'M-5 3q2 2 4 0M4 3q2 2 4 0', '#2f2738', 1.300); else { dot(g, -3, 3, 1.500, '#2f2738', 1, 1.900); dot(g, 6, 3, 1.500, '#2f2738', 1, 1.900); dot(g, -2.500, 2.300, .5, '#ffffff'); dot(g, 6.500, 2.300, .5, '#ffffff'); }
  dot(g, -6.500, 6.500, 2.600, '#dd6f63', .38); dot(g, 9, 6.500, 2.200, '#dd6f63', .38);
  line(g, 'M.2 7.200q1.700 1.700 3.400 0', '#7c3f3a', 1.200);
  drawHat(g, c, { back, asleep, swim: look.swim });
  drawNpcHeadAccent(g, look.npcRole, { back });
}

const torso = (g, l, back) => {
  const { skin, top, topColor, bottom, bottomColor } = C(l), d = 'M-7 -20Q0 -23 7 -20L9.500 0Q0 3 -9.500 0Z';
  if (l.swim) {
    cut(g, path(d, -10, -22, 20, 24), skin, o);
    cut(g, path('M-8 -13H8L9.5 0Q0 3 -9.5 0Z', -10, -13, 20, 16), topColor, o);
    line(g, 'M-5 -20V-12M5 -20V-12', topColor, 2.2);
    line(g, 'M-8 -12.5H8', '#fff8ee', 1.1, .8);
    return;
  }
  const base = top === 'apron' ? '#f0dfc0' : top === 'cardigan' && !back ? '#f6ebd6' : topColor;
  cut(g, path(d, -10, -22, 20, 24), base, o);
  g.save(); g.clip(new Path2D(d));
  if (top === 'stripe') for (let y = -17; y < 2; y += 6) cut(g, round(-11, y, 22, 2.600, .5), '#f6e8cc', f);
  if (top === 'apron') { cut(g, path('M-6 -13H6L9 2H-9Z', -9, -13, 18, 15), topColor, f); if (back) line(g, 'M-8 -10H8M-6 -21L5 -12M6 -21L-5 -12', topColor, 2); else line(g, 'M-6 -21V-12M6 -21V-12', topColor, 2); }
  if (top === 'tee' && !back) { cut(g, path('M0 -14l1.600 3.400 3.600.4-2.700 2.500.8 3.700-3.300-1.900-3.300 1.900.8-3.700-2.700-2.500 3.600-.4z', -5, -14, 10, 10), '#f6e0a0', f); }
  if (top === 'sweater') {
    cut(g, round(-11, -3.5, 22, 4.5, .5), mix(topColor, '#161b33', .2), f);
    for (let x = -7; x <= 7; x += 3.5) line(g, `M${x} -3V1`, '#fff8ee', .7, .3);
  }
  if (top === 'cardigan' && !back) {
    cut(g, path('M-10 -22H-2.2L-3.2 2H-10Z', -10, -22, 8, 24), topColor, f);
    cut(g, path('M10 -22H2.2L3.2 2H10Z', 2, -22, 8, 24), topColor, f);
    dot(g, -4.4, -12, 1.1, '#f6e8cc'); dot(g, -4.6, -6, 1.1, '#f6e8cc');
  }
  if (top === 'shirt' && !back) {
    line(g, 'M0 -18V2', mix(topColor, '#161b33', .28), 1.2, .7);
    cut(g, path('M-5 -21L0 -15L-2.5 -14Z', -5, -21, 5, 7), '#fff6e5', f);
    cut(g, path('M5 -21L0 -15L2.5 -14Z', 0, -21, 5, 7), '#fff6e5', f);
    for (const y of [-12, -7.5, -3]) dot(g, 0, y, .95, '#fff6e5');
  }
  g.restore();
  if (top === 'sweater') cut(g, round(-5.2, -23, 10.4, 4, 1.8), mix(topColor, '#161b33', .12), { depth: .6, rim: .6 });
  if (bottom === 'skirt') {
    cut(g, path('M-8.6 -3.5H8.6L11.8 8.2Q0 10.6 -11.8 8.2Z', -12, -4, 24, 15), bottomColor, o);
    line(g, 'M-4 -2L-5.5 8.5M4 -2L5.5 8.5', mix(bottomColor, '#161b33', .32), .9, .55);
  }
  drawNpcBodyAccent(g, l.npcRole, { back });
};

const limb = (g, l, kind) => {
  const { skin, top, topColor, bottom, bottomColor, shoes, shoeColor } = C(l);
  if (l.swim) {
    if (kind === 'leg') {
      cut(g, round(-2.8, -1, 5.6, 15, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.5, -1.2, 7.0, 5.2, 2.0), bottomColor, o);
      return;
    }
    cut(g, round(-2.4, 0, 4.8, 15, 2.4), skin, { depth: 1.2, rim: .7 });
    return;
  }
  if (kind === 'leg') {
    if (bottom === 'pants') {
      cut(g, round(-3.300, -1, 6.600, 14.5, 2.500), bottomColor, o);
    } else if (bottom === 'shorts') {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.5, -1.2, 7.0, 7.8, 2.2), bottomColor, o);
    } else {
      cut(g, round(-2.8, -1, 5.6, 14.5, 2.3), skin, { depth: 1.2, rim: .7 });
      cut(g, round(-3.0, 8.8, 6.0, 4.6, 1.3), '#f6ebd6', f);
    }
    if (shoes === 'boots') {
      cut(g, round(-3.5, 8.4, 7.6, 7.8, 2), shoeColor, o);
      cut(g, round(-3.5, 12.2, 9.2, 4.3, 2), shoeColor, f);
    } else if (shoes === 'slipper') {
      cut(g, round(-3.4, 13, 8.6, 3.5, 1.8), shoeColor, o);
      cut(g, round(-1.8, 12.5, 4.4, 1.8, .9), '#f6ebd6', f);
    } else {
      cut(g, round(-3.500, 12, 9, 4.600, 2.200), shoeColor, o);
      line(g, 'M-2.5 15.6H4.6', '#f6ebd6', 1.2);
    }
    return;
  }
  const longSleeve = top === 'sweater' || top === 'cardigan' || top === 'shirt';
  cut(g, round(-2.400, 0, 4.800, 15, 2.400), skin, { depth: 1.200, rim: .7 });
  cut(g, round(-2.900, -1.500, 5.800, longSleeve ? 12.2 : 8.4, 2.700), top === 'apron' ? '#f0dfc0' : topColor, { depth: 0, rim: .8 });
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
  put(-8.500, -33, () => limb(g, look, 'arm'), .16);
  put(0, -15, () => torso(g, look, back));
  put(8.500, -33, () => limb(g, look, 'arm'), -.16);
  put(0, -47, () => drawHead(g, look, { back }));
}

export function portrait(canvas, look, full = false, { back = false } = {}) {
  const r = 3, w = canvas.clientWidth || 48, h = canvas.clientHeight || 48; canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext('2d'), k = full ? h / 86 : w / 42;
  g.scale(r * k, r * k); g.translate(w / k / 2, full ? h / k - 5 : h / k / 2 + 4);
  if (full) drawDoll(g, look, { back }); else drawHead(g, look, { back });
}
