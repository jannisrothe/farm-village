// Where coins come in: the farm shop, and the inn for hot meals. Sellers, customers and the prices you set.
import { W, HOME_W, chance, roadAt } from './map.js';
import { step } from './upgrades.js';
import { wild, loversOf } from './nature.js';
import { GOODS, BUILDINGS } from './data.js';
import { DAY, seasonOf, worth, sum, stored, room, doorOf, go, reach, walk, earn, contentHomes, capital, all } from './rules.js';
import { sellable, workersOf, MEALS } from './village.js';
import { tended } from './valley.js';
import { knows, during } from './town.js';
import { wonders } from './projects.js';

// Stands in until the shop is built.
const NONE = { type: 'shop', level: 0, store: {} };
/** There is one farm shop, in the first village. */
export const shopOf = (s) => capital(s).buildings.find((b) => b.type === 'shop' && b.built >= 1) ?? NONE;
/** Inns of the first village, where guests eat. */
export const inns = (s) => capital(s).buildings.filter((b) => BUILDINGS[b.type].inn && b.built >= 1);
/** Bowls that stand ready in all inns. */
export const served = (s, good) => inns(s).reduce((n, b) => n + (b.table?.[good]?.n ?? 0), 0);
/** A meal at a table costs half as much again as the food alone. */
const MEAL = 1.5;
const onOffer = (s, good) => (GOODS[good].meal ? inns(s).map((b) => b.table?.[good]).find((o) => o?.n >= 1) : shopOf(s).store[good]);
export const sellers = (s) => workersOf(capital(s), shopOf(s));
/** Share of the usual price people still pay. It falls when much of one thing was sold lately, and recovers by itself. */
export const demand = (s, good) => 1 - 0.5 * Math.min(1, s.glut?.[good] ?? 0);
const sold = (s, good, n) => { s.glut ??= {}; s.glut[good] = Math.min(1.2, (s.glut[good] ?? 0) + (n * Math.sqrt(GOODS[good].price)) / ((320 + 200 * s.stage) * (step(shopOf(s)).market ?? 1))); };
/** What customers think is a fair price right now. */
export const usual = (s, good, q = (onOffer(s, good)?.n >= 1 ? onOffer(s, good) : capital(s).goods[good]).q) => GOODS[good].price * (GOODS[good].meal ? MEAL : 1) * worth(q) * demand(s, good) * seasonOf(s).pay * (knows(s, 'scales') ? 1.1 : 1) * (s.wish?.good === good && s.hour < s.wish.until ? 1.6 : 1);
const LOWEST = 0.1;
/** How much one click changes a price. Cheap things move in small steps. */
export const priceStep = (coins) => (coins < 3 ? 0.1 : coins < 8 ? 0.2 : 0.5);
// The dearest price a customer accepts lies between these shares of the usual one.
const LEAST = 0.8, MOST = 1.6;
/** Rules a price can follow: so many of ten customers buy, or a share of the usual price. Cheapest first. */
export const ASKS = [10, 9, 8, 7, 6, 5, 4, 3].map((of10) => ({ of10, share: MOST - ((of10 - 0.5) / 10) * (MOST - LEAST) })).concat([-30, -20, -10, -5, 5, 10, 20, 30].map((pct) => ({ pct, share: 1 + pct / 100 })));
const askOf = (o) => o && ASKS.find((a) => a.of10 === o.of10 && a.pct === o.pct);
/** What you ask: a fixed price of your own, or one that follows the usual price by your rule. Without either the seller asks the usual price. */
export const priceOf = (s, good) => s.prices[good] ?? Math.max(LOWEST, Math.min(GOODS[good].price * 4, Math.floor(usual(s, good) * (askOf(s.asks?.[good])?.share ?? 1) * 10 + 1e-6) / 10));
/** Lets the price of one good follow a rule from ASKS, or of everything on sale. */
export function askBy(s, good, { of10, pct }) { s.asks ??= {}; for (const k of good ? [good] : sellable) { delete s.prices[k]; s.asks[k] = of10 ? { of10 } : { pct }; } s.priced = true; }
/** Back to the usual price, for one good or for all of them. */
export function askUsual(s, good) { if (good) { delete s.prices[good]; delete s.asks?.[good]; } else { s.prices = {}; s.asks = {}; } }
export function setPrice(s, good, coins) { delete s.asks?.[good]; s.prices[good] = Math.max(LOWEST, Math.min(GOODS[good].price * 4, Math.round(coins * 10) / 10)); s.priced = true; }
/** How many of ten customers would pay your price. */
export const buyers = (s, good) => Math.round(10 * Math.max(0, Math.min(1, (MOST - priceOf(s, good) / usual(s, good)) / (MOST - LEAST))));

/** Goods on sale at a fixed price that few people pay by now, because the usual price has fallen since. */
export const stale = (s) => sellable.filter((k) => s.prices[k] !== undefined && !s.hold[k] && (GOODS[k].meal ? served(s, k) : shopOf(s).store[k]?.n ?? 0) >= 1 && buyers(s, k) <= 5);

/** Hours between two customers at the farm shop. The last levels of the shop bring more to the counter only. */
export const between = (s) => pace(s) / (step(shopOf(s)).draw ?? 1);
/** Hours between two people on the way here. A good name, a bigger shop and a lively valley bring more. */
const pace = (s) => (1.55 - s.name / 140) / ((1 + 0.45 * (shopOf(s).level ?? 0) + 0.004 * wild(s).score + 0.12 * s.stage + 0.12 * wonders(s) + (s.wonders?.greatbridge ? 0.12 : 0) + 0.03 * all(s, (v) => contentHomes(v, 2)) + 0.05 * all(s, (v) => contentHomes(v, 3)) + 0.08 * all(s, (v) => contentHomes(v, 4))) * seasonOf(s).come * (knows(s, 'fame') ? 1.25 : 1) * (during(s, 'crowd') ? 2 : 1) * (s.villages.some((v) => tended(v, 'bath').length) ? 1.25 : 1));

/** Someone comes to the shop or an inn. They stand side by side. */
export function visit(s, who, more, to = shopOf(s)) {
  // As long as nobody has explored the east, customers step out of the mist.
  const [sx, sy] = doorOf(to), east = s.guest % 2 === 0, x = east ? (s.seen.hills ? W : HOME_W) - 1 : 0;
  const v = { id: s.guest++, who, x, y: roadAt(x), from: [x, roadAt(x)], dir: east ? 'left' : 'right', way: [], phase: 'come', left: 0.2, goal: true, ...more };
  if (go(s, v, sx + (v.inn ? [-2, 2, -1, 1][v.id % 4] : (v.id % 5) - 2), sy) || reach(s, v, sx, sy)) s.visitors.push(v);
  return v;
}
/** One item from the counter or a table, if it is there and not too dear. */
function sell(s, v, good, most, pile = shopOf(s).store[good]) {
  if (s.hold[good] || !(pile?.n >= 1)) return 'none';
  const price = priceOf(s, good), fair = usual(s, good, pile.q);
  if (price > fair * v.limit) return 'dear';
  const n = Math.min(Math.max(1, Math.round(most * (price < fair ? 1.25 : 1))), Math.floor(pile.n));
  pile.n -= n; v.got ??= good; (v.bought ??= []).push([good, n]);
  v.pays = (v.pays ?? 0) + n * price * (v.nature ? TIP : 1);
  s.name = Math.min(100, s.name + (pile.q - 50) / 60);
  (s.soldToday ??= {})[good] = (s.soldToday[good] ?? 0) + n;
  sold(s, good, n);
  return null;
}
function serve(s, v) {
  const at = { x: v.x, y: v.y - 1 };
  if (v.order) { earn(s, at, v.order.pays, 'Orders'); v.cart = { good: v.order.good, n: v.order.n }; return; }
  if (v.merchant) {
    const store = shopOf(s).store, good = sellable.filter((k) => !s.hold[k] && store[k]?.n >= 8).sort((a, b) => store[b].n - store[a].n)[0];
    if (good && !sell(s, v, good, 30 + 25 * (shopOf(s).level ?? 0))) v.cart = { good, n: v.bought[0][1] };
  } else for (const o of v.list) { let why = sell(s, v, o.good, o.n);
    // What they came for is gone: most people look at what else is on the counter.
    if (why === 'none') { const store = shopOf(s).store, else_ = sellable.filter((k) => !s.hold[k] && !GOODS[k].meal && store[k]?.n >= 1 && !v.list.some((q) => q.good === k)).sort((a, b) => store[b].n - store[a].n)[0]; if (else_ && !sell(s, v, else_, Math.max(1, Math.round((o.n * GOODS[o.good].price) / GOODS[else_].price)))) why = null; }
    if (why && !v.why) { v.why = why; v.want = o.good; }
  }
  if (v.pays) { earn(s, at, v.pays, 'Shop'); s.served++; } else if (!v.merchant) { s.missed++; v.sad = true; (s.why ??= {})[v.why] = (s.why[v.why] ?? 0) + 1; s.name = Math.max(10, s.name - (v.why === 'dear' ? 0.3 : 0.5)); }
}
/** Guests of the inn: they eat at the tables, pay and leave. */
function dine(s, v, dt) {
  const b = inns(s).find((o) => o.id === v.inn), leave = () => { v.phase = 'go'; if (!go(s, v, ...v.from)) v.gone = true; };
  if (v.phase !== 'eat') {
    const { good, n } = v.list[0];
    v.phase = 'eat'; v.dir = 'up';
    const why = !b || !workersOf(capital(s), b).length ? 'nobody' : sell(s, v, good, n, b.table?.[good]);
    if (why) { v.why = why; v.want = good; v.sad = true; s.missed++; (s.why ??= {})[why] = (s.why[why] ?? 0) + 1; s.name = Math.max(10, s.name - 0.3); leave(); return; }
    v.left = 0.8;
  }
  v.left -= dt;
  if (v.left > 0) return;
  earn(s, { x: v.x, y: v.y - 1 }, v.pays, 'Inn'); s.served++;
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
    b.guestIn = ((pace(s) * 1.6) / (BUILDINGS[b.type].draw ?? 1)) * (0.6 + chance(s.guest, day, 84) * 0.8);
    const good = list[Math.floor(chance(s.guest, day, 85) * list.length)];
    visit(s, chance(s.guest, day, 86) < 0.5 ? 'visitor1' : 'visitor2', { inn: b.id, list: [{ good, n: 1 + Math.floor(chance(s.guest, day, 87) * 3) }], limit: LEAST + chance(s.guest, day, 88) * (MOST - LEAST) }, b);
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
export function guests(s, dt) {
  const shop = shopOf(s), day = Math.floor(s.hour / DAY + 1e-9);
  // Word gets around: people come for what they have seen on the counter before.
  for (const [k, pile] of Object.entries(shop.store)) if (pile.n >= 1) (s.known ??= {})[k] = true;
  const known = Object.keys(s.known ?? {}).filter((k) => !s.hold[k] && !GOODS[k].meal);
  if (known.length) {
    s.wait = (s.wait ?? 1) - dt;
    // The first customer of a guided start doesn't take long.
    if (s.guide && !s.served && !s.visitors.length && sum(shop.store) >= 1) s.wait = Math.min(s.wait, 0.2);
    if (s.wait <= 0) {
      // Few people walk to an empty shop.
      s.wait = between(s) * (0.6 + chance(s.guest, day, 70) * 0.8) * (sum(shop.store) < 1 ? 2 : 1);
      const left = [...known], list = [], wish = s.wish && s.hour < s.wish.until && known.includes(s.wish.good) && chance(s.guest, day, 77) < 0.5 ? s.wish.good : null;
      const many = 1 + Math.floor(chance(s.guest, day, 71) * Math.min(3, 1 + s.stage));
      for (let i = 0; i < many && left.length; i++) { const good = !i && wish ? wish : left[Math.floor(chance(s.guest, day, 72 + i) * left.length)]; left.splice(left.indexOf(good), 1); list.push({ good, n: Math.max(1, Math.min(16, Math.round(((9 + chance(s.guest, day, 80 + i) * 15) * (1 + 0.4 * s.stage)) / GOODS[good].price))) }); }
      visit(s, chance(s.guest, day, 76) < 0.5 ? 'visitor1' : 'visitor2', { list, limit: LEAST + chance(s.guest, day, 75) * (MOST - LEAST) });
    }
  }
  if (known.length && s.hour % DAY >= 12 && s.lastMerchant !== day) { s.lastMerchant = day; visit(s, 'merchant', { merchant: true, limit: 1.05, cart: { n: 0 } }); }
  hungry(s, dt, day);
  natureLovers(s, dt, day, known);
  const free = sellers(s).filter((p) => p.counter).length * (step(shop).serves ?? 1);
  let busy = 0;
  for (const v of s.visitors) {
    if (walk(s, v, dt, v.cart ? 0.75 : 0.9)) continue;
    if (v.phase === 'go') { v.gone = true; continue; }
    if (v.inn) { dine(s, v, dt); continue; }
    v.phase = 'buy'; v.dir = 'up';
    v.waited = (v.waited ?? 0) + dt;
    // A bigger shop lets every seller serve more customers at once.
    if (busy < free) { busy++; v.left -= dt; if (v.left > 0) continue; serve(s, v); } else if (v.waited < 2.5 || v.order) continue; else { v.sad = true; v.why = 'nobody'; s.missed++; (s.why ??= {}).nobody = (s.why.nobody ?? 0) + 1; s.name = Math.max(10, s.name - 0.5); }
    v.phase = 'go';
    if (!go(s, v, ...v.from)) v.gone = true;
  }
  if (s.visitors.some((v) => v.gone)) s.visitors = s.visitors.filter((v) => !v.gone);
}

/** Sellers stay behind the counter. */
export function sellerWork(s, p) {
  const shop = shopOf(s), [sx, sy] = doorOf(shop), at = (x, y) => Math.hypot(p.x - x, p.y - y) < 0.6;
  // The way behind the counter is at its left end.
  if (at(shop.x - 1, shop.y + 2) || at(sx, sy)) { p.counter = true; p.dir = 'down'; return; }
  p.counter = false;
  go(s, p, shop.x - 1, shop.y + 2) || reach(s, p, sx, sy);
}
