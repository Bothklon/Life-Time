// Which line of the written story fits this moment. Pure rules: no Pixi, no DOM, texts stay in data/narrative.json.
export const CAPTION_MAX = 80;
export const CAPTION_ORDER = ['moveIn', 'party', 'promotion', 'baby', 'dinner', 'guest', 'night', 'default'];
const EATING = new Set(['eat', 'grab_plate', 'share_meal', 'heat_meal', 'snack', 'dessert_snack']);
const FREELANCE = { paint: 'art', harvest: 'garden' };
const EVENING = /มื้อเย็น|คืนนี้/; // lines that name the evening wait until 16:00

export const freelanceKind = action => (Object.hasOwn(FREELANCE, action) ? FREELANCE[action] : null);
export const freelanceEvent = kind => ev => ev?.trigger?.phase === 'freelance' && ev.trigger.kind === kind;

/** Lines for a low need: the trait's own lines (or the default ones) plus every line for a strong personality. */
export function needLines(node, person) {
  if (!node) return [];
  const lines = [...(node[person?.trait] || node.default || [])];
  for (const [axis, v] of Object.entries(person?.personality || {})) {
    const extra = v >= 7 ? node[`${axis}_high`] : v <= 2 ? node[`${axis}_low`] : null;
    if (Array.isArray(extra)) lines.push(...extra);
  }
  return lines;
}

const busyEating = p => p.cur?.phase === 'do' && EATING.has(p.cur.action);
/** What is going on in the house right now, as { key: vars } for every caption group that fits. */
export function captionMoments(sim) {
  const s = sim.s, home = s.people.filter(p => !p.away), out = { default: {} };
  const guests = (s.guests || []).filter(g => (g.mode === 'visit' || g.mode === 'party') && !g.leaving && sim.indoor(Math.round(g.x), Math.round(g.y)));
  const star = s.people.find(p => p.promotedDay === s.day);
  if (s.day === (s.lotDay || 1)) out.moveIn = {};
  if (s.goals?.party) out.party = {};
  if (star) out.promotion = { name: star.name };
  if (s.objects.some(o => o.baby)) out.baby = {};
  if ([...home, ...guests].filter(busyEating).length >= 2) out.dinner = {};
  if (guests.length) out.guest = { guest: guests[0].name };
  if (s.min >= 1260 || s.min < 300) out.night = {};
  return out;
}

const VAR = /\{(\w+)\}/g;
export function fillCaption(line, vars, max = CAPTION_MAX) {
  const put = v => String(line)
    .replace(/บ้าน\{family\}/g, () => (!v.family ? 'บ้านเรา' : v.family.startsWith('บ้าน') ? v.family : `บ้าน${v.family}`))
    .replace(VAR, (_, k) => v[k] ?? '').replace(/\s+/g, ' ').trim();
  const v = Object.fromEntries(Object.entries(vars).map(([k, x]) => [k, String(x ?? '').replace(/[{}]/g, '').trim()]));
  let text = put(v);
  // Too long: shorten the longest name, never the sentence around it.
  for (let guard = 0; text.length > max && guard < 200; guard++) {
    const k = Object.keys(v).filter(x => String(line).includes(`{${x}}`)).sort((a, b) => v[b].length - v[a].length)[0];
    if (!k || v[k].length < 2) break;
    v[k] = `${v[k].replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    if (v[k] === '…') break;
    text = put(v);
  }
  return text.slice(0, max).trim();
}

/** The caption a new photo starts with. The player can still change it in the album. */
export function captionFor(sim, texts, rand = Math.random) {
  if (!texts) return '';
  const now = captionMoments(sim), s = sim.s, base = { day: s.day, family: (s.familyName || '').trim() };
  for (const key of CAPTION_ORDER) {
    if (!now[key]) continue;
    const vars = { ...base, ...now[key] };
    const lines = (texts[key] || []).filter(l => (s.min >= 960 || !EVENING.test(l)) && [...l.matchAll(VAR)].every(m => String(vars[m[1]] ?? '') !== ''));
    if (lines.length) return fillCaption(lines[Math.min(lines.length - 1, Math.floor(rand() * lines.length))], vars);
  }
  return '';
}
