// A steward runs a village by your rules and never spends more a day than you allow.
import { DAY, CROPS, BUILDINGS, RISE, homes, ready, familyOf, farms, farmersOf, unhired, tilesOf, doorOf, go, open, sow, place, addPlot, changePlot, freeTiles, SOIL_COST, plotTiles, foodFor, costOf, moveUp, person, tell, touch, hired, stored, room, grown, markTree, tilesPer, upgrades, buy, spent, builders, wellToFarm, holdOf, openSite } from './rules.js';
import { SEASONS, WELL_NEAR } from './data.js';
import { step } from './upgrades.js';
import { knows } from './town.js';
import { W, TREES, placeAt } from './map.js';
import { hire, bestCrop, nextCrop, cure, canMoveUp, placesOf, workersOf, problem } from './village.js';
import { freeSpot, freePlot, widerPlot } from './valley.js';

const no = (why) => ({ ok: false, why });
export const RULES = { spend: 200, sow: true, homes: 12, improve: true, staff: true, sized: true };
/** Money a steward never touches. */
export const PURSE = 100;
export const stewardOf = (s) => s.people.find((p) => p.steward) ?? null;
/** Who could become steward: people from townhouses and manors anywhere in the valley, those without other work first. */
export function applicants(s) {
  return s.villages.flatMap((v) => v.people.filter((p) => { const b = v.buildings.find((o) => o.id === p.home); return !hired(p) && !p.trek && !p.haul && !p.trip && !p.basket && !p.bag && b && BUILDINGS[b.type].tier >= 3 && familyOf(v, b).length > 1; }).map((p) => ({ p, from: v }))).sort((a, b) => !!a.p.job - !!b.p.job || (b.from === s) - (a.from === s));
}
/** The steward moves into the office. */
export function appoint(s) {
  const office = ready(s, 'steward')[0], next = applicants(s)[0];
  if (!office) return no('The office is not built yet');
  if (stewardOf(s)) return no('There is a steward');
  if (!next) return no('A steward comes from a townhouse or a manor');
  const { p, from } = next, [x, y] = doorOf(office), family = from.buildings.find((b) => b.id === p.home).family;
  from.people.splice(from.people.indexOf(p), 1);
  s.people.push({ ...person(p.name, p.who, office.id, x, y), look: p.look, steward: true, family });
  s.rules ??= { ...RULES };
  touch();
  return { ok: true, who: p };
}
export function dismiss(s) { const p = stewardOf(s); if (p) s.people.splice(s.people.indexOf(p), 1); s.rules = null; }
export const spentToday = (s) => (s.rules?.day === Math.floor(s.hour / DAY + 1e-9) ? s.rules.spent : 0);

export function stewardWork(s, p) {
  const office = s.buildings.find((b) => b.id === p.home), day = Math.floor(s.hour / DAY + 1e-9), r = (s.rules ??= { ...RULES });
  if (r.day !== day) Object.assign(r, { day, spent: 0, seeds: 0 });
  // Looks after everything once an hour, and walks around in between.
  if (s.hour >= (p.next ?? 0)) { p.next = s.hour + 1; round(s, r); }
  const spots = [office, ...homes(s)].map(doorOf), [x, y] = spots[Math.floor(s.hour / 2) % spots.length];
  if (Math.hypot(p.x - x, p.y - y) > 1) go(s, p, x, y);
}
/** Sows the bare tiles of a plot: beans to dig in on tired soil, the usual crop on the rest. most: coins for seeds of the steward's own choice. */
export function stewardSows(s, p, most, buys = (crop, tiles) => sow(s, crop, tiles, true)) {
  const tiles = plotTiles(p), bare = p.cells.map((c) => !c.crop && !c.plan), help = p.cells.map((c, i) => (bare[i] ? cure(s, p, c) : undefined));
  if (help.includes('bean')) { buys('bean', tiles.filter((_, i) => help[i] === 'bean')); if (p.again !== 'bean') p.cells.forEach((c, i) => { if (help[i] === 'bean' && c.plan === 'bean') c.cure = true; }); }
  const rest = tiles.filter((_, i) => bare[i] && help[i] === undefined), crop = !rest.length ? null : p.again ? nextCrop(s, p) : bestCrop(s, p, most);
  if (crop) buys(crop, rest);
}
/** Plots a steward draws, the largest first. Each can also lie the other way round. */
const SIZES = [[12, 10], [12, 8], [10, 8], [10, 6], [8, 6], [7, 5], [6, 4], [4, 4]];
/** Seeds for a tile of a usual crop, so that a new plot can also be sown. */
const SEED = 2;
/** Gives a farm with idle hands more land: a new plot as large as farmers, money and space allow, or a larger one where the steward drew one before. */
function moreLand(s, b, coins, pay) {
  const most = Math.min(freeTiles(s, b), Math.floor(coins / (SOIL_COST + SEED)), Math.floor(waterLeft(s, b) / sips(s)));
  const draw = () => { for (const [w, h] of SIZES) if (w * h <= most) { const box = find(s, `plot${b.id} ${w}`, () => freePlot(s, b, w, h) ?? (w === h ? null : freePlot(s, b, h, w))); if (box) { const can = pay(() => addPlot(s, box, b.id)); if (can.ok) can.plot.drawn = true; return can.ok; } } return false; };
  const widen = () => s.plots.some((p) => { if (p.farm !== b.id || !p.drawn) return false; const box = find(s, `wide${p.id} ${Math.floor(most / 8)}`, () => widerPlot(s, p, most)); return !!box && pay(() => changePlot(s, p, box)).ok; });
  // A little room makes a plot larger, and small plots come last.
  return most >= 24 ? draw() || widen() : widen() || draw();
}
// ---------- water for the farms ----------
/** What a tile drinks on a summer day. */
const sips = (s) => (SEASONS.find((o) => o.id === 'summer').dries * (knows(s, 'mulch') ? 0.75 : 1) * DAY) / 60;
/** What a well gives the fields on a summer day, after the homes took theirs. */
const gives = (s, b) => holdOf(s, b) * 0.7;
const serves = (s, well, farm) => wellToFarm(s, well, farm) <= step(well).pump;
const wellsFor = (s, farm) => s.buildings.filter((b) => b.type === 'well' && serves(s, b, farm));
/** Water of one well that no farm needs yet. Farms share what they drink between all of their wells. */
function spareIn(s, well) {
  const used = s.buildings.filter((f) => BUILDINGS[f.type].fields && serves(s, well, f)).reduce((n, f) => n + tilesOf(s, f) * sips(s) / wellsFor(s, f).reduce((m, b) => m + gives(s, b), 0), 0);
  return gives(s, well) * (1 - used);
}
/** Water the wells of a farm have left in summer. Below zero its fields dry out. */
export const waterLeft = (s, farm) => wellsFor(s, farm).reduce((n, b) => n + spareIn(s, b), 0);
/** The next bit of land a farm with idle hands would like to have. */
const BIT = 16;
/** Gives farms without enough water a better well, or a new one if none can be improved. One at a time. */
function water(s, r, left, pay) {
  for (const f of s.buildings.filter((b) => BUILDINGS[b.type].fields)) {
    const wells = wellsFor(s, f), more = f.built >= 1 && farmersOf(s, f).length && freeTiles(s, f) >= BIT ? BIT * sips(s) : 0;
    if ((wells.length && waterLeft(s, f) >= more) || wells.some((b) => b.built < 1 || b.work)) continue;
    const list = wells.length ? upgrades(s) : [], better = wells.map((b) => list.find((u) => u.key === `work:${b.id}`)).filter((u) => u?.next && (u.ok || u.why === 'Not enough coins')).sort((a, b) => a.next.coins - b.next.coins)[0];
    if (better && better.next.coins <= r.spend) { if (better.ok && better.next.coins <= left()) { pay(() => buy(s, better.key)); return; } continue; }
    const at = left() >= costOf(s, 'well').coins && s.wood >= costOf(s, 'well').wood && find(s, `well${f.id}`, () => wellSpot(s, f));
    if (at) { pay(() => place(s, 'well', at.x, at.y)); return; }
  }
}
const wellSpot = (s, farm) => freeSpot(s, 'well', farm.x + 2, farm.y + 4, { far: 16, ok: (x, y) => serves(s, { type: 'well', x, y, level: 0 }, farm) });
/** Where a new farm can stand: beside a well with water to spare, or where there is room for a well as well. */
function farmSpot(s, near) {
  const spare = s.buildings.filter((b) => b.type === 'well' && spareIn(s, b) >= BIT * 2 * sips(s)), at = (x, y) => ({ id: -1, type: 'farm', x, y });
  for (const far of [24, 60]) {
    const spot = freeSpot(s, 'farm', near.x + 2, near.y + 6, { air: 2, far, ok: (x, y) => spare.some((b) => serves(s, b, at(x, y))) });
    if (spot) return spot;
    const dry = freeSpot(s, 'farm', near.x + 2, near.y + 6, { air: 2, far });
    if (dry && wellSpot(s, at(dry.x, dry.y))) return dry;
  }
  return null;
}

// ---------- homes ----------
/** Where a new home can stand, and where its well goes if none is near. First close to the others, then anywhere in the village. */
function homeSpot(s, near) {
  const wells = s.buildings.filter((b) => b.type === 'well'), wet = (x, y) => wells.some((b) => Math.hypot(b.x - x, b.y - y) <= WELL_NEAR);
  for (const [far, air] of [[24, 2], [60, 2], [60, 1]]) {
    const at = freeSpot(s, 'hut', near.x + 2, near.y + 2, { air, far, ok: wet });
    if (at) return { at };
    const dry = freeSpot(s, 'hut', near.x + 2, near.y + 2, { air, far }), well = dry && freeSpot(s, 'well', dry.x + 2, dry.y + 5, { far: 9 });
    if (well) return { at: dry, well };
  }
  return null;
}
/** Builds homes up to the number you allow, as many at once as there are builders. r.wait: what is missing, for the card of the office. */
function moreHomes(s, r, left, pay) {
  const all = s.buildings.filter((b) => BUILDINGS[b.type].home), hut = costOf(s, 'hut'), near = homes(s).at(-1) ?? ready(s, 'barn')[0];
  delete r.wait;
  if (all.length >= r.homes || !near || all.filter((b) => b.built < 1 || !b.family).length >= Math.max(1, Math.min(4, builders(s).length))) return;
  if (!foodFor(s)) { r.wait = 'food'; return; }
  if (s.wood < hut.wood + 10) fell(s, near);
  if (s.wood < hut.wood) { r.wait = 'wood'; return; }
  if (left() < hut.coins) { r.wait = s.coins - PURSE < hut.coins ? 'coins' : 'limit'; return; }
  const spot = find(s, 'hut', () => homeSpot(s, near));
  if (!spot) { r.wait = 'room'; return; }
  if (spot.well) { if (left() < costOf(s, 'well').coins || !pay(() => place(s, 'well', spot.well.x, spot.well.y)).ok) return; }
  if (left() >= hut.coins) pay(() => place(s, 'hut', spot.at.x, spot.at.y));
}
/** One look around: people first, then water, fields and one larger building at a time. */
function round(s, r) {
  const left = () => Math.min(r.spend - r.spent, s.coins - PURSE);
  // Every plot a steward drew once was 4 by 4. Those may grow now.
  if (!r.sized) { for (const p of s.plots) if (p.w === 4 && p.h === 4) p.drawn = true; r.sized = true; }
  const pay = (run) => { const had = s.coins, done = run(); r.spent += Math.max(0, had - s.coins); return done; };
  if (r.staff) {
    // One person everywhere first, then the farms are filled up.
    for (const b of s.buildings) if (b.type === 'barn' ? problem(s, b) : !workersOf(s, b).length && placesOf(s, b)) hire(s, b);
    for (const b of farms(s)) if (unhired(s).length > 1 && tilesOf(s, b) > farmersOf(s, b).length * tilesPer(b)) hire(s, b);
  }
  // When nobody is free for work, new homes come before everything else.
  const short = unhired(s).length < 2;
  if (short) moreHomes(s, r, left, pay);
  if (r.sow) water(s, r, left, pay);
  // Seeds of the steward's own choice take at most half of the day's money, so that some is left for building.
  const forSeeds = () => Math.min(left(), r.spend * 0.5 - (r.seeds ?? 0));
  // With a full barn, sowing would only waste seeds.
  if (r.sow && stored(s) < room(s) * 0.8) {
    for (const b of farms(s)) { const hands = farmersOf(s, b).length; if (hands && freeTiles(s, b) >= 8 && left() >= 24) moreLand(s, b, left(), pay); }
    for (const p of s.plots) {
      if (s.hour < p.wait) continue;
      const bare = p.cells.filter((c) => !c.crop && !c.plan).length;
      if (bare < p.cells.length / 2) continue;
      stewardSows(s, p, forSeeds(), (crop, tiles) => { if (left() >= tiles.length * CROPS[crop].seed) r.seeds = (r.seeds ?? 0) + pay(() => sow(s, crop, tiles, true)).coins; });
    }
  }
  larger(s, r, left, pay);
  if (!short) moreHomes(s, r, left, pay);
}
/** Improves a home, or builds a farm or more room in the barn. Waits until the last one of these is done. */
function larger(s, r, left, pay) {
  if (s.buildings.some((b) => openSite(b) && (b.work || !(BUILDINGS[b.type].home || b.type === 'well')))) return;
  const next = r.improve && homes(s).find((b) => canMoveUp(s, b).ok && RISE[BUILDINGS[b.type].tier].coins <= left());
  if (next) { const was = BUILDINGS[next.type].name.toLowerCase(); pay(() => moveUp(s, next)); tell(next.x, next.y, `The steward improves the ${was} of the ${next.family} family`, 'done'); return; }
  // Free hands get another farm when the others have enough to do.
  const farm = costOf(s, 'farm');
  const busy = (b) => tilesOf(s, b) + 16 > Math.max(1, farmersOf(s, b).length) * tilesPer(b) || !find(s, `plot${b.id}`, () => freePlot(s, b, 4, 4));
  if (r.sow && unhired(s).length > 1 && farms(s).every(busy) && left() >= farm.coins && s.wood >= farm.wood) { const near = homes(s).at(-1), at = near && find(s, 'farm', () => farmSpot(s, near)); if (at) { pay(() => place(s, 'farm', at.x, at.y)); return; } }
  const barns = s.buildings.filter((b) => b.type === 'barn'), shed = costOf(s, 'barn');
  // A bigger barn comes before a second one.
  const more = stored(s) > room(s) * 0.85 && upgrades(s).find((u) => u.key === `work:${barns[0].id}`);
  if (more?.ok && more.next.coins <= left()) { pay(() => buy(s, more.key)); return; }
  if (stored(s) > room(s) * 0.85 && !more?.next && barns.length < 4 && left() >= shed.coins && s.wood >= (shed.wood ?? 0) && s.planks >= (shed.planks ?? 0)) { const at = find(s, 'barn', () => freeSpot(s, 'barn', barns[0].x + 3, barns[0].y + 5)); if (at) { pay(() => place(s, 'barn', at.x, at.y)); return; } }
}
/** Marks the two closest grown trees, unless some are marked already. */
function fell(s, near) {
  const mine = (i) => placeAt(i % W, Math.floor(i / W)) === s.place, far = (i) => Math.hypot((i % W) - near.x, Math.floor(i / W) - near.y);
  if (Object.keys(s.chop).some((i) => mine(+i))) return;
  for (const i of Object.keys(s.plants).map(Number).filter((k) => TREES.includes(s.plants[k]) && grown(s, k) === 1 && mine(k) && far(k) < 26).sort((a, b) => far(a) - far(b)).slice(0, 2)) markTree(s, i);
}
// A search that found nothing is not repeated until something was built.
const missed = new WeakMap();
function find(s, key, search) {
  const known = missed.get(s) ?? new Map(), now = `${s.buildings.length} ${s.plots.length}`;
  missed.set(s, known);
  if (known.get(key) === now) return null;
  const out = search();
  if (!out) known.set(key, now);
  return out;
}
