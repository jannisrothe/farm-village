// The sowing plan of a village: which share of the fields each crop gets, season by season, and when each crop can be sown.
import { CROPS, SEASONS, SEASON_DAYS } from './data.js';
import { DAY, open, plotTiles, seasonOf, takes, bears } from './rules.js';
import { growsOn, tooCold, orderOf, forgetRests } from './village.js';
import { needed } from './needs.js';

/** Shares go in steps of a twentieth, which is 5%. */
export const WHOLE = 20;
/** The shares for a season, in twentieths. What is left over goes to what the village needs. */
export const sharesOf = (s, season = seasonOf(s).id) => s.plan?.[season] ?? {};
export const plannedIn = (s, season) => Object.values(sharesOf(s, season)).reduce((n, k) => n + k, 0);
export function setShare(s, season, crop, parts) {
  const list = { ...sharesOf(s, season) }, most = WHOLE - plannedIn(s, season) + (list[crop] ?? 0), n = Math.max(0, Math.min(most, parts));
  if (n) list[crop] = n; else delete list[crop];
  s.plan = { ...s.plan, [season]: list };
  forgetRests(s);
}
export function copyPlan(s, from, to) { s.plan = { ...s.plan, [to]: { ...sharesOf(s, from) } }; forgetRests(s); }
export function clearPlan(s, season) { s.plan = { ...s.plan, [season]: {} }; forgetRests(s); }
/** Takes over what grows now, rounded to 5%. */
export function planAsSown(s, season) {
  const n = {}, cells = s.plots.flatMap((p) => p.cells).map((c) => c.crop ?? c.plan).filter(Boolean);
  for (const k of cells) n[k] = (n[k] ?? 0) + 1;
  const parts = Object.entries(n).map(([k, m]) => ({ k, exact: (m / cells.length) * WHOLE })), list = Object.fromEntries(parts.map((o) => [o.k, Math.floor(o.exact)]));
  for (const o of parts.sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, WHOLE - Object.values(list).reduce((a, b) => a + b, 0))) list[o.k]++;
  s.plan = { ...s.plan, [season]: Object.fromEntries(Object.entries(list).filter(([, m]) => m)) };
  forgetRests(s);
}
/** Plots that go by the plan. Those where beans help the soil do so again afterwards. */
export const followers = (s) => s.plots.filter((p) => orderOf(p) === 'plan');
/** Every farm goes by the plan, or back to its order from before. */
export function followPlan(s, on) {
  for (const b of s.buildings) if (b.again === 'plan' && !on) { if (b.before === undefined) delete b.again; else b.again = b.before; delete b.before; }
  const all = s.buildings.filter((b) => s.plots.some((p) => p.farm === b.id));
  for (const p of s.plots) if (on && orderOf(p) !== 'plan') { if (p.again !== undefined) p.before = p.again; p.again = 'plan'; } else if (!on && orderOf(p) === 'plan') { if (p.before === undefined) delete p.again; else p.again = p.before; delete p.before; }
  if (on) for (const b of all) if (b.again !== 'plan') { if (b.again !== undefined) b.before = b.again; b.again = 'plan'; }
  forgetRests(s);
}
const cropOf = (c) => c.crop ?? c.plan;
/** Tiles of each crop on the plots that go by the plan, and how many there should be. */
function tally(s) {
  const plots = followers(s).filter((p) => !p.heal), cells = plots.flatMap((p) => p.cells).filter((c) => !c.cure), has = {};
  for (const c of cells) { const k = cropOf(c); if (k) has[k] = (has[k] ?? 0) + 1; }
  return { plots, all: cells.length, has };
}
/** What this plot should grow next so that the fields come closer to the plan, and on how many tiles. Null when nothing is needed. */
export function planned(s, p) {
  const { all, has } = tally(s), plan = sharesOf(s), bare = plotTiles(p).filter((_, i) => !cropOf(p.cells[i])), free = (k) => p.cells.length && plotTiles(p).some(([x, y], i) => !cropOf(p.cells[i]) && takes(k, x, y) && bears(p.cells[i], k));
  if (!bare.length) return null;
  // Crops that only grow in a few places come first there.
  const next = Object.keys(plan).filter((k) => open(s, k) && growsOn(p, k) && !tooCold(s, p, k) && free(k)).map((k) => ({ k, lacks: Math.round((plan[k] * all) / WHOLE) - (has[k] ?? 0), rare: (CROPS[k].land && CROPS[k].land !== 'home') || CROPS[k].river ? 1 : 0 }))
    .filter((o) => o.lacks >= 1).sort((a, b) => b.rare - a.rare || b.lacks - a.lacks)[0];
  return next ? { crop: next.k, tiles: next.lacks } : needed(s, p, Object.keys(plan));
}
/** The plan next to what really grows, crop by crop. why: what keeps them apart. */
export function planState(s, season) {
  const { plots, all, has } = tally(s), plan = sharesOf(s, season), now = season === seasonOf(s).id;
  return {
    all, heals: followers(s).reduce((n, p) => n + p.cells.filter((c) => p.heal || c.cure).length, 0),
    crops: Object.keys(CROPS).filter((k) => open(s, k) && (plan[k] || has[k] || s.plots.some((p) => growsOn(p, k)))).map((k) => {
      const share = plan[k] ?? 0, want = (share * all) / WHOLE, tiles = has[k] ?? 0, room = plots.reduce((n, p) => n + (growsOn(p, k) ? plotTiles(p).filter(([x, y]) => takes(k, x, y)).length : 0), 0);
      let why = null;
      if (share && season === 'winter' && !CROPS[k].hardy && !plots.some((p) => growsOn(p, k) && !tooCold({ hour: winter(), buildings: s.buildings, plots: s.plots }, p, k))) why = 'cold';
      else if (share && all && room < want * 0.95) why = 'land';
      else if (now && share && plots.length && plots.every((p) => !growsOn(p, k) || tooCold(s, p, k))) why = 'cold';
      return { k, share, tiles, real: all ? tiles / all : 0, room: all ? room / all : 0, why };
    }),
  };
}
const long = () => SEASON_DAYS * DAY, winter = () => SEASONS.findIndex((o) => o.id === 'winter') * long();
/** When a crop can be sown. until: the last full day of autumn on which seeds still ripen before winter, null for crops that don't mind the cold. */
export const sowTimes = (k) => ({ seasons: SEASONS.map((o) => ({ id: o.id, state: o.id === 'winter' && !CROPS[k].hardy ? 'cold' : CROPS[k].best === o.id ? 'best' : 'fine' })), until: CROPS[k].hardy ? null : Math.floor((long() - CROPS[k].hours) / DAY) });
/** Which day of the season it is, from 1, and how many hours are left. */
export const dayOfSeason = (s) => ({ day: Math.floor((s.hour % long()) / DAY + 1e-9) + 1, of: SEASON_DAYS, left: long() - (s.hour % long()) });
