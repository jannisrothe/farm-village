// Shortest way over the map. Roads count less than grass, so people like to use them.
import { W, H, cell, WATER, BRIDGE, FIELD, TRAIL, isStreet } from './map.js';

export const cost = (g) => (isStreet(g) || g === BRIDGE ? 1 : g === TRAIL ? 1.2 : g === FIELD ? 1.9 : 1.6);

/** Carts keep to streets and trails. Where these lead all the way, almost no detour is too long for them, elsewhere they still use them as far as they go. */
const OFF = { street: 30, part: 10 };
const paved = (g) => isStreet(g) || g === BRIDGE || g === TRAIL;

/** nav: { walls: blocked tiles, area: tile to fenced plot, gates: 'from>to' steps that lead through a gate }.
    The same as flat lists with one number for every tile, because looking for a way asks for thousands of tiles.
    shut: blocked or outside the box. area: 0 for open land, otherwise a number for every plot. */
export function gridOf(nav) {
  if (nav.grid) return nav.grid;
  const shut = new Uint8Array(W * H), area = new Int32Array(W * H), inside = new Uint8Array(W * H), ids = new Map();
  if (nav.box) { const [x0, y0, x1, y1] = nav.box; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i - x) / W; if (x < x0 || y < y0 || x > x1 || y > y1) shut[i] = 1; } }
  for (const i of nav.walls) if (i >= 0) shut[i] = 1;
  for (const i of nav.inside ?? []) if (i >= 0) inside[i] = 1;
  for (const [i, id] of nav.area) { if (!ids.has(id)) ids.set(id, ids.size + 1); if (i >= 0) area[i] = ids.get(id); }
  return (nav.grid = { shut, area, inside });
}
const best = new Float64Array(W * H), back = new Int32Array(W * H);

/** Way from one tile to another as a list of [x, y] without the start, or null. The goal itself may be blocked if near is true: the way then ends beside it. cart: 'street' if streets or trails lead there, 'part' if not, null on foot. */
export function route(ground, nav, from, to, near = false, cart = null) {
  const start = cell(...from), goal = cell(...to), [tx, ty] = to;
  if (start < 0 || goal < 0) return null;
  const done = (i) => i === goal || (near && Math.abs((i % W) - tx) + Math.abs(Math.floor(i / W) - ty) === 1);
  if (done(start)) return [];
  const { shut, area, inside } = gridOf(nav), off = cart && OFF[cart];
  best.fill(Infinity); best[start] = 0;
  // A heap in two lists: how far, and which tile.
  const far = [0], tile = [start];
  const push = (d, n) => {
    let i = far.length;
    while (i) { const p = (i - 1) >> 1; if (!(far[p] > d)) break; far[i] = far[p]; tile[i] = tile[p]; i = p; }
    far[i] = d; tile[i] = n;
  };
  const pop = () => {
    const top = tile[0], d = far.pop(), n = tile.pop(), size = far.length;
    if (size) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= size) break;
        if (c + 1 < size && far[c + 1] < far[c]) c++;
        if (d <= far[c]) break;
        far[i] = far[c]; tile[i] = tile[c]; i = c;
      }
      far[i] = d; tile[i] = n;
    }
    return top;
  };
  const free = (i) => !shut[i] && ground[i] !== WATER;
  while (far.length) {
    const i = pop();
    if (done(i)) {
      const way = [];
      for (let at = i; at !== start; at = back[at]) way.push([at % W, Math.floor(at / W)]);
      return way.reverse();
    }
    const x = i % W, y = (i - x) / W, so = best[i], here = area[i], street = cart && paved(ground[i]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = i + dy * W + dx;
      if (!free(n) && !(n === goal && !near)) continue;
      const wide = dx && dy, a = i + dx, b = i + dy * W;
      if (wide) { if (!free(a) || !free(b) || area[n] !== here || area[a] !== here || area[b] !== here) continue; }
      else if (area[n] !== here && !nav.gates.has(`${i}>${n}`)) continue;
      // On a street a cart takes the corner and doesn't cut it.
      const cuts = street && wide && paved(ground[n]) && !(paved(ground[a]) && paved(ground[b])) ? 3 : 0;
      const total = so + ((cart && !paved(ground[n]) ? off : cost(ground[n])) + inside[n]) * (wide ? 1.414 : 1) + cuts;
      if (total >= best[n] - 1e-9) continue;
      best[n] = total; back[n] = i;
      push(total + Math.max(0, Math.hypot(nx - tx, ny - ty) - 1), n);
    }
  }
  return null;
}
