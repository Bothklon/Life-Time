// Batch 3 Paper-Cut Art Pack: Crib (calm/crying), Tombstone, Urn, Child Paper-Doll, Social Worker, Grim Reaper & Ghost.
// Drop-in compatible with core/paper.js, src/render/kit.js, src/render/furniture.js, and src/render/doll.js.
import { cut, dot, halo, line, mix, oval, path, rect, round } from '../core/paper.js';
import { drawDoll } from '../src/render/doll.js';

const WOOD = '#b57d52', CREAM = '#fbf3e2', INKY = '#2e2744', BRASS = '#e6bf62';
const flat = { depth: 0, rim: .55 }, chip = { depth: 1.3, rim: .85 }, o = { depth: 1.6, rim: .85 };
const posts = (w, d, h, c, t = .08, i = .06) => [
  [i, i], [w - i - t, i], [i, d - i - t], [w - i - t, d - i - t],
].map(([x, y]) => ({ b: [x, y, 0, x + t, y + t, h], c }));

// 1. Baby Crib (supports { baby: true, crying: true })
export function cribModel({ baby = true, crying = false } = {}) {
  const parts = [
    ...posts(1, 1, .86, WOOD, .08, .06),
    { b: [.08, .08, .18, .92, .92, .34], c: WOOD },
    { b: [.12, .12, .34, .88, .88, .44], c: CREAM },
    // Pastel quilted baby blanket
    { b: [.12, .42, .44, .88, .88, .52], c: '#f2c3a7', top: (g, W, H) => {
      cut(g, rect(0, 0, W, 6, 3), '#f7e5b4', flat);
      for (let i = 0; i < 3; i++) dot(g, 7 + i * 10, 14, 1.8, '#fff8ee', .9);
    } },
    // Slatted front & side rails
    { b: [.08, .86, .34, .92, .94, .82], c: '#c99364', front: (g, W, H) => {
      cut(g, rect(2, 3, W - 4, H - 6, 2), '#fdf4e1', { depth: 0, rim: 0 });
      for (let x = 5; x < W - 4; x += 6) line(g, `M${x} 2V${H - 2}`, WOOD, 2.2, .95);
    } },
    // Hanging paper-cut star mobile
    { b: [.46, .08, .82, .54, .52, 1.24], free: (g, P) => {
      const [bx, by] = P(.5, .14, .82), [tx, ty] = P(.5, .42, 1.22);
      line(g, `M${bx} ${by}Q${bx} ${ty} ${tx} ${ty}`, '#8d5a3b', 1.6, .85);
      line(g, `M${tx} ${ty}V${ty + 9}`, '#fff8ee', 1, .8);
      cut(g, oval(tx, ty + 11, 4.5, 4.2), BRASS, chip);
    } },
  ];
  if (baby) {
    parts.push({
      b: [.3, .18, .44, .7, .48, .66],
      free: (g, P) => {
        const [x, y] = P(.5, .34, .52);
        cut(g, oval(x, y - 4, 8.5, 8), '#f3cfae', o);
        // Tiny curl of hair
        line(g, `M${x - 2} ${y - 12}q3 -4 5 0`, '#6b4331', 1.6);
        // Rosy cheeks
        dot(g, x - 4.5, y - 2, 1.8, '#dd6f63', .45); dot(g, x + 4.5, y - 2, 1.8, '#dd6f63', .45);
        if (crying) {
          // Squinting eyes + open crying mouth + paper-cut teardrops & alert arcs
          line(g, `M${x - 4.5} ${y - 5}l2.5 1.5l-2.5 1.5M${x + 4.5} ${y - 5}l-2.5 1.5l2.5 1.5`, INKY, 1.3);
          cut(g, oval(x, y - 1, 2.8, 2.3), '#c44638', flat);
          dot(g, x - 7, y - 3, 1.8, '#79b8d1'); dot(g, x + 7.5, y - 2.5, 1.8, '#79b8d1');
          line(g, `M${x - 13} ${y - 13}q-3 4 0 8M${x + 13} ${y - 13}q3 4 0 8`, '#e88236', 1.7, .9);
        } else {
          // Peaceful sleeping eyes + smile
          line(g, `M${x - 4} ${y - 4.5}q1.6 1.5 3.2 0M${x + 1} ${y - 4.5}q1.6 1.5 3.2 0`, INKY, 1.2);
          line(g, `M${x - 1.5} ${y - 1.5}q1.5 1.5 3 0`, '#7c3f3a', 1.1);
        }
      },
    });
  }
  return { w: 1, d: 1, shade: .65, pad: crying ? 22 : 16, parts };
}

// 2. Cozy Paper-Cut Tombstone (outdoor) & Urn (indoor)
export function tombstoneModel() {
  return {
    w: 1, d: 1, shade: .6, pad: 14,
    parts: [
      { b: [.18, .22, 0, .82, .78, .14], c: '#7a828f' },
      { b: [.24, .34, .14, .76, .64, .92], c: '#9ba3b0', front: (g, W, H) => {
        cut(g, round(3, 3, W - 6, H - 6, 6), '#adb5c2', flat);
        // Star/heart memorial carving
        dot(g, W / 2, H * .34, 3.2, '#6d7585');
        line(g, `M6 ${H * .58}H${W - 6}M8 ${H * .72}H${W - 8}`, '#6d7585', 1.3, .8);
      } },
      // Small paper marigold & moss at base (cozy storybook touch)
      { b: [.52, .64, .14, .82, .86, .34], free: (g, P) => {
        const [x, y] = P(.64, .76, .14);
        cut(g, oval(x - 6, y, 7, 3.5), '#5a8f6a', flat);
        dot(g, x + 2, y - 4, 3.2, '#e6a84c');
        dot(g, x + 2, y - 4, 1.3, '#fff3d1');
      } },
    ],
  };
}

export function urnModel() {
  return {
    w: 1, d: 1, shade: .45, pad: 12,
    parts: [
      { b: [.28, .28, 0, .72, .72, .12], c: '#6f4834' },
      { b: [.32, .32, .12, .68, .68, .82], free: (g, P) => {
        const [x, y] = P(.5, .5, .14);
        cut(g, path(`M${x - 7} ${y}Q${x - 12} ${y - 12} ${x - 6} ${y - 22}H${x + 6}Q${x + 12} ${y - 12} ${x + 7} ${y}Z`, x - 12, y - 22, 24, 22), '#526585', chip);
        line(g, `M${x - 9} ${y - 12}H${x + 9}`, BRASS, 1.8, .9);
        cut(g, oval(x, y - 22, 7, 2.8), BRASS, chip);
        dot(g, x, y - 26, 2.4, BRASS);
      } },
    ],
  };
}

// 3. Batch 3 Character Presets (Child + Social Worker + Grim Reaper + Ghost)
export const BATCH3_PRESETS = {
  child: {
    label: 'วัยเด็ก (เกรด A)',
    sub: 'รถโรงเรียน 08:00',
    isChild: true,
    look: { skin: 0, hairColor: 1, hair: 1, hat: 0, top: 0, topColor: 2, bottom: 1, bottomColor: 0, shoes: 0, shoeColor: 2 },
  },
  social_worker: {
    label: 'นักสังคมสงเคราะห์',
    sub: 'ดูแลเด็ก / รับเลี้ยง',
    look: { skin: 1, hairColor: 0, hair: 2, hat: 5, top: 4, topColor: 4, bottom: 2, bottomColor: 2, shoes: 0, shoeColor: 1, npcRole: 'social_worker' },
  },
  grim_reaper: {
    label: 'ยมทูต',
    sub: 'ตำนานคลาสสิก',
    look: { skin: 0, hairColor: 0, hair: 0, hat: 0, top: 3, topColor: 7, bottom: 0, bottomColor: 2, shoes: 2, shoeColor: 1, npcRole: 'grim_reaper' },
  },
  ghost: {
    label: 'ผีเที่ยงคืน',
    sub: 'โผล่เวลา 00:00',
    look: { skin: 0, hairColor: 4, hair: 3, hat: 0, top: 3, topColor: 6, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0, npcRole: 'ghost' },
  },
};

// 4. Child Paper-Doll (0.78x body, 0.88x head + cute paper school backpack)
export function drawChildDoll(g, look, opt = {}) {
  g.save();
  g.scale(.78, .78);
  // Small school backpack peeking behind shoulders
  if (!opt.back) {
    cut(g, round(-11, -34, 22, 17, 4), '#c4644a', o);
    cut(g, round(-9, -32, 18, 6, 2), '#e6bf62', flat);
  }
  drawDoll(g, look, opt);
  g.restore();
}

// 5. Batch 3 Special NPCs (Social Worker, Grim Reaper, Translucent Ghost)
export function drawBatch3Doll(g, look, opt = {}) {
  const role = look.npcRole;
  if (role === 'grim_reaper') {
    // Storybook paper-cut hooded cloak + curved paper scythe
    cut(g, path('M-15 -2Q-12 -34 0 -40Q12 -34 15 -2Q8 3 0 1Q-8 3 -15 -2Z', -15, -40, 30, 44), '#232036', o);
    cut(g, path('M-9 -4L-6 -32H6L9 -4Z', -9, -32, 18, 28), '#35314f', flat);
    // Hood
    cut(g, path('M-14 -39C-16 -62 16 -62 14 -39Q0 -34 -14 -39Z', -16, -62, 32, 28), '#2c2842', o);
    cut(g, oval(0, -45, 9, 9.5), '#131120', flat);
    // Tiny warm glowing eyes (playful, not gory)
    dot(g, -3.2, -45, 1.8, '#f6c95f'); dot(g, 3.8, -45, 1.8, '#f6c95f');
    // Paper scythe
    line(g, 'M13 -2L17 -58', '#6f4834', 2.6, .95);
    cut(g, path('M17 -58Q3 -62 -2 -49Q8 -54 17 -52Z', -2, -62, 20, 14), '#cfd6e2', chip);
    return;
  }
  if (role === 'ghost') {
    g.save();
    halo(g, 0, -32, 30, '168,230,224', .65);
    g.globalAlpha = .78;
    // Floating wavy paper-cut spirit body
    cut(g, path('M-13 -10C-15 -34 -11 -56 0 -58C11 -56 15 -34 13 -10Q9 -4 5 -9Q0 -3 -5 -9Q-9 -4 -13 -10Z', -15, -58, 30, 56), '#c9ebe6', o);
    dot(g, -3.5, -42, 1.9, '#31456a'); dot(g, 4, -42, 1.9, '#31456a');
    dot(g, -6.5, -38.5, 2.2, '#e8a2a8', .45); dot(g, 7, -38.5, 2.2, '#e8a2a8', .45);
    cut(g, oval(.5, -36.5, 2.4, 3), '#4b6587', flat);
    g.restore();
    return;
  }
  // Social Worker uses standard doll + clipboard prop
  drawDoll(g, look, opt);
  if (role === 'social_worker') {
    cut(g, round(7, -30, 11, 14, 2), '#8d5a3b', chip);
    cut(g, round(8.5, -28, 8, 10.5, 1), '#fffaf0', flat);
    line(g, 'M10 -25H15M10 -22H14', '#5f5272', 1);
  }
}

export { mix };
