// Beyond the first village: exploring, founding villages, boats between them, and what each village is known for.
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
export const FOUNDING = { coins: 1200, wood: 40, planks: 60, food: 40 };
/** Every further village costs more. */
export const foundingCoins = (s) => FOUNDING.coins + 800 * (s.villages.length - 1);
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
  s.boats.push({ id: s.next++, village: v.id, at: 'home', x: 0, y: 0, dir: 'down', way: [], load: [], waited: 0, dock: false });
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
const loadOf = (boat) => boat.load.reduce((n, o) => n + o.n, 0);
/** How much of a good a village still takes in, with everything on the way there. */
function wanted(s, to, good) {
  const dock = dockOf(to), afloat = s.boats.filter((b) => b.load.length && (b.at === 'home' ? villageOf(s, b) === to : to === capital(s))).reduce((n, b) => n + b.load.filter((o) => o.good === good).reduce((m, o) => m + o.n, 0), 0);
  const there = (OUTSIDE.includes(good) ? to[good] : to.goods[good].n) + (dock?.landed[good]?.n ?? 0) + afloat;
  return Math.max(0, target(to, good) - there);
}
const target = (to, good) => (GOODS[good].far ? 24 : to.place === 'home' ? 160 : OUTSIDE.includes(good) ? 80 : 40);
/** Whatever the other side has least of goes first, the more valuable good if both are short. */
const rank = (s, to, good) => wanted(s, to, good) / target(to, good) + (GOODS[good]?.price ?? 0) / 100;
/** The other end of every boat route from this village, with the goods that go there. */
const ends = (s) => (s.place === 'home' ? s.villages.slice(1).map((v) => [v, v.route.in]) : [[capital(s), s.route.out]]).filter(([to]) => dockOf(to));
/** What the other villages still want from here. */
export function asked(s) {
  const need = {};
  if (dockOf(s)) for (const [to, list] of ends(s)) for (const k of Object.keys(list)) if (list[k]) need[k] = (need[k] ?? 0) + wanted(s, to, k);
  return need;
}
/** What a landing stage wants from the barn. */
export function shipments(s, dock) {
  const left = Math.floor(step(dock).shelf - sum(dock.store)), need = asked(s);
  const carried = (k) => s.people.reduce((n, p) => n + (p.trip?.to === dock.id && p.cart?.good === k ? p.cart.n : 0), 0);
  const goods = Object.entries(need).map(([good, n]) => ({ good, n: Math.floor(Math.min(left, n - (dock.store[good]?.n ?? 0) - carried(good), spare(s, good, dock))) })).filter((o) => o.n >= 1).sort((a, b) => b.n * (GOODS[b.good]?.price ?? 2) - a.n * (GOODS[a.good]?.price ?? 2));
  return { room: Math.max(0, left), goods };
}
/** The water next to a landing stage, clear of everything. */
export function berth(s, dock) {
  const { w, h } = BUILDINGS.dock, cx = dock.x + w / 2, cy = dock.y + h / 2;
  let best = null;
  for (let y = dock.y - 4; y < dock.y + h + 4; y++) for (let x = dock.x - 4; x < dock.x + w + 4; x++) {
    if (s.ground[cell(x, y)] !== WATER || (x >= dock.x - 1 && x <= dock.x + w && y >= dock.y - 1 && y < dock.y + h)) continue;
    const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.4);
    if (!best || d < best.d) best = { x, y, d };
  }
  return best ?? { x: Math.round(cx), y: Math.round(cy) };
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
/** One step for every boat: load, sail, unload. */
export function sailing(s, dt) {
  for (const boat of s.boats) {
    const v = villageOf(s, boat), home = capital(s), away = boat.at !== 'home', here = away ? v : home, there = away ? home : v, dock = dockOf(here), goal = dockOf(there);
    if (!dock || !goal) continue;
    if (!boat.dock) { const b = berth(s, dock); boat.x = b.x; boat.y = b.y; boat.dock = true; }
    if (boat.way.length) {
      let far = BOAT * dt;
      while (far > 0 && boat.way.length) {
        const [x, y] = boat.way[0], dx = x - boat.x, dy = y - boat.y, d = Math.hypot(dx, dy);
        if (d > 0.01) boat.dir = Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        if (d <= far) { boat.x = x; boat.y = y; boat.way.shift(); far -= d; } else { boat.x += (dx / d) * far; boat.y += (dy / d) * far; far = 0; }
      }
      if (boat.way.length) continue;
      // Landed at the other end.
      for (const o of boat.load) if (OUTSIDE.includes(o.good)) blend(goal.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q); else lay(s, o.good, goal.landed[o.good] ??= { n: 0, q: o.q }, o.n, o.q, o.at);
      if (loadOf(boat) >= 1) firstTime(s, 'boat');
      boat.load = []; boat.waited = 0; boat.at = away ? 'home' : 'away';
      continue;
    }
    const list = away ? v.route.out : v.route.in, most = Math.min(step(dock).boat, step(goal).boat);
    boat.waited += dt;
    if (boat.waited < 1) continue;
    for (const k of Object.keys(list).sort((a, b) => rank(s, there, b) - rank(s, there, a))) {
      const pile = dock.store[k];
      if (!list[k] || !(pile?.n >= 1)) continue;
      const n = Math.floor(Math.min(pile.n, most - loadOf(boat), wanted(s, there, k)));
      if (n < 1) continue;
      const at = OUTSIDE.includes(k) ? undefined : ageOf(s, k, pile, n);
      pile.n -= n;
      const o = boat.load.find((p) => p.good === k);
      if (o) blend(o, n, pile.q); else boat.load.push({ good: k, n, q: pile.q, at });
    }
    const other = away ? v.route.in : v.route.out, waiting = Object.keys(other).some((k) => other[k] && goal.store[k]?.n >= 6);
    if (loadOf(boat) >= most * 0.6 || (boat.waited > 5 && (loadOf(boat) >= 1 || waiting))) boat.way = course(s.ground, berth(s, dock), berth(s, goal));
  }
}
