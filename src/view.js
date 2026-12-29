// Draws the valley. Knows nothing about rules beyond reading the state.
import { W, H, cell, chance, WATER, GRASS, TREES, paved, riverAt, armAt, onWater, regionAt, MARKS, ROAD_Y } from './map.js';
import { BUILDINGS, DRY, changed, grown, reachOf, seasonOf, ways, outputsOf, sellers, LODGE_REACH, WELL_NEAR, riseOf, seen, treesOn, shapeOf, sizeOf, troubleOf, wellsOf, farmsAt, shopOf, doorOf } from './rules.js';
import { PROJECTS } from './projects.js';
import { problem, charm, canMoveUp } from './village.js';
import { nature } from './nature.js';
import { works } from './upgrades.js';
import { block, forget as repaint, BLOCK } from './ground.js';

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
  places = await (await fetch('assets/atlas.json?v=2')).json();
  const image = new Image();
  image.src = 'assets/atlas.webp?v=2';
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
const CLOTHES = { yard: { man: 'builder' }, shop: { woman: 'seller' }, barn: { man: 'porter' }, dock: { man: 'porter' } };
const dressed = (n, p) => { const at = n.buildings.find((b) => b.id === p.job), who = CLOTHES[p.lead ? 'yard' : at?.type]?.[p.who], load = p.bag ? { basketSize: at?.tools?.cart ?? 0 } : null; return who || load ? { ...p, ...load, ...(who ? { who, look: who === 'seller' ? (p.look ?? 0) % 3 : 0 } : {}) } : p; };
const away = (p) => p.inside || p.trek || (['make', 'teach', 'tend'].includes(p.task?.type) && !p.way.length);
const lived = (b) => !BUILDINGS[b.type].tier || b.family;
const CHANGES = new Set([...TREES, 'bush']);
const HANDS = { sow: 0.34, water: 0.36, dig: 0.42, hammer0: 0.5, hammer1: 0.36, chop0: 0.55, chop1: 0.36 };
const GOLD = '#ffe9a0', RED = '#e2452c';
const BACK = { spring: '#4f6420', summer: '#47621f', autumn: '#6d5c22', winter: '#c9d4da' };
export const lookOf = (s, forced) => forced ?? seasonOf(s).id;
const front = (b) => (b.type === 'shop' ? ['shop', 'shop2', 'market'][b.level ?? 0] : ['barn', 'well', 'dock', 'farm'].includes(b.type) && b.level ? `${b.type}2` : b.type);

/** The drawing for the side that shows. Left is the right side mirrored. */
const facing = (name, face) => { const side = face ? `${name}${face === 2 ? '_back' : '_side'}` : name; return places[side] ? side : name; };
const drawn = (b) => facing(front(b), b.face);

// ---------- wild animals: the rules say how many live here, the screen lets them roam ----------
const SPEED = { rabbit: 2.4, deer: 1.3, butterfly: 1.2, robin: 5, squirrel: 3, hedgehog: 0.5, fox: 1.7, duck: 0.35 };
const REST = { rabbit: 6, deer: 9, butterfly: 1, robin: 6, squirrel: 5, hedgehog: 4, fox: 7, duck: 4 };
const wild = [];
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
const EASE = 'farm-village-ease', gaps = [];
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
  const c = canvas.getContext('2d', { alpha: false });
  let wide = 0, high = 0, dpr = 1, fine = 1, still = null, stillOf = '', time = 0, hits = [], eve = 0, white = false;
  const toScreen = (x, y) => [(x - camera.x) * camera.tile + wide / 2, (y - camera.y) * camera.tile + high / 2];
  const toTile = (sx, sy) => [(sx - wide / 2) / camera.tile + camera.x, (sy - high / 2) / camera.tile + camera.y];
  function keep() {
    const mx = Math.min(W / 2, wide / 2 / camera.tile), my = Math.min(H / 2, high / 2 / camera.tile);
    camera.x = Math.max(mx, Math.min(W - mx, camera.x));
    camera.y = Math.max(my, Math.min(H - my, camera.y));
  }
  function size() {
    dpr = fine = sharp();
    wide = canvas.clientWidth; high = canvas.clientHeight;
    canvas.width = Math.round(wide * dpr); canvas.height = Math.round(high * dpr);
    // Every painted pixel becomes a whole number of screen pixels, or the browser smooths them.
    const k = (window.devicePixelRatio || 1) / dpr; canvas.style.imageRendering = k > 1 && k % 1 === 0 ? 'pixelated' : '';
    stillOf = '';
  }
  /** How many pixels are painted for one of the page. Devices that can't keep up paint only as many as the drawings have, then half. */
  function sharp() {
    const full = Math.min(2, window.devicePixelRatio || 1);
    return !ease.level ? full : ease.level < 3 ? Math.min(full, Math.max(1, 64 / camera.want)) : Math.min(full, Math.max(0.5, 32 / camera.want));
  }
  size();
  new ResizeObserver(size).observe(canvas);
  canvas.addEventListener('contextrestored', () => revive().then(() => { fog = null; stillOf = ''; still = null; }));

  /** x, y: the point on the ground in tiles. ax: which share of the drawing stands there. mark: colour of an outline. hit: what a click on it means. */
  function sprite(name, x, y, { ax = 0.5, flip = false, alpha = 1, part = null, grow = 1, lift = 0, mark = null, hit = null, cold = false } = {}) {
    const [px, py, pw, ph] = places[name];
    const [ox, oy, w, h] = part ?? [0, 0, pw, ph];
    const k = (camera.tile / 64) * grow, [sx, sy] = toScreen(x, y);
    const left = Math.round((sx - (flip ? 1 - ax : ax) * w * k) * dpr) / dpr, top = Math.round((sy - h * k - lift * camera.tile) * dpr) / dpr;
    if (left > wide || top > high || left + w * k < 0 || top + h * k < 0) return null;
    if (hit) hits.push({ ...hit, left, top, k, w, h, flip, at: [px + ox, py + oy], name });
    const far = places[name].turned, from = far ? turned : white ? wintry(cold ? name : null) : atlas;
    // Most things are drawn just as they are, which needs no saved state.
    if (!flip && !mark) {
      const was = c.globalAlpha; c.globalAlpha = alpha;
      c.drawImage(from, px + ox, py + oy, w, h, left, top, w * k, h * k);
      if (far && cold && white) c.drawImage(snow(name), left, top, w * k, h * k);
      c.globalAlpha = was;
      return [left, top, w * k, h * k];
    }
    c.save();
    c.globalAlpha = alpha;
    if (flip) { c.translate(left + w * k, top); c.scale(-1, 1); } else c.translate(left, top);
    if (mark) {
      const shape = silhouette(name, [ox, oy, w, h], mark), t = Math.max(2, camera.tile / 24);
      for (let i = 0; i < 12; i++) c.drawImage(shape, Math.cos(i * 0.5236) * t, Math.sin(i * 0.5236) * t, w * k, h * k);
    }
    c.drawImage(from, px + ox, py + oy, w, h, 0, 0, w * k, h * k);
    if (far && cold && white) c.drawImage(snow(name), 0, 0, w * k, h * k);
    c.restore();
    return [left, top, w * k, h * k];
  }
  /** What is drawn under this point, the frontmost first. */
  function hit(sx, sy) {
    for (let i = hits.length - 1; i >= 0; i--) {
      const o = hits[i];
      let u = Math.floor((sx - o.left) / o.k); const v = Math.floor((sy - o.top) / o.k);
      if (u < 0 || v < 0 || u >= o.w || v >= o.h) continue;
      if (o.flip) u = Math.floor(o.w) - 1 - u;
      if ((places[o.name].turned ? turnedSolid : solid)[(o.at[1] + v) * pic(o.name).width + o.at[0] + u]) return o;
    }
    return null;
  }
  const shade = (x, y, rx, ry, a = 0.2) => { const [sx, sy] = toScreen(x, y); if (sx < -200 || sy < -200 || sx > wide + 200 || sy > high + 200) return; const w = rx * camera.tile, h = ry * camera.tile; spot(SHADOW, sx, sy, w, h, a); };
  function spot(n, x, y, w, h, alpha) { c.globalAlpha = alpha; c.drawImage(white ? wintry() : atlas, n * SPOT, atlas.height - SPOT, SPOT, SPOT, x - w, y - h, w * 2, h * 2); c.globalAlpha = 1; }

  /** ghost: what a tool would do. select: what is selected. hover: what the pointer is on. edit: a plot being changed. */
  function draw(s, dt, look, { ghost = null, select = null, hover = null, edit = null, layer = null, guide = null } = {}) {
    needTurned(s);
    if (sharp() !== fine) size();
    // Nothing to draw on, for example while a window is folded away.
    if (!canvas.width || !canvas.height) return;
    const calm = ease.level > 1;
    time += dt; hits = []; white = look === 'winter';
    if (!white && winter) { winter = null; snowed.clear(); }
    eve = Math.max(0, Math.min(1, eve + (s.evening ? dt : -dt) / 2.5));
    camera.tile += (camera.want - camera.tile) * Math.min(1, dt * 14);
    if (Math.abs(camera.want - camera.tile) < 0.4) camera.tile = camera.want;
    keep();
    live(s, dt);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingEnabled = Math.round(camera.tile * dpr * 100) % 6400 !== 0;
    c.imageSmoothingQuality = calm ? 'low' : 'high';
    const [x0, y0] = toTile(0, 0), [x1, y1] = toTile(wide, high);
    // The ground stays as it is until the camera moves or something is built, so it is kept as one picture.
    const now = [camera.x, camera.y, camera.tile, look, changed()].join();
    if (stillOf !== now) {
      const fresh = { left: 2, version: changed() };
      still ??= document.createElement('canvas').getContext('2d', { alpha: false });
      const q = still, paint = still.canvas;
      if (paint.width !== canvas.width || paint.height !== canvas.height) { paint.width = canvas.width; paint.height = canvas.height; }
      q.setTransform(1, 0, 0, 1, 0, 0); q.imageSmoothingEnabled = c.imageSmoothingEnabled; q.imageSmoothingQuality = 'medium';
      q.fillStyle = BACK[look]; q.fillRect(0, 0, paint.width, paint.height);
      for (let by = Math.max(0, Math.floor(y0 / BLOCK)); by <= Math.min(H / BLOCK - 1, Math.floor(y1 / BLOCK)); by++) for (let bx = Math.max(0, Math.floor(x0 / BLOCK)); bx <= Math.min(W / BLOCK - 1, Math.floor(x1 / BLOCK)); bx++) {
        const [sx, sy] = toScreen(bx * BLOCK, by * BLOCK), [ex, ey] = toScreen((bx + 1) * BLOCK, (by + 1) * BLOCK), l = Math.round(sx * dpr), t = Math.round(sy * dpr);
        q.drawImage(block(s.ground, look, bx, by, fresh), l, t, Math.round(ex * dpr) - l, Math.round(ey * dpr) - t);
      }
      // Only two blocks are painted anew in each frame. Until none is left, it is put together again.
      stillOf = fresh.left < 2 ? '' : now;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(still.canvas, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const px = camera.tile / 32;
    // Glints drifting down the river.
    for (let i = 0; i < (calm ? 0 : 90); i++) {
      const y = (chance(i, 40) * H + time * 0.45 * (0.7 + chance(i, 41) * 0.6)) % H, x = riverAt(y) + (chance(i, 42) - 0.5) * 3;
      if (Math.abs(y - ROAD_Y - 0.5) < 1.3) continue;
      const [sx, sy] = toScreen(x + 0.5, y); const long = 3 + Math.floor(chance(i, 43) * 5);
      c.fillStyle = `rgba(214,240,216,${0.35 + 0.35 * Math.sin(time * 2 + i)})`; c.fillRect(sx, sy, long * px, px); c.fillRect(sx + 2 * px, sy + px, (long - 2) * px, px);
    }
    // And a few on the quiet arm and the lake.
    for (let i = 0; i < (calm ? 0 : 130); i++) {
      const u = (chance(i, 45) * 112 + time * 0.3) % 112, x = 48 + u, y = armAt(x) + (chance(i, 46) - 0.5) * (x > 102 && x < 134 ? 17 : 3);
      if (!onWater(Math.round(x), Math.round(y)) || !seen(s, Math.floor(x), Math.floor(y))) continue;
      const [sx, sy] = toScreen(x + 0.5, y + 0.5), long = 3 + Math.floor(chance(i, 47) * 6);
      c.fillStyle = `rgba(214,240,216,${0.3 + 0.3 * Math.sin(time * 1.6 + i)})`; c.fillRect(sx, sy, long * px, px); c.fillRect(sx + 2 * px, sy + px, (long - 2) * px, px);
    }
    const things = [];
    const near = s.villages.filter((n) => n === s || n.buildings.some((b) => b.x > x0 - 14 && b.x < x1 + 14 && b.y > y0 - 14 && b.y < y1 + 14));
    const put = (y, paint) => things.push([y, paint]);
    // Whoever walks outside the screen is not drawn, with room for a cart.
    const onScreen = (p) => p.x > x0 - 3 && p.x < x1 + 2 && p.y > y0 - 2 && p.y < y1 + 3;
    const same = (o, kind, ref) => o && o.kind === kind && o.ref === ref;
    const mark = (kind, ref) => (same(select, kind, ref) ? GOLD : same(hover, kind, ref) ? hover.colour ?? '#fff6d8' : null);
    for (const n of near) for (const p of n.plots) plot(n, p, put, px, ['road', 'trail', 'plot'].includes(ghost?.what) || same(select, 'plot', p.id));
    reaches(s, ghost, select);
    // A boat passes under the bridge, so it is painted first.
    for (const b of s.boats) if (b.dock) { if (Math.abs(b.y - ROAD_Y) < 4) boat(b); else if (!s.villages[0].buildings.some((o) => o.type === 'greatbridge' && Math.abs(b.y - o.y - 1) < 4)) put(b.y + 0.9, () => boat(b)); }
    // The great bridge too: its deck lies on the ground, and people walk over it.
    for (const n of near) for (const b of n.buildings) if (b.type === 'greatbridge') {
      for (const o of s.boats) if (o.dock && Math.abs(o.y - b.y - 1) < 4) boat(o);
      const done = b.built >= 1, box = sprite(done ? 'greatbridge' : 'greatbridge0', b.x + 4, b.y + (done ? 3.4 : 3.1), { hit: { kind: 'building', ref: b.id }, mark: mark('building', b.id), alpha: done ? 1 : 0.75 + 0.25 * Math.min(1, b.built * 3) });
      if (box && !done) bar(box[0] + box[2] / 2, box[1] - 10, b.built);
    }
    sprite('bridge', Math.round(riverAt(ROAD_Y)) + 0.5, ROAD_Y + 1.62);
    const areas = near.map((n) => ways(n).area);

    // Trees on a building site belong to it until they are felled.
    const sites = new Map(near.flatMap((n) => n.buildings.filter((b) => b.built < 1 && b.type !== 'greatbridge').flatMap((b) => treesOn(s, b.type, b.x, b.y, b.face).map((i) => [i, b.id]))));
    const tree = (k) => (look === 'summer' ? (k === 'blossom' ? 'blossom_summer' : k) : look !== 'spring' && CHANGES.has(k) ? `${k}_${look}` : k);
    for (let y = Math.max(0, Math.floor(y0) - 1); y < Math.min(H, y1 + 4); y++) for (let x = Math.max(0, Math.floor(x0) - 2); x < Math.min(W, x1 + 2); x++) {
      const i = cell(x, y), kind = s.plants[i];
      if (kind && !clear(s, x, y)) continue;
      if (kind) {
        const big = TREES.includes(kind), free = big || ['tuft', 'fern', 'daisies', 'pink', 'blue', 'stones', 'mushrooms'].includes(kind), age = big ? grown(s, i) : 1;
        const jx = free ? (chance(x, y, 8) - 0.5) * 0.35 : 0, g = big ? (0.9 + chance(x, y, 9) * 0.22) * (0.4 + 0.6 * age) : 1;
        const site = sites.get(i), own = site ? { hit: { kind: 'building', ref: site }, mark: mark('building', site) } : { hit: { kind: 'plant', ref: i }, mark: s.chop[i] !== undefined ? RED : mark('plant', i) };
        if (kind === 'fence') put(y + 0.72, () => fence(s, x, y, own));
        else if (kind === 'lilies') { if (!white) sprite('lilies', x + 0.5, y + 0.9); }
        else if (age < 0.35) put(y + 0.85, () => { shade(x + 0.5, y + 0.86, 0.25, 0.1); sprite('sapling', x + 0.5, y + 0.95, { grow: 0.8 + age, ...own }); });
        else put(y + 0.85, () => {
          if (big) shade(x + 0.5 + jx, y + 0.84, (kind === 'pine' ? 0.75 : 1) * g, 0.3 * g);
          else if (['rock', 'bush', 'berry', 'bench', 'lantern', 'pot', 'cone', 'fountain', 'stump', 'rack', 'den', 'nestbox'].includes(kind) || MARKS[kind]) shade(x + 0.5, y + 0.86, ['lantern', 'nestbox', 'pot', 'cone'].includes(kind) ? 0.25 : kind === 'fountain' ? 0.85 : MARKS[kind] ? 1.4 : 0.62, MARKS[kind] ? 0.35 : 0.16);
          sprite(tree(kind), x + 0.5 + jx, y + 0.98, { cold: !CHANGES.has(kind), grow: g, flip: free && chance(x, y, 10) > 0.5, ...own });
        });
        if (site || s.chop[i] !== undefined) put(y + 0.9, () => sprite('icon_axe', x + 0.5 + jx, y + 0.3 + Math.sin(time * 3) * 0.05, { grow: 0.8 }));
      } else if (!white && s.ground[i] === GRASS && !areas.some((a) => a.has(i))) {
        // Little plants settle along paths, fences and walls by themselves.
        const r = chance(x, y, 50), path = (a, b) => paved(s.ground[cell(a, b)]);
        if (r < 0.34 && (path(x, y - 1) || path(x - 1, y) || path(x + 1, y) || s.plants[cell(x, y - 1)] === 'fence')) {
          const top = path(x, y - 1), right = path(x + 1, y);
          put(y + 0.3, () => sprite(['tuft', 'daisies', 'tuft', 'stones', 'pink', 'tuft', 'blue'][Math.floor(r * 20)], x + (top ? 0.2 + r * 1.6 : right ? 0.82 : 0.18), y + (top ? 0.42 : 0.3 + r), { grow: 0.55 + r * 0.5 }));
        }
      }
    }
    for (const n of near) {
    for (const b of n.buildings) {
      const { w, h } = sizeOf(b), mx = b.x + w / 2, base = b.y + h;
      put(base - 0.15, () => {
        const small = b.type === 'well', own = { hit: { kind: 'building', ref: b.id }, mark: mark('building', b.id) };
        if (b.type === 'pond') { sprite(b.built >= 1 ? 'pond' : 'stones', mx, base + 0.25, { ...own, grow: b.built >= 1 ? 1 : 1.6 }); if (b.built < 1) bar(...toScreen(mx, b.y), b.built); return; }
        if (b.type !== 'dock' && b.type !== 'greatbridge') shade(mx + 0.1, base - (small ? 0.25 : 0.5), w * 0.52, small ? 0.4 : 0.75);
        const name = b.built >= 1 ? drawn(b) : small ? 'logs' : PROJECTS[b.type] && b.part ? `${b.type}0` : b.built > 0.4 ? 'frame' : 'site';
        if ((b.type === 'shop' && b.built >= 1) || b.type === 'greatbridge') return;
        // The sails are behind the mill when it looks away from us.
        if (b.type === 'mill' && b.built >= 1 && b.face === 2) sails(n, b, mx, base);
        const box = sprite(name, mx, base + 0.12, { ...own, cold: true, flip: b.face === 1, grow: b.built >= 1 || small ? 1 : b.face % 2 ? 0.75 : b.type === 'barn' ? 1.2 : 1 });
        if (b.type === 'mill' && b.built >= 1 && b.face !== 2) sails(n, b, mx, base);
        if (box && (b.built < 1 || b.work)) bar(box[0] + box[2] / 2, box[1] - 10, b.work ?? b.built);
      });
    }
    for (const b of n.buildings) if (b.type === 'shop' && b.built >= 1) shop(n, b, put, { hit: { kind: 'building', ref: b.id }, mark: mark('building', b.id) }, mark);
    // Goods, logs and free carts stand beside the barn.
    for (const barn of n.buildings.filter((b) => b.type === 'barn' && b.built >= 1)) {
      const out = n.people.filter((p) => p.trip?.base === barn.id).length, { w, h } = sizeOf(barn), y = barn.y + h;
      CRATES.filter((k) => n.goods[k].n > 8).sort((a, b) => n.goods[b].n - n.goods[a].n).slice(0, 2).forEach((k, m) => put(y + 0.5, () => sprite(`crate_${k}`, barn.x + 0.4 + m * 0.75, y + 0.75)));
      if (n.planks >= 6) put(y + 0.2, () => sprite('stack', barn.x - 0.75, y + 0.2, { grow: 0.85 }));
      if (n.bricks >= 8) put(y + 0.9, () => sprite('crate_bricks', barn.x - 0.9, y + 1.1));
      if (n.wood >= 8) put(y + 0.5, () => sprite('logs', barn.x + w - 0.6, y + 0.7, { grow: 0.9 }));
      if (!out) put(y + 0.9, () => { shade(barn.x + w - 1.1, y + 1.3, 0.55, 0.12); sprite('cart_side_empty', barn.x + w - 1.1, y + 1.4); });
    }
    // What a workshop has finished waits beside it.
    for (const b of n.buildings) {
      // What went bad today stands next to the barn.
      if (b.type === 'barn' && b.built >= 1 && Object.values(n.spoiled ?? {}).reduce((m, k) => m + k, 0) >= 5) put(b.y + sizeOf(b).h + 0.4, () => sprite('crate_rot', b.x + sizeOf(b).w + 0.7, b.y + sizeOf(b).h + 0.6));
      const to = outputsOf(b).sort((x, y) => (b.store?.[y]?.n ?? 0) - (b.store?.[x]?.n ?? 0))[0], pile = PILE[to];
      if (pile && b.built >= 1 && (b.store?.[to]?.n ?? 0) >= 3) put(b.y + sizeOf(b).h + 0.4, () => sprite(pile[0], b.x + sizeOf(b).w - 0.6, b.y + sizeOf(b).h + 0.62, { grow: pile[1] }));
    }
    for (const p of n.people) if (onScreen(p) && !away(p) && !p.counter) put(p.y + (['chop', 'fell'].includes(p.task?.type) && !p.way.length ? 1.2 : 0.8), () => body(dressed(n, p), { hit: { kind: 'person', ref: p }, mark: mark('person', p) }));
    }
    for (const v of s.visitors) if (onScreen(v)) put(v.y + 0.8, () => { body(v, { hit: { kind: 'visitor', ref: v }, mark: mark('visitor', v) }); bubble(s, v); });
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
    for (const { x, y, on } of ghost?.doors ?? []) { const [sx, sy] = toScreen(x, y), k = camera.tile; c.fillStyle = on ? 'rgba(255,205,70,.75)' : 'rgba(255,255,255,.3)'; c.fillRect(sx + 3, sy + 3, k - 6, k - 6); c.strokeStyle = on ? GOLD : '#fff6d8'; c.lineWidth = 3; c.strokeRect(sx + 3, sy + 3, k - 6, k - 6); }
    things.sort((a, b) => a[0] - b[0]);
    for (const [, paint] of things) paint();
    // Smoke from every chimney with someone living below.
    for (const n of near) for (const b of n.buildings) {
      const name = drawn(b), share = places[name].turned ? (b.face === 1 ? 1 - places[name][4] : places[name][4]) : null, at = CHIMNEY[front(b)] && (share === null ? CHIMNEY[name] : [share, 0.02]);
      if (!at || b.built < 1 || !lived(b) || (['bakery', 'marketinn', 'orchard', 'picklehouse', 'brickworks', 'oven', 'inn'].includes(b.type) && !n.people.some((p) => p.job === b.id && p.task?.type === 'make'))) continue;
      const [, , w, h] = places[name], { w: bw, h: tall } = sizeOf(b), bh = b.type === 'shop' ? 2 : tall;
      for (let i = 0; i < (calm ? 0 : 7); i++) {
        const t = (time * 0.16 + i / 7 + b.id * 0.13) % 1, [sx, sy] = toScreen(b.x + bw / 2 + ((at[0] - 0.5) * w) / 64 + t * 0.7 + Math.sin(t * 7 + i) * 0.08, b.y + bh + 0.12 - ((1 - at[1]) * h) / 64 - t * 1.7);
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
  /** The house behind, the sellers in the middle, the counter with the goods in front. */
  function shop(s, b, put, own, mark) {
    const mx = b.x + BUILDINGS.shop.w / 2, y = b.y + 2;
    put(y - 0.15, () => { shade(mx, y - 0.4, 3, 0.7); const box = sprite(drawn(b), mx, y + 0.12, { ...own, cold: true }); if (box && b.work) bar(box[0] + box[2] / 2, box[1] - 10, b.work); });
    // Seven places along the counter: the sellers have theirs, goods lie on the others.
    const all = sellers(s), busy = s.visitors.some((v) => v.phase === 'buy'), at = (n) => mx + (n - 3) * 0.68, spots = [[3], [2, 4], [1, 3, 5]][Math.min(all.length, 3) - 1] ?? [];
    all.forEach((p, n) => { if (p.counter && spots[n] !== undefined) put(y + 0.6, () => body({ ...dressed(s, p), x: at(spots[n]) - 0.5, y: y - 0.52 + (busy ? Math.abs(Math.sin(time * 4 + n)) * 0.04 : 0), dir: 'down', way: [] }, { hit: { kind: 'person', ref: p }, mark: mark('person', p) })); });
    put(y + 0.75, () => {
      shade(mx, y + 0.95, 2.6, 0.16); sprite('counter', mx, y + 1.02, own);
      // What lies on the counter is what can be bought.
      const goods = Object.entries(b.store).filter(([k, o]) => o.n >= 1 && places[`crate_${k}`]).sort((p, q) => q[1].n - p[1].n), free = [0, 1, 2, 3, 4, 5, 6].filter((n) => !spots.includes(n));
      free.forEach((n, i) => { if (goods[i]) sprite(`crate_${goods[i][0]}`, at(n), y + 0.3, { grow: 0.68, ...own }); });
    });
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
  /** The way into a plot: a gap between two long posts, one with a sign that points inwards. point: an arrow as well. */
  function wayIn(gate, put, point) {
    const { x, y, dx, dy } = gate, t = camera.tile, ex = x + (dx > 0 ? 1 : 0), ey = y + (dy > 0 ? 1 : 0), ends = dx ? [[ex, y], [ex, y + 1]] : [[x, ey], [x + 1, ey]];
    // The sign hangs on the left post and reaches into the gap, or on the front one into the plot when the opening is at a side. Plants in the rows in front don't hide it.
    const part = (sign, [px, py], front) => put(py + front, () => {
      const k = (t / 64) * 0.85, [sx, sy] = toScreen(px, py + 0.1);
      c.save(); c.translate(Math.round(sx * dpr) / dpr, Math.round((sy - GATE.h * k) * dpr) / dpr); if (sign && dx <= 0) c.scale(-1, 1);
      c.drawImage(gatePost(sign, !!white), -(GATE.post + 9) * k, 0, GATE.w * k, GATE.h * k); c.restore();
    });
    for (const end of ends) part(false, end, 0.12);
    part(true, ends[dx ? 1 : 0], 2.1);
    if (!point) return;
    put(H * 2, () => {
      const far = 0.75 + Math.sin(time * 4) * 0.1, [sx, sy] = dx ? toScreen(ex + dx * far, y + 0.5) : toScreen(x + 0.5, ey + dy * far), k = 0.3 * t;
      c.beginPath(); c.moveTo(sx - dx * k, sy - dy * k); c.lineTo(sx + dx * k * 0.6 - dy * k, sy + dy * k * 0.6 - dx * k); c.lineTo(sx + dx * k * 0.6 + dy * k, sy + dy * k * 0.6 + dx * k); c.closePath();
      c.strokeStyle = '#4a2916'; c.lineWidth = 5; c.stroke(); c.fillStyle = GOLD; c.fill();
    });
  }
  function plot(s, p, put, px, point) {
    const gate = ways(s).gate.get(p.id), t = camera.tile, [ax, ay] = toScreen(p.x, p.y);
    // Nothing of a plot outside the screen is drawn. Its fence and gate reach up to three tiles beyond it.
    if (ax > wide + 3 * t || ay > high + 3 * t || ax + p.w * t < -3 * t || ay + p.h * t < -3 * t) return;
    p.cells.forEach((o, k) => {
      const x = p.x + (k % p.w), y = p.y + Math.floor(k / p.w), [sx, sy] = toScreen(x, y);
      if (sx < -t || sy < -t * 1.5 || sx > wide || sy > high + t) return;
      if (o.water >= DRY) { c.fillStyle = `rgba(40,20,8,${((o.water - DRY) / 60) * 0.3})`; c.fillRect(sx, sy, t, t); }
      // Worn soil is pale.
      if (o.soil < 65) { c.fillStyle = `rgba(214,188,146,${Math.min(0.5, (65 - o.soil) / 90)})`; c.fillRect(sx, sy, t, t); }
      // Seeds lie in the furrows: bright while waiting, half covered once sown.
      if (o.plan || (o.crop && o.growth < 0.12)) {
        const [left, top] = seedAt(SEEDS.indexOf(o.plan ?? o.crop), o.plan ? 1 : 0, Math.floor(chance(x, y, 100) * 4));
        c.globalAlpha = o.plan ? 1 : 0.6; c.drawImage(white ? wintry() : atlas, left, atlas.height - SPOT + top, 64, 64, sx, sy, t, t); c.globalAlpha = 1;
      } else if (o.crop) put(y + 0.92, () => { const stage = o.ripe > 0 ? 3 : Math.min(2, Math.floor(o.growth * 3)); sprite(o.crop + stage, x + 0.5, y + (stage ? 1 : 0.88)); });
    });
    // The fence, with a gap where the gate is.
    if (gate) wayIn(gate, put, point);
    const open = (x, y, dx, dy) => gate && gate.x === x && gate.y === y && gate.dx === dx && gate.dy === dy;
    const rail = (x, y) => put(y + 0.02, () => sprite('fence', x + 0.5, y + 0.1, { grow: 0.89, cold: true }));
    for (let x = p.x; x < p.x + p.w; x++) { if (!open(x, p.y, 0, -1)) rail(x, p.y); if (!open(x, p.y + p.h - 1, 0, 1)) rail(x, p.y + p.h); }
    for (let y = p.y; y < p.y + p.h; y++) for (const [x, cx, dx] of [[p.x, p.x, -1], [p.x + p.w, p.x + p.w - 1, 1]]) {
      const shut = !open(cx, y, dx, 0);
      if (shut) put(y - 0.05, () => { const [sx, sy] = toScreen(x, y - 0.42); for (const d of [-0.075, 0.035]) { c.fillStyle = '#5b3414'; c.fillRect(sx + (d - 0.02) * t, sy, 0.08 * t, t); c.fillStyle = '#c98a3c'; c.fillRect(sx + d * t, sy, 0.04 * t, t); } });
      put(y + 0.99, () => sprite('post', x, y + 1.08, { grow: 0.72 }));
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
    const ring = (b, strong) => { const r = reachOf(b), [sx, sy] = toScreen(r.x, r.y); c.beginPath(); c.arc(sx, sy, r.r * camera.tile, 0, 7); c.fillStyle = strong ? 'rgba(255,240,170,.17)' : 'rgba(255,240,170,.13)'; c.fill(); c.strokeStyle = strong ? 'rgba(255,240,180,.95)' : 'rgba(255,240,180,.8)'; c.lineWidth = strong ? 3 : 2; c.setLineDash([10, 8]); c.stroke(); c.setLineDash([]); };
    if (ghost?.reach) for (const b of s.buildings) if (BUILDINGS[b.type].fields && b.built >= 1) ring(b, ghost.farm === b.id);
    // Lodges have a circle of their own.
    const wide2 = { lodge: LODGE_REACH, farm: works('farm').steps[0].reach, well: works('well').steps[0].pump }, round = (x, y, r) => circle(...toScreen(x, y), r * camera.tile);
    // Homes have to lie within reach of a well. The circle is drawn for the middle of a home.
    if (BUILDINGS[ghost?.what]?.home) for (const b of s.buildings) if (b.type === 'well') round(b.x + 2, b.y + 1, WELL_NEAR);
    if (wide2[ghost?.what] && ghost.tiles[0]) { const d = shapeOf(ghost.what, ghost.face); round(ghost.tiles[0].x + d.w / 2, ghost.tiles[0].y + 1, wide2[ghost.what]); }
    const chosen = select?.kind === 'building' ? s.buildings.find((b) => b.id === select.ref) : null;
    if (chosen && chosen.type !== 'farm' && wide2[chosen.type]) round(chosen.x + sizeOf(chosen).w / 2, chosen.y + 1, chosen.type === 'well' ? works('well').steps[chosen.level ?? 0].pump : wide2[chosen.type]);
    // Which wells and farms belong together.
    const pairs = chosen?.type === 'well' && chosen.built >= 1 ? farmsAt(s, chosen).map((b) => [chosen, b]) : chosen && BUILDINGS[chosen.type].fields && chosen.built >= 1 ? wellsOf(s, chosen).map((b) => [chosen, b]) : [];
    for (const [a, b] of pairs) { const mid = (o) => toScreen(o.x + sizeOf(o).w / 2, o.y + sizeOf(o).h); c.beginPath(); c.moveTo(...mid(a)); c.lineTo(...mid(b)); c.strokeStyle = 'rgba(150,215,255,.95)'; c.lineWidth = 4; c.setLineDash([4, 8]); c.stroke(); c.setLineDash([]); }
    const owner = select?.kind === 'building' ? s.buildings.find((b) => b.id === select.ref) : select?.kind === 'plot' ? s.buildings.find((b) => b.id === s.plots.find((p) => p.id === select.ref)?.farm) : null;
    if (!ghost?.reach && owner && BUILDINGS[owner.type].fields && owner.built >= 1) ring(owner, true);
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
      if (!known || time > known.till) { const up = riseOf(b.type); lacks.set(b, known = { till: time + 0.4 + (b.id % 8) * 0.03, name: up && s.stage >= up.stage && !b.work && canMoveUp(s, b).ok ? 'eq_up' : problem(s, b)?.icon }); }
      const { name } = known;
      if (!name) continue;
      const [, , , h] = places[drawn(b)], [sx, sy] = toScreen(b.x + sizeOf(b).w / 2, b.y + (b.face % 2 ? 3.1 : 2.1) - (h / 64) * 1.02 - 0.3 + Math.sin(time * 2.4 + b.id) * 0.06);
      tag(name, sx, sy);
    }
  }
  /** Half the width of a small sign. The same everywhere: on fields, buildings and customers. */
  const signSize = () => Math.max(13, camera.tile * 0.24);
  function tag(name, sx, sy, size = 1.7, dx = 0) {
    const r = signSize();
    c.fillStyle = '#4a2916'; c.fillRect(sx - r - 2, sy - r - 2, r * 2 + 4, r * 2 + 4); c.fillRect(sx - 4, sy + r, 8, 7);
    c.fillStyle = '#fdf6e6'; c.fillRect(sx - r, sy - r, r * 2, r * 2);
    const [px, py, w, h] = places[name], k = (r * size) / Math.max(w, h);
    c.drawImage(atlas, px, py, w, h, sx + dx - (w * k) / 2, sy - (h * k) / 2, w * k, h * k);
  }

  function bar(x, y, share) { const w = Math.max(36, camera.tile); c.fillStyle = '#4a2916'; c.fillRect(x - w / 2 - 2, y - 2, w + 4, 10); c.fillStyle = '#f1e1c0'; c.fillRect(x - w / 2, y, w, 6); c.fillStyle = '#7d9a3a'; c.fillRect(x - w / 2, y, w * share, 6); }
  function fence(s, x, y, own) {
    const at = (dx, dy) => s.plants[cell(x + dx, y + dy)] === 'fence';
    if (at(0, 1)) {
      const [sx, sy] = toScreen(x + 0.5, y + 0.45), t = camera.tile;
      for (const dx of [-0.07, 0.05]) { c.fillStyle = '#5b3414'; c.fillRect(sx + (dx - 0.03) * t, sy, 0.08 * t, t); c.fillStyle = '#c98a3c'; c.fillRect(sx + (dx - 0.01) * t, sy, 0.04 * t, t); }
    }
    // From the middle of this tile to the middle of the next one.
    if (at(1, 0)) sprite('fence', x + 1, y + 0.85, { grow: 0.89, ...own });
    else if (!at(-1, 0) && !at(0, 1) && !at(0, -1)) sprite('fence', x + 0.5, y + 0.85, { grow: 0.8, ...own });
    else if (!at(-1, 0)) sprite('post', x + 0.5, y + 0.85, { grow: 0.72, ...own });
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
    const moving = p.way.length > 0, t = moving ? null : p.task?.type, x = p.x + 0.5, y = p.y + 0.92;
    const who = `${p.who}${p.look || ''}`;
    shade(x, p.y + 0.86, 0.3, 0.1);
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
    const walk = () => sprite(who, x, y, { part: [step * 64, row * 92, 64, 92], flip: row === 1 && flip, ...own });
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
    if (v.sad) { const at = v.inn ? s.villages.flatMap((o) => o.buildings).find((b) => b.id === v.inn) : shopOf(s), [x, y] = at?.type ? doorOf(at) : [v.x, v.y]; if (Math.hypot(v.x - x, v.y - y) > NEAR) return; }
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
    if (d) sprite(facing(what, face), t.x + d.w / 2, t.y + d.h + 0.12, { alpha: ok ? 0.8 : 0.5, flip: face === 1 });
    else if (name) for (const { x, y } of tiles) sprite(name, x + 0.5, y + 0.95, { alpha: 0.75 });
  }
  /** What the guide points at: a circle, a field, or the outline of a building. */
  function marked({ ring, spot, box, spots }, ghost) {
    const beat = 0.5 + 0.5 * Math.sin(time * 4), t = camera.tile;
    if (ring && !ghost) for (const o of [ring].flat()) { const [sx, sy] = toScreen(o.x, o.y); circle(sx, sy, o.r * t); }
    for (const [x, y] of spots ?? []) { const [sx, sy] = toScreen(x, y); c.fillStyle = `rgba(255,214,90,${0.35 + 0.25 * beat})`; c.fillRect(sx, sy, t, t); c.strokeStyle = GOLD; c.lineWidth = 3; c.strokeRect(sx, sy, t, t); }
    const { x, y, w, h } = box ?? (spot ? { x: spot.x, y: spot.y, ...(BUILDINGS[spot.what] ? shapeOf(spot.what) : { w: 1, h: 1 }) } : {});
    if (!w) return;
    const [sx, sy] = toScreen(x, y);
    c.fillStyle = `rgba(255,214,90,${0.16 + 0.16 * beat})`; c.fillRect(sx, sy, w * t, h * t);
    c.strokeStyle = GOLD; c.lineWidth = 4; c.setLineDash([12, 7]); c.strokeRect(sx, sy, w * t, h * t); c.setLineDash([]);
    if (spot && !ghost?.ok) sprite(spot.what, x + w / 2, y + h + 0.12, { alpha: 0.45 + 0.15 * beat });
  }
  const circle = (sx, sy, r) => { c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fillStyle = 'rgba(190,226,255,.16)'; c.fill(); c.strokeStyle = 'rgba(220,240,255,.9)'; c.lineWidth = 3; c.setLineDash([10, 8]); c.stroke(); c.setLineDash([]); };
  function light(s, near) {
    if (!eve) return;
    const glow = eve, col = [168, 142, 168].map((v) => Math.round(255 + (v - 255) * eve));
    c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${col})`; c.fillRect(0, 0, wide, high);
    c.globalCompositeOperation = 'lighter';
    const lamp = (x, y, r, a) => { const [sx, sy] = toScreen(x, y); if (sx < -r * camera.tile || sy < -r * camera.tile || sx > wide + r * camera.tile || sy > high + r * camera.tile) return; spot(GLOW, sx, sy, r * camera.tile, r * camera.tile, a); };
    for (const b of near.flatMap((n) => n.buildings)) if (LIGHTS[drawn(b)] && b.built >= 1 && lived(b)) {
      const name = drawn(b), [, , w, hh] = places[name], d = sizeOf(b), deep = b.type === 'shop' ? 2 : d.h;
      for (const [lx, ly] of LIGHTS[name] ?? (b.face === 2 ? [[0.3, 0.72], [0.7, 0.72]] : [[0.27, 0.74], [0.74, 0.68]])) lamp(b.x + d.w / 2 + ((b.face === 1 ? 0.5 - lx : lx - 0.5) * w) / 64, b.y + deep + 0.12 - ((1 - ly) * hh) / 64, 0.85, 0.75 * glow);
      lamp(b.x + d.w / 2, b.y + d.h + 0.4, 2.8, 0.22 * glow);
    }
    for (const [k, kind] of Object.entries(s.plants)) if (kind === 'lantern') { const x = k % W, y = Math.floor(k / W); lamp(x + 0.34, y, 0.7, 0.9 * glow); lamp(x + 0.4, y + 0.7, 3, 0.4 * glow); }
    c.globalCompositeOperation = 'source-over';
  }
  return { draw, toScreen, toTile, keep, hit };
}
