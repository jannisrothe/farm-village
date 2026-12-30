// The painted map of the whole valley: the village itself in small, and signs on top that say what is where.
import { W, H, cell, chance, WATER, BRIDGE, TREES, MARKS, paved, regionAt, heightAt } from './map.js';
import { LANDS, NEIGHBOURS, explorers, grown, seen, sizeOf } from './rules.js';
import { icon, small } from './view.js';
import { terrace } from './ground.js';

const Q = 8; // pixels for a tile
const GRASS = { spring: '#a3b552', summer: '#96ad4c', autumn: '#c0a855', winter: '#e8edef' };
const LAND = { hills: 'rgba(224,170,80,.28)', forest: 'rgba(30,80,50,.26)', delta: 'rgba(90,180,100,.2)', south: 'rgba(40,90,40,.2)', shore: 'rgba(130,140,160,.22)' };
const PAPER = ['#eadfc2', '#e5d9b9'], PICKED = ['#f8e6a4', '#f3de95'], INK = '#4a2916';
/** Where the trader is right now. */
const away = (s) => s.villages[0].people.find((p) => p.trek?.trade)?.trek.trade;
/** Which land lies at this place of the map, given as shares of its width and height. */
export function landAt(u, v) { const x = Math.floor(u * W), y = Math.floor(v * H); return { id: regionAt(x, y), x, y }; }

// Where the roads to other villages lead.
const ROADS = { salt: ['←', ''], hill: ['↑', ''], harbour: ['', '→'] };

let land = null, landOf = '';
/** Ground, plants and buildings. Painted again only when something on it changes. */
function landscape(s, look, chosen, now) {
  if (land && landOf === now) return land;
  landOf = now;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * Q, height: H * Q }), c = canvas.getContext('2d'), items = [];
  const box = (x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(x * Q, y * Q, w * Q, h * Q); };
  c.imageSmoothingQuality = 'high';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const here = regionAt(x, y), i = cell(x, y), g = s.ground[i], kind = s.plants[i];
    if (!seen(s, x, y)) { box(x, y, 1, 1, (here === chosen ? PICKED : PAPER)[chance(x >> 2, y >> 2, 81) > 0.5 ? 1 : 0]); continue; }
    box(x, y, 1, 1, GRASS[look]); if (LAND[here]) box(x, y, 1, 1, LAND[here]);
    if (here === 'hills') { const step = terrace(heightAt(x + 0.5, y + 0.5)); if (step) box(x, y, 1, 1, `rgba(255,236,170,${step * 0.16})`); if (terrace(heightAt(x + 0.5, y - 0.5)) > step) box(x, y, 1, 0.5, 'rgba(110,72,36,.7)'); }
    if (g === WATER) box(x, y, 1, 1, '#4fa3a5');
    else if (g === BRIDGE) box(x, y, 1, 1, '#a8713c');
    else if (paved(g)) box(x, y, 1, 1, '#ecd9a8');
    if (TREES.includes(kind)) items.push([y + 1, x + 0.5, small.tree(kind, look), 0.4 + 0.6 * grown(s, i)]);
    else if (MARKS[kind]) items.push([y + 1, x + 0.5, kind, 1]);
  }
  for (const n of s.villages) {
    for (const p of n.plots) {
      box(p.x, p.y, p.w, p.h, INK); c.fillStyle = '#a56f43'; c.fillRect(p.x * Q + 2, p.y * Q + 2, p.w * Q - 4, p.h * Q - 4);
      p.cells.forEach((o, k) => { if (o.crop) { c.fillStyle = '#6f9a3a'; c.fillRect((p.x + (k % p.w)) * Q + 2, (p.y + Math.floor(k / p.w)) * Q + 2, Q - 4, Q - 4); } });
    }
    for (const b of n.buildings) { const { w, h } = sizeOf(b); items.push([b.y + h, b.x + w / 2, small.house(b), 1.25]); }
  }
  for (const [y, x, name, grow] of items.sort((a, b) => a[0] - b[0])) small.draw(c, name, x * Q, y * Q, (Q / 64) * grow, look === 'winter');
  // Borders between the lands, as long as one of the two is unknown.
  c.fillStyle = 'rgba(74,41,22,.6)';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const here = regionAt(x, y), known = seen(s, x, y);
    for (const [dx, dy] of [[1, 0], [0, 1]]) if (x + dx < W && y + dy < H && regionAt(x + dx, y + dy) !== here && !(known && seen(s, x + dx, y + dy)) && (dx ? y : x) % 3 < 2) c.fillRect((x + dx) * Q - 1, (y + dy) * Q - 1, dx ? 3 : Q, dx ? Q : 3);
  }
  return (land = canvas);
}

let made = null, madeOf = '';
/** The map with its signs. go: what a click on a land does. visit: what a click on another village does. */
export function valleyMap(s, look, camera, chosen, { go, visit }) {
  const ground = [look, Object.keys(s.seen), chosen, Math.floor(s.hour / 2), s.villages.map((n) => `${n.buildings.map((b) => `${b.id}${b.type}${b.level ?? 0}${b.built >= 1}${b.x},${b.y}`)} ${n.plots.map((p) => [p.x, p.y, p.w, p.h])}`)].join('|');
  const boats = s.boats.map((b) => `${Math.round(b.x)} ${Math.round(b.y)}`).join(), now = [ground, Math.round(camera.x), Math.round(camera.y), camera.tile, innerWidth, innerHeight, boats, s.villages.map((n) => n.title), explorers(s).map((p) => p.trek.land), away(s)].join('|');
  if (made && madeOf === now) return made;
  madeOf = now;
  const all = document.createElement('div'), roads = document.createElement('div'), box = document.createElement('div'), canvas = Object.assign(document.createElement('canvas'), { width: W * Q, height: H * Q });
  all.className = 'atlas'; all.dataset.now = now; roads.className = 'roads'; box.className = 'map'; all.append(roads, box);
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Map of the valley');
  canvas.getContext('2d').drawImage(landscape(s, look, chosen, ground), 0, 0);
  canvas.onclick = (e) => { const r = canvas.getBoundingClientRect(); go(landAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)); };
  const put = (node, x, y) => { node.style.left = `${(x / W) * 100}%`; node.style.top = `${(y / H) * 100}%`; box.append(node); return node; };
  const sign = (kind, text, x, y, run, art = null, note = '') => put(plate(kind, text, run, art, note), x, y);
  const plate = (kind, text, run, art = null, note = '') => {
    const b = document.createElement('button'); b.className = `sign ${kind}`; b.onclick = run;
    if (art) b.append(icon(art, 18));
    b.append(text); if (note) { const t = document.createElement('small'); t.textContent = note; b.append(t); }
    return b;
  };
  box.append(canvas);
  // What the screen shows at the moment.
  const vw = Math.min(W, innerWidth / camera.tile), vh = Math.min(H, innerHeight / camera.tile), x0 = Math.max(0, camera.x - vw / 2), y0 = Math.max(0, camera.y - vh / 2), view = document.createElement('div');
  view.className = 'view'; view.style.width = `${(Math.min(vw, W - x0) / W) * 100}%`; view.style.height = `${(Math.min(vh, H - y0) / H) * 100}%`; view.append(Object.assign(document.createElement('span'), { textContent: 'You are here' })); put(view, x0, y0);
  for (const b of s.boats) { const n = icon('icon_boat', 22); n.classList.add('pin'); put(n, b.x, b.y); }
  for (const [id, l] of Object.entries({ home: null, ...LANDS })) {
    const n = s.villages.find((o) => o.place === id), [x, y] = l?.at ?? [0, 0], gone = explorers(s).some((p) => p.trek.land === id);
    // The name of a village stands above its houses, not on them.
    if (n) { const list = n.buildings, left = Math.min(...list.map((b) => b.x)), right = Math.max(...list.map((b) => b.x + sizeOf(b).w)); sign('town', n.title, (left + right) / 2, Math.max(5, Math.min(...list.map((b) => b.y)) - 3), () => go({ id, x: Math.round((left + right) / 2), y: Math.round((Math.min(...list.map((b) => b.y)) + Math.max(...list.map((b) => b.y))) / 2) }), 'icon_home'); }
    else if (l) sign(s.seen[id] ? 'land' : `land dim${chosen === id ? ' on' : ''}`, l.name, x, y, () => go({ id, x: l.at[0], y: l.at[1] }), gone ? 'icon_boots' : null, gone ? 'Someone is on the way' : s.seen[id] ? '' : 'Not explored');
  }
  // Other villages lie beyond the edge, so their signs stand above the map and cover nothing.
  for (const [id, [before, after]] of Object.entries(ROADS)) roads.append(plate('road', [before, NEIGHBOURS[id].name, after].filter(Boolean).join(' '), () => visit(id), away(s) === id ? 'icon_boots' : null));
  return (made = all);
}
