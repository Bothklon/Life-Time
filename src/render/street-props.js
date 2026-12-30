// 4-angle paper-cut street props (curbside trash bin & vintage streetlamps) built on src/render/kit.js + core/paper.js.
import { cut, dot, halo, line, mix, oval, rect } from '../../core/paper.js';

export const TRASH_SIZE = { w: .62, d: .62, h: .95 };
export const LAMP_SIZE = { w: .54, d: .54, h: 2.15 };

export function trashCanPos(spec) {
  const cols = spec?.cols ?? 11;
  const rows = spec?.rows ?? 10;
  const gx = spec?.gate?.x ?? Math.floor(cols / 2);
  return { x: Math.min(cols - 1.05, gx + 1.42), y: rows - .38 };
}

export function streetLampPositions(spec) {
  const cols = spec?.cols ?? 11;
  const rows = spec?.rows ?? 10;
  const isFountain = spec?.theme === 'fountain';
  // Left lamp steps slightly outward on fountain lots so it clears the ornamental fountain at x=1.4
  const lx = isFountain ? .36 : .48;
  const rx = cols - .48;
  const y = rows - .28;
  return [
    { id: 'lampL', x: lx, y },
    { id: 'lampR', x: rx, y },
  ];
}

export function trashCanKey(rot = 0) {
  const r = ((Number(rot) || 0) % 4 + 4) % 4;
  return `trashcan|r${r}`;
}

export function streetLampKey(lit = false, rot = 0) {
  const r = ((Number(rot) || 0) % 4 + 4) % 4;
  return `streetlamp|${lit ? 1 : 0}|r${r}`;
}

const PLINTH = '#e6d8bd';
const BIN_MAIN = '#7c8f94';
const BIN_LIGHT = '#99adb2';
const BIN_DARK = '#5b6c72';
const RIM = '#fff8ee';
const IRON = '#35415a';
const IRON_HI = '#4e5f80';
const BRASS = '#e8bd5c';
const FLAT = { depth: 0, rim: .55 };

function drawRibbedBin(g, W, H) {
  cut(g, rect(1.2, 1.2, W - 2.4, H - 2.4, 17, .2), BIN_MAIN, FLAT);
  for (let i = 1; i <= 3; i++) {
    const x = W * (i / 4);
    line(g, `M${x} 2.2V${H - 2.2}`, BIN_DARK, 1.35, .65);
    line(g, `M${x + 1.1} 2.2V${H - 2.2}`, RIM, .75, .42);
  }
  // Horizontal reinforcement band
  line(g, `M1.5 ${H * .22}H${W - 1.5}`, BIN_DARK, 1.2, .55);
  line(g, `M1.5 ${H * .78}H${W - 1.5}`, BIN_DARK, 1.2, .55);
}

export function trashCanModel() {
  const { w, d } = TRASH_SIZE;
  return {
    w,
    d,
    pad: 12,
    shade: .58,
    parts: [
      // Grounded sidewalk stone pad matching the mailbox plinth
      {
        b: [.10, .10, 0, .52, .52, .08],
        c: PLINTH,
        top0: '#f7eedb',
        top: (g, W, H) => cut(g, rect(2, 2, W - 4, H - 4, 9, .2), '#eee2c9', FLAT),
      },
      // Ribbed galvanized metal paper-cut bin body
      {
        b: [.13, .13, .08, .49, .49, .76],
        c: BIN_MAIN,
        top0: BIN_DARK,
        front: drawRibbedBin,
        right: drawRibbedBin,
        back: drawRibbedBin,
        left: drawRibbedBin,
      },
      // Side grip handles (readable from all 4 angles)
      { b: [.08, .24, .56, .14, .38, .65], c: BIN_DARK, top0: BIN_LIGHT },
      { b: [.48, .24, .56, .54, .38, .65], c: BIN_DARK, top0: BIN_LIGHT },
      // Overhanging beveled lid
      {
        b: [.09, .09, .76, .53, .53, .86],
        c: BIN_LIGHT,
        top0: '#b2c3c7',
        top: (g, W, H) => {
          cut(g, rect(2.4, 2.4, W - 4.8, H - 4.8, 13, .2), BIN_LIGHT, FLAT);
          line(g, `M2 2H${W - 2}V${H - 2}`, RIM, 1.1, .75);
        },
      },
      // Lid top handle arch
      { b: [.24, .27, .86, .38, .35, .94], c: BIN_DARK, top0: RIM },
    ],
  };
}

function drawLanternPane(g, W, H, lit) {
  const glass = lit ? '#fff2b0' : '#b4d6e0';
  const frame = IRON;
  cut(g, rect(1.6, 1.6, W - 3.2, H - 3.2, 27, .15), glass, { depth: 0, rim: lit ? .95 : .7, wash: .25 });
  line(g, `M1.6 1.6H${W - 1.6}V${H - 1.6}H1.6Z`, frame, 1.6, .95);
  line(g, `M${W * .5} 1.6V${H - 1.6}`, frame, 1.1, .8);
  if (lit) {
    dot(g, W * .5, H * .52, 2.6, '#ffffff', .95);
    halo(g, W * .5, H * .52, Math.max(W, H) * .72, '255,214,120', .55);
  }
}

export function streetLampModel(lit = false) {
  const { w, d } = LAMP_SIZE;
  return {
    w,
    d,
    pad: 16,
    shade: .55,
    parts: [
      // Stone curb pad
      { b: [.11, .11, 0, .43, .43, .08], c: PLINTH, top0: '#f7eedb' },
      // Cast-iron stepped pedestal base
      { b: [.16, .16, .08, .38, .38, .30], c: IRON, top0: IRON_HI },
      // Tapered lamp post
      {
        b: [.22, .22, .30, .32, .32, 1.56],
        c: IRON,
        top0: IRON_HI,
        front: (g, W, H) => line(g, `M1.2 1V${H - 1}`, RIM, .8, .35),
        right: (g, W, H) => line(g, `M1.2 1V${H - 1}`, RIM, .8, .35),
      },
      // Ornamental crossbar collar
      { b: [.14, .21, 1.46, .40, .33, 1.54], c: IRON_HI, top0: BRASS },
      // Lantern cradle base
      { b: [.15, .15, 1.56, .39, .39, 1.64], c: IRON, top0: IRON_HI },
      // Glazed lantern housing (lights up warm amber at dusk/night)
      {
        b: [.14, .14, 1.64, .40, .40, 1.98],
        c: lit ? '#fae08a' : '#9cc2cf',
        top0: lit ? '#fff8d4' : '#cce4ec',
        front: (g, W, H) => drawLanternPane(g, W, H, lit),
        right: (g, W, H) => drawLanternPane(g, W, H, lit),
        back: (g, W, H) => drawLanternPane(g, W, H, lit),
        left: (g, W, H) => drawLanternPane(g, W, H, lit),
      },
      // Lantern cap & finial
      {
        b: [.10, .10, 1.98, .44, .44, 2.06],
        c: IRON,
        top0: IRON_HI,
        top: (g, W, H) => {
          line(g, `M1.5 1.5H${W - 1.5}V${H - 1.5}`, RIM, 1, .6);
          dot(g, W * .5, H * .5, 1.8, BRASS, .95);
        },
      },
      { b: [.23, .23, 2.06, .31, .31, 2.15], c: BRASS, top0: '#fff2b8' },
    ],
  };
}
