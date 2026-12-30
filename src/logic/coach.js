// First-time teaching: which step comes next. Pure logic: no Pixi, no DOM. Texts and the order of steps live in data/coach.json.
// A step passes as soon as the player has done it, in any order and by any road. Nothing here changes the rules, the money or the family save.
import { roomsOf, hasAction } from './goals.js';

export const BASICS = ['sleep', 'snack', 'use_toilet'];
const NOTES = ['meal', 'mood', 'speed', 'job', 'finish', 'go'];
const flags = (raw, keys) => Object.fromEntries(keys.filter(k => raw?.[k]).map(k => [k, 1]));

export const newCoach = (data, { slot = 0, family = '', path = 'built', replay = false } = {}) => ({ slot, family, path: data.ways[path] ? path : 'built', replay, off: false, end: false, done: {}, tips: {} });
// What comes back from the browser's storage may be anything.
export function readCoach(data, raw) {
  if (!raw || typeof raw !== 'object' || !data.ways[raw.path] || !Number.isInteger(raw.slot)) return null;
  return { slot: raw.slot, family: String(raw.family ?? ''), path: raw.path, replay: Boolean(raw.replay), off: Boolean(raw.off), end: Boolean(raw.end), done: flags(raw.done, NOTES), tips: flags(raw.tips, Object.keys(data.tips)) };
}
// Only a player's very first family is taught: not old saves, not a second family, not after "skip" or the last step.
export const wants = (coach, othersExist) => !othersExist && (!coach || (!coach.off && !coach.end));

export const missingBasics = sim => BASICS.filter(a => !hasAction(sim, a));
export const foodObject = (sim, data) => {
  const list = sim.s.objects.filter(o => !o.broken && !o.fire && sim.item(o).actions.some(a => data.food.includes(a)));
  return list.find(o => sim.item(o).actions.includes('snack')) || list[0] || null;
};
export const jobless = sim => sim.s.people.filter(p => p.age !== 'child' && !p.job && !p.away);

function passed(coach, sim, data, id) {
  if (coach.done[id]) return true;
  if (id === 'room') return coach.done.finish || roomsOf(sim).length > 0;
  if (id === 'door') return coach.done.finish || Object.values(sim.s.lot.openings).some(k => k === 'door' || k === 'archway');
  if (BASICS.includes(id)) return coach.done.finish || hasAction(sim, id);
  if (id === 'meal') return !foodObject(sim, data);
  if (id === 'job') return !jobless(sim).length;
  return false;
}
export function nextStep(coach, sim, data) {
  if (!coach || coach.off || coach.end) return null;
  return data.ways[coach.path].find(id => !passed(coach, sim, data, id)) || null;
}
export function note(coach, what) { if (!coach || coach.off || coach.end || coach.done[what] || !NOTES.includes(what)) return false; coach.done[what] = 1; return true; }
// The clock waits from the first minute until the first order or the first press on the speed buttons.
export const waits = (coach, step) => Boolean(coach && step && !coach.replay && !coach.done.go);
