// The valley before anyone changed it. Positions are tiles, x to the right, y down.
export const W = 160;
export const H = 120;
// The first village lies in this corner. Older saves know nothing else.
export const HOME_W = 96, HOME_H = 72;
export const GRASS = 0, WATER = 1, ROAD = 2, FIELD = 3, BRIDGE = 4, TRAIL = 5, BRICK = 6, FLAGS = 7, TILES = 8;
/** A street, whatever it is paved with. */
export const isStreet = (g) => g === ROAD || g >= BRICK;
export const paved = (g) => isStreet(g) || g === TRAIL || g === BRIDGE;
export const cell = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);

// The same place always gives the same number between 0 and 1.
export const chance = (x, y, n = 0) => {
  let h = Math.imul(x + 374761, 668265263) ^ Math.imul(y + 144269, 974634777) ^ Math.imul(n + 7, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const riverAt = (y) => 47 + 2.6 * Math.sin(y / 6.5) + 1.2 * Math.sin(y / 2.9 + 1);
/** A quieter arm leaves the river, runs east and widens into a lake. */
export const armAt = (x) => 76 + 1.5 * Math.sin(x / 7);
export const LAKE = { x: 118, y: 73, rx: 14, ry: 10 };
export const onWater = (x, y) => Math.abs(x - riverAt(y)) < 2.1 || (x > riverAt(y) && Math.abs(y - armAt(x)) < 2.1) || Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry) < 1 + 0.07 * Math.sin(x / 3) + 0.05 * Math.sin(y / 2);
/** Which part of the valley this is. Every part but the first lies under mist until someone explores it. */
export const regionAt = (x, y) => (x < HOME_W && y < HOME_H ? 'home' : y >= HOME_H && x < riverAt(y) - 1 ? 'south' : x < 99 && y >= HOME_H ? 'delta' : y < 64 ? 'hills' : y >= 82 ? 'forest' : x < 134 ? 'lake' : 'shore');
/** Which village may build here. The old wood in the south can be reached on foot from the first one. */
const PLACE = { home: 'home', south: 'home', delta: 'delta', hills: 'hills', forest: 'forest' };
export const placeAt = (x, y) => PLACE[regionAt(x, y)] ?? null;
// The hills themselves: middle and size. Between them the ground is flat.
const HILLS = [[106, 12, 8, 6], [122, 13, 9, 6], [143, 15, 10, 7], [111, 34, 9, 6], [131, 35, 12, 7], [151, 33, 7, 8], [117, 46, 9, 5.5], [140, 49, 11, 6], [104, 54, 6, 5], [127, 57, 7, 4]];
/** How high the ground is: 0 on flat land, up to 1 on top of a hill. */
export function heightAt(x, y) {
  let top = 0;
  for (const [cx, cy, rx, ry] of HILLS) top = Math.max(top, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry));
  return top;
}
/** The same for one piece of the map, which asks only the hills that reach into it. Null where there are none. */
export function heightsIn(x0, y0, x1, y1) {
  const list = HILLS.filter(([cx, cy, rx, ry]) => cx + rx * 1.2 > x0 && cx - rx * 1.2 < x1 && cy + ry * 1.2 > y0 && cy - ry * 1.2 < y1);
  return list.length ? (x, y) => { let top = 0; for (const [cx, cy, rx, ry] of list) { const a = (x - cx) / rx, b = (y - cy) / ry, h = 1 - Math.sqrt(a * a + b * b); if (h > top) top = h; } return top; } : null;
}
/** Whether a tile lies on a hill. */
const SLOPES = Uint8Array.from({ length: W * H }, (_, i) => heightAt((i % W) + 0.5, Math.floor(i / W) + 0.5) > 0);
export const onHill = (x, y) => SLOPES[cell(x, y)] === 1;
export const ROAD_Y = 27;
// Level near the first buildings and the bridge, winding further out.
export const roadAt = (x) => ROAD_Y + (x < 19 ? Math.round(1.6 * Math.sin((19 - x) / 4)) : x > 53 ? -Math.round(2.2 * Math.sin((x - 53) / 6)) : 0);
export const GATE = { x: 0, y: roadAt(0) };

export function newMap() {
  const ground = new Array(W * H).fill(GRASS);
  const plants = {};
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (onWater(x, y)) ground[cell(x, y)] = WATER;
  for (let x = 0; x < W; x++) {
    const a = roadAt(x), b = roadAt(Math.max(0, x - 1));
    for (let y = Math.min(a, b); y <= Math.max(a, b); y++) ground[cell(x, y)] = ground[cell(x, y)] === WATER ? BRIDGE : ROAD;
  }
  // A path from the builders' yard down to the road.
  for (let y = 24; y < roadAt(17); y++) ground[cell(17, y)] = ROAD;

  // Beyond the first corner: clearings where a village could stand, thick woods in between.
  const wild = (x, y) => {
    const land = regionAt(x, y), open = CLEAR.some(([cx, cy, rx, ry]) => Math.hypot((x - cx) / rx, (y - cy) / ry) < 1);
    if (open) return 0.015;
    const edge = Math.min((W - 1 - x) / 6, (H - 1 - y) / 6, land === 'hills' ? y / 6 : 1);
    return (edge < 1 ? 0.3 * (1 - edge) : 0) + ({ forest: 0.36, south: 0.33, hills: 0.13, delta: 0.14, lake: 0.2, shore: 0.26 }[land] ?? 0.2) + 0.1 * Math.sin(x * 0.42 + 1) * Math.sin(y * 0.5 + 2);
  };
  const wood = (x, y) => {
    if (x >= HOME_W || y >= HOME_H) return wild(x, y);
    const edge = Math.min(x / 11, y / 7, (HOME_H - 1 - y) / 6, (HOME_W - 1 - x) / 8);
    // Two clearings beyond the first one: in the south and across the river.
    const glade = Math.min(Math.hypot((x - 29) / 19, (y - 52) / 11), Math.hypot((x - 71) / 13, (y - 30) / 13));
    if (glade < 1 && edge > 0.8) return 0.02;
    const patch = Math.sin(x * 0.42 + 1) * Math.sin(y * 0.5 + 2);
    return edge < 1 ? 0.62 - edge * 0.34 : x > 52 ? 0.24 + patch * 0.2 : patch > 0.72 ? 0.35 : y > 42 ? 0.24 : 0.018;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = cell(x, y);
      const r = chance(x, y);
      if (ground[i] === WATER) {
        const shore = [[1, 0], [-1, 0]].some(([dx]) => ground[cell(x + dx, y)] === GRASS);
        if (shore && r < 0.3) plants[i] = 'reeds';
        else if (!shore && r < 0.05 && ground[cell(x, y - 1)] === WATER) plants[i] = 'lilies';
        continue;
      }
      if (ground[i] !== GRASS) continue;
      const home = x > 15 && x < 42 && y > 15 && y < 38;
      const roomy = ![[-1, 0], [0, -1], [-1, -1], [1, -1]].some(([dx, dy]) => TREES.includes(plants[cell(x + dx, y + dy)])) && y !== ROAD_Y + 1;
      const kind = Math.floor(chance(x, y, 1) * 10);
      if (r < (home ? 0.006 : wood(x, y)) && roomy) plants[i] = x < 12 || (y >= HOME_H && regionAt(x, y) === 'forest') ? ['pine', 'pine', 'pine', 'oak', 'oak', 'beech', 'beech', 'birch', 'pine', 'oak'][kind] : ['oak', 'beech', 'birch', 'beech', 'blossom', 'pine', 'birch', 'bush', 'oak', 'blossom'][kind];
      else {
        const small = chance(x, y, 2);
        const deep = !home && wood(x, y) > 0.2;
        if (small < (deep ? 0.24 : 0.11)) plants[i] = (deep ? ['fern', 'fern', 'mushrooms', 'tuft', 'stones', 'rock', 'fern', 'tuft', 'bush', 'stump'] : ['daisies', 'pink', 'blue', 'tuft', 'tuft', 'daisies', 'tuft', 'stones', 'pink', 'tuft'])[kind];
      }
    }
  }
  for (const [kind, x, y] of LANDMARKS) { for (let dy = -2; dy < 2; dy++) for (let dx = -2; dx < 3; dx++) delete plants[cell(x + dx, y + dy)]; plants[cell(x, y)] = kind; }
  const buildings = [
    { id: 5, type: 'yard', x: 16, y: 22, built: 1 },
    { id: 6, type: 'hut', x: 32, y: 19, built: 1 },
  ];
  // Open grass in the middle, where the farm, the barn and the shop find room.
  for (let y = 18; y < 27; y++) for (let x = 19; x < 43; x++) if (TREES.includes(plants[cell(x, y)]) || plants[cell(x, y)] === 'bush') delete plants[cell(x, y)];
  for (const b of buildings) for (let y = b.y - 1; y < b.y + 3; y++) for (let x = b.x - 1; x < b.x + 6; x++) delete plants[cell(x, y)];
  return { ground, plants, buildings };
}
// Clearings in the unexplored land: middle and size.
const CLEAR = [[73, 99, 20, 14], [126, 34, 24, 17], [125, 101, 22, 12]];
// Things to come across. They stay where they are.
const LANDMARKS = [['ruin', 22, 96], ['hollow', 10, 84], ['boatwreck', 58, 85], ['fieldstones', 90, 112], ['crag', 104, 14], ['cliff', 150, 12], ['crag', 152, 44], ['cliff', 112, 55], ['fieldstones', 103, 48], ['library', 146, 72], ['hollow', 108, 114], ['stonering', 150, 92], ['fieldstones', 141, 116], ['crag', 134, 8]];
export const MARKS = { ruin: 'Ruined watchtower', hollow: 'Ancient oak', boatwreck: 'Old rowing boat', fieldstones: 'Field stones', crag: 'Crag', cliff: 'Cliff', library: 'Ruined library', stonering: 'Standing stones' };
export const TREES = ['oak', 'beech', 'pine', 'birch', 'blossom'];
