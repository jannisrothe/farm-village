// Pointer, keys, panels and time.
import { allUpgrades, stateOf, GROUPS as UPGRADE_GROUPS } from './overview.js';
import * as g from './rules.js';
import * as vil from './village.js';
import { shortOf, AHEAD } from './needs.js';
import { goalNow, taskList, isDone, later as putOff, again as takeUp } from './goals.js';
import { guideNow, endGuide, wrongSpot, EXPLAIN, topicOf, SIGHT, PAGES, pageDue, knows, show as seenIt } from './guide.js';
import { W, BRIDGE, cell, paved, TREES, MARKS, placeAt, regionAt, onHill } from './map.js';
import { valleyMap } from './atlas.js';
import { ANIMALS, nature, scoreOf, closeTo, loversOf, LOVERS, LIVELY, BARE } from './nature.js';
import { works, step } from './upgrades.js';
import * as sound from './sound.js';
import { loadArt, icon, view, camera, ZOOMS, lookOf, pacing, ease } from './view.js';

const HOUR = 12.5; // real seconds per game hour at 1x: a day lasts 5 minutes
// ?town opens a grown example with a save of its own, so the real game stays as it is.
// ?guide opens a new guided start each time, also with a save of its own.
const asked = new URLSearchParams(location.search), SAMPLE = asked.has('town'), FRESH = asked.has('guide'), KEY = SAMPLE ? 'farm-village-town' : FRESH ? 'farm-village-guide' : 'farm-village-homestead';
const $ = (q) => document.querySelector(q);
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text ?? '', ...props });

let s = null, speed = 1, tool = null, group = null, picked = null, book = null, edit = null, over = null, layer = null, drag = null, hover = null, off = false;
/** The farm a new plot is meant for, or null for the closest one. */
let plotFor = null;
/** The step of the guided start that is open now, or null. */
let lead = null;
try { if (!FRESH) s = g.load(localStorage.getItem(KEY)); } catch { /* no usable save */ }
let old = false;
if (!s && SAMPLE) s = g.load(await (await fetch('assets/town.json')).text());
if (!s) { try { const kept = FRESH ? null : localStorage.getItem(KEY); old = !!kept; if (old) localStorage.setItem(`${KEY}-aside`, kept); } catch { /* not allowed */ } s = g.newGame(!SAMPLE); }
/** A small cross in the corner that closes a window. */
const cross = (run) => el('button', '×', { className: 'x', ariaLabel: 'Close', title: 'Close', onclick: run });
const save = () => { if (!off) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { off = true; say('This browser doesn\'t allow saving, so your village is lost when you close the page. Open Menu, Save and load, and download a game file before you leave.'); } };

await loadArt();
const canvas = $('#valley');
const v = view(canvas);
camera.tile = camera.want = innerWidth < 860 || s.guide ? 32 : 48;

// ---------- build bar ----------
const GROUPS = [
  { id: 'look', name: 'Look', icon: 'icon_hand' },
  { id: 'plot', name: 'Plot', icon: 'eq_plot', tool: 'plot' },
  { id: 'fields', name: 'Sow', icon: 'icon_seeds', items: Object.keys(g.CROPS) },
  { id: 'homes', name: 'Build', icon: 'icon_home', tabs: {
    Homes: ['hut', 'hut2', 'hut3', 'well'],
    'Farm and trade': ['farm', 'barn', 'shop', 'tradepost', 'dock'],
    Food: ['handmill', 'oven', 'inn', 'pickler', 'press', 'pastry', 'winery', 'drying'],
    Crafts: ['yard', 'lodge', 'sawmill', 'claypit', 'pottery', 'weaver', 'tailor', 'joiner'],
    Village: ['school', 'steward', 'greenhouse', 'bath', ...Object.keys(g.PROJECTS)],
    Paths: ['trail', 'road'],
  } },
  { id: 'decor', name: 'Decorate', icon: 'icon_flower', tabs: {
    'Trees and bushes': ['grove', 'oak', 'birch', 'pine', 'blossom', 'bush'],
    'For animals': ['berry', 'nestbox', 'rack', 'den', 'pond'],
    Flowers: ['daisies', 'pink', 'blue', 'pot', 'cone'],
    'Streets and squares': ['brick', 'flags', 'tiles', 'fence', 'wall', 'hedge', 'lantern', 'bench', 'signpost', 'arch', 'flagpole', 'bunting', 'fountain', 'flowercart', 'parasol', 'sundial'],
    'Large decoration': ['statue', 'bandstand', 'clocktower'],
  } },
  { id: 'axe', name: 'Clear', icon: 'icon_axe', tool: 'clear' },
];
/** How much of a good in the barn goes bad within a day, in words. */
const bad = (k) => { const n = Math.floor(g.OUTSIDE.includes(k) ? 0 : g.badIn(s, k, s.goods[k])); return n ? `${n} go bad within a day` : ''; };
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const priceOf = (o) => `${o.coins} coins${o.wood ? `, ${o.wood} wood` : ''}${o.planks ? `, ${o.planks} planks` : ''}${o.bricks ? `, ${o.bricks} bricks` : ''}${o.glass ? `, ${o.glass} glass` : ''}`;
const info = (id) => {
  if (g.PATHS[id]) return { ...g.PATHS[id], art: { road: 'icon_road', trail: 'icon_street' }[id] ?? `icon_${id}`, cost: `${g.PATHS[id].coins} a tile` };
  if (id === 'grove') return { name: 'Grove', coins: g.GROVE_COST, art: 'beech', cost: `${g.GROVE_COST} a tree`, note: 'Draw an area and it fills with mixed young trees' };
  if (g.CROPS[id]) return { ...g.CROPS[id], art: `icon_${id}`, coins: g.CROPS[id].seed, cost: `${g.CROPS[id].seed} a tile` };
  const d = g.costOf(s, id);
  return { ...d, art: id, cost: d.project ? 'In three parts' : priceOf(d) };
};
/** What this village can never use is not offered: buildings of other characters, crops of other lands. */
const offered = (id) => (g.BUILDINGS[id]?.char ?? s.character) === s.character && (g.CROPS[id]?.land ?? s.place) === s.place;
/** Everything a group offers here: what can be built now, and what the next stage brings. */
const inReach = (id) => offered(id) && (info(id).stage ?? 0) <= s.stage + 1;
const tabsOf = (o) => Object.entries(o?.tabs ?? {}).map(([name, items]) => [name, items.filter(inReach)]).filter(([, items]) => items.some((id) => g.open(s, id)));
const groupOf = (id) => GROUPS.find((o) => o.items?.includes(id) || Object.values(o.tabs ?? {}).some((items) => items.includes(id)));
const tabs = {}; // the tab that was open last, for each group
function choose(next, from = group) {
  if (lead && next) until = 0; // An old message would cover the marked spot on a phone.
  holding = false; tool = next; plotFor = null; group = from; picked = null; drag = null; edit = null; if (group) book = null;
  canvas.style.cursor = tool ? 'crosshair' : 'grab';
  bars(); card(); pages(); goals();
}
function bars() {
  $('#groups').replaceChildren(...GROUPS.map((o) => {
    const b = el('button');
    b.append(icon(o.icon, 32), o.name);
    b.dataset.id = o.id;
    b.setAttribute('aria-pressed', o.id === (group ?? 'look'));
    if (lead && o.id !== 'look' && o.id !== homeOf(lead.tool)) b.disabled = true;
    // Pressed once it opens the list, or shows it again while something is being placed. Pressed twice it closes.
    b.onclick = () => (o.id === 'look' || (group === o.id && (o.tool || !tool)) ? choose(null, null) : choose(o.tool ?? null, o.id));
    return b;
  }));
  refill();
}
/** The panel above the bar: everything a group offers, or the one thing being placed. */
function refill() {
  const o = GROUPS.find((q) => q.id === group), box = $('#items');
  box.hidden = !o || !!o.tool;
  document.body.classList.toggle('open', !box.hidden); document.body.classList.toggle('listing', !box.hidden && !tool);
  if (!box.hidden) fill(box, tool ? [chosenItem(o)] : list(o));
  document.body.style.setProperty('--up', `${box.hidden ? 0 : box.offsetHeight + 14}px`);
}
/** What it costs, with a small picture for each. What is missing is red. */
function costs(d) {
  const row = el('small', '', { className: 'costs' });
  if (d.project || !g.BUILDINGS[d.id]) row.append(d.cost); else for (const k of ['coins', 'wood', 'planks', 'bricks', 'glass']) if (d[k]) { const n = el('span', '', { title: k, className: (k === 'glass' ? s.goods.glass.n : s[k]) < d[k] ? 'short' : '' }); n.append(icon(k === 'coins' ? 'icon_coin' : `icon_${k}`, 18), d[k]); row.append(n); }
  if (!g.BUILDINGS[d.id] && s.coins < d.coins) row.classList.add('short');
  return row;
}
/** The open list: tabs on top, below them everything of that kind. */
function list(o) {
  const all = tabsOf(o), now = all.find(([name]) => name === tabs[o.id]) ?? all[0], top = el('div', '', { className: 'top' }), grid = el('div', '', { className: o.id === 'homes' ? 'grid big' : 'grid' });
  if (now) { const row = el('div', '', { className: 'tabs' }); for (const [name] of all) { const b = el('button', name, { disabled: !!lead, onclick: () => { tabs[o.id] = name; holding = false; refill(); goals(); } }); b.dataset.tab = name; b.setAttribute('aria-pressed', name === now[0]); row.append(b); } top.append(row); } else top.append(el('strong', 'What do you want to sow?'));
  top.append(cross(() => choose(null, null)));
  const items = now ? now[1] : o.items.filter(inReach), bare = (id) => (g.BUILDINGS[id]?.jars && !g.hasPottery(s) ? 'Needs a pottery first, for jars' : g.BUILDINGS[id]?.salt && !g.hasTrader(s) ? 'Needs a merchant house first, for salt' : null), late = (id) => !g.open(s, id) || !!bare(id);
  grid.append(...items.sort((a, b) => late(a) - late(b)).map((id) => {
    const d = { ...info(id), id }, b = el('button', '', { title: d.note ?? '', disabled: late(id) || (!!lead && id !== lead.tool), onclick: () => choose(id) }), text = el('span');
    b.dataset.id = id;
    text.append(el('b', d.name), !g.open(s, id) ? el('small', `From ${g.STAGES[d.stage].name.toLowerCase()}, ${g.STAGES[d.stage].homes} homes`) : bare(id) ? el('small', bare(id)) : costs(d));
    if (o.id === 'homes' && d.note) text.append(el('small', d.note, { className: 'note' }));
    b.append(icon(late(id) ? 'icon_lock' : d.art, 46), text);
    return b;
  }));
  return [top, grid];
}
/** One line while something is being placed, so that the map stays free. */
function chosenItem(o) {
  const d = { ...info(tool), id: tool }, row = el('div', '', { className: 'now' }), text = el('span');
  text.append(el('b', d.name), costs(d)); if (d.note) text.append(el('small', d.note, { className: 'note' }));
  row.append(icon(d.art, 46), text, el('button', 'Choose another', { onclick: () => choose(null, o.id) }), cross(() => choose(null, null)));
  return row;
}

// ---------- pointer ----------
const fingers = new Map();
let hoverAt = [0, 0], mouse = true;
const tileAt = (e) => v.toTile(e.clientX, e.clientY).map(Math.floor);
const boxOf = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 });
const line = (kind) => (!!g.PATHS[kind] && !g.PATHS[kind].area) || ['fence', 'wall', 'hedge'].includes(kind);
function tilesOf(a, b) {
  if (g.BUILDINGS[tool] || lead?.spots) return [b];
  if (line(tool)) { // along the longer side first, then around the corner
    const out = [], [ax, ay] = a, [bx, by] = b, flat = Math.abs(bx - ax) >= Math.abs(by - ay);
    const across = () => { for (let x = ax; x !== bx; x += Math.sign(bx - ax)) out.push([x, flat ? ay : by]); };
    const down = () => { for (let y = ay; y !== by; y += Math.sign(by - ay)) out.push([flat ? bx : ax, y]); };
    if (flat) { across(); down(); } else { down(); across(); }
    return [...out, b];
  }
  const area = g.DECOR[tool]?.area;
  if (g.DECOR[tool] && !area) return [b];
  const out = [];
  // Bushes and trees keep some room between them, so that people get through. The pattern starts where the drag did.
  const here = (x, y) => (area === 2 ? !(x % 2) && !(y % 2) : area === 3 ? (x + 2 * y) % 3 === 0 : true);
  for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) if (here(x - a[0], y - a[1])) out.push([x, y]);
  return out.slice(0, 600);
}
/** The great bridge always lies straight across the river. */
const centre = (at) => caught(middle(at));
/** During the guide the marked spot catches a building that is held close to it. */
const caught = ([x, y]) => { const far = ([a, b]) => Math.hypot(a - x, b - y), at = lead?.tool === tool ? (lead.spots?.(s) ?? (lead.spot ? [lead.spot(s)] : [])).sort((p, q) => far(p) - far(q))[0] : null; return at && far(at) <= (lead.fixed ? 4 : 1.5) ? at : [x, y]; };
/** The drawn plot. During the guide it becomes the marked field as soon as it covers a part of it. */
function fieldOf(a, b) {
  const box = boxOf(a, b), m = lead?.id === 'plot' && lead.box(s);
  return m && Math.min(box.x + box.w, m.x + m.w) - Math.max(box.x, m.x) >= 2 && Math.min(box.y + box.h, m.y + m.h) - Math.max(box.y, m.y) >= 2 ? { ...m } : box;
}
const offField = (box) => (lead?.id === 'plot' && box.x !== lead.box(s).x ? 'Hold and drag over the marked field' : null);
/** Before the first sale: a warning when too little is left for the buildings that are still missing. */
const thin = (coins, what = null) => { const n = lead ? null : g.stillNeeds(s, what); return n && coins > 0 && s.coins >= coins && s.coins - coins < n.coins ? `Leaves too little for the ${listed(n.names)}` : null; };
const middle = ([x, y]) => (tool === 'greatbridge' ? [Math.abs(g.bridgeX(y - 1) + 4 - x) < 9 ? g.bridgeX(y - 1) : x - 4, y - 1] : g.BUILDINGS[tool] ? [x - Math.floor(g.shapeOf(tool).w / 2), y - g.shapeOf(tool).h + 1] : [x, y]);
/** Whether only a street or path can be cleared here, no plant on it. */
const bareStreet = ([x, y]) => { const i = cell(x, y); return paved(s.ground[i]) && s.ground[i] !== BRIDGE && !s.plants[i]; };
/** Everything a drawn area would clear. Buildings only go with a single click on them. Streets only go when the drawing starts on one, and then nothing else does, so that felling trees never takes a street along. */
const clearable = (tiles, from = tiles[0]) => (bareStreet(from) ? tiles.filter(bareStreet) : tiles.filter(([x, y]) => { const i = cell(x, y), c = g.spotAt(s, x, y); return (s.plants[i] && s.chop[i] === undefined) || c?.crop || c?.plan; }));
/** How carts get to a building, in words. */
const wayTo = (s, b) => {
  if (b.type === 'barn') return paved(s.ground[cell(...g.doorOf(b))]) ? 'paved up to the door' : 'not paved up to the door';
  if (!g.carted(b.type)) return 'not needed here';
  return { 2: 'connected, double loads', 1.5: 'trail, half more on carts' }[g.linkOf(s, b)] ?? 'not connected';
};
/** What is missing for a street, or null when there is nothing to do. */
const gapTo = (s, b) => {
  const at = g.doorOf(b), here = paved(s.ground[cell(...at)]), barn = s.buildings.find((o) => o.type === 'barn' && o.built >= 1);
  if (b.type === 'barn') return here ? null : 'Pave the square in front of the door with Build, Paths. Without it no street can start here.';
  if (!g.carted(b.type) || g.linkOf(s, b) > 1) return null;
  if (!barn) return 'Streets lead to a barn, so build one first.';
  if (!paved(s.ground[cell(...g.doorOf(barn))])) return 'The square in front of the barn\'s door is not paved yet, so nothing is connected.';
  return !here && g.byStreet(s, at) ? 'Only the square in front of the door is missing. Pave it with Build, Paths, and carts carry double.' : here ? 'There is a gap on the way to the barn.' : 'It works without a street. With one from this door to the barn, carts carry double.';
};
/** The doors that carts go to, and whether a street or trail links them to a barn. more: tiles about to be laid. */
function doors(more = null, paths = false) {
  const net = g.streets(s, more, paths);
  return s.buildings.filter((b) => b.type === 'barn' || g.carted(b.type)).map((b) => { const at = g.doorOf(b); return { x: at[0], y: at[1], on: g.onStreet(s, at, net) }; });
}
/** How many of these tiles of a plot are on the wrong ground for a crop, in words. */
const offLand = (crop, tiles) => { const n = tiles.filter(([x, y]) => g.plotAt(s, x, y) && !g.takes(crop, x, y)).length; return n ? `. Not on ${count(n, 'tile')}: ${g.CROPS[crop].note.split('.')[0].toLowerCase()}` : ''; };
/** In the hills: how much of a field lies on the slopes, where grapes and apples grow. */
const slopes = (box) => { if (s.place !== 'hills') return ''; let n = 0; for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) if (onHill(x, y)) n++; const all = box.w * box.h; return n === all ? 'All of it is on the hillside, good for grapes' : n ? `${n} of ${all} tiles are on the hillside, grapes only grow there` : 'Not on the hillside, so no grapes'; };
const EXHAUSTED = `Exhausted soil: only beans, or a rest until it is back at ${g.FIT}`;
/** What the tool would do right now: tiles with their state, the sum and why not. */
function quote() {
  if (!tool || !hover) return null;
  const from = drag?.from ?? hover, tiles = tilesOf(from, hover).map(centre);
  if (tool === 'plot') {
    if (!drag) return { reach: true, tiles: [{ x: hover[0], y: hover[1], ok: true }], farm: plotFor, text: plotFor ? `Drag to draw a plot for ${g.nameOf(s, s.buildings.find((b) => b.id === plotFor))}` : 'Drag to draw a plot. The closest farm works it' };
    const box = fieldOf(from, hover), off = offField(box), can = off ? { ok: false, why: off } : g.plotFits(s, box, { farm: plotFor }), coins = box.w * box.h * g.SOIL_COST, poor = can.ok && s.coins < coins;
    return { reach: true, box, farm: can.farm?.id, ok: can.ok && !poor, bad: !can.ok || poor, warn: can.ok && thin(coins), text: poor ? 'Not enough coins' : can.ok ? `${box.w} × ${box.h}, ${coins} coins. Worked by ${g.nameOf(s, can.farm)}, which has ${g.freeTiles(s, can.farm) - box.w * box.h} tiles left after that${slopes(box) ? `. ${slopes(box)}` : ''}` : can.why };
  }
  if (tool === 'grove') { const trees = g.grove(s, tiles), n = Math.min(trees.length, Math.floor(s.coins / g.GROVE_COST)); return { tiles: tiles.map(([x, y]) => ({ x, y, ok: g.fits(s, 'oak', x, y).ok })), trees: trees.slice(0, n), warn: n && thin(n * g.GROVE_COST), bad: !n, text: n ? `${count(n, 'tree')}, ${n * g.GROVE_COST} coins` : drag ? 'No room for trees' : 'Drag to plant a grove' }; }
  if (g.CROPS[tool]) {
    const seed = g.CROPS[tool].seed; let n = 0;
    const list = tiles.map(([x, y]) => { const c = g.spotAt(s, x, y), ok = !!c && g.takes(tool, x, y) && g.canSow(c, tool) && (n + 1) * seed <= s.coins; if (ok) n++; return { x, y, ok }; });
    if (!n && tiles.length === 1 && g.spotAt(s, ...tiles[0])?.crop) return null;
    return { tiles: list, warn: n && thin(n * seed), text: n ? `${count(n, 'tile')}, ${n * seed} coins${offLand(tool, tiles)}` : s.coins < seed ? 'Not enough coins' : list.some((t) => { const c = g.spotAt(s, t.x, t.y); return c && !g.bears(c, tool); }) ? EXHAUSTED : list.some((t) => g.plotAt(s, t.x, t.y)) ? (list.some((t) => g.plotAt(s, t.x, t.y) && !g.takes(tool, t.x, t.y)) ? (g.CROPS[tool].land ? g.CROPS[tool].note.split('.')[0] : 'Only grows near water') : 'Already sown') : 'Seeds need a plot. Draw one first', bad: !n };
  }
  if (tool === 'clear') {
    if (tiles.length === 1) return over ? { tiles: [], text: over.text } : { tiles: [{ x: hover[0], y: hover[1], ok: clearable(tiles).length > 0 }], text: clearable(tiles).length ? 'Clear this' : 'Nothing to clear here', bad: !clearable(tiles).length };
    const list = clearable(tiles, from), trees = list.filter(([x, y]) => TREES.includes(s.plants[cell(x, y)])).length, rest = list.length - trees;
    if (bareStreet(from)) return { box: boxOf(from, hover), ok: false, tiles: [], text: `Remove ${count(list.length, 'street square')}`, bad: true };
    return { box: boxOf(from, hover), ok: false, tiles: [], text: [trees && `Fell ${count(trees, 'tree')}`, rest && `clear ${count(rest, 'thing')}`].filter(Boolean).join(', ') || 'Nothing to clear here', bad: true };
  }
  const b = g.BUILDINGS[tool] ? g.costOf(s, tool) : null, price = g.costOf(s, tool).coins;
  if (b) {
    const [x, y] = tiles[0], can = tool === 'farmersmarket' ? g.marketFits(s, x, y) : g.fits(s, tool, x, y), { w, h, door } = g.shapeOf(tool), why = lead && wrongSpot(s, lead, x, y) ? wrongSpot(s, lead, x, y) : !can.ok ? can.why : s.coins < b.coins ? 'Not enough coins' : s.wood < (b.wood ?? 0) ? `Needs ${b.wood} wood` : s.planks < (b.planks ?? 0) ? `Needs ${b.planks} planks` : s.bricks < (b.bricks ?? 0) ? `Needs ${b.bricks} bricks` : null;
    const list = []; for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) list.push({ x: x + dx, y: y + dy, ok: !why });
    const trees = why ? 0 : g.treesOn(s, tool, x, y).length, fells = trees ? `, ${count(trees, 'tree')} felled first` : '';
    return { tiles: list, what: tool, ok: !why, bad: !!why, warn: !why && thin(b.coins, tool), doors: g.carted(tool) ? doors(null, true) : null, link: g.carted(tool) ? g.loadAt(s, [x + door[0], y + door[1]]) > 1 : null, text: why ?? (b.home && !g.wellNear(s, x, y) ? 'No well nearby' : g.carted(tool) ? `${priceOf(b)}, ${{ 2: 'on a street to the barn', 1.5: 'on a trail to the barn' }[g.loadAt(s, [x + door[0], y + door[1]])] ?? (g.byStreet(s, [x + door[0], y + door[1]]) ? 'one square short of the street' : 'no street to the barn yet')}` : tool === 'greenhouse' ? `${priceOf(b)}, ${count(s.plots.filter((p) => g.byGlass(p, x + w / 2, y)).length, 'plot')} within reach` : tool === 'lodge' ? `${priceOf(b)}, ${count(vil.treesNear(s, { x, y }).length, 'grown tree')} within reach` : b.project ? `${b.name}, first part needs ${g.PROJECTS[tool].parts[0].needs.coins} coins and goods` : priceOf(b)) + (why ? '' : fells) };
  }
  let n = 0, why = '';
  const list = tiles.map(([x, y]) => { const off = lead && wrongSpot(s, lead, x, y), can = off ? { ok: false, why: off } : g.fits(s, tool, x, y), ok = can.ok && (n + 1) * price <= s.coins; if (ok) n++; else why = can.ok ? 'Not enough coins' : can.why; return { x, y, ok }; });
  return { tiles: list, what: tool, sprite: g.PATHS[tool] ? null : tool, warn: n && thin(n * price), bad: !n, doors: g.PATHS[tool] ? doors(new Set(list.filter((t) => t.ok).map((t) => cell(t.x, t.y))), tool === 'trail') : null, text: !n ? why : !g.DECOR[tool]?.area ? `${n * price} coins` : tiles.length > 1 ? `${n} of them, ${n * price} coins` : `${price} coins${drag ? '' : '. Drag to plant a whole area'}` };
}
/** Who fells the trees you mark. */
const fellers = () => (g.hasLodge(s) ? s.people.filter((p) => s.buildings.find((b) => b.id === p.job)?.type === 'lodge') : g.builders(s));
const crew = () => { const names = fellers().map((p) => p.name); return names.length > 2 ? 'The woodcutters' : names.join(' and '); };
const noCrew = () => (g.hasLodge(s) ? 'Nobody can fell it yet: hire someone at the woodcutter\'s lodge.' : 'Nobody can fell it yet: build a woodcutter\'s lodge.');
function clearOne() {
  const [x, y] = hover, b = over?.kind === 'building' ? s.buildings.find((o) => o.id === over.ref) : null;
  const at = over?.kind === 'plant' ? [over.ref % W, Math.floor(over.ref / W)] : b ? [b.x, b.y] : [x, y];
  const r = g.clear(s, ...at);
  if (!r.ok) return say(r.why);
  if (r.marked) { float(...at, 'Marked', 'axe'); say(`Marked. ${fellers().length ? `${crew()} will fell it.` : noCrew()}`); }
  if (r.marked === false) say('The tree stays.');
}
function use() {
  const warn = !mouse && quote()?.warn, topic = g.CROPS[tool] ? 'sow' : topicOf(tool), before = s.coins, tiles = tilesOf(drag.from, hover).map(centre), spend = (coins, at) => float(...at, `−${coins}`, 'coin');
  if (tool === 'plot') {
    const box = fieldOf(drag.from, hover), r = offField(box) ? { why: offField(box) } : g.addPlot(s, box, plotFor);
    if (!r.ok) return say(r.why);
    spend(r.coins, [r.plot.x + r.plot.w / 2, r.plot.y]);
    choose(null, null); if (!lead) picked = { kind: 'plot', ref: r.plot.id }; card();
  } else if (tool === 'grove') {
    const { n, coins } = g.plantGrove(s, tiles);
    if (n) spend(coins, tiles[0]); else say('Drag over free grass to plant a grove.');
  } else if (g.CROPS[tool]) {
    const { n, coins } = g.sow(s, tool, tiles);
    if (n) spend(coins, tiles[Math.floor(tiles.length / 2)]); else say(quote()?.text);
  } else if (tool === 'clear') {
    if (tiles.length === 1) clearOne();
    else {
      const list = clearable(tiles, drag.from), trees = list.filter(([x, y]) => TREES.includes(s.plants[cell(x, y)])).length;
      for (const [x, y] of list) g.clear(s, x, y);
      say(trees ? `${count(trees, 'tree')} marked. ${fellers().length ? `${crew()} will fell them one by one.` : noCrew().replace(' it ', ' them ')}` : list.length ? 'Cleared.' : 'Nothing to clear there.');
    }
  } else if (g.DECOR[tool]?.area && tiles.length > 1) {
    const { n, coins } = g.plantArea(s, tool, tiles);
    if (n) { spend(coins, tiles[Math.floor(tiles.length / 2)]); say(`${n} planted.`); } else say(quote()?.text);
  } else {
    let spent = 0, why = lead ? wrongSpot(s, lead, ...tiles[0]) : null;
    if (why) return say(why);
    for (const [x, y] of tiles) { const r = g.place(s, tool, x, y); if (r.ok) spent += r.coins; else why = r.why; }
    if (spent) spend(spent, tiles[0]); else say(why);
    if (spent && g.BUILDINGS[tool]) { const id = tool === 'farmersmarket' ? s.buildings.find((o) => o.type === tool).id : s.buildings.at(-1).id; choose(null, null); if (!lead) picked = { kind: 'building', ref: id }; card(); }
  }
  // Whoever has done it needs no explanation any more. On a phone nothing hovers, so the warning comes now.
  if (s.coins < before || topic === 'clear') (s.taught ??= {})[topic] = true;
  if (warn && s.coins < before) say(`${warn}. A neighbour helps with those if you run out.`);
  if (lead) panels();
  save();
}
// ---------- moving and resizing a plot ----------
const chosen = () => (picked?.kind === 'plot' ? s.plots.find((p) => p.id === picked.ref) : null);
/** Which part of the selected plot this point is on: a corner or the inside. */
/** The place in the fence closest to the pointer while a gate is being set. */
function gateHere(e) {
  const p = picked?.gate && !tool ? chosen() : null;
  if (!p) return null;
  const [x, y] = v.toTile(e.clientX, e.clientY), far = ([a, b, dx, dy]) => Math.hypot(a + 0.5 + dx / 2 - x, b + 0.5 + dy / 2 - y), edge = g.edgesOf(p).sort((a, b) => far(a) - far(b))[0];
  return far(edge) < 1.6 ? { p, edge, can: g.gateFits(s, p, edge) } : null;
}
function grip(e) {
  const p = chosen();
  if (!p || tool || picked.gate) return null;
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [sx, sy] = v.toScreen(p.x + cx * p.w, p.y + cy * p.h); if (Math.hypot(sx - e.clientX, sy - e.clientY) < (e.pointerType === 'touch' ? 26 : 16)) return { p, corner: [cx, cy] }; }
  const [x, y] = v.toTile(e.clientX, e.clientY);
  return x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h ? { p, corner: null } : null;
}
function reshape(e) {
  const { p, corner, start } = drag.grip, [x, y] = v.toTile(e.clientX, e.clientY);
  let box;
  if (corner) {
    const ex = Math.round(x), ey = Math.round(y), [cx, cy] = corner, left = cx ? p.x : Math.min(ex, p.x + p.w - 1), top = cy ? p.y : Math.min(ey, p.y + p.h - 1);
    box = { x: left, y: top, w: (cx ? Math.max(ex, p.x + 1) : p.x + p.w) - left, h: (cy ? Math.max(ey, p.y + 1) : p.y + p.h) - top };
  } else box = { x: p.x + Math.round(x - start[0]), y: p.y + Math.round(y - start[1]), w: p.w, h: p.h };
  const can = g.plotFits(s, box, { own: p, farm: p.farm }), coins = g.changeCost(p, box), poor = s.coins < coins;
  edit = { box, ok: can.ok && !poor, text: !can.ok ? can.why : poor ? 'Not enough coins' : corner ? `${box.w} × ${box.h}${coins ? `, ${coins} coins` : ''}` : 'Move here' };
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  hover = tileAt(e);
  if (fingers.size === 2) { edit = null; drag = { pinch: spread(), tile: camera.want }; return; }
  hoverAt = [e.clientX, e.clientY];
  const held = e.button === 0 ? grip(e) : null;
  if (held) { drag = { grip: { ...held, start: v.toTile(e.clientX, e.clientY) }, x: e.clientX, y: e.clientY, far: 0 }; return; }
  const pan = !tool || e.button !== 0;
  drag = { pan, from: hover, x: e.clientX, y: e.clientY, far: 0 };
  if (pan) canvas.style.cursor = 'grabbing';
});
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
canvas.addEventListener('pointermove', (e) => {
  const old = fingers.get(e.pointerId);
  if (old) fingers.set(e.pointerId, [e.clientX, e.clientY]);
  mouse = e.pointerType !== 'touch';
  hover = tileAt(e);
  hoverAt = [e.clientX, e.clientY];
  if (!drag) return;
  if (drag.grip) { drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (drag.far >= 6) reshape(e); return; }
  if (drag.pinch) {
    const k = spread() / drag.pinch;
    if (k > 1.35) { zoom(1); drag.pinch = spread(); } else if (k < 0.74) { zoom(-1); drag.pinch = spread(); }
    if (old) move((old[0] - e.clientX) / 2, (old[1] - e.clientY) / 2);
  } else if (drag.pan && old) { drag.far += Math.hypot(e.clientX - old[0], e.clientY - old[1]); move(old[0] - e.clientX, old[1] - e.clientY); }
});
const move = (dx, dy) => { camera.x += dx / camera.tile; camera.y += dy / camera.tile; v.keep(); };
const end = (e) => {
  fingers.delete(e.pointerId);
  if (!drag) return;
  const d = drag;
  if (e.type === 'pointerup' && !d.pinch) {
    if (d.grip) {
      if (edit) { const r = g.changePlot(s, d.grip.p, edit.box); if (r.ok) delete d.grip.p.drawn; if (!r.ok) say(r.why); else if (r.coins) float(edit.box.x + edit.box.w / 2, edit.box.y, `−${r.coins}`, 'coin'); picked.tile = null; save(); } else pick(e);
    } else if (!d.pan) { if (tool === 'clear') over = under(e); use(); }
    else if (d.far < 6 && picked?.gate) {
      const at = gateHere(e);
      if (!at) picked.gate = false; else if (!at.can.ok) say(at.can.why); else { g.setGate(s, at.p, at.edge); picked.gate = false; say('This is the way in now.'); }
      holding = false; card(); save();
    } else if (d.far < 6 && !tool) { if (group) choose(null, null); pick(e); }
  }
  edit = null;
  if (!fingers.size) { drag = null; canvas.style.cursor = tool ? 'crosshair' : 'grab'; if (e.pointerType === 'touch') hover = null; }
};
canvas.addEventListener('pointerup', end);
canvas.addEventListener('pointercancel', end);
canvas.addEventListener('pointerleave', () => { if (!drag) hover = null; });
let rolled = 0;
canvas.addEventListener('wheel', (e) => { e.preventDefault(); rolled += e.deltaY; if (Math.abs(rolled) > 60) { zoom(rolled < 0 ? 1 : -1, e); rolled = 0; } }, { passive: false });
function zoom(step, e) {
  const next = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(camera.want) + step))];
  if (next === camera.want) return;
  if (e) { const [x, y] = v.toTile(e.clientX, e.clientY), k = camera.tile / next; camera.x = x + (camera.x - x) * k; camera.y = y + (camera.y - y) * k; }
  camera.want = next;
}
const keys = new Set();
const MOVES = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || $('#ask').open || $('#keep').open || $('#grown').open || $('#event').open) return;
  const k = e.key.toLowerCase();
  if (MOVES[k]) { keys.add(k); e.preventDefault(); }
  if (k === 'escape') { $('#menu').hidden = true; drag = null; book = null; choose(null, null); }
  if (k === 'h') home();
  if (k === '+' || k === '=') zoom(1);
  if (k === '-') zoom(-1);
  if (k === ' ' && !(e.target.closest?.('button, select, input'))) { e.preventDefault(); pace(speed ? 0 : 1); }
});
document.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// ---------- cards ----------
const PLANT = { oak: 'Oak', beech: 'Beech', pine: 'Pine', birch: 'Birch', blossom: 'Blossoming tree', rock: 'Rock' };
const plantName = (kind) => MARKS[kind] ?? PLANT[kind] ?? g.DECOR[kind]?.name ?? null;
/** What lies under the pointer and can be selected or cleared. */
function under(e) {
  const o = v.hit(e.clientX, e.clientY);
  if (!o || (o.kind === 'plant' && !plantName(s.plants[o.ref]))) return null;
  return { kind: o.kind, ref: o.ref };
}
function pick(e) {
  const [x, y] = v.toTile(e.clientX, e.clientY).map(Math.floor), plot = g.plotAt(s, x, y), o = under(e);
  if (lead && !(lead.whole && plot) && !['building', 'person'].includes(o?.kind) && !g.buildingAt(s, x, y)) { picked = null; return card(); }
  if (!g.seen(s, x, y)) { picked = null; book = { page: 'valley', tab: 'Map', land: regionAt(x, y) }; card(); return pages(); }
  if (o?.kind === 'boat') { picked = null; book = { page: 'valley', tab: 'Boats', boat: o.ref.id }; card(); return pages(); }
  // Building sites have gaps to look through. The ground below them counts as well.
  const site = !o && !plot && g.buildingAt(s, x, y);
  picked = site ? { kind: 'building', ref: site.id } : o && !(plot && o.kind === 'plant') ? o : plot ? { kind: 'plot', ref: plot.id, tile: [x, y] } : null;
  book = null;
  openShop();
  card(); pages();
}
/** A click on the farm shop opens its page: that is where prices are set. */
function openShop() { const b = picked?.kind === 'building' && g.shopsOf(s).find((o) => o.id === picked.ref); if (b) { picked = null; book = { page: 'shop', at: b.id }; } }
// Panels are only filled again when something changed, and never while a button in them is held down.
let holding = false;
const shown = new WeakMap();
function fill(box, list) {
  const now = list.map((n) => n.outerHTML).join('');
  if (holding || shown.get(box) === now) return;
  shown.set(box, now);
  box.replaceChildren(...list);
}
/** The button that sows a whole plot with what the guide asks for. */
const WHOLE = '[data-sow="potato"]';
/** During the guide only the button it points at works in a card. */
const lock = (list, open = null) => { if (lead) for (const n of list) for (const b of [n, ...n.querySelectorAll('button, select, input')]) if (b.matches('button, select, input') && !b.matches('.x') && !b.closest('.lesson') && !(open && b.matches(open))) { b.disabled = true; b.setAttribute('disabled', ''); } };
for (const q of ['#card', '#book', '#items', '#goal', '#guide']) $(q).addEventListener('pointerdown', () => { holding = true; });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => setTimeout(() => { holding = false; }));

/** Why the plants of a farm are thirsty, and what helps. */
const thirst = (farm) => (g.waterFor(s, farm) ? 'There is water, but the farmers can\'t keep up. More hands or a better can help.' : g.wellsOf(s, farm).length ? 'The wells of this farm give too little water. Improve one or build another.' : 'This farm has no well close by, so water comes from far away. Build one near it.');
const DOING = { fell: 'Felling a tree', make: 'At work inside', load: 'Loading a cart', swap: 'On the way with a cart', bring: 'Bringing the cart back', fetch: 'Fetching food', home: 'Carrying food home', teach: 'Teaching', tend: 'At work inside', order: 'Looking after the fields', sow: 'Digging and sowing', water: 'Watering', harvest: 'Harvesting', chop: 'Felling a marked tree', fill: 'Fetching water', build: 'Building', leave: 'Setting off for another village', unpack: 'Coming back from another village', store: 'Carrying the harvest to the farm' };
const IDLE = { turn: 'Goes next, once the other trader has set off', list: 'Waiting for a trip with a list', packs: 'Waiting for the goods to sell', coins: 'Waiting: not enough coins for your list', enough: 'Resting: there is enough in the barn', quiet: 'Nothing to do right now', carrier: 'Waiting for a carrier from the barn', ...Object.fromEntries(Object.entries(g.GOODS).map(([k, o]) => [k, `Waiting for ${o.name.toLowerCase()}`])), trees: 'No grown trees nearby', full: 'Waiting: the barn is full', way: 'The way is blocked' };
const PLACES = { shop: 'the farm shop', dock: 'the landing stage', tradepost: 'the merchant house' };
const GUEST = { visitor1: 'A lady from the next village', visitor2: 'A traveller', merchant: 'The merchant' };
const small = (good) => g.GOODS[good].name.toLowerCase();
const face = (b) => (b.mood >= 65 ? 'icon_happy' : b.mood >= 40 ? 'icon_ok' : 'icon_sad');
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const jobName = (c) => { if (c.type === 'chop') return `Fell a ${PLANT[s.plants[cell(c.x, c.y)]]?.toLowerCase() ?? 'tree'}`; const b = s.buildings.find((o) => o.id === c.id); return b.built < 1 ? g.BUILDINGS[b.type].name : `${b.turn ? `${g.BUILDINGS[b.turn].name} for` : 'Improve:'} ${b.turn ? (b.family ? `the ${b.family} family` : `the ${g.BUILDINGS[b.type].name.toLowerCase()}`) : g.BUILDINGS[b.type].fields ? g.nameOf(s, b) : g.BUILDINGS[b.type].name.toLowerCase()}`; };
/** Words in a row: a, b and c. */
const listed = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]);
/** How the next one at a workplace is called, by how many are there. */
const NEXT = ['first', 'second', 'third', 'fourth'];
/** The limit of a workshop that goes on as long as the barn has room. */
const NEVER = 1e6;
/** The green button that every workplace has. after: what is drawn anew. */
function hireButton(b, after) {
  const n = vil.workersOf(s, b).length, hire = el('button', '', { className: 'hire', onclick: () => { const r = vil.hire(s, b); sound.play(r.ok ? 'hire' : 'no'); say(r.ok ? `${r.p.name} works as a ${g.BUILDINGS[b.type].trade.toLowerCase()} now.` : `${r.why}.`); holding = false; after(); save(); } });
  hire.append(icon('icon_hire', 26), n ? `Hire a ${NEXT[n]} person` : 'Hire someone');
  return hire;
}
/** What someone works as. */
const tradeOf = (p, at) => (p.lead ? 'Foreman' : g.BUILDINGS[at.type].trade);
function card() {
  const box = $('#card'), out = [], rows = [];
  const note = (t) => out.push(el('p', t));
  const meter = (share) => { const m = el('div', '', { className: 'meter' }), i = el('i'); i.style.width = `${Math.round(Math.min(1, share) * 100)}%`; m.append(i); out.push(m); };
  const pair = (...list) => { const d = el('div', '', { className: 'pair' }); for (const [text, run] of list) d.append(el('button', text, { onclick: () => { run(); holding = false; card(); pages(); save(); } })); out.push(d); };
  const table = () => { if (!rows.length) return; const dl = el('dl'); for (const [k, val] of rows.splice(0)) dl.append(el('dt', k), el('dd', val)); out.push(dl); };
  const done = () => { picked = null; box.hidden = true; };
  box.hidden = !picked;
  goals();
  if (!picked) return;
  // Whoever looks at a building has seen that it can be improved, so its arrow goes.
  if (picked.kind === 'building') { const b = s.buildings.find((o) => o.id === picked.ref); if (b) vil.sawOffer(s, b); }
  /** Who works here, and a way to send or call back someone. */
  const staff = (b, text) => {
    const here = vil.workersOf(s, b), places = vil.placesOf(s, b), trade = g.BUILDINGS[b.type].trade;
    table();
    if (text) note(text);
    const NUM = ['', 'one', 'two', 'three', 'four'];
    if (here.length >= places) note(places === 1 ? 'The only place is taken.' : `${cap(NUM[places])} people work here. That is the most${places < Math.max(...(works(b.type)?.steps ?? []).map((o) => o.jobs ?? 0)) ? ' for now, an upgrade makes room for more' : ''}.`); else {
    const can = vil.canHire(s, b), free = g.unhired(s).length;
    if (can.ok) out.push(hireButton(b, () => { card(); panels(); }));
    note(!can.ok ? here.length ? `One person is enough. ${can.why}.` : `${can.why}.` : `${here.length ? `${here.length} of ${places} people work here. ${g.BUILDINGS[b.type].skill > 1 && g.makesOf(b) ? 'Anyone can help, and gets more done.' : 'Another one gets more done.'}` : places === 1 ? 'It takes one person.' : 'One person is enough to run it.'} ${count(free, 'person', 'people')} without work.`);
    }
    for (const p of here) { const row = el('div', '', { className: 'job' }); const who = el('span', `${p.name} ${s.buildings.find((o) => o.id === p.home)?.family ?? ''}`); who.append(el('small', p.trek ? 'In another village' : DOING[p.task?.type] ?? IDLE[p.idle] ?? (p.way.length ? 'On the way' : 'Free right now'))); row.append(who, el('button', 'Let go', { onclick: () => { vil.assign(s, p, null); holding = false; card(); save(); } })); out.push(row); }
  };
  /** The foreman of a farm, or a way to hire one. */
  const foreman = (b) => {
    if (s.stage < vil.LEAD) return;
    const p = vil.foremanOf(s, b.id), can = vil.canLead(s, b);
    out.push(el('h3', 'Foreman'));
    if (p) {
      const row = el('div', '', { className: 'job' }), who = el('span', `${p.name} ${s.buildings.find((o) => o.id === p.home)?.family ?? ''}`); who.append(el('small', DOING[p.task?.type] ?? 'Keeps an eye on the farm'));
      row.append(who, el('button', 'Let go', { onclick: () => { vil.assign(s, p, null); holding = false; card(); save(); } })); out.push(row); return;
    }
    if (can.ok) { const hire = el('button', '', { className: 'hire', onclick: () => { const r = vil.lead(s, b); sound.play(r.ok ? 'hire' : 'no'); say(r.ok ? `${r.p.name} is the foreman of ${g.nameOf(s, b)} now.` : `${r.why}.`); holding = false; card(); panels(); save(); } }); hire.append(icon('icon_hire', 26), `Hire a foreman, ${vil.LEAD_COINS} coins`); out.push(hire); }
    note(`A foreman has the fields of this farm sown again as soon as they are harvested, as long as you have ${vil.SEED_MONEY} coins. It takes a free person and ${vil.LEAD_COINS} coins, once. It works without one, then you sow yourself.${can.ok ? '' : ` ${can.why}.`}`);
  };
  /** Which crop the foreman orders again. */
  const again = (text, now, can, set) => {
    const label = el('label', text), pick = el('select');
    pick.append(...(now === 'mixed' ? [el('option', 'Different crops', { value: 'mixed' })] : []), el('option', 'The same again', { value: 'same' }), el('option', 'Best for the season', { value: 'auto' }), el('option', 'What is needed', { value: 'need' }), el('option', 'By the sowing plan', { value: 'plan' }), el('option', 'No, I decide', { value: '' }), ...Object.keys(g.CROPS).filter((k) => k === now || (g.open(s, k) && can(k))).map((k) => el('option', g.CROPS[k].name, { value: k })));
    for (const o of pick.options) if (o.value === now) o.setAttribute('selected', '');
    pick.onchange = () => { if (pick.value !== 'mixed') set(pick.value || null); holding = false; card(); save(); };
    label.append(pick); out.push(label);
  };
  /** What the foreman goes by when plots grow what is needed. */
  const shortage = (plots) => {
    const list = shortOf(s, plots).slice(0, 4).map((o) => `${small(o.crop)} (${Math.floor(o.has)} of ${Math.ceil(o.need)})`);
    note(`The foreman sows what families, workshops, customers and orders use up in ${AHEAD} days, and stops when there is twice as much. ${list.length ? `Too little so far: ${list.join(', ')}.` : 'There is enough of everything that grows here.'}`);
  };
  /** Water, soil and what they do to the harvest, for some plots. */
  const state = (plots) => {
    const mean = (of) => plots.reduce((n, p) => n + of(p) * p.cells.length, 0) / plots.reduce((n, p) => n + p.cells.length, 0), water = mean(g.waterOf), soil = mean(g.soilOf);
    rows.push(['Water', `${Math.round(water)} of 100, ${water < g.DRY / 2 ? 'dry' : water < g.DRY ? 'low' : 'good'}`], ['Soil', `${Math.round(soil)} of 100, ${soil < g.SPENT ? 'exhausted' : soil < g.POOR ? 'worn out' : soil < g.TIRED ? 'tired' : 'rich'}`], ['Harvest to expect', `${Math.round(g.hopeOf(plots) * 100)}%`]);
    const poor = plots.filter((p) => g.soilOf(p) < g.TIRED).length;
    if (plots.some((p) => g.troubleOf(p) === 'dry')) { table(); out.push(el('p', `The plants are thirsty. They grow less than half as fast and lose quality, and after a day without any water they die. ${thirst(g.farmOf(s, plots[0]))}`, { className: 'bad' })); }
    if (poor) { table(); note(`${plots.length > 1 ? `${count(poor, 'plot')} ${poor === 1 ? 'has' : 'have'} tired soil` : 'The soil is tired'}: plants grow more slowly and give less. ${s.stage ? 'Beans make it rich again, and so does a rest.' : 'It recovers while nothing grows on it.'}`); }
  };
  /** How a family is doing, and the step up to a better home. */
  const family = (b, all) => {
    const row = el('div', '', { className: 'mood' }); row.append(icon(face(b), 28), el('span', b.mood >= 65 ? 'Content' : b.mood >= 40 ? 'Gets by' : b.sad ? 'Thinks about leaving' : 'Unhappy')); out.push(row);
    const lacks = new Set(b.unmet);
    for (const id of g.BUILDINGS[b.type].tier === 1 ? ['well', 'food'] : ['well', 'bread', 'veg', ...(g.BUILDINGS[b.type].tier >= 3 ? ['treat', 'clothes', 'nice'] : []), ...(g.BUILDINGS[b.type].tier === 4 ? ['feast', 'furniture', ...(s.hour >= (s.farFrom ?? 0) ? ['abroad'] : [])] : [])]) rows.push([cap(vil.UNMET[id].replace(/^a /, '')), lacks.has(id) ? 'missing' : 'yes']);
    if (g.seasonOf(s).id === 'winter') rows.push(['Firewood', lacks.has('warm') ? 'missing' : 'yes']);
    for (const o of vil.extrasOf(b)) rows.push([o.name, b.had?.includes(o.id) ? 'yes' : 'would be nice']);
    if (g.BUILDINGS[b.type].tier === 4 && s.hour < (s.farFrom ?? 0)) note(`In ${Math.ceil((s.farFrom - s.hour) / 24)} days manors begin to want two different goods from other villages. A merchant house brings them.`);
    const nice = vil.charm(s, b);
    const beasts = closeTo(s, { x: b.x, y: b.y, ...g.BUILDINGS[b.type] });
    rows.push(['Animals close by', beasts.length ? listed(beasts.slice(0, 3).map((k) => ANIMALS[k].name.toLowerCase())) : 'none']);
    rows.push(['Surroundings', nice > 9 ? 'lovely' : nice > 1 ? 'pleasant' : nice > -4 ? 'plain' : 'noisy']);
    for (const p of all) { const at = s.buildings.find((o) => o.id === p.job); rows.push([p.name, at ? `${tradeOf(p, at)}${p.trek ? ', away' : ''}` : p.haul ? 'On the way back' : p.trek ? 'Exploring' : 'No work yet']); }
    table();
    const rise = g.RISE[g.BUILDINGS[b.type].tier];
    if (!rise || b.turn || s.stage < rise.stage) return;
    const can = vil.canMoveUp(s, b), name = rise.name.toLowerCase();
    if (can.ok) pair([`Make it a ${name}: ${priceOf(rise)}`, () => { g.moveUp(s, b); say(`Ordered. The builders take care of it. A ${name} wants ${rise.wants}.`); }]); else { out.push(el('button', `Make it a ${name}: ${priceOf(rise)}`, { disabled: true })); note(`Not yet: ${can.why[0].toLowerCase()}${can.why.slice(1)}. A ${name} will want ${rise.wants}.`); }
    note(`A ${name} houses ${g.ROOMS[g.BUILDINGS[b.type].tier + 1]} people, one more than now.`);
  };
  const waiting = (b) => { const q = g.queue(s), i = q.findIndex((c) => c.id === b.id), me = q[i]; if (!me) return; if (me.by) note(`${me.by} is working on it.`); else if (!g.builders(s).length) note('Nobody builds. Hire someone at the builders\' yard.'); else { const ahead = q.slice(0, i).length; note(ahead ? `Waiting: ${count(ahead, 'job')} before this one, ${count(g.builders(s).length, 'builder')}.` : 'A builder is on the way.'); if (ahead) pair(['Do this next', () => g.first(s, b)]); } };
  if (picked.kind === 'person') {
    const p = picked.ref;
    if (!s.people.includes(p)) return done();
    out.push(el('h2', p.steward ? `${p.name} ${p.family}, steward` : `${p.name} ${s.buildings.find((b) => b.id === p.home)?.family ?? ''}`));
    const base = s.buildings.find((b) => b.id === p.job), heading = s.buildings.find((b) => b.id === p.trip?.to);
    note(p.task?.type === 'party' ? (p.way.length ? 'On the way to the festival' : { dance: 'Dancing at the festival', eat: 'Eating at the festival', watch: 'Enjoying the festival' }[p.task.act]) : p.haul ? (p.trek ? `On the way to the ${g.NEIGHBOURS[p.haul.to].name.toLowerCase()}` : p.haul.leg === 'out' ? `Setting off for the ${g.NEIGHBOURS[p.haul.to].name.toLowerCase()}` : `Back from the ${g.NEIGHBOURS[p.haul.to].name.toLowerCase()}`) : p.inside ? 'At home, having a rest' : ['barn', 'dock'].includes(base?.type) && !p.basket && p.task?.type !== 'fetch' ? (!p.trip ? 'Waits until there is something to carry' : base?.type === 'dock' ? 'Bringing in what the boats left' : p.trip.leg === 'back' ? 'On the way back to the barn' : `Carrying goods to ${PLACES[heading?.type] ?? `the ${g.BUILDINGS[heading?.type]?.name.toLowerCase()}`}`) : p.steward ? `Looks after ${s.title} by your rules` : base?.type === 'shop' && !p.basket && p.task?.type !== 'fetch' ? (p.counter ? (s.visitors.some((o) => o.phase === 'buy') ? 'Serving a customer' : 'Waiting for customers') : 'On the way to the shop') : DOING[p.task?.type] ?? IDLE[p.job && p.idle] ?? (base?.type === 'yard' ? 'Free. Has nothing to build or fell' : 'Looking for something to do'));
    if (p.bag) rows.push(['Carries', `${Math.round(p.bag.n)} ${small(p.bag.good)}`]);
    if (p.basket) rows.push(['In the basket', Object.keys(p.basket).map(small).join(', ')]);
    if (!g.hired(p)) { const at = s.buildings.find((b) => b.id === p.job); rows.push(['Work', at ? tradeOf(p, at) : 'None yet']); if (at) { rows.push(['Works at', cap(g.BUILDINGS[at.type].fields ? g.nameOf(s, at) : g.BUILDINGS[at.type].name)]); table(); pair(['Show the workplace', () => look(at)], ['Let go', () => vil.assign(s, p, null)]); } else if (!p.trek) { table(); note('Click any workplace and choose Hire someone.'); } }
    if (p.cart?.n) rows.push(['In the cart', `${Math.round(p.cart.n)} ${small(p.cart.good)}`]);
  } else if (picked.kind === 'visitor') {
    const p = picked.ref;
    if (!s.visitors.includes(p)) return done();
    out.push(el('h2', p.nature ? 'A nature lover' : GUEST[p.who]));
    if (p.heads > 1) note(`Shops for ${p.heads} households at once.`);
    if (p.nature) note('Came to see the wild animals, and pays a quarter more than your price.');
    const things = (list) => list.map(([k, n]) => `${n} ${small(k)}`).join(' and ');
    if (p.order) note(`Fetches the order for ${p.order.town} and pays at your shop.`);
    else if (p.inn && p.phase === 'eat') note(`Eats ${things(p.bought)} at the inn.`);
    else if (p.bought) note(`Bought ${things(p.bought)} for ${Math.round(p.pays)} coins.`);
    else if (p.merchant) note('Comes once a day and buys a lot at once, if your price is not above the usual one.');
    else if (p.sad) note(p.why === 'dear' ? `Wanted ${small(p.want)}, but found the price too high.` : p.why === 'nobody' ? 'Waited, but nobody was free to serve.' : `Wanted ${small(p.want)}, but there was nothing ${p.inn ? 'left at the inn' : 'on the counter'}.`);
    else note(`${p.phase === 'buy' ? 'Waits at the counter for' : `On the way to your ${p.inn ? 'inn' : 'shop'} for`} ${things(p.list.map((o) => [o.good, o.n]))}.`);
  } else if (picked.kind === 'building') {
    const b = s.buildings.find((o) => o.id === picked.ref), d = g.BUILDINGS[b?.type];
    if (!b) return done();
    out.push(el('h2', b.family ? `The ${b.family} family` : b.title ?? d.name));
    const wrong = vil.problem(s, b);
    if (wrong && !d.tier) out.push(el('p', `${wrong.text}.`, { className: 'bad' }));
    const ups = b.built >= 1 && !d.project ? g.upgrades(s).filter((u) => u.id === b.id).sort((x, y) => !x.next - !y.next) : [];
    if (ups.length) out.push(sides(picked, () => card()));
    if (ups.length && picked.up) for (const u of ups) out.push(upgrade(u, 40, () => card())); else if (d.project) project(b, out, note, meter, waiting); else if (b.built < 1) { const trees = g.treesOn(s, b.type, b.x, b.y, b.face).length; if (trees) note(`${count(trees, 'tree')} to fell first. You keep the wood.`); meter(b.built); waiting(b); if (d.home) note(d.note); } else {
      if (b.work) { note(b.turn ? `Becoming a ${g.BUILDINGS[b.turn].name.toLowerCase()}` : 'Being improved'); meter(b.work); waiting(b); }
      if (!d.show) { rows.push(['Street', wayTo(s, b)]); const gap = gapTo(s, b); if (gap) { table(); note(gap); } }
      if (b.type === 'barn') {
        const list = s.buildings.filter((o) => o.built >= 1 && g.carted(o.type));
        if (list.length) rows.push(['Linked by street', `${list.filter((o) => g.linkOf(s, o) === 2).length} of ${list.length} buildings`], ['Linked by trail', `${list.filter((o) => g.linkOf(s, o) === 1.5).length} of ${list.length} buildings`]);
        const carriers = 'Carriers fetch the harvest from the farms and take goods to the shop, the workshops and the boats. People from the workshops bring what they made themselves.';
        note(`${Math.round(g.stored(s))} of ${g.room(s)} goods stored. What the families need stays here. ${s.place === 'home' ? 'The rest goes to the shop.' : 'Boats take the rest home.'}`); meter(g.stored(s) / g.room(s));
        for (const [k, o] of Object.entries(s.goods)) if (o.n >= 1) rows.push([g.GOODS[k].name, `${Math.floor(o.n)}, ${bad(k) || g.word(o.q)}`]);
        table(); pair(['Limits for each crop', () => { picked = null; book = { page: 'village', tab: 'Goods' }; }]);
        if (s.stage && s.place === 'home') pair(...Object.entries(g.IMPORTS).filter(([, o]) => s.stage >= (o.stage ?? 0)).map(([k, o]) => [`Buy ${o.n} ${small(k)}, ${o.coins}`, () => { const r = g.buyIn(s, k); if (!r.ok) say(r.why); }])); staff(b, carriers);
      } else if (b.type === 'yard') {
        staff(b, `Builders build and improve. Trees you mark are for the woodcutters${g.hasLodge(s) ? '' : '. As long as there is no lodge, builders fell them'}.`);
        const list = g.queue(s);
        for (const c of list.slice(0, 5)) { const row = el('div', '', { className: 'job' }), site = s.buildings.find((o) => o.id === c.id); row.append(jobName(c), c.by ? el('small', c.by) : site && c !== list[0] ? el('button', 'Next', { onclick: () => { g.first(s, site); holding = false; card(); } }) : el('small', 'waiting')); out.push(row); }
        if (list.length > 5) note(`and ${list.length - 5} more`);
        if (!list.length) note('Nothing to do right now.');
      } else if (b.type === 'dock') {
        const list = (o) => Object.entries(o).filter(([, q]) => q.n >= 1).map(([k, q]) => `${Math.floor(q.n)} ${small(k)}`).join(', ') || 'nothing', mine = g.boatsFrom(s), ships = g.shipsOf(s, s);
        note(s.villages.length > 1 ? `The landing stage of ${s.title}. Its ${mine.length > 1 ? 'boats sail' : 'boat sails'} to ${listed([...new Set(mine.map((o) => g.goalOf(s, o).title))]) ?? 'other villages'}. Whoever works here brings in what arrives, carriers of the barn bring what is to be loaded.` : 'Boats to your other villages start as soon as there is a second one. Trading boats can take surplus down the river right away.');
        for (const [n, o] of [...mine, ...ships].entries()) { out.push(el('h3', boatName(o, n ? [...mine, ...ships].slice(0, n) : []))); note(boatNow(o)); const q = el('div', '', { className: 'pair' }); q.append(sendButton(o, card), el('button', 'Goods and times', { onclick: () => { picked = null; book = { page: 'valley', tab: 'Boats', boat: o.id }; holding = false; card(); pages(); } })); out.push(q); }
        rows.push(['Ready for boats', list(b.store)], ['Just landed', list(b.landed)], ['One boat carries', step(b).boat], ['One trading boat carries', step(b).boat * 3]); table();
        if (!ships.length) pair(['Sell surplus by boat', () => { picked = null; book = { page: 'valley', tab: 'Boats', from: s.id, ship: true }; }]);
        if (s.villages.length < 2) pair(['Open the valley', () => { picked = null; book = { page: 'valley', tab: 'Villages' }; }]);
        staff(b);
      } else if (b.type === 'tradepost') {
        const roads = g.roads(s, b), next = g.nextTrip(s, b), list = (o) => Object.entries(o).filter(([, q]) => q.n >= 1).map(([k, q]) => `${Math.floor(q.n)} ${small(k)}`).join(', ') || 'nothing';
        for (const p of roads) { note(tripNow(p)); if (p.trek) meter((s.hour - p.trek.from) / (p.trek.back - p.trek.from)); }
        if (!roads.length) note(next ? `Next trip: ${listed(g.going(s, b, next).map(placeName))}.` : 'Write a list, and the trader sets off with a cart and your coins. What a neighbour has and pays changes from day to day.');
        if (b.last) for (const t of report(b.last)) note(t);
        rows.push(['Ready to sell', list(b.store)], ['Just brought', list(b.landed)], ['One cart holds', g.cartRoom(s, b)]); table();
        pair(['Trips', () => { picked = null; book = { page: 'valley', tab: 'Neighbours', at: 'trips' }; }], ['Lists', () => { picked = null; book = { page: 'valley', tab: 'Neighbours', at: next ? g.going(s, b, next)[0] : 'salt' }; }], ['Surplus', () => { picked = null; book = { page: 'valley', tab: 'Neighbours', at: 'surplus' }; }]);
        staff(b);
      } else if (b.type === 'steward') {
        steward(b, out, note, pair);
      } else if (b.type === 'school') {
        note(`${cap(step(b).does.toLowerCase())}. You have ${count(Math.floor(s.points), 'point')}. Choose what to learn in the village book.`);
        pair(['Open knowledge', () => { picked = null; book = { page: 'village', tab: 'Knowledge' }; }]);
        staff(b);
      } else if (b.type === 'lodge' || g.makesOf(b)) {
        const host = d.inn && s.place === 'home', m = g.makesOf(b), mix = g.mixOf(b), outs = g.outputsOf(b), takes = (o) => `${listed(g.partsOf(o).map(([k, n]) => `${n < 1 ? 'a little' : n} ${small(k)}`))} become ${o.gives} ${small(o.to)}`;
        if (d.recipes) {
          const list = d.recipes.map((o, n) => [o, n]).filter(([o, n]) => mix.some((q) => q.n === n) || (g.CROPS[o.from] ? g.open(s, o.from) : !(['dried', 'pickles'].includes(o.from) || g.GOODS[o.from].far) || s.made[o.from]));
          note(list.length > 1 ? 'What is made here. Press + on several things, and everyone here switches between them.' : 'What is made here.');
          for (const [o, n] of list) {
            const part = mix.find((q) => q.n === n)?.share ?? 0, row = el('div', '', { className: `job${part ? '' : ' off'}` }), who = el('span', o.name), side = el('div'), turn = (by) => () => { vil.mixIn(s, b, n, by); holding = false; card(); save(); };
            who.append(el('small', takes(o)));
            if (list.length > 1) side.append(el('button', '−', { ariaLabel: `Less ${o.name}`, disabled: !part || mix.length === 1, onclick: turn(-1) }), el('b', `${Math.round(part * 100)}%`), el('button', '+', { ariaLabel: `More ${o.name}`, disabled: part === 1, onclick: turn(1) }));
            row.append(who, side); out.push(row);
          }
          if (d.inn) note(`The inn only cooks. Pickles for its stew come from a pickling shed.${host ? ' Meals stay here for guests. The barn only gets what the families need.' : ''}`);
        } else note(m && !m.from ? `Everyone here digs ${m.gives} ${small(m.to)} at a time. A pottery fires it with a little wood.` : m ? `${takes(m)}.` : `${count(vil.treesNear(s, b).length, 'grown tree')} within reach. A new one is planted for every tree felled. Trees you mark with Clear come first and are not replaced.`);
        if (b.type === 'lodge') { const n = Object.keys(s.chop).length; if (n) rows.push(['Marked trees to fell', n]); }
        if (m) for (const k of new Set([...mix.flatMap((q) => g.partsOf(q.m).map(([k]) => k)), ...(host ? [] : outs)])) rows.push([`${g.GOODS[k].name} here`, k === 'salt' ? b.store[k]?.n ?? 0 : Math.floor(b.store[k]?.n ?? 0)]);
        if (d.inn && s.place === 'home') for (const k of vil.MEALS) if (outs.includes(k) || b.table?.[k]) rows.push([`${g.GOODS[k].name} for guests`, `${Math.floor(b.table?.[k]?.n ?? 0)} of ${vil.tableOf(b)}`]);
        if (d.adds && (s.made[d.adds] || s.goods[d.adds].n >= 1)) rows.push([`${g.GOODS[d.adds].name}, not needed but nice`, b.plain ? 'not used' : Math.round((b.store[d.adds]?.n ?? 0) * 10) / 10]);
        for (const k of outs) rows.push([`${g.GOODS[k].name} in the barn`, g.OUTSIDE.includes(k) ? s[k] : Math.floor(s.goods[k].n)]);
        table();
        const row = el('div', '', { className: 'job' }), more = (n) => () => { const list = [20, 40, 60, 90, 120, 200, 400, ...(host ? [] : [700, 1000, 1500, 2500, NEVER])]; b.limit = list[Math.max(0, Math.min(list.length - 1, list.findIndex((o) => o >= b.limit) + n))]; holding = false; card(); save(); };
        row.append(host ? `Keep ${b.limit} ${outs.length > 1 ? 'of each meal' : small(outs[0])} ready for guests` : b.limit >= NEVER ? 'Never stop' : `Stop when the barn has ${b.limit}${outs.length > 1 ? ' of each' : ''}`, el('button', 'Less', { disabled: b.limit <= 20, onclick: more(-1) }), el('button', 'More', { disabled: b.limit >= (host ? 400 : NEVER), onclick: more(1) })); out.push(row);
        if (mix.some((q) => q.m.also)) note(`One salt is enough for four loads. ${s.goods.salt.n >= 1 ? `${Math.floor(s.goods.salt.n)} in the barn.` : 'There is none in the barn: a trader from the merchant house buys it in the salt village, under Valley, Neighbours.'}`);
        if (d.adds && (s.made[d.adds] || s.goods[d.adds].n >= 1)) { const what = small(d.adds); note(b.plain ? `Works without ${what}.` : `With ${what} everything made here is of better quality. One is enough for five loads.`); pair([b.plain ? `Use ${what}` : `Save the ${what}`, () => { b.plain = !b.plain; }]); }
        if (d.inn && s.place === 'home') pair(['Set prices', () => { picked = null; book = { page: 'shop' }; }]);
        staff(b);
      } else if (b.type === 'greenhouse' || b.type === 'bath') {
        note(`${d.note}.`);
        if (b.type === 'greenhouse') { const n = s.plots.filter((p) => g.byGlass(p, b.x + g.sizeOf(b).w / 2, b.y)).length; note(n ? `${count(n, 'plot')} within reach, framed on the map.` : 'No plot is within reach.'); }
        staff(b);
      } else if (d.fields) {
        const tiles = g.tilesOf(s, b), hands = g.farmersOf(s, b).length;
        rows.push(['Plots', s.plots.filter((p) => p.farm === b.id).length], ['Tiles to look after', hands ? `${tiles} of ${g.mostTiles(s, b)}` : `${tiles}, no farmer`], ['Harvest here', `${Math.floor(g.sum(b.store))} of ${step(b).keep}`]);
        const wells = g.wellsOf(s, b); rows.push(['Wells for this farm', wells.length ? `${wells.length}, ${Math.floor(g.sum(Object.fromEntries(wells.map((o) => [o.id, { n: g.waterIn(o) }]))))} water now` : 'none close by']);
        const fields = s.plots.filter((p) => p.farm === b.id); if (fields.length) state(fields);
        const kinds = Object.entries(b.store ?? {}).filter(([, o]) => o.n >= 1).sort(([, x], [, y]) => y.n - x.n).map(([k, o]) => `${Math.floor(o.n)} ${small(k)}`).join(', ');
        table(); if (kinds) note(`Waits for a carrier of the barn: ${kinds}.`);
        if (hands && tiles > g.mostTiles(s, b)) out.push(el('p', `These are more fields than ${hands === 1 ? 'one farmer manages' : `${['', '', 'two', 'three'][hands]} farmers manage`}. Better tools${hands < vil.placesOf(s, b) ? ', another farmer' : ''} or an upgrade for the farm help.`, { className: 'bad' }));
        table();
        if (vil.foremanOf(s, b.id)) {
          const own = s.plots.filter((p) => p.farm === b.id), orders = new Set(own.map((p) => vil.orderOf(p) ?? ''));
          again('Sow again', orders.size > 1 ? 'mixed' : [...orders][0] ?? vil.orderOf(b) ?? '', (k) => own.some((p) => vil.growsOn(p, k)), (k) => { const n = vil.orderFarm(s, b, k); if (own.length) say(`${k ? 'Order given' : 'Order taken back'} for ${n} of ${count(own.length, 'plot')}.`); });
          const needs = own.filter((p) => vil.orderOf(p) === 'need'); if (needs.length) shortage(needs);
          const why = own.map((p) => vil.whyBare(s, p)).find(Boolean); if (why) note(why);
        }
        staff(b, 'Farmers from here only work the plots of this farm. The names on the map show which plot belongs to which farm. Click a plot to give it to another one.');
        foreman(b);
      } else if (d.home) {
        const all = g.familyOf(s, b);
        if (all.length) family(b, all); else note(g.wellNear(s, b.x, b.y) ? g.foodFor(s) ? 'Empty. A family is on its way.' : 'Empty. Families come when there is more food in the barn.' : 'Empty. Families want a well nearby.');
      } else if (b.type === 'well') {
        const used = (o) => `${Math.round(o?.homes ?? 0)} by homes, ${Math.round(o?.fields ?? 0)} by fields`;
        rows.push(['Water now', `${Math.floor(g.waterIn(b))} of ${g.holdOf(s, b)}`], ['Fills up by', `${Math.round(g.refillOf(s, b))} a day`], ['Used today', used(b.used)], ...(b.usedBefore ? [['Used yesterday', used(b.usedBefore)]] : []), ['Used by', g.farmsAt(s, b).map((o) => g.nameOf(s, o)).join(', ') || 'no farm close by']);
        meter(g.waterIn(b) / g.holdOf(s, b)); table();
        note('Homes nearby need very little, one a day for every person, and the last tenth of the well is kept for them. Farmers fill their cans here and water all plots of their farm, about one water for each tile. A farm counts if its house or one of its plots touches the circle. In summer less runs in and fields need more.');
      } else note(d.nice ? `${d.note}.` : 'Wild ducks live here.');
      table();
      const actions = [];
      if (d.fields) actions.push(['New plot for this farm', () => { choose('plot', 'plot'); plotFor = b.id; }]);
      if (actions.length) pair(...actions);
    }
    // Only for buildings from the time when they could be turned, without room to turn back by themselves.
    if (b.face) pair(['Turn it to the front', () => { const r = g.toFront(s, b); if (!r.ok) say(`${r.why}.`); }]);
  } else if (picked.kind === 'plot') {
    const p = chosen();
    if (!p) return done();
    const farm = g.farmOf(s, p), n = (test) => p.cells.filter(test).length;
    out.push(el('h2', `Plot, ${p.w} × ${p.h}`));
    // What grows here, crop by crop: how many tiles, and how far they are.
    const kinds_ = {};
    for (const q of p.cells) { const k = q.crop ?? q.plan; if (k) (kinds_[k] ??= []).push(q); }
    for (const [k, list] of Object.entries(kinds_).sort(([, a], [, b]) => b.length - a.length)) {
      const sown = list.filter((q) => q.crop), done = sown.filter((q) => q.ripe > 0).length, waits = list.length - sown.length, far = sown.length ? sown.reduce((m, q) => m + Math.min(1, q.growth), 0) / sown.length : 0, cure = list.filter((q) => q.cure).length;
      const row = el('div', '', { className: 'grows' }), text = el('div'), bar = el('div', '', { className: 'meter' }), i = el('i'); i.style.width = `${Math.round(far * 100)}%`; bar.append(i);
      const top = el('div', '', { className: 'line' }); top.append(el('strong', g.CROPS[k].name), el('span', `${count(list.length, 'tile')}, ${Math.round((list.length / p.cells.length) * 100)}%`));
      text.append(top, bar, el('small', [sown.length ? (done === sown.length ? 'All ripe' : `${Math.round(far * 100)}% grown`) : '', done && done < sown.length ? `${done} ripe` : '', waits ? `${waits} still to be sown` : '', cure ? `${cure} only for the soil` : ''].filter(Boolean).join(', ')));
      row.append(icon(`icon_${k}`, 32), text); out.push(row);
    }
    const label = el('label', 'Worked by'), pick = el('select');
    for (const { b, why } of g.farmsFor(s, p)) { const o = el('option', `${g.nameOf(s, b)}${why ? (/room/.test(why) ? ', no room' : ', too long a way') : g.farmersOf(s, b).length ? '' : ', no farmer'}`, { value: b.id, disabled: !!why }); if (b.id === p.farm) o.setAttribute('selected', ''); pick.append(o); }
    pick.onchange = () => { const b = s.buildings.find((o) => o.id === +pick.value); g.giveTo(s, p, b); say(`${g.nameOf(s, b)} works this plot now.`); holding = false; card(); save(); };
    label.append(pick); out.push(label);
    note(`${g.farmersOf(s, farm).length ? '' : `${g.nameOf(s, farm)} has no farmer. `}Only this farm works here. Drag the plot to move it, drag a corner to change its size.`);
    if (picked.gate) note('Click the place in the fence where people should walk in and out.');
    pair([picked.gate ? 'Leave it as it is' : 'Move the gate', () => { picked.gate = !picked.gate; }], ...(p.gate && !picked.gate ? [['Find the best place for it', () => g.setGate(s, p)]] : []));
    if (p.gate && !g.gateFree(s, p)) note('Something stands in front of the gate you chose, so people use another one for now.');
    const grows = n((c) => c.crop && !c.ripe), ripe = n((c) => c.ripe > 0), plan = n((c) => c.plan), bare = n((c) => !c.crop && !c.plan), yours = n((c) => !c.crop && (!c.plan || c.led));
    if (slopes(p)) note(`${slopes(p)}.`);
    if (bare) rows.push(['Free for seeds', count(bare, 'tile')]);
    table();
    state([p]);
    if (g.wayRound(s, p) > g.DETOUR) note(`Farmers walk ${g.wayRound(s, p)} steps around things to get here. Move the field, its gate or what stands in between.`);
    const held = [...new Set(p.cells.filter((c) => c.ripe > 0 && vil.stays(s, c.crop, farm)).map((c) => c.crop))], waits = Math.floor(Math.max(0, ...p.cells.map((c) => (c.due === undefined ? 0 : s.hour - c.due))));
    if (held.length) note(held.some((k) => vil.barnTakes(s, k, true)) ? `${g.nameOf(s, farm)} is full, so ${held.map(small).join(' and ')} wait in the field until carriers of the barn have fetched some.` : `Barn and farm have enough ${held.map(small).join(' and ')}, so they wait in the field. You can raise the limit under Stock, Limits for each crop.`);
    if (waits >= 24) out.push(el('p', `Work here has been waiting for ${waits} hours. ${g.nameOf(s, farm)} needs ${g.farmersOf(s, farm).length ? 'more hands, better tools or fewer fields' : 'a farmer'}.`, { className: 'bad' }));
    const guards = g.guardsOf(s, p);
    rows.push(['Keep pests away', guards.length ? listed(guards.map((k) => ANIMALS[k].name.toLowerCase())) : 'nobody']);
    if (p.cells.some((c) => g.pollenOf(s, p, c.crop) > 1)) rows.push(['Butterflies close by', '20% more fruit']);
    if (s.hour - (p.pests ?? -99) < 48) { table(); out.push(el('p', `Pests were here. A third of the plants lost quality. ${guards.length < 2 ? 'Robins from a nest box and hedgehogs from a log den with bushes keep most of them away.' : ''}`, { className: 'bad' })); }
    // Farmers find their work themselves. These buttons put this plot first.
    const todo = g.workOn(s, p), sent = g.sentTo(s, p), WORKS = { harvest: 'Harvest', water: 'Water', sow: 'Sow' }, kinds = Object.keys(WORKS).filter((k) => todo[k]);
    if (g.farmersOf(s, farm).length && (kinds.length || sent.length)) {
      table(); out.push(el('h3', 'Send a farmer now'));
      for (const q of sent) { const row = el('div', '', { className: 'job' }), who = el('span', q.name); who.append(el('small', `Comes first: ${WORKS[q.sent.type].toLowerCase()}`)); row.append(who, el('button', 'Call off', { onclick: () => { delete q.sent; holding = false; card(); save(); } })); out.push(row); }
      if (kinds.length && sent.length < g.farmersOf(s, farm).length) pair(...kinds.map((k) => [`${WORKS[k]}, ${count(todo[k], 'tile')}`, () => { const r = g.sendTo(s, p, k); sound.play(r.ok ? 'hire' : 'no'); say(r.ok ? `${r.p.name} goes there now.` : `${r.why}.`); }]));
    }
    const c = picked.tile && g.spotAt(s, ...picked.tile);
    if (c?.crop) { note(`${g.CROPS[c.crop].name}: ${c.ripe > 14 ? 'ripe for a while, losing quality' : c.ripe > 0 ? 'ripe' : `${Math.round(c.growth * 100)}% grown`}`); meter(c.growth); rows.push(['Quality', g.word(c.q)]); }
    table();
    if (vil.foremanOf(s, p.farm)) {
      again('Sow again', vil.orderOf(p) ?? '', (k) => vil.growsOn(p, k), (k) => { p.again = k; delete p.wait; });
      if (vil.orderOf(p) === 'need') shortage([p]);
      const why = vil.whyBare(s, p); if (why) note(why);
    }
    const sorts = yours ? Object.keys(g.CROPS).filter((k) => g.open(s, k) && p.cells.some((_, i) => g.takes(k, p.x + (i % p.w), p.y + Math.floor(i / p.w)))) : [];
    if (yours) {
      const gone = p.cells.filter(g.spent).length;
      if (gone) out.push(el('p', `The soil of ${count(gone, 'tile')} is exhausted. ${g.open(s, 'bean') ? 'Only beans grow there' : 'Nothing grows there'} until it has recovered to ${g.FIT} of 100. ${g.open(s, 'bean') ? 'Beans bring it back fastest, a rest takes a few days.' : 'It recovers by itself in a few days.'}`, { className: 'bad' }));
      note(yours > bare ? 'Fill the plot with one crop. Yours takes the place of seeds the foreman has ordered but nobody has sown yet:' : 'Fill the whole plot with one crop:');
      pair(...sorts.map((k) => [`Sow ${small(k)}, ${g.plotTiles(p).filter(([x, y], i) => g.takes(k, x, y) && g.canSow(p.cells[i], k)).length * g.CROPS[k].seed}`, () => { const r = g.sow(s, k, g.plotTiles(p)), off = offLand(k, g.plotTiles(p)); if (r.n) { float(p.x + p.w / 2, p.y, `−${r.coins}`, 'coin'); if (off) say(`${count(r.n, 'tile')} sown${off}.`); } else say(s.coins < g.CROPS[k].seed ? 'Not enough coins' : EXHAUSTED); }]));
      out.at(-1).querySelectorAll('button').forEach((b, i) => { b.dataset.sow = sorts[i]; });
    }
    pair([picked.sure ? 'Yes, remove it' : 'Remove plot', () => { if (picked.sure || (!grows && !ripe)) { g.removePlot(s, p); picked = null; } else picked.sure = true; }]);
    if (picked?.sure) note('Everything growing here would be lost.');
  } else {
    const i = picked.ref, kind = s.plants[i], x = i % W, y = Math.floor(i / W);
    if (!plantName(kind)) return done();
    out.push(el('h2', plantName(kind)));
    if (MARKS[kind]) note('It has been here longer than anyone remembers, and it stays.');
    else if (TREES.includes(kind)) {
      const age = g.grown(s, i);
      note(s.chop[i] !== undefined ? `Marked. ${fellers().length ? `${crew()} will fell it.` : noCrew()}` : age < 1 ? `Young, ${Math.round(age * 100)}% grown` : `Gives ${g.WOOD} wood. Birds, squirrels and deer need trees.`);
      if (s.stage) { const label = el('label'), tick = el('input', '', { type: 'checkbox', checked: !!s.stay[i] }); if (s.stay[i]) tick.setAttribute('checked', ''); tick.onchange = () => { if (tick.checked) s.stay[i] = true; else delete s.stay[i]; holding = false; card(); save(); }; label.append(tick, 'Woodcutters leave it alone'); out.push(label); }
      pair([s.chop[i] !== undefined ? 'Leave it standing' : 'Fell this tree', () => g.markTree(s, i)]);
    } else { if (g.DECOR[kind]?.note) note(g.DECOR[kind].note); pair(['Remove', () => { g.clear(s, x, y); picked = null; }]); }
  }
  table();
  const head = el('div', '', { className: 'bar' }), learn = lead?.open && picked.kind === 'building' && s.buildings.find((o) => o.id === picked.ref)?.type === lead.open; head.append(out.shift(), cross(() => { picked = null; holding = false; card(); }));
  if (learn) { const n = el('div', '', { className: 'lesson' }), key = lead.id; n.append(el('p', lead.lesson), el('button', 'Got it', { onclick: () => { seenIt(s, key); holding = false; panels(); save(); } })); out.unshift(n); }
  out.unshift(head);
  lock(out, picked.kind === 'building' && s.buildings.find((o) => o.id === picked.ref)?.type === lead?.hire ? '.hire' : lead?.whole && picked.kind === 'plot' ? WHOLE : null);
  fill(box, out);
  box.hidden = !picked;
  // Another building starts at the top of its card, and so does a lesson.
  const about = `${picked?.kind}${picked?.ref}${learn}`; if (box.about !== about) { box.about = about; box.scrollTop = 0; }
}

/** A large project: what the current part needs, and what can be given now. */
function project(b, out, note, meter, waiting) {
  const o = g.PROJECTS[b.type], part = g.partOf(b);
  if (b.built >= 1) { note(`${o.gives}.`); return; }
  meter(b.built);
  note(`Part ${b.part + 1} of 3: ${part.name}.`);
  const left = g.lacking(b), dl = el('dl');
  for (const [k, n] of Object.entries(part.needs)) dl.append(el('dt', k === 'coins' ? 'Coins for stone, glass and brass' : g.GOODS[k].name), el('dd', `${Math.floor(b.given[k] ?? 0)} of ${n}`));
  out.push(dl);
  if (!left.length) { waiting(b); return; }
  const can = left.some(([k]) => g.spareFor(s, k) > 0);
  out.push(el('button', 'Give what we can spare', { className: 'hire', disabled: !can, onclick: () => { const r = g.give(s, b); if (r.length) { sound.play('give'); say(`Given: ${r.map(([k, n]) => `${n} ${k === 'coins' ? 'coins' : small(k)}`).join(', ')}.${g.supplied(b) ? ' The builders can start.' : ''}`); } holding = false; card(); panels(); save(); } }));
  note(can ? 'Your families keep the food they need.' : 'Nothing to spare right now. The builders wait.');
  note(`When finished: ${o.gives[0].toLowerCase()}${o.gives.slice(1)}.`);
}

/** The office: who runs this village, and by which rules. */
function steward(b, out, note, pair) {
  const p = g.stewardOf(s), r = s.rules;
  if (!p) {
    const next = g.applicants(s)[0];
    note('A steward sows bare plots, draws new ones as large as the farmers manage, builds wells for the farms, builds huts, improves homes and finds people for the workshops. When nobody is free for work, new homes come first. You decide how much may be spent a day, and what the steward may do.');
    if (next) pair([`Appoint ${next.p.name} ${next.from.buildings.find((o) => o.id === next.p.home).family} from ${next.from.title}`, () => { const can = g.appoint(s); if (!can.ok) say(can.why); }]); else note('Only people from townhouses and manors can become stewards, and one of the family stays at home.');
    return;
  }
  g.rulesOf(s);
  note(`${p.name} ${p.family} runs ${s.title}. Spent today: ${Math.round(g.spentToday(s))} of ${r.spend} coins.`);
  const again = () => { holding = false; card(); save(); }, head = (text) => out.push(el('h3', text));
  const pick = (text, key, list) => { const label = el('label', text); label.append(choice(text, list, r[key], (v) => { r[key] = v; again(); })); out.push(label); };
  const allow = (key, text) => { const label = el('label'), tick = el('input', '', { type: 'checkbox', checked: r[key] }); if (r[key]) tick.setAttribute('checked', ''); tick.onchange = () => { r[key] = tick.checked; again(); }; label.append(tick, text); out.push(label); };
  const all = (list, now, text) => [...new Set([...list, now])].sort((x, y) => x - y).map((n) => [n, text(n)]);
  const wait = { food: 'there is too little food in the barn for another family', wood: 'there is too little wood for a hut', coins: 'there are not enough coins above what it always leaves', limit: 'the coins for today are spent', room: `there is no good place for a hut${r.street ? ' at a street' : ''}. ${r.street || !r.trees || !r.wide ? 'Allow more under "Where it builds", or make room' : 'Make room for one'}` }[r.wait];
  if (wait) note(`No new homes right now: ${wait}.`);
  head('Money');
  pick('Spends at most', 'spend', all(g.SPENDS, r.spend, (n) => (n ? `${n} coins a day` : 'Nothing')));
  pick('Always leaves', 'keep', all(g.LEAVES, r.keep, (n) => `${n} coins`));
  head('People');
  allow('staff', 'Hire for empty workplaces'); allow('hands', 'Hire more farmers for busy farms');
  head('Fields');
  allow('sow', 'Sow bare plots'); allow('plots', 'Draw new plots'); allow('widen', 'Make its own plots larger');
  head('New buildings');
  allow('place', 'Build new ones and choose the place');
  if (r.place) {
    pick('Homes', 'homes', all([0, 4, 8, 12, 16, 20, 30, 40, 50, 60], r.homes, (n) => (n ? `Up to ${n}` : 'None')));
    allow('farms', 'Farms'); allow('wells', 'Wells'); allow('barns', 'Barns');
    head('Where it builds');
    allow('street', 'Only at a street'); allow('trees', 'Fell trees to make room'); allow('wide', 'Also far from other buildings');
  } else note('You place homes, farms, wells and barns yourself. The steward only looks after what is there.');
  head('Improvements');
  allow('improve', 'Improve happy homes');
  if (r.improve) pick('Improve homes to', 'upto', [[1, 'Cottages'], [2, 'Townhouses'], [3, 'Manors']]);
  allow('pumps', 'Better wells when farms need water'); allow('sheds', 'Bigger barn when it is full');
  if (r.place && r.homes) allow('fell', 'Mark trees when wood for homes runs out');
  pair(['Dismiss', () => g.dismiss(s)]);
}

// ---------- upgrades and wildlife ----------
const BEAST = { butterfly: 'butterfly0', rabbit: 'rabbit0', robin: 'robin0', squirrel: 'squirrel0', deer: 'deer0', hedgehog: 'hedgehog0', fox: 'fox0', duck: 'duck0' };
/** Two buttons on a building: what happens there, and what could be better. */
function sides(at, again) {
  const row = el('div', '', { className: 'tabs' });
  for (const [name, up] of [['About', false], ['Upgrades', true]]) { const b = el('button', name, { onclick: () => { at.up = up; holding = false; again(); } }); b.setAttribute('aria-pressed', !!at.up === up); row.append(b); }
  return row;
}
/** One thing that can be made better: what it does now and next, and a button to buy it. */
function upgrade(u, size, again) {
  const row = el('div', '', { className: 'row up' }), text = el('div'), title = el('strong', u.next?.name ?? u.now.name ?? u.name), steps = el('span', '', { className: 'steps' });
  for (let i = 0; i < u.max; i++) steps.append(el('i', '', { className: i < u.level ? 'on' : '' }));
  text.append(title, steps, el('p', `Now: ${u.now.does}`));
  if (u.next) { const p = el('p'); p.append(el('b', `Then: ${u.next.does}`)); text.append(p); }
  const learn = !u.work && u.why?.startsWith('Learn '), b = el('button', u.work ? 'Being built' : u.next ? priceOf(u.next) : '', { disabled: !u.ok && !learn });
  if (u.next && !u.work) b.append(el('small', u.why ?? (u.next.hours ? `${u.next.hours} hours of building` : 'Works at once')));
  b.onclick = learn ? () => { picked = null; book = { page: 'village', tab: 'Knowledge' }; holding = false; pages(); panels(); } : () => { const r = g.buy(s, u.key); if (r.choose) { const at = g.marketSpot(s, 45); if (at) { camera.x = at[0] + 7; camera.y = at[1] + 4; v.keep(); hover = [at[0] + 7, at[1] + 7]; } book = null; choose('farmersmarket', null); return say(at ? `${r.why}. There would be room here, for example.` : `${r.why}. Clear trees or move plots to make room for 14 by 8 tiles.`); } if (r.ok && u.key.startsWith('market:')) { say('Ordered. The shop moves to the square and sells there while the stalls go up.'); holding = false; again(); return save(); } say(!r.ok ? r.why : u.next.hours ? 'Ordered. The builders take care of it.' : `${u.next.name ?? `Better ${u.name.toLowerCase()} seeds`} bought.`); holding = false; again(); save(); };
  if (!u.next) text.append(el('p', 'Best there is', { className: 'good' }));
  row.append(icon(u.icon, size), text, ...(u.next ? [b] : []));
  return row;
}
/** The page that explains itself right now. Once it is closed or left, it counts as seen. */
let lesson = null;
function pages() {
  const box = $('#book'), key = book?.page ?? null;
  if (lesson && lesson !== key) { seenIt(s, lesson); lesson = null; }
  if (key && PAGES[key]?.text && (lead ? lead.see === key : !s.hide?.guides && !knows(s, key))) lesson = key;
  box.hidden = !book;
  for (const k of ['shop', 'stock', 'village', 'overview', 'valley', 'seeds', 'wildlife']) $(`#b-${k}`).setAttribute('aria-pressed', book?.page === k);
  if (!book) return;
  const top = el('div', '', { className: 'top' }), out = [top];
  top.append(el('h2', { shop: shopHere() ? shopName(shopHere()) : 'Farm shop', stock: 'Stock', seeds: 'Seeds / Crops', wildlife: 'Wildlife', valley: 'The valley', overview: 'To do', village: s.villages.length > 1 ? s.title : g.STAGES[s.stage].name }[book.page]), cross(() => { book = null; pages(); }));
  if (lesson) { const n = el('div', '', { className: 'lesson' }); n.append(el('p', PAGES[lesson].text), el('button', 'Got it', { onclick: () => { seenIt(s, lesson); lesson = null; holding = false; pages(); panels(); save(); } })); out.push(n); }
  if (book.page === 'village') village(out);
  else if (book.page === 'overview') overview(out);
  else if (book.page === 'valley') valleyPage(out);
  else if (book.page === 'shop') shopPage(out);
  else if (book.page === 'stock') stockPage(out);
  else if (book.page === 'seeds') {
    out.push(parts([['Better seeds'], ['Crops'], ['Plan'], ['Calendar']]));
    if (book.tab === 'Crops') cropsPage(out); else if (book.tab === 'Plan') planPage(out); else if (book.tab === 'Calendar') calendarPage(out); else {
      out.push(el('p', 'Better seeds bring more from every tile, on every farm. Upgrades for buildings and tools are on the buildings themselves: click one and choose Upgrades.'));
      for (const u of g.upgrades(s).filter((o) => o.group === 'Seeds')) out.push(upgrade(u, 48, () => pages()));
    }
  } else {
    out.push(el('p', 'Nobody owns these animals. They come when they find a place they like, and leave when it is gone. Felled woods and flowers you build over lower the score, new ones raise it once they have grown.'));
    const now = nature(s), score = scoreOf(now), was = s.scores?.at(-1), facts = el('dl'), plots = s.plots.length, safe = s.plots.filter((p) => g.guardsOf(s, p).length).length, more = LOVERS.findLast(([from]) => score < from);
    const m = el('div', '', { className: 'meter' }), i = el('i'); i.style.width = `${score}%`; m.append(i);
    out.push(el('h3', `Wildlife score: ${score} of 100`), m);
    for (const [k, v] of [['Since yesterday', was === undefined || was === score ? 'no change' : `${score > was ? '+' : '−'}${Math.abs(score - was)}`], ['Nature lovers, who pay a quarter more', loversOf(score) ? `${loversOf(score)} a day` : 'none'], ['More customers of every kind', `+${Math.round(score * 0.4)}%`], ['New families', score >= LIVELY ? 'come half a day sooner' : `sooner from ${LIVELY} points`], [`Fields in ${s.title} safe from most pests`, `${safe} of ${plots}`]]) facts.append(el('dt', k), el('dd', v));
    out.push(facts, el('p', `${more ? `From ${more[0]} points ${more[1]} nature lovers come every day. ` : ''}Families are happier with animals close to their home.${score < BARE ? ' So little lives here now that everybody is a little sad.' : ''} Robins and hedgehogs keep pests off fields close by, and butterflies bring 20% more fruit.`));
    for (const [k, a] of Object.entries(ANIMALS)) {
      const n = now[k].n, row = el('div', '', { className: `row${n ? '' : ' none'}` }), text = el('div');
      text.append(el('strong', a.name), el('p', `Like: ${a.likes.toLowerCase()}`));
      row.append(icon(BEAST[k], 44), text, el('span', `${n} of ${a.max}`, { className: 'count' }));
      out.push(row);
    }
    out.push(el('button', 'Plant something', { onclick: () => choose('grove', 'decor') }));
  }
  if (!lead?.see) lock(out, lead?.hire === 'shop' ? '.hire' : null);
  fill(box, out);
}

/** Buttons that switch between the parts of a page. The first part is open unless another one was chosen. */
function parts(list) {
  const row = el('div', '', { className: 'tabs' }); book.tab ??= list[0][0];
  for (const [k, n] of list) { const b = el('button', n ? `${k} (${n})` : k, { onclick: () => { book.tab = k; holding = false; pages(); } }); b.setAttribute('aria-pressed', book.tab === k); row.append(b); }
  return row;
}
/** What needs a look, and what lies idle. */
function overview(out) {
  const o = vil.idleIn(s), problems = o.stuck.length + o.bad.length + o.empty.length + o.resting.length;
  out.push(parts([['Tasks'], ['Needs a look', problems], ['Available']]));
  if (book.tab === 'Tasks') return tasksPage(out);
  const row = (art, title, text, end) => { const n = el('div', '', { className: 'row' }), t = el('div'); t.append(el('strong', title), el('p', text)); n.append(icon(art, 40), t, end); out.push(n); };
  const show = (b) => el('button', 'Show', { onclick: () => look(b) }), field = (p) => el('button', 'Show', { onclick: () => { choose(null, null); book = null; picked = { kind: 'plot', ref: p.id }; camera.x = p.x + p.w / 2; camera.y = p.y + p.h / 2; v.keep(); holding = false; pages(); card(); } });
  const hire = (b) => { const box = el('div', '', { className: 'pair' }); if (vil.canHire(s, b).ok) box.append(hireButton(b, () => { pages(); panels(); })); box.append(show(b)); return box; };
  const bare = o.farms.reduce((n, f) => n + f.bare, 0), left = o.farms.reduce((n, f) => n + Math.max(0, f.hands ? f.left : 0), 0), name = (b) => g.nameOf(s, b);
  const facts = el('dl'); for (const [k, n] of book.tab === 'Needs a look' ? [['Full farms', o.stuck.length], ['Fields in trouble', o.bad.length], ['Workplaces nobody runs', o.empty.length], ['Workplaces standing still', o.resting.length]] : [['People without work', o.people.length], ['Bare tiles', bare], ['Tiles farms could still take on', left]]) facts.append(el('dt', k), el('dd', n)); out.push(facts);
  if (book.tab === 'Needs a look') {
    if (o.stuck.length) { out.push(el('h3', 'Full farms')); for (const { b, ripe, why } of o.stuck) row('farm', name(b), `No room left, so ${count(ripe, 'ripe tile')} ${ripe === 1 ? 'waits' : 'wait'}. ${{ nobody: 'Nobody fetches the harvest: hire a carrier at the barn.', carts: 'Carriers can\'t keep up: another carrier or a better barn helps.', limit: 'The barn has as much of it as you allow, see Village, Goods.', barn: 'The barn is full too: sell more, improve the barn, or sow something else.' }[why]}`, show(b)); }
    if (o.bad.length) { out.push(el('h3', 'Fields in trouble')); for (const { p, what } of o.bad) row(what === 'dry' ? 'icon_can' : 'eq_spade', `Plot of ${name(g.farmOf(s, p))}, ${p.w} × ${p.h}`, what === 'dry' ? `Thirsty plants. ${thirst(g.farmOf(s, p))}` : `Worn soil. ${s.stage ? 'Sow beans or let it rest.' : 'Let it rest.'}`, field(p)); }
    if (o.empty.length) { out.push(el('h3', 'Nobody works here')); for (const b of o.empty) row(b.type, name(b), vil.canHire(s, b).ok ? 'Someone is free for it' : `${vil.canHire(s, b).why}`, hire(b)); }
    if (o.resting.length) { out.push(el('h3', 'Standing still')); for (const { b, why } of o.resting) row(b.type, name(b), IDLE[why] ?? 'Nothing to do right now', show(b)); }
    if (!problems) out.push(el('p', 'No trouble anywhere.', { className: 'good' }));
    return;
  }
  if (o.people.length) {
    out.push(el('h3', 'People without work'));
    const homes = Map.groupBy(o.people, (p) => p.home);
    for (const [id, list] of homes) { const b = s.buildings.find((q) => q.id === id); if (b) row(b.type, list.map((p) => p.name).join(', '), `${b.family}, ${g.BUILDINGS[b.type].name.toLowerCase()}`, show(b)); }
  }
  const farms = o.farms.filter((f) => f.bare || (f.hands && f.left > 3)).sort((x, y) => y.bare - x.bare || y.left - x.left);
  if (farms.length) { out.push(el('h3', 'Farms')); for (const f of farms) row('farm', name(f.b), [f.bare ? `${count(f.bare, 'bare tile')}${f.why ? `. ${f.why.replace(/\.$/, '')}` : ''}` : '', f.hands && f.left > 3 ? `Room for ${count(f.left, 'more tile')}` : ''].filter(Boolean).join('. '), show(f.b)); }
  if (!o.people.length && !farms.length) out.push(el('p', 'Everyone and everything is busy.', { className: 'good' }));
}
/** Every task: the open one, what was put off, what comes next, and what is done. */
function tasksPage(out) {
  const home = g.capital(s), { now, later, next, done } = taskList(home), SOON = 5;
  const row = (o, end, why = true) => { const n = el('div', '', { className: 'row task' }), t = el('div'), name = el('strong', o.text); if (o.count && why) name.append(el('span', o.count(home))); t.append(name); if (why) t.append(el('p', o.why)); n.append(t); if (end) n.append(end); out.push(n); };
  const act = (text, run) => el('button', text, { onclick: () => { run(); task = null; away = null; holding = false; pages(); save(); } });
  out.push(el('p', `${done.length} of ${done.length + later.length + next.length + (now ? 1 : 0)} tasks done. You can do them in any order, they count as soon as they are done.`));
  if (now) { out.push(el('h3', 'Now')); row(now, act('Do it later', () => putOff(home, now))); }
  if (later.length) { out.push(el('h3', 'Still open')); for (const o of later) row(o, act('Do it now', () => { if (now) putOff(home, now); takeUp(home, o); })); }
  if (next.length) { out.push(el('h3', 'Coming up')); for (const o of next.slice(0, SOON)) row(o); if (next.length > SOON) out.push(el('p', `${next.length - SOON} more after these.`)); }
  if (done.length) { out.push(el('h3', 'Done')); for (const o of [...done].reverse()) row(o, icon('icon_happy', 24), false); }
}
/** How many tiles each crop takes in this village. */
function cropsPage(out) {
  const list = vil.sownIn(s), sown = list.reduce((n, o) => n + o.tiles, 0), all = s.plots.reduce((n, p) => n + p.cells.length, 0), bare = s.plots.reduce((n, p) => n + p.cells.filter((c) => !c.crop && !c.plan).length, 0);
  if (!list.length) return out.push(el('p', all ? 'Nothing is sown right now.' : 'There are no plots yet.'));
  const facts = el('dl'); for (const [k, n] of [['Sown', `${sown} of ${count(all, 'tile')}`], ['Waiting to be sown', all - sown - bare], ['Bare tiles', bare]]) facts.append(el('dt', k), el('dd', n)); out.push(facts);
  for (const { k, tiles, ripe, waits, cure } of list) {
    const share = sown ? tiles / sown * 100 : 0, row = el('div', '', { className: 'row' }), text = el('div'), bar = el('div', '', { className: 'meter' }), fillUp = el('i');
    fillUp.style.width = `${share}%`; bar.append(fillUp);
    text.append(el('strong', g.CROPS[k].name), bar, el('p', [`${Math.round(share)}% of what is sown`, ripe ? `${ripe} ripe` : '', waits ? `${waits} waiting to be sown` : '', cure ? `${cure} only for tired soil, dug in instead of harvested` : ''].filter(Boolean).join(', ')));
    row.append(icon(`icon_${k}`, 40), text, el('span', count(tiles, 'tile'), { className: 'count' })); out.push(row);
  }
}

const seasonName = (id) => g.SEASONS.find((o) => o.id === id).name;
/** One step of a share, in percent. */
const PART = 100 / g.WHOLE;
/** The shares every crop gets, season by season. Foremen sow by it. */
function planPage(out) {
  const now = g.seasonOf(s).id, at = (book.season ??= now), again = (run) => () => { run(); holding = false; pages(); save(); }, plan = g.planState(s, at), sum = g.plannedIn(s, at);
  const plots = s.plots, list = g.followers(s), on = list.length > 0, led = plots.filter((p) => vil.foremanOf(s, p.farm)), alone = [...new Set(list.filter((p) => !vil.foremanOf(s, p.farm)).map((p) => p.farm))].map((id) => g.nameOf(s, s.buildings.find((b) => b.id === id)));
  if (!plots.length) return out.push(el('p', 'There are no plots yet.'));
  if (s.stage < vil.LEAD) return out.push(el('p', `From the ${g.STAGES[vil.LEAD].name.toLowerCase()} stage on, foremen can sow by a plan.`));
  out.push(el('p', 'Decide how much of your fields each crop gets, for each season. Foremen sow by it whenever a tile is harvested, so the fields change bit by bit.'));
  const head = el('div', '', { className: 'tabs' }); head.append(el('button', on ? 'Stop using the plan' : 'Use the plan on all farms', { onclick: again(() => { g.followPlan(s, !on); say(on ? 'Every farm goes by its own order again.' : 'All farms go by the plan now.'); }) }));
  if (on && list.length < plots.length) head.append(el('button', 'Add the other plots', { onclick: again(() => g.followPlan(s, true)) }));
  out.push(head, el('p', on ? `The plan counts for ${list.length} of ${count(plots.length, 'plot')}. To leave a farm or a plot out, click it and choose another order under Sow again.` : `Not in use yet. ${led.length ? `Foremen look after ${led.length} of ${count(plots.length, 'plot')}.` : 'You have no foremen yet: click a farm to hire one.'}`));
  if (alone.length) out.push(el('p', `No foreman, so nothing is sown by itself: ${alone.slice(0, 3).join(', ')}${alone.length > 3 ? ` and ${alone.length - 3} more` : ''}.`, { className: 'bad' }));
  const seasons = el('div', '', { className: 'tabs' }); for (const { id, name } of g.SEASONS) { const b = el('button', id === now ? `${name}, now` : name, { onclick: () => { book.season = id; holding = false; pages(); } }); b.setAttribute('aria-pressed', id === at); seasons.append(b); } out.push(seasons);
  const facts = el('dl'); for (const [k, n] of [['Planned', `${sum * PART}%`], ['Left over for what is needed', `${100 - sum * PART}%`], ...(plan.heals && at === now ? [['Tired soil that gets beans or rests, outside the plan', count(plan.heals, 'tile')]] : [])]) facts.append(el('dt', k), el('dd', n)); out.push(facts);
  const before = g.SEASONS[(g.SEASONS.findIndex((o) => o.id === at) + 3) % 4].id, tools = el('div', '', { className: 'tabs' });
  tools.append(el('button', 'Take over what grows now', { onclick: again(() => g.planAsSown(s, at)) }), el('button', `Same as ${seasonName(before).toLowerCase()}`, { disabled: !g.plannedIn(s, before), onclick: again(() => g.copyPlan(s, before, at)) }), el('button', 'Clear', { disabled: !sum, onclick: again(() => g.clearPlan(s, at)) })); out.push(tools);
  const spot = at === now;
  for (const { k, share, tiles, real, room, why } of [...plan.crops].sort((a, b) => b.share - a.share || b.tiles - a.tiles)) {
    const cold = why === 'cold' || (at === 'winter' && !g.CROPS[k].hardy), row = el('div', '', { className: `row share${share ? '' : ' none'}` }), text = el('div'), bar = el('div', '', { className: 'meter' }), fillUp = el('i'), mark = el('b'), set = el('div', '', { className: 'set' });
    fillUp.style.width = `${Math.min(100, real * 100)}%`; bar.append(fillUp); if (share) { mark.style.left = `calc(${share * PART}% - 2px)`; bar.append(mark); }
    text.append(el('strong', g.CROPS[k].name), ...(on ? [bar] : []), el('p', [on ? `Grows on ${Math.round(real * 100)}% now, ${count(tiles, 'tile')}` : '', why === 'land' ? `Only ${Math.floor(room * 100)}% of these fields suit it, the rest goes to what is needed` : cold ? (at === 'winter' ? 'Too cold for it, except near a greenhouse' : 'Would not ripen before winter') : g.CROPS[k].best === at ? 'Its best season' : ''].filter(Boolean).join('. ') || g.CROPS[k].note.split('.')[0]));
    set.append(el('button', '−', { ariaLabel: `Less ${small(k)}`, disabled: !share, onclick: again(() => g.setShare(s, at, k, share - 1)) }), el('span', `${share * PART}%`), el('button', '+', { ariaLabel: `More ${small(k)}`, disabled: sum >= g.WHOLE, onclick: again(() => g.setShare(s, at, k, share + 1)) }));
    row.append(icon(`icon_${k}`, 40), text, set); out.push(row);
  }
  if (on && spot) out.push(el('p', 'The green bar is what grows now, the line is your plan.'));
}
/** What the seasons do, and when every crop can be sown. */
function calendarPage(out) {
  const now = g.seasonOf(s), d = g.dayOfSeason(s), next = g.SEASONS[(g.SEASONS.indexOf(now) + 1) % 4], pct = (n) => `${Math.round(Math.abs(n - 1) * 100)}%`;
  out.push(el('h3', `${now.name}, day ${d.day} of ${d.of}`), el('p', `${next.name} begins in ${d.left > 24 ? `${(d.left / 24).toFixed(1)} days` : `${Math.ceil(d.left)} hours`}.`));
  const says = (o) => [o.id === 'winter' ? 'Only crops for the cold can be sown, others hardly grow' : o.grow !== 1 && `Plants grow ${pct(o.grow)} ${o.grow > 1 ? 'faster' : 'slower'}`, o.yields !== 1 && `${pct(o.yields)} more harvest`, o.dries > 1.5 ? 'fields dry out quickly' : o.dries < 1 && 'fields stay wet', o.pay !== 1 && `customers pay ${pct(o.pay)} more`, o.come !== 1 && `${pct(o.come)} ${o.come > 1 ? 'more' : 'fewer'} customers`].filter(Boolean).join(', ');
  const facts = el('dl', '', { className: 'seasons' }); for (const o of g.SEASONS) { const t = says(o); facts.append(el('dt', o.name), el('dd', t ? `${cap(t)}` : 'Nothing special')); } out.push(facts);
  const key = el('p', '', { className: 'key' }); for (const [c, t] of [['best', 'Best season'], ['fine', 'Can be sown'], ['cold', 'Too cold']]) key.append(el('i', '', { className: c }), el('span', t)); out.push(key);
  for (const k of Object.keys(g.CROPS).filter((o) => g.open(s, o) && (!g.CROPS[o].land || s.plots.some((p) => vil.growsOn(p, o)) || g.CROPS[o].land === s.place))) {
    const c = g.CROPS[k], t = g.sowTimes(k), row = el('div', '', { className: 'row' }), text = el('div'), year = el('div', '', { className: 'year' });
    for (const o of t.seasons) year.append(el('span', seasonName(o.id), { className: `${o.state}${o.id === now.id ? ' now' : ''}` }));
    text.append(el('strong', c.name), year, el('p', `Ripe after ${c.hours} hours, ${t.until ? `last sowing at the end of autumn day ${t.until}` : 'also in winter'}. ${c.soil > 0 ? 'Good for the soil' : c.soil <= -8 ? 'Hard on the soil' : 'Easy on the soil'}. Seeds ${count(c.seed, 'coin')} a tile.`));
    row.append(icon(`icon_${k}`, 40), text); out.push(row);
  }
}
/** Where everything lies, at a glance. */
function stockPage(out) {
  const shop = g.shopsOf(s).length > 0, kinds = [['From other villages', (k, o) => o.far], ['Food and crops', (k, o) => !g.OUTSIDE.includes(k) && (o.food || g.CROPS[k] || o.sell)], ['For building and making', () => true]], seen = new Set();
  out.push(el('p', `The barn holds ${Math.round(g.stored(s))} of ${g.room(s)}. "Families" is the part of the barn that stays for them.`));
  const table = el('table', '', { className: 'where' }), line = (tag, list) => { const r = el('tr'); for (const o of list) { const c = el(tag); c.append(o); r.append(c); } table.append(r); return r; };
  for (const [title, fits] of kinds) {
    const rows = Object.entries(g.GOODS).filter(([k, o]) => !seen.has(k) && fits(k, o)).map(([k, o]) => ({ k, o, w: vil.whereIs(s, k) }));
    for (const { k } of rows) seen.add(k);
    const shown = rows.filter(({ k, w }) => w.shop + w.barn + Object.values(w.at).reduce((a, b) => a + b, 0) >= 1 || s.made[k] || (g.CROPS[k] && g.open(s, k) && s.known?.[k]));
    if (!shown.length) continue;
    line('th', [title, ...(shop ? [g.shopsOf(s).length > 1 ? 'Shops' : 'Shop'] : []), 'Barn', 'Families', 'Elsewhere']);
    for (const { k, o, w } of shown) {
      const name = el('div'), else_ = Object.entries(w.at).filter(([, n]) => n >= 1), sum = Math.floor(else_.reduce((a, [, n]) => a + n, 0)), at = el('div', sum || '–');
      name.append(icon(`icon_${k}`, 28), el('span', o.name));
      if (sum) at.append(el('small', else_.map(([where, n]) => (else_.length > 1 ? `${where.toLowerCase()} ${Math.floor(n)}` : where.toLowerCase())).join(', ')));
      const num = (n) => (n >= 1 ? String(Math.floor(n)) : '–');
      line('td', [name, ...(shop ? [num(w.shop)] : []), num(w.barn), num(w.kept), at]);
    }
  }
  out.push(table, el('button', 'Limits for each crop', { onclick: () => { book = { page: 'village', tab: 'Goods' }; pages(); } }));
}

const coins = (n) => (Math.round(n * 10) / 10).toFixed(1).replace('.0', '');
/** Prices, stock and customers. */
function shopPage(out) {
  const home = g.capital(s), b = shopHere(), list = g.allShops(s);
  if (!b) return out.push(el('p', home.buildings.some((o) => o.type === 'shop') ? 'The builders are still at work on the shop.' : 'There is no shop yet. Build one close to the barn. That is where your coins come from.'));
  if (list.length > 1) { const row = el('div', '', { className: 'tabs' }); for (const o of list) { const n = el('button', shopName(o), { onclick: () => { book.at = o.id; holding = false; pages(); } }); n.setAttribute('aria-pressed', o === b); row.append(n); } out.push(row); }
  shopFacts(out, s.villages.find((o) => o.buildings.includes(b)), b, b === g.shopOf(s));
}
/** The shop whose page is open: the one that was clicked, else the first one here, else the first of the valley. */
const shopHere = () => g.allShops(s).find((b) => b.id === book?.at) ?? g.shopsOf(s)[0] ?? g.allShops(s)[0] ?? null;
/** Farm shops are told apart by their village and by a number. */
function shopName(b) {
  if (b.type === 'farmersmarket') return 'Farmers market';
  const home = s.villages.find((o) => o.buildings.includes(b)), same = home.buildings.filter((o) => o.type === 'shop' && o.built >= 1), many = g.allShops(s).length > 1;
  return `Farm shop${same.length > 1 ? ` ${same.indexOf(b) + 1}` : ''}${many && s.villages.filter((o) => g.shopsOf(o).length).length > 1 ? ` in ${home.title}` : ''}`;
}
/** One shop. main: the first one, where the prices of the inns are set as well. */
function shopFacts(out, s, b, main) {
  const own = g.pricesOf(s, b), again = (run) => () => { run(); holding = false; pages(); save(); };
  out.push(sides(book, () => pages()));
  if (book.up) { for (const u of g.upgrades(s).filter((o) => o.id === b.id)) out.push(upgrade(u, 48, () => pages())); return; }
  out.push(el('p', b.type === 'farmersmarket' ? 'The market of the whole valley. Customers go to the stall that has what they want, and buy more at once than in a shop.' : `${s.place === 'home' ? 'Your coins come from here and from the inn. Customers walk in from other villages' : 'Customers of this shop come by boat'} and buy what lies on the counter, if your price seems fair to them.${g.allShops(s).length > 1 ? ' Every shop has customers and prices of its own.' : ''}`));
  if (b.work) out.push(el('p', `Being improved, ${Math.round(b.work * 100)}% done.`));
  if (s.wish && s.hour < s.wish.until) out.push(el('p', `The village across the hills asks for ${small(s.wish.good)} and pays much more than usual.`, { className: 'good' }));
  const old = g.stale(s, b);
  if (old.length) {
    const names = old.map((k) => small(k)), few = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names;
    out.push(el('p', `Your fixed ${old.length > 1 ? 'prices' : 'price'} for ${few.length > 1 ? `${few.slice(0, -1).join(', ')} and ${few.at(-1)}` : few[0]} ${old.length > 1 ? 'are' : 'is'} too high by now, and half of the customers or more leave without buying.`, { className: 'bad' }));
    const box = el('div', '', { className: 'tabs' }); box.append(el('button', 'Use usual prices', { onclick: again(() => old.forEach((k) => g.askUsual(s, k, b))) })); out.push(box);
  }
  const facts = el('dl'), fact = (k, val) => facts.append(el('dt', k), el('dd', val)), why = own.why;
  fact('On the counter', `${Math.round(Object.values(b.store).reduce((n, o) => n + o.n, 0))} of ${step(b).shelf}`); fact('Reputation', g.word(s.name));
  fact('Earned today', `${Math.round(g.allShops(s).length > 1 ? b.earned ?? 0 : s.today.Shop ?? 0)} coins${main && s.today.Inn ? `, and ${Math.round(s.today.Inn)} at the inn` : ''}`);
  const left = [[why.dear, 'found it too expensive'], [why.none, 'not on the counter'], [why.nobody, 'waited too long']].filter(([n]) => n).map(([n, t]) => `${n} ${t}`).join(', ');
  if (left) fact('Bought nothing today', left);
  fact('Street', wayTo(s, b)); const gap = gapTo(s, b);
  out.push(facts); if (gap) out.push(el('p', gap));
  // The sellers, and a way to hire or let go.
  const here = g.sellers(s, b), places = vil.placesOf(s, b), can = vil.canHire(s, b);
  for (const p of here) { const line = el('div', '', { className: 'job' }), who = el('span', `${p.name} ${s.buildings.find((o) => o.id === p.home)?.family ?? ''}`); who.append(el('small', p.counter ? 'Sells here' : 'On the way')); line.append(who, el('button', 'Let go', { onclick: again(() => vil.assign(s, p, null)) })); out.push(line); }
  if (here.length < places) {
    if (!here.length) out.push(el('p', 'Nobody sells here yet, so customers leave without buying.', { className: 'bad' }));
    if (can.ok) out.push(hireButton(b, () => { pages(); panels(); }));
    if (!can.ok) out.push(el('p', `${can.why}.`));
  }
  /** A list of price rules. k: for this good, or for everything. */
  const asking = (k, value, price) => {
    const pick = el('select', '', { ariaLabel: k ? `Price rule for ${small(k)}` : 'Price rule for everything' }), group = (label, list) => { const box = el('optgroup', '', { label }); box.append(...list); return box; }, option = (text, v) => { const o = el('option', text, { value: v }); if (v === value) o.setAttribute('selected', ''); return o; };
    if (!k) pick.append(option('Set a rule for everything', ''));
    pick.append(option('Usual price', 'usual')); if (k) pick.append(option('Fixed price', 'fixed'));
    pick.append(group('Always so many buy', g.ASKS.filter((o) => o.of10).map((o) => option(`${o.of10} of 10 buy`, `of${o.of10}`))), group('Next to the usual price', g.ASKS.filter((o) => o.pct).map((o) => option(`${Math.abs(o.pct)}% ${o.pct < 0 ? 'below' : 'above'} usual`, `pct${o.pct}`))));
    pick.onchange = again(() => { const v = pick.value; if (v === 'usual') g.askUsual(s, k, b); else if (v === 'fixed') g.setPrice(s, k, price, b); else if (v) g.askBy(s, k, v.startsWith('of') ? { of10: +v.slice(2) } : { pct: +v.slice(3) }, b); });
    return pick;
  };
  out.push(el('p', 'Usual prices move with the season, the quality and how much you sold lately. A rule moves your price along with them. A fixed price stays until you change it.'), el('p', `“Up to” is how much of a product carriers bring here. Without a limit of your own, everything on sale gets an equal part of the counter. What you stop selling goes back to the barn.${g.allShops(s).length > 1 ? ' Both count for this shop only.' : ''}`));
  const every = el('div', '', { className: 'tabs' }); every.append(asking(null, '')); out.push(every);
  const goods = vil.sellable.filter((k) => !g.GOODS[k].meal), meals = main ? vil.MEALS.filter((k) => s.made[k]) : [];
  for (const k of [...goods, ...meals]) {
    if (k === meals[0]) out.push(el('h3', 'Meals at the inn'), el('p', g.inns(s).length ? 'Guests eat at the tables and pay there. A meal at a table costs more than the food alone.' : 'Build a village inn, and guests will come to eat.'));
    const meal = g.GOODS[k].meal, here = meal ? g.served(s, k) : b.store[k]?.n ?? 0, barn = s.goods[k].n;
    if (here < 1 && barn < 1 && !(g.CROPS[k] ? g.open(s, k) && own.known[k] : s.made[k])) continue;
    const kept = Math.min(barn, vil.reserveOf(s, k)), price = g.priceOf(s, k, b), of10 = g.buyers(s, k, b), rule = own.asks[k], fixed = own.fixed[k] !== undefined, sold = g.sells(s, k, b);
    const row = el('div', '', { className: `row price${sold ? '' : ' none'}` }), text = el('div'), set = el('div', '', { className: 'set' });
    text.append(el('strong', g.GOODS[k].name), el('p', `${Math.floor(here)} ${meal ? 'ready at the inn' : 'on the counter'}, ${Math.floor(barn)} in the barn${kept >= 1 ? `, ${Math.ceil(kept)} of them for your families` : ''}`));
    const verdict = el('p'); verdict.append(el('b', !sold ? 'Not for sale' : of10 >= 10 ? 'Cheap: everyone buys, and takes more' : of10 >= 6 ? `Fair: ${of10} of 10 buy` : of10 >= 1 ? `Expensive: ${of10} of 10 buy` : 'Too expensive: nobody buys'), ` Usual price ${coins(g.usual(s, k, undefined, b))}`); text.append(verdict);
    // With a rule the buttons change the rule, otherwise they set a price that stays.
    const list = rule ? g.ASKS.filter((o) => !!o.of10 === !!rule.of10) : [], now = list.findIndex((o) => o.of10 === rule?.of10 && o.pct === rule?.pct);
    const turn = (by) => again(() => { if (!rule) g.setPrice(s, k, by < 0 ? price - g.priceStep(price - 0.01) : price + g.priceStep(price), b); else if (list[now + by]) g.askBy(s, k, list[now + by], b); });
    set.append(el('button', '−', { ariaLabel: `Lower the price of ${small(k)}`, disabled: !!rule && !list[now - 1], onclick: turn(-1) }), el('span', coins(price)), el('button', '+', { ariaLabel: `Raise the price of ${small(k)}`, disabled: !!rule && !list[now + 1], onclick: turn(1) }));
    const more = el('div', '', { className: 'more' });
    more.append(asking(k, fixed ? 'fixed' : rule ? (rule.of10 ? `of${rule.of10}` : `pct${rule.pct}`) : 'usual', price));
    more.append(el('button', sold ? 'Stop selling' : 'Sell it', { onclick: again(() => g.offer(s, k, !sold, b)) }));
    const side = el('div'); side.append(set, more);
    if (!meal && sold) {
      // How much of it may lie here. Without a limit everything on sale gets an equal part.
      const most = vil.shelfFor(s, b, k), { shelf } = step(b), own = b.most?.[k], size = own ?? most / shelf, less = g.SHELVES.findLast((o) => o < size - 1e-6), up = g.SHELVES.find((o) => o > size + 1e-6), put = (o) => again(() => { b.most ??= {}; if (o === null) delete b.most[k]; else b.most[k] = o; });
      const line = el('div', '', { className: 'set shelf' });
      line.append(el('button', '−', { ariaLabel: `Less ${small(k)} in this shop`, disabled: !less, onclick: put(less) }), el('span', `Up to ${most}`), el('button', '+', { ariaLabel: `More ${small(k)} in this shop`, disabled: !up, onclick: put(up) }));
      side.append(line); if (own !== undefined) { const back = el('div', '', { className: 'more' }); back.append(el('button', 'Remove limit', { onclick: put(null) })); side.append(back); }
    }
    row.append(icon(`icon_${k}`, 44), text, side); out.push(row);
  }
}
/** Orders from other towns. */
function ordersPage(out, s) {
  if (s.stage < 3) return out.push(el('p', `Other towns order here once you are a market town, with ${g.STAGES[3].homes} homes and ${g.STAGES[3].cottages} of them cottages.`));
  out.push(el('p', `Hand over the goods from the barn in time. The merchant fetches them and pays at the shop. The more they trust you, the larger the orders. Trust: ${g.word(s.trust)}.`));
  for (const o of [...s.orders].sort((a, b) => b.taken - a.taken || a.due - b.due)) {
    const can = g.canDeliver(s, o), row = el('div', '', { className: 'row' }), text = el('div'), left = g.daysLeft(s, o), pile = s.goods[o.good], poor = pile.n >= 1 && pile.q < o.q;
    text.append(el('strong', `${o.town}: ${o.n} ${small(o.good)}`), el('p', `Pays ${o.pays} coins. ${o.taken ? `${left.toFixed(1)} days left` : `${Math.max(2.5, left).toFixed(1)} days to deliver`}${o.q ? '. Good quality only' : ''}`));
    if (poor) text.append(el('p', `What you have is ${g.word(pile.q)}, that is not good enough.`, { className: 'bad' }));
    const b = el('button', o.taken ? 'Hand over' : 'Take it', { disabled: o.taken && !can.ok, onclick: () => { const r = o.taken ? g.deliver(s, o) : g.takeOrder(s, o); say(r.ok ? (o.taken && !s.orders.includes(o) ? 'Packed. The merchant is on the way with the coins.' : 'Taken. Collect the goods in the barn.') : r.why); holding = false; pages(); save(); } });
    b.append(el('small', `${Math.floor(pile.n)} of ${o.n} in the barn`));
    row.append(icon(`icon_${o.good}`, 44), text, b); out.push(row);
  }
  if (!s.orders.length) out.push(el('p', 'No orders right now. New ones come in the morning of most days.'));
}
/** Everything in this village that can be made better, in one list. */
function upgradesPage(out) {
  const { rows, done, all } = allUpgrades(s), many = (k) => rows.filter((o) => stateOf(o.u) === k).length, only = book.only ?? 'all', m = el('div', '', { className: 'meter' }), i = el('i'), pick = el('div', '', { className: 'tabs' });
  i.style.width = `${(done / Math.max(1, all)) * 100}%`; m.append(i);
  out.push(el('h3', `${done} of ${all} steps done${s.villages.length > 1 ? ` in ${s.title}` : ''}`), m, el('p', 'Things of the same kind and level share one line, and the button improves one of them. Seeds count for every village.'));
  for (const [k, name] of [['all', 'All'], ['now', 'Can be bought'], ['learn', 'Needs knowledge'], ['short', 'Something missing'], ['later', 'Opens later'], ['best', 'Highest level']]) {
    const b = el('button', k === 'all' ? name : `${name} (${many(k)})`, { onclick: () => { book.only = k; holding = false; pages(); } }); b.setAttribute('aria-pressed', only === k); pick.append(b);
  }
  out.push(pick);
  for (const group of UPGRADE_GROUPS) {
    const list = rows.filter((o) => o.in === group && (only === 'all' || stateOf(o.u) === only));
    if (!list.length) continue;
    out.push(el('h3', group));
    for (const { u, n, at, ready } of list) {
      const row = upgrade(u, 40, () => pages()), text = row.children[1], title = text.querySelector('strong');
      title.textContent = `${group === 'Farms' && u.now.name && u.name !== u.now.name ? `${u.name}: ${u.now.name}` : u.name}${n > 1 ? ` × ${n}` : ''}`;
      // What it does now is on the building's own page. Here one line says what comes next.
      text.querySelector('p').remove(); const then = text.querySelector('p b'); if (then) then.replaceWith(`Next: ${u.next.does}`);
      if (at.length && at.length < 3 && at.length < g.farms(s).length) text.append(el('p', at.join(', ')));
      if (n > 1 && u.in === 'Homes' && u.next) text.append(el('p', `${ready} of ${n} ready`));
      out.push(row);
    }
  }
  if (only !== 'all' && !many(only)) out.push(el('p', 'Nothing here right now.'));
}
/** What the village has learned and could learn. */
function knowledgePage(out) {
  if (s.stage < 3) return out.push(el('p', 'A market town can build a school. What you learn there changes the whole village.'));
  const all = Object.entries(g.KNOWLEDGE), known = all.filter(([id]) => g.knows(s, id)).length, m = el('div', '', { className: 'meter' }), bar = el('i'); bar.style.width = `${(known / all.length) * 100}%`; m.append(bar);
  out.push(el('h3', `${count(Math.floor(s.points), 'point')} to spend, ${known} of ${all.length} known`), m, el('p', 'Teachers in the school bring points every day, and things done for the first time bring two. A larger school brings more. Some knowledge works at once, some opens the large upgrades of your buildings.'));
  const line = (k, name, text, label, can, then, act) => {
    const row = el('div', '', { className: `row know${then ? ' then' : ''}` }), t = el('div'), b = el('button', label, { disabled: !can.ok, onclick: () => { act(); holding = false; pages(); save(); } });
    t.append(el('strong', name), el('p', text)); if (!can.ok && can.why !== label) b.append(el('small', can.why));
    row.append(icon(k.icon, 40), t, b); out.push(row); return t;
  };
  const one = ([id, k]) => line(k, k.name, k.does, g.knows(s, id) ? 'Known' : `Learn, ${g.pointsFor(s, id)}`, g.canLearn(s, id), k.after, () => g.learn(s, id));
  for (const [branch, o] of Object.entries(g.STUDIES)) {
    const mine = all.filter(([, k]) => k.branch === branch), n = s.studies?.[branch] ?? 0;
    out.push(el('h3', branch)); mine.filter(([, k]) => !k.opens).forEach(one);
    out.push(el('h4', `${branch}: opens upgrades`)); mine.filter(([, k]) => k.opens).forEach(one);
    line(o, o.name, `2% ${o.does} each time. ${n} of ${g.MOST_STUDIES} done${n ? `, ${n * 2}% so far` : ''}.`, n >= g.MOST_STUDIES ? 'Finished' : `Study, ${g.studyCost(s, branch)}`, g.canStudy(s, branch), false, () => g.study(s, branch));
  }
}
/** The village at a glance: homes, work, goods and money. */
function village(out) {
  const next = g.nextStage(s), lived = g.livedIn(s);
  out.push(el('p', next ? `${count(next.n, 'home')} with people in them. With ${next.homes}${next.cottages ? `, ${next.cottages} of them cottages (now ${next.better}),` : next.towns ? `, ${next.towns} of them townhouses (now ${next.grand}),` : next.manors ? ` and ${next.manors} content manors (now ${next.fine})` : ''} it becomes a ${next.name.toLowerCase()}.` : `${count(lived, 'home')} with people in them, ${count(g.contentHomes(s, 3) + g.contentHomes(s, 4), 'content townhouse or manor', 'content townhouses and manors')}.`));
  book.tab ??= 'Families';
  const tabs = el('div', '', { className: 'tabs' });
  for (const name of ['Families', 'Work', 'Upgrades', 'Orders', 'Knowledge', 'Character', 'Goods', 'Coins']) { const b = el('button', name, { onclick: () => { book.tab = name; holding = false; pages(); } }); b.setAttribute('aria-pressed', name === book.tab); tabs.append(b); }
  out.push(tabs);
  const row = (art, title, text, end) => { const r = el('div', '', { className: 'row' }), t = el('div'); t.append(el('strong', title), el('p', text)); r.append(icon(art, 40), t, end instanceof Node ? end : el('span', end, { className: 'count' })); out.push(r); return r; };
  const show = (b) => el('button', 'Show', { onclick: () => { look(b); } });
  if (book.tab === 'Orders') return ordersPage(out, g.capital(s));
  if (book.tab === 'Upgrades') return upgradesPage(out);
  if (book.tab === 'Knowledge') return knowledgePage(out);
  if (book.tab === 'Character') return characterPage(out);
  if (book.tab === 'Families') {
    if (s.stage >= 2) {
      const home = g.capital(s), can = g.canFeast(home), name = g.FEASTS[(s.party ? { id: s.party.season } : g.seasonOf(s)).id].name;
      if (s.party) row('icon_happy', name, `It lasts another ${count(Math.ceil(g.hoursLeft(s)), 'hour')}. After that everyone goes back to work.`, el('button', 'Go there', { onclick: toParty }));
      else {
        const wild = can.ok ? g.feastPlace(home)?.wild : 0;
        const b = el('button', 'Celebrate', { disabled: !can.ok, onclick: () => { const r = g.feast(home); if (!r.ok) return say(`${r.why}.`); sound.play('feast'); say(`${name}! Music, long tables and dancing. Everyone comes who has nothing in hand.`); toParty(); save(); } });
        if (!can.ok) b.append(el('small', can.why));
        row('icon_happy', `Festival: ${name.toLowerCase()}`, `Once a season, and different in each. Costs ${g.FESTIVAL.coins} coins and ${g.FESTIVAL.goods} spare food. Most people stop work for ${g.LASTS} hours, only the shop and the inns stay open. Everyone is happier and more customers come.${wild ? ` ${count(wild, 'wild plant')} ${wild === 1 ? 'makes' : 'make'} way for it.` : ''}`, b).classList.add('up');
      }
    }
    const list = g.homes(s).sort((a, b) => (a.mood ?? 101) - (b.mood ?? 101));
    if (!list.length) out.push(el('p', 'Nobody lives here yet. Build a hut near a well.'));
    for (const b of list) {
      const d = g.BUILDINGS[b.type], at = g.familyOf(s, b).map((p) => { const w = s.buildings.find((o) => o.id === p.job); return `${p.name}: ${w ? tradeOf(p, w).toLowerCase() : p.trek ? 'exploring' : 'no work yet'}`; }).join(', ');
      if (!b.family) row(b.type, `Free ${d.name.toLowerCase()}`, vil.placeLacks(s, b).includes('well') ? 'Needs a well nearby' : g.foodFor(s) ? 'A family is on its way' : 'Too little food for another family', show(b));
      else row(face(b), `${b.family}, ${d.tier === 4 ? 'manor' : d.tier === 3 ? 'townhouse' : d.tier === 2 ? 'cottage' : 'hut'}`, `${at}. ${b.unmet.length ? `Lacks ${b.unmet.map((k) => vil.UNMET[k]).join(' and ')}` : 'Has everything'}`, show(b));
    }
  } else if (book.tab === 'Work') {
    const free = g.unhired(s).length, open = s.buildings.filter((b) => vil.placesOf(s, b) && !vil.workersOf(s, b).length).length, seats = s.buildings.reduce((n, b) => n + Math.max(0, vil.placesOf(s, b) - vil.workersOf(s, b).length), 0);
    out.push(el('p', `${count(s.people.filter((p) => p.job).length, 'person', 'people')} at work, ${free} without work, ${count(seats, 'free place')}${open ? `, and nobody at all in ${count(open, 'workplace')}` : ''}. One person runs a workplace, more get more done. ${free || !open ? '' : 'Nobody is free. Better homes and new ones bring more people.'}`));
    for (const b of s.buildings) { const places = vil.placesOf(s, b), d = g.BUILDINGS[b.type]; if (places) row(b.type, b.title ?? d.name, vil.problem(s, b)?.text ?? `${vil.workersOf(s, b).map((p) => p.name).join(' and ') || 'Nobody yet'}${vil.foremanOf(s, b.id) ? `. Foreman: ${vil.foremanOf(s, b.id).name}` : ''}`, (() => { const end = show(b), n = vil.workersOf(s, b).length; end.prepend(el('span', `${n} of ${places}`, { className: n < places ? 'room' : '' })); return end; })()); }
    if (!s.stage) out.push(el('p', 'Workshops open as a hamlet.'));
  } else if (book.tab === 'Goods') {
    out.push(el('p', `The barn holds ${Math.round(g.stored(s))} of ${g.room(s)}. Wood, planks, clay and bricks lie outside. Fresh food goes bad after a few days, and the oldest is used first. Pickles, juice, jam, wine and dried mushrooms keep for good.`), el('p', 'Once the barn is half full, no crop takes more than a quarter of it. What is ripe then waits in the field, and foremen sow something else. A little room is always kept for what the workshops make. A limit you set yourself always counts.'));
    /** How much of a crop there is, and how much of it the barn may hold. */
    const limit = (k, n) => {
      const list = [0.05, 0.1, 0.25, 0.5, 1], at = list.indexOf(s.most?.[k] ?? vil.SHARE), end = el('span', '', { className: 'limit' });
      const turn = (text, by) => el('button', text, { disabled: !list[at + by], onclick: () => { (s.most ??= {})[k] = list[at + by]; holding = false; pages(); save(); } });
      end.append(el('span', `${Math.floor(n)} of ${vil.mostOf(s, k)}`), turn('Less', -1), turn('More', 1));
      return end;
    };
    const lost = Object.entries(s.wasted ?? {});
    if (lost.length) out.push(el('p', `Thrown away yesterday: ${lost.map(([k, n]) => `${Math.round(n)} ${small(k)}`).join(', ')}.`, { className: 'bad' }));
    for (const [k, o] of Object.entries(g.GOODS)) {
      const n = g.OUTSIDE.includes(k) ? s[k] : s.goods[k].n;
      if ((g.CROPS[k] && !g.open(s, k)) || (!g.CROPS[k] && !n && !s.made[k])) continue;
      const pay = g.demand(s, k);
      row(`icon_${k}`, o.name, `${o.far && !o.sell ? 'From another village' : o.sell ? `${pay > 0.93 ? 'Wanted as always' : pay > 0.75 ? 'Many have bought some lately' : 'Everyone has enough for now, sell something else'}. Usual price ${coins(g.usual(s, k))}` : 'For your workshops and builders'}. ${bad(k) || (o.keeps ? `Keeps ${o.keeps} days` : 'Keeps for good')}`, g.CROPS[k] ? limit(k, n) : Math.floor(n));
    }
  } else {
    const list = Object.entries(s.yesterday ?? {}).filter(([, n]) => Math.abs(n) >= 0.5).sort((a, b) => b[1] - a[1]);
    out.push(el('p', s.yesterday ? `Yesterday, all together: ${Math.round(list.reduce((n, [, c]) => n + c, 0))} coins.` : 'The first full day is not over yet.'));
    const dl = el('dl'); for (const [k, n] of list) dl.append(el('dt', k), el('dd', `${n > 0 ? '+' : '−'}${Math.abs(Math.round(n))}`, { className: n < 0 ? 'minus' : '' })); out.push(dl);
  }
}
/** What this village is known for. */
function characterPage(out) {
  out.push(el('p', s.character ? `${s.title} is a ${g.CHARACTERS[s.character].name.toLowerCase()}. Its own building is under Build.` : `Choose what ${s.title} is known for. Each character exists only once in the valley, and the choice stays. ${s.stage < 1 ? ` You can decide once you are a hamlet, with ${g.STAGES[1].homes} homes.` : ''}${s.stage < 3 ? ' What it does counts at once, its own building opens with the market town.' : ''}`));
  const fits = (id) => s.character === id || g.suits(s, id);
  for (const [id, o] of Object.entries(g.CHARACTERS).sort(([a], [b]) => fits(b) - fits(a))) {
    const can = g.canBecome(s, id), row = el('div', '', { className: `row${fits(id) ? '' : ' cannot'}` }), text = el('div'), own = g.BUILDINGS[o.own];
    text.append(el('strong', o.name), el('p', `${o.does}. Own building: ${own.name.toLowerCase()}. ${own.note}.`));
    if (book.sure === id) text.append(el('p', 'This cannot be changed later.'));
    const b = el('button', s.character === id ? 'Chosen' : book.sure === id ? 'Yes, for good' : 'Choose', { disabled: !can.ok, onclick: () => { if (book.sure === id) { g.become(s, id); book.sure = null; say(`${s.title} is a ${o.name.toLowerCase()} now.${s.stage < 3 ? '' : ` Build the ${own.name.toLowerCase()} under Work.`}`); } else book.sure = id; holding = false; pages(); save(); } });
    if (!can.ok && s.character !== id) b.append(el('small', can.why));
    row.append(icon(o.own, 48), text, b); out.push(row);
  }
}
/** The whole valley: what is explored, the villages, and the boats between them. */
function valleyPage(out) {
  book.tab ??= 'Map';
  const again = (run) => () => { run(); holding = false; pages(); save(); }, tabs = el('div', '', { className: 'tabs' });
  for (const name of ['Map', 'Neighbours', 'Villages', 'Boats']) { const b = el('button', name, { onclick: again(() => { book.tab = name; }) }); b.setAttribute('aria-pressed', name === book.tab); tabs.append(b); }
  out.push(tabs);
  const row = (art, title, text, end) => { const r = el('div', '', { className: 'row' }), t = el('div'); t.append(el('strong', title), ...[text].flat().map((o) => (o instanceof Node ? o : el('p', o)))); r.append(icon(art, 44), t, end ?? ''); out.push(r); return r; };
  const button = (text, can, run) => { const b = el('button', text, { disabled: !can.ok, onclick: again(run) }); if (!can.ok) b.append(el('small', can.why)); return b; };
  const visit = (x, y) => el('button', 'Go there', { onclick: () => { choose(null, null); book = null; camera.x = x; camera.y = y; v.keep(); holding = false; pages(); } });
  if (book.tab === 'Map') {
    const map = valleyMap(s, lookOf(s), camera, book.land, {
      go: (land) => { if (land.id === 'home' || s.seen[land.id]) { choose(null, null); book = null; camera.x = land.x; camera.y = land.y; v.keep(); } else book.land = land.id; holding = false; pages(); },
      visit: (id) => { book.tab = 'Neighbours'; book.at = id; holding = false; pages(); },
    });
    out.push(map, el('p', 'Click a place to go there. Light brown land has to be explored first. The blue signs above lead to other villages, where a trader can buy and sell.'));
    for (const id of Object.keys(g.LANDS).sort((a, b) => (b === book.land) - (a === book.land))) {
      const l = g.LANDS[id], known = s.seen[id], gone = g.explorers(s).find((p) => p.trek.land === id);
      if (known) { row('icon_map', l.name, l.site ? (s.villages.some((n) => n.place === id) ? `${s.villages.find((n) => n.place === id).title} stands here.` : 'Explored. To build here, start a village first.') : 'Explored.', l.site && !s.villages.some((n) => n.place === id) ? el('button', 'Start a village', { onclick: again(() => { book.tab = 'Villages'; }) }) : visit(...l.at)); continue; }
      if (gone) { row('icon_boots', l.name, `${gone.name} is on the way and comes back in about ${Math.max(1, Math.round(gone.trek.back - s.hour))} hours.`, el('span', `${Math.round((s.hour - gone.trek.from) / (gone.trek.back - gone.trek.from) * 100)}%`, { className: 'count' })); continue; }
      row('icon_compass', l.name, `Not explored yet. Takes ${l.days === 1 ? 'a day' : `${l.days} days`} and ${l.food} food.`, button('Explore', g.canExplore(s, id), () => { const r = g.explore(s, id); say(r.ok ? `${r.who.name} packs food and sets off.` : r.why); }));
    }
  } else if (book.tab === 'Neighbours') neighboursPage(out, g.capital(s), again);
  else if (book.tab === 'Villages') {
    for (const n of s.villages) {
      const list = g.homes(n).filter((b) => b.family), mood = list.reduce((m, b) => m + b.mood, 0) / Math.max(1, list.length), wrong = vil.problems(n)[0], at = n.buildings.find((b) => b.type === 'barn');
      row(n.character ? g.CHARACTERS[n.character].own : 'icon_home', n.title, [`${count(g.livedIn(n), 'home')}, ${mood >= 65 || !list.length ? 'content' : mood >= 40 ? 'gets by' : 'unhappy'}. ${n.character ? g.CHARACTERS[n.character].name : 'No character yet'}. ${g.stewardOf(n) ? `Steward: ${g.stewardOf(n).name} ${g.stewardOf(n).family}` : 'No steward'}.`, wrong ? `${wrong.text}.` : `${Math.round(g.stored(n))} of ${g.room(n)} goods in the barn.`], visit(at.x + 2, at.y + 3));
    }
    for (const [id, o] of Object.entries(g.SITES).sort(([a], [b]) => !!s.seen[b] - !!s.seen[a])) if (!s.villages.some((n) => n.place === id)) {
      const can = g.canFound(s, id);
      const list = el('ul', '', { className: 'checks' }); for (const c of g.foundingNeeds(s)) list.append(el('li', c.text, { className: c.ok ? 'done' : '' }));
      row('icon_map', s.seen[id] ? `New village in the ${g.LANDS[id].name.toLowerCase()}` : g.LANDS[id].name, s.seen[id] ? [`It will be called ${o.title}. A boat brings two families, and a landing stage, a barn, a builders\' yard, a well, a farm and two huts are ready when they arrive. Then you can build here as you do at home. This takes:`, list] : 'Not explored yet. Send someone there from the Map tab.', button('Start village', can, () => { const r = g.found(s, id); if (!r.ok) return say(r.why); const b = r.village.buildings.find((q) => q.type === 'barn'); camera.x = b.x + 2; camera.y = b.y + 3; v.keep(); book = null; })).classList.toggle('up', !!s.seen[id]);
    }
  } else {
    boatsPage(out, again, row, visit);
  }
}
/** A list to choose from. */
function choice(label, options, now, run) {
  const pick = el('select', '', { ariaLabel: label });
  for (const [value, text] of options) { const o = el('option', text, { value: String(value) }); if (String(value) === String(now)) o.setAttribute('selected', ''); pick.append(o); }
  pick.onchange = () => run(options.find(([value]) => String(value) === pick.value)[0]);
  return pick;
}
const SAILS = { full: 'By itself, as soon as it is well loaded', always: 'By itself, again and again with whatever is there', 1: 'Every day', 2: 'Every 2 days', 3: 'Every 3 days', 6: 'Once a season', hand: 'Only when I send it' };
const HASTES = { first: 'Before almost everything else', same: 'Like goods for other villages', last: 'Only when nothing else is waiting' };
const hoursText = (h) => (h > 36 ? `${Math.round(h / 24)} days` : count(Math.max(1, Math.ceil(h)), 'hour'));
/** What a boat is doing, in one sentence. */
function boatNow(boat) {
  if (boat.ship) return shipNow(boat);
  const from = g.startOf(s, boat).title, to = g.goalOf(s, boat).title, load = boat.load.filter((o) => o.n >= 1).map((o) => `${Math.round(o.n)} ${small(o.good)}`).join(', '), when = boat.when ?? 'full';
  if (g.atStart(s, boat)) return `Loading in ${from}. On board: ${load || 'nothing yet'}. ${g.waitsForCarriers(s, boat) ? 'The carriers of the barn have not brought anything yet. The longer it waits, the sooner they come, and more carriers help.' : boat.go ? 'It sails in a moment.' : when === 'hand' ? 'It waits until you send it.' : when === 'full' ? 'It sails as soon as it is well loaded, or after a few hours.' : when === 'always' ? 'It sails again in a moment, with whatever is there.' : g.sailsIn(s, boat) ? `It sails in ${hoursText(g.sailsIn(s, boat))}.` : 'It sails as soon as something is on board.'}`;
  return boat.load.length ? `On the way to ${to} with ${load}.` : `On the way back to ${from}.${boat.go ? ' Then it goes again.' : ''}`;
}
const aboard = (boat) => boat.load.filter((o) => o.n >= 1).map((o) => `${Math.round(o.n)} ${small(o.good)}`).join(', ');
/** What a trading boat is doing. */
function shipNow(boat) {
  const when = boat.when ?? 'full';
  if (boat.home) return `On the way back with ${Math.round(boat.coins)} coins.`;
  if (!g.moored(boat)) return `On the way down the river${aboard(boat) ? ` with ${aboard(boat)}` : ''}.`;
  return `Loading surplus. On board: ${aboard(boat) || 'nothing yet'}. ${boat.call ? 'You called it: carriers load it before anything else, and it sails once it is full or nothing more comes.' : boat.go ? 'It sails as soon as something is on board.' : when === 'hand' ? 'It waits until you send it.' : when === 'full' ? 'It sails as soon as it is well loaded, or after a few hours.' : when === 'always' ? 'It sails again in a moment, with whatever is there.' : g.sailsIn(s, boat) ? `It sails in ${hoursText(g.sailsIn(s, boat))}.` : 'It sails as soon as something is on board.'}`;
}
/** Its destination, with a number if others before it go there as well. */
const boatName = (boat, before) => { const name = (o) => (o.ship ? 'Trading boat' : `To ${g.goalOf(s, o).title}`), n = before.filter((o) => name(o) === name(boat)).length; return `${name(boat)}${n ? `, boat ${n + 1}` : ''}`; };
const shipButton = (boat, after) => {
  const box = el('div', '', { className: 'calls' }), call = el('button', boat.call ? 'Call it off' : g.moored(boat) ? 'Load it now' : 'Load it next', { onclick: () => { if (boat.call) delete boat.call; else callShips([boat]); holding = false; after(); save(); } });
  if (boat.call) box.append(call); else box.append(call, sendShip(boat, after));
  return box;
};
/** Carriers load these trading boats before anything else. */
function callShips(list) { const r = list.map((b) => g.callShip(s, b)), ok = r.some((o) => o.ok); sound.play(ok ? 'pop' : 'no'); say(ok ? 'The carriers load surplus first now. The boat sails once it is full or nothing more comes.' : `${r[0].why}.`); }
const sendShip = (boat, after) => el('button', boat.go ? 'Call it off' : g.moored(boat) ? 'Send it now' : 'Send again', { onclick: () => { if (boat.go) delete boat.go; else boat.go = true; holding = false; after(); save(); } });
const sendButton = (boat, after) => boat.ship ? shipButton(boat, after) : el('button', boat.go ? 'Call it off' : g.atStart(s, boat) ? 'Send it now' : 'Send again', { onclick: () => { if (boat.go) delete boat.go; else { const r = g.sendBoat(s, boat); sound.play(r.ok ? 'pop' : 'no'); say(r.ok ? (g.atStart(s, boat) ? `The boat sets off for ${g.goalOf(s, boat).title}.` : 'It goes again as soon as it is back.') : `${r.why}.`); } holding = false; after(); save(); } });
/** The boats of one landing stage: what they take along, and when they sail. */
function boatsPage(out, again, row, visit) {
  const known = [...s.boats, ...(s.ships ?? [])].find((b) => b.id === book.boat), clicked = known?.ship ? null : known, from = known ? (known.ship ? g.villageOf(s, known) : g.startOf(s, known)) : s.villages.find((n) => n.id === book.from) ?? s, ship = known ? !!known.ship : !!book.ship, mine = g.boatsFrom(from), at = from.buildings.find((b) => b.type === 'dock' && b.built >= 1);
  const towns = el('div', '', { className: 'tabs' }); for (const n of s.villages) { const o = el('button', `From ${n.title}`, { onclick: again(() => { Object.assign(book, { from: n.id, boat: undefined, ship: !g.boatsFrom(n).length }); }) }); o.setAttribute('aria-pressed', n === from); towns.append(o); } out.push(towns);
  if (!at) return out.push(el('p', `${from.title} needs a landing stage before boats can sail from here.`));
  const routes = mine.filter((b) => g.fleet(s, b)[0] === b), pick = el('div', '', { className: 'tabs' }), onShip = ship || !mine.length;
  for (const b of routes) { const o = el('button', `To ${g.goalOf(s, b).title}`, { onclick: again(() => { book.boat = b.id; }) }); o.setAttribute('aria-pressed', !onShip && !!clicked === true ? g.fleet(s, clicked)[0] === b : !onShip && b === routes[0]); pick.append(o); }
  const sells = el('button', 'Sell surplus', { onclick: again(() => { Object.assign(book, { from: from.id, boat: undefined, ship: true }); }) }); sells.setAttribute('aria-pressed', onShip); pick.append(sells); out.push(pick);
  if (onShip) return shipsPage(out, from, again, row);
  const boat = mine.includes(clicked) ? clicked : mine[0], to = g.goalOf(s, boat), list = g.cargoOf(s, boat), room = g.boatRoom(s, boat);
  out.push(el('h3', `${from.title} to ${to.title}`));
  const crew = g.fleet(s, boat);
  for (const [n, b] of crew.entries()) row('icon_boat', crew.length > 1 ? `Boat ${n + 1}, holds ${room} goods` : `Holds ${room} goods`, boatNow(b), sendButton(b, pages));
  out.push(moreButton('Add a boat', crew.length, g.boatCost(crew.length - 1), again(() => { const r = g.moreBoats(s, boat, from); say(r.ok ? 'Another boat is ready at the landing stage.' : `${r.why}.`); })));
  const when = el('label', 'Sails '); when.append(choice('When the boat sails', g.SAILS.map((k) => [k, SAILS[k]]), boat.when ?? 'full', (k) => again(() => g.setSail(s, boat, k))())); out.push(when);
  if (crew.length > 1) out.push(el('p', 'All boats on this route take the same goods and sail by the same rule.'));
  const go = el('div', '', { className: 'tabs' }); if (boat.when === 'hand') go.append(el('button', 'Let it sail by itself', { onclick: again(() => g.setSail(s, boat, 'full')) })); go.append(visit(at.x + 1, at.y + 1)); out.push(go);
  const has = (q, k) => Math.floor(g.OUTSIDE.includes(k) ? q[k] : q.goods[k].n), names = (k) => `${has(from, k)} in ${from.title}, ${has(to, k)} in ${to.title}`;
  const amounts = [...new Set([5, 10, 20, 40, 60, 100, 150, 200, 300, 500, 800, 1200, 1800].filter((n) => n < room).concat(room))], put = (k, n) => again(() => { if (g.setCargo(s, boat, k, n)) say(`${to.title} no longer sends ${small(k)} here, or it would go back and forth.`); });
  const all = Object.keys(g.GOODS), on = all.filter((k) => list[k]), here = on.filter((k) => list[k] !== true || has(from, k) || has(to, k) || at.store[k]?.n >= 1), later = on.filter((k) => !here.includes(k));
  const fixed = on.reduce((n, k) => n + (list[k] === true ? 0 : list[k]), 0);
  out.push(el('h3', 'On this boat'), el('p', on.length ? `Choose how many go on each trip. "What they need" fills up ${to.title} and then stops. What ${from.title} needs for itself stays.` : 'Nothing yet. Add goods below.'));
  if (fixed > room) out.push(el('p', `That is ${fixed} a trip, and the boat holds ${room}. The rest goes next time.`, { className: 'bad' }));
  for (const k of here) { const ready = Math.floor((at.store[k]?.n ?? 0)), now = list[k]; row(`icon_${k}`, g.GOODS[k].name, `${names(k)}${ready ? `. ${ready} ready at the landing stage` : ''}`, choice(`How many ${small(k)}`, [[true, 'What they need'], ...[...new Set([...amounts, ...(now === true ? [] : [now])])].sort((a, b) => a - b).map((n) => [n, `${n} a trip`]), ['', 'Take it off']], now, (n) => put(k, n || null)())); }
  if (later.length) out.push(el('p', `Also, as soon as there is any: ${later.map(small).join(', ')}.`));
  if (on.length) { const clear = el('div', '', { className: 'tabs' }); clear.append(el('button', 'Take everything off', { onclick: again(() => { for (const k of on) g.setCargo(s, boat, k, null); }) })); out.push(clear); }
  const off = all.filter((k) => !list[k] && (has(from, k) || (g.CROPS[k] && g.open(s, k)) || s.made[k]));
  if (off.length) out.push(el('h3', 'Add goods'));
  for (const k of off.sort((a, b) => has(from, b) - has(from, a))) row(`icon_${k}`, g.GOODS[k].name, names(k), el('button', 'Add', { ariaLabel: `Add ${small(k)}`, onclick: put(k, true) }));
}
/** A button for one more boat, with its price. */
function moreButton(text, now, cost, run) { const full = now >= g.MOST, b = el('button', full ? `${now} of ${g.MOST} boats` : `${text}: ${cost.coins} coins, ${cost.planks} planks`, { className: 'hire', disabled: full, onclick: run }); return b; }
/** Trading boats of a landing stage, and what they may take. */
function shipsPage(out, from, again, row) {
  const all = g.shipsOf(s, from), room = g.shipRoom(from);
  out.push(el('h3', `Trading boats of ${from.title}`), el('p', `They take surplus to towns down the river and come back with coins after about a day. They only carry what you choose below. One holds ${room} goods.`));
  for (const [n, b] of all.entries()) row('icon_boat', `Trading boat${all.length > 1 ? ` ${n + 1}` : ''}`, [shipNow(b), ...(b.sold ? [`Sold last time: ${b.sold.goods.map(([k, m, c]) => `${m} ${small(k)} for ${c}`).join(', ')} coins.`] : [])], sendButton(b, pages));
  out.push(moreButton(all.length ? 'Add a trading boat' : 'Buy a trading boat', all.length, g.boatCost(all.length), again(() => { const r = g.moreShips(s, from); say(r.ok ? 'The trading boat is ready at the landing stage.' : `${r.why}.`); })));
  if (all.length) { const when = el('label', 'Sails '); when.append(choice('When the trading boats sail', g.SAILS.map((k) => [k, SAILS[k]]), all[0].when ?? 'full', (k) => again(() => g.setSail(s, all[0], k))())); out.push(when); }
  const haste = el('label', 'Carriers bring surplus ', { className: 'line' }); haste.append(choice('How important surplus is', g.HASTES.map((k) => [k, HASTES[k]]), g.hasteOf(from), (k) => again(() => { from.haste = k; })())); out.push(haste);
  if (all.length > 1 && all.some((b) => !b.call)) out.push(el('button', 'Load all boats now', { className: 'hire', onclick: again(() => callShips(all.filter((b) => !b.call))) }));
  surplusList(out, from, again);
}
/** What counts as surplus in a village: everything above a number you choose. */
function surplusList(out, q, again) {
  const keeps = g.KEEPS.map((n) => [n, n ? `Sell all above ${n}` : 'Sell all of it']), set = (k) => (n) => again(() => g.keepBack(q, k, n === '' ? null : n))();
  out.push(el('h3', `Surplus of ${q.title}`), el('p', 'Choose how much stays in the barn, and the rest is sold for much less than in your shop: half the usual value at best, and a fifth once a lot was sold. Prices recover within a few days. What your families, workshops and builders need always stays, and so does what your traders are told to buy.'));
  const every = el('div', '', { className: 'tabs' }); every.append(choice('Surplus of everything', [['-', 'Set a rule for all crops and products'], ['', 'Sell nothing'], ...keeps], '-', (n) => { if (n !== '-') set(null)(n); })); out.push(every);
  const has = (k) => vil.inBarn(q, k), shown = g.EXTRA.filter((k) => q.surplus?.[k] !== undefined || has(k) >= 1 || q.made[k] || (g.CROPS[k] && g.open(q, k)));
  for (const [title, text, fits] of [['Crops and products', '', (k) => g.OWN_GOODS.includes(k)], ['Building materials', 'The rule above leaves these out. Choose them one by one.', (k) => g.OUTSIDE.includes(k)], ['From other villages', 'You paid for these, and surplus brings less than they cost. The rule above leaves them out.', (k) => g.GOODS[k].far]]) {
    const list = shown.filter(fits).sort((a, b) => has(b) - has(a));
    if (!list.length) continue;
    out.push(el('h3', title)); if (text) out.push(el('p', text));
    for (const k of list) {
      const now = q.surplus?.[k], extra = g.surplusOf(q, k), r = el('div', '', { className: `row${now === undefined ? ' off' : ''}` }), t = el('div');
      t.append(el('strong', g.GOODS[k].name), el('p', `${Math.floor(has(k))} ${g.OUTSIDE.includes(k) ? 'in store' : 'in the barn'}${now === undefined ? '' : `, ${extra} too many`}. Pays about ${coins(g.bulkPrice(s, k, q.goods[k]?.q))} each now`));
      r.append(icon(`icon_${k}`, 44), t, choice(`Surplus of ${small(k)}`, [['', 'Keep it'], ...keeps], now ?? '', set(k))); out.push(r);
    }
  }
}
const placeName = (id) => g.NEIGHBOURS[id].name.toLowerCase(), daysText = (n) => (n === 1 ? '1 day' : `${Math.round(n * 2) / 2} days`);
/** Where the trader is, in one sentence. */
function tripNow(p) {
  const { to, leg, dealt, stops = [to] } = p.haul, next = stops.slice(stops.indexOf(to) + 1);
  if (!p.trek) return leg === 'out' ? `${p.name} sets off for the ${listed(stops.map(placeName))}.` : `${p.name} is back and brings the cart to the merchant house.`;
  return `${p.name} is ${dealt ? 'on the way back from' : 'on the way to'} the ${placeName(to)}${next.length && !dealt ? `, then the ${listed(next.map(placeName))}` : ''}. Home again in about ${hoursText(Math.max(1, p.trek.back - s.hour))}.`;
}
/** What came out of the last trip. */
function report(o) {
  const list = (what) => what.map(([k, n, c]) => `${n} ${small(k)} for ${c}`).join(', '), out = [];
  if (o.got.length) out.push(`Bought last time: ${list(o.got)} coins.`);
  if (o.sold.length) out.push(`Sold last time: ${list(o.sold)} coins.`);
  if (o.extra?.length) out.push(`Surplus sold last time: ${list(o.extra)} coins.`);
  if (o.missed.length) out.push(`Not brought: ${o.missed.map(([k, n, why]) => `${n} ${small(k)}, ${why}`).join('; ')}.`);
  return out;
}
/** Lists for the trader: what to buy in another village, and what to sell there. */
function neighboursPage(out, s, again) {
  const b = g.postOf(s), gone = b ? g.roads(s, b) : [], pick = el('div', '', { className: 'tabs' });
  if (!g.NEIGHBOURS[book.at] && !(b && ['trips', 'surplus'].includes(book.at))) book.at = b && g.tripsOf(b).length ? 'trips' : 'salt';
  if (b) { const t = el('button', 'Trips', { onclick: again(() => { book.at = 'trips'; }) }); t.setAttribute('aria-pressed', book.at === 'trips'); pick.append(t); }
  for (const [k, q] of Object.entries(g.NEIGHBOURS)) { const t = el('button', q.name, { onclick: again(() => { book.at = k; }) }); t.setAttribute('aria-pressed', k === book.at); pick.append(t); }
  if (b) { const t = el('button', 'Surplus', { onclick: again(() => { book.at = 'surplus'; }) }); t.setAttribute('aria-pressed', book.at === 'surplus'); pick.append(t); }
  if (book.at === 'trips') { out.push(pick); return tripsPage(out, s, b, gone, again); }
  if (book.at === 'surplus') { out.push(pick, el('p', 'Traders fill what room is left on their carts with surplus. The goods on your lists always come first.')); return surplusList(out, s, again); }
  const id = book.at, o = g.NEIGHBOURS[id], m = g.marketOf(s, id);
  out.push(pick, el('p', `${o.text} ${o.days === 0.5 ? 'Half a day' : o.days === 1 ? 'A day' : `${o.days} days`} each way. ${m.trust ? `Trust: ${m.trust < 25 ? 'just beginning' : m.trust < 60 ? 'growing' : m.trust < 90 ? 'good' : 'full'}. Every trade makes their goods a little cheaper.` : 'They don\'t know you yet. Every trade makes their goods a little cheaper.'}`));
  if (!b) { const site = s.buildings.find((q) => q.type === 'tradepost'); out.push(el('p', site ? 'The builders are still at work on the merchant house.' : 'Build a merchant house to send a trader there.')); if (!site) out.push(el('button', 'Build one', { onclick: () => choose('tradepost', 'homes') })); }
  const plan = b && g.planOf(b, id), used = (list) => Object.values(list).reduce((n, q) => n + (q.n ?? q), 0);
  if (b) {
    if (!vil.workersOf(s, b).length) { const hire = vil.canHire(s, b); out.push(el('p', 'Nobody works at the merchant house yet.', { className: 'bad' })); if (hire.ok) out.push(hireButton(b, () => { pages(); panels(); })); if (!hire.ok) out.push(el('p', `${hire.why}.`)); }
    for (const p of gone) out.push(el('p', tripNow(p)));
  }
  /** A number with a button on each side. */
  const turn = (label, text, less, more) => { const t = el('div', '', { className: 'set' }); t.append(el('button', '−', { ariaLabel: `Less: ${label}`, disabled: !less, onclick: again(less ?? (() => {})) }), el('span', text), el('button', '+', { ariaLabel: `More: ${label}`, disabled: !more, onclick: again(more ?? (() => {})) })); return t; };
  const line = (k, text, ...sets) => { const r = el('div', '', { className: 'row price' }), t = el('div'), side = el('div'); t.append(el('strong', g.GOODS[k].name), ...text.map((q) => el('p', q))); side.append(...sets); r.append(icon(`icon_${k}`, 44), t, side); out.push(r); };
  const room = b ? g.cartRoom(s, b) : 0, by = room > 300 ? 50 : room > 100 ? 20 : room > 60 ? 10 : 5;
  out.push(el('h3', 'Buy there'));
  if (b) out.push(el('p', `${used(plan.buy)} of ${room} on the cart. Set how many to bring, and the highest price for one.`));
  for (const k of Object.keys(o.sells)) {
    const now = g.askedAt(s, id, k), q = plan?.buy[k], n = q?.n ?? 0;
    line(k, [USES[k], `${coins(now)} each today, ${g.stockAt(s, id, k)} in stock. You have ${Math.floor(s.goods[k].n)}`], ...(b ? [turn(`${small(k)} to buy`, n, n && (() => g.setBuy(s, b, id, k, n - by)), used(plan.buy) < room && (() => g.setBuy(s, b, id, k, n + by))), ...(q ? [el('small', 'At most, each'), turn(`highest price for ${small(k)}`, q.most, q.most > 1 && (() => g.setBuy(s, b, id, k, n, q.most - 1)), () => g.setBuy(s, b, id, k, n, q.most + 1))] : [])] : []));
  }
  out.push(el('h3', 'Sell there'));
  if (b) out.push(el('p', `${used(plan.sell)} of ${room} on the cart. Carriers of the barn bring the goods to the post. What the families need stays.`));
  for (const k of o.wants) {
    const n = plan?.sell[k] ?? 0, has = Math.floor(s.goods[k].n);
    if (!has && !s.made[k] && !n && !(g.CROPS[k] && g.open(s, k))) continue;
    line(k, [`They pay ${coins(g.paidAt(s, id, k, s.goods[k].q))} each today and take ${g.needAt(s, id, k)}. You have ${has}`], ...(b ? [turn(`${small(k)} to sell`, n, n && (() => g.setSell(s, b, id, k, n - by)), used(plan.sell) < room && (() => g.setSell(s, b, id, k, n + by)))] : []));
  }
  if (!b) return;
  const ready = g.listed(b, id), trips = g.tripsOf(b).filter((t) => t.stops.includes(id)), foot = el('div', '', { className: 'tabs foot' });
  foot.append(...(trips.some((t) => t.when === 'always') ? [] : [el('button', 'Go there again and again', { disabled: !ready, onclick: again(() => { const t = trips.find((q) => q.stops.length === 1) ?? g.addTrip(s, b, [id]); t.when = 'always'; say('Traders go there by themselves now, whenever there is something to trade.'); }) })]), el('button', 'Send a trader once', { disabled: !ready, onclick: again(() => { const t = g.tripsOf(b).find((q) => q.stops.length === 1 && q.stops[0] === id) ?? g.addTrip(s, b, [id]); t.go = true; say(gone.length >= vil.workersOf(s, b).length ? 'The next trader who is back goes there.' : 'The trader gets ready.'); }) }), el('button', trips.length ? 'See the trips' : 'Plan a trip there', { disabled: !ready && !trips.length, onclick: again(() => { if (!trips.length) g.addTrip(s, b, [id], 'always'); book.at = 'trips'; }) }));
  out.push(foot, el('p', trips.length ? `Part of ${count(trips.length, 'trip')}. Under Trips you choose when the trader goes, and which places come one after the other.` : 'Under Trips you choose when the trader goes, and which places come one after the other.'));
  if (b.last?.stops?.includes(id)) out.push(...report(b.last).map((t) => el('p', t)));
}
const SETS = { always: 'By itself, again and again', need: 'When something is needed', 1: 'Every day', 2: 'Every 2 days', 3: 'Every 3 days', 6: 'Once a season', hand: 'Only when I send it' };
/** The trader's trips: which places one after the other, and when. */
function tripsPage(out, s, b, gone, again) {
  const trips = g.tripsOf(b), next = g.nextTrip(s, b), ids = Object.keys(g.NEIGHBOURS);
  out.push(el('p', `Each trip can go to several places, one after the other. ${count(vil.workersOf(s, b).length, 'trader')} of ${vil.placesOf(s, b)}, and each cart holds ${g.cartRoom(s, b)} goods. What to buy and sell is on the list of each place.${vil.placesOf(s, b) < 4 ? ' A better merchant house has room for more traders.' : ''}`));
  if (vil.workersOf(s, b).length && vil.workersOf(s, b).length < vil.placesOf(s, b) && vil.canHire(s, b).ok) out.push(hireButton(b, () => { pages(); panels(); }));
  if (!vil.workersOf(s, b).length) { const hire = vil.canHire(s, b); out.push(el('p', 'Nobody works at the merchant house yet.', { className: 'bad' })); if (hire.ok) out.push(hireButton(b, () => { pages(); panels(); })); }
  for (const p of gone) out.push(el('p', tripNow(p)));
  trips.forEach((t, i) => {
    const box = el('div', '', { className: 'trip' }), head = el('div', '', { className: 'bar' }), stops = el('div', '', { className: 'stops' }), busy = gone.some((p) => p.haul.trip === t.id), todo = g.going(s, b, t), free = gone.length < vil.workersOf(s, b).length;
    head.append(el('strong', `${i + 1}. ${t.stops.map((id) => g.NEIGHBOURS[id].name).join(', then ')}`), cross(again(() => g.dropTrip(b, t)))); head.lastChild.setAttribute('aria-label', 'Remove this trip');
    for (let n = 0; n < Math.min(ids.length, t.stops.length + 1); n++) stops.append(choice(`Stop ${n + 1}`, [...(n || t.stops.length > 1 ? [['', n < t.stops.length ? 'Leave it out' : 'Add a stop']] : []), ...ids.map((id) => [id, g.NEIGHBOURS[id].name])], t.stops[n] ?? '', (id) => again(() => g.setStop(t, n, id))()));
    const when = el('label', 'Goes '); when.append(choice('When this trip starts', g.SETS.map((k) => [k, SETS[k]]), t.when, (k) => again(() => { t.when = k; })()));
    const says = !todo.length ? 'Nothing to do there yet. Write a list for one of these places, or choose surplus to sell.' : t.go ? (free ? 'The trader gets ready.' : 'Comes next, as soon as a trader is back.') : busy ? `Under way now.${t.when === 'always' ? ' It starts again by itself.' : ''}` : t.when === 'hand' ? 'Waits until you send it.' : t.when > 0 ? (g.tripIn(s, t) ? `Goes again in ${hoursText(g.tripIn(s, t))}.` : 'Due now.') : t === next ? (t.when === 'always' ? 'There is something to trade, so this one comes next.' : 'Something is needed, so this one comes next.') : t.when === 'always' ? 'Nothing to trade right now. It starts by itself as soon as there is.' : 'Nothing is needed right now.', skip = t.stops.filter((id) => !todo.includes(id));
    const list = (what, get) => todo.flatMap((id) => Object.entries(b.plans?.[id]?.[what] ?? {}).map(([k, o]) => `${get(o)} ${small(k)}`)).join(', '), buys = list('buy', (o) => o.n), sells = list('sell', (o) => o);
    const acts = el('div', '', { className: 'tabs' }); if (t.when === 'hand') acts.append(el('button', 'Repeat by itself', { onclick: again(() => { t.when = 'always'; }) })); acts.append(el('button', t.go ? 'Call it off' : busy ? 'Send it again' : 'Send it now', { disabled: !todo.length, onclick: again(() => { if (t.go) delete t.go; else t.go = true; }) }), ...t.stops.map((id) => el('button', `List: ${placeName(id)}`, { onclick: again(() => { book.at = id; }) })), ...(i ? [el('button', 'Move up', { onclick: again(() => g.tripUp(b, t)) })] : []));
    box.append(head, stops, when, el('p', `${daysText(g.daysOf(todo.length ? todo : t.stops))} there and back. ${says}${todo.length && skip.length ? ` No list for the ${listed(skip.map(placeName))}, so the trader leaves it out.` : ''}`), ...(sells ? [el('p', `Sells: ${sells}.`)] : []), ...(buys ? [el('p', `Buys: ${buys}.`)] : []), acts);
    const load = todo.reduce((n, id) => n + Object.values(b.plans?.[id]?.sell ?? {}).reduce((m, o) => m + o, 0), 0); if (load > g.cartRoom(s, b)) box.append(el('p', `${load} goods to sell are too many for one trip. The first places come first.`, { className: 'bad' }));
    out.push(box);
  });
  out.push(el('button', 'Add a trip', { className: 'hire', onclick: again(() => g.addTrip(s, b, [ids.find((id) => g.listed(b, id) && !trips.some((t) => t.stops.includes(id))) ?? ids[0]], 'always')) }));
  out.push(el('p', '"By itself, again and again": traders go as long as something to buy is missing, the place still wants your goods, or there is surplus to sell. "When something is needed": the trader goes when half of a good on the lists is used up, or when everything to sell is there. Trips you send by hand come first, and bring everything on the lists.'));
  if (b.last) out.push(el('h3', `Last trip${b.last.stops ? `: ${b.last.stops.map((id) => g.NEIGHBOURS[id].name).join(', ')}` : ''}`), ...report(b.last).map((t) => el('p', t)));
}
const USES = { salt: 'For pickles, and for homes', glass: 'For jars, manors and the greenhouse', tea: 'For homes, and for guests at the inn', nutcake: 'For homes and the farm shop', lemon: 'For homes, and for lemonade from the fruit press', spice: 'For homes, and for finer stew, soup and cake' };
/** Moves the camera to a building and opens its card. */
/** Closes the panels and moves to the festival. */
function toParty() { choose(null, null); book = null; glide = [s.party.x + g.PLACE.w / 2, s.party.y + g.PLACE.h / 2]; holding = false; card(); pages(); }
function look(b) { choose(null, null); book = null; camera.x = b.x + 2; camera.y = b.y + 1; v.keep(); picked = { kind: 'building', ref: b.id }; openShop(); holding = false; card(); pages(); }
// On a phone the first steps show one line until they are tapped.
let folded = innerWidth < 860;
// Closed with the cross: the step comes back once it is done and the next one begins.
let away = null;
// The task the small window showed last, to tell once it is done.
let task = null;
function goals() {
  const home = g.capital(s), box = $('#goal'), o = s.quiet || lead || s.hide?.tasks ? null : goalNow(home), show = typeof o?.show === 'function' ? o.show(s) : o?.show;
  // The message fills all panels again and comes back here, so the next task has to be noted first.
  const before = task; task = o;
  if (before && o !== before && !lead && isDone(home, before)) { say(`Task done: ${before.text}`); sound.play('done'); }
  box.hidden = !o || !!picked || !!book || away === o.id;
  for (const b of document.querySelectorAll('.hint')) b.classList.remove('hint');
  if (!o || away === o.id) return;
  const title = el('strong', o.text, { onclick: () => { folded = !folded; goals(); } }); if (o.count) title.append(el('span', o.count(s)));
  const head = el('div', '', { className: 'bar' }); head.append(title, cross(() => { away = o.id; holding = false; goals(); }));
  if (folded) return fill(box, [head]);
  const foot = el('div', '', { className: 'pair' });
  foot.append(el('button', 'Do it later', { onclick: () => { putOff(home, o); task = null; holding = false; goals(); save(); } }), el('button', 'All tasks', { onclick: () => { choose(null, null); picked = null; book = { page: 'overview', tab: 'Tasks' }; holding = false; card(); pages(); goals(); } }));
  fill(box, [head, el('p', o.why), foot]);
  if (tool || !show) return;
  const at = groupOf(show), tab = tabOf(show);
  (at && group === at.id ? $(`#items [data-id=${show}]`) ?? $(`#items [data-tab="${tab}"]`) : group ? null : $(`#b-${show}`) ?? $(`#groups [data-id=${at?.id ?? show}]`))?.classList.add('hint');
}
const tabOf = (id) => Object.entries(groupOf(id)?.tabs ?? {}).find(([, items]) => items.includes(id))?.[0];
/** The button in the bar that leads to a tool. */
const homeOf = (id) => (id === 'plot' ? 'plot' : groupOf(id)?.id);

// ---------- the guided start ----------
let sure = false, glide = null, reframe = false;
/** A part of the screen that the open card points at, after the guide. */
let due = null;
/** Goes on to the next step when one is done, and hands the village over after the last. */
function guide() {
  const was = lead; lead = guideNow(s);
  if (was?.id !== lead?.id) {
    sure = false;
    for (const b of document.querySelectorAll('#side button')) if (!['menu', 'in', 'out'].includes(b.dataset.do)) b.disabled = !!lead && b.dataset.do !== lead.see;
    if (lead?.tool) tabs[homeOf(lead.tool)] = tabOf(lead.tool);
    if (book) { book = null; pages(); }
    choose(null, null);
    reframe = !!lead;
    if (was && !lead && !s.hide?.news) return theirs();
  }
  const box = $('#guide'), topic = lead ? null : tool ? (g.CROPS[tool] ? 'sow' : topicOf(tool)) : picked?.kind === 'building' && s.buildings.find((b) => b.id === picked.ref)?.up ? 'up' : null, tip = topic && !s.hide?.guides && !s.taught?.[topic] ? EXPLAIN[topic] : null;
  due = lead || s.hide?.guides || tool || group || picked || book ? null : pageDue(s);
  box.hidden = (!lead && !tip && !due) || !!book || (innerWidth < 860 && !!picked);
  // While the guide leads, its card keeps to the corner, or next to the card of a building.
  box.className = `panel${lead && !lead.start ? (picked ? ' beside' : ' corner') + (lead.say ? ' low' : '') : ''}`;
  if (box.hidden) return;
  const head = el('div', '', { className: 'bar' }), foot = el('div', '', { className: 'pair' }), button = (text, run, className = '') => foot.append(el('button', text, { className, onclick: () => { holding = false; run(); panels(); save(); } }));
  const page = PAGES[due];
  head.append(el('strong', lead ? (sure ? 'Skip the guide?' : lead.title(s)) : tip ? tip[0] : page.title));
  if (lead && !lead.start && !sure) head.append(el('span', `${lead.n} of ${lead.of}`));
  if (tip) button('Got it', () => { (s.taught ??= {})[topic] = true; });
  else if (!lead) { const key = due; if (page.text && key !== 'bar') { button('Show me', () => $(page.at).click(), 'go'); button('Not now', () => seenIt(s, key)); } else button('Got it', () => seenIt(s, key)); }
  else if (sure) { button('Yes, skip it', () => { if (sure === 'menu') (s.hide ??= {}).guides = true; endGuide(s, true); lead = null; for (const b of document.querySelectorAll('#side button')) b.disabled = false; choose(null, null); }); button('No, go on', () => { sure = false; }); }
  else { if (lead.start) button('Show me', () => { s.guide.on = true; }, 'go'); const key = lead.look ?? lead.say; if (key) button('Next', () => seenIt(s, key), 'go'); button('Skip the guide', () => { sure = true; }); }
  fill(box, [head, el('p', tip ? tip[1] : !lead ? page.call ?? page.text : sure ? 'Then everything is open at once, and buildings take their normal time. Keep some coins for a barn, a second hut and the farm shop.' : lead.text(s)), foot]);
  if (reframe && lead) { reframe = false; if (!lead.start) framing(); }
}
/** Moves the village into the part of the screen that no panel covers, with everything the open step is about. */
function framing() {
  const at = (q) => $(q).getBoundingClientRect(), phone = innerWidth < 860, card = at('#guide');
  // Room for the line about the thing in hand, which opens above the bar.
  const left = phone ? 0 : card.right + 8, right = at('#side').left - 8, top = phone && !lead.say ? card.bottom : at('#stock').bottom, bottom = phone && lead.say ? card.top - 6 : at('#groups').top - (lead.tool ? (phone ? 150 : 135) : phone ? 60 : 10), wide = right - left, high = bottom - top;
  const ring = [lead.ring?.(s)].flat().at(-1), whole = lead.say ? Math.floor(Math.min(wide, high) / (2 * ring.r + 0.5)) : Infinity;
  // A step about a circle shows all of it, on a phone from further away than the buttons go.
  const zoom = whole < 24 ? Math.max(12, whole) : ZOOMS.findLast((k) => k <= whole && SIGHT.w * k <= wide && SIGHT.h * k <= high) ?? (phone || whole < 32 ? 24 : 32);
  const w = wide / zoom, h = high / zoom, inside = (from, size, a, b) => (b - a > size ? (a + b) / 2 - size / 2 : Math.min(a, Math.max(from, b - size)));
  let x = SIGHT.x + SIGHT.w / 2 - w / 2, y = SIGHT.y + SIGHT.h / 2 - h / 2;
  const box = lead.box?.(s), spot = lead.spot?.(s), d = spot && (g.BUILDINGS[lead.tool] ? g.shapeOf(lead.tool) : { w: 1, h: 1 }), b = s.buildings.find((o) => o.type === (lead.id === 'sale' ? 'shop' : lead.hire ?? lead.open));
  const need = [ring && [ring.x - ring.r, ring.y - ring.r, ring.x + ring.r, ring.y + ring.r], box ? [box.x - 1, box.y - 1, box.x + box.w + 1, box.y + box.h + 1] : spot ? [spot[0] - 1, spot[1] - 3, spot[0] + d.w + 1, spot[1] + d.h + 1] : b && [b.x - 1, b.y - 3, b.x + 7, b.y + 4]];
  for (const n of need) if (n) { x = inside(x, w, n[0], n[2]); y = inside(y, h, n[1], n[3]); }
  camera.want = zoom;
  glide = [x + (innerWidth / 2 - left) / zoom, y + (innerHeight / 2 - top) / zoom];
}
addEventListener('resize', () => { reframe = !!lead; });
/** The place on the map that the open step is about. */
function spotOf() {
  const at = lead.spot?.(s), box = lead.box?.(s), b = s.buildings.find((o) => o.type === (lead.id === 'sale' ? 'shop' : lead.hire ?? lead.open)), d = at && (g.BUILDINGS[lead.tool] ?? { w: 1, h: 1 });
  return at ? [at[0] + d.w / 2, at[1] + d.h / 2] : box ? [box.x + box.w / 2, box.y + box.h / 2] : b ? [b.x + g.BUILDINGS[b.type].w / 2, b.y + 1] : [28, 24.6];
}
/** A button in the open card or page. On a small screen it can lie further down, so it is scrolled into view once. */
function button(what) {
  const q = ['#card', '#book'].find((o) => !$(o).hidden && $(`${o} ${what}:not(:disabled)`)), n = q && $(`${q} ${what}:not(:disabled)`);
  if (n && !n.sought) { n.sought = true; if (n.getBoundingClientRect().bottom > $(q).getBoundingClientRect().bottom - 8) $(q).scrollTop += n.getBoundingClientRect().bottom - $(q).getBoundingClientRect().bottom + 24; }
  return n;
}
/** What the arrow points at: a button, or a place on the map. */
function aim() {
  if ((!lead && !due) || lead?.start || drag || document.querySelector('dialog[open]') || !$('#menu').hidden) return null;
  if (!lead) return $(PAGES[due].at);
  if (lead.say) return null;
  if (lead.open) return $('#card').hidden ? spotOf() : $('#card .lesson button') || spotOf();
  if (lead.look) return $(PAGES[lead.look].at);
  if (lead.see) return book ? $('#book .lesson button') : $(PAGES[lead.see].at);
  if (lead.waits?.(s)) return speed ? null : $('[data-speed="1"]');
  if (lead.hire) return button('.hire') || spotOf();
  // Sowing a whole plot takes no tool, but whoever picks the seeds from the bar may drag as well.
  if (lead.whole && !group) return button(WHOLE) || spotOf();
  if (tool !== lead.tool) return (group === homeOf(lead.tool) && $(`#items [data-id=${lead.tool}]`)) || $(`#groups [data-id=${homeOf(lead.tool)}]`);
  const box = lead.box?.(s), t = Math.min(1, (performance.now() / 1800 % 1) * 1.3);
  return box ? [box.x + 0.5 + (box.w - 1) * t, box.y + 0.5 + (box.h - 1) * t] : spotOf();
}
/** The yellow arrow of the upgrades, here as a pointer. It hangs above its target, or below when that is at the top. */
function arrow() {
  const n = $('#arrow'), at = aim(); n.hidden = !at; if (!at) return;
  let x, top, low;
  if (at instanceof Element) { const r = at.getBoundingClientRect(); x = r.left + r.width / 2; top = r.top; low = r.bottom; } else { [x, top] = v.toScreen(...at); low = top; }
  const size = 46, below = top < size + 20, bob = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.abs(Math.sin(performance.now() / 260)) * 9;
  // The buttons on the right stand close together, so there it points from the left.
  if (at instanceof Element && at.closest('#side')) { n.style.transform = `translate(${at.getBoundingClientRect().left - size - 4 - bob}px, ${(top + low - size) / 2}px) rotate(90deg)`; return; }
  // Inside a card it points from the right, or it would lie on the text above the button.
  if (at instanceof Element && at.closest('#card .lesson')) { n.style.transform = `translate(${at.getBoundingClientRect().right + 4 + bob}px, ${(top + low - size) / 2}px) rotate(270deg)`; return; }
  x = Math.max(size / 2 + 4, Math.min(innerWidth - size / 2 - 4, x));
  const y = below ? Math.max(4, low + 4 + bob) : Math.min(innerHeight - size - 4, top - size - 4 - bob);
  n.style.transform = `translate(${x - size / 2}px, ${y}px) rotate(${below ? 0 : 180}deg)`;
}
/** The guide is over: the first customer has paid, and the field is sown again. */
function theirs() {
  const box = $('#grown'), was = speed, list = el('ul');
  box.querySelector('h2').textContent = 'The village is yours';
  list.append(...['You sow, farmers water and harvest. Click a bare plot to sow all of it at once.', 'Carriers bring the harvest to the barn, the shop and the workshops.', 'A new hut in the circle of a well brings two more people. Both can work anywhere.', 'Every new workplace, like a mill or a second farm, needs at least one worker. Click the building and choose Hire someone.'].map((t) => el('li', t)));
  box.querySelector('div').replaceChildren(el('p', `Your first customer has paid, so ${s.title} earns its own coins now. Remember:`), list, el('p', 'From here on you decide. A small card always has a next task for you, and To do shows what needs a look. The other buttons on the right are shown to you once they matter. Time runs at its normal pace now, 2× and 4× make it faster.'));
  pace(0); sound.play('feast'); save();
  box.onclose = () => { pace(was || 1); choose(null, null); };
  box.showModal();
}

// ---------- panels ----------
const LAYERS = { soil: 'soil', water: 'water', mood: 'moods', charm: 'surroundings' };
const stock = [['icon_coin', () => Math.floor(s.coins), 'Coins'], ['icon_wood', () => Math.floor(s.wood), 'Wood'], ['icon_planks', () => Math.floor(s.planks), 'Planks'], ['icon_bricks', () => (s.stage > 2 || s.bricks ? Math.floor(s.bricks) : null), 'Bricks'], ['barn', () => `${Math.round(g.stored(s))}/${g.room(s)}`, 'Goods in the barn'], ['icon_people', () => `${g.unhired(s).length}/${s.people.filter((p) => !g.hired(p)).length}`, 'People without work, of all who live here', 'overview'], ['eq_plot', () => (s.plots.length ? s.plots.reduce((n, p) => n + p.cells.filter((c) => !c.crop && !c.plan).length, 0) : null), 'Bare tiles', 'overview'], ['icon_home', () => { const next = g.nextStage(s); return next && !next.manors ? `${next.n}/${next.homes}` : g.livedIn(s); }, 'Homes, and how many the next stage takes'], ['eq_cap', () => `${g.busy(s)}/${g.builders(s).length}`, 'Builders at work']].map(([art, value, title, page]) => {
  const span = el('span', '', { title }), n = el('b'); if (page) span.dataset.page = page; span.append(icon(art, 24), n); $('#stock').append(span); return () => { const now = value(), t = String(now); span.hidden = now === null; if (n.textContent !== t) n.textContent = t; };
});
let had = '', said = '', until = 0, tipAt = null;
// A tip closed with the cross stays away for a day, also when only its numbers change.
let hushed = '', quietTill = 0;
const plain = (text) => text.replace(/\d+/g, '');
$('#tip .x').onclick = () => { hushed = plain($('#tip span').textContent); quietTill = s.hour + g.DAY; until = 0; panels(); };
$('#tip span').onclick = () => { const b = s.buildings.find((o) => o.id === tipAt); if (b) look(b); };
/** What the menu can switch off. Answers to a click always show, and so do questions that wait for you. */
const MESSAGES = { tasks: 'Next task', notices: 'Notices', guides: 'Explanations', news: 'News' };
/** Something the village tells without being asked. */
const tell = (text) => { if (!s.hide?.notices) say(text); };
function say(text) { if (!text) return; said = text; until = performance.now() + 4000; panels(); }
const put = (q, text) => { const n = $(q); if (n.textContent !== text) n.textContent = text; };
/** quick: an open page keeps its numbers for now. Building one anew takes long, so it happens once a second. */
function panels(quick = false) {
  guide();
  put('#season', g.seasonOf(s).name);
  $('#place').hidden = s.villages.length < 2; $('#place [data-go="-1"]').hidden = s.villages.length < 3; put('#place span', s.title);
  $('#b-valley').hidden = s.stage < 3;
  put('#clock', `Day ${g.dayOf(s)} of ${g.SEASON_DAYS}`);
  $('#part').style.width = `${Math.round(g.clock(s) / 24 * 100)}%`;
  for (const f of stock) f();
  let now = performance.now() < until ? { text: said } : lead || s.hide?.notices ? null : g.advice(s);
  if (now && now.text !== said && plain(now.text) === hushed && s.hour < quietTill) now = null;
  $('#tip').hidden = !now;
  tipAt = now?.at ?? null;
  if (now) put('#tip span', now.text);
  goals();
  $('#look').setAttribute('aria-pressed', !!s.evening);
  for (const k of ['sound', 'music']) { put(`#${k}`, `${cap(k)}: ${sound.on[k] ? 'on' : 'off'}`); $(`#${k}`).setAttribute('aria-pressed', sound.on[k]); }
  for (const [k, name] of Object.entries(MESSAGES)) { const b = $(`#menu [data-hide=${k}]`), on = !s.hide?.[k]; put(`#menu [data-hide=${k}] span`, `${name}: ${on ? 'on' : 'off'}`); b.setAttribute('aria-pressed', on); }
  put('#layer', layer ? `Layer: ${LAYERS[layer]}` : 'Layers'); $('#layer').setAttribute('aria-pressed', !!layer);
  // Coins and wood change while the list is open.
  const have = [s.coins, s.wood, s.planks, s.bricks, s.goods.glass.n, g.homes(s).length, s.stage, group, tool].map((n) => (typeof n === 'number' ? Math.floor(n) : n)).join();
  if (have !== had && !$('#items').hidden) { had = have; refill(); goals(); }
  if (picked) card();
  if (book && !quick) pages();
}
function float(x, y, text, kind) {
  const [sx, sy] = v.toScreen(x + 0.5, y);
  if (sx < 0 || sy < 0 || sx > innerWidth || sy > innerHeight) return false;
  const n = el('span', text);
  const art = kind ? `icon_${kind}` : null;
  if (art) n.append(icon(art, 20));
  n.style.left = `${sx}px`; n.style.top = `${sy}px`;
  $('#floats').append(n);
  setTimeout(() => n.remove(), 2400);
  return true;
}
const home = () => { if (s.guide) camera.tile = camera.want = 32; camera.x = 28; camera.y = 24.6; };
function pace(n) { speed = n; for (const b of document.querySelectorAll('[data-speed]')) b.setAttribute('aria-pressed', +b.dataset.speed === n); }
$('#speed').onclick = (e) => { if (e.target.dataset.speed) pace(+e.target.dataset.speed); };
$('#side').onclick = (e) => {
  const what = e.target.closest('button')?.dataset.do;
  if (['shop', 'stock', 'seeds', 'wildlife', 'village', 'overview', 'valley'].includes(what)) { const open = book?.page === what; choose(null, null); book = open ? null : { page: what }; pages(); }
  if (what === 'in') zoom(1); if (what === 'out') zoom(-1);
  if (what === 'menu') { const m = $('#menu'); m.hidden = !m.hidden; $('#b-menu').setAttribute('aria-pressed', !m.hidden); return; }
  if (what) shut();
};
/** Closes the menu. */
const shut = () => { $('#menu').hidden = true; $('#b-menu').setAttribute('aria-pressed', false); };
$('#menu').onclick = (e) => {
  const kind = e.target.closest('button')?.dataset.hide;
  // During the guided start the explanations are the guide, so this asks whether to skip it.
  if (kind === 'guides' && lead) { shut(); choose(null, null); book = null; holding = false; sure = 'menu'; pages(); panels(); return; }
  if (kind) { (s.hide ??= {})[kind] = !s.hide?.[kind]; if (!s.hide.tasks) away = null; if (kind === 'notices') until = 0; panels(); save(); return; }
  const what = e.target.closest('button')?.dataset.do;
  if (what === 'home') { home(); shut(); }
  if (what === 'in') zoom(1); if (what === 'out') zoom(-1);
  if (what === 'look') { s.evening = !s.evening; panels(); }
  if (what === 'layer') { const list = [null, ...Object.keys(LAYERS)]; layer = list[(list.indexOf(layer) + 1) % list.length]; panels(); }
  if (what === 'sound' || what === 'music') { sound.toggle(what); panels(); }
  if (what === 'keep') { shut(); keep(); }
  if (what === 'new') { shut(); $('#ask').showModal(); }
};
addEventListener('pointerdown', (e) => { sound.wake(); if (!$('#menu').hidden && !e.target.closest('#menu, #b-menu')) shut(); });
addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) sound.play('click'); });
$('#ask').addEventListener('close', () => { if ($('#ask').returnValue === 'yes') { s = g.newGame(true); lead = null; layer = null; choose(null, null); home(); save(); panels(); } $('#ask').returnValue = ''; });

// ---------- windows ----------
/** Lets a window be dragged by its top. It stays where it was put until the page is closed. */
function movable(q, handle) {
  const box = $(q); let from = null, moved = false;
  const place = (x, y) => { const { width } = box.getBoundingClientRect(); Object.assign(box.style, { position: 'fixed', margin: 0, transform: 'none', right: 'auto', bottom: 'auto', left: `${Math.max(4, Math.min(innerWidth - width - 4, x))}px`, top: `${Math.max(4, Math.min(innerHeight - 44, y))}px` }); };
  box.addEventListener('pointerdown', (e) => { moved = false; if (e.button || !e.target.closest(handle) || e.target.closest('button, select, input, textarea')) return; const at = box.getBoundingClientRect(); from = [e.clientX - at.left, e.clientY - at.top, e.clientX, e.clientY]; });
  addEventListener('pointermove', (e) => { if (!from || (!moved && Math.hypot(e.clientX - from[2], e.clientY - from[3]) < 5)) return; moved = true; place(e.clientX - from[0], e.clientY - from[1]); });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { from = null; });
  // Letting go of a window is no click on what lies under the pointer.
  box.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); moved = false; } }, true);
  // Another screen size: back to the usual place, so the cross is always in sight.
  addEventListener('resize', () => { for (const k of ['position', 'margin', 'transform', 'right', 'bottom', 'left', 'top']) box.style[k] = ''; });
}
for (const [q, handle] of [['#card', '.bar'], ['#book', '.top'], ['#goal', '.bar'], ['#guide', '.bar'], ['#items', '.top, .now'], ['#tip', 'span'], ['#menu', '.bar'], ...['#ask', '#keep', '#grown', '#event'].map((o) => [o, 'h2'])]) movable(q, handle);
for (const q of ['#ask', '#grown']) $(q).prepend(cross(() => $(q).close()));
$('#menu .bar').append(cross(() => shut()));

// ---------- saving ----------
/** Downloads the whole game as a file. */
function makeFile() {
  s.copied = Date.now();
  const [date, time] = new Date(s.copied - new Date().getTimezoneOffset() * 60000).toISOString().split('T'), href = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' }));
  el('a', '', { href, download: `farm-village-${date}-${time.slice(0, 5).replace(':', '')}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
  save();
}
/** Game file and save code. use: a game that was read and waits for a yes. */
function keep(use = null) {
  const box = $('#keep'), row = (...list) => { const o = el('div', '', { className: 'row' }); o.append(...list); return o; }, close = () => box.close();
  if (!box.open) { const was = speed; pace(0); box.onclose = () => pace(was); box.showModal(); }
  if (use) {
    const homes = g.all(use, g.livedIn);
    return box.replaceChildren(el('h2', 'Carry on with this village'), el('p', `${g.STAGES[use.stage].name}, ${g.seasonOf(use).name.toLowerCase()} day ${g.dayOf(use)}, ${count(homes, 'home')}, ${Math.floor(use.coins)} coins.`), el('p', 'This replaces the village you have here. Are you sure?'),
      row(el('button', 'Yes, use it', { onclick: () => { s = use; lead = null; for (const b of document.querySelectorAll('#side button')) b.disabled = false; layer = null; g.touch(); close(); choose(null, null); home(); save(); panels(); } }), el('button', 'Cancel', { onclick: () => keep() })));
  }
  const last = () => (s.copied ? `Last game file: ${new Date(s.copied).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'No game file made yet.');
  const note = el('p', last()); note.setAttribute('role', 'status');
  const tell = (text, bad) => { note.textContent = text; note.className = bad ? 'bad' : ''; };
  const read = (text) => { const game = g.fromCode(text); if (game) keep(game); else tell('That doesn\'t look like a saved village. Nothing was changed.', true); };
  // Without a list of allowed kinds: some phones would grey out the file.
  const pickFile = el('input', '', { type: 'file', hidden: true, onchange: () => pickFile.files[0]?.text().then(read, () => read('')) });
  const code = el('textarea', '', { value: g.toCode(s), spellcheck: false, ariaLabel: 'Save code' });
  box.replaceChildren(cross(close), el('h2', 'Save your village'), el('p', off ? 'This browser isn\'t keeping your village. It will be gone when you close the page, so download a game file before you leave.' : 'Your village saves itself in this browser. Browsers can clear that, so keep a game file as well. It works in any browser and on any computer.', { className: off ? 'bad' : '' }),
    row(el('button', 'Download game file', { onclick: () => { makeFile(); tell(last()); } }), el('button', 'Open game file', { onclick: () => pickFile.click() })), pickFile, note,
    el('p', 'In Brave, open Shields in the address bar and check that "Forget me when I close this site" is off. Private windows forget everything too.'),
    el('h3', 'Save code'), el('p', 'The same as a game file, as text to copy. Or paste one here.'), code,
    row(el('button', 'Copy', { onclick: () => { code.value = g.toCode(s); code.select(); navigator.clipboard?.writeText(code.value).then(() => tell('Copied.'), () => {}); } }), el('button', 'Use this code', { onclick: () => read(code.value) }), el('button', 'Close', { onclick: close })),
    ...(troubles.length ? [el('h3', 'Problem report'), el('p', 'Something went wrong on this device. This text says what, with your browser and screen size. Send it along when you report a problem.'), Object.assign(el('textarea', '', { value: reportText(), readOnly: true, ariaLabel: 'Problem report' }), { id: 'report' }), row(el('button', 'Copy the report', { onclick: () => { $('#report').select(); navigator.clipboard?.writeText(reportText()).then(() => tell('Report copied.'), () => {}); } }))] : []));
}

/** The village has reached a new stage. */
function grown(n) {
  const box = $('#grown'), o = g.STAGES[n], list = el('ul');
  if (s.hide?.news) { sound.play('feast'); return tell(`You are a ${o.name.toLowerCase()} now.`); }
  box.querySelector('h2').textContent = `You are a ${o.name.toLowerCase()} now`;
  list.append(...o.opens.map((t) => el('li', t)));
  box.querySelector('div').replaceChildren(el('p', o.manors ? `In ${o.manors} manors nothing is missing. This changes:` : `${o.homes} homes have people in them. This opens up:`), list, el('p', o.asks));
  const was = speed; pace(0); sound.play('feast');
  // Right after another window the time may still stand, and it has to go on.
  box.onclose = () => { pace(was || 1); choose(null, null); };
  box.showModal();
}

/** A large project is finished. After the third one the game looks back, and goes on. */
function finished({ type, last }) {
  if (s.hide?.news) { sound.play('feast'); return tell(`The ${g.BUILDINGS[type].name.toLowerCase()} is finished.`); }
  const box = $('#grown'), was = speed, b = s.villages.flatMap((n) => n.buildings).find((o) => o.type === type), facts = [`${count(g.all(s, g.livedIn), 'home')} with people in them, in ${count(s.villages.length, 'village')}`, `${s.served} customers served`, `${Object.keys(s.learned ?? {}).length} things learned`, `${Object.values(nature(s)).filter((a) => a.n).length} kinds of wild animals`], list = el('ul');
  list.append(...facts.map((t) => el('li', t)));
  box.querySelector('h2').textContent = last ? 'The valley is complete' : `The ${g.BUILDINGS[type].name.toLowerCase()} is finished`;
  box.querySelector('div').replaceChildren(...(last ? [el('p', `With the ${g.BUILDINGS[type].name.toLowerCase()} all three large projects stand. It began with one farm and a bare plot. Now there are:`), list, el('p', 'The valley stays yours. Keep building as long as you like.')] : [el('p', 'People come from every home to look at it.'), el('p', `${g.PROJECTS[type].gives}.`)]));
  if (b) { choose(null, null); book = null; camera.x = b.x + 4; camera.y = b.y + 1; v.keep(); pages(); }
  pace(0); sound.play('feast');
  box.onclose = () => pace(was || 1);
  box.showModal();
}
/** An explorer is back and tells what lies there. */
function found({ land, who }) {
  if (s.hide?.news) return tell(`${who} is back from the trip. ${g.LANDS[land].name} is on the map now, see Valley.`);
  const box = $('#grown'), l = g.LANDS[land], was = speed;
  box.querySelector('h2').textContent = l.name;
  box.querySelector('div').replaceChildren(el('p', `${who} is back. ${l.text}`), el('p', `${l.gives}.`));
  // The first step to building here is a village of its own.
  if (l.site && !s.villages.some((n) => n.place === land)) box.querySelector('div').append(el('p', 'To build here, start a village first. It needs a landing stage at home and goods for the first boat.'), el('button', 'What it takes', { onclick: () => { box.close(); book = { page: 'valley', tab: 'Villages' }; pages(); } }));
  pace(0);
  choose(null, null); book = null; camera.x = l.at[0]; camera.y = l.at[1]; v.keep(); pages();
  box.onclose = () => pace(was || 1);
  box.showModal();
}
/** The village under the middle of the screen is the one all panels and tools work on. */
function here() {
  // Whoever moves on to another village with a building in hand wants to build it there.
  const carries = tool && !lead && (g.BUILDINGS[tool] || g.PATHS[tool] || g.DECOR[tool]);
  if ((tool && !carries) || drag || book) return;
  const place = placeAt(Math.floor(camera.x), Math.floor(camera.y)), close = (n) => Math.min(...n.buildings.map((b) => Math.hypot(b.x - camera.x, b.y - camera.y)));
  // On the lake and the far shore the closest village counts.
  const next = place ? s.villages.find((n) => n.place === place) : s.villages.length > 1 ? s.villages.reduce((a, b) => (close(b) < close(a) ? b : a)) : null;
  if (!next || next === s) return;
  s = next; picked = null; bars(); card(); panels();
}

/** On to the next village, or back. An open page then shows the same for that village. */
function turn(by) {
  const all = s.villages, next = all[(all.findIndex((n) => n.id === s.id) + by + all.length) % all.length], at = next.buildings.find((b) => b.type === 'barn') ?? next.buildings[0];
  if (lead || next.id === s.id) return;
  choose(null, null); s = next; picked = null; if (book?.page === 'shop') delete book.at; if (book) book.sure = null;
  camera.x = at.x + 2; camera.y = at.y + 3; v.keep(); holding = false; bars(); card(); panels(); pages();
}
for (const b of document.querySelectorAll('#place button')) b.onclick = () => turn(+b.dataset.go);

/** Something happens and you decide. Time stands still until then. */
function ask() {
  const box = $('#event'), o = g.EVENTS[s.event], was = speed, buttons = box.querySelector('.choices');
  pace(0);
  box.querySelector('h2').replaceChildren(icon(o.icon, 36), o.title);
  const text = box.querySelector('p'); text.textContent = o.text(s);
  buttons.replaceChildren(...o.choices.map((c, n) => el('button', c.label, { disabled: !!c.can && !c.can(s), onclick: () => {
    text.textContent = g.decide(s, n); save();
    buttons.replaceChildren(el('button', 'Go on', { onclick: () => box.close() }));
  } })));
  // However it is closed, time goes on.
  box.onclose = () => pace(was || 1);
  box.showModal();
}
$('#event').addEventListener('cancel', (e) => e.preventDefault());

// ---------- time ----------
let last = performance.now(), nextPanel = 0, nextPage = 0, nextSave = 0;
/** Drawing the next picture is always asked for first, so that one mistake can never stop the game. */
function frame(now) {
  requestAnimationFrame(frame);
  // Standing still for seconds while the page is open goes into the report as well.
  if (now - last > 2000 && now - last < 60000 && !rested) note(`Stood still for ${((now - last) / 1000).toFixed(1)} s`);
  rested = document.hidden;
  try { oneFrame(now); } catch (e) { trouble(e); }
}
let rested = true;
document.addEventListener('visibilitychange', () => { rested = true; });
// What went wrong on this device, newest last. It stays here until the player copies it.
const TROUBLE = 'farm-village-errors';
let troubles = [];
try { troubles = JSON.parse(localStorage.getItem(TROUBLE)) ?? []; } catch { /* none kept */ }
const told = new Set();
function note(text) {
  troubles = [...troubles, `${new Date().toISOString().slice(0, 16)} day ${Math.floor(s.hour / g.DAY)}: ${text}`].slice(-12);
  try { localStorage.setItem(TROUBLE, JSON.stringify(troubles)); } catch { /* only for this visit */ }
}
/** Keeps a mistake for the report, each one once. */
function trouble(e) {
  const text = `${e?.message ?? e} ${(e?.stack ?? '').split('\n').filter((l) => l.includes('/src/')).slice(0, 4).map((l) => l.trim().replace(/https?:\S*\/src\//, '')).join(' < ')}`;
  if (told.has(text)) return;
  told.add(text); console.error(e); note(text);
  // Without say: it fills the panels at once, and the mistake may sit there.
  if (told.size === 1) { said = 'Something went wrong, but the game goes on. Menu, Save and load has a report you can copy.'; until = performance.now() + 8000; }
}
addEventListener('error', (e) => { if (e.error) trouble(e.error); });
addEventListener('unhandledrejection', (e) => trouble(e.reason));
const reportText = () => [navigator.userAgent, `${innerWidth} x ${innerHeight}, ${devicePixelRatio} pixels, drawing step ${ease.level}`, ...troubles].join('\n');
function oneFrame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  pacing(now - last);
  last = now;
  for (const k of keys) { const [dx, dy] = MOVES[k]; move(dx * dt * 760, dy * dt * 760); }
  if (glide) { if (drag || keys.size) glide = null; else { const [x, y] = glide, k = Math.min(1, dt * 4); camera.x += (x - camera.x) * k; camera.y += (y - camera.y) * k; v.keep(); if (hover && mouse) hover = v.toTile(...hoverAt).map(Math.floor); if (Math.hypot(x - camera.x, y - camera.y) < 0.1) glide = null; } }
  let hours = (dt * speed) / HOUR;
  try { while (hours > 0) { g.tick(s, Math.min(0.05, hours)); hours -= 0.05; } } catch (e) { trouble(e); }
  here();
  for (const n of g.news.splice(0)) { if (['stage', 'found', 'wonder'].includes(n.kind) && $('#grown').open) { g.news.push(n); break; } if (n.kind === 'stage') grown(n.stage); else if (n.kind === 'found') found(n); else if (n.kind === 'wonder') finished(n); else if (n.kind === 'done') { tell(n.text); sound.play('done'); } else if (n.x !== undefined) { if (float(n.x, n.y, n.text, n.kind)) sound.play(n.kind === 'coin' ? 'coin' : n.kind === 'wood' ? 'wood' : 'pop'); } }
  if (s.event && !$('#event').open && !$('#grown').open) ask();
  const still = hover && !drag?.pan && !drag?.pinch && !drag?.grip, at = { clientX: hoverAt[0], clientY: hoverAt[1] };
  over = still && (!tool || tool === 'clear') && mouse ? under(at) : null;
  if (over && tool === 'clear') {
    const kind = s.plants[over.ref], b = over.kind === 'building' ? s.buildings.find((o) => o.id === over.ref) : null;
    over = MARKS[kind] || over.kind === 'boat' ? null : over.kind === 'plant' ? { ...over, colour: '#ff6a4d', text: TREES.includes(kind) ? (s.chop[over.ref] !== undefined ? 'Leave this tree standing' : 'Fell this tree') : `Remove: ${plantName(kind).toLowerCase()}` } : b ? { ...over, colour: '#ff6a4d', text: g.FIXED.includes(b.type) ? `${g.BUILDINGS[b.type].name} stays` : `Remove: ${g.BUILDINGS[b.type].name.toLowerCase()}` } : null;
  }
  const gate = still && mouse ? gateHere(at) : null;
  const q = edit ? { tiles: [], text: edit.text, bad: !edit.ok } : drag?.pan || drag?.pinch || drag?.grip ? null : gate ? { tiles: [{ x: gate.edge[0] + gate.edge[2], y: gate.edge[1] + gate.edge[3], ok: gate.can.ok }], text: gate.can.ok ? 'Gate here' : gate.can.why, bad: !gate.can.ok } : quote();
  if (!tool && !drag) canvas.style.cursor = over ? 'pointer' : mouse && grip(at) ? 'move' : 'grab';
  sound.around(s, camera, speed, lookOf(s), dt);
  try { v.draw(s, dt, lookOf(s), { ghost: q, select: picked, hover: over, edit, layer, guide: lead && !lead.start ? { ring: lead.ring?.(s), spots: lead.spots?.(s), box: lead.waits?.(s) ? null : lead.box?.(s), spot: lead.spot && !lead.spots ? { what: lead.tool, x: lead.spot(s)[0], y: lead.spot(s)[1] } : null } : null }); } catch (e) { trouble(e); }
  arrow();
  $('#loading')?.remove();
  $('#cost').hidden = !q;
  if (q) { put('#cost', q.warn ? `${q.text}. ${q.warn}` : q.text); $('#cost').classList.toggle('bad', !!q.bad); $('#cost').classList.toggle('warn', !!q.warn); $('#cost').style.left = `${Math.max(0, Math.min(hoverAt[0], innerWidth - $('#cost').offsetWidth - 24))}px`; $('#cost').style.top = `${Math.max(60, hoverAt[1])}px`; }
  if (now > nextPanel) { const full = now > nextPage; panels(!full); nextPanel = now + 250; if (full) nextPage = now + 1000; }
  if (now > nextSave) { if (nextSave) save(); nextSave = now + 10000; }
}
addEventListener('pagehide', save);
$('#stock').onclick = (e) => {
  if (lead) return;
  if (!e.target.closest('[data-page]')) return $('#b-stock').click();
  const open = book?.page === 'overview' && book.tab === 'Available';
  if (open || book?.page !== 'overview') $('#b-overview').click();
  if (!open) { book.tab = 'Available'; holding = false; pages(); }
};
for (const [k, art] of [['shop', 'icon_coin'], ['stock', 'barn'], ['village', 'icon_home'], ['overview', 'icon_people'], ['seeds', 'icon_seeds'], ['wildlife', 'eq_paws'], ['valley', 'icon_map'], ['menu', 'icon_menu']]) $(`#b-${k}`).prepend(icon(art, 24));
$('#arrow').append(icon('eq_up', 46));
for (const [k, art] of [['home', 'icon_home'], ['look', 'icon_evening'], ['layer', 'icon_layers'], ['sound', 'icon_sound'], ['music', 'icon_music']]) $(`#menu [data-do=${k}]`).prepend(icon(art, 26));
choose(null, null);
if (old) say('Your saved village could not be opened, so this is a new one. The old one is kept aside.');
pace(1);
panels();
requestAnimationFrame(frame);
