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

/** For every kind of animal: how many live here and where they like to be. */
export function nature(s) {
  const n = Object.fromEntries(KINDS.map((k) => [k, 0])), spots = {};
  for (const [i, kind] of Object.entries(s.plants)) if (kind in n && !s.young[i] && seen(s, i % W, Math.floor(i / W))) { n[kind]++; (spots[kind] ??= []).push([i % W, Math.floor(i / W)]); }
  for (const v of s.villages) for (const b of v.buildings) if (b.type === 'pond' && b.built >= 1) { n.pond++; (spots.pond ??= []).push([b.x + 0.5, b.y + 0.6]); }
  return Object.fromEntries(Object.entries(ANIMALS).map(([k, a]) => [k, { n: Math.min(a.max, Math.floor(a.count(n))), spots: a.at.flatMap((t) => spots[t] ?? []) }]));
}
export const species = (s) => Object.values(nature(s)).filter((a) => a.n > 0).length;
