// Buying from other villages: three neighbours, their stock and prices, and the trader's trips to them.
import { W, HOME_W, chance, roadAt } from './map.js';
import { GOODS } from './data.js';
import { lay } from './fresh.js';
import { step } from './upgrades.js';
import { DAY, book, tell, doorOf, reach, send, ready, sum, worth, barnFor } from './rules.js';
import { spare, coming, start } from './village.js';
import { firstTime } from './town.js';

// days: one way. sells: what one costs there with an average stock. wants: what they buy from us.
export const NEIGHBOURS = {
  salt: { name: 'Salt village', days: 0.5, sells: { salt: 4, glass: 9 }, wants: ['bread', 'potato', 'pickles', 'clothes'], text: 'Salt pans and a glassworks on the plain in the west.' },
  hill: { name: 'Hill town', days: 1, sells: { tea: 6, nutcake: 10 }, wants: ['flatbread', 'jam', 'linen', 'wine'], text: 'Tea terraces and nut trees, high up in the north.' },
  harbour: { name: 'Harbour town', days: 1.5, sells: { lemon: 5, spice: 9 }, wants: ['juice', 'pumpkin', 'cake', 'dried', 'furniture'], text: 'Ships from far away land here, down by the sea in the east.' },
};
/** The most a neighbour has of one good, and the most they buy of one. */
export const STOCK = 40, APPETITE = 30;
// Coins the trader never takes along.
const PURSE = 30;
const goodsOf = (id) => Object.keys(NEIGHBOURS[id].sells);
/** What a neighbour has, still wants, and how much they trust us. */
export function marketOf(s, id) {
  const all = (s.market ??= {});
  return (all[id] ??= { trust: 0, seen: s.hour, stock: Object.fromEntries(goodsOf(id).map((k) => [k, STOCK * 0.75])), needs: Object.fromEntries(NEIGHBOURS[id].wants.map((k) => [k, APPETITE])) });
}
/** What one costs there now. It gets dearer when little is left, and cheaper with trust. */
export function askedAt(s, id, k) {
  const m = marketOf(s, id), day = Math.floor(s.hour / DAY + 1e-9), n = Object.keys(GOODS).indexOf(k);
  return Math.round(NEIGHBOURS[id].sells[k] * (1.25 - 0.4 * (m.stock[k] / STOCK)) * (1 - 0.002 * m.trust) * (0.92 + 0.16 * chance(day, n, 101)) * 10) / 10;
}
/** What they pay for one of ours. The more they have bought lately, the less. */
export const paidAt = (s, id, k, q = 70) => Math.round(GOODS[k].price * worth(q) * (0.65 + 0.35 * (marketOf(s, id).needs[k] / APPETITE)) * (s.stage >= 5 ? 1.1 : 1) * 10) / 10;
/** Every morning neighbours have made more, and used up some of what they bought. Without a visit for a season, trust fades. */
export function marketDay(s) {
  for (const id of Object.keys(NEIGHBOURS)) {
    const m = marketOf(s, id);
    for (const k in m.stock) m.stock[k] = Math.min(STOCK, m.stock[k] + 8);
    for (const k in m.needs) m.needs[k] = Math.min(APPETITE, m.needs[k] + 5);
    if (s.hour - m.seen > 6 * DAY) m.trust = Math.max(0, m.trust - 1);
  }
}

// ---------- the lists ----------
export const postOf = (s) => ready(s, 'tradepost')[0];
/** How much fits on the trader's cart, each way. */
export const cartRoom = (s, b) => Math.round(step(b).load * (s.stage >= 5 ? 1.5 : 1));
/** The list for one neighbour. buy: how many, and the highest price. sell: how many. go: once. again: whenever half is used up. */
export const planOf = (b, id) => ((b.plans ??= {})[id] ??= { buy: {}, sell: {}, go: false, again: false });
const total = (list) => Object.values(list).reduce((n, o) => n + (o.n ?? o), 0);
/** How many to bring. Without a price of your own the trader pays up to a quarter more than today. */
export function setBuy(s, b, id, k, n, most) {
  const { buy } = planOf(b, id), free = cartRoom(s, b) - total(buy) + (buy[k]?.n ?? 0);
  n = Math.max(0, Math.min(n, free));
  if (n) buy[k] = { n, most: Math.max(1, most ?? buy[k]?.most ?? Math.ceil(askedAt(s, id, k) * 1.25)) }; else delete buy[k];
}
export function setSell(s, b, id, k, n) {
  const { sell } = planOf(b, id), free = cartRoom(s, b) - total(sell) + (sell[k] ?? 0);
  n = Math.max(0, Math.min(n, free));
  if (n) sell[k] = n; else delete sell[k];
}
const empty = (o) => !total(o.buy) && !total(o.sell);
export const listed = (b, id) => !!b.plans?.[id] && !empty(b.plans[id]);
/** Whether a repeated list is worth another trip: half of something is used up, or everything to sell is there. */
function due(s, b, o) {
  if (total(o.buy)) return Object.entries(o.buy).some(([k, { n }]) => s.goods[k].n + (b.landed[k]?.n ?? 0) < n / 2);
  return Object.entries(o.sell).every(([k, n]) => (b.store[k]?.n ?? 0) + spare(s, k, b) >= n);
}
/** Where the trader goes next, or null. Single trips come first, then whoever was not visited for longest. */
export function nextTrip(s, b) {
  return Object.entries(b.plans ?? {}).filter(([, o]) => !empty(o) && (o.go || (o.again && due(s, b, o)))).sort(([, x], [, y]) => y.go - x.go || (x.last ?? 0) - (y.last ?? 0))[0]?.[0] ?? null;
}
/** The trader of this post who is on the road, with or without the cart loaded. */
export const onRoad = (s, b) => s.people.find((p) => p.haul?.post === b.id);
/** What the post wants from the barn: the goods for the next trip. */
export function toSell(s, b) {
  const id = !onRoad(s, b) && s.people.some((p) => p.job === b.id) && nextTrip(s, b);
  const goods = id ? Object.entries(b.plans[id].sell).map(([good, n]) => ({ good, n: Math.floor(Math.min(n - (b.store[good]?.n ?? 0) - coming(s, b, good), spare(s, good, b))) })).filter((o) => o.n >= 1) : [];
  return { room: goods.reduce((n, o) => n + o.n, 0), goods };
}

// ---------- on the road ----------
/** Where the road to a neighbour leaves the valley: in the east for the harbour, else in the west. */
function roadEnd(s, id) { const x = id !== 'harbour' ? 0 : (s.seen.hills ? W : HOME_W) - 1; return { x, y: roadAt(x) }; }
/** What a trader does at the post: bring what was bought to the barn, then get ready for the next trip. */
export function traderWork(s, p, b) {
  const barn = barnFor(s, b);
  if (barn && sum(b.landed) >= 1 && sum(s.goods) < ready(s, 'barn').reduce((n, o) => n + step(o).room, 0) - 1) { start(s, p, b, barn); return; }
  const id = nextTrip(s, b);
  // What was meant for another trip goes back to the barn.
  for (const [k, o] of Object.entries(b.store)) if (o.n >= 1 && !(id && b.plans[id].sell[k])) { lay(s, k, b.landed[k] ??= { n: 0, q: o.q }, o.n, o.q); delete b.store[k]; }
  if (!id) { delete b.waits; p.idle = b.last ? 'quiet' : 'list'; return; }
  const o = b.plans[id];
  b.waits ??= s.hour;
  const packed = Object.entries(o.sell).every(([k, n]) => (b.store[k]?.n ?? 0) >= n || (spare(s, k, b) < 1 && !coming(s, b, k)));
  if (!packed && s.hour - b.waits < 6) { p.idle = 'packs'; return; }
  // A repeated trip only fills up what is missing.
  const buy = Object.fromEntries(Object.entries(o.buy).map(([k, q]) => [k, { ...q, n: o.go ? q.n : Math.ceil(q.n - s.goods[k].n - (b.landed[k]?.n ?? 0)) }]).filter(([, q]) => q.n >= 1));
  const cost = Object.values(buy).reduce((n, q) => n + q.n * q.most, 0), purse = Math.max(0, Math.min(cost, Math.floor(s.coins - PURSE))), cheapest = Math.min(...Object.keys(buy).map((k) => askedAt(s, id, k)));
  if (sum(b.store) < 1 && !(purse >= cheapest)) { p.idle = total(o.buy) ? 'coins' : 'packs'; return; }
  const load = Object.entries(b.store).filter(([, q]) => q.n >= 1).map(([good, q]) => ({ good, n: Math.floor(q.n), q: q.q }));
  b.store = {}; delete b.waits; o.go = false; o.last = s.hour;
  if (purse) book(s, 'Other villages', -purse);
  p.haul = { post: b.id, to: id, leg: 'out', buy, purse, load };
  p.cart = load[0] ? { ...load[0] } : { n: 0 };
  hauling(s, p);
}
/** Out to the end of the road, or back from there to the post. */
export function hauling(s, p) {
  if (p.haul.leg === 'out') { const { x, y } = roadEnd(s, p.haul.to); if (reach(s, p, x, y)) { p.task = { type: 'leave', x, y, key: `leave${p.name}${p.home}` }; p.left = 0.05; } else away(s, p); return; }
  const at = s.buildings.find((b) => b.id === p.haul.post) ?? barnFor(s, p);
  if (!send(s, p, 'unpack', at)) unpack(s, p);
}
/** Past the end of the road. */
export function away(s, p) {
  const { days } = NEIGHBOURS[p.haul.to];
  p.haul.leg = 'far';
  Object.assign(p, { task: null, way: [], inside: false, trek: { trade: p.haul.to, from: s.hour, there: s.hour + days * DAY, back: s.hour + 2 * days * DAY } });
}
/** Buying and selling in the other village. */
function deal(s, h) {
  const m = marketOf(s, h.to), b = s.buildings.find((o) => o.id === h.post), report = { to: h.to, sold: [], got: [], missed: [] };
  for (const o of h.load) {
    let n = 0, coins = 0;
    while (n < o.n && m.needs[o.good] >= 1) { coins += paidAt(s, h.to, o.good, o.q); m.needs[o.good]--; n++; }
    if (n) report.sold.push([o.good, n, Math.round(coins)]);
    o.n -= n; h.purse += coins;
  }
  h.load = h.load.filter((o) => o.n >= 1);
  let free = (b ? cartRoom(s, b) : 40) - h.load.reduce((n, o) => n + o.n, 0);
  for (const [k, { n: want, most }] of Object.entries(h.buy)) {
    let n = 0, coins = 0, why = null;
    while (n < want) {
      const price = askedAt(s, h.to, k);
      why = m.stock[k] < 1 ? 'sold out' : price > most ? 'too expensive' : h.purse < price ? 'not enough coins' : free < 1 ? 'no room on the cart' : null;
      if (why) break;
      h.purse -= price; coins += price; m.stock[k]--; free--; n++;
    }
    if (n) { report.got.push([k, n, Math.round(coins)]); h.load.push({ good: k, n, q: 80, at: s.hour, bought: true }); }
    if (why) report.missed.push([k, want - n, why]);
  }
  if (report.sold.length || report.got.length) m.trust = Math.min(100, m.trust + 8);
  m.seen = s.hour; h.dealt = true; h.report = report;
}
/** Looked at while someone is on a trading trip. */
export function trading(s, p) {
  if (!p.haul.dealt && s.hour >= p.trek.there) deal(s, p.haul);
  if (s.hour < p.trek.back) return;
  Object.assign(p, { trek: null, ...roadEnd(s, p.haul.to), pause: 0 });
  p.haul.leg = 'home';
  const [o] = [...p.haul.load].sort((a, b) => b.n - a.n);
  p.cart = o ? { ...o } : { n: 0 };
}
/** Back at the post: goods are unloaded, coins go back into the chest. */
export function unpack(s, p) {
  const h = p.haul, b = s.buildings.find((o) => o.id === h.post), [x, y] = b ? doorOf(b) : [p.x, p.y];
  for (const o of h.load) {
    lay(s, o.good, b ? b.landed[o.good] ??= { n: 0, q: o.q } : s.goods[o.good], o.n, o.q, o.at);
    if (o.bought) s.made[o.good] = (s.made[o.good] ?? 0) + o.n;
  }
  if (h.purse > 0) book(s, 'Other villages', h.purse);
  if (b) b.last = { ...h.report, hour: s.hour };
  const words = (list) => list.map(([k, n]) => `${n} ${GOODS[k].name.toLowerCase()}`).join(' and '), { got, sold } = h.report;
  tell(x, y, got.length || sold.length ? `${p.name} is back from the ${NEIGHBOURS[h.to].name.toLowerCase()}${got.length ? ` with ${words(got)}` : ''}${sold.length ? `${got.length ? ', and' : ' and'} sold ${words(sold)}` : ''}` : `${p.name} is back from the ${NEIGHBOURS[h.to].name.toLowerCase()} with nothing. See the merchant house`, 'done');
  if (got.length || sold.length) firstTime(s, 'trade');
  p.haul = null; p.cart = null;
  // Whoever has no home here any more leaves for good.
  if (!s.buildings.some((o) => o.id === p.home)) s.people.splice(s.people.indexOf(p), 1);
}
