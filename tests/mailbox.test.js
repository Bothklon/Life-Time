import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { MAILBOX_ICONS, MAILBOX_SIZE, mailboxKey, mailboxModel, mailboxPos } from '../src/render/mailbox.js';
import { ICONS } from '../src/render/icons.js';

const data = load();

test('both Cozy and Classic start unemployed, while saved jobs remain intact', () => {
  for (const preset of ['cozy', 'classic']) {
    const st = freshState(data, data.people.start, 10, preset);
    assert.ok(st.people.every(p => p.job === null), `${preset} starts without jobs`);
    const s = new Sim(data, st);
    assert.equal(s.jobTitle(s.person(0)), 'ยังไม่สังกัดงาน');
  }
  // Old saves that already hold active careers load cleanly without wiping jobs
  const s = new Sim(data, freshState(data, data.people.start, 11, 'cozy'));
  assert.equal(s.changeJob(0, 'military').ok, true);
  const loaded = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s))));
  assert.equal(loaded.people[0].job.id, 'military');
  assert.equal(loaded.people[1].job, null);
});

test('quitJob clears active career, blocks invalid cases, and allows re-applying', () => {
  const s = new Sim(data, freshState(data, data.people.start, 12, 'cozy'));
  assert.equal(s.quitJob(0).ok, false);
  assert.equal(s.changeJob(0, 'business').ok, true);
  s.person(0).job.level = 5;
  s.person(0).away = true;
  assert.equal(s.quitJob(0).ok, false, 'cannot quit while away at work');
  s.person(0).away = false;
  s.drain();
  const r = s.quitJob(0);
  assert.equal(r.ok, true);
  assert.equal(r.job, 'business');
  assert.equal(r.level, 5);
  assert.equal(s.person(0).job, null);
  assert.ok(s.drain().some(e => e.type === 'jobQuit' && e.job === 'business' && e.level === 5));
  assert.equal(s.changeJob(0, 'business').ok, true);
  assert.equal(s.person(0).job.level, 1, 're-applying restarts at rank 1');
});

test('classic job market separates mailbox newspaper (1/day) from computer (3/day)', () => {
  const s = new Sim(data, freshState(data, data.people.start, 13, 'classic'));
  const p = s.person(0);
  s.s.min = 500;
  assert.equal(s.dailyJobs(p, 'newspaper').length, 1);
  // Add a working computer: mailbox still offers 1 newspaper job while computer offers 3
  s.s.objects.push({ id: 999, type: 'computer', x: 1, y: 1, rot: 0 });
  const newsJobs = s.dailyJobs(p, 'newspaper');
  const pcJobs = s.dailyJobs(p, 'computer');
  assert.equal(newsJobs.length, 1);
  assert.equal(pcJobs.length, 3);
  assert.equal(pcJobs[0], newsJobs[0]);
  // Applying via newspaper rejects PC-only slot, while computer accepts it
  assert.equal(s.changeJob(0, pcJobs[1], 'newspaper').ok, false);
  assert.equal(s.changeJob(0, pcJobs[1], 'computer').ok, true);
});

test('mailboxState tracks unemployed newspaper, classic daily paper, and bill urgency stages', () => {
  const s = new Sim(data, freshState(data, data.people.start, 14, 'cozy'));
  assert.deepEqual(s.mailboxState(), { news: true, bill: null });
  s.changeJob(0, 'military');
  assert.deepEqual(s.mailboxState(), { news: true, bill: null }, 'second adult still unemployed');
  s.changeJob(1, 'science');
  assert.deepEqual(s.mailboxState(), { news: false, bill: null }, 'everyone employed in cozy');
  s.s.bills = { amount: 500, daysLeft: 3 };
  assert.deepEqual(s.mailboxState(), { news: false, bill: 'white' });
  s.s.bills.daysLeft = 2;
  assert.deepEqual(s.mailboxState(), { news: false, bill: 'yellow' });
  s.s.bills.daysLeft = 1;
  assert.deepEqual(s.mailboxState(), { news: false, bill: 'red' });
  s.quitJob(0);
  assert.deepEqual(s.mailboxState(), { news: true, bill: 'red' }, 'newspaper returns after quitting');
  s.s.money = 1000;
  assert.equal(s.payBills().ok, true);
  assert.deepEqual(s.mailboxState(), { news: true, bill: null });
});

test('mailbox model, 32 cache keys, icons, and sidewalk placement across all 12 lots', () => {
  assert.equal(ICONS.mailbox, MAILBOX_ICONS.mailbox);
  assert.equal(ICONS.newspaper, MAILBOX_ICONS.newspaper);
  const keys = new Set();
  for (const news of [false, true]) {
    for (const bill of [null, 'white', 'yellow', 'red']) {
      const m = mailboxModel({ news, bill });
      assert.equal(m.w, MAILBOX_SIZE.w);
      assert.equal(m.d, MAILBOX_SIZE.d);
      assert.ok(m.parts.length >= 6);
      const maxH = Math.max(...m.parts.map(p => p.b[5]));
      assert.ok(maxH >= 1.15 && maxH <= 1.36, `height ${maxH} in expected range`);
      for (let rot = 0; rot < 4; rot++) keys.add(mailboxKey({ news, bill }, rot));
    }
  }
  assert.equal(keys.size, 32);

  // Every lot places the mailbox strictly on the non-buildable front sidewalk strip and clear of the gate & fountain
  for (const lot of data.home.neighborhood) {
    const pos = mailboxPos(lot);
    assert.ok(pos.y >= lot.rows - 1 + MAILBOX_SIZE.d / 2 - .05 && pos.y <= lot.rows - MAILBOX_SIZE.d / 2 + .05, `${lot.id} y on sidewalk`);
    assert.ok(pos.x >= .6 && pos.x < lot.gate.x, `${lot.id} left of gate`);
    if (lot.theme === 'fountain') assert.ok(Math.abs(pos.x - 1.4) > 1.5, `${lot.id} clear of sidewalk fountain`);
  }
});

test('empty-lot 7-day economy starting unemployed can pay Day 4 bill without repo', () => {
  // Single adult moves onto empty lot, spends almost entire budget building basics, applies on Day 1 via mailbox
  const adult = { ...structuredClone(data.people.newMember), name: 'มีนา', age: 'adult' };
  const s = new Sim(data, freshState(data, [adult], 21, 'cozy', { lotId: 'lot_empty' }));
  assert.equal(s.person(0).job, null);
  // Spend down to tight cash (400 B) with starter home worth ~10,000 B
  s.s.money = 400;
  // Apply on Day 1 via mailbox newspaper for entry-level military job (250 B/day, first shift Day 2)
  assert.equal(s.changeJob(0, 'military', 'newspaper').ok, true);
  let repoHit = false;
  for (let d = 1; d <= 7; d++) {
    s.s.day = d;
    const p = s.person(0);
    Object.assign(p.needs, { hunger: 85, energy: 85, clean: 85, bladder: 85, fun: 85, social: 85 });
    // Simulate working each eligible workday (Days 2, 3, 4, 5 in Cozy)
    if (d >= 2 && s.worksToday(p)) {
      p.away = true; p.shift = 360; s.comeHome(p);
    }
    if (d === 4) {
      s.newDay(); // triggers Day 4 bill
      assert.ok(s.s.bills && s.s.bills.amount > 0, 'Day 4 bill arrived');
      assert.ok(s.s.money >= s.s.bills.amount, `cash ${s.s.money} covers Day 4 bill ${s.s.bills.amount}`);
      assert.equal(s.payBills().ok, true);
    }
    if (s.drain().some(e => e.type === 'repoDue' || e.type === 'repo')) repoHit = true;
  }
  assert.equal(repoHit, false, 'applying Day 1 covers Day 4 bill without repo');
});
