// The guided start: one step after the other until the first customer has paid and the field is sown again.
// After that nobody is led any more, only a short card explains each new thing once.
import { BUILDINGS, WELL_NEAR, homes, farms, farmersOf, plotFits, fits, wellNear, reachOf, freeSpot } from './rules.js';
import { workersOf } from './village.js';
import { works } from './upgrades.js';

// Where the first things go. All of them lie close together, with the road in between.
const WELL = [33, 24], FARM = [21, 21], FIELD = { x: 22, y: 28, w: 4, h: 4 }, BARN = [27, 21], HUT = [32, 15], SHOP = [35, 23];
/** The first of its kind, also while it is being built. For homes the second one, because one stands already. */
const site = (s, type) => (type === 'hut' ? s.buildings.filter((b) => BUILDINGS[b.type].home)[1] : s.buildings.find((b) => b.type === type));
const stands = (s, type) => site(s, type)?.built >= 1;
const staffed = (s, type) => { const b = site(s, type); return !!b && workersOf(s, b).length > 0; };
/** The marked spot, or the closest one that is still free. */
const near = (s, type, [x, y]) => {
  const key = `${type} ${s.buildings.length} ${s.plots.length}`;
  if (kept.key !== key) { const p = fits(s, type, x, y).ok ? { x, y } : freeSpot(s, type, x, y) ?? { x, y }; kept = { key, at: [p.x, p.y] }; }
  return kept.at;
};
let kept = {};
const middle = (b) => [b.x + BUILDINGS[b.type].w / 2, b.y + 1];
const cells = (s) => s.plots.flatMap((p) => p.cells);
const tooFar = (s, type, x, y) => { const farm = farms(s)[0], { w } = BUILDINGS[type]; return farm && Math.hypot(x + w / 2 - middle(farm)[0], y + 1 - middle(farm)[1]) > 18 ? 'Closer to the farm, so that the walks are short' : null; };
const farmRing = (s) => { const farm = farms(s)[0]; return farm ? reachOf(farm) : { x: FARM[0] + 2.5, y: FARM[1] + 1.5, r: works('farm').steps[0].reach }; };

/**
 * tool: what is placed or drawn, spot: where. fixed: only there. wrong: why another place is not right.
 * hire: the workplace somebody is hired for. ring: the circle that is explained. waits: nothing to do for a moment.
 */
export const STEPS = [
  { id: 'welcome', title: (s) => `Welcome to ${s.title}`, text: (s) => { const [a, b] = s.people, builds = s.people.find((p) => p.job), other = s.people.find((p) => !p.job); return `${a.name} and ${b.name} live in the only hut. ${builds?.name ?? a.name} builds, ${other?.name ?? b.name} is looking for work. Follow the yellow arrow, and in a few minutes you sell your first potatoes.`; }, start: true, done: (s) => !!s.guide.on },
  { id: 'well', tool: 'well', fixed: true, spot: () => WELL, title: () => 'Build a well', text: () => 'Homes and farms need water. The circle shows how far a well reaches. Put it on the marked spot, close to the hut and to the farm that comes next.', ring: () => ({ x: WELL[0] + 1, y: WELL[1] + 1, r: works('well').steps[0].pump }), done: (s) => !!site(s, 'well') },
  { id: 'farm', tool: 'farm', fixed: true, spot: () => FARM, title: () => 'Build a farm', text: () => 'Farmers work from here. They only work fields inside the circle, so a farm needs free land around it.', ring: farmRing, done: (s) => !!site(s, 'farm') },
  { id: 'farmer', hire: 'farm', title: () => 'Hire a farmer', text: (s) => (stands(s, 'farm') ? 'Click the farm and hire someone. Hiring costs nothing, but everyone works in one place only.' : 'The well and the farm are being built. Then you can hire someone.'), waits: (s) => !stands(s, 'farm'), done: (s) => farms(s).some((b) => farmersOf(s, b).length) },
  { id: 'plot', tool: 'plot', fixed: true, box: () => FIELD, title: () => 'Draw your first plot', text: () => 'Hold and drag from one corner of the marked field to the other. Soil costs 1 coin a tile, so start small. A big plot can eat all your coins before you have a shop.', ring: farmRing, done: (s) => s.plots.length > 0 },
  { id: 'sow', tool: 'potato', box: () => FIELD, title: () => 'Sow potatoes', text: () => 'Drag over the soil. Seeds cost 2 coins a tile. Your farmer sows, waters and harvests without being asked.', done: (s) => s.plots.length > 0 && cells(s).every((c) => c.crop || c.plan) },
  { id: 'barn', tool: 'barn', spot: (s) => near(s, 'barn', BARN), wrong: (s, x, y) => tooFar(s, 'barn', x, y), title: () => 'Build a barn', text: () => 'The harvest is kept here. Carriers fetch it from the farm, so a short way saves time. The marked spot is a good one, but you can choose another nearby.', done: (s) => !!site(s, 'barn') },
  { id: 'hut', tool: 'hut', spot: (s) => near(s, 'hut', HUT), wrong: (s, x, y) => (s.buildings.some((b) => b.type === 'well' && Math.hypot(b.x - x, b.y - y) <= WELL_NEAR) ? null : 'Too far from the well, nobody would move in'), title: () => 'Build a second hut', text: () => 'Everyone has work now. A new hut brings two more people, but only inside the circle of a well.', ring: (s) => { const b = site(s, 'well'); return b && { x: b.x + 2, y: b.y + 1, r: WELL_NEAR }; }, done: (s) => !!site(s, 'hut') },
  { id: 'shop', tool: 'shop', spot: (s) => near(s, 'shop', SHOP), wrong: (s, x, y) => tooFar(s, 'shop', x, y), title: () => 'Build the farm shop', text: () => 'All your first coins come from here. Keep it close to the barn, because the carrier brings the goods.', done: (s) => !!site(s, 'shop') },
  { id: 'carrier', hire: 'barn', title: () => 'Hire a carrier', text: (s) => (stands(s, 'barn') && s.people.some((p) => !p.job) ? 'Click the barn and hire someone. The carrier takes the harvest from the farm to the barn, and from there to the shop.' : 'The barn and the hut are being built, and a new family is about to move in.'), waits: (s) => !stands(s, 'barn') || !s.people.some((p) => !p.job), done: (s) => staffed(s, 'barn') },
  { id: 'seller', hire: 'shop', title: () => 'Hire a seller', text: (s) => (stands(s, 'shop') ? 'Click the farm shop and hire a seller. Without one, customers leave with empty hands.' : 'The shop is almost finished.'), waits: (s) => !stands(s, 'shop'), done: (s) => staffed(s, 'shop') },
  { id: 'again', tool: 'potato', box: (s) => s.plots[0] ?? FIELD, title: () => 'Sow again', text: (s) => (s.guide.bare ? 'The field is empty. Seeds don\'t come back by themselves, so sow after every harvest. Later a foreman can do that for you.' : 'The potatoes are ripening, and your farmer brings them in. After that the field can be sown again.'), waits: (s) => !s.guide.bare, done: (s) => !!s.guide.bare && cells(s).every((c) => c.crop || c.plan) },
  { id: 'sale', title: () => 'Wait for your first customer', text: () => 'The carrier takes the potatoes to the barn and on to the shop. Customers come along the road and buy what lies on the counter.', waits: () => true, done: (s) => s.served > 0 },
];
/** What the guide has explained already. */
const LED = ['well', 'farm', 'plot', 'sow', 'barn', 'hut', 'shop'];
/** The step that is open now, with its number. Null when there is no guide, or when it has just ended. */
export function guideNow(s) {
  if (!s.guide) return null;
  // The first harvest is in once the whole field lies bare.
  if (!s.guide.bare && s.guide.step > 5 && s.plots.length && cells(s).every((c) => !c.crop && !c.plan)) s.guide.bare = true;
  while (STEPS[s.guide.step]?.done(s)) s.guide.step++;
  const step = STEPS[s.guide.step];
  if (!step) { endGuide(s); return null; }
  return { ...step, n: s.guide.step, of: STEPS.length - 1 };
}
/** From here on the player decides alone. skipped: nothing was explained yet, so the short cards still do that. */
export function endGuide(s, skipped = false) {
  s.guide = null;
  if (!skipped) for (const k of LED) (s.taught ??= {})[k] = true;
}
/** Why this place is not right for the step, or null. */
export const wrongSpot = (s, step, x, y) => { if (step.fixed && step.spot) { const [a, b] = step.spot(s); return a === x && b === y ? null : 'Put it on the marked spot'; } return step.wrong?.(s, x, y) ?? null; };

/** One short card for everything new, the first time it is picked up. */
export const EXPLAIN = {
  well: ['Wells', 'The circle shows which farms a well serves. Homes need one within about the same distance, or nobody moves in.'],
  farm: ['Farms', 'Farmers only work plots inside the circle of their farm. Leave free land around it, and hire someone when it is finished.'],
  plot: ['Plots', 'Drag over free grass inside the circle of a farm. Soil costs 1 coin a tile, and seeds come on top. Start with about 4 × 4 tiles.'],
  sow: ['Sowing', 'Drag over bare soil. Farmers do the rest, but after every harvest the field has to be sown again.'],
  barn: ['Barns', 'Carriers fetch the harvest from the farms and take goods to the shop and the workshops. Build it close to the farm.'],
  hut: ['Homes', 'Every hut brings two people who can work. It has to lie in the circle of a well, and from the third home on there must be food in the barn.'],
  shop: ['The farm shop', 'Your first coins come from here. It needs a seller, and a carrier who brings the goods from the barn.'],
  lodge: ['The woodcutter', 'A woodcutter fells grown trees inside the circle and plants new ones. Choose a spot with many trees around it.'],
  clear: ['Clearing', 'Click a tree to mark it, or drag over an area. Marked trees are felled one by one, and you get the wood.'],
  path: ['Trails and streets', 'They are a bonus, never a must. When one leads from a building to the barn, carts carry more. The doors light up once they are linked.'],
  handmill: ['From wheat to bread', 'Wheat can\'t be eaten or sold as it is. The mill makes flour, a stone oven bakes it. You need both, with one person each.'],
  oven: ['From wheat to bread', 'The oven bakes flour from a mill. You need both, with one person each.'],
  inn: ['The village inn', 'An innkeeper cooks stew from vegetables in the barn. Families like a warm meal, and guests eat here and pay you.'],
  sawmill: ['The sawmill', 'Cuts wood into planks, which better buildings need. It uses a lot of wood, so have a woodcutter first.'],
  claypit: ['Clay and jars', 'A clay pit has to be near the river. A pottery turns the clay into jars, and juice, jam and pickles need those.'],
  pottery: ['Clay and jars', 'The pottery needs clay from a clay pit and a little wood. Juice, jam and pickles need its jars.'],
  press: ['The fruit press', 'Fills fruit into jars as juice. Guests drink it at the inn.'],
  pickler: ['Pickles', 'Vegetables, jars and a little salt become pickles, which never go bad. Your trader buys the salt.'],
  tradepost: ['The merchant house', 'Its trader travels to other villages. You write the list under Valley, Neighbours: what to buy, and what to sell there.'],
  weaver: ['Clothes', 'Flax becomes linen here, and a tailor makes clothes from it. Townhouses want them.'],
  school: ['The school', 'A teacher from a townhouse earns knowledge. Choose what to learn under Village, Knowledge.'],
  dock: ['The landing stage', 'Boats carry goods between your villages. Each village needs one, with someone who works there.'],
  up: ['Upgrades', 'Better tools work at once. Bigger steps take the builders a few hours. A yellow arrow above a building means it can grow into something better.'],
};
/** Which card belongs to something from the build bar. */
export const topicOf = (id) => (BUILDINGS[id]?.tier === 1 ? 'hut' : ['road', 'trail'].includes(id) ? 'path' : id);
