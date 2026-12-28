// Which wild animals live in the valley. Nobody buys them: they come when there is a place for them, and leave when it is gone.
import { W, TREES } from './map.js';
import { seen } from './valley.js';

const trees = (n) => n.oak + n.beech + n.pine + n.birch + n.blossom;
const flowers = (n) => n.daisies + n.pink + n.blue;
// count: how many live here. next: what would bring one more.
export const ANIMALS = {
  butterfly: { name: 'Butterflies', max: 10, count: (n) => flowers(n) / 30, at: ['daisies', 'pink', 'blue'], likes: 'Flowers' },
  rabbit: { name: 'Rabbits', max: 8, count: (n) => (n.bush + n.fern / 3 + n.berry * 10) / 25, at: ['bush', 'berry', 'fern'], likes: 'Bushes, ferns and berry bushes' },
  robin: { name: 'Robins', max: 8, count: (n) => trees(n) / 190 + n.nestbox, at: ['nestbox', 'birch', 'blossom', 'beech'], likes: 'Trees and nest boxes' },
  squirrel: { name: 'Squirrels', max: 6, count: (n) => (n.oak + n.beech) / 100, at: ['oak', 'beech'], likes: 'Oaks and beeches' },
  deer: { name: 'Deer', max: 7, count: (n) => trees(n) / 220 + (trees(n) > 200 ? n.rack : 0), at: ['rack', 'pine', 'oak'], likes: 'Large woods and hay racks' },
  hedgehog: { name: 'Hedgehogs', max: 4, count: (n) => Math.min(n.den, (n.bush + n.berry * 2) / 4), at: ['den', 'bush'], likes: 'A log den, with bushes around' },
  fox: { name: 'Foxes', max: 3, count: (n) => Math.min(n.den / 2, n.pine / 60), at: ['den', 'pine'], likes: 'Two log dens and many pines' },
  duck: { name: 'Wild ducks', max: 6, count: (n) => n.pond * 2, at: ['pond'], likes: 'A pond' },
};
const KINDS = [...TREES, 'daisies', 'pink', 'blue', 'bush', 'fern', 'berry', 'nestbox', 'rack', 'den', 'pond'];

/** From 0 to 1. More places than animals need still count a little, so that a felled wood always shows in the score. */
const plenty = (full) => (full <= 1 ? 0.8 * full : 0.8 + 0.2 * Math.min(1, (full - 1) / 1.5));
/** For every kind of animal: how many live here and where they like to be. */
export function nature(s) {
  const n = Object.fromEntries(KINDS.map((k) => [k, 0])), spots = {};
  for (const [i, kind] of Object.entries(s.plants)) if (kind in n && !s.young[i] && seen(s, i % W, Math.floor(i / W))) { n[kind]++; (spots[kind] ??= []).push([i % W, Math.floor(i / W)]); }
  for (const v of s.villages) for (const b of v.buildings) if (b.type === 'pond' && b.built >= 1) { n.pond++; (spots.pond ??= []).push([b.x + 0.5, b.y + 0.6]); }
  return Object.fromEntries(Object.entries(ANIMALS).map(([k, a]) => [k, { n: Math.min(a.max, Math.floor(a.count(n))), share: plenty(a.count(n) / a.max), spots: a.at.flatMap((t) => spots[t] ?? []) }]));
}
/** The wildlife score, 0 to 100: half for how many kinds live here, half for how many animals there is room for. Every felled tree counts. */
export function scoreOf(list) { const all = Object.values(list); return Math.round((50 * all.filter((a) => a.n > 0).length) / all.length + (50 * all.reduce((n, a) => n + a.share, 0)) / all.length); }
let last = {};
/** The same for the rules, counted anew four times an hour. */
export function wild(s) {
  const at = Math.floor(s.hour * 4);
  if (last.plants !== s.plants || last.at !== at) { const list = nature(s); last = { plants: s.plants, at, list, score: scoreOf(list) }; }
  return last;
}
/** How far animals go from the place they like, in tiles. */
export const ROAM = 7;
/** The kinds of animals that live close to a home or a plot. */
export const closeTo = (s, { x, y, w, h }, kinds = Object.keys(ANIMALS)) => { const { list } = wild(s); return kinds.filter((k) => list[k].n > 0 && list[k].spots.some(([a, b]) => Math.hypot(Math.max(x - a, 0, a - x - w + 1), Math.max(y - b, 0, b - y - h + 1)) <= ROAM)); };
/** Nature lovers who come in a day, by the score. */
export const LOVERS = [[75, 4], [50, 2], [25, 1]];
export const loversOf = (score) => LOVERS.find(([from]) => score >= from)?.[1] ?? 0;
/** From this score on new families come sooner, and below the other one nobody likes it here. */
export const LIVELY = 50, BARE = 25;
/** What butterflies add to a fruit harvest. */
export const POLLEN = 1.2;
