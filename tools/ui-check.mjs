// กดเล่นจริงใน Edge/Chrome แบบไม่เปิดหน้าต่าง 11 สถานการณ์พร้อมกัน ภาพหน้าจอเก็บใน shots/
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { open, sleep } from './browser.mjs';

const VER = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version;
const AUDIT = `(() => {
  const bad = [], W = innerWidth, box = document.querySelector('dialog[open]') || document;
  if (document.documentElement.scrollWidth > W) bad.push('หน้าล้นแนวนอน');
  const shown = e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden'; };
  for (const e of box.querySelectorAll('.tag,.goal,.speed')) if (shown(e) && e.scrollWidth > e.clientWidth) bad.push('ป้ายล้น ' + e.textContent);
  for (const b of box.querySelectorAll('button,input')) if (shown(b)) { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push('ปุ่มเล็ก ' + (b.ariaLabel || b.textContent) + ' ' + r.width.toFixed(0) + 'x' + r.height.toFixed(0)); if (!b.closest('.queue,.tabs,.shelf,.nmap-wrap') && (r.left < -1 || r.right > W + 1)) bad.push('ปุ่มหลุดจอ ' + b.textContent); }
  const walk = document.createTreeWalker(document.body, 4); let n;
  while (n = walk.nextNode()) { const e = n.parentElement, t = n.data.trim(); if (!t || !box.contains(e) || !shown(e) || e.closest('script,style,noscript')) continue; const s = getComputedStyle(e), f = parseFloat(s.fontSize); if (f < 14) bad.push('ตัวเล็ก ' + t); if (parseFloat(s.lineHeight) < f * 1.35) bad.push('บรรทัดชิด ' + t); if (s.overflow !== 'visible' && s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) bad.push('ข้อความโดนตัด ' + t); }
  return [...new Set(bad)];
})()`;

async function run(name, opt, url, play) {
  const lines = [], fails = [], t0 = Date.now(), b = await open(url, opt);
  const ok = (what, pass, more = '') => { lines.push(`${pass ? '  ok  ' : ' FAIL '} ${what} ${pass ? '' : more}`); if (!pass) fails.push(what); };
  const J = x => b.ev(x);
  const press = async sel => { const p = await J(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const box=e.closest('.tabs,.shelf,.nmap-wrap');if(box){const er=e.getBoundingClientRect(),br=box.getBoundingClientRect();box.scrollLeft=Math.max(0,box.scrollLeft+(er.left-br.left)-(box.clientWidth-er.width)/2);}e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`); if (!p) throw new Error('ไม่พบปุ่ม ' + sel); await hit(...p); };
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
      if (sex === 'f') await audit('นิสัย25แต้ม');
      await press('.foot [data-act=cBack]');
    }
    ok('ได้สมาชิกตามที่สร้าง', await J('[...document.querySelectorAll(".fam-card b")].map(e=>e.textContent).join()') === 'เอวา,เจมส์'); await audit('ครอบครัวที่สร้างเอง'); await shot('family-made');
    await press('[data-act=cDel][data-i="1"]'); await press('[data-act=cDel][data-i="0"]'); ok('ลบได้จนหมดบ้าน', await J('!document.querySelector(".fam-card")&&document.querySelector("[data-act=cNextLot]").disabled'));
    for (const nm of ['เอวา', 'เจมส์']) {
      await press('[data-act=cAdd]'); await J(`(()=>{const e=document.querySelector('#nm');e.value='${nm}';e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await press('[data-act=cTab][data-k=traits]'); await press('.foot [data-act=cBack]');
    }
    await press('[data-act=cNextLot]'); await sleep(200); await audit('เลือกที่ดินในย่าน'); await shot('lots');
    ok('ค่าเริ่มต้นเลือกที่ดินเปล่า', await J('document.querySelector("[data-act=cPickLot][data-id=lot_empty]")?.getAttribute("aria-pressed") === "true"'));
    await press('[data-act=cPickLot][data-id=lot_npc_family]'); await sleep(150); await audit('บ้านเพื่อนบ้านบนแผนที่'); await shot('npc-map');
    if (lotId !== 'lot_empty') await press(`[data-act=cPickLot][data-id=${lotId}]`);
    else await press('[data-act=cPickLot][data-id=lot_empty]');
    await press('[data-act=movein]');
    await b.until('!document.querySelector("dialog").open', 4000); await sleep(1000);
  };
  try { await b.until('window.ready', 20000); await play({ b, J, ok, press, hit, at, cam, audit, shot, movein }); ok('ไม่มีข้อผิดพลาดในคอนโซล', !b.errors.length, b.errors.join(' | ')); lines.push(`       ${await J('JSON.stringify(life.scene.stats())')}`); }
  catch (e) { ok('เล่นจนจบ', false, e.message + ' ' + b.errors.join(' | ')); await shot('fail').catch(() => 0); }
  await b.close();
  console.log(`${name} ${((Date.now() - t0) / 1000).toFixed(1)} วินาที\n${lines.join('\n')}`); return fails.length;
}

// สั่งงาน แตะคน ยกเลิกคิว เลื่อนและซูมกล้อง
async function living({ J, ok, press, hit, at, b, audit, shot, cam }) {
  const kitchen = await J(`(()=>{const o=life.sim.s.objects.find(o=>o.type==='fridge');return [o.x+.5,o.y+.5]})()`);
  await hit(...await at(...kitchen, 1)); ok('แตะตู้เย็นแล้วเห็นรายการงาน', await J('!document.querySelector("#tray").hidden')); await audit('รายการงาน'); await shot('actions');
  await press('.acts button:not([disabled])'); await sleep(300); ok('คิวงานไม่ทับปุ่มกล้อง', await J('document.querySelector(".queue button")!==null&&[...document.querySelectorAll("#cam .pill")].every(e=>e.getBoundingClientRect().bottom<=document.querySelector("#dock .queue").getBoundingClientRect().top)')); ok('รับคำสั่งเข้าคิว', await J('(p=>Boolean(p.cur&&!p.cur.auto||p.queue.length))(life.sim.person(0))'));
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
  ok('คิวเต็ม 5 งานไม่ทับปุ่มกล้องหรือปุ่มเลือกคน', await J('(r=>life.sim.person(0).queue.length===5&&[...document.querySelectorAll("#cam .pill")].every(e=>e.getBoundingClientRect().bottom<=r.top)&&[...document.querySelectorAll(".queue button")].every(e=>e.getBoundingClientRect().bottom<=document.querySelector(".chip").getBoundingClientRect().top))(document.querySelector("#dock .queue").getBoundingClientRect())')); await shot('queue-full');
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
  await press('[data-act=build]'); await sleep(500); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]'); await J('life.sim.s.day=123;life.sim.s.money=234567'); await sleep(350); await audit('วันและเงินหลักใหญ่'); await shot('long'); await J('life.sim.s.day=1;life.sim.s.money=900'); await sleep(350); await audit('แต่งบ้าน'); await shot('build'); const n = await J('life.sim.s.objects.length'), m = await J('life.sim.s.money');
  await press('[data-act=group]:nth-child(2)'); const id = await J(`[...document.querySelectorAll('.shelf button:not(.poor)')][0].dataset.id`); await press(`.shelf [data-id="${id}"]`); await sleep(500); await audit('เลือกที่วาง'); await shot('ghost');
  const r0 = await J('life.build.g.rot'); await press('[data-act=rotate]'); ok('หมุนได้', await J('life.build.g.rot') !== r0); await J(`(()=>{const g=life.build.g;g.rot=${r0}})()`); await press('[data-act=drop]');
  await press(`.shelf [data-id="${id}"]`); await press('[data-act=place]'); ok('ซื้อแล้วเงินลด ของเพิ่ม', await J('life.sim.s.objects.length') === n + 1 && await J('life.sim.s.money') < m); await sleep(900);
  const o = await J('(o=>({id:o.id,x:o.x,y:o.y}))(life.sim.s.objects.at(-1))'); await J(`life.scene.build(true)`);
  const bench = await J(`(()=>{const o=life.sim.s.objects.find(o=>o.type==='bench');return {id:o.id,p:[o.x+1,o.y+.5]}})()`);
  await hit(...await at(...bench.p, .3)); ok('แตะของเดิมเพื่อย้าย', await J('life.build.g?.id') === bench.id); await press('[data-act=drop]');
  const [bx, by] = await J(`(()=>{const o=life.sim.obj(${o.id});return life.scene.screen(o.x+.5,o.y+.5,.2)})()`); await hit(bx, by);
  if (await J('life.build.g?.id') === o.id) { await press('[data-act=sell]'); ok('ขายได้', await J('life.sim.s.objects.length') === n); } else { ok('แตะของที่เพิ่งซื้อ', false, JSON.stringify([o, await J('life.build.g')])); await press('[data-act=drop]').catch(() => 0); }
  await press('[data-act=bMode][data-k=build]'); await sleep(250); await audit('โหมดก่อสร้าง-ผนัง'); await shot('build-wall');
  await press('[data-act=wallVis]'); await sleep(350); await shot('build-up');
  await press('[data-act=bTab][data-k=floor]'); await sleep(250); await audit('โหมดก่อสร้าง-พื้น');
  await press('[data-act=wallVis]'); await press('[data-act=wallVis]'); await sleep(250);
  await press('[data-act=endBuild]'); ok('ออกจากโหมดแต่งบ้าน', await J('!life.build && !document.querySelector("#dock").hidden'));
}
// แถบมุมกล้อง: เห็นคำแนะนำครั้งแรก หมุนครบ 4 ด้านแล้วแตะ วาง ก่อผนัง ตรงช่องเดิมทุกด้าน
async function corners({ b, J, ok, press, hit, at, audit, shot }) {
  await press('[data-act=build]'); await sleep(600);
  ok('เข้าแต่งบ้านครั้งแรกเห็นคำแนะนำกล้อง', await J('Boolean(document.querySelector("#cam .tip"))')); await audit('คำแนะนำกล้อง'); await shot('cam-tip');
  await press('[data-act=camOk]'); ok('ปิดคำแนะนำได้ และไม่ขึ้นอีก', await J('!document.querySelector("#cam .tip") && JSON.parse(localStorage.getItem("papercut:life-time:options")||"{}").camSeen === true'));
  const z = () => J('life.scene.view.tz'), z0 = await z(); await press('[data-act=zoomIn]'); const z1 = await z(); await press('[data-act=zoomOut]'); ok('ปุ่มซูมเข้าออก', z1 > z0 * 1.2 && await z() < z1);
  for (let i = 0; i < 8; i++) if (!await J('document.querySelector("[data-act=zoomOut]").disabled')) await press('[data-act=zoomOut]'); await sleep(300);
  ok('ซูมออกสุดแล้วปุ่มบอก', await J('document.querySelector("[data-act=zoomOut]").disabled'));
  const save0 = await J('JSON.stringify([life.sim.s.lot,life.sim.s.objects.map(o=>[o.id,o.x,o.y,o.rot])])'), wrong = []; let slow = 0;
  for (let i = 1; i <= 4; i++) {
    const t = Date.now(); await press('[data-act=camR]'); await J('life.scene.settled()'); slow = Math.max(slow, Date.now() - t); await J('life.scene.home()'); await sleep(900);
    if (await J('life.scene.turn') !== i % 4) wrong.push(`ด้าน ${i}: ไม่หมุน`);
    const o = await J('(o=>({id:o.id,x:o.x+1,y:o.y+.5}))(life.sim.s.objects.find(o=>o.type==="bench"))'); await hit(...await at(o.x, o.y, .3));
    if (await J('life.build.g?.id') !== o.id) wrong.push(`ด้าน ${i}: แตะม้านั่งไม่โดน`);
    else { await hit(...await at(6.5, 4.5)); const g = await J('[life.build.g.x,life.build.g.y]'); if (Math.abs(g[0] - 6) > 1 || Math.abs(g[1] - 4) > 1) wrong.push(`ด้าน ${i}: ย้ายไป ${g}`); if (i === 1) await shot('cam-ghost'); await press('[data-act=drop]'); }
    await press('[data-act=bMode][data-k=build]'); const w = await J('life.sim.s.lot.walls.length'); await hit(...await at(4.5, 6)); await sleep(250);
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
async function career({ b, J, ok, press, hit, audit, shot }) {
  await press('[data-v="0"]');
  await J(`(()=>{const s=life.sim,p=s.person(0);s.s.objects.forEach(o=>{o.broken=false});p.queue.length=0;p.cur=null;p.job={id:'medicine',level:5,xp:-40,from:1,streak:0,top:0,hopAt:0};s.s.day=8;s.s.min=600;p.hopOffer=null})()`);
  await press('[data-act=who][aria-pressed=true]'); await sleep(300); await audit('การ์ดอาชีพ'); await shot('card-low');
  ok('มีแถบผลงาน เช็กลิสต์ 5 ข้อ และจังหวะงาน 4 แบบ', await J('document.querySelectorAll("#tray .perf .neg").length===1&&document.querySelectorAll("#tray .req").length===5&&document.querySelectorAll("#tray .tones button").length===4'));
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
  await press('[data-act=build]'); await sleep(400); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]'); await press('[data-act=map]'); await sleep(300); ok('แผนที่มีป้ายระดับครอบครัว', await J('document.querySelector("dialog .g-badge")?.getAttribute("aria-label").includes("ตำนานเมืองกระดาษ")')); await audit('แผนที่กับระดับ'); await shot('map'); await press('[data-act=shut]'); await press('[data-act=endBuild]'); await sleep(300);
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
    await J(`document.querySelector("#toast").textContent="";life.sim.emit("guestBye",{id:life.sim.s.guests[0].id,vid:"mek",name:"เอลิออต",score:0,why:"late",...${c}})`); await b.until(`document.querySelector("#toast").textContent`, 2000).catch(() => 0); const t = await J(`document.querySelector("#toast").textContent`); if (!/เอลิออต: \S/.test(t) || /undefined|NaN|\{/.test(t)) ok('คำลา ' + c, false, t);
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
  await J('life.sim.ring={vid:"nina",name:"นีน่า",kind:"miss",left:30}'); await sleep(700); ok('สองเรื่องพร้อมกันเห็นครบ', await J('[...document.querySelectorAll(".alert-pill")].length===3&&[...document.querySelectorAll(".alert-pill")].every(e=>{const r=e.getBoundingClientRect(),q=document.querySelector(".alert-strip").getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=q.bottom+1})')); await audit('สองเรื่องพร้อมกัน'); await shot('two'); await J('life.sim.ring=null'); await sleep(400);
  const b0 = await bond('mek'); await press('.pill-pair [data-k=ask_leave]'); await sleep(400); ok('บอกไม่สะดวก ลดนิดเดียว', await bond('mek') === b0 - 2 && await J('life.sim.s.guests[0]?.leaving===true')); await toastIs('/เอลิออต/', 'มีข้อความตอนไม่สะดวก');
  await drop(); await run('s.s.guests[0]?.ready', 60); await sleep(600); await press('.pill-pair [data-k=invite_in]'); ok('เชิญเข้าบ้านได้เลย', await J('life.sim.s.guests[0]?.mode==="visit"'));
  await J(`(async()=>{const s=life.sim,S=await import("./src/logic/street.js");s.s.guests.length=0;for(const v of ["pim","khao","nina"]){s.s.neighbors[v].bond=50;s.inviteVisitor(v)}const g=s.s.guests;g.forEach((q,i)=>{q.cur=null;q.fade=1;q.score=0;q.x=[4,6,5][i];q.y=[5,5,7][i]});window.rowOk=S.startRow(s,g[0],g[1])})()`);
  await calm(); ok('คู่ปรับทะเลาะกัน', await J('window.rowOk') && await run('s.s.guests[0].cur?.phase==="do"', 20)); await sleep(700); await audit('แขกทะเลาะกัน'); await shot('row'); await press('.alert-pill.is-row[data-k=calm]'); await sleep(500); await audit('กำลังไปห้าม');
  ok('ห้ามทัพสำเร็จ', await run('!s.s.guests.some(g=>g.row)', 45) && await J('life.sim.s.guests.some(g=>g.marks.calm)')); await sleep(500); ok('ปุ่มทะเลาะหายไป', !await J('Boolean(document.querySelector(".alert-pill.is-row"))'));
  await J(`(async()=>{const s=life.sim,S=await import("./src/logic/street.js");s.s.guests.length=0;for(const v of ["mali","nina"]){s.s.neighbors[v].bond=50;s.inviteVisitor(v)}const g=s.s.guests;g.forEach((q,i)=>{q.cur=null;q.fade=1;q.x=[4,6][i];q.y=5});S.startDuo(s,g[0],g[1],"joke",15)})()`); await calm(); await run('s.s.guests[0].cur?.phase==="do"&&s.s.guests[0].cur.t>2', 20); await sleep(700); await audit('แขกเล่นกันเอง'); await shot('duo');
  await J('(()=>{const s=life.sim,n=s.s.neighbors,d=s.s.day;s.s.guests.length=0;s.s.money=500;n.pim.tags=[{tag:"slapped_or_fought",until:d+4}];n.mek.tags=[{tag:"great_visit",until:d+3}];n.khao.tags=[{tag:"bad_host",until:d+2}];n.fah.tags=[{tag:"caught_cheating",until:d+5}]})()');
  await press('#dock [data-act=neighbors], #hud [data-act=neighbors]'); await sleep(300); await audit('เพื่อนบ้านจำเรื่องเก่า'); await J('document.querySelector("[data-act=sorry]")?.scrollIntoView({block:"center"})'); await sleep(200); await shot('memory'); await press('[data-act=sorry][data-id=pim]'); await sleep(300); ok('ส่งขนมขอโทษแล้วหายโกรธ', await J('!life.sim.s.neighbors.pim.tags.some(t=>t.tag==="slapped_or_fought")&&life.sim.s.money===420&&!document.querySelector("[data-act=sorry]")')); await press('[data-act=shut]');
  await J('life.sim.inviteVisitor("mek")'); const g = '"' + await J('life.sim.s.guests[0].id') + '"', bad = [];
  for (const [t, e] of [['callMissed', '{vid:"mek",name:"เอลิออต"}'], ...['miss', 'promo', 'wedding', 'baby', 'home'].map((k, i) => ['callDone', `{pid:0,vid:"mek",name:"เอลิออต",kind:"${k}",cash:${i % 2 ? 90 : 0},food:${i === 2 ? 2 : 0}}`]), ['dropGone', '{name:"เอลิออต"}'], ['rideHome', `{id:${g},pid:0,vid:"mek",name:"เอลิออต",kid:false}`], ['rideHome', `{id:${g},pid:0,vid:"boon",name:"ลูคัส",kid:true}`], ['studyPal', '{pid:0,name:"ลูคัส"}'], ['cheer', `{id:${g},mateId:${g},name:"คลาร่า",mate:"นีน่า"}`], ['row', `{id:${g},mateId:${g},name:"โคลอี้",mate:"อีธาน"}`], ['rowEnd', '{calm:true,name:"โคลอี้",mate:"อีธาน"}'], ['rowEnd', '{calm:false,name:"โคลอี้",mate:"อีธาน"}'], ...['guestComfort', 'guestDishes', 'guestYuck', 'guestKick', 'guestGlare', 'guestRefuse', 'jokeFlop'].map(k => [k, `{id:${g},pid:0,vid:"mek",name:"เอลิออต"}`]), ['giftGiven', `{id:${g},vid:"mek",name:"เอลิออต"}`], ['forgiven', '{vid:"mek",name:"เอลิออต"}'], ['partnerJealous', `{id:${g},vid:"sorn",name:"มาร์โค",target:"โซอี้"}`], ['goodNews', '{name:"เอลิออต",to:"โซอี้"}'], ['gossip', '{vid:"mek",name:"เอลิออต",n:2,bond:5}']]) { await J(`life.sim.emit("${t}",${e})`); await sleep(90); const x = await J('document.body.innerText'); if (/undefined|NaN|\{\w+\}/.test(x)) bad.push(t); }
  ok('ข้อความเพื่อนบ้านครบถ้วน', !bad.length, bad.join()); await audit('ข้อความเพื่อนบ้าน');
  await J('life.save()'); await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await press('[data-act=resume]'); await sleep(300); ok('โหลดใหม่แล้วความทรงจำยังอยู่', await J('life.sim.s.neighbors.fah.tags[0]?.tag==="caught_cheating"&&life.sim.s.guests.length===0&&!life.sim.ring'));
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
  await J('(()=>{const s=life.sim;s.s.money=2000;s.s.min=120;s.spawnBurglar()})()'); await run('N("burglar")?.cur?.phase==="do"', 30); await sleep(600); ok('ปุ่มเรียกตำรวจขึ้น', /ตำรวจ/.test(await strip())); await audit('ขโมย'); await fits('แถบขโมย'); await shot('burglar'); await press('.alert-pill[data-act=callPolice]');
  ok('ตำรวจตะลุมบอน', await run('N("burglar")?.cur?.phase==="fight"||N("police")?.cur?.act==="fight"', 90), await J('JSON.stringify(life.sim.s.npcs.map(n=>[n.role,n.cur?.phase,n.cur?.act]))')); await sleep(500); await shot('fight'); await run('!s.s.npcs.length', 120); await none();
  await J('(()=>{const s=life.sim;s.s.min=700;s.s.cozyMode=false;for(const p of s.s.people)for(const k in p.needs)p.needs[k]=88;s.triggerCrisis(s.s.people[1],"fire")})()'); await run('N("grim")?.cur?.phase==="do"', 60); await sleep(700); ok('นับถอยหลังยมทูต', /ยมทูต.*วิ/.test(await strip()), await strip()); await audit('ยมทูต'); await fits('แถบยมทูต'); await shot('grim');
  await J('life.sim.rand=()=>0'); await press('[data-act=pleadGrim]'); await sleep(500); ok('ขอร้องสำเร็จ', await J('!life.sim.s.people[1].inCrisis')); await J('delete life.sim.rand;life.sim.s.cozyMode=true'); await run('!N("grim")', 60); await none(); await calm();
  await J('(()=>{const s=life.sim;s.s.min=5;const t={id:s.s.nextId++,type:"tombstone",x:1,y:8,rot:0,memorialName:"ปู่",memorialCause:"drown"};s.s.objects.push(t);for(const [ty,x] of [["painting_clown",7],["hourglass",8]])s.s.objects.push({id:s.s.nextId++,type:ty,x,y:8,rot:0});s.rebuild();s.spawnGhost()})()'); await run('N("ghost")?.fade>=1', 20); await sleep(900); await audit('ผี'); await shot('ghost'); await none();
  await J('life.sim.s.min=800'); await calm(8); await J('life.sim.spawnClown()'); await run('N("clown")?.cur?.phase==="do"', 40); await calm(60); await sleep(600); await audit('ตัวตลก'); await fits('แถบตัวตลก'); await shot('clown'); await press('[data-act=dismissClown]'); await sleep(500); await fits('แถบคนจับ'); ok('คนจับตัวตลกมา', await run('Boolean(N("catcher"))', 5)); await run('!s.s.npcs.length', 120); await none();
  await calm(); await J('(()=>{const o=life.sim.s.objects.find(o=>o.type==="stove");o.fire=true;o.fireMin=0;life.sim.rebuild()})()'); await sleep(600); await fits('แถบไฟไหม้'); await press('.alert-pill[data-act=callFire]'); await run('N("firefighter")?.cur?.phase==="do"', 40); await sleep(500); await audit('ดับเพลิง'); await shot('fire'); ok('ดับไฟหมด', await run('!s.s.objects.some(o=>o.fire)', 120)); await run('!s.s.npcs.length', 90); await sleep(500);
  const t = await J('document.querySelector("#toast").textContent'); ok('ข้อความครบถ้วน', !/undefined|NaN|\{/.test(t), t); await audit('จบเหตุฉุกเฉิน');
}
// ระหว่างแต่งบ้าน: ได้เงินจากขั้นตั้งต้น แล้วกดย้อนกลับ เงินรางวัลต้องไม่หาย
async function goalBuild({ J, ok, press, hit, at, audit, shot }) {
  await press('[data-act=build]'); await sleep(500); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]');
  await press('[data-act=bMode][data-k=build]'); await sleep(200); const m = await J('life.sim.s.money'), walls = () => J('life.sim.s.lot.walls.length'), w = await walls(); await hit(...await at(4.5, 6.5)); await sleep(300); await hit(...await at(7.5, 3.5)); await sleep(300); ok('สร้างห้องได้', await walls() > w);
  await J('life.sim.s.goals.first.step=3;life.sim.s.goals.n.jobs=1'); await sleep(700); ok('ทำขั้นตั้งต้นสำเร็จได้ระหว่างแต่งบ้าน', await J('life.sim.s.goals.first.step') === 4); await audit('แต่งบ้านตอนมีเป้าหมาย'); await shot('build');
  await press('[data-act=bUndo]'); await sleep(300); ok('ย้อนกลับแล้วเงินรางวัลไม่หาย', await walls() === w && await J('life.sim.s.money') === m + 150, String(await J('life.sim.s.money') - m));
  await J('life.sim.s.goals.first.step=0'); await press('[data-act=endBuild]'); await sleep(400);
}

// ของรางวัลเป้าหมาย สรุปตำนาน 100 วัน ตู้เสื้อผ้า 4 โหมด กระจก คู่มือย่อ เลขเวอร์ชัน และจุดแก้ UI
async function polish({ b, J, ok, press, audit, shot }) {
  await press('[data-v="0"]');
  await J('(()=>{const s=life.sim;for(const p of s.s.people)for(const k in p.needs)p.needs[k]=90;s.s.goals.first.skipped=true;s.s.goals.done.car_max_tier=1;s.s.goals.claimed.car_max_tier=1;s.s.goals.done.car_freelance=1;s.s.goals.claimed.car_freelance=1;s.s.goals.done.hom_pool_ready=1;s.s.goals.claimed.hom_pool_ready=1;s.s.goals.done.soc_party_hit=1;s.s.goals.claimed.soc_party_hit=1;s.s.goals.done.chs_day_100=1;s.s.goals.claimed.chs_day_100=1;s.s.goals.tier=5})()');
  // 1. คิวไอคอน 5 ช่องไม่ล้นขอบจอ
  await J('(()=>{const s=life.sim,p=s.person(0);p.queue.length=0;s.stop(p);for(let i=0;i<20&&p.queue.length<4;i++)s.floorTap(0,2+i%5,6+i%3);s.begin(p,p.queue.shift())})()');
  await sleep(400);
  ok('คิวไอคอนกะทัดรัด 5 ช่องพอดีจอ', await J('[...document.querySelectorAll(".queue button")].every(e=>{const r=e.getBoundingClientRect();return r.width>=43.5&&r.height>=43.5&&r.right<=innerWidth+1})'));
  await audit('คิวไอคอน5ช่อง'); await shot('queue');
  // 2. หน้าตั้งค่ามีเลขเวอร์ชัน ปุ่มสำรองเซฟ และคู่มือย่อ
  await press('[data-act=settings]'); await sleep(200);
  ok('หน้าตั้งค่าแสดงเวอร์ชันและปุ่มเซฟ', await J('document.querySelector("dialog").textContent.includes("'+VER+'")&&Boolean(document.querySelector("[data-act=exportSave]"))&&Boolean(document.querySelector("[data-act=importSave]"))'));
  await audit('ตั้งค่าใหม่'); await shot('settings');
  await press('[data-act=quickGuide]'); await sleep(200); await audit('คู่มือย่อ'); await shot('guide');
  await press('[data-act=shut]');
  // 3. แผนที่ย่านออร์แกนิก 12 แปลงหลากขนาด เลื่อนซ้าย-ขวาได้ หมุดไม่ทับกัน ไม่ล้นขอบ มีป้ายขนาดแปลง และปุ่มย้ายออกมีขอบแดง
  await press('[data-act=build]'); await sleep(400); if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]');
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
  ok('ตู้เสื้อผ้ามีครบ 4 โหมดและปุ่มเลื่อนซ้าย-ขวา', await J('document.querySelectorAll("[data-act=wSlot]").length===4&&document.querySelectorAll("[data-act=wStep]").length===2'));
  ok('เห็นแถบสีพร้อมปุ่มเลื่อนในหน้าเดียว', await J('Boolean(document.querySelector(".fashion-wheel")&&document.querySelector(".swatch-strip"))'));
  const mTry0 = await J('life.sim.s.money'), now0 = await J('document.querySelector(".fashion-now b")?.textContent');
  await press('[data-act=wStep][data-d="1"]'); await sleep(150);
  ok('กดลูกศรขวาเปลี่ยนแบบทันทีโดยไม่หักเงิน', await J('document.querySelector(".fashion-now b")?.textContent') !== now0 && await J('life.sim.s.money') === mTry0);
  await audit('ตู้เสื้อผ้าเสื้อผ้าใหม่'); await shot('wardrobe-tops');
  await press('[data-act=wExpand]'); await sleep(150);
  ok('ปุ่มดูทั้งหมดกางตารางครบ 24 แบบได้', await J('Boolean(document.querySelector(".fashion-grid"))&&document.querySelectorAll("[data-act=wPick][data-k=top]").length===24'));
  await audit('ตู้เสื้อผ้ากางทั้งหมด'); await shot('wardrobe-expand');
  await press('[data-act=wExpand]'); await sleep(120);
  await press('[data-act=wTab][data-id=hair]'); await sleep(200);
  ok('ทรงผมมีครบ 24 แบบ', await J('document.querySelectorAll("[data-act=wPick][data-k=hair]").length===24'));
  await press('[data-act=wStep][data-d="1"]'); await sleep(150);
  await audit('ตู้เสื้อผ้าทรงผม24แบบ'); await shot('wardrobe-hair');
  await press('[data-act=wCat][data-id=tied]'); await sleep(150);
  ok('กรองหมวดทรงผมรวบ/เปียได้', await J('document.querySelectorAll("[data-act=wPick][data-k=hair]").length===7'));
  await press('[data-act=wTab][data-id=combos]'); await sleep(250);
  ok('แท็บลุคแนะนำมีครบ 12 ลุค', await J('document.querySelectorAll("[data-act=wCombo]").length===12'));
  await audit('ตู้เสื้อผ้าลุคแนะนำ'); await shot('wardrobe-combos');
  await press('[data-act=wSlot][data-id=swim]'); await sleep(200);
  ok('ชุดว่ายน้ำมีครบ 6 แบบพร้อมลูกศรซ้าย-ขวา', await J('document.querySelectorAll("[data-act=wSwimStyle]").length===6&&document.querySelectorAll("[data-act=wSwimStep]").length===2'));
  await audit('ตู้เสื้อผ้าชุดว่ายน้ำ'); await shot('swim');
  await press('[data-act=wSwimStyle][data-v="1"]'); await press('[data-act=wSave]'); await sleep(250);
  ok('ใส่ชุดว่ายน้ำลายพิเศษได้', await J('life.sim.person(0).outfitSlot==="swim"&&life.sim.person(0).look.partySwim===true'));
  // 6. หน้าสรุปตำนาน 100 วัน
  await J('life.sim.s.day=100;life.sim.s.goals.n.income=68450;life.sim.goalDirty=true');
  await b.until('Boolean(document.querySelector(".g-legacy"))', 4000);
  await audit('สรุปตำนาน100วัน'); await shot('legacy');
  await press('[data-act=shut]');
}

// หน้าแรก เซฟ 4 ช่อง ตั้งค่า นำเข้า ลบ เซฟไม่ได้ สองแท็บ และย้ายเซฟเดิม
async function families({ b, J, ok, press, audit, shot, movein }) {
  const SET = '#title [data-act=settings]', key = i => `papercut:life-time:slot${i}`, raw = i => J(`localStorage.getItem('${key(i)}')`), text = () => J('document.querySelector("dialog").textContent');
  const load = async () => { await b.send('Page.reload'); await sleep(500); await b.until('window.ready', 20000); await sleep(300); };
  ok('หน้าแรกครั้งแรกไม่มีคนตัวอย่าง ไม่มีกรอบโฟกัส', await J('life.sim.s.people.length===0&&document.activeElement===document.body&&!document.querySelector("dialog").open&&document.querySelector("#title").textContent.includes("เริ่มจากคนแรกของบ้าน")'));
  ok('หน้าแรกมีเลขเวอร์ชัน', await J('document.querySelector(".ttl-meta").textContent.includes("v'+VER+'")')); await audit('หน้าแรกครั้งแรก'); await sleep(600); await shot('title-new');
  await press(SET); await audit('ตั้งค่าหน้าแรก'); await shot('title-settings');
  ok('ตั้งค่าหน้าแรกมี 4 เรื่อง (ภาพ ลดการเคลื่อนไหว เสียงเอฟเฟกต์ เพลงประกอบ) ไม่มี FPS และโหมดเกม', await J('document.querySelectorAll("dialog .set-row").length===4&&!/FPS|โหมด|Stop/i.test(document.querySelector("dialog").textContent)'));
  await press('[data-act=quality][data-k=smooth]'); await press('[data-act=muteSfx]'); await press('[data-act=muteMusic]'); ok('เลือกภาพและแยกปิดเสียงเอฟเฟกต์กับเพลงได้', await J('life.scene.quality.mode==="smooth"&&document.querySelector("[data-act=quality][data-k=smooth]").ariaPressed==="true"&&document.querySelector("dialog [data-act=muteSfx]").getAttribute("aria-checked")==="false"&&document.querySelector("dialog [data-act=muteMusic]").getAttribute("aria-checked")==="false"'));
  await press('[data-act=muteSfx]'); await press('[data-act=muteMusic]'); await press('[data-act=shut]');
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
  await J('life.sim.s.money=1111;life.sim.s.day=12'); await press('[data-act=settings]'); ok('ตั้งค่าในเกมไม่มีคำว่า FPS และไม่มีสวิตช์หุ่นกระดาษ', !/FPS|Stop-Motion/i.test(await text()) && await J('!document.querySelector("[data-act=stopMotion]")')); await audit('ตั้งค่าในเกม');
  await press('[data-act=goHome]'); await sleep(900); ok('กลับหน้าแรกเห็นครอบครัวล่าสุด', await J('/วันที่ 12/.test(document.querySelector("#title").textContent)&&document.querySelectorAll(".ttl-cast canvas").length===2&&document.querySelector("#dock").hidden&&document.querySelector("#cam").hidden&&!document.querySelector("#toast").children.length')); await audit('หน้าแรกมีครอบครัว'); await shot('title');
  const one = await raw(1);
  await press('[data-act=families]'); await audit('ครอบครัวของฉัน 1/4'); await movein(); ok('ครอบครัวที่สองลงช่อง 2 ไม่ทับช่องแรก', await J('life.slot===1') && await raw(1) === one);
  await J('life.sim.s.money=2222'); await press('[data-act=settings]'); await press('[data-act=families]'); await audit('ครอบครัวของฉัน 2/4'); await shot('families');
  await press('[data-act=playSlot][data-slot="0"]'); await b.until('!document.querySelector("dialog").open', 4000); ok('สลับไปบ้านแรกได้เงินของบ้านแรก', await J('life.slot===0&&life.sim.s.day===12&&life.sim.s.money===1111'));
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
async function wave1({ b, J, ok, press, audit, shot, movein }) {
  ok('ไม่มี manifest PWA ค้างในหน้าเว็บ', await J('!document.querySelector("link[rel=manifest]")'));
  await movein();
  // เพลงโหมดสร้างบ้านและแผนที่
  await press('[data-act=build]'); await sleep(350);
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]');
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
  // สลับเล่นหลายครอบครัวในย่านเดียวกัน (Rotational Play)
  await J('life.sim.s.day=7;life.sim.s.money=6120;life.save()');
  await press('[data-act=build]'); await sleep(350);
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]');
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
  if (await J('Boolean(document.querySelector("#cam .tip"))')) await press('[data-act=camOk]');
  await press('[data-act=map]'); await sleep(300);
  await press('[data-act=mPickLot][data-id=lot_starter]'); await sleep(250);
  ok('แผนที่แสดงป้ายครอบครัวของเราและปุ่มสลับบ้าน', await J('Boolean(document.querySelector(".lot-badge.player")&&document.querySelector("[data-act=switchTownFam]"))'));
  await audit('แผนที่ย่านหลายครอบครัว'); await shot('town-map');
  await press('[data-act=switchTownFam]'); await b.until('!document.querySelector("dialog").open', 4000); await sleep(600);
  ok('สลับกลับบ้านแรกได้วันและเงินเดิม (ความต้องการแช่แข็ง)', await J('life.sim.s.day===7&&life.sim.s.money===6120&&life.sim.s.lotId==="lot_starter"'));
  ok('สลับบ้านแล้ว VRAM ยังต่ำกว่า 90 MB', await J('life.scene.stats().bytes < 90e6'));
}

// ตู้จดหมายโต้ตอบ 4 ทิศ (หางานจากหนังสือพิมพ์ + จ่ายบิล + ลาออกจากงาน)
async function mailboxFlow({ J, ok, press, hit, audit, shot, movein }) {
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
  ok('โปรไฟล์แสดงปุ่มลาออกจากงานและไม่มีปุ่มลัดสมัครงาน', await J('Boolean(document.querySelector("#tray [data-act=quitJobAsk]")) && !document.querySelector("#tray [data-act=jobs]")'));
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

mkdirSync('shots', { recursive: true });
const s = await serve(0), u = x => `${s.url.replace(/\/$/, '')}/?debug${x}`;
const only = process.argv.slice(2), run1 = (name, ...a) => (only.length && !only.includes(name) ? 0 : run(name, ...a)); // node tools/ui-check.mjs goals390 = เฉพาะสถานการณ์นั้น
const n = await Promise.all([
  run1('mailbox390', {}, u(''), mailboxFlow),
  run1('mailbox360', { w: 360, h: 640 }, u('&renderer=webgl'), mailboxFlow),
  run1('wave1_390', {}, u(''), wave1),
  run1('wave1_360', { w: 360, h: 640 }, u('&renderer=webgl'), wave1),
  run1('gpu390', {}, u(''), async t => { await t.audit('หน้าแรก'); await t.shot('title'); await t.movein(); await t.audit('บ้าน'); await t.shot('home'); await living(t); await camera(t); await pages(t); await night(t); }),
  run1('gl360', { w: 360, h: 640 }, u('&renderer=webgl'), async t => { await t.movein(); t.ok('ใช้ WebGL', await t.J('life.scene.kind') === 'webgl', await t.J('life.scene.kind')); await t.audit('บ้าน'); await t.shot('home'); await corners(t); await build(t); await living(t); await resume(t); }),
  run1('calm390', { h: 700, reduced: true }, u('&renderer=webgl'), async t => { await t.movein(); await build(t); await resume(t); await night(t); }),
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
  run1('slots390', { reduced: true }, u('&renderer=webgl'), families),
  run1('slots360', { w: 360, h: 640 }, u('&renderer=webgl'), families),
  run1('desk', { w: 1280, h: 800, dpr: 1 }, u(''), async t => { await t.movein(); await t.audit('บ้าน'); await t.shot('home'); await corners(t); await build(t); await resume(t); }),
]);
s.close(); const bad = n.reduce((a, b) => a + b, 0); console.log(bad ? `ไม่ผ่าน ${bad} ข้อ` : 'ผ่านทุกข้อ'); process.exit(bad ? 1 : 0);
