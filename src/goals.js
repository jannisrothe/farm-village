// Short tasks, one at a time. Each one is done by doing it, and can be skipped.
import { BUILDINGS, CROPS, STAGES, homes, livedIn, contentHomes, all, stewardOf, farms, farmersOf, PROJECTS, wonders } from './rules.js';
import { workersOf, foremanOf } from './village.js';

// Counts once it stands, a building site is not enough.
const is = (b, type) => b.type === type || (type === 'shop' && b.type === 'farmersmarket');
const built = (s, type) => s.buildings.some((b) => is(b, type) && b.built >= 1);
const staffed = (s, type) => s.buildings.some((b) => is(b, type) && workersOf(s, b).length);
const homesBuilt = (s) => s.buildings.filter((b) => BUILDINGS[b.type].tier > 0 && b.built >= 1).length;
const made = (s, good) => Math.floor(s.made[good] ?? 0);
const improved = (s) => s.buildings.some((b) => b.level > 0 || Object.values(b.tools ?? {}).some((n) => n > 0)) || Object.values(s.seeds).some((n) => n > 0);
const upTo = (n, max) => `${Math.min(n, max)} of ${max}`;
// id: what a save remembers it by, so it never changes. show: which button to press, or what to build. count: how far it is.
export const GOALS = [
  { id: 'build-a-well-and-a-farm', text: 'Build a well and a farm', why: 'Two people live here so far, and one of them builds. Homes and farms need a well close by. Leave room for plots around the farm.', show: (s) => (s.buildings.some((b) => b.type === 'well') ? 'farm' : 'well'), done: (s) => built(s, 'well') && built(s, 'farm') },
  { id: 'hire-a-farmer', text: 'Hire a farmer', why: 'When the farm is finished, click it and choose Hire someone. It costs nothing, but everyone works in one place only.', done: (s) => farms(s).some((b) => farmersOf(s, b).length) },
  { id: 'draw-a-plot-near-the-farm', text: 'Draw a plot near the farm', why: 'Choose Plot and drag over free grass inside the farm\'s circle.', show: 'plot', done: (s) => s.plots.length > 0 },
  { id: 'sow-the-plot', text: 'Sow the plot', why: 'Choose Sow and drag over the soil. Your farmer waters and harvests without being asked.', show: 'fields', done: (s) => s.served > 0 || s.plots.some((p) => p.cells.some((c) => c.crop || c.plan)) },
  { id: 'build-a-barn', text: 'Build a barn', why: 'The harvest is kept here. Farmers put it down at the farm, and carriers of the barn fetch it. Build it close to the farm.', show: 'barn', done: (s) => built(s, 'barn') },
  { id: 'build-a-second-hut-near-the-well', text: 'Build a second hut near the well', why: 'Every hut brings a family of two. You need them for the shop and the barn. For more wood, mark trees with Clear.', show: 'hut', done: (s) => homesBuilt(s) > 1 },
  { id: 'build-the-farm-shop', text: 'Build the farm shop', why: 'Coins come from here. Put it close to the barn, so that the walks are short.', show: 'shop', done: (s) => built(s, 'shop') },
  { id: 'hire-a-seller-and-a-carrier', text: 'Hire a seller and a carrier', why: 'When both are finished, click the shop for the seller and the barn for the carrier. The carrier fetches the harvest from the farm and takes it to the shop.', done: (s) => staffed(s, 'shop') && staffed(s, 'barn') },
  { id: 'serve-5-customers', text: 'Serve 5 customers', why: 'Customers buy what lies on the counter.', count: (s) => upTo(s.served, 5), done: (s) => s.served >= 5 },
  { id: 'set-your-own-price', text: 'Set your own price', why: 'Click the farm shop. Ask more when you have little, less when the barn is full.', show: 'shop', done: (s) => !!s.priced },
  { id: 'build-a-third-hut', text: 'Build a third hut', why: 'Everyone has work now. The next family brings two more people.', show: 'hut', done: (s) => homesBuilt(s) > 2 },
  { id: 'build-a-woodcutters-lodge', text: 'Build a woodcutter\'s lodge', why: 'Every building takes wood. Put the lodge close to trees, then click it and hire someone. New trees are planted for the felled ones.', show: 'lodge', done: (s) => staffed(s, 'lodge') },
  { id: 'let-a-second-person-help', text: 'Let a second person help', why: 'One person is enough to run a workplace. Two get more done. Click the farm, for example, and hire a second one.', done: (s) => farms(s).reduce((n, b) => n + farmersOf(s, b).length, 0) > 1 || s.buildings.some((b) => workersOf(s, b).length > 1) },
  { id: 'bake-5-flatbreads', text: 'Bake 5 flatbreads', why: 'A small mill grinds wheat into flour, a stone oven bakes it. Build both and hire someone for each.', show: 'handmill', count: (s) => upTo(made(s, 'flatbread'), 5), done: (s) => made(s, 'flatbread') >= 5 },
  { id: 'buy-one-upgrade', text: 'Buy one upgrade', why: 'Click a building, for example your farm, and choose Upgrades. Better tools work at once, and one farmer manages more fields with them.', done: improved },
  { id: 'build-a-second-farm', text: 'Build a second farm', why: 'Another farm reaches more land. Its farmer works every plot in its circle.', show: 'farm', done: (s) => farms(s).length > 1 },
  { id: 'grow-into-a-hamlet', text: 'Grow into a hamlet', why: 'Every home needs a well nearby and food in the barn.', count: (s) => `${livedIn(s)} of ${STAGES[1].homes} homes`, done: (s) => s.stage >= 1 },
  { id: 'give-your-village-a-character', text: 'Give your village a character', why: 'Open Village, then Character. Each one exists once in the valley and stays for good.', show: 'village', done: (s) => s.villages.some((v) => v.character) },
  { id: 'cook-10-bowls-of-stew', text: 'Cook 10 bowls of stew', why: 'Build a village inn and hire someone. Three potatoes, beans or radishes make four bowls. Families in huts like a warm meal, and guests pay for one at the inn.', show: 'inn', count: (s) => upTo(made(s, 'stew'), 10), done: (s) => made(s, 'stew') >= 10 },
  { id: 'saw-10-planks', text: 'Saw 10 planks', why: 'Build a sawmill and hire someone. When nobody is free, build another home.', show: 'sawmill', count: (s) => upTo(made(s, 'planks'), 10), done: (s) => made(s, 'planks') >= 10 },
  { id: 'grow-into-a-village', text: 'Grow into a village', why: 'Beans make tired soil rich again. Improve the barn, so that the carrier brings more on every trip.', count: (s) => `${livedIn(s)} of ${STAGES[2].homes} homes`, done: (s) => s.stage >= 2 },
  { id: 'turn-two-huts-into-cottages', text: 'Turn two huts into cottages', why: 'Click a hut with a happy family. Only people from cottages and better homes can run a windmill or a bakery.', count: (s) => upTo(s.buildings.filter((b) => BUILDINGS[b.type].tier >= 2).length, 2), done: (s) => s.buildings.filter((b) => BUILDINGS[b.type].tier >= 2).length >= 2 },
  { id: 'turn-a-small-mill-into-a-windmill', text: 'Turn a small mill into a windmill', why: 'Click the mill. Whoever works there stays, and the work goes twice as fast.', done: (s) => built(s, 'mill') },
  { id: 'bake-20-loaves', text: 'Bake 20 loaves', why: 'Turn a stone oven into a bakery. Click the oven for that.', count: (s) => upTo(made(s, 'bread'), 20), done: (s) => made(s, 'bread') >= 20 },
  { id: 'let-a-foreman-sow-again', text: 'Let a foreman sow again', why: 'Click a farm and choose Hire a foreman. It takes a free person and 120 coins, once. The fields of this farm are sown again by themselves. Under Sow again you name the crop, or choose Best for the season or What is needed.', done: (s) => farms(s).some((b) => foremanOf(s, b.id)) },
  { id: 'fire-10-jars', text: 'Fire 10 jars', why: 'A clay pit by the river and a pottery. Juice, jam, wine and pickles all need jars, so this comes first.', show: 'claypit', count: (s) => upTo(made(s, 'jars'), 10), done: (s) => made(s, 'jars') >= 10 },
  { id: 'press-10-bottles-of-juice', text: 'Press 10 bottles of juice', why: 'Juice is filled into jars too. Build a fruit press and grow cherries, or strawberries near the river. Guests drink juice at the inn.', show: 'press', count: (s) => upTo(made(s, 'juice'), 10), done: (s) => made(s, 'juice') >= 10 },
  { id: 'five-content-cottages', text: 'Five content cottages', why: 'Bread, two kinds of vegetables and a well.', count: (s) => upTo(contentHomes(s, 2) + contentHomes(s, 3), 5), done: (s) => contentHomes(s, 2) + contentHomes(s, 3) >= 5 },
  { id: 'grow-into-a-market-town', text: 'Grow into a market town', why: 'Store firewood before winter. Leeks and cabbages keep growing in the cold.', count: (s) => `${livedIn(s)} of ${STAGES[3].homes} homes`, done: (s) => s.stage >= 3 },
  { id: 'cook-10-soup-or-jam', text: 'Cook 10 soup or jam', why: 'Turn a village inn into a market inn for soup, or a fruit press into an orchard house for jam. Click the building for that, then choose a recipe.', count: (s) => upTo(made(s, 'soup') + made(s, 'jam'), 10), done: (s) => made(s, 'soup') + made(s, 'jam') >= 10 },
  { id: 'fire-16-bricks', text: 'Fire 16 bricks', why: 'Turn a pottery into a brickworks and choose Bricks. A townhouse takes 16 of them.', count: (s) => upTo(made(s, 'bricks'), 16), done: (s) => made(s, 'bricks') >= 16 },
  { id: 'deliver-an-order', text: 'Deliver an order', why: 'Open Village, then Orders. Collect the goods in the barn and hand them over in time.', show: 'village', done: (s) => !!s.firsts?.order },
  { id: 'sew-clothes', text: 'Sew clothes', why: 'Flax becomes linen at the weaver\'s, and linen becomes clothes at the tailor\'s.', show: 'weaver', done: (s) => made(s, 'clothes') > 0 },
  { id: 'a-content-townhouse', text: 'A content townhouse', why: 'Improve a happy cottage. It wants soup or jam, clothes and trees or flowers around it.', done: (s) => contentHomes(s, 3) > 0 },
  { id: 'open-the-school', text: 'Open the school', why: 'Only people from townhouses and manors can teach. Then choose what to learn under Village, Knowledge.', show: 'school', done: (s) => staffed(s, 'school') && Object.keys(s.learned).length > 0 },
  { id: 'send-out-an-explorer', text: 'Send out an explorer', why: 'Open Valley and choose a land that is not explored yet. Someone packs food and is back a day or two later.', show: 'valley', done: (s) => Object.keys(s.seen).length > 0 },
  { id: 'buy-something-in-another-village', text: 'Buy something in another village', why: 'Build a merchant house and hire a trader. Then write a list under Valley, Neighbours, and send the trader. Even cottages are happier with a little salt or tea.', show: 'tradepost', done: (s) => !!s.firsts?.trade },
  { id: 'fill-10-jars-of-pickles', text: 'Fill 10 jars of pickles', why: 'Fresh food goes bad after a few days, pickles never do. They take vegetables, jars and salt. Your trader buys salt in the salt village. Then build a pickling shed and hire someone.', show: 'pickler', count: (s) => upTo(made(s, 'pickles'), 10), done: (s) => made(s, 'pickles') >= 10 },
  { id: 'grow-into-a-valley', text: 'Grow into a valley', why: 'More homes, and four of them townhouses.', count: (s) => `${all(s, livedIn)} of ${STAGES[4].homes} homes`, done: (s) => s.stage >= 4 },
  { id: 'build-a-landing-stage', text: 'Build a landing stage', why: 'It stands half in the water, close to the barn. Someone has to work there.', show: 'dock', done: (s) => built(s, 'dock') },
  { id: 'found-a-second-village', text: 'Found a second village', why: 'Open Valley, then Villages. The hills have grapes, the forest has mushrooms.', show: 'valley', done: (s) => s.villages.length > 1 },
  { id: 'receive-a-boat', text: 'Receive a boat', why: 'Click the landing stage to choose what its boat carries and when it sails.', show: 'valley', done: (s) => !!s.firsts?.boat },
  { id: 'appoint-a-steward', text: 'Appoint a steward', why: 'Build the office in a village. Someone from a townhouse or manor moves in and follows your rules.', show: 'steward', done: (s) => s.villages.some((v) => stewardOf(v)) },
  { id: 'a-content-manor', text: 'A content manor', why: 'Improve a happy townhouse. It wants cake or wine, furniture, and two goods from other villages. Glass for its windows comes from there too.', done: (s) => all(s, (v) => contentHomes(v, 4)) > 0 },
  { id: 'start-a-large-project', text: 'Start a large project', why: 'An observatory, a botanical garden or a great bridge. Every part needs goods from the barn first.', show: 'observatory', done: (s) => s.villages.some((v) => v.buildings.some((b) => PROJECTS[b.type])) },
  { id: 'finish-all-three-large-projects', text: 'Finish all three large projects', why: 'Click the site to see what it needs, and give what you can spare.', count: (s) => upTo(wonders(s), 3), done: (s) => wonders(s) >= 3 },
  { id: 'grow-into-a-trading-town', text: 'Grow into a trading town', why: 'Ten manors where nothing is missing, in all villages together.', count: (s) => upTo(all(s, (v) => contentHomes(v, 4)), 10), done: (s) => s.stage >= 5 },
];
/**
 * What is known about every task: 'done', 'later' if it was skipped, or nothing yet. Once done stays done.
 * Older games only kept a number. What came before it and isn't done was skipped, or counted as done too early, so it is listed as open again.
 */
function known(s) {
  if (!s.tasks) { s.tasks = {}; for (const o of GOALS.slice(0, s.goal)) s.tasks[o.id] = 'later'; }
  for (const o of GOALS) if (s.tasks[o.id] !== 'done' && o.done(s)) s.tasks[o.id] = 'done';
  return s.tasks;
}
/** The task that is open now, or null when all are done or put off. */
export function goalNow(s) {
  const tasks = known(s), at = GOALS.findIndex((o) => !tasks[o.id]);
  s.goal = at < 0 ? GOALS.length : at;
  return GOALS[at] ?? null;
}
/** Puts a task off. It stays on the list until it is done. */
export const later = (s, o) => { known(s)[o.id] = 'later'; };
/** Makes a task the open one again. */
export const again = (s, o) => { if (known(s)[o.id] === 'later') delete s.tasks[o.id]; };
export const isDone = (s, o) => known(s)[o.id] === 'done';
/** All tasks in order, as they stand: what to do now, what was put off, what comes next, and what is done. */
export function taskList(s) {
  const now = goalNow(s), of = (state) => GOALS.filter((o) => o !== now && s.tasks[o.id] === state);
  return { now, later: of('later'), next: of(undefined), done: of('done') };
}
