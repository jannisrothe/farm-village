// All rules of the homestead. No screen code. Time is counted in hours.
import { W, H, cell, chance, newMap, GRASS, WATER, ROAD, FIELD, BRIDGE, GATE, TREES, TRAIL, paved, roadAt, riverAt, armAt, LAKE, HOME_W, HOME_H, regionAt, placeAt, onHill, MARKS, BRICK, FLAGS, TILES, isStreet } from './map.js';
import { wake, single, forget } from './world.js';
import { route, cost, gridOf } from './path.js';
import { TOOLS, SEEDS, CARTS, tool, cartOf, manages, works, step } from './upgrades.js';
import { guests, sellerWork, shopOf, sellers, isShop, allShops, customersAt, mostShops, follow } from './shop.js';
import { LANDS, is, sailing, ownBoats, gateOf, seen, tended, comeBack, freeSpot } from './valley.js';
import { stewardWork } from './steward.js';
import { ANIMALS, wild, closeTo, LIVELY, POLLEN } from './nature.js';
import { knows, during, firstTime, dayInTown, studied, KNOWLEDGE } from './town.js';
import { supplied, advance, bridgeFits, PROJECTS } from './projects.js';
import { SEASON_DAYS, SEASONS, STAGES, CROPS, GOODS, OUTSIDE, BUILDINGS, DECOR, PATHS, WELL_NEAR, FAMILIES, IMPORTS, HOME_MORE, ROOMS, RIVER_NEAR, CHARACTERS, makesOf, outputOf, riseOf, ABROAD, FRUIT, HALL, STALLS } from './data.js';
import { hauling, away, unpack, trading, marketDay, addTrip } from './trade.js';
import { lay, badIn, perish, ageOf } from './fresh.js';
import { countOnce, jobWork, finishTrip, tripWay, shopping, finishShopping, newDay, wants, planOrders, orderOf, foremanOf, canLead, lead, tenths, canMoveUp, noteOffers, problems, placesOf, workersOf, candidates, canWork, assign, emptyInto, growsOn, stays, barnTakes, enough } from './village.js';

export * from './data.js';
export * from './shop.js';
export * from './plan.js';
export { badIn } from './fresh.js';
export * from './town.js';
export * from './valley.js';
export * from './festival.js';
import { stands, atFeast, toFeast, celebrate, feastOver } from './festival.js';
export * from './steward.js';
export * from './trade.js';
export * from './surplus.js';
export { PROJECTS, partOf, lacking, supplied, wonders, give, spare as spareFor, bridgeX } from './projects.js';
export const DAY = 24;
export const SOIL_COST = 1, GROVE_COST = 3;
const FLAT = ['daisies', 'pink', 'blue', 'tuft', 'fern', 'mushrooms', 'stones', 'leaves', 'stump'];
/** What each kind of path puts on the ground. */
const LAID = { trail: TRAIL, road: ROAD, brick: BRICK, flags: FLAGS, tiles: TILES };
export const WOOD = 4, GROWN = 48;
export const PLOT_MIN = 2, PLOT_MAX = 12;
/** How many tiles one farmer of this farm can look after. */
export const tilesPer = manages;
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
/** guided: the first steps are led, and building and the first harvest go faster until they are done. */
export function newGame(guided = false) {
  const { ground, plants, buildings } = newMap(), s = wake(single({
    version: 25, hour: 0, coins: 370, wood: 72, planks: 0, clay: 0, bricks: 0, next: 7, order: 1, stage: 0, goal: 0,
    ground, plants, buildings, plots: [], chop: {}, young: {}, stay: {}, seeds: Object.fromEntries(Object.keys(CROPS).map((k) => [k, 0])),
    goods: emptyGoods(), made: {}, prices: {}, hold: {}, points: 0, learned: {}, orders: [], trust: 30,
    people: [],
    visitors: [], guest: 1, name: 50, served: 0, missed: 0, gift: 0, today: {}, yesterday: null, glut: {}, seen: {}, boats: [], taught: {}, shown: {}, guide: guided ? { step: 0 } : null,
  }, 'home', FIRST));
  // One family lives here already, like any other, and one of them is the builder.
  moveIn(s, s.buildings.find((b) => b.type === 'hut'), 25, 25);
  s.people[1].job = s.buildings.find((b) => b.type === 'yard').id;
  // The first thing the guide builds is the well, so the builder waits close to it.
  if (guided) Object.assign(s.people[1], { x: 25, y: 27 });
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
/** What lies on the counters of all shops. */
export const shown = (s) => allShops(s).reduce((n, b) => n + sum(b.store), 0);
export const ready = (s, type) => s.buildings.filter((b) => b.type === type && b.built >= 1);
export const roomIn = (s, b) => Math.round(step(b).room * (knows(s, 'shelves') ? 1.25 : 1) * studied(s, 'Village'));
export const room = (s) => ready(s, 'barn').reduce((n, b) => n + roomIn(s, b), 0);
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
export const farmersOf = (s, b) => s.people.filter((p) => p.job === b.id && !p.lead);
/** People from families who have no work yet. */
export const unhired = (s) => s.people.filter((p) => !hired(p) && !p.job && !p.trek && !p.haul);
/** The carts of the village stand at the oldest barn. */
export const cartsOf = (s) => ready(s, 'barn')[0];
export const familyOf = (s, b) => s.people.filter((p) => p.home === b.id);
export const nameOf = (s, b) => (b.type === 'farm' ? b.title ?? 'Farm' : b.family ? `The ${b.family} family` : BUILDINGS[b.type].name);
const SHAPES = {};
/** Size of a building and where its door is. face: where the door looks, 0 front, 1 left, 2 back, 3 right. From the side everything is 3 by 3. */
export function shapeOf(type, face = 0) {
  const { w, h, door } = BUILDINGS[type];
  return (SHAPES[type] ??= [{ w, h, door: [door, h] }, { w: 3, h: 3, door: [-1, 2] }, { w, h, door: [w - 1 - door, -1] }, { w: 3, h: 3, door: [3, 2] }])[face];
}
export const sizeOf = (b) => shapeOf(b.type, b.face);
export const buildingAt = (s, x, y) => s.buildings.find((b) => { const { w, h } = sizeOf(b); return x >= b.x && y >= b.y && x < b.x + w && y < b.y + h; });
export const doorOf = (b) => { if (b.gate) return b.gate; const [dx, dy] = sizeOf(b).door; return [b.x + dx, b.y + dy]; };
/** Where one of several people waits: side by side in front of the door. */
export const besideDoor = (b, n) => { const [x, y] = doorOf(b); return b.face % 2 ? [x, y + n - 1] : [x + n - 1, y]; };
export const wellNear = (s, x, y) => ready(s, 'well').some((b) => Math.hypot(b.x - x, b.y - y) <= WELL_NEAR);
export const plotAt = (s, x, y) => s.plots.find((p) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h);
export const spotAt = (s, x, y) => { const p = plotAt(s, x, y); return p ? p.cells[(y - p.y) * p.w + x - p.x] : null; };
export const builders = (s) => { const at = ready(s, 'yard').map((b) => b.id); return s.people.filter((p) => at.includes(p.job)); };
export const busy = (s) => builders(s).filter((p) => p.task && ['build', 'chop'].includes(p.task.type)).length;
/** Crops of another land open once someone has explored it. */
export const open = (s, id) => (!CROPS[id]?.land || CROPS[id].land === 'home' || !!s.seen[CROPS[id].land] || s.villages.some((v) => v.place === CROPS[id].land)) && (CROPS[id]?.stage ?? BUILDINGS[id]?.stage ?? PATHS[id]?.stage ?? DECOR[id]?.stage ?? 0) <= s.stage;
export const flat = (kind) => !kind || FLAT.includes(kind);
export const yieldOf = (s, crop) => CROPS[crop].yields * SEEDS[s.seeds[crop]].more * (knows(s, 'harvest') ? 1.2 : 1) * studied(s, 'Fields') * ((crop === 'grape' && is(s, 'wine')) || (crop === 'mushroom' && is(s, 'forest')) ? 1.25 : 1);
/** How much of a harvest a plant of this quality gives. Poor soil and thirst lower the quality, so they cost harvest as well. */
export const bounty = (q) => (q >= 70 ? 1 + (Math.min(100, q) - 70) / 200 : Math.max(0.35, 1 - (70 - q) / 80));
/** Plants on tired soil grow more slowly. */
export const POOR = 40, TIRED = 65;
// Bare soil below the first number is exhausted. Until a rest or beans bring it back to the second, nothing but beans can be sown.
export const SPENT = 20, FIT = 40;
export const spent = (c) => !c.crop && !c.plan && (!!c.spent || c.soil < SPENT);
/** Whether you can sow this crop here. Seeds that only the foreman ordered give way to yours, as long as they are not in the ground. */
export const canSow = (c, crop) => !c.crop && (!c.plan || (!!c.led && c.plan !== crop)) && (!(c.spent || c.soil < SPENT) || CROPS[crop].soil > 0);
/** What beans give the soil when they are dug in instead of harvested. */
export const DUG = 40;
/** How long the foreman leaves a new plot to you, in hours. */
export const YOURS = 6;
/** Whether the soil of this tile lets a crop be sown. */
export const bears = (c, crop) => !spent(c) || CROPS[crop].soil > 0;
export const soilPace = (soil) => (soil < POOR ? 0.6 : soil < TIRED ? 0.85 : 1);
// ---------- water ----------
/** How much water a well has now. */
export const waterIn = (b) => b.water ?? step(b).hold;
export const holdOf = (s, b) => step(b).hold * (knows(s, 'springs') ? 1.25 : 1);
/** What runs into a well in a day: less in summer, half as much during a dry wind. */
export const refillOf = (s, b) => holdOf(s, b) * (seasonOf(s).id === 'summer' ? 0.8 : 1) * (during(s, 'dry') ? 0.5 : 1);
/** How far it is from a well to a farm: to the farmhouse or to the closest of its plots. */
export const wellToFarm = (s, b, farm) => { const { w, h } = sizeOf(b), x = b.x + w / 2, y = b.y + h / 2, off = (o) => Math.hypot(Math.max(o.x - x, 0, x - o.x - o.w), Math.max(o.y - y, 0, y - o.y - o.h)); return Math.min(off({ x: farm.x, y: farm.y, ...sizeOf(farm) }), ...s.plots.filter((p) => p.farm === farm.id).map(off)); };
/** The wells the farmers of a farm use, for all of its plots. */
export const wellsOf = (s, farm) => (farm ? ready(s, 'well').filter((b) => wellToFarm(s, b, farm) <= step(b).pump) : []);
/** The farms that fetch water from a well. */
export const farmsAt = (s, well) => farms(s).filter((b) => wellToFarm(s, well, b) <= step(well).pump);
/** Below this a well is not worth the walk. */
const SCOOP = 12;
/** What fields may take: the last tenth of a well is for homes. */
const forFields = (b) => waterIn(b) - step(b).hold * 0.1;
/** Whether any well of this farm has water right now. */
export const waterFor = (s, farm) => wellsOf(s, farm).some((b) => forFields(b) >= SCOOP);
function draw(b, n, who) { b.water = Math.max(0, waterIn(b) - n); (b.used ??= {})[who] = (b.used[who] ?? 0) + n; }
/** What one person in a home drinks and washes with in a day. */
const DRINK = 1;
/** Every hour water runs into the wells, and homes take theirs first. */
function wellsFill(s) {
  const wells = ready(s, 'well');
  for (const b of wells) b.water = Math.min(holdOf(s, b), waterIn(b) + refillOf(s, b) / 24);
  for (const h of homes(s)) if (h.family) {
    const n = (familyOf(s, h).length * DRINK) / 24, from = wells.filter((b) => Math.hypot(b.x - h.x, b.y - h.y) <= WELL_NEAR && waterIn(b) >= n).sort((a, b) => waterIn(b) - waterIn(a))[0];
    if (from) draw(from, n, 'homes');
    h.thirst = from ? Math.max(0, (h.thirst ?? 0) - 2) : (h.thirst ?? 0) + 1;
    if (!h.thirst) delete h.thirst;
  }
  // An empty well counts as empty until it has filled up a little.
  for (const b of wells) if (waterIn(b) < step(b).hold * 0.05) b.empty = true; else if (waterIn(b) > step(b).hold * 0.25) delete b.empty;
}
/** Hours without any water until a plant dies. */
export const WITHER = 24;
/** What is wrong with a plot: thirsty plants or worn soil, or null. */
export function troubleOf(p) {
  const grow = p.cells.filter((c) => c.crop && !c.ripe), dry = grow.filter((c) => c.water < DRY / 2).length;
  if (dry && dry * 3 >= grow.length) return 'dry';
  // Where beans grow already, help is on the way.
  if (p.cells.filter((c) => CROPS[c.crop ?? c.plan]?.soil > 0).length * 2 >= p.cells.length) return null;
  return soilOf(p) < POOR || p.cells.filter(spent).length * 3 >= p.cells.length ? 'poor' : null;
}
export const soilOf = (p) => p.cells.reduce((n, c) => n + c.soil, 0) / p.cells.length;
export const waterOf = (p) => p.cells.reduce((n, c) => n + c.water, 0) / p.cells.length;
/** The share of a full harvest these plots will bring the way they are now. */
export const hopeOf = (plots) => { const cells = plots.flatMap((p) => p.cells); return cells.length ? cells.reduce((n, c) => n + bounty(c.crop ? c.q : c.soil), 0) / cells.length : 1; };

/** Whether a crop takes here at all. */
const nearWater = (x, y) => Math.abs(x - riverAt(y)) <= RIVER_NEAR || (x > riverAt(y) && Math.abs(y - armAt(x)) <= RIVER_NEAR) || Math.hypot((x - LAKE.x) / (LAKE.rx + RIVER_NEAR), (y - LAKE.y) / (LAKE.ry + RIVER_NEAR)) < 1;
export const takes = (crop, x, y) => { const c = CROPS[crop]; return c.land === 'hills' ? onHill(x, y) : c.land ? regionAt(x, y) === c.land : !c.river || nearWater(x, y); };
/** Middle of a farm and how far its people go to work. */
export const reachOf = (b) => ({ x: b.x + sizeOf(b).w / 2, y: b.y + sizeOf(b).h / 2 + 0.5, r: step(b).reach });
export const tilesOf = (s, b) => s.plots.filter((p) => p.farm === b.id).reduce((n, p) => n + p.w * p.h, 0);

let changes = 0;
/** Counts up whenever the ground or something on it changes, so the screen knows when to paint again. */
export const changed = () => changes;
export const touch = () => { changes++; forget(); };
/** Where nobody can walk on the farmers market: the hall and the stalls. The rest is an open square. */
export function standsAt(b) {
  const out = [], box = (x, y, w, h) => { for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) out.push([b.x + x + dx, b.y + y + dy]); };
  box(...HALL);
  if (b.level) for (const o of STALLS) box(o.x, o.y, 3, 1);
  return out;
}
const navs = new WeakMap();
// Nobody walks out of the smaller villages, so ways are only looked for in here: left, top, right, bottom.
const BOX = { delta: [44, 74, 99, H - 1], hills: [94, 0, W - 1, 66], forest: [97, 80, W - 1, H - 1] };
/** Every place in the fence of a plot where a gate could be: the tile inside and the way out. */
export function edgesOf(p) {
  const list = [];
  for (let x = p.x; x < p.x + p.w; x++) list.push([x, p.y, 0, -1], [x, p.y + p.h - 1, 0, 1]);
  for (let y = p.y; y < p.y + p.h; y++) list.push([p.x, y, -1, 0], [p.x + p.w - 1, y, 1, 0]);
  return list;
}
// A chosen gate is kept by its side and how far along it is, so it moves with the plot and survives a new size.
const gateAt = (p, { dx, dy, at }) => (dx ? [dx < 0 ? p.x : p.x + p.w - 1, p.y + Math.min(at, p.h - 1), dx, dy] : [p.x + Math.min(at, p.w - 1), dy < 0 ? p.y : p.y + p.h - 1, dx, dy]);
/** Whether the gate is where the player wanted it. */
export const gateFree = (s, p) => { const now = ways(s).gate.get(p.id), [x, y, dx, dy] = gateAt(p, p.gate); return !!now && now.x === x && now.y === y && now.dx === dx && now.dy === dy; };
/** Whether people could use a gate here. */
export function gateFits(s, p, [x, y, dx, dy]) {
  const nav = ways(s), out = cell(x + dx, y + dy), farm = farmOf(s, p);
  if (out < 0 || s.ground[out] === WATER || nav.walls.has(out) || nav.area.has(out)) return no('Something stands in front of it');
  if (farm && regions(s, nav)[out] !== regions(s, nav)[cell(...doorOf(farm))]) return no('Nobody can get there');
  return yes;
}
/** Puts the gate of a plot here. Without a place the village looks for the best one again. */
export function setGate(s, p, edge = null) {
  if (edge) {
    const can = gateFits(s, p, edge), [x, y, dx, dy] = edge;
    if (!can.ok) return can;
    p.gate = { dx, dy, at: dx ? y - p.y : x - p.x };
  } else delete p.gate;
  touch(); regroup(s);
  return yes;
}
/** What stands in the way: walls, fenced plots and their gates. */
export function ways(s) {
  let nav = navs.get(s);
  if (nav?.at === changes) return nav;
  nav = { at: changes, box: BOX[s.place], walls: new Set(), inside: new Set(), area: new Map(), gates: new Set(), gate: new Map() };
  navs.set(s, nav);
  for (const [i, kind] of Object.entries(s.plants)) if (!flat(kind) && !DECOR[kind]?.over) { nav.walls.add(+i); if (MARKS[kind]) { nav.walls.add(+i - 1); nav.walls.add(+i + 1); } }
  if (s.party && s.place === 'home') for (const [x, y] of stands(s.party)) nav.walls.add(cell(x, y));
  // People walk over the deck of the finished great bridge.
  // A farm is an open shed: people walk through it, so it never stands between them and a plot.
  for (const b of s.buildings) if (b.type === 'farmersmarket') { for (const [x, y] of standsAt(b)) nav.walls.add(cell(x, y)); } else { const { w, h } = sizeOf(b), tiles = BUILDINGS[b.type].fields && b.built >= 1 ? nav.inside : nav.walls; for (let y = 0; y < h; y++) if (b.type !== 'greatbridge' || b.built < 1 || y !== 1) for (let x = 0; x < w; x++) tiles.add(cell(b.x + x, b.y + y)); }
  for (const p of s.plots) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) nav.area.set(cell(p.x + x, p.y + y), p.id);
  // Every plot gets one gate, where the walk from the farm and on to a barn is shortest.
  const barns = ready(s, 'barn').map(doorOf);
  for (const p of s.plots) {
    const farm = farmOf(s, p), [hx, hy] = farm ? doorOf(farm) : [p.x, p.y], walk = stepsFrom(s, nav, [hx, hy]), back = barns.map((at) => stepsFrom(s, nav, at));
    let best = null;
    const look = (x, y, dx, dy) => {
      const out = cell(x + dx, y + dy);
      if (nav.walls.has(cell(x, y)) || out < 0 || s.ground[out] === WATER || nav.walls.has(out) || nav.area.has(out)) return;
      const far = (walk[out] < 0 ? 9999 : walk[out] + Math.min(...back.map((o) => (o[out] < 0 ? 999 : o[out])), 999)) + Math.hypot(x + dx - hx, y + dy - hy) / 100 + (dx ? 0.5 : 0);
      if (!best || far < best.far) best = { x, y, dx, dy, far, out };
    };
    // The place the player chose, as long as it is free.
    if (p.gate) look(...gateAt(p, p.gate));
    if (!best) for (const edge of edgesOf(p)) look(...edge);
    if (best) { const i = cell(best.x, best.y); nav.gate.set(p.id, best); nav.gates.add(`${i}>${best.out}`); nav.gates.add(`${best.out}>${i}`); }
  }
  return nav;
}

/** Buildings that carts come to. A street between their door and a barn lets every cart carry twice as much, a trail half more. */
export const carted = (type) => type !== 'lodge' && (BUILDINGS[type].fields || !!BUILDINGS[type].shop || type === 'dock' || type === 'tradepost' || !!makesOf({ type }) || !!BUILDINGS[type].output);
const beside = (i) => [i, i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W].filter((k) => k >= 0 && k < W * H);
/** Every street tile that hangs together with the paved square in front of a barn's door. more: tiles that count already, for a preview. paths: trails count as well. */
export function streets(s, more = null, paths = false) {
  const nav = ways(s), key = paths ? 'paths' : 'streets';
  if (!more && nav[key]) return nav[key];
  const is = (i) => isStreet(s.ground[i]) || s.ground[i] === BRIDGE || (paths && s.ground[i] === TRAIL) || more?.has(i), net = new Set(ready(s, 'barn').map((b) => cell(...doorOf(b))).filter(is)), todo = [...net];
  while (todo.length) for (const k of beside(todo.pop())) if (!net.has(k) && is(k)) { net.add(k); todo.push(k); }
  if (!more) nav[key] = net;
  return net;
}
/** Whether a street leads from this door to a barn. The square in front of the door has to be paved as well. */
export const onStreet = (s, [x, y], net = streets(s)) => net.has(cell(x, y));
/** Whether this square lies beside such a street, for carts that are about to turn into it and for doors that are one square short. */
export const byStreet = (s, [x, y], net = streets(s, null, true)) => beside(cell(x, y)).some((i) => net.has(i));
/** How much more a cart carries to this door: twice as much by street, half more if part of the way or all of it is a trail. */
export const loadAt = (s, at) => (onStreet(s, at) ? 2 : onStreet(s, at, streets(s, null, true)) ? 1.5 : 1);
export const linkOf = (s, b) => (carted(b.type) ? loadAt(s, doorOf(b)) : 1);
export const linked = (s, b) => linkOf(s, b) === 2;
/** Before version 20 a street only had to pass beside a door. Whatever was linked that way gets its missing square, so that nothing is lost. */
function paveDoors(s) {
  const barns = ready(s, 'barn'), out = [];
  for (const [kind, is] of [[ROAD, (i) => s.ground[i] === ROAD || s.ground[i] === BRIDGE], [TRAIL, (i) => paved(s.ground[i])]]) {
    const net = new Set(barns.flatMap((b) => beside(cell(...doorOf(b)))).filter(is)), todo = [...net];
    while (todo.length) for (const k of beside(todo.pop())) if (!net.has(k) && is(k)) { net.add(k); todo.push(k); }
    for (const b of s.buildings) if (b.type === 'barn' || carted(b.type)) { const i = cell(...doorOf(b)); if (beside(i).some((k) => net.has(k))) out.push([i, kind]); }
  }
  // Streets come first in the list, so a door that had both gets the better one.
  for (const [i, kind] of out) if (s.ground[i] === GRASS || (kind === ROAD && s.ground[i] === TRAIL)) { s.ground[i] = kind; delete s.plants[i]; }
  touch();
}
/** So many steps on one tile within a few days make a trail. */
export const WORN = 60;
function wear(s) {
  let n = 0;
  for (const [i, steps] of Object.entries(s.worn ?? {})) if (steps >= WORN) { delete s.worn[i]; if (s.ground[i] === GRASS && !s.plants[i]) { s.ground[i] = TRAIL; n++; } }
  if (n) touch();
}
const fade = (s) => { for (const i of Object.keys(s.worn ?? {})) if ((s.worn[i] = Math.floor(s.worn[i] * 0.6)) < 2) delete s.worn[i]; };

/** Which tiles are open ground, as a list of 0 and 1. own: a plot that counts as open. */
function openGround(s, nav, own) {
  const [x0, y0, x1, y1] = nav.box ?? [0, 0, W - 1, H - 1], open = new Uint8Array(W * H);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (s.ground[i] !== WATER) open[i] = 1; }
  for (const i of nav.walls) open[i] = 0;
  for (const [i, id] of nav.area) if (id !== own?.id) open[i] = 0;
  return open;
}
const trail = new Int32Array(W * H);
/** Which open ground hangs together: every tile gets the number of the first spot that leads there, or -1. */
function parts(open, spots) {
  const part = new Int16Array(W * H).fill(-1);
  spots.forEach(({ i: from }, n) => {
    if (part[from] >= 0 || !open[from]) return;
    let left = 1;
    trail[0] = from; part[from] = n;
    while (left) {
      const i = trail[--left], x = i % W;
      if (x < W - 1 && open[i + 1] && part[i + 1] < 0) { part[i + 1] = n; trail[left++] = i + 1; }
      if (x && open[i - 1] && part[i - 1] < 0) { part[i - 1] = n; trail[left++] = i - 1; }
      if (i + W < W * H && open[i + W] && part[i + W] < 0) { part[i + W] = n; trail[left++] = i + W; }
      if (i >= W && open[i - W] && part[i - W] < 0) { part[i - W] = n; trail[left++] = i - W; }
    }
  });
  return part;
}
/** How many steps it takes from here to every open tile, or -1. shut: a box that counts as closed. */
function stepsFrom(s, nav, from, shut = null) {
  const key = cell(...from), kept = (nav.steps ??= new Map());
  if (!shut && kept.has(key)) return kept.get(key);
  const open = shut ? openGround(s, nav) : (nav.open ??= openGround(s, nav)), steps = new Int16Array(W * H).fill(-1);
  if (shut) for (let y = shut.y; y < shut.y + shut.h; y++) for (let x = shut.x; x < shut.x + shut.w; x++) if (cell(x, y) >= 0) open[cell(x, y)] = 0;
  if (key >= 0) { trail[0] = key; steps[key] = 0; }
  for (let at = 0, end = key >= 0 ? 1 : 0; at < end; at++) { const i = trail[at]; const x = i % W, n = steps[i] + 1; if (x && open[i - 1] && steps[i - 1] < 0) { steps[i - 1] = n; trail[end++] = i - 1; } if (x < W - 1 && open[i + 1] && steps[i + 1] < 0) { steps[i + 1] = n; trail[end++] = i + 1; } if (i >= W && open[i - W] && steps[i - W] < 0) { steps[i - W] = n; trail[end++] = i - W; } if (i + W < W * H && open[i + W] && steps[i + W] < 0) { steps[i + W] = n; trail[end++] = i + W; } }
  if (!shut) kept.set(key, steps);
  return steps;
}
/** So many steps more than the straight way are fine. */
export const DETOUR = 14;
const detour = (p, [hx, hy], steps) => {
  const outs = edgesOf(p).map(([x, y, dx, dy]) => [x + dx, y + dy]), ways = outs.map(([x, y]) => (cell(x, y) < 0 ? -1 : steps[cell(x, y)])).filter((n) => n >= 0);
  return ways.length ? Math.min(...ways) - Math.min(...outs.map(([x, y]) => Math.abs(x - hx) + Math.abs(y - hy))) : Infinity;
};
/** How many steps farmers walk around things on the way to this plot. */
export function wayRound(s, p) {
  const farm = farmOf(s, p), gate = ways(s).gate.get(p.id);
  if (!farm || !gate) return 0;
  const [hx, hy] = doorOf(farm), n = stepsFrom(s, ways(s), [hx, hy])[gate.out];
  return n < 0 ? 0 : n - Math.abs(gate.x - hx) - Math.abs(gate.y - hy);
}
/** The building or plot nobody could get to any more with something solid on this box, or null. own: the plot that is being moved. door: where people would enter a new building. */
export function cutsOff(s, { x, y, w, h }, own = null, door = null) {
  const nav = ways(s);
  const look = () => {
    const open = openGround(s, nav, own), spots = [...s.buildings.map((b) => ({ b, i: cell(...doorOf(b)) })), ...s.plots.filter((p) => p !== own && nav.gate.has(p.id)).map((p) => ({ p, i: nav.gate.get(p.id).out }))].filter(({ i }) => i >= 0 && open[i]);
    return { open, spots, before: parts(open, spots) };
  };
  const { open, spots, before } = own ? look() : (nav.look ??= look());
  const covered = (i) => i % W >= x && i % W < x + w && i >= y * W && i < (y + h) * W;
  const shut = spots.find(({ b, i }) => b && covered(i));
  if (shut) return shut;
  // A new building has to stand where people get to.
  if (door && spots.length) {
    const count = new Map();
    for (const { i } of spots) count.set(before[i], (count.get(before[i]) ?? 0) + 1);
    // With a tree in front of the door the tiles around it count: builders fell it first.
    const most = [...count].sort((p, q) => q[1] - p[1])[0][0], i = cell(...door);
    if (!(open[i] ? [i] : beside(i).filter((k) => !covered(k))).some((k) => before[k] === most)) return { lost: true };
  }
  // Once around the box: only what closes a gap between two free sides can cut anything off.
  const ring = [];
  for (let a = x - 1; a <= x + w; a++) ring.push([a, y - 1]);
  for (let b = y; b < y + h; b++) ring.push([x + w, b]);
  for (let a = x + w; a >= x - 1; a--) ring.push([a, y + h]);
  for (let b = y + h - 1; b >= y; b--) ring.push([x - 1, b]);
  const free = ring.map(([a, b]) => { const i = cell(a, b); return i >= 0 && open[i]; });
  if (free.filter((o, n) => o && !free[(n + 1) % free.length]).length < 2) return null;
  const closed = open.slice();
  for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (cell(a, b) >= 0) closed[cell(a, b)] = 0;
  return splits(spots, before, closed);
}
/** Doors that hung together before have to do so after. The side with the most of them stays the village, the rest is cut off. */
function splits(spots, before, closed) {
  const after = parts(closed, spots), groups = new Map();
  for (const spot of spots) {
    if (after[spot.i] < 0) continue;
    if (!groups.has(before[spot.i])) groups.set(before[spot.i], new Map());
    const sides = groups.get(before[spot.i]);
    if (!sides.has(after[spot.i])) sides.set(after[spot.i], []);
    sides.get(after[spot.i]).push(spot);
  }
  for (const sides of groups.values()) if (sides.size > 1) return [...sides.values()].sort((p, q) => p.length - q.length)[0][0];
  return null;
}
/** Of many tiles for something solid, those that together leave every door and gate within reach. */
function harmless(s, tiles) {
  const nav = ways(s), open = openGround(s, nav, null), spots = [...s.buildings.map((b) => cell(...doorOf(b))), ...s.plots.filter((p) => nav.gate.has(p.id)).map((p) => nav.gate.get(p.id).out)].filter((i) => i >= 0 && open[i]).map((i) => ({ i })), before = parts(open, spots), closed = open.slice(), out = [];
  const add = (list) => {
    const old = list.map(([x, y]) => closed[cell(x, y)]); for (const [x, y] of list) closed[cell(x, y)] = 0;
    if (!spots.some(({ i }) => !closed[i]) && !splits(spots, before, closed)) return out.push(...list);
    list.forEach(([x, y], n) => { closed[cell(x, y)] = old[n]; });
    if (list.length > 1) { const half = list.length >> 1; add(list.slice(0, half)); add(list.slice(half)); }
  };
  if (tiles.length) add(tiles);
  return out;
}
const blocks = (s, box, own, door) => { const cut = cutsOff(s, box, own, door); return cut && no(cut.lost ? 'Nobody can get there' : cut.b ? `That blocks the way to the ${BUILDINGS[cut.b.type].name.toLowerCase()}` : 'That blocks the way to a plot'); };

/** Why nobody from here can build or work there, or null. */
export function outside(s, x, y) {
  if (cell(x, y) < 0) return 'That is outside the valley';
  if (!seen(s, x, y)) return 'Nobody has explored this land yet';
  const place = placeAt(x, y), other = s.villages.find((v) => v.place === place);
  if (place === s.place) return atFeast(s, x, y) ? 'The festival is here. It is free again in a few hours' : null;
  if (!place) return 'Nobody can live here. This land stays wild';
  return other ? `This land belongs to ${other.title}` : `${LANDS[place].name}: start a village here first. Open Valley, then Villages`;
}

// ---------- plots ----------
/** How many tiles the farmers of a farm manage. A new farm counts as if someone worked there, so that its first plot can be drawn. */
export const mostTiles = (s, b) => Math.max(1, farmersOf(s, b).length) * tilesPer(b);
export const freeTiles = (s, b) => mostTiles(s, b) - tilesOf(s, b);
const FAR = 'Too far from this farm';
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
    if (isStreet(s.ground[i])) return no('A road is in the way');
    if (buildingAt(s, cx, cy)) return no('A building is in the way');
    if (TREES.includes(s.plants[i])) return no('A tree is in the way');
    if (!flat(s.plants[i]) || MARKS[s.plants[i - 1]] || MARKS[s.plants[i + 1]]) return no('Something is in the way');
  }
  const far = (b) => { const r = reachOf(b); return Math.max(...[[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, c]) => Math.hypot(a - r.x, c - r.y))); };
  const near = farms(s).filter((b) => (!farm || b.id === farm) && far(b) <= reachOf(b).r);
  if (!near.length) return no(farm ? FAR : 'Too far from every farm');
  // A farm takes only as many tiles as its farmers manage. What is there already can always be moved or made smaller.
  const more = w * h - (own ? own.w * own.h : 0), fits = near.filter((b) => (own?.farm === b.id ? more <= 0 || more <= freeTiles(s, b) : w * h <= freeTiles(s, b)));
  if (!fits.length) {
    const b = near.sort((a, c) => freeTiles(s, c) - freeTiles(s, a))[0], left = Math.max(0, freeTiles(s, b));
    return no(`${nameOf(s, b)} has room for ${left || 'no'} more tile${left === 1 ? '' : 's'}. ${farmersOf(s, b).length && farmersOf(s, b).length < placesOf(s, b) ? 'Hire another farmer or improve its tools' : 'Better tools or an upgrade help'}`);
  }
  near.splice(0, near.length, ...fits);
  // The closest farm takes it, so that farmers don't cross the land of another farm.
  near.sort((a, b) => far(a) - far(b));
  const shut = blocks(s, { x, y, w, h }, own);
  if (shut) return shut;
  // Farmers should not have to walk all the way around something, neither here nor to the other plots of the farm.
  const nav = ways(s), door = doorOf(near[0]), after = stepsFrom(s, nav, door, { x, y, w, h });
  if (detour({ x, y, w, h }, door, after) > DETOUR) return no('Too long a way round from the farm. Leave a gap');
  if (s.plots.some((p) => p !== own && p.farm === near[0].id && detour(p, door, after) > DETOUR && detour(p, door, stepsFrom(s, nav, door)) <= DETOUR)) return no('Farmers would have to walk far around it. Leave a gap');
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
  const p = { id: s.next++, x: box.x, y: box.y, w: box.w, h: box.h, farm: can.farm.id, ...(can.farm.again === undefined ? {} : { again: can.farm.again }), cells: Array.from({ length: box.w * box.h }, bare) };
  s.plots.push(p);
  if (foremanOf(s, p.farm)) p.wait = s.hour + YOURS;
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
/** The farms whose circle holds this plot, the closest first, and why one can't take it. */
export function farmsFor(s, p) {
  const mid = (b) => Math.hypot(reachOf(b).x - p.x - p.w / 2, reachOf(b).y - p.y - p.h / 2);
  return farms(s).map((b) => ({ b, why: b.id === p.farm ? null : plotFits(s, p, { own: p, farm: b.id }).why ?? null })).filter(({ why }) => why !== FAR).sort((a, b) => mid(a.b) - mid(b.b));
}
export function giveTo(s, p, b) { drop(s, p); p.farm = b.id; touch(); }

/** Order a crop on these tiles of any plots. Seeds are paid at once. own: what you sowed here last, for the foreman. */
export function sow(s, crop, tiles, foreman = false) {
  if (!open(s, crop)) return { n: 0, coins: 0 };
  let n = 0;
  for (const [x, y] of tiles) {
    const c = spotAt(s, x, y);
    if (s.coins + (c?.led && c.plan ? CROPS[c.plan].seed : 0) < CROPS[crop].seed) break;
    if (!c || !takes(crop, x, y) || !(foreman ? !c.crop && !c.plan && bears(c, crop) : canSow(c, crop))) continue;
    refund(s, c);
    book(s, 'Fields and seeds', -CROPS[crop].seed);
    c.plan = crop; delete c.cure;
    if (foreman) c.led = true; else { c.own = crop; delete c.led; }
    n++;
  }
  return { n, coins: n * CROPS[crop].seed };
}
export const plotTiles = (p) => p.cells.map((_, i) => [p.x + (i % p.w), p.y + Math.floor(i / p.w)]);

// ---------- building ----------
/** Rows of paving in front. Only buildings that look to the front have some. */
const pavesOf = (what, face) => (face ? 0 : BUILDINGS[what].paves ?? 0);
/** Trees that have to go before this can be built here: on the site itself, in front of the door and on the square. */
export function treesOn(s, what, x, y, face = 0) {
  const { w, h, door } = shapeOf(what, face), out = [];
  const look = (a, b) => { const i = cell(a, b); if (i >= 0 && TREES.includes(s.plants[i]) && !out.includes(i)) out.push(i); };
  for (let b = y; b < y + h + pavesOf(what, face); b++) for (let a = x; a < x + w; a++) look(a, b);
  if (!BUILDINGS[what].show && what !== 'dock') look(x + door[0], y + door[1]);
  return out;
}
/** Whether something fits here. what: a path, a building or a decoration. trees: whether trees may stand there, which builders then fell first. face: where the door looks. */
export function fits(s, what, x, y, { trees = true, face = 0 } = {}) {
  if (what === 'greatbridge') return bridgeFits(s, x, y);
  const { w, h, door } = BUILDINGS[what] ? shapeOf(what, face) : { w: 1, h: 1 };
  const felled = new Set(trees && BUILDINGS[what] ? treesOn(s, what, x, y, face) : []);
  if ([...felled].some((i) => s.stay[i])) return no('You wanted to keep a tree here');
  let wet = 0;
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
    const i = cell(x + dx, y + dy);
    if (what === 'dock' && s.ground[i] === WATER) { wet++; continue; }
    const out = outside(s, x + dx, y + dy);
    if (out) return no(out);
    if (s.ground[i] === WATER || s.ground[i] === BRIDGE) return no('That is the river');
    if (buildingAt(s, x + dx, y + dy)) return no('Something stands there');
    if (plotAt(s, x + dx, y + dy)) return no('A plot is there');
    if (TREES.includes(s.plants[i]) && !felled.has(i)) return no('A tree is in the way');
    // The market takes the place of bushes and rocks as well.
    if ((!flat(s.plants[i]) && !felled.has(i) && !(PATHS[what] && DECOR[s.plants[i]]?.over) && !(what === 'farmersmarket' && ['bush', 'berry', 'rock'].includes(s.plants[i]))) || MARKS[s.plants[i - 1]] || MARKS[s.plants[i + 1]]) return no('Something stands there');
    if (PATHS[what] ? s.ground[i] === LAID[what] || (what === 'trail' && isStreet(s.ground[i])) : what === 'farmersmarket' || DECOR[what]?.over ? false : BUILDINGS[what] ? isStreet(s.ground[i]) : paved(s.ground[i])) return no(PATHS[what] ? 'There is a road already' : 'A road runs there');
  }
  if (BUILDINGS[what]?.river && !nearWater(x + w / 2, y + h / 2)) return no('Only near the river');
  if (what === 'dock') return wet < 2 || wet > 7 ? no('Has to stand at the shore, half in the water') : gangway(s, x, y) ? yes : no('Needs free ground beside it');
  if (BUILDINGS[what] && !BUILDINGS[what].show) {
    const front = cell(x + door[0], y + door[1]);
    const shut = (i) => i < 0 || s.ground[i] === WATER || (ways(s).walls.has(i) && !felled.has(i)) || ways(s).area.has(i);
    if (shut(front)) return no('The door needs free ground in front');
    for (let dy = 0; dy < pavesOf(what, face); dy++) for (let dx = 0; dx < w; dx++) if (shut(cell(x + dx, y + h + dy))) return no('The square in front needs two free rows');
  }
  // Nothing may shut in a door, or people could never get there again.
  return (!PATHS[what] && !(DECOR[what] && (flat(what) || DECOR[what].over)) && blocks(s, MARKS[what] ? { x: x - 1, y, w: 3, h: 1 } : { x, y, w, h }, null, BUILDINGS[what] && !BUILDINGS[what].show && what !== 'dock' ? [x + door[0], y + door[1]] : null)) || yes;
}
/** Where people step on a landing stage: free ground beside it, in front if there is any. */
export function gangway(s, x, y) {
  const { w, h } = BUILDINGS.dock, nav = ways(s), ring = [];
  for (let b = y - 1; b <= y + h; b++) for (let a = x - 1; a <= x + w; a++) if ((a < x || a >= x + w) !== (b < y || b >= y + h)) ring.push([a, b]);
  return ring.filter(([a, b]) => { const i = cell(a, b); return i >= 0 && ![WATER, BRIDGE].includes(s.ground[i]) && !nav.walls.has(i) && !nav.area.has(i) && placeAt(a, b) === s.place; }).sort((p, q) => Math.hypot(p[0] - x - 2, (p[1] - y - h) * 1.5) - Math.hypot(q[0] - x - 2, (q[1] - y - h) * 1.5))[0] ?? null;
}
/** What every further farm shop costs, times the number there are. */
const SHOP_MORE = 400;
/** What something costs right now. Homes get dearer the more there are. */
export const costOf = (s, what) => { const o = BUILDINGS[what] ?? DECOR[what] ?? PATHS[what]; if (what === 'yard') return { ...o, coins: o.coins * Math.max(1, s.buildings.filter((b) => b.type === 'yard').length) }; if (what === 'shop') { const n = all(s, (v) => v.buildings.filter(isShop).length); return n ? { ...o, coins: SHOP_MORE * n } : o; } return o.tier === 1 ? { ...o, coins: o.coins + HOME_MORE * homes(s).length } : o; };
export function buyIn(s, good) {
  const o = IMPORTS[good];
  if (s.place !== 'home') return no(`Merchants only come to ${capital(s).title}`);
  if (s.stage < (o.stage ?? 0)) return no(`Merchants bring ${GOODS[good].name.toLowerCase()} to a ${STAGES[o.stage].name.toLowerCase()}`);
  if (s.coins < o.coins) return no('Not enough coins');
  book(s, 'Bought in', -o.coins); s[good] += o.n;
  return { ok: true, ...o };
}
/** Clears the ground for a building and lays what belongs to it. */
function groundFor(s, what, x, y, face) {
  const { w, h } = shapeOf(what, face);
  for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) { const k = cell(x + dx, y + dy); if (!TREES.includes(s.plants[k])) delete s.plants[k]; if (s.ground[k] === TRAIL) s.ground[k] = GRASS; }
  for (let dy = 0; dy < pavesOf(what, face); dy++) for (let dx = 0; dx < w; dx++) { const k = cell(x + dx, y + h + dy); s.ground[k] = ROAD; if (!TREES.includes(s.plants[k])) delete s.plants[k]; }
  // From now on these trees belong to the site, so nobody else fells them.
  for (const k of treesOn(s, what, x, y, face)) { markTree(s, k, false); for (const p of s.people) if (p.task?.type === 'fell' && cell(p.task.x, p.task.y) === k) { p.task = null; p.way = []; } }
}
/** The task about jars came later before version 18. */
const GOAL_JARS = 24;
// Where the task about the character stands now, and where it stood before.
const GOAL_HAMLET = 17, GOAL_CHARACTER = 35;
/** The task about pickles stood here before version 19, now it follows the one about trading. */
const GOAL_PICKLES = 25, GOAL_TRADE = 37;
/** Whether jars can be made anywhere in the valley. */
export const hasPottery = (s) => s.villages.some((v) => v.buildings.some((b) => ['pottery', 'brickworks'].includes(b.type) && b.built >= 1));
/** Whether someone can buy goods in other villages. Salt comes from there. */
export const hasTrader = (s) => capital(s).buildings.some((b) => b.type === 'tradepost' && b.built >= 1);
export function place(s, what, x, y, face = 0) {
  const b = BUILDINGS[what], d = DECOR[what];
  const need = costOf(s, what);
  if (!open(s, what)) return no(`Opens as a ${STAGES[need.stage].name.toLowerCase()}`);
  if (!('coins' in need)) return no(b?.home ? 'Improve a hut instead' : `Improve a ${Object.values(BUILDINGS).find((o) => o.next === what).name.toLowerCase()} instead`);
  if (what === 'farmersmarket') return openMarket(s, x, y);
  if (what === 'shop' && s.place !== 'home' && !shopOf(s).id) return no(`${capital(s).title} needs a farm shop first`);
  if (what === 'shop' && s.buildings.filter(isShop).length >= mostShops(s)) return no(s.place !== 'home' ? 'One farm shop is enough for this village' : s.stage < 3 ? `${s.stage < 2 ? 'A second' : 'A third'} farm shop comes as a ${STAGES[s.stage < 2 ? 2 : 3].name.toLowerCase()}` : 'Three farm shops are enough for this village');
  if (what === 'tradepost' && s.place !== 'home') return no(`The road to other villages starts in ${capital(s).title}`);
  if (b?.char && s.character !== b.char) return no(`Only in a ${CHARACTERS[b.char].name.toLowerCase()}`);
  if (b?.jars && !hasPottery(s)) return no('Build a pottery first. It makes the jars for this');
  if (b?.salt && !hasTrader(s)) return no('Build a merchant house first. Its trader buys the salt for this');
  if (b?.one && s.buildings.some((o) => o.type === what)) return no('One is enough for a village');
  if (b?.project && s.villages.some((v) => v.buildings.some((o) => o.type === what))) return no('There is one in the valley already');
  const can = fits(s, what, x, y, { face });
  if (!can.ok) return can;
  if (s.coins < need.coins) return no('Not enough coins');
  if (s.wood < (need.wood ?? 0)) return no(`Needs ${need.wood} wood. Mark trees with Clear, or hire a woodcutter`);
  if (s.planks < (need.planks ?? 0)) return no(`Needs ${need.planks} planks from a sawmill`);
  if (s.goods.glass.n < (need.glass ?? 0)) return no(`Needs ${need.glass} glass. A trader buys it in the salt village`);
  book(s, 'Building', -need.coins); s.wood -= need.wood ?? 0; s.planks -= need.planks ?? 0; s.goods.glass.n -= need.glass ?? 0;
  const i = cell(x, y);
  if (b) {
    s.buildings.push({ id: s.next++, type: what, x, y, ...(face ? { face } : {}), built: 0, level: 0, order: s.order++, ...(what === 'farm' ? { title: farmName(s) } : {}), ...(what === 'shop' ? { asks: { ...s.asks }, off: { ...shopOf(s).off }, most: { ...shopOf(s).most } } : {}), ...(what === 'shop' || (b.output && what !== 'barn') ? { store: {} } : {}), ...(what === 'tradepost' ? { store: {}, landed: {} } : {}), ...(what === 'dock' ? { store: {}, landed: {}, gate: gangway(s, x, y) } : {}), ...(b.project ? { part: 0, given: {} } : {}), ...(what === 'greatbridge' ? { gate: [x - 1, y + 1] } : {}) });
    // The counter of the shop stands on cobbles.
    if (what === 'shop') for (let dx = 0; dx < b.w; dx++) s.ground[cell(x + dx, y + 2)] = ROAD;
    groundFor(s, what, x, y, face);
  } else if (d) { s.plants[i] = what; if (TREES.includes(what)) s.young[i] = s.hour; } else { s.ground[i] = LAID[what]; if (!DECOR[s.plants[i]]?.over) delete s.plants[i]; }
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
export const plantGrove = (s, tiles) => plantMany(s, grove(s, tiles), GROVE_COST);
/** Plants the same thing on many tiles at once, wherever it fits. */
export const plantArea = (s, what, tiles) => (open(s, what) ? plantMany(s, tiles.filter(([x, y]) => fits(s, what, x, y).ok).map(([x, y]) => [x, y, what]), DECOR[what].coins) : { n: 0, coins: 0 });
function plantMany(s, list, price) {
  const able = list.slice(0, Math.floor(s.coins / price)), done = able.length && flat(able[0][2]) ? able : harmless(s, able), n = done.length;
  for (const [x, y, kind] of done) { s.plants[cell(x, y)] = kind; if (TREES.includes(kind)) s.young[cell(x, y)] = s.hour; }
  if (n) { book(s, 'Building', -n * price); touch(); regroup(s); }
  return { n, coins: n * price };
}
/** How grown a tree is, from 0 to 1. */
export const grown = (s, i) => (s.young[i] === undefined ? 1 : Math.min(1, (s.hour - s.young[i]) / GROWN));

// After changes on the map: whoever stands in something steps aside, whoever is on the way thinks again.
export function regroup(s) {
  const { walls } = ways(s);
  for (const p of [...s.people, ...s.visitors.filter((v) => (v.village ?? capital(s).id) === s.id)]) {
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
/** Marks a tree to be felled, or takes the mark away again. */
export function markTree(s, i, on = !s.chop[i]) { const out = outside(s, i % W, Math.floor(i / W)); if (out) return no(out); if (on) s.chop[i] ??= s.order++; else { delete s.chop[i]; for (const p of s.people) if (p.task?.type === 'chop' && cell(p.task.x, p.task.y) === +i) { p.task = null; p.way = []; } } return { ok: true, marked: on }; }
/** Buildings could be turned once. Turns one back to the front, on the closest free spot. Costs nothing. */
export function toFront(s, b) {
  const at = s.buildings.indexOf(b), from = doorOf(b), was = sizeOf(b), mx = b.x + was.w / 2, my = b.y + was.h / 2, { w, h } = shapeOf(b.type);
  // Without the building itself, so that it is not in its own way.
  s.buildings.splice(at, 1); touch();
  let best = null;
  for (let y = b.y - 6; y <= b.y + 6; y++) for (let x = b.x - 7; x <= b.x + 7; x++) {
    const far = Math.hypot(x + w / 2 - mx, y + h / 2 - my);
    if ((!best || far < best.far) && fits(s, b.type, x, y, { trees: b.built < 1 }).ok) best = { x, y, far };
  }
  s.buildings.splice(at, 0, b); touch();
  if (!best) return no(`No room to turn it. It needs ${w} by ${h} free tiles, and free ground at the door`);
  Object.assign(b, { x: best.x, y: best.y }); delete b.face;
  groundFor(s, b.type, b.x, b.y);
  touch(); regroup(s);
  newDoor(s, b, from);
  return { ok: true };
}
/** Whoever was at the old door, or on the way to it, uses the new one. */
function newDoor(s, b, from) {
  const [x, y] = doorOf(b), old = (a, c) => Math.hypot(a - from[0], c - from[1]) < 0.6;
  for (const p of s.people) {
    const goal = p.way.at(-1);
    if (p.task && old(p.task.x, p.task.y)) { p.task.x = x; p.task.y = y; }
    if (goal ? old(...goal) : old(p.x, p.y)) { if (goal) { p.way = []; reach(s, p, x, y); } else { p.x = x; p.y = y; } }
  }
}
/** The shop that can grow into the farmers market: one of the highest level. */
export const marketFrom = (s) => s.buildings.find((b) => b.type === 'shop' && b.built >= 1 && !b.work && b.level >= works('shop').steps.length - 1);
/** Whether the farmers market can be opened here, as far as shop and money go. */
export function canMarket(s) {
  const need = BUILDINGS.farmersmarket, there = s.villages.find((v) => v.buildings.some((b) => b.type === 'farmersmarket'));
  if (there) return no(`The farmers market is in ${there.title}`);
  if (s.stage < need.stage) return no(`Opens as a ${STAGES[need.stage].name.toLowerCase()}`);
  if (!knows(s, 'shops2')) return no(`Learn “${KNOWLEDGE.shops2.name}” first`);
  if (!marketFrom(s)) return no('Needs a farm shop of the highest level');
  if (s.coins < need.coins) return no('Not enough coins');
  for (const k of ['planks', 'bricks']) if (s[k] < need[k]) return no(`Needs ${need[k]} ${k}`);
  return yes;
}
/** Runs something as if this building were not there, so that it is not in its own way. */
function without(s, b, run) { const at = s.buildings.indexOf(b); s.buildings.splice(at, 1); touch(); const out = run(); s.buildings.splice(at, 0, b); touch(); return out; }
export const marketFits = (s, x, y) => { const b = marketFrom(s); return b ? without(s, b, () => fits(s, 'farmersmarket', x, y)) : no('Needs a farm shop of the highest level'); };
/** Room for the market around its shop, with the hall close to where the shop stands now, or null. far: how many tiles away it may be, to suggest another place. */
export function marketSpot(s, far = 0) {
  const b = marketFrom(s);
  if (!b) return null;
  return without(s, b, () => {
    const spots = [];
    for (let y = b.y - 5 - far; y <= b.y + 5 + far; y++) for (let x = b.x - 12 - far; x <= b.x + 4 + far; x++) spots.push([x, y, Math.hypot(x + 4 - b.x, y - b.y)]);
    return spots.sort((p, q) => p[2] - q[2]).find(([x, y]) => fits(s, 'farmersmarket', x, y).ok)?.slice(0, 2) ?? null;
  });
}
/** A farm shop of the highest level moves to a square of its own. It goes on selling while the stalls are being built. */
function openMarket(s, x, y) {
  const can = canMarket(s), fit = can.ok ? marketFits(s, x, y) : can, b = marketFrom(s), need = BUILDINGS.farmersmarket;
  if (!fit.ok) return fit;
  const from = doorOf(b);
  book(s, 'Building', -need.coins); s.planks -= need.planks; s.bricks -= need.bricks;
  Object.assign(b, { type: 'farmersmarket', level: 0, x, y, work: 0.001, order: s.order++ });
  // The whole square is cleared and paved. Felled trees give their wood.
  for (let dy = 0; dy < need.h; dy++) for (let dx = 0; dx < need.w; dx++) { const i = cell(x + dx, y + dy); if (TREES.includes(s.plants[i])) s.wood += Math.floor(WOOD * grown(s, i)); delete s.plants[i]; delete s.young[i]; delete s.chop[i]; s.ground[i] = ROAD; }
  const front = cell(...doorOf(b)); if (!TREES.includes(s.plants[front])) delete s.plants[front]; else { s.wood += Math.floor(WOOD * grown(s, front)); delete s.plants[front]; delete s.young[front]; delete s.chop[front]; }
  touch(); regroup(s); newDoor(s, b, from); follow(s, b);
  for (const p of sellers(s, b)) p.counter = false;
  return { ok: true, coins: need.coins, id: b.id };
}
export const FIXED = ['yard', 'shop', 'dock'];
export function demolish(s, b) {
  if (b.type === 'farmersmarket') return no('The farmers market stays');
  if ((FIXED.includes(b.type) && !(b.type === 'yard' && (b.built < 1 || ready(s, 'yard').length > 1)) && !(b.type === 'shop' && (b.built < 1 || b !== shopOf(s)))) || (PROJECTS[b.type] && b.built >= 1)) return no(`${BUILDINGS[b.type].name} stays`);
  if (b.type === 'barn' && b.built >= 1 && stored(s) > room(s) - roomIn(s, b)) return no('The barn is needed for your goods');
  if (b.type === 'barn' && b.built >= 1 && ready(s, 'barn').length < 2) return no('This is your only barn');
  if (b.type === 'steward' && familyOf(s, b).length) return no('The steward lives here');
  if (familyOf(s, b).length) return no(`The ${b.family} family lives here`);
  if (s.plots.some((p) => p.farm === b.id)) return no('This farm still has plots');
  if (BUILDINGS[b.type].fields && b.built >= 1 && farms(s).length < 2) return no('This is your only farm');
  s.buildings.splice(s.buildings.indexOf(b), 1);
  s.wood += Math.floor((BUILDINGS[b.type].wood ?? 0) / 2); s.planks += Math.floor((BUILDINGS[b.type].planks ?? 0) / 2);
  // What was stored here goes to the barn. Whoever worked here is free again.
  for (const [k, pile] of [...Object.entries(b.store ?? {}), ...Object.entries(b.table ?? {}), ...Object.entries(b.landed ?? {})]) if (OUTSIDE.includes(k)) s[k] += Math.floor(pile.n); else lay(s, k, s.goods[k], Math.min(pile.n, Math.max(0, room(s) - stored(s))), pile.q, ageOf(s, k, pile, pile.n));
  for (const p of s.people) if (p.job === b.id) { p.job = null; delete p.lead; }
  for (const p of s.people) if (p.task?.id === b.id) { p.task = null; p.way = []; }
  if (b.type === 'barn' && b.tools && cartsOf(s)) cartsOf(s).tools = b.tools;
  touch();
  return yes;
}
/** Clears what is on this tile. Trees are marked, woodcutters fell them. Everything else goes at once. */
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
  if (isStreet(s.ground[i]) || s.ground[i] === TRAIL) { s.ground[i] = GRASS; touch(); return yes; }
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
    const why = !next ? null : more.work ? 'Being built' : (next.stage ?? 0) > s.stage ? `Opens as a ${STAGES[next.stage].name.toLowerCase()}` : next.know && !knows(s, next.know) ? `Learn “${KNOWLEDGE[next.know].name}” first` : s.coins < next.coins ? 'Not enough coins' : s.wood < (next.wood ?? 0) ? `Needs ${next.wood} wood` : s.planks < (next.planks ?? 0) ? `Needs ${next.planks} planks` : s.bricks < (next.bricks ?? 0) ? `Needs ${next.bricks} bricks from a brickworks` : null;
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
  // The best shop can become the farmers market, unless there is one in the valley.
  const best = marketFrom(s);
  if (best && !s.villages.some((v) => v.buildings.some((b) => b.type === 'farmersmarket'))) { const can = canMarket(s); add('Buildings', `market:${best.id}`, 'Farmers market', 'market', [{ does: 'A farm shop of the highest level' }, works('farmersmarket').steps[1]], 0, { id: best.id, ok: can.ok, why: can.why ?? null }); }
  const barn = cartsOf(s);
  if (s.stage && barn) add('Buildings', `tool:${barn.id}:cart`, 'Carts for carriers and workshops', 'eq_cart', CARTS, barn.tools?.cart ?? 0, { id: barn.id });
  for (const b of farms(s)) {
    const g = nameOf(s, b);
    for (const [k, t] of Object.entries(TOOLS)) add(g, `tool:${b.id}:${k}`, t.name, (t.steps[(b.tools?.[k] ?? 0) + 1] ?? t.steps[b.tools[k]]).icon, t.steps, b.tools?.[k] ?? 0, { id: b.id });
    const w = works(b.type);
    add(g, `work:${b.id}`, w.name, w.icon, w.steps, b.level ?? 0, { id: b.id, work: b.work });
  }
  return list;
}
export function buy(s, key) {
  if (key.startsWith('home:')) return moveUp(s, s.buildings.find((o) => o.id === +key.split(':')[1]));
  const u = upgrades(s).find((o) => o.key === key);
  if (!u?.next) return no('It can\'t get any better');
  if (u.why) return no(u.why);
  if (key.startsWith('market:')) { const at = marketSpot(s); return at ? openMarket(s, ...at) : { ...no('Not enough room around the shop. Choose a place for the square'), choose: true }; }
  if (key.startsWith('grow:')) return moveUp(s, s.buildings.find((o) => o.id === u.id));
  book(s, 'Building', -u.next.coins); s.wood -= u.next.wood ?? 0; s.planks -= u.next.planks ?? 0; s.bricks -= u.next.bricks ?? 0;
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
  book(s, 'Building', -rise.coins); s.planks -= rise.planks; s.bricks -= rise.bricks ?? 0; s.goods.glass.n -= rise.glass ?? 0;
  Object.assign(b, { turn: BUILDINGS[b.type].next, work: 0.001, order: s.order++ }); delete b.offer;
  return yes;
}

// ---------- work ----------
export const openSite = (b) => (b.built < 1 && (!PROJECTS[b.type] || supplied(b))) || b.work;

export const hasLodge = (s) => ready(s, 'lodge').length > 0;
function builderChores(s) {
  const list = s.buildings.filter(openSite).map((b) => { const [x, y] = doorOf(b); return { type: 'build', x, y, id: b.id, key: `build${b.id}`, order: b.order ?? 0 }; });
  // Marked trees are for the woodcutters. Only a village without a lodge leaves them to its builders.
  if (!hasLodge(s)) for (const [k, order] of Object.entries(s.chop)) if (placeAt(k % W, Math.floor(k / W)) === s.place) list.push({ type: 'chop', x: k % W, y: Math.floor(k / W), key: `chop${k}`, order });
  return list.sort((a, b) => a.order - b.order);
}
/** After so many hours work gets more urgent, however far away it is. Otherwise fields close by would always come first. */
const PATIENCE = 8;
/** How far it is to a place in a plot, or in the open. Fences are walked around, through the gates: a tile behind a fence is close, but the way there is not. */
function byGates(nav, [x, y], into, [tx, ty], plot) {
  if (into === plot) return Math.hypot(tx - x, ty - y);
  const a = nav.gate.get(into), b = nav.gate.get(plot), out = ({ out: i }) => [i % W, Math.floor(i / W)], [ax, ay] = a ? out(a) : [x, y], [bx, by] = b ? out(b) : [tx, ty];
  return (a ? Math.hypot(a.x - x, a.y - y) + 1 : 0) + Math.hypot(bx - ax, by - ay) + (b ? Math.hypot(tx - b.x, ty - b.y) + 1 : 0);
}
/** Farmers stay with a plot and with one kind of work there, instead of walking to and fro between fields. */
const STAY = 15, SAME = 10;
/** Farmers do the tiles this close along with the one they went for. */
const ALONG = 3.5;
/** Farmers walk faster at work in the fields. */
const BRISK = 1.3;
/** Water a farmer gives on your order, even if the plants are not thirsty yet. */
const TOP_UP = 75;
/** What could be done on this plot right now, in tiles, and the crops that have to wait because there is no room for them. */
export function workOn(s, plot) {
  const farm = farmOf(s, plot), n = { harvest: 0, water: 0, sow: 0 };
  for (const c of plot.cells) if (c.ripe > 0) { if (!stays(s, c.crop, farm)) n.harvest++; } else if (c.plan) n.sow++; else if (c.crop && c.water < TOP_UP) n.water++;
  return n;
}
export const sentTo = (s, plot) => s.people.filter((p) => p.sent?.plot === plot.id && p.job === plot.farm);
/** Sends the closest farmer to a plot. Nothing else is done until this work is finished. */
export function sendTo(s, plot, type) {
  const mid = [plot.x + plot.w / 2, plot.y + plot.h / 2], all = farmersOf(s, farmOf(s, plot)).filter((p) => !p.trek && !p.basket && p.sent?.plot !== plot.id);
  const p = all.sort((a, b) => !!a.sent - !!b.sent || Math.hypot(a.x - mid[0], a.y - mid[1]) - Math.hypot(b.x - mid[0], b.y - mid[1]))[0];
  if (!p) return no(farmersOf(s, farmOf(s, plot)).length ? 'Every farmer of this farm is busy with it or at home for food' : 'This farm has no farmer');
  if (!workOn(s, plot)[type]) return no('Nothing to do there right now');
  p.sent = { plot: plot.id, type };
  if (p.task?.type !== 'store') { p.task = null; p.way = []; }
  Object.assign(p, { inside: false, rest: 0, pause: 0 });
  return { ok: true, p };
}
function plotChores(s, farm, sent = null) {
  const list = [], waits = {}, at = s.buildings.find((b) => b.id === farm);
  for (const p of s.plots) if (p.farm === farm) p.cells.forEach((c, k) => {
    const x = p.x + (k % p.w), y = p.y + Math.floor(k / p.w);
    const add = (type, worth) => { due = true; c.due ??= s.hour; list.push({ type, x, y, worth: worth + 2 * Math.max(0, s.hour - c.due - PATIENCE), plot: p.id, key: `${type}${cell(x, y)}` }); };
    let due = false;
    if (c.ripe > 0) { if (!(waits[c.crop] ??= stays(s, c.crop, at))) add('harvest', 60); }
    else if (c.plan) add('sow', 61);
    else if (c.crop && c.water < (sent?.plot === p.id && sent.type === 'water' ? TOP_UP : DRY)) add('water', c.water < DRY - 8 ? 66 : 53 - c.water / 4);
    if (!due) delete c.due;
  });
  return list;
}
/** Numbers for ground that hangs together, through gates as well. Tiles with different numbers have no way between them. */
function regions(s, nav) {
  if (nav.regions) return nav.regions;
  const open = openGround(s, nav), region = (nav.regions = new Int32Array(W * H)), { area } = gridOf(nav);
  const enter = (i, k, n, left) => { if (k < 0 || k >= W * H || !open[k] || region[k] || (area[i] !== area[k] && !nav.gates.has(`${i}>${k}`))) return left; region[k] = n; trail[left] = k; return left + 1; };
  for (const i of nav.area.keys()) if (!nav.walls.has(i) && s.ground[i] !== WATER) open[i] = 1;
  for (let from = 0, n = 0; from < W * H; from++) {
    if (!open[from] || region[from]) continue;
    let left = 1;
    trail[0] = from; region[from] = ++n;
    while (left) {
      const i = trail[--left], x = i % W;
      left = enter(i, x < W - 1 ? i + 1 : -1, n, left); left = enter(i, x ? i - 1 : -1, n, left); left = enter(i, i + W, n, left); left = enter(i, i - W, n, left);
    }
  }
  return region;
}
/** Whether it is certain that no way leads there, without looking for one. */
function apart(s, nav, from, x, y, near) {
  const region = regions(s, nav), here = region[from], goal = cell(x, y);
  if (!here || goal < 0) return false;
  if (region[goal] && !near) return region[goal] !== here;
  return region[goal] !== here && [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].every(([a, b]) => cell(a, b) < 0 || region[cell(a, b)] !== here);
}
export function go(s, p, x, y, near) {
  if (apart(s, ways(s), cell(Math.round(p.x), Math.round(p.y)), x, y, near)) return false;
  const from = [Math.round(p.x), Math.round(p.y)], net = p.cart && streets(s, null, true);
  const way = route(s.ground, ways(s), from, [x, y], near, net ? (byStreet(s, from, net) && byStreet(s, [x, y], net) ? 'street' : 'part') : null);
  if (!way) return false;
  p.way = way;
  return true;
}
/** Like go, up to a tree that is to be felled. Between trees and bushes a woodcutter always slips through, or the young trees planted at the edge of a wood would shut off all behind them. */
export function goFell(s, p, x, y) {
  if (go(s, p, x, y, true)) return true;
  const nav = ways(s), woods = (nav.woods ??= { ...nav, grid: null, walls: new Set([...nav.walls].filter((i) => !(TREES.includes(s.plants[i]) || s.plants[i] === 'bush') || buildingAt(s, i % W, Math.floor(i / W)))) });
  const way = route(s.ground, woods, [Math.round(p.x), Math.round(p.y)], [x, y], true);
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
  if (p.haul) { hauling(s, p); return; }
  // A trip with a cart is always finished, and the cart brought back.
  if (p.trip) { tripWay(s, p); return; }
  const home = s.buildings.find((b) => b.id === p.home), at = s.buildings.find((b) => b.id === p.job);
  // A seller with customers at the counter stays there.
  if (!p.bag && !(p.counter && at && customersAt(s, at).some((v) => v.phase === 'buy')) && shopping(s, p, home)) { p.counter = false; return; }
  if (!p.bag && at && isShop(at)) { sellerWork(s, p); return; }
  // A festival: everyone comes who has nothing in hand, only shop and inn stay open.
  if (!p.bag && s.party && !['inn', 'marketinn'].includes(at?.type) && toFeast(s, p)) return;
  if (!p.bag && at?.type === 'yard') {
    for (const c of builderChores(s)) {
      if (taken.has(c.key) || s.lost.has(c.key)) continue;
      if (!(c.type === 'chop' ? goFell(s, p, c.x, c.y) : reach(s, p, c.x, c.y))) { s.lost.add(c.key); continue; }
      p.task = c; p.left = WORK.chop * slow(home);
      return;
    }
    // Nothing to do: back to the yard.
    const [x, y] = doorOf(at);
    if (Math.hypot(p.x - x, p.y - y) > 2.5) go(s, p, ...(at.face ? besideDoor(at, builders(s).indexOf(p) % 3) : [x + (builders(s).indexOf(p) % 3) - 1, y + 1])) || reach(s, p, x, y);
    return;
  }
  const farm = at && BUILDINGS[at.type].fields && !p.lead ? at : null;
  if (!p.bag && p.job && !farm) { jobWork(s, p, at); return; }
  if (farm && !(p.bag?.n >= tool(farm, 'cart').load) && !(p.bag && s.party && s.place === 'home')) {
    const mates = farmersOf(s, farm).filter((q) => q !== p && q.task?.plot).map((q) => q.task);
    let list = plotChores(s, farm.id, p.sent);
    if (p.sent) { list = list.filter((c) => c.plot === p.sent.plot && c.type === p.sent.type && !s.lost.has(c.key)); if (!list.length) { delete p.sent; list = plotChores(s, farm.id); } }
    // Where another farmer is about to do the same, the work would be gone on arrival.
    const nav = ways(s), here = [p.x, p.y], into = nav.area.get(cell(Math.round(p.x), Math.round(p.y)));
    const rank = (c) => c.worth - byGates(nav, here, into, [c.x, c.y], c.plot) + (p.last?.plot === c.plot ? STAY + (p.last.type === c.type ? SAME : 0) : 0) - (mates.some((q) => q.type === c.type && q.plot === c.plot && Math.hypot(q.x - c.x, q.y - c.y) < ALONG) ? 500 : 0);
    const open = list.filter((c) => !taken.has(c.key) && !s.lost.has(c.key) && !(p.bag && c.type !== 'sow' && (c.type !== 'harvest' || p.bag.good !== spotAt(s, c.x, c.y)?.crop)))
      .map((c) => ({ ...c, rank: rank(c) })).sort((a, b) => b.rank - a.rank);
    for (const c of open.slice(0, 5)) {
      // First the can is filled, at the well that means the shortest way to the field. A well with little water counts as further away.
      // Whoever comes from outside with little left fills up as well, or it would only do for a tile or two.
      if (c.type === 'water' && (!(p.can > 0) || (!p.filled && into !== c.plot && p.can < tool(farm, 'can').holds / 2))) {
        const way = (b) => { const at = doorOf(b); return byGates(nav, here, into, at) + byGates(nav, at, undefined, [c.x, c.y], c.plot) + 24 * (1 - Math.min(1, waterIn(b) / 24)); };
        const well = wellsOf(s, farm).filter((b) => forFields(b) >= SCOOP).sort((a, b) => way(a) - way(b)).find((b) => go(s, p, ...doorOf(b)));
        if (well) { const [x, y] = doorOf(well); p.task = { type: 'fill', x, y, id: well.id, key: `fill${p.name}${p.home}` }; p.left = step(well).fill * slow(home); return; }
      }
      if (!go(s, p, c.x, c.y)) { s.lost.add(c.key); continue; }
      p.task = c; p.last = { plot: c.plot, type: c.type };
      // Without water in any well it comes from far away, and there is less of it.
      if (c.type === 'water' && !(p.can > 0)) p.task.far = true;
      p.left = WORK[c.type] * slow(home) * (c.type === 'harvest' ? tool(farm, 'sickle').speed ?? 1 : c.type === 'water' ? (p.task.far ? 10 : 1) : tool(farm, 'spade').speed ?? 1);
      p.task.time = p.left;
      return;
    }
  }
  // The harvest is put down at the farm. Carriers of the barn fetch it there.
  if (p.bag) { const to = farm ?? farms(s).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] ?? barnFor(s, p); if (to) send(s, p, 'store', to, { at: to.id }); return; }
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
  // Farmers do the closest tiles of the same plot along with this one.
  const along = (n, same, gear = {}) => { const plot = plotAt(s, t.x, t.y), far = (k) => Math.hypot(plot.x + (k % plot.w) - t.x, plot.y + Math.floor(k / plot.w) - t.y); return [c, ...plot.cells.map((o, k) => ({ o, d: far(k) })).filter(({ o, d }) => o !== c && d < (gear.far ?? ALONG) && same(o)).sort((a, b) => a.d - b.d).slice(0, Math.round(n * (gear.wide ?? 1)) - 1).map(({ o }) => o)]; };
  const hands = farm && BUILDINGS[farm.type].fields ? step(farm).hands : 1;
  if (t.type === 'sow' && c?.plan) for (const o of along(hands, (o) => o.plan, tool(farm, 'spade'))) Object.assign(o, { crop: o.plan, plan: null, growth: 0, ripe: 0, q: Math.min(100, o.soil + (CROPS[o.plan].best === seasonOf(s).id ? 12 : 0)) });
  if (t.type === 'fill') { const well = s.buildings.find((b) => b.id === t.id), n = well ? Math.min(tool(farm, 'can').holds - (p.can ?? 0), Math.max(0, forFields(well))) : 0; if (n > 0) { draw(well, n, 'fields'); p.can = (p.can ?? 0) + n; } p.filled = true; }
  if (t.type === 'water') delete p.filled;
  if (t.type === 'water' && c) for (const o of along(tool(farm, 'can').tiles * hands, (o) => o.crop && !o.ripe && o.water < (t.far ? 45 : 75), tool(farm, 'can'))) {
    if (t.far) { o.water = Math.max(o.water, 55); continue; }
    if (!(p.can > 0)) break;
    p.can = Math.max(0, p.can - (100 - o.water) / 60); o.water = 100;
  }
  if (t.type === 'harvest' && c?.ripe > 0) {
    p.bag ??= { good: c.crop, n: 0, q: 0 };
    // Butterflies from flowers close by make fruit trees and bushes bear more.
    const pollen = pollenOf(s, plotAt(s, t.x, t.y), c.crop);
    for (const o of along(hands, (o) => o.ripe > 0 && o.crop === c.crop, tool(farm, 'sickle')).reverse()) {
      blend(p.bag, yieldOf(s, o.crop) * pollen * seasonOf(s).yields * bounty(o.q), Math.min(100, o.q + (knows(s, 'quality') ? 12 : 0) + (s.wonders?.garden ? 8 : 0)));
      if (o.q >= 82) firstTime(s, 'excellent');
      o.soil = Math.max(10, o.soil + CROPS[o.crop].soil * (CROPS[o.crop].soil < 0 && knows(s, 'rotation') ? 2 / 3 : 1));
      o.own ??= o.crop;
      Object.assign(o, { crop: null, growth: 0, ripe: 0 });
    }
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
    const to = s.buildings.find((b) => b.id === t.at), field = to && BUILDINGS[to.type].fields;
    // At the farm there is always a corner for the last basket.
    const fit = field ? p.bag.n : Math.max(0, Math.min(p.bag.n, room(s) - stored(s)));
    lay(s, p.bag.good, field ? (to.store ??= {})[p.bag.good] ??= { n: 0, q: p.bag.q } : s.goods[p.bag.good], fit, p.bag.q);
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
  if (t.type === 'leave') away(s, p);
  if (t.type === 'unpack') unpack(s, p);
  if (t.type === 'make') finishTrip(s, p, 'make', t);
  if (t.type === 'teach') s.points += (3 * (step(s.buildings.find((o) => o.id === p.job) ?? {}).teach ?? 1)) / DAY;
  if (t.type === 'fetch' || t.type === 'home') finishShopping(s, p, home, t);
}

const AHEAD = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
/** Moves along the way. Returns true while still walking. */
export function walk(s, p, dt, pace = 1) {
  if (!p.way.length) return false;
  let far = ((WALK * dt) / cost(s.ground[cell(Math.round(p.x), Math.round(p.y))])) * pace * (s.guide ? 1.6 : 1); // Everyone hurries while the start is guided.
  while (far > 0 && p.way.length) {
    const [x, y] = p.way[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (d > 0.01) {
      // On a slanted way people keep looking where they looked before, and for a single step aside nobody turns around with a cart.
      const wide = Math.abs(dx), high = Math.abs(dy), side = p.dir === 'left' || p.dir === 'right', next = p.way[1];
      const turn = (wide > high * 1.3 || (wide > 0.01 && high <= wide * 1.3 && side)) ? (dx > 0 ? 'right' : 'left') : high > 0.01 ? (dy > 0 ? 'down' : 'up') : p.dir;
      const [ax, ay] = AHEAD[p.dir] ?? [0, 0];
      if (turn === p.dir || !next || (next[0] - x) * ax + (next[1] - y) * ay <= 0) p.dir = turn;
    }
    if (d <= far) { p.x = x; p.y = y; p.way.shift(); far -= d; const i = cell(x, y); if (s.ground[i] === GRASS && !s.plants[i] && !ways(s).inside.has(i)) (s.worn ??= {})[i] = (s.worn[i] ?? 0) + 1; } else { p.x += (dx / d) * far; p.y += (dy / d) * far; far = 0; }
  }
  return true;
}
const carrierPace = (s, p) => { const at = s.buildings.find((b) => b.id === p.job); return at?.type === 'barn' ? step(at).pace : 1; };
function act(s, p, dt) {
  if (walk(s, p, dt, p.cart ? 0.85 * (cartOf(cartsOf(s)).pace ?? 1) * carrierPace(s, p) : p.task && (p.task.plot || ['fill', 'store'].includes(p.task.type)) ? BRISK : 1)) return;
  const t = p.task;
  if (!t) return;
  if (t.type === 'party') { celebrate(s, p, dt); return; }
  if (t.type === 'chop' || t.type === 'fell') p.dir = t.x < p.x ? 'left' : 'right';
  if (t.type === 'build') {
    const b = s.buildings.find((o) => o.id === t.id);
    if (!b || !openSite(b)) { p.task = null; return; }
    p.dir = b.face === 3 ? 'left' : 'right';
    const pace = step(s.buildings.find((o) => o.id === p.job) ?? b).pace * (knows(s, 'plans') ? 4 / 3 : 1) || 1;
    const [tree] = b.built < 1 && b.type !== 'greatbridge' ? treesOn(s, b.type, b.x, b.y, b.face) : [];
    t.fells = tree !== undefined;
    if (tree !== undefined) {
      p.left -= dt * pace;
      if (p.left > 0) return;
      const n = Math.floor(WOOD * grown(s, tree));
      delete s.plants[tree]; delete s.young[tree]; delete s.chop[tree];
      s.wood += n; p.left = WORK.chop;
      tell(tree % W, Math.floor(tree / W), `+${n}`, 'wood');
      touch();
      return;
    }
    if (b.built < 1) {
      b.built = Math.min(PROJECTS[b.type] ? (b.part + 1) / 3 : 1, b.built + (dt * pace) / (s.guide ? QUICK : BUILDINGS[b.type].hours));
      if (PROJECTS[b.type]) { if (advance(s, b)) p.task = null; } else if (b.built >= 1) { p.task = null; b.since = s.hour; if (b.store && outputOf(b)) b.limit ??= { wood: 400, bread: 90, clothes: 20, cake: 40, wine: 40, furniture: 10 }[outputOf(b)] ?? 60; tell(b.x + 1, b.y, `${BUILDINGS[b.type].name} finished`, 'done'); touch(); }
    } else {
      b.work += (dt * pace) / (b.turn ? riseOf(b.type).hours : works(b.type).steps[(b.level ?? 0) + 1].hours);
      if (b.work >= 1 && b.turn) {
        const rise = riseOf(b.type), was = BUILDINGS[b.type], made = makesOf(b), mix = Object.entries(b.mix ?? {}).map(([n, k]) => [was.recipes[n], k]);
        if (!was.home) emptyInto(s, b);
        p.task = null; b.type = b.turn; delete b.turn; delete b.work;
        // The same recipe can have another place on the longer list.
        const place = (o) => Math.max(0, BUILDINGS[b.type].recipes?.findIndex((q) => q.from === o.from && q.to === o.to) ?? 0);
        if (b.recipe) b.recipe = place(made);
        if (b.mix) b.mix = Object.fromEntries(mix.map(([o, k]) => [place(o), k]));
        if (!was.home) tell(b.x + 1, b.y, `The ${was.name.toLowerCase()} is now a ${rise.does.charAt(0).toLowerCase()}${rise.does.slice(1)}`, 'done');
        else { b.grace = s.hour + 4 * DAY; b.good = 0; const [kin] = b.family ? moreFamily(s, b, 1) : []; tell(b.x + 1, b.y, `The ${b.family ?? ''} family has a ${rise.name.toLowerCase()} now${kin ? `, and ${kin.name} moves in` : ''}. They can work as ${rise.can}`, 'done'); }
        touch();
      } else if (b.work >= 1) {
        p.task = null; delete b.work; b.level = (b.level ?? 0) + 1;
        tell(b.x + 1, b.y, `${works(b.type).name}: ${step(b).does.toLowerCase()}`, 'done');
        touch();
        if (b.type === 'farmersmarket') { regroup(s); follow(s, b); for (const q of sellers(s, b)) q.counter = false; }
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
const FIRSTS = ['farm', 'barn', 'shop', 'hut', 'well'];
/** While the start is guided a building takes only so many hours: five seconds. */
const QUICK = 0.4;
/** What is still missing for the first sale. */
const missing = (s) => FIRSTS.filter((k) => s.buildings.filter((b) => b.type === k || (k === 'hut' && BUILDINGS[b.type].home)).length < (k === 'hut' ? 2 : 1));
/** What those buildings cost together, apart from the one in hand. Null once something was sold. */
export function stillNeeds(s, what = null) {
  if (s.served || s.stage || s.place !== 'home') return null;
  const list = missing(s).filter((k) => k !== (BUILDINGS[what]?.home ? 'hut' : what));
  return list.length ? { coins: list.reduce((n, k) => n + costOf(s, k).coins, 0), names: list.map((k) => (k === 'hut' ? 'second hut' : BUILDINGS[k].name.toLowerCase())) } : null;
}
/** A finished home that no well reaches, also none that is being built. */
const parched = (s) => homes(s).some((b) => !b.family && !s.buildings.some((w) => w.type === 'well' && Math.hypot(w.x - b.x, w.y - b.y) <= WELL_NEAR));
/** Fields and orders are looked at this often in an hour, however fast pictures follow each other. */
const BEATS = 20;
/** One small step in time for the whole valley, in hours. */
export function tick(s, dt) { countOnce(true); try { oneStep(s, dt); } finally { countOnce(false); } }
function oneStep(s, dt) {
  const before = Math.floor(s.hour / DAY + 1e-9), home = capital(s);
  s.hour += dt;
  for (const o of [s, ...allShops(s)]) for (const k in o.glut) o.glut[k] *= Math.exp(-0.012 * (knows(s, 'ledgers') ? 1.25 : 1) * dt);
  for (const [i, at] of Object.entries(s.young)) if (s.hour - at >= GROWN) delete s.young[i];
  const beats = Math.floor(s.hour * BEATS + 1e-6) - Math.floor((s.hour - dt) * BEATS + 1e-6);
  if (beats) for (const v of s.villages) { fieldsGrow(v, beats / BEATS); settlers(v); planOrders(v); }
  if (Math.floor(s.hour) > Math.floor(s.hour - dt)) for (const v of s.villages) { perish(v); wear(v); wellsFill(v); noteOffers(v); for (const k of v.lost) if (!k.startsWith('fell') || Math.floor(s.hour) % DAY === 0) v.lost.delete(k); } // What one person could not reach is tried again every hour. Woodcutters have other trees, so for them once a day is enough.
  if (nextStage(s)?.ready) { s.stage++; news.push({ kind: 'stage', stage: s.stage }); }
  if (Math.floor(s.hour / DAY + 1e-9) > before) {
    for (const v of s.villages) { fade(v); newDay(v); thrownAway(v); for (const b of ready(v, 'well')) { b.usedBefore = b.used ?? {}; b.used = {}; } }
    s.yesterday = s.today; s.today = {}; s.soldYesterday = s.soldToday ?? {}; s.soldToday = {}; s.why = {};
    for (const b of allShops(s)) { b.earnedBefore = b.earned ?? 0; b.earned = 0; if (b.why) b.why = {}; }
    for (const v of s.villages) pests(v);
    wildNews(home); dayInTown(home); marketDay(home);
  }
  // Never stuck: a neighbour helps out when the first buildings can't be paid, or with nothing left and nothing growing.
  const lacks = missing(home)[0] ?? (s.stage < 1 && parched(home) ? 'well' : null), short = lacks ? costOf(home, lacks).coins - s.coins : 0;
  if (short > 0 && s.stage < 1) { book(s, 'Gifts', short); s.gift++; tell(24, 23, `A neighbour lends a hand with ${Math.ceil(short)} coins for ${lacks === 'hut' ? 'another hut' : `the ${BUILDINGS[lacks].name.toLowerCase()}`}`, 'done'); }
  else if (s.coins < 8 && all(s, stored) + shown(s) < 1 && !s.villages.some((v) => v.plots.some((p) => p.cells.some((c) => c.crop || c.plan)) || v.people.some((p) => p.bag || p.cart?.n) || v.buildings.some((b) => BUILDINGS[b.type].fields && sum(b.store) >= 1))) { book(s, 'Gifts', 40); s.gift++; tell(24, 23, 'A neighbour lends a hand with 40 coins for soil and seeds', 'done'); }
  feastOver(home);
  guests(home, dt);
  sailing(s, dt);
  for (const v of s.villages) {
    for (const p of v.people) {
      if (p.trek?.trade) { trading(v, p); continue; }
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
/** How much butterflies near a plot add to its fruit. */
export const pollenOf = (s, plot, crop) => (FRUIT[crop] && closeTo(s, plot, ['butterfly']).length ? POLLEN : 1);
/** Who keeps pests off a plot. */
export const guardsOf = (s, plot) => closeTo(s, plot, ['robin', 'hedgehog']);
/** The chance a day that pests come to a plot nobody guards. Each kind of guard keeps most of them away. */
const PESTS = 0.07, GUARD = 0.25;
/** At most one plot a day in each village. A third of its plants lose quality, so the harvest gets smaller. Not in winter, and not before there is a village. */
function pests(s) {
  if (s.stage < 2 || seasonOf(s).id === 'winter') return;
  const day = Math.round(s.hour / DAY);
  for (const p of s.plots) {
    const grow = p.cells.filter((c) => c.crop && !c.ripe);
    if (grow.length < 6 || underGlass(s, p) || chance(p.id, day, 101) >= PESTS * GUARD ** guardsOf(s, p).length) continue;
    grow.forEach((c, i) => { if (i % 3 === 0) c.q = Math.max(15, c.q - 35); });
    p.pests = s.hour;
    tell(p.x + p.w / 2, p.y, `Pests are eating the ${CROPS[grow[0].crop].name.toLowerCase()} of ${nameOf(s, farmOf(s, p))}. ${guardsOf(s, p).length ? 'Without the animals nearby it would happen more often' : 'A nest box or a log den with bushes close to the field helps'}`, 'done');
    return;
  }
}
/** Tells once a day which animals came or left, and keeps the score of the day before. */
function wildNews(s) {
  const { list, score } = wild(s), here = Object.keys(list).filter((k) => list[k].n > 0), [x, y] = gateOf(s);
  if (s.beasts) {
    for (const k of here) if (!s.beasts.includes(k)) tell(x, y, `${ANIMALS[k].name} live in the valley now`, 'done');
    for (const k of s.beasts) if (!here.includes(k)) tell(x, y, `${ANIMALS[k].name} have left the valley. They like: ${ANIMALS[k].likes.toLowerCase()}`, 'done');
  }
  s.beasts = here; s.scores = [...(s.scores ?? []), score].slice(-2);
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
export const underGlass = (s, p, glass = tended(s, 'greenhouse')) => glass.some((b) => byGlass(p, b.x + sizeOf(b).w / 2, b.y));
/** Whether the middle of a plot lies within reach of a greenhouse with its middle here. */
export const byGlass = (p, x, y) => Math.hypot(x - p.x - p.w / 2, y - p.y - p.h / 2) <= BUILDINGS.greenhouse.near;
function fieldsGrow(s, dt) {
  const season = seasonOf(s), glass = tended(s, 'greenhouse');
  for (const p of s.plots) {
    const dead = {};
    const warm = underGlass(s, p, glass) ? 1 : 0;
    for (const c of p.cells) {
      c.water = Math.max(0, c.water - season.dries * (knows(s, 'mulch') ? 0.75 : 1) * dt * (during(s, 'dry') ? 2 : 1));
      if (!c.crop) { c.soil = Math.min(90, c.soil + 0.2 * dt * (knows(s, 'compost') ? 2 : 1)); if (c.soil >= FIT) delete c.spent; else if (c.soil < SPENT) c.spent = true; continue; }
      // Beans that only help the soil are dug in as soon as they are grown. Nobody harvests them, so they never fill the barn.
      if (c.cure && c.growth >= 1) { c.soil = Math.min(90, c.soil + DUG); delete c.cure; Object.assign(c, { crop: null, growth: 0, ripe: 0 }); continue; }
      if (c.ripe > 0) { c.ripe += dt; if (c.ripe > 14) c.q = Math.max(15, c.q - 1.5 * dt); continue; }
      const dry = c.water < DRY / 2;
      if (dry) c.q = Math.max(15, c.q - dt);
      c.growth += ((s.guide && !s.guide.bare ? 4 : 1) * dt * Math.max(season.grow, warm, CROPS[c.crop].hardy ? season.hardy : 0) * (dry ? 0.4 : c.water < DRY ? 0.75 : 1) * soilPace(c.soil)) / CROPS[c.crop].hours;
      // Without any water for a day the plant is lost.
      if (c.water > 0) delete c.parched; else if ((c.parched = (c.parched ?? 0) + dt) >= WITHER) { dead[c.crop] = (dead[c.crop] ?? 0) + 1; if (!c.cure) c.own ??= c.crop; delete c.cure; Object.assign(c, { crop: null, growth: 0 }); delete c.parched; continue; }
      if (c.growth >= 1 && !c.cure) c.ripe = 0.01;
    }
    for (const [k, n] of Object.entries(dead)) { s.withered = (s.withered ?? 0) + n; tell(p.x + p.w / 2, p.y, `${n} ${n === 1 ? 'tile' : 'tiles'} of ${CROPS[k].name.toLowerCase()} withered without water`, 'done'); }
  }
}
/** A free home with a well nearby brings a family, as long as there is food for one more. */
function settlers(s) {
  for (const b of homes(s)) {
    // Where a lot of animals live, people come half a day sooner.
    if (b.family || s.hour - (b.since ?? 0) < (s.guide ? 0 : wild(s).score >= LIVELY ? 1.5 - DAY / 2 : 1.5) || !wellNear(s, b.x, b.y) || !foodFor(s)) continue;
    const [x, y] = gateOf(s), family = moveIn(s, b, x, y);
    tell(x, y, `The ${family} family arrives${s.villages.length > 1 ? ` in ${s.title}` : ''}. ${familyOf(s, b).length} people are looking for work`, 'done');
  }
}
/** Relatives who move in with a family. Everyone in a home has a name of their own. */
const KIN = [['Emil', 'man'], ['Frida', 'woman'], ['Oskar', 'man'], ['Lina', 'woman'], ['Anselm', 'man'], ['Greta', 'woman'], ['Valentin', 'man'], ['Hanna', 'woman']];
export function moreFamily(s, b, n) {
  const [x, y] = doorOf(b), out = [];
  for (let i = 0; i < KIN.length && out.length < n; i++) {
    const [name, who] = KIN[(b.id + i) % KIN.length];
    if (familyOf(s, b).some((p) => p.name === name)) continue;
    const p = { ...person(name, who, b.id, x, y), look: (b.id + i) % 4 };
    s.people.push(p); out.push(p);
  }
  return out;
}
/** A new family for a home. In a hut that is two people, in a better home more. They can work anywhere. */
export function moveIn(s, b, x, y) {
    const used = s.villages.flatMap((v) => v.buildings.map((o) => o.family)), n = FAMILIES.findIndex((f) => !used.includes(f[2])), [she, he, family] = FAMILIES[n < 0 ? b.id % FAMILIES.length : n];
    Object.assign(b, { family, mood: 65, good: 0, sad: 0, grace: s.hour + (livedIn(s) < 3 ? 3 : 1) * DAY, pantry: {}, unmet: [] });
    s.people.push({ ...person(she, 'woman', b.id, x, y), look: b.id % 4 }, { ...person(he, 'man', b.id, x, y), look: (b.id + 1) % 4 });
    for (const p of moreFamily(s, b, ROOMS[BUILDINGS[b.type].tier] - 2)) Object.assign(p, { x, y });
    return family;
}
/** Whether the barn could feed another family. The first two always come. */
export const edible = (s) => Object.keys(GOODS).reduce((n, k) => n + (GOODS[k].food ? s.goods[k].n : 0), 0);
export const foodFor = (s) => livedIn(s) < 3 || edible(s) >= livedIn(s) * 3;
/** How far it is to the next stage, or null at the end. All villages count together. */
export function nextStage(s) {
  const o = STAGES[s.stage + 1];
  if (!o) return null;
  const n = all(s, livedIn), of = (tier) => all(s, (v) => homes(v).filter((b) => b.family && BUILDINGS[b.type].tier >= tier).length), better = of(2), grand = of(3), fine = all(s, (v) => contentHomes(v, 4));
  return { ...o, n, better, grand, fine, ready: n >= o.homes && fine >= (o.manors ?? 0) && better >= (o.cottages ?? 0) && grand >= (o.towns ?? 0) };
}

/** The one thing worth knowing now. at: the building it is about. */
export function advice(s) {
  const say = (text, at = null) => ({ text, at });
  const cells = s.plots.flatMap((p) => p.cells), home = homes(s);
  const late = cells.filter((c) => c.ripe > 14), farmAt = new Map(s.plots.flatMap((p) => p.cells.map((c) => [c, s.buildings.find((b) => b.id === p.farm)]))), waits = (c) => stays(s, c.crop, farmAt.get(c)), held = late.find(waits), waiting = late.filter((c) => !waits(c)).length, empty = s.plots.filter((p) => !(orderOf(p) && foremanOf(s, p.farm))).flatMap((p) => p.cells).filter((c) => !c.crop && !c.plan).length;
  const thirsty = home.find((b) => !b.family && !wellNear(s, b.x, b.y));
  const idle = unhired(s).length, vacant = s.buildings.filter((b) => placesOf(s, b) && !workersOf(s, b).length);
  const jobs = queue(s).length;
  if (thirsty) return say('The new hut has no well nearby, so nobody moves in.', thirsty.id);
  const [old] = goingBad(s);
  if (old?.[1] >= Math.max(10, room(s) * 0.03)) return say(`${Math.floor(old[1])} ${GOODS[old[0]].name.toLowerCase()} in the barn go bad within a day. ${GOODS[old[0]].veg ? 'Sell them cheaper, cook them or put them into jars.' : CROPS[old[0]] ? 'Sell them cheaper or press them.' : 'Sell them cheaper, or make less.'}`);
  // Once someone farms, the barn and the shop come first, also while they are being built.
  const staffed = (type) => s.buildings.some((b) => b.type === type && workersOf(s, b).length);
  const bare = staffed('farm') && ['barn', 'shop'].filter((type) => !staffed(type) && !(type === 'shop' && staffed('farmersmarket'))).map((type) => s.buildings.find((b) => b.type === type)).find(Boolean);
  if (idle && bare) return bare.built < 1 ? null : say(`The ${nameOf(s, bare).toLowerCase()} needs someone. Click it and hire someone.`, bare.id);
  if (idle && vacant.some((b) => canWork(s, unhired(s)[0], b))) return say(`Someone is looking for work, and nobody works at the ${nameOf(s, vacant.find((b) => canWork(s, unhired(s)[0], b))).toLowerCase()}. Click it and hire someone.`, vacant.find((b) => canWork(s, unhired(s)[0], b)).id);
  const hurt = (kind) => { const found = s.plots.filter((p) => troubleOf(p) === kind), list = found.filter((p) => p.farm === found[0].farm); return list.length && { list, at: s.buildings.find((b) => b.id === list[0].farm) }; }, dry = hurt('dry'), poor = hurt('poor');
  if (dry) return say(`${dry.list.length === 1 ? 'A field' : `${dry.list.length} fields`} of ${nameOf(s, dry.at)} ${dry.list.length === 1 ? 'is' : 'are'} drying out. ${waterFor(s, dry.at) ? 'The farmers can\'t keep up: more hands or a better can help.' : wellsOf(s, dry.at).length ? 'Its wells give too little water. Improve one or build another.' : 'It has no well close by, so water comes from far away. Build one near the farm.'}`, dry.at?.id);
  if (poor) return say(`The soil of ${poor.list.length === 1 ? 'a field' : `${poor.list.length} fields`} of ${nameOf(s, poor.at)} is worn out, so little grows there. Below ${SPENT} of 100 nothing but beans can be sown. ${s.stage ? 'Sow beans, or let it rest for a few days.' : 'Let it rest for a few days.'}`, poor.at?.id);
  if (idle > 5) return say(`${idle} people have no work. A second person makes any workplace faster, or build another one.`);
  if (s.wood < 10 && !s.buildings.some((b) => b.type === 'lodge')) return say('Wood is running low. A woodcutter\'s lodge near the trees brings more, or mark trees with Clear.');
  // A woodcutter who can't get to one tree takes the next, so that is no news.
  if ([...s.lost].some((k) => !k.startsWith('fell'))) return say('Some work can\'t be reached. Leave a way through.');
  const bad = problems(s);
  if (bad.length) return say(`${bad[0].text}.${bad.length > 1 ? ` And ${bad.length - 1} more, see Village.` : ''}`, bad[0].b.id);
  const cold = home.length * SEASON_DAYS;
  if (seasonOf(s).id === 'autumn' && dayOf(s) > 2 && s.wood < cold) return say(`Winter comes in ${SEASON_DAYS + 1 - dayOf(s)} days. The homes will burn about ${cold} wood.`);
  if (waiting > 3) return say(`${waiting} ripe tiles are waiting and losing quality. That farm needs a second farmer or better tools.`);
  if (held) return say(stored(s) > room(s) * 0.8 ? 'The barn is almost full, so the harvest waits in the fields. Sell more, or improve the barn.' : barnTakes(s, held.crop, true) ? `${nameOf(s, farmAt.get(held))} is full, so the harvest waits in the fields. ${ready(s, 'barn').some((b) => workersOf(s, b).length < placesOf(s, b)) ? 'A second carrier at the barn helps' : 'Better carts help'}, or an upgrade for the farm.` : `Ripe ${GOODS[held.crop].name.toLowerCase()} wait in the field, because the barn has enough. You set how much it keeps under Village, Goods.`);
  if (home.some((b) => !b.family) && !foodFor(s)) return say('There is a free home, but too little food in the barn for another family.');
  if (s.stage && jobs > builders(s).length * 3) return say(`The builders have ${jobs} jobs waiting. A better yard builds faster, and a second builder helps.`);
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
  const give = (b, list) => { let left = tilesPer(b) * 1.2 - tilesOf(s, b); for (const p of list.sort((x, y) => far(b, x) - far(b, y))) if (far(b, p) <= reachOf(b).r && left > 0) { p.farm = b.id; delete p.home; left -= p.w * p.h; } };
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
    for (const b of farms(s).filter((o) => tilesOf(s, o) > workersOf(s, o).length * tilesPer(o) && workersOf(s, o).length < placesOf(s, o))) { const c = candidates(s, b)[0]; if (c) { assign(s, c.p, b); more = true; } }
  }
}
/** Before version 7 customers bought raw wheat. It goes back to the barn, and two tasks are new. */
function cookFirst(s) {
  for (const k of Object.keys(CROPS)) s.seeds[k] ??= 0;
  for (const v of s.villages) v.goods = { ...emptyGoods(), ...v.goods };
  for (const v of s.villages) for (const b of v.buildings) if (b.store?.wheat && b.type === 'shop') { v.goods.wheat.n += b.store.wheat.n; delete b.store.wheat; }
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
    const near = [0, -1, -2].find((dx) => fits(s, 'oven', b.x + dx, b.y, { trees: false }).ok), at = near !== undefined ? { x: b.x + near, y: b.y } : freeSpot(s, 'oven', b.x + 2, b.y + 1, { air: 0, far: 40 });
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
/** Before version 14 a workplace had room for up to six people, and every home for two. Now one or two are enough, and better homes hold more people. */
function lessHands(s) {
  for (const b of s.buildings) for (const p of workersOf(s, b).slice(placesOf(s, b))) { p.job = null; if (!p.trip && !p.bag && !p.basket) { p.task = null; p.way = []; } }
  for (const b of homes(s)) if (b.family) moreFamily(s, b, ROOMS[BUILDINGS[b.type].tier] - 2);
}
/** Before version 16 families fetched their food from a pantry. They go to the barn now, and what the pantries cost comes back. */
function noPantries(v, s) {
  const gone = v.buildings.filter((b) => b.type === 'pantry' || b.type === 'market');
  v.buildings = v.buildings.filter((b) => !gone.includes(b));
  for (const b of v.buildings) if (b.unmet) b.unmet = b.unmet.filter((k) => k !== 'pantry' && k !== 'market');
  for (const b of gone) {
    const better = b.level > 0 || b.work;
    s.coins += better ? 360 : 160; v.planks = (v.planks ?? 0) + (better ? 46 : 22);
    for (const [k, o] of Object.entries(b.store ?? {})) if (o.n > 0) { if (OUTSIDE.includes(k)) v[k] += o.n; else blend((v.goods[k] ??= { n: 0, q: 70 }), o.n, o.q); }
  }
  for (const p of v.people) if (gone.some((b) => b.id === p.task?.at)) { p.task = null; p.way = []; }
  return gone.length;
}
/** Before version 17 one foreman had an office and looked after all farms. Now every farm can have its own, and what the office cost comes back. */
function noOffices(v, s) {
  const gone = v.buildings.filter((b) => b.type === 'foreman');
  if (!gone.length) return 0;
  v.buildings = v.buildings.filter((b) => !gone.includes(b));
  s.coins += 120 * gone.length; v.planks = (v.planks ?? 0) + 16 * gone.length;
  for (const p of v.people) if (gone.some((b) => b.id === p.job)) { Object.assign(p, { job: null, task: null, way: [], idle: null }); if (gone.some((b) => b.built >= 1)) v.led = true; }
  for (const p of v.people) if (gone.some((b) => b.id === p.task?.id)) { p.task = null; p.way = []; }
  return gone.length;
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
  const pantries = (s?.villages ?? [s]).reduce((n, v) => n + (v?.buildings ? noPantries(v, s) : 0), 0);
  const offices = (s?.villages ?? [s]).reduce((n, v) => n + (v?.buildings ? noOffices(v, s) : 0), 0);
  // Older saves know only one village.
  if (s?.version < 5) Object.assign(s, { place: 'home', title: FIRST, seen: {}, villages: [s] });
  if (s?.version === 2) { enlarge(s, 64, 48); carryOver(s); } else if (s?.version === 3 || s?.version === 4) enlarge(s, HOME_W, HOME_H);
  if (s?.version === 3) openShop(s);
  if (s?.version === 4) s = openValley(s);
  if (![5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25].includes(s?.version)) return null;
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
      const barn = cartsOf(v), lost = (p) => p.job && !v.buildings.some((b) => b.id === p.job);
      if (!barn) continue;
      for (const p of v.people) if (p.porter && v.buildings.find((b) => b.id === p.home)?.type === 'shop') p.home = barn.id;
      if (!v.people.some((p) => p.porter && p.home === barn.id)) addPorter(v, barn);
      for (const p of v.people) if (lost(p)) { p.job = null; if (!p.trip && !p.bag && !p.basket) { p.task = null; p.way = []; } assign(v, p, ready(v, 'barn').find((b) => workersOf(v, b).length < placesOf(v, b))); }
    }
    s.version = 12;
  }
  // A village where nothing was ever done begins the new way.
  if (s.version < 13 && s.villages.length < 2 && s.buildings.length < 7 && !s.plots.length && !s.served && !s.stage) return newGame();
  if (s.version < 13) { for (const v of s.villages) atHome(v); s.goal = [2, 3, 8, 9, 11, 10][s.goal] ?? s.goal + 6; s.version = 13; }
  if (s.version < 14) { for (const v of s.villages) lessHands(v); s.version = 14; }
  if (s.version < 15) {
    // Goods from other villages are new. Manors have a season to get used to them, and one task is new.
    for (const v of s.villages) { v.goods = { ...emptyGoods(), ...v.goods }; if (v.route) for (const k of ABROAD) v.route.in[k] = true; }
    s.farFrom = s.hour + SEASON_DAYS * DAY;
    if (s.goal > 38) s.goal++;
    s.version = 15;
  }
  if (s.version < 16) {
    if (s.goal > 23) s.goal--;
    if (pantries) { const [x, y] = doorOf(cartsOf(s) ?? s.buildings[0]); tell(x, y, 'Families now fetch their food from the barn. The pantries are gone, and their coins and planks came back', 'done'); }
    s.version = 16;
  }
  if (s.version < 17) {
    // Where the foreman was at work, the farms with the most fields get their own, as far as people are free.
    let n = 0;
    for (const v of s.villages) if (v.led) { delete v.led; for (const b of farms(v).filter((o) => tilesOf(v, o)).sort((x, y) => tilesOf(v, y) - tilesOf(v, x))) if (lead(v, b, true).ok) n++; }
    if (offices) { const [x, y] = doorOf(cartsOf(s) ?? s.buildings[0]); tell(x, y, `Every farm can have its own foreman now. The office is gone, and its coins and planks came back${n ? `. ${n} ${n === 1 ? 'farm has' : 'farms have'} one already` : ''}`, 'done'); }
    s.version = 17;
  }
  if (s.version < 18) {
    // Shares of a workshop come in steps of a tenth, and all juice and pickles need jars.
    for (const v of s.villages) for (const b of v.buildings) if (b.mix) { b.mix = tenths(b.mix); delete b.did; }
    const thirsty = s.villages.filter((v) => v.buildings.some((b) => ['pickler', 'press', 'orchard'].includes(b.type)));
    if (thirsty.length && !hasPottery(s)) { for (const v of thirsty) blend(v.goods.jars, Math.max(0, 40 - v.goods.jars.n), 70); const [x, y] = doorOf(cartsOf(s) ?? s.buildings[0]); tell(x, y, 'Pickles and juice need jars from now on. Here are 40 to start with, a pottery makes more', 'done'); }
    if (s.goal > GOAL_JARS && s.goal < GOAL_JARS + 5) s.goal++;
    s.version = 18;
  }
  if (s.version < 19) {
    // Pickles need salt from the salt village, so their task comes after the first trade.
    const sheds = s.villages.filter((v) => v.buildings.some((b) => ['pickler', 'picklehouse'].includes(b.type)));
    for (const v of sheds) blend(v.goods.salt, Math.max(0, 20 - v.goods.salt.n), 70);
    if (sheds.length) { const [x, y] = doorOf(cartsOf(s) ?? s.buildings[0]); tell(x, y, 'Pickles need salt from now on. Here are 20 to start with, enough for 80 loads. A trader from a merchant house buys more', 'done'); }
    if (s.goal > GOAL_PICKLES && s.goal <= GOAL_TRADE) s.goal--;
    s.version = 19;
  }
  // The guide got a few steps that cost something, so whoever is in the middle of it gets the coins for them.
  if (s.version < 20) { for (const v of s.villages) paveDoors(v); if (s.guide) s.coins += 20; s.version = 20; }
  if (s.version < 21) {
    // Woodcutters used to stop at 120 wood, too little for one winter in a bigger village. Any other limit was chosen and stays.
    for (const v of s.villages) for (const b of v.buildings) if (b.type === 'lodge' && b.limit === 120) b.limit = 400;
    s.version = 21;
  }
  if (s.version < 22) {
    // Foremen sowed beans on whole plots at once and took them for the usual crop afterwards. Where beans were ordered by name they stay.
    for (const v of s.villages) for (const p of v.plots) {
      delete p.heal;
      if (!foremanOf(v, p.farm) || !orderOf(p) || p.again === 'bean') continue;
      for (const c of p.cells) { if (c.own === 'bean') delete c.own; if ((c.crop ?? c.plan) === 'bean') c.cure = true; }
    }
    // The task about the character comes earlier now.
    if (!s.tasks && s.goal >= GOAL_HAMLET && s.goal <= GOAL_CHARACTER) s.goal++;
    s.version = 22;
  }
  if (s.version < 23) {
    // Every landing stage has boats of its own, lists for neighbours became trips, and shares of a sowing plan go in steps of 5%.
    ownBoats(s);
    // Whoever is on the road already goes along with others, as new customers do.
    if (s.visitors.length > 60) { let n = 0; s.visitors = s.visitors.filter((v) => v.merchant || v.order || v.nature || n++ % 4 === 0); for (const v of s.visitors) if (v.list && !v.nature && v.phase === 'come') { v.heads = 4; for (const o of v.list) o.n *= 4; } }
    for (const v of s.villages) {
      for (const list of Object.values(v.plan ?? {})) for (const k in list) list[k] *= 2;
      for (const b of v.buildings) for (const [id, o] of Object.entries(b.plans ?? {})) { if (o.go || o.again) Object.assign(addTrip(s, b, [id], o.again ? 'need' : 'hand'), o.go ? { go: true } : {}, o.last !== undefined ? { last: o.last } : {}); delete o.go; delete o.again; delete o.last; }
      for (const b of v.buildings) delete b.waits;
      for (const b of v.buildings) if (b.last?.to) { b.last.stops = [b.last.to]; delete b.last.to; }
    }
    s.version = 23;
  }
  if (s.version < 24) {
    // Large projects cost ten times the coins now. A part that was started keeps its old price.
    for (const v of s.villages) for (const b of v.buildings) if (PROJECTS[b.type] && b.built < 1 && Object.values(b.given ?? {}).some((n) => n > 0)) b.old = b.part ?? 0;
    s.version = 24;
  }
  if (s.version < 25) {
    // Large upgrades need knowledge now. Whatever stands anywhere in the valley counts as learned.
    const learnt = (id) => { for (let k = id; k; k = KNOWLEDGE[k].after) (s.learned ??= {})[k] = true; }, have = (steps, level) => { for (const o of steps.slice(0, level + 1)) if (o.know) learnt(o.know); };
    for (const n of Object.values(s.seeds)) have(SEEDS, n);
    for (const v of s.villages) for (const b of v.buildings) {
      if (works(b.type)) have(works(b.type).steps, b.type === 'farmersmarket' ? 1 : (b.level ?? 0) + (b.work && !b.turn ? 1 : 0));
      for (const [k, n] of Object.entries(b.tools ?? {})) if (TOOLS[k] && BUILDINGS[b.type].fields) have(TOOLS[k].steps, n);
    }
    s.version = 25;
  }
  // Grapes and apples once grew on the flat land between the hills too. Orders for them there would never be carried out.
  for (const v of s.villages) for (const p of v.plots) if (CROPS[p.again]?.land === 'hills' && !growsOn(p, p.again)) p.again = 'auto';
  // Buildings always look to the front now. One without room for that stays as it is, with a button on its card.
  for (const v of s.villages) for (const b of v.buildings) if (b.face) toFront(v, b);
  // Hot meals moved from the shop to the inn.
  const shop = shopOf(s);
  for (const k of Object.keys(GOODS).filter((o) => GOODS[o].meal)) { if (shop.store[k]) { blend(s.goods[k], shop.store[k].n, shop.store[k].q); delete shop.store[k]; } if (s.known) delete s.known[k]; }
  // Games from before the tour of the screen know their way around.
  s.shown ??= { all: true };
  // Games from before the short cards: what stands already needs no explaining.
  if (!s.taught) {
    s.taught = Object.fromEntries(s.villages.flatMap((v) => v.buildings).map((b) => [BUILDINGS[b.type].home ? 'hut' : b.type, true]));
    if (s.plots.length) s.taught.plot = s.taught.sow = true;
    if (s.stage) s.taught.up = s.taught.clear = s.taught.path = true;
  }
  return s;
}
