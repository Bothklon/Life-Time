// 16 Pet Furniture items as folded watercolor paper-cut models (Phase 2, v0.8.35).
// Same model format as M in src/render/furniture.js: 4-way rotatable, baked once per state, zero runtime filters.
import { cut, dot, line, mix, oval, path, rect, round } from '../../core/paper.js';

const WOOD = '#b4825a', WALNUT = '#764e38', CREAM = '#f6ebd4', INKY = '#3a3350';
const SAGE = '#7fa68a', CORAL = '#d97262', SKY = '#7fa8c4', GOLD = '#e3b04b', PALE = '#f7e09c';
const STEEL = '#bfc8d4', BLUSH = '#e49da4', ROPE = '#d4b37f', SAND = '#e3d0a8';
const flat = { depth: 0, rim: .5 }, chip = { depth: 1.2, rim: .8 };
const poly = (g, d, x, y, w, h, c, o = chip) => cut(g, path(d, x, y, w, h), c, o);

export const PET_MODELS = {
  // 1. ชามข้าวกระดาษ (45 บ.)
  pet_bowl_paper: ({ empty } = {}) => ({ w: 1, d: 1, shade: .35, pad: 8, parts: [
    { b: [.24, .24, 0, .76, .76, .24], free: (g, P) => {
      const [x, y] = P(.5, .5, .04);
      cut(g, oval(x, y + 2, 13, 7), '#d9c6a3', chip);
      cut(g, path(`M${x - 11} ${y - 4}L${x - 13} ${y + 3}Q${x} ${y + 9} ${x + 13} ${y + 3}L${x + 11} ${y - 4}Z`, x - 13, y - 4, 26, 13), '#d88c68', chip);
      cut(g, oval(x, y - 4, 11, 5.2), CREAM, flat);
      if (!empty) {
        cut(g, oval(x, y - 4.5, 8.2, 3.8), '#9b633c', flat);
        for (const [dx, dy] of [[-3, -5], [2, -4], [0, -6], [4, -5.5]]) dot(g, x + dx, y + dy, 1.3, '#6d4126');
      }
    } },
  ] }),

  // 2. ชามข้าวคู่สแตนเลส (110 บ.)
  pet_bowl_steel: ({ empty } = {}) => ({ w: 1, d: 1, shade: .4, pad: 8, parts: [
    { b: [.12, .26, 0, .88, .74, .14], c: WOOD, top0: '#d8b48c' },
    { b: [.16, .3, .14, .84, .7, .26], free: (g, P) => {
      const [x1, y1] = P(.32, .5, .14), [x2, y2] = P(.68, .5, .14);
      cut(g, oval(x1, y1, 8.2, 4.4), STEEL, chip);
      cut(g, oval(x1, y1 - 1, 6.4, 3.2), empty ? '#8d99a8' : '#8f5a38', flat);
      cut(g, oval(x2, y2, 8.2, 4.4), STEEL, chip);
      cut(g, oval(x2, y2 - 1, 6.4, 3.2), '#7eb8d6', flat);
      dot(g, x2 - 1.5, y2 - 1.6, 1.2, '#eef8ff');
    } },
  ] }),

  // 3. เครื่องให้อาหารอัตโนมัติ (320 บ.)
  pet_feeder_auto: () => ({ w: 1, d: 1, shade: .55, pad: 10, parts: [
    { b: [.18, .22, 0, .82, .84, .18], c: '#e8e0cf', top0: CREAM },
    { b: [.24, .22, .18, .76, .58, .88], c: '#f2ead8', front: (g, W, H) => {
      cut(g, round(4, 4, W - 8, H * .56, 4), '#a8c2d2', flat);
      cut(g, round(6, H * .34, W - 12, H * .22, 2), '#9c6640', flat);
      dot(g, W * .5, H * .75, 2.5, SAGE);
    } },
    { b: [.22, .2, .88, .78, .6, .96], c: SAGE, top0: '#a3c4aa' },
    { b: [.28, .58, .08, .72, .84, .22], free: (g, P) => {
      const [x, y] = P(.5, .72, .14);
      cut(g, oval(x, y, 8.5, 4.5), STEEL, chip);
      cut(g, oval(x, y - 1, 6.5, 3), '#945d3a', flat);
    } },
  ] }),

  // 4. เบาะผ้าฝ้าย (80 บ.)
  pet_bed_cotton: () => ({ w: 1, d: 1, shade: .35, pad: 8, parts: [
    { b: [.1, .14, 0, .9, .86, .22], free: (g, P) => {
      const [x, y] = P(.5, .5, .06);
      cut(g, oval(x, y + 1, 18.5, 11.5), '#8ea89b', chip);
      cut(g, oval(x, y - 1.5, 15.5, 9), '#f4ead6', flat);
      line(g, `M${x - 10} ${y - 1}Q${x} ${y + 3} ${x + 10} ${y - 1}`, '#cbbca0', 1.1, .7);
      dot(g, x, y - 1.5, 1.8, '#c97c6b');
    } },
  ] }),

  // 5. บ้านหมาไม้กระดาษ (190 บ.)
  pet_house_wood: () => ({ w: 1, d: 1, shade: .7, pad: 12, parts: [
    { b: [.12, .12, 0, .88, .86, .66], c: '#cfa274', front: (g, W, H) => {
      poly(g, `M${W * .26} ${H}V${H * .44}Q${W * .5} ${H * .14} ${W * .74} ${H * .44}V${H}Z`, W * .24, H * .14, W * .52, H * .86, '#3b2b26', flat);
      cut(g, round(W * .32, 3, W * .36, 6, 2), CREAM, flat);
    } },
    { b: [.06, .08, .64, .94, .9, 1.02], free: (g, P) => {
      const [lx, ly] = P(.06, .88, .64), [rx, ry] = P(.94, .88, .64), [tx, ty] = P(.5, .5, 1.05), [bx, by] = P(.06, .08, .64), [brx, bry] = P(.94, .08, .64);
      poly(g, `M${lx} ${ly}L${tx} ${ty}L${bx} ${by}Z`, Math.min(lx, bx, tx), Math.min(ly, by, ty), 40, 32, '#c8604c', chip);
      poly(g, `M${rx} ${ry}L${tx} ${ty}L${brx} ${bry}Z`, Math.min(rx, brx, tx), Math.min(ry, bry, ty), 40, 32, '#b24f3d', chip);
      poly(g, `M${lx} ${ly}L${tx} ${ty}L${rx} ${ry}Z`, Math.min(lx, rx, tx), Math.min(ly, ry, ty), 44, 30, '#d8705a', chip);
    } },
  ] }),

  // 6. เตียงเจ้าหญิงสี่ขา (350 บ.)
  pet_bed_royal: () => ({ w: 1, d: 1, shade: .55, pad: 10, parts: [
    { b: [.1, .12, 0, .9, .88, .22], c: WALNUT, top0: BLUSH },
    { b: [.1, .12, .22, .9, .24, .66], c: BLUSH, front: (g, W, H) => {
      cut(g, oval(W * .5, H * .36, W * .28, H * .28), '#f4cbd0', flat);
      dot(g, W * .5, H * .26, 2.5, GOLD);
    } },
    { b: [.18, .26, .18, .82, .8, .32], free: (g, P) => {
      const [x, y] = P(.5, .54, .24);
      cut(g, oval(x, y, 14, 8), '#f8e6ea', chip);
      cut(g, oval(x - 4, y - 3, 5.5, 3.2), GOLD, flat);
    } },
  ] }),

  // 7. กระบะทรายแมว (75 บ.)
  pet_litter_box: ({ dirty } = {}) => ({ w: 1, d: 1, shade: .4, pad: 8, parts: [
    { b: [.14, .18, 0, .86, .82, .24], c: SKY, top: (g, W, H) => {
      cut(g, round(3, 3, W - 6, H - 6, 3), dirty ? '#b5a37e' : SAND, flat);
      for (const [dx, dy] of [[.28, .4], [.55, .62], [.7, .35]]) dot(g, W * dx, H * dy, dirty ? 2.4 : 1.3, dirty ? '#7d6846' : '#c6b188');
    } },
  ] }),

  // 8. กระบะทรายมีโดม (180 บ.)
  pet_litter_dome: ({ dirty } = {}) => ({ w: 1, d: 1, shade: .55, pad: 10, parts: [
    { b: [.12, .14, 0, .88, .86, .24], c: '#7fa8b8', top0: SAND },
    { b: [.14, .16, .24, .86, .84, .74], c: '#eef3f5', front: (g, W, H) => {
      cut(g, round(W * .25, H * .22, W * .5, H * .72, 6), dirty ? '#6f6250' : '#4a5d6c', flat);
      cut(g, round(W * .34, 3, W * .32, 4, 2), '#7fa8b8', flat);
    } },
  ] }),

  // 9. อ่างอาบน้ำสี่ขา (220 บ.)
  pet_tub: () => ({ w: 1, d: 1, shade: .5, pad: 10, parts: [
    { b: [.1, .16, 0, .9, .84, .48], c: '#f4efe6', top: (g, W, H) => {
      cut(g, round(3.5, 3.5, W - 7, H - 7, 5), '#8bc2d8', flat);
      for (const [bx, by, r] of [[.3, .45, 3.4], [.55, .36, 4.2], [.68, .62, 3]]) cut(g, oval(W * bx, H * by, r, r * .85), '#ffffff', flat);
    } },
    { b: [.44, .12, .48, .56, .2, .74], c: STEEL },
  ] }),

  // 10. ลูกบอลยาง (35 บ.)
  pet_ball: () => ({ w: 1, d: 1, shade: .25, pad: 8, parts: [
    { b: [.34, .34, 0, .66, .66, .34], free: (g, P) => {
      const [x, y] = P(.5, .5, .14);
      cut(g, oval(x, y, 8.2, 8.2), CORAL, chip);
      line(g, `M${x - 6} ${y - 2}Q${x} ${y + 3} ${x + 6} ${y - 2}`, CREAM, 2, .85);
      dot(g, x - 2.6, y - 3.2, 2, '#fff5eb');
    } },
  ] }),

  // 11. ไม้ตกแมว (40 บ.)
  pet_wand: () => ({ w: 1, d: 1, shade: .25, pad: 10, parts: [
    { b: [.3, .3, 0, .7, .7, .82], free: (g, P) => {
      const [x0, y0] = P(.32, .62, .05), [x1, y1] = P(.68, .35, .75);
      cut(g, oval(x0, y0 + 2, 7.5, 4), WOOD, chip);
      line(g, `M${x0} ${y0}L${x1} ${y1}`, '#a8764c', 2.4);
      line(g, `M${x1} ${y1}Q${x1 + 5} ${y1 + 10} ${x1 + 2} ${y1 + 18}`, '#d6c6a8', 1.2);
      cut(g, oval(x1 + 2, y1 + 20, 4.5, 3.2, .4), CORAL, chip);
      cut(g, oval(x1 + 5, y1 + 22, 3.8, 2.5, -.3), PALE, flat);
    } },
  ] }),

  // 12. เสาลับเล็บ (95 บ.)
  pet_scratcher: () => ({ w: 1, d: 1, shade: .45, pad: 10, parts: [
    { b: [.18, .18, 0, .82, .82, .12], c: WOOD, top0: '#d8b48c' },
    { b: [.38, .38, .12, .62, .62, .92], c: ROPE, front: (g, W, H) => {
      for (let y = 4; y < H - 2; y += 5) line(g, `M1 ${y}H${W - 1}`, '#b08b55', 1.1, .7);
    } },
    { b: [.32, .32, .92, .68, .68, 1.0], c: SAGE, top0: '#a5c7ad' },
  ] }),

  // 13. คอนโดแมว 3 ชั้น (340 บ.)
  pet_cat_tree: () => ({ w: 1, d: 1, shade: .65, pad: 14, parts: [
    { b: [.1, .1, 0, .9, .9, .12], c: '#cbb494', top0: CREAM },
    { b: [.22, .22, .12, .38, .38, .72], c: ROPE },
    { b: [.62, .56, .12, .78, .72, 1.12], c: ROPE },
    { b: [.14, .14, .68, .72, .7, 1.1], c: '#d8bfa0', front: (g, W, H) => {
      cut(g, oval(W * .5, H * .56, W * .28, H * .3), '#4a3a30', flat);
    } },
    { b: [.46, .42, 1.12, .92, .88, 1.22], c: SAGE, top0: '#a5c7ad' },
    { b: [.18, .18, 1.1, .34, .34, 1.56], c: ROPE },
    { b: [.08, .08, 1.56, .58, .58, 1.68], c: '#e3c9a6', top0: CREAM },
  ] }),

  // 14. ประตูสัตว์เลี้ยงติดผนัง (120 บ.)
  pet_door: () => ({ w: 1, d: 1, shade: .35, pad: 10, parts: [
    { b: [.18, .1, 0, .82, .24, .78], c: WALNUT, front: (g, W, H) => {
      cut(g, round(W * .2, H * .2, W * .6, H * .74, 6), '#dce7ee', flat);
      line(g, `M${W * .5} ${H * .24}V${H * .9}`, '#9ab1c2', 1.1, .6);
      dot(g, W * .5, H * .12, 2.2, GOLD);
    } },
  ] }),

  // 15. ป้ายระวังหมาดุ (65 บ.)
  pet_sign_guard: () => ({ w: 1, d: 1, shade: .3, pad: 10, parts: [
    { b: [.44, .44, 0, .56, .56, .74], c: WALNUT },
    { b: [.22, .36, .68, .78, .64, 1.06], free: (g, P) => {
      const [x, y] = P(.5, .5, .86);
      cut(g, round(x - 13, y - 10, 26, 18, 3), '#e6b84c', chip);
      cut(g, round(x - 11, y - 8, 22, 14, 2), CREAM, flat);
      cut(g, oval(x, y - 1, 4.5, 3.8), '#a94836', flat);
      dot(g, x - 3.5, y - 5, 1.4, '#a94836'); dot(g, x + 3.5, y - 5, 1.4, '#a94836');
    } },
  ] }),

  // 16. ถ้วยแชมป์ประกวด (ปลดล็อกในเฟส 3)
  pet_trophy: () => ({ w: 1, d: 1, shade: .35, pad: 10, parts: [
    { b: [.3, .3, 0, .7, .7, .14], c: WALNUT, top0: GOLD },
    { b: [.34, .34, .14, .66, .66, .78], free: (g, P) => {
      const [x, y] = P(.5, .5, .14);
      line(g, `M${x - 6} ${y - 16}q-5 6 3 8M${x + 6} ${y - 16}q5 6 -3 8`, GOLD, 2);
      poly(g, `M${x - 7} ${y - 18}h14q-.5 10 -5 11v3h3.5v2.5h-11v-2.5h3.5v-3q-4.5 -1 -5 -11z`, x - 8, y - 19, 16, 18, GOLD, chip);
      dot(g, x, y - 12, 2.2, PALE);
      dot(g, x - 2.6, y - 14.5, 1.1, PALE); dot(g, x + 2.6, y - 14.5, 1.1, PALE);
    } },
  ] }),
};
