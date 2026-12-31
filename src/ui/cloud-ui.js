// Online save window: sign in, status, and the choice between two saves. The rules live in core/cloud.js.
import { icon } from '../render/icons.js';

function h(tag, props = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v);
  }
  el.append(...children.filter(Boolean));
  return el;
}
const baht = n => `${Math.round(Number(n) || 0).toLocaleString('en-US')}\u00a0บ.`;
function when(iso) {
  const d = new Date(iso);
  return !iso || Number.isNaN(d.getTime()) ? '' : d.toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// One short line for the buttons that open this window.
export function cloudLine({ phase, busy }, risky = false) {
  if (phase === 'signed_out') return risky ? 'กันเซฟหาย' : 'เล่นต่อเครื่องอื่นได้';
  if (phase === 'conflict') return 'เจอเซฟแล้ว แตะเพื่อเลือก';
  if (phase === 'checking' || busy) return 'กำลังตรวจ';
  if (phase === 'error') return 'ต่อเน็ตไม่ได้';
  if (phase === 'empty') return 'ยังไม่มีเซฟออนไลน์';
  return 'เปิดอยู่';
}

// local() = meta of the families on this device, or null. onTake(state) puts the online families here; false = refused.
export function createCloudPanel({ cloud, local, onTake, risky = false }) {
  const el = h('section', { class: 'cloud', 'aria-label': 'เซฟออนไลน์' });
  let ask = '', note = '', drawn = '', form = null;
  const text = (value, cls = 'cl-text') => h('p', { class: cls, text: value });
  const button = (act, label, onClick, cls = 'wide') => h('button', { type: 'button', class: cls, 'data-act': act, text: label, onClick });
  const go = next => { ask = next; note = ''; draw(true); };

  async function job(run, done = '') {
    ask = ''; note = '';
    const r = await run();
    if (r?.ok && done && !r.conflict) note = done;
    else if (r && !r.ok && r.code === 'RATE') note = r.error;
    draw(true);
  }

  function buildForm() {
    const email = h('input', { id: 'clEmail', class: 'cl-input', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false' });
    const pass = h('input', { id: 'clPass', class: 'cl-input', type: 'password', autocomplete: 'current-password', minlength: '6' });
    const send = async how => { if (!cloud.get().busy && (await cloud[how](email.value, pass.value))?.ok) pass.value = ''; };
    const error = h('p', { class: 'danger-bar cl-error', role: 'alert' });
    const signIn = h('button', { type: 'submit', class: 'main wide', 'data-act': 'cloudSignIn' }), signUp = button('cloudSignUp', 'สมัครบัญชีใหม่', () => send('signUp'));
    const node = h('form', { class: 'cl-form', novalidate: 'novalidate', onSubmit: e => { e.preventDefault(); send('signIn'); } }, [
      risky ? h('p', { class: 'danger-bar cl-error', text: 'เบราว์เซอร์นี้อาจล้างเซฟในเครื่องเอง เข้าสู่ระบบเพื่อเก็บหรือดึงเซฟกลับ' }) : null,
      text('เก็บครอบครัวทุกบ้านไว้ออนไลน์ แล้วเล่นต่อจากเครื่องอื่นได้ ใช้บัญชีเดียวกับเกมอื่นของ Bothklon'),
      h('label', { for: 'clEmail', text: 'อีเมล' }), email,
      h('label', { for: 'clPass', text: 'รหัสผ่าน (อย่างน้อย 6 ตัว)' }), pass,
      error, signIn, signUp,
      text('ไม่เข้าสู่ระบบก็เล่นได้ครบเหมือนเดิม อีเมลและเซฟจะเก็บบนเซิร์ฟเวอร์ของเกม', 'note'),
    ]);
    return { node, update(info) {
      error.textContent = info.busy ? '' : info.error; error.hidden = !error.textContent;
      signIn.textContent = info.busy ? 'รอสักครู่' : 'เข้าสู่ระบบ'; signIn.disabled = signUp.disabled = info.busy;
    } };
  }

  function card(name, meta, small, tip, action) {
    const rows = meta.unread ? [h('li', {}, [h('b', { text: meta.name || 'ครอบครัว' }), h('span', { text: baht(meta.cash) })])]
      : meta.families.map(f => h('li', {}, [h('b', { text: f.homes > 1 ? `${f.name} · ย่าน ${f.homes} บ้าน` : f.name }), h('span', { text: `วันที่ ${f.day} · ${baht(f.money)}` })]));
    return h('div', { class: `cl-card${tip ? ' is-tip' : ''}` }, [h('div', { class: 'cl-name' }, [h('b', { text: name }), tip ? h('i', { text: 'แนะนำ' }) : null]), small ? text(small, 'note') : null, h('ul', {}, rows), action]);
  }
  const confirm = (warn, act, label, run, back = 'ย้อนกลับ') => [h('div', { class: 'danger-bar', text: warn }), button(act, label, run, 'wide danger-solid'), button('cloudNo', back, () => go(''))];

  function take() {
    ask = '';
    if (cloud.takeCloud(onTake)) return;
    note = 'เครื่องนี้มีที่ว่างไม่พอ เซฟเดิมในเครื่องยังอยู่ครบ'; draw(true);
  }
  function conflict({ cloud: other }) {
    const mine = local(), at = when(other.updatedAt);
    if (ask === 'take') return confirm('ครอบครัวทั้งหมดในเครื่องนี้จะถูกแทนด้วยเซฟออนไลน์ รวมถึงรูปในอัลบั้มของบ้านที่ถูกแทน กู้คืนไม่ได้', 'cloudTakeYes', 'ยืนยัน ใช้เซฟออนไลน์', take);
    if (ask === 'keep') return confirm('เซฟออนไลน์จะถูกแทนด้วยครอบครัวในเครื่องนี้ กู้คืนไม่ได้', 'cloudKeepYes', 'ยืนยัน ใช้เซฟในเครื่องนี้', () => job(cloud.keepLocal, 'บันทึกขึ้นออนไลน์แล้ว'));
    const tip = other.recommended === 'cloud' && Boolean(other.state);
    const out = [text(mine ? 'เซฟสองชุดไม่ตรงกัน จะเล่นชุดไหนต่อ' : 'เจอครอบครัวที่เก็บไว้ออนไลน์')];
    out.push(card('ออนไลน์', other.meta, at && `บันทึก ${at}`, tip, other.state
      ? button('cloudTake', 'ใช้เซฟออนไลน์', () => (mine ? go('take') : take()), tip ? 'main wide' : 'wide')
      : text(other.newer ? 'มาจากเกมรุ่นใหม่กว่า รีเฟรชหน้าเกมเพื่ออัปเดตก่อน' : 'เซฟออนไลน์ชุดนี้เปิดไม่ได้')));
    if (mine) out.push(card('ในเครื่องนี้', mine, '', false, other.newer ? null : button('cloudKeep', 'ใช้เซฟในเครื่องนี้', () => go('keep'))));
    return out;
  }

  function signedIn(info) {
    const { phase } = info, out = [];
    if (phase === 'checking') return [text('กำลังตรวจเซฟออนไลน์')];
    if (ask === 'delete') return confirm('เซฟออนไลน์ของ Life Time จะหายถาวร ครอบครัวในเครื่องนี้ยังอยู่', 'cloudDeleteYes', 'ยืนยัน ลบเซฟออนไลน์', () => job(cloud.deleteCloud, 'ลบเซฟออนไลน์แล้ว'), 'ไม่ลบ');
    const mine = local();
    if (phase === 'conflict') out.push(...conflict(info));
    else if (phase === 'error') out.push(button('cloudSync', 'ลองใหม่', () => job(cloud.syncNow), 'main wide'));
    else if (phase === 'empty') {
      out.push(text(mine ? 'ยังไม่มีเซฟเกมนี้ออนไลน์ แตะปุ่มด้านล่างเพื่อเริ่มเก็บ' : 'ยังไม่มีเซฟเกมนี้ออนไลน์ สร้างครอบครัวแล้วกลับมาเก็บได้เลย'));
      if (mine) out.push(button('cloudSync', 'เก็บขึ้นออนไลน์', () => job(cloud.syncNow, 'บันทึกขึ้นออนไลน์แล้ว'), 'main wide'));
    } else {
      const at = when(info.savedAt);
      out.push(h('div', { class: 'cl-ok' }, [h('b', { text: info.dirty ? 'มีเรื่องใหม่รอเก็บ' : 'เซฟตรงกันแล้ว' }), text(info.dirty ? 'เก็บให้เองเมื่อขึ้นวันใหม่หรือพับหน้าเกม' : 'ครอบครัวทุกบ้านอยู่บนออนไลน์แล้ว'), at ? text(`เก็บล่าสุด ${at}`, 'note') : null]));
      out.push(button('cloudSync', info.dirty ? 'เก็บขึ้นออนไลน์ตอนนี้' : 'ตรวจเซฟออนไลน์', () => job(cloud.syncNow, 'เซฟตรงกันแล้ว'), 'main wide'));
    }
    if (info.error) out.push(h('p', { class: 'danger-bar cl-error', role: 'alert', text: info.error }));
    if (note) out.push(h('p', { class: 'cl-text', role: 'status', text: note }));
    if (ask) return out;
    out.push(text('รูปในอัลบั้มยังเก็บเฉพาะในเครื่องนี้', 'note'));
    if (phase === 'synced' || (phase === 'conflict' && !mine)) out.push(button('cloudDelete', 'ลบเซฟออนไลน์', () => go('delete'), 'wide danger'));
    out.push(button('cloudSignOut', 'ออกจากระบบ', () => job(cloud.signOut)), text(`เข้าสู่ระบบด้วย ${info.email} ถ้าออกจากระบบ เกมอื่นของ Bothklon ในเบราว์เซอร์นี้จะออกด้วย`, 'note'));
    return out;
  }

  function draw(force = false) {
    const info = cloud.get();
    if (info.phase === 'signed_out') { // the form stays in place, so typed text is kept after a wrong password
      if (drawn !== 'form') { form = buildForm(); el.replaceChildren(form.node); drawn = 'form'; ask = note = ''; }
      return form.update(info);
    }
    const key = [info.phase, info.busy, info.dirty, info.error, info.savedAt, info.cloud?.updatedAt].join('|');
    if (!force && key === drawn) return;
    if (info.phase !== 'conflict' && (ask === 'take' || ask === 'keep')) ask = '';
    drawn = key;
    el.replaceChildren(...signedIn(info).filter(Boolean));
    if (info.busy) for (const b of el.querySelectorAll('button')) b.disabled = true;
  }
  draw();
  return { el, update: () => draw() };
}

// empty: no family on this device, so a returning player is looking for the way back.
export const cloudButton = (info, { risky = false, empty = false } = {}) => `<button class="wide cl-open${info.phase === 'conflict' ? ' is-alert' : ''}" data-act="cloud">${icon('cloud', 20)}<span>${empty && info.phase === 'signed_out' ? 'ดึงเซฟออนไลน์กลับ <small>ถ้าเคยเก็บไว้</small>' : `เซฟออนไลน์ <small>${cloudLine(info, risky)}</small>`}</span></button>`;
