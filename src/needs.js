// What a village uses up, followed back to the field: families, customers, orders, boats and workshops.
import { CROPS, GOODS, BUILDINGS, makesOf, mixOf, partsOf } from './data.js';
import { step } from './upgrades.js';
import { homes, livedIn, open, plotTiles, takes, yieldOf } from './rules.js';
import { between, buyers, inns, shopsOf, pricesOf, sells } from './shop.js';
import { asked } from './valley.js';
import { stopsOf } from './trade.js';
import { PROJECTS, lacking } from './projects.js';
import { needsOf, extrasOf, workersOf, growsOn, tooCold, MEALS } from './village.js';

/** So many days are looked ahead. Most crops are ripe within that time, and fresh food keeps that long. */
export const AHEAD = 3;
// Part of the day a workshop really works. The rest goes into waiting for carriers.
const BUSY = 0.6;
/** How many steps lie between the field and a good. */
const DEEP = {};
const RECIPES = Object.keys(BUILDINGS).flatMap((type) => BUILDINGS[type].recipes ?? [makesOf({ type })].filter(Boolean));
const deep = (k) => (DEEP[k] ??= Math.max(0, ...RECIPES.filter((m) => m.to === k).flatMap((m) => partsOf(m).map(([from]) => deep(from) + 1))));

/** For every crop: how much is used in the next days, and how much is there, on the way or growing. */
export function balance(s) {
  const need = {}, has = {}, growing = {}, add = (list, k, n) => { list[k] = (list[k] ?? 0) + n; };
  for (const k of Object.keys(s.goods)) add(has, k, s.goods[k].n);
  for (const b of s.buildings) for (const pile of [b.store, b.table, b.landed]) for (const [k, o] of Object.entries(pile ?? {})) add(has, k, o.n);
  for (const p of s.people) for (const o of [p.cart, p.bag]) if (o?.good && o.n) add(has, o.good, o.n);
  for (const c of s.plots.flatMap((p) => p.cells)) { const k = c.crop ?? c.plan; if (k && !c.cure) add(growing, k, yieldOf(s, k)); }
  const shops = s.buildings.filter((b) => b.built >= 1 && workersOf(s, b).length).map((b) => ({ b, mix: mixOf(b) })).filter((o) => o.mix.length);
  const made = new Set(shops.flatMap((o) => o.mix.map(({ m }) => m.to))), grown = new Set(Object.keys(CROPS).filter((k) => open(s, k) && s.plots.some((p) => growsOn(p, k))));
  // Families take whatever there is of the things they like, so each of these gets an equal part.
  for (const b of homes(s)) if (livedIn(s, b)) for (const o of [...needsOf(s, b), ...extrasOf(b).map((x) => ({ any: x.any, n: x.eats, kinds: 1 }))]) {
    const from = o.any.filter((k) => made.has(k) || grown.has(k) || has[k] >= 1);
    for (const k of from) add(need, k, (o.n * o.kinds * AHEAD) / from.length);
  }
  for (const b of shopsOf(s)) {
    const come = (24 / between(s, b)) * AHEAD, known = Object.keys(pricesOf(s, b).known).filter((k) => sells(s, k, b) && !GOODS[k].meal), many = (1 + Math.min(3, 1 + s.stage)) / 2;
    for (const k of known) add(need, k, come * Math.min(1, many / known.length) * (step(b).basket ?? 1) * Math.min(16, (16.5 * (1 + 0.4 * s.stage)) / GOODS[k].price) * (buyers(s, k, b) / 10));
  }
  if (s.place === 'home') {
    const come = (24 / between(s)) * AHEAD;
    const meals = MEALS.filter((k) => made.has(k) && !s.hold[k]);
    if (inns(s).length) for (const k of meals) add(need, k, ((come / 1.6) * 2 * (buyers(s, k) / 10)) / meals.length);
    for (const o of s.orders ?? []) if (o.taken) add(need, o.good, o.n);
  }
  for (const [k, n] of Object.entries(asked(s))) add(need, k, n);
  for (const b of s.buildings) {
    if (PROJECTS[b.type] && b.built < 1) for (const [k, n] of lacking(b)) add(need, k, n);
    for (const id of new Set((b.trips ?? []).filter((t) => t.go || t.when !== 'hand').flatMap((t) => stopsOf(b, t)))) for (const [k, n] of Object.entries(b.plans[id].sell)) add(need, k, n);
  }
  // From the finished goods back to the field: what is missing has to be made, as far as the workshops manage.
  for (const k of Object.keys(GOODS).sort((a, b) => deep(b) - deep(a))) {
    const lack = (need[k] ?? 0) - (has[k] ?? 0);
    if (CROPS[k] || lack <= 0) continue;
    const makers = shops.flatMap(({ b, mix }) => mix.filter(({ m }) => m.to === k).map(({ m, share }) => ({ m, most: ((workersOf(s, b).length * 24 * AHEAD * BUSY) / (m.hours * (step(b).speed ?? 1))) * share })));
    const all = makers.reduce((n, o) => n + o.most * o.m.gives, 0), part = all ? Math.min(1, lack / all) : 0;
    for (const { m, most } of makers) for (const [from, n] of partsOf(m)) add(need, from, most * part * n);
  }
  return Object.fromEntries(Object.keys(CROPS).map((k) => [k, { need: need[k] ?? 0, has: (has[k] ?? 0) + (growing[k] ?? 0) }]));
}
const cover = (o) => o.has / o.need;
/** With so many times of what is used, a crop is not sown any more. */
const PLENTY = 2;
/** not: crops that are left out. What this plot should grow so that the village has as much as it uses, and on how many tiles. Null when there is plenty of everything that grows here. */
export function needed(s, p, not = []) {
  const bare = plotTiles(p).filter((_, i) => !p.cells[i].crop && !p.cells[i].plan);
  const can = Object.keys(CROPS).filter((k) => !not.includes(k) && open(s, k) && growsOn(p, k) && !tooCold(s, p, k) && (!bare.length || bare.some(([x, y]) => takes(k, x, y))));
  if (!can.length) return null;
  const list = balance(s), rank = (k) => cover(list[k]), used = can.filter((k) => list[k].need > 0 && cover(list[k]) < PLENTY).sort((a, b) => rank(a) - rank(b));
  if (!used.length) return null;
  // Tiles next to fresh seeds get the same crop, unless something else is missing much more.
  const fresh = new Set(p.cells.filter((o) => !o.cure && (o.plan || (o.crop && !o.ripe && o.growth < 0.5))).map((o) => o.plan ?? o.crop)), here = used.find((k) => fresh.has(k));
  const crop = here && rank(here) < Math.min(1, rank(used[0]) + 0.5) ? here : used[0], { need, has } = list[crop];
  return { crop, tiles: Math.max(p.w, Math.ceil((need * (has < need ? 1 : PLENTY) - has) / yieldOf(s, crop))) };
}
/** What these plots could grow and the village has too little of, scarcest first. */
export function shortOf(s, plots) {
  const list = balance(s);
  return Object.keys(CROPS).filter((k) => open(s, k) && list[k].need >= 1 && cover(list[k]) < 1 && plots.some((p) => growsOn(p, k))).sort((a, b) => cover(list[a]) - cover(list[b])).map((k) => ({ crop: k, ...list[k] }));
}
