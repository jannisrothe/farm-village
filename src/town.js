// The market town: knowledge, orders from other towns, events and festivals.
import { chance } from './map.js';
import { GOODS, CROPS, SEASON_DAYS } from './data.js';
import { DAY, book, tell, news, homes, open, seasonOf, contentHomes, capital, all } from './rules.js';
import { sellable, reserveOf } from './village.js';
import { visit } from './shop.js';
import { feastPlace, startFeast, PLACE } from './festival.js';

const no = (why) => ({ ok: false, why });
export const during = (s, what) => s.hour < (s.until?.[what] ?? 0);
const lasts = (s, what, days) => { (s.until ??= {})[what] = s.hour + days * DAY; };

// ---------- knowledge ----------
// after: needs this first. or: only one of the two can be learned.
export const KNOWLEDGE = {
  compost: { branch: 'Fields', name: 'Compost', icon: 'eq_plot', cost: 2, does: 'Bare soil recovers twice as fast' },
  harvest: { branch: 'Fields', name: 'Close rows', icon: 'icon_wheat', cost: 4, does: 'Every harvest gives a fifth more', after: 'compost', or: 'quality' },
  quality: { branch: 'Fields', name: 'Careful picking', icon: 'icon_radish', cost: 4, does: 'Every harvest is of better quality', after: 'compost', or: 'harvest' },
  tools: { branch: 'Crafts', name: 'Sharp tools', icon: 'icon_work', cost: 2, does: 'Workshops are a fifth faster' },
  thrift: { branch: 'Crafts', name: 'Nothing wasted', icon: 'icon_flour', cost: 4, does: 'Workshops make a quarter more from the same goods', after: 'tools', or: 'wheels' },
  wheels: { branch: 'Crafts', name: 'Better wheels', icon: 'eq_cart', cost: 4, does: 'Every cart carries half as much again', after: 'tools', or: 'thrift' },
  stoves: { branch: 'Village', name: 'Tiled stoves', icon: 'icon_fire', cost: 2, does: 'Homes need half the firewood' },
  gardens: { branch: 'Village', name: 'Front gardens', icon: 'icon_flower', cost: 4, does: 'Every home has prettier surroundings', after: 'stoves', or: 'neighbours' },
  neighbours: { branch: 'Village', name: 'Good neighbours', icon: 'icon_happy', cost: 4, does: 'Homes can be improved after 2 good days', after: 'stoves', or: 'gardens' },
  scales: { branch: 'Trade', name: 'Honest scales', icon: 'icon_tag', cost: 2, does: 'Customers accept prices a tenth higher' },
  fame: { branch: 'Trade', name: 'Word of mouth', icon: 'icon_letter', cost: 4, does: 'A quarter more customers', after: 'scales', or: 'contacts' },
  contacts: { branch: 'Trade', name: 'Friends in town', icon: 'icon_letter', cost: 4, does: 'Orders pay a fifth more', after: 'scales', or: 'fame' },
};
export const knows = (s, id) => !!s.learned?.[id];
export function canLearn(s, id) {
  const k = KNOWLEDGE[id];
  if (knows(s, id)) return no('Known');
  if (knows(s, k.or)) return no(`You chose ${KNOWLEDGE[k.or].name.toLowerCase()}`);
  if (k.after && !knows(s, k.after)) return no(`Needs ${KNOWLEDGE[k.after].name.toLowerCase()} first`);
  if (s.points < k.cost) return no(`Needs ${k.cost} points`);
  return { ok: true };
}
export function learn(s, id) { const can = canLearn(s, id); if (can.ok) { s.points -= KNOWLEDGE[id].cost; (s.learned ??= {})[id] = true; } return can; }
/** Things done for the first time bring knowledge too. */
export const FIRSTS = { excellent: 'your first excellent harvest', hundred: '100 customers', order: 'your first order', town: 'your first content townhouse', boat: 'your first boat with goods', manor: 'your first content manor', trade: 'your first trade with another village' };
export function firstTime(s, id) {
  if ((s.firsts ??= {})[id]) return;
  s.firsts[id] = true; s.points += 2;
  tell(24, 22, `2 knowledge points for ${FIRSTS[id]}`, 'done');
}

// ---------- orders ----------
const TOWNS = ['Lindenfeld', 'Steinbach', 'Rosental', 'Altmoor', 'Hohenau', 'Seeburg'];
export const MOST_ORDERS = 3;
/** Every morning: old offers go, a new one may come, missed ones cost trust. */
export function newOrders(s) {
  s.orders = s.orders.filter((o) => {
    if (o.due > s.hour) return true;
    if (o.taken) { s.trust = Math.max(0, s.trust - 15); tell(38, 26, `The order for ${o.town} was not ready in time`, 'done'); }
    return false;
  });
  if (s.stage < 3 || s.orders.filter((o) => !o.taken).length >= 3) return;
  const day = Math.round(s.hour / DAY), can = sellable.filter((k) => !GOODS[k].far && (CROPS[k] ? open(s, k) : s.made[k]) && !s.orders.some((o) => o.good === k));
  if (!can.length) return;
  const r = (n) => chance(day, s.next, n), good = can[Math.floor(r(90) * can.length)], price = GOODS[good].price;
  const n = Math.max(4, Math.round(((130 + 2.4 * s.trust) * (0.7 + r(91) * 0.8)) / price)), fine = r(92) > 0.6, days = 3 + Math.floor(r(93) * 3);
  s.orders.push({ id: s.next++, town: TOWNS[Math.floor(r(94) * TOWNS.length)], good, n, q: fine ? 62 : 0, due: s.hour + days * DAY, pays: Math.round(n * price * (fine ? 1.65 : 1.45) * (knows(s, 'contacts') ? 1.2 : 1) * seasonOf(s).pay), taken: false });
}
export function takeOrder(s, o) {
  if (s.orders.filter((x) => x.taken).length >= MOST_ORDERS) return no(`You can take ${MOST_ORDERS} orders at a time`);
  o.taken = true; o.due = Math.max(o.due, s.hour + 2.5 * DAY);
  return { ok: true };
}
export const daysLeft = (s, o) => Math.max(0, (o.due - s.hour) / DAY);
export function canDeliver(s, o) {
  const pile = s.goods[o.good];
  if (pile.n < o.n) return no(`${Math.floor(pile.n)} of ${o.n} in the barn`);
  if (pile.q < o.q) return no('They want good quality');
  return { ok: true };
}
/** The goods are packed, and the merchant fetches them at the shop and pays there. */
export function deliver(s, o) {
  const can = canDeliver(s, o);
  if (!can.ok) return can;
  s.goods[o.good].n -= o.n;
  s.orders.splice(s.orders.indexOf(o), 1);
  s.trust = Math.min(100, s.trust + 8);
  visit(s, 'merchant', { order: o, cart: { n: 0 } });
  firstTime(s, 'order');
  return can;
}

// ---------- events ----------
const lift = (s, n) => { for (const v of s.villages) for (const b of homes(v)) if (b.family) b.mood = Math.min(100, b.mood + n); };
const pay = (s, coins) => book(s, 'Events', -coins);
const growing = (s) => s.plots.flatMap((p) => p.cells).filter((c) => c.crop);
const eaten = (s) => sellable.filter((k) => GOODS[k].food && s.goods[k].n >= 1).sort((a, b) => s.goods[b].n - s.goods[a].n);
/** Takes food from the barn, most plentiful first, but nothing the families need today. */
function takeFood(s, n) { for (const k of eaten(s)) { const t = Math.min(n, Math.max(0, s.goods[k].n - reserveOf(s, k))); s.goods[k].n -= t; n -= t; } }
export const spareFood = (s) => eaten(s).reduce((n, k) => n + Math.max(0, s.goods[k].n - reserveOf(s, k)), 0);
// can: what the choice needs. does: what is said afterwards.
export const EVENTS = {
  storm: { title: 'Dark clouds', icon: 'icon_wood', text: () => 'A storm may come over the hills tonight. The plants could be covered with frames of wood.', when: (s) => growing(s).length > 8, choices: [
    { label: 'Cover them, 25 wood', can: (s) => s.wood >= 25, run: (s) => { s.wood -= 25; return 'The storm passes and every plant is fine.'; } },
    { label: 'Take the risk', run: (s) => { if (chance(Math.floor(s.hour), 3, 95) < 0.45) return 'The clouds move on. Lucky!'; growing(s).forEach((c, i) => { if (i % 3 === 0) c.q = Math.max(15, c.q - 35); }); return 'The storm hits the fields. A third of the plants lost quality.'; } }] },
  dry: { title: 'Dry wind', icon: 'icon_can', text: () => 'A dry wind blows from the south. Fields will dry out twice as fast for two days.', when: (s) => ['spring', 'summer'].includes(seasonOf(s).id), choices: [
    { label: 'Straw on the fields, 60 coins', can: (s) => s.coins >= 60, run: (s) => { pay(s, 60); return 'The straw keeps the soil moist.'; } },
    { label: 'Water more', run: (s) => { lasts(s, 'dry', 2); return 'Everyone fetches the watering cans.'; } }] },
  poor: { title: 'Poor harvest next door', icon: 'eq_basket', text: () => 'The village across the hills has too little to eat this season.', when: (s) => spareFood(s) > 40, choices: [
    { label: 'Give them 30 goods', can: (s) => spareFood(s) >= 30, run: (s) => { takeFood(s, 30); s.name = Math.min(100, s.name + 14); return 'They will tell everyone about you. Your reputation grows.'; } },
    { label: 'Sell to them', run: (s) => { const good = eaten(s).find((k) => !GOODS[k].meal) ?? eaten(s)[0]; s.wish = { good, until: s.hour + 3 * DAY }; return `For three days they come for ${GOODS[good].name.toLowerCase()} and pay much more than usual. Set your price!`; } }] },
  theatre: { title: 'Travelling theatre', icon: 'icon_happy', text: () => 'A cart with painted curtains stops at the bridge. The actors ask if they may play here.', when: () => true, choices: [
    { label: 'Let them play, 80 coins', can: (s) => s.coins >= 80, run: (s) => { pay(s, 80); lift(s, 14); lasts(s, 'crowd', 1); return 'What an evening! Every family is happier, and people come from far away.'; } },
    { label: 'Not this time', run: () => 'They wave and travel on.' }] },
  scholar: { title: 'A scholar on the road', icon: 'icon_book', text: () => 'An old scholar is looking for a warm room. She knows a lot and would teach a little.', when: (s) => s.stage >= 3, choices: [
    { label: 'Invite her, 20 goods', can: (s) => spareFood(s) >= 20, run: (s) => { takeFood(s, 20); s.points += 3; return 'You learn a lot at supper: 3 knowledge points.'; } },
    { label: 'Show her the way to town', run: () => 'She thanks you and walks on.' }] },
};
export function maybeEvent(s) {
  const day = Math.round(s.hour / DAY);
  s.nextEvent ??= day + 2;
  if (s.stage < 2 || s.event || day < s.nextEvent) return;
  const list = Object.keys(EVENTS).filter((id) => id !== s.lastEvent && EVENTS[id].when(s));
  s.event = s.lastEvent = list[Math.floor(chance(day, 5, 96) * list.length)];
  s.nextEvent = day + 3 + Math.floor(chance(day, 6, 97) * 3);
  news.push({ kind: 'event' });
}
export function decide(s, n) {
  const c = EVENTS[s.event]?.choices[n];
  if (!c || (c.can && !c.can(capital(s)))) return null;
  s.event = null;
  return c.run(capital(s));
}

// ---------- festivals ----------
export const FESTIVAL = { coins: 60, goods: 40 };
const seasonNo = (s) => Math.floor(s.hour / DAY / SEASON_DAYS + 1e-9);
export function canFeast(s) {
  if (s.stage < 2) return no('From the village stage');
  if (s.feast === seasonNo(s)) return no('Once every season');
  if (s.coins < FESTIVAL.coins) return no('Not enough coins');
  if (spareFood(s) < FESTIVAL.goods) return no(`Needs ${FESTIVAL.goods} spare food in the barn`);
  return { ok: true };
}
export function feast(s) {
  const can = canFeast(s), at = can.ok && feastPlace(s);
  if (!can.ok) return can;
  if (!at) return no(`Needs ${PLACE.w} × ${PLACE.h} free tiles in the village`);
  book(s, 'Events', -FESTIVAL.coins); takeFood(s, FESTIVAL.goods);
  s.feast = seasonNo(s); lift(s, 16); lasts(s, 'crowd', 1.5); startFeast(s, at);
  return can;
}
/** Looked at once a day. */
export function dayInTown(s) { if (s.wonders?.observatory) s.points++; newOrders(s); maybeEvent(s); if (s.served >= 100) firstTime(s, 'hundred'); if (contentHomes(s, 3)) firstTime(s, 'town'); if (all(s, (v) => contentHomes(v, 4))) firstTime(s, 'manor'); }
