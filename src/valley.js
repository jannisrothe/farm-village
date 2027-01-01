// Beyond the first village: exploring, founding villages, boats between them, and what each village is known for.
import { fleet, forShips, hasteOf, shipsOf, trade } from './surplus.js';
import { W, H, cell, WATER, BRIDGE, GATE, regionAt, placeAt } from './map.js';
import { lay, ageOf } from './fresh.js';
import { DAY, ABROAD, BUILDINGS, CHARACTERS, GOODS, OUTSIDE, homes, ready, stored, room, sum, doorOf, familyOf, sizeOf, fits, touch, tell, news, book, emptyGoods, blend, all, capital, moveIn, hired, farmName, reachOf, plotFits, gangway } from './rules.js';
import { spare, reserveOf, sellable } from './village.js';
import { step } from './upgrades.js';
import { firstTime, spareFood } from './town.js';
import { Village } from './world.js';

const no = (why) => ({ ok: false, why });
const yes = { ok: true };

// ---------- exploring ----------
// after: which lands have to be known first. days: how long it takes. food: what the explorer packs. site: a village can stand here.
export const LANDS = {
  south: { name: 'The old wood', days: 1, food: 10, after: [], at: [22, 96], text: 'Thick woods south of the first village, within walking distance. Between the oaks stands a ruined watchtower. On its walls the weather of many summers is written down.', gives: '4 knowledge points, and more land for your first village', run: (s) => { s.points += 4; } },
  delta: { name: 'River meadows', days: 1, food: 10, after: [], at: [73, 99], site: true, text: 'Between the two arms of the river lie wide, wet meadows. Old pear and plum trees stand in the grass, and pumpkins and strawberries would grow everywhere here.', gives: 'Better strawberry seeds. Pears and plums can grow here, and there is land for a village', run: (s) => { s.seeds.strawberry = Math.min(2, s.seeds.strawberry + 1); } },
  hills: { name: 'Vine hills', days: 1.5, food: 15, after: [], at: [126, 34], site: true, text: 'Sunny hills with terraces and grey crags. Wild vines and old apple trees grow on the slopes.', gives: 'Grapes and apples can grow on the hillsides, and there is land for a village', run: () => {} },
  lake: { name: 'The lake', days: 1, food: 12, after: ['delta', 'hills'], at: [118, 73], text: 'The quiet arm of the river ends in a wide lake. Boats from far away rest here, and their crews hear about your farm shop.', gives: 'A better reputation', run: (s) => { s.name = Math.min(100, s.name + 20); } },
  forest: { name: 'Fir forest', days: 1.5, food: 15, after: ['lake'], at: [125, 101], site: true, text: 'Dark, quiet woods with a large clearing. Mushrooms stand in rings and blueberries cover the ground.', gives: 'Mushrooms and blueberries can grow here, and there is land for a village', run: () => {} },
  shore: { name: 'Eastern shore', days: 1.5, food: 15, after: ['lake'], at: [146, 72], text: 'A ruined library stands above the water. Some of the books are still dry.', gives: '6 knowledge points', run: (s) => { s.points += 6; } },
};
export const seen = (s, x, y) => { const r = regionAt(x, y); return r === 'home' || !!s.seen[r]; };
export const explorers = (s) => s.villages.flatMap((v) => v.people.filter((p) => p.trek?.land));
/** Someone who can leave for a while: nobody who has work. */
const scout = (s) => s.people.filter((p) => !hired(p) && !p.job && !p.trek && !p.haul && !p.trip && !p.bag && !p.basket)[0];
export function canExplore(s, id) {
  const l = LANDS[id], home = capital(s);
  if (s.seen[id]) return no('Explored');
  if (s.stage < 3) return no('From market town');
  if (explorers(s).some((p) => p.trek.land === id)) return no('Someone is on the way');
  if (l.after.length && !l.after.some((k) => s.seen[k])) return no(`Reached from ${l.after.map((k) => LANDS[k].name.toLowerCase()).join(' or ')}`);
  if (explorers(s).length) return no('One explorer at a time');
  if (spareFood(home) < l.food) return no(`Needs ${l.food} spare food in the barn`);
  if (!scout(home)) return no('Everyone has work. Build another home or let someone go');
  return yes;
}
export function explore(s, id) {
  const can = canExplore(s, id), home = capital(s);
  if (!can.ok) return can;
  let left = LANDS[id].food;
  for (const k of sellable.filter((o) => GOODS[o].food)) { const n = Math.min(left, Math.max(0, home.goods[k].n - reserveOf(home, k))); home.goods[k].n -= n; left -= n; }
  const p = scout(home);
  Object.assign(p, { trek: { land: id, from: s.hour, back: s.hour + LANDS[id].days * DAY }, task: null, way: [], inside: false });
  return { ok: true, who: p };
}
/** The explorer is back, and the mist lifts. */
export function comeBack(s, p) {
  const { land } = p.trek, home = s.buildings.find((b) => b.id === p.home);
  if (home) [p.x, p.y] = doorOf(home);
  p.trek = null; s.seen[land] = true;
  LANDS[land].run(s); touch();
  news.push({ kind: 'found', land, who: p.name });
  if (!home) s.people.splice(s.people.indexOf(p), 1);
}

// ---------- what a village is known for ----------
export const is = (s, character) => s.character === character;
/** Buildings of this kind where someone is at work. */
export const tended = (s, type) => ready(s, type).filter((b) => s.people.some((p) => p.job === b.id));
/** Whether what this character lives from can grow here at all. */
export const suits = (s, id) => !CHARACTERS[id].land || CHARACTERS[id].land === s.place;
export function canBecome(s, id) {
  if (s.character === id) return no('Chosen');
  if (!suits(s, id)) return no(CHARACTERS[id].only);
  if (s.stage < 1) return no('From hamlet');
  if (s.character) return no('This village has its character');
  const other = s.villages.find((v) => v.character === id);
  return other ? no(`${other.title} is one`) : yes;
}
export function become(s, id) { const can = canBecome(s, id); if (can.ok) { s.character = id; touch(); } return can; }

// ---------- a new village ----------
export const SITES = { delta: { title: 'Weidenau', dock: [51, 96], middle: [70, 97] }, hills: { title: 'Rebenberg', dock: [118, 61], middle: [120, 46] }, forest: { title: 'Tannengrund', dock: [118, 84], middle: [122, 97] } };
export const FOUNDING = { coins: [5000, 20000, 60000], wood: 40, planks: 60, food: 40 };
/** Every further village costs more. */
export const foundingCoins = (s) => FOUNDING.coins[Math.min(s.villages.length, 3) - 1];
/** Every tile a building or a plot stands on, as a flat list. below: the row under a building counts as well. */
function builtOn(s, below) {
  const taken = new Uint8Array(W * H), fill = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (cell(i, j) >= 0) taken[cell(i, j)] = 1; };
  for (const b of s.buildings) { const { w, h } = sizeOf(b); fill(b.x, b.y, w, h + (below ? 1 : 0)); }
  for (const p of s.plots) fill(p.x, p.y, p.w, p.h);
  return (x, y) => cell(x, y) >= 0 && taken[cell(x, y)] === 1;
}
/** The free place closest to a point where this building fits, with some air around it. */
export function freeSpot(s, what, cx, cy, { air = 1, far = 24, ok = null } = {}) {
  const { w, h } = BUILDINGS[what], taken = builtOn(s, false);
  let best = null;
  for (let y = Math.max(1, Math.floor(cy - far)); y <= Math.min(H - 5, cy + far); y++) for (let x = Math.max(1, Math.floor(cx - far)); x <= Math.min(W - 7, cx + far); x++) {
    const d = Math.hypot(x + w / 2 - cx, (y + h / 2 - cy) * 1.2);
    if (d > far || (best && d >= best.d)) continue;
    let free = true;
    for (let dy = -air; free && dy < h + air + 1; dy++) for (let dx = -air; free && dx < w + air; dx++) if (taken(x + dx, y + dy)) free = false;
    if (free && fits(s, what, x, y, { trees: false }).ok && (!ok || ok(x, y))) best = { x, y, d };
  }
  return best;
}
/** The free place for a plot closest to this farm. */
export function freePlot(s, b, w, h) {
  const { x: mx, y: my, r } = reachOf(b), taken = builtOn(s, true);
  let best = null;
  for (let y = Math.floor(b.y - r); y < b.y + r; y++) for (let x = Math.floor(b.x - r); x < b.x + r + 2; x++) {
    const d = Math.hypot(x + w / 2 - b.x - 2, y + h / 2 - b.y - 2);
    // Too far away, or further than the best one.
    if ((best && d >= best.d) || Math.hypot(Math.max(Math.abs(x - mx), Math.abs(x + w - mx)), Math.max(Math.abs(y - my), Math.abs(y + h - my))) > r) continue;
    let free = true;
    for (let dy = -1; free && dy <= h; dy++) for (let dx = -1; free && dx <= w; dx++) if (taken(x + dx, y + dy)) free = false;
    if (free && plotFits(s, { x, y, w, h }, { farm: b.id }).ok) best = { x, y, w, h, d };
  }
  return best;
}
/** A plot of this farm made as large as it can be where it lies, with a tile of air around it, or null. more: how many tiles it may gain. */
export function widerPlot(s, p, more) {
  const taken = builtOn(s, true), mine = (x, y) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h;
  let box = { x: p.x, y: p.y, w: p.w, h: p.h };
  const grow = (o) => {
    if (o.w * o.h - p.w * p.h > more) return false;
    for (let y = o.y - 1; y <= o.y + o.h; y++) for (let x = o.x - 1; x <= o.x + o.w; x++) if (!mine(x, y) && taken(x, y)) return false;
    return plotFits(s, o, { own: p, farm: p.farm }).ok;
  };
  for (let on = true; on;) {
    const { x, y, w, h } = box, across = [{ x, y, w: w + 1, h }, { x: x - 1, y, w: w + 1, h }], down = [{ x, y, w, h: h + 1 }, { x, y: y - 1, w, h: h + 1 }];
    const next = (w <= h ? [...across, ...down] : [...down, ...across]).find(grow);
    if (next) box = next; else on = false;
  }
  return box.w * box.h > p.w * p.h ? box : null;
}
/** Everything a new village takes, and whether it is there. */
export function foundingNeeds(s) {
  const home = capital(s), coins = foundingCoins(s), food = Math.floor(spareFood(home));
  return [
    { text: `A landing stage in ${home.title}${ready(home, 'dock').length ? '' : ', under Build, Farm and trade. It stands half in the water'}`, ok: ready(home, 'dock').length > 0 },
    { text: `${coins} coins, you have ${Math.floor(s.coins)}`, ok: s.coins >= coins },
    { text: `${FOUNDING.wood} wood, you have ${Math.floor(home.wood)}`, ok: home.wood >= FOUNDING.wood },
    { text: `${FOUNDING.planks} planks, you have ${Math.floor(home.planks)}`, ok: home.planks >= FOUNDING.planks },
    { text: `${FOUNDING.food} food the families can spare, you have ${food}`, ok: food >= FOUNDING.food },
  ];
}
export function canFound(s, id) {
  const home = capital(s);
  if (s.villages.some((v) => v.place === id)) return no('A village stands here');
  if (!s.seen[id]) return no('Not explored yet');
  if (s.stage < 3) return no('From market town');
  if (!ready(home, 'dock').length) return no(`${home.title} needs a landing stage`);
  if (s.coins < foundingCoins(s)) return no(`Needs ${foundingCoins(s)} coins`);
  if (home.wood < FOUNDING.wood || home.planks < FOUNDING.planks) return no(`Needs ${FOUNDING.wood} wood and ${FOUNDING.planks} planks`);
  if (spareFood(home) < FOUNDING.food) return no(`Needs ${FOUNDING.food} spare food in the barn`);
  return yes;
}
/** The first boat brings everything for a small start: landing stage, barn, builders' yard, well, farm and two huts with their families. */
export function found(s, id) {
  const can = canFound(s, id), home = capital(s), site = SITES[id];
  if (!can.ok) return can;
  book(s, 'Building', -foundingCoins(s)); home.wood -= FOUNDING.wood; home.planks -= FOUNDING.planks;
  const v = new Village(s.world, { id: s.next++, place: id, title: site.title, character: null, buildings: [], plots: [], people: [], goods: emptyGoods(), wood: 30, planks: 30, clay: 0, bricks: 0, route: null, rules: null });
  let left = FOUNDING.food;
  for (const k of sellable.filter((o) => GOODS[o].food)) { const n = Math.min(left, Math.max(0, home.goods[k].n - reserveOf(home, k))); home.goods[k].n -= n; left -= n; lay(v, k, v.goods[k], n, home.goods[k].q); }
  s.villages.push(v);
  // The place for the houses is cleared first.
  const [mx, my] = site.middle;
  const put = (type, x, y, far = 24) => { const at = freeSpot(v, type, x, y, { far }), gate = type === 'dock' && gangway(v, at.x, at.y), b = { id: s.next++, type, x: at.x, y: at.y, built: 1, level: 0, since: s.hour, ...(gate ? { gate, store: {}, landed: {} } : {}) }; for (let dy = 0; dy < BUILDINGS[type].h; dy++) for (let dx = 0; dx < BUILDINGS[type].w; dx++) delete s.plants[cell(at.x + dx, at.y + dy)]; v.buildings.push(b); touch(); return b; };
  const dock = put('dock', ...site.dock, 14), [dx, dy] = doorOf(dock), towards = (n) => [dx + (mx - dx) * n, dy + (my - dy) * n];
  const barn = put('barn', ...towards(0.35)), yard = put('yard', ...towards(0.6)); put('well', ...towards(0.75)); const huts = [put('hut', ...towards(0.8)), put('hut2', ...towards(0.8))], farm = put('farm', ...towards(1)); farm.title = farmName(s);
  for (const b of huts) moveIn(v, b, dx, dy);
  [barn, yard, dock, farm].forEach((b, n) => { v.people[n].job = b.id; });
  // Everything the shop sells goes home, materials and bread come here. All of this can be changed.
  v.route = { out: Object.fromEntries(Object.keys(GOODS).filter((k) => (GOODS[k].sell || k === 'wheat') && !GOODS[k].far && !['bread', 'jars'].includes(k)).map((k) => [k, true])), in: { ...Object.fromEntries(ABROAD.map((k) => [k, true])), bread: true, jars: true, planks: true, bricks: true, wood: true } };
  s.boats.push(newBoat(s, v, 'in'), newBoat(s, v, 'out'));
  touch();
  tell(dx, dy, `${v.title} is founded. Two families came along on the boat`, 'done');
  return { ok: true, village: v };
}
/** Where new families come into a village: by road or by boat. */
export const gateOf = (s) => (s.place === 'home' ? [GATE.x, GATE.y] : doorOf(s.buildings.find((b) => b.type === 'dock')));

// ---------- boats ----------
const BOAT = 20; // tiles an hour
const dockOf = (s) => ready(s, 'dock')[0];
export const villageOf = (s, boat) => s.villages.find((v) => v.id === boat.village);
/** Every landing stage has boats of its own, one for each village it sends goods to. side: 'in' goes from the first village to another one, 'out' from there to the first. */
const newBoat = (s, v, side) => ({ id: s.next++, village: v.id, side, at: side === 'in' ? 'home' : 'away', x: 0, y: 0, dir: 'down', way: [], load: [], waited: 0, dock: false });
export const startOf = (s, boat) => (boat.side === 'in' ? capital(s) : villageOf(s, boat));
export const goalOf = (s, boat) => (boat.side === 'in' ? villageOf(s, boat) : capital(s));
/** Where a boat lies, or which village it has just left. */
const hereOf = (s, boat) => (boat.at === 'home' ? capital(s) : villageOf(s, boat));
export const atStart = (s, boat) => !boat.way.length && hereOf(s, boat) === startOf(s, boat);
/** What a boat takes along: each good with a number for every trip, or true for as much as they need over there. */
export const cargoOf = (s, boat) => villageOf(s, boat).route[boat.side];
/** Puts a good on a boat or takes it off. What comes from over there is not sent back: then the other boat leaves it. Returns true if that happened. */
export function setCargo(s, boat, good, n) {
  const { route } = villageOf(s, boat), other = route[boat.side === 'in' ? 'out' : 'in'], both = !!n && !!other[good];
  if (n) route[boat.side][good] = n; else delete route[boat.side][good];
  if (both) delete other[good];
  return both;
}
/** When a boat sails: as soon as it is well loaded, every so many days, or only when it is sent. */
export const SAILS = ['full', 'always', 1, 2, 3, 6, 'hand'];
export const setSail = (s, boat, when) => { for (const b of boat.ship ? s.ships.filter((o) => o.village === boat.village) : fleet(s, boat)) { b.when = when; delete b.go; delete b.call; } };
/** Hours until the next trip of a boat with fixed days. */
export const sailsIn = (s, boat) => (boat.when > 0 ? Math.max(0, (boat.last ?? -1e9) + boat.when * DAY - s.hour) : 0);
/** Sends a boat with what is ready. One that is under way goes again as soon as it is back. */
export function sendBoat(s, boat) {
  const start = startOf(s, boat);
  if (!Object.keys(cargoOf(s, boat)).length) return no('Choose what it takes along first');
  if (atStart(s, boat) && loadOf(boat) < 1 && !(sum(dockOf(start)?.store ?? {}) >= 1)) return no('Nothing is ready yet. Carriers of the barn bring it to the landing stage');
  boat.go = true;
  return yes;
}
const loadOf = (boat) => boat.load.reduce((n, o) => n + o.n, 0);
const aboard = (boat, good) => boat.load.reduce((n, o) => n + (o.good === good ? o.n : 0), 0);
export const boatRoom = (s, boat) => step(dockOf(startOf(s, boat)) ?? { type: 'dock' }).boat;
/** How much of a good a village still takes in, with everything on the way there. */
function wanted(s, to, good) {
  const dock = dockOf(to), afloat = s.boats.reduce((n, b) => n + (goalOf(s, b) === to ? aboard(b, good) : 0), 0);
  const there = (OUTSIDE.includes(good) ? to[good] : to.goods[good].n) + (dock?.landed[good]?.n ?? 0) + afloat;
  return Math.max(0, target(to, good) - there);
}
/** So much of a good a village likes to have. A bigger barn takes more. */
const target = (to, good) => (GOODS[good].far ? 24 : Math.max(to.place === 'home' ? 160 : OUTSIDE.includes(good) ? 80 : 40, Math.round(room(to) * 0.04)));
/** How much of a good this boat still waits for. While it is away, the next load is made ready. */
const missing = (s, boat, good) => { const n = cargoOf(s, boat)[good]; return !n ? 0 : n === true ? wanted(s, goalOf(s, boat), good) : Math.max(0, n - (hereOf(s, boat) === startOf(s, boat) && !boat.way.length ? aboard(boat, good) : 0)); };
/** Numbers of your own come first, then whatever the other side has least of, the more valuable good if both are short. */
const rank = (s, boat, good) => (cargoOf(s, boat)[good] === true ? missing(s, boat, good) / target(goalOf(s, boat), good) + (GOODS[good]?.price ?? 0) / 100 : 9);
/** The boats that start here. */
export const boatsFrom = (s) => s.boats.filter((b) => startOf(s, b) === s && dockOf(goalOf(s, b)));
/** What the other villages still want from here. */
export function asked(s) {
  const need = {};
  const filled = new Set();
  // Boats on the same route fill up the other side together, but each takes its own fixed numbers.
  if (dockOf(s)) for (const boat of boatsFrom(s)) for (const k of Object.keys(cargoOf(s, boat))) {
    const key = `${boat.village}${boat.side}${k}`;
    if (cargoOf(s, boat)[k] === true) { if (filled.has(key)) continue; filled.add(key); }
    need[k] = (need[k] ?? 0) + missing(s, boat, k);
  }
  return need;
}
/** What a landing stage wants from the barn. */
export function shipments(s, dock) {
  // Surplus for trading boats lies beside the other goods and takes no room from them.
  const need = asked(s), extra = forShips(s, s, dock, need), more = boatsFrom(s).length - new Set(boatsFrom(s).map((b) => b.village)).size, left = Math.floor(step(dock).shelf + more * step(dock).boat - sum(dock.store) + extra.lies);
  const carried = (k) => s.people.reduce((n, p) => n + (p.trip?.to === dock.id && p.cart?.good === k ? p.cart.n : 0), 0);
  // Every route has room for a full load of its own, so that goods for one village never keep those for another away.
  const routes = boatsFrom(s).filter((b) => fleet(s, b)[0] === b).map((b) => { const list = Object.keys(cargoOf(s, b)), most = fleet(s, b).length * step(dock).boat, has = list.reduce((n, k) => n + (dock.store[k]?.n ?? 0) + carried(k), 0) + fleet(s, b).reduce((n, o) => n + (atStart(s, o) ? loadOf(o) : 0), 0); return { list, free: most - has, full: has / most }; });
  const own = (good) => routes.filter((r) => r.list.includes(good)), roomOf = (good) => Math.max(left, ...own(good).map((r) => r.free)), late = (good) => Math.min(...own(good).map((r) => (r.full < 0.5 ? 0 : 1)));
  // Routes with little ready come first, then whatever is worth most.
  const goods = Object.entries(need).map(([good, n]) => ({ good, n: Math.floor(Math.min(roomOf(good), n - (dock.store[good]?.n ?? 0) - carried(good), spare(s, good, dock))) })).filter((o) => o.n >= 1).sort((a, b) => late(a.good) - late(b.good) || b.n * (GOODS[b.good]?.price ?? 2) - a.n * (GOODS[a.good]?.price ?? 2));
  // Other villages first, then what is too much, unless you want the surplus gone first. rest: nothing but surplus is left to bring. rush: how urgent it is.
  const rest = !goods.length, fill = (sum(dock.store) - extra.lies) / step(dock).shelf;
  let free = extra.room - s.people.reduce((n, p) => n + (p.trip?.to === dock.id && p.trip.leg === 'out' && p.cart && !goods.some((o) => o.good === p.cart.good) ? p.cart.n : 0), 0);
  const surplus = [];
  for (const o of extra.goods) { const had = goods.find((q) => q.good === o.good), n = Math.min(free, o.n - (had?.n ?? 0)); if (n < 1) continue; free -= n; if (had) had.n += n; else surplus.push({ good: o.good, n }); }
  const rush = !surplus.length ? null : extra.called ? 'called' : hasteOf(s);
  if (rush === 'called' || rush === 'first') goods.unshift(...surplus); else goods.push(...surplus);
  return { room: Math.max(0, left, ...goods.map((o) => o.n)) + Math.max(0, extra.room), goods, rest, fill, rush, full: extra.full };
}
/** Whether an empty boat waits only because the carriers of the barn have not come yet. */
export const waitsForCarriers = (s, boat) => { const from = startOf(s, boat), dock = dockOf(from); return !!dock && atStart(s, boat) && loadOf(boat) < 1 && Object.keys(cargoOf(s, boat)).some((k) => !(dock.store[k]?.n >= 1) && missing(s, boat, k) >= 1 && spare(from, k, dock) >= 1); };
/** The water next to a landing stage, clear of everything. Every boat that comes here has a place of its own. */
export function berth(s, dock, boat = null) {
  const { w, h } = BUILDINGS.dock, cx = dock.x + w / 2, cy = dock.y + h / 2, spots = new Map();
  for (let y = dock.y - 12; y < dock.y + h + 12; y++) for (let x = dock.x - 9; x < dock.x + w + 9; x++) {
    if (s.ground[cell(x, y)] !== WATER || (x >= dock.x - 1 && x <= dock.x + w && y >= dock.y - 1 && y < dock.y + h)) continue;
    spots.set(cell(x, y), { x, y, d: Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.4) });
  }
  const list = [...spots.values()].sort((a, b) => a.d - b.d), first = list[0];
  if (!first) return { x: Math.round(cx), y: Math.round(cy) };
  // Only water that hangs together with the first place, so that no boat ends up in a pond.
  const open = new Set([cell(first.x, first.y)]), todo = [...open];
  while (todo.length) { const i = todo.pop(); for (const n of [i - 1, i + 1, i - W, i + W]) if (spots.has(n) && !open.has(n)) { open.add(n); todo.push(n); } }
  const here = [...s.boats.filter((b) => dockOf(capital(s)) === dock || dockOf(villageOf(s, b)) === dock), ...(s.ships ?? []).filter((b) => dockOf(villageOf(s, b)) === dock)], taken = [];
  for (const b of here) {
    const at = list.find((o) => open.has(cell(o.x, o.y)) && taken.every((q) => Math.abs(q.x - o.x) >= 3 || Math.abs(q.y - o.y) >= 2)) ?? first;
    if (b === boat) return at;
    taken.push(at);
  }
  return first;
}
const courses = new Map();
/** The way over the water. Boats keep away from the banks. */
export function course(ground, a, b) {
  const key = [a.x, a.y, b.x, b.y].join();
  if (courses.has(key)) return courses.get(key).map((p) => [...p]);
  const wet = (x, y) => { const i = cell(x, y); return i >= 0 && (ground[i] === WATER || ground[i] === BRIDGE); }, start = cell(a.x, a.y), goal = cell(b.x, b.y), best = new Map([[start, 0]]), back = new Map();
  let edge = [[0, start]];
  while (edge.length) {
    edge.sort((p, q) => p[0] - q[0]);
    const [so, i] = edge.shift();
    if (i === goal) break;
    if (so > best.get(i)) continue;
    const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!wet(x + dx, y + dy) || !wet(x + dx, y) || !wet(x, y + dy)) continue;
      const n = cell(x + dx, y + dy), bank = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([p, q]) => !wet(x + dx + p, y + dy + q)).length, total = so + Math.hypot(dx, dy) + bank * 0.8;
      if (total < (best.get(n) ?? Infinity) - 1e-9) { best.set(n, total); back.set(n, i); edge.push([total, n]); }
    }
  }
  if (!best.has(goal)) return [];
  const way = [];
  for (let i = goal; i !== start; i = back.get(i)) way.push([i % W, Math.floor(i / W)]);
  courses.set(key, way.reverse());
  return way.map((p) => [...p]);
}
/** Moves a boat along its way. */
function glide(boat, dt) {
  let far = BOAT * dt;
  while (far > 0 && boat.way.length) {
    const [x, y] = boat.way[0], dx = x - boat.x, dy = y - boat.y, d = Math.hypot(dx, dy);
    if (d > 0.01) boat.dir = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (d <= far) { boat.x = x; boat.y = y; boat.way.shift(); far -= d; } else { boat.x += (dx / d) * far; boat.y += (dy / d) * far; far = 0; }
  }
}
/** One step for every boat: load, sail, unload, and back empty to where it belongs. */
export function sailing(s, dt) {
  // What no boat of a village takes along any more goes back to its barn.
  for (const v of s.villages) {
    const dock = dockOf(v), mine = dock ? boatsFrom(v) : [], ships = dock ? shipsOf(s, v) : [];
    for (const [k, o] of mine.length || ships.length || (s.ships ?? []).length ? Object.entries(dock?.store ?? {}) : []) if (o.n >= 1 && !(ships.length && v.surplus?.[k] !== undefined) && !mine.some((b) => cargoOf(s, b)[k])) { if (OUTSIDE.includes(k)) blend(dock.landed[k] ??= { n: 0, q: o.q }, o.n, o.q); else lay(s, k, dock.landed[k] ??= { n: 0, q: o.q }, o.n, o.q); delete dock.store[k]; }
  }
  for (const boat of s.boats) {
    const start = startOf(s, boat), end = goalOf(s, boat), dock = dockOf(start), goal = dockOf(end), own = hereOf(s, boat) === start;
    if (!dock || !goal) continue;
    if (!boat.dock) { const b = berth(s, own ? dock : goal, boat); boat.x = b.x; boat.y = b.y; boat.dock = true; }
    const sail = () => { const a = berth(s, dock, boat), b = berth(s, goal, boat); boat.way = own ? course(s.ground, a, b) : course(s.ground, b, a); };
    if (boat.way.length) {
      glide(boat, dt);
      if (boat.way.length) continue;
      boat.waited = 0; boat.at = boat.at === 'home' ? 'away' : 'home';
      if (!own) continue;
      // Landed at the other end.
      for (const o of boat.load) if (OUTSIDE.includes(o.good)) blend(goal.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q); else lay(s, o.good, goal.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q, o.at);
      if (loadOf(boat) >= 1) firstTime(s, 'boat');
      boat.sent = { hour: s.hour, goods: boat.load.map((o) => [o.good, Math.round(o.n)]) };
      boat.load = [];
      continue;
    }
    boat.waited += dt;
    // A moment at the quay, then back for the next load.
    if (!own) { if (boat.waited > 0.5) sail(); continue; }
    if (boat.waited < 1) continue;
    const list = cargoOf(s, boat), most = step(dock).boat;
    // What was taken off the list goes back to the landing stage.
    for (const o of boat.load.filter((q) => !list[q.good])) { if (OUTSIDE.includes(o.good)) blend(dock.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q); else lay(s, o.good, dock.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q, o.at); boat.load.splice(boat.load.indexOf(o), 1); }
    for (const k of Object.keys(list).sort((a, b) => rank(s, boat, b) - rank(s, boat, a))) {
      const pile = dock.store[k];
      if (!(pile?.n >= 1)) continue;
      const n = Math.floor(Math.min(pile.n, most - loadOf(boat), missing(s, boat, k)));
      if (n < 1) continue;
      const at = OUTSIDE.includes(k) ? undefined : ageOf(s, k, pile, n);
      pile.n -= n;
      const o = boat.load.find((p) => p.good === k);
      if (o) blend(o, n, pile.q); else boat.load.push({ good: k, n, q: pile.q, at });
    }
    // With numbers of your own it is well loaded once most of them are on board.
    const n = loadOf(boat), when = boat.when ?? 'full', set = Object.values(list), full = set.includes(true) ? most : Math.min(most, sum(Object.fromEntries(set.map((q, i) => [i, { n: q }]))));
    if (n < 1 || !(boat.go || (when === 'full' ? n >= full * 0.6 || boat.waited > 5 : when === 'always' ? boat.waited > 2 : when > 0 && !sailsIn(s, boat)))) continue;
    delete boat.go; boat.last = s.hour;
    sail();
  }
  trade(s, dt, glide);
}
/** Before version 23 one boat went back and forth for both villages. */
export function ownBoats(s) {
  const left = s.boats;
  s.boats = [];
  for (const v of s.villages.slice(1)) {
    const old = left.find((b) => b.village === v.id), side = old?.at === 'away' ? 'out' : 'in';
    for (const o of ['in', 'out']) s.boats.push(old && o === side ? { ...old, side } : newBoat(s, v, o));
  }
}
