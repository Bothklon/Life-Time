// The living picture. Reads the Sim, never changes it. Taps go out through onPick / onGhost.
import { Container, Graphics, Rectangle, Sprite, Texture, TilingSprite } from '../../vendor/pixi.min.mjs';
import { createStage } from '../../core/stage.js';
import { createTextures } from '../../core/textures.js';
import { createPopup } from '../../core/fx/popup.js';
import { createStickers } from '../../core/fx/sticker.js';
import { createThoughtCues } from '../../core/fx/indicator.js';
import { createPuffs } from '../../core/fx/puff.js';
import { createAmbientFx } from '../../core/fx/ambient.js';
import { createBloom } from '../../core/fx/bloom.js';
import { createRig, mirrorPose, POSES } from '../../core/fx/rig.js';
import { createPetRig } from '../../core/fx/pet-rig.js';
import { beatAt } from '../../core/fx/puppet.js';
import { bakeCanvas, cut, cutPoly, dot, line, noiseTile, oval, toTexture } from '../../core/paper.js';
import { footprint, inBox, iso, turn, turnBox } from '../../core/iso/project.js';
import { initialZoom, plotView, quarter, zoomLimits } from '../../core/iso/plot.js';
import { isoOrder } from '../../core/iso/order.js';
import { bakeModel, frame, softPoly } from './kit.js';
import { bedHead, model, MODELS } from './furniture.js';
import { drawFirefly, FIREFLIES, fireflyAt } from './goal-art.js';
const safeModel = (type, st) => model(MODELS.includes(type) ? type : (type === 'crib' ? 'bed' : 'lamp'), st);
const NPC_ICON = { maid: 'broom', gardener: 'wateringCan', repairman: 'wrench', burglar: 'burglar', police: 'shield', firefighter: 'fire', grim: 'reaper', ghost: 'ghost', clown: 'clown', repo: 'bill', social: 'baby', boarding: 'school', tutor: 'school', catcher: 'clown' };
// Cause of death shows in the ghost's paper colour.
const GHOST_TINT = { fire: 0xffb27a, drown: 0x86b8f2, starve: 0xd8e6a0, shock: 0xfff08a };
const STAIN_ART = {
  water: g => { cut(g, oval(27, 17, 19, 8, .08), '#8ec4d6', { depth: 0, rim: .8 }); cut(g, oval(44, 21, 6, 3), '#8ec4d6', { depth: 0, rim: .7 }); dot(g, 21, 14, 3.5, '#fff', .6, 1.5); },
  pee: g => { cut(g, oval(27, 17, 16, 7, -.08), '#e8cf62', { depth: 0, rim: .8 }); cut(g, oval(42, 21, 5, 2.6), '#e8cf62', { depth: 0, rim: .7 }); dot(g, 22, 15, 3, '#fff', .55, 1.3); },
  ash: g => { cut(g, oval(28, 17, 18, 7.5), '#5a5460', { depth: 0, rim: .5 }); cut(g, oval(25, 16, 10, 4), '#37323e', { depth: 0, rim: 0 }); dot(g, 43, 13, 2, '#5a5460'); dot(g, 12, 22, 1.8, '#5a5460'); },
  leaf: g => { for (const [x, y, r, c] of [[18, 14, .4, '#d08a3c'], [31, 19, -.5, '#7f9a48'], [41, 13, .9, '#c4643c'], [26, 24, .1, '#b8963e']]) cut(g, oval(x, y, 6.5, 3.2, r), c, { depth: .8, rim: .7 }); },
  news: g => { cut(g, cutPoly([[10, 17], [28, 7], [46, 15], [28, 26]], 5, .3, 9), '#efe8d8', { depth: 1.4, rim: .8 }); line(g, 'M18 17L29 11M22 19.5L33 13.500M26 22L38 15.500', '#7b7687', 1.3, .8); },
};
import { bakePart, bakeProp, CANE, hasBackHair, jointsOf, lookKey, lookOf, moodForDoll, PARTS, propForAction, proportionOf } from './doll.js';
import { bakePetPart, PET_PARTS, petLookKey, petProportion } from './pet-art.js';
import { ICONS } from './icons.js';
import { bellyOf } from '../logic/family.js';
import { chatty } from '../logic/callers.js';
import { createTraffic } from '../logic/traffic.js';
import { vehicleKey, vehicleModel } from './vehicles.js';
import { MAILBOX_SIZE, mailboxKey, mailboxModel, mailboxPos } from './mailbox.js';
import { LAMP_SIZE, streetLampKey, streetLampModel, streetLampPositions, TRASH_SIZE, trashCanKey, trashCanModel, trashCanPos } from './street-props.js';
import * as H from './house.js';
import { bakeTown, LAWN, litPanes, townHalf } from './town.js';

const SEAT = {
  sofa: s => [.62 + s * .76, .62, .4], sofa_3: s => [.56 + s * .94, .62, .42], sofa_deluxe: s => [.62 + s * .76, .62, .43],
  armchair: () => [.5, .6, .4], chair: () => [.5, .52, .42], chair_dining: () => [.5, .52, .44],
  bench: s => [.6 + s * .8, .6, .41],
  shower: () => [.5, .55, .1], shower_deluxe: () => [.5, .55, .12],
  bathtub: () => [1.0, .52, .24], bathtub_deluxe: () => [1.0, .52, .28],
  hottub: s => [[.55, .55, .36], [1.45, .55, .36], [.55, 1.45, .36], [1.45, 1.45, .36]][s % 4],
  ...Object.fromEntries(['bed_double_basic', 'bed_double_mod', 'bed_double_deluxe'].map(id => [id, s => [.46 + s * 1.08, 1.7, .46]])), // two on the edge at the foot of the bed
  toilet: () => [.5, .58, .36], toilet_deluxe: () => [.5, .58, .38],
};
const LIE = 50; // from a head on a pillow down to where the feet of a standing doll would be
const LIGHT = [[0, 0x737cb6], [320, 0x737cb6], [400, 0xe8b9a6], [490, 0xffffff], [1000, 0xffffff], [1090, 0xffd2a4], [1180, 0xab93c2], [1270, 0x737cb6], [1440, 0x737cb6]];
const blend = (a, b, t) => [16, 8, 0].reduce((v, s) => v | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s), 0);
const tintOf = (c, l) => [16, 8, 0].reduce((v, s) => v | (Math.round(((c >> s) & 255) * ((l >> s) & 255) / 255) << s), 0);
export const lightAt = min => { const i = LIGHT.findIndex(l => l[0] > min), [a, b] = [LIGHT[i - 1] ?? LIGHT[0], LIGHT[i] ?? LIGHT[LIGHT.length - 1]]; return blend(a[1], b[1], (min - a[0]) / (b[0] - a[0] || 1)); };
export const darkAt = min => (min < 330 || min > 1230 ? 1 : min < 450 ? (450 - min) / 120 : min > 1080 ? (min - 1080) / 150 : 0);

export async function createScene(host, { sim, prefer, reduced, stopMotion = () => true, isCovered, onPick, onGhost, onLost, onRestored }) {
  const data = sim.data, home = data.home;
  let grain = null;
  const stage = await createStage(host, { prefer, background: '#abc48e', onLost, onRestored, isCovered, onResize: layout, onQuality: lv => { if (grain) grain.visible = Boolean(lv.grain); } });
  const tex = createTextures({ maxBytes: 90e6 }), popup = createPopup({ reduced });
  const root = stage.app.stage;
  const cam = new Container({ isRenderGroup: true }), front = new Container({ isRenderGroup: true });
  root.addChild(cam, front);
  const Z2 = H.FLOOR2_Z, Z2_PX = Z2 * 40;
  const lit = new Container(), lowerWrap = new Container(), island = new Container(), rugs = new Container(), darkOverlay = new Graphics(), marks = new Container(), sorted = new Container(), glow = new Container(), glow1 = new Container(), glow2 = new Container(), notes = new Container(), fx = new Container();
  const overlay = new Graphics(); overlay.eventMode = 'none';
  lowerWrap.addChild(island, rugs, darkOverlay, marks, sorted, overlay);
  const upperWrap = new Container(), floor2Wrap = new Container(), rugs2 = new Container(), darkOverlay2 = new Graphics(), ghost1F = new Graphics(), marks2 = new Container(), sorted2 = new Container(), overlay2 = new Graphics();
  overlay2.eventMode = 'none'; upperWrap.y = -Z2_PX; upperWrap.visible = false;
  upperWrap.addChild(floor2Wrap, rugs2, darkOverlay2, ghost1F, marks2, sorted2, overlay2);
  lit.addChild(lowerWrap, upperWrap);
  glow2.y = -Z2_PX; glow2.visible = false; glow.addChild(glow1, glow2);
  const town = new Container(), lawn = new Sprite(Texture.WHITE), ground = new Sprite(Texture.EMPTY), windows = new Graphics(); town.addChild(lawn, ground);
  cam.addChild(town, windows, lit, glow, notes, fx);
  const stickers = createStickers(fx, { reduced }), puffs = createPuffs(fx, { reduced, stopMotion }), ambient = createAmbientFx(fx, { max: 56, reduced, stopMotion });
  const view = { x: 0, y: 0, z: 1, tx: 0, ty: 0, tz: 1, pads: { top: 110, bottom: 150 }, w: 0, h: 0 };
  let spec = sim.lotSpec();
  let V = plotView(spec.cols, spec.rows); // which corner of the plot we look from; world tiles in, picture out
  const objs = new Map(), actors = new Map(), petActors = new Map(), glows = new Map(), vehs = new Map(), streetLamps = new Map();
  let mb = null, trash = null, fxClock = 0, fxTick = 0;
  const traffic = createTraffic(spec);
  let clock = 0, beat = -1, vehClock = 0, selected = 0, ghost = null, order = '', order2 = '', hidden = 0, building = false, alive = true, wallMode = 'cutaway', viewFloor = 0, roomGlow = null;

  // ---- fixed lot base (themed & sized per lot) + dynamic floors & modular walls ----
  const asSeen = () => ({ ...home, cols: V.cols, rows: V.rows, gate: spec.gate, turned: V.q % 2 === 1 }); // the plot as wide and deep as it looks from here
  const lotSigOf = sp => `${sp.cols}x${sp.rows}|${sp.gate.x},${sp.gate.y}`;
  let curTheme = spec.theme, curLotSig = lotSigOf(spec);
  const makeBase = () => { const v = V, th = curTheme, sp = spec; return [`lotBase|${th}|${sp.cols}x${sp.rows}|${sp.gate.x}|${v.q}`, () => H.bakeLotBase(v, sp, th)]; };
  const lotBase = tex.sprite(...makeBase()); island.addChild(lotBase);
  const floorSig = () => `${V.q}|${spec.cols}x${spec.rows}#${Object.entries(sim.s.lot?.floors || {}).sort().map(e => e.join(':')).join('|')}#${(sim.s.lot?.walls || []).length}#${(sim.s.lot?.pool || []).slice().sort().join(',')}`;
  const wallSig = () => `${V.q}|${spec.cols}x${spec.rows}|${wallMode}|${(sim.s.lot?.walls || []).join(',')}|${Object.entries(sim.s.lot?.openings || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(sim.s.lot?.wallPaint || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(sim.s.lot?.wallExtPaint || {}).sort().map(e => e.join(':')).join(',')}`;
  const upperFloorSig = () => { const u = sim.s.lot?.upper; return !u || !Object.keys(u.floors || {}).length ? '' : `${V.q}|${spec.cols}x${spec.rows}#${Object.entries(u.floors).sort().map(e => e.join(':')).join('|')}#${(u.walls || []).length}`; };
  const upperWallSig = () => { const u = sim.s.lot?.upper; return !u || (!(u.walls || []).length && !(u.railings || []).length) ? '' : `${V.q}|${spec.cols}x${spec.rows}|${wallMode}|${(u.walls || []).join(',')}|${(u.railings || []).join(',')}|${Object.entries(u.openings || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(u.wallPaint || {}).sort().map(e => e.join(':')).join(',')}|${Object.entries(u.wallExtPaint || {}).sort().map(e => e.join(':')).join(',')}`; };
  let fKey = floorSig(), wKey = '', f2Key = '', w2Key = '';
  const makeFloors = () => { const h = asSeen(), l = V.lot(sim.s.lot); return [`floors|${fKey}`, () => H.bakeFloors(h, l)]; };
  const floorSp = tex.sprite(...makeFloors()); island.addChild(floorSp);
  let floor2Sp = null;
  const putIsland = () => { const f = H.islandFrame(V); for (const sp of [lotBase, floorSp, floor2Sp]) if (sp) sp.position.set(f.x, f.y); };
  putIsland();
  let walls = [], walls2 = [];
  function drawGhost1F() {
    ghost1F.clear();
    if (!building || viewFloor !== 1) return;
    for (const k of sim.s.lot?.walls || []) {
      const m = /^([hv]):(\d+),(\d+)$/.exec(k); if (!m) continue;
      const dir = m[1], x = +m[2], y = +m[3];
      const p1 = V.iso(x, y), p2 = dir === 'h' ? V.iso(x + 1, y) : V.iso(x, y + 1);
      ghost1F.moveTo(...p1).lineTo(...p2);
    }
    ghost1F.stroke({ width: 2, color: 0xfff8ee, alpha: .38 });
  }
  function applyFloorVis() {
    const up = viewFloor === 1;
    upperWrap.visible = up;
    glow2.visible = up;
    lowerWrap.alpha = up ? 0.88 : 1;
    lowerWrap.tint = up ? 0xc8cce0 : 0xffffff;
    grid.visible = building && !up;
    grid2.visible = building && up;
    drawGhost1F();
  }
  function applyLotGeometry(forceReset = false) {
    spec = sim.lotSpec();
    curLotSig = lotSigOf(spec);
    curTheme = spec.theme;
    V = plotView(spec.cols, spec.rows, V.q);
    traffic.setLot(spec);
    tex.show(lotBase, ...makeBase());
    putIsland();
    drawGrid();
    drawPanes();
    if (half > 0) paintTown();
    if (roomGlow) roomGlow.position.set(...V.iso((spec.cols - 1) * .45, (spec.rows - 1) * .44, .5));
    if (forceReset && view.w) reset(true);
    else if (view.w) clampView();
  }
  function syncSurfaces() {
    const nextSpec = sim.lotSpec(), nextSig = lotSigOf(nextSpec);
    if (nextSig !== curLotSig) {
      applyLotGeometry(false);
    } else if (nextSpec.theme !== curTheme) {
      spec = nextSpec;
      curTheme = nextSpec.theme;
      tex.show(lotBase, ...makeBase());
      drawPanes();
      if (half > 0) paintTown();
    }
    const fk = floorSig();
    if (fk !== fKey) {
      fKey = fk;
      tex.show(floorSp, ...makeFloors());
    }
    const wk = wallSig();
    if (wk !== wKey) {
      wKey = wk;
      for (const w of walls) w.node.destroy();
      walls = H.wallPieces(asSeen(), V.lot(sim.s.lot), wallMode, V.mask(sim.indoorMask)).map(w => {
        const q = frame(w.model, 0), sp = tex.sprite(w.texKey, () => bakeModel(w.model, 0, 3), q.ax, q.ay);
        sp.position.set(...iso(w.box[0], w.box[1]));
        sorted.addChild(sp);
        return { node: sp, box: w.box };
      });
      order = '';
      drawGhost1F();
    }
    const f2k = upperFloorSig();
    if (!f2k) {
      f2Key = '';
      if (floor2Sp) { floor2Sp.destroy(); floor2Sp = null; }
    } else if (f2k !== f2Key) {
      f2Key = f2k;
      const h = asSeen(), u = V.lot(sim.s.lot)?.upper;
      if (!floor2Sp) { floor2Sp = tex.sprite(`floors2|${f2k}`, () => H.bakeUpperFloors(h, u)); floor2Wrap.addChild(floor2Sp); putIsland(); }
      else tex.show(floor2Sp, `floors2|${f2k}`, () => H.bakeUpperFloors(h, u));
    }
    const w2k = upperWallSig();
    if (!w2k) {
      w2Key = '';
      if (walls2.length) { for (const w of walls2) w.node.destroy(); walls2 = []; order2 = ''; }
    } else if (w2k !== w2Key) {
      w2Key = w2k;
      for (const w of walls2) w.node.destroy();
      const u = V.lot(sim.s.lot)?.upper;
      const pieces = [...H.wallPieces(asSeen(), u, wallMode, V.mask(sim.indoorMask2)), ...H.railingPieces(u)];
      walls2 = pieces.map(w => {
        const q = frame(w.model, 0), sp = tex.sprite(w.texKey, () => bakeModel(w.model, 0, 3), q.ax, q.ay);
        sp.position.set(...iso(w.box[0], w.box[1]));
        sorted2.addChild(sp);
        return { node: sp, box: w.box };
      });
      order2 = '';
    }
  }
  function syncDoors() {}
  const ring = tex.sprite('ring', () => bakeCanvas(56, 34, g => { g.translate(28, 16); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; cut(g, oval(Math.cos(a) * 21, Math.sin(a) * 10.5, 4.6, 2.8, a), '#f6c95f', { depth: 1.4, rim: 1 }); } }), .5, .47); marks.addChild(ring);
  const tiles = new Graphics(), grid = new Graphics(), routeFlash = new Graphics(); marks.addChild(grid, tiles, routeFlash);
  const tiles2 = new Graphics(), grid2 = new Graphics(), routeFlash2 = new Graphics(); marks2.addChild(grid2, tiles2, routeFlash2);
  let flashT = 0;
  function drawGrid() {
    for (const gr of [grid, grid2]) {
      gr.clear();
      for (let x = 0; x <= V.cols; x++) gr.moveTo(...iso(x, 0)).lineTo(...iso(x, V.rows));
      for (let y = 0; y <= V.rows; y++) gr.moveTo(...iso(0, y)).lineTo(...iso(V.cols, y));
      gr.stroke({ width: 1, color: 0xfff8ee, alpha: .5 });
    }
  }
  drawGrid(); grid.visible = false; grid2.visible = false;
  syncSurfaces();
  // ---- town around the house, box frame in front ----
  let frameSp = null, half = 0;
  lawn.position.set(-4000, -4000); lawn.setSize(8000, 8000);
  function drawPanes() { windows.clear(); for (const p of litPanes(V, spec)) windows.poly(p.flat()); windows.fill({ color: 0xffd58a }); }
  drawPanes(); windows.visible = false;
  const paintTown = () => bigTexture(ground, () => { const t = bakeTown(V, spec, half); ground.position.set(t.x, t.y); return t.tex; });
  grain = new TilingSprite({ texture: toTexture(noiseTile(), 1), width: 10, height: 10 }); grain.blendMode = 'multiply'; grain.alpha = .2; grain.visible = Boolean(stage.quality.level.grain);
  const lamp = H.bakeHalo('255,196,112');
  const sirenHalo = H.bakeHalo('255,255,255');
  const fireflyTex = bakeCanvas(16, 16, g => { g.translate(8, 8); drawFirefly(g); }, 2);
  const fireflies = new Map(), ffPos = { x: 0, y: 0, alpha: 1 };

  function bigTexture(node, make) { const old = node.texture; node.texture = make(); if (old !== Texture.EMPTY) old.destroy(true); }
  function layout(w, h) {
    const first = !view.w; view.w = w; view.h = h; stage.app.stage.hitArea = new Rectangle(0, 0, w, h);
    if (!frameSp) { frameSp = new Sprite(Texture.EMPTY); front.addChild(frameSp, grain); }
    if (townHalf(w) > half) { half = townHalf(w); paintTown(); }
    bigTexture(frameSp, () => H.bakeFront(w, h));
    grain.width = w; grain.height = h;
    if (first) reset(true); else clampView();
  }
  const limits = () => zoomLimits(view.w, view.h, view.pads, spec.cols, spec.rows);
  function reset(now) { view.tz = initialZoom(view.w, view.h, view.pads, spec.cols, spec.rows, { overview: building }); [view.tx, view.ty] = V.iso((spec.cols - 1) * .48, (spec.rows - 1) * .48); view.ty -= 6; clampView(); if (now) { view.x = view.tx; view.y = view.ty; view.z = view.tz; } }
  function clampView() { const [a, b] = limits(); view.tz = Math.max(a, Math.min(b, view.tz)); const [ax] = iso(0, V.rows), [bx] = iso(V.cols, 0); view.tx = Math.max(ax + 60, Math.min(bx - 60, view.tx)); view.ty = Math.max(-20, Math.min((spec.cols + spec.rows) * 16 - 10, view.ty)); }
  const mid = () => view.pads.top + (view.h - view.pads.top - view.pads.bottom) / 2;
  const toWorld = (px, py) => [(px - view.w / 2) / view.z + view.x, (py - mid()) / view.z + view.y];

  // ---- furniture ----
  const stateOf = o => {
    const base = { broken: Boolean(o.broken), dirty: Boolean(o.dirty), fire: Boolean(o.fire), burnt: Boolean(o.burnt && !o.fire), down: Boolean(o.down), serving: o.serving ? `${o.serving.kind}${o.serving.spoiled ? '_spoiled' : ''}` : '' };
    if (o.type === 'plot') return { ...base, stage: !o.sown ? 0 : o.grow >= 1 ? 3 : o.grow > .4 ? 2 : 1, wet: o.wet > 0 };
    if (o.type === 'alarm') return { ...base, alert: Boolean(sim.s.npcs?.some(n => n.role === 'burglar')) };
    if (o.type === 'smoke_alarm') return { ...base, alert: Boolean(sim.s.objects.some(x => x.fire)) };
    if (o.type === 'crib') return { ...base, baby: Boolean(o.baby), crying: Boolean(o.baby?.crying) };
    if (o.type === 'paper_disco_ball') return { ...base, on: Boolean(o.on || sim.s.partyDay === sim.s.day) };
    if (o.type === 'firefly_lantern') return { ...base, night: sim.isNight() };
    if (o.type === 'dessert_cart') return { ...base, empty: (o.servings ?? 6) <= 0 };
    if (o.type.startsWith('bed')) { const looks = []; for (const q of sim.s.people) if (q.on?.obj === o.id && q.cur?.phase === 'do' && data.actions[q.cur.action]?.pose === 'lie') looks[q.on.slot || 0] = lookOf(q); return looks.length ? { ...base, sleeper: Array.from(looks, l => l || null) } : { ...base, messy: Boolean(o.messy) }; }
    return base;
  };
  const keyOf = (type, rot, s) => `${type}|${rot}|${s.sleeper ? s.sleeper.map(l => l ? lookKey(l) : '').join('+') : ''}${s.stage ?? ''}${s.wet ? 'w' : ''}${s.broken ? 'b' : ''}${s.dirty ? 'd' : ''}${s.fire ? 'f' : ''}${s.alert ? 'a' : ''}${s.baby ? 'y' : ''}${s.crying ? 'c' : ''}${s.messy ? 'm' : ''}${s.burnt ? 'u' : ''}${s.down ? 'l' : ''}${s.on ? 'o' : ''}${s.night ? 'n' : ''}${s.empty ? 'e' : ''}${s.serving ? `|${s.serving}` : ''}`;
  const zOff = o => {
    if (o.hostId) {
      const h = sim.obj(o.hostId);
      if (h) return data.catalog.items[h.type]?.surfaceH ?? .72;
    }
    return o._surfaceH || 0;
  };
  function dress(sp, type, rot, st) { const m = safeModel(type, st), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2); sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h); tex.show(sp, keyOf(type, rot, st), () => bakeModel(m, rot, type.length * 5 + type.charCodeAt(0))); }
  const seatIn = (sp, o) => { const t = data.catalog.items[o.type], [w, d] = footprint(t.w, t.d, o.rot); sp.position.set(...V.iso(o.x + w / 2, o.y + d / 2, zOff(o))); };
  const boxOf = (o, inset = .08) => { const t = data.catalog.items[o.type], z = zOff(o), b = turnBox([inset, inset, 0, t.w - inset, t.d - inset, t.h], t.w, t.d, o.rot); return V.box([b[0] + o.x, b[1] + o.y, b[2] + z, b[3] + o.x, b[4] + o.y, b[5] + z]); };
  const brokenBadge = () => {
    const c = new Container(), disc = tex.sprite('discBad', () => bakeCanvas(34, 34, g => cut(g, oval(17, 17, 14, 14), '#c44638', { depth: 2, rim: 1, wash: .35 }), 3), .5, .5);
    const ic = tex.sprite('icon|wrenchW', () => bakeCanvas(24, 24, g => { g.strokeStyle = '#fff8ee'; g.lineWidth = 2.1; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS.wrench)); }, 4), .5, .5);
    ic.scale.set(.75); c.addChild(disc, ic); notes.addChild(c); return c;
  };
  function syncObjects() {
    const seen = new Set();
    for (const o of sim.s.objects) {
      seen.add(o.id); let e = objs.get(o.id); const st = stateOf(o), rot = V.rot(o.rot), key = keyOf(o.type, rot, st), ofl = o.fl === 1 ? 1 : 0;
      const flat = Boolean(data.catalog.items[o.type].flat);
      const wantParent = ofl === 1 ? (flat ? rugs2 : sorted2) : (flat ? rugs : sorted);
      if (!e) { e = { sp: tex.sprite(key, () => bakeModel(safeModel(o.type, st), rot, o.type.length * 5 + o.type.charCodeAt(0))), bad: null }; objs.set(o.id, e); wantParent.addChild(e.sp); }
      else if (e.sp.parent !== wantParent) { wantParent.addChild(e.sp); order = ''; order2 = ''; }
      if (e.key !== key) { e.key = key; dress(e.sp, o.type, rot, st); }
      e.box = boxOf(o); e.o = o; seatIn(e.sp, o); e.sp.visible = o.id !== hidden;
      e.sp.tint = o.broken ? 0xd9b8b0 : 0xffffff;
      if (o.broken && !e.bad) e.bad = brokenBadge();
      else if (!o.broken && e.bad) { e.bad.destroy({ children: true }); e.bad = null; }
      if (e.bad) { e.bad.visible = o.id !== hidden && (ofl === 0 || viewFloor === 1); e.bad.position.set(e.sp.x, e.sp.y - 34 - (ofl === 1 ? Z2_PX : 0)); }
      if (data.catalog.items[o.type].light && !glows.has(o.id)) { const g = new Sprite(lamp); g.anchor.set(.5); g.blendMode = 'add'; g.scale.set(1.7); (ofl === 1 ? glow2 : glow1).addChild(g); glows.set(o.id, g); }
      const g = glows.get(o.id); if (g) { const wantGlow = ofl === 1 ? glow2 : glow1; if (g.parent !== wantGlow) wantGlow.addChild(g); g.position.set(e.sp.x, e.sp.y - 38); }
      if (o.type === 'firefly_lantern') {
        const wantGlow = ofl === 1 ? glow2 : glow1;
        if (!fireflies.has(o.id)) {
          const list = Array.from({ length: FIREFLIES }, () => { const sp = new Sprite(fireflyTex); sp.anchor.set(.5); sp.blendMode = 'add'; wantGlow.addChild(sp); return sp; });
          fireflies.set(o.id, list);
        } else {
          for (const sp of fireflies.get(o.id)) if (sp.parent !== wantGlow) wantGlow.addChild(sp);
        }
      }
    }
    for (const [id, e] of objs) if (!seen.has(id)) { objs.delete(id); e.bad?.destroy({ children: true }); glows.get(id)?.destroy(); glows.delete(id); if (fireflies.has(id)) { for (const sp of fireflies.get(id)) sp.destroy(); fireflies.delete(id); } popup.fold(e.sp, () => e.sp.destroy()); e.sp.zIndex = 0; }
  }
  // ---- interactive front-sidewalk mailbox (newspaper job board + bill flag/envelope) ----
  function syncMailbox() {
    const st = sim.mailboxState ? sim.mailboxState() : { news: false, bill: sim.billStage?.() ?? null };
    const rot = V.rot(0), key = mailboxKey(st, rot), pos = mailboxPos(spec);
    if (!mb) {
      const sp = tex.sprite(key, () => bakeModel(mailboxModel(st), rot, 53));
      sorted.addChild(sp);
      mb = { sp, key: '', st, pos, box: null, hitBox: null };
    }
    if (mb.key !== key) {
      mb.key = key;
      const m = mailboxModel(st), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2);
      mb.sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h);
      tex.show(mb.sp, key, () => bakeModel(m, rot, 53));
    }
    mb.st = st; mb.pos = pos;
    mb.sp.position.set(...V.iso(pos.x, pos.y, 0));
    const hw = MAILBOX_SIZE.w / 2, hd = MAILBOX_SIZE.d / 2;
    mb.box = V.box([pos.x - hw, pos.y - hd, 0, pos.x + hw, pos.y + hd, MAILBOX_SIZE.h]);
    mb.hitBox = V.box([pos.x - .55, pos.y - .55, 0, pos.x + .55, pos.y + .55, 1.55]);
  }
  // ---- 4-angle curbside trash bin & vintage streetlamps ----
  function syncStreetProps() {
    const rot = V.rot(0), dk = darkAt(sim.s.min), litLamp = dk > .08;
    // 1. Curbside Trash Bin (paired symmetrically with the front mailbox)
    const tPos = trashCanPos(spec), tKey = trashCanKey(rot);
    if (!trash) {
      const sp = tex.sprite(tKey, () => bakeModel(trashCanModel(), rot, 61));
      sorted.addChild(sp);
      trash = { sp, key: '', pos: tPos, box: null };
    }
    if (trash.key !== tKey) {
      trash.key = tKey;
      const m = trashCanModel(), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2);
      trash.sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h);
      tex.show(trash.sp, tKey, () => bakeModel(m, rot, 61));
    }
    trash.pos = tPos;
    trash.sp.position.set(...V.iso(tPos.x, tPos.y, 0));
    trash.box = V.box([tPos.x - TRASH_SIZE.w / 2, tPos.y - TRASH_SIZE.d / 2, 0, tPos.x + TRASH_SIZE.w / 2, tPos.y + TRASH_SIZE.d / 2, TRASH_SIZE.h]);

    // 2. Front sidewalk streetlamps with warm night lantern glow
    const lKey = streetLampKey(litLamp, rot), lSpots = streetLampPositions(spec), seen = new Set();
    for (const lp of lSpots) {
      seen.add(lp.id);
      let e = streetLamps.get(lp.id);
      if (!e) {
        const sp = tex.sprite(lKey, () => bakeModel(streetLampModel(litLamp), rot, 67));
        sorted.addChild(sp);
        const haloSp = new Sprite(lamp); haloSp.anchor.set(.5); haloSp.blendMode = 'add'; haloSp.scale.set(1.55); glow.addChild(haloSp);
        e = { sp, haloSp, key: '', pos: lp, box: null };
        streetLamps.set(lp.id, e);
      }
      if (e.key !== lKey) {
        e.key = lKey;
        const m = streetLampModel(litLamp), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2);
        e.sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h);
        tex.show(e.sp, lKey, () => bakeModel(m, rot, 67));
      }
      e.pos = lp;
      e.sp.position.set(...V.iso(lp.x, lp.y, 0));
      e.box = V.box([lp.x - LAMP_SIZE.w / 2, lp.y - LAMP_SIZE.d / 2, 0, lp.x + LAMP_SIZE.w / 2, lp.y + LAMP_SIZE.d / 2, LAMP_SIZE.h]);
      e.haloSp.position.set(...V.iso(lp.x, lp.y, 1.82));
      e.haloSp.visible = litLamp;
      e.haloSp.alpha = dk * .82;
    }
    for (const [id, e] of streetLamps) if (!seen.has(id)) { e.sp.destroy(); e.haloSp.destroy(); streetLamps.delete(id); }
  }
  const PLUMBING = new Set(['sink', 'shower', 'shower_deluxe', 'bathtub', 'bathtub_deluxe', 'toilet', 'toilet_deluxe', 'dishwasher', 'hottub']);
  const STEAM_ACTS = new Set(['cook', 'serve_meal', 'grill_bbq', 'heat_meal', 'drink_coffee', 'drink_espresso']);
  const BUBBLE_ACTS = new Set(['shower', 'take_bath', 'soak_tub', 'wash']);
  const MUSIC_ACTS = new Set(['play_piano', 'dance', 'duet']);
  const NOTE_TINTS = [0xffffff, 0xffe29c, 0xa8e0dc, 0xf4b6c2];
  function emitAmbient(dt) {
    fxClock += dt;
    if (fxClock < .34) return;
    fxClock = 0;
    fxTick += 1;
    // 1. Object status effects (fire sparks, broken drips/sparks, dirty motes, disco notes)
    for (const o of sim.s.objects) {
      const e = objs.get(o.id);
      const ofl = o.fl === 1 ? 1 : 0;
      if (!e || !e.sp.visible || (ofl === 1 && viewFloor !== 1)) continue;
      const oy = e.sp.y - (ofl === 1 ? Z2_PX : 0);
      if (o.fire) {
        ambient.spawn('spark', e.sp.x + ((fxTick * 7) % 15) - 7, oy - 26, { tint: fxTick % 2 ? 0xffb347 : 0xff6b4a, scale: 1.05 });
      } else if (o.broken && fxTick % 2 === 0) {
        const isWet = PLUMBING.has(o.type);
        ambient.spawn(isWet ? 'drip' : 'spark', e.sp.x + ((fxTick * 5) % 11) - 5, oy - (isWet ? 20 : 28), { tint: isWet ? 0xffffff : 0xffe066, scale: .9 });
      } else if (o.dirty && fxTick % 5 === 0) {
        ambient.spawn('mote', e.sp.x + ((fxTick * 9) % 13) - 6, oy - 16, { tint: 0x9b8e64, scale: .85, life: 1.8 });
      }
      if (o.type === 'paper_disco_ball' && (o.on || sim.s.partyDay === sim.s.day) && fxTick % 2 === 0) {
        ambient.spawn('note', e.sp.x + ((fxTick * 11) % 21) - 10, oy - 34, { tint: NOTE_TINTS[fxTick % NOTE_TINTS.length], scale: .9 });
      }
    }
    // 2. Character activity particles (steam, bubbles, Zzz, musical notes, water drips & pool ripples)
    const cast = [...sim.s.people, ...sim.s.guests];
    for (const p of cast) {
      const a = actors.get(p.id);
      if (!a || p.away || ((a.fl || 0) === 1 && viewFloor !== 1)) continue;
      if (p.inPool && fxTick % 2 === 0) {
        ambient.spawn('ripple', a.px, a.py + 2, { scale: 1.05 });
      }
      if (p.cur?.phase !== 'do') continue;
      const aid = p.cur.action, side = (fxTick >> 1) % 2 ? 1 : -1; // both sides of the head, never over the face or the flower
      if ((aid === 'sleep' || aid === 'nap') && fxTick % 3 === 0) {
        ambient.spawn('zzz', a.px + (a.lying ? a.zSide * 26 : -34), a.py - 44, { scale: .92 });
      } else if (STEAM_ACTS.has(aid) && fxTick % 2 === 0) {
        ambient.spawn('steam', a.px + (a.handX || 20), a.py - 30, { scale: .92 }); // from the hand, so it never hides the face
      } else if (BUBBLE_ACTS.has(aid)) {
        ambient.spawn('bubble', a.px + (fxTick % 2 ? 1 : -1) * (21 + (fxTick * 5) % 6), a.py - 16, { scale: .88 });
      } else if (MUSIC_ACTS.has(aid) && fxTick % 2 === 0) {
        ambient.spawn('note', a.px + side * 32, a.py - 34, { tint: NOTE_TINTS[(fxTick + p.id) % NOTE_TINTS.length], scale: .92 });
      } else if (aid === 'cuddle' && (fxTick + p.cur.slot * 2) % 4 === 0) {
        ambient.spawn('heart', a.px + side * 8, a.py - 58, { scale: .95 });
      } else if (aid === 'water' && fxTick % 2 === 0) {
        ambient.spawn('drip', a.px + 8, a.py - 22, { scale: .85 });
      }
    }
    // 3. Fountain lot gentle water ripple & daytime golden sunbeam dust motes
    if (curTheme === 'fountain' && fxTick % 4 === 0) {
      const [fx0, fy0] = V.iso(1.4, spec.rows - .48, .05);
      ambient.spawn('ripple', fx0, fy0 - 1, { scale: .72 });
    }
    if (!reduced() && sim.s.min >= 390 && sim.s.min <= 990 && fxTick % 4 === 0) {
      const mx = ((fxTick * 37) % Math.max(2, spec.cols - 1)) + .5;
      const my = ((fxTick * 23) % Math.max(2, spec.rows - 2)) + .5;
      const [sx, sy] = V.iso(mx, my, 1.15);
      ambient.spawn('mote', sx, sy, { scale: .9 });
    }
  }
  // ---- floor stains ----
  const spots = new Map();
  function syncStains() {
    const seen = new Set();
    for (const s of sim.s.stains || []) {
      const id = `${s.x},${s.y},${s.kind}`; seen.add(id); let sp = spots.get(id);
      if (!sp) { sp = tex.sprite(`stain|${s.kind}`, () => bakeCanvas(56, 34, STAIN_ART[s.kind] || STAIN_ART.water, 3), .5, .5); rugs.addChild(sp); spots.set(id, sp); }
      sp.position.set(...V.iso(s.x + .5, s.y + .5));
    }
    for (const [id, sp] of spots) if (!seen.has(id)) { sp.destroy(); spots.delete(id); }
  }
  // ---- people ----
  function actor(p) {
    const lk = lookKey(p.look), make = part => { const q = PARTS[part]; return tex.sprite(`doll|${part}|${lk}`, () => bakePart(part, p.look), q.x / q.w, q.y / q.h); };
    const rig = createRig(make, jointsOf(p.look), { hair: hasBackHair(p.look) }), shade = new Sprite(shadeTex); shade.anchor.set(.5); rig.node.addChildAt(shade, 0);
    const bub = new Container(), disc = tex.sprite('disc', () => bakeCanvas(38, 44, g => cut(g, { path: new Path2D('M19 3a16 16 0 0 1 5 31l-5 6-5-6a16 16 0 0 1 5-31z'), box: [3, 3, 32, 37] }, '#fff6e2', { depth: 2.5, rim: 1, wash: .5 }), 3), .5, .92), ic = new Sprite(Texture.EMPTY); ic.anchor.set(.5); ic.y = -23; ic.scale.set(.8); bub.addChild(disc, ic); notes.addChild(bub);
    sorted.addChild(rig.node);
    const a = { rig, bub, ic, lk, shade, x: p.x, y: p.y, seed: (typeof p.id === 'number' ? p.id : 7) * 1.7, make, icon: '' }; actors.set(p.id, a); return a;
  }
  const shadeTex = bakeCanvas(40, 22, g => { softPoly(g, Array.from({ length: 16 }, (_, i) => [20 + Math.cos(i * .3927) * 12, 11 + Math.sin(i * .3927) * 5]), .55, 5); });
  const iconTex = (id, col = '#7a3f34') => tex.sprite(`icon|${id}|${col}`, () => bakeCanvas(24, 24, g => { g.strokeStyle = col; g.lineWidth = 2; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(ICONS[id] || ICONS.star)); }, 4), .5, .5);
  const bloom = createBloom(notes, { tex, petals: data.balance.needs, mins: data.balance.moods.map(m => m.min), reduced, stopMotion });
  notes.sortableChildren = true; bloom.node.zIndex = 1;
  // The flower keeps its place right above the head. A bubble that would touch it leans to the free side instead.
  // Places for a thought bubble around its owner: [dx, dy, tilt]. The first free one wins.
  const SPOTS = [[0, 0, 0], [27, 14, .5], [-27, 14, -.5], [16, 43, 1.3], [-16, 43, -1.3]];
  const over = (x, y, x2, y2, r) => Math.max(0, r - Math.hypot(x - x2, y - y2));
  function bubbleSpot(a, id, up) { // keeps clear of the flower, of faces and of other bubbles
    const now = performance.now(), f = actors.get(selected), flower = f && !f.gone && !building, fresh = now - (a.bAt ?? -1e9) < 250;
    let best = 0, low = 1e9;
    for (let n = 0; n < SPOTS.length; n++) {
      const [dx, dy, r] = SPOTS[n], x = a.px + dx + Math.sin(r) * 23, y = a.py - up + dy - Math.cos(r) * 23;
      let c = n ? n < 3 ? 2 : 4 : 0; if (fresh && n === a.bSpot) c -= 5; // stay, so that it does not flip back and forth
      if (flower) c += over(x, y, f.px, f.py - 90, 34) * 2;
      for (const [i, o] of actors) {
        if (o.gone) continue;
        c += over(x, y, o.px, o.py - 44, 30) * (i === id ? 1 : 2);
        if (i !== id && now - (o.bAt ?? -1e9) < 250) c += over(x, y, o.bX, o.bY, 30);
      }
      if (c < low) { low = c; best = n; }
    }
    const [dx, dy, r] = SPOTS[best], k = fresh && !reduced() ? .2 : 1;
    a.bSpot = best; a.bAt = now; a.bX = a.px + dx + Math.sin(r) * 23; a.bY = a.py - up + dy - Math.cos(r) * 23;
    a.oX = (a.oX ?? 0) + (dx - (a.oX ?? 0)) * k; a.oY = (a.oY ?? 0) + (dy - (a.oY ?? 0)) * k; a.oR = (a.oR ?? 0) + (r - (a.oR ?? 0)) * k;
    return { x: a.px + a.oX, y: a.py - up + a.oY, tilt: a.oR };
  }
  const cues = createThoughtCues(notes, { tex, makeIcon: iconTex, reduced, stopMotion });
  function spot(p) { // where the paper feet go, plus the piece of furniture to sort against
    const c = p.cur, o = c?.phase === 'do' && c.obj !== undefined ? sim.obj(c.obj) : null;
    if (!o || !(p.on || data.actions[c.action].pose === 'wash') || !SEAT[o.type]) return null;
    const t = data.catalog.items[o.type], [lx, ly, z] = SEAT[o.type](c.slot || 0), [x, y] = turn(lx, ly, t.w, t.d, o.rot);
    return { o, x: o.x + x, y: o.y + y, z };
  }
  // Service people and visitors from the story have no catalogue action, so their pose comes from what they are up to.
  function npcPose(p) {
    if (!p.role) {
      const taker = !p.mode && sim.s.npcs?.find(n => n.role === 'repo' && n.cur?.phase === 'do');
      if (taker && Math.hypot(taker.x - p.x, taker.y - p.y) < 6) return 'cover';
      return p.pose && POSES[p.pose] ? p.pose : 'stand';
    }
    const { phase, kind } = p.cur || {};
    if (phase === 'fight' || phase === 'frozen') return phase;
    if (phase === 'wait') return 'talk';
    if (phase !== 'do') return 'stand';
    return kind === 'scold' || kind === 'social' || kind === 'boarding' || kind === 'tutor' || kind === 'clown' ? 'talk' : kind === 'ghost' ? 'wave' : kind === 'wait' || kind === 'mope' ? 'stand' : 'use';
  }
  function stepActors(t, dt, tick, steppedMove = stopMotion()) {
    const cast = [...sim.s.people, ...sim.s.guests, ...(sim.s.npcs || [])];
    const activeIds = new Set(cast.map(p => p.id));
    for (const [id, old] of actors) if (!activeIds.has(id)) { old.rig.node.destroy({ children: true }); old.bub.destroy({ children: true }); actors.delete(id); }
    for (const p of cast) {
      const swimWear = p.inPool || p.outfitSlot === 'swim';
      const swOut = swimWear && p.outfits?.swim ? p.outfits.swim : null;
      const swStyle = swOut?.swimStyle ?? (swOut?.partySwim || p.look.partySwim ? 1 : 0);
      const renderLook = swimWear ? { ...p.look, ...(swOut || {}), swim: true, swimStyle: swStyle, partySwim: swStyle === 1 } : { ...p.look };
      if (p.age === 'child') renderLook.child = true; else if (p.age === 'elder') renderLook.elder = true;
      if (p.expecting) renderLook.belly = bellyOf(data, p);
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
      let targetZ = s ? s.z : 0, afl = p.fl === 1 ? 1 : 0;
      if (p.stair) {
        const prog = Math.max(0, Math.min(1, p.stair.dist / (p.stair.total || 3)));
        const sz = p.stair.up ? prog * Z2 : (1 - prog) * Z2;
        afl = sz >= Z2 * .5 ? 1 : 0;
        targetZ = afl === 1 ? sz - Z2 : sz;
      }
      const wantSorted = afl === 1 ? sorted2 : sorted;
      if (a.rig.node.parent !== wantSorted) { wantSorted.addChild(a.rig.node); order = ''; order2 = ''; }
      if (!steppedMove || tick) {
        const effDt = steppedMove ? (1 / 12) : dt;
        const walkRate = !steppedMove && !reduced() ? 24 : 14;
        const k = (p.cur?.phase === 'walk' || p.pose === 'walk') ? 1 - Math.exp(-effDt * walkRate) : 1 - Math.exp(-effDt * 9), far = Math.abs(gx - a.x) + Math.abs(gy - a.y) > 2.5 || a.fl !== afl;
        a.x += (gx - a.x) * (far ? 1 : k); a.y += (gy - a.y) * (far ? 1 : k); a.z = far ? targetZ : (a.z || 0) + (targetZ - (a.z || 0)) * k;
      }
      a.fl = afl; a.s = s; a.gone = p.away; a.rig.node.visible = !p.away && !lying; a.lying = lying;
      const [sx, sy] = V.iso(a.x, a.y, a.z), sit = s && !s.o.type.startsWith('shower'), isGhost = p.role === 'ghost'; a.rig.node.tint = isGhost ? GHOST_TINT[p.cause] ?? 0xffffff : 0xffffff;
      const poolBob = p.inPool ? 14 + Math.sin(t * 3 + a.seed) * 1.6 : 0;
      const { bodyScale, headScale } = proportionOf(renderLook);
      a.rig.node.position.set(sx, sy + (sit ? 9 : isGhost ? -6 : poolBob)); a.rig.node.scale.set(bodyScale); a.rig.node.alpha = isGhost ? .76 : Math.max(0, Math.min(1, p.fade ?? 1)); a.shade.visible = !s && !isGhost && !p.inPool && !p.stair;
      const zShift = afl === 1 ? Z2_PX : 0;
      a.px = sx; a.py = sy - zShift;
      if (lying) { // measured from the head on the pillow, as if the feet were below it, so flower, bubble and Zzz sit as they do on a standing doll
        const o = sim.obj(p.on.obj), t = data.catalog.items[o.type], [lx, ly, lz] = bedHead(o.type, p.on.slot), [hx, hy] = turn(lx, ly, t.w, t.d, o.rot), [w, d] = sim.size(o);
        const [cx, cy] = V.iso(o.x + w / 2, o.y + d / 2, .3); [a.px, a.py] = V.iso(o.x + hx, o.y + hy, lz); a.py += LIE - zShift; const [mx, my] = turn(t.w - lx, ly, t.w, t.d, o.rot), mate = t.w > 1 ? V.iso(o.x + mx, o.y + my, lz)[0] : cx; a.zSide = a.px < mate ? -1 : 1; /* Zzz drifts away from the other pillow */ a.bodyX = cx; a.bodyY = cy - zShift;
      }
      const npcIcon = p.role ? (p.cur?.phase === 'stuck' ? 'routeBlocked' : NPC_ICON[p.role]) : p.mode === 'wagon' && !p.leaving ? (p.basket ? 'basket' : p.ready ? 'bell' : '') : '';
      const crit = !p.role && !p.away && !p.mode ? sim.criticalNeed?.(p) : null;
      const baseIcon = p.poolTrapped ? 'broken' : (act && p.cur.action !== 'walk' ? (lying && !reduced() ? '' : act.icon) : /* moving Zzz already say it */ npcIcon || (crit ? crit.icon : ''));
      const iconCol = p.poolTrapped || (crit && !act) ? '#a42c22' : '#7a3f34';
      const iconKey = baseIcon ? `${baseIcon}|${iconCol}` : '';
      const hasCue = cues.has(p.id);
      a.bub.visible = Boolean(baseIcon) && !p.away && !hasCue && (afl === 0 || viewFloor === 1);
      if (a.bub.visible) { const q = bubbleSpot(a, p.id, p.age === 'child' && !lying ? 48 : 66); a.bub.position.set(q.x, q.y); a.bub.rotation = q.tilt; }
      if (baseIcon && iconKey !== a.icon) { const n = iconTex(baseIcon, iconCol); n.y = -23; n.scale.set(.8); a.ic.destroy(); a.bub.addChild(a.ic = n); a.icon = iconKey; }
      a.ic.rotation = -a.bub.rotation;
      if (tick) {
        let pose = p.cur?.phase === 'walk' ? 'walk' : act ? act.pose : npcPose(p);
        if (sit && pose !== 'doze') pose = pose === 'eat' || pose === 'cuddle' ? pose : 'sit';
        let q = reduced() ? POSES[pose === 'walk' || pose === 'lie' ? 'stand' : pose](.2) : (POSES[pose] ?? POSES.stand)(t + a.seed);
        if (sit || pose === 'sit') { q.ll = -1.1; q.rl = -1; q.legs = 0; }
        if (p.age === 'elder' && !lying) { q.lean = (q.lean || 0) + .07; q.head = (q.head || 0) - .03; } // a slight stoop
        const cane = p.age === 'elder' && !lying && !p.inPool && p.cur?.phase === 'walk';
        if (cane) q.ra = -.46 + (q.ra || 0) * .22; // the cane hand stays out at the side, so the stick never crosses the body
        const face = V.dir(p.dir);
        if (pose === 'cuddle' && s) { const t2 = data.catalog.items[s.o.type], [lx, ly] = SEAT[s.o.type](p.cur.slot ? 0 : 1), [mx, my] = turn(lx, ly, t2.w, t2.d, s.o.rot), toRight = V.iso(s.o.x + mx, s.o.y + my, 0)[0] > V.iso(s.x, s.y, 0)[0]; if (toRight === (face === 1 || face === 2)) q = mirrorPose(q); } // lean towards the other one
        a.handX = face === 1 || face === 2 ? -20 : 20; a.rig.set(q, face === 1 || face === 2, { headScale, wade: p.inPool });
        const bk = face >= 2;
        const mood = !bk && !q.asleep && !p.role ? moodForDoll(p, p.needs ? sim.mood(p) : 60) : 'normal';
        const hk = bk ? 'headBack' : q.asleep ? 'headSleep' : mood === 'happy' ? 'headHappy' : mood === 'sad' ? 'headSad' : mood === 'angry' ? 'headAngry' : 'head';
        const bd = bk ? 'bodyBack' : 'body';
        if (a.hk !== hk) { a.hk = hk; if (a.rig.parts.hair) a.rig.parts.hair.visible = !bk; tex.show(a.rig.parts.head, `doll|${hk}|${a.lk}`, () => bakePart(hk, renderLook)); }
        if (a.bd !== bd) { a.bd = bd; tex.show(a.rig.parts.body, `doll|${bd}|${a.lk}`, () => bakePart(bd, renderLook)); }
        const propId = !p.away && !lying && p.cur?.phase === 'do' ? propForAction(p.cur.action) : cane ? CANE : null;
        if (a.propId !== propId) {
          a.propId = propId;
          if (propId) {
            tex.show(a.rig.parts.prop, `prop|${propId}`, () => bakeProp(propId));
            a.rig.parts.prop.visible = true;
          } else {
            a.rig.parts.prop.visible = false;
          }
        }
      }
    }
  }
  // ---- pets (procedural paper-cut, 12 FPS stop-motion, 1F/2F stair support) ----
  const petCardTex = () => tex.sprite('petCard', () => bakeCanvas(28, 32, g => cut(g, { path: new Path2D('M14 2a11 11 0 0 1 4 21l-4 5-4-5a11 11 0 0 1 4-21z'), box: [3, 2, 22, 26] }, '#fff8ee', { depth: 2, rim: 1, wash: .35 }), 3), .5, .94);
  function makePetActor(pet, stage, mood = 'normal', keyId = pet.id) {
    const lk = petLookKey(pet, stage, mood);
    const make = part => { const q = PET_PARTS[part]; return tex.sprite(`pet|${part}|${lk}`, () => bakePetPart(part, pet, stage, data.pets, { mood }), q.ax / q.w, q.ay / q.h); };
    const rig = createPetRig(make);
    const shade = new Sprite(shadeTex); shade.anchor.set(.5); shade.scale.set(.78, .72); rig.node.addChildAt(shade, 0);
    const bub = new Container(), card = petCardTex(), ic = new Sprite(Texture.EMPTY);
    ic.anchor.set(.5); ic.y = -16; ic.scale.set(.68); bub.addChild(card, ic); bub.visible = false; notes.addChild(bub);
    sorted.addChild(rig.node);
    const a = { rig, bub, ic, lk, shade, x: pet.x + .5, y: pet.y + .5, z: 0, fl: pet.fl === 1 ? 1 : 0, px: 0, py: 0, seed: petActors.size * 3.1 + 1.3, icon: '' };
    petActors.set(keyId, a);
    return a;
  }
  function stepPetActors(t, dt, tick, steppedMove = stopMotion()) {
    const list = sim.s.pets || [];
    const stray = sim.s.stray;
    const activeIds = new Set(list.map(p => p.id));
    if (stray) activeIds.add('__stray__');
    for (const [id, old] of petActors) if (!activeIds.has(id)) { old.rig.node.destroy({ children: true }); old.bub.destroy({ children: true }); petActors.delete(id); order = ''; order2 = ''; }
    for (const pet of list) {
      const stage = sim.petStage(pet);
      const mood = (pet.happyMin > 0 || (pet.needs && Math.min(pet.needs.hunger ?? 0, pet.needs.fun ?? 0, pet.needs.hygiene ?? 0, pet.needs.bond ?? 0) >= 75)) ? 'happy' : 'normal';
      const curLk = petLookKey(pet, stage, mood);
      let a = petActors.get(pet.id);
      if (a && a.lk !== curLk) { a.rig.node.destroy({ children: true }); a.bub.destroy({ children: true }); petActors.delete(pet.id); a = null; order = ''; order2 = ''; }
      a ??= makePetActor(pet, stage, mood, pet.id);
      const gx = pet.x + .5, gy = pet.y + .5;
      let targetZ = 0, afl = pet.fl === 1 ? 1 : 0;
      if (pet.stair) {
        const prog = Math.max(0, Math.min(1, pet.stair.dist / (pet.stair.total || 3)));
        const sz = pet.stair.up ? prog * Z2 : (1 - prog) * Z2;
        afl = sz >= Z2 * .5 ? 1 : 0;
        targetZ = afl === 1 ? sz - Z2 : sz;
      }
      const wantSorted = afl === 1 ? sorted2 : sorted;
      if (a.rig.node.parent !== wantSorted) { wantSorted.addChild(a.rig.node); order = ''; order2 = ''; }
      if (!steppedMove || tick) {
        const effDt = steppedMove ? (1 / 12) : dt;
        const k = 1 - Math.exp(-effDt * 16), far = Math.abs(gx - a.x) + Math.abs(gy - a.y) > 2.5 || a.fl !== afl;
        a.x += (gx - a.x) * (far ? 1 : k); a.y += (gy - a.y) * (far ? 1 : k); a.z = far ? targetZ : (a.z || 0) + (targetZ - (a.z || 0)) * k;
      }
      a.fl = afl;
      const [sx, sy] = V.iso(a.x, a.y, a.z);
      a.rig.node.position.set(sx, sy);
      a.shade.visible = !pet.stair;
      const zShift = afl === 1 ? Z2_PX : 0;
      a.px = sx; a.py = sy - zShift;
      const low = sim.lowestPetNeed(pet);
      a.bub.visible = Boolean(low) && !building && (afl === 0 || viewFloor === 1);
      if (a.bub.visible) {
        const bobY = reduced() ? 0 : Math.sin(t * 2.5 + a.seed) * 1.5;
        a.bub.position.set(a.px, a.py - (stage === 'baby' ? 36 : 44) + bobY);
        const iconKey = `${low.icon}|#a42c22`;
        if (iconKey !== a.icon) { const n = iconTex(low.icon, '#a42c22'); n.y = -16; n.scale.set(.68); a.ic.destroy(); a.bub.addChild(a.ic = n); a.icon = iconKey; }
      }
      if (tick) {
        const { scale, headScale } = petProportion(stage);
        const walking = pet.cur?.phase === 'walk';
        const face = V.dir(pet.dir ?? 1);
        const rate = stage === 'senior' ? 4 : 6;
        const stepIdx = reduced() ? 0 : Math.floor((t + a.seed) * rate);
        const tailBeat = reduced() ? 1 : Math.floor((t + a.seed) * (walking ? 6 : 3));
        const earTwitch = reduced() ? 0 : (Math.floor((t + a.seed) * 1.5) % 5 === 0 ? 1 : 0);
        a.rig.set({ walking, step: stepIdx, tailBeat, earTwitch, flip: face === 1 || face === 2, scale, headScale });
      }
    }
    // Render stray walk-by on the front sidewalk if present
    if (stray) {
      const stMood = stray.bond >= 40 ? 'happy' : 'normal';
      const stPet = { ...stray, collar: 0, fl: 0 };
      const stLk = petLookKey(stPet, 'adult', stMood);
      let a = petActors.get('__stray__');
      if (a && a.lk !== stLk) { a.rig.node.destroy({ children: true }); a.bub.destroy({ children: true }); petActors.delete('__stray__'); a = null; order = ''; }
      a ??= makePetActor(stPet, 'adult', stMood, '__stray__');
      if (a.rig.node.parent !== sorted) { sorted.addChild(a.rig.node); order = ''; }
      const gx = stray.x + .5, gy = stray.y + .5;
      if (!steppedMove || tick) {
        const effDt = steppedMove ? (1 / 12) : dt;
        const k = 1 - Math.exp(-effDt * 14), far = Math.abs(gx - a.x) + Math.abs(gy - a.y) > 2.5;
        a.x += (gx - a.x) * (far ? 1 : k); a.y += (gy - a.y) * (far ? 1 : k);
      }
      const [sx, sy] = V.iso(a.x, a.y, 0);
      a.rig.node.position.set(sx, sy); a.px = sx; a.py = sy; a.bub.visible = false;
      if (tick) {
        const face = V.dir(stray.dir ?? 0);
        const stepIdx = reduced() ? 0 : Math.floor((t + a.seed) * 5);
        const tailBeat = reduced() ? 1 : Math.floor((t + a.seed) * 4);
        a.rig.set({ walking: true, step: stepIdx, tailBeat, earTwitch: 0, flip: face === 1 || face === 2, scale: 1, headScale: 1 });
      }
    }
  }
  function dressVeh(sp, v, rot) {
    const m = vehicleModel(v), q = frame(m, rot), [w, d] = footprint(m.w, m.d, rot), [cx, cy] = iso(w / 2, d / 2);
    sp.anchor.set((-q.x + cx) / q.w, (-q.y + cy) / q.h);
    tex.show(sp, vehicleKey(v, rot), () => bakeModel(m, rot, 73));
  }
  function stepVehicles(dt, { instant = false } = {}) {
    const list = traffic.step(sim, dt, { instant, reduced: reduced() });
    const seen = new Set(), rot = V.rot(0), dk = darkAt(sim.s.min);
    for (const v of list) {
      seen.add(v.id);
      let e = vehs.get(v.id);
      const key = vehicleKey(v, rot);
      if (!e) {
        const sp = tex.sprite(key, () => bakeModel(vehicleModel(v), rot, 73));
        dressVeh(sp, v, rot);
        sorted.addChild(sp);
        const headGlow = new Sprite(lamp); headGlow.anchor.set(.5); headGlow.blendMode = 'add'; headGlow.scale.set(1.35, .85); glow.addChild(headGlow);
        const sirenGlow = v.siren ? new Sprite(sirenHalo) : null;
        if (sirenGlow) { sirenGlow.anchor.set(.5); sirenGlow.blendMode = 'add'; sirenGlow.scale.set(1.05); glow.addChild(sirenGlow); }
        e = { sp, headGlow, sirenGlow, key, box: null, v };
        vehs.set(v.id, e);
      } else if (e.key !== key) {
        e.key = key;
        dressVeh(e.sp, v, rot);
      }
      e.v = v;
      const [sx, sy] = V.iso(v.x, v.y, -.09);
      e.sp.position.set(sx, sy + v.bob);
      e.sp.rotation = v.pitch * (V.q === 0 || V.q === 3 ? 1 : -1);
      e.box = V.box([v.x - v.w / 2, v.y - v.d / 2, 0, v.x + v.w / 2, v.y + v.d / 2, v.h]);
      const [hx, hy] = V.iso(v.x + v.w / 2 + .55, v.y, .22);
      e.headGlow.position.set(hx, hy);
      e.headGlow.visible = dk > .08;
      e.headGlow.alpha = dk * .75;
      if (e.sirenGlow) {
        const [rx, ry] = V.iso(v.x, v.y, v.h + .06);
        e.sirenGlow.position.set(rx, ry);
        e.sirenGlow.tint = v.siren === 'fire' ? (v.sirenPhase ? 0xffb648 : 0xff4b3e) : (v.sirenPhase ? 0x5caeff : 0xff4b3e);
        e.sirenGlow.alpha = .45 + dk * .4;
      }
    }
    for (const [id, e] of vehs) if (!seen.has(id)) {
      e.sp.destroy(); e.headGlow.destroy(); e.sirenGlow?.destroy();
      vehs.delete(id); order = '';
    }
  }
  function sortLayer(container, wallList, fl, prevOrder) {
    const list = [...wallList];
    for (const e of objs.values()) if (e.sp.parent === container) list.push({ node: e.sp, box: e.box, id: e.o.id, rot: V.rot(e.o.rot) });
    if (fl === 0) {
      if (mb?.box) list.push({ node: mb.sp, box: mb.box });
      if (trash?.box) list.push({ node: trash.sp, box: trash.box });
      for (const e of streetLamps.values()) if (e.box) list.push({ node: e.sp, box: e.box });
      for (const e of vehs.values()) if (e.box) list.push({ node: e.sp, box: e.box });
    }
    if (ghost && ghost.sp.parent === container) list.push({ node: ghost.sp, box: boxOf(ghost, .1) });
    const riders = [];
    for (const a of actors.values()) if (a.rig.node.parent === container) {
      if (a.s) riders.push(a); else { const [x, y] = V.to(a.x, a.y); list.push({ node: a.rig.node, box: [x - .2, y - .2, 0, x + .2, y + .2, 1.4] }); }
    }
    for (const a of petActors.values()) if (a.rig.node.parent === container) {
      const [x, y] = V.to(a.x, a.y);
      list.push({ node: a.rig.node, box: [x - .18, y - .18, 0, x + .18, y + .18, 0.7] });
    }
    const nodes = [];
    for (const i of isoOrder(list.map(l => l.box))) { const l = list[i], on = riders.filter(a => a.s.o.id === l.id && l.id); if (l.rot === 1 || l.rot === 2) nodes.push(...on.map(a => a.rig.node), l.node); else nodes.push(l.node, ...on.map(a => a.rig.node)); }
    const key = nodes.map(n => n.uid).join();
    if (key !== prevOrder) { nodes.forEach((n, i) => { if (container.children[i] !== n) container.setChildIndex(n, i); }); }
    return key;
  }
  function sortAll() {
    order = sortLayer(sorted, walls, 0, order);
    if (upperWrap.visible) order2 = sortLayer(sorted2, walls2, 1, order2);
  }
  // ---- build ghost ----
  const rectOf = (x0, y0, x1, y1) => [V.iso(x0, y0), V.iso(x1, y0), V.iso(x1, y1), V.iso(x0, y1)].flat();
  function setGhost(g) {
    if (!g) { ghost?.sp.destroy(); ghost = null; hidden = 0; tiles.clear(); tiles2.clear(); return; }
    const flat = data.catalog.items[g.type].flat, rot = V.rot(g.rot), gfl = g.fl === 1 ? 1 : 0;
    const wantParent = gfl === 1 ? (flat ? rugs2 : sorted2) : (flat ? rugs : sorted);
    const host = g.hostId ? sim.obj(g.hostId) : null;
    const gWithH = { ...g, fl: gfl, _surfaceH: host ? (data.catalog.items[host.type]?.surfaceH ?? .72) : 0 };
    if (!ghost || ghost.type !== g.type) { ghost?.sp.destroy(); ghost = { sp: tex.sprite(keyOf(g.type, rot, {}), () => bakeModel(safeModel(g.type, {}), rot, g.type.length * 5 + g.type.charCodeAt(0))) }; wantParent.addChild(ghost.sp); }
    else if (ghost.sp.parent !== wantParent) { wantParent.addChild(ghost.sp); order = ''; order2 = ''; }
    Object.assign(ghost, gWithH); hidden = g.id || 0; dress(ghost.sp, g.type, rot, {}); seatIn(ghost.sp, ghost);
    ghost.sp.alpha = .88; ghost.sp.tint = g.ok ? 0xffffff : 0xff9a86;
    const [w, d] = footprint(data.catalog.items[g.type].w, data.catalog.items[g.type].d, g.rot);
    tiles.clear(); tiles2.clear();
    const tgtTiles = gfl === 1 ? tiles2 : tiles;
    tgtTiles.poly(rectOf(g.x, g.y, g.x + w, g.y + d)).fill({ color: g.ok ? 0xbfe6a8 : 0xe0604a, alpha: .6 }).stroke({ width: 2, color: 0xfff8ee });
  }
  // ---- fingers ----
  const down = new Map(); let gest = null, multiAt = -1e9, tapTimer = 0;
  // two fingers mean zoom: whatever the first finger began is called off, until every finger is up
  const callOff = () => {
    const now = performance.now(); multiAt = now; clearTimeout(tapTimer); tapTimer = 0;
    if (!gest) return;
    if (gest.from && now - gest.t < 300) onGhost?.(...gest.from); // the pinch had nudged the piece: put it back
    gest.moved = true; gest.drag = false; gest.from = null;
  };
  const onTouches = e => { if (building && e.touches.length > 1) callOff(); }; // counts fingers that rest on the menus too
  const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cellUnder = (px, py) => { const [wx, wy] = toWorld(px, py), [x, y] = V.unIso(wx, wy + (viewFloor === 1 ? Z2_PX : 0)); return [x, y]; };
  const ghostHit = (px, py) => { if (!ghost) return false; const [wx, wy] = toWorld(px, py), b = boxOf(ghost, -.15); return inBox(wx, wy + (ghost.fl === 1 ? Z2_PX : 0), [b[0], b[1], 0, b[3], b[4], Math.max(.5, b[5])]); };
  function pick(px, py) {
    const [wx, wy] = toWorld(px, py), ly = wy + (viewFloor === 1 ? Z2_PX : 0);
    const cast = [...sim.s.people, ...sim.s.guests, ...(sim.s.npcs || []).filter(chatty)];
    if (!building) for (const p of [...cast].reverse()) { const a = actors.get(p.id); const on = (x, y, up) => Math.abs(wx - x) < 17 && wy < y && wy > y - up; if (a && !p.away && (a.fl || 0) === viewFloor && (a.lying ? on(a.px, a.py - 30, 62) || on(a.bodyX, a.bodyY + 8, 52) : on(a.px, a.py + 8, 100))) return { person: p.id }; }
    if (!building) for (const pet of [...(sim.s.pets || [])].reverse()) { const a = petActors.get(pet.id); if (a && (a.fl || 0) === viewFloor && Math.abs(wx - a.px) < 20 && wy < a.py + 10 && wy > a.py - 46) return { pet: pet.id }; }
    if (!building && sim.s.stray && viewFloor === 0) { const a = petActors.get('__stray__'); if (a && Math.abs(wx - a.px) < 22 && wy < a.py + 12 && wy > a.py - 46) return { stray: true }; }
    const wantSorted = viewFloor === 1 ? sorted2 : sorted;
    const hits = [...objs.values()].filter(e => e.sp.visible && (e.o.fl || 0) === viewFloor && inBox(wx, ly, e.box)).sort((a, b) => wantSorted.children.indexOf(b.sp) - wantSorted.children.indexOf(a.sp));
    if (!building && viewFloor === 0 && mb?.sp?.visible && (inBox(wx, wy, mb.hitBox) || Math.hypot(wx - mb.sp.x, wy - (mb.sp.y - 24)) < 26)) {
      const frontObj = hits[0] && sorted.children.indexOf(hits[0].sp) > sorted.children.indexOf(mb.sp);
      if (!frontObj) return { mailbox: true };
    }
    if (hits[0]) return { obj: hits[0].o.id };
    const [x, y] = V.unIso(wx, ly).map(Math.floor);
    return sim.grid.inside(x, y, viewFloor) ? { x, y, fl: viewFloor } : null;
  }
  const onDown = e => { if (e.button || fade < .6) return; host.setPointerCapture?.(e.pointerId); const [x, y] = at(e); down.set(e.pointerId, [x, y]); if (down.size === 1) { const c = cellUnder(x, y), late = tapTimer; gest = { x, y, t: performance.now(), moved: false, drag: ghostHit(x, y) && [c[0] - ghost.x, c[1] - ghost.y] }; if (late) callOff(); } else callOff(); };
  const onMove = e => {
    const old = down.get(e.pointerId); if (!old || !gest) return; const [x, y] = at(e);
    if (down.size === 2) { const other = [...down].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(old[0] - other[0], old[1] - other[1]), d1 = Math.hypot(x - other[0], y - other[1]); zoomAt((x + other[0]) / 2, (y + other[1]) / 2, d1 / Math.max(20, d0)); pan((x - old[0]) / 2, (y - old[1]) / 2); }
    else if (down.size === 1) { if (Math.hypot(x - gest.x, y - gest.y) > 9) gest.moved = true; if (gest.moved) { if (gest.drag) { const c = cellUnder(x, y); gest.from ||= [ghost.x, ghost.y]; onGhost?.(Math.round(c[0] - gest.drag[0]), Math.round(c[1] - gest.drag[1])); } else pan(x - old[0], y - old[1]); } }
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
  let mark = null;
  // A building action waiting for "confirm": see-through paper pieces standing where the real ones would go.
  function drawPlan({ edges, cells, ok, kind, color, opening, fl = 0 }) {
    const tgtT = fl === 1 ? tiles2 : tiles, tgtO = fl === 1 ? overlay2 : overlay;
    const tone = !ok ? 0xc84232 : kind === 'remove' ? 0xb9701a : 0x2f7d4f, fill = !ok ? 0xe0604a : kind === 'remove' ? 0xf0b04a : color ?? 0xbfe6a8;
    for (const [x, y] of cells) tgtT.poly(rectOf(x, y, x + 1, y + 1)).fill({ color: fill, alpha: ok ? .7 : .5 }).stroke({ width: 2, color: tone });
    for (const [dir, x, y] of edges) {
      const at = (u, z) => (dir === 'h' ? V.iso(x + u, y, z) : V.iso(x, y + u, z)), pane = (u0, u1, z0, z1) => [at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)].flat();
      const k = edges.length > 6 ? .5 : .62, top = H.WALL;
      tgtO.poly(pane(0, 1, 0, top)).fill({ color: fill, alpha: opening ? .3 : k }).stroke({ width: 2.5, color: tone, join: 'round' });
      if (opening === 'window') tgtO.poly(pane(.2, .8, .8, 1.6)).fill({ color: ok ? 0xcfeaf6 : fill, alpha: .95 }).stroke({ width: 2.5, color: tone }).moveTo(...at(.5, .8)).lineTo(...at(.5, 1.6)).stroke({ width: 2, color: tone });
      else if (opening) tgtO.poly(pane(.14, .86, 0, 1.62)).fill({ color: ok ? (opening === 'door' ? 0xb9794a : 0xfff4dc) : fill, alpha: .95 }).stroke({ width: 2.5, color: tone });
      if (opening === 'door') tgtO.circle(...at(.72, .8), 2.6).fill(0xffe2a0);
      if (kind === 'remove' && ok) tgtO.moveTo(...at(.2, .35)).lineTo(...at(.8, top - .35)).moveTo(...at(.8, .35)).lineTo(...at(.2, top - .35)).stroke({ width: 4, color: tone, cap: 'round' });
      tgtO.moveTo(...at(0, 0)).lineTo(...at(1, 0)).stroke({ width: 5, color: tone, cap: 'round' });
    }
  }
  function drawMark(m) {
    mark = m; tiles.clear(); overlay.clear(); tiles2.clear(); overlay2.clear();
    if (!m) return;
    if (m.plan) return drawPlan(m.plan);
    const tgtT = (m.fl ?? viewFloor) === 1 ? tiles2 : tiles;
    if (m.room) {
      const [ax, ay, bx, by] = m.room;
      tgtT.poly(rectOf(ax, ay, bx + 1, by + 1))
        .fill({ color: 0xbfe6a8, alpha: .38 }).stroke({ width: 3, color: 0x2f6b66 });
    } else if (m.edge) {
      const { dir, x, y } = m.edge, p1 = V.iso(x, y), p2 = dir === 'h' ? V.iso(x + 1, y) : V.iso(x, y + 1);
      tgtT.moveTo(...p1).lineTo(...p2).stroke({ width: 5, color: m.bad ? 0xc84232 : 0x2f6b66 });
    }
  }
  const onUp = e => {
    const had = down.delete(e.pointerId), g = gest; if (!down.size) gest = null;
    if (!had || !g || g.moved || down.size || e.type !== 'pointerup') return;
    if (!building || e.pointerType === 'mouse') return tapAt(g.x, g.y);
    if (performance.now() - multiAt < 250) return; // a finger that bounces at the end of a pinch
    tapTimer = setTimeout(() => { tapTimer = 0; if (building) tapAt(g.x, g.y); }, 60); // a second finger landing right behind still calls it off
  };
  function tapAt(px, py) { const hit = pick(px, py), c = cellUnder(px, py); if (hit?.obj) popup.press(objs.get(hit.obj).sp, .6); else if (hit?.mailbox && mb?.sp) popup.press(mb.sp, .6); onPick?.(hit, [Math.floor(c[0]), Math.floor(c[1])], nearestEdge(c[0], c[1]), [px, py]); }
  const pan = (dx, dy) => { view.tx -= dx / view.z; view.ty -= dy / view.z; clampView(); view.x = view.tx; view.y = view.ty; };
  function zoomAt(px, py, k) { const [wx, wy] = toWorld(px, py); view.tz *= k; clampView(); view.z = view.tz; view.tx = wx - (px - view.w / 2) / view.z; view.ty = wy - (py - mid()) / view.z; clampView(); view.x = view.tx; view.y = view.ty; }
  const onWheel = e => { e.preventDefault(); zoomAt(...at(e), Math.exp(-e.deltaY * .0012)); };
  window.addEventListener('touchstart', onTouches, { capture: true, passive: true }); host.addEventListener('pointerdown', onDown); host.addEventListener('pointermove', onMove); host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onUp); host.addEventListener('wheel', onWheel, { passive: false });

  roomGlow = new Sprite(lamp); roomGlow.anchor.set(.5); roomGlow.blendMode = 'add'; roomGlow.scale.set(5.4, 3); roomGlow.position.set(...V.iso((spec.cols - 1) * .45, (spec.rows - 1) * .44, .5)); glow.addChild(roomGlow);
  // ---- walk round the house: fold the light away, set the plot up from the next corner, light up again ----
  let fade = 1, fadeTo = 1, fadeDone = null, want = 0, turning = null;
  const fadeUntil = v => new Promise(r => { fadeTo = v; fadeDone = r; if (reduced()) { fade = v; cam.alpha = v; fadeDone = null; r(); } });
  function face(q) {
    const at = V.unIso(view.tx, view.ty); V = plotView(spec.cols, spec.rows, q);
    [view.tx, view.ty] = V.iso(...at); clampView(); view.x = view.tx; view.y = view.ty;
    tex.show(lotBase, ...makeBase()); putIsland(); drawGrid(); drawPanes(); paintTown();
    routeFlash.clear(); flashT = 0; roomGlow.position.set(...V.iso((spec.cols - 1) * .45, (spec.rows - 1) * .44, .5));
    order = ''; order2 = ''; syncSurfaces(); syncObjects(); syncMailbox(); syncStreetProps(); stepActors(beatAt(clock), 0, true); stepPetActors(beatAt(clock), 0, true); stepVehicles(0); beat = -1; drawGhost1F();
    if (ghost) setGhost({ type: ghost.type, x: ghost.x, y: ghost.y, rot: ghost.rot, fl: ghost.fl, id: ghost.id, ok: ghost.ok, hostId: ghost.hostId }); else drawMark(mark);
    sortAll();
  }
  function rotate(by) {
    want = quarter(want + by); down.clear(); gest = null;
    return turning ??= (async () => {
      await fadeUntil(0);
      while (alive && V.q !== want) { face(want); await tex.ready(); }
      tex.sweep(60e6, true); await fadeUntil(1);
    })().finally(() => { turning = null; if (alive && V.q !== want) rotate(0); });
  }
  function tick(tk) {
    if (!alive) return;
    const dt = Math.min(.1, tk.deltaMS / 1000); clock += dt; tex.step();
    if (fade !== fadeTo) { fade += Math.sign(fadeTo - fade) * Math.min(Math.abs(fadeTo - fade), dt / .18); cam.alpha = fade * fade * (3 - 2 * fade); }
    if (fade === fadeTo && fadeDone) { const f = fadeDone; fadeDone = null; f(); }
    popup.step(dt); stickers.step(dt); puffs.step(dt); ambient.step(dt); bloom.step(dt);
    emitAmbient(dt);
    if (flashT > 0) { flashT = Math.max(0, flashT - dt); routeFlash.alpha = Math.min(1, flashT * 1.6); if (!flashT) routeFlash.clear(); }
    cues.step(dt, pid => {
      const ac = actors.get(pid);
      if (!ac || ac.gone) return null;
      const pp = sim.person(pid);
      return bubbleSpot(ac, pid, pp?.age === 'child' && !ac.lying ? 50 : 68);
    });
    const b = beatAt(clock), stepped = b !== beat, step = stopMotion(); beat = b;
    if (stepped) { syncSurfaces(); syncDoors(); syncObjects(); syncMailbox(); syncStreetProps(); syncStains(); }
    stepActors(step ? b : clock, dt, !step || stepped, step);
    stepPetActors(step ? b : clock, dt, !step || stepped, step);
    if (!step || stepped) { const vdt = Math.min(.2, Math.max(0, clock - vehClock)); vehClock = clock; stepVehicles(vdt); sortAll(); }
    if (stepped) {
      const min = sim.s.min, l = lightAt(min), dk = darkAt(min), baseLawn = curTheme === 'fountain' ? 0x9abaa7 : curTheme === 'paw_town' ? 0xb8c88c : LAWN; const lt = blend(0xffffff, 0xa08cb8, dk), far = dk > 0 ? tintOf(l, lt) : l, near = blend(l, 0xc9a8b4, dk * .8); lit.tint = near; ground.tint = far; lawn.tint = tintOf(baseLawn, far); windows.visible = dk > .05; windows.alpha = dk * .9; const up = sim.s.people.some(p => !p.away && data.actions[p.cur?.action]?.pose !== 'lie'); roomGlow.alpha += ((up ? dk * .5 : 0) - roomGlow.alpha) * .15; for (const g of glows.values()) g.alpha = dk * .85;
      const ms = reduced() ? 0 : clock * 1000, showFf = dk > .15;
      for (const [id, list] of fireflies) {
        const e = objs.get(id);
        for (let i = 0; i < list.length; i++) {
          const sp = list[i]; sp.visible = Boolean(showFf && e && e.sp.visible);
          if (sp.visible) { fireflyAt(i, ms, ffPos); sp.position.set(e.sp.x + ffPos.x, e.sp.y + ffPos.y); sp.alpha = ffPos.alpha * dk; }
        }
      }
      darkOverlay.clear(); darkOverlay2.clear();
      if (dk > 0.1) {
        const dCells = sim.darkIndoorCells(0);
        for (const [cx, cy] of dCells) darkOverlay.poly(rectOf(cx, cy, cx + 1, cy + 1));
        if (dCells.length) darkOverlay.fill({ color: 0x161b33, alpha: dk * 0.42 });
        if (upperWrap.visible) {
          const dCells2 = sim.darkIndoorCells(1);
          for (const [cx, cy] of dCells2) darkOverlay2.poly(rectOf(cx, cy, cx + 1, cy + 1));
          if (dCells2.length) darkOverlay2.fill({ color: 0x161b33, alpha: dk * 0.42 });
        }
      }
    }
    const e = 1 - Math.exp(-dt * 7.5), dx = (view.tx - view.x) * e, dy = (view.ty - view.y) * e, dist = Math.hypot(dx, dy), cap = down.size ? Infinity : 1200 * dt, sc = dist > cap ? cap / dist : 1;
    view.x += dx * sc; view.y += dy * sc; view.z += (view.tz - view.z) * e;
    cam.scale.set(view.z); cam.position.set(view.w / 2 - view.x * view.z, mid() - view.y * view.z);
    const a = actors.get(selected), p = sim.person(selected);
    const selVis = Boolean(a) && !p.away && !building && ((a.fl || 0) === 0 || viewFloor === 1);
    ring.visible = selVis && !a.s && !a.lying && !p.inPool;
    if (ring.visible) ring.position.set(a.px, a.py);
    const headTop = a ? a.py - (p.age === 'child' && !a.lying ? 53 : 74) : 0;
    bloom.set(a?.px || 0, headTop, p ? { id: selected, mood: p.inCrisis ? 0 : sim.mood(p), needs: p.needs } : {}, selVis);
  }
  stage.app.ticker.add(tick);
  stage.start();
  syncDoors(); syncObjects(); syncMailbox(); syncStreetProps(); syncStains(); stepActors(0, 1, true); stepPetActors(0, 1, true); stepVehicles(0, { instant: true }); sortAll();
  return {
    get kind() { return stage.kind; }, get stopMotion() { return stopMotion(); }, quality: stage.quality, view, ready: () => tex.ready(), stats: () => ({ kind: stage.kind, bytes: tex.bytes, count: tex.count, fps: stage.app.ticker.FPS, ambient: ambient.busy }),
    flower: () => (bloom.node.visible ? [(bloom.node.x - view.x) * view.z + view.w / 2, (bloom.node.y - view.y) * view.z + mid()] : null), // on screen, like screen()
    streetProps: () => ({ trash: Boolean(trash), lamps: streetLamps.size }),
    select(i) { selected = i; }, focus(i) { const a = actors.get(i); if (a && !a.gone) { view.tx = a.px; view.ty = a.py - 20; clampView(); } },
    focusPet(petId, sheetOpen = false) {
      const pet = sim.pet(petId);
      if (!pet) return;
      const targetFl = pet.fl === 1 ? 1 : 0;
      if (targetFl !== viewFloor) { viewFloor = targetFl; applyFloorVis(); syncObjects(); stepActors(beatAt(clock), 0, true); stepPetActors(beatAt(clock), 0, true); sortAll(); }
      const a = petActors.get(petId);
      if (a) {
        view.tx = a.px;
        view.ty = a.py - (sheetOpen ? -16 : 16);
        clampView();
      }
    },
    build(on) { building = on; applyFloorVis(); if (!on) { setGhost(null); drawMark(null); } }, ghost: setGhost, mark: drawMark,
    floor(fl) {
      if (fl !== undefined) {
        const next = fl ? 1 : 0;
        if (next !== viewFloor) { viewFloor = next; applyFloorVis(); syncObjects(); stepActors(beatAt(clock), 0, true); stepPetActors(beatAt(clock), 0, true); sortAll(); }
      }
      return viewFloor;
    },
    wallMode(m) { if (m && m !== wallMode) { wallMode = m; syncSurfaces(); sortAll(); } return wallMode; },
    syncNow() { syncSurfaces(); syncObjects(); syncMailbox(); syncStreetProps(); sortAll(); },
    pads(top, bottom) { const m = mid(); view.pads = { top, bottom }; const dy = (mid() - m) / view.z; view.y += dy; view.ty += dy; clampView(); }, home: () => reset(false), zoom: k => { view.tz *= k; clampView(); }, limits, rotate, get turn() { return want; }, settled: () => turning ?? Promise.resolve(),
    center: () => V.unIso(...toWorld(view.w / 2, mid())).map(Math.floor),
    unfold(id) { syncObjects(); const e = objs.get(id); if (e) popup.unfold(e.sp); }, screen(x, y, z = 0) { const [a, b] = V.iso(x, y, z); return [(a - view.x) * view.z + view.w / 2, (b - view.y) * view.z + mid()]; },
    say(pid, text, color) { const a = actors.get(pid); if (a) stickers.pop(text, a.px, a.py - 78, { color, size: 15 }); }, pop(text, x, y, color) { stickers.pop(text, ...V.iso(x, y, 1), { color, size: 16 }); }, burst(x, y, n) { stickers.burst(...V.iso(x, y, .6), n); }, sway: v => popup.kickAll(v),
    calmDust() { puffs.settle(); },
    cloud(x, y, life) { const [a, b] = V.iso(x + .5, y + .5, .5); puffs.cloud(a, b, life); },
    /** The repo man's bag swallows the piece that was standing at x,y. */
    suck({ x, y, tx, ty, objType }) {
      const hit = [...objs].find(([id, e]) => e.o.type === objType && e.o.x === x && e.o.y === y && !sim.obj(id)); if (!hit) return;
      const [id, e] = hit; objs.delete(id); e.bad?.destroy({ children: true }); glows.get(id)?.destroy(); glows.delete(id); order = '';
      const from = [e.sp.x, e.sp.y]; e.sp.parent?.removeChild(e.sp); const [a, b] = V.iso(tx + .5, ty + .5, .6); puffs.suck(e.sp, from, [a, b], { done: sp => sp.destroy() });
    },
    cue(pid, opts) { cues.show(pid, opts); },
    vehicle(kind) { traffic.pulse(kind); stepVehicles(0); sortAll(); },
    vehicles: () => traffic.vehicles().map(v => ({ id: v.id, body: v.body, phase: v.phase, x: v.x, y: v.y })),
    mailbox() {
      const pos = mb?.pos || mailboxPos(spec), [sx, sy] = V.iso(pos.x, pos.y, .7);
      return { x: pos.x, y: pos.y, state: mb?.st ? { ...mb.st } : { news: false, bill: null }, screen: [(sx - view.x) * view.z + view.w / 2, (sy - view.y) * view.z + mid()] };
    },
    flashTile(x, y) {
      if (!sim.grid.inside(x, y)) return;
      flashT = 1.25;
      routeFlash.clear().poly(rectOf(x, y, x + 1, y + 1))
        .fill({ color: 0xe05242, alpha: .42 }).stroke({ width: 2.5, color: 0xfff8ee });
    },
    snapshot({ width = 320, height = 240, quality = 0.78 } = {}) {
      try {
        // Render one fresh frame synchronously and copy the exact visible viewport from the canvas (safe on both WebGPU & WebGL2).
        stage.app.render();
        const src = stage.app.canvas;
        if (!src || !src.width || !src.height) return null;
        const out = document.createElement('canvas');
        out.width = width;
        out.height = height;
        const ctx = out.getContext('2d');
        const targetRatio = width / height;
        const srcRatio = src.width / src.height;
        let sx = 0, sy = 0, sw = src.width, sh = src.height;
        if (srcRatio > targetRatio) {
          sw = Math.round(src.height * targetRatio);
          sx = Math.round((src.width - sw) / 2);
        } else {
          sh = Math.round(src.width / targetRatio);
          sy = Math.round((src.height - sh) * 0.44);
        }
        ctx.fillStyle = '#31456a';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, width, height);
        return out.toDataURL('image/jpeg', quality);
      } catch {
        return null;
      }
    },
    reload(next) { sim = next; viewFloor = 0; applyFloorVis(); cues.clear(); puffs.clear(); ambient.clear(); for (const sp of spots.values()) sp.destroy(); spots.clear(); routeFlash.clear(); routeFlash2.clear(); flashT = 0; for (const e of objs.values()) { e.bad?.destroy({ children: true }); e.sp.destroy(); } objs.clear(); for (const g of glows.values()) g.destroy(); glows.clear(); for (const list of fireflies.values()) for (const sp of list) sp.destroy(); fireflies.clear(); for (const e of vehs.values()) { e.sp.destroy(); e.headGlow.destroy(); e.sirenGlow?.destroy(); } vehs.clear(); for (const e of streetLamps.values()) { e.sp.destroy(); e.haloSp.destroy(); } streetLamps.clear(); if (floor2Sp) { floor2Sp.destroy(); floor2Sp = null; } for (const w of walls2) w.node.destroy(); walls2 = []; for (const w of walls) w.node.destroy(); walls = []; ghost1F.clear(); applyLotGeometry(true); for (const a of actors.values()) { a.rig.node.destroy({ children: true }); a.bub.destroy({ children: true }); } actors.clear(); order = ''; order2 = ''; fKey = ''; wKey = ''; f2Key = ''; w2Key = ''; syncSurfaces(); syncDoors(); syncObjects(); syncMailbox(); syncStreetProps(); syncStains(); stepActors(0, 1, true); stepPetActors(0, 1, true); stepVehicles(0, { instant: true }); sortAll(); tex.sweep(36e6, true); return tex.ready().then(() => { if (alive) tex.sweep(36e6, true); }); },
    pause() { stage.pause(); },
    resume() { stage.resume(); },
    destroy() { alive = false; clearTimeout(tapTimer); window.removeEventListener('touchstart', onTouches, { capture: true }); ambient.destroy(); stage.destroy(); },
  };
}
