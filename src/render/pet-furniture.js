// 16 Pet Furniture items as folded watercolor paper-cut models (Phase 2, v0.8.35).
// Same model format as M in src/render/furniture.js: 4-way rotatable, baked once per state, zero runtime filters.
import { cut, dot, line, mix, oval, path, rect, round } from '../../core/paper.js';

const WOOD = '#b4825a', WALNUT = '#764e38', CREAM = '#f6ebd4', INKY = '#3a3350';
const WOOD_M = WOOD, WOOD_D = WALNUT, MINT = '#6fa899';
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

  // ---- v0.9.1 Community Lot Props (ร้านสี่ขาบ้านกระดาษ) ----

  // 17. รั้วคอกไม้กระดาษเตี้ย (h ~ 0.48 ไม่บังลูกหมา-ลูกแมว 72% ที่เดินข้างใน)
  pet_shop_fence: () => ({ w: 1, d: 1, shade: .22, pad: 8, parts: [
    // Left & right warm wood posts
    { b: [.04, .42, 0, .18, .58, .48], c: '#c48f60', top0: '#f4e6cc' },
    { b: [.82, .42, 0, .96, .58, .48], c: '#c48f60', top0: '#f4e6cc' },
    // Lower & upper horizontal slats (airy gap so puppies/kittens stay visible)
    { b: [.14, .45, .11, .86, .55, .21], c: '#d8ad7f', top0: '#f1dfc0' },
    { b: [.14, .45, .31, .86, .55, .41], c: '#d8ad7f', top0: '#f1dfc0' },
    // Center picket with tiny terracotta paw badge
    { b: [.43, .43, .06, .57, .57, .45], c: '#cfa072', top0: '#f4e6cc', front: (g, W, H) => {
      dot(g, W * .5, H * .56, 2.2, CORAL);
      dot(g, W * .32, H * .34, 1.1, CORAL);
      dot(g, W * .5, H * .26, 1.1, CORAL);
      dot(g, W * .68, H * .34, 1.1, CORAL);
    } },
  ] }),

  // 18. เคาน์เตอร์ร้านสี่ขา + โถคุกกี้อุ้งเท้า + ราวปลอกคอแฟชั่น
  pet_shop_counter: () => ({ w: 2, d: 1, shade: .68, pad: 14, parts: [
    // Main paper-cut counter body (warm cream & sage wainscoting + paw emblem)
    { b: [.04, .08, 0, 1.96, .88, .74], c: '#ebd9ba', front: (g, W, H) => {
      cut(g, round(3, H * .32, W - 6, H * .62, 3), SAGE, flat);
      for (let i = 1; i < 6; i++) line(g, `M${i * W / 6} ${H * .34}V${H - 3}`, '#5f856b', 1.3, .7);
      // Centered circular cream paw shop emblem
      cut(g, oval(W * .5, H * .52, 9.5, 9.2), '#fff8ec', chip);
      cut(g, oval(W * .5, H * .56, 3.6, 2.9), CORAL, flat);
      for (const [dx, dy] of [[-3.4, -2.5], [-1.2, -4.2], [1.2, -4.2], [3.4, -2.5]]) dot(g, W * .5 + dx, H * .54 + dy, 1.25, CORAL);
    } },
    // Honey wood countertop slab
    { b: [.01, .04, .74, 1.99, .94, .82], c: '#c99364', top0: '#e2b586', top: (g, W, H) => {
      line(g, `M3 3H${W - 3}M3 ${H - 3}H${W - 3}`, '#f6e7cc', 1.1, .65);
    } },
    // Countertop displays: Paw Cookie Jar (left) + Register/Menu (center) + Fashion Collar Rack (right)
    { b: [.12, .16, .82, 1.88, .82, 1.22], free: (g, P) => {
      // 1) Left: Glass jar filled with "คุกกี้อุ้งเท้า"
      const [jx, jy] = P(.36, .48, .82);
      cut(g, round(jx - 7.5, jy - 14, 15, 15, 4), '#d4e6ec', chip);
      for (const [cx, cy] of [[-3, -4], [2.5, -3.5], [0, -7.5], [-2.5, -9.5], [3, -8.5]]) {
        cut(g, oval(jx + cx, jy + cy, 3.1, 2.3), '#c6834c', flat);
        dot(g, jx + cx, jy + cy - .6, .9, '#8c5328');
      }
      cut(g, oval(jx, jy - 14, 7.8, 2.8), CORAL, chip);
      dot(g, jx, jy - 16.5, 2.0, CREAM);

      // 2) Center: Cream menu card & tiny brass bell
      const [mx, my] = P(1.0, .44, .82);
      cut(g, round(mx - 8, my - 11, 16, 12, 2.5), '#fff8ec', chip);
      line(g, `M${mx - 5} ${my - 7}H${mx + 5}M${mx - 5} ${my - 4}H${mx + 3}`, '#7d6c5a', 1.1, .8);
      cut(g, oval(mx + 10, my - 2, 3.6, 2.4), GOLD, chip);
      dot(g, mx + 10, my - 3.6, 1.1, '#fffaf0');

      // 3) Right: Mini collar display rack (Tartan Scarf + Pastel Bow swatches)
      const [rx, ry] = P(1.62, .48, .82);
      line(g, `M${rx - 10} ${ry}V${ry - 16}H${rx + 10}V${ry}`, WALNUT, 2.2);
      cut(g, oval(rx - 10, ry + .5, 3, 1.6), WALNUT, flat);
      cut(g, oval(rx + 10, ry + .5, 3, 1.6), WALNUT, flat);
      // Mini tartan scarf swatch hanging left
      poly(g, `M${rx - 7} ${ry - 15}H${rx - 1}L${rx - 4} ${ry - 6}Z`, rx - 8, ry - 15, 7, 10, '#c44b3d', chip);
      line(g, `M${rx - 5.5} ${ry - 13}L${rx - 2.5} ${ry - 10}M${rx - 6} ${ry - 11}H${rx - 2}`, '#f8ebd0', .9, .9);
      // Mini pastel bow swatch hanging right
      cut(g, oval(rx + 2.5, ry - 11.5, 3.2, 2.4, -.25), '#f2aba6', chip);
      cut(g, oval(rx + 6.5, ry - 11.5, 3.2, 2.4, .25), '#eb9e9a', chip);
      dot(g, rx + 4.5, ry - 11.5, 1.6, '#f8d89c');
    } },
  ] }),

  // 19. กันสาดลายทางหน้าร้านสี่ขา + ป้ายอุ้งเท้าห้อย
  pet_shop_awning: () => ({ w: 2, d: 1, shade: .32, pad: 16, parts: [
    // Slim back posts along shop wall tucked strictly beneath canopy so awning always sorts on top
    { b: [.06, .06, 0, .14, .16, 1.18], c: WALNUT },
    { b: [1.86, .06, 0, 1.94, .16, 1.18], c: WALNUT },
    // Sloped paper-cut cream & terracotta striped awning + scalloped valance + hanging paw sign
    { b: [.02, .06, 1.20, 1.98, .96, 1.48], free: (g, P) => {
      const stripes = 6;
      for (let i = 0; i < stripes; i++) {
        const x0 = .02 + (i / stripes) * 1.96;
        const x1 = .02 + ((i + 1) / stripes) * 1.96;
        const [bx0, by0] = P(x0, .10, 1.42);
        const [bx1, by1] = P(x1, .10, 1.42);
        const [fx1, fy1] = P(x1, .92, 1.10);
        const [fx0, fy0] = P(x0, .92, 1.10);
        const col = i % 2 === 0 ? '#d26b54' : '#fdf4e1';
        const minX = Math.min(bx0, bx1, fx0, fx1), minY = Math.min(by0, by1, fy0, fy1);
        const maxX = Math.max(bx0, bx1, fx0, fx1), maxY = Math.max(by0, by1, fy0, fy1);
        poly(g, `M${bx0} ${by0}L${bx1} ${by1}L${fx1} ${fy1}L${fx0} ${fy0}Z`, minX, minY, maxX - minX + 2, maxY - minY + 2, col, { depth: 1.4, rim: .85 });
        // Scalloped front valance flap
        const [vx0, vy0] = P(x0, .92, .99);
        const [vx1, vy1] = P(x1, .92, .99);
        const mx = (vx0 + vx1) * .5, my = (vy0 + vy1) * .5 + 3.5;
        poly(g, `M${fx0} ${fy0}L${fx1} ${fy1}L${vx1} ${vy1}Q${mx} ${my} ${vx0} ${vy0}Z`, Math.min(fx0, fx1, vx0, vx1), Math.min(fy0, fy1), Math.abs(fx1 - fx0) + 6, 14, mix(col, '#2b1d2e', .08), { depth: .9, rim: .7 });
      }
      // Cute hanging paw signboard centered cleanly in front of the awning
      const [sx, sy] = P(1.0, .92, .84);
      line(g, `M${sx - 6} ${sy - 11}V${sy - 5}M${sx + 6} ${sy - 11}V${sy - 5}`, WALNUT, 1.3);
      cut(g, round(sx - 12, sy - 6, 24, 14, 3.5), '#fff8ec', chip);
      cut(g, oval(sx, sy + 2.2, 3.6, 2.8), CORAL, flat);
      for (const [dx, dy] of [[-3.3, -1.6], [-1.1, -3.2], [1.1, -3.2], [3.3, -1.6]]) dot(g, sx + dx, sy + 1.2 + dy, 1.15, CORAL);
    } },
  ] }),

  // ---- v0.9.1 Phase 2: สวนสาธารณะอุ้งเท้า & เวทีประกวดสด (Paw Park & Live Contest Stage) ----

  // 20. บ่อน้ำพุกระดาษตัดกลางสวน (w: 2, d: 2, h: ~1.15)
  park_fountain: () => ({ w: 2, d: 2, shade: .62, pad: 16, parts: [
    // Cream stone outer basin with sky-blue water surface & gentle ripples
    { b: [.08, .08, 0, 1.92, 1.92, .36], c: '#e6dcc8', top0: '#f5ede0', top: (g, W, H) => {
      cut(g, round(6, 6, W - 12, H - 12, 14), '#7bc0d6', flat);
      cut(g, round(11, 11, W - 22, H - 22, 12), '#9ad4e4', flat);
      line(g, `M${W * .26} ${H * .32}Q${W * .38} ${H * .26} ${W * .48} ${H * .32}`, '#eefaff', 1.3, .85);
      line(g, `M${W * .56} ${H * .70}Q${W * .68} ${H * .64} ${W * .78} ${H * .70}`, '#eefaff', 1.3, .85);
    } },
    // Tiered paper-cut stone pedestal + arcing water sprays & mist droplets
    { b: [.52, .52, .36, 1.48, 1.48, 1.16], free: (g, P) => {
      const [bx, by] = P(1.0, 1.0, .36);
      const [mx, my] = P(1.0, 1.0, .74);
      const [tx, ty] = P(1.0, 1.0, 1.06);
      // Lower stone stem & mid basin
      cut(g, path(`M${bx - 8} ${by + 2}L${bx - 5.5} ${my}H${bx + 5.5}L${bx + 8} ${by + 2}Z`, bx - 8, my, 16, by - my + 4), '#ded2ba', chip);
      cut(g, oval(mx, my, 16, 8.5), '#ede4d2', chip);
      cut(g, oval(mx, my - 1.5, 13, 6.2), '#88cae0', flat);
      // Upper stem & finial bowl
      cut(g, path(`M${mx - 4.5} ${my - 1}L${tx - 3} ${ty + 2}H${tx + 3}L${mx + 4.5} ${my - 1}Z`, mx - 5, ty, 10, my - ty + 2), '#e6dcc8', chip);
      cut(g, oval(tx, ty + 1, 9.5, 5), '#f5ede0', chip);
      cut(g, oval(tx, ty - 1, 3.4, 3.4), GOLD, chip);
      // Graceful paper-cut water arcs & white mist sparkles
      for (const dx of [-18, -9, 9, 18]) {
        const endY = Math.abs(dx) > 12 ? by + 1 : my - 1;
        line(g, `M${tx} ${ty - 2}Q${tx + dx * .55} ${ty - 14} ${tx + dx} ${endY}`, '#bce8f5', 2.0, .92);
        line(g, `M${tx} ${ty - 2}Q${tx + dx * .52} ${ty - 12} ${tx + dx * .95} ${endY - 1}`, '#fffaf0', 1.0, .85);
      }
      for (const [dx, dy, r] of [[-12, -10, 1.5], [11, -11, 1.6], [0, -13, 1.8], [-17, 2, 1.4], [17, 1, 1.4]]) {
        dot(g, tx + dx, ty + dy, r, '#fffaf0', .92);
      }
    } },
  ] }),

  // 21. ตู้กดน้ำดื่มในสวน (w: 1, d: 1, h: ~1.45, โทนมิ้นต์-ครีม + ป้ายอุ้งเท้า)
  park_vending: () => ({ w: 1, d: 1, shade: .62, pad: 12, parts: [
    { b: [.12, .12, 0, .88, .82, 1.38], c: '#86bda8', front: (g, W, H) => {
      // Cream display window with colorful drink cans
      cut(g, round(3.5, 4, W * .60, H * .50, 3), '#fff8ec', flat);
      const cans = [CORAL, GOLD, SKY, SAGE];
      for (let r = 0; r < 2; r++) {
        const y = 9 + r * 12;
        for (let i = 0; i < 3; i++) {
          cut(g, round(6 + i * 5.2, y, 4.0, 7.5, 1.4), cans[(r * 3 + i) % cans.length], flat);
        }
        line(g, `M5 ${y + 8.5}H${W * .60}`, '#d6c8ad', 1.2, .85);
      }
      // Side coin slot & buttons + tiny paw decal
      cut(g, round(W * .68, 8, W * .24, H * .34, 2.5), CREAM, flat);
      for (let i = 0; i < 3; i++) dot(g, W * .80, 13 + i * 5.5, 1.6, i === 0 ? CORAL : '#4f8272');
      dot(g, W * .80, H * .56, 2.2, CORAL);
      dot(g, W * .73, H * .50, 1.0, CORAL); dot(g, W * .87, H * .50, 1.0, CORAL);
      // Lower dispense chute with peeking can
      cut(g, round(4, H * .66, W - 8, H * .24, 3), '#3a3350', flat);
      cut(g, round(8, H * .75, 9, 4.5, 1.5), GOLD, flat);
    } },
    { b: [.09, .09, 1.38, .91, .85, 1.46], c: '#659c87', top0: '#b3dccb' },
  ] }),

  // 22. ชามน้ำสาธารณะสำหรับน้องสี่ขา (w: 1, d: 1, h: ~0.35, ก๊อกจิ๋ว + ชามน้ำฟ้าใส)
  park_water_bowl: () => ({ w: 1, d: 1, shade: .28, pad: 8, parts: [
    { b: [.14, .16, 0, .86, .84, .07], c: '#dfd3bc', top0: '#efe6d4' },
    { b: [.42, .16, .07, .58, .30, .35], c: WALNUT, top0: GOLD },
    { b: [.18, .22, .07, .82, .82, .36], free: (g, P) => {
      const [bx, by] = P(.50, .60, .09);
      const [fx, fy] = P(.50, .26, .31);
      // Public sage ceramic bowl with clear sky-blue water
      cut(g, path(`M${bx - 11} ${by - 3}L${bx - 12.5} ${by + 3.5}Q${bx} ${by + 9} ${bx + 12.5} ${by + 3.5}L${bx + 11} ${by - 3}Z`, bx - 13, by - 3, 26, 12), SAGE, chip);
      cut(g, oval(bx, by - 3, 11, 5.2), CREAM, flat);
      cut(g, oval(bx, by - 3.2, 8.8, 4.0), '#7ac2dc', flat);
      dot(g, bx - 2.4, by - 4.2, 1.3, '#eefaff');
      // Tiny terracotta paw mark on bowl front
      dot(g, bx, by + 3.4, 1.4, CORAL);
      // Mini brass spigot & falling water drop
      line(g, `M${fx} ${fy}Q${fx} ${fy - 2} ${bx} ${fy + 3}`, GOLD, 2.2);
      dot(g, bx, (fy + by) * .5, 1.6, '#9ce0f5');
    } },
  ] }),

  // 23. แปลงดอกไม้กระดาษตัดหลากสีขอบไม้เตี้ย (w: 2, d: 1, h: ~0.42)
  park_flower_bed: () => ({ w: 2, d: 1, shade: .32, pad: 10, parts: [
    { b: [.04, .08, 0, 1.96, .92, .22], c: '#b8845a', top: (g, W, H) => {
      cut(g, round(3, 3, W - 6, H - 6, 3), '#6f513e', flat);
    } },
    { b: [.08, .12, .22, 1.92, .88, .44], free: (g, P) => {
      const clusters = [
        [.30, .48, CORAL, '#fff5cc'],
        [.68, .54, GOLD, '#c4644a'],
        [1.04, .44, BLUSH, '#fff5cc'],
        [1.38, .56, '#a792c9', '#fff5cc'],
        [1.70, .48, '#fff7e6', GOLD],
      ];
      for (const [fx, fy, petal, center] of clusters) {
        const [x, y] = P(fx, fy, .22);
        // Layered sage paper leaves
        cut(g, oval(x - 5.5, y - 1, 5.2, 3.0, -.4), '#538a66', chip);
        cut(g, oval(x + 5.5, y - 1, 5.2, 3.0, .4), '#69a37b', chip);
        cut(g, oval(x, y - 4, 4.4, 3.2), '#7cb88c', flat);
        // Paper-cut blossom petals + sunny center
        for (let i = 0; i < 5; i++) {
          const a = i * 1.256;
          dot(g, x + Math.cos(a) * 3.1, y - 6.5 + Math.sin(a) * 2.5, 2.3, petal);
        }
        dot(g, x, y - 6.5, 1.7, center);
      }
    } },
  ] }),

  // 24. เวทีประกวดสัตว์เลี้ยงวันอาทิตย์แบบกระดาษตัด (w: 3, d: 2, h: ~1.65, รองรับ rot: 0..3 เปิดหน้าแท่นยืนโล่งทุกมุมกล้อง)
  park_contest_stage: () => {
    const build = (rot = 0) => {
      // Flip local Y on rot 1 & 2 so the back arch & pillars ALWAYS sit on the camera-back edge
      // (Y=0.18 on rot 0/2, X=0.18 on rot 1/3) and never occlude the front podium or step.
      const flip = rot === 1 || rot === 2;
      const fy = y => (flip ? 2 - y : y);
      const yBox = (y0, y1) => (flip ? [2 - y1, 2 - y0] : [y0, y1]);
      const [stepY0, stepY1] = yBox(1.88, 2.0);
      const [pilY0, pilY1] = yBox(.10, .26);
      const [podY0, podY1] = yBox(.74, 1.30);
      const [archY0, archY1] = yBox(.08, .28);
      const deckTrim = (g, W, H) => {
        cut(g, round(3, 3, W - 6, H - 6, 2), '#8d5b3e', flat);
        line(g, `M4 4H${W - 4}`, GOLD, 2.0, .92);
      };
      const podiumEmblem = (g, W, H) => {
        cut(g, round(3, 3, W - 6, H - 6, 3), '#c2463a', flat);
        dot(g, W * .5, H * .56, 2.6, GOLD);
        dot(g, W * .38, H * .36, 1.1, GOLD); dot(g, W * .5, H * .28, 1.1, GOLD); dot(g, W * .62, H * .36, 1.1, GOLD);
      };
      const archY = fy(.18);
      const crestY = fy(.20);
      return { w: 3, d: 2, shade: .78, pad: 18, parts: [
        // Main raised stage deck with red-and-gold royal carpet runner
        { b: [.04, .06, 0, 2.96, 1.94, .34], c: WALNUT, front: deckTrim, back: deckTrim, top: (g, W, H) => {
          cut(g, round(3, 3, W - 6, H - 6, 4), '#e8d7b8', flat);
          cut(g, rect(W * .30, 3, W * .40, H - 6, 2), '#c2463a', flat);
          line(g, `M${W * .32} 4V${H - 4}M${W * .68} 4V${H - 4}`, GOLD, 1.8, .95);
        } },
        // Front red-carpet step (always on camera-front edge)
        { b: [1.04, stepY0, 0, 1.96, stepY1, .17], c: '#b43e33', top0: '#d45447' },
        // Left & right back stage pillars (z ends cleanly at 1.30 below arch so draw order is deterministic)
        { b: [.10, pilY0, .34, .26, pilY1, 1.30], c: '#f2e5cb', top0: GOLD },
        { b: [2.74, pilY0, .34, 2.90, pilY1, 1.30], c: '#f2e5cb', top0: GOLD },
        // Center Winner Podium with gold trim & paw emblem
        { b: [1.14, podY0, .34, 1.86, podY1, .56], c: '#e8c674', top0: '#fbf0cc', front: podiumEmblem, back: podiumEmblem },
        // Festive paper-cut contest arch banner + bunting + gold-rimmed paw medallion (strictly on back edge)
        { b: [.08, archY0, 1.30, 2.92, archY1, 1.72], free: (g, P) => {
          const segs = 7;
          for (let i = 0; i < segs; i++) {
            const x0 = .12 + (i / segs) * 2.76;
            const x1 = .12 + ((i + 1) / segs) * 2.76;
            const [tx0, ty0] = P(x0, archY, 1.62);
            const [tx1, ty1] = P(x1, archY, 1.62);
            const [bx1, by1] = P(x1, archY, 1.28);
            const [bx0, by0] = P(x0, archY, 1.28);
            const mx = (bx0 + bx1) * .5, my = (by0 + by1) * .5 + 4;
            const col = i % 2 === 0 ? '#c2463a' : '#fdf4e1';
            const minX = Math.min(tx0, tx1, bx0, bx1), minY = Math.min(ty0, ty1, by0, by1);
            const maxX = Math.max(tx0, tx1, bx0, bx1), maxY = Math.max(ty0, ty1, by0, by1) + 4;
            poly(g, `M${tx0} ${ty0}L${tx1} ${ty1}L${bx1} ${by1}Q${mx} ${my} ${bx0} ${by0}Z`, minX, minY, maxX - minX + 2, maxY - minY + 2, col, { depth: 1.2, rim: .85 });
          }
          // Gold top rod across the arch
          const [lx, ly] = P(.10, archY, 1.63), [rx, ry] = P(2.90, archY, 1.63);
          line(g, `M${lx} ${ly}L${rx} ${ry}`, GOLD, 2.8, .95);
          // Centered paw-contest crest medallion + tiny gold crown
          const [cx, cy] = P(1.50, crestY, 1.44);
          cut(g, oval(cx, cy, 13.5, 11.5), GOLD, chip);
          cut(g, oval(cx, cy, 10.5, 8.8), '#fff8ec', flat);
          cut(g, oval(cx, cy + 2.0, 4.0, 3.0), '#c2463a', flat);
          for (const [dx, dy] of [[-3.8, -1.6], [-1.3, -3.5], [1.3, -3.5], [3.8, -1.6]]) dot(g, cx + dx, cy + 1.0 + dy, 1.3, '#c2463a');
          poly(g, `M${cx - 5.5} ${cy - 10}L${cx - 6.5} ${cy - 15.5}L${cx - 2} ${cy - 12.5}L${cx} ${cy - 16.5}L${cx + 2} ${cy - 12.5}L${cx + 6.5} ${cy - 15.5}L${cx + 5.5} ${cy - 10}Z`, cx - 7, cy - 17, 14, 8, GOLD, chip);
        } },
      ] };
    };
    return { ...build(0), forRot: build };
  },

  // ---- v0.9.2 Phase 2: Paw Market Plaza 4 Activity Stalls (4-way forRot safe) + 4 Limited Decor Rewards ----
  // 1) market_busk_mat (2x1, flat: true): warm woven checkered mat + upside-down tip hat + mini paw sign
  market_busk_mat() {
    const build = (rot = 0) => {
      const r = ((rot % 4) + 4) % 4;
      const flip = r === 1 || r === 2;
      const hatX0 = flip ? .16 : 1.44, hatX1 = flip ? .56 : 1.84;
      const signX0 = flip ? 1.56 : .14, signX1 = flip ? 1.88 : .46;
      const backY0 = flip ? .70 : .08, backY1 = flip ? .92 : .30;
      return {
        w: 2, d: 1, flat: true, parts: [
          { b: [.06, .06, 0, 1.94, .94, .05], c: '#f2dfb8', top0: '#faf0d7', top: (g, W, H) => {
            // Warm woven checkered pattern + paw print center
            for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
              if ((x + y) % 2 === 0) cut(g, rect(3 + x * ((W - 6) / 6), 3 + y * ((H - 6) / 3), (W - 6) / 6 - 1, (H - 6) / 3 - 1, x + y, .1), '#e5b88a', { depth: 0, rim: 0, wash: .15 });
            }
            cut(g, oval(W * .5, H * .56, 6, 4.4), '#c46c4b', flat);
            for (const [dx, dy] of [[-5, -4], [-1.8, -6], [1.8, -6], [5, -4]]) dot(g, W * .5 + dx, H * .56 + dy, 1.7, '#c46c4b');
          } },
          // Upside-down paper tip hat with gold coins
          { b: [hatX0, .54, .05, hatX1, .86, .20], c: '#4b5c78', top0: '#2f3d54', top: (g, W, H) => {
            cut(g, oval(W * .5, H * .5, W * .38, H * .34), '#283449', flat);
            dot(g, W * .44, H * .48, 2.1, GOLD);
            dot(g, W * .58, H * .54, 1.9, '#f7d87c');
          } },
          // Small A-frame paw busking sign at back corner
          { b: [signX0, backY0, .05, signX1, backY1, .42], c: '#b87d52', top0: '#f8ebd0', front: (g, W, H) => {
            cut(g, rect(2, 2, W - 4, H - 4, 3, .15), '#fff6e2', flat);
            dot(g, W * .5, H * .56, 2.4, CORAL);
          } },
        ],
      };
    };
    return { ...build(0), forRot: build };
  },

  // 2) market_food_stall (2x1): Outdoor Cafe & Pet Treats Stall with mint-cream striped canopy (forRot safe)
  market_food_stall() {
    const build = (rot = 0) => {
      const r = ((rot % 4) + 4) % 4;
      const flip = r === 1 || r === 2;
      const postY0 = flip ? .76 : .10, postY1 = flip ? .90 : .24;
      const canY0 = flip ? .08 : .06, canY1 = flip ? .94 : .92;
      const stallFront = (g, W, H) => {
        cut(g, rect(3, 4, W - 6, H - 8, 5, .2), '#f3dfb8', flat);
        for (let i = 1; i < 4; i++) line(g, `M${3 + (W - 6) * i / 4} 5V${H - 5}`, '#c8a678', 1.1, .5);
        cut(g, oval(W * .5, H * .52, 7.5, 5.5), MINT, flat);
        dot(g, W * .5, H * .54, 2.2, '#fff8ee');
      };
      return {
        w: 2, d: 1, parts: [
          // Counter body
          { b: [.08, .16, 0, 1.92, .84, .66], c: WOOD_M, top0: '#f7ead0', front: stallFront, back: stallFront, top: (g, W, H) => {
            // Treat jars & warm drinks on counter
            cut(g, oval(W * .24, H * .52, 4.8, 3.6), '#f4d48c', chip);
            cut(g, oval(W * .48, H * .48, 4.5, 3.4), '#e8a282', chip);
            cut(g, oval(W * .76, H * .52, 5.2, 3.8), '#d6ece4', chip);
          } },
          // Two slender back canopy posts
          { b: [.12, postY0, .66, .24, postY1, 1.38], c: WOOD_D, top0: WOOD_M },
          { b: [1.76, postY0, .66, 1.88, postY1, 1.38], c: WOOD_D, top0: WOOD_M },
          // Striped mint-cream paper canopy
          { b: [.04, canY0, 1.36, 1.96, canY1, 1.54], c: MINT, top0: '#76b5a5', top: (g, W, H) => {
            for (let i = 0; i < 6; i++) {
              cut(g, rect(1 + i * ((W - 2) / 6), 1, (W - 2) / 6 - .5, H - 2, i, .1), i % 2 === 0 ? '#69a899' : '#fff5df', { depth: 0, rim: 0, wash: .12 });
            }
          }, front: (g, W, H) => {
            for (let i = 0; i < 6; i++) cut(g, rect(1 + i * ((W - 2) / 6), 1, (W - 2) / 6 - .5, H - 2, i, .1), i % 2 === 0 ? '#5b9688' : '#f7ead0', flat);
          }, back: (g, W, H) => {
            for (let i = 0; i < 6; i++) cut(g, rect(1 + i * ((W - 2) / 6), 1, (W - 2) / 6 - .5, H - 2, i, .1), i % 2 === 0 ? '#5b9688' : '#f7ead0', flat);
          } },
        ],
      };
    };
    return { ...build(0), forRot: build };
  },

  // 3) market_lucky_booth (2x1): Paw Lucky Star Draw Booth with hanging pastel paper stars (forRot safe)
  market_lucky_booth() {
    const build = (rot = 0) => {
      const r = ((rot % 4) + 4) % 4;
      const flip = r === 1 || r === 2;
      const postY0 = flip ? .76 : .10, postY1 = flip ? .90 : .24;
      const starY = flip ? .82 : .18;
      const boothFace = (g, W, H) => {
        cut(g, rect(3, 3, W - 6, H - 6, 6, .2), '#f9e7be', flat);
        cut(g, oval(W * .5, H * .52, 7.5, 6.2), GOLD, chip);
        dot(g, W * .5, H * .52, 2.4, '#fff8ee');
      };
      return {
        w: 2, d: 1, parts: [
          // Draw counter + lucky box
          { b: [.10, .18, 0, 1.90, .82, .62], c: '#c97856', top0: '#f5dfb8', front: boothFace, back: boothFace, top: (g, W, H) => {
            cut(g, rect(W * .34, H * .22, W * .32, H * .56, 3, .15), '#e8b954', chip);
            dot(g, W * .5, H * .5, 2.6, '#5a3614');
          } },
          // Wooden frame posts & top beam
          { b: [.12, postY0, .62, .24, postY1, 1.52], c: WOOD_D, top0: WOOD_M },
          { b: [1.76, postY0, .62, 1.88, postY1, 1.52], c: WOOD_D, top0: WOOD_M },
          { b: [.08, postY0, 1.46, 1.92, postY1, 1.60], c: CORAL, top0: '#e28868' },
          // Hanging pastel paper stars strictly aligned on back edge
          { b: [.18, postY0, 1.04, 1.82, postY1, 1.46], free: (g, P) => {
            const cols = ['#f6d474', '#f2aba6', '#8cc4b6', '#b7a9e0', '#f6d474'];
            for (let i = 0; i < 5; i++) {
              const x = .34 + i * .33;
              const drop = 1.14 + (i % 2) * .12;
              const [tx, ty] = P(x, starY, 1.46);
              const [bx, by] = P(x, starY, drop);
              line(g, `M${tx} ${ty}L${bx} ${by}`, '#d9c6a3', 1.1, .8);
              cut(g, oval(bx, by, 5.2, 5.2), cols[i], chip);
              dot(g, bx, by, 1.5, '#fffdf5');
            }
          } },
        ],
      };
    };
    return { ...build(0), forRot: build };
  },

  // 4) market_photo_arch (2x1): Paw Town Photo Arch with open center for full-body posing (forRot safe)
  market_photo_arch() {
    const build = (rot = 0) => {
      const r = ((rot % 4) + 4) % 4;
      const flip = r === 1 || r === 2;
      const archY = flip ? .84 : .16;
      const y0 = flip ? .76 : .08, y1 = flip ? .92 : .24;
      return {
        w: 2, d: 1, parts: [
          // Flat wooden photo mat in front of arch
          { b: [.12, .12, 0, 1.88, .88, .04], c: '#e5c99c', top0: '#f2dfb8' },
          // Two outer arch pillars (strictly on back edge, wide open center)
          { b: [.06, y0, .04, .22, y1, 1.56], c: '#d4845e', top0: '#e8a280' },
          { b: [1.78, y0, .04, 1.94, y1, 1.56], c: '#d4845e', top0: '#e8a280' },
          // Top photo sign banner & paw crest (back edge)
          { b: [.04, y0, 1.48, 1.96, y1, 1.78], free: (g, P) => {
            const [lx, ly] = P(.10, archY, 1.54), [rx, ry] = P(1.90, archY, 1.54);
            const [tlx, tly] = P(.10, archY, 1.78), [trx, try_] = P(1.90, archY, 1.78);
            const minX = Math.min(lx, rx, tlx, trx), minY = Math.min(ly, ry, tly, try_);
            const maxX = Math.max(lx, rx, tlx, trx), maxY = Math.max(ly, ry, tly, try_);
            poly(g, `M${tlx} ${tly}L${trx} ${try_}L${rx} ${ry}L${lx} ${ly}Z`, minX, minY, maxX - minX + 2, maxY - minY + 2, '#fff5de', { depth: 1.4, rim: .9 });
            line(g, `M${tlx} ${tly}L${trx} ${try_}`, GOLD, 2.2, .9);
            const [cx, cy] = P(1.0, archY, 1.66);
            cut(g, oval(cx, cy + 1, 5.2, 4.0), CORAL, flat);
            for (const [dx, dy] of [[-4.8, -2.5], [-1.7, -4.4], [1.7, -4.4], [4.8, -2.5]]) dot(g, cx + dx, cy + dy, 1.5, CORAL);
          } },
        ],
      };
    };
    return { ...build(0), forRot: build };
  },

  // ---- 4 Limited Decor Rewards from Lucky Star Booth (0 baht resell, unlocked via petShow.limitedItems) ----
  paw_rug() {
    return {
      w: 2, d: 2, flat: true, parts: [
        { b: [.12, .12, 0, 1.88, 1.88, .04], c: '#f5dfb8', top0: '#f9ebd0', top: (g, W, H) => {
          cut(g, oval(W * .5, H * .5, W * .44, H * .44), '#e8b68c', { depth: 0, rim: .7, wash: .2 });
          cut(g, oval(W * .5, H * .58, W * .19, H * .15), '#b86248', flat);
          for (const [dx, dy] of [[-.22, -.12], [-.08, -.23], [.08, -.23], [.22, -.12]]) {
            cut(g, oval(W * (.5 + dx), H * (.55 + dy), W * .075, H * .075), '#b86248', flat);
          }
        } },
      ],
    };
  },

  paw_statue() {
    return {
      w: 1, d: 1, parts: [
        { b: [.16, .16, 0, .84, .84, .22], c: WOOD_M, top0: '#e8cfa6' },
        // Origami dog silhouette (left) & cat silhouette (right)
        { b: [.22, .32, .22, .50, .64, .68], c: '#e5b27a', top0: '#f5cf9c' },
        { b: [.24, .34, .68, .48, .60, .88], c: '#d89b62', top0: '#f2c48c' },
        { b: [.52, .36, .22, .76, .66, .58], c: '#f2ece0', top0: '#fffdf8' },
        { b: [.54, .38, .58, .74, .62, .76], c: '#e8dfd0', top0: '#fffdf8' },
      ],
    };
  },

  paw_lamp() {
    return {
      w: 1, d: 1, parts: [
        { b: [.28, .28, 0, .72, .72, .12], c: WOOD_D, top0: WOOD_M },
        { b: [.44, .44, .12, .56, .56, .74], c: GOLD, top0: '#f7dc84' },
        { b: [.20, .20, .72, .80, .80, 1.18], c: '#fdecc4', top0: '#fff8e2', front: (g, W, H) => {
          dot(g, W * .5, H * .56, 3.0, '#d87b56');
          for (const [dx, dy] of [[-4, -3], [-1.4, -4.6], [1.4, -4.6], [4, -3]]) dot(g, W * .5 + dx, H * .56 + dy, 1.2, '#d87b56');
        } },
      ],
    };
  },

  paw_cushion() {
    return {
      w: 1, d: 1, parts: [
        { b: [.12, .12, 0, .88, .88, .32], c: '#e89c8c', top0: '#f5b8a8', top: (g, W, H) => {
          cut(g, oval(W * .5, H * .56, W * .22, H * .17), '#fff6e8', flat);
          for (const [dx, dy] of [[-.22, -.12], [-.08, -.22], [.08, -.22], [.22, -.12]]) {
            cut(g, oval(W * (.5 + dx), H * (.54 + dy), W * .08, H * .08), '#fff6e8', flat);
          }
        } },
      ],
    };
  },
};
