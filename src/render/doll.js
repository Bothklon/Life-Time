// The residents: small jointed paper dolls with layered mix-and-match clothes.
import { bakeCanvas, cut as paint, rng, dot, line, mix, oval, path, round } from '../../core/paper.js';
import P from '../people-data.js';
import { drawPaperCrown, drawPartySwim, drawRoyalTop } from './goal-art.js';

const C = (l, L = P.looks) => ({
  skin: L.skin[l.skin] || L.skin[0],
  hair: L.hairColor[l.hairColor] || L.hairColor[0],
  style: l.npcRole === 'grim' ? 'buzz' : L.hair[l.hair] || L.hair[0],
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
  (l.child ? '|kid' : '') +
  (l.elder ? '|old' : '') +
  (l.belly ? `|b${l.belly}` : '') +
  (l.swim ? '|swim' : '') +
  (l.partySwim ? '|ps' : '');

// Solid cut paper: no outline, layers read by shadow, a few gouache flecks along the piece.
function cut(g, s, color, { depth = 1.6, wash = 1 } = {}) {
  const bare = P.looks.skin.includes(color);
  const [x, y, w, h] = s.box, big = Math.min(w, h), k = g.getTransform().a;
  g.save(); g.shadowColor = 'rgba(22,27,51,.5)'; g.shadowBlur = (depth ? depth * 1.1 : .7) * k; g.shadowOffsetX = (depth ? depth * .35 : .2) * k; g.shadowOffsetY = (depth ? depth * .8 : .45) * k;
  g.fillStyle = color; g.fill(s.path); g.restore();
  paint(g, s, color, { depth: 0, rim: 0, wash: bare ? .22 : wash * .55, grain: .5 });
  if (big > 9 && !bare) { const r = rng((w * 31 + h * 17 + x * 7 + 999) | 0); g.save(); g.clip(s.path); g.lineCap = 'round';
    for (let i = 0; i < w * h / 26; i++) { const a = x + r() * w, b = y + r() * h, L = 1.4 + r() * 2.6; g.globalAlpha = .3 + r() * .3; g.lineWidth = .3 + r() * .35; g.strokeStyle = mix(color, r() < .55 ? '#fff2d2' : '#2d2a58', .32); g.beginPath(); g.moveTo(a, b); g.lineTo(a + (a / 16) * L * .5, b + L); g.stroke(); }
    g.restore(); }
  g.save(); g.clip(s.path); g.translate(.3, .45); g.globalAlpha = .55; g.lineWidth = .6; g.strokeStyle = mix(color, '#fff8ee', .6); g.stroke(s.path); g.restore(); // lit paper edge, inside the shape
}
// Knife slits that open from the parting and follow the hair down.
function slits(g, s, hair) {
  const [x, y, w, h] = s.box; if (w < 13 || h < 13) return;
  const dark = mix(hair, '#1d1838', .5), side = w < 18; g.save(); g.clip(s.path); g.fillStyle = dark; g.globalAlpha = .8;
  const slit = (a, b, c, d, e, f, t) => { const p = new Path2D(`M${a} ${b}Q${c + t} ${d} ${e} ${f}Q${c - t} ${d} ${a} ${b}Z`); g.fill(p); };
  if (side) for (const t of [.35, .62]) slit(x + w * t, y + h * .2, x + w * (t - .12), y + h * .55, x + w * t, y + h * .86, .8);
  else { for (const [a, l] of [[-10.5, 9], [-7, 7], [-3.4, 5], [4, 5], [7.6, 7], [10.8, 9]]) slit(a * .55 + .8, -13.6, a, -11.5, a * 1.12, -13 + l, .75);
    if (h > 25) for (const a of [-13.6, 13.6]) slit(a, 1, a * 1.04, 7, a * .98, y + h - 3, .75); }
  g.restore();
}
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
    cut(g, path('M-15.8 7C-17.5 -21 17.5 -21 15.8 7Q0 13 -15.8 7Z', -16, -20, 32, 30), '#282540', o);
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
    cut(g, path('M-18 -4.5Q-11 -12.5 0 -12.5Q11 -12.5 18 -4.5Q9 -7.5 0 -7.5Q-9 -7.5 -18 -4.5Z', -18, -13, 36, 9), mix(accent, '#fff8ee', .1), o);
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
export const DOLL_MOODS = ['normal', 'happy', 'sad', 'angry'];
// Children are not small adults: big head, round tummy, short legs and arms. Heights are in doll units; `look.child` picks these pieces.
export const CHILD_PROPORTION = { bodyScale: .78, headScale: 1.2, leg: [1.02, .62], arm: [.98, .72], body: [.94, .76] };
export const JOINTS = { hip: { x: 4, y: -16 }, arm: { x: 8.5, y: -33 }, head: { y: -48 }, hand: 14 };
export const CHILD_JOINTS = { hip: { x: 3.8, y: -10 }, arm: { x: 7.8, y: -23.6 }, head: { y: -37 }, hand: 10 };
// Elders stand a little lower, with the head sunk between the shoulders.
export const ELDER_PROPORTION = { bodyScale: .95, headScale: 1 };
export const ELDER_JOINTS = { ...JOINTS, head: { y: -45.5 } };
export const proportionOf = look => (look?.child ? CHILD_PROPORTION : look?.elder ? ELDER_PROPORTION : { bodyScale: 1, headScale: 1 });
export const jointsOf = look => (look?.child ? CHILD_JOINTS : look?.elder ? ELDER_JOINTS : JOINTS);
export const lookOf = p => (p?.age === 'child' ? { ...p.look, child: true } : p?.age === 'elder' ? { ...p.look, elder: true } : p?.look); // what to draw for this person, at this age
export function moodForDoll(p, moodScore = 60) {
  if (!p) return 'normal';
  const act = p.cur?.action;
  if (p.inCrisis || p.poolTrapped || p.row || p.cur?.phase === 'fight' || act === 'fight' || act === 'argue') return 'angry';
  if (moodScore < 32) return 'sad';
  if (moodScore >= 72) return 'happy';
  return 'normal';
}

// Three hand-drawn face shapes, three noses, three eye shapes: picked from the look so a person always keeps their face.
const FACE = [
  () => path('M-12 -3C-12 -14 12.5 -14 12.3 -3C12.6 5 9 12.6 1.6 13.6C-5.5 13.6 -11.6 7 -12 -3Z', -12, -12, 25, 26),
  () => path('M-11.8 -3C-12 -14 12.3 -14 12.2 -3L11.6 5.5Q9 12.4 3.6 12.8L-3 12.6Q-10 11.4 -11.4 5Z', -12, -12, 25, 25),
  () => path('M-12.2 -2C-12 -14 12.4 -14 12.5 -2C14 6 9 13 1 13C-8 13.2 -13.6 7 -12.2 -2Z', -13, -12, 27, 25)];
// Chosen in the creator or at the mirror (index 0 keeps the automatic face above).
const FACES = {
  oval: FACE[0], square: () => path('M-12 -3C-12 -14 12.3 -14 12.2 -3L12 6.6Q11 12.6 5.6 13L-4.4 13Q-10.8 12.4 -11.8 6.4Z', -12, -12, 25, 26),
  round: () => path('M-12.9 -1C-12.6 -14 13 -14 13.2 -1C14.8 7.4 8.6 13.4 .6 13.4C-7.8 13.4 -14.6 7.4 -12.9 -1Z', -14, -12, 29, 26),
  heart: () => path('M-12.8 -4C-12.4 -14 12.8 -14 13 -4C13.6 4.6 9 9.8 4.8 12.8Q.9 15.2 -3 12.6C-8.2 9.4 -13.6 4.4 -12.8 -4Z', -13, -12, 27, 27),
  long: () => path('M-11.4 -4C-11.6 -14 11.9 -14 11.8 -4C12 5 10 15.8 1.4 16.2C-6.6 16.2 -11.2 6 -11.4 -4Z', -12, -12, 24, 29),
  diamond: () => path('M-11.6 -5C-11 -14 11.4 -14 12 -5L13.6 2.4Q10.4 8 4.4 13.6Q1 15.4 -2.6 13.4Q-9.6 8 -13 2.4Z', -13, -12, 27, 27),
  baby: () => path('M-12.6 -2C-12.6 -14 12.8 -14 12.9 -2C16 5.6 11 13 1 13C-9.4 13 -15.6 5.8 -12.6 -2Z', -15, -12, 31, 26),
};
const pick = (l, k) => { const v = l[k] ? P.looks[k]?.[l[k]] : ''; return v && v !== 'auto' ? v : ''; };
const faceOf = l => ((l.skin ?? 0) * 5 + (l.hair ?? 0) * 7 + (l.topColor ?? 0) * 3 + (l.hairColor ?? 0)) >>> 0;
const INKY = '#2b1d2e';
const EYE_X = [-4.2, 7];
// One open eye, cut from little discs: white (only the big ones), coloured iris, pupil, glint.
function drawEye(g, x, side, kind, tint, kid) {
  const y = kid ? 3.5 : 2.4, col = tint || INKY, big = kid ? 1.28 : 1;
  const ball = (rx, ry, white = 0) => {
    if (white) { dot(g, x, y, rx + white, INKY, 1, ry + white + .1); dot(g, x, y + .15, rx + white - .55, '#fffaf0', 1, ry + white - .5); }
    dot(g, x, y, rx, tint ? mix(tint, INKY, .45) : INKY, 1, ry);
    if (tint) { dot(g, x, y + .1, rx * .82, tint, 1, ry * .82); dot(g, x, y, rx * .45, INKY, 1, ry * .5); }
    dot(g, x + rx * .32, y - ry * .42, Math.max(.45, rx * .3), '#fffaf0');
  };
  const up = (d, w = 1.2) => { g.save(); g.translate(x, y); g.scale(side * big, big); line(g, d, INKY, w); g.restore(); };
  if (kind === 'big') { ball(1.9 * big, 2.3 * big, .85); up('M-2.6 -2Q0 -3.9 2.8 -2', 1.1); }
  else if (kind === 'almond') { ball(1.55 * big, 1.6 * big); up('M-2.7 .5Q-.6 -2.7 3.3 -1.3', 1.35); up('M-1.8 1.8Q.4 2.4 2.2 1', .6); }
  else if (kind === 'lash') { ball(1.7 * big, 2.1 * big); up('M-2.4 -1.2Q-.2 -3.2 2.5 -1.4L4.3 -2.7M1.7 -2.2L2.9 -3.8M.2 -2.7L.7 -4.2', 1.05); }
  else if (kind === 'sleepy') { ball(1.7 * big, 1.5 * big); g.save(); g.translate(x, y); g.scale(big, big); g.fillStyle = INKY; g.fill(new Path2D('M-2.9 -.3Q0 -2.6 2.9 -.3Q0 -1 -2.9 -.3Z')); line(g, 'M-3 -.3H3', INKY, 1.1); g.restore(); up('M-1.8 2.8Q0 3.5 1.8 2.8', .55); }
  else if (kind === 'smile') up('M-2.6 1Q0 -2.5 2.6 .9', 1.5);
  else ball((kind === 'round' ? 2.05 : 1.7) * big, (kind === 'round' ? 2.05 : 2.05) * big);
}
// The resting and the happy mouth follow the chosen shape; sad and angry stay easy to read for everyone.
const MOUTH = {
  smile: 'M-.6 8.2Q2.8 11.6 6.2 8', small: 'M1.7 9Q2.8 9.8 3.9 8.9', cat: 'M-.8 8.4Q.9 10.6 2.7 8.7Q4.5 10.6 6.3 8.3', smirk: 'M-.2 9.6Q3.4 10.2 6 7.3' };
function drawMouth(g, kind, mood, lip) {
  if (mood === 'sad' || mood === 'angry') { line(g, mood === 'sad' ? 'M.6 10.2Q2.8 7.9 5 10' : 'M.4 9.8L5.2 8.8', lip, kind === 'lips' ? 2.2 : 1.35); return; }
  if (kind === 'grin') { const k = mood === 'happy' ? 1 : .8; g.save(); g.translate(2.8, 7.4); g.scale(k, k); g.fillStyle = lip; g.fill(new Path2D('M-4.6 0Q0 1.2 4.6 -.2Q4 5 0 5.2Q-4 5 -4.6 0Z')); g.fillStyle = '#fffaf0'; g.fill(new Path2D('M-3.9 .5Q0 1.5 3.9 .4L3.4 2.2Q0 3 -3.4 2.3Z')); g.restore(); return; }
  if (kind === 'lips') { g.fillStyle = '#c14a58'; g.fill(new Path2D('M-.9 8.7Q1.2 7 2.7 7.9Q4.3 7 6.5 8.5Q4.8 11.8 2.8 11.8Q.8 11.8 -.9 8.7Z')); line(g, mood === 'happy' ? 'M-.6 8.5Q2.8 10.8 6.2 8.3' : 'M-.4 8.9Q2.8 9.7 6 8.7', lip, .9); dot(g, 3.8, 10.6, .6, '#f3a7a4'); return; }
  if (mood === 'happy') { g.fillStyle = lip; g.fill(new Path2D(kind === 'small' ? 'M.9 8Q2.8 8.5 4.7 7.9Q4.4 11 2.8 11Q1.1 11 .9 8Z' : 'M-.6 7.6Q2.8 8.4 6 7.4Q5.4 11.6 2.8 11.6Q0 11.6 -.6 7.6Z')); dot(g, 2.8, 10.4, kind === 'small' ? .9 : 1.4, '#f08a86', 1, .8); if (kind === 'cat') line(g, 'M-1.6 7.2Q-1 8.2 0 8M5.6 7.9Q6.8 8.1 7.2 7', lip, 1); return; }
  line(g, MOUTH[kind], lip, 1.35);
}
function drawFace(g, look, skin, hair, mood, asleep) {
  const n = faceOf(look), k = n % 3, kid = !!look.child, low = kid ? 1 : 0, blush = mix(skin, '#e8574f', .5), lip = '#8a2f3a', old = !!look.elder, brow = mix(hair, INKY, old ? .22 : .5);
  const eyes = pick(look, 'eyes'), mouth = pick(look, 'mouth'), tint = pick(look, 'eyeColor');
  g.save(); g.globalAlpha = mood === 'sad' ? .55 : 1; for (const a of kid ? [-8, 9] : [-7.4, 8.2]) dot(g, a, 6.2 + low * 1.3, kid ? 3.2 : 2.7, blush, mood === 'sad' ? .5 : .85, kid ? 2.8 : 2.5); g.restore(); // cheeks are two little paper discs
  if (old) { // folds in the paper: forehead, crow's feet, smile lines
    const fold = mix(skin, '#5a2a24', .5);
    line(g, 'M-4.6 -5.6Q1.4 -6.8 7.6 -5.7', fold, .75, .6);
    line(g, 'M-8.4 2.2L-10.2 1.3M-8.3 3.4L-10.3 3.7M10.4 2.1L11.7 1.3M10.3 3.3L11.7 3.6', fold, .8, .75);
    line(g, 'M-1.9 6.4Q-3.5 8 -3 10.2M7.5 6.2Q9 7.8 8.4 10', fold, .95, .8);
  }
  if (kid) line(g, 'M2.3 5.9Q2.9 6.4 3.5 5.9', mix(skin, '#7a2f22', .5), .9);
  else line(g, ['M1.8 4.4Q2.8 5.2 3.6 4.5', 'M2.8 3Q4 4.6 2.6 5', 'M2 4.8H3.4'][(n >> 1) % 3], mix(skin, '#7a2f22', .5), 1);
  if (asleep) { g.save(); g.translate(0, low); line(g, 'M-6.6 2.4Q-4.2 5 -1.8 2.6M4.4 2.6Q6.8 5 9 2.2M-6 3.6l-1 .9M8.4 3.5l1 .9', INKY, 1.15); line(g, 'M1.6 9Q2.8 9.8 4 9', lip, 1.1); g.restore(); return; }
  if (mood === 'happy') { g.save(); g.translate(0, low); line(g, 'M-6.6 3.2Q-4.1 -.4 -1.6 3M4.4 3Q6.8 -.4 9.2 3', INKY, 1.45); if (eyes === 'lash') line(g, 'M-6.6 3.2L-8 1.8M9.2 3L10.6 1.6', INKY, 1); g.restore(); }
  else if (eyes || tint || kid) EYE_X.forEach((x, i) => drawEye(g, x, i ? 1 : -1, eyes, tint, kid));
  else { for (const a of [-4, 6.8]) { dot(g, a, 2.3, 1.45, INKY, 1, k === 1 ? 1.6 : 1.95); dot(g, a + .45, 1.5, .45, '#fff8ee'); }
    if ((n >> 1) & 1) line(g, 'M-5.4 1.2L-6.8 .3M8.2 1L9.6 .1', INKY, .95); }
  g.save(); if (eyes === 'big' || eyes === 'lash') g.translate(0, -1.1); // room for tall eyes
  line(g, { happy: 'M-6.4 -2.4Q-4 -4 -1.8 -2.9M4.6 -3Q7 -4 9 -2.4', sad: 'M-6.8 -.9L-2 -3M5 -3L9.6 -.9', angry: 'M-7 -3L-1.4 -.5M4.4 -.5L9.8 -3' }[mood] || 'M-6.2 -2.1Q-4 -3 -2.2 -2.4M5 -2.5Q7 -3 8.8 -2.1', brow, (mood === 'angry' ? 1.6 : old ? 1.5 : 1.05) * (kid ? .85 : 1)); g.restore();
  g.save(); if (kid) { g.translate(.6, 2.4); g.scale(.8, .86); }
  if (mouth) drawMouth(g, mouth, mood, lip);
  else if (mood === 'happy') { g.fillStyle = lip; g.fill(new Path2D('M-.6 7.6Q2.8 8.4 6 7.4Q5.4 11.6 2.8 11.6Q0 11.6 -.6 7.6Z')); dot(g, 2.8, 10.6, 1.4, '#f08a86', 1, .8); }
  else line(g, { sad: 'M.8 10Q2.8 8 4.8 9.8', angry: 'M.6 9.6L5 8.8' }[mood] || 'M.8 8.4Q2.9 10.4 5 8.2', lip, 1.3);
  g.restore();
}
// layer: 'back' = only the hair that hangs behind the body, 'front' = everything else, none = the whole head (icons, sleepers, back view).
const BACK_HAIR = new Set(['bob', 'tail', 'bun', 'curly', 'longStraight', 'longWave', 'twinBuns', 'twinTails', 'sideBraid', 'twinBraids', 'wolfCut', 'himeCut', 'halfUp', 'highBun', 'afro', 'bowl']);
export const hasBackHair = look => BACK_HAIR.has(C(look).style);
// ---- hair: every style is one or two big sheets of cut paper. Absolute M/C/L/Z only, so the box comes from the numbers. ----
const hairSheet = d => { const n = d.match(/-?\d*\.?\d+/g).map(Number), X = n.filter((_, i) => !(i & 1)), Y = n.filter((_, i) => i & 1), x = Math.min(...X), y = Math.min(...Y); return path(d, x, y, Math.max(...X) - x, Math.max(...Y) - y); };
const mirrored = d => { let i = 0; return d.replace(/-?\d*\.?\d+/g, v => (i++ & 1 ? v : String(-v))).replace(/([MCL ])--/g, '$1'); };
const curls = (cx, cy, rx, ry, n, out) => { // scalloped cloud of curls
  const at = (i, k = 1) => { const t = i / n * Math.PI * 2 - Math.PI / 2; return [(cx + Math.cos(t) * rx * k).toFixed(2), (cy + Math.sin(t) * ry * k).toFixed(2)].join(' '); };
  let d = 'M' + at(0); for (let i = 0; i < n; i++) d += `C${at(i + .08, out)} ${at(i + .92, out)} ${at(i + 1)}`; return d + 'Z'; };
const TAIL = 'M-9 -8C-18 -15 -26 -7 -23.5 3C-22 9 -26 13 -23.5 18C-17 18 -12.5 11 -14 4C-14.5 0 -12.5 -3 -9 -3.5Z';
const CAP = 'M-14 -3C-16.5 -19 16.5 -19 14 -3C14.5 3 12 8.5 8 11C3 12.5 -3 12.5 -8 11C-12 8.5 -14.5 3 -14 -3Z';
const HAIR_BACK = {
  bob: 'M-14 -4C-17 -19 17 -19 15 -4C16.5 2 18.5 8 16.5 13C13 15.5 10 13.5 7 14.5C2 16 -3 14 -7 15C-11 15.5 -14 14.5 -17 12.5C-18 7 -16 2 -14 -4Z',
  curly: curls(0, -1.5, 16, 15.5, 12, 1.24),
  longStraight: 'M-14.5 -4C-17.5 -19 17.5 -19 15 -4C16 4 17.5 12 17 18.5C13 19.5 10 18 6 19C1 20 -4 18 -8 19.3C-12 19.8 -14.5 18.5 -17.5 18.8C-18 11 -15.5 4 -14.5 -4Z',
  longWave: 'M-14.5 -4C-18 -19.5 18 -19.5 15 -4C15.5 0 20.5 2 18.5 7C17 10.5 21.5 13 18.5 18C14 20.5 11 16.5 6 18.8C1 20.8 -3 17 -8 19.3C-13 21 -19 19 -19 15C-19.3 12 -16.5 10 -18.5 6.5C-20 2.5 -15.5 0 -14.5 -4Z',
  sideBraid: 'M-14 -3C-16.5 -18 16.5 -18 14.5 -3C15 3 14.5 8 12 11C4 14 -6 13.5 -12 11C-14.5 8 -14.5 3 -14 -3Z',
  twinBraids: 'M-14 -3C-16.5 -18 16.5 -18 14 -3C15 3 14 7 12 9.5C4 12 -4 12 -12 9.5C-14 7 -15 3 -14 -3Z',
  wolfCut: 'M-14.5 -4C-18 -19 18 -19 15 -4C16 0 19.5 1.5 21 4.5C18.5 5.5 17.5 5.5 16.8 5C17.5 9.5 20.5 12 21 16C17 16.5 14 14 12.5 13C12.5 16 11 18.5 9 19.5C6 18 4 15.5 0 15.5C-4 15.5 -6 18 -9 19.5C-11 18 -12.5 16 -12.5 13C-14.5 15 -17 16.5 -21 16C-20.5 12 -17.5 9.5 -16.8 5C-18 5.5 -19.5 5.3 -21 4.5C-19 2 -15.5 0 -14.5 -4Z',
  himeCut: 'M-15 -4C-18 -19.5 18 -19.5 15.5 -4C16.5 4 17 12 16.8 18.8C6 20 -6 20 -16.8 18.8C-17 12 -16.5 4 -15 -4Z',
  halfUp: 'M-15 -3C-17 -19 17 -19 15.5 -3C16 5 21 9 19.5 16C14 19.5 9 15.5 4 18C-2 20.5 -9 16 -14 19C-19 19 -21 13 -18 8C-16 4 -15 1 -15 -3Z',
  afro: curls(0, -4.5, 20.5, 18.5, 14, 1.2),
  bowl: 'M-15 -1C-17 -19 17 -19 15 -1C15.5 3 14 5.5 12 6.5C5 8.5 -5 8.5 -12 6.5C-14 5.5 -15.5 3 -15 -1Z',
};
const HAIR_FRONT = {
  short: 'M-14 2.5C-17 -9 -12 -19 -1 -18.5C2 -21 5 -20.5 5.5 -18.2C13 -17 16 -9 13.8 2C13 -1.5 12.4 -4 11 -6.2C8 -5 5.5 -6 3.5 -8.5C0 -5 -6 -4 -10.5 -5.5C-12.5 -3 -13.2 -.5 -14 2.5Z',
  bob: 'M-14.8 8C-17.5 -3 -16 -18.5 0 -18.5C16 -18.5 17.5 -3 15 8C13.8 5 13 0 12.2 -4.2C8 -5.8 4 -4.2 .5 -5.2C-4 -3.8 -8 -5.6 -11.6 -4C-12.4 0 -13.2 4.5 -14.8 8Z',
  bun: 'M-13.6 2.5C-16 -10 -10 -18 1 -17.8C12 -17.5 16 -8 13.6 3C12.6 -2 10.5 -6.5 6 -10C1 -7 -7 -5.5 -11 -3.5C-12.4 -1.5 -13 .5 -13.6 2.5Z',
  curly: 'M-14.5 1C-17.5 -3 -15.5 -7 -15 -8C-16 -14 -11 -17 -8.5 -16.5C-6 -20.5 1 -20.5 3 -18C7 -20 12.5 -17 12.5 -13C16.5 -11 16.5 -5 14.5 -3.5C15.5 -1 14.5 1.5 13.5 2C11 1 10.5 -2 11 -4C8.5 -3 6 -4 5.5 -6.5C3 -3.5 -1 -4 -2 -6.5C-4 -3.2 -8 -3.5 -9 -5.5C-10.5 -3 -12 .5 -14.5 1Z',
  tail: 'M-13.6 1C-15.5 -11 -9 -18.3 2 -17.8C12.5 -17 15.8 -8 13.8 4C12.6 -1 11 -5 8 -8.5C3 -4.5 -6 -4 -13.6 1Z',
  longStraight: 'M-14.8 9C-17.5 -8 -12 -18.8 0 -18.5C12.5 -18.8 17.8 -8 15 9.5C14 3 12.5 -3 9 -7.5C7 -9.5 4 -10.5 2.5 -11C-1 -7.5 -8 -5.5 -11 -2.5C-12.8 1 -13.8 5 -14.8 9Z',
  longWave: 'M-15 10C-18.5 5 -14.5 1 -15.5 -3C-17 -14 -9 -19 1 -18.5C12 -19 18 -11 15.5 -2.5C14.5 1 18 5 15 10.5C13 7 13.8 2 12 -2C10.5 -5.5 7 -8 3.5 -10C0 -5.5 -8 -5.5 -11.3 -2C-12.8 2 -12.5 6.5 -15 10Z',
  twinBuns: 'M-13.8 3C-16.5 -10 -10 -18 0 -17.6C10 -18 16.5 -10 13.8 3C13 -3 9 -7 1 -11.5C-7 -7.5 -12.5 -3 -13.8 3Z',
  twinTails: 'M-13.8 2C-16 -11 -10 -18.2 0 -17.8C10 -18.2 16 -11 13.8 2C12.5 -1.5 11 -4 9 -5.5C6 -3.8 3 -4.5 1 -6.5C-1.5 -4 -6 -3.8 -9 -5.5C-11 -4 -12.8 -1 -13.8 2Z',
  sideBraid: 'M-14.5 6C-17.5 -8 -11 -18.5 2 -18C13 -17.5 16.5 -8 13.8 3C12.5 -3 10.5 -7 7.5 -10C2 -5 -8 -4.5 -11.5 -1C-12.5 1.5 -13.2 4 -14.5 6Z',
  twinBraids: 'M-14.2 5C-17 -9 -10 -18.2 0 -17.8C10 -18.2 17 -9 14.2 5C13.4 0 12 -4 9 -6.5C6 -7.5 3 -9 1 -11.5C-1 -8.5 -5 -7 -8.5 -6C-12 -3.5 -13.4 0 -14.2 5Z',
  pixie: 'M-14 4C-16.5 -8 -12 -18.5 0 -18.2C4 -20.5 7 -19 7.5 -17.5C14.5 -15 16.5 -6 14 3C13 1 12.5 -2.5 12 -5C7 -3.5 2 -3.8 -2 -8C-4 -4.5 -8 -3 -11 -4C-11 -1 -12 2 -14 4Z',
  wolfCut: 'M-15.5 6C-17.5 -8 -12 -19 0 -18.5C12 -19 17.5 -8 15.5 6C13 3 12.5 -1 12 -4C10.5 -2.8 9 -2.5 7.5 -2.8C7 -4.5 6.5 -6 6 -7.5C4 -4.5 1.5 -3 -1 -2.8C-1 -4.5 -1.5 -6.5 -2 -8C-4 -4.5 -7 -2.8 -9.5 -2.8C-10 -3.5 -10.5 -4.5 -11 -5.5C-12 -1 -13 3 -15.5 6Z',
  himeCut: 'M-15.2 9.5C-17.8 -6 -14 -18.8 0 -18.5C14 -18.8 17.8 -6 15.2 9.5L11.4 9C11.4 4 11.4 0 11 -4.3C4 -5 -4 -5 -10.4 -4.3C-10.8 0 -10.8 4 -10.8 9Z',
  halfUp: 'M-14.5 4C-16.5 -18 16.5 -18 14.8 5C13.5 -2 10 -6 5 -9.5C1 -4 -9 -3 -14.5 4Z',
  highBun: 'M-13.5 2C-15.5 -10 -9 -17.5 0 -17.3C9 -17.5 15.5 -10 13.6 2C12.5 -4 8 -9.5 1 -10.5C-6 -9.5 -11.5 -5 -13.5 2Z',
  afro: 'M-13.5 -1C-15.5 -5 -14.5 -12 -9 -14C-5 -18 5 -18 9 -14C14.5 -12 15.5 -5 13.5 -1C12 -1.5 11 -3.5 11 -5C9 -4.5 7.5 -5.5 7 -7C5 -6 3 -6.5 2 -8C0 -6.5 -2.5 -6.5 -4 -7.5C-5.5 -5.5 -8 -5 -9.5 -6C-10.5 -4 -12 -2 -13.5 -1Z',
  pompadour: 'M-13 1C-15 -8 -15 -17 -8 -21C0 -25.5 12 -24 15.5 -17C17.5 -12.5 15.5 -5 13.2 1C12.5 -3 11.5 -6 9.5 -8.5C4 -11 -4 -10 -9.5 -7C-11.5 -5 -12.5 -2 -13 1Z',
  spiky: 'M-13.5 1C-15 -2 -17 -4.5 -19 -6C-17 -7.5 -15.5 -8 -14.5 -8.5C-15.5 -11.5 -16 -14 -15.8 -16.5C-13 -16 -11 -15 -9.5 -14C-8.5 -17.5 -7 -20.5 -4.5 -22.5C-3 -20.5 -1.5 -18.5 -.5 -16.5C2 -19.5 5 -21.5 8.5 -22.5C8.5 -19.5 8.5 -17 8.5 -15C11.5 -16 14.5 -16.5 17 -16C16 -13.5 14.8 -11 14 -9C15.8 -8.5 17.5 -7.5 19 -6C16.5 -4.5 14.5 -2 13.5 1C12.5 -2 11 -4.5 9 -6C6.5 -4.5 4.5 -5 2.5 -7C-1 -4.5 -4 -4.5 -6 -6.5C-9 -5 -11.5 -2.5 -13.5 1Z',
  undercut: 'M-12 -6C-13.5 -14 -7 -20 3 -20.5C12 -21 18 -14.5 15.5 -6.5C14.5 -4 13.5 -3 12.5 -2.5C12.5 -6 9.5 -8.5 6 -8.5C0 -8 -6 -5 -12 -6Z',
  curtain: 'M-14.5 3C-18 -10 -11 -20 -2 -17.5C2 -21.5 13 -19 14.5 -11C17 -7 15.5 0 14 3.5C12.5 -2 9 -5 3 -8.5C1 -5 -9 -4 -14.5 3Z',
  bowl: 'M-15.8 1.5C-18 -9 -12 -19.5 0 -19.5C12 -19.5 18 -9 15.8 1.5C14.5 2.5 13.5 1.5 12.8 -1.5C8 -4 -8 -4 -12.5 -1.5C-13.5 1.5 -14.5 2.5 -15.8 1.5Z',
  slickBack: 'M-13.2 1C-16 -9 -11 -18.5 0 -18.8C11 -18.5 16 -9 13.4 1C13 -3 11.5 -6.5 8.5 -9C3 -11.5 -3 -11.5 -8.5 -9C-11.5 -6.5 -12.5 -3 -13.2 1Z',
};
export function drawHead(g, look, { back = false, asleep = false, mood = 'normal', layer = '', bust = false } = {}) { // bust: a small round picture, so braids end inside it
  const c = C(look), { skin, hair, style, topColor } = c;
  const hi = mix(hair, '#fff8ee', .16), lo = mix(hair, '#161b33', .18), lo2 = mix(hair, '#1d1838', .5);
  const H = (d, op = o, col = hair) => { const q = hairSheet(d); cut(g, q, col, op); if (style !== 'buzz') slits(g, q, col); };
  const swirl = (x, y, r) => line(g, `M${x - r} ${y + r * .3}C${x - r} ${y - r} ${x + r} ${y - r} ${x + r * .8} ${y + r * .2}C${x + r * .5} ${y + r} ${x - r * .5} ${y + r * .8} ${x - r * .3} ${y}`, lo, .9, .8);
  const bun = (x, y, rx, ry) => { cut(g, oval(x, y, rx, ry), hair, o); swirl(x, y, rx * .55); };
  const braid = (x, bend, y = 1, len = (bust ? 9.4 : 22) - y) => { // one tapered plait: a single paper strip, then the strands crossing over it as knife cuts
    const w = 4.3, X = t => x + bend * Math.sin(t * 2.6) * 1.3, W = t => w * (1 - t * .38), n = Math.round(len / 4.2), R = [], L = [];
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, tm = t0 + .55 / n, y1 = y + len * t1, ym = y + len * tm;
      R.push(`C${X(t0) + W(t0) * 1.02} ${ym - 1.6} ${X(tm) + W(tm) * 1.2} ${ym + .8} ${X(t1) + W(t1) * .74} ${y1}`);
      L.unshift(`C${X(tm) - W(tm) * 1.2} ${ym + .8} ${X(t0) - W(t0) * 1.02} ${ym - 1.6} ${X(t0) - W(t0) * .74} ${y + len * t0}`); }
    const ex = X(1), ey = y + len;
    cut(g, path(`M${ex - 1.6} ${ey}C${ex - 3.6} ${ey + 3} ${ex - 2.4} ${ey + 5} ${ex + .4 * bend} ${ey + 7}C${ex + 2.6} ${ey + 5} ${ex + 3.4} ${ey + 3} ${ex + 1.6} ${ey}Z`, ex - 3.4, ey, 6.8, 7), hair, soft);
    cut(g, path(`M${X(0) - w * .74} ${y}C${X(0) - w * .7} ${y - 4.4} ${X(0) + w * .7} ${y - 4.4} ${X(0) + w * .74} ${y}${R.join('')}L${X(1) - W(1) * .74} ${ey}${L.join('')}Z`, x - w - 1, y - 3.4, w * 2 + 2, len + 3.4), hair, soft);
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, q = i & 1 ? -1 : 1, a = W(t0), y0 = y + len * t0, y1 = y + len * t1; // each strand sweeps from one edge past the middle
      line(g, `M${X(t0) + q * a * .8} ${y0 + .3}C${X(t0) + q * a * .5} ${y0 + 2.4} ${X(t1)} ${y1 - 1.4} ${X(t1) - q * a * .35} ${y1 + .7}`, lo2, 1, .75);
      line(g, `M${X(t0) - q * a * .72} ${y0 + 1.2}Q${X(t0) - q * a * .5} ${y0 + 2.6} ${X(t0) - q * a * .02} ${y0 + 2.9}`, lo2, .8, .6); }
    cut(g, round(ex - 2.6, ey - 1.2, 5.2, 2.6, 1.2), topColor, f); };
  const curl = pts => { for (const [x, y, r] of pts) line(g, `M${x - r} ${y}C${x - r} ${y - r * 1.3} ${x + r} ${y - r * 1.3} ${x + r} ${y}C${x + r} ${y + r * .8} ${x} ${y + r * .8} ${x} ${y}`, lo, .8, .7); };

  if (back) { // from behind the skull goes first, so the hair lies over it in one sheet; braids come out from under that sheet
    if (style === 'sideBraid') braid(9, 1, 8); else if (style === 'twinBraids') { braid(-13.6, -1); braid(13.6, 1); }
    cut(g, oval(0, 1, 12.5, 12), style === 'buzz' ? mix(skin, hair, .78) : style === 'undercut' ? mix(skin, mix(hair, '#6b3f2a', .5), .42) : skin, o);
    if (style === 'undercut') H('M-13 -3C-14.5 -20.5 14.5 -20.5 13 -3C6 -.5 -6 -.5 -13 -3Z');
    else if (style !== 'buzz' && style !== 'bowl' && !['bob', 'longStraight', 'longWave', 'himeCut', 'wolfCut', 'halfUp', 'curly', 'afro'].includes(style)) H(style === 'spiky' || style === 'pompadour' ? HAIR_FRONT[style].split(style === 'spiky' ? 'C12.5 -2 11' : 'C12.5 -3 11.5')[0] + 'C13.5 6 11 9.5 8 11C3 12.5 -3 12.5 -8 11C-11 9.5 -13.5 6 -13 1Z' : CAP);
  }

  // Back hair layer
  if (layer !== 'front') {
    if (HAIR_BACK[style]) H(HAIR_BACK[style]);
    if (style === 'tail') { if (back) { H('M-3.5 -9C-10 -2 -5 7 -8 17.5C-1 19.5 6 16 6 8C6.5 1 5.5 -5 3.5 -9Z'); cut(g, round(-4, -10.5, 8, 3, 1.3), topColor, f); } else { H(TAIL); cut(g, round(-14.5, -10, 3.4, 7, 1.4), topColor, f); } }
    else if (style === 'bun') bun(back ? 0 : -3.5, back ? -13 : -18.5, 7.8, 6.8);
    else if (style === 'curly') curl([[-13, -7, 2], [13, -7, 2], [-14, 5, 2], [14, 5, 2], ...(back ? [[-5, -8, 2.2], [5, -6, 2.2], [-6, 3, 2.2], [4, 6, 2.2]] : [])]);
    else if (style === 'twinBuns') { bun(-12.8, -14.5, 7, 6.6); bun(12.8, -14.5, 7, 6.6); dot(g, -9.6, -10, 1.9, topColor); dot(g, 9.6, -10, 1.9, topColor); }
    else if (style === 'twinTails') { H(TAIL); H(mirrored(TAIL)); for (const q of [-1, 1]) cut(g, round(q * 12.6 - 1.7, -9.5, 3.4, 6.4, 1.4), topColor, f); }
    else if (style === 'sideBraid' && !back) braid(-14.5, -1);
    else if (style === 'twinBraids' && !back) { braid(-14.5, -1); braid(14.5, 1); }
    else if (style === 'halfUp') { bun(0, back ? -11 : -15.6, 6.2, 4.8); if (back) cut(g, round(-3.6, -7, 7.2, 2.4, 1.1), topColor, f); }
    else if (style === 'highBun') { bun(0, -19.5, 7.8, 6.6); cut(g, round(-5.5, -14.6, 11, 2.8, 1.3), topColor, f); }
    else if (style === 'afro') curl([[-17, -8, 2.2], [17, -8, 2.2], [-10, -18, 2.2], [9, -18, 2.2], [-15, 5, 2.2], [15, 5, 2.2], ...(back ? [[-6, -8, 2.4], [6, -7, 2.4], [-5, 3, 2.4], [6, 4, 2.4], [0, -13, 2.4]] : [])]);
  }
  if (layer === 'back') return;

  if (back) {
    drawHat(g, c, { back, asleep, swim: look.swim });
    drawNpcHeadAccent(g, look.npcRole, { back });
    return;
  }

  // Ears & head
  cut(g, oval(-12, 2, 2.8, 3.4), skin, f); cut(g, oval(12, 2, 2.8, 3.4), skin, f);
  cut(g, (FACES[pick(look, 'face')] || (look.child ? FACES.baby : FACE[faceOf(look) % FACE.length]))(), skin, o);

  // Front hair / bangs
  if (style === 'buzz') cut(g, path('M-12.2 -3C-12.5 -14 12.5 -14 12.2 -3Q0 -8.5 -12.2 -3Z', -13, -14, 26, 12), mix(hair, skin, .22), { depth: 0 });
  else {
    if (style === 'undercut') cut(g, path('M-12.6 1C-14.5 -15.5 14.5 -15.5 12.8 1C12 -3 10.5 -6.500 8 -8H-8C-10.5 -6 -12 -3 -12.6 1Z', -14, -15, 28, 16), mix(mix(hair, '#6b3f2a', .5), skin, .5), { depth: 0 });
    H(HAIR_FRONT[style] || HAIR_FRONT.short, soft);
    if (style === 'curly' || style === 'afro') curl([[-8, -11, 2], [0, -13, 2.2], [8, -11, 2]]);
    if (style === 'bun' || style === 'highBun') line(g, 'M-12.6 1C-14.5 5 -13.500 8 -12 10M12.800 1C14.200 4 13.500 7 12.500 8.500', hair, 1.3);
    if (style === 'slickBack' || style === 'pompadour') line(g, style === 'pompadour' ? 'M-7 -15C0 -20 8 -19 12 -14M-9 -11C-2 -15 6 -14.500 11 -10' : 'M-8 -12C-3 -15.500 3 -15.500 8 -12M-5 -14.500C-2 -16.500 2 -16.500 5 -14.500', hi, 1, .6);
  }

  drawFace(g, look, skin, hair, mood, asleep);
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

// Expecting: a round paper tummy over the clothes, larger in the last half.
const belly = (g, l) => { const [rx, ry] = l.belly > 1 ? [12.6, 9.6] : [9.4, 7.2], { topColor } = C(l); cut(g, oval(.8, -6.6, rx, ry), mix(topColor, '#ffffff', .1), { depth: 2, rim: .9, wash: .35 }); line(g, `M${-rx * .72} ${-6.6 + ry * .56}Q.8 ${-6.6 + ry * 1.12} ${rx * .84} ${-6.6 + ry * .48}`, mix(topColor, '#161b33', .42), 1.5, .75); };
const HEAD = 1.13, bigHead = (g, l, opt) => { g.save(); g.scale(HEAD, HEAD); drawHead(g, l, opt); g.restore(); };
const slim = (g, l, kind) => { const [kx, ky] = l.child ? CHILD_PROPORTION[kind] : [1, 1]; g.save(); g.scale((kind === 'arm' ? .8 : .86) * kx, ky); limb(g, l, kind); g.restore(); };
const body = (g, l, back) => { const [kx, ky] = l.child ? CHILD_PROPORTION.body : [1, 1]; g.save(); g.scale(.93 * kx, ky); torso(g, l, back); if (l.belly && !back) belly(g, l); g.restore(); };
export const PARTS = {
  head: { w: 64, h: 62, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { mood: 'normal', layer: 'front' }) },
  headHappy: { w: 64, h: 62, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { mood: 'happy', layer: 'front' }) },
  headSad: { w: 64, h: 62, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { mood: 'sad', layer: 'front' }) },
  headAngry: { w: 64, h: 62, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { mood: 'angry', layer: 'front' }) },
  headBack: { w: 64, h: 74, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { back: true }) },
  headSleep: { w: 64, h: 62, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { asleep: true, layer: 'front' }) },
  hairBack: { w: 64, h: 74, x: 32, y: 39, draw: (g, l) => bigHead(g, l, { layer: 'back' }) },
  body: { w: 32, h: 40, x: 16, y: 26, draw: (g, l) => body(g, l, false) },
  bodyBack: { w: 32, h: 40, x: 16, y: 26, draw: (g, l) => body(g, l, true) },
  leg: { w: 20, h: 25, x: 9, y: 4, draw: (g, l) => slim(g, l, 'leg') },
  arm: { w: 14, h: 24, x: 7, y: 5, draw: (g, l) => slim(g, l, 'arm') },
};
export const bakePart = (part, look) => { const p = PARTS[part] || PARTS.head; return bakeCanvas(p.w, p.h, g => { g.translate(p.x, p.y); p.draw(g, look); }, 3); };

// ---------------- HAND-HELD PAPER-CUT PROPS (7 tiny props pinned to right hand) ----------------
export const HAND_PROPS = ['plate', 'book', 'spatula', 'brush', 'wateringCan', 'newspaper', 'mug'];
export const ACTION_PROP = {
  eat: 'plate', snack: 'plate', grab_plate: 'plate', share_meal: 'plate', dessert_snack: 'plate', heat_meal: 'plate',
  drink_coffee: 'mug', drink_espresso: 'mug', mix_drink: 'mug',
  read: 'book', recipe: 'book', homework: 'book', study_craft: 'book',
  cook: 'spatula', serve_meal: 'spatula', grill_bbq: 'spatula',
  paint: 'brush',
  water: 'wateringCan', tend: 'wateringCan', sow: 'wateringCan',
  browse_jobs: 'newspaper',
};
export const propForAction = actionId => ACTION_PROP[actionId] || null;

export const CANE = 'cane'; // an elder's walking stick: not tied to an action, it comes along when they walk
const PROP_ART = {
  cane: g => {
    line(g, 'M.4 18L.4 -2C.4 -6.4 -5.6 -6.4 -5.4 -2.4', '#4d2f22', 2.9);
    line(g, 'M.4 17.4L.4 -2C.4 -5.8 -5 -5.8 -5.2 -2.4', '#a86f42', 1.7);
    line(g, 'M-.9 17.8H1.7', '#2b1d2e', 1.8);
  },
  plate: g => {
    cut(g, oval(0, 1, 7.5, 4.2), '#fff8ee', { depth: 1.2, rim: .9, wash: .15 });
    cut(g, oval(0, .5, 5.2, 2.7), '#f2dec0', { depth: 0, rim: .4, wash: .15 });
    dot(g, -1.6, 0, 1.8, '#d98a4c');
    dot(g, 1.8, .3, 1.5, '#6fa064');
  },
  book: g => {
    cut(g, path('M-7 -4Q-3.5 -5.5 0 -3.5Q3.5 -5.5 7 -4L6.4 5Q3.2 3.8 0 5.4Q-3.2 3.8 -6.4 5Z', -7, -6, 14, 12), '#3b6d7c', { depth: 1.2, rim: .9 });
    cut(g, path('M-5.6 -3.2Q-2.8 -4.4 0 -2.8Q2.8 -4.4 5.6 -3.2L5.2 3.8Q2.6 2.9 0 4.2Q-2.6 2.9 -5.2 3.8Z', -6, -5, 12, 10), '#fff8eb', f);
    line(g, 'M0 -2.8V4.2M-4.2 -.5H-1.2M1.2 -.5H4.2M-4.2 1.6H-1.2M1.2 1.6H4.2', '#8f8272', .9, .75);
  },
  spatula: g => {
    line(g, 'M-7.5 7L.5 -1', '#9c6744', 2.4); line(g, 'M.2 -.8L2.6 -3.2', '#aeb6c2', 1.7);
    cut(g, path('M.9 -4.3L6 -10.6Q10.6 -10.8 10.8 -6.2L4.6 -.8Z', 0, -11, 11, 10), '#c7cfd8', { depth: 1, rim: .9, wash: .15 });
    line(g, 'M3.4 -4.6L6.6 -8.2M5 -3.2L8.6 -6.6', '#5f6878', 1.1, .8); // turner slots
  },
  brush: g => {
    line(g, 'M-6 6L3 -3', '#b87f52', 2.2);
    line(g, 'M2.2 -2.2L4.2 -4.2', '#d7dce4', 2.6);
    cut(g, path('M3.8 -4.6Q6.5 -8.5 8.8 -7.8Q8.4 -4.5 5 -3.4Z', 3, -9, 6, 6), '#d06a4c', { depth: .8, rim: .85 });
  },
  wateringCan: g => {
    cut(g, round(-5.5, -3.5, 9.5, 8.2, 2), '#59968e', { depth: 1.2, rim: .9 });
    line(g, 'M-5 -2.2C-8.5 -2.2 -8.5 3.5 -5 3.5', '#3d706a', 1.8);
    line(g, 'M3.8 1L9 -3.2', '#59968e', 2.1);
    cut(g, oval(9.4, -3.6, 2.2, 1.8, .5), '#e6bf62', { depth: .5, rim: .8 });
  },
  newspaper: g => {
    cut(g, path('M-7 -4.5H7L6.2 5.2H-6.2Z', -7, -5, 14, 11), '#fdf4e1', { depth: 1.2, rim: .95, wash: .2 });
    cut(g, round(-5.4, -3.4, 10.8, 2.2, .5), '#c9543d', f);
    line(g, 'M-5 .6H5M-5 2.8H2.8M0 .6V4.4', '#665c72', .95, .75);
  },
  mug: g => {
    line(g, 'M3.8 -2C6.8 -2 6.8 3 3.8 3', '#d06a4c', 1.8);
    cut(g, round(-4.5, -4, 8.5, 8.8, 1.8), '#d06a4c', { depth: 1.2, rim: .9 });
    cut(g, oval(-.2, -3.5, 3.6, 1.3), '#6f4834', f);
  },
};

export const bakeProp = id => bakeCanvas(24, id === CANE ? 44 : 24, g => {
  g.translate(12, id === CANE ? 22 : 12);
  (PROP_ART[id] || PROP_ART.plate)(g);
}, 3);

// Whole doll on a plain canvas (creator, wardrobe, portraits). Feet at 0,0.
export function drawDoll(g, look, { back = false } = {}) {
  const J = jointsOf(look), { bodyScale: bs, headScale: hs } = proportionOf(look);
  const put = (x, y, fn, r = 0, s = 1) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); fn(); g.restore(); };
  g.save(); g.scale(bs, bs); // same ruler for all ages, so a child really stands shorter
  for (const q of [-1, 1]) put(q * J.hip.x, J.hip.y, () => slim(g, look, 'leg'));
  if (!back) put(0, J.head.y, () => bigHead(g, look, { layer: 'back' }), 0, hs); // hair hangs behind arms and body
  put(-J.arm.x, J.arm.y, () => slim(g, look, 'arm'), .34);
  put(0, J.hip.y + 1, () => body(g, look, back));
  put(J.arm.x, J.arm.y, () => slim(g, look, 'arm'), -.34);
  put(0, J.head.y, () => bigHead(g, look, { back, layer: back ? '' : 'front' }), 0, hs);
  if (look.elder) put((back ? -1 : 1) * (J.arm.x + 5.5), J.arm.y + J.hand + 1, () => PROP_ART.cane(g));
  g.restore();
}

export function portrait(canvas, look, full = false, { back = false, zoom = 1 } = {}) {
  const r = 3, w = canvas.clientWidth || 48, h = canvas.clientHeight || 48; canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext('2d'), k = full ? h / 86 : w / 42;
  g.scale(r * k, r * k); g.translate(w / k / 2, full ? h / k - 5 : h / k / 2 + 4);
  if (full) drawDoll(g, look, { back });
  else { if (zoom !== 1) g.scale(zoom, zoom); if (look.child) { g.translate(0, 2.6); g.scale(.9, .9); } drawHead(g, look, { back, bust: true }); }
}
