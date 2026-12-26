// All rules of the homestead. No screen code. Time is counted in hours.
import { W, H, cell, chance, newMap, GRASS, WATER, ROAD, FIELD, BRIDGE, GATE, TREES, TRAIL, paved, roadAt, riverAt, armAt, LAKE, HOME_W, HOME_H, regionAt, placeAt, onHill, MARKS } from './map.js';
import { wake, single, forget } from './world.js';
import { route, cost } from './path.js';
import { TOOLS, SEEDS, tool, works, step } from './upgrades.js';
import { guests, sellerWork, shopOf, sellers } from './shop.js';
import { is, sailing, gateOf, seen, tended, comeBack, freeSpot } from './valley.js';
import { stewardWork } from './steward.js';
import { knows, during, firstTime, dayInTown } from './town.js';
import { supplied, advance, bridgeFits, PROJECTS } from './projects.js';
import { SEASON_DAYS, SEASONS, STAGES, CROPS, GOODS, OUTSIDE, BUILDINGS, DECOR, PATHS, WELL_NEAR, FAMILIES, IMPORTS, HOME_MORE, RIVER_NEAR, CHARACTERS, makesOf, outputOf, riseOf } from './data.js';
import { lay, badIn, perish, ageOf } from './fresh.js';
import { jobWork, finishTrip, tripWay, shopping, finishShopping, newDay, wants, planOrders, canMoveUp, problems, placesOf, workersOf, candidates, canWork, assign, emptyInto, growsOn } from './village.js';

export * from './data.js';
export * from './shop.js';
export { badIn } from './fresh.js';
export * from './town.js';
export * from './valley.js';
export * from './steward.js';
export { PROJECTS, partOf, lacking, supplied, wonders, give, spare as spareFor, bridgeX } from './projects.js';
export const DAY = 24;
export const SOIL_COST = 1, GROVE_COST = 3;
const FLAT = ['daisies', 'pink', 'blue', 'tuft', 'fern', 'mushrooms', 'stones', 'leaves', 'stump'];
export const WOOD = 4, GROWN = 48;
export const PLOT_MIN = 2, PLOT_MAX = 12;
// One person can look after about this many tiles.
export const TILES_EACH = 22;
const BAG = 16;
const WALK = 24; // tiles an hour on a road
// Sowing starts with the spade: the first half is digging.
export const WORK = { sow: 0.3, water: 0.14, harvest: 0.25, chop: 0.8, fell: 0.9, load: 0.1 };
export const DRY = 40;
const BUILDERS = ['Bruno', 'Karl', 'Otto'], SELLERS = ['Marie', 'Lisbeth', 'Klara'], PORTERS = ['Timo', 'Jost', 'Veit'], DOCKERS = ['Peer', 'Hinnerk'], FIRST = 'Lindenau';
/** People who belong to a building and not to a family: stewards, and everyone with a flag of this kind in saves before version 13. */
export const hired = (p) => !!(p.builder || p.seller || p.porter || p.steward);

const no = (why) => ({ ok: false, why });
const yes = { ok: true };

const STORED = Object.keys(GOODS).filter((k) => !OUTSIDE.includes(k));
export const emptyGoods = () => Object.fromEntries(STORED.map((k) => [k, { n: 0, q: 70 }]));
export function newGame() {
  const { ground, plants, buildings } = newMap(), s = wake(single({
    version: 13, hour: 0, coins: 320, wood: 70, planks: 0, clay: 0, bricks: 0, next: 7, order: 1, stage: 0, goal: 0,
    ground, plants, buildings, plots: [], chop: {}, young: {}, stay: {}, seeds: Object.fromEntries(Object.keys(CROPS).map((k) => [k, 0])),
    goods: emptyGoods(), made: {}, prices: {}, hold: {}, points: 0, learned: {}, orders: [], trust: 30,
    people: [],
    visitors: [], guest: 1, name: 50, served: 0, missed: 0, gift: 0, today: {}, yesterday: null, glut: {}, seen: {}, boats: [],
  }, 'home', FIRST));
  // One family lives here already, like any other, and one of them is the builder.
  moveIn(s, s.buildings.find((b) => b.type === 'hut'), 25, 25);
  s.people[1].job = s.buildings.find((b) => b.type === 'yard').id;
  return s;
}
export const person = (name, who, home, x, y) => ({ name, who, home, x, y, dir: 'down', way: [], task: null, left: 0, bag: null, cart: null, trip: null, job: null, inside: false });
/** Books income or costs, so that the village page can show the day. */
export const book = (s, what, coins) => { s.coins += coins; (s.today ??= {})[what] = (s.today[what] ?? 0) + coins; };

// ---------- looking things up ----------
export const seasonOf = (s) => SEASONS[Math.floor(s.hour / DAY / SEASON_DAYS + 1e-9) % SEASONS.length];
export const dayOf = (s) => (Math.floor(s.hour / DAY + 1e-9) % SEASON_DAYS) + 1;
export const clock = (s) => s.hour % DAY;
export const word = (q) => (q < 40 ? 'poor' : q < 62 ? 'fair' : q < 82 ? 'good' : 'excellent');
export const worth = (q) => 0.55 + 0.65 * (q / 100);
export const sum = (piles) => Object.values(piles ?? {}).reduce((n, p) => n + p.n, 0);
export const stored = (s) => sum(s.goods);
export const shown = (s) => sum(shopOf(s).store);
export const ready = (s, type) => s.buildings.filter((b) => b.type === type && b.built >= 1);
export const room = (s) => ready(s, 'barn').reduce((n, b) => n + step(b).room, 0);
/** Homes with room for a family. */
export const homes = (s) => s.buildings.filter((b) => BUILDINGS[b.type].home && b.built >= 1);
/** Homes with people in them. */
export const livedIn = (s) => homes(s).filter((b) => b.family).length;
/** The first village: the farm shop stands here. */
export const capital = (s) => s.villages[0];
/** Counts something in all villages together. */
export const all = (s, count) => s.villages.reduce((n, v) => n + count(v), 0);
/** Homes of this kind where nothing is missing. */
export const contentHomes = (s, tier) => homes(s).filter((b) => b.family && BUILDINGS[b.type].tier === tier && b.good > 0).length;
/** The places from where plots are worked. Homes have nothing to do with it. */
export const farms = (s) => s.buildings.filter((b) => BUILDINGS[b.type].fields && b.built >= 1);
export const farmOf = (s, p) => s.buildings.find((b) => b.id === p.farm);
export const farmersOf = (s, b) => s.people.filter((p) => p.job === b.id);
/** People from families who have no work yet. */
export const unhired = (s) => s.people.filter((p) => !hired(p) && !p.job && !p.trek);
/** The carts of the village stand at the oldest barn. */
export const cartsOf = (s) => ready(s, 'barn')[0];
export const familyOf = (s, b) => s.people.filter((p) => p.home === b.id);
export const nameOf = (s, b) => (b.type === 'farm' ? b.title ?? 'Farm' : b.family ? `The ${b.family} family` : BUILDINGS[b.type].name);
export const buildingAt = (s, x, y) => s.buildings.find((b) => x >= b.x && y >= b.y && x < b.x + BUILDINGS[b.type].w && y < b.y + BUILDINGS[b.type].h);
export const doorOf = (b) => b.gate ?? [b.x + BUILDINGS[b.type].door, b.y + BUILDINGS[b.type].h];
export const wellNear = (s, x, y) => ready(s, 'well').some((b) => Math.hypot(b.x - x, b.y - y) <= WELL_NEAR);
export const plotAt = (s, x, y) => s.plots.find((p) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h);
export const spotAt = (s, x, y) => { const p = plotAt(s, x, y); return p ? p.cells[(y - p.y) * p.w + x - p.x] : null; };
export const builders = (s) => { const at = ready(s, 'yard').map((b) => b.id); return s.people.filter((p) => at.includes(p.job)); };
export const busy = (s) => builders(s).filter((p) => p.task && ['build', 'chop'].includes(p.task.type)).length;
export const open = (s, id) => (CROPS[id]?.stage ?? BUILDINGS[id]?.stage ?? PATHS[id]?.stage ?? DECOR[id]?.stage ?? 0) <= s.stage;
const flat = (kind) => !kind || FLAT.includes(kind);
export const yieldOf = (s, crop) => CROPS[crop].yields * SEEDS[s.seeds[crop]].more * (knows(s, 'harvest') ? 1.2 : 1) * ((crop === 'grape' && is(s, 'wine')) || (crop === 'mushroom' && is(s, 'forest')) ? 1.25 : 1);
/** Whether a crop takes here at all. */
const nearWater = (x, y) => Math.abs(x - riverAt(y)) <= RIVER_NEAR || (x > riverAt(y) && Math.abs(y - armAt(x)) <= RIVER_NEAR) || Math.hypot((x - LAKE.x) / (LAKE.rx + RIVER_NEAR), (y - LAKE.y) / (LAKE.ry + RIVER_NEAR)) < 1;
export const takes = (crop, x, y) => { const c = CROPS[crop]; return c.land === 'hills' ? onHill(x, y) : c.land ? regionAt(x, y) === c.land : !c.river || nearWater(x, y); };
/** Middle of a farm and how far its people go to work. */
export const reachOf = (b) => ({ x: b.x + BUILDINGS[b.type].w / 2, y: b.y + BUILDINGS[b.type].h / 2 + 0.5, r: step(b).reach });
export const tilesOf = (s, b) => s.plots.filter((p) => p.farm === b.id).reduce((n, p) => n + p.w * p.h, 0);

let changes = 0;
/** Counts up whenever the ground or something on it changes, so the screen knows when to paint again. */
export const changed = () => changes;
export const touch = () => { changes++; forget(); };
const navs = new WeakMap();
// Nobody walks out of the smaller villages, so ways are only looked for in here: left, top, right, bottom.
const BOX = { delta: [44, 74, 99, H - 1], hills: [94, 0, W - 1, 66], forest: [97, 80, W - 1, H - 1] };
/** What stands in the way: walls, fenced plots and their gates. */
export function ways(s) {
  let nav = navs.get(s);
  if (nav?.at === changes) return nav;
  nav = { at: changes, box: BOX[s.place], walls: new Set(), area: new Map(), gates: new Set(), gate: new Map() };
  navs.set(s, nav);
  for (const [i, kind] of Object.entries(s.plants)) if (!flat(kind)) { nav.walls.add(+i); if (MARKS[kind]) { nav.walls.add(+i - 1); nav.walls.add(+i + 1); } }
  // People walk over the deck of the finished great bridge.
  for (const b of s.buildings) { const { w, h } = BUILDINGS[b.type]; for (let y = 0; y < h; y++) if (b.type !== 'greatbridge' || b.built < 1 || y !== 1) for (let x = 0; x < w; x++) nav.walls.add(cell(b.x + x, b.y + y)); }
  for (const p of s.plots) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) nav.area.set(cell(p.x + x, p.y + y), p.id);
  // Every plot gets one gate, on the free side closest to its farm.
  for (const p of s.plots) {
    const farm = farmOf(s, p), [hx, hy] = farm ? doorOf(farm) : [p.x, p.y];
    let best = null;
    const look = (x, y, dx, dy) => {
      const out = cell(x + dx, y + dy);
      if (nav.walls.has(cell(x, y)) || out < 0 || s.ground[out] === WATER || nav.walls.has(out) || nav.area.has(out)) return;
      const far = Math.hypot(x + dx - hx, y + dy - hy) + (dx ? 0.5 : 0);
      if (!best || far < best.far) best = { x, y, dx, dy, far, out };
    };
    for (let x = p.x; x < p.x + p.w; x++) { look(x, p.y, 0, -1); look(x, p.y + p.h - 1, 0, 1); }
    for (let y = p.y; y < p.y + p.h; y++) { look(p.x, y, -1, 0); look(p.x + p.w - 1, y, 1, 0); }
    if (best) { const i = cell(best.x, best.y); nav.gate.set(p.id, best); nav.gates.add(`${i}>${best.out}`); nav.gates.add(`${best.out}>${i}`); }
  }
  return nav;
}

/** The building or plot nobody could get to any more with something solid on this box, or null. own: the plot that is being moved. */
export function cutsOff(s, { x, y, w, h }, own = null) {
  const nav = ways(s), [x0, y0, x1, y1] = nav.box ?? [0, 0, W - 1, H - 1];
  const free = (a, b) => { const i = cell(a, b), plot = nav.area.get(i); return i >= 0 && a >= x0 && b >= y0 && a <= x1 && b <= y1 && s.ground[i] !== WATER && !nav.walls.has(i) && (plot === undefined || plot === own?.id); };
  const covered = (a, b) => a >= x && b >= y && a < x + w && b < y + h;
  const spots = [...s.buildings.map((b) => ({ b, at: doorOf(b) })), ...s.plots.filter((p) => p !== own && nav.gate.has(p.id)).map((p) => { const { out } = nav.gate.get(p.id); return { p, at: [out % W, Math.floor(out / W)] }; })].filter(({ at }) => free(...at));
  const door = spots.find(({ b, at }) => b && covered(...at));
  if (door) return door;
  // Once around the box: only what closes a gap between two free sides can cut anything off.
  const ring = [];
  for (let a = x - 1; a <= x + w; a++) ring.push([a, y - 1]);
  for (let b = y; b < y + h; b++) ring.push([x + w, b]);
  for (let a = x + w; a >= x - 1; a--) ring.push([a, y + h]);
  for (let b = y + h - 1; b >= y; b--) ring.push([x - 1, b]);
  const sides = ring.filter(([a, b], i) => free(a, b) && !free(...ring[(i + 1) % ring.length]));
  if (sides.length < 2) return null;
  // Which free ground hangs together, before and after.
  const parts = (open) => {
    const part = new Int16Array(W * H).fill(-1);
    spots.forEach(({ at }, n) => {
      if (part[cell(...at)] >= 0 || !open(...at)) return;
      const next = [cell(...at)];
      part[next[0]] = n;
      const step = (c, d) => { const i = cell(c, d); if (i >= 0 && part[i] < 0 && open(c, d)) { part[i] = n; next.push(i); } };
      while (next.length) { const i = next.pop(), c = i % W, d = (i - c) / W; step(c + 1, d); step(c - 1, d); step(c, d + 1); step(c, d - 1); }
    });
    return part;
  };
  const before = own ? parts(free) : (nav.parts ??= parts(free)), after = parts((a, b) => !covered(a, b) && free(a, b));
  // The side with the most doors stays the village, the rest is cut off.
  const groups = new Map();
  for (const spot of spots) { const now = after[cell(...spot.at)]; if (now < 0) continue; const was = before[cell(...spot.at)]; if (!groups.has(was)) groups.set(was, new Map()); const g = groups.get(was); if (!g.has(now)) g.set(now, []); g.get(now).push(spot); }
  for (const g of groups.values()) if (g.size > 1) return [...g.values()].sort((a, b) => a.length - b.length)[0][0];
  return null;
}
const blocks = (s, box, own) => { const cut = cutsOff(s, box, own); return cut && no(cut.b ? `That blocks the way to the ${BUILDINGS[cut.b.type].name.toLowerCase()}` : 'That blocks the way to a plot'); };

/** Why nobody from here can build or work there, or null. */
function outside(s, x, y) {
  if (cell(x, y) < 0) return 'That is outside the valley';
  if (!seen(s, x, y)) return 'Nobody has explored this land yet';
  return placeAt(x, y) === s.place ? null : `Too far from ${s.title}`;
}

// ---------- plots ----------
/** Whether a fenced plot fits here and which farm would work it. own: the plot being changed, farm: only this one will do. */
export function plotFits(s, { x, y, w, h }, { own = null, farm = null } = {}) {
  if (w < PLOT_MIN || h < PLOT_MIN) return no(`At least ${PLOT_MIN} by ${PLOT_MIN} tiles`);
  if (w > PLOT_MAX || h > PLOT_MAX) return no(`At most ${PLOT_MAX} by ${PLOT_MAX} tiles`);
  for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) {
    const i = cell(cx, cy), other = plotAt(s, cx, cy);
    const out = outside(s, cx, cy);
    if (out) return no(out);
    if (s.ground[i] === WATER || s.ground[i] === BRIDGE) return no('The river is in the way');
    if (other && other !== own) return no('Another plot is in the way');
    if (paved(s.ground[i])) return no('A road is in the way');
    if (buildingAt(s, cx, cy)) return no('A building is in the way');
    if (TREES.includes(s.plants[i])) return no('A tree is in the way');
    if (!flat(s.plants[i]) || MARKS[s.plants[i - 1]] || MARKS[s.plants[i + 1]]) return no('Something is in the way');
  }
  const far = (b) => { const r = reachOf(b); return Math.max(...[[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, c]) => Math.hypot(a - r.x, c - r.y))); };
  const near = farms(s).filter((b) => (!farm || b.id === farm) && far(b) <= reachOf(b).r);
  if (!near.length) return no(farm ? 'Too far from this farm' : 'Too far from every farm');
  // The farm with the least to do per person takes it, then the closest.
  const load = (b) => (tilesOf(s, b) + w * h) / (farmersOf(s, b).length || 0.5);
  near.sort((a, b) => load(a) - load(b) || far(a) - far(b));
  const shut = blocks(s, { x, y, w, h }, own);
  if (shut) return shut;
  return { ok: true, farm: near[0] };
}
const bare = () => ({ plan: null, crop: null, growth: 0, water: 60, soil: 76, q: 0, ripe: 0 });
const settle = (s, p) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = cell(p.x + x, p.y + y); delete s.plants[i]; s.ground[i] = FIELD; } };
const lift = (s, p) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) s.ground[cell(p.x + x, p.y + y)] = GRASS; };
const drop = (s, p) => { for (const q of s.people) if (q.task?.plot === p.id) { q.task = null; q.way = []; } };
const refund = (s, c) => { if (c.plan) { book(s, 'Fields and seeds', CROPS[c.plan].seed); c.plan = null; } };

export function addPlot(s, box, farm = null) {
  const can = plotFits(s, box, { farm });
  if (!can.ok) return can;
  const coins = box.w * box.h * SOIL_COST;
  if (s.coins < coins) return no('Not enough coins');
  book(s, 'Fields and seeds', -coins);
  const p = { id: s.next++, x: box.x, y: box.y, w: box.w, h: box.h, farm: can.farm.id, ...(can.farm.again ? { again: can.farm.again } : {}), cells: Array.from({ length: box.w * box.h }, bare) };
  s.plots.push(p);
  settle(s, p); touch(); regroup(s);
  return { ok: true, coins, plot: p };
}
/** Moves a plot with everything on it, or changes its size. New tiles cost soil. */
export function changePlot(s, p, box) {
  const can = plotFits(s, box, { own: p, farm: p.farm });
  if (!can.ok) return can;
  const moved = box.w === p.w && box.h === p.h;
  const cells = [];
  let fresh = 0;
  const kept = new Set();
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
    const ox = moved ? x : box.x + x - p.x, oy = moved ? y : box.y + y - p.y;
    const old = ox >= 0 && oy >= 0 && ox < p.w && oy < p.h ? p.cells[oy * p.w + ox] : null;
    if (old) kept.add(old); else fresh++;
    cells.push(old ?? bare());
  }
  if (s.coins < fresh * SOIL_COST) return no('Not enough coins');
  book(s, 'Fields and seeds', -fresh * SOIL_COST);
  for (const c of p.cells) if (!kept.has(c)) refund(s, c);
  drop(s, p); lift(s, p);
  Object.assign(p, { x: box.x, y: box.y, w: box.w, h: box.h, cells });
  settle(s, p); touch(); regroup(s);
  return { ok: true, coins: fresh * SOIL_COST };
}
export const changeCost = (p, box) => {
  if (box.w === p.w && box.h === p.h) return 0;
  let n = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) if (x < p.x || y < p.y || x >= p.x + p.w || y >= p.y + p.h) n++;
  return n * SOIL_COST;
};
export function removePlot(s, p) {
  for (const c of p.cells) refund(s, c);
  drop(s, p); lift(s, p);
  s.plots.splice(s.plots.indexOf(p), 1);
  touch();
}
/** The other farms that could work this plot. */
export const otherFarms = (s, p) => farms(s).filter((b) => b.id !== p.farm && plotFits(s, p, { own: p, farm: b.id }).ok);
export function giveTo(s, p, b) { drop(s, p); p.farm = b.id; touch(); }

/** Order a crop on these tiles of any plots. Seeds are paid at once. */
export function sow(s, crop, tiles) {
  if (!open(s, crop)) return { n: 0, coins: 0 };
  let n = 0;
  for (const [x, y] of tiles) {
    const c = spotAt(s, x, y);
    if (s.coins < CROPS[crop].seed) break;
    if (!c || c.crop || c.plan || !takes(crop, x, y)) continue;
    book(s, 'Fields and seeds', -CROPS[crop].seed);
    c.plan = crop;
    n++;
  }
  return { n, coins: n * CROPS[crop].seed };
}
export const plotTiles = (p) => p.cells.map((_, i) => [p.x + (i % p.w), p.y + Math.floor(i / p.w)]);

// ---------- building ----------
/** Whether something fits here. what: a path, a building or a decoration. */
export function fits(s, what, x, y) {
  if (what === 'greatbridge') return bridgeFits(s, x, y);
  const { w, h } = BUILDINGS[what] ?? { w: 1, h: 1 };
  let wet = 0;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    const i = cell(x + dx, y + dy);
    if (what === 'dock' && s.ground[i] === WATER) { wet++; continue; }
    const out = outside(s, x + dx, y + dy);
    if (out) return no(out);
    if (s.ground[i] === WATER || s.ground[i] === BRIDGE) return no('That is the river');
    if (buildingAt(s, x + dx, y + dy)) return no('Something stands there');
    if (plotAt(s, x + dx, y + dy)) return no('A plot is there');
    if (TREES.includes(s.plants[i])) return no('A tree is in the way');
    if (!flat(s.plants[i]) || MARKS[s.plants[i - 1]] || MARKS[s.plants[i + 1]]) return no('Something stands there');
    if (PATHS[what] ? s.ground[i] === ROAD || (what === 'trail' && s.ground[i] === TRAIL) : paved(s.ground[i])) return no(PATHS[what] ? 'There is a road already' : 'A road runs there');
  }
  if (BUILDINGS[what]?.river && !nearWater(x + w / 2, y + h / 2)) return no('Only near the river');
  if (what === 'dock') return wet < 2 || wet > 7 ? no('Has to stand at the shore, half in the water') : gangway(s, x, y) ? yes : no('Needs free ground beside it');
  if (BUILDINGS[what] && what !== 'pond') {
    const front = cell(x + BUILDINGS[what].door, y + h);
    const shut = (i) => i < 0 || s.ground[i] === WATER || ways(s).walls.has(i) || ways(s).area.has(i);
    if (shut(front)) return no('The door needs free ground in front');
    for (let dy = 0; dy < (BUILDINGS[what].paves ?? 0); dy++) for (let dx = 0; dx < w; dx++) if (shut(cell(x + dx, y + h + dy))) return no('The square in front needs two free rows');
  }
  // Nothing may shut in a door, or people could never get there again.
  return (!PATHS[what] && !(DECOR[what] && flat(what)) && blocks(s, MARKS[what] ? { x: x - 1, y, w: 3, h: 1 } : { x, y, w, h })) || yes;
}
/** Where people step on a landing stage: free ground beside it, in front if there is any. */
export function gangway(s, x, y) {
  const { w, h } = BUILDINGS.dock, nav = ways(s), ring = [];
  for (let b = y - 1; b <= y + h; b++) for (let a = x - 1; a <= x + w; a++) if ((a < x || a >= x + w) !== (b < y || b >= y + h)) ring.push([a, b]);
  return ring.filter(([a, b]) => { const i = cell(a, b); return i >= 0 && ![WATER, BRIDGE].includes(s.ground[i]) && !nav.walls.has(i) && !nav.area.has(i) && placeAt(a, b) === s.place; }).sort((p, q) => Math.hypot(p[0] - x - 2, (p[1] - y - h) * 1.5) - Math.hypot(q[0] - x - 2, (q[1] - y - h) * 1.5))[0] ?? null;
}
/** What something costs right now. Homes get dearer the more there are. */
export const costOf = (s, what) => { const o = BUILDINGS[what] ?? DECOR[what] ?? PATHS[what]; return o.tier === 1 ? { ...o, coins: o.coins + HOME_MORE * homes(s).length } : o; };
export function buyIn(s, good) {
  const o = IMPORTS[good];
  if (s.place !== 'home') return no(`Merchants only come to ${capital(s).title}`);
  if (s.stage < (o.stage ?? 0)) return no(`Merchants bring ${GOODS[good].name.toLowerCase()} to a ${STAGES[o.stage].name.toLowerCase()}`);
  if (s.coins < o.coins) return no('Not enough coins');
  book(s, 'Bought in', -o.coins); s[good] += o.n;
  return { ok: true, ...o };
}
export function place(s, what, x, y) {
  const b = BUILDINGS[what], d = DECOR[what];
  const need = costOf(s, what);
  if (!open(s, what)) return no(`Opens as a ${STAGES[need.stage].name.toLowerCase()}`);
  if (!('coins' in need)) return no(b?.home ? 'Improve a hut instead' : `Improve a ${Object.values(BUILDINGS).find((o) => o.next === what).name.toLowerCase()} instead`);
  if (what === 'shop' && s.villages.some((v) => v.buildings.some((o) => o.type === 'shop') || s.place !== 'home')) return no('One farm shop is enough for the valley');
  if (b?.char && s.character !== b.char) return no(`Only in a ${CHARACTERS[b.char].name.toLowerCase()}`);
  if (b?.one && s.buildings.some((o) => o.type === what)) return no('One is enough for a village');
  if (b?.project && s.villages.some((v) => v.buildings.some((o) => o.type === what))) return no('There is one in the valley already');
  const can = fits(s, what, x, y);
  if (!can.ok) return can;
  if (s.coins < need.coins) return no('Not enough coins');
  if (s.wood < (need.wood ?? 0)) return no(`Needs ${need.wood} wood. Mark trees with Clear, or hire a woodcutter`);
  if (s.planks < (need.planks ?? 0)) return no(`Needs ${need.planks} planks from a sawmill`);
  book(s, 'Building', -need.coins); s.wood -= need.wood ?? 0; s.planks -= need.planks ?? 0;
  const i = cell(x, y);
  if (b) {
    for (let dy = 0; dy < b.h; dy++) for (let dx = 0; dx < b.w; dx++) delete s.plants[cell(x + dx, y + dy)];
    s.buildings.push({ id: s.next++, type: what, x, y, built: 0, level: 0, order: s.order++, ...(what === 'farm' ? { title: farmName(s) } : {}), ...(what === 'pantry' || what === 'shop' || (b.output && what !== 'barn') ? { store: {} } : {}), ...(what === 'dock' ? { store: {}, landed: {}, gate: gangway(s, x, y) } : {}), ...(b.project ? { part: 0, given: {} } : {}), ...(what === 'greatbridge' ? { gate: [x - 1, y + 1] } : {}) });
    // The counter of the shop stands on cobbles.
    if (what === 'shop') for (let dx = 0; dx < b.w; dx++) s.ground[cell(x + dx, y + 2)] = ROAD;
    for (let dy = 0; dy < (b.paves ?? 0); dy++) for (let dx = 0; dx < b.w; dx++) { const k = cell(x + dx, y + b.h + dy); s.ground[k] = ROAD; delete s.plants[k]; }
  } else if (d) { s.plants[i] = what; if (TREES.includes(what)) s.young[i] = s.hour; } else { s.ground[i] = what === 'road' ? ROAD : TRAIL; delete s.plants[i]; }
  touch(); regroup(s);
  return { ok: true, coins: need.coins };
}
const FARMS = ['Linden farm', 'Brook farm', 'Meadow farm', 'Rose farm', 'Oak farm', 'Swallow farm', 'Clover farm', 'Willow farm', 'Sunny farm', 'Robin farm', 'Stone farm', 'Poppy farm', 'Birch farm', 'Lark farm', 'Hazel farm', 'Fern farm'];
/** The next free name for a farm anywhere in the valley. */
export function farmName(s) { const used = s.villages.flatMap((v) => v.buildings.map((b) => b.title)); return FARMS.find((n) => !used.includes(n)) ?? `Farm ${used.filter(Boolean).length + 1}`; }
/** Where new trees go in a drawn area: loosely spread, only on free ground. */
export function grove(s, tiles) {
  return tiles.filter(([x, y]) => (x + y * 2) % 3 === 0 && fits(s, 'oak', x, y).ok).map(([x, y]) => [x, y, ['oak', 'beech', 'pine', 'birch', 'beech', 'pine'][Math.floor(chance(x, y, 60) * 6)]]);
}
export function plantGrove(s, tiles) {
  let n = 0;
  for (const [x, y, kind] of grove(s, tiles)) { if (s.coins < GROVE_COST) break; book(s, 'Building', -GROVE_COST); s.plants[cell(x, y)] = kind; s.young[cell(x, y)] = s.hour; n++; }
  if (n) { touch(); regroup(s); }
  return { n, coins: n * GROVE_COST };
}
/** How grown a tree is, from 0 to 1. */
export const grown = (s, i) => (s.young[i] === undefined ? 1 : Math.min(1, (s.hour - s.young[i]) / GROWN));

// After changes on the map: whoever stands in something steps aside, whoever is on the way thinks again.
function regroup(s) {
  const { walls } = ways(s);
  for (const p of [...s.people, ...s.visitors]) {
    if (walls.has(cell(Math.round(p.x), Math.round(p.y)))) stepOut(s, p);
    if (p.way.length) { const [x, y] = p.way.at(-1); p.way = []; if (p.task) { if (!go(s, p, p.task.x, p.task.y, ['chop', 'fell'].includes(p.task.type))) p.task = null; } else if (p.goal) go(s, p, x, y); }
  }
}
function stepOut(s, p) {
  const x = Math.round(p.x), y = Math.round(p.y), { walls, area } = ways(s);
  for (let r = 1; r < 9; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const i = cell(x + dx, y + dy);
    if (i >= 0 && s.ground[i] !== WATER && !walls.has(i) && !area.has(i)) { p.x = x + dx; p.y = y + dy; p.way = []; p.task = null; return; }
  }
}
/** Marks a tree for the builders, or takes the mark away again. */
export function markTree(s, i, on = !s.chop[i]) { const out = outside(s, i % W, Math.floor(i / W)); if (out) return no(out); if (on) s.chop[i] ??= s.order++; else { delete s.chop[i]; for (const p of s.people) if (p.task?.type === 'chop' && cell(p.task.x, p.task.y) === +i) { p.task = null; p.way = []; } } return { ok: true, marked: on }; }
export const FIXED = ['yard', 'shop', 'dock'];
export function demolish(s, b) {
  if ((FIXED.includes(b.type) && !(b.type === 'shop' && b.built < 1)) || (PROJECTS[b.type] && b.built >= 1)) return no(`${BUILDINGS[b.type].name} stays`);
  if (b.type === 'barn' && b.built >= 1 && stored(s) > room(s) - step(b).room) return no('The barn is needed for your goods');
  if (b.type === 'barn' && b.built >= 1 && ready(s, 'barn').length < 2) return no('This is your only barn');
  if (b.type === 'steward' && familyOf(s, b).length) return no('The steward lives here');
  if (familyOf(s, b).length) return no(`The ${b.family} family lives here`);
  if (s.plots.some((p) => p.farm === b.id)) return no('This farm still has plots');
  if (BUILDINGS[b.type].fields && b.built >= 1 && farms(s).length < 2) return no('This is your only farm');
  s.buildings.splice(s.buildings.indexOf(b), 1);
  s.wood += Math.floor((BUILDINGS[b.type].wood ?? 0) / 2); s.planks += Math.floor((BUILDINGS[b.type].planks ?? 0) / 2);
  // What was stored here goes to the barn. Whoever worked here is free again.
  for (const [k, pile] of [...Object.entries(b.store ?? {}), ...Object.entries(b.table ?? {})]) if (OUTSIDE.includes(k)) s[k] += Math.floor(pile.n); else lay(s, k, s.goods[k], Math.min(pile.n, Math.max(0, room(s) - stored(s))), pile.q, ageOf(s, k, pile, pile.n));
  for (const p of s.people) if (p.job === b.id) p.job = null;
  for (const p of s.people) if (p.task?.id === b.id) { p.task = null; p.way = []; }
  if (b.type === 'barn' && b.tools && cartsOf(s)) cartsOf(s).tools = b.tools;
  touch();
  return yes;
}
/** Clears what is on this tile. Trees are marked, builders fell them. Everything else goes at once. */
export function clear(s, x, y) {
  const i = cell(x, y), kind = s.plants[i], b = buildingAt(s, x, y), c = spotAt(s, x, y), out = outside(s, x, y);
  if (out) return no(out);
  if (MARKS[kind]) return no('This has been here longer than you');
  if (b) return demolish(s, b);
  if (TREES.includes(kind)) return markTree(s, i);
  if (kind) { delete s.plants[i]; touch(); return yes; }
  if (c) {
    if (!c.plan && !c.crop) return no('Nothing grows here. Click the plot to remove it');
    refund(s, c);
    Object.assign(c, { crop: null, growth: 0, ripe: 0 });
    return yes;
  }
  if (s.ground[i] === ROAD || s.ground[i] === TRAIL) { s.ground[i] = GRASS; touch(); return yes; }
  return no('Nothing to clear here');
}
/** What the builders have to do, in order, and who is on it. */
export const queue = (s) => builderChores(s).map((c) => ({ ...c, by: s.people.find((p) => p.task?.key === c.key)?.name ?? null }));
/** Lets the builders do this next. */
export const first = (s, b) => { b.order = Math.min(0, ...s.buildings.map((o) => o.order ?? 0)) - 1; };

// ---------- upgrades ----------
/** Everything that can be bought for a farm, a building or the seeds, with what it does now and next. */
export function upgrades(s) {
  const list = [];
  const add = (group, key, name, icon, steps, level, more = {}) => {
    const next = steps[level + 1] ?? null;
    const why = !next ? null : more.work ? 'Being built' : s.coins < next.coins ? 'Not enough coins' : s.wood < (next.wood ?? 0) ? `Needs ${next.wood} wood` : s.planks < (next.planks ?? 0) ? `Needs ${next.planks} planks` : null;
    list.push({ group, key, name, icon, level, now: steps[level], next, max: steps.length - 1, ok: !!next && !why, why, ...more });
  };
  for (const [crop, c] of Object.entries(CROPS)) if (open(s, crop)) add('Seeds', `seed:${crop}`, c.name, `icon_${crop}`, SEEDS, s.seeds[crop]);
  for (const b of s.buildings) {
    const w = works(b.type);
    if (!w || b.built < 1 || BUILDINGS[b.type].fields) continue;
    add('Buildings', `work:${b.id}`, w.name, w.icon, w.steps, b.level ?? 0, { id: b.id, work: b.work });
  }
  // Small mills and ovens grow into a bigger building.
  for (const b of s.buildings) if (BUILDINGS[b.type].rise && b.built >= 1) {
    const d = BUILDINGS[b.type], can = canMoveUp(s, b);
    add('Buildings', `grow:${b.id}`, d.name, b.type, [{ does: d.note.split('.')[0] }, d.rise], 0, { id: b.id, work: b.work, ...(b.work || can.ok ? {} : { ok: false, why: can.why }) });
  }
  const barn = cartsOf(s);
  if (s.stage && barn) add('Buildings', `tool:${barn.id}:cart`, 'Carts for carriers and workshops', 'eq_cart', TOOLS.cart.steps, barn.tools?.cart ?? 0, { id: barn.id });
  for (const b of farms(s)) {
    const g = nameOf(s, b);
    for (const [k, t] of Object.entries(TOOLS)) add(g, `tool:${b.id}:${k}`, t.name, (t.steps[(b.tools?.[k] ?? 0) + 1] ?? t.steps[b.tools[k]]).icon, t.steps, b.tools?.[k] ?? 0, { id: b.id });
    const w = works(b.type);
    add(g, `work:${b.id}`, w.name, w.icon, w.steps, b.level ?? 0, { id: b.id, work: b.work });
  }
  return list;
}
export function buy(s, key) {
  const u = upgrades(s).find((o) => o.key === key);
  if (!u?.next) return no('It can\'t get any better');
  if (u.why) return no(u.why);
  if (key.startsWith('grow:')) return moveUp(s, s.buildings.find((o) => o.id === u.id));
  book(s, 'Building', -u.next.coins); s.wood -= u.next.wood ?? 0; s.planks -= u.next.planks ?? 0;
  const [kind, id, name] = key.split(':'), b = s.buildings.find((o) => o.id === +id);
  if (kind === 'seed') s.seeds[id]++;
  if (kind === 'tool') { b.tools ??= {}; b.tools[name] = (b.tools[name] ?? 0) + 1; }
  if (kind === 'work') { b.work = 0.001; b.order = s.order++; }
  return yes;
}

/** A hut with a happy family becomes a cottage, a cottage a townhouse, a stone oven a bakery. The people stay. */
export function moveUp(s, b) {
  const can = canMoveUp(s, b);
  if (!can.ok) return can;
  const rise = riseOf(b.type);
  book(s, 'Building', -rise.coins); s.planks -= rise.planks; s.bricks -= rise.bricks ?? 0;
  Object.assign(b, { turn: BUILDINGS[b.type].next, work: 0.001, order: s.order++ });
  return yes;
}

// ---------- work ----------
const openSite = (b) => (b.built < 1 && (!PROJECTS[b.type] || supplied(b))) || b.work;

function builderChores(s) {
  const list = s.buildings.filter(openSite).map((b) => { const [x, y] = doorOf(b); return { type: 'build', x, y, id: b.id, key: `build${b.id}`, order: b.order ?? 0 }; });
  for (const [k, order] of Object.entries(s.chop)) if (placeAt(k % W, Math.floor(k / W)) === s.place) list.push({ type: 'chop', x: k % W, y: Math.floor(k / W), key: `chop${k}`, order });
  return list.sort((a, b) => a.order - b.order);
}
function plotChores(s, farm) {
  const list = [];
  for (const p of s.plots) if (p.farm === farm) p.cells.forEach((c, k) => {
    const x = p.x + (k % p.w), y = p.y + Math.floor(k / p.w);
    const add = (type, worth) => list.push({ type, x, y, worth, plot: p.id, key: `${type}${cell(x, y)}` });
    if (c.ripe > 0) add('harvest', 60);
    else if (c.plan) add('sow', 49);
    else if (c.crop && c.water < DRY) add('water', 53 - c.water / 4);
  });
  return list;
}
export function go(s, p, x, y, near) {
  const way = route(s.ground, ways(s), [Math.round(p.x), Math.round(p.y)], [x, y], near);
  if (!way) return false;
  p.way = way;
  return true;
}
/** Like go, for ways people have to be able to walk. If something shuts them in, they climb over fences and plants, or squeeze past houses. */
export function reach(s, p, x, y) {
  if (go(s, p, x, y)) return true;
  const { box, walls } = ways(s), none = { box, area: new Map(), gates: new Set() };
  const from = [Math.round(p.x), Math.round(p.y)], houses = new Set([...walls].filter((i) => flat(s.plants[i]) && buildingAt(s, i % W, Math.floor(i / W))));
  const way = route(s.ground, { ...none, walls: houses }, from, [x, y]) ?? route(s.ground, { ...none, walls: new Set() }, from, [x, y]);
  if (!way) return false;
  p.way = way;
  return true;
}
export const send = (s, p, type, b, more) => { const [x, y] = doorOf(b); if (!reach(s, p, x, y)) return false; p.task = { type, x, y, key: `${type}${p.name}${p.home}`, ...more }; p.left = WORK.load; return true; };
export const barnFor = (s, p) => ready(s, 'barn').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];

function choose(s, p) {
  const taken = new Set(s.people.map((q) => q.task?.key));
  if (p.steward) { stewardWork(s, p); return; }
  // A trip with a cart is always finished, and the cart brought back.
  if (p.trip) { tripWay(s, p); return; }
  const home = s.buildings.find((b) => b.id === p.home), at = s.buildings.find((b) => b.id === p.job);
  // A seller with customers at the counter stays there.
  if (!p.bag && !(p.counter && s.visitors.some((v) => v.phase === 'buy')) && shopping(s, p, home)) { p.counter = false; return; }
  if (!p.bag && at?.type === 'shop') { sellerWork(s, p); return; }
  if (!p.bag && at?.type === 'yard') {
    for (const c of builderChores(s)) {
      if (taken.has(c.key) || s.lost.has(c.key)) continue;
      if (!go(s, p, c.x, c.y, c.type === 'chop')) { s.lost.add(c.key); continue; }
      p.task = c; p.left = WORK.chop * slow(home);
      return;
    }
    // Nothing to do: back to the yard.
    const [x, y] = doorOf(at);
    if (Math.hypot(p.x - x, p.y - y) > 2.5) go(s, p, x + (builders(s).indexOf(p) % 3) - 1, y + 1) || reach(s, p, x, y);
    return;
  }
  const farm = at && BUILDINGS[at.type].fields ? at : null;
  if (!p.bag && p.job && !farm) { jobWork(s, p, at); return; }
  if (farm && !(p.bag?.n >= Math.max(BAG, tool(farm, 'cart').load))) {
    const open = plotChores(s, farm.id).filter((c) => !taken.has(c.key) && !s.lost.has(c.key) && !(p.bag && c.type !== 'harvest'))
      .sort((a, b) => b.worth - a.worth - (Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y)));
    for (const c of open.slice(0, 5)) {
      if (p.bag && p.bag.good !== spotAt(s, c.x, c.y)?.crop) continue;
      if (!go(s, p, c.x, c.y)) { s.lost.add(c.key); continue; }
      p.task = c;
      p.left = WORK[c.type] * slow(home) * (c.type === 'harvest' ? tool(farm, 'sickle').speed ?? 1 : c.type === 'water' ? 1 : tool(farm, 'spade').speed ?? 1);
      p.task.time = p.left;
      return;
    }
  }
  if (p.bag) { const barn = barnFor(s, p); if (barn) send(s, p, 'store', barn); return; }
  // Nothing to do in the fields, or no work at all: a while at the farm or at home.
  const [x, y] = doorOf(farm ?? home);
  if (Math.hypot(p.x - x, p.y - y) < 1.5) { p.rest = (p.rest ?? 0) + 1; if (p.rest > 6) p.inside = true; } else reach(s, p, x, y);
}
/** Unhappy families work more slowly. */
export const slow = (home) => ((home?.mood ?? 70) < 40 ? 1.35 : 1);
/** Chores that nobody can get to right now. */
export const cutOff = (s) => s.lost.size;

export const blend = (pile, n, q) => { if (pile.n + n > 0) pile.q = (pile.q * pile.n + q * n) / (pile.n + n); pile.n += n; };
// What just happened, for the screen. The screen empties it.
export const news = [];
export const tell = (x, y, text, kind) => { news.push({ x, y, text, kind }); if (news.length > 60) news.shift(); };
export function earn(s, { x, y }, coins, what = 'Shop') { book(s, what, coins); if (coins >= 0.5) tell(x, y, `+${Math.round(coins)}`, 'coin'); }

function finish(s, p) {
  const t = p.task, i = cell(t.x, t.y), c = spotAt(s, t.x, t.y), home = s.buildings.find((b) => b.id === p.home), farm = s.buildings.find((b) => b.id === p.job);
  p.task = null;
  if (t.type === 'sow' && c?.plan) Object.assign(c, { crop: c.plan, plan: null, growth: 0, ripe: 0, q: Math.min(100, c.soil + (CROPS[c.plan].best === seasonOf(s).id ? 12 : 0)) });
  if (t.type === 'water' && c) {
    c.water = 100;
    const plot = plotAt(s, t.x, t.y);
    const more = plot.cells.map((o, k) => ({ o, d: Math.hypot(plot.x + (k % plot.w) - t.x, plot.y + Math.floor(k / plot.w) - t.y) })).filter(({ o, d }) => o !== c && d < 3 && o.crop && !o.ripe && o.water < 75).sort((a, b) => a.d - b.d);
    for (const { o } of more.slice(0, tool(farm, 'can').tiles - 1)) o.water = 100;
  }
  if (t.type === 'harvest' && c?.ripe > 0) {
    p.bag ??= { good: c.crop, n: 0, q: 0 };
    blend(p.bag, yieldOf(s, c.crop) * seasonOf(s).yields, Math.min(100, c.q + (knows(s, 'quality') ? 12 : 0) + (s.wonders?.garden ? 8 : 0)));
    if (c.q >= 82) firstTime(s, 'excellent');
    c.soil = Math.max(10, c.soil + CROPS[c.crop].soil);
    Object.assign(c, { crop: null, growth: 0, ripe: 0 });
  }
  if (t.type === 'chop' && s.chop[i] !== undefined) {
    const n = Math.floor(WOOD * grown(s, i));
    delete s.chop[i]; delete s.young[i];
    s.plants[i] = 'stump';
    s.wood += n;
    tell(t.x, t.y, `+${n}`, 'wood');
    touch();
  }
  if (t.type === 'store') {
    const fit = Math.max(0, Math.min(p.bag.n, room(s) - stored(s)));
    lay(s, p.bag.good, s.goods[p.bag.good], fit, p.bag.q);
    if (p.bag.n > fit + 0.5) tell(t.x, t.y, 'The barn is full. Part of the harvest is lost', 'done');
    p.bag = null;
  }
  if (t.type === 'fell' && TREES.includes(s.plants[i]) && s.young[i] === undefined) {
    // A woodcutter plants a young tree where the old one stood.
    const n = WOOD * (is(s, 'forest') ? 2 : 1);
    s.young[i] = s.hour; s.wood += n; s.made.wood = (s.made.wood ?? 0) + n;
    tell(t.x, t.y, `+${n}`, 'wood');
  }
  if (p.trip && ['load', 'swap', 'bring'].includes(t.type)) finishTrip(s, p, t.type);
  if (t.type === 'make') finishTrip(s, p, 'make', t);
  if (t.type === 'teach') s.points += 2 / DAY;
  if (t.type === 'fetch' || t.type === 'home') finishShopping(s, p, home, t);
  if (t.type === 'order') planOrders(s, t.orders);
}

/** Moves along the way. Returns true while still walking. */
export function walk(s, p, dt, pace = 1) {
  if (!p.way.length) return false;
  let far = ((WALK * dt) / cost(s.ground[cell(Math.round(p.x), Math.round(p.y))])) * pace;
  while (far > 0 && p.way.length) {
    const [x, y] = p.way[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d > 0.01) {
      // On a slanted way people keep looking where they looked before.
      const wide = Math.abs(dx), high = Math.abs(dy), side = p.dir === 'left' || p.dir === 'right';
      if (wide > high * 1.3 || (wide > 0.01 && high <= wide * 1.3 && side)) p.dir = dx > 0 ? 'right' : 'left';
      else if (high > 0.01) p.dir = dy > 0 ? 'down' : 'up';
    }
    if (d <= far) { p.x = x; p.y = y; p.way.shift(); far -= d; } else { p.x += (dx / d) * far; p.y += (dy / d) * far; far = 0; }
  }
  return true;
}
function act(s, p, dt) {
  if (walk(s, p, dt, p.cart ? 0.85 * (tool(cartsOf(s), 'cart').pace ?? 1) : 1)) return;
  const t = p.task;
  if (!t) return;
  if (t.type === 'chop' || t.type === 'fell') p.dir = t.x < p.x ? 'left' : 'right';
  if (t.type === 'build') {
    const b = s.buildings.find((o) => o.id === t.id);
    if (!b || !openSite(b)) { p.task = null; return; }
    p.dir = 'right';
    if (b.built < 1) {
      b.built = Math.min(PROJECTS[b.type] ? (b.part + 1) / 3 : 1, b.built + dt / BUILDINGS[b.type].hours);
      if (PROJECTS[b.type]) { if (advance(s, b)) p.task = null; } else if (b.built >= 1) { p.task = null; b.since = s.hour; if (b.store && outputOf(b)) b.limit ??= { wood: 120, bread: 90, clothes: 20, cake: 40, wine: 40, furniture: 10 }[outputOf(b)] ?? 60; tell(b.x + 1, b.y, `${BUILDINGS[b.type].name} finished`, 'done'); touch(); }
    } else {
      b.work += dt / (b.turn ? riseOf(b.type).hours : works(b.type).steps[(b.level ?? 0) + 1].hours);
      if (b.work >= 1 && b.turn) {
        const rise = riseOf(b.type), was = BUILDINGS[b.type];
        if (!was.home) emptyInto(s, b);
        p.task = null; b.type = b.turn; delete b.turn; delete b.work;
        if (!was.home) tell(b.x + 1, b.y, `The ${was.name.toLowerCase()} is now a ${rise.does.charAt(0).toLowerCase()}${rise.does.slice(1)}`, 'done');
        else { b.grace = s.hour + 4 * DAY; b.good = 0; tell(b.x + 1, b.y, `The ${b.family ?? ''} family has a ${rise.name.toLowerCase()} now. They can work as ${rise.can}`, 'done'); }
        touch();
      } else if (b.work >= 1) {
        p.task = null; delete b.work; b.level = (b.level ?? 0) + 1;
        tell(b.x + 1, b.y, `${works(b.type).name}: ${step(b).does.toLowerCase()}`, 'done');
        touch();
      }
    }
    return;
  }
  p.left -= dt;
  if (p.left <= 0) finish(s, p);
}

/** Only for older saves: before version 13 sellers and carriers belonged to their building. */
function addSeller(s, b) { const n = sellers(s).length; s.people.push({ ...person(SELLERS[n] ?? 'Anna', 'seller', b.id, b.x - 1, b.y + 2), seller: true, look: n % 3 }); }

function addPorter(s, b) {
  const n = s.people.filter((p) => p.porter && p.home === b.id).length, [x, y] = doorOf(b);
  s.people.push({ ...person((b.type === 'dock' ? DOCKERS : PORTERS)[n] ?? 'Arne', 'porter', b.id, x, y), porter: true });
}

// Without these nothing can be sold.
const FIRSTS = ['farm', 'barn', 'shop', 'hut'];
/** One small step in time for the whole valley, in hours. */
export function tick(s, dt) {
  const before = Math.floor(s.hour / DAY + 1e-9), home = capital(s);
  s.hour += dt;
  for (const k in s.glut) s.glut[k] *= Math.exp(-0.012 * dt);
  for (const [i, at] of Object.entries(s.young)) if (s.hour - at >= GROWN) delete s.young[i];
  for (const v of s.villages) { fieldsGrow(v, dt); settlers(v); }
  if (Math.floor(s.hour) > Math.floor(s.hour - dt)) for (const v of s.villages) perish(v);
  if (nextStage(s)?.ready) { s.stage++; news.push({ kind: 'stage', stage: s.stage }); }
  if (Math.floor(s.hour / DAY + 1e-9) > before) {
    for (const v of s.villages) { newDay(v); thrownAway(v); }
    s.yesterday = s.today; s.today = {}; s.soldYesterday = s.soldToday ?? {}; s.soldToday = {}; s.why = {};
    dayInTown(home);
  }
  // Never stuck: a neighbour helps out when the first buildings can't be paid, or with nothing left and nothing growing.
  const lacks = FIRSTS.find((k) => home.buildings.filter((b) => b.type === k || (k === 'hut' && BUILDINGS[b.type].home)).length < (k === 'hut' ? 2 : 1)), short = lacks ? costOf(home, lacks).coins - s.coins : 0;
  if (short > 0 && s.stage < 1) { book(s, 'Gifts', short); s.gift++; tell(24, 23, `A neighbour lends a hand with ${Math.ceil(short)} coins for ${lacks === 'hut' ? 'another hut' : `the ${BUILDINGS[lacks].name.toLowerCase()}`}`, 'done'); }
  else if (s.coins < 8 && all(s, stored) + shown(s) < 1 && !s.villages.some((v) => v.plots.some((p) => p.cells.some((c) => c.crop || c.plan)) || v.people.some((p) => p.bag || p.cart?.n))) { book(s, 'Gifts', 40); s.gift++; tell(24, 23, 'A neighbour lends a hand with 40 coins for soil and seeds', 'done'); }
  guests(home, dt);
  sailing(s, dt);
  for (const v of s.villages) {
    for (const p of v.people) {
      if (p.trek) { if (s.hour >= p.trek.back) comeBack(v, p); continue; }
      // Whoever found nothing to do looks again a little later.
      if (p.task || p.way.length || p.pause > s.hour) continue;
      choose(v, p);
      if (p.task) { p.rest = 0; p.inside = false; }
      p.pause = p.task || p.way.length ? 0 : s.hour + 0.15;
    }
    for (const p of v.people) if (!p.trek) act(v, p, dt);
  }
}
/** Tells once a day what went bad. */
function thrownAway(s) {
  const list = Object.entries(s.spoiled ?? {}).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);
  s.wasted = Object.fromEntries(list); s.spoiled = {};
  if (!list.length) return;
  const [x, y] = doorOf(ready(s, 'barn')[0]), some = list.slice(0, 2).map(([k, n]) => `${Math.round(n)} ${GOODS[k].name.toLowerCase()}`).join(' and ');
  tell(x, y, `${some}${list.length > 2 ? ' and more' : ''} went bad and had to be thrown away`, 'done');
}
/** The food in the barn that goes bad within a day and that nobody needs until then, most of it first. */
export const goingBad = (s) => Object.keys(s.goods).map((k) => [k, badIn(s, k, s.goods[k])]).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);
/** Whether a gardener keeps this plot warm in winter. */
export const underGlass = (s, p, glass = tended(s, 'greenhouse')) => glass.some((b) => Math.hypot(b.x + BUILDINGS[b.type].w / 2 - p.x - p.w / 2, b.y - p.y - p.h / 2) <= BUILDINGS.greenhouse.near);
function fieldsGrow(s, dt) {
  const season = seasonOf(s), pumps = ready(s, 'well').filter((b) => step(b).pump), glass = tended(s, 'greenhouse');
  for (const p of s.plots) {
    const near = (b, r) => Math.hypot(b.x + BUILDINGS[b.type].w / 2 - p.x - p.w / 2, b.y - p.y - p.h / 2) <= r;
    const wet = pumps.some((b) => near(b, step(b).pump)) ? 0.5 : 1, warm = underGlass(s, p, glass) ? 1 : 0;
    for (const c of p.cells) {
      c.water = Math.max(0, c.water - season.dries * wet * dt * (during(s, 'dry') ? 2 : 1));
      if (!c.crop) { c.soil = Math.min(90, c.soil + 0.2 * dt * (knows(s, 'compost') ? 2 : 1)); continue; }
      if (c.ripe > 0) { c.ripe += dt; if (c.ripe > 14) c.q = Math.max(15, c.q - 1.5 * dt); continue; }
      const dry = c.water < DRY / 2;
      if (dry) c.q = Math.max(15, c.q - dt);
      c.growth += (dt * Math.max(season.grow, warm, CROPS[c.crop].hardy ? season.hardy : 0) * (dry ? 0.4 : 1)) / CROPS[c.crop].hours;
      if (c.growth >= 1) c.ripe = 0.01;
    }
  }
}
/** A free home with a well nearby brings a family, as long as there is food for one more. */
function settlers(s) {
  for (const b of homes(s)) {
    if (b.family || s.hour - (b.since ?? 0) < 1.5 || !wellNear(s, b.x, b.y) || !foodFor(s)) continue;
    const [x, y] = gateOf(s), family = moveIn(s, b, x, y);
    tell(x, y, `The ${family} family arrives${s.villages.length > 1 ? ` in ${s.title}` : ''}. Two people are looking for work`, 'done');
  }
}
/** A new family for a home: two people who can work anywhere. */
export function moveIn(s, b, x, y) {
    const used = s.villages.flatMap((v) => v.buildings.map((o) => o.family)), n = FAMILIES.findIndex((f) => !used.includes(f[2])), [she, he, family] = FAMILIES[n < 0 ? b.id % FAMILIES.length : n];
    Object.assign(b, { family, mood: 65, good: 0, sad: 0, grace: s.hour + (livedIn(s) < 3 ? 3 : 1) * DAY, pantry: {}, unmet: [] });
    s.people.push({ ...person(she, 'woman', b.id, x, y), look: b.id % 4 }, { ...person(he, 'man', b.id, x, y), look: (b.id + 1) % 4 });
    return family;
}
/** Whether the barn could feed another family. The first two always come. */
export const edible = (s) => Object.keys(GOODS).reduce((n, k) => n + (GOODS[k].food ? s.goods[k].n : 0), 0);
export const foodFor = (s) => livedIn(s) < 3 || edible(s) >= livedIn(s) * 3;
/** How far it is to the next stage, or null at the end. All villages count together. */
export function nextStage(s) {
  const o = STAGES[s.stage + 1];
  if (!o) return null;
  const n = all(s, livedIn), of = (tier) => all(s, (v) => homes(v).filter((b) => b.family && BUILDINGS[b.type].tier >= tier).length), better = of(2), grand = of(3);
  return { ...o, n, better, grand, ready: n >= o.homes && better >= (o.cottages ?? 0) && grand >= (o.towns ?? 0) };
}

/** The one thing worth knowing now. at: the building it is about. */
export function advice(s) {
  const say = (text, at = null) => ({ text, at });
  const cells = s.plots.flatMap((p) => p.cells), home = homes(s);
  const waiting = cells.filter((c) => c.ripe > 14).length, empty = s.plots.filter((p) => !p.again).flatMap((p) => p.cells).filter((c) => !c.crop && !c.plan).length;
  const thirsty = home.find((b) => !b.family && !wellNear(s, b.x, b.y));
  const idle = unhired(s).length, vacant = s.buildings.filter((b) => placesOf(s, b) > workersOf(s, b).length);
  const jobs = queue(s).length;
  if (thirsty) return say('The new hut has no well nearby, so nobody moves in.', thirsty.id);
  const [old] = goingBad(s);
  if (old?.[1] >= Math.max(10, room(s) * 0.03)) return say(`${Math.floor(old[1])} ${GOODS[old[0]].name.toLowerCase()} in the barn go bad within a day. ${GOODS[old[0]].veg ? 'Sell them cheaper, cook them or put them into jars.' : CROPS[old[0]] ? 'Sell them cheaper or press them.' : 'Sell them cheaper, or make less.'}`);
  // Once someone farms, the barn and the shop come first, also while they are being built.
  const staffed = (type) => s.buildings.some((b) => b.type === type && workersOf(s, b).length);
  const bare = staffed('farm') && ['barn', 'shop'].filter((type) => !staffed(type)).map((type) => s.buildings.find((b) => b.type === type)).find(Boolean);
  if (idle && bare) return bare.built < 1 ? null : say(`The ${nameOf(s, bare).toLowerCase()} needs someone. Click it and hire someone.`, bare.id);
  if (idle > 1 && vacant.length) return say(`${idle} people are looking for work. Click the ${nameOf(s, vacant[0]).toLowerCase()} and hire someone.`, vacant[0].id);
  if (idle > 3) return say(`${idle} people are looking for work. Build a farm or a workshop.`);
  if (s.wood < 10 && !s.buildings.some((b) => b.type === 'lodge')) return say('Wood is running low. A woodcutter\'s lodge near the trees brings more, or mark trees with Clear.');
  // A woodcutter who can't get to one tree takes the next, so that is no news.
  if ([...s.lost].some((k) => !k.startsWith('fell'))) return say('Some work can\'t be reached. Leave a way through.');
  const bad = problems(s);
  if (bad.length) return say(`${bad[0].text}.${bad.length > 1 ? ` And ${bad.length - 1} more, see Village.` : ''}`, bad[0].b.id);
  const cold = home.length * SEASON_DAYS;
  if (seasonOf(s).id === 'autumn' && dayOf(s) > 2 && s.wood < cold) return say(`Winter comes in ${SEASON_DAYS + 1 - dayOf(s)} days. The homes will burn about ${cold} wood.`);
  if (waiting > 3) return say(`${waiting} ripe tiles are waiting and losing quality. That farm needs more farmers or better tools.`);
  if (home.some((b) => !b.family) && !foodFor(s)) return say('There is a free home, but too little food in the barn for another family.');
  if (s.stage && jobs > builders(s).length * 3) return say(`The builders have ${jobs} jobs waiting. A bigger yard has work for another builder.`);
  if (stored(s) > room(s) * 0.92) return say('The barn is nearly full.');
  if (empty > 5) return say(`${empty} tiles are bare and can be sown.`);
  return null;
}

/** An older farm goes on in the larger valley. */
function enlarge(s, oldW, oldH) {
  const fresh = newMap(), at = (k) => cell(k % oldW, Math.floor(k / oldW));
  const move = (list) => Object.fromEntries(Object.entries(list ?? {}).map(([k, val]) => [at(+k), val]));
  const plants = Object.fromEntries(Object.entries(fresh.plants).filter(([k]) => k % W >= oldW || Math.floor(k / W) >= oldH));
  s.ground.forEach((g, k) => { fresh.ground[at(k)] = g; });
  Object.assign(s, { ground: fresh.ground, plants: { ...plants, ...move(s.plants) }, chop: move(s.chop), young: move(s.young), stay: move(s.stay) });
}
function carryOver(s) {
  Object.assign(s, { version: 3, planks: 0, stage: 0, goal: 0, made: {}, today: {}, yesterday: null, visitors: [] });
  s.goods = { ...emptyGoods(), ...s.goods };
  s.seeds = { bean: 0, leek: 0, ...s.seeds };
  s.buildings.find((b) => b.type === 'stall').store = s.shelf; delete s.shelf;
  for (const b of s.buildings) if (b.family) Object.assign(b, { mood: 65, good: 0, sad: 0, grace: s.hour + DAY, pantry: {}, unmet: [] });
  for (const p of s.people) p.look = ['woman', 'man'].includes(p.who) ? p.home % 4 : 0;
  return s;
}
/** From the time before the farm shop: stalls make room for it, and money no longer moves inside the village. */
function openShop(s) {
  const stalls = s.buildings.filter((b) => b.type === 'stall'), old = stalls[0] ?? { x: 37, y: 24 };
  s.buildings = s.buildings.filter((b) => b.type !== 'stall');
  s.goods = { ...emptyGoods(), ...s.goods };
  for (const b of s.buildings) { if (b.type === 'market') { b.type = 'pantry'; b.x = Math.max(0, b.x); } if (b.unmet) b.unmet = b.unmet.map((k) => (k === 'market' ? 'pantry' : k)); }
  // Everyone puts down what they carry and starts afresh.
  for (const p of s.people) { if (p.cart?.n) { if (OUTSIDE.includes(p.cart.good)) s[p.cart.good] += p.cart.n; else blend(s.goods[p.cart.good], p.cart.n, p.cart.q); } Object.assign(p, { task: null, way: [], cart: null, trip: null, inside: false, job: s.buildings.some((b) => b.id === p.job) ? p.job : null }); }
  for (const b of stalls) for (const [k, pile] of Object.entries(b.store ?? {})) blend(s.goods[k], pile.n, pile.q);
  const { w, h, door } = BUILDINGS.shop, free = (x, y) => { const i = cell(x, y); return i >= 0 && ![WATER, BRIDGE].includes(s.ground[i]) && !buildingAt(s, x, y) && !plotAt(s, x, y); };
  let best = null;
  for (let y = 2; y < HOME_H - h - 2; y++) for (let x = 2; x < HOME_W - w - 2; x++) {
    const far = Math.hypot(x - old.x + 1, y - old.y);
    if (best && far >= best.far) continue;
    let ok = free(x - 1, y + 2) && free(x + door, y + h);
    for (let dy = 0; ok && dy < h; dy++) for (let dx = 0; ok && dx < w; dx++) ok = free(x + dx, y + dy);
    if (ok) best = { x, y, far };
  }
  const shop = { id: stalls[0]?.id ?? s.next++, type: 'shop', x: best.x, y: best.y, built: 1, level: Math.min(2, stalls.length - 1 + (old.level ?? 0)) || 0, store: {} };
  for (let y = shop.y; y <= shop.y + h; y++) for (let x = shop.x - 1; x < shop.x + w; x++) { const i = cell(x, y); delete s.plants[i]; delete s.chop[i]; delete s.young[i]; }
  for (let x = shop.x; x < shop.x + w; x++) s.ground[cell(x, shop.y + 2)] = ROAD;
  if (!paved(s.ground[cell(shop.x + door, shop.y + h)])) s.ground[cell(shop.x + door, shop.y + h)] = ROAD;
  s.buildings.push(shop);
  Object.assign(s, { version: 4, prices: {}, hold: {}, points: 0, learned: {}, orders: [], trust: 30, visitors: [], glut: {}, today: {}, yesterday: null, seeds: { ...Object.fromEntries(Object.keys(CROPS).map((k) => [k, 0])), ...s.seeds }, goal: s.goal > 2 ? s.goal + 1 : s.goal });
  for (let n = 0; n <= shop.level; n++) addSeller(s, shop);
  return s;
}
/** From the time when there was only one village. The shop gets carriers of its own, so nobody else is on the way there. */
function openValley(s) {
  const shop = s.buildings.find((b) => b.type === 'shop');
  s.goods = { ...emptyGoods(), ...s.goods };
  s.seeds = { ...Object.fromEntries(Object.keys(CROPS).map((k) => [k, 0])), ...s.seeds };
  for (const p of s.people) if (p.trip?.to === shop.id) {
    if (p.cart?.n) blend(s.goods[p.cart.good], p.cart.n, p.cart.q);
    Object.assign(p, { trip: null, cart: null, task: null, way: [] });
  }
  Object.assign(s, { version: 5, seen: {}, boats: [] });
  for (let n = 0; n <= (shop.level ?? 0); n++) addPorter(s, shop);
  return single(s, 'home', FIRST);
}
/** From the time when every family worked its own plots. Farms take them over, and the same people go on working there. */
function openFarms(s) {
  const homesNow = s.buildings.filter((b) => BUILDINGS[b.type].home), tools = {};
  for (const b of [...homesNow, ...farms(s)]) for (const [k, n] of Object.entries(b.tools ?? {})) tools[k] = Math.max(tools[k] ?? 0, n);
  for (const b of homesNow) if (!b.first) { delete b.tools; delete b.level; if (b.work && !b.turn) delete b.work; }
  for (const p of s.people) if (p.task?.plot) { p.task = null; p.way = []; }
  const far = (b, p) => { const r = reachOf(b); return Math.max(...[[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]].map(([x, y]) => Math.hypot(x - r.x, y - r.y))); };
  const give = (b, list) => { let left = step(b).places * TILES_EACH * 1.2 - tilesOf(s, b); for (const p of list.sort((x, y) => far(b, x) - far(b, y))) if (far(b, p) <= reachOf(b).r && left > 0) { p.farm = b.id; delete p.home; left -= p.w * p.h; } };
  const rest = () => s.plots.filter((p) => !p.farm);
  for (const b of farms(s)) give(b, rest());
  for (let n = 0; n < 24 && rest().length; n++) {
    const list = rest(), here = list.map((p) => freeSpot(s, 'farm', p.x + p.w / 2, p.y + p.h / 2, { air: 0, far: 14 })).filter(Boolean)
      .map((at) => ({ at, n: list.filter((p) => far({ type: 'farm', level: 2, ...at }, p) <= 16).length })).sort((a, b) => b.n - a.n)[0];
    if (!here?.n) break;
    const b = { id: s.next++, type: 'farm', x: here.at.x, y: here.at.y, built: 1, level: list.length > 2 ? 2 : 0, since: s.hour, title: farmName(s), tools: { ...tools } };
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 5; dx++) delete s.plants[cell(b.x + dx, b.y + dy)];
    s.buildings.push(b); touch(); give(b, list);
    if (rest().length === list.length) { list[0].farm = b.id; delete list[0].home; }
  }
  // Without room for another farm the closest one takes the plot.
  for (const p of rest()) { p.farm = farms(s).sort((a, b) => far(a, p) - far(b, p))[0]?.id; delete p.home; }
  if (cartsOf(s) && tools.cart) cartsOf(s).tools = { cart: tools.cart };
  for (let more = true; more;) {
    more = false;
    for (const b of farms(s).filter((o) => tilesOf(s, o) > workersOf(s, o).length * TILES_EACH && workersOf(s, o).length < placesOf(s, o))) { const c = candidates(s, b)[0]; if (c) { assign(s, c.p, b); more = true; } }
  }
}
/** Before version 7 customers bought raw wheat. It goes back to the barn, and two tasks are new. */
function cookFirst(s) {
  for (const k of Object.keys(CROPS)) s.seeds[k] ??= 0;
  for (const v of s.villages) v.goods = { ...emptyGoods(), ...v.goods };
  for (const v of s.villages) for (const b of v.buildings) if (b.store?.wheat && (b.type === 'shop' || b.type === 'pantry')) { v.goods.wheat.n += b.store.wheat.n; delete b.store.wheat; }
  for (const o of [s.known, s.prices, s.hold, s.glut]) if (o) delete o.wheat;
  if (s.wish?.good === 'wheat') s.wish = null;
  s.orders = s.orders.filter((o) => o.good !== 'wheat' || o.taken);
  if (s.goal > 8) s.goal++;
  if (s.goal > 6) s.goal++;
  s.version = 7; touch();
}
/** Before version 9 the first home was a cabin with one person called You. Now an ordinary family lives there. Ovens needed no mill, and were smaller. */
function likeOthers(s) {
  const home = s.buildings.find((b) => b.first);
  if (home) {
    const you = s.people.find((p) => p.name === 'You'), [x, y] = doorOf(home);
    delete home.first; delete home.tools; moveIn(s, home, x, y);
    // Whoever lived here stays, with an ordinary name.
    if (you) { const other = s.people.at(-2); s.people.splice(-2, 1); you.name = other.name; you.who = other.who; you.look = other.look; if (you.task?.key) { you.task = null; you.way = []; } }
  }
  for (const b of s.buildings) if (b.title === 'Your farm') b.title = farmName(s);
  for (const b of s.buildings.filter((o) => o.type === 'oven')) {
    s.buildings.splice(s.buildings.indexOf(b), 1); touch();
    const near = [0, -1, -2].find((dx) => fits(s, 'oven', b.x + dx, b.y).ok), at = near !== undefined ? { x: b.x + near, y: b.y } : freeSpot(s, 'oven', b.x + 2, b.y + 1, { air: 0, far: 40 });
    if (at) { b.x = at.x; b.y = at.y; }
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 5; dx++) delete s.plants[cell(b.x + dx, b.y + dy)];
    for (const p of s.people) if (p.job === b.id && p.task) { p.task = null; p.way = []; }
    s.buildings.push(b); touch();
    if (b.store?.wheat) { blend(s.goods.wheat, b.store.wheat.n, b.store.wheat.q); delete b.store.wheat; }
    if (s.buildings.some((o) => ['mill', 'handmill'].includes(o.type))) continue;
    const mill = freeSpot(s, 'handmill', b.x + 2, b.y + 1, { air: 0, far: 40 });
    if (mill) { s.buildings.push({ id: s.next++, type: 'handmill', x: mill.x, y: mill.y, built: 1, level: 0, since: s.hour, store: {}, limit: 60 }); for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 4; dx++) delete s.plants[cell(mill.x + dx, mill.y + dy)]; touch(); }
  }
}
/** Before version 8 your cabin was also a farm. The farm gets a building of its own and keeps plots, tools and people. */
function ownFarm(s) {
  const farm = s.buildings.find((b) => b.first), { x, y } = farm;
  const near = s.plots.filter((p) => p.farm === farm.id || p.home === farm.id), n = near.reduce((sum, p) => sum + p.w * p.h, 0) || 1;
  const mid = near.length ? [near.reduce((sum, p) => sum + (p.x + p.w / 2) * p.w * p.h, 0) / n, near.reduce((sum, p) => sum + (p.y + p.h / 2) * p.w * p.h, 0) / n] : [x + 2, y + 1];
  const at = [[1, 14], [0, 14], [0, 40]].reduce((spot, [air, far]) => spot ?? freeSpot(s, 'farm', ...mid, { air, far }), null);
  if (!at) return;
  for (const p of s.people) if (p.task?.id === farm.id || p.task?.plot || p.job === farm.id) { p.task = null; p.way = []; }
  Object.assign(farm, { type: 'farm', title: farmName(s), x: at.x, y: at.y });
  delete farm.first;
  const cabin = { id: s.next++, type: 'hut', x, y, built: 1, first: true };
  s.buildings.push(cabin);
  for (const p of s.people) if (p.home === farm.id) p.home = cabin.id;
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 5; dx++) delete s.plants[cell(at.x + dx, at.y + dy)];
  touch();
}
/** Before version 10 a kitchen made soup and jam. Now soup comes from the market inn and jam from the orchard house, so it becomes one of them. */
function splitKitchen(b) {
  const was = ['cabbage', 'leek', 'pumpkin', 'strawberry', 'mushroom', 'blueberry', 'cherry', 'plum'][b.recipe ?? 0], to = ['strawberry', 'blueberry', 'cherry', 'plum'].includes(was) ? 'jam' : 'soup';
  b.type = to === 'jam' ? 'orchard' : 'marketinn';
  b.recipe = BUILDINGS[b.type].recipes.findIndex((o) => o.from === was && o.to === to);
}
/** Before version 13 builders, sellers and carriers belonged to their building and lived nowhere. Families take over their work, and coins and wood pay for homes that are missing. */
function atHome(s) {
  const old = s.people.filter((p) => p.builder || p.seller || p.porter), at = (p) => s.buildings.find((b) => b.id === p.home);
  // The first one of every building matters most.
  const nth = (p) => old.filter((q) => q.home === p.home).indexOf(p), rank = (p) => nth(p) * 9 + ['yard', 'shop', 'barn', 'dock'].indexOf(at(p)?.type);
  for (const p of old) if (p.cart?.n) { if (OUTSIDE.includes(p.cart.good)) s[p.cart.good] += p.cart.n; else blend(s.goods[p.cart.good], p.cart.n, p.cart.q); }
  s.people = s.people.filter((p) => !old.includes(p));
  let gone = 0;
  for (const p of old.sort((a, b) => rank(a) - rank(b))) {
    const b = at(p);
    if (!b || workersOf(s, b).length >= placesOf(s, b)) continue;
    let next = candidates(s, b)[0]?.p;
    if (!next) {
      gone++;
      // Someone from the farm or workshop with the most people steps in.
      if (!nth(p) && !workersOf(s, b).length) next = s.people.filter((q) => q.job && canWork(s, q, b) && !q.trip && !q.bag && !q.basket && !['yard', 'shop', 'barn', 'dock'].includes(s.buildings.find((o) => o.id === q.job)?.type)).map((q) => ({ q, n: s.people.filter((o) => o.job === q.job).length })).sort((x, y) => y.n - x.n)[0]?.q;
    }
    if (next) { next.job = null; assign(s, next, b); }
  }
  const huts = Math.ceil(gone / 2);
  if (!huts) return;
  let coins = 0;
  for (let n = 0; n < huts; n++) coins += costOf(s, 'hut').coins + HOME_MORE * n;
  book(s, 'Gifts', coins); s.wood += BUILDINGS.hut.wood * huts;
  const [x, y] = doorOf(ready(s, 'yard')[0] ?? s.buildings[0]);
  tell(x, y, `Builders, sellers and carriers now come from your families. ${coins} coins and ${BUILDINGS.hut.wood * huts} wood in ${s.title} are for ${huts === 1 ? 'another hut' : `${huts} more huts`}`, 'done');
}
/** The game as text to copy. A game file holds the same as plain JSON. */
export const toCode = (s) => btoa(Array.from(new TextEncoder().encode(JSON.stringify(s)), (n) => String.fromCharCode(n)).join(''));
/** A game from a file or a code, or null. It runs for a moment first, so that a broken one is never taken over. */
export function fromCode(text) {
  try {
    const json = text.trim().startsWith('{') ? text : new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
    const trial = load(json);
    if (!trial) return null;
    tick(trial, 0.05); advice(trial); news.length = 0;
    return load(json);
  } catch { return null; } finally { touch(); }
}
export function load(text) {
  let s = JSON.parse(text);
  for (const v of s?.villages ?? [s]) for (const b of v?.buildings ?? []) if (b.type === 'cabin') Object.assign(b, { type: 'hut', first: true }); else if (b.type === 'kitchen') splitKitchen(b);
  // Older saves know only one village.
  if (s?.version < 5) Object.assign(s, { place: 'home', title: FIRST, seen: {}, villages: [s] });
  if (s?.version === 2) { enlarge(s, 64, 48); carryOver(s); } else if (s?.version === 3 || s?.version === 4) enlarge(s, HOME_W, HOME_H);
  if (s?.version === 3) openShop(s);
  if (s?.version === 4) s = openValley(s);
  if (![5, 6, 7, 8, 9, 10, 11, 12, 13].includes(s?.version)) return null;
  const old = s.version < 6, raw = s.version < 7;
  touch();
  s = wake(s);
  if (s.version < 8) for (const v of s.villages) if (v.buildings.some((b) => b.first)) ownFarm(v);
  if (old) { for (const v of s.villages) openFarms(v); if (s.goal > 6) s.goal++; s.version = 6; touch(); }
  if (raw) cookFirst(s);
  if (s.version < 9) { for (const v of s.villages) likeOthers(v); s.version = 9; }
  if (s.version < 10) {
    // Cucumbers, pickles and juice are new, and two tasks with them. What lies in store counts as fresh from today.
    for (const v of s.villages) v.goods = { ...emptyGoods(), ...v.goods };
    for (const k of Object.keys(CROPS)) s.seeds[k] ??= 0;
    for (const v of s.villages.slice(1)) for (const k of ['cucumber', 'pickles', 'juice']) v.route.out[k] ??= true;
    if (s.goal > 18) s.goal += 2;
    s.version = 10;
  }
  if (s.version < 11) {
    // Clay is new. Workshops that need jars now start with some, and sites that are already going up need no bricks for this part.
    for (const v of s.villages) {
      Object.assign(v, { clay: 0, bricks: 0, goods: { ...emptyGoods(), ...v.goods } });
      if (v.buildings.some((b) => ['picklehouse', 'orchard', 'winery'].includes(b.type))) v.goods.jars = { n: 40, q: 70 };
      if (v.route) for (const k of ['jars', 'bricks']) v.route.in[k] = true;
      for (const b of v.buildings) if (PROJECTS[b.type] && b.built < 1 && !b.part) (b.given ??= {}).bricks = PROJECTS[b.type].parts[0].needs.bricks;
    }
    if (s.goal > 22) s.goal += s.goal > 23 ? 2 : 1;
    s.version = 11;
  }
  if (s.version < 12) {
    // Carriers of the shop belong to the barn now, and those of a pantry work there if there is room.
    for (const v of s.villages) {
      const barn = cartsOf(v), was = v.buildings.filter((b) => b.type === 'pantry').map((b) => b.id);
      if (!barn) continue;
      for (const p of v.people) if (p.porter && v.buildings.find((b) => b.id === p.home)?.type === 'shop') p.home = barn.id;
      if (!v.people.some((p) => p.porter && p.home === barn.id)) addPorter(v, barn);
      for (const p of v.people) if (was.includes(p.job)) { p.job = null; if (!p.trip && !p.bag && !p.basket) { p.task = null; p.way = []; } assign(v, p, ready(v, 'barn').find((b) => workersOf(v, b).length < placesOf(v, b))); }
    }
    s.version = 12;
  }
  // A village where nothing was ever done begins the new way.
  if (s.version < 13 && s.villages.length < 2 && s.buildings.length < 7 && !s.plots.length && !s.served && !s.stage) return newGame();
  if (s.version < 13) { for (const v of s.villages) atHome(v); s.goal = [2, 3, 8, 9, 11, 10][s.goal] ?? s.goal + 6; s.version = 13; }
  // Grapes and apples once grew on the flat land between the hills too. Orders for them there would never be carried out.
  for (const v of s.villages) for (const p of v.plots) if (CROPS[p.again]?.land === 'hills' && !growsOn(p, p.again)) p.again = 'auto';
  // Hot meals moved from the shop to the inn.
  const shop = shopOf(s);
  for (const k of Object.keys(GOODS).filter((o) => GOODS[o].meal)) { if (shop.store[k]) { blend(s.goods[k], shop.store[k].n, shop.store[k].q); delete shop.store[k]; } if (s.known) delete s.known[k]; }
  return s;
}
