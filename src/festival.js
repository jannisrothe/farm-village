// A festival: a place in the first village for a few hours, where people eat, dance and look on. Nothing stays behind.
import { cell, W, WATER, BRIDGE, TREES, chance } from './map.js';
import { WOOD, grown, ways, buildingAt, plotAt, outside, flat, go, doorOf, ready, seasonOf, touch, regroup, BUILDINGS } from './rules.js';

export const FEASTS = {
  spring: { name: 'Maypole dance', middle: 'maypole' },
  summer: { name: 'Summer fire', middle: 'bonfire' },
  autumn: { name: 'Harvest festival', middle: 'crown' },
  winter: { name: 'Winter market', middle: 'wintertree' },
};
/** How long it lasts in hours, how big the place is, where its middle is, and how wide the dance is. */
export const LASTS = 9, PLACE = { w: 9, h: 8 }, MIDDLE = [4, 3], RING = [2.2, 1.6];
// Two long tables, three tiles each. The outer tiles stay free all around, so the place never shuts anyone in.
export const TABLES = [[1, 6], [5, 6]];
const DANCERS = 10, TURN = 5.5;
/** Tiles of the place nobody can walk through. */
export const stands = (f) => [[f.x + MIDDLE[0], f.y + MIDDLE[1]], ...TABLES.flatMap(([x, y]) => [0, 1, 2].map((n) => [f.x + x + n, f.y + y]))];
/** Whether this tile belongs to the festival that is on. */
export const atFeast = (s, x, y) => !!s.party && s.place === 'home' && x >= s.party.x && y >= s.party.y && x < s.party.x + PLACE.w && y < s.party.y + PLACE.h;

// What grows wild may make way for a festival, but no tree you want to keep.
const WILD = [...TREES, 'bush', 'berry', 'rock', 'stump'];
const known = new WeakMap();
/** The best place for a festival, or null: close to the middle of the village, with few wild plants in the way. Flowers and streets don't matter. */
export function feastPlace(s) {
  const nav = ways(s);
  if (!known.has(nav)) known.set(nav, findPlace(s));
  return known.get(nav);
}
function findPlace(s) {
  const at = s.buildings.find((b) => BUILDINGS[b.type].shop && b.built >= 1) ?? ready(s, 'barn')[0] ?? s.buildings[0], FAR = 45, N = FAR * 2 + 1;
  if (!at) return null;
  // Sums over all tiles further up and left, so that every place is counted in four steps.
  const shut = new Int32Array((N + 1) ** 2), wild = new Int32Array((N + 1) ** 2), high = new Int32Array((N + 1) ** 2), left = at.x - FAR, top = at.y - FAR;
  const count = (sums, x, y, h = PLACE.h) => sums[(y + h) * (N + 1) + x + PLACE.w] - sums[y * (N + 1) + x + PLACE.w] - sums[(y + h) * (N + 1) + x] + sums[y * (N + 1) + x];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = left + x, b = top + y, i = cell(a, b), grows = i >= 0 && !flat(s.plants[i]), k = (y + 1) * (N + 1) + x + 1;
    const no = i < 0 || s.ground[i] === WATER || s.ground[i] === BRIDGE || (grows && (!WILD.includes(s.plants[i]) || s.stay[i])) || outside(s, a, b) || buildingAt(s, a, b) || plotAt(s, a, b);
    for (const [sums, n] of [[shut, no], [wild, grows], [high, grows || buildingAt(s, a, b)]]) sums[k] = (n ? 1 : 0) + sums[k - 1] + sums[k - N - 1] - sums[k - N - 2];
  }
  // Houses and trees right in front would hide the tables.
  const FRONT = 3, spots = [];
  for (let y = 0; y + PLACE.h + FRONT <= N; y++) for (let x = 0; x + PLACE.w <= N; x++) if (!count(shut, x, y)) { const n = count(wild, x, y); spots.push({ x: left + x, y: top + y, wild: n, far: Math.hypot(left + x + PLACE.w / 2 - at.x - 1, top + y + PLACE.h / 2 - at.y - 1) + n * 3 + count(high, x, y + PLACE.h, FRONT) * 1.5 }); }
  // People have to get there from the barn.
  const [bx, by] = doorOf(ready(s, 'barn')[0] ?? at);
  return spots.sort((a, b) => a.far - b.far).slice(0, 60).find((o) => go(s, { x: bx, y: by, way: [] }, o.x, o.y, true)) ?? null;
}
export function startFeast(s, at) {
  for (const [i] of Object.entries(s.plants).filter(([i, kind]) => !flat(kind) && i % W >= at.x && i % W < at.x + PLACE.w && i / W >= at.y && i / W < at.y + PLACE.h)) {
    if (TREES.includes(s.plants[i])) { const n = Math.floor(WOOD * grown(s, i)); s.wood += n; s.made.wood = (s.made.wood ?? 0) + n; }
    delete s.plants[i]; delete s.young[i]; delete s.chop[i];
  }
  s.party = { x: at.x, y: at.y, season: seasonOf(s).id, from: s.hour, till: s.hour + LASTS };
  touch(); regroup(s);
}
/** Looked at in every step: once it is over, everyone goes back to work. */
export function feastOver(s) {
  if (!s.party || s.hour < s.party.till) return;
  s.party = null;
  for (const p of s.people) if (p.task?.type === 'party') { p.task = null; p.way = []; p.pause = 0; }
  touch();
}
/** Places for guests: first a few dancers and eaters, then those who look on. */
export function places(f) {
  const list = [], at = (x, y, act, dir) => list.push({ x: f.x + x, y: f.y + y, act, dir });
  const eat = TABLES.flatMap(([x, y]) => [0, 1, 2].flatMap((n) => [[x + n, y - 1, 'eat', 'down'], [x + n, y + 1, 'eat', 'up']]));
  const dance = Array.from({ length: DANCERS }, (_, n) => { const a = (n / DANCERS) * Math.PI * 2; return [Math.round(MIDDLE[0] + Math.cos(a) * RING[0]), Math.round(MIDDLE[1] + Math.sin(a) * RING[1]), 'dance', 'down']; });
  for (let n = 0; n < Math.max(eat.length, dance.length); n++) for (const o of [dance[n], eat[n]]) if (o) at(...o);
  for (const y of [1, 2, 3, 4]) { at(0, y, 'watch', 'right'); at(PLACE.w - 1, y, 'watch', 'left'); }
  for (const x of [1, 6, 7]) at(x, 0, 'watch', 'down');
  return list;
}
/** Sends someone to the festival. Whoever finds no place there goes on working. */
export function toFeast(s, p) {
  const f = s.party;
  if (!f || s.place !== 'home' || f.till - s.hour < 1) return false;
  const taken = new Set(s.people.filter((q) => q !== p && q.task?.type === 'party').map((q) => q.task.n)), list = places(f), n = list.findIndex((_, i) => !taken.has(i));
  if (n < 0 || !go(s, p, list[n].x, list[n].y)) return false;
  p.task = { type: 'party', n, ...list[n], key: `party${n}` }; p.left = 0;
  return true;
}
/** Where a dancer is right now, on the ring around the middle. */
const onRing = (f, n, hour) => { const a = (n / 2 / DANCERS) * Math.PI * 2 + (hour - f.from) * TURN; return [f.x + MIDDLE[0] + Math.cos(a) * RING[0], f.y + MIDDLE[1] + Math.sin(a) * RING[1]]; };
/** What someone does who has arrived. */
export function celebrate(s, p, dt) {
  const f = s.party, t = p.task;
  if (!f) { p.task = null; return; }
  // Those who look on or eat stand a little apart from the squares, or they would look like soldiers.
  const off = (n) => chance(t.n, n, 77) - 0.5;
  const [x, y] = t.act === 'dance' ? onRing(f, t.n, s.hour) : t.act === 'eat' ? [t.x + off(1) * 0.3, t.y] : [t.x + off(1) * 0.8, t.y + off(2) * 0.6], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy), step = Math.min(d, (t.act === 'dance' ? 26 : 8) * dt);
  if (d > 0.001) { p.x += (dx / d) * step; p.y += (dy / d) * step; }
  if (t.act !== 'dance') { p.dir = t.dir; return; }
  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
export const hoursLeft = (s) => (s.party ? Math.max(0, s.party.till - s.hour) : 0);
/** Evening comes to every festival but the one in spring. */
export const lampsLit = (s) => !!s.party && s.party.season !== 'spring';
