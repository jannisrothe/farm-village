// Village life: who works where, what is carried where, and what families need.
import { W, H, cell, TREES, placeAt } from './map.js';
import { cartOf, step } from './upgrades.js';
import { CROPS, STAGES, GOODS, OUTSIDE, BUILDINGS, NEEDS, EXTRAS, PRETTY, LODGE_REACH, ABROAD, PINCH, FINER, makesOf, mixOf, outputsOf, partsOf, addsOf, riseOf } from './data.js';
import { knows, studied } from './town.js';
import { is, shipments } from './valley.js';
import { needed } from './needs.js';
import { planned } from './plan.js';
import { wild, closeTo, BARE } from './nature.js';
import { lay as pile, ageOf } from './fresh.js';
import { isShop, shopsOf, sells } from './shop.js';
import { toSell, traderWork, cartRoom } from './trade.js';
import { DAY, WORK, book, seasonOf, ready, room, stored, sum, homes, familyOf, cartsOf, nameOf, wellNear, doorOf, besideDoor, plotTiles, soilOf, spent, bears, ways, grown, hired, go, reach, send, barnFor, tell, slow, sow, livedIn, foodFor, open, takes, underGlass, linkOf, treesOn, freeTiles, troubleOf, goFell, outside, yieldOf } from './rules.js';

export const sellable = Object.keys(GOODS).filter((k) => GOODS[k].sell);
/** Meals are served at the inn, everything else is sold at the farm shop. */
export const MEALS = sellable.filter((k) => GOODS[k].meal);
/** Bowls of one meal that stand ready for guests, as long as you set no other number. */
export const TABLE = 60;
export const tableOf = (b) => b.limit ?? TABLE;
const hosts = (s, b) => BUILDINGS[b.type].inn && s.place === 'home';
/** Whether guests can eat this meal here. */
const serves = (s, b, good) => GOODS[good].meal && hosts(s, b) && !s.hold[good];
/** Bowls of a meal that families still lack in the barn, without what is on the way there. */
const forKin = (s, good) => Math.max(0, reserveOf(s, good) - s.goods[good].n - s.buildings.reduce((n, b) => n + (BUILDINGS[b.type].inn ? b.store?.[good]?.n ?? 0 : 0), 0) - s.people.reduce((n, p) => n + (p.cart?.good === good && p.trip?.leg === 'back' ? p.cart.n : 0), 0));
const FOOD = Object.keys(GOODS).filter((k) => GOODS[k].food);
const byId = (s, id) => s.buildings.find((b) => b.id === id);
const no = (why) => ({ ok: false, why });

// ---------- stores ----------
/** How much of something lies in a building. All barns share one store. */
export const have = (s, b, good) => (b.type !== 'barn' ? b.store?.[good]?.n ?? 0 : OUTSIDE.includes(good) ? s[good] : s.goods[good].n);
function take(s, b, good, n) {
  if (b.type === 'barn' && OUTSIDE.includes(good)) { s[good] -= n; return { q: 70 }; }
  // Whatever leaves a landing stage by cart came with a boat.
  const from = b.type === 'barn' ? s.goods[good] : (b.landed ?? b.store)[good], at = OUTSIDE.includes(good) ? undefined : ageOf(s, good, from, n);
  from.n = Math.max(0, from.n - n);
  return { q: from.q, at };
}
function put(s, b, good, n, q, at) {
  if (serves(s, b, good)) {
    // Meals stay at the inn. Only what families still lack goes to the barn: once the tables are half full, or first when food is short.
    const table = (b.table ??= {})[good] ??= { n: 0, q }, kin = Math.min(n, forKin(s, good)), half = foodFor(s) ? Math.max(0, tableOf(b) / 2 - table.n) : 0;
    const some = n === 0 || !outputsOf(b).includes(good) ? n : Math.min(n - Math.min(kin, Math.max(0, n - half)), Math.max(0, tableOf(b) - table.n));
    pile(s, good, table, some, q, at); n -= some;
    if (n <= 0) return;
  }
  if (b.type !== 'barn') { pile(s, good, b.store[good] ??= { n: 0, q }, n, q, at); return; }
  if (OUTSIDE.includes(good)) { s[good] += Math.round(n); return; }
  const fit = Math.max(0, Math.min(n, room(s) - stored(s)));
  pile(s, good, s.goods[good], fit, q, at);
  if (n > fit + 0.5) { const [x, y] = doorOf(b); tell(x, y, 'The barn is full. Some goods are lost', 'done'); }
}
// How many homes of each kind there are. Within one step of the simulation that is asked thousands of times, so it is only counted once.
const counts = new WeakMap();
let counting = false;
export const countOnce = (on) => { counting = on; };
const count = (s, tier) => {
  let o = counting ? counts.get(s) : null;
  if (!o || o.at !== s.hour) { o = { at: s.hour }; for (const b of homes(s)) if (b.family) { const t = BUILDINGS[b.type].tier; o[t] = (o[t] ?? 0) + 1; } counts.set(s, o); }
  return o[tier] ?? 0;
};
/** What stays in the barn for the families: about two days of food. cooking: huts eat what is made of it just as well. */
export function reserveOf(s, good, cooking = false) {
  const huts = count(s, 1), manors = count(s, 4), towns = count(s, 3) + manors, cottages = count(s, 2) + towns;
  if (good === 'bread') return cottages * 4;
  if (good === 'soup' || good === 'jam') return towns * 2;
  if (good === 'juice') return cottages;
  if (good === 'clothes') return towns;
  if (good === 'cake' || good === 'wine') return manors;
  // Jars and dried mushrooms stay out of the shop as long as a workshop anywhere in the valley uses them.
  if (usedAtWork(s, good)) return FOR_WORK[good];
  if (FOR_WORK[good] && !ABROAD.includes(good)) return 0;
  if (good === 'furniture') return manors;
  // Two days for every home that likes it. Manors need it.
  if (ABROAD.includes(good)) return Math.ceil((cottages - manors) * 0.5 + manors * 1.5);
  if (!GOODS[good].food) return 0;
  const kinds = Math.max(1, FOOD.filter((k) => !['bread', 'soup'].includes(k) && s.goods[k].n >= 1).length);
  return Math.ceil(((cooking ? 0 : huts * 6) + (GOODS[good].veg ? cottages * 6 : 0)) / kinds + (GOODS[good].cooked ? cottages / 2 : 0));
}
/** Wood that workshops leave alone: for the builders, and for the stoves when it gets cold. */
const woodKept = (s) => 20 + ({ autumn: 1, winter: 2 }[seasonOf(s).id] ?? 0) * homes(s).length;
const KEPT = { planks: 30 }, FOR_WORK = { jars: 40, dried: 20, salt: 5 };
/** Whether a workshop anywhere in the valley needs this good, of those kept for work. */
const usedAtWork = (s, good) => !!FOR_WORK[good] && s.villages.some((o) => o.buildings.some((b) => mixOf(b).some(({ m }) => partsOf(m).some(([k]) => k === good))));
/** What stays in the barn before this building gets any. */
const keptFrom = (s, good, to) => (good === 'wood' ? woodKept(s) : OUTSIDE.includes(good) ? KEPT[good] ?? 0 : FOR_WORK[good] && makesOf(to) ? 0 : FOR_WORK[good] && to.type === 'dock' ? FOR_WORK[good] / 4 : reserveOf(s, good, mixOf(to).some(({ m }) => GOODS[m.to].cooked && m.from === good)));
export const inBarn = (s, good) => (OUTSIDE.includes(good) ? s[good] : s.goods[good].n);
/** What the barn can give away to this building. */
export const spare = (s, good, to) => Math.max(0, Math.floor(inBarn(s, good) - keptFrom(s, good, to)));
// Selling surplus leaves this much for the builders, so that they never have to buy it back.
const BUILD = { wood: 60, planks: 80, bricks: 80, glass: 12 };
const works = new WeakMap();
/** What stays when surplus is sold, on top of what families need: a full load for every workshop, something for the builders, and what traders are told to buy. */
export function keptForWork(s, good) {
  let o = counting ? works.get(s) : null;
  if (!o || o.at !== s.hour) {
    const list = { ...BUILD };
    for (const b of s.buildings) {
      for (const { m, share } of mixOf(b)) for (const [k, n] of partsOf(m)) list[k] = (list[k] ?? 0) + n * 16 * share;
      for (const { buy } of Object.values(b.plans ?? {})) for (const [k, { n }] of Object.entries(buy)) list[k] = (list[k] ?? 0) + n;
    }
    o = { at: s.hour, list }; works.set(s, o);
  }
  return Math.ceil(o.list[good] ?? 0);
}
/** What is on the way to a building already. */
export const coming = (s, b, good) => s.people.reduce((n, p) => n + (p.trip && p.cart?.n && (!good || p.cart.good === good) && ((p.trip.to === b.id && p.trip.leg === 'out') || (p.trip.base === b.id && p.trip.leg === 'back')) ? p.cart.n : 0), 0);
/** What a workshop works with. load: what one batch takes, has: what lies here or is on the way, left: what still fits. */
function needOf(s, b) {
  const need = {};
  for (const { m, share } of mixOf(b)) for (const [good, n] of partsOf(m)) { const o = (need[good] ??= { load: 0, target: 0 }); o.load = Math.max(o.load, n); o.target += n * 16 * share; }
  for (const [good, o] of Object.entries(need)) { o.has = have(s, b, good) + coming(s, b, good); o.left = Math.floor(Math.max(o.target, o.load * 2) * linkOf(s, b) - o.has); }
  return need;
}
/** What the shop or a workshop wants from the barn, most needed first. room: how much fits in all. */
export function wants(s, b) {
  const mix = mixOf(b);
  if (mix.length) {
    // Every product gets its share of the shelf. load: what one batch takes, target: what should lie here.
    const goods = Object.entries(needOf(s, b)).map(([good, { load, has, left }]) => { const can = spare(s, good, b); return { good, n: Math.min(left, can), fine: left >= load && can >= load, share: has / load }; }).filter((o) => o.fine).sort((x, y) => x.share - y.share);
    // Salt or spices come along once the rest is there.
    const extra = addsOf(b), some = extra && Math.min(4, spare(s, extra, b));
    if (some >= 1 && have(s, b, extra) + coming(s, b, extra) < 1) goods.push({ good: extra, n: some, share: 3 });
    goods.sort((x, y) => x.share - y.share);
    // Meals that lie in the barn come back to the tables.
    if (foodFor(s)) for (const good of MEALS) if (serves(s, b, good)) { const has = (b.table?.[good]?.n ?? 0) + coming(s, b, good), n = Math.min(Math.floor(tableOf(b) - has), spare(s, good, b)); if (n >= 4) goods.push({ good, n, share: (4 * has) / tableOf(b) }); }
    goods.sort((x, y) => x.share - y.share);
    return { room: Math.max(0, ...goods.map((o) => o.n)), goods };
  }
  if (BUILDINGS[b.type].fields) return { room: 0, goods: [] };
  if (b.type === 'dock') return shipments(s, b);
  if (b.type === 'tradepost') return toSell(s, b);
  const list = onSale(s, b), left = Math.floor(step(b).shelf - sum(b.store) - coming(s, b));
  // Nothing takes more than its share of the shelf, so that everything is on offer.
  const goods = list.map((good) => ({ good, had: have(s, b, good) + coming(s, b, good), share: shelfFor(s, b, good, list) })).filter((o) => o.had < o.share)
    .map(({ good, had, share }) => ({ good, had, n: Math.min(left, Math.ceil(share - had), spare(s, good, b)) })).filter((o) => o.n >= 1)
    // A handful is not worth a walk as long as there is more of something else. Then whatever there is least of comes first. In the shop the more valuable load breaks a tie.
    .sort((x, y) => (y.n >= 4) - (x.n >= 4) || Math.floor(x.had) - Math.floor(y.had) || y.n * GOODS[y.good].price - x.n * GOODS[x.good].price);
  return { room: left, goods };
}

const onOffer = (s, good, b) => GOODS[good].sell && !GOODS[good].meal && sells(s, good, b);
/** What this shop sells and the barn can spare right now. */
const onSale = (s, b) => sellable.filter((k) => onOffer(s, k, b) && spare(s, k, b) >= 1);
/** How much of one product may lie in this shop: your limit, or an equal part of what the limits of the others leave. */
export function shelfFor(s, b, good, list = onSale(s, b)) {
  const { shelf } = step(b), set = b.most ?? {};
  if (set[good] !== undefined) return Math.ceil(shelf * set[good]);
  const others = list.filter((k) => k !== good), fixed = others.filter((k) => set[k] !== undefined), rest = shelf * (1 - fixed.reduce((n, k) => n + set[k], 0));
  return Math.ceil(Math.max(shelf / Math.max(1.4, others.length + 1), rest / Math.max(1.4, others.length + 1 - fixed.length)));
}
/** What a shop no longer sells goes back to the barn, as far as there is room. */
export function takeBack(s, b, good) {
  const o = b.store[good], barn = barnFor(s, b), n = o && barn ? Math.min(o.n, Math.max(0, room(s) - stored(s))) : 0;
  if (n <= 0) return;
  put(s, barn, good, n, o.q, ageOf(s, good, o, n)); o.n -= n;
}
/** Workshops with goods for fewer batches than this get more straight away, the others can wait for the barn. */
const SHORT = 6;
/**
 * Where something can go straight away, without a stop in the barn: first to a workshop about to stand still, then to the shop, then to a workshop that runs low. Null if the barn is the right place.
 * n: how much lies here. What families, builders or stoves still lack in the barn goes there first. shop: whether the farm shop counts, only carriers of the barn go there. any: the barn has no room for it, so any workshop that can take some will do.
 */
export function straight(s, good, from, n, shop = false, any = false) {
  const free = (to) => Math.floor(n - Math.max(0, keptFrom(s, good, to) - inBarn(s, good)));
  const works = s.buildings.filter((b) => b !== from && b.built >= 1 && b.store && workersOf(s, b).length && makesOf(b)).map((to) => { const o = needOf(s, to)[good]; return o && { to, n: Math.min(o.left, free(to)), load: o.load, share: o.has / o.load }; })
    .filter((o) => o && o.n >= o.load && o.n >= 1 && (any || o.share < SHORT)).sort((x, y) => x.share - y.share || Math.hypot(x.to.x - from.x, x.to.y - from.y) - Math.hypot(y.to.x - from.x, y.to.y - from.y))[0];
  if ((works && (works.share < 2 || !shop)) || !shop) return works ?? null;
  // The emptiest shop first.
  for (const to of shopsOf(s).sort((x, y) => sum(x.store) / step(x).shelf - sum(y.store) / step(y).shelf)) {
    if (!onOffer(s, good, to)) continue;
    const left = step(to).shelf - sum(to.store) - coming(s, to);
    const some = Math.min(shelfFor(s, to, good) - have(s, to, good) - coming(s, to, good), left, free(to));
    if (some >= 4) return { to, n: Math.floor(some) };
  }
  return works ?? null;
}

// ---------- jobs ----------
/** From this stage on farms can have a foreman. */
export const LEAD = 2;
export const workersOf = (s, b) => s.people.filter((p) => p.job === b.id && !p.lead);
/** How many people can work here. Some buildings have room for more once they are improved. */
export const placesOf = (s, b) => { const d = BUILDINGS[b.type]; return !d.jobs || b.built < 1 || s.stage < (d.jobStage ?? 0) ? 0 : step(b).jobs ?? d.jobs; };
/** Homes whose people can do skilled work, in words. Every better home counts as well. */
const homesFor = (skill) => (skill === 3 ? 'townhouses and manors' : 'cottages and better homes');
/** Some work takes people from better homes. In a workshop that counts for the first person only, anyone can help. */
export const canWork = (s, p, b) => !hired(p) && !p.trek && !p.haul && (BUILDINGS[byId(s, p.home).type].tier >= (BUILDINGS[b.type].skill ?? 0) || (!!makesOf(b) && workersOf(s, b).some((q) => q !== p)));
/** People without work who could start here. Those from simple homes come first, so that skilled people stay free for skilled work. */
export function candidates(s, b) {
  const tier = (o) => BUILDINGS[o.home.type].tier;
  return s.people.filter((p) => !p.job && canWork(s, p, b)).map((p) => ({ p, home: byId(s, p.home) })).sort((x, y) => tier(x) - tier(y) || Math.hypot(x.home.x - b.x, x.home.y - b.y) - Math.hypot(y.home.x - b.x, y.home.y - b.y));
}
export function assign(s, p, b) {
  if (b && workersOf(s, b).length >= placesOf(s, b)) return no('Every place is taken');
  if (b && !canWork(s, p, b)) return no(`Only people from ${homesFor(BUILDINGS[b.type].skill)} can do this`);
  p.job = b?.id ?? null; p.idle = null; delete p.lead; delete p.sent; delete p.last; delete p.can; p.pause = 0; p.counter = false;
  if (b) { p.inside = false; p.rest = 0; }
  if (p.task && !p.trip && !p.haul && !p.basket && !p.bag && p.task.type !== 'sleep') { p.task = null; p.way = []; }
  return { ok: true };
}
/** Who would be hired here, or why nobody can be. Only people without work are hired, nobody is ever taken from another workplace. */
export function canHire(s, b) {
  const d = BUILDINGS[b.type], skill = d.skill ?? 0;
  if (workersOf(s, b).length >= placesOf(s, b)) return no('Every place is taken');
  const next = candidates(s, b)[0];
  if (next) return { ok: true, p: next.p };
  if (skill > 1) {
    const where = homesFor(skill), busy = s.people.find((p) => p.job && (BUILDINGS[byId(s, p.job)?.type]?.skill ?? 0) < skill && canWork(s, p, b));
    if (busy) return no(`Everyone from the ${where} has work already. ${busy.name} could do this, but works at the ${nameOf(s, byId(s, busy.job)).toLowerCase()}. Let them go there first, or improve another ${skill === 3 ? 'cottage' : 'hut'}`);
    return no(homes(s).some((o) => o.family && BUILDINGS[o.type].tier >= skill) ? `Everyone from the ${where} has work already. Improve another ${skill === 3 ? 'cottage' : 'hut'}` : `Only people from ${where} can do this. Improve a happy ${skill === 3 ? 'cottage' : 'hut'}`);
  }
  return no('Nobody is free. Build another home, improve one, or let someone go elsewhere');
}
/** Hires the next free person. It costs nothing, but every person works in one place only. */
export function hire(s, b) {
  const can = canHire(s, b);
  if (can.ok) assign(s, can.p, b);
  return can;
}
/** A farm can have a foreman besides its farmers. Anyone can do that. */
export const foremanOf = (s, farm) => s.people.find((p) => p.lead && p.job === farm);
export function canLead(s, b, free = false) {
  if (s.stage < LEAD) return no('Foremen come with the village stage');
  if (foremanOf(s, b.id)) return no('This farm has a foreman');
  const [p] = s.people.filter((q) => !hired(q) && !q.job && !q.trek && !q.haul).map((q) => ({ q, home: byId(s, q.home) })).sort((x, y) => BUILDINGS[x.home.type].tier - BUILDINGS[y.home.type].tier || Math.hypot(x.home.x - b.x, x.home.y - b.y) - Math.hypot(y.home.x - b.x, y.home.y - b.y)).map(({ q }) => q);
  if (!p) return no('Nobody is free. Build another home, improve one, or let someone go elsewhere');
  return !free && s.coins < LEAD_COINS ? no(`A foreman costs ${LEAD_COINS} coins`) : { ok: true, p };
}
/** What a foreman costs, once. */
export const LEAD_COINS = 120;
/** Hires a foreman for a farm. free: one who was at work in an older game. */
export function lead(s, b, free = false) {
  const can = canLead(s, b, free);
  if (!can.ok) return can;
  if (!free) book(s, 'Foremen', -LEAD_COINS);
  assign(s, can.p, null);
  Object.assign(can.p, { job: b.id, lead: true, inside: false, rest: 0 });
  return can;
}
// The crane of a landing stage also loads bigger carts for the barn.
const loadOf = (s, p, at) => { const b = byId(s, p.job), cart = Math.max(cartOf(cartsOf(s)).load, at?.type === 'dock' ? step(at).load : 0); return (b?.type === 'dock' ? step(b).load : b?.type === 'tradepost' ? cartRoom(s, b) : b?.type === 'barn' ? Math.max(step(b).load, cart) : cart) * (knows(s, 'wheels') ? 1.5 : 1) * linkOf(s, at); };
/** A carrier of the barn fetches the harvest from the farms and takes goods to wherever they are needed most: shop, workshops, landing stage. Nobody else takes anything out of the barn. */
export function carry(s, p, b) {
  const list = [];
  for (const to of s.buildings) {
    if (to.built < 1 || !to.store) continue;
    if (BUILDINGS[to.type].fields) {
      // The harvest is fetched from the farms, the fullest first, and at once when the barn is running low.
      const next = waitsAt(s, to), good = next?.good, n = good ? to.store[good].n : 0;
      if (n < 1) continue;
      const full = sum(to.store) / step(to).keep, low = s.goods[good].n < 10 || (next.to && next.share < 2);
      if (n >= loadOf(s, p, to) / 2 || low || full > 0.5) list.push({ to, worth: 40 + 50 * Math.min(1.2, full) + (low ? 25 : 0) + (swamped(to) ? 10 : 0) - Math.hypot(to.x - b.x, to.y - b.y) / 3 });
      continue;
    }
    const m = makesOf(to), parts = mixOf(to).flatMap((o) => partsOf(o.m));
    // One cart at a time for a workshop. The others can take a second one as soon as the first is loaded.
    if (s.people.some((q) => q.trip?.to === to.id && byId(s, q.job)?.type === 'barn' && (m ? q.trip.leg !== 'back' : q.trip.leg === 'load'))) continue;
    if (m && !workersOf(s, to).length) continue;
    const w = wants(s, to), some = w.goods[0]?.n ?? 0;
    if (!some) { delete to.late; continue; }
    const all = Math.min(w.room, w.goods.reduce((n, o) => n + o.n, 0)), fill = m ? 0 : w.fill ?? sum(to.store) / step(to).shelf;
    let worth = 0;
    // The longer a landing stage waits, the more it counts. Otherwise busy carriers would never get there. How much surplus counts is up to you, and a boat that was called comes before everything.
    const late = to.type === 'dock' ? s.hour - (to.late ??= s.hour) : 0;
    if (w.rush === 'called') worth = 200;
    else if (w.rush === 'first') worth = 110 + 8 * late;
    else if (w.rest) worth = w.rush === 'last' ? 5 + 3 * late : 65 - 60 * Math.min(1, w.full) + 8 * late;
    else if (m && GOODS[w.goods[0].good].meal) worth = 90 - (60 * (to.table?.[w.goods[0].good]?.n ?? 0)) / tableOf(to);
    else if (m) { const lacks = parts.filter(([k]) => w.goods.some((o) => o.good === k)); worth = 90 - 9 * Math.min(...(lacks.length ? lacks : parts).map(([k, n]) => have(s, to, k) / n)); }
    else if (to.type === 'tradepost') worth = 75;
    else if (all >= (fill < 0.2 ? 2 : 8)) worth = (isShop(to) ? (fill < 0.15 ? 105 : 85) : 65) - 60 * fill + 8 * late;
    if (worth > 0) list.push({ to, worth: worth - Math.hypot(to.x - b.x, to.y - b.y) / 3 });
  }
  if (!list.length) return false;
  const { to } = list.sort((x, y) => y.worth - x.worth)[0];
  start(s, p, b, to);
  if (p.trip) delete to.late;
  return !!p.trip;
}
/** A workshop that has waited for hours although the barn has what it needs. */
export const waitsLong = (s) => s.buildings.find((b) => s.hour - (b.dry ?? s.hour) > 4 && workersOf(s, b).length);

/** Finds something to do for a person with a job. */
export function jobWork(s, p, b) {
  p.idle = null;
  if (!b) { p.job = null; return; }
  const taken = new Set(s.people.map((q) => q.task?.key));
  if (b.built < 1) return;
  if (p.lead) {
    // The seeds are ordered at once, see planOrders. Every few hours the foreman looks at the fields.
    const plot = s.plots.filter((o) => o.farm === b.id && s.hour - (o.seen ?? -99) > 8).sort((x, y) => (x.seen ?? -99) - (y.seen ?? -99))[0], out = plot && ways(s).gate.get(plot.id)?.out;
    if (plot) plot.seen = s.hour;
    if (out !== undefined && go(s, p, out % W, Math.floor(out / W))) { p.task = { type: 'order', x: out % W, y: Math.floor(out / W), key: `order${plot.id}` }; p.left = 0.5; return; }
    p.idle = 'quiet';
  } else if (b.type === 'lodge') {
    // Trees you marked come first, wherever they stand and however much wood there is.
    const marked = Object.keys(s.chop).filter((i) => placeAt(i % W, Math.floor(i / W)) === s.place && !taken.has(`chop${i}`) && !s.lost.has(`chop${i}`)).sort((x, y) => s.chop[x] - s.chop[y]);
    for (const i of marked.slice(0, 4)) {
      const x = i % W, y = Math.floor(i / W);
      if (!goFell(s, p, x, y)) { s.lost.add(`chop${i}`); continue; }
      p.task = { type: 'chop', x, y, key: `chop${i}` };
      p.left = WORK.chop * (step(b).speed ?? 1) * slow(byId(s, p.home));
      return;
    }
    if (s.wood >= b.limit) p.idle = 'enough';
    else {
      const trees = treesNear(s, b).filter((i) => !taken.has(`fell${i}`) && !s.lost.has(`fell${i}`)).map((i) => ({ i, x: i % W, y: Math.floor(i / W) }))
        .sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y));
      for (const t of trees.slice(0, 4)) {
        if (!goFell(s, p, t.x, t.y)) { s.lost.add(`fell${t.i}`); continue; }
        p.task = { type: 'fell', x: t.x, y: t.y, key: `fell${t.i}` };
        p.left = WORK.fell * (step(b).speed ?? 1) * slow(byId(s, p.home));
        return;
      }
      p.idle = 'trees';
    }
  } else if (makesOf(b)) {
    const barn = barnFor(s, b), full = (m) => (serves(s, b, m.to) ? (b.table?.[m.to]?.n ?? 0) >= tableOf(b) - 1 && forKin(s, m.to) < 1 : have(s, barn, m.to) >= b.limit), mix = mixOf(b), next = nextLoad(s, p, b), out = next?.good, done = out ? Math.floor(have(s, b, out)) : 0, goal = next?.to ?? barn;
    // People from here bring what they made to the workshop that waits for it, or to the barn. Carriers of the barn bring what they need.
    const making = s.people.filter((q) => q.task?.type === 'make' && q.job === b.id), left = (k) => have(s, b, k) - making.reduce((n, q) => n + (partsOf(recipeOf(b, q.task.n)).find(([g]) => g === k)?.[1] ?? 0), 0);
    const open = mix.filter(({ m }) => !full(m)), can = open.filter(({ m }) => Math.floor(have(s, b, m.to)) < 24 && partsOf(m).every(([k, n]) => left(k) >= n));
    if (can.length || !open.length) delete b.dry;
    // Where the next workshop is about to stand still, a small load is enough.
    if (done >= (next?.to && next.share < 2 ? 4 : 12)) return start(s, p, b, goal);
    if (can.length) return makeOne(s, p, b, nextOf(b, can));
    if (done >= 1 && !making.length) return start(s, p, b, goal);
    const lacks = open.flatMap(({ m }) => partsOf(m).filter(([k, n]) => have(s, b, k) < n).map(([k]) => k)), there = lacks.find((k) => wants(s, b).goods.some((o) => o.good === k));
    if (there && !can.length) b.dry ??= s.hour; else delete b.dry;
    p.idle = !open.length ? 'enough' : outputsOf(b).some((k) => have(s, b, k) >= 1) && !out ? 'full' : there || lacks.some((k) => coming(s, b, k)) ? 'carrier' : lacks[0] ?? 'quiet';
  } else if (b.type === 'barn') {
    if (carry(s, p, b)) return;
    p.idle = 'quiet';
  } else if (b.type === 'dock') {
    // Brings what the boats leave here to the barn, or straight to a workshop.
    const barn = barnFor(s, b), next = nextLoad(s, p, b);
    if (next?.to) return start(s, p, b, next.to);
    if (barn && Object.entries(b.landed).some(([k, o]) => o.n >= 1 && (k in s || stored(s) < room(s) - 1))) return start(s, p, b, barn);
    p.idle = 'quiet';
  } else if (b.type === 'tradepost') {
    traderWork(s, p, b);
    if (p.trip || p.haul) return;
  } else if (b.type === 'school' || b.type === 'bath' || b.type === 'greenhouse') {
    const [x, y] = doorOf(b);
    if (reach(s, p, x, y)) { p.task = { type: b.type === 'school' ? 'teach' : 'tend', x, y, at: b.id, key: `teach${p.name}${p.home}` }; p.left = 2; return; }
    p.idle = 'way';
  }
  // Waits at the workplace.
  const [x, y] = doorOf(b);
  if (Math.hypot(p.x - x, p.y - y) > 2.2) go(s, p, ...besideDoor(b, workersOf(s, b).indexOf(p) % 3)) || reach(s, p, x, y);
}
/** Grown trees a woodcutter from here may fell. */
export function treesNear(s, b) {
  const out = [], cx = b.x + 2, cy = b.y + 1, sites = new Set(s.buildings.filter((o) => o.built < 1 && o.type !== 'greatbridge').flatMap((o) => treesOn(s, o.type, o.x, o.y, o.face)));
  for (let y = Math.max(0, cy - LODGE_REACH); y <= Math.min(H - 1, cy + LODGE_REACH); y++) for (let x = Math.max(0, cx - LODGE_REACH); x <= Math.min(W - 1, cx + LODGE_REACH); x++) {
    const i = cell(x, y);
    if (TREES.includes(s.plants[i]) && !s.stay[i] && !sites.has(i) && s.chop[i] === undefined && grown(s, i) === 1 && Math.hypot(x - cx, y - cy) <= LODGE_REACH && !outside(s, x, y)) out.push(i);
  }
  return out;
}
const recipeOf = (b, n) => BUILDINGS[b.type].recipes?.[n] ?? makesOf(b);
/** Which of these recipes is furthest behind its share. What had to wait doesn't catch up later. */
function nextOf(b, can) {
  if (!b.mix) return can[0].n;
  const did = (b.did ??= {}), behind = (o) => (did[o.n] ?? 0) / o.share, next = [...can].sort((x, y) => behind(x) - behind(y))[0], at = behind(next);
  for (const o of mixOf(b)) if (behind(o) < at) did[o.n] = at * o.share;
  did[next.n] = (did[next.n] ?? 0) + 1;
  return next.n;
}
function makeOne(s, p, b, n) {
  const [x, y] = doorOf(b);
  if (!reach(s, p, x, y)) { p.idle = 'way'; return; }
  p.task = { type: 'make', x, y, at: b.id, n, key: `make${p.name}${p.home}` };
  p.left = ((recipeOf(b, n).hours * (step(b).speed ?? 1)) / studied(s, 'Crafts')) * (knows(s, 'tools') ? 0.8 : 1) * (is(s, 'craft') ? 0.8 : 1) * (BUILDINGS[byId(s, p.home).type].tier === 4 ? 0.67 : 1) * slow(byId(s, p.home));
}

// ---------- trips with a cart: base, to, and back to base ----------
export function start(s, p, base, to) { p.trip = { base: base.id, to: to.id, leg: 'load' }; tripWay(s, p); }
/** Sends someone to the next stop of the trip. */
export function tripWay(s, p) {
  const { trip } = p;
  if (!byId(s, trip.base)) trip.base = barnFor(s, p).id;
  if (!byId(s, trip.to)) trip.leg = trip.leg === 'load' ? 'off' : 'back';
  if (trip.leg === 'off') { p.trip = null; return; }
  const b = byId(s, trip.leg === 'out' ? trip.to : trip.base);
  if (!send(s, p, { load: 'load', out: 'swap', back: 'bring' }[trip.leg], b)) { if (trip.leg === 'load') p.trip = null; p.idle = 'way'; }
}
/** Whether a farm has hardly any room left, so that its farmers are about to stop harvesting. */
const swamped = (b) => sum(b.store ?? {}) >= step(b).keep * 0.8;
/** What can be taken away from a farm, a workshop or a landing stage, and whether the barn has room for it. */
function offers(s, b) {
  if (BUILDINGS[b.type].fields) return Object.entries(b.store ?? {}).filter(([, o]) => o.n >= 1).map(([good, { n }]) => ({ good, n, fits: barnTakes(s, good, swamped(b)) }));
  if (b.landed) return Object.entries(b.landed).filter(([, o]) => o.n >= 1).map(([good, { n }]) => ({ good, n, fits: OUTSIDE.includes(good) || stored(s) < room(s) - 1 }));
  return outputsOf(b).map((good) => ({ good, n: have(s, b, good), fits: OUTSIDE.includes(good) || room(s) - stored(s) > 4 })).filter((o) => o.n >= 1);
}
/** What is taken from here next, whatever there is most of. to: a workshop or the shop, if it goes there straight away, otherwise it goes to the barn. */
function nextLoad(s, p, b) {
  const shop = !p || byId(s, p.job)?.type === 'barn';
  return offers(s, b).map((o) => { const next = straight(s, o.good, b, o.n, shop, !o.fits); return next ? { ...next, good: o.good } : o.fits ? { good: o.good, n: o.n } : null; }).filter(Boolean)
    // Work that waits comes first.
    .sort((x, y) => (y.share < 2) - (x.share < 2) || y.n - x.n)[0] ?? null;
}
/** What waits at a farm, as long as no other carrier is on the way there. A farm with hardly any room left gets two at once. */
const waitsAt = (s, b) => (s.people.filter((q) => q.trip?.to === b.id && q.trip.leg !== 'back').length >= (swamped(b) ? 2 : 1) ? null : nextLoad(s, null, b));
/** So many stops a carrier makes before coming back to the barn, where the next round is chosen. */
const STOPS = 4;
/** What can be loaded in one building for another. to: where it goes instead, if there is a better place than the one asked for. */
function cargo(s, p, from, to) {
  const mine = byId(s, p.job);
  if (from.type === 'barn') { if (mine?.type !== 'barn') return null; const w = wants(s, to).goods[0]; return w ? { good: w.good, n: Math.min(w.n, loadOf(s, p, to)) } : null; }
  // Only carriers of the barn take something along from other people's places.
  if (mine?.type !== 'barn' && from !== mine) return null;
  const o = nextLoad(s, p, from), next = (p.trip?.stops ?? 0) < STOPS ? o?.to : null;
  if (!o || (o.to && !next && !offers(s, from).find((q) => q.good === o.good).fits)) return null;
  const all = o.to && !next ? have(s, from, o.good) : o.n;
  const n = Math.min(Math.floor(all), next ? Math.min(loadOf(s, p, from), loadOf(s, p, next)) : loadOf(s, p, from), next || OUTSIDE.includes(o.good) ? Infinity : Math.max(0, Math.floor(room(s) - stored(s))));
  return n >= 1 ? { good: o.good, n, to: next } : null;
}
function lift(s, p, from, to) {
  const c = cargo(s, p, from, to);
  p.cart = c ? { good: c.good, n: c.n, ...take(s, from, c.good, c.n) } : { n: 0 };
  return c?.to;
}
const lay = (s, p, b) => {
  if (!p.cart?.n) return;
  put(s, b, p.cart.good, p.cart.n, p.cart.q, p.cart.at);
};
export function finishTrip(s, p, type, t) {
  if (type === 'make') {
    const b = byId(s, t.at), m = b && recipeOf(b, t.n), gives = m && m.gives * (knows(s, 'thrift') ? 1.25 : 1) * (is(s, 'baking') && ['bread', 'flatbread', 'cake'].includes(m.to) ? 1.25 : 1);
    if (!m || partsOf(m).some(([k, n]) => have(s, b, k) < n)) return;
    const [{ q } = { q: 70 }] = partsOf(m).map(([k, n]) => take(s, b, k, n)), extra = addsOf(b), fine = extra && have(s, b, extra) >= PINCH - 1e-6;
    if (fine) take(s, b, extra, PINCH);
    put(s, b, m.to, gives, fine ? Math.min(100, q + FINER) : q);
    s.made[m.to] = (s.made[m.to] ?? 0) + gives;
    return;
  }
  const base = byId(s, p.trip.base), to = byId(s, p.trip.to);
  if (type === 'load') {
    if (!to || !base) { p.trip = null; return; }
    const next = lift(s, p, base, to);
    // Someone else may have been faster, then it goes to whoever needs it now, or to the barn.
    if (p.cart.n && base.type !== 'barn') p.trip.to = (next ?? barnFor(s, base)).id;
    // Not worth going if there is nothing to bring and nothing to collect.
    if (!p.cart.n && !cargo(s, p, to, base)) { p.cart = null; p.trip = null; return; }
    p.trip.leg = 'out';
  } else if (type === 'swap') {
    let next = null;
    if (to) { lay(s, p, to); p.cart = { n: 0 }; if (base) next = lift(s, p, to, base); }
    p.trip.stops = (p.trip.stops ?? 0) + 1;
    if (next) { p.trip.to = next.id; return; }
    // With an empty cart a carrier comes back past a farm where something waits, unless a boat was called and is not full yet.
    const farm = !p.cart.n && !(to?.type === 'dock' && wants(s, to).rush === 'called') && p.trip.stops < STOPS && byId(s, p.job)?.type === 'barn' && !(to && BUILDINGS[to.type].fields) && s.buildings.filter((b) => BUILDINGS[b.type].fields && waitsAt(s, b)).sort((a, b) => sum(b.store) - sum(a.store) - 3 * (Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y)))[0];
    if (farm) { p.trip.to = farm.id; return; }
    p.trip.leg = 'back';
  } else { if (base) lay(s, p, base); p.cart = null; p.trip = null; }
}

// ---------- limits in the barn ----------
/** The largest share of the barn one crop may take, as long as you set none yourself. */
/** Where a good lies. kept: what of the barn is meant for the families. at: other places by name. */
export function whereIs(s, k) {
  const barn = OUTSIDE.includes(k) ? s[k] : s.goods[k].n, at = { Farms: 0, Workshops: 0, Inns: 0, Carts: 0 };
  for (const b of s.buildings) if (!isShop(b)) at[BUILDINGS[b.type].fields ? 'Farms' : b.table ? 'Inns' : 'Workshops'] += (b.store?.[k]?.n ?? 0) + (b.table?.[k]?.n ?? 0) + (b.landed?.[k]?.n ?? 0);
  for (const p of s.people) at.Carts += (p.cart?.good === k ? p.cart.n ?? 0 : 0) + (p.bag?.good === k ? p.bag.n : 0);
  return { shop: shopsOf(s).reduce((n, b) => n + (b.store?.[k]?.n ?? 0), 0), barn, kept: OUTSIDE.includes(k) ? 0 : Math.min(barn, reserveOf(s, k)), at };
}
export const SHARE = 0.25;
/** How much of a crop may lie in the barn. */
export const mostOf = (s, crop) => Math.floor(room(s) * (s.most?.[crop] ?? SHARE));
/** From here on the fields wait, so that there is always room for what the workshops make. */
export const FILLED = 0.85;
/** So full it gets when a farm has no room left either. The rest is for what the workshops make. */
const BRIM = 0.94;
/** Whether the barn is too full for more of this crop. The last corner is for what it has run low on. */
const crammed = (s, crop, more = 0) => stored(s) + more >= room(s) * (s.goods[crop].n < mostOf(s, crop) / 4 ? 0.96 : FILLED);
export const enough = (s, crop) => s.goods[crop].n + s.buildings.reduce((n, b) => n + (BUILDINGS[b.type].fields ? b.store?.[crop]?.n ?? 0 : 0), 0) >= mostOf(s, crop) || crammed(s, crop);
/** Whether carriers bring more of this crop to the barn. Without a limit of your own only a barn that is half full has enough of something you can sell. */
export function barnTakes(s, crop, full = false) {
  const carts = s.people.filter((p) => p.trip && p.cart?.n && CROPS[p.cart.good] && p.trip.leg === 'back'), n = (list) => list.reduce((m, p) => m + p.cart.n, 0);
  // From a full farm it takes more, or the fields there would stand still although the barn has room. A limit you set yourself always counts.
  if (full && s.most?.[crop] === undefined) return stored(s) + n(carts) < room(s) * BRIM && s.goods[crop].n + n(carts.filter((p) => p.cart.good === crop)) < room(s) / 2;
  if (crammed(s, crop, n(carts))) return false;
  return !((s.most?.[crop] !== undefined || !GOODS[crop].sell || stored(s) > room(s) / 2) && s.goods[crop].n + n(carts.filter((p) => p.cart.good === crop)) >= mostOf(s, crop));
}
/** Whether ripe plants of this kind stay in the field for now: the farm has no room left, or one crop takes most of it while others grow there too. */
export function stays(s, crop, farm) {
  if (!farm) return false;
  const { keep } = step(farm), bags = s.people.filter((p) => p.job === farm.id && p.bag), n = (k) => (k ? farm.store?.[k]?.n ?? 0 : sum(farm.store ?? {})) + bags.reduce((m, p) => m + (!k || p.bag.good === k ? p.bag.n : 0), 0);
  return n() >= keep || (n(crop) >= keep * 0.6 && s.plots.some((p) => p.farm === farm.id && p.cells.some((c) => c.crop && c.crop !== crop)));
}

// ---------- foreman ----------
/** Whether this crop grows on most of a plot at all: some need the river or another land. */
export const growsOn = (p, crop) => plotTiles(p).filter(([x, y]) => takes(crop, x, y)).length * 2 >= p.cells.length;
/** Too cold to sow: it is winter, or winter comes before the harvest. */
export const tooCold = (s, p, crop) => !CROPS[crop].hardy && [s.hour, s.hour + CROPS[crop].hours].some((hour) => seasonOf({ hour }).id === 'winter') && !underGlass(s, p);
/** The crop that helps the village most on this plot: little of it in store or growing, asked for by a workshop, right for the season, and good for tired soil. A foreman helps the soil in other ways, see tend. at: one tile it has to grow on. */
export function bestCrop(s, p, purse = s.coins, always = false, at = null) {
  const soil = p.cells.reduce((n, c) => n + c.soil, 0) / p.cells.length, season = seasonOf(s).id, coming = {};
  for (const c of s.plots.flatMap((q) => q.cells)) { const k = c.crop ?? c.plan; if (k) coming[k] = (coming[k] ?? 0) + (c.cure ? 0 : yieldOf(s, k)); }
  // Workshops with someone at work get what they need first.
  const asked = new Set(s.buildings.filter((b) => workersOf(s, b).length).flatMap((b) => mixOf(b).map(({ m }) => m.from)));
  const worth = (k) => (asked.has(k) && s.goods[k].n < 40 ? 30 : 0) + CROPS[k].price * 4 - s.goods[k].n - (coming[k] ?? 0) + (CROPS[k].best === season ? 25 : 0) + (soil < 60 ? Math.min(CROPS[k].soil, foremanOf(s, p.farm) ? 0 : 14) * 8 : 0);
  return Object.keys(CROPS).filter((k) => open(s, k) && (always || !enough(s, k)) && CROPS[k].seed <= purse && growsOn(p, k) && (!at || takes(k, ...at)) && !tooCold(s, p, k) && (k !== 'flax' || (ready(s, 'weaver').length && s.goods.flax.n < 60)) && (k !== 'wheat' || (ready(s, 'handmill').length + ready(s, 'mill').length && s.goods.wheat.n < 90))).sort((a, b) => worth(b) - worth(a))[0] ?? null;
}
/** The order for a plot: a crop, 'auto' for the best of the season, 'need' for what the village is short of, 'plan' for the shares of the sowing plan, 'same' for what you sowed there last, or null for none. A foreman sows the same again unless told otherwise. */
export const orderOf = (p) => (p.again === undefined ? 'same' : p.again);
/** Orders that say how many tiles of a crop are wanted. */
const BY_TILES = { need: (s, p) => needed(s, p), plan: (s, p) => planned(s, p) };
const isBare = (c) => !c.crop && !c.plan;
// A foreman starts to look after the soil of a plot below the first number, and stops above the second.
const HEAL = 45, HEALED = 70;
/** At most this part of the fields gets beans for the soil at the same time, the most tired plots first. */
export const AT_ONCE = 0.2;
/** What tired soil gets instead of the usual crop: beans, or null for a rest. Undefined when the soil is fine. */
export function cure(s, p, c) {
  const sick = !!c && spent(c);
  // Tiles that are rich again already go on with the usual crop, while their neighbours still get beans.
  if (!sick && (!p.heal || c?.soil >= HEALED)) return undefined;
  if (open(s, 'bean') && growsOn(p, 'bean') && !tooCold(s, p, 'bean')) return 'bean';
  // In winter, when there are no beans, soil that still bears something goes on with crops for the cold.
  return sick || soilOf(p) < 30 ? null : undefined;
}
/** Which plots the foremen help right now. */
function tend(s) {
  const list = s.plots.filter((p) => orderOf(p) && foremanOf(s, p.farm)), size = (l) => l.reduce((n, p) => n + p.cells.length, 0), tired = [];
  for (const p of list) { const soil = soilOf(p); if (p.heal && soil >= HEALED) delete p.heal; else if (!p.heal && soil < HEAL) tired.push({ p, soil }); }
  if (!tired.length) return;
  const most = size(list) * AT_ONCE; let n = size(list.filter((p) => p.heal));
  for (const { p } of tired.sort((a, b) => a.soil - b.soil)) if (!n || n + p.cells.length <= most) { p.heal = true; n += p.cells.length; }
}
/** What is sown next on this tile of a plot with an order, or null while it has to wait. An order counts even when the barn is full. */
export function nextCrop(s, p, c = p.cells.find((o) => isBare(o) && !spent(o)) ?? p.cells.find(isBare)) {
  const i = p.cells.indexOf(c), at = i < 0 ? null : [p.x + (i % p.w), p.y + Math.floor(i / p.w)], order = orderOf(p), fits = (k) => CROPS[k] && growsOn(p, k) && !tooCold(s, p, k), here = (k) => fits(k) && (!at || takes(k, ...at));
  if (!order) return null;
  const help = cure(s, p, c);
  if (help !== undefined) return help;
  if (CROPS[order]) return fits(order) ? order : null;
  if (order === 'same' && here(c?.own)) return c.own;
  if (BY_TILES[order]) return BY_TILES[order](s, p)?.crop ?? null;
  // Tiles next to fresh seeds get the same crop.
  const fresh = p.cells.find((o) => !o.cure && (o.plan || (o.crop && !o.ripe && o.growth < 0.5))), like = fresh && (fresh.plan ?? fresh.crop);
  return here(like) ? like : bestCrop(s, p, s.coins, false, at) ?? bestCrop(s, p, s.coins, true, at);
}
/** Below this the foreman leaves the coins alone. */
export const SEED_MONEY = 30;
/** Whether the foreman orders seeds for a plot now: as soon as a single tile is bare. */
export const dueFor = (s, p) => !!orderOf(p) && s.coins >= SEED_MONEY && p.cells.some(isBare) && !!nextCrop(s, p);
/** Why bare soil with an order is not sown, in words, or null. */
export function whyBare(s, p) {
  if (!orderOf(p) || !p.cells.some(isBare)) return null;
  if (!foremanOf(s, p.farm)) return s.stage < LEAD ? null : 'This farm has no foreman, so nothing is sown again.';
  if (s.hour < p.wait) return `This plot is new, so the foreman leaves it to you for ${Math.ceil(p.wait - s.hour)} more hours. Sow what you like, or choose an order.`;
  if (s.coins < SEED_MONEY) return `The foreman waits until you have ${SEED_MONEY} coins for seeds.`;
  if (CROPS[p.again] && !growsOn(p, p.again)) return `${CROPS[p.again].name} don't grow here.`;
  if (BY_TILES[p.again] && !BY_TILES[p.again](s, p) && Object.keys(CROPS).some((k) => open(s, k) && growsOn(p, k) && !tooCold(s, p, k))) return 'There is plenty of everything that grows here, so the soil rests until something is needed.';
  if (!nextCrop(s, p) && (p.heal || p.cells.some(spent))) return 'The soil is worn out and it is too cold for beans, so the foreman lets it rest.';
  if (p.heal) return 'The soil is tired, so the foreman sows beans and digs them in, usually once. They are not harvested. After that your order goes on.';
  if (p.cells.some(spent)) return 'Some of the soil is exhausted. The foreman sows beans there and digs them in.';
  if (CROPS[p.again] && !p.cells.some((c, i) => isBare(c) && takes(p.again, p.x + (i % p.w), p.y + Math.floor(i / p.w)))) return `${CROPS[p.again].name} don't grow on the tiles that are bare. ${CROPS[p.again].land === 'hills' ? 'They are not on the hillside. ' : ''}Sow something else there, or choose another order.`;
  if (!nextCrop(s, p)) return 'Too cold for it now. The foreman waits until it grows again.';
  return null;
}
/** One order for all plots of a farm, and for those drawn later. Returns how many plots can take it. */
export function orderFarm(s, b, again) {
  const list = s.plots.filter((p) => p.farm === b.id && (!CROPS[again] || growsOn(p, again)));
  b.again = again;
  for (const p of list) { p.again = again; delete p.wait; }
  return list.length;
}
// Plots that rest because there is plenty, until when. Looked at again every hour.
const rests = new WeakMap();
/** After a new plan every plot is looked at again. */
export const forgetRests = (s) => { for (const p of s.plots) rests.delete(p); };
/** On farms with a foreman, seeds are ordered the moment a tile is harvested. */
export function planOrders(s) {
  tend(s);
  for (const p of s.plots) {
    const need = BY_TILES[orderOf(p)];
    if (!foremanOf(s, p.farm)) continue;
    if (s.hour < p.wait) continue;
    delete p.wait;
    if (need && !p.heal && s.hour < rests.get(p)) continue;
    if (!dueFor(s, p)) { if (need && p.cells.some(isBare)) rests.set(p, s.hour + 1); continue; }
    let coins = 0;
    // As many tiles as it takes, then the next crop that is missing.
    const each = (c, i) => { const helps = cure(s, p, c) === 'bean' && orderOf(p) !== 'bean', crop = isBare(c) && nextCrop(s, p, c); if (!crop) return; coins += sow(s, crop, [[p.x + (i % p.w), p.y + Math.floor(i / p.w)]], true).coins; if (helps && c.plan === 'bean') c.cure = true; };
    if (need && !p.heal) p.cells.forEach((c, i) => { if (spent(c)) each(c, i); });
    if (need && !p.heal) for (let next; p.cells.some(isBare) && (next = need(s, p)); ) { const paid = sow(s, next.crop, plotTiles(p).filter(([x, y], i) => isBare(p.cells[i]) && takes(next.crop, x, y) && bears(p.cells[i], next.crop)).slice(0, next.tiles), true).coins; if (!paid) break; coins += paid; }
    else p.cells.forEach(each);
    if (coins) tell(p.x + p.w / 2, p.y, `−${coins}`, 'coin');
  }
}

// ---------- families ----------
/** What this home needs in this season. */
export const needsOf = (s, b) => (NEEDS[BUILDINGS[b.type].tier] ?? []).filter((o) => (!o.winter || seasonOf(s).id === 'winter') && (o.id !== 'abroad' || s.hour >= (s.farFrom ?? 0))).map((o) => (o.winter && knows(s, 'stoves') ? { ...o, n: o.n / 2 } : o));
export const extrasOf = (b) => (BUILDINGS[b.type].tier > 1 ? EXTRAS.filter((o) => !o.tier || o.tier === BUILDINGS[b.type].tier) : []);
const kept = (b, good) => b.pantry?.[good] ?? 0;
/** What the pantry lacks for a day. */
export function lacking(s, b, days = 0) {
  return needsOf(s, b).map((o) => ({ ...o, for: days ? o.days ?? days : 1 })).filter((o) => (o.kinds === 1 ? o.any.reduce((n, k) => n + kept(b, k), 0) < o.n * o.for - 1e-6 : o.any.filter((k) => kept(b, k) >= o.n * o.for - 1e-6).length < o.kinds));
}
/** What a family would take home from the barn, for about two days. Nobody pays inside the village. */
function basket(s, b, shop) {
  const buy = {};
  for (const o of lacking(s, b, 2)) {
    const offer = o.any.filter((k) => have(s, shop, k) - (buy[k] ?? 0) >= 1).sort((x, y) => (GOODS[y].cooked ? 1 : 0) - (GOODS[x].cooked ? 1 : 0) || (GOODS[y].keeps ? 1 : 0) - (GOODS[x].keeps ? 1 : 0) || (GOODS[y].veg ? 1 : 0) - (GOODS[x].veg ? 1 : 0) || have(s, shop, y) - have(s, shop, x));
    if (o.kinds === 1) {
      let left = o.n * o.for - o.any.reduce((n, k) => n + kept(b, k), 0);
      for (const k of offer) { const n = Math.min(left, have(s, shop, k)); if (n <= 0) break; buy[k] = (buy[k] ?? 0) + n; left -= n; }
    } else {
      const full = o.any.filter((k) => kept(b, k) >= o.n * o.for - 1e-6);
      for (const k of offer.filter((k) => !full.includes(k)).slice(0, o.kinds - full.length)) buy[k] = Math.min(o.n * o.for - kept(b, k), have(s, shop, k));
    }
  }
  // Something for the small wishes comes along when there is any.
  for (const o of extrasOf(b)) { const k = o.any.find((g) => have(s, shop, g) - (g === 'salt' && usedAtWork(s, g) ? FOR_WORK.salt : 0) >= o.takes); if (k && o.any.reduce((n, g) => n + kept(b, g), 0) < o.takes / 2 + 1e-6) buy[k] = o.takes; }
  return Object.values(buy).some((n) => n >= 0.5) ? buy : null;
}
/** One member of a family fetches food when the pantry runs low. */
export function shopping(s, p, home) {
  if (p.basket) { send(s, p, 'home', home); return true; }
  if (!home?.family || !lacking(s, home).length) return false;
  if (familyOf(s, home).some((q) => q !== p && (q.basket || q.task?.type === 'fetch'))) return false;
  const shop = ready(s, 'barn').sort((x, y) => Math.hypot(x.x - home.x, x.y - home.y) - Math.hypot(y.x - home.x, y.y - home.y))[0];
  const missing = lacking(s, home).map((o) => o.any);
  if (!shop) return false;
  // The barn has to have something that is missing, or the walk is for nothing.
  const buy = basket(s, home, shop);
  return !!buy && missing.some((any) => any.some((k) => buy[k] >= 0.5)) && send(s, p, 'fetch', shop, { at: shop.id });
}
export function finishShopping(s, p, home, t) {
  if (t.type === 'home') {
    for (const [k, n] of Object.entries(p.basket ?? {})) home.pantry[k] = kept(home, k) + n;
    p.basket = null;
    return;
  }
  const shop = byId(s, t.at), buy = shop && basket(s, home, shop);
  if (!buy) return;
  for (const [k, n] of Object.entries(buy)) take(s, shop, k, n);
  p.basket = buy;
}

/** How pleasant it is around a home: trees and flowers help, noisy workshops don't. From -15 to 20. */
export function charm(s, b) {
  let nice = 0;
  for (let y = b.y - 5; y <= b.y + 6; y++) for (let x = b.x - 5; x <= b.x + 8; x++) {
    const kind = s.plants[cell(x, y)];
    if (kind) nice += TREES.includes(kind) ? 1.2 : { bench: 2, lantern: 2, pot: 1.5, cone: 1.5, fountain: 9, hedge: 0.7, wall: 0.5, signpost: 1.5, arch: 3, flagpole: 2, bunting: 2, flowercart: 3, parasol: 3, sundial: 4, daisies: 0.7, pink: 0.7, blue: 0.7, bush: 0.7, berry: 1.5, nestbox: 2 }[kind] ?? 0;
  }
  for (const o of s.buildings) if (BUILDINGS[o.type].nice && o.built >= 1 && Math.hypot(o.x - b.x, o.y - b.y) <= 12) nice += BUILDINGS[o.type].nice;
  const noise = s.buildings.filter((o) => o.built >= 1 && ['sawmill', 'mill', 'bakery', 'marketinn', 'brickworks'].includes(o.type) && Math.hypot(o.x - b.x, o.y - b.y) < 8).length;
  return Math.round(Math.max(-15, Math.min(20, nice) - noise * 9 + (knows(s, 'gardens') ? 7 : 0) + (is(s, 'garden') ? 8 : 0)));
}
export const UNMET = { well: 'water from a well nearby', food: 'food', bread: 'bread', veg: 'two kinds of vegetables', warm: 'firewood', treat: 'soup or jam', clothes: 'clothes', nice: 'prettier surroundings', feast: 'cake or wine', furniture: 'furniture', abroad: 'two goods from other villages' };
/** What is missing around a home right now, no matter what is in the pantry. */
export const placeLacks = (s, b) => [(!wellNear(s, b.x, b.y) || b.thirst >= 6) && 'well', BUILDINGS[b.type].tier >= 3 && charm(s, b) < PRETTY && 'nice'].filter(Boolean);
/** What the animals around a home do for the mood: every kind close by helps a little, and a valley without life saddens everyone. */
export const wildMood = (s, b) => Math.min(9, 3 * closeTo(s, { x: b.x, y: b.y, ...BUILDINGS[b.type] }).length) - (wild(s).score < BARE ? 10 : 0);
/** Once a day in every village: families eat and moods change. */
export function newDay(s) {
  let left = false;
  for (const b of homes(s)) {
    if (!b.family) continue;
    const unmet = [...lacking(s, b).map((o) => o.id), ...placeLacks(s, b)], had = extrasOf(b).filter((o) => o.any.some((k) => kept(b, k) >= o.eats));
    const cheer = BUILDINGS[b.type].tier === 1 && Object.keys(GOODS).some((k) => GOODS[k].cooked && kept(b, k) >= 1) ? 10 : had.reduce((n, o) => n + o.mood, 0);
    for (const o of had) b.pantry[o.any.find((k) => kept(b, k) >= o.eats)] -= o.eats;
    b.had = had.map((o) => o.id);
    for (const o of needsOf(s, b)) {
      if (o.kinds === 1) { let n = o.n; for (const k of o.any) { const eat = Math.min(n, kept(b, k)); if (eat) b.pantry[k] -= eat; n -= eat; } } else for (const k of o.any.filter((g) => kept(b, g) > 0).sort((x, y) => kept(b, y) - kept(b, x)).slice(0, o.kinds)) b.pantry[k] = Math.max(0, kept(b, k) - o.n);
    }
    b.unmet = unmet;
    if (!unmet.length || s.hour > (b.grace ?? 0)) {
      b.mood += (Math.max(0, Math.min(100, 70 + charm(s, b) + wildMood(s, b) + (is(s, 'spa') ? 12 : 0) + cheer - unmet.reduce((n, k) => n + (k === 'food' ? 70 : ['treat', 'clothes', 'nice', 'feast', 'furniture', 'abroad'].includes(k) ? 18 : 30), 0))) - b.mood) * 0.4;
      b.good = unmet.length ? 0 : b.good + 1;
    }
    b.sad = b.mood < 24 ? b.sad + 1 : 0;
    if (b.sad === 1) tell(b.x, b.y, `The ${b.family} family is unhappy and thinks about leaving. They miss ${unmet.map((k) => UNMET[k]).join(' and ') || 'a nicer place'}`, 'done');
    if (b.sad > 3 && !left && livedIn(s) > 2) {
      left = true;
      const gone = familyOf(s, b).map((p) => ({ p, at: byId(s, p.job) })).filter((o) => o.at).map((o) => `${o.p.name} no longer works at the ${nameOf(s, o.at).toLowerCase()}`).join(', ');
      tell(b.x, b.y, `The ${b.family} family has moved away${gone ? `. ${gone}` : ''}`, 'done');
      s.people = s.people.filter((p) => p.home !== b.id || p.trek || p.haul);
      Object.assign(b, { family: null, since: s.hour + DAY, unmet: [], good: 0, sad: 0 });
    }
  }
}
/** How many good days in a row a home needs before it can be improved. */
export const daysToRise = (s, rise) => (knows(s, 'neighbours') ? 2 : rise.days);
export function canMoveUp(s, b) {
  const rise = riseOf(b.type), home = BUILDINGS[b.type].home;
  if (!rise || (home && !b.family)) return no('Only a home with a family can be improved');
  if (s.stage < rise.stage) return no(`${home ? `${rise.name}s open` : 'Possible'} as a ${STAGES[rise.stage].name.toLowerCase()}, with ${STAGES[rise.stage].homes} homes`);
  if (b.work) return no(b.turn ? 'Being built' : 'The builders are at work here');
  if (home && b.good < daysToRise(s, rise)) return no(`Needs ${daysToRise(s, rise)} good days in a row, now ${b.good}`);
  if (s.coins < rise.coins) return no('Not enough coins');
  if (s.planks < rise.planks) return no(`Needs ${rise.planks} planks, you have ${Math.floor(s.planks)}`);
  if (s.bricks < (rise.bricks ?? 0)) return no(`Needs ${rise.bricks} bricks from a brickworks, you have ${Math.floor(s.bricks)}`);
  if (s.goods.glass.n < (rise.glass ?? 0)) return no(`Needs ${rise.glass} glass. A trader buys it in the salt village`);
  return { ok: true };
}
/** Notes when a building could first be improved. */
export const noteOffers = (s) => { for (const b of s.buildings) if (b.offer === undefined && riseOf(b.type) && canMoveUp(s, b).ok) b.offer = s.hour; };
/** Whether the arrow above a building still shows: for a day, or until someone has looked at the card. It comes back for the next level only. */
export const offersUp = (s, b) => !!riseOf(b.type) && s.hour - (b.offer ?? s.hour) < DAY && canMoveUp(s, b).ok;
export const sawOffer = (s, b) => { if (offersUp(s, b)) b.offer = s.hour - DAY; };
/** Only this recipe from now on. What is left inside goes back to the barn. */
export function cook(s, b, n) {
  if ((b.recipe ?? 0) === n) return;
  emptyInto(s, b); b.recipe = n; delete b.mix; delete b.did;
}
/** Shares in tenths, all together 10. Everything that is made gets at least one. */
export function tenths(mix) {
  const list = Object.entries(mix).filter(([, k]) => k > 0), all = list.reduce((n, [, k]) => n + k, 0), out = Object.fromEntries(list.map(([n, k]) => [n, Math.max(1, Math.round((10 * k) / all))]));
  for (let left = 10 - Object.values(out).reduce((n, k) => n + k, 0); left; left -= Math.sign(left)) out[Object.keys(out).sort((x, y) => out[y] - out[x])[0]] += Math.sign(left);
  return out;
}
/** A tenth more or less of one product. by: 1 or -1. The largest of the others gives or takes it, and the last product always stays. */
export function mixIn(s, b, n, by) {
  const mix = tenths(b.mix ?? { [b.recipe ?? 0]: 1 }), other = Object.keys(mix).filter((k) => +k !== +n).sort((x, y) => mix[y] - mix[x])[0], now = mix[n] ?? 0;
  if (other === undefined || now + by < 0 || now + by > 10) return;
  mix[n] = now + by; mix[other] -= by;
  for (const k of [n, other]) if (!mix[k]) { delete mix[k]; emptyInto(s, b); }
  const list = Object.entries(mix);
  b.recipe = +list.sort((x, y) => y[1] - x[1])[0][0];
  if (list.length > 1) b.mix = mix; else delete b.mix;
  delete b.did;
}
export function emptyInto(s, b) {
  const barn = barnFor(s, b);
  for (const [k, o] of Object.entries(b.store)) if (o.n > 0) put(s, barn, k, o.n, o.q, OUTSIDE.includes(k) ? undefined : ageOf(s, k, o, o.n));
  b.store = {};
}

// ---------- what goes wrong ----------
const WAITS = { ...Object.fromEntries(Object.entries(GOODS).map(([k, o]) => [k, `Waiting for ${o.name.toLowerCase()}`])), trees: 'No grown trees nearby, a new grove helps', full: 'The barn is full', way: 'The way is blocked', list: 'Plan a trip for the trader', coins: 'Not enough coins for the trader\'s list' };
/** The one problem of a building, or null. icon: shown above it on the map. */
export function problem(s, b) {
  const d = BUILDINGS[b.type];
  if (b.built < 1) return null;
  if (d.tier && b.family) {
    if (b.unmet?.length && s.hour > (b.grace ?? 0)) return { icon: b.mood < 40 ? 'icon_sad' : 'icon_ok', text: `The ${b.family} family lacks ${b.unmet.map((k) => UNMET[k]).join(' and ')}` };
    return null;
  }
  if (b.type === 'steward' && !familyOf(s, b).length) return { icon: 'icon_work', text: 'The office needs a steward' };
  if (b.type === 'well') return b.empty ? { icon: 'icon_can', text: 'A well has run dry. Homes and fields around it need a better well or another one' } : null;
  if (b.type === 'barn') {
    if (b === cartsOf(s) && (stored(s) >= 1 || s.buildings.some((o) => BUILDINGS[o.type].fields && sum(o.store ?? {}) >= 1)) && !ready(s, 'barn').some((o) => workersOf(s, o).length)) return { icon: 'icon_work', text: `Nobody carries goods from the farms and out of the barn${canHire(s, b).ok ? '' : ', and nobody is free'}` };
    const late = waitsLong(s), open = ready(s, 'barn').find((o) => workersOf(s, o).length < placesOf(s, o));
    return late && b === (open ?? cartsOf(s)) ? { icon: 'icon_work', text: `The ${BUILDINGS[late.type].name.toLowerCase()} waits long for its goods. ${open ? 'A second carrier helps, or a better barn' : 'Improve the barn or its carts'}` } : null;
  }
  if (!d.jobs) return null;
  const here = workersOf(s, b);
  if (d.fields) return here.length ? null : { icon: 'icon_work', text: `${nameOf(s, b)} needs a farmer${canHire(s, b).ok ? '' : ', and nobody is free'}` };
  if (!here.length) return { icon: 'icon_work', text: `Nobody works at the ${d.name.toLowerCase()}${d.skill > 1 || canHire(s, b).ok ? '' : ', and nobody is free'}` };
  const why = here.every((p) => WAITS[p.idle]) ? WAITS[here[0].idle] : null;
  return why ? { icon: GOODS[here[0].idle] ? `icon_${here[0].idle}` : here[0].idle === 'trees' ? 'icon_axe' : 'icon_work', text: `${d.name}: ${why[0].toLowerCase()}${why.slice(1)}` } : null;
}
export const problems = (s) => s.buildings.map((b) => ({ b, ...problem(s, b) })).filter((o) => o.text);

/** How the sown tiles are split: tiles, ripe ones, and tiles whose seeds are ordered but not in the ground yet. Most tiles first. */
export function sownIn(s) {
  const all = {};
  for (const p of s.plots) for (const c of p.cells) {
    const k = c.crop ?? c.plan; if (!k) continue;
    const o = all[k] ??= { k, tiles: 0, ripe: 0, waits: 0 };
    if (c.cure) o.cure = (o.cure ?? 0) + 1;
    if (c.crop) { o.tiles++; if (c.ripe > 0) o.ripe++; } else o.waits++;
  }
  return Object.values(all).sort((a, b) => b.tiles - a.tiles || b.waits - a.waits);
}
/** Farms with no room left while ripe plants wait, and why nobody empties them. */
export function stuckFarms(s) {
  return s.buildings.filter((b) => BUILDINGS[b.type].fields && b.built >= 1).map((b) => {
    const ripe = s.plots.filter((p) => p.farm === b.id).flatMap((p) => p.cells).filter((c) => c.ripe > 0 && stays(s, c.crop, b)).length;
    if (!ripe) return null;
    const kinds = Object.keys(b.store).filter((k) => b.store[k].n >= 1), barns = s.buildings.filter((o) => o.type === 'barn' && o.built >= 1), hands = barns.reduce((n, o) => n + workersOf(s, o).length, 0);
    const why = !hands ? 'nobody' : kinds.some((k) => barnTakes(s, k, true)) ? 'carts' : kinds.some((k) => s.most?.[k] !== undefined && s.goods[k].n >= mostOf(s, k)) ? 'limit' : 'barn';
    return { b, ripe, why };
  }).filter(Boolean);
}
/** Everything that needs a look or lies idle: people without work, workplaces nobody runs or where everybody waits, bare soil, and what farms could still take on. */
export function idleIn(s) {
  const work = s.buildings.filter((b) => placesOf(s, b));
  return {
    people: s.people.filter((p) => !hired(p) && !p.job && !p.trek && !p.haul),
    empty: work.filter((b) => !workersOf(s, b).length),
    resting: work.map((b) => ({ b, here: workersOf(s, b) })).filter(({ b, here }) => here.length && !BUILDINGS[b.type].fields && b.type !== 'yard' && !isShop(b) && here.every((p) => p.idle && !p.task && !p.trip && !p.way.length)).map(({ b, here }) => ({ b, why: here[0].idle })),
    farms: s.buildings.filter((b) => BUILDINGS[b.type].fields && b.built >= 1).map((b) => { const plots = s.plots.filter((p) => p.farm === b.id); return { b, hands: workersOf(s, b).length, bare: plots.reduce((n, p) => n + p.cells.filter(isBare).length, 0), left: freeTiles(s, b), why: plots.map((p) => whyBare(s, p)).find(Boolean) ?? null }; }),
    stuck: stuckFarms(s),
    bad: s.plots.map((p) => ({ p, what: troubleOf(p) })).filter((o) => o.what),
  };
}
