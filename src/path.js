// Shortest way over the map. Roads count less than grass, so people like to use them.
import { W, H, cell, WATER, ROAD, BRIDGE, FIELD, TRAIL } from './map.js';

export const cost = (g) => (g === ROAD || g === BRIDGE ? 1 : g === TRAIL ? 1.2 : g === FIELD ? 1.9 : 1.6);

/** Carts keep to streets and trails. Where these lead all the way, almost no detour is too long for them, elsewhere they still use them as far as they go. */
const OFF = { street: 30, part: 10 };
const paved = (g) => g === ROAD || g === BRIDGE || g === TRAIL;

/** nav: { walls: blocked tiles, area: tile to fenced plot, gates: 'from>to' steps that lead through a gate }. */
const passes = (nav, a, b) => nav.area.get(a) === nav.area.get(b) || nav.gates.has(`${a}>${b}`);

/** Way from one tile to another as a list of [x, y] without the start, or null. The goal itself may be blocked if near is true: the way then ends beside it. cart: 'street' if streets or trails lead there, 'part' if not, null on foot. */
export function route(ground, nav, from, to, near = false, cart = null) {
  const price = (n) => (cart && !paved(ground[n]) ? OFF[cart] : cost(ground[n]));
  const start = cell(...from), goal = cell(...to);
  if (start < 0 || goal < 0) return null;
  const done = (i) => i === goal || (near && Math.abs((i % W) - to[0]) + Math.abs(Math.floor(i / W) - to[1]) === 1);
  if (done(start)) return [];
  const best = new Map([[start, 0]]);
  const back = new Map();
  const heap = [[0, start]];
  const push = (item) => {
    let i = heap.push(item) - 1;
    while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const p = (i - 1) >> 1; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[i][0] <= heap[c][0]) break;
        [heap[i], heap[c]] = [heap[c], heap[i]]; i = c;
      }
    }
    return top;
  };
  const box = nav.box, free = (x, y) => { const i = cell(x, y); return i >= 0 && (!box || (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3])) && ground[i] !== WATER && !nav.walls.has(i); };
  while (heap.length) {
    const [, i] = pop();
    if (done(i)) {
      const way = [];
      for (let at = i; at !== start; at = back.get(at)) way.push([at % W, Math.floor(at / W)]);
      return way.reverse();
    }
    const x = i % W, y = Math.floor(i / W), so = best.get(i);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy, n = cell(nx, ny);
      if (!free(nx, ny) && !(n === goal && !near)) continue;
      if (dx && dy && !(free(nx, y) && free(x, ny) && [n, cell(nx, y), cell(x, ny)].every((c) => nav.area.get(c) === nav.area.get(i)))) continue;
      if (!(dx && dy) && !passes(nav, i, n)) continue;
      // On a street a cart takes the corner and doesn't cut it.
      const cuts = cart && dx && dy && paved(ground[i]) && paved(ground[n]) && !(paved(ground[cell(nx, y)]) && paved(ground[cell(x, ny)])) ? 3 : 0;
      const total = so + (price(n) + (nav.inside?.has(n) ? 1 : 0)) * (dx && dy ? 1.414 : 1) + cuts;
      if (total >= (best.get(n) ?? Infinity) - 1e-9) continue;
      best.set(n, total); back.set(n, i);
      push([total + Math.max(0, Math.hypot(nx - to[0], ny - to[1]) - 1), n]);
    }
  }
  return null;
}
