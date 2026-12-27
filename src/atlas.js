// The painted map of the whole valley, one small square for every tile.
import { W, H, cell, chance, WATER, BRIDGE, FIELD, TREES, MARKS, paved, regionAt, heightAt } from './map.js';
import { BUILDINGS, LANDS, NEIGHBOURS, explorers, seen, sizeOf } from './rules.js';
import { icon } from './view.js';
import { terrace } from './ground.js';

const Q = 6;
const GRASS = { spring: '#94a83c', summer: '#86a03a', autumn: '#b49c46', winter: '#e2e8ea' };
const LAND = { hills: 'rgba(214,160,70,.22)', forest: 'rgba(30,70,40,.26)', delta: 'rgba(90,170,90,.18)', south: 'rgba(40,80,40,.18)', lake: 'rgba(0,0,0,0)', shore: 'rgba(120,130,150,.18)', home: 'rgba(0,0,0,0)' };
const NAMES = { home: [40, 40], ...Object.fromEntries(Object.entries(LANDS).map(([k, l]) => [k, l.at])) };
/** Where the trader is right now. */
const away = (s) => s.villages[0].people.find((p) => p.trek?.trade)?.trek.trade;
/** Which land lies at this place of the map, given as shares of its width and height. */
export function landAt(u, v) { const x = Math.floor(u * W), y = Math.floor(v * H); return { id: regionAt(x, y), x, y }; }

// Signs at the edge of the map, where the roads to other villages begin.
const SIGNS = { salt: [0, 24], hill: [78, 4], harbour: [W, 25] };
/** The sign of another village at this place of the map, or null. */
export function neighbourAt(u, v) { return Object.entries(SIGNS).find(([id, [x, y]]) => { const half = NEIGHBOURS[id].name.length * 1.35 + 2, mid = Math.max(half, Math.min(W - half, x)); return Math.abs(u * W - mid) < half && Math.abs(v * H - y) < 4; })?.[0] ?? null; }
let made = null, madeOf = '';
export function valleyMap(s, look, camera, chosen) {
  const boats = s.boats.map((b) => `${Math.round(b.x)} ${Math.round(b.y)}`).join(), now = [look, Object.keys(s.seen), chosen, Math.round(camera.x), Math.round(camera.y), boats, s.villages.map((n) => `${n.buildings.length} ${n.plots.length}`), explorers(s).map((p) => p.trek.land), away(s)].join('|');
  if (made && madeOf === now) return made;
  madeOf = now;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * Q, height: H * Q, className: 'map' }), c = canvas.getContext('2d');
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Map of the valley'); canvas.dataset.now = now;
  const box = (x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(x * Q, y * Q, w * Q, h * Q); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // The borders between the lands are loose on paper too.
    const land = regionAt(x, y), shade = regionAt(x + (chance(x >> 2, y >> 1, 83) - 0.5) * 6, y + (chance(x >> 1, y >> 2, 84) - 0.5) * 6), i = cell(x, y), g = s.ground[i], kind = s.plants[i], r = chance(x, y, 80);
    if (!seen(s, x, y)) { const n = chance(x >> 2, y >> 1, 81) * 0.6 + r * 0.4; box(x, y, 1, 1, land === chosen ? (n > 0.5 ? '#f6e7b4' : '#eed99a') : n > 0.62 ? '#e4e8da' : n > 0.36 ? '#d7ddcb' : '#cad2bd'); continue; }
    box(x, y, 1, 1, GRASS[look]); box(x, y, 1, 1, LAND[shade]);
    if (land === 'hills') { const step = terrace(heightAt(x + 0.5, y + 0.5)); if (step) box(x, y, 1, 1, `rgba(255,236,170,${step * 0.13})`); if (terrace(heightAt(x + 0.5, y - 0.5)) > step) box(x, y, 1, 0.6, 'rgba(110,72,36,.75)'); }
    if (g === WATER) box(x, y, 1, 1, r > 0.85 ? '#74bca8' : '#4a9a8c');
    else if (g === BRIDGE) box(x, y, 1, 1, '#a8713c');
    else if (g === FIELD) box(x, y, 1, 1, '#9a6236');
    else if (paved(g)) box(x, y, 1, 1, '#e0c48c');
    else if (TREES.includes(kind)) { c.fillStyle = look === 'winter' && kind !== 'pine' ? '#a9a89a' : kind === 'pine' ? '#3c5e34' : look === 'autumn' ? '#b8702c' : '#567a30'; c.fillRect(x * Q + 1, y * Q, Q - 1, Q - 1); c.fillStyle = 'rgba(40,30,10,.35)'; c.fillRect(x * Q + 2, y * Q + Q - 1, Q - 3, 1); }
    else if (MARKS[kind]) { c.fillStyle = '#6d6a62'; c.fillRect(x * Q - Q, y * Q - Q, Q * 2.4, Q * 2); c.fillStyle = '#a5a196'; c.fillRect(x * Q - Q + 2, y * Q - Q + 2, Q * 1.2, Q); }
  }
  for (const n of s.villages) for (const b of n.buildings) {
    const { w, h } = sizeOf(b), { home } = BUILDINGS[b.type];
    box(b.x, b.y, w, h, '#4a2916'); c.fillStyle = b.type === 'shop' ? '#e8b24d' : home ? '#c8502f' : '#8a5a34'; c.fillRect(b.x * Q + 1, b.y * Q + 1, w * Q - 2, h * Q - 2);
  }
  for (const b of s.boats) { c.fillStyle = '#4a2916'; c.fillRect(b.x * Q - 6, b.y * Q - 2, 16, 8); c.fillStyle = '#fdf6e6'; c.fillRect(b.x * Q - 4, b.y * Q, 12, 4); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const label = (text, x, y, big, colour) => { c.font = `700 ${big ? 26 : 21}px Sora, sans-serif`; const half = c.measureText(text).width / 2 + 12; x = Math.max(half + 6, Math.min(W * Q - half - 6, x * Q)); y *= Q; c.fillStyle = '#4a2916'; c.fillRect(x - half - 3, y - 20, half * 2 + 6, 40); c.fillStyle = colour ?? (big ? '#e8b24d' : '#fdf6e6'); c.fillRect(x - half, y - 17, half * 2, 34); c.fillStyle = '#3b2314'; c.fillText(text, x, y + 1); };
  for (const [id, [x, y]] of Object.entries(NAMES)) {
    const n = s.villages.find((o) => o.place === id);
    label(n?.title ?? LANDS[id].name, x, y, !!n);
    if (explorers(s).some((p) => p.trek.land === id)) c.drawImage(icon('icon_boots', 40), x * Q - 40, y * Q + 22, 80, 80);
  }
  for (const [id, [x, y]] of Object.entries(SIGNS)) { label(NEIGHBOURS[id].name, x, y, false, '#bfe0d6'); if (away(s) === id) c.drawImage(icon('icon_boots', 40), Math.max(20, Math.min(W * Q - 100, x * Q - 40)), y * Q + 22, 80, 80); }
  c.strokeStyle = '#fff6d8'; c.lineWidth = 4; const vw = innerWidth / camera.tile, vh = innerHeight / camera.tile; c.strokeRect((camera.x - vw / 2) * Q, (camera.y - vh / 2) * Q, vw * Q, vh * Q);
  return (made = canvas);
}
