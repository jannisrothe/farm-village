// Selling what is too much: what may go, what it still pays, and the trading boats that take it down the river.
import { W, H, WATER, BRIDGE, cell } from './map.js';
import { GOODS, OUTSIDE } from './data.js';
import { step } from './upgrades.js';
import { DAY, book, ready, sum, tell, worth } from './rules.js';
import { coming, inBarn, keptForWork, spare } from './village.js';
import { ageOf, lay } from './fresh.js';
import { asked, berth, course, boatRoom, sailsIn } from './valley.js';

const no = (why) => ({ ok: false, why });
/** Goods that can be sold as surplus: all there are. */
export const EXTRA = Object.keys(GOODS);
/** What a rule for everything covers. Building materials and what was bought elsewhere are only sold when chosen one by one. */
export const OWN_GOODS = EXTRA.filter((k) => !OUTSIDE.includes(k) && !GOODS[k].far);
/** How much may stay in the barn. */
export const KEEPS = [0, 50, 100, 200, 500, 1000, 2000, 5000];
/** Everything above this number is surplus. Without a number nothing of it is sold this way. */
export function keepBack(s, good, n) { s.surplus ??= {}; for (const k of good ? [good] : n === null ? EXTRA : OWN_GOODS) if (n === null) delete s.surplus[k]; else s.surplus[k] = n; }
/** How much of a good is too much right now. What families, workshops and builders need never counts. */
export const surplusOf = (s, good, to = { type: 'dock', id: -1 }) => (s.surplus?.[good] === undefined ? 0 : Math.max(0, Math.floor(Math.min(spare(s, good, to), inBarn(s, good) - Math.max(s.surplus[good], keptForWork(s, good))))));
export const surplusIn = (s, to) => Object.keys(s.surplus ?? {}).reduce((n, k) => n + surplusOf(s, k, to), 0);

// A surplus pays between these shares of the usual value. So many sold at once bring it from the top to the bottom.
const BEST = 0.5, WORST = 0.2, MANY = 2000;
export const bulkPrice = (s, k, q = 70) => GOODS[k].price * worth(q) * (BEST - (BEST - WORST) * Math.min(1, s.bulk?.[k] ?? 0));
/** Sells surplus and returns the coins. Every sale lowers what the next one pays. */
export function sellBulk(s, k, n, q) {
  let coins = 0;
  for (let left = n; left > 0; left -= 10) { const m = Math.min(10, left); coins += m * bulkPrice(s, k, q); (s.bulk ??= {})[k] = Math.min(1, (s.bulk[k] ?? 0) + m / MANY); }
  return coins;
}
/** Every morning prices for surplus recover a little. */
export function bulkDay(s) { for (const k of Object.keys(s.bulk ?? {})) if ((s.bulk[k] -= 0.2) <= 0) delete s.bulk[k]; }

// ---------- more boats ----------
/** The most boats on one route, and the most trading boats of a landing stage. */
export const MOST = 3;
const PRICES = [1500, 4000, 10000], PLANKS = 40;
/** What the next boat costs. extra: how many were bought before. */
export const boatCost = (extra) => ({ coins: PRICES[Math.min(extra, PRICES.length - 1)], planks: PLANKS });
/** Boats that sail the same route with the same goods. */
export const fleet = (s, boat) => s.boats.filter((b) => b.village === boat.village && b.side === boat.side);
/** The trading boats of a village. */
export const shipsOf = (s, v) => (s.ships ?? []).filter((b) => b.village === v.id);
function pay(s, v, cost) {
  if (s.coins < cost.coins) return no('Not enough coins');
  if (v.planks < cost.planks) return no(`Needs ${cost.planks} planks, ${v.title} has ${Math.floor(v.planks)}`);
  book(s, 'Building', -cost.coins); v.planks -= cost.planks;
  return { ok: true };
}
/** Another boat on the route of this one. from: the village it sails from. */
export function moreBoats(s, boat, from) {
  const all = fleet(s, boat);
  if (all.length >= MOST) return no(`${MOST} boats are the most on one route`);
  const can = pay(s, from, boatCost(all.length - 1));
  if (can.ok) s.boats.push({ id: s.next++, village: boat.village, side: boat.side, at: boat.side === 'in' ? 'home' : 'away', x: 0, y: 0, dir: 'down', way: [], load: [], waited: 0, dock: false, ...(boat.when ? { when: boat.when } : {}) });
  return can;
}
/** Another trading boat for the landing stage of this village. */
export function moreShips(s, v) {
  const all = shipsOf(s, v);
  if (!ready(v, 'dock')[0]) return no('Build a landing stage first');
  if (all.length >= MOST) return no(`${MOST} trading boats are the most here`);
  const can = pay(s, v, boatCost(all.length));
  if (can.ok) (s.ships ??= []).push({ id: s.next++, village: v.id, ship: true, x: 0, y: 0, dir: 'down', way: [], load: [], waited: 0, dock: false, when: all[0]?.when ?? 'full' });
  return can;
}

// ---------- trading boats ----------
/** They hold three times as much as the other boats. */
export const shipRoom = (v) => step(ready(v, 'dock')[0] ?? { type: 'dock' }).boat * 3;
const loaded = (b) => b.load.reduce((n, o) => n + o.n, 0);
/** How much surplus for the boats counts for the carriers of the barn: before everything else, like other goods for boats, or only when they have time. */
export const HASTES = ['first', 'same', 'last'];
export const hasteOf = (v) => v.haste ?? 'same';
/** Calls a trading boat to be loaded before anything else is carried. It sails as soon as it is full or nothing more comes. */
export function callShip(s, b) {
  const v = s.villages.find((o) => o.id === b.village), dock = ready(v, 'dock')[0];
  if (!Object.keys(v.surplus ?? {}).length) return no('Choose below what counts as surplus first');
  if (moored(b) && loaded(b) < 1 && surplusIn(v, dock) < 1 && !Object.keys(v.surplus).some((k) => dock.store[k]?.n >= 1)) return no('There is no surplus in the barn right now');
  if (!ready(v, 'barn').some((o) => v.people.some((p) => p.job === o.id))) return no('Nobody works as a carrier at the barn');
  b.call = true; delete b.go;
  if (moored(b)) b.waited = Math.min(b.waited, 1);
  return { ok: true };
}
/** At the landing stage, where it can be loaded. */
export const moored = (b) => !b.way.length && !b.until && !b.home;
/** Goods at a landing stage that no village has asked for. */
const unasked = (v, dock, need, k) => Math.max(0, (dock.store[k]?.n ?? 0) - (need[k] ?? 0));
/** What trading boats still want from the barn. lies: how much of it is there already. */
export function forShips(s, v, dock, need) {
  // Boats that were called are loaded first, the others wait.
  const all = shipsOf(s, v), docked = all.filter(moored), called = docked.filter((b) => b.call), ships = called.length ? called : docked, marks = Object.keys(v.surplus ?? {}), lies = marks.reduce((n, k) => n + unasked(v, dock, need, k), 0);
  const most = shipRoom(v) * (ships.length || 1), goods = marks.map((good) => ({ good, n: surplusOf(v, good, dock) })).filter((o) => o.n >= 1).sort((x, y) => y.n - x.n);
  // Everything gets an equal part of the boats first, so that one product does not fill them alone.
  const part = Math.max(FEW, Math.floor(most / (goods.length || 1))), here = (k) => unasked(v, dock, need, k) + ships.reduce((n, b) => n + (b.load.find((o) => o.good === k)?.n ?? 0), 0) + coming(v, dock, k);
  const fair = goods.map((o) => ({ ...o, n: Math.min(o.n, Math.floor(part - here(o.good))) })).filter((o) => o.n >= 1);
  return { lies, called: called.length > 0, full: lies / most, room: Math.max(0, Math.floor((ships.length || !all.length ? ships.reduce((n, b) => n + shipRoom(v) - loaded(b), 0) : shipRoom(v)) - lies)), goods: fair.length ? fair : goods };
}
const FEW = 20;
/** Hours a trading boat spends in the towns down the river. */
const AWAY = 8;
/** Where the river leaves the valley, and the way there. */
function wayOut(s, from) {
  const ends = [];
  for (const y of [0, H - 1]) { const wet = []; for (let x = 0; x < W; x++) if ([WATER, BRIDGE].includes(s.ground[cell(x, y)])) wet.push(x); if (wet.length) ends.push({ x: wet[wet.length >> 1], y }); }
  for (const end of ends.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))) { const way = course(s.ground, from, end); if (way.length) return way; }
  return [];
}
/** One step for every trading boat: load, down the river, sell everything, and back. */
export function trade(s, dt, glide) {
  for (const b of [...(s.ships ?? [])].sort((x, y) => !!y.call - !!x.call)) {
    const v = s.villages.find((o) => o.id === b.village), dock = v && ready(v, 'dock')[0];
    if (!dock) continue;
    if (b.until) {
      if (s.hour < b.until) continue;
      // Everything was sold, and the boat comes back with the coins.
      const at = berth(s, dock, b), way = wayOut(s, at), sold = b.load.map((o) => [o.good, Math.floor(o.n), Math.round(sellBulk(s, o.good, o.n, o.q))]);
      b.coins = sold.reduce((n, o) => n + o[2], 0); b.sold = { hour: s.hour, goods: sold }; b.load = []; delete b.until; b.home = true;
      b.way = [...way.slice(0, -1).reverse(), [at.x, at.y]]; const end = way.at(-1) ?? [at.x, at.y]; b.x = end[0]; b.y = end[1]; b.dock = true;
    }
    if (!b.dock) { const at = berth(s, dock, b); b.x = at.x; b.y = at.y; b.dock = true; }
    if (b.way.length) {
      glide(b, dt);
      if (b.way.length) continue;
      if (!b.home) { b.until = s.hour + AWAY; b.dock = false; continue; }
    }
    if (b.home) { delete b.home; b.waited = 0; book(s, 'Other villages', b.coins); const n = b.sold.goods.reduce((m, o) => m + o[1], 0); tell(b.x, b.y, `The trading boat sold ${n} goods for ${b.coins} coins`, 'done'); b.coins = 0; continue; }
    b.waited += dt;
    if (b.waited < 1) continue;
    const need = asked(v), most = shipRoom(v);
    // What is not surplus any more goes back to the barn.
    for (const o of b.load.filter((q) => v.surplus?.[q.good] === undefined)) { lay(v, o.good, dock.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q, o.at); b.load.splice(b.load.indexOf(o), 1); }
    for (const k of Object.keys(v.surplus ?? {})) {
      const pile = dock.store[k], n = Math.floor(Math.min(unasked(v, dock, need, k), most - loaded(b)));
      if (n < 1) continue;
      const at = ageOf(v, k, pile, n), o = b.load.find((q) => q.good === k); pile.n -= n;
      if (o) { o.q = (o.q * o.n + pile.q * n) / (o.n + n); o.n += n; } else b.load.push({ good: k, n, q: pile.q, at });
    }
    // By itself it never goes for a handful.
    const n = loaded(b), when = b.when ?? 'full', some = n >= FEW;
    // One that was called waits until it is full or nothing more comes, but not much longer than a day.
    if (b.call && !(n >= 1 && (n >= most * 0.95 || b.waited > 25 || (surplusIn(v, dock) < 1 && !coming(v, dock))))) continue;
    if (n < 1 || !(b.call || b.go || (when === 'full' ? n >= most * 0.6 || (some && b.waited > 8) : when === 'always' ? some && b.waited > 2 : when > 0 && !sailsIn(s, b)))) continue;
    delete b.go; delete b.call; b.last = s.hour; b.way = wayOut(s, berth(s, dock, b));
    if (!b.way.length) { b.until = s.hour + AWAY; b.dock = false; }
  }
}
