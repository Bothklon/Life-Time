// First-time teaching on the screen: finds the real thing to tap for the step at hand and hands it to the paper ring.
// The order of steps is in src/logic/coach.js, every word is in data/coach.json.
import { createSpotlight } from '../../core/fx/spotlight.js';
import { footprint } from '../../core/iso/project.js';
import { BASICS, foodObject, jobless, missingBasics, newCoach, nextStep, note as mark, readCoach, waits, wants } from '../logic/coach.js';
import { roomsOf } from '../logic/goals.js';

// g: { data, host, hud, dock, tray, sheet, scene, opts, saveOpts, toast, still, sim, build, sel, target, slot, crisis, playing, footH }, the last nine as functions
export function createCoach(g) {
  const C = g.data.coach, T = C.text, $ = (sel, box = document) => box.querySelector(sel);
  let c = readCoach(C, g.opts.coach), step = null, looked = 0, started = false, scrolled = '', homed = '', tip = null, tipAt = 0, farewell = '', claim = null;
  const spot = createSpotlight(g.host, { still: g.still, onButton: () => (tip ? endTip() : skip()) });
  const save = () => { g.opts.coach = c; g.saveOpts(); };
  const mine = () => Boolean(c && !c.off && g.playing() && c.slot === g.slot() && c.family === (g.sim().s.familyName || ''));
  const look = () => { step = mine() ? nextStep(c, g.sim(), C) : null; looked = performance.now(); };
  function begin(path, replay) { c = newCoach(C, { slot: g.slot(), family: g.sim().s.familyName || '', path, replay }); started = replay; tip = null; farewell = ''; save(); look(); }
  function skip() { c.off = true; step = null; save(); spot.hide(); g.toast(C.skipped); }
  function endTip() { if (tip) { c.tips[tip] = 1; tip = null; save(); } spot.hide(); }

  // ---- where the ring goes ----
  const boxOf = el => {
    if (!el) return null;
    const r = el.getBoundingClientRect(), row = el.closest('.shelf,.tabs')?.getBoundingClientRect();
    if (!r.width || (row && (r.left + r.width / 2 < row.left || r.left + r.width / 2 > row.right))) return null;
    return { x: r.left - 4, y: r.top - 4, w: r.width + 8, h: r.height + 8 };
  };
  const el = (say, node) => {
    if (!node) return { say, aim: null };
    const key = `${say}${node.dataset.act}${node.dataset.id || node.dataset.k || ''}`;
    if (key !== scrolled) { scrolled = key; const row = node.closest('.shelf,.tabs'); if (row) row.scrollLeft += node.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - node.offsetWidth) / 2; }
    return { say, aim: boxOf(node) };
  };
  const spotAt = (say, [x, y], k = 1) => {
    const r = Math.max(26, Math.min(44, 30 * g.scene.view.z * k)), a = area(), out = x < 8 || x > innerWidth - 8 || y < a.top - 6 || y > a.bottom + 6;
    if (out && homed !== say) { homed = say; g.scene.home(); } // brings it back once; after that the camera is the player's
    return { say, scene: true, aim: out ? null : { x: x - r, y: y - r, w: r * 2, h: r * 2, round: true } };
  };
  const area = () => ({ top: g.hud.offsetHeight + 8, bottom: innerHeight - g.footH() - 8, left: 10, right: innerWidth - 10 });
  const thing = (say, o) => { const it = g.sim().item(o), [w, d] = footprint(it.w, it.d, o.rot); return { ...spotAt(say, g.scene.screen(o.x + w / 2, o.y + d / 2, .6)), hit: { obj: o.id } }; };
  const chip = id => $(id === undefined ? '.chip[aria-pressed=true]' : `.chip[data-i="${id}"]`, g.dock);

  function building(b) {
    const sim = g.sim(), at = (act, k) => $(`[data-act=${act}][data-${/item|group/.test(act) ? 'id' : 'k'}=${k}]`, g.tray);
    if (document.querySelector('#cam .spot') || b.door) return null; // the camera tip has its turn
    if (b.plan) return el(b.plan.ok ? 'confirm' : 'planBad', b.plan.ok ? $('[data-act=planOk]', g.tray) : null);
    if (b.g?.fix === 'door') return el('doorTool', $('[data-act=fixDoor]', g.tray));
    if (b.g) return el(b.g.ok ? 'place' : 'placeBad', b.g.ok ? $('[data-act=place]', g.tray) : null);
    if (step === 'room' || step === 'door') {
      const say = step === 'room' ? 'roomTool' : 'doorTool', tab = step === 'room' ? 'wall' : 'open';
      if (b.mode !== 'build') return el(say, at('bMode', 'build'));
      if (b.tab !== tab) return el(say, at('bTab', tab));
      if (step === 'room') {
        if (b.tool !== 'room') return el(say, at('bTool', 'room'));
        const { cols, rows } = sim.lotSpec(), a = b.roomA, far = (v, n) => (v + 4 <= n ? v + 4 : Math.max(0, v - 4));
        const [x, y] = a ? [far(a[0], cols - 2), far(a[1], rows - 3)] : [Math.max(0, Math.floor(cols / 2) - 2), Math.max(0, Math.floor(rows / 2) - 3)];
        return spotAt(a ? 'roomB' : 'roomA', g.scene.screen(x + .5, y + .5, 0), .8);
      }
      if (b.tool !== 'door' && b.tool !== 'archway') return el(say, at('bTool', 'door'));
      const list = sim.s.lot.walls.map(k => /^h:(\d+),(\d+)$/.exec(k)).filter(Boolean).map(m => [+m[1], +m[2]]), front = Math.max(...list.map(w => w[1])), row = list.filter(w => w[1] === front).sort((p, q) => p[0] - q[0]);
      const w = row[Math.floor(row.length / 2)];
      return w ? spotAt('door', g.scene.screen(w[0] + .5, w[1], 0), .8) : { say: 'door', aim: null };
    }
    if (BASICS.includes(step)) {
      const id = C.buy[step], group = g.data.catalog.items[id].group;
      if (b.mode !== 'buy') return el('buyMode', at('bMode', 'buy'));
      return el(step, b.group === group ? at('item', id) : at('group', group));
    }
    return step === 'finish' ? el('finish', $('[data-act=endBuild]', g.tray)) : null;
  }
  function find() {
    const b = g.build(), sim = g.sim(), open = !g.tray.hidden, t = g.target(), builds = !c.done.finish && c.path === 'empty' && ['room', 'door', ...BASICS, 'finish'].includes(step);
    if (b) return builds ? building(b) : null;
    if (builds) return open ? null : el('build', $('[data-act=build]', g.dock));
    if (step === 'meal') {
      if (open) return t?.obj !== undefined ? (n => (n ? el('mealPick', n) : null))(C.food.map(id => $(`[data-act=do][data-id=${id}]:not(:disabled)`, g.tray)).find(Boolean)) : null;
      const o = foodObject(sim, C); return o && thing('meal', o);
    }
    if (step === 'job') {
      if (open) return t?.mailbox ? (n => (n ? el('jobOpen', n) : null))($('[data-act=mailboxJobs]:not(:disabled)', g.tray)) : null;
      const can = jobless(sim); return can.some(p => p.id === g.sel()) ? { ...spotAt('job', g.scene.mailbox().screen), hit: { mailbox: true } } : el('jobWho', chip(can[0]?.id));
    }
    if (open) return null;
    return step === 'mood' ? el('mood', chip()) : step === 'speed' ? el('speed', $('[data-act=speed][data-v="3"]', g.hud)) : null;
  }
  // ---- things met for the first time, after the steps ----
  const TIPS = {
    fire: () => $('.alert-strip [data-act=callFire]', g.hud),
    bill: () => $('.alert-strip [data-act=payBill]', g.hud),
    guest: () => $('.alert-strip .is-visitor .nt-go.main', g.hud),
    build: () => (g.build()?.mode === 'buy' && !g.build().g && !$('#cam .spot') ? $('.shelf [data-act=item]', g.tray) : null),
    queue: () => (g.tray.hidden ? $('.queue .q-ic', g.dock) : null),
    broken: () => (g.tray.hidden && !g.build() ? g.sim().s.objects.find(o => o.broken) : null),
  };
  function findTip() {
    if (g.build() && step) return null;
    for (const id of g.crisis() ? ['fire'] : step ? [] : Object.keys(TIPS)) {
      if (c.tips[id] || (!tip && id !== 'fire' && $('#toast').childElementCount) || (tip && tip !== id && TIPS[tip]())) continue;
      const hit = TIPS[id](); if (hit) return { id, ...(id === 'broken' ? thing(id, hit) : { aim: boxOf(hit) }) };
    }
    return null;
  }
  const people = () => g.sim().s.people.filter(p => !p.away).map(p => { const [x, y] = g.scene.screen(p.x + .5, p.y + .5, .7), z = g.scene.view.z; return { x: x - 16 * z, y: y - 34 * z, w: 32 * z, h: 60 * z, k: .5 }; });
  const seen = (sel, k) => [...document.querySelectorAll(sel)].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ x: r.left, y: r.top, w: r.width, h: r.height, k }));

  return {
    begin, look, mine,
    get step() { return step; }, get state() { return c; }, get spot() { return spot; }, get tip() { return tip; },
    // a new family: teach only when nobody has played here before
    welcome(path, others) { if (!wants(c, others)) return false; begin(path, false); return true; },
    replay() { const sim = g.sim(); begin(!roomsOf(sim).length || missingBasics(sim).length ? 'empty' : 'built', true); },
    did(what) { if (mine() && mark(c, what)) { save(); look(); } },
    ordered(id) { this.did('go'); if (C.food.includes(id)) this.did('meal'); },
    // a tap inside the ring gets the ringed thing, even when someone walks in front of it
    claims(at) { const a = claim?.aim; return a && at && spot.shown && Math.hypot(at[0] - a.x - a.w / 2, at[1] - a.y - a.h / 2) <= a.w / 2 ? { ...claim.hit } : null; },
    holds: () => mine() && waits(c, step),
    frame(now) {
      claim = null;
      if (!mine() || g.sheet.open) return spot.hide();
      if (now - looked > 200) {
        look();
        if (!step && !c.end) { c.end = true; save(); farewell = C.done; }
        if (waits(c, step) && g.sim().s.people.some(p => p.cur || p.queue.length)) this.did('go');
      }
      if (farewell && g.tray.hidden && !g.crisis()) { g.toast(farewell); farewell = ''; }
      const quiet = !$('#milestone:not([hidden])') && !g.crisis(); if (!started && ($('#toast').childElementCount || !quiet)) return spot.hide();
      started = true;
      const t = findTip();
      if (tip && t?.id !== tip && !g.crisis()) { if (now - tipAt > 800) c.tips[tip] = 1, save(); tip = null; }
      const main = !t && step && quiet ? find() : null, it = t || main;
      if (!it) return spot.hide();
      if (t && tip !== t.id) { tip = t.id; tipAt = now; }
      if (!t) tip = null;
      if (it.hit && it.aim) claim = it;
      const slow = !t && waits(c, step) && it.say === step;
      spot.show({ aim: it.aim, say: t ? C.tips[t.id] : T[it.say], small: slow ? C.wait : '', button: t ? C.ok : C.skip, dim: !t && Boolean(it.aim) && !g.build(), free: area(), now, avoid: [...people(), ...seen('#cam button', 1), ...seen('#toast > *', 3), ...seen('#milestone > *', 3)] });
    },
  };
}
