// Paints the ground in blocks of 8 by 8 tiles, so that only changed blocks are painted again.
import { W, H, cell, chance, WATER, FIELD, BRIDGE, TRAIL, BRICK, FLAGS, TILES, paved, regionAt, heightsIn } from './map.js';

const T = 32; // painted pixels per tile
export const BLOCK = 8;
const LOOKS = {
  spring: { grass: [[126, 146, 38], [138, 157, 42], [149, 166, 46], [164, 177, 54]], blade: [92, 116, 30], tip: [190, 198, 78], leaf: null },
  summer: { grass: [[104, 134, 40], [116, 146, 42], [130, 156, 46], [148, 168, 54]], blade: [76, 106, 30], tip: [190, 192, 84], leaf: null },
  autumn: { grass: [[150, 136, 46], [162, 146, 50], [174, 155, 54], [188, 167, 62]], blade: [118, 106, 36], tip: [212, 186, 90], leaf: [[196, 98, 34], [216, 142, 44], [170, 66, 32]] },
  winter: { grass: [[206, 216, 222], [218, 226, 230], [228, 234, 236], [238, 242, 242]], blade: [176, 178, 158], tip: [198, 200, 184], leaf: null, snow: true },
};
// Every land has grass of its own shade.
const SHADE = { hills: [1.05, 0.99, 0.9], forest: [0.8, 0.9, 0.88], delta: [0.93, 1.04, 0.95], south: [0.88, 0.95, 0.9], shore: [0.95, 0.97, 1] };
const STONE = [[214, 178, 116], [203, 165, 103], [222, 189, 130], [194, 155, 98]];
const SOIL = [[128, 80, 42], [118, 72, 37], [138, 88, 47]];

// Soft noise from 0 to 1, size in painted pixels.
function noise(x, y, size, n) {
  const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v);
  const s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
  return (chance(i, j, n) * (1 - a) + chance(i + 1, j, n) * a) * (1 - b) + (chance(i, j + 1, n) * (1 - a) + chance(i + 1, j + 1, n) * a) * b;
}
const near = (ground, x, y, test) => {
  const u = x / T - 0.5, v = y / T - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const at = (cx, cy) => (test(ground[cell(Math.max(0, Math.min(W - 1, cx)), Math.max(0, Math.min(H - 1, cy)))]) ? 1 : 0);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
};
const isWater = (g) => g === WATER || g === BRIDGE, isRoad = paved, isTrail = (g) => g === TRAIL, isField = (g) => g === FIELD;

/** What the closest paved tile is laid with. */
function layer(ground, x, y) {
  const i = Math.floor(x / T), j = Math.floor(y / T), u = x / T - i < 0.5 ? -1 : 1, v = y / T - j < 0.5 ? -1 : 1;
  for (const [a, b] of [[0, 0], [u, 0], [0, v], [u, v]]) { const g = ground[cell(i + a, j + b)]; if (isRoad(g)) return g; }
  return 0;
}
const shade = (c, t) => c.map((n) => n + t);
const PAVING = {
  // Bricks in rows, every other row moved by half a brick.
  [BRICK]: (x, y) => {
    const row = Math.floor(y / 5), sx = x + (row % 2) * 5, n = chance(Math.floor(sx / 10), row, 51);
    if (y % 5 === 4 || sx % 10 === 9) return [122, 74, 50];
    return shade(n < 0.3 ? [176, 94, 62] : n < 0.7 ? [190, 106, 70] : [164, 84, 56], y % 5 === 0 ? 14 : 0);
  },
  // Large light slabs of different widths.
  [FLAGS]: (x, y) => {
    const row = Math.floor(y / 11), sx = x + Math.floor(chance(row, 0, 52) * 16), two = Math.floor(sx / 32), cut = 12 + Math.floor(chance(two, row, 53) * 9), at = sx - two * 32, right = at >= cut;
    if (y % 11 === 10 || at === cut || at === 31) return [150, 138, 116];
    return shade([[214, 204, 182], [224, 214, 192], [204, 194, 172], [218, 206, 180]][Math.floor(chance(two * 2 + right, row, 54) * 4)], y % 11 === 0 ? 12 : chance(x >> 1, y >> 1, 55) > 0.94 ? -12 : 0);
  },
  // A star in every tile, with a dark band where tiles meet.
  [TILES]: (x, y) => {
    const a = Math.abs((x % T) - 15.5), b = Math.abs((y % T) - 15.5), far = a + b, grain = chance(x >> 1, y >> 1, 56) > 0.9 ? -8 : 0;
    if (a > 15 || b > 15) return [112, 84, 62];
    if (far < 5) return shade([222, 176, 84], grain);
    if (far < 12) return shade([176, 88, 62], grain);
    if (far < 13) return [112, 84, 62];
    if (far < 20) return shade([228, 212, 178], grain);
    if (far < 21) return [150, 124, 92];
    return shade(a > 12 && b > 12 ? [92, 116, 122] : [204, 180, 138], grain);
  },
};

// Hills rise in up to three terraces. Their banks are seen from the front.
const BANK = 24;
export const terrace = (h) => (h <= 0 ? 0 : h < 0.34 ? 1 : h < 0.66 ? 2 : 3);
/** The terrace of every pixel of a block, with some rows above and below it. Null on flat land. */
function terraces(bx, by, height) {
  const size = BLOCK * T, rows = size + BANK * 2;
  if (!height || regionAt(bx * BLOCK + BLOCK - 1, by * BLOCK) !== 'hills') return null;
  const out = new Uint8Array(size * rows); let any = false;
  for (let j = 0; j < rows; j++) for (let i = 0; i < size; i++) {
    const x = (bx * size + i), y = (by * size + j - BANK), h = height(x / T, y / T);
    if (h > 0 && (out[j * size + i] = terrace(h + (noise(x, y, 30, 41) - 0.5) * 0.09 + (noise(x, y, 7, 42) - 0.5) * 0.03))) any = true;
  }
  return any ? out : null;
}
/** The colour of a bank: a grassy lip, a dry stone wall, dark ground at its foot. null: no bank here. */
function bank(levels, size, px, py, x, y, snow) {
  const at = (d) => levels[(py + BANK + d) * size + px], here = at(0);
  let d = 0;
  while (d < BANK && at(-d) <= here) d++;
  if (d >= BANK || !d) return null;
  if (d > BANK - 5) return snow ? [150, 158, 164] : [74, 84, 30];
  if (d < 4) return snow ? [246, 249, 249] : [104, 112, 34];
  const row = Math.floor((y - Math.floor(noise(x, 0, 24, 43) * 3)) / 5), sx = x + (row % 2) * 5 + Math.floor(chance(row, 0, 44) * 4), stone = Math.floor(sx / 10), t = chance(stone, row, 45);
  if (((sx % 10) + 10) % 10 === 0 || y % 5 === 0) return [92, 72, 52];
  const c = t < 0.12 && !snow ? [116, 122, 56] : t < 0.45 ? [168, 146, 112] : t < 0.75 ? [184, 162, 126] : [150, 128, 98];
  return y % 5 === 1 ? c.map((n) => n + 16) : c;
}

/** The colours of one block. ground: at least the fields of the block and those around it. */
export function pixels(ground, look, bx, by) {
  const size = BLOCK * T, d = new Uint8ClampedArray(size * size * 4);
  const { grass, blade, tip, leaf, snow } = LOOKS[look];
  // Which kinds of ground lie in or around this block. Most blocks are grass only.
  const has = { water: false, road: false, field: false, trail: false };
  for (let y = by * BLOCK - 1; y <= (by + 1) * BLOCK; y++) for (let x = bx * BLOCK - 1; x <= (bx + 1) * BLOCK; x++) { const g = ground[cell(x, y)]; if (isWater(g)) has.water = true; if (isRoad(g)) has.road = true; if (isTrail(g)) has.trail = true; if (isField(g)) has.field = true; }
  // The slow swell of light and dark grass is measured on every fourth pixel only.
  const n4 = size / 4, swell = new Float32Array(n4 * n4);
  for (let j = 0; j < n4; j++) for (let i = 0; i < n4; i++) swell[j * n4 + i] = noise(bx * size + i * 4, by * size + j * 4, 46, 1) * 0.6 + noise(bx * size + i * 4, by * size + j * 4, 13, 2) * 0.4;
  const land = Array.from(swell, (n, k) => SHADE[regionAt(bx * BLOCK + (k % n4) * 4 / T + (n - 0.5) * 5, by * BLOCK + Math.floor(k / n4) * 4 / T + (n - 0.5) * 5)]);
  const height = heightsIn(bx * BLOCK - 2, by * BLOCK - 2, (bx + 1) * BLOCK + 2, (by + 1) * BLOCK + 2), levels = terraces(bx, by, height);
  // Light comes from the upper left, so slopes to the lower right lie in shade.
  const light = levels && Float32Array.from(swell, (_, k) => { const x = bx * BLOCK + (k % n4) * 4 / T, y = by * BLOCK + Math.floor(k / n4) * 4 / T; return 1 + Math.max(-0.2, Math.min(0.16, (height(x + 0.7, y) - height(x - 0.7, y)) * 0.7 + (height(x, y + 0.7) - height(x, y - 0.7)) * 0.8)); });
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = bx * size + px, y = by * size + py;
    let col = null, laid = 0;
    const wob = has.water || has.road ? (noise(x, y, 9, 11) - 0.5) * 0.3 + (noise(x, y, 4, 12) - 0.5) * 0.12 : 0;
    if (has.water) {
      const w = near(ground, x, y, isWater) + wob;
      if (w > 0.5) {
        const wave = noise(x * 0.6, y * 1.6, 7, 21);
        col = w < 0.56 ? [52, 92, 82] : w < 0.66 ? [112, 182, 160] : wave > 0.72 ? [104, 182, 166] : wave < 0.24 ? [54, 128, 124] : [70, 150, 138];
      } else if (w > 0.4) col = w > 0.46 ? [78, 62, 34] : chance(x >> 2, y >> 2, 4) > 0.45 ? [176, 156, 108] : [148, 124, 78];
    }
    if (!col && has.road) {
      const r = near(ground, x, y, isRoad) + wob * 0.8;
      if (r > 0.44) {
        if (has.trail && near(ground, x, y, isTrail) > r * 0.5) {
          // Trodden earth with a few pebbles.
          const n = noise(x, y, 6, 14) + (chance(x >> 1, y >> 1, 15) - 0.5) * 0.3;
          col = r < 0.5 ? [138, 112, 52] : chance(x >> 2, y >> 1, 16) > 0.965 ? [214, 188, 140] : n < 0.4 ? [160, 118, 66] : n < 0.66 ? [174, 131, 76] : [188, 146, 88];
        } else if (r < 0.49) col = [110, 84, 40];
        else if ((laid = layer(ground, x, y)) >= BRICK) col = PAVING[laid](x, y);
        else {
          // Cobbles: the closest of the scattered middles, a joint where two are equally close.
          const s = 7, i = Math.floor(x / s), j = Math.floor(y / s);
          let one = 99, two = 99, id = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const mx = (i + dx + 0.2 + 0.6 * chance(i + dx, j + dy, 31)) * s, my = (j + dy + 0.2 + 0.6 * chance(i + dx, j + dy, 32)) * s;
            const far = Math.hypot(x - mx, (y - my) * 1.15);
            if (far < one) { two = one; one = far; id = chance(i + dx, j + dy, 33); } else if (far < two) two = far;
          }
          col = two - one < 1.1 ? [160, 120, 70] : STONE[Math.floor(id * 4)];
          if (r < 0.56 && two - one >= 1.1 && id > 0.5) col = [172, 140, 78];
        }
      }
    }
    if (!col && has.field) {
      const f = near(ground, x, y, isField) + (noise(x, y, 5, 13) - 0.5) * 0.1;
      if (f > 0.42) {
        if (f < 0.5) col = [84, 54, 28];
        else {
          const row = y % 16;
          col = snow && row > 9 && chance(x >> 2, y >> 1, 17) > 0.35 ? [204, 204, 204] : row < 2 ? [92, 56, 29] : row < 4 ? [106, 65, 34] : row > 12 ? [150, 98, 54] : SOIL[Math.floor(chance(x >> 1, y >> 1, 5) * 3)];
        }
      }
    }
    if (!col && levels) col = bank(levels, size, px, py, x, y, snow);
    if (!col) {
      const n = swell[(py >> 2) * n4 + (px >> 2)] + (chance(x >> 1, y >> 1, 3) - 0.5) * 0.16;
      col = grass[n < 0.36 ? 0 : n < 0.5 ? 1 : n < 0.66 ? 2 : 3];
      // Little blades of grass, in a loose pattern.
      const gx = Math.floor(x / 9), gy = Math.floor(y / 7), r = chance(gx, gy, 6);
      if (r < (snow ? 0.1 : 0.42)) {
        const ax = x - gx * 9 - Math.floor(r * 10), ay = y - gy * 7 - 1;
        if (ay >= 0 && ay < 4 && ((ax === 0 && ay > 1) || (ax === 2 && ay >= 0) || (ax === 4 && ay > 1))) col = ay < 1 || (ax !== 2 && ay === 2) ? tip : blade;
      } else if (leaf && r > 0.93) { const ax = x - gx * 9 - 3, ay = y - gy * 7 - 2; if (ax >= 0 && ay >= 0 && ax < 3 && ay < 2) col = leaf[Math.floor(chance(gx, gy, 7) * 3)]; }
      const tone = !snow && land[(py >> 2) * n4 + (px >> 2)];
      const step = levels ? levels[(py + BANK) * size + px] : 0;
      if (step) {
        // Higher ground is lighter, with a bright rim where it drops away to the back.
        const rim = levels[(py + BANK - 2) * size + px] < step, up = rim ? 1.2 : light[(py >> 2) * n4 + (px >> 2)] + step * 0.03;
        col = [Math.min(255, col[0] * up), Math.min(255, col[1] * up), col[2] * (rim ? 1.1 : 1)];
      }
      if (tone) col = [Math.min(255, col[0] * tone[0]), Math.min(255, col[1] * tone[1]), Math.min(255, col[2] * tone[2])];
    }
    const k = (py * size + px) * 4;
    d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
  }
  return d;
}
function paint(canvas, d) {
  // Without memory for pictures there is no context.
  canvas.getContext('2d')?.putImageData(new ImageData(d, BLOCK * T, BLOCK * T), 0, 0);
}

// Blocks that were not on the screen for the longest time give their picture to new ones, so a tour of the whole valley takes no more memory than this.
const blocks = new Map(), asked = new Map(), AT_ONCE = 6;
export const KEPT = 120;
export const forget = () => { blocks.clear(); asked.clear(); };
// Painting takes a while, so a helper does it in the background. Browsers without one paint here, one block for each picture.
let helper = null, alone = typeof Worker === 'undefined';
function send(job) {
  if (alone) return false;
  try {
    if (!helper) {
      helper = new Worker(new URL('./ground-worker.js', import.meta.url), { type: 'module' });
      helper.onmessage = ({ data: { key, mark, look, d } }) => { if (asked.get(key) !== mark) return; asked.delete(key); lay(key, mark, look, d); };
      helper.onerror = () => { alone = true; helper = null; asked.clear(); };
    }
    helper.postMessage(job); return true;
  } catch { alone = true; helper = null; asked.clear(); return false; }
}
/** Puts finished colours into the picture of a block. */
function lay(key, mark, look, d) {
  let b = blocks.get(key);
  if (!b) {
    const old = blocks.size >= KEPT ? blocks.keys().next().value : undefined;
    b = { canvas: blocks.get(old)?.canvas ?? Object.assign(document.createElement('canvas'), { width: BLOCK * T, height: BLOCK * T }) };
    blocks.delete(old);
  }
  paint(b.canvas, d);
  Object.assign(b, { mark, look, version: null });
  blocks.set(key, b);
  return b;
}
/** The painted block, or null when there is none yet. fresh.left: how many may be painted right here in this frame, fresh.now: without the helper. fresh.old: what comes back is out of date, ask again. */
export function block(ground, look, bx, by, fresh) {
  const key = by * 100 + bx, b = blocks.get(key);
  if (b) { blocks.delete(key); blocks.set(key, b); }
  if (b && b.look === look && b.version === fresh.version) return b.canvas;
  let mark = look;
  const tiles = {};
  for (let y = by * BLOCK - 1; y <= (by + 1) * BLOCK; y++) for (let x = bx * BLOCK - 1; x <= (bx + 1) * BLOCK; x++) { const i = cell(x, y), n = ground[i] ?? 0; mark += n; if (i >= 0) tiles[i] = n; }
  if (b && b.mark === mark) { b.version = fresh.version; b.look = look; return b.canvas; }
  if (!fresh.now && (asked.get(key) === mark || (!alone && asked.size >= AT_ONCE))) { fresh.old = true; return b?.canvas ?? null; }
  if (!fresh.now && send({ key, mark, tiles, look, bx, by })) { asked.set(key, mark); fresh.old = true; return b?.canvas ?? null; }
  if (!fresh.now && fresh.left <= 0) { fresh.old = true; return b?.canvas ?? null; }
  fresh.left--;
  const done = lay(key, mark, look, pixels(ground, look, bx, by));
  done.version = fresh.version;
  return done.canvas;
}
