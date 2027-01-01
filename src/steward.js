// A steward runs a village by your rules and never spends more a day than you allow.
import { DAY, CROPS, BUILDINGS, RISE, homes, ready, familyOf, farms, farmersOf, unhired, tilesOf, doorOf, go, open, sow, place, addPlot, changePlot, freeTiles, SOIL_COST, plotTiles, livedIn, foodFor, wellNear, costOf, moveUp, person, tell, touch, hired, stored, room, grown, markTree, tilesPer, upgrades, buy, spent } from './rules.js';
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
  const most = Math.min(freeTiles(s, b), Math.floor(coins / (SOIL_COST + SEED)));
  const draw = () => { for (const [w, h] of SIZES) if (w * h <= most) { const box = find(s, `plot${b.id} ${w}`, () => freePlot(s, b, w, h) ?? (w === h ? null : freePlot(s, b, h, w))); if (box) { const can = pay(() => addPlot(s, box, b.id)); if (can.ok) can.plot.drawn = true; return can.ok; } } return false; };
  const widen = () => s.plots.some((p) => { if (p.farm !== b.id || !p.drawn) return false; const box = find(s, `wide${p.id} ${Math.floor(most / 8)}`, () => widerPlot(s, p, most)); return !!box && pay(() => changePlot(s, p, box)).ok; });
  // A little room makes a plot larger, and small plots come last.
  return most >= 24 ? draw() || widen() : widen() || draw();
}
/** One look around: at most one thing is built, everything else is put in order. */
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
  if (s.buildings.some((b) => b.built < 1 || b.work)) return;
  const next = r.improve && homes(s).find((b) => canMoveUp(s, b).ok && RISE[BUILDINGS[b.type].tier].coins <= left());
  if (next) { const was = BUILDINGS[next.type].name.toLowerCase(); pay(() => moveUp(s, next)); tell(next.x, next.y, `The steward improves the ${was} of the ${next.family} family`, 'done'); return; }
  // Free hands get another farm when the others have enough to do.
  const farm = costOf(s, 'farm');
  const busy = (b) => tilesOf(s, b) + 16 > Math.max(1, farmersOf(s, b).length) * tilesPer(b) || !find(s, `plot${b.id}`, () => freePlot(s, b, 4, 4));
  if (r.sow && unhired(s).length > 1 && farms(s).every(busy) && left() >= farm.coins && s.wood >= farm.wood) { const near = homes(s).at(-1), at = near && find(s, 'farm', () => freeSpot(s, 'farm', near.x + 2, near.y + 6, { air: 2 })); if (at) { pay(() => place(s, 'farm', at.x, at.y)); return; } }
  const barns = s.buildings.filter((b) => b.type === 'barn'), shed = costOf(s, 'barn');
  // A bigger barn comes before a second one.
  const more = stored(s) > room(s) * 0.85 && upgrades(s).find((u) => u.key === `work:${barns[0].id}`);
  if (more?.ok && more.next.coins <= left()) { pay(() => buy(s, more.key)); return; }
  if (stored(s) > room(s) * 0.85 && !more?.next && barns.length < 4 && left() >= shed.coins && s.wood >= (shed.wood ?? 0) && s.planks >= (shed.planks ?? 0)) { const at = find(s, 'barn', () => freeSpot(s, 'barn', barns[0].x + 3, barns[0].y + 5)); if (at) { pay(() => place(s, 'barn', at.x, at.y)); return; } }
  if (livedIn(s) >= r.homes || homes(s).some((b) => !b.family) || !foodFor(s)) return;
  const hut = costOf(s, 'hut'), near = homes(s).at(-1) ?? ready(s, 'barn')[0];
  if (s.wood < hut.wood + 10) fell(s, near);
  if (s.wood < hut.wood || left() < hut.coins) return;
  const at = find(s, 'hut', () => freeSpot(s, 'hut', near.x + 2, near.y + 2, { air: 2 }));
  if (!at) return;
  if (!wellNear(s, at.x, at.y)) { const w = freeSpot(s, 'well', at.x + 2, at.y + 5, { far: 9 }); if (w && left() >= costOf(s, 'well').coins) pay(() => place(s, 'well', w.x, w.y)); return; }
  pay(() => place(s, 'hut', at.x, at.y));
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
