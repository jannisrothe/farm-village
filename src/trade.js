// Buying from other villages: three neighbours, their stock and prices, and the trader's trips to them.
import { W, HOME_W, chance, roadAt } from './map.js';
import { GOODS } from './data.js';
import { lay } from './fresh.js';
import { step } from './upgrades.js';
import { DAY, book, tell, doorOf, reach, send, ready, sum, worth, barnFor } from './rules.js';
import { spare, coming, start } from './village.js';
import { firstTime, knows } from './town.js';
import { surplusOf, surplusIn, sellBulk, bulkDay } from './surplus.js';

// days: one way. sells: what one costs there with an average stock. wants: what they buy from us.
export const NEIGHBOURS = {
  salt: { name: 'Salt village', days: 0.5, sells: { salt: 4, glass: 9 }, wants: ['bread', 'potato', 'pickles', 'clothes'], text: 'Salt pans and a glassworks on the plain in the west.' },
  hill: { name: 'Hill town', days: 1, sells: { tea: 6, nutcake: 10 }, wants: ['flatbread', 'jam', 'linen', 'wine'], text: 'Tea terraces and nut trees, high up in the north.' },
  harbour: { name: 'Harbour town', days: 1.5, sells: { lemon: 5, spice: 9 }, wants: ['juice', 'pumpkin', 'cake', 'dried', 'furniture'], text: 'Ships from far away land here, down by the sea in the east.' },
};
/** Days between two neighbours, without going home first. */
const BETWEEN = { 'hill>salt': 0.75, 'harbour>hill': 1.5, 'harbour>salt': 2 };
/** How many days a trip through these places takes, there and back. */
export const daysOf = (stops) => stops.reduce((n, id, i) => n + (i ? BETWEEN[[stops[i - 1], id].sort().join('>')] : NEIGHBOURS[id].days), 0) + NEIGHBOURS[stops.at(-1)].days;
/** The most a neighbour has of one good, and the most they buy of one. A bigger merchant house deals with more people there, see size in the upgrades. */
const STOCK = 40, APPETITE = 30;
/** How many times as much they have and buy. */
const size = (s) => step(postOf(s) ?? { type: 'tradepost' }).size;
/** Trade routes make them buy more. */
const buying = (s) => size(s) * (knows(s, 'routes') ? 1.25 : 1);
/** How many there are right now, and how many they still buy. */
export const stockAt = (s, id, k) => Math.floor(marketOf(s, id).stock[k] * size(s) + 1e-6);
export const needAt = (s, id, k) => Math.floor(marketOf(s, id).needs[k] * buying(s) + 1e-6);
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
  bulkDay(s);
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
/** The list for one neighbour. buy: how many, and the highest price. sell: how many. */
export const planOf = (b, id) => ((b.plans ??= {})[id] ??= { buy: {}, sell: {} });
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
const empty = (o) => !o || (!total(o.buy) && !total(o.sell));
export const listed = (b, id) => !empty(b.plans?.[id]);
/** Whether a repeated list is worth another trip: half of something is used up, or everything to sell is there. */
function due(s, b, o) {
  if (total(o.buy)) return Object.entries(o.buy).some(([k, { n }]) => s.goods[k].n + (b.landed[k]?.n ?? 0) < n / 2);
  return Object.entries(o.sell).every(([k, n]) => (b.store[k]?.n ?? 0) + spare(s, k, b) >= n);
}
// ---------- trips ----------
/** When a trip starts: again and again as long as there is something to trade, whenever something on its lists is due, every so many days, or only when it is sent. */
export const SETS = ['always', 'need', 1, 2, 3, 6, 'hand'];
/** The trips of a merchant house, in the order they come first. stops: the places, one after the other. go: sent by hand. */
export const tripsOf = (b) => (b.trips ??= []);
export function addTrip(s, b, stops, when = 'hand') { const t = { id: s.next++, stops: [...stops], when }; tripsOf(b).push(t); return t; }
export const dropTrip = (b, t) => { b.trips = tripsOf(b).filter((o) => o !== t); };
/** Moves a trip up in the list. */
export function tripUp(b, t) { const l = tripsOf(b), i = l.indexOf(t); if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]]; }
/** Changes one stop of a trip. Without a place it is left out, and nobody goes to the same place twice. */
export function setStop(t, i, id) { const l = t.stops.filter((o, n) => n === i || o !== id); const at = l.indexOf(t.stops[i]); if (at < 0) { if (id) l.push(id); } else if (id) l[at] = id; else if (l.length > 1) l.splice(at, 1); t.stops = l; }
/** Places of a trip where there is something to do. */
export const stopsOf = (b, t) => t.stops.filter((id) => listed(b, id));
/** Hours until a trip with fixed days starts again. */
export const tripIn = (s, t) => (t.when > 0 ? Math.max(0, (t.last ?? -1e9) + t.when * DAY - s.hour) : 0);
/** Where a trip goes: to the places with a list. Without any list it can still take surplus along. */
export const going = (s, b, t) => { const list = stopsOf(b, t); return list.length ? list : Object.keys(s.surplus ?? {}).length ? t.stops : []; };
/** How many of a good other traders are bringing already. */
const brought = (s, b, k) => roads(s, b).reduce((n, p) => n + (p.haul.dealt ? p.haul.load.reduce((m, o) => m + (o.bought && o.good === k ? o.n : 0), 0) : p.haul.buy[k]?.n ?? 0), 0);
const lacks = (s, b, k, n) => n - s.goods[k].n - (b.landed[k]?.n ?? 0) - brought(s, b, k);
/** Whether another trip pays right away: something to buy is missing, a neighbour still wants something, or there is surplus. */
const useful = (s, b, t) => surplusIn(s, b) >= 20 || stopsOf(b, t).some((id) => Object.entries(b.plans[id].buy).some(([k, { n }]) => lacks(s, b, k, n) >= Math.max(1, n / 4)) || Object.keys(b.plans[id].sell).some((k) => (b.store[k]?.n ?? 0) + spare(s, k, b) >= 5 && needAt(s, id, k) >= 5));
const ripe = (s, b, t) => going(s, b, t).length > 0 && (t.go || (t.when === 'always' ? useful(s, b, t) : t.when === 'need' ? !roads(s, b).some((p) => p.haul.trip === t.id) && (stopsOf(b, t).some((id) => due(s, b, b.plans[id])) || surplusIn(s, b) >= cartRoom(s, b) / 2) : t.when > 0 && !tripIn(s, t)));
/** The trip that starts next, or null. Those sent by hand come first, then whichever did not run for longest. */
export const nextTrip = (s, b) => tripsOf(b).filter((t) => ripe(s, b, t)).sort((x, y) => !!y.go - !!x.go || (x.last ?? -1) - (y.last ?? -1))[0] ?? null;
/** What a trip takes along to sell, as far as the cart holds it: the lists first, then surplus in what room is left. */
export function wares(s, b, t) {
  const out = listWares(s, b, t);
  let left = cartRoom(s, b) - total(out);
  for (const k of t ? Object.keys(s.surplus ?? {}).sort((x, y) => surplusOf(s, y, b) - surplusOf(s, x, b)) : []) {
    const lies = (b.store[k]?.n ?? 0) + coming(s, b, k), n = Math.floor(Math.min(left, lies + surplusOf(s, k, b) - (out[k] ?? 0)));
    if (n >= 1) { out[k] = (out[k] ?? 0) + n; left -= n; }
  }
  return out;
}
/** The goods from the lists. The first places come first. */
function listWares(s, b, t) {
  const out = {};
  let left = cartRoom(s, b);
  for (const id of t ? stopsOf(b, t) : []) for (const [k, n] of Object.entries(b.plans[id].sell)) { const m = Math.min(n, left); if (m >= 1) { out[k] = m; left -= m; } }
  return out;
}
/** The traders of this post who are on the road, with or without the cart loaded. */
export const roads = (s, b) => s.people.filter((p) => p.haul?.post === b.id);
/** The one at the post who packs for the next trip. The others wait for their turn. */
const packer = (s, b) => s.people.find((p) => p.job === b.id && !p.haul && !p.trek);
/** What the post wants from the barn: the goods for the next trip. */
export function toSell(s, b) {
  const trip = packer(s, b) && nextTrip(s, b);
  const goods = trip ? Object.entries(wares(s, b, trip)).map(([good, n]) => ({ good, n: Math.floor(Math.min(n - (b.store[good]?.n ?? 0) - coming(s, b, good), spare(s, good, b))) })).filter((o) => o.n >= 1) : [];
  return { room: goods.reduce((n, o) => n + o.n, 0), goods };
}

// ---------- on the road ----------
/** Where the road to a neighbour leaves the valley: in the east for the harbour, else in the west. */
function roadEnd(s, id) { const x = id !== 'harbour' ? 0 : (s.seen.hills ? W : HOME_W) - 1; return { x, y: roadAt(x) }; }
/** What a trader does at the post: bring what was bought to the barn, then get ready for the next trip. */
export function traderWork(s, p, b) {
  const barn = barnFor(s, b);
  if (barn && sum(b.landed) >= 1 && sum(s.goods) < ready(s, 'barn').reduce((n, o) => n + step(o).room, 0) - 1) { start(s, p, b, barn); return; }
  if (p !== packer(s, b)) { p.idle = 'turn'; return; }
  const trip = nextTrip(s, b), sell = wares(s, b, trip);
  // What was meant for another trip goes back to the barn.
  for (const [k, o] of Object.entries(b.store)) if (o.n >= 1 && !sell[k]) { lay(s, k, b.landed[k] ??= { n: 0, q: o.q }, o.n, o.q); delete b.store[k]; }
  if (!trip) { delete b.waits; p.idle = tripsOf(b).some((t) => going(s, b, t).length) ? 'quiet' : 'list'; return; }
  const stops = going(s, b, trip);
  // The trader waits as long as carriers keep coming, but at most a day.
  b.waits ??= { from: s.hour, since: s.hour, n: 0 };
  if (sum(b.store) > b.waits.n) Object.assign(b.waits, { since: s.hour, n: sum(b.store) });
  const packed = Object.entries(sell).every(([k, n]) => (b.store[k]?.n ?? 0) >= n || (spare(s, k, b) < 1 && !coming(s, b, k)));
  if (!packed && s.hour - b.waits.since < 6 && s.hour - b.waits.from < DAY) { p.idle = 'packs'; return; }
  // Only a trip sent by hand brings everything on the lists. The others fill up what is missing.
  const from = Object.fromEntries(stops.flatMap((id) => Object.keys(planOf(b, id).buy).map((k) => [k, id])));
  const buy = Object.fromEntries(stops.flatMap((id) => Object.entries(b.plans[id].buy)).map(([k, q]) => [k, { ...q, n: trip.go ? q.n : Math.ceil(lacks(s, b, k, q.n)) }]).filter(([, q]) => q.n >= 1));
  const cost = Object.values(buy).reduce((n, q) => n + q.n * q.most, 0), purse = Math.max(0, Math.min(cost, Math.floor(s.coins - PURSE))), cheapest = Math.min(...Object.keys(buy).map((k) => askedAt(s, from[k], k)));
  if (sum(b.store) < 1 && !(purse >= cheapest)) { p.idle = Object.keys(buy).length ? 'coins' : 'packs'; if (!Object.keys(buy).length && trip.when > 0 && !trip.go) { trip.last = s.hour; delete b.waits; } return; }
  const load = Object.entries(b.store).filter(([, q]) => q.n >= 1).map(([good, q]) => ({ good, n: Math.floor(q.n), q: q.q }));
  const plan = listWares(s, b, trip), rest = Object.fromEntries(load.filter((o) => s.surplus?.[o.good] !== undefined && o.n > (plan[o.good] ?? 0)).map((o) => [o.good, o.n - (plan[o.good] ?? 0)]));
  b.store = {}; delete b.waits; delete trip.go; trip.last = s.hour;
  if (purse) book(s, 'Other villages', -purse);
  p.haul = { post: b.id, trip: trip.id, to: stops[0], stops, leg: 'out', buy, purse, load, rest };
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
  const { days } = NEIGHBOURS[p.haul.to], all = daysOf(p.haul.stops ?? [p.haul.to]);
  p.haul.leg = 'far';
  Object.assign(p, { task: null, way: [], inside: false, trek: { trade: p.haul.to, from: s.hour, there: s.hour + days * DAY, back: s.hour + all * DAY } });
}
/** Buying and selling in the other village. */
function deal(s, h) {
  const m = marketOf(s, h.to), b = s.buildings.find((o) => o.id === h.post), report = (h.report ??= { stops: [], sold: [], got: [], missed: [] }), part = 1 / size(s), less = 1 / buying(s), before = report.sold.length + report.got.length + (report.extra?.length ?? 0);
  report.stops.push(h.to);
  for (const o of h.load) {
    let n = 0, coins = 0;
    while (n < o.n && m.needs[o.good] >= less - 1e-9) { coins += paidAt(s, h.to, o.good, o.q); m.needs[o.good] = Math.max(0, m.needs[o.good] - less); n++; }
    if (n) report.sold.push([o.good, n, Math.round(coins)]);
    o.n -= n; h.purse += coins;
    // The last place on the way takes the surplus, for much less.
    const extra = h.to === (h.stops ?? [h.to]).at(-1) && !o.bought ? Math.min(o.n, h.rest?.[o.good] ?? 0) : 0;
    if (extra >= 1) { const got = sellBulk(s, o.good, extra, o.q); o.n -= extra; h.purse += got; (report.extra ??= []).push([o.good, extra, Math.round(got)]); }
  }
  h.load = h.load.filter((o) => o.n >= 1);
  let free = (b ? cartRoom(s, b) : 40) - h.load.reduce((n, o) => n + o.n, 0);
  for (const [k, { n: want, most }] of Object.entries(h.buy)) {
    if (!NEIGHBOURS[h.to].sells[k]) continue;
    let n = 0, coins = 0, why = null;
    while (n < want) {
      const price = askedAt(s, h.to, k);
      why = m.stock[k] < part - 1e-9 ? 'sold out' : price > most ? 'too expensive' : h.purse < price ? 'not enough coins' : free < 1 ? 'no room on the cart' : null;
      if (why) break;
      h.purse -= price; coins += price; m.stock[k] = Math.max(0, m.stock[k] - part); free--; n++;
    }
    if (n) { report.got.push([k, n, Math.round(coins)]); h.load.push({ good: k, n, q: 80, at: s.hour, bought: true }); }
    if (why) report.missed.push([k, want - n, why]);
  }
  if (report.sold.length + report.got.length + (report.extra?.length ?? 0) > before) m.trust = Math.min(100, m.trust + 8);
  m.seen = s.hour;
}
/** Looked at while someone is on a trading trip. */
export function trading(s, p) {
  const h = p.haul;
  if (!h.dealt && s.hour >= p.trek.there) {
    deal(s, h);
    // On to the next place on the list, or home.
    const next = h.stops?.[h.stops.indexOf(h.to) + 1];
    if (next) { p.trek.there += BETWEEN[[h.to, next].sort().join('>')] * DAY; h.to = p.trek.trade = next; } else h.dealt = true;
  }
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
  if (b) b.last = { ...h.report, stops: h.report.stops ?? [h.to], hour: s.hour };
  const where = (h.report.stops ?? [h.to]).map((id) => `the ${NEIGHBOURS[id].name.toLowerCase()}`).join(' and ');
  const words = (list) => list.map(([k, n]) => `${n} ${GOODS[k].name.toLowerCase()}`).join(' and '), { got } = h.report, sold = [...h.report.sold, ...(h.report.extra ?? [])];
  tell(x, y, got.length || sold.length ? `${p.name} is back from ${where}${got.length ? ` with ${words(got)}` : ''}${sold.length ? `${got.length ? ', and' : ' and'} sold ${words(sold)}` : ''}` : `${p.name} is back from ${where} with nothing. See the merchant house`, 'done');
  if (got.length || sold.length) firstTime(s, 'trade');
  p.haul = null; p.cart = null;
  // Whoever has no home here any more leaves for good.
  if (!s.buildings.some((o) => o.id === p.home)) s.people.splice(s.people.indexOf(p), 1);
}
