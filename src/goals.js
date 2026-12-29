// Short tasks, one at a time. Each one is done by doing it, and can be skipped.
import { BUILDINGS, CROPS, STAGES, homes, livedIn, contentHomes, all, stewardOf, farms, farmersOf, PROJECTS, wonders } from './rules.js';
import { workersOf, foremanOf } from './village.js';

const built = (s, type) => s.buildings.some((b) => b.type === type && b.built >= 1);
const staffed = (s, type) => s.buildings.some((b) => b.type === type && workersOf(s, b).length);
const homesBuilt = (s) => s.buildings.filter((b) => BUILDINGS[b.type].tier > 0).length;
const made = (s, good) => Math.floor(s.made[good] ?? 0);
const improved = (s) => s.buildings.some((b) => b.level > 0 || b.work || Object.values(b.tools ?? {}).some((n) => n > 0)) || Object.values(s.seeds).some((n) => n > 0);
const upTo = (n, max) => `${Math.min(n, max)} of ${max}`;
// show: which button to press, or what to build. count: how far it is.
export const GOALS = [
  { text: 'Build a well and a farm', why: 'Two people live here so far, and one of them builds. Homes and farms need a well close by. Leave room for plots around the farm.', show: (s) => (s.buildings.some((b) => b.type === 'well') ? 'farm' : 'well'), done: (s) => ['well', 'farm'].every((k) => s.buildings.some((b) => b.type === k)) },
  { text: 'Hire a farmer', why: 'When the farm is finished, click it and choose Hire someone. It costs nothing, but everyone works in one place only.', done: (s) => farms(s).some((b) => farmersOf(s, b).length) },
  { text: 'Draw a plot near the farm', why: 'Choose Plot and drag over free grass inside the farm\'s circle.', show: 'plot', done: (s) => s.plots.length > 0 },
  { text: 'Sow the plot', why: 'Choose Sow and drag over the soil. Your farmer waters and harvests without being asked.', show: 'fields', done: (s) => s.served > 0 || s.plots.some((p) => p.cells.some((c) => c.crop || c.plan)) },
  { text: 'Build a barn', why: 'The harvest is kept here. Farmers put it down at the farm, and carriers of the barn fetch it. Build it close to the farm.', show: 'barn', done: (s) => s.buildings.some((b) => b.type === 'barn') },
  { text: 'Build a second hut near the well', why: 'Every hut brings a family of two. You need them for the shop and the barn. For more wood, mark trees with Clear.', show: 'hut', done: (s) => homesBuilt(s) > 1 },
  { text: 'Build the farm shop', why: 'Coins come from here. Put it close to the barn, so that the walks are short.', show: 'shop', done: (s) => s.buildings.some((b) => b.type === 'shop') },
  { text: 'Hire a seller and a carrier', why: 'When both are finished, click the shop for the seller and the barn for the carrier. The carrier fetches the harvest from the farm and takes it to the shop.', done: (s) => staffed(s, 'shop') && staffed(s, 'barn') },
  { text: 'Serve 5 customers', why: 'Customers buy what lies on the counter.', count: (s) => upTo(s.served, 5), done: (s) => s.served >= 5 },
  { text: 'Set your own price', why: 'Click the farm shop. Ask more when you have little, less when the barn is full.', show: 'shop', done: (s) => !!s.priced },
  { text: 'Build a third hut', why: 'Everyone has work now. The next family brings two more people.', show: 'hut', done: (s) => homesBuilt(s) > 2 },
  { text: 'Build a woodcutter\'s lodge', why: 'Every building takes wood. Put the lodge close to trees, then click it and hire someone. New trees are planted for the felled ones.', show: 'lodge', done: (s) => staffed(s, 'lodge') },
  { text: 'Let a second person help', why: 'One person is enough to run a workplace. Two get more done. Click the farm, for example, and hire a second one.', done: (s) => farms(s).reduce((n, b) => n + farmersOf(s, b).length, 0) > 1 || s.buildings.some((b) => workersOf(s, b).length > 1) },
  { text: 'Bake 5 flatbreads', why: 'A small mill grinds wheat into flour, a stone oven bakes it. Build both and hire someone for each.', show: 'handmill', count: (s) => upTo(made(s, 'flatbread'), 5), done: (s) => made(s, 'flatbread') >= 5 },
  { text: 'Buy one upgrade', why: 'Click a building, for example your farm, and choose Upgrades. Better tools work at once, and one farmer manages more fields with them.', done: improved },
  { text: 'Build a second farm', why: 'Another farm reaches more land. Its farmer works every plot in its circle.', show: 'farm', done: (s) => farms(s).length > 1 },
  { text: 'Grow into a hamlet', why: 'Every home needs a well nearby and food in the barn.', count: (s) => `${livedIn(s)} of ${STAGES[1].homes} homes`, done: (s) => s.stage >= 1 },
  { text: 'Cook 10 bowls of stew', why: 'Build a village inn and hire someone. Three potatoes, beans or radishes make four bowls. Families in huts like a warm meal, and guests pay for one at the inn.', show: 'inn', count: (s) => upTo(made(s, 'stew'), 10), done: (s) => made(s, 'stew') >= 10 },
  { text: 'Saw 10 planks', why: 'Build a sawmill and hire someone. When nobody is free, build another home.', show: 'sawmill', count: (s) => upTo(made(s, 'planks'), 10), done: (s) => made(s, 'planks') >= 10 },
  { text: 'Grow into a village', why: 'Beans make tired soil rich again. Improve the barn, so that the carrier brings more on every trip.', count: (s) => `${livedIn(s)} of ${STAGES[2].homes} homes`, done: (s) => s.stage >= 2 },
  { text: 'Turn two huts into cottages', why: 'Click a hut with a green arrow. Only cottage people can join a windmill or a bakery.', count: (s) => upTo(s.buildings.filter((b) => BUILDINGS[b.type].tier >= 2).length, 2), done: (s) => s.buildings.filter((b) => BUILDINGS[b.type].tier >= 2).length >= 2 },
  { text: 'Turn a small mill into a windmill', why: 'Click the mill. Whoever works there stays, and the work goes twice as fast.', done: (s) => built(s, 'mill') },
  { text: 'Bake 20 loaves', why: 'Turn a stone oven into a bakery. Click the oven for that.', count: (s) => upTo(made(s, 'bread'), 20), done: (s) => made(s, 'bread') >= 20 },
  { text: 'Let a foreman sow again', why: 'Click a farm and choose Hire a foreman. It takes a free person and 120 coins, once. The fields of this farm are sown again by themselves. Under Sow again you name the crop, or choose Best for the season.', done: (s) => farms(s).some((b) => foremanOf(s, b.id)) },
  { text: 'Fire 10 jars', why: 'A clay pit by the river and a pottery. Juice, jam, wine and pickles all need jars, so this comes first.', show: 'claypit', count: (s) => upTo(made(s, 'jars'), 10), done: (s) => made(s, 'jars') >= 10 },
  { text: 'Press 10 bottles of juice', why: 'Juice is filled into jars too. Build a fruit press and grow cherries, or strawberries near the river. Guests drink juice at the inn.', show: 'press', count: (s) => upTo(made(s, 'juice'), 10), done: (s) => made(s, 'juice') >= 10 },
  { text: 'Five content cottages', why: 'Bread, two kinds of vegetables and a well.', count: (s) => upTo(contentHomes(s, 2) + contentHomes(s, 3), 5), done: (s) => contentHomes(s, 2) + contentHomes(s, 3) >= 5 },
  { text: 'Grow into a market town', why: 'Store firewood before winter. Leeks and cabbages keep growing in the cold.', count: (s) => `${livedIn(s)} of ${STAGES[3].homes} homes`, done: (s) => s.stage >= 3 },
  { text: 'Cook 10 soup or jam', why: 'Turn a village inn into a market inn for soup, or a fruit press into an orchard house for jam. Click the building for that, then choose a recipe.', count: (s) => upTo(made(s, 'soup') + made(s, 'jam'), 10), done: (s) => made(s, 'soup') + made(s, 'jam') >= 10 },
  { text: 'Fire 16 bricks', why: 'Turn a pottery into a brickworks and choose Bricks. A townhouse takes 16 of them.', count: (s) => upTo(made(s, 'bricks'), 16), done: (s) => made(s, 'bricks') >= 16 },
  { text: 'Deliver an order', why: 'Open Village, then Orders. Collect the goods in the barn and hand them over in time.', show: 'village', done: (s) => !!s.firsts?.order },
  { text: 'Sew clothes', why: 'Flax becomes linen at the weaver\'s, and linen becomes clothes at the tailor\'s.', show: 'weaver', done: (s) => made(s, 'clothes') > 0 },
  { text: 'A content townhouse', why: 'Improve a happy cottage. It wants soup or jam, clothes and trees or flowers around it.', done: (s) => contentHomes(s, 3) > 0 },
  { text: 'Open the school', why: 'Only people from townhouses can teach. Then choose what to learn under Village, Knowledge.', show: 'school', done: (s) => staffed(s, 'school') && Object.keys(s.learned).length > 0 },
  { text: 'Send out an explorer', why: 'Open Valley and choose a land under the mist. Someone packs food and is back a day or two later.', show: 'valley', done: (s) => Object.keys(s.seen).length > 0 },
  { text: 'Give your village a character', why: 'Open Village, then Character. Each one exists once in the valley and stays for good.', show: 'village', done: (s) => s.villages.some((v) => v.character) },
  { text: 'Buy something in another village', why: 'Build a merchant house and hire a trader. Then write a list under Valley, Neighbours. Even cottages are happier with a little salt or tea.', show: 'tradepost', done: (s) => !!s.firsts?.trade },
  { text: 'Fill 10 jars of pickles', why: 'Fresh food goes bad after a few days, pickles never do. They take vegetables, jars and salt. Your trader buys salt in the salt village. Then build a pickling shed and hire someone.', show: 'pickler', count: (s) => upTo(made(s, 'pickles'), 10), done: (s) => made(s, 'pickles') >= 10 },
  { text: 'Grow into a valley', why: 'More homes, and four of them townhouses.', count: (s) => `${all(s, livedIn)} of ${STAGES[4].homes} homes`, done: (s) => s.stage >= 4 },
  { text: 'Build a landing stage', why: 'It stands half in the water, close to the barn. Someone has to work there.', show: 'dock', done: (s) => built(s, 'dock') },
  { text: 'Found a second village', why: 'Open Valley, then Villages. The hills have grapes, the forest has mushrooms.', show: 'valley', done: (s) => s.villages.length > 1 },
  { text: 'Receive a boat', why: 'Under Valley, Boats, you choose what each boat carries.', show: 'valley', done: (s) => !!s.firsts?.boat },
  { text: 'Appoint a steward', why: 'Build the office in a village. Someone from a townhouse moves in and follows your rules.', show: 'steward', done: (s) => s.villages.some((v) => stewardOf(v)) },
  { text: 'A content manor', why: 'Improve a happy townhouse. It wants cake or wine, furniture, and two goods from other villages. Glass for its windows comes from there too.', done: (s) => all(s, (v) => contentHomes(v, 4)) > 0 },
  { text: 'Start a large project', why: 'An observatory, a botanical garden or a great bridge. Every part needs goods from the barn first.', show: 'observatory', done: (s) => s.villages.some((v) => v.buildings.some((b) => PROJECTS[b.type])) },
  { text: 'Finish all three large projects', why: 'Click the site to see what it needs, and give what you can spare.', count: (s) => upTo(wonders(s), 3), done: (s) => wonders(s) >= 3 },
  { text: 'Grow into a trading town', why: 'Ten manors where nothing is missing, in all villages together.', count: (s) => upTo(all(s, (v) => contentHomes(v, 4)), 10), done: (s) => s.stage >= 5 },
];
/** The task that is open now, or null when all are done or skipped. */
export function goalNow(s) {
  while (s.goal < GOALS.length && GOALS[s.goal].done(s)) s.goal++;
  return GOALS[s.goal] ?? null;
}
