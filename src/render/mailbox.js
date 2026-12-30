// Interactive paper-cut isometric mailbox built on src/render/kit.js + core/paper.js.
// Fits directly into Life Time's sorted layer across all 4 camera angles (rot = 0..3).
import { cut, cutPoly, dot, halo, line, mix, oval, rect } from '../../core/paper.js';

export const MAILBOX_SIZE = { w: .72, d: .72, h: 1.35 };
export function mailboxPos(spec) {
  return { x: Math.max(1, (spec?.gate?.x ?? 5) - 1.2), y: (spec?.rows ?? 10) - .38 };
}

const POST_WOOD = '#9c6744';
const POST_DARK = '#764b32';
const PLINTH = '#e6d8bd';
const BOX_BLUE = '#4c79a3';
const BOX_LIGHT = '#6998c2';
const ROOF_NAVY = '#345378';
const ROOF_CAP = '#436996';
const CREAM = '#fdf4e1';
const RIM = '#fff8ee';
const BRASS = '#f0c25c';
const INK = '#2a2142';
const FLAG_RED = '#dc4437';
const FLAG_HI = '#ef6a5b';
const NEWS_BAND = '#c9543d';

const BILL_THEME = {
  white: { fill: '#fffdf7', top: '#ffffff', fold: '#7d869c', seal: '#31456a', badge: '#fffdf7', glow: null },
  yellow: { fill: '#f6cf65', top: '#ffe48f', fold: '#a86b14', seal: '#c84a32', badge: '#f6cf65', glow: '240,194,92' },
  red: { fill: '#e55443', top: '#f57868', fold: '#8a1e16', seal: '#fff3d1', badge: '#fff3d1', glow: '232,76,61' },
};

const FLAT = { depth: 0, rim: .55 };
const CHIP = { depth: 1.4, rim: .85 };

function cleanBill(bill) {
  return bill === 'white' || bill === 'yellow' || bill === 'red' ? bill : null;
}

export function mailboxKey(st = {}, rot = 0) {
  const news = st?.news ? 1 : 0;
  const bill = cleanBill(st?.bill) || 'none';
  const r = ((Number(rot) || 0) % 4 + 4) % 4;
  return `mailbox|n${news}|b${bill}|r${r}`;
}

function drawWoodFace(g, W, H) {
  line(g, `M${W * .32} 1V${H - 1}`, POST_DARK, .9, .45);
  line(g, `M${W * .68} 1V${H - 1}`, POST_DARK, .8, .35);
  line(g, `M1.5 1V${H - 1}`, RIM, .9, .45);
  dot(g, W * .5, H * .48, 1.1, mix(POST_WOOD, POST_DARK, .5), .55);
}

function drawMailFront(g, W, H, hasBill) {
  // Bright interactive cream border frame around front mail door
  cut(g, rect(1.5, 1.5, W - 3, H - 3, 21, .2), mix(BOX_BLUE, RIM, .18), { depth: 0, rim: .85 });
  if (hasBill) {
    // Open dark interior slot so protruding bill envelope emerges cleanly from inside
    cut(g, rect(3.2, 3.2, W - 6.4, H - 6.4, 22, .2), '#1e2842', { depth: 0, rim: .35, wash: .3 });
    // Pulled-down flap lip at bottom edge
    cut(g, rect(2.8, H - 4.8, W - 5.6, 3.6, 23, .15), BOX_LIGHT, { depth: .6, rim: .9 });
  } else {
    // Closed recessed door with crisp paper-cut rim, mail slot & brass pull knob
    cut(g, rect(3.2, 3.2, W - 6.4, H - 6.4, 24, .2), mix(BOX_BLUE, '#1e2842', .14), { depth: 0, rim: .75 });
    line(g, `M4.5 5.2H${W - 4.5}`, '#1e2842', 1.6, .8);
    line(g, `M4.5 6.4H${W - 4.5}`, RIM, .9, .75);
    cut(g, oval(W * .5, H * .56, 2.2, 2.1), BRASS, { depth: .6, rim: .9, wash: .2 });
  }
}

function drawMailSide(g, W, H, hasPivot = false) {
  // Decorative paper-cut side panel & cream house-number tag
  cut(g, rect(2.5, 3, W - 5, H - 6, 31, .2), mix(BOX_BLUE, '#1c2640', .12), { depth: 0, rim: .65 });
  cut(g, rect(4.2, 4.6, W * .44, 5.2, 32, .15), CREAM, { depth: .4, rim: .8, wash: .2 });
  line(g, `M5.6 7.2H${4.2 + W * .44 - 1.6}`, INK, 1.1, .65);
  if (hasPivot) {
    cut(g, oval(W * .54, H * .54, 2.1, 2.1), BRASS, { depth: .6, rim: .9, wash: .2 });
  }
}

function drawMailBack(g, W, H) {
  cut(g, rect(2.2, 2.4, W - 4.4, H - 4.8, 35, .2), mix(BOX_BLUE, '#1c2640', .15), { depth: 0, rim: .7 });
  dot(g, W * .28, H * .78, 1.2, BRASS, .9);
  dot(g, W * .72, H * .78, 1.2, BRASS, .9);
}

function drawNewsEnd(g, W, H) {
  // Crisp spiral rolled newspaper end (readable from front & back rotations)
  cut(g, oval(W * .5, H * .52, W * .48, H * .46), '#fffdf4', { depth: .7, rim: .95, wash: .15 });
  line(g, `M${W * .22} ${H * .52}a${W * .28} ${H * .25} 0 1 1 ${W * .56} .2`, '#5e5348', 1.35, .85);
  dot(g, W * .5, H * .52, 1.8, '#4a403a', .85);
}

function drawNewsSide(g, W, H) {
  // Cream newsprint columns + bold coral paper band wrapped around center
  line(g, `M2 ${H * .28}H${W - 2}`, '#5c5268', 1.1, .65);
  line(g, `M2 ${H * .52}H${W - 2}`, '#5c5268', 1.0, .55);
  line(g, `M2 ${H * .76}H${W - 2}`, '#5c5268', 1.0, .6);
  cut(g, rect(W * .39, 0, W * .22, H, 41, .1), NEWS_BAND, { depth: 0, rim: .6, wash: .2 });
}

function drawBillFront(g, W, H, theme) {
  // Crisp folded envelope front face with diagonal flap & wax seal
  cut(g, rect(.5, .5, W - 1, H - 1, 51, .15), theme.fill, { depth: 0, rim: .9, wash: .25 });
  line(g, `M1.2 1.2L${W * .5} ${H * .58}L${W - 1.2} 1.2`, theme.fold, 1.25, .9);
  cut(g, oval(W * .5, H * .56, 2.2, 2.0), theme.seal, { depth: .4, rim: .7, wash: .15 });
}

function drawBillTop(g, W, H, theme) {
  // Visible from ALL 4 angles as envelope sticks out from mailbox mouth!
  cut(g, rect(.6, .6, W - 1.2, H - 1.2, 52, .15), theme.top, { depth: 0, rim: .95, wash: .2 });
  line(g, `M1.5 ${H * .36}H${W - 1.5}`, theme.fold, 1.1, .75);
  line(g, `M2.5 ${H * .68}H${W * .7}`, theme.fold, 1, .65);
  cut(g, oval(W * .8, H * .7, 1.8, 1.6), theme.seal, { depth: 0, rim: .5, wash: .1 });
}

export function mailboxModel(st = {}) {
  const news = Boolean(st?.news);
  const bill = cleanBill(st?.bill);
  const theme = bill ? BILL_THEME[bill] : null;
  const { w, d } = MAILBOX_SIZE;

  const parts = [
    // 1. Grounded cream stone-paper pedestal plinth on the sidewalk
    {
      b: [.14, .14, 0, .58, .58, .10],
      c: PLINTH,
      top0: '#f7eedb',
      top: (g, W, H) => {
        cut(g, rect(2.2, 2.2, W - 4.4, H - 4.4, 7, .2), '#eee2c9', FLAT);
        dot(g, 3.6, H - 3.6, 1.4, '#83a877', .85);
        dot(g, W - 3.8, 3.6, 1.2, '#b9a688', .7);
      },
    },
    // 2. Wooden collar base around post
    { b: [.24, .24, .10, .48, .48, .16], c: POST_DARK, top0: POST_WOOD },
    // 3. Sturdy paper-cut timber post
    {
      b: [.29, .29, .16, .43, .43, .51],
      c: POST_WOOD,
      top0: '#ba835a',
      front: drawWoodFace,
      right: drawWoodFace,
      back: drawWoodFace,
      left: drawWoodFace,
    },
    // 4. Open newspaper rack shelf under mailbox
    { b: [.15, .11, .51, .57, .57, .56], c: POST_DARK, top0: POST_WOOD },
    { b: [.15, .13, .56, .20, .55, .72], c: POST_WOOD },
    { b: [.52, .13, .56, .57, .55, .72], c: POST_WOOD },
  ];

  // 5. Optional rolled cream newspaper tucked cleanly inside under-box cubby (plump & readable from all 4 angles)
  if (news) {
    parts.push({
      b: [.20, 0, .56, .52, .72, .72],
      c: CREAM,
      top0: '#fffdf4',
      front: drawNewsEnd,
      back: drawNewsEnd,
      left: drawNewsSide,
      right: drawNewsSide,
      top: drawNewsSide,
    });
  }

  // 6. Main vintage-blue paper-cut mailbox housing (bright #fff8ee cut edges for instant tappable affordance)
  parts.push({
    b: [.14, .08, .72, .58, .56, 1.06],
    c: BOX_BLUE,
    top0: BOX_LIGHT,
    front: (g, W, H) => drawMailFront(g, W, H, Boolean(bill)),
    right: (g, W, H) => drawMailSide(g, W, H, true),
    left: (g, W, H) => drawMailSide(g, W, H, false),
    back: drawMailBack,
  });

  // 7. Two-tier pitched/arched paper-cut roof cap
  parts.push(
    {
      b: [.10, .04, 1.06, .61, .60, 1.13],
      c: ROOF_NAVY,
      top0: ROOF_CAP,
      top: (g, W, H) => {
        line(g, `M1.5 1.5H${W - 1.5}V${H - 1.5}`, RIM, 1.1, .7);
      },
    },
    {
      b: [.18, .06, 1.13, .54, .58, 1.22],
      c: ROOF_CAP,
      top0: BOX_LIGHT,
      top: (g, W, H) => {
        // Bright sunlit roof spine highlight
        line(g, `M${W * .5} 1.5V${H - 1.5}`, RIM, 1.7, .88);
      },
    },
  );

  // 8. Bill envelope protruding from front mouth (strictly separated from newspaper & roof)
  if (bill && theme) {
    parts.push({
      b: [.20, .56, .80, .52, .72, 1.01],
      c: theme.fill,
      top0: theme.top,
      front: (g, W, H) => drawBillFront(g, W, H, theme),
      top: (g, W, H) => drawBillTop(g, W, H, theme),
      left: (g, W, H) => line(g, `M1 ${H * .5}H${W - 1}`, theme.fold, 1, .6),
      right: (g, W, H) => line(g, `M1 ${H * .5}H${W - 1}`, theme.fold, 1, .6),
      free: (g, P) => {
        const [ex, ey] = P(.36, .68, .94);
        if (theme.glow) halo(g, ex, ey, 14, theme.glow, bill === 'red' ? .62 : .38);
      },
    });
  }

  // 9. Red flag: folded down when bill === null; raised high above roof (z = 1.35) when bill is active
  if (!bill) {
    parts.push({
      b: [.58, .14, .84, .64, .46, .93],
      c: FLAG_RED,
      top0: FLAG_HI,
      right: (g, W, H) => {
        cut(g, rect(1, 1.2, W * .42, H - 2.4, 61, .1), mix(FLAG_RED, '#7a1912', .15), FLAT);
        dot(g, W - 2.4, H * .5, 1.4, BRASS, .95);
      },
    });
  } else {
    // Pivot bracket under roof eave
    parts.push({ b: [.58, .28, .86, .62, .36, .94], c: BRASS, top0: '#ffe394' });
    // Tall raised crimson flag sticking clearly above the 1.22 U roof peak so all 4 camera angles see it immediately
    parts.push({
      b: [.62, .24, .86, .72, .42, 1.35],
      free: (g, P) => {
        const [bx, by] = P(.64, .32, .88);
        const [tx, ty] = P(.64, .32, 1.34);
        const [fx, fy] = P(.64, .18, 1.34);
        const [fx2, fy2] = P(.64, .18, 1.20);
        const [mx, my] = P(.64, .32, 1.20);
        if (theme.glow) halo(g, (tx + fx) * .5, (ty + fy2) * .5, 15, theme.glow, bill === 'red' ? .72 : .42);
        // Flagpole stem
        line(g, `M${bx} ${by}L${tx} ${ty}`, '#9a241b', 3.4, .95);
        line(g, `M${bx} ${by}L${tx} ${ty}`, FLAG_HI, 2.0, .95);
        // Crisp paper-cut red flag pennant
        cut(g, cutPoly([[tx, ty], [fx, fy], [fx2, fy2], [mx, my]], 67, .25, 6), FLAG_RED, CHIP);
        // Urgency dot on flag tip so white / yellow / red bills stay distinguishable even from behind (rot = 2)
        const cx = (tx + fx + fx2 + mx) * .25;
        const cy = (ty + fy + fy2 + my) * .25;
        cut(g, oval(cx, cy, 2.6, 2.4), theme.badge, { depth: .3, rim: .85, wash: .1 });
        if (bill === 'red') dot(g, cx, cy, 1.1, '#a42c22', .95);
        // Brass pivot rivet
        cut(g, oval(bx, by, 2.3, 2.2), BRASS, { depth: .5, rim: .9, wash: .1 });
      },
    });
  }

  return { w, d, pad: 16, shade: .65, parts };
}

// 24x24 hand-drawn line icons matching src/render/icons.js (stroke-width 2, round cap/join, fill none)
export const MAILBOX_ICONS = {
  mailbox: 'M4 14V9.5A4.5 4.5 0 0 1 8.5 5h7A4.5 4.5 0 0 1 20 9.5V14H4zM12.5 14V9.5A4.5 4.5 0 0 0 8.5 5M6.8 10h3M16 9V3.5h3.2V6H16M12 14v6.5M8.5 20.5h7',
  newspaper: 'M4 5h13v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5zM17 9h3v10a2 2 0 0 1-2 2h-3M7 8.5h7v3.5H7zM7 15h7M7 17.5h5',
};
