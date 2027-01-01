// Large projects: something for the whole valley. Each is built in three parts, and every part needs goods first.
import { cell, riverAt, ROAD_Y, WATER, BRIDGE, ROAD, HOME_H, TREES, MARKS } from './map.js';
import { GOODS, OUTSIDE } from './data.js';
import { DAY, book, buildingAt, plotAt, touch, news, capital } from './rules.js';
import { reserveOf } from './village.js';

// needs: coins pay for what no village can make, such as stone, glass and brass.
export const PROJECTS = {
  observatory: { gives: 'One knowledge point every day, and more customers', parts: [
    { name: 'Foundations', needs: { coins: 8000, wood: 80, planks: 30, bricks: 60 } },
    { name: 'The tower', needs: { coins: 6000, planks: 120, bread: 80 } },
    { name: 'Dome and telescope', needs: { coins: 18000, linen: 30, soup: 40 } }] },
  garden: { gives: 'Every harvest in the valley is of better quality, and more customers', parts: [
    { name: 'Beds and walls', needs: { coins: 7000, wood: 60, bricks: 60 } },
    { name: 'Iron and glass', needs: { coins: 20000, bread: 100 } },
    { name: 'Plants from every field', needs: { coins: 5000, strawberry: 40, flax: 40, pumpkin: 40, leek: 40 } }] },
  greatbridge: { gives: 'A second way across the river, and many more customers', parts: [
    { name: 'The piers', needs: { coins: 10000, wood: 120, bricks: 100, bread: 60 } },
    { name: 'The arches', needs: { coins: 15000, planks: 160, soup: 40 } },
    { name: 'Deck and lanterns', needs: { coins: 12000, planks: 60, clothes: 10, jam: 30 } }] },
};
export const partOf = (b) => {
  const part = PROJECTS[b.type]?.parts[b.part ?? 0] ?? null;
  // old: a part that was started while projects still cost a tenth.
  return part && b.old === (b.part ?? 0) ? { ...part, needs: { ...part.needs, coins: part.needs.coins / 10 } } : part;
};
/** What the current part still lacks. */
export const lacking = (b) => Object.entries(partOf(b)?.needs ?? {}).map(([k, n]) => [k, n - (b.given?.[k] ?? 0)]).filter(([, n]) => n > 0);
export const supplied = (b) => !lacking(b).length;
export const wonders = (s) => Object.keys(s.wonders ?? {}).length;
const PURSE = 40;
/** What the village could give right now. Families keep what they need. */
export const spare = (s, k) => Math.max(0, Math.floor(k === 'coins' ? s.coins - PURSE : OUTSIDE.includes(k) ? s[k] : s.goods[k].n - reserveOf(s, k)));
/** Brings everything to the site that is needed and can be spared. Returns what was given. */
export function give(s, b) {
  const out = [];
  for (const [k, n] of lacking(b)) {
    const m = Math.min(n, spare(s, k));
    if (m <= 0) continue;
    if (k === 'coins') book(s, 'Large projects', -m); else if (k in s) s[k] -= m; else s.goods[k].n -= m;
    (b.given ??= {})[k] = (b.given[k] ?? 0) + m; out.push([k, m]);
  }
  return out;
}
/** The builders have worked on a project. Returns true when a part, or all of it, is done. */
export function advance(s, b) {
  const part = b.part ?? 0;
  if (b.built < (part + 1) / 3 - 1e-9) return false;
  b.part = part + 1; b.given = {};
  if (b.part < 3) { news.push({ kind: 'done', text: `${GOODS_NAME[b.type]}: ${PROJECTS[b.type].parts[part].name.toLowerCase()} finished. Now it needs goods for ${PROJECTS[b.type].parts[b.part].name.toLowerCase()}.` }); return true; }
  b.built = 1; b.since = s.hour;
  (s.wonders ??= {})[b.type] = Math.floor(s.hour / DAY) + 1;
  if (b.type === 'greatbridge') for (let x = b.x; x < b.x + 8; x++) { const i = cell(x, b.y + 1); s.ground[i] = s.ground[i] === WATER ? BRIDGE : ROAD; }
  touch();
  news.push({ kind: 'wonder', type: b.type, last: wonders(s) === Object.keys(PROJECTS).length });
  return true;
}
const GOODS_NAME = { observatory: 'Observatory', garden: 'Botanical garden', greatbridge: 'Great bridge' };

// ---------- the great bridge ----------
const LONG = 8;
/** Where the bridge starts when its deck lies in row y + 1. */
export const bridgeX = (y) => Math.round(riverAt(y + 1) - 3.5);
export function bridgeFits(s, x, y) {
  const no = (why) => ({ ok: false, why });
  if (s !== capital(s) || x !== bridgeX(y) || y < 3 || y > HOME_H - 6) return no('Has to cross the river');
  if (Math.abs(y + 1 - ROAD_Y) < 7) return no('Too close to the old bridge');
  for (let b = y; b < y + 3; b++) for (let a = x - 1; a <= x + LONG; a++) {
    const i = cell(a, b), end = a < x || a >= x + LONG;
    if (end && b !== y + 1) continue;
    if (buildingAt(s, a, b)) return no('Something stands there');
    if (plotAt(s, a, b)) return no('A plot is there');
    if (s.ground[i] === WATER) { if (end || a === x || a === x + LONG - 1) return no('The river is too wide here'); continue; }
    if (TREES.includes(s.plants[i])) return no('A tree is in the way');
    if (MARKS[s.plants[i]] || MARKS[s.plants[i - 1]] || MARKS[s.plants[i + 1]]) return no('Something stands there');
  }
  return { ok: true };
}
