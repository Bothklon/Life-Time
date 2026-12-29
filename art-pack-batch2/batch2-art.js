// Batch 2 Paper-Cut Art Pack: Burglar Alarm (normal + alert state) & 5 Classic NPC Paper-Doll Costumes.
// Drop-in compatible with core/paper.js, src/render/kit.js, src/render/furniture.js, and src/render/doll.js.
import { cut, dot, halo, line, mix, oval, path, rect, round } from '../core/paper.js';
import { drawDoll } from '../src/render/doll.js';

const INKY = '#2e2744', BRASS = '#e6bf62', CRIMSON = '#c84232', CREAM = '#fbf3e2';
const flat = { depth: 0, rim: .55 }, chip = { depth: 1.3, rim: .85 }, o = { depth: 1.6, rim: .85 };

// 1. Burglar Alarm (wall/post-mounted paper-cut siren box; supports { alert: true } pulsing waves + glow)
export function alarmModel({ alert = false } = {}) {
  return {
    w: 1, d: 1, shade: .35, pad: alert ? 24 : 14,
    parts: [
      // Slim mounting post / wall bracket
      { b: [.44, .12, 0, .56, .22, 1.38], c: '#6b7285' },
      // Cream-slate metal alarm box
      { b: [.24, .1, 1.02, .76, .34, 1.46], c: '#e8dfcd', front: (g, W, H) => {
        cut(g, round(2, 2, W - 4, H - 4, 3), '#f6ecd8', flat);
        // Speaker grille slats
        for (let y = 5; y <= 11; y += 2.6) line(g, `M4 ${y}H${W - 4}`, '#5a6073', 1.1, .8);
        // Status LED
        dot(g, W / 2, H - 4, 2, alert ? CRIMSON : '#3f8078');
      } },
      // Red warning beacon dome on top
      { b: [.36, .14, 1.46, .64, .32, 1.64], free: (g, P) => {
        const [x, y] = P(.5, .24, 1.52);
        if (alert) halo(g, x, y - 4, 24, '235,72,62', .85);
        cut(g, path(`M${x - 7} ${y + 2}Q${x - 7} ${y - 10} ${x} ${y - 10}Q${x + 7} ${y - 10} ${x + 7} ${y + 2}Z`, x - 7, y - 10, 14, 12), alert ? '#e84c3d' : '#b84f36', chip);
        dot(g, x - 2, y - 5.5, 1.6, '#fff8ee', .85);
        if (alert) {
          // Paper-cut siren sound wave arcs
          line(g, `M${x - 13} ${y - 8}q-4 5 0 10`, '#f6c95f', 2, .95);
          line(g, `M${x - 18} ${y - 11}q-5 8 0 16`, '#e84c3d', 1.8, .85);
          line(g, `M${x + 13} ${y - 8}q4 5 0 10`, '#f6c95f', 2, .95);
          line(g, `M${x + 18} ${y - 11}q5 8 0 16`, '#e84c3d', 1.8, .85);
        }
      } },
    ],
  };
}

// 2. 5 Classic NPC Base Looks (valid people.json indices + npcRole tag)
export const NPC_PRESETS = {
  maid: {
    label: 'แม่บ้าน',
    rate: '฿10/ชม.',
    look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 6, bottom: 2, bottomColor: 2, shoes: 0, shoeColor: 1, npcRole: 'maid' },
  },
  gardener: {
    label: 'คนสวน',
    rate: '฿10/ชม.',
    look: { skin: 2, hairColor: 0, hair: 0, hat: 0, top: 1, topColor: 5, bottom: 0, bottomColor: 1, shoes: 2, shoeColor: 0, npcRole: 'gardener' },
  },
  repairman: {
    label: 'ช่างซ่อม',
    rate: '฿50/ชม.',
    look: { skin: 1, hairColor: 1, hair: 0, hat: 4, top: 5, topColor: 7, bottom: 0, bottomColor: 0, shoes: 2, shoeColor: 1, npcRole: 'repairman' },
  },
  burglar: {
    label: 'ขโมย!',
    rate: 'กลางคืน',
    look: { skin: 1, hairColor: 0, hair: 0, hat: 0, top: 2, topColor: 7, bottom: 0, bottomColor: 2, shoes: 2, shoeColor: 1, npcRole: 'burglar' },
  },
  police: {
    label: 'ตำรวจ',
    rate: 'จับขโมย',
    look: { skin: 2, hairColor: 0, hair: 0, hat: 0, top: 5, topColor: 7, bottom: 0, bottomColor: 2, shoes: 2, shoeColor: 1, npcRole: 'police' },
  },
};

// 3. Role-Specific Paper-Cut Headgear & Costume Accents (draws cleanly on top of drawHead / drawDoll)
export function drawNpcHeadAccent(g, role, { back = false } = {}) {
  if (!role) return;
  if (role === 'maid') {
    // Crisp white ruffled paper-cut maid headband
    cut(g, path('M-13 -7Q0 -20 13 -7Q6 -11 0 -11Q-6 -11 -13 -7Z', -13, -18, 26, 12), '#fffaf0', o);
    line(g, 'M-10 -9Q0 -15 10 -9', '#d8cdb8', 1, .75);
  } else if (role === 'gardener') {
    // Wide-brim paper-cut straw sunhat + sage ribbon
    cut(g, oval(0, -10.5, 19.5, 5.2, -.05), '#e4c278', o);
    cut(g, path('M-11 -10C-11 -21 11 -21 11 -10Z', -11, -21, 22, 11), '#ebd08d', o);
    cut(g, round(-10.5, -13.2, 21, 3.2, 1.4), '#5d8250', flat);
  } else if (role === 'burglar') {
    // Dark charcoal knit beanie + classic Classic domino eye mask
    cut(g, path('M-13.5 -6C-13.5 -21 13.5 -21 13.5 -6Z', -13.5, -21, 27, 15), '#2c2938', o);
    cut(g, round(-14, -9.5, 28, 4.5, 2), '#3c384c', flat);
    if (!back) {
      cut(g, path('M-10 0.5Q0 -2 11 0.5L10 6Q5 7.5 1.5 5Q-3 7.5 -9 6Z', -10, -2, 21, 9), '#1f1c2b', { depth: .8, rim: .4 });
      dot(g, -3, 3, 1.3, '#fff8ee'); dot(g, 6, 3, 1.3, '#fff8ee');
    }
  } else if (role === 'police') {
    // Peaked navy police cap + gold emblem
    cut(g, path('M-14 -7L-12 -18Q0 -21 12 -18L14 -7Z', -14, -21, 28, 14), '#2c3d63', o);
    cut(g, round(-13.5, -9, 27, 3, 1.2), '#1c243d', flat);
    if (!back) {
      cut(g, path('M-6 -6.5Q6 -8.5 16 -4.5Q8 -1.5 -5 -4.5Z', -6, -8.5, 22, 7), '#161b33', o);
      dot(g, 1.5, -13.5, 2.3, BRASS);
    }
  }
}

export function drawNpcBodyAccent(g, role, { back = false } = {}) {
  if (!role || back) return;
  if (role === 'burglar') {
    // High-contrast charcoal stripes over cream torso
    for (let y = -17; y < 1; y += 5.5) cut(g, rect(-8.5, y, 17, 2.6, 2), '#262333', flat);
  } else if (role === 'police') {
    // Brass police badge + dark tie
    line(g, 'M0 -15V-3', '#1f2842', 2.2, .9);
    dot(g, 4.8, -11.5, 2.1, BRASS);
  } else if (role === 'repairman') {
    // Leather tool belt + brass buckle
    cut(g, round(-9.5, -4, 19, 3.6, 1.2), '#6f4834', flat);
    cut(g, round(-2.2, -4.2, 4.4, 4, .8), BRASS, flat);
  } else if (role === 'maid') {
    // Crisp white apron bib + bow accent
    cut(g, round(-6, -13, 12, 13, 2), '#fffaf0', flat);
    line(g, 'M-6 -12.5H6', '#d8cdb8', 1, .8);
  }
}

// Helper for previewing complete Batch 2 NPC Paper-Doll (feet at 0,0)
export function drawNpcDoll(g, look, opt = {}) {
  drawDoll(g, look, opt);
  if (look.npcRole) {
    g.save(); g.translate(0, -15); drawNpcBodyAccent(g, look.npcRole, opt); g.restore();
    g.save(); g.translate(0, -47); drawNpcHeadAccent(g, look.npcRole, opt); g.restore();
  }
}

export { mix };
