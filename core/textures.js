// PaperCut Core: one texture store for every baked paper piece. Ref-counted, baked a little per frame, destroyed when unused.
import { Sprite, Texture } from '../vendor/pixi.min.mjs';

export function createTextures({ maxBytes = 64e6, budget = 8, grace = 8000 } = {}) {
  const map = new Map(), queue = [];
  let bytes = 0, running = 0, stamp = 0;
  const idle = new Set();
  const settle = () => { if (!running && !queue.length) { for (const f of idle) f(); idle.clear(); } };
  // make() returns a Texture or a Promise of one
  function get(key, make) {
    let e = map.get(key);
    if (!e) {
      e = { key, texture: null, refs: 0, bytes: 0, used: 0, at: 0, wait: [], dead: false, make };
      map.set(key, e); queue.push(e);
    }
    e.used = ++stamp; e.at = performance.now();
    return e;
  }
  function done(e, texture) {
    running--;
    e.make = null;
    if (e.dead || !texture) { texture?.destroy(true); if (!texture) map.delete(e.key); return settle(); }
    e.texture = texture; e.at = performance.now();
    e.bytes = texture.source.pixelWidth * texture.source.pixelHeight * 4 * 1.33;
    bytes += e.bytes;
    for (const f of e.wait) f(texture);
    e.wait = [];
    settle();
  }
  // Call once per frame: bakes for at most `budget` ms (always at least one piece), so opening a big building never freezes the finger.
  function step() {
    const from = performance.now();
    for (let n = 0; queue.length && running < 8 && (!n || performance.now() - from < budget); n++) {
      const e = queue.shift();
      if (e.dead) continue;
      running++;
      let out;
      try { out = e.make(); } catch (err) { console.warn('bake', e.key, err.message); out = null; }
      if (out?.then) out.then(t => done(e, t), err => { console.warn('bake', e.key, err.message); done(e, null); });
      else done(e, out);
    }
    if (!queue.length) settle();
    if (bytes > maxBytes) sweep(maxBytes * .8);
  }
  function drop(e) { e.dead = true; map.delete(e.key); if (e.texture) { bytes -= e.bytes; e.texture.destroy(true); e.texture = null; } }
  // `grace`: pieces asked for moments ago may be used without a sprite of ours (warm-up, shadow play)
  function sweep(limit = 0, all = false) {
    if (bytes <= limit) return;
    const now = performance.now();
    for (const e of [...map.values()].filter(e => !e.refs && e.texture && (all || now - e.at > grace)).sort((a, b) => a.used - b.used)) { if (bytes <= limit) break; drop(e); }
  }
  const hold = (e, sp) => { e.refs++; sp.paperEntry = e; };
  const release = sp => { for (const k of ['paperEntry', 'paperShown']) if (sp[k]) { sp[k].refs--; sp[k] = null; } };
  function show(sp, key, make) {
    const e = get(key, make);
    if (sp.paperEntry === e) return sp;
    // paperShown = the picture on screen: it stays held until the new one replaces it, or a sweep would destroy a texture still being drawn
    if (sp.paperEntry) { if (sp.paperEntry.texture && !sp.paperShown) sp.paperShown = sp.paperEntry; else sp.paperEntry.refs--; sp.paperEntry = null; }
    hold(e, sp);
    const put = t => { if (!sp.destroyed && sp.paperEntry === e) { sp.texture = t; if (sp.paperShown) { sp.paperShown.refs--; sp.paperShown = null; } } };
    if (e.texture) put(e.texture); else e.wait.push(put); // the old picture stays until the new one is dry
    return sp;
  }
  function sprite(key, make, ax = 0, ay = 0) {
    const sp = new Sprite(Texture.EMPTY);
    sp.anchor.set(ax, ay);
    sp.once('destroyed', () => release(sp));
    return show(sp, key, make);
  }
  return { get, step, sweep, show, sprite, get bytes() { return bytes; }, get count() { return map.size; }, get pending() { return queue.length + running; }, ready: () => new Promise(r => { idle.add(r); settle(); }) };
}
