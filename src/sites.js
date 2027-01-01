// Where a steward puts new buildings: beside the others, in rows, with the door to a street and away from the fields.
import { W, H, TREES, WATER, BRIDGE, cell, isStreet, onHill } from './map.js';
import { BUILDINGS, WELL_NEAR } from './data.js';
import { fits, flat, sizeOf, ready, reachOf, outside } from './rules.js';

/** How far from the other buildings a steward may go: close to them, or anywhere. Farms lie behind their fields. */
const NEAR = 9, FIELDS = 16, WIDE = 45;
/** Tiles between a door and a street that still counts as standing on it. */
const AT_STREET = 3;
/** Plots a new farm needs room for. */
const FIELD = [[10, 6], [6, 10], [8, 6], [6, 8], [7, 5], [5, 7]];

/** For every tile the steps to the closest of these tiles. */
function stepsTo(list) {
  const d = new Float32Array(W * H).fill(999);
  for (const [x, y] of list) if (cell(x, y) >= 0) d[cell(x, y)] = 0;
  const near = (i, x, y, a, b, n) => { const j = cell(x + a, y + b); if (j >= 0 && d[j] + n < d[i]) d[i] = d[j] + n; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; near(i, x, y, -1, 0, 1); near(i, x, y, 0, -1, 1); near(i, x, y, -1, -1, 1.4); near(i, x, y, 1, -1, 1.4); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; near(i, x, y, 1, 0, 1); near(i, x, y, 0, 1, 1); near(i, x, y, 1, 1, 1.4); near(i, x, y, -1, 1, 1.4); }
  return (x, y) => (cell(x, y) >= 0 ? d[cell(x, y)] : 999);
}
/** Hillsides are kept for grapes and apples, which grow nowhere else. */
const onSlope = (x, y, w, h) => (onHill(x, y) + onHill(x + w - 1, y) + onHill(x, y + h - 1) + onHill(x + w - 1, y + h - 1)) * 4;
const middle = (list) => { const a = list.toSorted((p, q) => p - q); return a[a.length >> 1]; };
const tilesUnder = (list) => list.flatMap((b) => { const { w, h } = sizeOf(b), out = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([b.x + x, b.y + y]); return out; });

/** The village as it lies there: what is taken, and how far everything is from streets, buildings and fields. */
function layout(s) {
  const all = s.buildings.filter((b) => b.type !== 'greatbridge'), taken = new Uint8Array(W * H), put = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (cell(i, j) >= 0) taken[cell(i, j)] |= v; };
  // 1: walls and fields, 2: the two rows in front of a door, which stay free.
  for (const b of all) { const { w, h } = sizeOf(b); put(b.x, b.y, w, h, 1); put(b.x, b.y + h, w, 2, 2); }
  for (const p of s.plots) put(p.x, p.y, p.w, p.h, 1);
  const streets = [];
  for (let i = 0; i < W * H; i++) if (isStreet(s.ground[i])) streets.push([i % W, Math.floor(i / W)]);
  const heart = all.filter((b) => b.type !== 'dock');
  return {
    taken, homes: all.filter((b) => BUILDINGS[b.type].home), wells: all.filter((b) => b.type === 'well'),
    street: stepsTo(streets), built: stepsTo(tilesUnder(all)), farm: stepsTo(tilesUnder(all.filter((b) => BUILDINGS[b.type].fields))),
    x: middle(heart.map((b) => b.x + 2)), y: middle(heart.map((b) => b.y + 1)),
  };
}
/** Trees on the place of a building and in front of it, or -1 when it can't stand there. */
function roomFor(s, map, x, y, w, h, trees) {
  let n = 0;
  for (let dy = -1; dy < h + 2; dy++) for (let dx = -1; dx <= w; dx++) {
    const i = cell(x + dx, y + dy), inside = dx >= 0 && dx < w, mine = inside && dy >= 0 && dy < h;
    if (i < 0) return -1;
    // A tile of air on every side, and nobody's front door is built up.
    if (map.taken[i] & 1 || (mine && map.taken[i])) return -1;
    if (inside && dy >= 0 && (s.ground[i] === WATER || s.ground[i] === BRIDGE)) return -1;
    if (mine && isStreet(s.ground[i])) return -1;
    if (mine && !TREES.includes(s.plants[i]) && !flat(s.plants[i])) return -1;
    if (inside && dy >= 0 && TREES.includes(s.plants[i])) { if (!trees || s.stay[i]) return -1; n++; }
  }
  return n;
}
/**
 * The best place for a building, or null. near: what it should be close to, besides the village. r: what the steward is allowed to do.
 * rate: more or less points for a place, or null when it won't do. last: a slow check for the best ones only.
 */
function bestSpot(s, map, what, r, { rate = () => 0, last = () => true, heart = 0.35 } = {}) {
  const { w, h } = BUILDINGS[what], [dx, dy] = [BUILDINGS[what].door, h], far = r.wide ? WIDE : what === 'farm' ? FIELDS : NEAR, list = [];
  for (let y = 1; y < H - h - 2; y++) for (let x = 1; x < W - w - 1; x++) {
    const away = map.built(x + (w >> 1), y);
    if (away > far) continue;
    const trees = roomFor(s, map, x, y, w, h, r.trees);
    if (trees < 0) continue;
    const street = map.street(x + dx, y + dy);
    if (r.street && street > AT_STREET) continue;
    const more = rate(x, y);
    if (more === null) continue;
    list.push({ x, y, at: Math.hypot(x + w / 2 - map.x, y + h / 2 - map.y) * heart + Math.min(12, street) * 1.3 + away * 0.6 + trees * 0.8 + (what === 'farm' ? 0 : onSlope(x, y, w, h + 2)) + more });
  }
  // Where one place won't do, those right beside it won't either.
  const bad = [];
  for (const o of list.sort((a, b) => a.at - b.at)) {
    if (bad.some((b) => Math.abs(b.x - o.x) < 2 && Math.abs(b.y - o.y) < 2)) continue;
    if (fits(s, what, o.x, o.y, { trees: !!r.trees }).ok && last(o.x, o.y)) return { x: o.x, y: o.y };
    if (bad.push(o) > 80) return null;
  }
  return null;
}
/** Points for standing in line with another home: in the same row beside it, or right below or above it. */
function inLine(homes, x, y, w, h) {
  let best = 0;
  for (const b of homes) {
    const o = sizeOf(b), gap = Math.max(b.x - x - w, x - b.x - o.w), down = Math.abs(y + h - b.y - o.h);
    if (down === 0 && gap >= 1 && gap <= 2) best = Math.max(best, 7 - gap);
    else if (b.x === x && down >= 4 && down <= 6) best = Math.max(best, 3);
  }
  return best;
}
/** A place for a new home, and one for a well if none is near. */
export function homeSite(s, r) {
  const map = layout(s), { w, h } = BUILDINGS.hut, wet = (x, y) => map.wells.some((b) => Math.hypot(b.x - x, b.y - y) <= WELL_NEAR);
  const rate = (x, y) => -inLine(map.homes, x, y, w, h) + Math.max(0, 5 - map.farm(x + 2, y + 1)) * 1.5;
  const at = bestSpot(s, map, 'hut', r, { rate: (x, y) => (wet(x, y) ? rate(x, y) : null) });
  if (at) return { at };
  const dry = r.wells && bestSpot(s, map, 'hut', r, { rate });
  if (!dry) return null;
  // The well leaves the place of the home free.
  for (let y = dry.y - 1; y < dry.y + h + 2; y++) for (let x = dry.x - 1; x <= dry.x + w; x++) if (cell(x, y) >= 0) map.taken[cell(x, y)] |= 1;
  const well = bestSpot(s, map, 'well', { ...r, street: false }, { heart: 0, rate: (x, y) => { const d = Math.hypot(x - dry.x, y - dry.y); return d <= WELL_NEAR - 2 ? d : null; } });
  return well ? { at: dry, well } : null;
}
/** A place for a well that gives water to a farm. serves: whether it is close enough there. */
export function wellSite(s, r, farm, serves) {
  return bestSpot(s, layout(s), 'well', { ...r, street: false, wide: true }, { heart: 0.05, rate: (x, y) => (Math.hypot(x - farm.x, y - farm.y) < 24 && serves(x, y) ? Math.hypot(x - farm.x - 2, y - farm.y - 2) * 0.5 : null) });
}
/** A place for a farm with room for a good plot beside it. water: whether there is enough of it. */
export function farmSite(s, r, water) {
  const map = layout(s), barns = ready(s, 'barn');
  // Free tiles in every rectangle from the corner, to see open land at a glance.
  const sums = new Int32Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) { const i = cell(x, y); if (!map.taken[i] && flat(s.plants[i]) && ![WATER, BRIDGE].includes(s.ground[i]) && !isStreet(s.ground[i]) && !outside(s, x, y)) row++; sums[(y + 1) * (W + 1) + x + 1] = sums[y * (W + 1) + x + 1] + row; }
  const open = (x0, y0, x1, y1) => { const a = Math.max(0, x0), b = Math.max(0, y0), c = Math.min(W, x1), d = Math.min(H, y1); return sums[d * (W + 1) + c] - sums[b * (W + 1) + c] - sums[d * (W + 1) + a] + sums[b * (W + 1) + a]; };
  const at = (x, y) => ({ id: -1, type: 'farm', level: 0, x, y });
  // A plot within reach of the farm that leaves the farm and the rows at its door free.
  const field = (x, y) => {
    const { x: mx, y: my, r: reach } = reachOf(at(x, y)), R = Math.floor(reach);
    return FIELD.some(([w, h]) => { for (let b = y - R; b < y + R; b++) for (let a = x - R; a < x + R; a++) if ((a >= x + 6 || a + w < x || b >= y + 5 || b + h < y) && a > 0 && b > 0 && open(a, b, a + w, b + h) === w * h && Math.hypot(Math.max(Math.abs(a - mx), Math.abs(a + w - mx)), Math.max(Math.abs(b - my), Math.abs(b + h - my))) <= reach) return true; return false; });
  };
  return bestSpot(s, map, 'farm', r, {
    rate: (x, y) => { const free = open(x - 8, y - 9, x + 13, y + 12); return free < 70 ? null : Math.min(...barns.map((b) => Math.hypot(b.x - x, b.y - y)), 60) * 0.3 - Math.min(260, free) * 0.06; },
    last: (x, y) => field(x, y) && water(at(x, y)),
  });
}
/** A place for another barn, close to the fields and to a street. */
export const barnSite = (s, r) => { const map = layout(s); return bestSpot(s, map, 'barn', r, { rate: (x, y) => Math.min(20, map.farm(x + 2, y + 1)) * 0.4 }); };
