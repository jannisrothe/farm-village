// Draws the valley. Knows nothing about rules beyond reading the state.
import { W, H, cell, chance, WATER, GRASS, TREES, paved, riverAt, armAt, onWater, regionAt, MARKS, ROAD_Y } from './map.js';
import { BUILDINGS, byGlass, mixOf, DRY, changed, grown, reachOf, seasonOf, ways, outputsOf, sellers, isShop, customersAt, HALL, STALLS, LODGE_REACH, WELL_NEAR, seen, treesOn, shapeOf, sizeOf, troubleOf, spent, wellsOf, farmsAt, shopOf, doorOf, FEASTS, MIDDLE, TABLES, lampsLit } from './rules.js';
import { PROJECTS } from './projects.js';
import { problem, charm, offersUp } from './village.js';
import { nature } from './nature.js';
import { works } from './upgrades.js';
import { block, forget as repaint, BLOCK, KEPT } from './ground.js';

export const ZOOMS = [24, 32, 48, 64, 96];
export const camera = { x: 28, y: 24.6, tile: 64, want: 64 };
let atlas, places, solid;
// Sides and backs of buildings lie in a second picture, which loads while the game already runs.
let turned = null, turnedSolid = null;
const pic = (name) => (places[name].turned ? turned : atlas);
/** Which pixels are painted, for precise clicks. */
function painted(image) {
  // A strip at a time: the whole picture at once would need a hundred megabytes for a moment.
  const wide = image.width, STRIP = 256, c = Object.assign(document.createElement('canvas'), { width: wide, height: STRIP }).getContext('2d', { willReadFrequently: true }), out = new Uint8Array(wide * image.height);
  for (let y = 0; y < image.height; y += STRIP) {
    const n = Math.min(STRIP, image.height - y); c.clearRect(0, 0, wide, STRIP); c.drawImage(image, 0, y, wide, n, 0, 0, wide, n);
    const d = c.getImageData(0, 0, wide, n).data; for (let i = 0; i < wide * n; i++) out[y * wide + i] = d[i * 4 + 3] > 0 ? 1 : 0;
  }
  return out;
}
async function loadTurned() {
  const more = await (await fetch('assets/turned.json?v=2')).json(), image = new Image();
  image.src = 'assets/turned.webp?v=2';
  await image.decode();
  turnedSolid = painted(image); turned = image;
  for (const [name, at] of Object.entries(more)) places[name] = Object.assign(at, { turned: true });
}
/** Only villages with a building that could not be turned back to the front need these drawings. */
let asked = false;
const needTurned = (s) => { if (asked || !s.villages.some((v) => v.buildings.some((b) => b.face))) return; asked = true; loadTurned().catch((e) => console.warn('No turned buildings', e)); };
export async function loadArt() {
  places = await (await fetch('assets/atlas.json?v=4')).json();
  places.farmersmarket = places.market;
  const image = new Image();
  image.src = 'assets/atlas.webp?v=4';
  await image.decode();
  solid = painted(image); atlas = sheet(image);
}
/** A device short of memory can throw its pictures away. Then all of them are made again. */
async function revive() {
  asked = false; turned = null; winter = null;
  for (const kept of [shapes, posts, covers, snowed]) kept.clear();
  repaint();
  await loadArt();
  for (const c of document.querySelectorAll('canvas[data-icon]')) pictured(c, c.dataset.icon, c.width / 2);
}
// Shadows, smoke and lamplight are round spots on the same sheet as all other drawings. Freshly drawn shapes, or a picture of their own,
// made the graphics chip start over for every one of them, and a village has hundreds.
const SPOT = 256, SHADOW = 0, SMOKE = 1, GLOW = 2;
function sheet(image) {
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height + SPOT }), c = canvas.getContext('2d');
  c.drawImage(image, 0, 0);
  ['rgb(48,44,10)', 'rgb(250,244,226)'].forEach((colour, n) => { c.fillStyle = colour; c.beginPath(); c.arc((n + 0.5) * SPOT, image.height + SPOT / 2, SPOT / 2 - 2, 0, 7); c.fill(); });
  const x = (GLOW + 0.5) * SPOT, y = image.height + SPOT / 2, g = c.createRadialGradient(x, y, 0, x, y, SPOT / 2);
  g.addColorStop(0, 'rgb(255,190,90)'); g.addColorStop(0.25, 'rgba(240,150,60,.42)'); g.addColorStop(1, 'rgba(200,100,30,0)');
  c.fillStyle = g; c.fillRect(x - SPOT / 2, y - SPOT / 2, SPOT, SPOT);
  // Seeds in the furrows, for every crop: waiting and sown, in four ways to lie.
  Object.keys(SEED).forEach((crop, m) => { for (const plan of [0, 1]) for (let v = 0; v < 4; v++) {
    const [left, top] = seedAt(m, plan, v), [a, b] = SEED[crop];
    for (let n = 0; n < 12; n++) {
      const u = left + ((n % 6) + 0.3 + chance(m, v, 100 + n) * 0.5) * (64 / 6), w = image.height + top + (Math.floor(n / 6) * 0.5 + 0.2 + chance(m, v, 120 + n) * 0.14) * 64;
      c.fillStyle = '#4a2a12'; c.fillRect(u - 1, w + 1.6, 5.2, 2.8);
      c.fillStyle = n % 3 ? a : b; c.fillRect(u, w, 3.6, plan ? 3.6 : 2);
    }
  } });
  return canvas;
}
const seedAt = (m, plan, v) => { const n = m * 8 + plan * 4 + v; return [3 * SPOT + (n % 52) * 64, Math.floor(n / 52) * 64]; };
/** A picture of one drawing for buttons and cards. */
export function icon(name, size) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size * 2, height: size * 2 });
  canvas.style.width = canvas.style.height = `${size}px`; canvas.dataset.icon = name;
  pictured(canvas, name, size);
  return canvas;
}
function pictured(canvas, name, size) {
  const [x, y, w, h] = places[name], k = Math.min(size / w, size / h, 1);
  canvas.getContext('2d')?.drawImage(atlas, x, y, w, h, size - w * k, size - h * k, w * k * 2, h * k * 2);
}
// The outline of a drawing in one colour, kept for the next time.
const shapes = new Map();
function silhouette(name, [ox, oy, w, h], colour) {
  const key = `${name},${ox},${oy},${colour}`;
  if (!shapes.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d');
    c.drawImage(pic(name), places[name][0] + ox, places[name][1] + oy, w, h, 0, 0, w, h);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = colour; c.fillRect(0, 0, w, h);
    shapes.set(key, canvas);
  }
  return shapes.get(key);
}

// The posts of a gate: the post of the fence, twice as long. One of them carries a small wooden sign, drawn by itself.
const GATE = { w: 78, h: 104, post: 60 }, posts = new Map();
function gatePost(sign, snowy) {
  const key = `${sign},${snowy}`;
  if (!posts.has(key)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: GATE.w, height: GATE.h }), c = canvas.getContext('2d'), [px, py, w] = places.post, box = (colour, x, y, a, b) => { c.fillStyle = colour; c.fillRect(x, y, a, b); };
    if (sign) {
      // An arrow made of a plank, row by row. grow: 1 for the dark edge around it.
      const top = 17, high = 27, plank = (grow, colour) => { for (let y = -grow; y < high + grow; y++) { const tip = Math.round((high / 2 - Math.abs(y - (high - 1) / 2)) * 0.9); box(colour(y), 17 - tip - grow, top + y, 45 + tip + grow, 1); } };
      plank(2, () => '#2b0f02');
      plank(0, (y) => (y < 2 ? '#fff0b0' : y > high - 4 ? '#c07a34' : y % 7 === 5 ? '#dfa45a' : '#f3c988'));
      // A seedling and two lines of writing nobody can read.
      box('#4f7d2f', 20, top + 11, 2, 10); box('#6ea53d', 15, top + 7, 5, 4); box('#6ea53d', 22, top + 5, 5, 4); box('#4f7d2f', 17, top + 10, 3, 2); box('#4f7d2f', 22, top + 8, 3, 2);
      for (const [x, y, n] of [[32, 8, 9], [43, 8, 11], [32, 16, 13], [47, 16, 5]]) box('#6b3a17', x, top + y, n, 3);
      if (snowy) { box('#f4f7f8', 16, top - 3, 44, 4); box('#c3d2dc', 16, top + 1, 44, 1); }
      posts.set(key, canvas); return canvas;
    }
    // Top and foot as they are, the wood between them repeated, every other time upside down so that no seam shows.
    for (let y = 17, turn = false; y < GATE.h - 5; y += 31, turn = !turn) {
      const n = Math.min(31, GATE.h - 5 - y); c.save(); c.translate(GATE.post, turn ? y + n : y); if (turn) c.scale(1, -1);
      c.drawImage(atlas, px, py + (turn ? 48 - n : 17), w, n, 0, 0, w, n); c.restore();
    }
    c.drawImage(atlas, px, py, w, 17, GATE.post, 0, w, 17); c.drawImage(atlas, px, py + 48, w, 5, GATE.post, GATE.h - 5, w, 5);
    if (snowy) box('#f4f7f8', GATE.post + 3, 1, 12, 5);
    posts.set(key, canvas);
  }
  return posts.get(key);
}

// Snow on everything that faces the sky, painted once for every drawing.
const covers = new Map();
function snow(name) {
  if (!covers.has(name)) {
    const [px, py, w, h] = places[name], dots = places[name].turned ? turnedSolid : solid, canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d'), deep = Math.max(4, Math.min(13, h / 17));
    for (let x = 0; x < w; x++) for (let y = 0; y < h * 0.8; y++) if (dots[(py + y) * pic(name).width + px + x]) {
      const d = Math.round(deep * (0.55 + 0.5 * chance(x >> 2, h, 55) + 0.25 * chance(x >> 4, h, 56)));
      c.fillStyle = '#f4f7f8'; c.fillRect(x, y, 1, d); c.fillStyle = '#c3d2dc'; c.fillRect(x, y + d, 1, 2);
      break;
    }
    // Nothing outside the drawing itself.
    c.globalCompositeOperation = 'destination-in'; c.drawImage(pic(name), px, py, w, h, 0, 0, w, h);
    covers.set(name, canvas);
  }
  return covers.get(name);
}

// In winter everything is drawn from a copy of the sheet on which the snow lies already. It is given back in spring.
let winter = null;
const snowed = new Set();
function wintry(name) {
  if (!winter) {
    const copy = Object.assign(document.createElement('canvas'), { width: atlas.width, height: atlas.height }), c = copy.getContext('2d');
    // A device without room for a second sheet has a winter without snow on the roofs.
    if (c) c.drawImage(atlas, 0, 0);
    winter = c ? copy : atlas;
  }
  if (winter === atlas) return atlas;
  if (name && !snowed.has(name)) { snowed.add(name); winter.getContext('2d').drawImage(snow(name), places[name][0], places[name][1]); covers.delete(name); }
  return winter;
}

// Lit windows and lamps, and chimneys, as shares of the drawing's width and height.
const LIGHTS = { hut: [[0.35, 0.41], [0.52, 0.69], [0.81, 0.67]], hut2: [[0.41, 0.39], [0.22, 0.7], [0.62, 0.7], [0.86, 0.67]], hut3: [[0.35, 0.42], [0.62, 0.7]], yard: [[0.35, 0.38], [0.72, 0.66]],
  cottage: [[0.43, 0.3], [0.34, 0.55], [0.55, 0.55], [0.8, 0.52], [0.64, 0.82]], cottage2: [[0.38, 0.38], [0.21, 0.75], [0.62, 0.75], [0.84, 0.72]], cottage3: [[0.31, 0.32], [0.72, 0.32], [0.7, 0.72]],
  town: [[0.28, 0.35], [0.5, 0.35], [0.38, 0.6], [0.19, 0.81], [0.62, 0.81], [0.83, 0.48]], town2: [[0.19, 0.54], [0.41, 0.52], [0.62, 0.54], [0.26, 0.76], [0.54, 0.76]], town3: [[0.24, 0.43], [0.5, 0.43], [0.24, 0.64], [0.5, 0.64], [0.58, 0.82]],
  shop: [[0.66, 0.6], [0.81, 0.66], [0.42, 0.58]], shop2: [[0.31, 0.34], [0.5, 0.34], [0.15, 0.69], [0.7, 0.69], [0.83, 0.72], [0.42, 0.7]], market: [[0.02, 0.68], [0.87, 0.68], [0.3, 0.75], [0.6, 0.75]],
  lodge: [[0.28, 0.4], [0.2, 0.62]], sawmill: [[0.03, 0.55]], mill: [[0.5, 0.57], [0.23, 0.7], [0.79, 0.7]], bakery: [[0.29, 0.27], [0.46, 0.7], [0.68, 0.66]], foreman: [[0.36, 0.5], [0.18, 0.72], [0.48, 0.78]],
  inn: [[0.45, 0.32], [0.22, 0.65], [0.66, 0.65], [0.82, 0.38]], marketinn: [[0.47, 0.26], [0.29, 0.44], [0.68, 0.44], [0.335, 0.62], [0.64, 0.62]], picklehouse: [[0.32, 0.36], [0.13, 0.64]], brickworks: [[0.37, 0.35], [0.21, 0.68], [0.04, 0.61]], orchard: [[0.26, 0.29], [0.55, 0.61], [0.49, 0.61]], weaver: [[0.24, 0.38], [0.16, 0.73], [0.52, 0.34], [0.45, 0.7]], tailor: [[0.37, 0.27], [0.57, 0.65]], school: [[0.15, 0.57], [0.43, 0.52], [0.71, 0.57], [0.27, 0.76], [0.57, 0.76]], lantern: [[0.25, 0.42]],
  manor: [[0.18, 0.52], [0.69, 0.52], [0.18, 0.78], [0.69, 0.78], [0.42, 0.36]], manor2: [[0.13, 0.5], [0.48, 0.45], [0.8, 0.5], [0.3, 0.76], [0.74, 0.76]], manor3: [[0.18, 0.5], [0.7, 0.5], [0.18, 0.76], [0.7, 0.76]], steward: [[0.32, 0.42], [0.66, 0.42], [0.56, 0.8], [0.07, 0.76]],
  pastry: [[0.34, 0.32], [0.54, 0.7], [0.88, 0.63]], winery: [[0.36, 0.32], [0.42, 0.72], [0.89, 0.52]], joiner: [[0.35, 0.33], [0.42, 0.64], [0.11, 0.72]], drying: [[0.29, 0.38], [0.6, 0.65]], greenhouse: [[0.5, 0.55], [0.25, 0.68], [0.78, 0.65]], bath: [[0.14, 0.55], [0.51, 0.55], [0.69, 0.55]], dock: [[0.4, 0.38]], dock2: [[0.42, 0.5]],
  farm: [[0.3, 0.55]], farm2: [[0.2, 0.5], [0.55, 0.5], [0.9, 0.55]], observatory: [[0.32, 0.55], [0.63, 0.72], [0.83, 0.72], [0.5, 0.2]], garden: [[0.5, 0.35], [0.2, 0.6], [0.5, 0.7], [0.82, 0.6]], greatbridge: [[0.28, 0.12], [0.73, 0.12], [0.3, 0.45], [0.72, 0.45]] };
const CHIMNEY = { hut: [0.64, 0.02], hut2: [0.71, 0.02], yard: [0.73, 0.02], cottage: [0.74, 0.02], cottage2: [0.77, 0.02], cottage3: [0.75, 0.02], hut3: [0.69, 0.02], lodge: [0.35, 0.02], bakery: [0.6, 0.03], foreman: [0.72, 0.17], shop: [0.73, 0.02], shop2: [0.73, 0.02], town: [0.7, 0.03], town2: [0.73, 0.02], town3: [0.72, 0.02], oven: [0.27, 0.28], inn: [0.72, 0.02], marketinn: [0.78, 0.02], picklehouse: [0.72, 0.02], orchard: [0.7, 0.02], brickworks: [0.8, 0.02], weaver: [0.51, 0.02], tailor: [0.68, 0.02], manor: [0.68, 0.02], manor2: [0.73, 0.03], manor3: [0.73, 0.02], steward: [0.76, 0.08], pastry: [0.75, 0.02], winery: [0.7, 0.02], joiner: [0.72, 0.02], drying: [0.7, 0.02], bath: [0.75, 0.02], farm2: [0.75, 0.02], observatory: [0.8, 0.38] };
const CART = { salt: 'sacks', glass: 'planks', tea: 'sacks', nutcake: 'bread', lemon: 'sacks', spice: 'sacks', clay: 'sacks', jars: 'sacks', bricks: 'planks', cucumber: 'green', pickles: 'sacks', juice: 'sacks', potato: 'sacks', cherry: 'radish', pear: 'sacks', plum: 'radish', flatbread: 'bread', stew: 'sacks', bean: 'green', leek: 'green', cabbage: 'green', flax: 'green', strawberry: 'radish', pumpkin: 'sacks', flour: 'sacks', soup: 'sacks', jam: 'sacks', linen: 'sacks', clothes: 'sacks', grape: 'radish', apple: 'radish', mushroom: 'sacks', blueberry: 'radish', cake: 'bread', wine: 'sacks', furniture: 'planks', dried: 'sacks' };
const PILE = { clay: ['crate_clay', 1], jars: ['crate_jars', 1], bricks: ['crate_bricks', 1], pickles: ['crate_pickles', 1], juice: ['crate_juice', 1], planks: ['stack', 0.8], flatbread: ['crate_flatbread', 1], stew: ['crate_stew', 1], flour: ['crate_flour', 1], bread: ['crate_bread', 1], soup: ['crate_soup', 1], jam: ['crate_jam', 1], linen: ['crate_linen', 1], clothes: ['crate_clothes', 1], cake: ['crate_cake', 1], wine: ['crate_wine', 1], furniture: ['crate_furniture', 1.1], dried: ['crate_dried', 1] };
const CRATES = ['salt', 'glass', 'tea', 'nutcake', 'lemon', 'spice', 'jars', 'cucumber', 'pickles', 'juice', 'potato', 'flatbread', 'stew', 'cherry', 'pear', 'plum', 'radish', 'wheat', 'bean', 'leek', 'cabbage', 'strawberry', 'pumpkin', 'flax', 'bread', 'soup', 'jam', 'linen', 'clothes', 'grape', 'apple', 'mushroom', 'blueberry', 'cake', 'wine', 'furniture', 'dried'];
// People who work indoors are not drawn.
/** Work clothes for builders, sellers and carriers. Whoever has none in their size keeps their own. */
const CLOTHES = { yard: { man: 'builder' }, shop: { woman: 'seller' }, farmersmarket: { woman: 'seller' }, barn: { man: 'porter' }, dock: { man: 'porter' } };
const dressed = (n, p) => { const at = n.buildings.find((b) => b.id === p.job), who = CLOTHES[p.lead ? 'yard' : at?.type]?.[p.who], load = p.bag ? { basketSize: at?.tools?.cart ?? 0 } : null; return who || load ? { ...p, ...load, ...(who ? { who, look: who === 'seller' ? (p.look ?? 0) % 3 : 0 } : {}) } : p; };
const away = (p) => p.inside || p.trek || (['make', 'teach', 'tend'].includes(p.task?.type) && !p.way.length);
/** Whether someone is behind a door: at work in a workshop, also in the moments between two batches, or on the way through the shed of a farm. */
const indoors = (n, p) => {
  if (p.way.length) { const x = Math.round(p.x), y = Math.round(p.y); return !p.cart && n.buildings.some((b) => BUILDINGS[b.type].fields && b.built >= 1 && x >= b.x && x < b.x + BUILDINGS[b.type].w && y >= b.y && y < b.y + BUILDINGS[b.type].h); }
  if (p.cart || p.bag || p.basket || (p.task && p.task.type !== 'load')) return false;
  const at = n.buildings.find((b) => b.id === p.job);
  if (!at || at.built < 1 || !mixOf(at).length) return false;
  const [x, y] = doorOf(at); return Math.hypot(p.x - x, p.y - y) < 0.6;
};
// How everyone on the screen looks right now: show fades in and out at doors, x and y move people a little aside, so that many on one street don't walk inside each other.
const looks = new WeakMap();
let many = 0;
function looked(p, show, loose, dt) {
  let o = looks.get(p);
  if (!o) { const n = many++; looks.set(p, (o = { show: show ? 1 : 0, x: 0, y: 0, ax: ((n * 0.618) % 1 - 0.5) * 0.5, ay: ((n * 0.382) % 1 - 0.5) * 0.44 })); if (loose) { o.x = o.ax; o.y = o.ay; } }
  const k = Math.min(1, dt * 5), step = dt * 4;
  o.show = show ? Math.min(1, o.show + step) : Math.max(0, o.show - step);
  o.x += ((loose ? o.ax : 0) - o.x) * k; o.y += ((loose ? o.ay : 0) - o.y) * k;
  return o;
}
const lived = (b) => !BUILDINGS[b.type].tier || b.family;
const CHANGES = new Set([...TREES, 'bush']);
const HANDS = { sow: 0.34, water: 0.36, dig: 0.42, hammer0: 0.5, hammer1: 0.36, chop0: 0.55, chop1: 0.36 };
const GOLD = '#ffe9a0', RED = '#e2452c';
const BACK = { spring: '#4f6420', summer: '#47621f', autumn: '#6d5c22', winter: '#c9d4da' };
export const lookOf = (s, forced) => forced ?? seasonOf(s).id;
const front = (b) => (b.type === 'shop' ? ['shop', 'shop2', 'market'][Math.min(2, b.level ?? 0)] : b.type === 'farmersmarket' ? 'market' : ['barn', 'well', 'dock', 'farm'].includes(b.type) && b.level ? `${b.type}2` : b.type);

/** The drawing for the side that shows. Left is the right side mirrored. */
const facing = (name, face) => { const side = face ? `${name}${face === 2 ? '_back' : '_side'}` : name; return places[side] ? side : name; };
const drawn = (b) => facing(front(b), b.face);

/** Drawings for the map of the valley, always from the front. x, y: where they stand. */
// Cracks in the soil on a grid of 16 by 16: left, top, width, height.
const CRACKS = [[2, 3, 3, 1], [5, 4, 2, 1], [6, 5, 1, 3], [7, 8, 3, 1], [10, 9, 1, 3], [11, 12, 3, 1], [10, 6, 3, 1], [9, 7, 1, 1], [13, 5, 1, 1], [3, 10, 1, 3], [4, 9, 3, 1]];
export const small = {
  tree: (kind, look) => [`${kind}_${look}`, kind].find((name) => places[name]),
  house: (b) => (b.built >= 1 ? front(b) : 'site'),
  draw(c, name, x, y, k, white) { const at = places[name]; if (!at) return; const [u, v, w, h] = at; c.drawImage(white ? wintry(name) : atlas, u, v, w, h, x - (w * k) / 2, y - h * k, w * k, h * k); },
};

// ---------- wild animals: the rules say how many live here, the screen lets them roam ----------
const SPEED = { rabbit: 2.4, deer: 1.3, butterfly: 1.2, robin: 5, squirrel: 3, hedgehog: 0.5, fox: 1.7, duck: 0.35 };
const REST = { rabbit: 6, deer: 9, butterfly: 1, robin: 6, squirrel: 5, hedgehog: 4, fox: 7, duck: 4 };
const wild = [];
/** The same person, drawn a little aside. */
const beside = (q, p, o) => ({ ...q, x: p.x + o.x, y: p.y + o.y });
let counted = 0, homesOf = {};
function live(s, dt) {
  counted -= dt;
  if (counted <= 0) {
    counted = 2;
    homesOf = nature(s);
    for (const [kind, { n, spots }] of Object.entries(homesOf)) {
      const here = wild.filter((a) => a.kind === kind && !a.leaving);
      if (here.length < n && spots.length) { const spot = spots[kind === 'duck' ? here.length % spots.length : Math.floor(Math.random() * spots.length)], [x, y] = spot; wild.push({ kind, spot, x: x + 0.5, y: y + (kind === 'duck' ? 0 : 1.1), show: 0 }); }
      if (here.length > n) here.at(-1).leaving = true;
    }
  }
  const open = (x, y) => { const cx = Math.floor(x), cy = Math.floor(y), k = cell(cx, cy); return k >= 0 && s.ground[k] === GRASS && s.villages.every((n) => !ways(n).walls.has(k) && !ways(n).area.has(k)); };
  for (const a of [...wild]) {
    a.show = Math.max(0, Math.min(1, a.show + (a.leaving ? -dt : dt)));
    if (a.leaving && !a.show) { wild.splice(wild.indexOf(a), 1); continue; }
    a.wait = (a.wait ?? Math.random() * 4) - dt;
    const flies = a.kind === 'butterfly' || a.kind === 'robin';
    const shy = a.kind !== 'butterfly' && a.kind !== 'duck' && s.villages.some((n) => n.people.some((p) => !away(p) && Math.hypot(p.x + 0.5 - a.x, p.y + 0.8 - a.y) < 2.4));
    if (a.wait < 0 || (shy && !a.to)) {
      a.wait = 1.5 + Math.random() * REST[a.kind];
      const spots = homesOf[a.kind]?.spots ?? [];
      if (a.kind === 'duck') { const near = spots.find((p) => p[0] === a.spot[0] && p[1] === a.spot[1]) ?? spots[0]; if (near) a.to = [near[0] + 0.5 + (Math.random() - 0.5) * 0.9, near[1] + (Math.random() - 0.5) * 0.25]; } else {
        // Mostly wandering about, now and then back to a place it likes.
        const back = spots.length && Math.random() < 0.3 ? spots.reduce((b, p) => (Math.hypot(p[0] - a.x, p[1] - a.y) < Math.hypot(b[0] - a.x, b[1] - a.y) ? p : b)) : null;
        const r = back ? 1.4 : 4, x = (back ? back[0] + 0.5 : a.x) + (Math.random() - 0.5) * 2 * r, y = (back ? back[1] + 1 : a.y) + (Math.random() - 0.5) * 2 * r;
        if (open(x, y) && (flies || [0.25, 0.5, 0.75].every((k) => open(a.x + (x - a.x) * k, a.y + (y - a.y) * k)))) a.to = [x, y];
      }
    }
    if (!a.to) continue;
    const dx = a.to[0] - a.x, dy = a.to[1] - a.y, d = Math.hypot(dx, dy), step = SPEED[a.kind] * dt;
    if (Math.abs(dx) > 0.05) a.left = dx < 0;
    if (d <= step) { [a.x, a.y] = a.to; a.to = null; } else { a.x += (dx / d) * step; a.y += (dy / d) * step; }
  }
}

const bits = Array.from({ length: 46 }, (_, i) => ({ x: chance(i, 1), y: chance(i, 2), s: 0.5 + chance(i, 3), c: Math.floor(chance(i, 4) * 3) }));
const SEED = { cucumber: ['#f4ecd0', '#d9cfa2'], potato: ['#c99a5c', '#e0b878'], cherry: ['#d9b48a', '#b98a5c'], pear: ['#5b3a22', '#8a5c36'], plum: ['#a8744c', '#c9966a'], radish: ['#e8b98a', '#c98a5a'], wheat: ['#f3d98a', '#d9ae4c'], bean: ['#e9f0c4', '#b9c98a'], leek: ['#5b4a3a', '#8a745c'], cabbage: ['#6b4a3a', '#9a6e54'], strawberry: ['#f0d08a', '#d9a94c'], flax: ['#a8713c', '#d09a5c'], pumpkin: ['#fbf0d0', '#e3cf9a'], grape: ['#7a5a7c', '#a888a0'], apple: ['#6b3d22', '#96603a'], mushroom: ['#efe6d2', '#cbbfa4'], blueberry: ['#6f7fb0', '#99a6cc'] };
const SEEDS = Object.keys(SEED);
// The parts of a boat's picture that carry it: side view, bow right.
const SHIP = { right: 'side', left: 'side', down: 'down', up: 'up' };

/** How much the drawing is made easier for this device: 0 not at all, 1 only as many pixels as the drawings have, 2 also without petals, smoke and glints, 3 half the pixels. */
export const ease = { level: 0 };
// A new name, because everything got much faster: steps taken before that no longer say anything.
const EASE = 'farm-village-ease-2', gaps = [];
let began = 0;
// The next visit starts one step finer than the last one ended, in case it was only a busy moment.
try { ease.level = Math.max(0, Math.min(3, (+localStorage.getItem(EASE) || 0) - 1)); } catch { /* starts at 0 */ }
/** Called with the time since the last picture. Steps down when a second or two of pictures came too slowly. */
export function pacing(ms) {
  // Long gaps are a page in the background or a single hitch.
  if (ms > 900 || document.hidden) { gaps.length = 0; return; }
  // The first moments are spent on painting the ground.
  if ((began += ms) < 1500) return;
  gaps.push(ms);
  const sum = gaps.reduce((a, b) => a + b, 0);
  if (gaps.length < 8 || sum < 1500) return;
  const mid = [...gaps].sort((a, b) => a - b)[gaps.length >> 1]; gaps.length = 0;
  if (mid > 38 && ease.level < 3) { ease.level++; try { localStorage.setItem(EASE, ease.level); } catch { /* only for this visit */ } }
}

export function view(canvas) {
  const screen = canvas.getContext('2d', { alpha: false });
  // c: where the drawing goes, to the screen or into a tile. left, top: the corner of it in the valley, always a whole pixel.
  let c = screen, left0 = 0, top0 = 0, wide = 0, high = 0, dpr = 1, fine = 1, time = 0, hits = [], eve = 0, white = false;
  // depth: how far in front the thing lies that is being drawn. box: how much room it took. crop: only this part of the screen is painted.
  let depth = 0, box = null, crop = null, sites = new Map();
  const toScreen = (x, y) => [x * camera.tile - left0, y * camera.tile - top0];
  const toTile = (sx, sy) => [(sx - wide / 2) / camera.tile + camera.x, (sy - high / 2) / camera.tile + camera.y];
  function keep() {
    const mx = Math.min(W / 2, wide / 2 / camera.tile), my = Math.min(H / 2, high / 2 / camera.tile);
    camera.x = Math.max(mx, Math.min(W - mx, camera.x));
    camera.y = Math.max(my, Math.min(H - my, camera.y));
    left0 = Math.round((camera.x * camera.tile - wide / 2) * dpr) / dpr; top0 = Math.round((camera.y * camera.tile - high / 2) * dpr) / dpr;
  }
  function size() {
    dpr = fine = sharp();
    wide = canvas.clientWidth; high = canvas.clientHeight;
    canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr);
    // Every painted pixel becomes a whole number of screen pixels, or the browser smooths them.
    const k = (window.devicePixelRatio || 1) / dpr; canvas.style.imageRendering = k > 1 && k % 1 === 0 ? 'pixelated' : '';
  }
  /** How many pixels are painted for one of the page. Devices that can't keep up paint only as many as the drawings have, then half. */
  function sharp() {
    const full = Math.min(2, window.devicePixelRatio || 1);
    return !ease.level ? full : ease.level < 3 ? Math.min(full, Math.max(1, 64 / camera.want)) : Math.min(full, Math.max(0.5, 32 / camera.want));
  }
  size();
  new ResizeObserver(size).observe(canvas);
  canvas.addEventListener('contextrestored', () => revive().then(() => { fog = null; tiles.clear(); tags.clear(); }));

  /** x, y: the point on the ground in tiles. ax: which share of the drawing stands there. mark: colour of an outline. hit: what a click on it means. */
  function sprite(name, x, y, { ax = 0.5, flip = false, alpha = 1, part = null, grow = 1, lift = 0, mark = null, hit = null, cold = false } = {}) {
    const [px, py, pw, ph] = places[name];
    const [ox, oy, w, h] = part ?? [0, 0, pw, ph];
    const k = (camera.tile / 64) * grow, [sx, sy] = toScreen(x, y);
    const left = Math.round((sx - (flip ? 1 - ax : ax) * w * k) * dpr) / dpr, top = Math.round((sy - h * k - lift * camera.tile) * dpr) / dpr;
    if (left > wide || top > high || left + w * k < 0 || top + h * k < 0) return null;
    if (crop) return part2(name, px + ox, py + oy, w, h, left, top, k, { flip, alpha, mark, cold });
    const wider = mark ? Math.max(2, camera.tile / 24) : 0;
    room(left - wider, top - wider, w * k + wider * 2, h * k + wider * 2);
    if (hit) hits.push({ ...hit, left, top, k, w, h, flip, at: [px + ox, py + oy], name, depth });
    return whole(name, px + ox, py + oy, w, h, left, top, k, { flip, alpha, mark, cold });
  }
  function whole(name, u, v, w, h, left, top, k, { flip, alpha, mark, cold }) {
    const far = places[name].turned, from = far ? turned : white ? wintry(cold ? name : null) : atlas;
    // Most things are drawn just as they are, which needs no saved state.
    if (!flip && !mark) {
      const was = c.globalAlpha; c.globalAlpha = alpha;
      c.drawImage(from, u, v, w, h, left, top, w * k, h * k);
      if (far && cold && white) c.drawImage(snow(name), left, top, w * k, h * k);
      c.globalAlpha = was;
      return [left, top, w * k, h * k];
    }
    c.save();
    c.globalAlpha = alpha;
    if (flip) { c.translate(left + w * k, top); c.scale(-1, 1); } else c.translate(left, top);
    if (mark) {
      const shape = silhouette(name, [u - places[name][0], v - places[name][1], w, h], mark), t = Math.max(2, camera.tile / 24);
      for (let i = 0; i < 12; i++) c.drawImage(shape, Math.cos(i * 0.5236) * t, Math.sin(i * 0.5236) * t, w * k, h * k);
    }
    c.drawImage(from, u, v, w, h, 0, 0, w * k, h * k);
    if (far && cold && white) c.drawImage(snow(name), 0, 0, w * k, h * k);
    c.restore();
    return [left, top, w * k, h * k];
  }
  /** Notes how much room the thing takes that is being drawn. */
  function room(x, y, w, h) { if (!box) box = [x, y, x + w, y + h]; else { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + w); box[3] = Math.max(box[3], y + h); } }
  /** Only the piece of a drawing that lies in the crop. */
  function part2(name, u, v, w, h, left, top, k, { flip, alpha, mark, cold }) {
    const a = Math.max(left, crop[0]), b = Math.max(top, crop[1]), r = Math.min(left + w * k, crop[2]), d = Math.min(top + h * k, crop[3]);
    if (a >= r || b >= d) return null;
    const keep = crop;
    if (mark || (places[name].turned && white)) { clipped(() => { crop = null; const was = [hits, box]; hits = []; whole(name, u, v, w, h, left, top, k, { flip, alpha, mark, cold }); [hits, box] = was; crop = keep; }); return null; }
    const from = places[name].turned ? turned : white ? wintry(cold ? name : null) : atlas, was = c.globalAlpha, su = (flip ? left + w * k - r : a - left) / k, sw = (r - a) / k;
    c.globalAlpha = alpha;
    if (flip) { c.save(); c.translate(r, b); c.scale(-1, 1); c.drawImage(from, u + su, v + (b - top) / k, sw, (d - b) / k, 0, 0, r - a, d - b); c.restore(); } else c.drawImage(from, u + su, v + (b - top) / k, sw, (d - b) / k, a, b, r - a, d - b);
    c.globalAlpha = was;
    return null;
  }
  /** Paints with everything outside the crop cut away, for shapes that are no plain drawings. */
  function clipped(paint) {
    if (!crop) return paint();
    c.save(); c.beginPath(); c.rect(crop[0], crop[1], crop[2] - crop[0], crop[3] - crop[1]); c.clip(); paint(); c.restore();
  }
  /** What is drawn under this point, the frontmost first. */
  function hit(sx, sy) {
    let best = null;
    const look = (list, x, y) => {
      for (const o of list) {
        if (best && o.depth < best.depth) continue;
        let u = Math.floor((x - o.left) / o.k); const v = Math.floor((y - o.top) / o.k);
        if (u < 0 || v < 0 || u >= o.w || v >= o.h) continue;
        if (o.flip) u = Math.floor(o.w) - 1 - u;
        if ((places[o.name].turned ? turnedSolid : solid)[(o.at[1] + v) * pic(o.name).width + o.at[0] + u]) best = o;
      }
    };
    const [x, y] = [(sx + left0) / camera.tile, (sy + top0) / camera.tile], bx = Math.floor(x / BLOCK), by = Math.floor(y / BLOCK), t = tiles.get(by * 100 + bx);
    if (t) look(t.hits, (x - bx * BLOCK) * t.tile, (y - by * BLOCK) * t.tile);
    look(hits, sx, sy);
    // Trees on a building site belong to it until they are felled.
    return best?.kind === 'plant' && sites.has(best.ref) ? { ...best, kind: 'building', ref: sites.get(best.ref) } : best;
  }
  const shade = (x, y, rx, ry, a = 0.2) => { if (crop) return; const [sx, sy] = toScreen(x, y); if (sx < -200 || sy < -200 || sx > wide + 200 || sy > high + 200) return; const w = rx * camera.tile, h = ry * camera.tile; spot(SHADOW, sx, sy, w, h, a); };
  function spot(n, x, y, w, h, alpha) { if (x + w < 0 || y + h < 0 || x - w > wide || y - h > high) return; c.globalAlpha = alpha; c.drawImage(white ? wintry() : atlas, n * SPOT, atlas.height - SPOT, SPOT, SPOT, x - w, y - h, w * 2, h * 2); c.globalAlpha = 1; }

  /** ghost: what a tool would do. select: what is selected. hover: what the pointer is on. edit: a plot being changed. */
  function draw(s, dt, look, { ghost = null, select = null, hover = null, edit = null, layer = null, guide = null } = {}) {
    needTurned(s);
    if (sharp() !== fine) size();
    // Nothing to draw on, for example while a window is folded away.
    if (!canvas.width || !canvas.height) return;
    const calm = ease.level > 1;
    time += dt; hits = []; white = look === 'winter';
    if (!white && winter) { winter = null; snowed.clear(); }
    eve = Math.max(0, Math.min(1, eve + (s.evening || lampsLit(s) ? dt : -dt) / 2.5));
    camera.tile += (camera.want - camera.tile) * Math.min(1, dt * 14);
    if (Math.abs(camera.want - camera.tile) < 0.4) camera.tile = camera.want;
    keep();
    live(s, dt);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingEnabled = Math.round(camera.tile * dpr * 100) % 6400 !== 0;
    c.imageSmoothingQuality = calm ? 'low' : 'high';
    const [x0, y0] = toTile(0, 0), [x1, y1] = toTile(wide, high);
    ground(s, look, x0, y0, x1, y1, calm);
    const px = camera.tile / 32;
    // Glints drifting down the river.
    for (let i = 0; i < (calm ? 0 : 90); i++) {
      const y = (chance(i, 40) * H + time * 0.45 * (0.7 + chance(i, 41) * 0.6)) % H, x = riverAt(y) + (chance(i, 42) - 0.5) * 3;
      if (Math.abs(y - ROAD_Y - 0.5) < 1.3) continue;
      const [sx, sy] = toScreen(x + 0.5, y); if (sx < -40 || sy < -9 || sx > wide || sy > high) continue; const long = 3 + Math.floor(chance(i, 43) * 5);
      c.fillStyle = `rgba(214,240,216,${0.35 + 0.35 * Math.sin(time * 2 + i)})`; c.fillRect(sx, sy, long * px, px); c.fillRect(sx + 2 * px, sy + px, (long - 2) * px, px);
    }
    // And a few on the quiet arm and the lake.
    for (let i = 0; i < (calm ? 0 : 130); i++) {
      const u = (chance(i, 45) * 112 + time * 0.3) % 112, x = 48 + u, y = armAt(x) + (chance(i, 46) - 0.5) * (x > 102 && x < 134 ? 17 : 3);
      if (x < x0 - 1 || x > x1 || y < y0 - 1 || y > y1 || !onWater(Math.round(x), Math.round(y)) || !seen(s, Math.floor(x), Math.floor(y))) continue;
      const [sx, sy] = toScreen(x + 0.5, y + 0.5); if (sx < -40 || sy < -9 || sx > wide || sy > high) continue; const long = 3 + Math.floor(chance(i, 47) * 6);
      c.fillStyle = `rgba(214,240,216,${0.3 + 0.3 * Math.sin(time * 1.6 + i)})`; c.fillRect(sx, sy, long * px, px); c.fillRect(sx + 2 * px, sy + px, (long - 2) * px, px);
    }
    const things = [];
    const near = s.villages.filter((n) => n === s || n.buildings.some((b) => b.x > x0 - 14 && b.x < x1 + 14 && b.y > y0 - 14 && b.y < y1 + 14));
    const put = (y, paint) => things.push([y, paint]);
    // Whoever walks outside the screen is not drawn, with room for a cart.
    const onScreen = (p) => p.x > x0 - 3 && p.x < x1 + 2 && p.y > y0 - 2 && p.y < y1 + 3;
    const same = (o, kind, ref) => o && o.kind === kind && o.ref === ref;
    const mark = (kind, ref) => (same(select, kind, ref) ? GOLD : same(hover, kind, ref) ? hover.colour ?? '#fff6d8' : null);
    // Plots, trees, fences and finished buildings lie in the tiles already. Here comes what moves, what is marked, and what is being built.
    if (['road', 'trail', 'plot'].includes(ghost?.what) || select?.kind === 'plot') for (const n of near) for (const p of n.plots) if (ghost?.what || select.ref === p.id) pointer(ways(n).gate.get(p.id), put);
    // A boat passes under a bridge, so it is painted first.
    for (const b of [...s.boats, ...(s.ships ?? [])]) if (b.dock) put(Math.abs(b.y - ROAD_Y) < 4 || s.villages[0].buildings.some((o) => o.type === 'greatbridge' && Math.abs(b.y - o.y - 1) < 4) ? -7 : b.y + 0.9, () => boat(b));
    // The great bridge too: its deck lies on the ground, and people walk over it.
    for (const n of near) for (const b of n.buildings) if (b.type === 'greatbridge') put(-6, () => {
      const done = b.built >= 1, box = sprite(done ? 'greatbridge' : 'greatbridge0', b.x + 4, b.y + (done ? 3.4 : 3.1), { hit: { kind: 'building', ref: b.id }, mark: mark('building', b.id), alpha: done ? 1 : 0.75 + 0.25 * Math.min(1, b.built * 3) });
      if (box && !done) bar(box[0] + box[2] / 2, box[1] - 10, b.built);
    });
    sites = new Map(near.flatMap((n) => n.buildings.filter((b) => b.built < 1 && b.type !== 'greatbridge').flatMap((b) => treesOn(s, b.type, b.x, b.y, b.face).map((i) => [i, b.id]))));
    const plant = (i, colour) => { const x = i % W, y = (i - x) / W; if (s.plants[i] && onScreen({ x, y: Math.min(y, y1 + 2) }) && y < y1 + 5) put(y + 0.86, () => growing(s, look, i, { hit: { kind: 'plant', ref: i }, mark: colour })); };
    for (const o of [select, hover]) if (o?.kind === 'plant') plant(o.ref, mark('plant', o.ref));
    for (const [i, id] of sites) if (mark('building', id)) plant(i, mark('building', id));
    for (const k of new Set([...sites.keys(), ...Object.keys(s.chop).map(Number)])) { const x = k % W, y = (k - x) / W; if (s.plants[k] && s.plants[k] !== 'fence' && onScreen({ x, y }) && clear(s, x, y)) put(y + 0.9, () => sprite('icon_axe', x + 0.5 + leans(s, k), y + 0.3 + Math.sin(time * 3) * 0.05, { grow: 0.8 })); }
    for (const n of near) {
    for (const b of n.buildings) {
      if (b.type === 'greatbridge') continue;
      const { w, h } = sizeOf(b), base = b.y + h, colour = mark('building', b.id), own = { hit: { kind: 'building', ref: b.id }, mark: colour };
      if (b.x > x1 + 3 || b.x + w < x0 - 3 || b.y > y1 + 6 || base < y0 - 2) continue;
      if (b.type === 'farmersmarket') { stalls(n, b, put, mark, own, colour); continue; }
      if (b.type === 'shop' && b.built >= 1) { behind(n, b, put, mark); if (colour || b.work) shop(n, b, (y, _, paint) => put(y + 0.01, paint), own); continue; }
      if (colour || !rests(b)) put(base - 0.14, () => house(b, own));
      if (b.type === 'mill' && b.built >= 1) put(base - (b.face === 2 ? 0.16 : 0.13), () => sails(n, b, b.x + w / 2, base));
      if (b.type === 'barn' && b.built >= 1 && !n.people.some((p) => p.trip?.base === b.id)) put(base + 0.9, () => { shade(b.x + w - 1.1, base + 1.3, 0.55, 0.12); sprite('cart_side_empty', b.x + w - 1.1, base + 1.4); });
    }
    for (const p of n.people) if (onScreen(p) && !p.trek && !p.counter) {
      const o = looked(p, !away(p) && !indoors(n, p), p.way.length > 0, dt);
      if (o.show) put(p.y + o.y + (['chop', 'fell'].includes(p.task?.type) && !p.way.length ? 1.2 : 0.8), () => body(beside(dressed(n, p), p, o), { hit: { kind: 'person', ref: p }, mark: mark('person', p), alpha: o.show }));
    }
    }
    if (s.party && s.party.x < x1 + 3 && s.party.x + 12 > x0 && s.party.y < y1 + 4 && s.party.y + 11 > y0) feastOn(s.party, put, calm);
    for (const v of s.visitors) if (onScreen(v)) { const o = looked(v, true, v.way.length > 0, dt); put(v.y + o.y + 0.8, () => { const q = beside(v, v, o); body(q, { hit: { kind: 'visitor', ref: v }, mark: mark('visitor', v), alpha: o.show }); bubble(s, q); }); }
    for (const a of wild) {
      const alpha = a.show;
      if (a.kind === 'butterfly') { if (look === 'spring' || look === 'summer') put(a.y + 1.4, () => sprite(`butterfly${Math.floor(time * 9 + a.x) % 2}`, a.x, a.y, { lift: 0.5 + 0.18 * Math.sin(time * 4 + a.y), flip: a.left, alpha })); continue; }
      if (a.kind === 'duck') { put(a.y + 0.62, () => sprite('duck1', a.x, a.y + 0.42 + Math.sin(time * 2 + a.x) * 0.02, { flip: a.left, alpha, grow: 0.8 })); continue; }
      put(a.y, () => {
        const hop = a.to && (a.kind === 'rabbit' || a.kind === 'squirrel') ? Math.abs(Math.sin(time * 9)) * 0.14 : a.to && a.kind === 'robin' ? 0.9 : 0;
        const big = a.kind === 'deer' || a.kind === 'fox';
        shade(a.x, a.y, big ? 0.42 : 0.22, big ? 0.13 : 0.07);
        const frame = a.kind === 'deer' ? (!a.to && Math.floor(time / 4 + a.x) % 3 ? 1 : 0) : a.kind === 'hedgehog' ? (a.to ? Math.floor(time * 4) % 2 : 0) : a.kind === 'rabbit' ? (hop > 0.05 ? 1 : 0) : a.to ? 1 : 0;
        sprite(`${a.kind}${frame}`, a.x, a.y, { flip: a.left, lift: hop, alpha });
      });
    }
    // Doors that carts go to: gold with a street to the barn, pale without. On the ground, so that none lies on the roof of the house in front.
    for (const { x, y, on } of ghost?.doors ?? []) put(-5, () => { const [sx, sy] = toScreen(x, y), k = camera.tile; c.fillStyle = on ? 'rgba(255,205,70,.75)' : 'rgba(255,255,255,.3)'; c.fillRect(sx + 3, sy + 3, k - 6, k - 6); c.strokeStyle = on ? GOLD : '#fff6d8'; c.lineWidth = 3; c.strokeRect(sx + 3, sy + 3, k - 6, k - 6); room(sx, sy, k, k); });
    things.sort((a, b) => a[0] - b[0]);
    for (const [y, paint] of things) { depth = y; box = null; paint(); if (box) inFront(box, y); }
    // Over the scenery: on the ground, everything inside such a circle would have to be painted again in every picture.
    reaches(s, ghost, select);
    // Smoke from every chimney with someone living below. From far away a few puffs do.
    const puffs = camera.tile < 40 ? 4 : 7;
    for (const n of near) for (const b of n.buildings) {
      const name = drawn(b), share = places[name].turned ? (b.face === 1 ? 1 - places[name][4] : places[name][4]) : null, at = CHIMNEY[front(b)] && (share === null ? CHIMNEY[name] : [share, 0.02]);
      if (!at || b.built < 1 || !lived(b) || (['bakery', 'marketinn', 'orchard', 'picklehouse', 'brickworks', 'oven', 'inn'].includes(b.type) && !n.people.some((p) => p.job === b.id && p.task?.type === 'make'))) continue;
      const [, , w, h] = places[name], { w: bw, h: tall } = sizeOf(b), bh = isShop(b) ? 2 : tall;
      for (let i = 0; i < (calm ? 0 : puffs); i++) {
        const t = (time * 0.16 + i / puffs + b.id * 0.13) % 1, [sx, sy] = toScreen(b.x + bw / 2 + ((at[0] - 0.5) * w) / 64 + t * 0.7 + Math.sin(t * 7 + i) * 0.08, b.y + bh + 0.12 - ((1 - at[1]) * h) / 64 - t * 1.7);
        const q = (0.09 + t * 0.2) * camera.tile; spot(SMOKE, sx, sy, q, q, 0.55 * (1 - t));
      }
    }
    // Petals in spring, leaves in autumn, snow in winter.
    const tone = { autumn: ['#d8772c', '#e9ab3a', '#b44a26'], spring: ['#ffe3e6', '#fff6ee', '#f8c8d0'], winter: ['#ffffff', '#f2f7fa', '#ffffff'] }[look];
    if (tone && !calm) for (const b of bits) { const x = ((b.x + time * 0.012 * b.s + Math.sin(time * b.s + b.y * 9) * 0.01) % 1) * wide, y = ((b.y + time * (white ? 0.05 : 0.02) * b.s) % 1) * high, q = (look === 'spring' ? 2 : 3) * Math.max(1, camera.tile / 64); c.fillStyle = tone[b.c]; c.fillRect(x, y, white ? q : q * (1 + Math.abs(Math.sin(time * 2 * b.s))), q); }
    mist(s, x0, y0, x1, y1);
    if (layer) for (const n of near) layers(n, layer);
    light(s, near);
    for (const n of near) signs(n);
    owners(s, ghost, select);
    if (ghost) ghosts(ghost);
    if (guide) marked(guide, ghost);
    const chosen = select?.kind === 'plot' ? s.plots.find((p) => p.id === select.ref) : null;
    if (chosen) handles(edit?.box ?? chosen, edit ? edit.ok : true, px);
  }

  // ---------- boats and unexplored land ----------
  function boat(b) {
    const full = b.load.some((o) => o.n >= 1) ? 'full' : 'empty', side = SHIP[b.dir] === 'side', sway = Math.sin(time * 1.8 + b.id) * 0.03, sx = b.x + 0.5, sy = b.y + 0.95 + sway;
    // The water closes around the hull.
    sprite(`boat_${SHIP[b.dir]}_${full}`, sx, sy, { flip: b.dir === 'left', hit: { kind: 'boat', ref: b } });
    if (!b.way.length) return;
    const [x, y] = toScreen(sx, sy), t = camera.tile, beat = (time * 1.4) % 1;
    c.fillStyle = `rgba(226,246,230,${0.6 * (1 - beat)})`;
    for (const d of [-1, 1]) if (side) c.fillRect(x + (b.dir === 'left' ? 1 : -1) * (1.5 + beat * 0.6) * t, y - (0.28 + d * 0.14) * t, 0.4 * t, 2); else c.fillRect(x + d * (0.6 + beat * 0.25) * t - 0.1 * t, y - (b.dir === 'down' ? 1.6 + beat * 0.5 : 0.1 - beat * 0.5) * t, 0.2 * t, 2);
  }
  /** Whether anything of this tile can be seen through the mist. */
  const clear = (s, x, y) => seen(s, x, y) || seen(s, x - 2, y) || seen(s, x + 2, y) || seen(s, x, y - 2) || seen(s, x, y + 2);
  let fog = null, fogOf = '';
  /** Soft pixel clouds over every land that nobody has explored. */
  function mist(s, x0, y0, x1, y1) {
    const now = Object.keys(s.seen).sort().join(), Q = 8;
    if (fogOf !== now || !fog) {
      fogOf = now;
      fog = Object.assign(document.createElement('canvas'), { width: W * Q, height: H * Q });
      const f = fog.getContext('2d'), image = f.createImageData(W * Q, H * Q), d = image.data, wide = (W + 2), hid = new Float32Array(wide * (H + 2));
      const wave = (x, y, size, n) => { const u = x / size, w = y / size, i = Math.floor(u), j = Math.floor(w), q = (t) => t * t * (3 - 2 * t), a = q(u - i), b = q(w - j); return (chance(i, j, n) * (1 - a) + chance(i + 1, j, n) * a) * (1 - b) + (chance(i, j + 1, n) * (1 - a) + chance(i + 1, j + 1, n) * a) * b; };
      const shut = (x, y) => { const p = Math.max(0, Math.min(W - 1, x)), q = Math.max(0, Math.min(H - 1, y)); return seen(s, p, q) ? 0 : 1; };
      // How deep in the mist a tile lies: the share of hidden tiles around it.
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) n += shut(x + a, y + b); hid[y * wide + x] = n / 49; }
      const at = (x, y) => hid[Math.max(0, Math.min(H - 1, y)) * wide + Math.max(0, Math.min(W - 1, x))];
      for (let y = 0; y < H * Q; y++) for (let x = 0; x < W * Q; x++) {
        const u = (x + 0.5) / Q - 0.5, w = (y + 0.5) / Q - 0.5, i = Math.floor(u), j = Math.floor(w), p = u - i, q = w - j;
        const deep = (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
        if (!deep) continue;
        // Puffs of three sizes, flatter than high.
        const n = wave(x, y * 1.5, 46, 61) * 0.5 + wave(x, y * 1.4, 17, 62) * 0.32 + wave(x, y * 1.2, 6, 63) * 0.18, a = deep + (n - 0.5) * 1.1 * Math.min(1, (1 - deep) * 6), tone = n > 0.62 ? [232, 236, 222] : n > 0.5 ? [220, 226, 211] : n > 0.38 ? [207, 215, 199] : [195, 205, 189], k = (y * W * Q + x) * 4;
        d[k] = tone[0]; d[k + 1] = tone[1]; d[k + 2] = tone[2]; d[k + 3] = a > 0.62 ? 255 : a > 0.52 ? 205 : a > 0.43 ? 140 : a > 0.35 ? 70 : 0;
      }
      f.putImageData(image, 0, 0);
    }
    const u0 = Math.max(0, Math.floor(x0)), v0 = Math.max(0, Math.floor(y0)), u1 = Math.min(W, Math.ceil(x1)), v1 = Math.min(H, Math.ceil(y1)), [sx, sy] = toScreen(u0, v0), t = camera.tile;
    c.save(); c.imageSmoothingEnabled = false;
    c.drawImage(fog, u0 * Q, v0 * Q, (u1 - u0) * Q, (v1 - v0) * Q, sx, sy, (u1 - u0) * t, (v1 - v0) * t);
    c.restore();
  }

  // ---------- the farm shop ----------
  const placesAt = [[3], [2, 4], [1, 3, 5]], spotsOf = (all) => placesAt[Math.min(all.length, 3) - 1] ?? [];
  /** The house behind, the counter with the goods in front. The sellers stand between them. */
  function shop(s, b, put, own) {
    const mx = b.x + BUILDINGS.shop.w / 2, y = b.y + 2, spots = spotsOf(sellers(s, b));
    put(y - 0.15, `shop${drawn(b)}`, () => { shade(mx, y - 0.4, 3, 0.7); const box = sprite(drawn(b), mx, y + 0.12, { ...own, cold: true }); if (box && b.work) bar(box[0] + box[2] / 2, box[1] - 10, b.work); });
    // What lies on the counter is what can be bought. Seven places: the sellers have theirs, goods lie on the others.
    const free = [0, 1, 2, 3, 4, 5, 6].filter((n) => !spots.includes(n)), goods = Object.entries(b.store).filter(([k, o]) => o.n >= 1 && places[`crate_${k}`]).sort((p, q) => q[1].n - p[1].n).slice(0, free.length).map(([k]) => k);
    put(y + 0.75, `${spots}${goods}`, () => {
      shade(mx, y + 0.95, 2.6, 0.16); sprite('counter', mx, y + 1.02, own);
      free.forEach((n, i) => { if (goods[i]) sprite(`crate_${goods[i]}`, mx + (n - 3) * 0.68, y + 0.3, { grow: 0.68, ...own }); });
    });
  }
  function behind(s, b, put, mark) {
    const mx = b.x + BUILDINGS.shop.w / 2, y = b.y + 2, all = sellers(s, b), spots = spotsOf(all), busy = customersAt(s, b).some((v) => v.phase === 'buy');
    all.forEach((p, n) => { if (p.counter && spots[n] !== undefined) put(y + 0.6, () => body({ ...dressed(s, p), x: mx + (spots[n] - 3) * 0.68 - 0.5, y: y - 0.52 + (busy ? Math.abs(Math.sin(time * 4 + n)) * 0.04 : 0), dir: 'down', way: [] }, { hit: { kind: 'person', ref: p }, mark: mark('person', p) })); });
  }

  // ---------- the farmers market ----------
  /** The hall at the back and the stalls around the square. While it is being built only the hall stands. */
  function square(b, put, own) {
    const mx = b.x + HALL[0] + HALL[2] / 2, y = b.y + HALL[1] + HALL[3];
    put(y - 0.15, `market${b.level}`, () => { shade(mx, y - 0.4, 3, 0.7); const box = sprite('market', mx, y + 0.12, { ...own, cold: true }); if (box && b.work) bar(box[0] + box[2] / 2, box[1] - 10, b.work); });
    STALLS.forEach((o, n) => {
      const x = b.x + o.x + 1.5, base = b.y + o.y + 1;
      if (b.level) put(base - 0.14, `stall${n}`, () => { shade(x, base - 0.3, 1.6, 0.5); sprite(o.art, x, base + 0.1, { ...own, cold: true, grow: 0.95 }); });
      else put(base - 0.14, `site${n}`, () => sprite(n % 2 ? 'stack' : 'logs', x, base + 0.1, own));
    });
  }
  /** The sellers of the market, and the whole square again while it is chosen or being built. */
  function stalls(s, b, put, mark, own, colour) {
    if (colour || b.work) square(b, (y, _, paint) => put(y + 0.01, paint), own);
    for (const p of sellers(s, b)) if (p.counter) put(p.y + 0.8, () => body({ ...dressed(s, p), dir: 'down', way: [] }, { hit: { kind: 'person', ref: p }, mark: mark('person', p) }));
  }

  // ---------- layers ----------
  const heat = (share) => `hsla(${Math.round(Math.max(0, Math.min(1, share)) * 115)}, 70%, 45%, .62)`;
  function layers(s, layer) {
    const t = camera.tile;
    if (layer === 'soil' || layer === 'water') {
      for (const p of s.plots) p.cells.forEach((o, k) => { const [sx, sy] = toScreen(p.x + (k % p.w), p.y + Math.floor(k / p.w)); c.fillStyle = heat(layer === 'soil' ? (o.soil - 25) / 60 : o.water / 80); c.fillRect(sx + 1, sy + 1, t - 2, t - 2); });
      return;
    }
    for (const b of s.buildings) if (BUILDINGS[b.type].tier && b.built >= 1) {
      const d = sizeOf(b), nice = charm(s, b), share = layer === 'mood' ? (b.family ? b.mood / 100 : null) : (nice + 8) / 20;
      if (share === null) continue;
      const [sx, sy] = toScreen(b.x - 0.3, b.y - 0.6); c.fillStyle = heat(share); c.fillRect(sx, sy, (d.w + 0.6) * t, (d.h + 0.8) * t);
      const [tx, ty] = toScreen(b.x + d.w / 2, b.y + d.h / 2); tag(layer === 'mood' ? (b.mood >= 65 ? 'icon_happy' : b.mood >= 40 ? 'icon_ok' : 'icon_sad') : nice > 5 ? 'icon_flower' : nice > -4 ? 'icon_ok' : 'icon_hammer', tx, ty);
    }
  }

  // ---------- plots ----------
  /** The way into a plot: a gap between two long posts, one with a sign that points inwards. */
  function wayIn(gate, put) {
    const { x, y, dx, dy } = gate, ex = x + (dx > 0 ? 1 : 0), ey = y + (dy > 0 ? 1 : 0), ends = dx ? [[ex, y], [ex, y + 1]] : [[x, ey], [x + 1, ey]];
    // The sign hangs on the left post and reaches into the gap, or on the front one into the plot when the opening is at a side. Plants in the rows in front don't hide it.
    const part = (sign, [px, py], front) => put(py + front, `gate${sign}${px},${py},${dx}`, () => clipped(() => {
      const t = camera.tile, k = (t / 64) * 0.85, [sx, sy] = toScreen(px, py + 0.1);
      c.save(); c.translate(Math.round(sx * dpr) / dpr, Math.round((sy - GATE.h * k) * dpr) / dpr); if (sign && dx <= 0) c.scale(-1, 1);
      c.drawImage(gatePost(sign, !!white), -(GATE.post + 9) * k, 0, GATE.w * k, GATE.h * k); c.restore();
      if (!crop) room(sx - GATE.w * k, sy - GATE.h * k, GATE.w * 2 * k, GATE.h * k);
    }));
    for (const end of ends) part(false, end, 0.12);
    part(true, ends[dx ? 1 : 0], 2.1);
  }
  /** An arrow through the gate. */
  function pointer(gate, put) {
    if (!gate) return;
    const { x, y, dx, dy } = gate, ex = x + (dx > 0 ? 1 : 0), ey = y + (dy > 0 ? 1 : 0);
    put(H * 2, () => {
      const t = camera.tile;
      const far = 0.75 + Math.sin(time * 4) * 0.1, [sx, sy] = dx ? toScreen(ex + dx * far, y + 0.5) : toScreen(x + 0.5, ey + dy * far), k = 0.3 * t;
      c.beginPath(); c.moveTo(sx - dx * k, sy - dy * k); c.lineTo(sx + dx * k * 0.6 - dy * k, sy + dy * k * 0.6 - dx * k); c.lineTo(sx + dx * k * 0.6 + dy * k, sy + dy * k * 0.6 + dx * k); c.closePath();
      c.strokeStyle = '#4a2916'; c.lineWidth = 5; c.stroke(); c.fillStyle = GOLD; c.fill();
    });
  }
  /** A plank or a post, cut off at the crop. */
  function bit(colour, x, y, w, h) {
    if (crop) { const a = Math.max(x, crop[0]), b = Math.max(y, crop[1]); w = Math.min(x + w, crop[2]) - a; h = Math.min(y + h, crop[3]) - b; x = a; y = b; if (w <= 0 || h <= 0) return; } else room(x, y, w, h);
    c.fillStyle = colour; c.fillRect(x, y, w, h);
  }
  /** One plot with its plants and its fence, as far as it reaches into this piece of the valley. */
  function plot(s, p, put, x0, y0, x1, y1) {
    if (p.x > x1 + 3 || p.y > y1 + 3 || p.x + p.w < x0 - 3 || p.y + p.h < y0 - 3) return;
    const gate = ways(s).gate.get(p.id), inside = (x, y, far) => x > x0 - 1 - far && x < x1 + far && y > y0 - 1 - far && y < y1 + 1 + far;
    p.cells.forEach((o, k) => {
      const x = p.x + (k % p.w), y = p.y + Math.floor(k / p.w);
      if (!inside(x, y, 1)) return;
      // Wet soil is dark, worn soil is pale, both in a few steps.
      const wet = o.water >= DRY ? Math.ceil((o.water - DRY) / 12) : 0, worn = o.soil < 65 ? Math.ceil((65 - o.soil) / 8) : 0, dead = spent(o);
      if (wet || worn) put(-9, `${x},${y}w${wet}s${worn}${dead ? 'x' : ''}`, () => {
        const [sx, sy] = toScreen(x, y), t = camera.tile;
        if (wet) { c.fillStyle = `rgba(40,20,8,${wet * 0.06})`; c.fillRect(sx, sy, t, t); }
        if (worn) { c.fillStyle = `rgba(214,188,146,${Math.min(0.5, (worn * 8) / 90)})`; c.fillRect(sx, sy, t, t); }
        // Exhausted soil has cracks.
        if (dead) { const q = t / 16, flip = chance(x, y, 101) > 0.5; c.fillStyle = 'rgba(74,41,22,.75)'; for (const [a, b, w, h] of CRACKS) c.fillRect(sx + (flip ? 16 - a - w : a) * q, sy + b * q, w * q, h * q); }
      });
      // Seeds lie in the furrows: bright while waiting, half covered once sown.
      if (o.plan || (o.crop && o.growth < 0.12)) put(-9, `${x},${y}${o.plan ? 'p' : 'c'}${o.plan ?? o.crop}`, () => {
        const [sx, sy] = toScreen(x, y), t = camera.tile, [left, top] = seedAt(SEEDS.indexOf(o.plan ?? o.crop), o.plan ? 1 : 0, Math.floor(chance(x, y, 100) * 4));
        c.globalAlpha = o.plan ? 1 : 0.6; c.drawImage(white ? wintry() : atlas, left, atlas.height - SPOT + top, 64, 64, sx, sy, t, t); c.globalAlpha = 1;
      }); else if (o.crop) { const stage = o.ripe > 0 ? 3 : Math.min(2, Math.floor(o.growth * 3)), name = o.crop + stage; put(y + 0.92, `${x},${y}${name}`, () => sprite(name, x + 0.5, y + (stage ? 1 : 0.88))); }
    });
    // The fence, with a gap where the gate is.
    if (gate) wayIn(gate, put);
    const open = (x, y, dx, dy) => gate && gate.x === x && gate.y === y && gate.dx === dx && gate.dy === dy;
    const rail = (x, y) => { if (inside(x, y, 1)) put(y + 0.02, `r${x},${y}`, () => sprite('fence', x + 0.5, y + 0.1, { grow: 0.89, cold: true })); };
    for (let x = p.x; x < p.x + p.w; x++) { if (!open(x, p.y, 0, -1)) rail(x, p.y); if (!open(x, p.y + p.h - 1, 0, 1)) rail(x, p.y + p.h); }
    for (let y = p.y; y < p.y + p.h; y++) for (const [x, cx, dx] of [[p.x, p.x, -1], [p.x + p.w, p.x + p.w - 1, 1]]) {
      if (!inside(x, y, 1)) continue;
      if (!open(cx, y, dx, 0)) put(y - 0.05, `v${x},${y}`, () => { const [sx, sy] = toScreen(x, y - 0.42), t = camera.tile; for (const d of [-0.075, 0.035]) { bit('#5b3414', sx + (d - 0.02) * t, sy, 0.08 * t, t); bit('#c98a3c', sx + d * t, sy, 0.04 * t, t); } });
      put(y + 0.99, `o${x},${y}`, () => sprite('post', x, y + 1.08, { grow: 0.72 }));
    }
  }

  // ---------- what stands still ----------
  // Trees, houses, fences and fields are painted once into tiles of the valley, 8 by 8 fields each. A picture then takes a few dozen
  // tiles and whatever moves. Drawing every tree every time kept even fast devices busy.
  const tiles = new Map(), TREE = new Set(['tuft', 'fern', 'daisies', 'pink', 'blue', 'stones', 'mushrooms']), SHADED = new Set(['rock', 'bush', 'berry', 'bench', 'lantern', 'pot', 'cone', 'fountain', 'wall', 'hedge', 'signpost', 'flagpole', 'flowercart', 'parasol', 'sundial', 'stump', 'rack', 'den', 'nestbox']);
  /** Trees and flowers stand a little beside the middle of their field. */
  const leans = (s, i) => { const kind = s.plants[i], x = i % W; return TREES.includes(kind) || TREE.has(kind) ? (chance(x, (i - x) / W, 8) - 0.5) * 0.35 : 0; };
  const ageOf = (s, i) => (TREES.includes(s.plants[i]) ? Math.floor(grown(s, i) * 16) / 16 : 1);
  function growing(s, look, i, own) {
    const x = i % W, y = (i - x) / W, kind = s.plants[i], big = TREES.includes(kind), free = big || TREE.has(kind), age = ageOf(s, i);
    if (kind === 'fence') return fence(s, x, y, own);
    if (kind === 'wall' || kind === 'hedge') {
      // Towards the one below only the tops are seen, one close behind the other.
      for (const dy of s.plants[i + W] === kind ? [0, 0.25, 0.5, 0.75] : [0]) sprite(kind, x + 0.5, y + 0.85 + dy, { cold: true, ...own });
      return;
    }
    if (kind === 'lilies') { if (!white) sprite('lilies', x + 0.5, y + 0.9); return; }
    if (age < 0.35) { shade(x + 0.5, y + 0.86, 0.25, 0.1); sprite('sapling', x + 0.5, y + 0.95, { grow: 0.8 + age, ...own }); return; }
    const jx = leans(s, i), g = big ? (0.9 + chance(x, y, 9) * 0.22) * (0.4 + 0.6 * age) : 1, art = look === 'summer' ? (kind === 'blossom' ? 'blossom_summer' : kind) : look !== 'spring' && CHANGES.has(kind) ? `${kind}_${look}` : kind;
    if (big) shade(x + 0.5 + jx, y + 0.84, (kind === 'pine' ? 0.75 : 1) * g, 0.3 * g);
    else if (SHADED.has(kind) || MARKS[kind]) shade(x + 0.5, y + 0.86, ['lantern', 'nestbox', 'pot', 'cone', 'signpost', 'flagpole'].includes(kind) ? 0.25 : kind === 'fountain' ? 0.85 : MARKS[kind] ? 1.4 : 0.62, MARKS[kind] ? 0.35 : 0.16);
    sprite(art, x + 0.5 + jx, y + 0.98, { cold: !CHANGES.has(kind), grow: g, flip: free && chance(x, y, 10) > 0.5, ...own });
  }
  /** Whether a building looks the same all the time. */
  const rests = (b) => b.built >= 1 && !b.work && !(b.type === 'mill' && b.face === 2);
  function house(b, own) {
    const { w, h } = sizeOf(b), mx = b.x + w / 2, base = b.y + h, small = b.type === 'well';
    if (b.type === 'pond') { sprite(b.built >= 1 ? 'pond' : 'stones', mx, base + 0.25, { ...own, grow: b.built >= 1 ? 1 : 1.6 }); if (b.built < 1) bar(...toScreen(mx, b.y), b.built); return; }
    if (b.type !== 'dock') shade(mx + 0.1, base - (small ? 0.25 : 0.5), w * 0.52, small ? 0.4 : 0.75);
    const name = b.built >= 1 ? drawn(b) : small ? 'logs' : PROJECTS[b.type] && b.part ? `${b.type}0` : b.built > 0.4 ? 'frame' : 'site';
    const at = sprite(name, mx, base + 0.12, { ...own, cold: true, flip: b.face === 1, grow: b.built >= 1 || small ? 1 : b.face % 2 ? 0.75 : b.type === 'barn' ? 1.2 : 1 });
    if (at && (b.built < 1 || b.work)) bar(at[0] + at[2] / 2, at[1] - 10, b.work ?? b.built);
  }
  /** Everything that stands still in one tile, from back to front. sig changes whenever something in it looks different. */
  function standing(s, look, bx, by) {
    const x0 = bx * BLOCK, y0 = by * BLOCK, x1 = x0 + BLOCK, y1 = y0 + BLOCK, items = [];
    let sig = '';
    const put = (y, key, paint) => { items.push({ y, paint }); sig += `${key};`; };
    for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1; x++) sig += s.ground[cell(x, y)] ?? 0;
    const near = s.villages.filter((n) => n.buildings.some((b) => b.x > x0 - 60 && b.x < x1 + 60 && b.y > y0 - 60 && b.y < y1 + 60)), areas = near.map((n) => ways(n).area);
    for (const n of near) for (const p of n.plots) plot(n, p, put, x0, y0, x1, y1);
    if (Math.abs(riverAt(ROAD_Y) - (x0 + x1) / 2) < BLOCK + 6 && Math.abs(ROAD_Y - (y0 + y1) / 2) < BLOCK + 4) put(-6, 'bridge', () => sprite('bridge', Math.round(riverAt(ROAD_Y)) + 0.5, ROAD_Y + 1.62));
    for (let y = Math.max(0, y0 - 1); y < Math.min(H, y1 + 4); y++) for (let x = Math.max(0, x0 - 2); x < Math.min(W, x1 + 2); x++) {
      const i = cell(x, y), kind = s.plants[i];
      if (kind) {
        if (!clear(s, x, y)) continue;
        const cutting = s.chop[i] !== undefined, own = { hit: { kind: 'plant', ref: i }, mark: cutting ? RED : null }, tied = ['fence', 'wall', 'hedge'].includes(kind) ? [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([a, b]) => (s.plants[cell(x + a, y + b)] === kind ? 1 : 0)).join('') : '';
        put(y + (kind === 'fence' ? 0.72 : 0.85), `${i}${kind}${ageOf(s, i)}${cutting ? 'x' : ''}${tied}`, () => { if (s.plants[i] === kind) growing(s, look, i, own); });
      } else if (look !== 'winter' && s.ground[i] === GRASS && !areas.some((a) => a.has(i))) {
        // Little plants settle along paths, fences and walls by themselves.
        const r = chance(x, y, 50), path = (a, b) => paved(s.ground[cell(a, b)]);
        if (r < 0.34 && (path(x, y - 1) || path(x - 1, y) || path(x + 1, y) || s.plants[cell(x, y - 1)] === 'fence')) {
          const top = path(x, y - 1), right = path(x + 1, y);
          put(y + 0.3, `${i}l${top}${right}`, () => sprite(['tuft', 'daisies', 'tuft', 'stones', 'pink', 'tuft', 'blue'][Math.floor(r * 20)], x + (top ? 0.2 + r * 1.6 : right ? 0.82 : 0.18), y + (top ? 0.42 : 0.3 + r), { grow: 0.55 + r * 0.5 }));
        }
      }
    }
    for (const n of near) for (const b of n.buildings) {
      const { w, h } = sizeOf(b), y = b.y + h;
      if (b.built < 1 || b.type === 'greatbridge' || b.x > x1 + 2 || b.x + w < x0 - 2 || b.y > y1 + 5 || y < y0 - 2) continue;
      const own = { hit: { kind: 'building', ref: b.id } };
      if (b.type === 'farmersmarket') { if (!b.work) square(b, put, own); continue; }
      if (b.type === 'shop') { if (!b.work) shop(n, b, put, own); continue; }
      if (rests(b)) put(y - 0.15, `b${b.id}${drawn(b)}${b.x},${b.y},${b.face}`, () => house(b, own));
      // Goods and logs stand beside the barn, and so does what went bad today.
      if (b.type === 'barn') {
        CRATES.filter((k) => n.goods[k].n > 8).sort((a, q) => n.goods[q].n - n.goods[a].n).slice(0, 2).forEach((k, m) => put(y + 0.5, k + m, () => sprite(`crate_${k}`, b.x + 0.4 + m * 0.75, y + 0.75)));
        if (n.planks >= 6) put(y + 0.2, 'planks', () => sprite('stack', b.x - 0.75, y + 0.2, { grow: 0.85 }));
        if (n.bricks >= 8) put(y + 0.9, 'bricks', () => sprite('crate_bricks', b.x - 0.9, y + 1.1));
        if (n.wood >= 8) put(y + 0.5, 'wood', () => sprite('logs', b.x + w - 0.6, y + 0.7, { grow: 0.9 }));
        if (Object.values(n.spoiled ?? {}).reduce((m, k) => m + k, 0) >= 5) put(y + 0.4, 'rot', () => sprite('crate_rot', b.x + w + 0.7, y + 0.6));
      }
      // What a workshop has finished waits beside it.
      const to = outputsOf(b).sort((p, q) => (b.store?.[q]?.n ?? 0) - (b.store?.[p]?.n ?? 0))[0], pile = PILE[to];
      if (pile && (b.store?.[to]?.n ?? 0) >= 3) put(y + 0.4, pile[0] + b.id, () => sprite(pile[0], b.x + w - 0.6, y + 0.62, { grow: pile[1] }));
    }
    items.sort((a, b) => a.y - b.y);
    return { items, sig };
  }
  /** Paints a tile in the size the camera is heading for. */
  function bake(t, s, look, { items, sig }, fresh, calm) {
    const was = [c, camera.tile, left0, top0, wide, high, hits, crop], size = camera.want * dpr, edge = (n) => Math.round(n * BLOCK * size), w = edge(t.bx + 1) - edge(t.bx), h = edge(t.by + 1) - edge(t.by);
    if (t.canvas.width !== w || t.canvas.height !== h) { t.canvas.width = w; t.canvas.height = h; }
    const to = t.canvas.getContext('2d', { alpha: false });
    if (!to) return;
    c = to; camera.tile = camera.want; left0 = edge(t.bx) / dpr; top0 = edge(t.by) / dpr; wide = w / dpr; high = h / dpr; hits = []; crop = null;
    const under = block(s.ground, look, t.bx, t.by, fresh);
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = Math.round(size * 100) % 6400 !== 0; c.imageSmoothingQuality = calm ? 'low' : 'high';
    if (under) c.drawImage(under, 0, 0, w, h); else { c.fillStyle = BACK[look]; c.fillRect(0, 0, w, h); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const o of items) { depth = o.y; box = null; o.paint(); o.box = box; }
    Object.assign(t, { items: items.filter((o) => o.box), sig, look, tile: camera.want, dpr, hits, raw: !under || fresh.old });
    fresh.old = false;
    [c, camera.tile, left0, top0, wide, high, hits, crop] = was;
  }
  /** Puts the tiles on the screen and paints those again that look different by now, a few in each picture. */
  let first = true;
  function ground(s, look, x0, y0, x1, y1, calm) {
    const from = performance.now(), spent = () => performance.now() - from, fresh = { left: 1, now: first, version: changed() }, last = (n) => Math.ceil(n / BLOCK) - 1;
    const bx0 = Math.max(0, Math.floor(x0 / BLOCK)), by0 = Math.max(0, Math.floor(y0 / BLOCK)), bx1 = Math.min(last(W), Math.floor(x1 / BLOCK)), by1 = Math.min(last(H), Math.floor(y1 / BLOCK)), edge = (n) => Math.round(n * BLOCK * camera.tile * dpr);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = BACK[look]; c.fillRect(0, 0, canvas.width, canvas.height);
    const ox = Math.round(left0 * dpr), oy = Math.round(top0 * dpr), smooth = c.imageSmoothingEnabled, list = [];
    for (let by = by0; by <= by1; by++) for (let bx = bx0; bx <= bx1; bx++) {
      const key = by * 100 + bx; let t = tiles.get(key);
      if (!t) { t = { bx, by, canvas: document.createElement('canvas'), items: [], hits: [], due: 0 }; bake(t, s, look, standing(s, look, bx, by), fresh, calm); }
      tiles.delete(key); tiles.set(key, t); list.push(t);
    }
    // Whatever waited longest comes first.
    for (const t of [...list].sort((a, b) => a.due - b.due)) {
      if (spent() > 4) break;
      const other = t.look !== look || t.tile !== camera.want || t.dpr !== dpr;
      // Ground that was still being painted may have come by now.
      if (t.raw && !other) { fresh.old = false; block(s.ground, look, t.bx, t.by, fresh); if (!fresh.old) t.raw = 'here'; fresh.old = false; }
      if (!other && from < t.due && t.version === fresh.version && t.raw !== 'here') continue;
      const now = standing(s, look, t.bx, t.by);
      if (other || t.raw === 'here' || now.sig !== t.sig) {
        // Without ground to put things on, the old picture stays until the ground is there.
        const ready = block(s.ground, look, t.bx, t.by, fresh); fresh.old = false;
        if (!ready) { t.raw = true; continue; }
        bake(t, s, look, now, fresh, calm);
      }
      t.due = from + 150; t.version = fresh.version;
    }
    c.imageSmoothingEnabled = camera.tile !== camera.want;
    for (const t of list) { const l = edge(t.bx), u = edge(t.by); c.drawImage(t.canvas, l - ox, u - oy, edge(t.bx + 1) - l, edge(t.by + 1) - u); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = smooth;
    // Tiles far outside give their memory back. The ground around the screen is painted ahead, so that nothing has to wait when the camera moves.
    for (const [key, t] of tiles) { if (tiles.size <= list.length * 1.3 + 8) break; t.canvas.width = t.canvas.height = 0; tiles.delete(key); }
    if ((bx1 - bx0 + 3) * (by1 - by0 + 3) <= KEPT) ring: for (let by = Math.max(0, by0 - 1); by <= Math.min(last(H), by1 + 1); by++) for (let bx = Math.max(0, bx0 - 1); bx <= Math.min(last(W), bx1 + 1); bx++) { if (spent() > 5) break ring; block(s.ground, look, bx, by, fresh); }
    first = false;
  }
  /** Paints again what stands in front of something that moves, only where the two overlap. */
  function inFront([l, u, r, d], y) {
    const t = camera.tile * BLOCK, snap = (n, up) => (up ? Math.ceil(n * dpr) : Math.floor(n * dpr)) / dpr;
    l = Math.max(0, snap(l)); u = Math.max(0, snap(u)); r = Math.min(wide, snap(r, true)); d = Math.min(high, snap(d, true));
    if (l >= r || u >= d) return;
    for (let by = Math.floor((u + top0) / t); by <= Math.floor((d + top0) / t); by++) for (let bx = Math.floor((l + left0) / t); bx <= Math.floor((r + left0) / t); bx++) {
      const o = tiles.get(by * 100 + bx);
      if (!o) continue;
      const at = (n) => Math.round(n * t * dpr) / dpr, x0 = at(bx) - left0, y0 = at(by) - top0, k = camera.tile / o.tile, a = Math.max(l, x0), b = Math.max(u, y0), e = Math.min(r, at(bx + 1) - left0), f = Math.min(d, at(by + 1) - top0);
      if (a >= e || b >= f) continue;
      let i = o.items.length; while (i > 0 && o.items[i - 1].y > y) i--;
      for (; i < o.items.length; i++) {
        const q = o.items[i].box;
        if (q[0] * k + x0 >= e || q[2] * k + x0 <= a || q[1] * k + y0 >= f || q[3] * k + y0 <= b) continue;
        crop = [a, b, e, f]; o.items[i].paint(); crop = null;
      }
    }
  }
  function handles(box, ok, px) {
    const [sx, sy] = toScreen(box.x, box.y), w = box.w * camera.tile, h = box.h * camera.tile;
    c.fillStyle = ok ? 'rgba(255,233,160,.16)' : 'rgba(226,69,44,.3)'; c.fillRect(sx, sy, w, h);
    c.strokeStyle = ok ? GOLD : RED; c.lineWidth = 2; c.strokeRect(sx, sy, w, h);
    for (const [x, y] of [[sx, sy], [sx + w, sy], [sx, sy + h], [sx + w, sy + h]]) { c.fillStyle = '#4a2916'; c.fillRect(x - 10, y - 10, 20, 20); c.fillStyle = ok ? '#fdf6e6' : '#f3b3a4'; c.fillRect(x - 7, y - 7, 14, 14); }
  }
  /** How far the people of a farm go to work. */
  function reaches(s, ghost, select) {
    const farms = [], rounds = [], ring = (b, strong) => { const r = reachOf(b); farms.push([...toScreen(r.x, r.y), r.r * camera.tile, strong]); };
    if (ghost?.reach) for (const b of s.buildings) if (BUILDINGS[b.type].fields && b.built >= 1) ring(b, ghost.farm === b.id);
    // Lodges have a circle of their own.
    const wide2 = { lodge: LODGE_REACH, farm: works('farm').steps[0].reach, well: works('well').steps[0].pump }, round = (x, y, r) => rounds.push([...toScreen(x, y), r * camera.tile]);
    // Homes have to lie within reach of a well. The circle is drawn for the middle of a home.
    if (BUILDINGS[ghost?.what]?.home) for (const b of s.buildings) if (b.type === 'well') round(b.x + 2, b.y + 1, WELL_NEAR);
    if (wide2[ghost?.what] && ghost.tiles[0]) { const d = shapeOf(ghost.what, ghost.face); round(ghost.tiles[0].x + d.w / 2, ghost.tiles[0].y + 1, wide2[ghost.what]); }
    const chosen = select?.kind === 'building' ? s.buildings.find((b) => b.id === select.ref) : null;
    if (chosen && chosen.type !== 'farm' && wide2[chosen.type]) round(chosen.x + sizeOf(chosen).w / 2, chosen.y + 1, chosen.type === 'well' ? works('well').steps[chosen.level ?? 0].pump : wide2[chosen.type]);
    // A greenhouse keeps plots warm when their middle lies in its circle. Those get a frame.
    const placed = ghost?.what === 'greenhouse' && ghost.tiles[0], glass = placed ? [placed.x + shapeOf('greenhouse', ghost.face).w / 2, placed.y] : chosen?.type === 'greenhouse' ? [chosen.x + sizeOf(chosen).w / 2, chosen.y] : null;
    if (glass) { round(...glass, BUILDINGS.greenhouse.near); c.strokeStyle = GOLD; c.lineWidth = 4; for (const p of s.plots) if (byGlass(p, ...glass)) c.strokeRect(...toScreen(p.x, p.y), p.w * camera.tile, p.h * camera.tile); }
    // Which wells and farms belong together.
    const pairs = chosen?.type === 'well' && chosen.built >= 1 ? farmsAt(s, chosen).map((b) => [chosen, b]) : chosen && BUILDINGS[chosen.type].fields && chosen.built >= 1 ? wellsOf(s, chosen).map((b) => [chosen, b]) : [];
    for (const [a, b] of pairs) { const mid = (o) => toScreen(o.x + sizeOf(o).w / 2, o.y + sizeOf(o).h); c.beginPath(); c.moveTo(...mid(a)); c.lineTo(...mid(b)); c.strokeStyle = 'rgba(150,215,255,.95)'; c.lineWidth = 4; c.setLineDash([4, 8]); c.stroke(); c.setLineDash([]); }
    const owner = select?.kind === 'building' ? s.buildings.find((b) => b.id === select.ref) : select?.kind === 'plot' ? s.buildings.find((b) => b.id === s.plots.find((p) => p.id === select.ref)?.farm) : null;
    if (!ghost?.reach && owner && BUILDINGS[owner.type].fields && owner.built >= 1) ring(owner, true);
    circles(farms, 'rgba(255,240,170,.1)', 'rgba(255,240,180,.8)');
    circles(rounds);
  }
  /** Which farm works which plot, written on every plot while a farm or a plot is chosen or a new one is drawn. */
  function owners(s, ghost, select) {
    const plot = select?.kind === 'plot' && s.plots.find((p) => p.id === select.ref), farm = ghost?.reach ? ghost.farm : plot ? plot.farm : select?.kind === 'building' && s.buildings.some((b) => b.id === select.ref && BUILDINGS[b.type].fields) ? select.ref : null;
    if (!farm && !ghost?.reach) return;
    for (const p of s.plots) {
      const [sx, sy] = toScreen(p.x, p.y), w = p.w * camera.tile, h = p.h * camera.tile, own = p.farm === farm, name = s.buildings.find((b) => b.id === p.farm)?.title ?? 'Farm';
      if (own) { c.strokeStyle = GOLD; c.lineWidth = 4; c.strokeRect(sx, sy, w, h); }
      c.font = '700 14px Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const n = c.measureText(name).width + 16, mx = sx + w / 2, my = sy + h / 2;
      c.fillStyle = '#4a2916'; c.fillRect(mx - n / 2 - 2, my - 14, n + 4, 28); c.fillStyle = own ? GOLD : '#fdf6e6'; c.fillRect(mx - n / 2, my - 12, n, 24); c.fillStyle = '#4a2916'; c.fillText(name, mx, my + 1);
    }
  }

  /** The sails turn while a miller is at work. */
  const turned = new Map();
  function sails(s, b, mx, base) {
    const busy = s.people.some((p) => p.job === b.id && p.task?.type === 'make' && !p.way.length), was = turned.get(b.id) ?? { at: 0.5, pace: 0 };
    was.pace += ((busy ? 0.9 : 0) - was.pace) * 0.02; was.at += was.pace * Math.min(0.05, time - (was.seen ?? time)); was.seen = time;
    turned.set(b.id, was);
    const [px, py, w, h] = places.sails, [, , , mh] = places.mill, k = camera.tile / 64, [sx, sy] = toScreen(mx, base + 0.12);
    // From the side they are narrow and stand out from the wall.
    const side = b.face % 2 ? (b.face === 1 ? -1 : 1) : 0;
    room(sx - w * k * 0.7 - 2 * camera.tile, sy - 0.56 * mh * k - w * k * 0.7, w * k * 1.4 + 4 * camera.tile, w * k * 1.4);
    c.save(); c.translate(sx + side * 1.05 * camera.tile, sy - 0.56 * mh * k); if (side) c.scale(0.22, 1); c.rotate(was.at); c.drawImage(atlas, px, py, w, h, (-w * k) / 2, (-h * k) / 2, w * k, h * k); c.restore();
  }
  const lacks = new WeakMap();
  /** Small signs above buildings that lack something, or homes that can be improved. */
  function signs(s) {
    for (const p of s.plots) { const what = troubleOf(p); if (what) { const [sx, sy] = toScreen(p.x + p.w / 2, p.y + p.h / 2 + Math.sin(time * 2.4 + p.id) * 0.06); tag(what === 'dry' ? 'icon_can' : 'eq_spade', sx, sy); } }
    for (const b of s.buildings) {
      const [bx, by] = toScreen(b.x, b.y);
      if (bx < -6 * camera.tile || by < -4 * camera.tile || bx > wide || by > high + 6 * camera.tile) continue;
      // What a building lacks is looked up twice a second, not for every picture.
      let known = lacks.get(b);
      if (!known || time > known.till) lacks.set(b, known = { till: time + 0.4 + (b.id % 8) * 0.03, name: offersUp(s, b) ? 'eq_up' : problem(s, b)?.icon });
      const { name } = known;
      if (!name) continue;
      const [, , , h] = places[drawn(b)], [sx, sy] = toScreen(b.x + sizeOf(b).w / 2, b.y + (b.face % 2 ? 3.1 : 2.1) - (h / 64) * 1.02 - 0.3 + Math.sin(time * 2.4 + b.id) * 0.06);
      tag(name, sx, sy);
    }
  }
  /** Half the width of a small sign. The same everywhere: on fields, buildings and customers. */
  const signSize = () => Math.max(13, camera.tile * 0.24);
  const tags = new Map();
  function tag(name, sx, sy, size = 1.7, dx = 0) {
    const r = signSize(), key = `${name},${size},${dx},${r},${dpr}`, w = r * 2 + 4, h = r * 2 + 11;
    if (!tags.has(key)) {
      // One finished picture for each sign instead of five shapes.
      if (tags.size > 40) tags.clear();
      const paper = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * dpr), height: Math.ceil(h * dpr) }), q = paper.getContext('2d'), [px, py, pw, ph] = places[name], k = (r * size) / Math.max(pw, ph);
      if (!q) return;
      q.scale(dpr, dpr); q.imageSmoothingQuality = 'high';
      q.fillStyle = '#4a2916'; q.fillRect(0, 0, w, w); q.fillRect(r - 2, r * 2 + 2, 8, 7);
      q.fillStyle = '#fdf6e6'; q.fillRect(2, 2, r * 2, r * 2);
      q.drawImage(atlas, px, py, pw, ph, r + 2 + dx - (pw * k) / 2, r + 2 - (ph * k) / 2, pw * k, ph * k);
      tags.set(key, paper);
    }
    if (sx + w < 0 || sy + h < 0 || sx - w > wide || sy - h > high) return;
    const paper = tags.get(key); c.drawImage(paper, Math.round((sx - r - 2) * dpr) / dpr, Math.round((sy - r - 2) * dpr) / dpr, paper.width / dpr, paper.height / dpr);
  }

  function bar(x, y, share) { const w = Math.max(36, camera.tile); c.fillStyle = '#4a2916'; c.fillRect(x - w / 2 - 2, y - 2, w + 4, 10); c.fillStyle = '#f1e1c0'; c.fillRect(x - w / 2, y, w, 6); c.fillStyle = '#7d9a3a'; c.fillRect(x - w / 2, y, w * share, 6); }
  function fence(s, x, y, own) {
    const at = (dx, dy) => s.plants[cell(x + dx, y + dy)] === 'fence';
    if (at(0, 1)) {
      const [sx, sy] = toScreen(x + 0.5, y + 0.45), t = camera.tile;
      for (const dx of [-0.07, 0.05]) { bit('#5b3414', sx + (dx - 0.03) * t, sy, 0.08 * t, t); bit('#c98a3c', sx + (dx - 0.01) * t, sy, 0.04 * t, t); }
    }
    // From the middle of this tile to the middle of the next one.
    if (at(1, 0)) sprite('fence', x + 1, y + 0.85, { grow: 0.89, ...own });
    else if (!at(-1, 0) && !at(0, 1) && !at(0, -1)) sprite('fence', x + 0.5, y + 0.85, { grow: 0.8, ...own });
    else if (!at(-1, 0)) sprite('post', x + 0.5, y + 0.85, { grow: 0.72, ...own });
  }

  // ---------- festivals ----------
  const FLAGS = { spring: ['#f2a7b8', '#fff6d8', '#8fbf5a'], summer: ['#e9533a', '#f6c445', '#fff6d8'], autumn: ['#d8772c', '#e9ab3a', '#8a3b22'], winter: ['#c0392b', '#fff6ee', '#4f7f4a'] };
  const POLES = [[0, 0], [4, 0], [8, 0], [0, 5], [8, 5]], BAND = [['fiddler', 2], ['drummer', 3], ['piper', 5]], HIGH = 1.05;
  /** A string of flags from one lantern to the next, hanging through a little. */
  function garland([ax, ay], [bx, by], colours) {
    const [x0, y0] = toScreen(ax, ay), [x1, y1] = toScreen(bx, by), px = camera.tile / 32, n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) * 2.6)), sag = 0.42 * camera.tile;
    const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
    room(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + px, Math.abs(y1 - y0) + sag + 9 * px);
    clipped(() => {
      c.fillStyle = '#4a2916';
      for (let i = 0, steps = n * 5; i <= steps; i++) { const [x, y] = at(i / steps); c.fillRect(Math.round(x), Math.round(y), Math.ceil(px * 2), Math.ceil(px)); }
      for (let i = 0; i < n; i++) {
        const [x, y] = at((i + 0.5) / n), sway = Math.sin(time * 2 + i) * px * 0.6;
        for (const [wide, dy, tone] of [[8, 0, '#4a2916'], [6, 1, colours[i % 3]], [4, 3, colours[i % 3]], [2, 5, colours[i % 3]]]) { c.fillStyle = tone; c.fillRect(x - (wide / 2) * px + (sway * dy) / 5, y + (1 + dy) * px, wide * px, 2 * px); }
      }
    });
  }
  /** The place of a festival: what stands in the middle, tables, musicians, lanterns and flags. The guests are people like any other. */
  function feastOn(f, put, calm) {
    const middle = FEASTS[f.season].middle, x = f.x + MIDDLE[0] + 0.5, y = f.y + MIDDLE[1], flags = FLAGS[f.season], lamp = ([a, b]) => [f.x + a + 0.5, f.y + b + 0.9 - HIGH];
    put(y + 0.86, () => { shade(x, y + 0.86, 0.8, 0.26); sprite(middle, x, y + 1); });
    for (const [a, b] of TABLES) put(f.y + b + 0.86, () => {
      const mx = f.x + a + 1.5, base = f.y + b;
      shade(mx, base + 0.84, 1.5, 0.2);
      sprite(`table_${f.season}`, mx, base + 1);
    });
    for (const [n, [who, at]] of BAND.entries()) {
      const mx = f.x + at + 0.5, base = f.y + 0.95, beat = Math.floor(time * 3 + n * 0.5) % 2;
      put(f.y + 0.8, () => { shade(mx, f.y + 0.86, 0.3, 0.1); sprite(`${who}${beat}`, mx, base); });
      if (!calm) put(f.y + 1.2, () => { const t = (time * 0.45 + n / 3) % 1; note(mx + 0.3 + Math.sin(t * 6 + n) * 0.15, f.y - 0.5 - t * 0.9, 1 - t, flags[n]); });
    }
    for (const [a, b] of POLES) put(f.y + b + 0.84, () => { shade(f.x + a + 0.5, f.y + b + 0.86, 0.25, 0.1); sprite('lantern', f.x + a + 0.5, f.y + b + 0.98); });
    for (const n of [0, 1]) put(f.y + 0.7, () => garland(lamp(POLES[n]), lamp(POLES[n + 1]), flags));
  }
  /** A note of music that floats up and fades. */
  function note(x, y, alpha, tone) {
    const [sx, sy] = toScreen(x, y), q = camera.tile / 24;
    c.globalAlpha = alpha; for (const [colour, o] of [['#4a2916', 0.6], [tone, 0]]) { c.fillStyle = colour; c.fillRect(sx - o * q, sy + (5 - o) * q, (4 + 2 * o) * q, (3 + 2 * o) * q); c.fillRect(sx + (3 - o) * q, sy - o * q, (1 + 2 * o) * q, (6 + o) * q); c.fillRect(sx + (3 - o) * q, sy - o * q, (4 + 2 * o) * q, (2 + 2 * o) * q); }
    c.globalAlpha = 1;
  }

  // ---------- people ----------
  /** A swinging hammer, held at its handle. */
  function hammer(x, y, flip) {
    const [px, py, w, h] = places.icon_hammer, k = (camera.tile / 64) * 0.5, [sx, sy] = toScreen(x, y), swing = Math.max(0, Math.sin(time * 9));
    c.save(); c.translate(sx, sy); if (flip) c.scale(-1, 1);
    c.rotate(0.7 - swing * 1.5);
    c.drawImage(atlas, px, py, w, h, -w * k * 0.12, -h * k * 0.88, w * k, h * k);
    c.restore();
  }
  function body(p, own) {
    const dances = !p.way.length && p.task?.type === 'party' && p.task.act === 'dance', moving = p.way.length > 0 || dances, t = moving ? null : p.task?.type, x = p.x + 0.5, y = p.y + 0.92;
    const who = `${p.who}${p.look || ''}`;
    shade(x, p.y + 0.86, 0.3, 0.1, 0.2 * (own.alpha ?? 1));
    const side = p.dir === 'left' || p.dir === 'right', flip = p.dir === 'left', beat = Math.floor(time * 3.2) % 2;
    // Builders fell trees with an axe, and use a hammer for everything else.
    const fells = t === 'chop' || (t === 'build' && p.task.fells);
    if (fells && p.who !== 'builder') { sprite(`${who}_chop`, x, y + (beat ? 0.04 : 0), { ax: 0.4, flip, ...own }); return; }
    if (t === 'build' && !fells && p.who === 'builder') { sprite(`builder_hammer${beat}`, x, y, { ax: HANDS[`hammer${beat}`], flip, ...own }); return; }
    if (t === 'build' && !fells) { sprite(who, x, y + (beat ? 0.03 : 0), { part: [0, 92, 64, 92], flip, ...own }); hammer(x + (flip ? -0.24 : 0.24), y - 0.5, flip); return; }
    if (fells) { sprite(`builder_chop${beat}`, x, y, { ax: HANDS[`chop${beat}`], flip, ...own }); return; }
    if (t === 'fell') { sprite(`${who}_chop`, x, y + (beat ? 0.04 : 0), { ax: 0.4, flip, ...own }); return; }
    if (t === 'sow' && p.left > p.task.time / 2) { sprite(`${who}_dig`, x - 0.12, y + Math.abs(Math.sin(time * 5)) * 0.05, { ax: HANDS.dig, ...own }); return; }
    if (t === 'water' || t === 'fill') { sprite(`${who}_water`, x - 0.15, y - 0.05, { ax: HANDS.water, ...own }); return; }
    if (t === 'sow' || t === 'harvest') { sprite(`${who}_sow`, x - 0.15, y - 0.05 + Math.sin(time * 6) * 0.02, { ax: HANDS.sow, ...own }); return; }
    const row = p.dir === 'up' ? 2 : side ? 1 : 0, step = moving ? Math.floor(time * 8) % 4 : 0;
    const walk = () => sprite(who, x, y, { lift: dances ? Math.abs(Math.sin(time * 7 + p.task.n)) * 0.12 : t === 'party' && p.task.act === 'watch' && Math.sin(time * 0.8 + p.task.n * 2) > 0.3 ? Math.abs(Math.sin(time * 6)) * 0.08 : 0, part: [step * 64, row * 92, 64, 92], flip: row === 1 && flip, ...own });
    // The cart is always there, pushed ahead: beside, below or above the person.
    const cart = p.cart ? `cart_${side ? 'side' : row === 2 ? 'back' : 'front'}_${p.cart.n ? (p.who === 'merchant' ? 'sacks' : p.cart.good === 'wood' ? 'wood' : CART[p.cart.good] ?? p.cart.good) : 'empty'}` : null;
    const roll = moving ? Math.abs(Math.sin(time * 10)) * 0.015 : 0;
    if (cart && row === 2) { shade(x, y - 0.62, 0.5, 0.12); sprite(cart, x, y - 0.5, { lift: roll }); }
    if (cart && row === 1) shade(x + (flip ? -0.9 : 0.9), y - 0.06, 0.55, 0.12);
    // A harvest is carried in front, so from behind it peeks out from under the body.
    const held = () => { if (p.can > 0 && !p.bag) sprite('icon_can', x + (side ? (flip ? -0.3 : 0.3) : 0.2), p.y + 0.8, { grow: 0.42, flip }); if (p.bag) sprite(`crate_${p.bag.good}`, x + (side ? (flip ? -0.3 : 0.3) : 0), p.y + 0.66, { grow: 0.45 + 0.1 * (p.basketSize ?? 0) }); };
    const got = p.got ?? (p.basket && Object.keys(p.basket)[0]);
    const bought = () => { if (got) sprite(got === 'wood' ? 'logs' : `crate_${got}`, x + (side ? (flip ? -0.28 : 0.28) : 0), p.y + 0.68, { grow: got === 'wood' ? 0.3 : 0.42 }); };
    if (row === 2) { held(); bought(); }
    walk();
    if (row !== 2) { held(); bought(); }
    if (cart && row === 1) sprite(cart, x + (flip ? -0.16 : 0.16), y + 0.02, { ax: 0.02, flip, lift: roll });
    if (cart && row === 0) { shade(x, y + 0.42, 0.5, 0.12); sprite(cart, x, y + 0.48, { lift: roll }); }
  }
  /** What a customer wants, while they are at the shop or walking away without it. Further away the sign would only puzzle. */
  const NEAR = 7;
  function bubble(s, v) {
    const text = v.sad ? (v.why === 'dear' ? 'coin' : v.want ?? v.list?.[0]?.good) : ['buy', 'eat'].includes(v.phase) ? v.list?.[0]?.good : null;
    if (!text) return;
    if (v.sad) { const at = v.inn ? s.villages.flatMap((o) => o.buildings).find((b) => b.id === v.inn) : s.villages.flatMap((o) => o.buildings).find((b) => b.id === v.shop) ?? shopOf(s), [x, y] = at?.type === 'farmersmarket' ? [v.x, v.y] : at?.type ? doorOf(at) : [v.x, v.y]; if (Math.hypot(v.x - x, v.y - y) > NEAR) return; }
    const [sx, sy] = toScreen(v.x + 0.5, v.y - 0.56), r = signSize(), dear = v.sad && v.why === 'dear';
    // Too expensive: a coin with an exclamation mark. Not there: what they wanted, crossed out.
    if (dear) {
      tag('icon_coin', sx, sy, 1.25, -r * 0.27);
      const x = sx + r * 0.62, w = r * 0.28; c.fillStyle = RED;
      c.fillRect(x - w / 2, sy - r * 0.68, w, r * 0.86); c.fillRect(x - w / 2, sy + r * 0.38, w, w);
      return;
    }
    tag(`icon_${text}`, sx, sy);
    if (v.sad) { c.strokeStyle = RED; c.lineWidth = 4; c.beginPath(); c.moveTo(sx - r * 0.75, sy + r * 0.75); c.lineTo(sx + r * 0.75, sy - r * 0.75); c.stroke(); }
  }

  function ghosts({ tiles = [], what, face = 0, ok, sprite: name, box, trees, link = null }) {
    if (box) {
      const [sx, sy] = toScreen(box.x, box.y), w = box.w * camera.tile, h = box.h * camera.tile;
      c.fillStyle = ok ? 'rgba(134,84,42,.5)' : 'rgba(196,52,32,.42)'; c.fillRect(sx, sy, w, h);
      c.strokeStyle = ok ? GOLD : RED; c.lineWidth = 3; c.strokeRect(sx, sy, w, h);
      c.lineWidth = 1; c.globalAlpha = 0.4;
      for (let x = 1; x < box.w; x++) c.strokeRect(sx + x * camera.tile, sy, 0, h);
      for (let y = 1; y < box.h; y++) c.strokeRect(sx, sy + y * camera.tile, w, 0);
      c.globalAlpha = 1;
    }
    for (const { x, y, ok: fine } of tiles) { const [sx, sy] = toScreen(x, y); c.fillStyle = fine ? 'rgba(255,246,196,.42)' : 'rgba(196,52,32,.42)'; c.fillRect(sx + 1, sy + 1, camera.tile - 2, camera.tile - 2); }
    for (const [x, y, kind] of trees ?? []) sprite(kind, x + 0.5, y + 0.98, { alpha: 0.7, grow: 0.7 });
    const d = BUILDINGS[what] && shapeOf(what, face), t = tiles[0];
    // Where a street should end, only for buildings that carts go to. Coloured like the other doors.
    if (d && link !== null) { const [sx, sy] = toScreen(t.x + d.door[0], t.y + d.door[1]), k = camera.tile; c.fillStyle = !ok ? 'rgba(196,52,32,.42)' : link ? 'rgba(255,205,70,.75)' : 'rgba(255,255,255,.3)'; c.fillRect(sx + 3, sy + 3, k - 6, k - 6); c.strokeStyle = !ok ? RED : link ? GOLD : '#fff6d8'; c.lineWidth = 3; c.strokeRect(sx + 3, sy + 3, k - 6, k - 6); c.lineWidth = 1; }
    if (what === 'farmersmarket') { sprite('market', t.x + 7, t.y + 2.12, { alpha: ok ? 0.8 : 0.5 }); for (const o of STALLS) sprite(o.art, t.x + o.x + 1.5, t.y + o.y + 1.1, { alpha: ok ? 0.8 : 0.5 }); }
    else if (d) sprite(facing(what, face), t.x + d.w / 2, t.y + d.h + 0.12, { alpha: ok ? 0.8 : 0.5, flip: face === 1 });
    else if (name) for (const { x, y } of tiles) sprite(name, x + 0.5, y + 0.95, { alpha: 0.75 });
  }
  /** What the guide points at: a circle, a field, or the outline of a building. */
  function marked({ ring, spot, box, spots }, ghost) {
    const beat = 0.5 + 0.5 * Math.sin(time * 4), t = camera.tile;
    if (ring && !ghost) circles([ring].flat().map((o) => [...toScreen(o.x, o.y), o.r * t]));
    for (const [x, y] of spots ?? []) { const [sx, sy] = toScreen(x, y); c.fillStyle = `rgba(255,214,90,${0.35 + 0.25 * beat})`; c.fillRect(sx, sy, t, t); c.strokeStyle = GOLD; c.lineWidth = 3; c.strokeRect(sx, sy, t, t); }
    const { x, y, w, h } = box ?? (spot ? { x: spot.x, y: spot.y, ...(BUILDINGS[spot.what] ? shapeOf(spot.what) : { w: 1, h: 1 }) } : {});
    if (!w) return;
    const [sx, sy] = toScreen(x, y);
    c.fillStyle = `rgba(255,214,90,${0.16 + 0.16 * beat})`; c.fillRect(sx, sy, w * t, h * t);
    c.strokeStyle = GOLD; c.lineWidth = 4; c.setLineDash([12, 7]); c.strokeRect(sx, sy, w * t, h * t); c.setLineDash([]);
    if (spot && !ghost?.ok) sprite(spot.what, x + w / 2, y + h + 0.12, { alpha: 0.45 + 0.15 * beat });
  }
  /** Circles in one light tint, so that it does not add up where they overlap. A strong one has a thicker line. */
  function circles(list, tint = 'rgba(190,226,255,.12)', line = 'rgba(220,240,255,.9)') {
    if (!list.length) return;
    c.beginPath(); for (const [x, y, r] of list) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
    c.fillStyle = tint; c.fill();
    c.strokeStyle = line; c.setLineDash([10, 8]);
    for (const [x, y, r, strong = true] of list) { c.lineWidth = strong ? 3 : 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
    c.setLineDash([]);
  }
  let lanterns = { till: -1, list: [] };
  function light(s, near) {
    if (!eve) return;
    const glow = eve, col = [168, 142, 168].map((v) => Math.round(255 + (v - 255) * eve));
    c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${col})`; c.fillRect(0, 0, wide, high);
    c.globalCompositeOperation = 'lighter';
    const lamp = (x, y, r, a) => { const [sx, sy] = toScreen(x, y); if (sx < -r * camera.tile || sy < -r * camera.tile || sx > wide + r * camera.tile || sy > high + r * camera.tile) return; spot(GLOW, sx, sy, r * camera.tile, r * camera.tile, a); };
    for (const b of near.flatMap((n) => n.buildings)) if (LIGHTS[drawn(b)] && b.built >= 1 && lived(b)) {
      const name = drawn(b), [, , w, hh] = places[name], d = sizeOf(b), deep = isShop(b) ? 2 : d.h;
      for (const [lx, ly] of LIGHTS[name] ?? (b.face === 2 ? [[0.3, 0.72], [0.7, 0.72]] : [[0.27, 0.74], [0.74, 0.68]])) lamp(b.x + d.w / 2 + ((b.face === 1 ? 0.5 - lx : lx - 0.5) * w) / 64, b.y + deep + 0.12 - ((1 - ly) * hh) / 64, 0.85, 0.75 * glow);
      lamp(b.x + d.w / 2, b.y + d.h + 0.4, 2.8, 0.22 * glow);
    }
    if (time > lanterns.till) lanterns = { till: time + 1, list: Object.keys(s.plants).filter((k) => s.plants[k] === 'lantern') };
    for (const k of lanterns.list) { const x = k % W, y = Math.floor(k / W); lamp(x + 0.34, y, 0.7, 0.9 * glow); lamp(x + 0.4, y + 0.7, 3, 0.4 * glow); }
    if (s.party) {
      const f = s.party, fire = f.season === 'summer' ? 0.8 + 0.2 * Math.sin(time * 9) * Math.sin(time * 5.3) : 0.6;
      for (const [a, b] of POLES) { lamp(f.x + a + 0.34, f.y + b, 0.7, 0.9 * glow); lamp(f.x + a + 0.4, f.y + b + 0.7, 2.6, 0.32 * glow); }
      lamp(f.x + MIDDLE[0] + 0.5, f.y + MIDDLE[1] + 0.4, f.season === 'summer' ? 5 : 3.2, 0.75 * fire * glow);
      for (const [a, b] of TABLES) lamp(f.x + a + 1.5, f.y + b + 0.3, 2.2, 0.35 * glow);
    }
    c.globalCompositeOperation = 'source-over';
  }
  return { draw, toScreen, toTile, keep, hit };
}
