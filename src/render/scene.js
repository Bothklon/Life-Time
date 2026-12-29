// The living picture. Reads the Sim, never changes it. Taps go out through onPick / onGhost.
import { Container, Graphics, Rectangle, Sprite, Texture, TilingSprite } from '../../vendor/pixi.min.mjs';
import { createStage } from '../../core/stage.js';
import { createTextures } from '../../core/textures.js';
import { createPopup } from '../../core/fx/popup.js';
import { createStickers } from '../../core/fx/sticker.js';
import { createCrystal, createThoughtCues } from '../../core/fx/indicator.js';
import { createRig, POSES } from '../../core/fx/rig.js';
import { beatAt } from '../../core/fx/puppet.js';
import { bakeCanvas, cut, noiseTile, oval, toTexture } from '../../core/paper.js';
import { footprint, inBox, iso, turn, turnBox, unIso } from '../../core/iso/project.js';
import { isoOrder } from '../../core/iso/order.js';
import { bakeModel, frame, softPoly } from './kit.js';
import { model, MODELS } from './furniture.js';
const safeModel = (type, st) => model(MODELS.includes(type) ? type : (type === 'crib' ? 'bed' : 'lamp'), st);
const NPC_ICON = { maid: 'broom', gardener: 'wateringCan', repairman: 'wrench', burglar: 'burglar', police: 'shield', firefighter: 'fire', grim: 'reaper', ghost: 'ghost', clown: 'clown' };
import { bakePart, lookKey, PARTS } from './doll.js';
import { ICONS } from './icons.js';
import * as H from './house.js';

const SEAT = {
  sofa: s => [.62 + s * .76, .62, .4], sofa_3: s => [.56 + s * .94, .62, .42], sofa_deluxe: s => [.62 + s * .76, .62, .43],
  armchair: () => [.5, .6, .4], chair: () => [.5, .52, .42], chair_dining: () => [.5, .52, .44],
  bench: s => [.6 + s * .8, .6, .41],
  shower: () => [.5, .55, .1], shower_deluxe: () => [.5, .55, .12],
  bathtub: () => [1.0, .52, .24], bathtub_deluxe: () => [1.0, .52, .28],
  hottub: s => [[.55, .55, .36], [1.45, .55, .36], [.55, 1.45, .36], [1.45, 1.45, .36]][s % 4],
  toilet: () => [.5, .58, .36], toilet_deluxe: () => [.5, .58, .38],
};
const JOINT = { hip: { x: 4, y: -16 }, arm: { x: 8.5, y: -33 }, head: { y: -47 } };
const LIGHT = [[0, 0x737cb6], [320, 0x737cb6], [400, 0xe8b9a6], [490, 0xffffff], [1000, 0xffffff], [1090, 0xffd2a4], [1180, 0xab93c2], [1270, 0x737cb6], [1440, 0x737cb6]];
const blend = (a, b, t) => [16, 8, 0].reduce((v, s) => v | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s), 0);
export const lightAt = min => { const i = LIGHT.findIndex(l => l[0] > min), [a, b] = [LIGHT[i - 1] ?? LIGHT[0], LIGHT[i] ?? LIGHT[LIGHT.length - 1]]; return blend(a[1], b[1], (min - a[0]) / (b[0] - a[0] || 1)); };
export const darkAt = min => (min < 330 || min > 1230 ? 1 : min < 450 ? (450 - min) / 120 : min > 1080 ? (min - 1080) / 150 : 0);

export async function createScene(host, { sim, prefer, reduced, stopMotion = () => true, isCovered, onPick, onGhost, onLost }) {
  const data = sim.data, home = data.home;
  let grain = null;
  const stage = await createStage(host, { prefer, background: '#31456a', onLost, isCovered, onResize: layout, onQuality: lv => { if (grain) grain.visible = Boolean(lv.grain); } });
  const tex = createTextures({ maxBytes: 90e6 }), popup = createPopup({ reduced });
  const root = stage.app.stage;
  const back = new Container({ isRenderGroup: true }), cam = new Container({ isRenderGroup: true }), front = new Container({ isRenderGroup: true });
  root.addChild(back, cam, front);
  const lit = new Container(), island = new Container(), rugs = new Container(), darkOverlay = new Graphics(), marks = new Container(), sorted = new Container(), glow = new Container(), notes = new Container(), fx = new Container();
  lit.addChild(island, rugs, darkOverlay, marks, sorted); cam.addChild(lit, glow, notes, fx);
  const stickers = createStickers(fx, { reduced });
  const view = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1, pads: { top: 110, bottom: 150 }, w: 0, h: 0 };
  const objs = new Map(), actors = new Map(), glows = new Map();
  let clock = 0, beat = -1, selected = 0, ghost = null, order = '', hidden = 0, building = false, alive = true, wallMode = 'cutaway';

  // ---- fixed lot base (themed per lot) + dynamic floors & modular walls ----
  const f = H.islandFrame(home);
  const lotTheme = () => (home.neighborhood || []).find(l => l.id === (sim.s.lotId || 'lot_starter'))?.theme || 'suburb';
  let curTheme = lotTheme();
  const lotBase = tex.sprite(`lotBase|${curTheme}`, () => H.bakeLotBase(home, curTheme)); lotBase.position.set(f.x, f.y); island.addChild(lotBase);
  const floorSig = () => `${Object.entries(sim.s.lot?.floors || {}).sort().map(e => e.join(':')).join('|')}#${(sim.s.lot?.walls || []).length}#${(sim.s.lot?.pool || []).slice().sort().join(',')}`;
  const wallSig = () => `${wallMode}|${(sim.s.lot?.walls || []).join(',')}|${Object.entries(sim.s.lot?.openings || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(sim.s.lot?.wallPaint || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(sim.s.lot?.wallExtPaint || {}).sort().map(e => e.join(':')).join(',')}`;
  let fKey = floorSig(), wKey = '';
  const floorSp = tex.sprite(`floors|${fKey}`, () => H.bakeFloors(home, sim.s.lot)); floorSp.position.set(f.x, f.y); island.addChild(floorSp);
  let walls = [];
  function syncSurfaces() {
    const th = lotTheme();
    if (th !== curTheme) {
      curTheme = th;
      tex.show(lotBase, `lotBase|${curTheme}`, () => H.bakeLotBase(home, curTheme));
    }
    const fk = floorSig();
    if (fk !== fKey) {
      fKey = fk;
      tex.show(floorSp, `floors|${fKey}`, () => H.bakeFloors(home, sim.s.lot));
    }
    const wk = wallSig();
    if (wk !== wKey) {
      wKey = wk;
      for (const w of walls) w.node.destroy();
      walls = H.wallPieces(home, sim.s.lot, wallMode, sim.indoorMask).map(w => {
        const q = frame(w.model, 0), sp = tex.sprite(w.texKey, () => bakeModel(w.model, 0, 3), q.ax, q.ay);
        sp.position.set(...iso(w.box[0], w.box[1]));
        sorted.addChild(sp);
        return { node: sp, box: w.box };
      });
      order = '';
    }
  }
  function syncDoors() {}
  syncSurfaces();
  const ring = tex.sprite('ring', () => bakeCanvas(56, 34, g => { g.translate(28, 16); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; cut(g, oval(Math.cos(a) * 21, Math.sin(a) * 10.5, 4.6, 2.8, a), '#f6c95f', { depth: 1.4, rim: 1 }); } }), .5, .47); marks.addChild(ring);
  const tiles = new Graphics(), grid = new Graphics(), routeFlash = new Graphics(); marks.addChild(grid, tiles, routeFlash);
  let flashT = 0;
  for (let x = 0; x <= home.cols; x++) grid.moveTo(...iso(x, 0)).lineTo(...iso(x, home.rows)); for (let y = 0; y <= home.rows; y++) grid.moveTo(...iso(0, y)).lineTo(...iso(home.cols, y)); grid.stroke({ width: 1, color: 0xfff8ee, alpha: .5 }); grid.visible = false;
  // ---- box around the house ----
  let hills = [], hang = [], frameSp = null, sky = null;
  grain = new TilingSprite({ texture: toTexture(noiseTile(), 1), width: 10, height: 10 }); grain.blendMode = 'multiply'; grain.alpha = .2; grain.visible = Boolean(stage.quality.level.grain);
  const lamp = H.bakeHalo('255,196,112');
  const threads = new Container();
  const addHang = (key, make, fx0, len, seed, w = 90) => { const c = new Container(), line = new Graphics().moveTo(0, 0).lineTo(0, len).stroke({ width: 1, color: 0xfff8ee, alpha: .65 }), sp = tex.sprite(key, make, .5, .12); sp.y = len - 4; sp.scale.set(w / 120); c.addChild(line, sp); threads.addChild(c); popup.hang(c, { seed, power: .03 }); hang.push({ c, fx0, seed }); return c; };
  const sun = addHang('sun', H.bakeSun, .8, 150, 1, 88), moon = addHang('moon', H.bakeMoon, .8, 150, 2, 88);
  addHang('cloud0', () => H.bakeCloud(0), .2, 172, 3, 112); addHang('cloud1', () => H.bakeCloud(1), .52, 132, 4, 80);

  function bigTexture(node, make) { const old = node.texture; node.texture = make(); if (old !== Texture.EMPTY) old.destroy(true); }
  function layout(w, h) {
    const first = !view.w; view.w = w; view.h = h; stage.app.stage.hitArea = new Rectangle(0, 0, w, h);
    if (!sky) { sky = new Sprite(Texture.EMPTY); hills = [0, 1, 2, 3].map(() => new Sprite(Texture.EMPTY)); frameSp = new Sprite(Texture.EMPTY); back.addChild(sky, threads, ...hills); front.addChild(frameSp, grain); }
    const W = w + 90, HH = h + 60;
    bigTexture(sky, () => H.bakeSky(W, HH)); hills.forEach((s, i) => bigTexture(s, () => H.bakeHills(W, HH, i))); bigTexture(frameSp, () => H.bakeFront(w, h));
    for (const s of [sky, ...hills]) s.position.set(-45, -30);
    grain.width = w; grain.height = h;
    if (first) reset(true); else clampView();
  }
  const limits = () => { const free = view.h - view.pads.top - view.pads.bottom; return [Math.min(.9, Math.min(view.w / 720, free / 460)), 2.4]; };
  function reset(now) { const free = view.h - view.pads.top - view.pads.bottom; view.tz = Math.max(limits()[0], Math.min(1.7, Math.min(view.w / 566, free / 430))); [view.tx, view.ty] = iso(4.8, 4.3); view.ty -= 6; if (now) { view.x = view.tx; view.y = view.ty; view.z = view.tz; } }
  function clampView() { const [a, b] = limits(); view.tz = Math.max(a, Math.min(b, view.tz)); const [ax] = iso(0, home.rows), [bx] = iso(home.cols, 0); view.tx = Math.max(ax + 60, Math.min(bx - 60, view.tx)); view.ty = Math.max(-20, Math.min((home.cols + home.rows) * 16 - 10, view.ty)); }
  const mid = () => view.pads.top + (view.h - view.pads.top - view.pads.bottom) / 2;
  const toWorld = (px, py) => [(px - view.w / 2) / view.z + view.x, (py - mid()) / view.z + view.y];

  // ---- furniture ----
  const stateOf = o => {
    const base = { broken: Boolean(o.broken), dirty: Boolean(o.dirty), fire: Boolean(o.fire), serving: o.serving ? `${o.serving.kind}${o.serving.spoiled ? '_spoiled' : ''}` : '' };
    if (o.type === 'plot') return { ...base, stage: !o.sown ? 0 : o.grow >= 1 ? 3 : o.grow > .4 ? 2 : 1, wet: o.wet > 0 };
    if (o.type === 'alarm') return { ...base, alert: Boolean(sim.s.npcs?.some(n => n.role === 'burglar')) };
    if (o.type === 'smoke_alarm') return { ...base, alert: Boolean(sim.s.objects.some(x => x.fire)) };
    if (o.type === 'crib') return { ...base, baby: Boolean(o.baby), crying: Boolean(o.baby?.crying) };
    if (o.type.startsWith('bed')) { const p = sim.s.people.find(q => q.on?.obj === o.id && q.cur?.phase === 'do'); return p ? { ...base, sleeper: p.look } : base; }
    return base;
  };
  const keyOf = (type, rot, s) => `${type}|${rot}|${s.sleeper ? lookKey(s.sleeper) : ''}${s.stage ?? ''}${s.wet ? 'w' : ''}${s.broken ? 'b' : ''}${s.dirty ? 'd' : ''}${s.fire ? 'f' : ''}${s.alert ? 'a' : ''}${s.baby ? 'y' : ''}${s.crying ? 'c' : ''}${s.serving ? `|${s.serving}` : ''}`;
  const zOff = o => {
    if (o.hostId) {
      const h = sim.obj(o.hostId);
      if (h) return data.catalog.items[h.type]?.surfaceH ?? .72;
    }
    return o._surfaceH || 0;
  };
  function dress(sp, type, rot, st) { const m = safeModel(type, st), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2); sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h); tex.show(sp, keyOf(type, rot, st), () => bakeModel(m, rot, type.length * 5 + type.charCodeAt(0))); }
  const seatIn = (sp, o) => { const t = data.catalog.items[o.type], [w, d] = footprint(t.w, t.d, o.rot); sp.position.set(...iso(o.x + w / 2, o.y + d / 2, zOff(o))); };
  const boxOf = (o, inset = .08) => { const t = data.catalog.items[o.type], z = zOff(o), b = turnBox([inset, inset, 0, t.w - inset, t.d - inset, t.h], t.w, t.d, o.rot); return [b[0] + o.x, b[1] + o.y, b[2] + z, b[3] + o.x, b[4] + o.y, b[5] + z]; };
  const brokenBadge = () => {
    const c = new Container(), disc = tex.sprite('discBad', () => bakeCanvas(34, 34, g => cut(g, oval(17, 17, 14, 14), '#c44638', { depth: 2, rim: 1, wash: .35 }), 3), .5, .5);
    const ic = tex.sprite('icon|wrenchW', () => bakeCanvas(24, 24, g => { g.strokeStyle = '#fff8ee'; g.lineWidth = 2.1; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS.wrench)); }, 4), .5, .5);
    ic.scale.set(.75); c.addChild(disc, ic); notes.addChild(c); return c;
  };
  function syncObjects() {
    const seen = new Set();
    for (const o of sim.s.objects) {
      seen.add(o.id); let e = objs.get(o.id); const st = stateOf(o), key = keyOf(o.type, o.rot, st);
      if (!e) { e = { sp: tex.sprite(key, () => bakeModel(safeModel(o.type, st), o.rot, o.type.length * 5 + o.type.charCodeAt(0))), bad: null }; objs.set(o.id, e); (data.catalog.items[o.type].flat ? rugs : sorted).addChild(e.sp); }
      if (e.key !== key) { e.key = key; dress(e.sp, o.type, o.rot, st); }
      e.box = boxOf(o); e.o = o; seatIn(e.sp, o); e.sp.visible = o.id !== hidden;
      e.sp.tint = o.broken ? 0xd9b8b0 : 0xffffff;
      if (o.broken && !e.bad) e.bad = brokenBadge();
      else if (!o.broken && e.bad) { e.bad.destroy({ children: true }); e.bad = null; }
      if (e.bad) { e.bad.visible = o.id !== hidden; e.bad.position.set(e.sp.x, e.sp.y - 34); }
      if (data.catalog.items[o.type].light && !glows.has(o.id)) { const g = new Sprite(lamp); g.anchor.set(.5); g.blendMode = 'add'; g.scale.set(1.7); glow.addChild(g); glows.set(o.id, g); }
      const g = glows.get(o.id); if (g) g.position.set(e.sp.x, e.sp.y - 38);
    }
    for (const [id, e] of objs) if (!seen.has(id)) { objs.delete(id); e.bad?.destroy({ children: true }); glows.get(id)?.destroy(); glows.delete(id); popup.fold(e.sp, () => e.sp.destroy()); e.sp.zIndex = 0; }
  }
  // ---- people ----
  function actor(p) {
    const lk = lookKey(p.look), make = part => { const q = PARTS[part]; return tex.sprite(`doll|${part}|${lk}`, () => bakePart(part, p.look), q.x / q.w, q.y / q.h); };
    const rig = createRig(make, JOINT), shade = new Sprite(shadeTex); shade.anchor.set(.5); rig.node.addChildAt(shade, 0);
    const bub = new Container(), disc = tex.sprite('disc', () => bakeCanvas(38, 44, g => cut(g, { path: new Path2D('M19 3a16 16 0 0 1 5 31l-5 6-5-6a16 16 0 0 1 5-31z'), box: [3, 3, 32, 37] }, '#fff6e2', { depth: 2.5, rim: 1, wash: .5 }), 3), .5, .92), ic = new Sprite(Texture.EMPTY); ic.anchor.set(.5); ic.y = -23; ic.scale.set(.8); bub.addChild(disc, ic); notes.addChild(bub);
    sorted.addChild(rig.node);
    const a = { rig, bub, ic, lk, shade, x: p.x, y: p.y, seed: (typeof p.id === 'number' ? p.id : 7) * 1.7, make, icon: '' }; actors.set(p.id, a); return a;
  }
  const shadeTex = bakeCanvas(40, 22, g => { softPoly(g, Array.from({ length: 16 }, (_, i) => [20 + Math.cos(i * .3927) * 12, 11 + Math.sin(i * .3927) * 5]), .55, 5); });
  const iconTex = (id, col = '#7a3f34') => tex.sprite(`icon|${id}|${col}`, () => bakeCanvas(24, 24, g => { g.strokeStyle = col; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS[id] || ICONS.star)); }, 4), .5, .5);
  const crystal = createCrystal(notes, { tex, reduced, stopMotion });
  const cues = createThoughtCues(notes, { tex, makeIcon: iconTex, reduced, stopMotion });
  function spot(p) { // where the paper feet go, plus the piece of furniture to sort against
    const c = p.cur, o = c?.phase === 'do' && c.obj !== undefined ? sim.obj(c.obj) : null;
    if (!o || !(p.on || data.actions[c.action].pose === 'wash') || !SEAT[o.type]) return null;
    const t = data.catalog.items[o.type], [lx, ly, z] = SEAT[o.type](c.slot || 0), [x, y] = turn(lx, ly, t.w, t.d, o.rot);
    return { o, x: o.x + x, y: o.y + y, z };
  }
  function stepActors(t, dt, tick) {
    const cast = [...sim.s.people, ...(sim.s.visitor ? [sim.s.visitor] : []), ...(sim.s.npcs || [])];
    const activeIds = new Set(cast.map(p => p.id));
    for (const [id, old] of actors) if (!activeIds.has(id)) { old.rig.node.destroy({ children: true }); old.bub.destroy({ children: true }); actors.delete(id); }
    for (const p of cast) {
      const renderLook = p.inPool ? { ...p.look, swim: true } : p.look;
      const curLk = lookKey(renderLook);
      let a = actors.get(p.id);
      if (a && a.lk !== curLk) { a.rig.node.destroy({ children: true }); a.bub.destroy({ children: true }); actors.delete(p.id); a = null; }
      a ??= actor({ ...p, look: renderLook });
      const s = spot(p), act = p.cur?.phase === 'do' ? data.actions[p.cur.action] : null, lying = act?.pose === 'lie' && p.on;
      let gx = s ? s.x : p.x + .5, gy = s ? s.y : p.y + .5;
      if (p.inPool && sim.s.lot?.pool?.length) {
        const poolList = sim.s.lot.pool;
        const pk = poolList[(typeof p.id === 'number' ? p.id : 0) % poolList.length];
        const m = /^(\d+),(\d+)$/.exec(pk);
        if (m) { gx = +m[1] + .5; gy = +m[2] + .5; }
      }
      const steppedMove = stopMotion();
      if (!steppedMove || tick) {
        const effDt = steppedMove ? (1 / 12) : dt;
        const k = p.cur?.phase === 'walk' ? 1 - Math.exp(-effDt * 14) : 1 - Math.exp(-effDt * 9), far = Math.abs(gx - a.x) + Math.abs(gy - a.y) > 2.5;
        a.x += (gx - a.x) * (far ? 1 : k); a.y += (gy - a.y) * (far ? 1 : k); a.z = (a.z || 0) + ((s ? s.z : 0) - (a.z || 0)) * k;
      }
      a.s = s; a.gone = p.away; a.rig.node.visible = !p.away && !lying; a.lying = lying;
      const [sx, sy] = iso(a.x, a.y, a.z), sit = s && !s.o.type.startsWith('shower'), isGhost = p.role === 'ghost';
      const poolBob = p.inPool ? 14 + Math.sin(t * 3 + a.seed) * 1.6 : 0;
      a.rig.node.position.set(sx, sy + (sit ? 9 : isGhost ? -6 : poolBob)); a.rig.node.scale.set(p.age === 'child' ? 0.78 : 1); a.rig.node.alpha = isGhost ? .76 : 1; a.shade.visible = !s && !isGhost && !p.inPool;
      a.px = sx; a.py = sy;
      if (lying) { const [w, d] = sim.size(sim.obj(p.on.obj)), o = sim.obj(p.on.obj); [a.px, a.py] = iso(o.x + w / 2, o.y + d / 2, .3); }
      const npcIcon = p.role ? NPC_ICON[p.role] : '';
      const crit = !p.role && !p.away ? sim.criticalNeed?.(p) : null;
      const baseIcon = p.poolTrapped ? 'broken' : (act && p.cur.action !== 'walk' ? act.icon : npcIcon || (crit ? crit.icon : ''));
      const iconCol = p.poolTrapped || (crit && !act) ? '#a42c22' : '#7a3f34';
      const iconKey = baseIcon ? `${baseIcon}|${iconCol}` : '';
      const hasCue = cues.has(p.id);
      a.bub.visible = Boolean(baseIcon) && !p.away && !hasCue;
      a.bub.position.set(a.px, a.py - (lying ? 26 : p.age === 'child' ? 54 : 66));
      if (baseIcon && iconKey !== a.icon) { const n = iconTex(baseIcon, iconCol); n.y = -23; n.scale.set(.8); a.ic.destroy(); a.bub.addChild(a.ic = n); a.icon = iconKey; }
      if (tick) {
        let pose = p.cur?.phase === 'walk' ? 'walk' : act ? act.pose : (p.cur?.phase === 'do' && p.role ? 'use' : 'stand');
        if (sit && pose !== 'doze') pose = pose === 'eat' ? 'eat' : 'sit';
        const q = reduced() ? POSES[pose === 'walk' || pose === 'lie' ? 'stand' : pose](.2) : (POSES[pose] ?? POSES.stand)(t + a.seed);
        if (sit) { q.ll = -1.1; q.rl = -1; q.legs = 0; }
        a.rig.set(q, p.dir === 1 || p.dir === 2);
        const bk = p.dir >= 2, hk = bk ? 'headBack' : q.asleep ? 'headSleep' : 'head', bd = bk ? 'bodyBack' : 'body';
        if (a.hk !== hk) { a.hk = hk; tex.show(a.rig.parts.head, `doll|${hk}|${a.lk}`, () => bakePart(hk, renderLook)); }
        if (a.bd !== bd) { a.bd = bd; tex.show(a.rig.parts.body, `doll|${bd}|${a.lk}`, () => bakePart(bd, renderLook)); }
      }
    }
  }
  function sortAll() {
    const list = [...walls];
    for (const e of objs.values()) if (e.sp.parent === sorted) list.push({ node: e.sp, box: e.box, id: e.o.id, rot: e.o.rot });
    if (ghost && ghost.sp.parent === sorted) list.push({ node: ghost.sp, box: boxOf(ghost, .1) });
    const riders = [];
    for (const a of actors.values()) if (a.s) riders.push(a); else list.push({ node: a.rig.node, box: [a.x - .2, a.y - .2, 0, a.x + .2, a.y + .2, 1.4] });
    const nodes = [];
    for (const i of isoOrder(list.map(l => l.box))) { const l = list[i], on = riders.filter(a => a.s.o.id === l.id && l.id); if (l.rot === 1 || l.rot === 2) nodes.push(...on.map(a => a.rig.node), l.node); else nodes.push(l.node, ...on.map(a => a.rig.node)); }
    const key = nodes.map(n => n.uid).join();
    if (key !== order) { order = key; nodes.forEach((n, i) => { if (sorted.children[i] !== n) sorted.setChildIndex(n, i); }); }
  }
  // ---- build ghost ----
  function setGhost(g) {
    if (!g) { ghost?.sp.destroy(); ghost = null; hidden = 0; tiles.clear(); return; }
    const flat = data.catalog.items[g.type].flat;
    const host = g.hostId ? sim.obj(g.hostId) : null;
    const gWithH = { ...g, _surfaceH: host ? (data.catalog.items[host.type]?.surfaceH ?? .72) : 0 };
    if (!ghost || ghost.type !== g.type) { ghost?.sp.destroy(); ghost = { sp: tex.sprite(keyOf(g.type, g.rot, {}), () => bakeModel(safeModel(g.type, {}), g.rot, g.type.length * 5 + g.type.charCodeAt(0))) }; (flat ? rugs : sorted).addChild(ghost.sp); }
    Object.assign(ghost, gWithH); hidden = g.id || 0; dress(ghost.sp, g.type, g.rot, {}); seatIn(ghost.sp, ghost);
    ghost.sp.alpha = .88; ghost.sp.tint = g.ok ? 0xffffff : 0xff9a86;
    const [w, d] = footprint(data.catalog.items[g.type].w, data.catalog.items[g.type].d, g.rot);
    tiles.clear().poly([iso(g.x, g.y), iso(g.x + w, g.y), iso(g.x + w, g.y + d), iso(g.x, g.y + d)].flat()).fill({ color: g.ok ? 0xbfe6a8 : 0xe0604a, alpha: .6 }).stroke({ width: 2, color: 0xfff8ee });
  }
  // ---- fingers ----
  const down = new Map(); let gest = null;
  const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cellUnder = (px, py) => { const [wx, wy] = toWorld(px, py), [x, y] = unIso(wx, wy); return [x, y]; };
  const ghostHit = (px, py) => { if (!ghost) return false; const [wx, wy] = toWorld(px, py), b = boxOf(ghost, -.15); return inBox(wx, wy, [b[0], b[1], 0, b[3], b[4], Math.max(.5, b[5])]); };
  function pick(px, py) {
    const [wx, wy] = toWorld(px, py);
    const cast = sim.s.visitor ? [...sim.s.people, sim.s.visitor] : sim.s.people;
    if (!building) for (const p of [...cast].reverse()) { const a = actors.get(p.id); if (a && !p.away && Math.abs(wx - a.px) < 17 && wy < a.py + 8 && wy > a.py - (a.lying ? 44 : 92)) return { person: p.id }; }
    const hits = [...objs.values()].filter(e => e.sp.visible && inBox(wx, wy, e.box)).sort((a, b) => sorted.children.indexOf(b.sp) - sorted.children.indexOf(a.sp));
    if (hits[0]) return { obj: hits[0].o.id };
    const [x, y] = unIso(wx, wy).map(Math.floor);
    return sim.grid.inside(x, y) ? { x, y } : null;
  }
  const onDown = e => { if (e.button) return; stage.boost(650); host.setPointerCapture?.(e.pointerId); const [x, y] = at(e); down.set(e.pointerId, [x, y]); if (down.size === 1) { const c = cellUnder(x, y); gest = { x, y, moved: false, drag: ghostHit(x, y) && [c[0] - ghost.x, c[1] - ghost.y] }; } else if (gest) { gest.moved = true; gest.drag = false; } };
  const onMove = e => {
    const old = down.get(e.pointerId); if (!old || !gest) return; stage.boost(650); const [x, y] = at(e);
    if (down.size === 2) { const other = [...down].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(x - other[0], y - other[1]); zoomAt((x + other[0]) / 2, (y + other[1]) / 2, d1 / Math.max(20, d0)); pan((x - old[0]) / 2, (y - old[1]) / 2); }
    else { if (Math.hypot(x - gest.x, y - gest.y) > 9) gest.moved = true; if (gest.moved) { if (gest.drag) { const c = cellUnder(x, y); onGhost?.(Math.round(c[0] - gest.drag[0]), Math.round(c[1] - gest.drag[1])); } else pan(x - old[0], y - old[1]); } }
    down.set(e.pointerId, [x, y]);
  };
  const nearestEdge = (cx, cy) => {
    const ix = Math.floor(cx), iy = Math.floor(cy), fx = cx - ix, fy = cy - iy;
    const opts = [
      { d: fy, dir: 'h', x: ix, y: iy },
      { d: 1 - fy, dir: 'h', x: ix, y: iy + 1 },
      { d: fx, dir: 'v', x: ix, y: iy },
      { d: 1 - fx, dir: 'v', x: ix + 1, y: iy },
    ];
    opts.sort((a, b) => a.d - b.d);
    return { dir: opts[0].dir, x: opts[0].x, y: opts[0].y };
  };
  function drawMark(m) {
    tiles.clear();
    if (!m) return;
    if (m.room) {
      const [ax, ay, bx, by] = m.room;
      tiles.poly([iso(ax, ay), iso(bx + 1, ay), iso(bx + 1, by + 1), iso(ax, by + 1)].flat())
        .fill({ color: 0xbfe6a8, alpha: .38 }).stroke({ width: 3, color: 0x2f6b66 });
    } else if (m.edge) {
      const { dir, x, y } = m.edge, p1 = iso(x, y), p2 = dir === 'h' ? iso(x + 1, y) : iso(x, y + 1);
      tiles.moveTo(...p1).lineTo(...p2).stroke({ width: 5, color: m.bad ? 0xc84232 : 0x2f6b66 });
    }
  }
  const onUp = e => { const had = down.delete(e.pointerId); if (had && gest && !gest.moved && !down.size && e.type === 'pointerup') { const hit = pick(gest.x, gest.y), c = cellUnder(gest.x, gest.y); if (hit?.obj) popup.press(objs.get(hit.obj).sp, .6); onPick?.(hit, [Math.floor(c[0]), Math.floor(c[1])], nearestEdge(c[0], c[1])); } if (!down.size) gest = null; };
  const pan = (dx, dy) => { view.tx -= dx / view.z; view.ty -= dy / view.z; clampView(); view.x = view.tx; view.y = view.ty; };
  function zoomAt(px, py, k) { const [wx, wy] = toWorld(px, py); view.tz *= k; clampView(); view.z = view.tz; view.tx = wx - (px - view.w / 2) / view.z; view.ty = wy - (py - mid()) / view.z; clampView(); view.x = view.tx; view.y = view.ty; }
  const onWheel = e => { e.preventDefault(); stage.boost(650); zoomAt(...at(e), Math.exp(-e.deltaY * .0012)); };
  host.addEventListener('pointerdown', onDown); host.addEventListener('pointermove', onMove); host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onUp); host.addEventListener('wheel', onWheel, { passive: false });

  const roomGlow = new Sprite(lamp); roomGlow.anchor.set(.5); roomGlow.blendMode = 'add'; roomGlow.scale.set(5.4, 3); roomGlow.position.set(...iso(4.5, 4, .5)); glow.addChild(roomGlow);
  function tick(tk) {
    if (!alive) return;
    const dt = Math.min(.1, tk.deltaMS / 1000); clock += dt; tex.step(); popup.step(dt); stickers.step(dt); crystal.step(dt);
    if (flashT > 0) { flashT = Math.max(0, flashT - dt); routeFlash.alpha = Math.min(1, flashT * 1.6); if (!flashT) routeFlash.clear(); }
    cues.step(dt, pid => {
      const ac = actors.get(pid);
      if (!ac || ac.gone) return null;
      const pp = sim.person(pid);
      return { x: ac.px, y: ac.py - (ac.lying ? 28 : pp?.age === 'child' ? 56 : 68) };
    });
    const b = beatAt(clock), stepped = b !== beat; beat = b;
    if (stepped) { syncSurfaces(); syncDoors(); syncObjects(); }
    stepActors(b, dt, stepped);
    if (stepped) {
      sortAll(); const min = sim.s.min, l = lightAt(min), dk = darkAt(min); lit.tint = l; for (const s of [sky, ...hills]) if (s) s.tint = l; threads.tint = blend(l, 0xffffff, .5); sun.visible = min > 360 && min < 1110; moon.visible = !sun.visible; const up = sim.s.people.some(p => !p.away && data.actions[p.cur?.action]?.pose !== 'lie'); roomGlow.alpha += ((up ? dk * .42 : 0) - roomGlow.alpha) * .15; for (const g of glows.values()) g.alpha = dk * .85;
      darkOverlay.clear();
      if (dk > 0.1) {
        const dCells = sim.darkIndoorCells();
        for (const [cx, cy] of dCells) darkOverlay.poly([iso(cx, cy), iso(cx + 1, cy), iso(cx + 1, cy + 1), iso(cx, cy + 1)].flat());
        if (dCells.length) darkOverlay.fill({ color: 0x161b33, alpha: dk * 0.42 });
      }
    }
    const e = 1 - Math.exp(-dt * 10); view.x += (view.tx - view.x) * e; view.y += (view.ty - view.y) * e; view.z += (view.tz - view.z) * e;
    cam.scale.set(view.z); cam.position.set(view.w / 2 - view.x * view.z, mid() - view.y * view.z);
    const ox = (view.x - 24) * view.z, oy = (view.y - 140) * view.z;
    hills.forEach((s, i) => { s.x = -45 - Math.max(-44, Math.min(44, ox * .03 * (i + 1))); s.y = -30 - Math.max(-28, Math.min(28, oy * .02 * (i + 1))); });
    for (const h of hang) h.c.position.set(view.w * h.fx0 - ox * .02, -8);
    const a = actors.get(selected), p = sim.person(selected);
    ring.visible = Boolean(a) && !p.away && !a.s && !building;
    if (ring.visible) ring.position.set(a.px, a.py);
    const hasBubble = Boolean(a && (a.bub.visible || cues.has(selected)));
    const headTop = a ? a.py - (a.lying ? 32 : p.age === 'child' ? 60 : 74) - (hasBubble ? 42 : 0) : 0;
    crystal.set(a?.px || 0, headTop, p ? sim.mood(p) : 60, Boolean(a) && !p.away && !building);
  }
  stage.app.ticker.add(tick);
  stage.start();
  syncDoors(); syncObjects(); stepActors(0, 1, true); sortAll();
  return {
    get kind() { return stage.kind; }, quality: stage.quality, view, ready: () => tex.ready(), stats: () => ({ kind: stage.kind, bytes: tex.bytes, count: tex.count, fps: stage.app.ticker.FPS }),
    select(i) { selected = i; }, focus(i) { const a = actors.get(i); if (a && !a.gone) { view.tx = a.px; view.ty = a.py - 20; clampView(); } },
    build(on) { building = on; grid.visible = on; if (!on) { setGhost(null); drawMark(null); } }, ghost: setGhost, mark: drawMark,
    wallMode(m) { if (m && m !== wallMode) { wallMode = m; syncSurfaces(); sortAll(); } return wallMode; },
    syncNow() { syncSurfaces(); syncObjects(); sortAll(); },
    pads(top, bottom) { const m = mid(); view.pads = { top, bottom }; const dy = (mid() - m) / view.z; view.y += dy; view.ty += dy; clampView(); }, home: () => reset(false), zoom: k => { view.tz *= k; clampView(); },
    center: () => unIso(...toWorld(view.w / 2, mid())).map(Math.floor),
    unfold(id) { syncObjects(); const e = objs.get(id); if (e) popup.unfold(e.sp); }, screen(x, y, z = 0) { const [a, b] = iso(x, y, z); return [(a - view.x) * view.z + view.w / 2, (b - view.y) * view.z + mid()]; },
    say(pid, text, color) { const a = actors.get(pid); if (a) stickers.pop(text, a.px, a.py - 78, { color, size: 15 }); }, pop(text, x, y, color) { stickers.pop(text, ...iso(x, y, 1), { color, size: 16 }); }, burst(x, y, n) { stickers.burst(...iso(x, y, .6), n); }, sway: v => popup.kickAll(v),
    cue(pid, opts) { cues.show(pid, opts); },
    flashTile(x, y) {
      if (!sim.grid.inside(x, y)) return;
      flashT = 1.25;
      routeFlash.clear().poly([iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)].flat())
        .fill({ color: 0xe05242, alpha: .42 }).stroke({ width: 2.5, color: 0xfff8ee });
    },
    reload(next) { sim = next; cues.clear(); routeFlash.clear(); flashT = 0; for (const e of objs.values()) { e.bad?.destroy({ children: true }); e.sp.destroy(); } objs.clear(); for (const g of glows.values()) g.destroy(); glows.clear(); for (const a of actors.values()) { a.rig.node.destroy({ children: true }); a.bub.destroy({ children: true }); } actors.clear(); order = ''; syncSurfaces(); syncDoors(); syncObjects(); stepActors(0, 1, true); sortAll(); },
    destroy() { alive = false; stage.destroy(); },
  };
}
