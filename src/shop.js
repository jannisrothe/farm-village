// Where coins come in: the farm shop, and the inn for hot meals. Sellers, customers and the prices you set.
import { W, HOME_W, chance, roadAt } from './map.js';
import { step } from './upgrades.js';
import { wild, loversOf } from './nature.js';
import { GOODS, BUILDINGS, STALLS } from './data.js';
import { DAY, seasonOf, worth, sum, stored, room, doorOf, go, reach, walk, earn, contentHomes, capital, all } from './rules.js';
import { sellable, workersOf, MEALS, takeBack } from './village.js';
import { tended, gateOf } from './valley.js';
import { knows, during, studied } from './town.js';
import { wonders } from './projects.js';

// Stands in until the shop is built.
const NONE = { type: 'shop', level: 0, store: {} };
/** The first farm shop, in the first village. */
export const shopOf = (s) => capital(s).buildings.find((b) => isShop(b) && b.built >= 1) ?? NONE;
/** Farm shops and the farmers market. */
export const isShop = (b) => !!BUILDINGS[b.type].shop;
/** All shops of the valley, or of one village. */
export const shopsOf = (s) => s.buildings.filter((b) => isShop(b) && b.built >= 1);
export const allShops = (s) => s.villages.flatMap(shopsOf);
const villageWith = (s, b) => (b.id ? s.villages.find((v) => v.buildings.includes(b)) : null) ?? capital(s);
/** The books of a shop: its prices, what was sold lately and what people know it for. The first shop keeps them with the valley, together with the inns. */
const booksOf = (s, b) => (b === shopOf(s) ? s : b);
/** The level of a shop. The farmers market counts as the highest one. */
const grade = (b) => (b.type === 'farmersmarket' ? 4 : b.level ?? 0);
export const pricesOf = (s, b = shopOf(s)) => { const o = booksOf(s, b); return { fixed: o.prices ?? {}, asks: o.asks ?? {}, why: o.why ?? {}, known: o.known ?? {} }; };
/** Whether a shop sells something. Meals are sold at the inns, for all of them together. */
export const sells = (s, good, b = shopOf(s)) => !s.hold[good] && !b.off?.[good];
/** Lets a shop sell something, or stops it. What lies on the counter then goes back to the barn. */
export function offer(s, good, on, b = shopOf(s)) {
  if (GOODS[good].meal) { s.hold[good] = !on; return; }
  // Older games kept goods back in all shops at once.
  if (s.hold[good]) { for (const o of allShops(s)) (o.off ??= {})[good] = true; delete s.hold[good]; }
  if (on) { delete b.off?.[good]; return; }
  (b.off ??= {})[good] = true; takeBack(villageWith(s, b), b, good);
}
/** Steps for how much of the shelf one product may take. */
export const SHELVES = [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.75, 1];
/** How many shops a village can have. */
export const mostShops = (s) => (s.place !== 'home' ? 1 : s.stage < 2 ? 1 : s.stage < 3 ? 2 : 3);
/** Inns of the first village, where guests eat. */
export const inns = (s) => capital(s).buildings.filter((b) => BUILDINGS[b.type].inn && b.built >= 1);
/** Bowls that stand ready in all inns. */
export const served = (s, good) => inns(s).reduce((n, b) => n + (b.table?.[good]?.n ?? 0), 0);
/** A meal at a table costs half as much again as the food alone. */
const MEAL = 1.5;
const onOffer = (s, good, at) => (GOODS[good].meal ? inns(s).map((b) => b.table?.[good]).find((o) => o?.n >= 1) : at.store[good]);
export const sellers = (s, b = shopOf(s)) => workersOf(villageWith(s, b), b);
/** Customers of this shop. */
export const customersAt = (s, b) => s.visitors.filter((v) => !v.inn && (v.shop ?? shopOf(s).id) === b.id);
/** Share of the usual price people still pay. It falls when much of one thing was sold lately, and recovers by itself. */
export const demand = (s, good, b = shopOf(s)) => 1 - 0.5 * Math.min(1, booksOf(s, b).glut?.[good] ?? 0);
const sold = (s, good, n, b) => { const o = booksOf(s, b); o.glut ??= {}; o.glut[good] = Math.min(1.2, (o.glut[good] ?? 0) + (n * Math.sqrt(GOODS[good].price)) / ((320 + 200 * s.stage) * (step(b).market ?? 1))); };
/** What customers think is a fair price right now. */
export const usual = (s, good, q, b = shopOf(s)) => { q ??= (onOffer(s, good, b)?.n >= 1 ? onOffer(s, good, b) : villageWith(s, b).goods[good]).q; return GOODS[good].price * (GOODS[good].meal ? MEAL : 1) * worth(q) * demand(s, good, b) * seasonOf(s).pay * (knows(s, 'scales') ? 1.1 : 1) * (s.wish?.good === good && s.hour < s.wish.until ? 1.6 : 1); };
const LOWEST = 0.1;
/** How much one click changes a price. Cheap things move in small steps. */
export const priceStep = (coins) => (coins < 3 ? 0.1 : coins < 8 ? 0.2 : 0.5);
// The dearest price a customer accepts lies between these shares of the usual one.
const LEAST = 0.8, MOST = 1.6;
/** Rules a price can follow: so many of ten customers buy, or a share of the usual price. Cheapest first. */
export const ASKS = [10, 9, 8, 7, 6, 5, 4, 3].map((of10) => ({ of10, share: MOST - ((of10 - 0.5) / 10) * (MOST - LEAST) })).concat([-30, -20, -10, -5, 5, 10, 20, 30].map((pct) => ({ pct, share: 1 + pct / 100 })));
const askOf = (o) => o && ASKS.find((a) => a.of10 === o.of10 && a.pct === o.pct);
/** What you ask: a fixed price of your own, or one that follows the usual price by your rule. Without either the seller asks the usual price. */
export const priceOf = (s, good, b = shopOf(s)) => { const o = booksOf(s, b); return o.prices?.[good] ?? Math.max(LOWEST, Math.min(GOODS[good].price * 4, Math.floor(usual(s, good, undefined, b) * (askOf(o.asks?.[good])?.share ?? 1) * 10 + 1e-6) / 10)); };
/** Lets the price of one good follow a rule from ASKS, or of everything on sale. */
export function askBy(s, good, { of10, pct }, b = shopOf(s)) { const o = booksOf(s, b); o.asks ??= {}; for (const k of good ? [good] : sellable) { delete o.prices?.[k]; o.asks[k] = of10 ? { of10 } : { pct }; } s.priced = true; }
/** Back to the usual price, for one good or for all of them. */
export function askUsual(s, good, b = shopOf(s)) { const o = booksOf(s, b); if (good) { delete o.prices?.[good]; delete o.asks?.[good]; } else { o.prices = {}; o.asks = {}; } }
export function setPrice(s, good, coins, b = shopOf(s)) { const o = booksOf(s, b); delete o.asks?.[good]; (o.prices ??= {})[good] = Math.max(LOWEST, Math.min(GOODS[good].price * 4, Math.round(coins * 10) / 10)); s.priced = true; }
/** How many of ten customers would pay your price. */
export const buyers = (s, good, b = shopOf(s)) => Math.round(10 * Math.max(0, Math.min(1, (MOST - priceOf(s, good, b) / usual(s, good, undefined, b)) / (MOST - LEAST))));

/** Goods on sale at a fixed price that few people pay by now, because the usual price has fallen since. */
export const stale = (s, b = shopOf(s)) => sellable.filter((k) => booksOf(s, b).prices?.[k] !== undefined && sells(s, k, b) && (GOODS[k].meal ? served(s, k) : b.store[k]?.n ?? 0) >= 1 && buyers(s, k, b) <= 5);

/** Hours between two customers at the farm shop. The last levels of the shop bring more to the counter only. */
export const between = (s, b = shopOf(s)) => pace(s, b) / (step(b).draw ?? 1);
/** Hours between two people on the way here. A good name, a bigger shop and a lively valley bring more. */
const pace = (s, b = shopOf(s)) => (1.55 - s.name / 140) / ((1 + 0.45 * grade(b) + 0.004 * wild(s).score + 0.12 * s.stage + 0.12 * wonders(s) + (s.wonders?.greatbridge ? 0.12 : 0) + 0.03 * all(s, (v) => contentHomes(v, 2)) + 0.05 * all(s, (v) => contentHomes(v, 3)) + 0.08 * all(s, (v) => contentHomes(v, 4))) * seasonOf(s).come * (knows(s, 'fame') ? 1.25 : 1) * studied(s, 'Trade') * (during(s, 'crowd') ? 2 : 1) * (s.villages.some((v) => tended(v, 'bath').length) ? 1.25 : 1));

/** Hours between two people on the road to one shop, and to one inn. When more want to come, one shops for several households and takes more home. */
const ROAD = 0.35, TABLES = 0.7;
/** For how many customers somebody counts. */
const heads = (v) => v.heads ?? 1;
/** Someone comes to the shop or an inn. They stand side by side. */
export function visit(s, who, more, to = shopOf(s)) {
  const there = villageWith(s, to);
  // As long as nobody has explored the east, customers step out of the mist.
  const [sx, sy] = doorOf(to), east = s.guest % 2 === 0, x = east ? (s.seen.hills ? W : HOME_W) - 1 : 0;
  // Customers of the other villages come by boat.
  const from = there === capital(s) ? [x, roadAt(x)] : gateOf(there);
  const v = { id: s.guest++, who, x: from[0], y: from[1], from, dir: east ? 'left' : 'right', way: [], phase: 'come', left: 0.2, goal: true, ...(more.inn ? {} : { shop: to.id }), ...(there === capital(s) ? {} : { village: there.id }), ...more };
  const [ax, ay] = v.inn ? [sx + [-2, 2, -1, 1][v.id % 4], sy] : counterFor(to, v);
  if (go(there, v, ax, ay) || reach(there, v, sx, sy)) s.visitors.push(v);
  return v;
}
/** Where a customer stands: in front of the counter, or at the market in front of the stall with what they want. */
function counterFor(b, v) {
  const [x, y] = doorOf(b);
  if (b.type !== 'farmersmarket') return [x + (v.id % 5) - 2, y];
  // Until the stalls are up, everything is sold in front of the hall.
  if (!b.level) return [b.x + 5 + (v.id % 4), b.y + 3];
  const good = v.list?.[0]?.good, at = good ? STALLS.find((o) => o.sells(good)) : STALLS[v.id % STALLS.length];
  return [b.x + at.x + (v.id % 2), b.y + at.y + 1];
}
/** Sends customers on to where the shop stands now. */
export function follow(s, b) { const there = villageWith(s, b); for (const v of customersAt(s, b)) if (v.phase !== 'go') { v.phase = 'come'; v.way = []; const [x, y] = counterFor(b, v); if (!go(there, v, x, y)) reach(there, v, ...doorOf(b)); } }
/** One item from the counter or a table, if it is there and not too dear. */
function sell(s, v, good, most, pile, b) {
  if (!sells(s, good, b) || !(pile?.n >= 1)) return 'none';
  const price = priceOf(s, good, b), fair = usual(s, good, pile.q, b);
  if (price > fair * v.limit) return 'dear';
  const n = Math.min(Math.max(1, Math.round(most * (price < fair ? 1.25 : 1))), Math.floor(pile.n));
  pile.n -= n; v.got ??= good; (v.bought ??= []).push([good, n]);
  v.pays = (v.pays ?? 0) + n * price * (v.nature ? TIP : 1);
  s.name = Math.min(100, s.name + ((pile.q - 50) / 60) * heads(v));
  (s.soldToday ??= {})[good] = (s.soldToday[good] ?? 0) + n;
  sold(s, good, n, b ?? shopOf(s));
  return null;
}
function serve(s, v, b) {
  const store = b.store, books = booksOf(s, b), at = { x: v.x, y: v.y - 1 };
  if (v.order) { earn(s, at, v.order.pays, 'Orders'); v.cart = { good: v.order.good, n: v.order.n }; return; }
  if (v.merchant) {
    const good = sellable.filter((k) => sells(s, k, b) && store[k]?.n >= 8).sort((a, b) => store[b].n - store[a].n)[0];
    if (good && !sell(s, v, good, (30 + 25 * grade(b)) * (step(b).basket ?? 1), store[good], b)) v.cart = { good, n: v.bought[0][1] };
  } else for (const o of v.list) { let why = sell(s, v, o.good, o.n, store[o.good], b);
    // What they came for is gone: most people look at what else is on the counter.
    if (why === 'none') { const else_ = sellable.filter((k) => sells(s, k, b) && !GOODS[k].meal && store[k]?.n >= 1 && !v.list.some((q) => q.good === k)).sort((a, b) => store[b].n - store[a].n)[0]; if (else_ && !sell(s, v, else_, Math.max(1, Math.round((o.n * GOODS[o.good].price) / GOODS[else_].price)), store[else_], b)) why = null; }
    if (why && !v.why) { v.why = why; v.want = o.good; }
  }
  if (v.pays) { earn(s, at, v.pays, 'Shop'); b.earned = (b.earned ?? 0) + v.pays; s.served += heads(v); } else if (!v.merchant) { s.missed += heads(v); v.sad = true; (books.why ??= {})[v.why] = (books.why[v.why] ?? 0) + heads(v); s.name = Math.max(10, s.name - (v.why === 'dear' ? 0.3 : 0.5) * heads(v)); }
}
/** Guests of the inn: they eat at the tables, pay and leave. */
function dine(s, v, dt) {
  const b = inns(s).find((o) => o.id === v.inn), leave = () => { v.phase = 'go'; if (!go(s, v, ...v.from)) v.gone = true; };
  if (v.phase !== 'eat') {
    const { good, n } = v.list[0];
    v.phase = 'eat'; v.dir = 'up';
    const why = !b || !workersOf(capital(s), b).length ? 'nobody' : sell(s, v, good, n, b.table?.[good]);
    if (why) { v.why = why; v.want = good; v.sad = true; s.missed += heads(v); (s.why ??= {})[why] = (s.why[why] ?? 0) + heads(v); s.name = Math.max(10, s.name - 0.3 * heads(v)); leave(); return; }
    v.left = 0.8;
  }
  v.left -= dt;
  if (v.left > 0) return;
  earn(s, { x: v.x, y: v.y - 1 }, v.pays, 'Inn'); s.served += heads(v);
  leave();
}
/** Every inn where someone works and a meal is ready has guests of its own. A market inn brings more of them. */
function hungry(s, dt, day) {
  // Nobody sets out for a bowl that someone on the way will eat.
  const promised = (b, k) => s.visitors.reduce((n, v) => n + (v.inn === b.id && v.phase === 'come' && v.list[0].good === k ? v.list[0].n : 0), 0);
  for (const b of inns(s)) {
    const list = workersOf(capital(s), b).length ? MEALS.filter((k) => !s.hold[k] && (b.table?.[k]?.n ?? 0) - promised(b, k) >= 3) : [];
    if (!list.length) continue;
    b.guestIn = (b.guestIn ?? 1) - dt;
    if (b.guestIn > 0) continue;
    const gap = (pace(s) * 1.6) / (BUILDINGS[b.type].draw ?? 1), many = Math.max(1, TABLES / gap);
    b.guestIn = gap * many * (0.6 + chance(s.guest, day, 84) * 0.8);
    const good = list[Math.floor(chance(s.guest, day, 85) * list.length)];
    visit(s, chance(s.guest, day, 86) < 0.5 ? 'visitor1' : 'visitor2', { inn: b.id, heads: Math.round(many), list: [{ good, n: Math.round((1 + Math.floor(chance(s.guest, day, 87) * 3)) * many) }], limit: LEAST + chance(s.guest, day, 88) * (MOST - LEAST) }, b);
  }
}
/** People who come for the animals pay a quarter more. */
const TIP = 1.25;
function natureLovers(s, dt, day, known) {
  const n = loversOf(wild(s).score);
  if (!n) return;
  s.loverWait = (s.loverWait ?? 6) - dt;
  if (s.loverWait > 0) return;
  s.loverWait = (DAY / n) * (0.7 + chance(s.guest, day, 90) * 0.6);
  const who = chance(s.guest, day, 91) < 0.5 ? 'visitor1' : 'visitor2', store = shopOf(s).store;
  const meals = inns(s).filter((b) => workersOf(capital(s), b).length).flatMap((b) => MEALS.filter((k) => !s.hold[k] && (b.table?.[k]?.n ?? 0) >= 6).map((good) => ({ b, good })));
  if (meals.length && chance(s.guest, day, 92) < 0.5) { const { b, good } = meals[s.guest % meals.length]; visit(s, who, { nature: true, inn: b.id, list: [{ good, n: 3 }], limit: MOST }, b); return; }
  const list = known.filter((k) => store[k]?.n >= 1).sort((a, b) => store[b].n - store[a].n).slice(0, 2).map((good) => ({ good, n: Math.max(1, Math.min(16, Math.round((20 * (1 + 0.4 * s.stage)) / GOODS[good].price))) }));
  if (list.length) visit(s, who, { nature: true, list, limit: MOST });
}
/** Everyone who comes to one shop: customers for what they have seen there before, and once a day the merchant. */
function callers(s, b, dt, day) {
  const o = booksOf(s, b), full = sum(b.store), basket = step(b).basket ?? 1;
  // Word gets around: people come for what they have seen on the counter before.
  for (const [k, pile] of Object.entries(b.store)) if (b.off?.[k]) { if (pile.n >= 1) takeBack(villageWith(s, b), b, k); } else if (pile.n >= 1) (o.known ??= {})[k] = true;
  const known = Object.keys(o.known ?? {}).filter((k) => sells(s, k, b) && !GOODS[k].meal);
  if (!known.length) return known;
  o.wait = (o.wait ?? 1) - dt;
  // The first customer of a guided start doesn't take long.
  if (s.guide && !s.served && !s.visitors.length && full >= 1) o.wait = Math.min(o.wait, 0.2);
  if (o.wait <= 0) {
    // Few people walk to an empty shop.
    const gap = between(s, b), group = Math.max(1, ROAD / gap);
    o.wait = gap * group * (0.6 + chance(s.guest, day, 70) * 0.8) * (full < 1 ? 2 : 1);
    const left = [...known], list = [], wish = s.wish && s.hour < s.wish.until && known.includes(s.wish.good) && chance(s.guest, day, 77) < 0.5 ? s.wish.good : null;
    const many = 1 + Math.floor(chance(s.guest, day, 71) * Math.min(3, 1 + s.stage));
    for (let i = 0; i < many && left.length; i++) { const good = !i && wish ? wish : left[Math.floor(chance(s.guest, day, 72 + i) * left.length)]; left.splice(left.indexOf(good), 1); list.push({ good, n: Math.max(1, Math.round(basket * group * Math.min(16, Math.round(((9 + chance(s.guest, day, 80 + i) * 15) * (1 + 0.4 * s.stage)) / GOODS[good].price)))) }); }
    visit(s, chance(s.guest, day, 76) < 0.5 ? 'visitor1' : 'visitor2', { list, heads: Math.round(group), limit: LEAST + chance(s.guest, day, 75) * (MOST - LEAST) }, b);
  }
  if (s.hour % DAY >= 12 && o.lastMerchant !== day) { o.lastMerchant = day; visit(s, 'merchant', { merchant: true, limit: 1.05, cart: { n: 0 } }, b); }
  return known;
}
export function guests(s, dt) {
  const main = shopOf(s), day = Math.floor(s.hour / DAY + 1e-9), shops = allShops(s), known = callers(s, main, dt, day);
  for (const b of shops) if (b !== main) callers(s, b, dt, day);
  hungry(s, dt, day);
  natureLovers(s, dt, day, known);
  // A bigger shop lets every seller serve more customers at once.
  const free = new Map(shops.map((b) => [b.id, sellers(s, b).filter((p) => p.counter).length * (step(b).serves ?? 1)]));
  for (const v of s.visitors) {
    // Whoever is on the way to a shop that was removed turns around.
    if (v.shop && v.phase !== 'go' && !shops.some((b) => b.id === v.shop)) { v.phase = 'go'; if (!go(v.village ? s.villages.find((o) => o.id === v.village) ?? s : s, v, ...v.from)) v.gone = true; }
    if (walk(v.village ? s.villages.find((o) => o.id === v.village) ?? s : s, v, dt, v.cart ? 0.75 : 0.9)) continue;
    if (v.phase === 'go') { v.gone = true; continue; }
    if (v.inn) { dine(s, v, dt); continue; }
    const b = shops.find((o) => o.id === (v.shop ?? main.id)), left = free.get(b?.id) ?? 0, books = b ? booksOf(s, b) : s;
    v.phase = 'buy'; v.dir = 'up';
    v.waited = (v.waited ?? 0) + dt;
    if (left > 0) { free.set(b.id, left - 1); v.left -= dt; if (v.left > 0) continue; serve(s, v, b); } else if (b && (v.waited < 2.5 || v.order)) continue; else { v.sad = true; v.why = 'nobody'; s.missed += heads(v); (books.why ??= {}).nobody = (books.why.nobody ?? 0) + heads(v); s.name = Math.max(10, s.name - 0.5 * heads(v)); }
    v.phase = 'go';
    if (!go(v.village ? s.villages.find((o) => o.id === v.village) ?? s : s, v, ...v.from)) v.gone = true;
  }
  if (s.visitors.some((v) => v.gone)) s.visitors = s.visitors.filter((v) => !v.gone);
}

/** Sellers stay behind the counter, or at their stall in the market. */
export function sellerWork(s, p) {
  const shop = s.buildings.find((b) => b.id === p.job), [sx, sy] = doorOf(shop), at = (x, y) => Math.hypot(p.x - x, p.y - y) < 0.6;
  let [x, y] = [shop.x - 1, shop.y + 2];
  // The way behind the counter is at its left end.
  if (shop.type === 'farmersmarket') { const n = sellers(s, shop).indexOf(p); [x, y] = !shop.level ? [shop.x + 5 + n, shop.y + 2] : n < STALLS.length ? [shop.x + STALLS[n].x + 2, shop.y + STALLS[n].y + 1] : [shop.x + n, shop.y + 2]; }
  if (at(x, y) || at(sx, sy)) { p.counter = true; p.dir = 'down'; return; }
  p.counter = false;
  go(s, p, x, y) || reach(s, p, sx, sy);
}
