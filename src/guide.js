// The guided start: one step after the other until the first customer has paid and the field is sown again.
// After that nobody is led any more, only a short card explains each new thing once.
import { BUILDINGS, DECOR, WELL_NEAR, homes, farms, farmersOf, fits, reachOf, freeSpot, livedIn, doorOf, carted } from './rules.js';
import { cell, paved } from './map.js';
import { workersOf } from './village.js';
import { works } from './upgrades.js';

// Where the first things go. Farm, barn and shop stand in a row with their doors on the road, so carts carry double.
// The first field lies across the road, with the well beside it and room for a second field on its other side. The homes stand behind.
const WELL = [26, 29], FARM = [24, 24], FIELD = { x: 22, y: 28, w: 4, h: 4 }, BARN = [30, 24], HUT = [27, 19], SHOP = [36, 23], NEST = [21, 29];
/** What should be in sight during the whole guide. */
export const SIGHT = { x: 21.5, y: 15.5, w: 21, h: 17.5 };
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

const well = (s) => { const b = site(s, 'well'); return { x: (b?.x ?? WELL[0]) + 1, y: (b?.y ?? WELL[1]) + 1 }; };
/** The squares in front of the doors that carts go to, as long as they are not paved. */
const doorsteps = (s) => s.buildings.filter((b) => b.type === 'barn' || carted(b.type)).map(doorOf).filter(([x, y]) => !paved(s.ground[cell(x, y)]));

/**
 * tool: what is placed or drawn, spot: where. fixed: only there. wrong: why another place is not right.
 * spots: several places at once. open: the building whose card is opened, lesson: what it shows there. say: only read, with a button to go on.
 * hire: the workplace somebody is hired for. ring: the circle that is explained. waits: nothing to do for a moment.
 */
export const STEPS = [
  { id: 'welcome', title: (s) => `Welcome to ${s.title}`, text: (s) => { const [a, b] = s.people, builds = s.people.find((p) => p.job), other = s.people.find((p) => !p.job); return `${a.name} and ${b.name} live in the only hut. ${builds?.name ?? a.name} builds, ${other?.name ?? b.name} is looking for work. Follow the yellow arrow, and in a few minutes you sell your first potatoes.`; }, start: true, done: (s) => !!s.guide.on },
  { id: 'well', tool: 'well', fixed: true, spot: () => WELL, title: () => 'Build a well', text: () => 'Homes and farms need water, and farmers carry it to the fields in cans. So the best place is right beside the first field, not far from the homes.', ring: () => ({ x: WELL[0] + 1, y: WELL[1] + 1, r: works('well').steps[0].pump }), done: (s) => !!site(s, 'well') },
  { id: 'farm', tool: 'farm', fixed: true, spot: () => FARM, title: () => 'Build a farm', text: () => 'Farmers work from here, and only in fields inside the circle. This spot has free land for more fields later, and its door is one step from the road.', ring: farmRing, done: (s) => !!site(s, 'farm') },
  { id: 'reach', say: 'reach', title: () => 'How far a well reaches', text: () => 'A farm gets water when its house or one of its plots touches this circle. Further out you need another well. Click a well to see its circle again.', ring: (s) => ({ ...well(s), r: works('well').steps[0].pump }), done: (s) => knows(s, 'reach') },
  { id: 'land', say: 'land', title: () => 'How far a farm reaches', text: () => `Every plot has to lie inside the circle of a farm, because its farmers don't walk further. A better farm reaches ${works('farm').steps[1].reach} tiles instead of ${works('farm').steps[0].reach}. For land beyond that you build a second farm.`, ring: farmRing, done: (s) => knows(s, 'land') },
  { id: 'farmer', hire: 'farm', title: () => 'Hire a farmer', text: (s) => (stands(s, 'farm') ? 'Click the farm and hire someone. Hiring costs nothing, but everyone works in one place only.' : 'The well and the farm are being built. Then you can hire someone.'), waits: (s) => !stands(s, 'farm'), done: (s) => farms(s).some((b) => farmersOf(s, b).length) },
  { id: 'plot', tool: 'plot', fixed: true, box: () => FIELD, title: () => 'Draw your first plot', text: () => 'Hold and drag from one corner of the marked field to the other. It lies between the farm and the well, so the walks are short. Soil costs 1 coin a tile, so start small. A big plot can eat all your coins before you have a shop.', ring: farmRing, done: (s) => s.plots.length > 0 },
  { id: 'sow', tool: 'potato', box: () => FIELD, title: () => 'Sow potatoes', text: () => 'Drag over the soil. Seeds cost 2 coins a tile. Your farmer sows, waters and harvests without being asked.', done: (s) => s.plots.length > 0 && cells(s).every((c) => c.crop || c.plan) },
  { id: 'barn', tool: 'barn', spot: (s) => near(s, 'barn', BARN), wrong: (s, x, y) => tooFar(s, 'barn', x, y), title: () => 'Build a barn', text: () => 'The harvest is kept here. Between farm and shop, and close to the road, the ways are short. The marked spot is the best one, but you can choose another nearby.', done: (s) => !!site(s, 'barn') },
  { id: 'hut', tool: 'hut', spot: (s) => near(s, 'hut', HUT), wrong: (s, x, y) => (s.buildings.some((b) => b.type === 'well' && Math.hypot(b.x - x, b.y - y) <= WELL_NEAR) ? null : 'Too far from the well, nobody would move in'), title: () => 'Build a second hut', text: () => 'Everyone has work now. A new hut brings two more people, but only inside the well\'s circle for homes, which is a little wider. Homes need no street, so they can stand behind the workplaces.', ring: (s) => { const b = site(s, 'well'); return b && { x: b.x + 2, y: b.y + 1, r: WELL_NEAR }; }, done: (s) => !!site(s, 'hut') },
  { id: 'shop', tool: 'shop', spot: (s) => near(s, 'shop', SHOP), wrong: (s, x, y) => tooFar(s, 'shop', x, y), title: () => 'Build the farm shop', text: () => 'All your first coins come from here. Keep it close to the barn and the road, because the carrier brings the goods and customers come that way.', done: (s) => !!site(s, 'shop') },
  { id: 'carrier', hire: 'barn', title: () => 'Hire a carrier', text: (s) => (stands(s, 'barn') && s.people.some((p) => !p.job) ? 'Click the barn and hire someone. The carrier takes the harvest from the farm to the barn and to the shop.' : 'The barn and the hut are being built, and a new family is about to move in.'), waits: (s) => !stands(s, 'barn') || !s.people.some((p) => !p.job), done: (s) => staffed(s, 'barn') },
  { id: 'seller', hire: 'shop', title: () => 'Hire a seller', text: (s) => (stands(s, 'shop') ? 'Click the farm shop and hire someone. Without one, customers leave with empty hands.' : 'The shop is almost finished.'), waits: (s) => !stands(s, 'shop'), done: (s) => staffed(s, 'shop') },
  { id: 'street', tool: 'road', spots: doorsteps, spot: (s) => doorsteps(s)[0] ?? [0, 0], wrong: (s, x, y) => (doorsteps(s).some(([a, b]) => a === x && b === y) ? null : 'Pave the marked squares'), title: () => 'Connect the doors', text: () => 'Oops, when we built these, we left a square free between each door and the road. So they aren\'t connected yet. Pave the marked squares, and carts carry double from door to door.', done: (s) => !doorsteps(s).length },
  { id: 'linked', open: 'farm', title: () => 'Who needs a street', text: () => 'All three are connected now. Click the farm to see it on its card.', lesson: 'Below it says Street: connected. Streets help wherever carts go: farms, barn, shop, inn and workshops. Homes, wells and the builders\' yard don\'t need one, and their cards say so.', done: (s) => knows(s, 'linked') },
  { id: 'bar', look: 'bar', title: () => PAGES.bar.title, text: () => PAGES.bar.text, done: (s) => knows(s, 'bar') },
  { id: 'stock', see: 'stock', title: () => PAGES.stock.title, text: () => `${PAGES.stock.call} Click Stock.`, done: (s) => knows(s, 'stock') },
  { id: 'again', whole: true, tool: 'potato', box: (s) => s.plots[0] ?? FIELD, title: () => 'Sow a whole plot', text: (s) => (s.guide.bare ? 'Seeds don\'t come back by themselves. There is a quicker way than dragging: click the field, then choose Sow potatoes in its card. That fills the whole plot with one crop.' : 'The potatoes are ripening, and your farmer brings them in. After that the field can be sown again.'), waits: (s) => !s.guide.bare, done: (s) => !!s.guide.bare && cells(s).every((c) => c.crop || c.plan) },
  { id: 'prices', see: 'shop', title: () => PAGES.shop.title, text: () => `Your potatoes are sold in the farm shop. ${PAGES.shop.call} Click Shop.`, done: (s) => knows(s, 'shop') },
  { id: 'todo', see: 'overview', title: () => PAGES.overview.title, text: () => `${PAGES.overview.call} Click To do.`, done: (s) => knows(s, 'overview') },
  { id: 'people', see: 'village', title: () => PAGES.village.title, text: () => `${PAGES.village.call} Click Village.`, done: (s) => knows(s, 'village') },
  { id: 'crops', see: 'seeds', title: () => PAGES.seeds.title, text: () => `${PAGES.seeds.call} Click Seeds / Crops.`, done: (s) => knows(s, 'seeds') },
  { id: 'animals', see: 'wildlife', title: () => PAGES.wildlife.title, text: () => `${PAGES.wildlife.call} Click Wildlife.`, done: (s) => knows(s, 'wildlife') },
  { id: 'nest', tool: 'nestbox', spot: () => NEST, fixed: true, title: () => 'Invite a robin', text: () => 'You decide how many animals live here. Put a nest box beside the field: a robin moves in, keeps pests off your plants and raises the wildlife score. Everything for animals is under Decorate.', done: (s) => Object.values(s.plants).includes('nestbox') },
  { id: 'sale', title: () => 'Wait for your first customer', text: () => 'The carrier takes the potatoes to the barn and the shop. Customers come along the road and buy what lies on the counter.', waits: () => true, done: (s) => s.served > 0 },
];
/** Whether a part of the screen was shown already. Villages from before the tour know everything. */
export const knows = (s, key) => !!(s.shown?.all || s.shown?.[key]);
export const show = (s, key) => { (s.shown ??= {})[key] = true; };
/**
 * The parts of the screen. call: why to look at it. text: what is found there, shown on top of the page the first time.
 * at: what the arrow points at. when: from here on it matters. Most belong to the guide. The others come later, one by one, and after a skipped guide all of them do.
 */
export const PAGES = {
  bar: { title: 'What you have', at: '#stock', when: () => true, text: 'From left to right: coins, wood, planks, goods in the barn, people without work, bare tiles and homes, and on a larger screen the builders at work. Keep an eye on the people and the bare tiles, both can earn you something.' },
  stock: { title: 'Stock', at: '#b-stock', when: (s) => s.buildings.some((b) => b.type === 'barn' && b.built >= 1), call: 'This page shows where every harvest lies.', text: 'Every crop has a row: how much lies in the shop, how much in the barn, and how much of that is kept for the families. When the barn gets full, Limits for each crop tells farmers when to stop.' },
  shop: { title: 'Shop', at: '#b-shop', when: (s) => s.buildings.some((b) => b.type === 'shop' && b.built >= 1), call: 'Here you see what sells, and you set the prices.', text: 'Customers buy what lies on the counter if the price seems fair. Further down every product has its own price, or you set one rule for everything. The page also says why customers left without buying.' },
  overview: { title: 'To do', at: '#b-overview', when: (s) => s.served > 0, call: 'Look here whenever you wonder what comes next.', text: 'Tasks lists what to do next and what is done. Needs a look lists what goes wrong: thirsty fields, worn soil, workplaces nobody runs. Available lists people without work and bare tiles. Show takes you to the place.' },
  village: { title: 'Your village', at: '#b-village', when: (s) => livedIn(s) > 2, call: 'This page shows how your families are doing.', text: 'At the top stands what the village needs to grow. Families shows how happy each home is and why, Work who works where, Goods the limits for the barn, Upgrades everything that can be made better, and Coins what came in and went out.' },
  seeds: { title: 'Seeds and crops', at: '#b-seeds', when: (s) => s.served > 14, call: 'Here you improve your seeds and see what is sown.', text: 'Every crop can be improved several times, and that stays. Early on another hut or a woodcutter often helps more. Crops shows how much of each crop is sown right now.' },
  menu: { title: 'Menu', at: '#b-menu', when: (s) => s.hour > 24, call: 'The game saves by itself in this browser. Under Menu, Save and load, you can also keep a copy as a file. Layers colours the land by soil, water, moods or surroundings.' },
  decor: { title: 'Decorate', at: '#groups [data-id=decor]', when: (s) => s.stage > 0, call: 'Flowers, trees and benches make families happier, and wild animals like them too.' },
  wildlife: { title: 'Wildlife', at: '#b-wildlife', when: (s) => s.stage > 0 && s.hour > 72, call: 'Wild animals come by themselves when they like a place. This page shows which ones live here.', text: 'Trees, flowers, nest boxes and ponds raise the score. Felling woods and building over flowers lowers it. A high score brings more customers and happier families, and robins and hedgehogs keep pests off the fields.' },
  valley: { title: 'The valley', at: '#b-valley', when: (s) => s.stage > 2, call: 'There is more land to explore, and neighbours to trade with.', text: 'The map shows all lands. Send someone to explore them, found new villages, and write your trader a list for the neighbours.' },
};
/** The next part of the screen worth showing, or null. */
export const pageDue = (s) => (s.guide || s.quiet ? null : Object.keys(PAGES).find((k) => !knows(s, k) && PAGES[k].when(s)) ?? null);
/** What the guide has explained already. */
const LED = ['well', 'farm', 'plot', 'sow', 'barn', 'hut', 'shop', 'path', 'decor'];
/** The steps as they were numbered before the streets were part of the guide. */
const WAS = ['welcome', 'well', 'farm', 'farmer', 'plot', 'sow', 'barn', 'hut', 'shop', 'carrier', 'seller', 'bar', 'stock', 'again', 'prices', 'todo', 'sale'];
const number = (id) => STEPS.findIndex((o) => o.id === id);
/** The step that is open now, with its number. Null when there is no guide, or when it has just ended. */
export function guideNow(s) {
  if (!s.guide) return null;
  // Saved by its name, so that new steps don't move anyone.
  if (s.guide.step && !s.guide.at) s.guide.at = WAS[s.guide.step];
  if (s.guide.at) s.guide.step = Math.max(0, number(s.guide.at));
  // The first harvest is in once the whole field lies bare.
  if (!s.guide.bare && s.guide.step > number('sow') && s.plots.length && cells(s).every((c) => !c.crop && !c.plan)) s.guide.bare = true;
  while (STEPS[s.guide.step]?.done(s)) s.guide.step++;
  const step = STEPS[s.guide.step];
  if (!step) { endGuide(s); return null; }
  s.guide.at = step.id;
  return { ...step, n: s.guide.step, of: STEPS.length - 1 };
}
/** From here on the player decides alone. skipped: nothing was explained yet, so the short cards still do that. */
export function endGuide(s, skipped = false) {
  s.guide = null;
  if (!skipped) { for (const k of LED) (s.taught ??= {})[k] = true; show(s, 'decor'); }
}
/** Why this place is not right for the step, or null. */
export const wrongSpot = (s, step, x, y) => { if (step.fixed && step.spot) { const [a, b] = step.spot(s); return a === x && b === y ? null : 'Put it on the marked spot'; } return step.wrong?.(s, x, y) ?? null; };

/** One short card for everything new, the first time it is picked up. */
export const EXPLAIN = {
  well: ['Wells', 'The circle shows which farms a well serves. Homes need one within about the same distance, or nobody moves in.'],
  farm: ['Farms', 'Farmers only work plots inside the circle of their farm. Leave free land around it, and hire someone when it is finished.'],
  plot: ['Plots', 'Drag over free grass inside the circle of a farm. Soil costs 1 coin a tile, and seeds come on top. Start with about 4 × 4 tiles.'],
  sow: ['Sowing', 'Drag over bare soil, or click a plot to sow all of it at once. Farmers do the rest, but after every harvest the field has to be sown again.'],
  barn: ['Barns', 'Carriers fetch the harvest from the farms and take goods to the shop and the workshops. Build it close to the farm.'],
  hut: ['Homes', 'Every hut brings two people who can work. It has to lie in the circle of a well, and from the third home on there must be food in the barn.'],
  shop: ['The farm shop', 'Your first coins come from here. It needs a seller, and a carrier who brings the goods from the barn.'],
  decor: ['Decorating', 'Families like flowers, trees and benches close to their homes. Trees and bushes can be planted over a whole area by dragging.'],
  lodge: ['The woodcutter', 'A woodcutter fells grown trees inside the circle and plants new ones. Choose a spot with many trees around it.'],
  clear: ['Clearing', 'Click a tree to mark it, or drag over an area. Marked trees are felled one by one, and you get the wood.'],
  path: ['Trails and streets', 'They are a bonus, never a must. When one leads from the door of a building to the door of the barn, carts carry more. The squares in front of the doors have to be paved too, and they light up once they are linked.'],
  handmill: ['From wheat to bread', 'Wheat can\'t be eaten or sold as it is. The mill makes flour, a stone oven bakes it. You need both, with one person each.'],
  oven: ['From wheat to bread', 'The oven bakes flour from a mill. You need both, with one person each.'],
  inn: ['The village inn', 'An innkeeper cooks stew from vegetables in the barn. Families like a warm meal, and guests eat here and pay you.'],
  sawmill: ['The sawmill', 'Cuts wood into planks, which better buildings need. It uses a lot of wood, so have a woodcutter first.'],
  claypit: ['Clay and jars', 'A clay pit has to be near the river. A pottery turns the clay into jars, and juice, jam and pickles need those.'],
  pottery: ['Clay and jars', 'The pottery needs clay from a clay pit and a little wood. Juice, jam and pickles need its jars.'],
  press: ['The fruit press', 'Fills fruit into jars as juice. Guests drink it at the inn.'],
  pickler: ['Pickles', 'Vegetables, jars and a little salt become pickles, which never go bad. Your trader buys the salt.'],
  tradepost: ['The merchant house', 'Its trader travels to other villages. Under Valley, Neighbours you write a list for each place, and plan the trips. A better house has room for more traders.'],
  weaver: ['Clothes', 'Flax becomes linen here, and a tailor makes clothes from it. Townhouses want them.'],
  school: ['The school', 'A teacher from a townhouse or manor earns knowledge. Choose what to learn under Village, Knowledge.'],
  dock: ['The landing stage', 'Boats carry goods between your villages. Each village needs one, with someone who works there. Trading boats can also sell surplus down the river.'],
  up: ['Upgrades', 'Better tools work at once. Bigger steps take the builders a few hours. A yellow arrow above a building means it can grow into something better. The arrow goes once you have looked, or after a day. Village, Upgrades always lists everything.'],
};
/** Which card belongs to something from the build bar. */
export const topicOf = (id) => (BUILDINGS[id]?.tier === 1 ? 'hut' : ['road', 'trail'].includes(id) ? 'path' : DECOR[id] || id === 'grove' ? 'decor' : id);
