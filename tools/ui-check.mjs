// กดเล่นจริงใน Edge/Chrome แบบไม่เปิดหน้าต่าง 32 สถานการณ์ ทีละ 4 ภาพหน้าจอเก็บใน shots/
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { open, sleep } from './browser.mjs';

const VER = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
const AUDIT = `(() => {
  const bad = [], W = innerWidth, box = document.querySelector('dialog[open]') || document;
  if (document.documentElement.scrollWidth > W) bad.push('หน้าล้นแนวนอน');
  const shown = e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden'; };
  for (const e of box.querySelectorAll('.tag,.goal,.speed')) if (shown(e) && e.scrollWidth > e.clientWidth) bad.push('ป้ายล้น ' + e.textContent);
  for (const b of box.querySelectorAll('button,input')) if (shown(b) && b.title !== 'select to enable accessibility for this content') { /* PixiJS parks that one off screen on phones */ const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push('ปุ่มเล็ก ' + (b.ariaLabel || b.textContent) + ' ' + r.width.toFixed(0) + 'x' + r.height.toFixed(0)); if (!b.closest('.queue,.tabs,.shelf,.nmap-wrap') && (r.left < -1 || r.right > W + 1)) bad.push('ปุ่มหลุดจอ ' + b.textContent); }
  const walk = document.createTreeWalker(document.body, 4); let n;
  while (n = walk.nextNode()) { const e = n.parentElement, t = n.data.trim(); if (!t || !box.contains(e) || !shown(e) || e.closest('script,style,noscript')) continue; const s = getComputedStyle(e), f = parseFloat(s.fontSize); if (f < 14) bad.push('ตัวเล็ก ' + t); if (parseFloat(s.lineHeight) < f * 1.35) bad.push('บรรทัดชิด ' + t); if (s.overflow !== 'visible' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) bad.push('ข้อความโดนตัด ' + t); }
  return [...new Set(bad)];
})()`;

async function run(name, opt, url, play) {
  const lines = [], fails = [], t0 = Date.now(), b = await open(url, opt);
  const ok = (what, pass, more = '') => { lines.push(`${pass ? '  ok  ' : ' FAIL '} ${what} ${pass ? '' : more}`); if (!pass) fails.push(what); };
  const J = x => b.ev(x);
  // settings and the character panel are split in tabs: look through them like a player would
  const openTab = async sel => { for (const id of await J('[...document.querySelectorAll("dialog[open] [data-act=setTab], #tray:not([hidden]) [data-act=profTab]")].map(e=>`[data-act=${e.dataset.act}][data-id=${e.dataset.id}]`)')) { if (await J(`Boolean(document.querySelector(${JSON.stringify(sel)}))`)) return; await J(`document.querySelector(${JSON.stringify(id)}).click()`); await sleep(60); } };
  const press = async sel => { await openTab(sel); const p = await J(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const box=e.closest('.tabs,.shelf,.nmap-wrap');if(box){const er=e.getBoundingClientRect(),br=box.getBoundingClientRect();box.scrollLeft=Math.max(0,box.scrollLeft+(er.left-br.left)-(box.clientWidth-er.width)/2);}e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`); if (!p) throw new Error('ไม่พบปุ่ม ' + sel); await hit(...p); };
  const hit = async (x, y) => { if ((opt.w ?? 390) < 600) await b.tap(x, y); else { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(80); } };
  const at = (x, y, z = 0) => J(`life.scene.screen(${x},${y},${z})`);
  const cam = async () => { await J('life.scene.home()'); await sleep(900); };
  const audit = async where => { const r = await J(AUDIT); ok(`หน้าจอ ${where} อ่านได้ กดได้ ไม่ล้น`, !r.length, r.join(' | ')); };
  const shot = f => b.shot(`shots/${name}-${f}.jpg`);
  const movein = async (lotId = 'lot_starter') => {
    await press('[data-act=new]'); await audit('สร้างครอบครัว');
    ok('เริ่มแบบยังไม่มีสมาชิก และยังไปต่อไม่ได้', await J('!document.querySelector(".fam-card")&&document.querySelector("[data-act=cNextLot]").disabled')); await shot('family-empty');
    await press('[data-act=cAdd]'); ok('คนใหม่ยังไม่มีชื่อ', await J('document.querySelector("#nm").value===""')); await audit('แต่งหน้าตา'); await shot('member-new');
    await press('[data-act=cCancel]'); ok('ยกเลิกแล้วไม่มีคนค้าง', await J('!document.querySelector(".fam-card")'));
    for (const [nm, sex] of [['เอวา', 'f'], ['เจมส์', 'm']]) {
      await press('[data-act=cAdd]'); await press(`[data-act=cGender][data-k=${sex}]`); await press('[data-act=dice]');
      await J(`(()=>{const e=document.querySelector('#nm');e.value='${nm}';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await press('[data-act=cTab][data-k=traits]');
      ok('ไม่มีช่องเลือกงานตั้งต้นตอนสร้างตัวละคร', await J('!document.querySelector("[data-act=job]")'));
      if (sex === 'f') {
        const zod = () => J('[document.querySelector(".zodiac-stamp b").textContent,document.querySelector(".zodiac-strip [aria-pressed=true]").dataset.k].join()');
        await press('[data-act=cZodiac][data-k=leo]'); const z0 = await zod(), pts = () => J('document.querySelectorAll(".pips .on").length'), n0 = await pts();
        for (const k of await J('[...new Set([...document.querySelectorAll("[data-act=cAxis]")].map(e=>e.dataset.k))]')) for (let i = 0; i < 3; i++) await J(`document.querySelector('[data-act=cAxis][data-k=${k}][data-d="-1"]:not([disabled])')?.click()`);
        const n1 = await pts(); await press('[data-act=cAxis][data-d="1"]:not([disabled])');
        ok('ปรับแต้มนิสัยแล้วราศีอยู่ที่เดิม', z0.endsWith(',leo') && await zod() === z0 && n1 < n0, [z0, await zod(), n0, n1].join('|'));
        await audit('นิสัย25แต้ม'); await shot('zodiac');
        await press('[data-act=cTab][data-k=look]'); await press('[data-act=cAge][data-k=elder]'); ok('เลือกวัยชราได้', await J('document.querySelector("[data-act=cAge][aria-pressed=true]").dataset.k') === 'elder');
        await audit('เลือกวัย3แบบ'); await shot('ages'); await press('[data-act=cAge][data-k=adult]'); await press('[data-act=cTab][data-k=traits]');
      }
      await press('.foot [data-act=cBack]');
    }
    ok('ได้สมาชิกตามที่สร้าง', await J('[...document.querySelectorAll(".fam-card b")].map(e=>e.textContent).join()') === 'เอวา,เจมส์'); await audit('ครอบครัวที่สร้างเอง'); await shot('family-made');
    await press('[data-act=cDel][data-i="1"]'); await press('[data-act=cDel][data-i="0"]'); ok('ลบได้จนหมดบ้าน', await J('!document.querySelector(".fam-card")&&document.querySelector("[data-act=cNextLot]").disabled'));
    for (const nm of ['เอวา', 'เจมส์']) {
      await press('[data-act=cAdd]'); await J(`(()=>{const e=document.querySelector('#nm');e.value='${nm}';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await press('[data-act=cTab][data-k=traits]'); await press('.foot [data-act=cBack]');
    }
    await press('[data-act=cNextLot]'); await sleep(200); await audit('เลือกที่ดินในย่าน'); await shot('lots');
    ok('ค่าเริ่มต้นเลือกบ้านพร้อมอยู่ที่แนะนำ', await J('/แนะนำ/.test(document.querySelector("dialog .lot-badge").textContent)&&document.querySelector("[data-act=cPickLot][data-id=lot_starter]")?.getAttribute("aria-pressed") === "true"'));
    await press('[data-act=cPickLot][data-id=lot_npc_family]'); await sleep(150); await audit('บ้านเพื่อนบ้านบนแผนที่'); await shot('npc-map');
    if (lotId !== 'lot_empty') await press(`[data-act=cPickLot][data-id=${lotId}]`);
    else await press('[data-act=cPickLot][data-id=lot_empty]');
    await press('[data-act=movein]');
    await b.until('!document.querySelector("dialog").open', 4000); await sleep(1000);
  };
  try { await b.until('window.ready', 20000); await play({ b, J, ok, press, openTab, hit, at, cam, audit, shot, movein }); ok('ไม่มีข้อผิดพลาดในคอนโซล', !b.errors.length, b.errors.join(' | ')); lines.push(`       ${await J('JSON.stringify(life.scene.stats())')}`); }
  catch (e) { ok('เล่นจนจบ', false, e.message + ' ' + b.errors.join(' | ')); await shot('fail').catch(() => 0); }
  await b.close();
  console.log(`${name} ${((Date.now() - t0) / 1000).toFixed(1)} วินาที\n${lines.join('\n')}`); return fails.length;
}

// สั่งงาน แตะคน ยกเลิกคิว เลื่อนและซูมกล้อง
async function living({ J, ok, press, hit, at, b, audit, shot, cam }) {
  const kitchen = await J(`(()=>{const o=life.sim.s.objects.find(o=>o.type==='fridge');return [o.x+.5,o.y+.5]})()`);
  await hit(...await at(...kitchen, 1)); ok('แตะตู้เย็นแล้วเห็นรายการงาน', await J('!document.querySelector("#tray").hidden')); await audit('รายการงาน'); await shot('actions');
  await press('.acts button:not([disabled])'); await sleep(300); ok('คิวงานไม่ทับปุ่มกล้อง', await J('document.querySelector(".queue button")!==null&&[...document.querySelectorAll("#cam .sq")].every(e=>e.getBoundingClientRect().bottom<=document.querySelector("#dock .queue").getBoundingClientRect().top)')); ok('รับคำสั่งเข้าคิว', await J('(p=>Boolean(p.cur&&!p.cur.auto||p.queue.length))(life.sim.person(0))'));
  await hit(...await at(5.5, 9.4)); ok('แตะพื้นแล้วสั่งเดิน', await J('(p=>[p.cur,...p.queue].some(c=>c?.action==="walk"))(life.sim.person(0))'));
  const n = await J('life.sim.person(0).queue.length'); await sleep(300); await press('.queue button:last-child'); ok('ยกเลิกคิวได้', await J('life.sim.person(0).queue.length') < n || n === 0);
  // งานที่กดอยู่จบพอดีก่อนยกนิ้ว: งานถัดไปต้องไม่โดนลบแทน แล้วแตะสองทีติดต้องลบแค่งานเดียว
  await J(`(()=>{const S=life.sim,p=S.person(0);document.querySelector('[data-v="0"]').click();p.queue.length=0;S.stop(p);for(let i=0;i<30&&p.queue.length<4;i++)S.floorTap(0,2+i%5,6+i%3);S.begin(p,p.queue.shift())})()`); await sleep(500);
  const ids = () => J('life.sim.person(0).queue.map(q=>q.tid)'), q0 = await ids(), spot = i => J(`(r=>[r.left+20,r.top+r.height/2])(document.querySelectorAll('.queue button')[${i}].getBoundingClientRect())`);
  const p0 = await spot(0); await b.touch('touchStart', [p0]); await J('(()=>{const S=life.sim,p=S.person(0);S.stop(p);S.begin(p,p.queue.shift())})()'); await sleep(350); await b.touch('touchEnd', []); await sleep(300);
  ok('งานจบระหว่างกดยกเลิก งานถัดไปไม่โดนลบ', q0.length === 3 && await J('life.sim.person(0).cur?.tid') === q0[0] && (await ids()).join() === q0.slice(1).join(), JSON.stringify([q0, await ids()]));
  await sleep(200); await J('document.querySelectorAll(".queue button")[1].click();document.querySelectorAll(".queue button")[1].click()'); ok('แตะยกเลิกสองทีติด ลบแค่งานที่แตะ', (await ids()).join() === String(q0[2]), JSON.stringify([q0, await ids()]));
  await J(`document.querySelector('[data-v="1"]').click()`);
  await J(`(()=>{const S=life.sim,p=S.person(0);for(let i=0;i<30&&p.queue.length<5;i++)S.floorTap(0,2+i%5,6+i%3)})()`); await sleep(600);
  ok('คิวเต็ม 5 งานไม่ทับปุ่มกล้องหรือปุ่มเลือกคน', await J('(r=>life.sim.person(0).queue.length===5&&[...document.querySelectorAll("#cam .sq")].every(e=>e.getBoundingClientRect().bottom<=r.top)&&[...document.querySelectorAll(".queue button")].every(e=>e.getBoundingClientRect().bottom<=document.querySelector(".chip").getBoundingClientRect().top))(document.querySelector("#dock .queue").getBoundingClientRect())')); await shot('queue-full');
  await J(`(()=>{const [a,b]=life.sim.s.people;for(const p of [a,b]){p.queue.length=0;p.cur=null;p.on=null}a.x=3;a.y=6;b.x=5;b.y=7})()`); await sleep(700);
  await J(`document.querySelector('[data-v="0"]').click()`); await sleep(400);
  const p = await J('(p=>[p.x+.5,p.y+.5])(life.sim.person(1))'); await hit(...await at(...p, 1)); ok('แตะอีกคนแล้วเห็นวิธีคุย', await J('document.querySelectorAll("#tray .acts button").length') >= 3); await audit('คุยกัน');
  await press('.acts button:not([disabled])'); await press('[data-v="8"]'); await b.until('life.sim.s.stats?.talks > 0 || life.sim.s.bond > 0', 9000); ok('คุยกันสำเร็จ', true);
  await press('[data-act=who][aria-pressed=true]'); await audit('ข้อมูลคน'); await shot('profile');
  await press('[data-act=wardrobe]'); await sleep(250); await audit('ตู้เสื้อผ้า'); await shot('wardrobe');
  await press('[data-act=wFlip]'); await press('[data-act=wTab][data-id=hat]'); await sleep(150); await audit('หมวกในตู้');
  const m0 = await J('life.sim.s.money'), mem0 = await J('Boolean(life.sim.s.memories.style)');
  await press('[data-act=wPick].shop'); await sleep(150);
  ok('ลองสวมชิ้นเสียเงินยังไม่หักเงินก่อนบันทึก', await J('life.sim.s.money') === m0 && await J('/ซื้อ/.test(document.querySelector("[data-act=wSave]")?.textContent||"")'));
  await press('[data-act=wSave]'); await b.until('!document.querySelector("dialog").open', 3000);
  const styleBonus = !mem0 && await J('Boolean(life.sim.s.memories.style)') ? 60 : 0;
  ok('กดบันทึกแล้วหักเงินซื้อและเปลี่ยนชุดสำเร็จ', await J('life.sim.s.wardrobe.includes("hat:beret")') && await J('life.sim.s.money') === m0 - 60 + styleBonus && await J('life.sim.s.stats.dressed > 0'), JSON.stringify([m0, styleBonus, await J('[life.sim.s.money,life.sim.s.stats.dressed,life.sim.s.wardrobe]')]));
}
async function camera({ b, J, ok, cam }) {
  const v = () => J('({x:life.scene.view.x,y:life.scene.view.y,z:life.scene.view.z})'), a = await v();
  await b.touch('touchStart', [[200, 420]]); for (let i = 1; i < 8; i++) await b.touch('touchMove', [[200 - i * 10, 420 + i * 4]]); await b.touch('touchEnd', []); const c = await v(); ok('ลากนิ้วเลื่อนกล้อง', Math.abs(c.x - a.x) > 30);
  await b.touch('touchStart', [[170, 420]]); await b.touch('touchStart', [[170, 420], [230, 420]]); for (let i = 1; i < 8; i++) await b.touch('touchMove', [[170 - i * 8, 420], [230 + i * 8, 420]]); await b.touch('touchEnd', []); ok('ถ่างสองนิ้วซูม', (await v()).z > c.z * 1.2); await cam();
}
async function build({ J, ok, press, hit, at, audit, shot, b }) {
  await press('[data-act=build]'); await sleep(500); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]"); await J('life.sim.s.day=123;life.sim.s.money=234567'); await sleep(350); await audit('วันและเงินหลักใหญ่'); await shot('long'); await J('life.sim.s.day=1;life.sim.s.money=900'); await sleep(350); await audit('แต่งบ้าน'); await shot('build'); const n = await J('life.sim.s.objects.length'), m = await J('life.sim.s.money');
  await press('[data-act=group]:nth-child(2)'); const id = await J(`[...document.querySelectorAll('.shelf button:not(.poor)')][0].dataset.id`); await press(`.shelf [data-id="${id}"]`); await sleep(500); await audit('เลือกที่วาง'); await shot('ghost'); await ghostPinch({ b, J, ok });
  const r0 = await J('life.build.g.rot'); await press('[data-act=rotate]'); ok('หมุนได้', await J('life.build.g.rot') !== r0); await J(`(()=>{const g=life.build.g;g.rot=${r0}})()`); await press('[data-act=drop]');
  await press(`.shelf [data-id="${id}"]`); await press('[data-act=place]'); ok('ซื้อแล้วเงินลด ของเพิ่ม', await J('life.sim.s.objects.length') === n + 1 && await J('life.sim.s.money') < m); await sleep(900);
  const o = await J('(o=>({id:o.id,x:o.x,y:o.y}))(life.sim.s.objects.at(-1))'); await J(`life.scene.build(true)`);
  const bench = await J(`(()=>{const o=life.sim.s.objects.find(o=>o.type==='bench');return {id:o.id,p:[o.x+1,o.y+.5]}})()`);
  await hit(...await at(...bench.p, .3)); ok('แตะของเดิมเพื่อย้าย', await J('life.build.g?.id') === bench.id); await press('[data-act=drop]');
  const [bx, by] = await J(`(()=>{const o=life.sim.obj(${o.id});return life.scene.screen(o.x+.5,o.y+.5,.2)})()`); await hit(bx, by);
  if (await J('life.build.g?.id') === o.id) { await press('[data-act=sell]'); ok('ขายได้', await J('life.sim.s.objects.length') === n); } else { ok('แตะของที่เพิ่งซื้อ', false, JSON.stringify([o, await J('life.build.g')])); await press('[data-act=drop]').catch(() => 0); }
  await press('[data-act=bMode][data-k=build]'); await sleep(250); await audit('โหมดก่อสร้าง-ผนัง'); await shot('build-wall'); await twoFingers({ b, J, ok, press, at });
  await press('[data-act=wallVis]'); await sleep(350); await shot('build-up');
  await press('[data-act=bTab][data-k=floor]'); await sleep(250); await audit('โหมดก่อสร้าง-พื้น');
  await press('[data-act=wallVis]'); await press('[data-act=wallVis]'); await sleep(250);
  await press('[data-act=endBuild]'); ok('ออกจากโหมดแต่งบ้าน', await J('!life.build && !document.querySelector("#dock").hidden'));
}
async function ghostPinch({ b, J, ok }) { // ของที่กำลังเลือกที่วาง: จับสองนิ้วแล้วต้องอยู่ที่เดิม
  if (await J('innerWidth') >= 600) return;
  await J('life.scene.settled()'); const view = await J('({...life.scene.view})'), g = () => J('JSON.stringify([life.build.g.x,life.build.g.y,life.sim.s.objects.length,life.sim.s.money])'), was = await g();
  const p = (await J('(g=>life.scene.screen(g.x+.5,g.y+.5,.1))(life.build.g)')).map(Math.round);
  await b.touch('touchStart', [p]); await b.touch('touchMove', [[p[0] + 40, p[1] + 30]]); const mid = await g(); await b.touch('touchStart', [[p[0] + 40, p[1] + 30], [p[0] - 60, p[1] - 40]]); await b.touch('touchEnd', []); await sleep(400);
  ok('สองนิ้วไม่ลากของที่กำลังวาง', await g() === was, JSON.stringify([was, mid, await g()])); await J('Object.assign(life.scene.view,' + JSON.stringify(view) + ')'); await sleep(100);
}
// สองนิ้วซูมในโหมดแต่งบ้าน: ห้ามวางหรือย้ายอะไรทุกจังหวะ แต่แตะนิ้วเดียวยังใช้ได้
async function twoFingers({ b, J, ok, at }) {
  if (await J('innerWidth') >= 600) return;
  await J('life.scene.settled()'); await sleep(200);
  const look = () => J('JSON.stringify([life.sim.s.money,life.sim.s.objects.length,life.sim.s.lot,life.build.roomA||null,life.build.undo.length,life.build.g&&[life.build.g.x,life.build.g.y]])');
  const view = await J('({...life.scene.view})'), back = () => J('Object.assign(life.scene.view,' + JSON.stringify(view) + ')');
  const spot = await at(3.5, 4.5), p = spot.map(Math.round), q = [p[0] + 70, p[1] + 20], tray = await J('(r=>[r.left+30,r.top+20])(document.querySelector("#tray").getBoundingClientRect())');
  const cases = {
    'แตะสองนิ้วไม่ขยับ': async () => { await b.touch('touchStart', [p]); await b.touch('touchStart', [p, q]); await b.touch('touchEnd', [p]); await b.touch('touchEnd', []); },
    'ถ่างซูม': async () => { await b.touch('touchStart', [p]); await b.touch('touchStart', [p, q]); for (let i = 1; i < 5; i++) await b.touch('touchMove', [[p[0] - i * 6, p[1]], [q[0] + i * 6, q[1]]]); await b.touch('touchEnd', []); },
    'นิ้วแรกไถก่อนนิ้วสองลง': async () => { await b.touch('touchStart', [p]); await b.touch('touchMove', [[p[0] + 14, p[1] + 34]]); await b.touch('touchStart', [[p[0] + 14, p[1] + 34], q]); await b.touch('touchEnd', []); },
    'นิ้วพักบนถาดอีกนิ้วแตะฉาก': async () => { await b.touch('touchStart', [tray]); await b.touch('touchStart', [tray, p]); await b.touch('touchEnd', [tray]); await b.touch('touchEnd', []); },
    'นิ้วเด้งหลังซูม': async () => { await b.touch('touchStart', [p]); await b.touch('touchStart', [p, q]); await b.touch('touchEnd', []); await b.touch('touchStart', [p]); await b.touch('touchEnd', []); },
  };
  const all = async tag => { const bad = []; for (const [name, go] of Object.entries(cases)) { const was = await look(); await go(); await sleep(400); if (await look() !== was) bad.push(name); await back(); await sleep(60); } ok('สองนิ้วไม่เผลอวาง ' + tag, !bad.length, bad.join()); };
  const keep = await J('(b=>({tab:b.tab,tool:b.tool,mode:b.mode}))(life.build)');
  await J('Object.assign(life.build,{mode:"build",tab:"wall",tool:"room",roomA:null})'); await all('ห้อง');
  await b.tap(...p); await sleep(150); ok('แตะนิ้วเดียวยังเริ่มห้องได้', await J('Boolean(life.build.roomA)')); await J('life.build.roomA=null;life.scene.mark(null)');
  await J('Object.assign(life.build,' + JSON.stringify(keep) + ')'); await all('ผนัง');
  await J('Object.assign(life.build,' + JSON.stringify(keep) + ')');
}
// แถบมุมกล้อง: เห็นคำแนะนำครั้งแรก หมุนครบ 4 ด้านแล้วแตะ วาง ก่อผนัง ตรงช่องเดิมทุกด้าน
async function corners({ b, J, ok, press, hit, at, audit, shot }) {
  const z = () => J('life.scene.view.tz'), z0 = await z(); await press('[data-act=zoomMenu]'); await press('[data-act=zoomIn]'); const z1 = await z(); await press('[data-act=zoomOut]'); ok('ปุ่มซูมเข้าออก', z1 > z0 * 1.2 && await z() < z1); await audit('ปุ่มซูมกาง');
  for (let i = 0; i < 8; i++) if (!await J('document.querySelector("[data-act=zoomOut]").disabled')) await press('[data-act=zoomOut]'); await sleep(300);
  ok('ซูมออกสุดแล้วปุ่มบอก', await J('document.querySelector("[data-act=zoomOut]").disabled')); await press('[data-act=zoomMenu]'); await J('localStorage.removeItem("papercut:life-time:options")');
  await press('[data-act=build]'); await sleep(600);
  ok('เข้าแต่งบ้านครั้งแรกเห็นคำแนะนำกล้อง', await J('Boolean(document.querySelector("#cam .tip"))')); await audit('คำแนะนำกล้อง'); await shot('cam-tip');
  await press('.tip [data-act=camOk]'); ok('ปิดคำแนะนำได้ และไม่ขึ้นอีก', await J('!document.querySelector("#cam .tip") && JSON.parse(localStorage.getItem("papercut:life-time:options")||"{}").camSeen === true'));
  const save0 = await J('JSON.stringify([life.sim.s.lot,life.sim.s.objects.map(o=>[o.id,o.x,o.y,o.rot])])'), wrong = []; let slow = 0;
  for (let i = 1; i <= 4; i++) {
    const t = Date.now(); await press('[data-act=camR]'); await J('life.scene.settled()'); slow = Math.max(slow, Date.now() - t); await J('life.scene.home()'); await sleep(900);
    if (await J('life.scene.turn') !== i % 4) wrong.push(`ด้าน ${i}: ไม่หมุน`);
    const o = await J('(o=>({id:o.id,x:o.x+1,y:o.y+.5}))(life.sim.s.objects.find(o=>o.type==="bench"))'); await hit(...await at(o.x, o.y, .3));
    if (await J('life.build.g?.id') !== o.id) wrong.push(`ด้าน ${i}: แตะม้านั่งไม่โดน`);
    else { await hit(...await at(6.5, 4.5)); const g = await J('[life.build.g.x,life.build.g.y]'); if (Math.abs(g[0] - 6) > 1 || Math.abs(g[1] - 4) > 1) wrong.push(`ด้าน ${i}: ย้ายไป ${g}`); if (i === 1) await shot('cam-ghost'); await press('[data-act=drop]'); }
    await press('[data-act=bMode][data-k=build]'); const w = await J('life.sim.s.lot.walls.length'); await hit(...await at(4.5, 6)); await sleep(250); if (await J('life.sim.s.lot.walls.length') !== w) wrong.push(`ด้าน ${i}: ก่อก่อนยืนยัน`); await press('[data-act=planOk]'); await sleep(150);
    if (!await J('life.sim.s.lot.walls.includes("h:4,6")') || await J('life.sim.s.lot.walls.length') !== w + 1) wrong.push(`ด้าน ${i}: ผนังไม่ลงช่อง h:4,6`); await shot(`cam-${i % 4}`);
    await press('[data-act=bUndo]'); await press('[data-act=bMode][data-k=buy]');
  }
  ok('หมุนครบ 4 ด้าน แตะ ย้าย และก่อผนังตรงช่อง', !wrong.length, wrong.join(' | ')); ok('หมุนเสร็จไว', slow < 4000, `${slow} ms`); console.log(`       หมุนช้าสุด ${slow} ms`);
  ok('หมุนกล้องไม่เปลี่ยนบ้านจริง', await J('JSON.stringify([life.sim.s.lot,life.sim.s.objects.map(o=>[o.id,o.x,o.y,o.rot])])') === save0);
  await J('for(let i=0;i<7;i++)life.scene.rotate(1)'); await J('life.scene.settled()'); ok('กดหมุนรัวแล้วจบถูกด้าน', await J('life.scene.turn') === 3);
  ok('ภาพใช้หน่วยความจำไม่เกิน 90 MB', await J('life.scene.stats().bytes') < 90e6); await press('[data-act=camR]'); await J('life.scene.settled()');
  await press('[data-act=endBuild]'); await sleep(600);
}
async function resume({ b, J, ok, press }) {
  await J('life.sim.s.money=1234;life.save()'); const d = await J('JSON.stringify([life.sim.s.day,life.sim.s.money,life.sim.s.people.map(p=>p.name),life.sim.s.objects.length])');
  await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300);
  ok('ปิดแล้วเปิดใหม่ เล่นต่อจากเดิม', await J('JSON.stringify([life.sim.s.day,life.sim.s.money,life.sim.s.people.map(p=>p.name),life.sim.s.objects.length])') === d);
}
async function pages({ press, audit, shot }) { for (const p of ['settings', 'book']) { await press(`#app [data-act=${p}]`); await sleep(200); await audit(p); await shot(p); await press('[data-act=shut]'); } }
const night = async ({ J, shot, press }) => { await J('life.sim.advance((1300-life.sim.s.min+1440)%1440)'); await sleep(1500); await shot('night'); };

// การ์ดอาชีพ ปุ่มจังหวะงาน ลาป่วย ข้อเสนอย้ายสาย ป้ายรถ และการเร่งเวลาบ้านว่าง
// วัย: นาฬิกา อายุ เด็กโตเป็นผู้ใหญ่ เข้าวัยชรา จากไปตามวัย และสวิตช์ในตั้งค่า
async function ages({ b, J, ok, press, audit, shot }) {
  await press('[data-v="0"]');
  await J('(()=>{const s=life.sim,g=s.s;g.nextVisitDay=99;Object.assign(g.life,{wagon:"done",day:99,dropDay:99,callDay:99,calls:[],drop:null});g.guests.length=0;g.npcs.length=0;g.burglarDay=g.ghostDay=g.prankDay=99;g.min=660;for(const p of g.people){p.auto=false;p.queue.length=0;s.stop(p);for(const k in p.needs)p.needs[k]=88}})()');
  await press('[data-v="1"]'); const m0 = await J('[life.sim.s.min,performance.now()]'); await sleep(4000); const m1 = await J('[life.sim.s.min,performance.now()]'), rate = (m1[0] - m0[0]) / (m1[1] - m0[1]) * 1000; await press('[data-v="0"]');
  ok('ความเร็ว 1x: 1 วินาทีเท่ากับ 1 นาทีในเกม', rate > .8 && rate < 1.08, rate.toFixed(2));
  const card = () => J('document.querySelector(".milestone-card")?.textContent||""'), day = () => J('life.sim.s.day++;life.sim.newDay()');
  await J('(()=>{const [a,c]=life.sim.s.people;a.age="child";a.years=17;a.school={gradeXp:55,homeworkDone:false,missedSchool:0,fStreak:0};c.years=59})()'); await sleep(400);
  await press('[data-act=who][aria-pressed=true]'); await sleep(300); await press('#tray [data-act=profTab][data-id=me]'); await sleep(300); ok('เห็นอายุและวันที่จะโต', /17 ปี.*โตเป็นผู้ใหญ่ใน1 วัน/.test(await J('document.querySelector("#tray .facts").textContent'))); await audit('อายุในหน้าข้อมูล'); await shot('child'); await press('#tray [data-act=close]');
  await day(); await sleep(700); ok('การ์ดโตเป็นผู้ใหญ่', /โตเป็นผู้ใหญ่แล้ว/.test(await card())); await audit('การ์ดโตเป็นผู้ใหญ่'); await shot('grown');
  await press('.milestone-card'); await sleep(300); ok('ข่าวชีวิตวันเดียวกันรอคิวกัน', /เข้าสู่วัยชรา/.test(await card()), await card()); await press('.milestone-card'); await sleep(200); ok('อ่านครบแล้วการ์ดปิด', await J('document.querySelector("#milestone").hidden'));
  await J('(()=>{const c=life.sim.s.people[1];c.years=c.lifespan-4})()'); await day(); await sleep(700); ok('บอกล่วงหน้า 3 วัน', /อีก 3 วัน/.test(await card())); await audit('การ์ดบอกล่วงหน้า'); await shot('soon'); await press('.milestone-card');
  await press('#hud [data-act=settings]'); await press('[data-act=setTab][data-id=rules]'); await sleep(200); await J('document.querySelector("[data-act=oldAge]").scrollIntoView({block:"center"})'); ok('สวิตช์จากไปตามวัยเปิดอยู่', await J('life.sim.s.oldAge')); await audit('ตั้งค่าจากไปตามวัย'); await shot('switch');
  await press('[data-act=oldAge]'); ok('ปิดได้', await J('!life.sim.s.oldAge&&!life.sim.s.people[1].farewellDay')); await press('[data-act=oldAge]'); await press('dialog [data-act=shut]'); await sleep(200);
  for (let i = 0; i < 4; i++) { await day(); await sleep(350); if (i < 3 && await card()) await press('.milestone-card'); } await sleep(500);
  ok('จากไปอย่างสงบ เหลือคนที่โตแล้ว และมีป้ายในสวน', await J('life.sim.s.people.length===1&&life.sim.s.people[0].age==="adult"&&life.sim.s.objects.some(o=>o.memorialCause==="age")') && /ลาก่อน/.test(await card()), await card()); await audit('การ์ดจากลา'); await shot('bye'); await press('.milestone-card');
  await J('(()=>{const p=life.sim.s.people[0];life.sim.becomeElder(p);p.years=90})()'); for (let i = 0; i < 6; i++) await day(); await sleep(300); ok('ผู้ใหญ่คนสุดท้ายยังอยู่กับบ้าน', await J('life.sim.s.people.length===1'));
  await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300); ok('โหลดใหม่แล้วอายุยังอยู่', await J('life.sim.s.people[0].years') === 96, String(await J('life.sim.s.people[0].years')));
}
async function family({ b, J, ok, press, hit, audit, shot }) {
  await press('[data-v="0"]');
  await J('(()=>{const s=life.sim,g=s.s;g.nextVisitDay=99;Object.assign(g.life,{wagon:"done",day:99,dropDay:99,callDay:99,calls:[],drop:null});g.guests.length=0;g.npcs.length=0;g.burglarDay=g.ghostDay=g.prankDay=99;g.min=660;g.money=9000;g.bond=80;for(const o of [...g.objects])if(o.type==="bed")s.sell(o.id);window.bed=s.buy("bed_double_mod",1,1,0);for(const p of g.people){p.auto=false;p.queue.length=0;s.stop(p);for(const k in p.needs)p.needs[k]=88}const [a,c]=g.people;a.gender="f";c.gender="m";Object.assign(a.look,{hair:3,outfit:2,shirt:3});a.x=5;a.y=4;c.x=7;c.y=4})()'); await sleep(500);
  ok('วางเตียงคู่ได้', await J('bed.ok'));
  const fill = () => J('(()=>{for(const p of life.sim.s.people){p.auto=false;for(const k in p.needs)p.needs[k]=88}for(const o of life.sim.s.objects)if(o.baby)o.baby.hunger=o.baby.mood=95})()');
  const pt = await J('life.scene.screen(life.sim.s.people[1].x+.5,life.sim.s.people[1].y+.5,.7)'); await hit(...pt); await sleep(400);
  ok('แตะอีกคนแล้วมีตัวเลือกชวนมีลูก', await J('Boolean(document.querySelector("#tray [data-act=do][data-id=plan_baby]:not([disabled])"))')); await J('document.querySelector("#tray [data-id=plan_baby]")?.scrollIntoView({block:"center"})'); await sleep(200); await audit('ถาดชวนมีลูก'); await shot('ask');
  await press('#tray [data-act=do][data-id=plan_baby]'); await press('[data-v="3"]');
  await b.until('life.sim.s.people.every(p=>p.cur?.action==="cuddle"&&p.cur.phase==="do")', 40000); await press('[data-v="1"]');
  await J('life.scene.home()'); for (let i = 0; i < 4; i++) { await J('(()=>{for(const p of life.sim.s.people)if(p.cur)p.cur.t=2})()'); await sleep(1700); const at = await J('(()=>{const p=life.sim.s.people[0],o=life.sim.obj(p.on?.obj);return o?life.scene.screen(o.x+1,o.y+1,.5):null})()'); ok('นั่งคู่กันบนเตียง มุม ' + (i + 1), Boolean(at)); await shot('bed' + (i + 1)); await press('[data-act=camR]'); }
  await J('life.scene.home()'); await press('[data-v="3"]'); await b.until('life.sim.s.people.some(p=>p.expecting)', 30000); await sleep(400); await press('[data-v="0"]'); await fill(); ok('การ์ดข่าวดี', /ตั้งครรภ์แล้ว/.test(await J('document.querySelector(".milestone-card")?.textContent||""'))); await audit('การ์ดตั้งครรภ์'); await shot('news'); await press('.milestone-card').catch(() => 0);
  await J('(()=>{const s=life.sim,m=s.s.people.find(p=>p.expecting);window.mom=m.id;m.expecting.left=1200;for(const p of s.s.people){s.stop(p);p.queue.length=0}m.x=5;m.y=5;m.dir=0})()'); await sleep(900);
  ok('ใกล้คลอดแต่ไม่มีเปล มีปุ่มซื้อเปล', await J('/ใกล้คลอด/.test(document.querySelector("#hud").textContent)&&Boolean(document.querySelector("[data-act=shopFor][data-k=crib]"))')); await audit('เตือนให้ซื้อเปล'); await shot('belly');
  await J('life.scene.zoom(2.2)'); await sleep(900); await shot('belly-near'); await J('life.sim.s.people.find(p=>p.expecting).expecting.left=2000'); await sleep(500); await shot('belly-mid'); await J('life.sim.s.people.find(p=>p.expecting).expecting.left=1200'); await J('life.scene.home()'); await sleep(500);
  if (await J('mom') !== 0) await press('[data-act=who][data-i="1"]'); await press('[data-act=who][aria-pressed=true]'); await sleep(300); await press('#tray [data-act=profTab][data-id=me]'); await sleep(250); ok('หน้าข้อมูลบอกเวลาที่เหลือ', /ตั้งครรภ์อีก 20 ชม/.test(await J('document.querySelector("#tray .facts").textContent')), await J('document.querySelector("#tray .facts")?.textContent')); await audit('หน้าข้อมูลคนท้อง'); await shot('profile'); await press('#tray [data-act=close]');
  await press('[data-act=shopFor][data-k=crib]'); await sleep(500); ok('กดแล้วเปิดร้านตรงหมวดเปล', await J('Boolean(life.build)&&Boolean(document.querySelector("#tray [data-id=crib]"))')); await audit('ร้านเปล'); await shot('shop'); await press('[data-act=endBuild]'); await sleep(400);
  ok('วางเปล', await J('(()=>{for(let y=0;y<10;y++)for(let x=0;x<11;x++){const r=life.sim.buy("crib",x,y,0);if(r.ok)return true}return false})()')); await sleep(400); ok('มีเปลแล้วป้ายหาย', await J('!document.querySelector("[data-act=shopFor][data-k=crib]")'));
  await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(400); ok('โหลดใหม่แล้วยังตั้งครรภ์', await J('life.sim.s.people.some(p=>p.expecting)'));
  await J('life.sim.s.people.forEach(p=>{if(p.expecting)p.expecting.left=2})'); await fill(); await press('[data-v="1"]'); await b.until('life.sim.s.objects.some(o=>o.baby)', 15000); await sleep(500); await press('[data-v="0"]'); ok('การ์ดคลอด บอกชื่อพ่อแม่', /ลูก(สาว|ชาย)ของ/.test(await J('document.querySelector(".milestone-card")?.textContent||""'))); await audit('การ์ดคลอด'); await shot('born'); await press('.milestone-card').catch(() => 0);
  await J('(()=>{const s=life.sim,o=s.s.objects.find(o=>o.baby);o.baby=null;s.s.bond=5;s.s.people.forEach(p=>{p.gender="m";p.spouse=null});window.cr=o.id})()'); await sleep(400);
  await hit(...await J('(()=>{const o=life.sim.obj(cr);return life.scene.screen(o.x+.5,o.y+.5,.45)})()')); await sleep(400); ok('คู่ชายชายรับเลี้ยงที่เปลได้', await J('/รับเลี้ยงบุตรบุญธรรม/.test(document.querySelector("#tray [data-id=have_baby]:not([disabled])")?.textContent||"")')); await audit('ถาดเปล'); await shot('adopt');
  await press('#tray [data-id=have_baby]'); await press('[data-v="3"]'); await b.until('life.sim.s.objects.some(o=>o.baby)', 40000); await sleep(400); ok('การ์ดรับเลี้ยง', /รับเป็นลูกแล้ว/.test(await J('document.querySelector(".milestone-card")?.textContent||""'))); await audit('การ์ดรับเลี้ยง'); await shot('adopted');
}
async function career({ openTab, b, J, ok, press, hit, audit, shot }) {
  await press('[data-v="0"]');
  await J(`(()=>{const s=life.sim,p=s.person(0);s.s.objects.forEach(o=>{o.broken=false});p.queue.length=0;p.cur=null;p.job={id:'medicine',level:5,xp:-40,from:1,streak:0,top:0,hopAt:0};s.s.day=8;s.s.min=600;p.hopOffer=null})()`);
  await press('[data-act=who][aria-pressed=true]'); await sleep(300); await audit('การ์ดอาชีพ'); await shot('card-low');
  await openTab('#tray .perf'); ok('มีแถบผลงาน เช็กลิสต์ 5 ข้อ และจังหวะงาน 4 แบบ', await J('document.querySelectorAll("#tray .perf .neg").length===1&&document.querySelectorAll("#tray .req").length===5&&document.querySelectorAll("#tray .tones button").length===4'));
  await press('#tray [data-k=hard]'); ok('เปลี่ยนจังหวะงานได้', await J('life.sim.person(0).workTone') === 'hard');
  await press('#tray [data-act=sick]'); ok('โทรลาป่วยได้ และกดซ้ำไม่ได้', await J('life.sim.person(0).sickLeaveDay===8&&document.querySelector("#tray [data-act=sick]").disabled'));
  await J(`(()=>{const p=life.sim.person(0);p.job.level=10;p.job.xp=80;p.hopOffer={id:'politics',level:4}})()`); await sleep(400); await J('document.querySelector("#tray").scrollTop=0'); await audit('ข้อเสนอย้ายสาย'); await shot('card-hop');
  await press('#tray [data-act=hopYes]'); ok('รับข้อเสนอแล้วย้ายสาย', await J('(j=>j.id==="politics"&&j.level===4)(life.sim.person(0).job)')); await sleep(300); await shot('hopped');
  ok('หน้าข้อมูลคนไม่มีปุ่มลัดสมัครงาน', await J('!document.querySelector("#tray [data-act=jobs]")'));
  await press('#tray [data-act=close]'); await sleep(200);
  await J('life.scene.home()'); await sleep(700);
  const mbPt = await J('life.scene.mailbox().screen'); await hit(...mbPt); await sleep(250);
  ok('แตะตู้จดหมายหน้าบ้านเปิดถาดเมนูได้', await J('!document.querySelector("#tray").hidden && Boolean(document.querySelector("#tray [data-act=mailboxJobs]"))'));
  await audit('ถาดตู้จดหมาย'); await shot('mailbox');
  await press('#tray [data-act=mailboxJobs]'); await sleep(200); await audit('สมัครงานจากตู้จดหมาย'); await shot('jobs'); await press('[data-act=shut]');
  await J('(()=>{const s=life.sim;s.person(0).job.from=1;s.s.day=9;s.s.min=s.jobSchedule(s.person(0)).carStart+5;s.person(0).offDay=0})()'); await sleep(400); await audit('รถรับส่งรอ'); await shot('carpool');
  ok('ข้อความไม่บังปุ่มเตือน', await J('document.querySelector("#toast").getBoundingClientRect().top>=document.querySelector(".alert-strip").getBoundingClientRect().bottom'));
  ok('มีป้ายรถรับส่ง', await J('Boolean(document.querySelector("[data-act=goWork]"))'));
  await J('(()=>{const s=life.sim;s.s.visitor=null;s.s.npcs.length=0;for(const p of s.s.people){p.away=true;p.shift=0;p.cur=null;p.queue.length=0}})()'); await sleep(300); await audit('จังหวะงานตอนไปทำงาน'); await shot('away');
  await press('[data-v="1"]'); await b.until('life.pace===16', 8000).catch(() => 0); ok('บ้านว่างแล้วเร่งเวลาเอง แต่ปุ่มความเร็วเดิมไม่เปลี่ยน', await J('life.pace===16&&life.speed===1')); await sleep(300); await audit('ป้ายเร่งเวลา'); await shot('rush');
  await J('life.sim.emit("promoted",{pid:0,level:5,title:"ผู้ช่วย",bonus:500,pay:300,car:"รถเก๋ง",max:false});for(const [t,o] of Object.entries({demoted:{level:1,title:"x"},caught:{amount:-25},workMissed:{penalty:"warn"},sickLeave:{},carpool:{kind:"warn",car:"รถ"},newspaper:{},friendDecay:{name:"ก",count:2},called:{name:"ก"},freelanceCap:{cap:120},hopOffer:{job:"crime",level:4},promoBlocked:{missing:[{kind:"friends",need:2}]}}))life.sim.emit(t,{pid:0,...o})'); await sleep(500);
  ok('ข่าวเรื่องงานขึ้นข้อความครบถ้วน', !(await J('document.querySelector("#toast").textContent')).match(/undefined|NaN|\{/));
}

// สมุดเป้าหมาย: ขั้นตั้งต้น ข้าม ปักหมุด รับรางวัล ซ่อนแถบแล้วเปิดคืน แถบความทรงจำ และป้ายระดับบนแผนที่
async function goals({ b, J, ok, press, audit, shot }) {
  await J('life.sim.s.people.forEach(p=>{for(const k in p.needs)p.needs[k]=90})'); await press('[data-v="0"]'); await sleep(400);
  ok('แถบบนบอกขั้นแรก', await J('document.querySelector(".g-pin b")?.textContent===life.sim.data.goals.onboarding[life.sim.s.goals.first.path].steps[0].title')); await audit('แถบเป้าหมาย'); await shot('bar');
  await press('.g-pin'); await sleep(200); await audit('ตั้งต้นวันแรก'); await shot('first'); ok('มีขั้นตั้งต้น 5 ขั้นและป้ายครอบครัว', await J('document.querySelectorAll(".g-first li").length===5&&Boolean(document.querySelector(".g-family .g-badge"))&&!document.querySelector(".g-list")'));
  await press('[data-act=goalSkip]'); ok('ข้ามได้ หน้าเป้าหมายเปิดทันที', await J('!document.querySelector(".g-first")&&document.querySelectorAll(".g-list li").length===6'));
  for (const c of ['work', 'home', 'folk', 'skill', 'legend']) { await press('[data-act=goalCat][data-id=' + c + ']'); await sleep(120); await audit('เป้าหมาย ' + c); await shot('cat-' + c); }
  await press('[data-act=goalCat][data-id=skill]'); await press('[data-act=goalPin][data-id=skl_any_5]'); await press('[data-act=shut]'); await sleep(400);
  ok('ปักหมุดแล้วแถบบนเปลี่ยน', await J('document.querySelector(".g-pin b").textContent===life.sim.data.goals.goals.find(g=>g.id==="skl_any_5").title')); await audit('แถบที่ปักหมุด');
  await press('.g-pin'); await audit('รายละเอียดเป้าหมาย'); await shot('pin'); await press('[data-act=goalHide]'); await sleep(400);
  ok('ซ่อนแถบได้', await J('!document.querySelector(".g-pin")')); await audit('ซ่อนแถบ');
  await press('[data-act=book]'); await press('[data-act=goalPin][data-id=skl_any_5]'); await press('[data-act=shut]'); await sleep(400); ok('ปักหมุดใหม่แล้วแถบกลับมา', await J('Boolean(document.querySelector(".g-pin"))'));
  await J('life.sim.person(0).skills.cook=5;life.sim.person(0).skills.wit=10;life.sim.goalDirty=true'); await b.until('Boolean(document.querySelector(".g-pin.is-ready")&&document.querySelector("#dock .g-dot"))', 5000); ok('ทำครบแล้วแถบบอกให้รับ และมีจุดที่สมุด', true); await audit('มีรางวัลรอ'); await shot('ready');
  const m = await J('life.sim.s.money'); await press('.g-pin'); await sleep(200); ok('แตะแถบแล้วได้รางวัลทันที', await J('life.sim.s.money') === m + 250 && await J('life.sim.s.goals.claimed.skl_any_5>0'));
  await press('[data-act=book]'); await sleep(200); await audit('รางวัลรอในสมุด'); await shot('claim'); await press('[data-act=goalClaim]'); await sleep(200); ok('รับในสมุดได้และบอกผล', await J('Boolean(document.querySelector(".g-got"))') && await J('life.sim.s.money') === m + 1050); await audit('รับแล้ว'); await shot('claimed');
  await press('[data-act=bookTab][data-id=memories]'); await sleep(150); await audit('ความทรงจำ'); await shot('memories'); await press('[data-act=bookTab][data-id=goals]'); await press('[data-act=shut]');
  await J('life.sim.emit("goalsRetro",{n:5});life.sim.emit("tierUp",{tier:2,name:"บ้านกระดาษตั้งหลัก"});life.sim.s.goals.tier=6'); await sleep(700); await audit('ข้อความเลื่อนระดับ'); await shot('tier');
  await press('[data-act=build]'); await sleep(400); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]"); await press('[data-act=map]'); await sleep(300); ok('แผนที่มีป้ายระดับครอบครัว', await J('document.querySelector("dialog .g-badge")?.getAttribute("aria-label").includes("ตำนานเมืองกระดาษ")')); await audit('แผนที่กับระดับ'); await shot('map'); await press('[data-act=shut]'); await press('[data-act=endBuild]'); await sleep(300);
  const d = await J('JSON.stringify([life.sim.s.goals.claimed,life.sim.s.goals.done])'); await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300);
  ok('โหลดใหม่แล้วเป้าหมายไม่หายและไม่จ่ายซ้ำ', await J('JSON.stringify([life.sim.s.goals.claimed,life.sim.s.goals.done])') === d && await J('life.sim.s.goals.tier') === 6);
}
// แขกและเพื่อนบ้าน: ขบวนต้อนรับ คนเดินผ่าน แขกหลายคนพร้อมกัน คำลา และการนอนค้าง
async function guests({ b, J, ok, press, hit, audit, shot }) {
  await press('[data-v="0"]'); const calm = () => J('(()=>{const s=life.sim;for(const p of s.s.people){for(const k in p.needs)p.needs[k]=88;p.auto=false;p.queue.length=0}s.s.npcs.length=0})()');
  const run = (cond, max = 200) => J(`(()=>{const s=life.sim;for(let i=0;i<${max}*4;i++){if(${cond})return true;s.step?s.step(.25):s.advance(.25);}return Boolean(${cond})})()`);
  await calm(); await J('life.sim.s.min=599'); ok('ขบวนต้อนรับมาถึงหน้าประตู', await run('s.s.guests.some(g=>g.ready)')); await sleep(900); await audit('ขบวนต้อนรับ'); await shot('wagon');
  ok('มีปุ่มเชิญเข้าบ้าน', await J('Boolean(document.querySelector("[data-act=greetGuest][data-k=welcome_in]"))')); await press('[data-act=greetGuest]');
  ok('เดินไปรับแล้วทั้งกลุ่มเข้าบ้าน', await run('s.s.guests.length>1&&s.s.guests.every(g=>g.mode==="visit")', 60)); await sleep(700); await audit('แขกเข้าบ้าน'); await run('s.s.min>720', 200); await sleep(900); await shot('party');
  ok('แขกมีความต้องการของตัวเอง แต่ไม่ขึ้นแถบให้เห็น', await J('life.sim.s.guests.every(g=>g.needs.hunger>0)'));
  const id = await J("(g=>{g.cur=null;g.on=null;g.x=5;g.y=5;return g.id})(life.sim.s.guests[0])"), spot = () => J(`(()=>{const g=life.sim.person(${JSON.stringify(id)});return life.scene.screen(g.x+.5,g.y+.5,.5)})()`); await J('life.scene.home()'); await sleep(900); await hit(...await spot()); await sleep(450);
  ok('แตะแขกแล้วมีเมนูขอให้กลับบ้าน', await J('Boolean(document.querySelector("#tray:not([hidden]) [data-id=ask_leave]"))')); await audit('เมนูแขก'); await shot('menu');
  if (await J('Boolean(document.querySelector("#tray:not([hidden]) [data-id=ask_leave]"))')) await press('#tray [data-id=ask_leave]'); await sleep(300); ok('ขอให้กลับแล้วแขกเดินออก', await J('life.sim.s.guests.some(g=>g.leaving)')); await shot('bye');
  await press('#dock [data-act=neighbors], #hud [data-act=neighbors]'); await sleep(300); await audit('เพื่อนบ้านตอนมีแขก'); await shot('list'); await press('[data-act=shut]');
  await J('(()=>{const s=life.sim;s.s.guests.length=0;s.s.min=620;Math.random=()=>.99})()'); await calm(); ok('มีคนเดินผ่านหน้าบ้าน', await J('(async()=>{const G=await import("./src/logic/guests.js");return Boolean(G.startWalk(life.sim,"mek"))||life.sim.s.guests.length>0})()'));
  await run('s.s.guests[0]?.x>2||s.s.guests[0]?.x<0', 4); await sleep(700); await audit('คนเดินผ่าน'); await shot('walkby');
  await press('[data-act=greetGuest][data-k=greet]'); ok('วิ่งออกไปทักได้', await run('s.s.guests[0]?.met', 40)); await run('!s.s.guests[0]?.cur?.mate&&s.s.people.every(p=>!p.cur)', 20); await sleep(700); await audit('ทักแล้ว'); await shot('met');
  ok('ทักแล้วปุ่มเปลี่ยนเป็นชวนเข้าบ้าน', await J('Boolean(document.querySelector("[data-act=greetGuest][data-k=invite_in]"))')); await press('[data-act=greetGuest]'); ok('ชวนเข้าบ้านแล้วเป็นแขก', await J('life.sim.s.guests[0]?.mode==="visit"'));
  for (const c of ['{kind:"great",reason:null}', '{kind:"storm",reason:"rude"}', ...['hunger', 'toilet', 'energy', 'dirty', 'dull', 'rude', 'late', 'alone'].flatMap(r => ['bad', 'ok'].map(k => `{kind:"${k}",reason:"${r}"}`))]) {
    await J(`document.querySelector("#toast").textContent="";life.sim.emit("guestBye",{id:life.sim.s.guests[0].id,vid:"mek",name:"เอลิออต",score:0,why:"late",...${c}})`); await b.until(`/เอลิออต: /.test(document.querySelector("#toast").textContent)`, 2000).catch(() => 0); const t = await J(`document.querySelector("#toast").textContent`); if (!/เอลิออต: \S/.test(t) || /undefined|NaN|\{/.test(t)) ok('คำลา ' + c, false, t);
  }
  for (const x of ['"guestHint",{id:"v1",name:"เอลิออต",need:"hunger"}', '"guestHint",{id:"v1",name:"เอลิออต",need:"bladder"}', '"guestStay",{id:"v1",name:"เอลิออต"}', '"wagon",{kind:"left",n:2,name:"เอลิออต",meals:2}', '"mealCall",{id:1,n:2}']) await J(`life.sim.emit(${x})`); await sleep(300);
  ok('ข้อความเรื่องแขกครบถ้วน', !(await J('document.querySelector("#toast").textContent')).match(/undefined|NaN|\{/)); await audit('ข้อความแขก');
  await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300); ok('โหลดใหม่แล้วไม่มีแขกค้างในเซฟ', await J('life.sim.s.guests.length===0'));
}
// เพื่อนบ้านเป็นคน: โทรหา แวะมาเอง ทะเลาะกัน จำเรื่องเก่า และเล่นกันเอง
async function street({ b, J, ok, press, audit, shot }) {
  await press('[data-v="0"]'); await J('(()=>{const s=life.sim;s.s.life.wagon="done";s.s.nextVisitDay=99;Object.assign(s.s.life,{day:99,dropDay:99,callDay:99,calls:[],drop:null});s.s.guests.length=0;s.s.min=660;Math.random=()=>.99})()');
  const calm = () => J('(()=>{const s=life.sim;for(const p of [...s.s.people,...s.s.guests])for(const k in p.needs)p.needs[k]=88;for(const p of s.s.people){p.auto=false;p.job=null}s.s.npcs.length=0;s.askedAt=1e9})()');
  const run = (cond, max = 200) => J(`(()=>{const s=life.sim;for(let i=0;i<${max}*4;i++){if(${cond})return true;s.advance(.25);}return Boolean(${cond})})()`), bond = v => J(`life.sim.neighborBond("${v}")`);
  const toastIs = async (re, what) => { await b.until(`${re}.test(document.querySelector("#toast").textContent)`, 5000).catch(() => 0); const t = await J('document.querySelector("#toast").textContent'); ok(what, new RegExp(re.slice(1, -1)).test(t) && !/undefined|NaN|\{/.test(t), t); };
  await calm(); await J('Object.assign(life.sim.s.neighbors.mek,{bond:70,lastContactDay:0});life.sim.s.life.calls=[{vid:"mek",kind:"miss",at:0}]');
  await J('(async()=>{const G=await import("./src/logic/guests.js");life.sim.s.life.calls[0].at=G.now(life.sim.s)})()'); ok('โทรศัพท์ดัง', await run('s.ring', 5)); await sleep(700); await audit('มีสายเข้า'); await shot('ring');
  await press('[data-act=answerCall]'); await toastIs('/เอลิออต/', 'รับสายแล้วมีข้อความ'); ok('รับสายแล้วสนิทขึ้น 4', await bond('mek') === 74); await sleep(300); ok('ปุ่มรับสายหายไป', !await J('Boolean(document.querySelector("[data-act=answerCall]"))'));
  const drop = () => J('(async()=>{const S=await import("./src/logic/street.js");life.sim.s.guests.length=0;return Boolean(S.startDrop(life.sim,"mek"))})()');
  ok('เพื่อนสนิทแวะมา', await drop()); ok('ยืนรอหน้าประตู', await run('s.s.guests[0]?.ready', 60)); await run('false', 1); await sleep(700); await audit('เพื่อนแวะมาหา'); await shot('drop');
  await J('life.sim.s.guests=life.sim.s.guests.filter(g=>g.mode==="drop"),life.sim.ring={vid:"nina",name:"นีน่า",kind:"miss",left:30}'); await sleep(700); ok('เห็นเรื่องเดียวพร้อมปุ่ม +1', await J('document.querySelectorAll(".alert-pill").length===1&&document.querySelector(".nt-more")?.textContent==="+1"')); await press('.nt-more'); await sleep(300); ok('สองเรื่องพร้อมกันเห็นครบ', await J('[...document.querySelectorAll(".alert-pill")].length===2&&Boolean(document.querySelector(".alert-strip.is-open"))&&[...document.querySelectorAll(".alert-pill")].every(e=>{const r=e.getBoundingClientRect(),q=document.querySelector(".alert-strip").getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=q.bottom+1})')); await audit('สองเรื่องพร้อมกัน'); await shot('two'); await J('life.sim.ring=null'); await sleep(400);
  const b0 = await bond('mek'); await press('.alert-pill [data-k=ask_leave]'); await sleep(400); ok('บอกไม่สะดวก ลดนิดเดียว', await bond('mek') === b0 - 2 && await J('life.sim.s.guests[0]?.leaving===true')); await toastIs('/เอลิออต/', 'มีข้อความตอนไม่สะดวก');
  await drop(); await run('s.s.guests[0]?.ready', 60); await sleep(600); await press('.alert-pill [data-k=invite_in]'); ok('เชิญเข้าบ้านได้เลย', await J('life.sim.s.guests[0]?.mode==="visit"'));
  await J(`(async()=>{const s=life.sim,S=await import("./src/logic/street.js");s.s.guests.length=0;for(const v of ["pim","khao","nina"]){s.s.neighbors[v].bond=50;s.inviteVisitor(v)}const g=s.s.guests;g.forEach((q,i)=>{q.cur=null;q.fade=1;q.score=0;q.x=[4,6,5][i];q.y=[5,5,7][i]});window.rowOk=S.startRow(s,g[0],g[1])})()`);
  await calm(); ok('คู่ปรับทะเลาะกัน', await J('window.rowOk') && await run('s.s.guests[0].cur?.phase==="do"', 20)); await sleep(700); await audit('แขกทะเลาะกัน'); await shot('row'); await press('.alert-pill.is-row [data-k=calm]'); await sleep(500); await audit('กำลังไปห้าม');
  ok('ห้ามทัพสำเร็จ', await run('!s.s.guests.some(g=>g.row)', 45) && await J('life.sim.s.guests.some(g=>g.marks.calm)')); await sleep(500); ok('ปุ่มทะเลาะหายไป', !await J('Boolean(document.querySelector(".alert-pill.is-row"))'));
  await J(`(async()=>{const s=life.sim,S=await import("./src/logic/street.js");s.s.guests.length=0;for(const v of ["mali","nina"]){s.s.neighbors[v].bond=50;s.inviteVisitor(v)}const g=s.s.guests;g.forEach((q,i)=>{q.cur=null;q.fade=1;q.x=[4,6][i];q.y=5});S.startDuo(s,g[0],g[1],"joke",15)})()`); await calm(); await run('s.s.guests[0].cur?.phase==="do"&&s.s.guests[0].cur.t>2', 20); await sleep(700); await audit('แขกเล่นกันเอง'); await shot('duo');
  await J('(()=>{const s=life.sim,n=s.s.neighbors,d=s.s.day;s.s.guests.length=0;s.s.money=500;n.pim.tags=[{tag:"slapped_or_fought",until:d+4}];n.mek.tags=[{tag:"great_visit",until:d+3}];n.khao.tags=[{tag:"bad_host",until:d+2}];n.fah.tags=[{tag:"caught_cheating",until:d+5}]})()');
  await press('#dock [data-act=neighbors], #hud [data-act=neighbors]'); await sleep(300); await audit('เพื่อนบ้านจำเรื่องเก่า'); await J('document.querySelector("[data-act=sorry]")?.scrollIntoView({block:"center"})'); await sleep(200); await shot('memory'); await press('[data-act=sorry][data-id=pim]'); await sleep(300); ok('ส่งขนมขอโทษแล้วหายโกรธ', await J('!life.sim.s.neighbors.pim.tags.some(t=>t.tag==="slapped_or_fought")&&life.sim.s.money===420&&!document.querySelector("[data-act=sorry]")')); await press('[data-act=shut]');
  await J('life.sim.inviteVisitor("mek")'); const g = '"' + await J('life.sim.s.guests[0].id') + '"', bad = [];
  for (const [t, e] of [['callMissed', '{vid:"mek",name:"เอลิออต"}'], ...['miss', 'promo', 'wedding', 'baby', 'home'].map((k, i) => ['callDone', `{pid:0,vid:"mek",name:"เอลิออต",kind:"${k}",cash:${i % 2 ? 90 : 0},food:${i === 2 ? 2 : 0}}`]), ['dropGone', '{name:"เอลิออต"}'], ['rideHome', `{id:${g},pid:0,vid:"mek",name:"เอลิออต",kid:false}`], ['rideHome', `{id:${g},pid:0,vid:"boon",name:"ลูคัส",kid:true}`], ['studyPal', '{pid:0,name:"ลูคัส"}'], ['cheer', `{id:${g},mateId:${g},name:"คลาร่า",mate:"นีน่า"}`], ['row', `{id:${g},mateId:${g},name:"โคลอี้",mate:"อีธาน"}`], ['rowEnd', '{calm:true,name:"โคลอี้",mate:"อีธาน"}'], ['rowEnd', '{calm:false,name:"โคลอี้",mate:"อีธาน"}'], ...['guestComfort', 'guestDishes', 'guestYuck', 'guestKick', 'guestGlare', 'guestRefuse', 'jokeFlop'].map(k => [k, `{id:${g},pid:0,vid:"mek",name:"เอลิออต"}`]), ['giftGiven', `{id:${g},vid:"mek",name:"เอลิออต"}`], ['forgiven', '{vid:"mek",name:"เอลิออต"}'], ['partnerJealous', `{id:${g},vid:"sorn",name:"มาร์โค",target:"โซอี้"}`], ['goodNews', '{name:"เอลิออต",to:"โซอี้"}'], ['gossip', '{vid:"mek",name:"เอลิออต",n:2,bond:5}']]) { await J(`life.sim.emit("${t}",${e})`); await sleep(90); const x = await J('document.body.innerText'); if (/undefined|NaN|\{\w+\}/.test(x)) bad.push(t); }
  ok('ข้อความเพื่อนบ้านครบถ้วน', !bad.length, bad.join()); await audit('ข้อความเพื่อนบ้าน');
  await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300); ok('โหลดใหม่แล้วความทรงจำยังอยู่', await J('life.sim.s.neighbors.fah.tags[0]?.tag==="caught_cheating"&&life.sim.s.guests.length===0&&!life.sim.ring'));
}
// v0.8.18: ป้ายเตือนพับได้ ตัวเลขเงินเด้ง การ์ดข่าวใหญ่ ถังขยะกับโคมไฟ เอฟเฟกต์กระดาษ สีหน้าและของในมือ
async function paper({ b, J, ok, press, cam, audit, shot }) {
  await press('[data-v="0"]'); await J('(()=>{const s=life.sim;s.s.nextVisitDay=99;Object.assign(s.s.life,{wagon:"done",day:99,dropDay:99,callDay:99,calls:[],drop:null});s.s.guests.length=0;s.s.npcs.length=0;for(const p of s.s.people){p.auto=false;p.job=null;p.queue.length=0;s.stop(p);for(const k in p.needs)p.needs[k]=88}})()');
  // เงินเด้งต้องอยู่รอดแม้แถบบนวาดใหม่
  await J('life.sim.s.money+=120'); await sleep(300); const d0 = await J('document.querySelector(".cash-delta")?.textContent||""');
  await J('life.sim.s.min+=2'); await sleep(320); const d1 = await J('document.querySelector(".cash-delta")?.textContent||""');
  ok('ตัวเลขเงินเข้าไม่หายตอนนาฬิกาเดิน', d0.startsWith('+120') && d1 === d0, JSON.stringify([d0, d1]));
  ok('ตัวเลขเงินลอยใต้ช่องเงิน ไม่บังยอดเงิน', await J('(()=>{const q=x=>document.querySelector(x).getBoundingClientRect(),d=q(".cash-delta"),t=q(".tag.cash"),m=q(".tag.cash b"),r=document.createRange();r.selectNodeContents(document.querySelector(".tag.cash b"));return d.top>=r.getBoundingClientRect().bottom-7&&d.left>=t.left-.5&&d.right<=t.right+.5})()'));
  await shot('cash');
  ok('ตัวเลขเงินไม่ทับชื่อเป้าหมายและปุ่มเวลา และไม่มีกล่องทึบ', await J('(()=>{const e=document.querySelector(".cash-delta"),d=e.getBoundingClientRect();return getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)"&&[...document.querySelectorAll(".g-pin,.speed button")].every(x=>{const r=x.getBoundingClientRect();return d.bottom<=r.top+.5||d.right<=r.left||d.left>=r.right})})()'));
  ok('ปุ่มมีคำเว้นขอบและไม่ชนไอคอน', await J('[...document.querySelectorAll("#hud .sq.lbl,.stack .sq.lbl")].every(e=>{const q=document.createRange();q.selectNodeContents(e.querySelector("span:not(.g-sr)"));const t=q.getBoundingClientRect(),r=e.getBoundingClientRect(),i=e.querySelector("svg").getBoundingClientRect();return t.left-r.left>=5&&r.right-t.right>=5&&t.top>=i.bottom-.5})'), await J('JSON.stringify([...document.querySelectorAll("#hud .sq.lbl,.stack .sq.lbl")].map(e=>{const q=document.createRange();q.selectNodeContents(e.querySelector("span:not(.g-sr)"));const t=q.getBoundingClientRect(),r=e.getBoundingClientRect(),i=e.querySelector("svg").getBoundingClientRect();return [e.dataset.act,t.left-r.left,r.right-t.right,t.top-i.bottom]}))'));
  ok('ตัวเลขเงินไม่ล้นจอ', await J('(r=>!r||r.left>=0&&r.right<=innerWidth)(document.querySelector(".cash-delta")?.getBoundingClientRect())'));
  await J('life.sim.s.money-=75'); await sleep(300); ok('เงินออกเป็นลบ', (await J('document.querySelector(".cash-delta")?.textContent||""')).startsWith('-75')); await sleep(1700); ok('ตัวเลขเงินหายเอง', !await J('Boolean(document.querySelector(".cash-delta"))'));
  // ป้ายเตือนหลายเรื่อง
  await J('(()=>{const s=life.sim;s.ring={vid:"nina",name:"นีน่า",kind:"miss",left:9999};for(const type of ["cop","ghost","catcher","clown"])0;s.s.bills={...s.s.bills,amount:320,late:1};const o=s.s.objects.find(o=>o.type==="stove"||o.type==="fridge");o.fire=true})()'); await sleep(500);
  await J('(()=>{const s=life.sim;s.spawnNpc("ghost")})()'); await sleep(500);
  const pills = () => J('document.querySelectorAll("#hud .alert-pill").length'), hh = () => J('document.querySelector("#hud").offsetHeight');
  ok('เตือนหลายเรื่องพับเหลือเรื่องด่วนสุดเรื่องเดียว', await pills() === 1 && await J('Boolean(document.querySelector("[data-act=toggleAlerts]"))'), String(await pills())); const h0 = await hh(); await audit('ป้ายเตือนพับ'); await shot('alerts-shut');
  await press('[data-act=toggleAlerts]'); await sleep(300); ok('แตะแล้วกางครบและเห็นทุกป้ายจริง', await pills() >= 4 && await hh() > h0 + 60 && await J('(e=>e.scrollHeight<=e.clientHeight+1)(document.querySelector(".alert-strip"))'), String(await pills())); await audit('ป้ายเตือนกาง'); await shot('alerts-open');
  await press('[data-act=toggleAlerts]'); await sleep(300); ok('แตะอีกทีพับกลับ', await pills() === 1 && await hh() === h0);
  ok('ไฟไหม้มีประกายกระดาษ', await J('(async()=>{for(let i=0;i<20;i++){if(life.scene.stats().ambient>0)return true;await new Promise(r=>setTimeout(r,150))}return false})()'));
  await J('(()=>{const s=life.sim;s.ring=null;s.s.npcs.length=0;s.s.bills.amount=0;s.s.bills.late=0;for(const o of s.s.objects)o.fire=false})()'); await sleep(500);
  // การ์ดข่าวใหญ่กับข้อความข่าว
  await J('life.showMilestone({iconId:"baby",title:"ต้อนรับน้องพลอย!",body:"สมาชิกตัวน้อยมาถึงบ้านกระดาษแล้ว ดูแล 3 วันน้องจะโตเป็นวัยเด็ก",tag:"สมาชิกใหม่"});life.sim.person(0).needs.hunger=10'); await sleep(700);
  ok('การ์ดฉลองขึ้นเดี่ยว ไม่มีข้อความซ้อน', await J('(()=>{const m=document.querySelector(".milestone-card")?.getBoundingClientRect(),t=document.querySelector("#toast div")?.getBoundingClientRect(),h=document.querySelector("#hud").getBoundingClientRect();return Boolean(m&&(!t||t.top>=m.bottom)&&m.top>=h.bottom)})()')); await audit('การ์ดข่าวใหญ่'); await shot('milestone');
  await press('.milestone-card'); await sleep(200); ok('แตะการ์ดแล้วปิด', await J('document.querySelector("#milestone").hidden')); await J('life.sim.person(0).needs.hunger=88');
  // ถังขยะกับโคมไฟครบ 4 มุม กลางวันและกลางคืน
  const wrong = [], pr = () => J('JSON.stringify(life.scene.streetProps())');
  for (const [min, tag] of [[660, 'day'], [1290, 'night']]) { await J('life.sim.s.min=' + min); await sleep(900); for (let i = 0; i < 4; i++) { if (await pr() !== '{"trash":true,"lamps":2}') wrong.push(tag + i + await pr()); await cam(); await shot('street-' + tag + i); await press('[data-act=camR]').catch(() => 0); await J('life.scene.settled()'); } }
  ok('ถังขยะและโคมไฟครบทุกมุม', !wrong.length, wrong.join());
  // สีหน้าและของในมือ
  await J('(()=>{const s=life.sim,[a,c]=s.s.people;s.s.min=660;for(const k in a.needs)a.needs[k]=99;for(const k in c.needs)c.needs[k]=22;[[a,"read",4.6],[c,"cook",6]].forEach(([p,action,x])=>{const o=s.s.objects.find(o=>s.actionsFor?.(o,p)?.some?.(q=>(q.id||q)===action));p.x=x;p.y=6;p.queue.length=0;p.cur={action,phase:"do",t:0,left:500,total:500,tid:900+p.id,auto:false,obj:o?.id}})})()');
  await sleep(900); await J('life.scene.home()'); for (let i = 0; i < 3; i++) await J('life.scene.zoom(1.35)').catch(() => 0); await sleep(700); await shot('faces');
  ok('หน่วยความจำภาพไม่เกิน 90 MB', await J('life.scene.stats().bytes') < 90 * 1048576, String(await J('life.scene.stats().bytes')));
}
// คนรับจ้าง หน่วยฉุกเฉิน เจ้าหน้าที่ยึดของ ยมทูต ผี และตัวตลก
async function callers({ b, J, ok, press, hit, at, audit, shot }) {
  await press('[data-v="0"]'); await J('(()=>{const s=life.sim;s.s.life.wagon="done";s.s.nextVisitDay=99;Object.assign(s.s.life,{day:99,dropDay:99,callDay:99,calls:[],drop:null});s.s.guests.length=0;s.s.burglarDay=s.s.ghostDay=s.s.prankDay=s.s.maidDay=99;s.s.min=660;s.s.money=2000;Math.random=()=>.99})()');
  const calm = (v = 88) => J('(()=>{const s=life.sim;for(const p of s.s.people){for(const k in p.needs)p.needs[k]=' + v + ';p.auto=false;p.job=null}s.askedAt=1e9})()');
  const run = (cond, max = 200) => J('(()=>{const s=life.sim,N=r=>s.s.npcs.find(n=>n.role===r);for(let i=0;i<' + max * 4 + ';i++){if(' + cond + ')return true;s.advance(.25);}return Boolean(' + cond + ')})()');
  const N = r => 'life.sim.s.npcs.find(n=>n.role==="' + r + '")', none = async () => { await J('life.sim.s.npcs.length=0'); await sleep(300); };
  const strip = () => J('[...document.querySelectorAll(".alert-pill")].map(e=>e.textContent).join("|")'), fits = async w => ok(w + ' อยู่ในจอ', await J('[...document.querySelectorAll(".alert-pill")].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&e.scrollWidth<=e.clientWidth+1})'));
  await calm(); await press('#dock [data-act=neighbors], #hud [data-act=neighbors]'); await sleep(300); await press('[data-act=services]'); await sleep(300); await audit('บริการ'); await shot('services');
  await J('document.querySelector("[data-act=callPolice]").scrollIntoView({block:"center"})'); await sleep(200); await shot('services2'); await press('[data-act=callPolice]'); await sleep(400); ok('โทรเล่นแล้วตำรวจมา', await J('Boolean(' + N('police') + '?.scold)')); await press('[data-act=shut]').catch(() => 0);
  const m = await J('life.sim.s.money'); ok('โทรเล่นถูกปรับ', await run('!N("police")', 90) && await J('life.sim.s.money') <= m - 100); await none();
  await J('(()=>{const o=life.sim.s.objects.find(o=>o.type==="stove");o.broken=true;life.sim.callRepairman()})()'); ok('ช่างลงมือซ่อม', await run('N("repairman")?.cur?.phase==="do"', 60)); ok('คนในบ้านไม่แย่งช่างซ่อม', !await J('life.sim.s.people.some(p=>p.cur?.action==="repair")')); await sleep(600); await shot('repair');
  const p = await J('(()=>{const n=' + N('repairman') + ';return [n.x,n.y]})()'); await hit(...await at(p[0], p[1])); await sleep(400); const chat = await J('Boolean(document.querySelector("[data-id=chat_staff]"))'); ok('แตะช่างแล้วมีปุ่มคุย', chat); await audit('คุยกับช่าง'); await shot('chat'); if (chat) { await press('[data-id=chat_staff]'); ok('คุยกับช่างได้', await run('s.s.staff.repairman.bond>10', 60)); } await press('[data-act=close]').catch(() => 0); await none();
  await J('(()=>{const s=life.sim;s.s.objects.find(o=>o.type.startsWith("bed")).messy=true;let i=0;for(const k of ["pee","water","ash","leaf","news"])s.s.stains.push({x:3+i++,y:6,kind:k});s.s.objects.find(o=>o.type==="sofa").burnt=true})()'); await sleep(600); await shot('stains'); await J('life.sim.s.stains.length=0');
  await J('(()=>{const s=life.sim;s.s.cozyMode=true;s.s.bills={amount:300,daysLeft:0,late:true};s.s.money=20;s.s.min=600})()'); ok('คนยึดของมา', await run('N("repo")?.cur?.act==="suck"||N("repo")?.cur?.phase==="do"', 90)); await sleep(700); await audit('ยึดของ'); await fits('แถบยึดของ'); await shot('repo'); ok('แต่งบ้านถูกล็อก', await J('Boolean(life.sim.repoLock)'));
  const c0 = await J('life.sim.s.objects.length'); await run('s.s.objects.length<' + c0, 40); await sleep(250); await shot('suck'); ok('หนี้หมดแล้วกลับ', await run('!N("repo")', 120) && await J('!life.sim.s.bills&&!life.sim.repoLock')); await none();
  await J('(()=>{const s=life.sim;s.s.money=2000;s.s.min=120;s.spawnBurglar()})()'); await run('N("burglar")?.cur?.phase==="do"', 30); await sleep(600); ok('ปุ่มเรียกตำรวจขึ้น', /ตำรวจ/.test(await strip())); await audit('ขโมย'); await fits('แถบขโมย'); await shot('burglar'); await press('.alert-pill [data-act=callPolice]');
  ok('ตำรวจตะลุมบอน', await run('N("burglar")?.cur?.phase==="fight"||N("police")?.cur?.act==="fight"', 90), await J('JSON.stringify(life.sim.s.npcs.map(n=>[n.role,n.cur?.phase,n.cur?.act]))')); await sleep(500); await shot('fight'); await run('!s.s.npcs.length', 120); await none();
  await J('(()=>{const s=life.sim;s.s.min=700;s.s.cozyMode=false;for(const p of s.s.people)for(const k in p.needs)p.needs[k]=88;s.triggerCrisis(s.s.people[1],"fire")})()'); await run('N("grim")?.cur?.phase==="do"', 60); await sleep(700); ok('นับถอยหลังยมทูต', /ยมทูต.*วิ/.test(await strip()), await strip()); await audit('ยมทูต'); await fits('แถบยมทูต'); await shot('grim');
  await J('life.sim.rand=()=>0'); await press('[data-act=pleadGrim]'); await sleep(500); ok('ขอร้องสำเร็จ', await J('!life.sim.s.people[1].inCrisis')); await J('delete life.sim.rand;life.sim.s.cozyMode=true'); await run('!N("grim")', 60); await none(); await calm();
  await J('(()=>{const s=life.sim;s.s.min=5;const t={id:s.s.nextId++,type:"tombstone",x:1,y:8,rot:0,memorialName:"ปู่",memorialCause:"drown"};s.s.objects.push(t);for(const [ty,x] of [["painting_clown",7],["hourglass",8]])s.s.objects.push({id:s.s.nextId++,type:ty,x,y:8,rot:0});s.rebuild();s.spawnGhost()})()'); await run('N("ghost")?.fade>=1', 20); await sleep(900); await audit('ผี'); await shot('ghost'); await none();
  await J('life.sim.s.min=800'); await calm(8); await J('life.sim.spawnClown()'); await run('N("clown")?.cur?.phase==="do"', 40); await calm(60); await sleep(600); await audit('ตัวตลก'); await fits('แถบตัวตลก'); await shot('clown'); await press('[data-act=dismissClown]'); await sleep(500); await fits('แถบคนจับ'); ok('คนจับตัวตลกมา', await run('Boolean(N("catcher"))', 5)); await run('!s.s.npcs.length', 120); await none();
  await calm(); await J('life.sim.emit("forgiven",{vid:"mek",name:"เอลิออต"})'); await b.until('document.querySelector("#toast").textContent.includes("เอลิออต")', 6000); await J('(()=>{const o=life.sim.s.objects.find(o=>o.type==="stove");o.fire=true;o.fireMin=0;life.sim.rebuild()})()'); await sleep(600); await J('life.sim.emit("newspaper",{})'); await sleep(300); ok('ข่าวทั่วไปหลบเมื่อไฟไหม้', !/เอลิออต|หนังสือพิมพ์/.test(await J('document.querySelector("#toast").textContent')), await J('document.querySelector("#toast").textContent')); await fits('แถบไฟไหม้'); await press('.alert-pill [data-act=callFire]'); await run('N("firefighter")?.cur?.phase==="do"', 40); await sleep(500); await audit('ดับเพลิง'); await shot('fire'); ok('ดับไฟหมด', await run('!s.s.objects.some(o=>o.fire)', 120)); await run('!s.s.npcs.length', 90); await sleep(500);
  const t = await J('document.querySelector("#toast").textContent'); ok('ข้อความครบถ้วน', !/undefined|NaN|\{/.test(t), t); await audit('จบเหตุฉุกเฉิน');
}
// ระหว่างแต่งบ้าน: ได้เงินจากขั้นตั้งต้น แล้วกดย้อนกลับ เงินรางวัลต้องไม่หาย
async function goalBuild({ J, ok, press, hit, at, audit, shot }) {
  await press('[data-act=build]'); await sleep(500); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  await press('[data-act=bMode][data-k=build]'); await sleep(200); const m = await J('life.sim.s.money'), walls = () => J('life.sim.s.lot.walls.length'), w = await walls(); await hit(...await at(4.5, 6.5)); await sleep(300); await hit(...await at(7.5, 3.5)); await sleep(300); ok('ยังไม่จ่ายเงินก่อนยืนยัน', await J('life.sim.s.money') === m && await walls() === w); await press('[data-act=planOk]'); await sleep(200); ok('สร้างห้องได้', await walls() > w);
  await J('life.sim.s.goals.first.step=3;life.sim.s.goals.n.jobs=1'); await sleep(700); ok('ทำขั้นตั้งต้นสำเร็จได้ระหว่างแต่งบ้าน', await J('life.sim.s.goals.first.step') === 4); await audit('แต่งบ้านตอนมีเป้าหมาย'); await shot('build');
  await press('[data-act=bUndo]'); await sleep(300); ok('ย้อนกลับแล้วเงินรางวัลไม่หาย', await walls() === w && await J('life.sim.s.money') === m + 150, String(await J('life.sim.s.money') - m));
  await J('life.sim.s.goals.first.step=0'); await press('[data-act=endBuild]'); await sleep(400);
  ok('บ้านไม่มีเตียง ตู้เย็น ชักโครก เตือนก่อนเวลาเดิน', await J('Boolean(life.build)&&/เตียง ตู้เย็น ชักโครก/.test(document.querySelector("dialog[open]")?.textContent)')); await audit('เตือนของจำเป็น'); await shot('basics');
  await press('dialog[open] .main'); await sleep(200); ok('แต่งต่อได้', await J('Boolean(life.build)&&!document.querySelector("dialog").open')); await press('[data-act=endBuild]'); await sleep(400); ok('เตือนครั้งเดียว ไม่ตามจี้', await J('!life.build&&!document.querySelector("dialog").open'));
}

// ของรางวัลเป้าหมาย สรุปตำนาน 100 วัน ตู้เสื้อผ้า 4 โหมด กระจก คู่มือย่อ เลขเวอร์ชัน และจุดแก้ UI
async function polish({ openTab, b, J, ok, press, audit, shot }) {
  await press('[data-v="0"]');
  await J('(()=>{const s=life.sim;for(const p of s.s.people)for(const k in p.needs)p.needs[k]=90;s.s.goals.first.skipped=true;s.s.goals.done.car_max_tier=1;s.s.goals.claimed.car_max_tier=1;s.s.goals.done.car_freelance=1;s.s.goals.claimed.car_freelance=1;s.s.goals.done.hom_pool_ready=1;s.s.goals.claimed.hom_pool_ready=1;s.s.goals.done.soc_party_hit=1;s.s.goals.claimed.soc_party_hit=1;s.s.goals.done.chs_day_100=1;s.s.goals.claimed.chs_day_100=1;s.s.goals.tier=5})()');
  // 1. คิวไอคอน 5 ช่องไม่ล้นขอบจอ
  await J('(()=>{const s=life.sim,p=s.person(0);p.queue.length=0;s.stop(p);for(let i=0;i<20&&p.queue.length<4;i++)s.floorTap(0,2+i%5,6+i%3);s.begin(p,p.queue.shift())})()');
  await sleep(400);
  ok('คิวไอคอนกะทัดรัด 5 ช่องพอดีจอ', await J('[...document.querySelectorAll(".queue button")].every(e=>{const r=e.getBoundingClientRect();return r.width>=43.5&&r.height>=43.5&&r.right<=innerWidth+1})'));
  await audit('คิวไอคอน5ช่อง'); await shot('queue');
  // 2. หน้าตั้งค่ามีเลขเวอร์ชัน ปุ่มสำรองเซฟ และคู่มือย่อ
  await press('[data-act=settings]'); await sleep(200);
  await openTab('[data-act=exportSave]'); ok('หน้าตั้งค่าแสดงเวอร์ชันและปุ่มเซฟ', await J('document.querySelector("dialog").textContent.includes("'+VER+'")&&Boolean(document.querySelector("[data-act=exportSave]"))&&Boolean(document.querySelector("[data-act=importSave]"))'));
  await audit('ตั้งค่าใหม่'); await shot('settings');
  await press('[data-act=quickGuide]'); await sleep(200); await audit('คู่มือย่อ'); await shot('guide');
  await press('[data-act=shut]');
  // 3. แผนที่ย่านออร์แกนิก 12 แปลงหลากขนาด เลื่อนซ้าย-ขวาได้ หมุดไม่ทับกัน ไม่ล้นขอบ มีป้ายขนาดแปลง และปุ่มย้ายออกมีขอบแดง
  await press('[data-act=build]'); await sleep(400); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  await press('[data-act=map]'); await sleep(250);
  ok('แผนที่ย่านมีครบ 12 แปลง เลื่อนซ้าย-ขวาได้ และหมุดไม่ทับกัน', await J(`(()=>{
    const wrap=document.querySelector('.nmap-wrap'),map=document.querySelector('.nmap');
    if(!wrap||!map||wrap.scrollWidth<=wrap.clientWidth) return false;
    const mr=map.getBoundingClientRect(), pins=[...map.querySelectorAll('.map-pin')];
    if(pins.length!==12) return false;
    const rs=pins.map(p=>p.getBoundingClientRect());
    for(const r of rs) if(r.width<44||r.height<44||r.left<mr.left-1||r.right>mr.right+1||r.top<mr.top-1||r.bottom>mr.bottom+1) return false;
    for(let i=0;i<rs.length;i++) for(let j=i+1;j<rs.length;j++){
      const a=rs[i],b=rs[j];
      if(!(a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top)) return false;
    }
    return true;
  })()`));
  ok('การ์ดรายละเอียดแสดงป้ายขนาดแปลงและไม่มีคำว่าบ้านว่างพร้อมขายบนบ้านเรา', await J('Boolean(document.querySelector(".lot-size-chip"))&&!/บ้านว่างพร้อมขาย/.test(document.querySelector(".lot-detail")?.textContent||"")'));
  ok('ปุ่มย้ายออกใช้คำใหม่และมีขอบแดง', await J('document.querySelector(".foot .danger")?.textContent.includes("ย้ายออก / ขายบ้านทั้งหมด")'));
  await audit('แผนที่ย่านออร์แกนิก12แปลง'); await shot('map');
  await press('[data-act=mPickLot][data-id=lot_mega]'); await sleep(200); await shot('map-east');
  await press('[data-act=mPickLot][data-id=lot_nook]'); await sleep(200); await shot('map-west');
  // ย้ายข้ามขนาด: แปลงจิ๋ว 9x9 -> ทาวน์โฮมสวนลึก 9x12 -> คฤหาสน์/วิลล่า 13x11 -> แปลงใหญ่ 14x12
  await J('life.sim.s.money=40000');
  await press('[data-act=moveLot][data-id=lot_nook]'); await sleep(700);
  ok('ย้ายมาแปลงจิ๋ว 9x9 และสร้างฉากสำเร็จ', await J('life.sim.s.lotId==="lot_nook"&&life.sim.lotSpec().cols===9&&life.sim.lotSpec().rows===9&&life.scene.stats().bytes<90e6'));
  await shot('lot-9x9');
  await press('[data-act=map]'); await sleep(200); await press('[data-act=mPickLot][data-id=lot_lane]'); await sleep(150);
  await press('[data-act=moveLot][data-id=lot_lane]'); await sleep(700);
  ok('ย้ายมาทาวน์โฮมสวนลึก 9x12 สำเร็จ', await J('life.sim.s.lotId==="lot_lane"&&life.sim.lotSpec().cols===9&&life.sim.lotSpec().rows===12&&life.scene.stats().bytes<90e6'));
  await shot('lot-9x12');
  await press('[data-act=map]'); await sleep(200); await press('[data-act=mPickLot][data-id=lot_villa]'); await sleep(150);
  await press('[data-act=moveLot][data-id=lot_villa]'); await sleep(700);
  ok('ย้ายมาวิลล่า 13x11 สำเร็จ', await J('life.sim.s.lotId==="lot_villa"&&life.sim.lotSpec().cols===13&&life.sim.lotSpec().rows===11&&life.scene.stats().bytes<90e6'));
  await shot('lot-13x11');
  await press('[data-act=map]'); await sleep(200); await press('[data-act=mPickLot][data-id=lot_mega]'); await sleep(150);
  await press('[data-act=moveLot][data-id=lot_mega]'); await sleep(700);
  ok('ย้ายมาแปลงใหญ่ 14x12 และคุมแรมภาพต่ำกว่า 90MB', await J('life.sim.s.lotId==="lot_mega"&&life.sim.lotSpec().cols===14&&life.sim.lotSpec().rows===12&&life.scene.stats().bytes<90e6'));
  await shot('lot-14x12');
  // กลับไปบ้านเริ่มต้นเพื่อเทสต์ของรางวัลและตู้เสื้อผ้าต่อ
  await press('[data-act=map]'); await sleep(200); await press('[data-act=mPickLot][data-id=lot_starter]'); await sleep(150);
  await press('[data-act=moveLot][data-id=lot_starter]'); await sleep(700);
  await press('[data-act=bMode][data-k=buy]'); await sleep(200);
  // 4. หมวดของรางวัลวางฟรีได้จริง
  await press('[data-act=group][data-id=rewards]'); await sleep(300); await audit('หมวดของรางวัล'); await shot('rewards');
  const m0 = await J('life.sim.s.money');
  await press('.shelf [data-id=career_trophy_case]'); await sleep(250); await press('[data-act=place]'); await sleep(350);
  ok('วางของรางวัลชิ้นแรกฟรี', await J('life.sim.s.money') === m0 && await J('life.sim.s.objects.some(o=>o.type==="career_trophy_case")'));
  await press('[data-act=endBuild]'); await sleep(300);
  // 5. ตู้เสื้อผ้า 4 โหมด + ปุ่มเลื่อนซ้าย-ขวา + ลองสวมก่อนจ่าย + ทรงผม 24 แบบ + ลุคแนะนำ + ชุดว่ายน้ำ 6 แบบ
  await press('[data-act=who][aria-pressed=true]'); await sleep(200); await press('[data-act=wardrobe]'); await sleep(250);
  ok('ตู้เสื้อผ้ามีครบ 4 โหมดและไม่มีปุ่มลูกศรซ้ำ', await J('document.querySelectorAll("[data-act=wSlot]").length===4&&document.querySelectorAll("[data-act=wStep]").length===0'));
  ok('เห็นแถบสีพร้อมปุ่มเลื่อนในหน้าเดียว', await J('Boolean(document.querySelector(".fashion-wheel")&&document.querySelector(".swatch-strip"))'));
  const swipe = async () => { const [x, y] = await J('(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector(".stage-pic canvas").getBoundingClientRect())'); await b.touch('touchStart', [[x + 40, y]]); await b.touch('touchMove', [[x - 20, y]]); await b.touch('touchMove', [[x - 45, y]]); await b.touch('touchEnd', []); };
  const mTry0 = await J('life.sim.s.money'), now0 = await J('document.querySelector(".fashion-now b")?.textContent');
  await swipe(); await sleep(150);
  ok('ปัดที่รูปเปลี่ยนแบบทันทีโดยไม่หักเงิน', await J('document.querySelector(".fashion-now b")?.textContent') !== now0 && await J('life.sim.s.money') === mTry0);
  await audit('ตู้เสื้อผ้าเสื้อผ้าใหม่'); await shot('wardrobe-tops');
  await press('[data-act=wExpand]'); await sleep(150);
  ok('ปุ่มดูทั้งหมดกางตารางครบ 24 แบบได้', await J('Boolean(document.querySelector(".fashion-grid"))&&document.querySelectorAll("[data-act=wPick][data-k=top]").length===24'));
  await audit('ตู้เสื้อผ้ากางทั้งหมด'); await shot('wardrobe-expand');
  await press('[data-act=wExpand]'); await sleep(120);
  await press('[data-act=wTab][data-id=hair]'); await sleep(200);
  ok('ทรงผมมีครบ 24 แบบ', await J('document.querySelectorAll("[data-act=wPick][data-k=hair]").length===24'));
  await swipe(); await sleep(150);
  await audit('ตู้เสื้อผ้าทรงผม24แบบ'); await shot('wardrobe-hair');
  await press('[data-act=wCat][data-id=tied]'); await sleep(150); await shot('wardrobe-tied');
  ok('กรองหมวดทรงผมรวบ/เปียได้', await J('document.querySelectorAll("[data-act=wPick][data-k=hair]").length===7'));
  await press('[data-act=wTab][data-id=combos]'); await sleep(250);
  ok('แท็บลุคแนะนำมีครบ 12 ลุค', await J('document.querySelectorAll("[data-act=wCombo]").length===12'));
  await audit('ตู้เสื้อผ้าลุคแนะนำ'); await shot('wardrobe-combos');
  await press('[data-act=wSlot][data-id=swim]'); await sleep(200);
  ok('ชุดว่ายน้ำมีครบ 6 แบบ ไม่มีปุ่มลูกศรซ้ำ', await J('document.querySelectorAll("[data-act=wSwimStyle]").length===6&&document.querySelectorAll("[data-act=wSwimStep]").length===0'));
  await audit('ตู้เสื้อผ้าชุดว่ายน้ำ'); await shot('swim');
  await press('[data-act=wSwimStyle][data-v="1"]'); await press('[data-act=wSave]'); await sleep(250);
  ok('ใส่ชุดว่ายน้ำลายพิเศษได้', await J('life.sim.person(0).outfitSlot==="swim"&&life.sim.person(0).look.partySwim===true'));
  // 6. วันที่ 100 ไม่มีหน้าจบเด้งขึ้นมา เรื่องเล่าของบ้านเปิดเองจากสมุด
  await J('life.sim.s.day=100;life.sim.s.goals.n.income=68450;life.sim.goalDirty=true'); await sleep(900);
  ok('ถึงวันที่ 100 เล่นต่อได้เลย ไม่มีหน้าเด้ง', await J('!document.querySelector("dialog").open'));
  await press('[data-act=book]'); await press('[data-act=bookTab][data-id=memories]'); await press('[data-act=openLegacy]');
  await b.until('Boolean(document.querySelector(".g-legacy"))', 4000);
  await audit('เรื่องเล่าของบ้าน'); await shot('legacy');
  await press('[data-act=shut]');
}

// ความดัง 3 ระดับ แยกเอฟเฟกต์กับเพลง ใช้ชุดเดียวกันทั้งหน้าแรกและในเกม
const LV = (k, v) => `dialog [data-act=level][data-k=${k}][data-v=${v}]`, PRESSED = '[...document.querySelectorAll("dialog [data-act=level][aria-pressed=true]")].map(e=>e.dataset.k+":"+e.dataset.v).join()';
async function volume({ J, ok, press }) {
  const miss = [];
  for (const k of ['sfx', 'music']) for (const v of ['off', 'soft', 'normal']) {
    const other = k === 'sfx' ? 'music' : 'sfx', was = await J(`life.audio.getLevel("${other}")`); await press(LV(k, v));
    if (!await J(`life.audio.getLevel("${k}")==="${v}"&&life.audio.getLevel("${other}")==="${was}"`) || !(await J(PRESSED)).split(',').includes(`${k}:${v}`)) miss.push(`${k}:${v}`);
  }
  ok('ตั้งความดัง ปิด เบา ปกติ ได้ทั้งเอฟเฟกต์และเพลง โดยไม่กระทบกัน', !miss.length, miss.join());
}
// เหตุการณ์ในเกมต้องส่งเสียงของตัวเอง ฟังจากคิวเสียงที่หน้าเว็บส่งออกจริง
async function sounds({ J, ok, press, hit }) {
  await press('[data-v="0"]'); await J('window.heardSfx=[];addEventListener("papercut:sfx",e=>heardSfx.push(e.detail.sound))');
  const want = { jobQuit: [{ pid: 0, title: 'ทดสอบ' }, 'job_quit'], billPaid: [{ amount: 1 }, 'bill_paid'], poolEscaped: [{ pid: 0, name: 'เอวา' }, 'water_splash'], discoToggled: [{}, 'act_music'], partyThrown: [{ count: 0 }, 'party_pop'],
    clownArrive: [{}, 'clown_honk'], clownAnnoy: [{ pid: 0, name: 'เอวา' }, 'clown_honk'], clownSob: [{ name: 'เอวา' }, 'clown_sob'], ghostArrive: [{ name: 'ผี' }, 'ghost_whisper'], ghostScare: [{ pid: 0, name: 'เอวา', ghostName: 'ผี' }, 'ghost_boo'],
    married: [{ pid: 0, name: 'เจมส์' }, 'wedding_chime'], fireStarted: [{ id: -1, item: 'เตา', hasAlarm: true }, 'fire_crackle,alarm_pulse'], 'fireStarted ': [{ id: -1, item: 'เตา', hasAlarm: false }, 'fire_crackle,need_warn'],
    done: [{ pid: 0, action: 'cook' }, 'act_kitchen'], 'done ': [{ pid: 0, action: 'shower' }, 'act_water'], 'done  ': [{ pid: 0, action: 'paint' }, 'act_craft'], 'done   ': [{ pid: 0, action: 'read' }, 'paper_tick'] };
  const miss = [];
  for (const [type, [data, cue]] of Object.entries(want)) {
    await sleep(700); await J(`heardSfx.length=0;life.sim.events.push(${JSON.stringify({ type: type.trim(), ...data })})`); await sleep(450);
    const got = await J('heardSfx.join()'); if (!cue.split(',').every(c => got.split(',').includes(c))) miss.push(`${type}=${got || 'เงียบ'}`);
  }
  ok('เหตุการณ์และกิจกรรมมีเสียงของตัวเอง', !miss.length, miss.join(' | '));
  await sleep(300); await J('heardSfx.length=0'); await hit(...await J('life.scene.mailbox().screen')); await sleep(250);
  ok('แตะตู้จดหมายได้ยินฝาตู้', await J('heardSfx.includes("mailbox_latch")'), await J('heardSfx.join()')); await press('#tray [data-act=close]'); await press('[data-v="1"]');
}

// หน้าแรก เซฟ 4 ช่อง ตั้งค่า นำเข้า ลบ เซฟไม่ได้ สองแท็บ และย้ายเซฟเดิม
// The online save, with a stand-in server inside the page: the real one is never called.
const FAKE_CLOUD = `(() => { const real = window.fetch, KEY = '__srv', get = () => JSON.parse(localStorage.getItem(KEY) || '{"n":0,"calls":0}'), put = s => localStorage.setItem(KEY, JSON.stringify(s));
  window.fetch = async (url, o = {}) => { const u = new URL(url, location.href); if (!/supabase/.test(u.host)) return real(url, o);
    const s = get(), b = o.body ? JSON.parse(o.body) : null, r = (status, x) => new Response(status === 204 ? null : JSON.stringify(x), { status }); s.calls++; s.n++; put(s);
    if (/signup|token/.test(u.pathname)) { if (/token/.test(u.pathname) && b.password === 'wrongpass') return r(400, { error_code: 'invalid_credentials' }); return r(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: b.email || 'player@example.com' } }); }
    if (/logout/.test(u.pathname)) return r(204); if (!/game_id=eq.life-time/.test(u.search) && b?.game_id !== 'life-time') return r(400, {});
    if (o.method === 'GET') return r(200, s.row ? [s.row] : []); if (o.method === 'DELETE') { delete s.row; put(s); return r(204); }
    if (o.method === 'POST' && s.row) return r(409, {}); if (o.method === 'PATCH' && u.searchParams.get('updated_at') !== 'eq.' + s.row?.updated_at) return r(200, []);
    s.row = { ...s.row, ...b, updated_at: '2026-12-30T05:00:00.' + String(s.n).padStart(6, '0') + '+00:00' }; put(s); return r(200, [{ updated_at: s.row.updated_at }]); }; })()`;
// iPhone inside PlayDeck: the save is wiped with the app, so the game must warn, store online, and bring the family back.
async function wiped({ b, J, ok, press, audit, shot, movein }) {
  await b.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_CLOUD });
  const load = async () => { await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await sleep(900); }, phase = p => b.until(`life.cloud.get().phase==='${p}'&&!life.cloud.get().busy`, 4000);
  const btn = () => J('document.querySelector("#title [data-act=cloud]").textContent'), warned = 'Boolean(document.querySelector("dialog[open] .foot [data-act=cloud]"))', sign = async act => { await J("(()=>{clEmail.value='player@example.com';clPass.value='goodpass1'})()"); await press(`[data-act=${act}]`); };
  await load(); ok('หน้าแรกว่างมีทางดึงเซฟกลับ', /ดึงเซฟออนไลน์กลับ/.test(await btn())); await audit('หน้าแรกว่าง'); await shot('title');
  await movein(); await sleep(1500); ok('ยังไม่เตือนตอนเพิ่งเริ่ม', !await J(warned));
  const night = d => J(`(()=>{life.sim.s.min=1439;for(const p of life.sim.s.people)for(const k in p.needs)p.needs[k]=90})()`).then(() => b.until(`life.sim.s.day===${d}`, 15000));
  await night(2); await b.until(warned, 15000); await audit('เตือนกันเซฟหาย'); await shot('warn'); await press('.foot [data-act=shut]');
  await night(3); await sleep(2500); ok('วันเดียวกันไม่เตือนซ้ำ', !await J(warned));
  await press('[data-act=settings]'); await press('[data-act=setTab][data-id=save]'); await audit('แท็บเซฟ'); await shot('settings'); await press('dialog [data-act=cloud]'); await audit('ฟอร์ม'); await shot('form');
  await sign('cloudSignUp'); await phase('synced'); await press('[data-act=cloudBack]'); await press('.foot [data-act=goHome]'); await sleep(300); ok('มีเซฟแล้วปุ่มกลับเป็นปกติ', /เซฟออนไลน์ เปิดอยู่/.test(await btn()), await btn());
  await J('(()=>{const s=localStorage.__srv;localStorage.clear();localStorage.__srv=s})()'); await load(); ok('เครื่องโดนล้างแล้วหน้าแรกว่าง', /ดึงเซฟออนไลน์กลับ/.test(await btn()));
  await press('#title [data-act=cloud]'); await sign('cloudSignIn'); await phase('conflict'); await shot('found'); await press('[data-act=cloudTake]'); await sleep(500);
  ok('ดึงครอบครัวกลับมาได้ครบ', await J('(x=>x.length===1&&x[0].data.day===3&&x[0].data.people.length===2)(life.slots.list().filter(x=>x.state==="ok"))')); await shot('back');
}
async function cloudSave({ b, J, ok, press, audit, shot, movein }) {
  const load = async () => { await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await sleep(900); };
  const srv = x => J(`(s=>${x})(JSON.parse(localStorage.getItem('__srv')||'{"calls":0}'))`), T = () => J('document.querySelector("dialog").textContent');
  const fill = (e, p) => J(`(()=>{clEmail.value='${e}';clPass.value='${p}'})()`), phase = p => b.until(`life.cloud.get().phase==='${p}'&&!life.cloud.get().busy`, 4000);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_CLOUD }); await load();
  await audit('หน้าแรกมีปุ่มเซฟออนไลน์'); await shot('title'); ok('ยังไม่ล็อกอิน ไม่มีข้อมูลออกจากเครื่อง', await srv('s.calls') === 0);
  await press('#title [data-act=cloud]'); await audit('ฟอร์มเข้าสู่ระบบ'); ok('ปุ่มหลักสีเขียว', await J('getComputedStyle(document.querySelector("[data-act=cloudSignIn]")).backgroundColor==="rgb(46, 111, 98)"')); await shot('form');
  await fill('abc', '123456'); await press('[data-act=cloudSignIn]'); await sleep(200); ok('อีเมลผิดรูปแบบบอกในหน้าเดิม', /รูปแบบอีเมล/.test(await T()) && await J('clEmail.value') === 'abc');
  await fill('player@example.com', 'wrongpass'); await press('[data-act=cloudSignIn]'); await sleep(400); ok('รหัสผิดบอกให้รู้', /ไม่ถูกต้อง/.test(await T())); await audit('รหัสผิด'); await shot('wrong');
  await press('.foot [data-act=shut]'); await movein();
  await press('[data-act=settings]'); await press('[data-act=setTab][data-id=save]'); await audit('แท็บเซฟ'); await shot('settings'); await press('dialog [data-act=cloud]');
  await fill('player@example.com', 'goodpass1'); await press('[data-act=cloudSignUp]'); await phase('synced'); await sleep(200); await audit('เซฟตรงกัน'); await shot('synced');
  ok('ครอบครัวขึ้นออนไลน์แล้ว', await srv("s.row.save_code.startsWith('LIFEV1.')")); ok('ไม่เก็บรหัสผ่าน', await J("!Object.entries(localStorage).join().includes('goodpass1')"));
  await press('[data-act=cloudBack]'); ok('กลับมาแท็บเซฟ', await J('Boolean(document.querySelector("dialog [data-act=exportSave]"))')); await press('.foot [data-act=shut]');
  await J('(()=>{life.sim.s.min=1439})()'); await b.until('life.sim.s.day===2', 15000); await sleep(300);
  ok('ยังเล่นต่อได้ระหว่างใช้ออนไลน์', await J('life.slot===0&&life.cloud.get().phase==="synced"'));
  // a new, empty device
  const keep = await J('JSON.stringify({auth:localStorage.bothklon_auth_v1,srv:localStorage.__srv})');
  await press('[data-act=settings]'); await press('.foot [data-act=goHome]'); await sleep(300);
  await J(`(()=>{const k=${keep};localStorage.clear();localStorage.bothklon_auth_v1=k.auth;localStorage.__srv=k.srv})()`); await load(); await phase('conflict');
  ok('เครื่องใหม่เจอเซฟออนไลน์', /เจอเซฟ/.test(await J('document.querySelector("#title [data-act=cloud]").textContent'))); await audit('หน้าแรกเจอเซฟออนไลน์'); await shot('title-found');
  await press('#title [data-act=cloud]'); await audit('เครื่องว่าง'); await shot('found'); await press('[data-act=cloudTake]'); await sleep(500);
  ok('ครอบครัวย้ายมาเครื่องนี้', await J('life.slots.list().filter(x=>x.state==="ok").length===1') && /ใช้เซฟออนไลน์แล้ว/.test(await T())); await audit('หลังรับเซฟ'); await shot('taken');
  // both sides have something
  await press('[data-act=playSlot][data-slot="0"]'); await b.until('life.slot===0', 5000); await sleep(1200); await J("(()=>{localStorage.removeItem('papercut:life-time:cloud');life.sim.s.money=99;life.save()})()"); await press('[data-act=settings]'); await press('.foot [data-act=goHome]'); await sleep(300); await load(); await phase('conflict');
  await press('#title [data-act=cloud]'); await audit('เลือกเซฟ'); await shot('choose'); await press('[data-act=cloudTake]'); await audit('ยืนยันแทนเครื่อง'); await shot('confirm-take'); await press('[data-act=cloudNo]');
  await press('[data-act=cloudKeep]'); await audit('ยืนยันแทนออนไลน์'); await press('[data-act=cloudKeepYes]'); await phase('synced'); ok('เซฟในเครื่องขึ้นไปแทน', await srv('s.row.cash') === 99);
  await press('[data-act=cloudDelete]'); await audit('ยืนยันลบ'); ok('ปุ่มยืนยันลบสีแดง', await J('getComputedStyle(document.querySelector("[data-act=cloudDeleteYes]")).backgroundColor==="rgb(184, 59, 59)"')); await shot('delete'); await press('[data-act=cloudDeleteYes]'); await phase('empty'); ok('ลบออนไลน์แล้วบ้านในเครื่องยังอยู่', await srv('!s.row') && await J('life.slots.list()[0].state==="ok"'));
  await press('[data-act=cloudSignOut]'); await phase('signed_out'); ok('ออกจากระบบแล้วกลับมาเป็นฟอร์ม', await J('Boolean(window.clEmail)&&!localStorage.bothklon_auth_v1'));
}
async function families({ openTab, b, J, ok, press, audit, shot, movein }) {
  const SET = '#title [data-act=settings]', key = i => `papercut:life-time:slot${i}`, raw = i => J(`localStorage.getItem('${key(i)}')`), text = () => J('document.querySelector("dialog").textContent');
  const load = async () => { await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await sleep(300); };
  ok('หน้าแรกครั้งแรกไม่มีคนตัวอย่าง ไม่มีกรอบโฟกัส', await J('life.sim.s.people.length===0&&document.activeElement===document.body&&!document.querySelector("dialog").open&&document.querySelector("#title").textContent.includes("เริ่มจากคนแรกของบ้าน")'));
  ok('หน้าแรกมีเลขเวอร์ชัน', await J('document.querySelector(".ttl-meta").textContent.includes("v'+VER+'")')); await audit('หน้าแรกครั้งแรก'); await sleep(600); await shot('title-new');
  await press(SET); await audit('ตั้งค่าหน้าแรก'); await shot('title-settings');
  ok('ตั้งค่าหน้าแรกมี 4 เรื่อง (ภาพ ลดการเคลื่อนไหว เสียงเอฟเฟกต์ เพลงประกอบ) ไม่มี FPS และโหมดเกม', await J('document.querySelectorAll("dialog .set-row").length===4&&!/FPS|โหมด|Stop/i.test(document.querySelector("dialog").textContent)'));
  await press('[data-act=quality][data-k=smooth]'); ok('เลือกความคมของภาพได้', await J('life.scene.quality.mode==="smooth"&&document.querySelector("[data-act=quality][data-k=smooth]").ariaPressed==="true"'));
  await volume({ b, J, ok, press }); await audit('ตั้งค่าความดัง'); await shot('title-volume');
  await press(LV('sfx', 'soft')); await press(LV('music', 'off')); await load();
  ok('เปิดเกมใหม่แล้วจำระดับเสียงไว้', await J('life.audio.getLevel("sfx")==="soft"&&life.audio.getLevel("music")==="off"')); await press(SET);
  ok('ปุ่มระดับเสียงตรงกับค่าที่จำไว้', await J(PRESSED) === 'sfx:soft,music:off'); await press(LV('sfx', 'normal')); await press(LV('music', 'normal')); await press('[data-act=shut]');
  ok('หน้าแรกเลือกแทร็ก home', await J('life.music.wantedTrack()==="home"'));
  await press('[data-act=quickGuide]'); await audit('คู่มือจากหน้าแรก'); await press('.foot [data-act=shut]'); ok('ปิดคู่มือแล้วอยู่หน้าแรก', await J('!document.querySelector("dialog").open&&!document.querySelector("#title").hidden'));
  await press('[data-act=new]'); await press('[data-act=cAdd]'); await press('.foot [data-act=cBack]'); await press('[data-act=shut]'); await press('[data-act=new]'); ok('ปิดหน้าสร้างแล้วเปิดใหม่ คนที่สร้างไว้ยังอยู่', await J('document.querySelectorAll(".fam-card").length===1'));
  await press('[data-act=cDel]'); await press('[data-act=shut]');
  await movein(); ok('ครอบครัวแรกลงช่อง 1', await J('life.slot===0') && Boolean(await raw(1)));
  if (await J('!matchMedia("(prefers-reduced-motion: reduce)").matches')) {
    ok('เวลาปกติเปิดจังหวะหุ่นกระดาษ', await J('life.scene.stopMotion===true'));
    await press('[data-v="3"]'); ok('เร่งเวลา 3x ปล่อยภาพลื่นอัตโนมัติ', await J('life.scene.stopMotion===false'));
    await press('[data-v="8"]'); ok('เร่งเวลา 8x ปล่อยภาพลื่นอัตโนมัติ', await J('life.scene.stopMotion===false'));
    await press('[data-v="1"]'); ok('กลับมา 1x คืนจังหวะหุ่นกระดาษ', await J('life.scene.stopMotion===true'));
    await press('[data-act=settings]'); await press('[data-act=calm]'); ok('เปิดลดการเคลื่อนไหวแล้วปิดจังหวะภาพกระตุก', await J('life.scene.stopMotion===false'));
    await press('[data-act=calm]'); await press('[data-act=shut]'); ok('ปิดลดการเคลื่อนไหวแล้วคืนจังหวะเดิม', await J('life.scene.stopMotion===true'));
  } else {
    ok('เครื่องตั้งลดการเคลื่อนไหวไว้แล้ว ปิดจังหวะภาพกระตุกให้อัตโนมัติ', await J('life.scene.stopMotion===false'));
  }
  await J('life.sim.s.money=1111;life.sim.s.day=12;life.sim.s.memories.week=8'); await press('[data-act=settings]'); ok('ตั้งค่าในเกมไม่มีคำว่า FPS และไม่มีสวิตช์หุ่นกระดาษ', !/FPS|Stop-Motion/i.test(await text()) && await J('!document.querySelector("[data-act=stopMotion]")')); await audit('ตั้งค่าในเกม'); await openTab('.mode-cards'); ok('ตัวเลือกที่เปิดอยู่มองเห็นชัด และแถบล่างบังเส้นขอบปุ่มที่เลื่อนผ่าน', await J('getComputedStyle(document.querySelector(".mode-cards [aria-pressed=true]")).backgroundColor!==getComputedStyle(document.querySelector(".mode-cards [aria-pressed=false]")).backgroundColor&&/เลือกอยู่/.test(document.querySelector(".mode-cards [aria-pressed=true]").textContent)&&getComputedStyle(document.querySelector("dialog .foot")).zIndex>2'));
  await press('[data-act=goHome]'); await sleep(900); ok('กลับหน้าแรกเห็นครอบครัวล่าสุด', await J('/วันที่ 12/.test(document.querySelector("#title").textContent)&&document.querySelectorAll(".ttl-cast canvas").length===2&&document.querySelector("#dock").hidden&&document.querySelector("#cam").hidden&&!document.querySelector("#toast").children.length')); await audit('หน้าแรกมีครอบครัว'); await shot('title');
  const one = await raw(1);
  await press('[data-act=families]'); await audit('ครอบครัวของฉัน 1/4'); await movein(); ok('ครอบครัวที่สองลงช่อง 2 ไม่ทับช่องแรก', await J('life.slot===1') && await raw(1) === one);
  await J('life.sim.s.money=2222'); await press('[data-act=settings]'); await press('[data-act=families]'); await audit('ครอบครัวของฉัน 2/4'); await shot('families');
  await press('[data-act=playSlot][data-slot="0"]'); await b.until('!document.querySelector("dialog").open', 4000); const had = JSON.parse(one).data.money; ok('สลับไปบ้านแรกได้เงินของบ้านแรก', had >= 1111 && had !== 2222 && await J(`life.slot===0&&life.sim.s.day===12&&life.sim.s.money===${had}`), JSON.stringify(await J('[life.slot,life.sim.s.day,life.sim.s.money]')));
  ok('บ้านที่สองถูกบันทึกก่อนสลับ', JSON.parse(await raw(2)).data.money === 2222);
  await load(); ok('เปิดเกมใหม่เจอบ้านล่าสุด และจำความคมของภาพ', await J('/วันที่ 12/.test(document.querySelector("#title").textContent)&&life.scene.quality.mode==="smooth"')); await press('[data-act=resume]'); await sleep(300);
  // นำเข้าลงช่องว่างเท่านั้น
  const file = body => J(`(()=>{const d=new DataTransfer();d.items.add(new File([${body}],'s.json',{type:'application/json'}));const e=document.querySelector('#saveFile');e.files=d.files;e.dispatchEvent(new Event('change'))})()`);
  await file('"nope"'); await sleep(200); ok('ไฟล์ผิดบอกเหตุผล', (await text()).includes('นำเข้าเซฟไม่ได้')); await audit('นำเข้าไม่ได้'); await press('[data-act=shut]');
  await file(`localStorage.getItem('${key(2)}')`); await sleep(200); await audit('ยืนยันนำเข้า'); await press('[data-act=importYes]'); await sleep(200); ok('นำเข้าลงช่อง 3 ไม่แตะบ้านที่เล่นอยู่', await J('life.slot===0&&life.sim.s.day===12') && JSON.parse(await raw(3)).data.money === 2222); await audit('หลังนำเข้า');
  await J('life.slots.save(3,life.slots.load(2))&&0'); await press('[data-act=shut]'); await press('[data-act=settings]'); await press('[data-act=importSave]'); await audit('ช่องเต็ม'); await shot('families-full'); ok('เต็มแล้วไม่มีปุ่มสร้างเพิ่ม และบอกให้เลือกลบ', await J('!document.querySelector("dialog [data-act=new]")') && (await text()).includes('ลบหนึ่งครอบครัวก่อน'));
  await press('[data-act=slotMenu][data-slot="1"]'); await audit('จัดการครอบครัว'); await shot('slot-menu'); await press('[data-act=wipe]'); await audit('ยืนยันลบ'); await shot('slot-delete'); ok('ยืนยันลบบอกชื่อและจำนวนวัน', /ลบครอบครัว.+จริงไหม/.test(await text()) && /1 วัน/.test(await text()));
  await press('[data-act=wipeYes]'); await sleep(150); ok('ลบเฉพาะช่องที่เลือก เกมยังเล่นอยู่', !await raw(2) && Boolean(await raw(1)) && Boolean(await raw(3)) && await J('life.slot===0')); await press('[data-act=shut]');
  // เซฟไม่ได้ต้องเตือน และไม่ปล่อยให้ออกเงียบๆ
  await J('window.keepSet=Storage.prototype.setItem,Storage.prototype.setItem=()=>{throw new Error("full")},life.save()'); await sleep(400); ok('บันทึกไม่ได้มีแถบเตือน', await J('Boolean(document.querySelector("#hud [data-act=saveHelp]"))')); await audit('เตือนบันทึกไม่ได้'); await shot('save-fail');
  await press('[data-act=saveHelp]'); await audit('วิธีเก็บเซฟ'); await press('[data-act=shut]'); await press('[data-act=settings]'); await press('[data-act=goHome]'); await audit('ยังบันทึกไม่ได้'); ok('ออกตอนบันทึกไม่ได้ต้องถามก่อน', await J('life.slot===0&&Boolean(document.querySelector("[data-act=leaveYes]"))'));
  await J('Storage.prototype.setItem=window.keepSet,0'); await press('.foot [data-act=shut]'); await J('life.save()'); await sleep(400); ok('บันทึกได้แล้วแถบเตือนหายไป', await J('!document.querySelector("#hud [data-act=saveHelp]")'));
  // อีกแท็บเปิดบ้านเดียวกัน
  await J('life.slots.claim(0)&&0'); ok('อีกแท็บเปิดบ้านนี้ แท็บนี้หยุดบันทึก', await J('life.save()') === false); await sleep(400); await audit('เปิดอยู่อีกหน้าต่าง'); ok('พากลับหน้าแรก', await J('life.slot===-1&&!document.querySelector("#title").hidden')); await press('.foot [data-act=shut]');
  // ลบบ้านที่กำลังเล่น
  await press('[data-act=resume]'); await sleep(300); await press('[data-act=settings]'); await press('[data-act=wipe]'); await press('[data-act=wipeYes]'); await sleep(300); ok('ลบบ้านที่กำลังเล่นแล้วกลับหน้าแรก', await J('life.slot===-1&&!document.querySelector("#title").hidden') && !await raw(1)); await press('[data-act=shut]');
  // บ้านเต็ม 4 คน นามสกุลยาว
  await J(`(()=>{const d=JSON.parse(localStorage.getItem('${key(3)}'));for(let i=2;i<4;i++)d.data.people.push({...structuredClone(d.data.people[0]),id:'x'+i,name:'คน'+i});d.data.familyName='วงศ์สุวรรณรุ่งเรืองกิจ';localStorage.setItem('${key(1)}',JSON.stringify(d))})()`);
  await load(); await press('[data-act=families]'); await press('[data-act=playSlot][data-slot="0"]'); await sleep(300); await press('[data-act=settings]'); await press('[data-act=goHome]'); await sleep(900); await audit('หน้าแรกบ้านเต็ม'); await shot('title-four');
  ok('หน้าแรกเห็นครบ 4 คน ไม่หลุดจอ', await J('(e=>e.length===4&&e.every(c=>{const r=c.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}))([...document.querySelectorAll(".ttl-cast canvas")])'));
  await press('[data-act=families]'); await audit('นามสกุลยาว'); await shot('families-long'); await press('[data-act=shut]');
  // เซฟเสียไม่ถูกมองว่าว่าง และเซฟเดิมย้ายเข้าช่องว่างโดยต้นฉบับอยู่ครบ
  await J(`(()=>{const old=localStorage.getItem('${key(3)}');localStorage.clear();localStorage.setItem('papercut:life-time',old);localStorage.setItem('${key(2)}','{bad')})()`); const old = await J('localStorage.getItem("papercut:life-time")');
  await load(); ok('เซฟเดิมย้ายเข้าช่อง 1 ต้นฉบับอยู่ครบ', await raw(1) === old && await J('localStorage.getItem("papercut:life-time")') === old && await J('Boolean(document.querySelector("[data-act=resume]"))'));
  await press('[data-act=families]'); await audit('มีเซฟเสีย'); await shot('families-bad'); ok('เซฟเสียไม่ถูกทับ', await J('document.querySelectorAll(".sv-card.is-bad").length===1&&document.querySelectorAll(".sv-empty").length===2')); await press('[data-act=shut]');
  await press('[data-act=resume]'); await sleep(300); await J('life.save()'); ok('เล่นต่อจากเซฟเดิมแล้วต้นฉบับไม่เปลี่ยน', await J('localStorage.getItem("papercut:life-time")') === old);
}

// เพลงสร้างบ้าน/แผนที่ + แยกสวิตช์, อัลบั้มภาพครอบครัว และสลับเล่นหลายครอบครัวในย่านเดียวกัน
async function story({ J, ok, press, audit, shot, b }) {
  // เหตุการณ์งานอิสระ: คนไม่มีงานวาดรูปได้เงินจริง แล้วใบเหตุการณ์ของงานศิลปะเด้งขึ้น เลือกได้
  await J('(()=>{window._r=Math.random;Math.random=()=>0;const s=life.sim,p=s.s.people[1];p.job=null;p.quitDay=1;p.queue.length=0;s.stop(p);p.freelance={day:s.s.day,earned:0};p.cur={action:"paint",phase:"do",t:1e4,path:[]};s.finish(p)})()');
  await b.until('document.querySelector("dialog").open&&Boolean(document.querySelector("[data-act=choose]"))', 4000).catch(() => 0); await J('Math.random=window._r');
  ok('งานอิสระเรียกเหตุการณ์ศิลปะและใช้ชื่อคนที่ทำ', await J('(()=>{const t=document.querySelector("dialog").textContent,p=life.sim.s.people[1];return life.sim.data.narrative.events.some(e=>e.trigger.kind==="art"&&t.includes(e.title))&&t.includes(p.name)&&!/[{}]/.test(t)})()'), await J('document.querySelector("dialog").textContent.slice(0,90)'));
  await audit('เหตุการณ์งานอิสระ'); await shot('freelance');
  await press('[data-act=choose]'); await sleep(250); if (await J('document.querySelector("dialog").open')) await press('dialog [data-act]'); await sleep(250);
  ok('นับงานอิสระหลังลาออกและเข้าสมุด', await J('life.sim.s.stats.wentFree===1&&Boolean(life.sim.s.memories.selfboss)'));
  // คำโปรยของวางโต๊ะและของรางวัลขึ้นพร้อมคำแนะนำ
  const money = await J('life.sim.s.money'); await J('life.sim.s.money=90000');
  await press('[data-act=build]'); await sleep(400); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  for (const id of ['microwave', 'fate_hourglass', 'career_trophy_case']) {
    await J(`life.ghost(${JSON.stringify(id)})`); await sleep(250);
    const r = await J(`(()=>{const t=document.querySelector('#tray'),n=[...t.querySelectorAll('.note')].map(e=>e.textContent),q=t.getBoundingClientRect();return {n,note:life.sim.data.narrative.catalogNotes[${JSON.stringify(id)}],fit:q.left>=0&&q.right<=innerWidth&&q.bottom<=innerHeight+1&&q.top>=0,h:q.height}})()`);
    ok(`คำแนะนำและคำโปรยขึ้นคู่กัน ${id}`, r.n.length === 2 && r.n[1] === r.note && r.fit && r.h < 330, JSON.stringify(r)); await audit(`ถาด ${id}`); await shot(`note-${id}`);
    await press('[data-act=drop]'); await sleep(150);
  }
  await press('[data-act=endBuild]'); await sleep(250); await J(`life.sim.s.money=${money}`);
}
async function wave1({ b, J, ok, press, hit, audit, shot, movein }) {
  ok('ไม่มี manifest PWA ค้างในหน้าเว็บ', await J('!document.querySelector("link[rel=manifest]")'));
  ok('หน้าแรกเลือกแทร็ก home', await J('life.music.wantedTrack()==="home"'));
  await press('[data-act=new]'); ok('หน้าสร้างครอบครัวใช้แทร็ก home', await J('life.music.wantedTrack()==="home"')); await press('[data-act=shut]');
  await movein(); ok('เริ่มเล่นแล้วเพลงหยุด', await J('life.music.wantedTrack()===null'));
  await press('[data-act=who][aria-pressed=true]'); await sleep(200); await press('[data-act=wardrobe]'); await sleep(250); ok('ตู้เสื้อผ้าใช้แทร็ก home', await J('life.music.wantedTrack()==="home"'));
  await press('[data-act=wFlip]'); await press('[data-act=wTab][data-id=hat]'); ok('เลือกของในตู้แล้วเพลงยังเป็น home', await J('life.music.wantedTrack()==="home"'));
  await press('[data-act=shut]'); await sleep(200); ok('ปิดตู้เสื้อผ้าแล้วเพลงหยุด', await J('life.music.wantedTrack()===null'));
  await press('[data-act=settings]'); ok('ตั้งค่าในเกมไม่มีเพลงและมีปุ่มความดังครบ', await J('life.music.wantedTrack()===null&&document.querySelectorAll("dialog [data-act=level]").length===6')); await volume({ J, ok, press }); await audit('ความดังในเกม'); await J('document.querySelector("dialog [data-act=level]").scrollIntoView({block:"center"})'); await shot('volume'); await press('[data-act=shut]');
  await sounds({ J, ok, press, hit });
  // เพลงโหมดสร้างบ้านและแผนที่
  await press('[data-act=build]'); await sleep(350);
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  ok('เข้าโหมดแต่งบ้านเลือกแทร็ก build', await J('life.music.wantedTrack()==="build"'));
  await press('[data-act=map]'); await sleep(300);
  ok('เปิดแผนที่ย่านสลับเป็นแทร็ก map', await J('life.music.wantedTrack()==="map"'));
  await press('[data-act=shut]'); await sleep(200);
  ok('ปิดแผนที่กลับมาเป็นแทร็ก build', await J('life.music.wantedTrack()==="build"'));
  await press('[data-act=endBuild]'); await sleep(250);
  ok('ออกโหมดแต่งบ้านหยุดเพลง', await J('life.music.wantedTrack()===null'));
  // ถ่ายภาพและตรวจอัลบั้มครอบครัว
  await press('[data-act=snapPhoto]'); await sleep(450);
  await press('[data-act=book]'); await sleep(200);
  await press('[data-act=bookTab][data-id=album]'); await sleep(350);
  ok('อัลบั้มมีภาพที่เพิ่งถ่าย 1 รูป', await J('document.querySelectorAll(".alb-card").length===1'));
  const cap = await J('document.querySelector(".alb-cap").textContent'); ok('รูปวันแรกมีคำบรรยายวันย้ายเข้าให้เอง', await J('(async()=>{const c=document.querySelector(".alb-cap").textContent,f=life.sim.s.familyName;return life.sim.data.narrative.albumCaptions.moveIn.some(l=>l.replace("{family}",f)===c)})()'), cap);
  ok('ถ่ายรูปแล้วได้ความทรงจำรูปแรก', await J('life.sim.s.stats.photos===1&&life.sim.s.memories.photo===1'));
  await audit('อัลบั้มภาพครอบครัว'); await shot('album-gallery');
  await press('.alb-card'); await sleep(250);
  await J('(()=>{const e=document.querySelector("#albCaption");e.value="วันแรกในบ้านกระดาษแสนอบอุ่น";e.dispatchEvent(new Event("input",{bubbles:true}))})()');
  await audit('หน้ารายละเอียดรูปภาพ'); await shot('album-detail');
  await press('[data-act=albumSaveCap]'); await sleep(350);
  ok('บันทึกแคปชันภาษาไทยแล้วขึ้นบนการ์ด', await J('document.querySelector(".alb-cap")?.textContent.includes("วันแรกในบ้านกระดาษแสนอบอุ่น")'));
  // ลบรูปแล้วกลับมาหน้าว่าง
  await press('.alb-card'); await sleep(200);
  await press('[data-act=albumDelete]'); await sleep(350);
  ok('ลบรูปแล้วกลับมาหน้าว่าง', await J('Boolean(document.querySelector(".alb-empty"))'));
  await audit('อัลบั้มว่าง'); await shot('album-empty');
  await press('[data-act=shut]');
  await story({ J, ok, press, audit, shot, b });
  // สลับเล่นหลายครอบครัวในย่านเดียวกัน (Rotational Play)
  await J('life.sim.s.day=7;life.sim.s.money=6120;life.save()');
  await press('[data-act=build]'); await sleep(350);
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  await press('[data-act=map]'); await sleep(300);
  await press('[data-act=mPickLot][data-id=lot_cozy]'); await sleep(250);
  await audit('เลือกแปลงว่างสร้างบ้านเพิ่มในย่าน');
  await press('[data-act=newTownFam]'); await sleep(250);
  await J(`(()=>{const e=document.querySelector('#famName');e.value='เบเกอร์';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await press('[data-act=cAdd]');
  await J(`(()=>{const e=document.querySelector('#nm');e.value='ลูนา';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await press('.foot [data-act=cBack]'); await sleep(150);
  await press('[data-act=moveinTown]'); await b.until('!document.querySelector("dialog").open', 4000); await sleep(600);
  ok('สร้างครอบครัวที่ 2 ลงย่านเดียวกันสำเร็จ', await J('life.sim.s.familyName==="เบเกอร์"&&life.sim.s.lotId==="lot_cozy"&&life.town.list(life.slot).length===2'));
  // เปิดรายชื่อเพื่อนบ้านและชวนสมาชิกบ้านแรกมาเยี่ยม
  await press('[data-act=neighbors]'); await sleep(250);
  await audit('เพื่อนบ้านรวมครอบครัวของเราในย่าน'); await shot('town-neighbors');
  await press('[data-act=inviteTownMember]'); await b.until('!document.querySelector("dialog").open', 4000); await sleep(300);
  ok('ชวนสมาชิกจากบ้านแรกมาเยี่ยมข้ามบ้านได้', await J('life.sim.s.guests.some(g=>g.vid.startsWith("pf_"))'));
  // เปิดแผนที่ย่านเห็นบ้านแรกเป็นครอบครัวของเรา แล้วสลับกลับไปเล่นบ้านแรก
  await press('[data-act=build]'); await sleep(350);
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press(".tip [data-act=camOk]");
  await press('[data-act=map]'); await sleep(300);
  await press('[data-act=mPickLot][data-id=lot_starter]'); await sleep(250);
  ok('แผนที่แสดงป้ายครอบครัวของเราและปุ่มสลับบ้าน', await J('Boolean(document.querySelector(".lot-badge.player")&&document.querySelector("[data-act=switchTownFam]"))'));
  await audit('แผนที่ย่านหลายครอบครัว'); await shot('town-map');
  await press('[data-act=switchTownFam]'); await b.until('!document.querySelector("dialog").open', 4000); await sleep(600);
  ok('สลับกลับบ้านแรกได้วันและเงินเดิม (ความต้องการแช่แข็ง)', await J('life.sim.s.day===7&&life.sim.s.money===6120&&life.sim.s.lotId==="lot_starter"'));
  ok('สลับบ้านแล้ว VRAM ยังต่ำกว่า 90 MB', await J('life.scene.stats().bytes < 90e6'));
}

// ตู้จดหมายโต้ตอบ 4 ทิศ (หางานจากหนังสือพิมพ์ + จ่ายบิล + ลาออกจากงาน)
async function mailboxFlow({ openTab, J, ok, press, hit, audit, shot, movein }) {
  await movein();
  await press('[data-v="0"]');
  ok('ย้ายเข้าบ้านใหม่เริ่มแบบยังไม่สังกัดงานทุกคน', await J('life.sim.s.people.every(p=>p.job===null) && life.scene.mailbox().state.news===true'));
  await J('life.scene.home()'); await sleep(700);
  await shot('day1-news');
  // แตะตู้จดหมายครบ 4 มุมกล้อง
  const miss = [];
  for (let i = 0; i < 4; i++) {
    if (i > 0) { await press('[data-act=camR]'); await J('life.scene.settled()'); await J('life.scene.home()'); await sleep(700); }
    const pt = await J('life.scene.mailbox().screen');
    await hit(...pt); await sleep(220);
    if (!await J('!document.querySelector("#tray").hidden && Boolean(document.querySelector("#tray [data-act=mailboxJobs]"))')) miss.push(`มุม ${i}`);
    if (i === 0) { await audit('ถาดตู้จดหมาย-หนังสือพิมพ์'); await shot('tray-news'); }
    await press('#tray [data-act=close]').catch(() => 0); await sleep(150);
  }
  ok('แตะตู้จดหมายเปิดถาดได้ครบทั้ง 4 มุมกล้อง', !miss.length, miss.join(', '));
  // หมุนกลับมุม 0 แล้วสมัครงานผ่านตู้จดหมาย
  await press('[data-act=camR]'); await J('life.scene.settled()'); await J('life.scene.home()'); await sleep(700);
  await hit(...await J('life.scene.mailbox().screen')); await sleep(220);
  await press('#tray [data-act=mailboxJobs]'); await sleep(220);
  await audit('กระดานสมัครงานจากตู้จดหมาย'); await shot('jobs-board');
  await press('[data-act=pickJob][data-k=military]'); await sleep(250);
  ok('สมัครงานผ่านตู้จดหมายสำเร็จ', await J('life.sim.person(0).job?.id==="military"'));
  // เปิดโปรไฟล์ดูปุ่มลาออกจากงาน -> ยืนยันลาออก
  await press('[data-act=who][aria-pressed=true]'); await sleep(250);
  await openTab('#tray [data-act=quitJobAsk]'); ok('โปรไฟล์แสดงปุ่มลาออกจากงานและไม่มีปุ่มลัดสมัครงาน', await J('Boolean(document.querySelector("#tray [data-act=quitJobAsk]")) && !document.querySelector("#tray [data-act=jobs]")'));
  await audit('โปรไฟล์มีปุ่มลาออก');
  await press('#tray [data-act=quitJobAsk]'); await sleep(220);
  await audit('ยืนยันลาออกจากงาน'); await shot('quit-confirm');
  await press('[data-act=quitJobYes]'); await sleep(250);
  ok('ลาออกจากงานสำเร็จ กลับเป็นยังไม่สังกัดงาน', await J('life.sim.person(0).job===null && life.sim.jobTitle(life.sim.person(0))==="ยังไม่สังกัดงาน"'));
  await press('#tray [data-act=close]'); await sleep(150);
  // จำลองมีบิลซองแดง -> ตู้จดหมายยกธงแดงและจ่ายบิลจากตู้ได้
  await J('(()=>{life.sim.s.bills={amount:650,daysLeft:1};life.sim.s.money=2000;life.scene.syncNow()})()'); await sleep(350);
  ok('สถานะตู้จดหมายเปลี่ยนเป็นบิลซองแดง', await J('life.scene.mailbox().state.bill==="red"'));
  await shot('bill-red');
  await hit(...await J('life.scene.mailbox().screen')); await sleep(220);
  await audit('ถาดตู้จดหมาย-จ่ายบิล'); await shot('tray-bill');
  await press('#tray [data-act=mailboxPayBill]'); await sleep(250);
  ok('จ่ายบิลผ่านตู้จดหมายสำเร็จและธงบิลลง', await J('life.sim.s.bills===null && life.sim.s.money===1350 && life.scene.mailbox().state.bill===null'));
}
// ฉากมีชีวิต: บ้านริมน้ำพุ เด็กยืนข้างผู้ใหญ่ หลับ อาบน้ำ ว่ายน้ำ ของรั่ว ดูเอฟเฟกต์ทีละอย่างแบบซูม
async function alive({ J, ok, press, shot, cam, b }) {
  await press('[data-v="0"]'); await J('life.sim.s.money=90000;life.sim.s.life.wagon="done"');
  await J('document.querySelector("[data-act=build]").click()'); await sleep(500); await J('document.querySelector("[data-act=camOk]")?.click();document.querySelector("[data-act=map]").click()'); await sleep(300);
  await J('document.querySelector("[data-act=mPickLot][data-id=lot_villa]").dispatchEvent(new MouseEvent("click",{bubbles:true}))'); await sleep(200); await J('document.querySelector("[data-act=moveLot]").click()'); await sleep(400); await J('document.querySelector("dialog[open] .foot .main")?.click()'); await sleep(2500);
  ok('ย้ายไปบ้านริมน้ำพุ', await J('life.sim.lotSpec().theme') === 'fountain', await J('life.sim.lotSpec().theme')); await J('document.querySelector("dialog[open] [data-act=shut]")?.click();document.querySelector("[data-act=endBuild]")?.click()'); await sleep(500);
  await J('document.querySelector(\'[data-v="0"]\')?.click();(()=>{const s=life.sim;Object.assign(s.s.life,{day:99,dropDay:99,callDay:99,calls:[],drop:null});s.s.nextVisitDay=99;s.s.guests.length=0;s.s.min=660;for(const p of s.s.people){p.auto=false;p.job=null;p.queue.length=0;s.stop(p);for(const k in p.needs)p.needs[k]=88}})()');
  await cam(); for (let i = 0; i < 4; i++) { await shot('plaza' + i); await press('[data-act=camR]'); await J('life.scene.settled()'); await cam(); }
  await J('(()=>{const [a,c]=life.sim.s.people;c.age="child";a.x=2;a.y=6;c.x=3;c.y=6;for(const [type,x,y] of [["shower",6,2],["piano",5,6]])life.sim.s.objects.push({...structuredClone(life.sim.s.objects[0]),id:life.sim.s.nextId++,type,x,y,rot:0})})()');
  const near = async (x, y, f, wait = 1300) => { await J('(v=>{v.z=v.tz=2})(life.scene.view)'); await sleep(150); const [sx, sy] = await J(`life.scene.screen(${x},${y},.4)`); await J(`(v=>{v.x-=${195 - sx}/v.z;v.tx=v.x;v.y-=${420 - sy}/v.z;v.ty=v.y})(life.scene.view)`); await sleep(wait); await shot(f); };
  await near(3, 6.5, 'child');
  const act = (i, action, type) => J(`(()=>{const s=life.sim,p=s.s.people[${i}],o=s.s.objects.find(o=>${JSON.stringify(type)}.includes(o.type));if(!o)return null;p.queue.length=0;p.x=o.x;p.y=o.y;{const A=s.data.actions[${JSON.stringify(action)}];p.on=A.on||A.seat?{obj:o.id,slot:0}:null}p.cur={slot:0,action:${JSON.stringify(action)},phase:'do',t:0,left:500,total:500,tid:950+p.id,auto:false,obj:o.id};return [o.x,o.y]})()`);
  const live = async (i, action, types, tag) => { const o = await act(i, action, types); if (!o) return ok('มีของสำหรับ ' + tag, false); await near(o[0] + .5, o[1] + .5, tag); ok('มีเอฟเฟกต์ ' + tag, await J('life.scene.stats().ambient') > 0); };
  await live(0, 'sleep', ['bed_double_mod'], 'zzz');
  await J('(()=>{const [a,c]=life.sim.s.people;c.on={obj:a.on.obj,slot:1};c.x=a.x+1;c.y=a.y;c.queue.length=0;c.cur={...a.cur,slot:1,tid:977}})()');
  for (let r = 0; r < 4; r++) { // the flower stands on the hair of the sleeper who is selected, from every side, and both sleepers show
    for (const i of [0, 1]) {
      await J(`life.scene.select(life.sim.s.people[${i}].id)`); await sleep(350);
      const d = await J(`(()=>{const s=life.sim,p=s.s.people[${i}],o=s.obj(p.on.obj),w=s.data.catalog.items[o.type].w,l=.55+.9*p.on.slot,q=[[l,.42],[2-.42,l],[w-l,2-.42],[.42,w-l]][o.rot],z=life.scene.view.z,h=life.scene.screen(o.x+q[0],o.y+q[1],.62),f=life.scene.flower();return f&&[(f[0]-h[0])/z,(f[1]-h[1])/z]})()`);
      ok(`ดอกไม้อารมณ์อยู่เหนือหัวคนนอน มุม ${r} คน ${i}`, Boolean(d) && Math.abs(d[0]) < 2 && d[1] < -20 && d[1] > -32, JSON.stringify(d)); await shot(`sleep${r}${i}`);
    }
    await press('[data-act=camR]'); await J('life.scene.settled()'); const o = await J('(p=>life.sim.obj(p.on.obj))(life.sim.s.people[0])'); await near(o.x + 1, o.y + 1, 'sleep-turn', 700);
  }
  await J('life.scene.select(life.sim.s.people[0].id);(c=>{c.cur=null;c.on=null})(life.sim.s.people[1])');
  await live(0, 'take_bath', ['bathtub_deluxe'], 'bath');
  await live(0, 'shower', ['shower'], 'shower');
  await live(0, 'play_piano', ['piano'], 'piano');
  const w = await J('(()=>{const s=life.sim,p=s.s.people[0],k=s.s.lot.pool[Math.floor(s.s.lot.pool.length/2)].split(",").map(Number);p.cur=null;p.on=null;p.queue.length=0;p.x=k[0];p.y=k[1];p.inPool=true;return k})()'); await near(w[0] + .5, w[1] + .5, 'pool'); ok('ว่ายน้ำอยู่ในสระ', await J('life.sim.s.people[0].inPool'));
  const l = await J('(()=>{const o=life.sim.s.objects.find(o=>/sink|toilet/.test(o.type));o.broken=true;return [o.x,o.y]})()'); await near(l[0] + .5, l[1] + .5, 'leak');
}

// สอนเล่นครั้งแรก: แตะตรงกลางวงแหวนจริงทุกครั้ง ถ้าวงแหวนชี้ผิดที่ ขั้นนั้นจะไม่ผ่าน
// v0.8.26: เห็นชัดว่าเลือกอะไรอยู่ เลือกหน้าตาได้ เด็กตัวเล็กกว่าผู้ใหญ่ และดูตัวอย่างก่อนยืนยันการก่อสร้าง
async function choose({ b, J, ok, press, hit, at, audit, shot }) {
  const bg = q => J(`getComputedStyle(document.querySelector('${q}')).backgroundColor`), px = q => J(`(()=>{const c=document.querySelector('${q}'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0,top=-1;for(let i=3;i<d.length;i+=4){h=(h*31+d[i-1]+d[i-2]*3+d[i-3]*7)|0;if(d[i]>200&&top<0)top=((i>>2)/c.width|0)/c.height}return [h,top]})()`);
  await press('[data-act=new]'); await press('[data-act=cPreset][data-k=classic]'); await sleep(150);
  ok('โหมดที่เลือกต่างจากที่ไม่ได้เลือก', await bg('.mode-cards [data-k=classic]') !== await bg('.mode-cards [data-k=cozy]') && await J('document.querySelector(".mode-cards [aria-pressed=true]").textContent.includes("เลือกอยู่")&&document.querySelectorAll(".mode-cards [aria-pressed=true]").length===1'));
  await J('document.querySelector(".mode-cards").scrollIntoView({block:"center"})'); await audit('เลือกโหมด'); await shot('modes');
  await press('[data-act=cPreset][data-k=cozy]'); await press('[data-act=cAdd]'); await sleep(200);
  await audit('ใบหน้า'); await shot('face'); const f0 = await px('.wardrobe-stage canvas');
  for (const [k, i] of [['face', 3], ['eyes', 2], ['mouth', 3], ['eyeColor', 4]]) { const was = await px('.wardrobe-stage canvas'); await J(`document.querySelector('[data-act=look][data-k=${k}][data-i="${i}"]').scrollIntoView({block:'center',inline:'center'})`); await press(`[data-act=look][data-k=${k}][data-i="${i}"]`); await sleep(120); ok('เลือก ' + k + ' แล้วหน้าเปลี่ยน', (await px('.wardrobe-stage canvas'))[0] !== was[0] && await J(`document.querySelector('[data-act=look][data-k=${k}][data-i="${i}"]').getAttribute('aria-pressed')==='true'`)); }
  await shot('face-picked');
  await press('[data-act=cLookTab][data-id=hair]'); await sleep(120); await audit('ทรงผมตอนสร้าง'); const tall = await px('.wardrobe-stage canvas'); await press('[data-act=cAge][data-k=child]'); await sleep(150); const small = await px('.wardrobe-stage canvas');
  ok('เด็กตัวเตี้ยกว่าผู้ใหญ่ชัดเจน', small[1] - tall[1] > .12, JSON.stringify([tall, small])); await J('document.querySelector(".age-pick").scrollIntoView({block:"center"})'); await audit('เลือกวัย'); await shot('age');
  await press('[data-act=cCancel]'); await press('.head [data-act=shut]').catch(() => 0); void f0;
}
async function plans({ J, ok, press, hit, at, audit, shot }) {
  await press('[data-act=build]'); await sleep(500); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('.tip [data-act=camOk]');
  await J('life.sim.s.money=90000'); await press('[data-act=bMode][data-k=build]'); await sleep(200);
  const now = () => J('JSON.stringify([life.sim.s.money,life.sim.s.lot])'), tap = async (x, y) => { await hit(...await at(x, y)); await sleep(250); };
  const step = async (name, go, want = true) => { const was = await now(); await go(); ok(name + ': เห็นก่อน ยังไม่สร้าง', await now() === was && await J('Boolean(life.build.plan)')); ok(name + ': ' + (want ? 'ยืนยันได้' : 'บอกว่าทำไม่ได้'), await J('!document.querySelector("[data-act=planOk]").disabled') === want, await J('document.querySelector(".plan-bar")?.textContent')); await audit(name); await shot('plan-' + name); if (!want) return press('[data-act=planDrop]'); await press('[data-act=planOk]'); await sleep(250); ok(name + ': ยืนยันแล้วเปลี่ยนจริง', await now() !== was && await J('!life.build.plan')); };
  const free = await J('(()=>{const s=life.sim,h=s.lotSpec();for(let y=2;y<h.rows-2;y++)for(let x=1;x<h.cols-1;x++)if(!s.wallSet.has("h:"+x+","+y)&&!s.edgeSplitsObject("h",x,y)&&s.buildableEdge("h",x,y))return [x+.5,y]})()'), first = JSON.parse(await now());
  await step('ผนัง', () => tap(...free)); await step('ผนังซ้ำ', () => tap(...free), false);
  await press('[data-act=bTab][data-k=open]'); await step('ประตู', () => tap(...free)); await press('[data-act=bTool][data-k=window]'); await step('หน้าต่าง', () => tap(...free));
  await press('[data-act=bTab][data-k=wall]'); await press('[data-act=bTool][data-k=demolish]'); await step('ทุบผนัง', () => tap(...free));
  await press('[data-act=bTool][data-k=room]'); await step('ห้อง', async () => { await tap(1.5, 2.5); await tap(4.5, 5.5); });
  await press('[data-act=bTab][data-k=floor]'); await press('[data-act=bFloor]:nth-child(4)'); await step('พื้น', () => tap(2.5, 3.5));
  await press('[data-act=bTab][data-k=paint]'); await press('[data-act=bWallSide][data-k=ext]'); await press('[data-act=bExt]:nth-child(3)'); await step('ทั้งหลัง', () => press('[data-act=bExtAll]'));
  await press('[data-act=bTab][data-k=floor]'); await tap(2.5, 3.5); const was = await now(); await press('[data-act=planDrop]'); ok('ยกเลิกแล้วไม่มีอะไรเปลี่ยน', await now() === was && await J('!life.build.plan&&!document.querySelector(".plan-bar")'));
  for (let i = 0; i < 12 && await J('life.build.undo.length>0'); i++) await press('[data-act=bUndo]'); ok('ย้อนกลับครบเหมือนเดิม', JSON.stringify(JSON.parse(await now())[1].walls.slice().sort()) === JSON.stringify(first[1].walls.slice().sort()));
  await press('[data-act=endBuild]'); await sleep(300); await J('life.sim.person(1).age="child"'); await sleep(200); await J('(()=>{const s=life.sim;for(const [i,x] of [[0,5.4],[1,4.3]]){const p=s.person(i);p.queue.length=0;s.stop(p);p.path=[];p.x=x;p.y=i?6.6:6}document.querySelector("[data-v=\\"0\\"]").click();life.scene.zoom(1.8)})()'); await sleep(1200); await shot('kid-home');
}
// ห้องไม่มีประตู: บอกว่าขาดอะไร ใส่ประตูให้ดู แล้วกลับมาวางของชิ้นเดิมต่อ
async function shutRoom(t) {
  const { J, ok, press, hit, at, audit, shot } = t;
  await t.movein('lot_empty'); await sleep(300); if (await J('Boolean(document.querySelector("#cam .spot"))')) await press('.tip [data-act=camOk]');
  await J('(life.sim.s.money=9000,life.sim.buildRoom(0,0,6,5,"rose_leaves"),life.scene.syncNow(),1)');
  await press('[data-act=bMode][data-k=buy]'); await press('[data-act=group][data-id=seating]'); await press('[data-act=item][data-id=bed_double_basic]'); await sleep(400);
  ok('เลือกเตียงแล้วขึ้นในห้องที่ปิดอยู่', await J('life.build.g.fix') === 'door', await J('JSON.stringify(life.build.g)'));
  ok('บอกว่าต้องมีประตู', /ประตู/.test(await J('document.querySelector("#tray .note.bad").textContent'))); await audit('ห้องปิด'); await shot('blocked');
  const spot = () => J('JSON.stringify([life.build.g?.x,life.build.g?.y,life.build.g?.rot])'), g = await spot();
  await press('[data-act=fixDoor]'); await sleep(400); ok('เห็นประตูก่อนยืนยัน', await J('Boolean(life.build.plan?.ok)&&life.build.tool==="door"')); await audit('ใส่ประตู'); await shot('door');
  await press('[data-act=planDrop]'); await sleep(200); ok('ยกเลิกแล้วบอกให้แตะผนัง', /แตะผนัง/.test(await J('document.querySelector("#tray").textContent'))); await audit('เลือกผนังเอง'); await shot('pick');
  const e = await J('life.sim.doorSpot(1,1)'); await hit(...await at(e.dir === 'h' ? e.x + .5 : e.x, e.dir === 'h' ? e.y : e.y + .5)); await sleep(300); await press('[data-act=planOk]'); await sleep(400);
  ok('กลับมาที่เตียงเดิม วางได้แล้ว', await J('Boolean(life.build.g?.ok)') && await spot() === g, await spot()); await audit('วางได้'); await shot('ready');
  await press('[data-act=place]'); await sleep(400); ok('ซื้อเตียงสำเร็จ', await J('life.sim.s.objects.some(o=>o.type==="bed_double_basic")')); await shot('done');
}
const teacher = t => {
  const { b, J, ok, audit, shot, hit } = t;
  const box = () => J('(()=>{const r=e=>{const q=document.querySelector(e);if(!q||q.hidden)return null;const b=q.getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height}};return {ring:r(".spot-ring"),card:r(".spot-card"),text:document.querySelector(".spot-card p")?.textContent,step:life.coach.step}})()');
  const wait = async text => { await b.until(`!document.querySelector(".spot-card").hidden&&!document.querySelector(".spot-ring").hidden&&document.querySelector(".spot-card p").textContent.includes(${JSON.stringify(text)})`, 12000).catch(async () => { throw new Error('ไม่ขึ้นคำสอน ' + text + ' ' + JSON.stringify(await box())); }); await sleep(700); };
  const see = async (name, text) => {
    await wait(text); const q = await box(), W = await J('innerWidth'), H = await J('innerHeight'), c = q.card, g = q.ring, over = Math.max(0, Math.min(c.x + c.w, g.x + g.w) - Math.max(c.x, g.x)) * Math.max(0, Math.min(c.y + c.h, g.y + g.h) - Math.max(c.y, g.y));
    ok(`${name}: การ์ดอยู่ในจอ ไม่บังของที่ชี้`, c.x >= 0 && c.x + c.w <= W && c.y >= 0 && c.y + c.h <= H && over < 1, JSON.stringify(q)); ok(`${name}: ไม่เกินสองบรรทัด`, await J('(()=>{const p=document.querySelector(".spot-card p"),r=document.createRange();r.setStart(p,0);const s=p.querySelector("small");s?r.setEndBefore(s):r.setEnd(p,p.childNodes.length);return r.getBoundingClientRect().height<50})()'), q.text);
    await audit(name); await shot(name); return q;
  };
  const tap = async () => { const { ring: g } = await box(); await hit(g.x + g.w / 2, g.y + g.h / 2); await sleep(350); };
  const four = async lead => {
    await see('meal', 'กินข้าว'); if (lead) await lead(); await tap(); await see('meal-pick', 'เลือกของกิน'); await tap(); ok('สั่งกินแล้วเวลาเดิน', await J('(async()=>{const a=life.sim.s.min;await new Promise(r=>setTimeout(r,1500));return life.sim.s.min>a})()'));
    await see('mood', 'กลีบ'); await tap(); ok('แตะหน้าแล้วเปิดหน้าคน', await J('Boolean(document.querySelector("#tray.is-profile:not([hidden])"))')); ok('ระหว่างดูหน้าคน การ์ดหลบ', await J('document.querySelector(".spot-card").hidden')); await t.press('#tray [data-act=close]');
    await see('speed', 'เร่งเวลา'); await tap(); ok('เร่งเวลาแล้ว', await J('life.speed') === 3); await J('life.sim.s.people.forEach(p=>{for(const k in p.needs)p.needs[k]=90})');
    await see('job', 'ตู้จดหมาย');
    // มีคนยืนบังตู้พอดี แตะในวงก็ต้องได้ตู้ (ปิดตัวช่วยก่อนหนึ่งครั้ง ให้แน่ใจว่าคนบังจริง)
    const block = () => J('(()=>{const m=life.scene.mailbox(),p=life.sim.s.people[1];life.sim.stop(p);p.queue=[];p.path=[];p.x=m.x;p.y=m.y;return 1})()');
    await J('(life.coach.keep=life.coach.claims,life.coach.claims=()=>null,1)'); await block(); await sleep(250); await tap(); ok('คนบังตู้จริงในการทดสอบ', await J('!document.querySelector("#tray").hidden&&!document.querySelector("#tray [data-act=mailboxJobs]")')); await J('(life.coach.claims=life.coach.keep,1)');
    await t.press('#tray [data-act=close]'); await wait('ตู้จดหมาย'); await block(); await sleep(250); await tap(); ok('แตะในวงได้ตู้จดหมาย แม้มีคนบัง', await J('Boolean(document.querySelector("#tray:not([hidden]) [data-act=mailboxJobs]"))')); await see('job-open', 'แตะตรงนี้'); await tap(); ok('เปิดหน้าหางาน', await J('Boolean(document.querySelector("dialog[open] [data-act=pickJob]"))')); await sleep(400);
    await t.press('dialog[open] [data-act=shut]'); await b.until('life.coach.state.end', 4000); await sleep(400); ok('จบแล้วบอกว่าพร้อม', /พร้อมแล้ว/.test(await J('document.querySelector("#toast").textContent'))); ok('จบแล้วไม่มีการ์ดค้าง', await J('document.querySelector(".spot-card").hidden||(Boolean(life.coach.tip)&&!life.coach.step)')); await shot('done');
  };
  return { box, wait, see, tap, four };
};
async function teachHome(t) {
  const { b, J, ok, press, audit, shot } = t, T = teacher(t);
  await t.movein(); const m0 = await J('life.sim.s.min'), cash = await J('life.sim.s.money');
  await T.four(async () => {
    ok('เวลาหยุดรอคำสั่งแรก', await J('life.sim.s.min') === m0);
    for (let i = 0; i < 4; i++) { // หมุนครบรอบและซูม วงแหวนต้องอยู่บนตู้เย็นเสมอ
      await press('[data-act=camR]'); await J('life.scene.settled()'); await sleep(500);
      const d = await J('(()=>{const r=document.querySelector(".spot-ring");if(r.hidden)return 999;const o=life.sim.s.objects.find(o=>o.type.startsWith("fridge")),[x,y]=life.scene.screen(o.x+.5,o.y+.5,.6),b=r.getBoundingClientRect();return Math.hypot(b.left+b.width/2-x,b.top+b.height/2-y)})()'); ok('วงแหวนตามตู้เย็น มุม ' + (i + 1), d < 3, String(d)); if (i === 1) await shot('turn');
    }
    await J('life.scene.zoom(1.5)'); await sleep(700); await shot('zoom'); await J('life.scene.home()'); await sleep(700);
  });
  ok('สอนแล้วไม่แจกเงินเพิ่ม', await J('life.sim.s.money') <= cash + 100, String(await J('life.sim.s.money') - cash)); // 100 คือรางวัลเป้าหมายมื้อแรกเดิม
  // เรื่องที่เพิ่งเจอครั้งแรก
  await press('[data-v="0"]'); await J('life.sim.s.life.wagon="done";life.sim.s.guests.length=0;life.sim.s.bills={amount:300,daysLeft:3}'); await sleep(500); await T.see('tip-bill', 'บิล'); await press('.spot-card button'); await sleep(400); ok('อ่านแล้วไม่ขึ้นซ้ำ', await J('document.querySelector(".spot-card").hidden')); await J('life.sim.s.bills=null');
  await J('life.sim.s.objects.find(o=>o.type==="stove").fire=true'); await sleep(500); await T.see('tip-fire', 'ไฟไหม้'); await J('life.sim.s.objects.find(o=>o.type==="stove").fire=false;life.sim.rebuild()'); await sleep(400);
  // ดูซ้ำจากคู่มือ แล้วไฟไหม้กลางคัน แล้วข้าม
  const again = async () => { await press('[data-act=settings]'); await sleep(250); await press('[data-act=quickGuide]'); await sleep(250); await audit('คู่มือ'); await shot('guide'); await press('[data-act=coachAgain]'); await sleep(300); };
  await again(); await T.see('again', 'กินข้าว'); await J('life.sim.s.objects.find(o=>o.type==="stove").fire=true'); await sleep(600); ok('ไฟไหม้แล้วการ์ดสอนหลบ', !/กินข้าว/.test(await J('document.querySelector(".spot-card").hidden?"":document.querySelector(".spot-card p").textContent')));
  await J('life.sim.s.objects.find(o=>o.type==="stove").fire=false'); await T.wait('กินข้าว'); ok('แตะที่อื่นได้ ไม่บังคับ', await (async () => { await press('[data-act=neighbors]'); await sleep(300); const o = await J('document.querySelector("dialog").open&&document.querySelector(".spot-card").hidden'); await press('dialog[open] [data-act=shut]'); return o; })());
  await T.wait('กินข้าว'); await press('.spot-card button'); await sleep(400); ok('ข้ามได้ในแตะเดียว', await J('document.querySelector(".spot-card").hidden&&life.coach.state.off')); await shot('skip');
  // ทุกข้อความในไฟล์คำสอน รวมจังหวะที่ยังไม่เจอในรอบนี้ ต้องไม่เกินสองบรรทัด
  const long = await J('(async()=>{const d=await (await fetch("data/coach.json")).json(),p=document.querySelector(".spot-card p"),bad=[];for(const [set,button] of [[d.text,d.skip],[d.tips,d.ok]])for(const k in set){life.coach.spot.show({say:set[k],button,free:{top:0,bottom:innerHeight,left:10,right:innerWidth-10}});if(p.offsetHeight>50)bad.push(k+" "+p.offsetHeight)}life.coach.spot.hide();return bad})()');
  ok('ทุกคำสอนไม่เกินสองบรรทัด', !long.length, long.join(', '));
  // เปิดเกมใหม่ แล้วสร้างอีกครอบครัว ต้องไม่สอนซ้ำ
  await J('life.save()'); await t.b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=families]'); await t.movein('lot_cozy'); await sleep(3500); ok('ครอบครัวถัดไปไม่ถูกสอนซ้ำ', await J('document.querySelector(".spot-card").hidden&&!life.coach.step&&!life.coach.holds()'));
}
async function teachLot(t) {
  const { b, J, ok, press, shot } = t, T = teacher(t);
  await t.movein('lot_empty'); await sleep(300); if (await J('Boolean(document.querySelector("#cam .spot"))')) { ok('คำแนะนำหมุนบ้านขึ้นก่อน การ์ดสอนรอคิว', await J('document.querySelector(".spot-card").hidden')); await press('.tip [data-act=camOk]'); }
  await T.see('room-a', 'มุมแรก'); await T.tap(); await T.see('room-b', 'มุมตรงข้าม'); await T.tap(); await T.see('room-ok', 'กดยืนยัน'); await T.tap(); ok('ได้ห้อง', await J('life.sim.s.lot.walls.length>8'));
  await T.see('door-tab', 'ทางเข้า'); await T.tap(); await T.see('door', 'ติดประตู'); await T.tap(); await T.see('door-ok', 'กดยืนยัน'); await T.tap(); ok('ได้ประตู', await J('Object.values(life.sim.s.lot.openings).includes("door")'), await J('JSON.stringify(life.sim.s.lot.openings)'));
  await T.see('buy', 'ไปเลือกของ'); await T.tap();
  for (const [name, text, type] of [['bed', 'เตียง', 'bed_iron'], ['fridge', 'ตู้เย็น', 'fridge'], ['toilet', 'ชักโครก', 'toilet']]) {
    for (let i = 0; i < 3 && !await J('Boolean(life.build.g)'); i++) { await T.see(name + i, text); await T.tap(); }
    await T.see(name + '-place', 'แตะวาง'); await T.tap(); ok('วาง ' + name, await J(`life.sim.s.objects.some(o=>o.type==="${type}")`)); if (await J('Boolean(life.build.g)')) { await press('[data-act=drop]').catch(() => 0); await sleep(200); }
  }
  await T.see('finish', 'ของจำเป็นครบ'); await T.tap(); ok('ของครบ ออกได้เลยไม่ถูกถาม', await J('!life.build&&!document.querySelector("dialog").open')); await T.four();
}

mkdirSync('shots', { recursive: true });
const s = await serve(0), teach = x => `${s.url.replace(/\/$/, '')}/?debug${x}`, u = x => teach(`&coach=0${x}`);
let busy = 0; const line = []; // เปิดเบราว์เซอร์พร้อมกันไม่เกิน 4 ตัว ไม่งั้นเครื่องสำลักแล้วโหลดเกมไม่ทัน
const turn = async job => { if (busy >= 4) await new Promise(r => line.push(r)); else busy++; try { return await job(); } finally { const next = line.shift(); if (next) next(); else busy--; } };
const only = process.argv.slice(2), run1 = (name, ...a) => (only.length && !only.includes(name) ? 0 : turn(() => run(name, ...a))); // node tools/ui-check.mjs goals390 = เฉพาะสถานการณ์นั้น
const n = await Promise.all([
  run1('teach390', {}, teach(''), teachHome),
  run1('teach360', { w: 360, h: 640, reduced: true }, teach('&renderer=webgl'), teachHome),
  run1('teachlot390', {}, teach('&renderer=webgl'), teachLot),
  run1('teachlot360', { w: 360, h: 640, reduced: true }, teach('&renderer=webgl'), teachLot),
  run1('mailbox390', {}, u(''), mailboxFlow),
  run1('mailbox360', { w: 360, h: 640 }, u('&renderer=webgl'), mailboxFlow),
  run1('wave1_390', {}, u(''), wave1),
  run1('wave1_360', { w: 360, h: 640 }, u('&renderer=webgl'), wave1),
  run1('gpu390', {}, u(''), async t => { await t.audit('หน้าแรก'); await t.shot('title'); await t.movein(); await t.audit('บ้าน'); await t.shot('home'); await living(t); await camera(t); await pages(t); await night(t); }),
  run1('gl360', { w: 360, h: 640 }, u('&renderer=webgl'), async t => { await t.movein(); t.ok('ใช้ WebGL', await t.J('life.scene.kind') === 'webgl', await t.J('life.scene.kind')); await t.audit('บ้าน'); await t.shot('home'); await corners(t); await build(t); await living(t); await resume(t); }),
  run1('calm390', { h: 700, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await build(t); await resume(t); await night(t); }),
  run1('family390', {}, u(''), async t => { await t.movein(); await family(t); }),
  run1('family360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await family(t); }),
  run1('ages390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await ages(t); }),
  run1('ages360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await ages(t); }),
  run1('career390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await career(t); }),
  run1('goals390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await goals(t); }),
  run1('goals360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein('lot_empty'); await goalBuild(t); await goals(t); }),
  run1('guests390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await guests(t); }),
  run1('guests360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await guests(t); }),
  run1('street390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await street(t); }),
  run1('street360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await street(t); }),
  run1('callers390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await callers(t); }),
  run1('callers360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await callers(t); }),
  run1('polish390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await polish(t); }),
  run1('polish360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await polish(t); }),
  run1('cloud390', { reduced: true }, u('&renderer=webgl'), cloudSave),
  run1('cloud360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), cloudSave),
  run1('wiped390', { reduced: true }, u('&renderer=webgl'), wiped),
  run1('wiped360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), wiped),
  run1('slots390', { reduced: true }, u('&renderer=webgl'), families),
  run1('slots360', { w: 360, h: 640 }, u('&renderer=webgl'), families),
  run1('paper390', {}, u('&renderer=webgl'), async t => { await t.movein(); await paper(t); }),
  run1('paper360', { w: 360, h: 640 }, u('&renderer=webgl'), async t => { await t.movein(); await paper(t); }),
  run1('alive390', {}, u('&renderer=webgl'), async t => { await t.movein(); await alive(t); }),
  run1('choose390', {}, u('&renderer=webgl'), choose),
  run1('choose360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), choose),
  run1('shut390', {}, u(''), shutRoom),
  run1('shut360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), shutRoom),
  run1('plan390', { reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await plans(t); }),
  run1('plan360', { w: 360, h: 640, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await plans(t); }),
  run1('desk', { w: 1280, h: 800, dpr: 1 }, u(''), async t => { await t.movein(); await t.audit('บ้าน'); await t.shot('home'); await corners(t); await build(t); await resume(t); }),
]);
s.close(); const bad = n.reduce((a, b) => a + b, 0); console.log(bad ? `ไม่ผ่าน ${bad} ข้อ` : 'ผ่านทุกข้อ'); process.exit(bad ? 1 : 0);
