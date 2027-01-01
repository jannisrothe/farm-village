// Names, prices and amounts. No logic.
export const SEASON_DAYS = 6;
// grow: how fast crops grow, hardy ones keep growing in winter. dries: how fast soil dries. pay: what customers pay. come: how many come.
export const SEASONS = [
  { id: 'spring', name: 'Spring', grow: 1, hardy: 1, yields: 1, dries: 1.4, pay: 1, come: 1 },
  { id: 'summer', name: 'Summer', grow: 1.15, hardy: 1, yields: 1, dries: 1.9, pay: 1, come: 1.15 },
  { id: 'autumn', name: 'Autumn', grow: 0.9, hardy: 1, yields: 1.2, dries: 1.1, pay: 1, come: 1 },
  { id: 'winter', name: 'Winter', grow: 0.35, hardy: 0.85, yields: 1, dries: 0.35, pay: 1.25, come: 0.85 },
];

// homes: how many lived-in homes it takes. A stage once reached stays.
export const STAGES = [
  { name: 'Homestead', homes: 0, opens: [] },
  { name: 'Hamlet', homes: 5, opens: ['Village inn, which cooks stew', 'Sawmill, which cuts wood into planks', 'Radishes, a quick crop', 'Better carts for the carriers', 'Beans, which make tired soil rich again', 'A character for your village: decide what it is known for'], asks: 'Who does which work? Every workplace hires from the same families. One person is enough for each. When nobody is free, build another home.' },
  { name: 'Village', homes: 10, opens: ['Cottages: huts with happy families can be improved', 'Small mills can grow into windmills, stone ovens into bakeries', 'Foreman, who sows again on your order', 'Leeks and cabbages, which grow in winter too', 'Strawberries, only near the river', 'Cucumbers, fresh or later as pickles', 'Fruit press for juice', 'Clay pit at the river and a pottery for jars', 'Cherries around your first village'], asks: 'How do goods reach everyone? Cottages want bread, two kinds of vegetables and a pantry close by.' },
  { name: 'Market town', homes: 18, cottages: 6, opens: ['Explorers, who find out what lies beyond your land', 'A second village, on land you have explored. Boats carry goods between landing stages', 'Grapes, apples, pears, plums, mushrooms and blueberries, each in a land of its own', 'The own building of your village\'s character', 'Townhouses: cottages with happy families can be improved', 'Village inns can grow into market inns with soup, fruit presses into orchard houses with jam', 'Flax, linen and clothes', 'Pumpkins near the river', 'Potteries can grow into brickworks: townhouses are built with bricks', 'Orders from other towns', 'Merchant house: a trader buys in other villages what nobody can grow or make here', 'Pickling shed: with salt from the salt village, vegetables never go bad', 'School and knowledge', 'Workshops three times as fast, and farm tools for larger fields', 'Statue and bandstand for the village square'], asks: 'What do you make for the village, and what do you sell? Townhouses take bricks to build, and want soup or jam, clothes and a pretty place.' },
  { name: 'Valley', homes: 30, towns: 4, opens: ['Manors: townhouses with happy families can be improved', 'Stewards, who run a village by your rules', 'Workshops five times as fast, barns for 5,000 goods, and better seeds', 'Two more levels for the farm shop', 'Clock tower'], asks: 'What is each village good at? Every village can have a farm shop now, but only one of them grows into the farmers market later.' },
  { name: 'Trading town', homes: 30, manors: 10, opens: ['Your trader\'s cart holds half as much again', 'Other villages pay a tenth more for your goods', 'More customers at the farm shop and the inn', 'Farmers market', 'The best workshops, tools and seeds, and barns for 12,000 goods'], asks: 'Ten manors want for nothing. Which goods will the next ships bring?' },
];

// stage: from which stage on. hardy: grows in winter. river: only near the river. soil: what one harvest does to the soil.
export const CROPS = {
  potato: { name: 'Potatoes', hours: 12, yields: 3, seed: 2, price: 3, soil: -6, best: 'spring', stage: 0, note: 'Filling, good for stew' },
  radish: { name: 'Radishes', hours: 8, yields: 2, seed: 2, price: 3, soil: -6, best: 'spring', stage: 1, note: 'Quick, but lots of work' },
  wheat: { name: 'Wheat', hours: 16, yields: 4, seed: 2, price: 2, soil: -10, best: 'autumn', stage: 0, note: 'Becomes flour, then flatbread or bread. Slow, little work' },
  bean: { name: 'Beans', hours: 14, yields: 2.5, seed: 3, price: 4, soil: 30, best: 'spring', stage: 1, note: 'Make tired soil rich again' },
  cucumber: { name: 'Cucumbers', hours: 14, yields: 3.5, seed: 3, price: 4, soil: -6, best: 'summer', stage: 2, note: 'Fresh or as pickles' },
  leek: { name: 'Leeks', hours: 22, yields: 3.5, seed: 4, price: 5, soil: -8, best: 'autumn', stage: 2, hardy: true, note: 'Slow, but worth a lot. Grows in winter' },
  cabbage: { name: 'Cabbages', hours: 20, yields: 3.5, seed: 3, price: 4, soil: -6, best: 'autumn', stage: 2, hardy: true, note: 'Grow in winter. Good for soup and pickles' },
  strawberry: { name: 'Strawberries', hours: 18, yields: 3, seed: 5, price: 6, soil: -6, best: 'summer', stage: 2, river: true, note: 'Only near the river. Fresh, as juice or jam' },
  cherry: { name: 'Cherries', hours: 22, yields: 3.5, seed: 5, price: 6, soil: -4, best: 'spring', stage: 2, land: 'home', note: 'Only around your first village. Fresh, as juice, jam or in a cake' },
  flax: { name: 'Flax', hours: 18, yields: 3, seed: 3, price: 3, soil: -8, best: 'summer', stage: 3, note: 'Becomes linen, then clothes' },
  pumpkin: { name: 'Pumpkins', hours: 28, yields: 3.5, seed: 5, price: 8, soil: -10, best: 'autumn', stage: 3, river: true, note: 'Only near the river. Slow, but worth a lot' },
  grape: { name: 'Grapes', hours: 24, yields: 3.5, seed: 5, price: 8, soil: -5, best: 'autumn', stage: 3, land: 'hills', note: 'Only on a hillside. Fresh or as wine' },
  apple: { name: 'Apples', hours: 26, yields: 4.5, seed: 5, price: 7, soil: -4, best: 'autumn', stage: 3, land: 'hills', note: 'Only on a hillside. Fresh or in a cake' },
  pear: { name: 'Pears', hours: 26, yields: 4, seed: 5, price: 8, soil: -4, best: 'summer', stage: 3, land: 'delta', note: 'Only in the river meadows. Fresh or in a cake' },
  plum: { name: 'Plums', hours: 24, yields: 4, seed: 5, price: 7, soil: -4, best: 'summer', stage: 3, land: 'delta', note: 'Only in the river meadows. Fresh, as juice or jam' },
  mushroom: { name: 'Mushrooms', hours: 14, yields: 2.5, seed: 4, price: 7, soil: -4, best: 'autumn', stage: 3, land: 'forest', hardy: true, note: 'Only in the forest. Grow in winter, good for soup' },
  blueberry: { name: 'Blueberries', hours: 20, yields: 3.5, seed: 5, price: 8, soil: -4, best: 'summer', stage: 3, land: 'forest', note: 'Only in the forest. Fresh, as jam or in a cake' },
};
// sell: can be sold in the farm shop. price: what customers usually pay. food: families eat it. cooked: huts are happier with it. meal: guests eat it at the inn, the shop does not sell it. home: families take it home, too.
export const GOODS = {
  potato: { name: 'Potatoes', price: 3, keeps: 6, sell: true, food: true, veg: true },
  radish: { name: 'Radishes', price: 3, keeps: 4, sell: true, food: true, veg: true },
  wheat: { name: 'Wheat', price: 2 },
  bean: { name: 'Beans', price: 4, keeps: 5, sell: true, food: true, veg: true },
  cucumber: { name: 'Cucumbers', price: 4, keeps: 3, sell: true, food: true, veg: true },
  leek: { name: 'Leeks', price: 5, keeps: 5, sell: true, food: true, veg: true },
  cabbage: { name: 'Cabbages', price: 4, keeps: 6, sell: true, food: true, veg: true },
  strawberry: { name: 'Strawberries', price: 6, keeps: 3, sell: true, food: true },
  pumpkin: { name: 'Pumpkins', price: 8, keeps: 6, sell: true, food: true, veg: true },
  cherry: { name: 'Cherries', price: 6, keeps: 3, sell: true, food: true },
  grape: { name: 'Grapes', price: 8, keeps: 4, sell: true, food: true },
  apple: { name: 'Apples', price: 7, keeps: 6, sell: true, food: true },
  pear: { name: 'Pears', price: 8, keeps: 4, sell: true, food: true },
  plum: { name: 'Plums', price: 7, keeps: 4, sell: true, food: true },
  mushroom: { name: 'Mushrooms', price: 7, keeps: 3, sell: true, food: true, veg: true },
  blueberry: { name: 'Blueberries', price: 8, keeps: 3, sell: true, food: true },
  flax: { name: 'Flax', price: 3 },
  flour: { name: 'Flour', price: 3 },
  flatbread: { name: 'Flatbread', price: 4, keeps: 4, sell: true, food: true, cooked: true },
  stew: { name: 'Stew', price: 4, keeps: 3, sell: true, meal: true, food: true, cooked: true },
  bread: { name: 'Bread', price: 6, keeps: 5, sell: true, food: true },
  soup: { name: 'Soup', price: 9, keeps: 3, sell: true, meal: true, food: true },
  pickles: { name: 'Pickles', price: 9, sell: true, food: true, veg: true },
  juice: { name: 'Juice', price: 7, sell: true, meal: true, home: true },
  jam: { name: 'Jam', price: 14, sell: true, home: true },
  linen: { name: 'Linen', price: 7, sell: true },
  clothes: { name: 'Clothes', price: 22, sell: true, home: true },
  cake: { name: 'Cake', price: 20, keeps: 5, sell: true, home: true },
  wine: { name: 'Wine', price: 26, sell: true, home: true },
  furniture: { name: 'Furniture', price: 48, sell: true, home: true },
  dried: { name: 'Dried mushrooms', price: 21, sell: true },
  jars: { name: 'Jars', price: 2, sell: true },
  wood: { name: 'Wood', price: 2 },
  planks: { name: 'Planks', price: 5 },
  clay: { name: 'Clay', price: 1 },
  bricks: { name: 'Bricks', price: 5 },
  // Only other villages have these. far: a trader brings them.
  salt: { name: 'Salt', price: 5, far: true, home: true },
  glass: { name: 'Glass', price: 11, far: true },
  tea: { name: 'Tea', price: 8, far: true, sell: true, meal: true, home: true },
  nutcake: { name: 'Nut cakes', price: 14, far: true, sell: true, home: true },
  lemon: { name: 'Lemons', price: 7, keeps: 8, far: true, home: true },
  spice: { name: 'Spices', price: 11, far: true, home: true },
};
/** What families want from other villages. */
export const ABROAD = Object.keys(GOODS).filter((k) => GOODS[k].far && GOODS[k].home);
// Wood, planks, clay and bricks lie outside, they take no room in the barn.
// How long the harvest keeps belongs to what a player should know before sowing.
for (const [k, o] of Object.entries(CROPS)) if (GOODS[k].keeps) o.note += `. Keeps ${GOODS[k].keeps} days`;
export const OUTSIDE = ['wood', 'planks', 'clay', 'bricks'];

// hours: work for one builder. tier: a family can live here. jobs: how many people can work here. One is enough, a second one is a bonus. skill: only people from homes of this tier or a better one.
// next and rise: what a building can grow into, and what that takes. Both have the same size.
// fields: people from here work plots. makes: one batch. hours in makes: for one person. paves: rows of paving laid in front.
const HUT = 'A family of two moves in. Both can work anywhere';
const STEWS = [...['Potato', 'Bean', 'Radish'].map((name) => ({ name: `${name} stew`, from: name.toLowerCase(), n: 3, to: 'stew', gives: 4, hours: 0.6 })), { name: 'Stew with pickles', from: 'pickles', n: 2, to: 'stew', gives: 5, hours: 0.6 }];
/** Salt for one load of pickles, so one lasts four loads. */
const SALTED = 0.25;
const PICKLES = ['Cucumber', 'Cabbage', 'Bean', 'Radish'].map((name) => ({ name: `Pickled ${{ Cucumber: 'cucumbers', Cabbage: 'cabbage', Bean: 'beans', Radish: 'radishes' }[name]}`, from: name.toLowerCase(), n: 3, and: ['jars', 2], also: ['salt', SALTED], to: 'pickles', gives: 2, hours: 0.6 }));
export const FRUIT = { strawberry: 'Strawberry', cherry: 'Cherry', blueberry: 'Blueberry', plum: 'Plum', apple: 'Apple', pear: 'Pear', grape: 'Grape' };
const JUICES = Object.entries(FRUIT).map(([from, name]) => ({ name: `${name} juice`, from, n: 3, and: ['jars', 3], to: 'juice', gives: 3, hours: 0.6 }));
const LEMONADE = { name: 'Lemonade', from: 'lemon', n: 2, and: ['jars', 3], to: 'juice', gives: 3, hours: 0.6 }, GLASS_JARS = { name: 'Glass jars', from: 'glass', n: 1, to: 'jars', gives: 6, hours: 0.5 };
/** The farmers market: the hall at the back and six stalls around the square. x, y: where a stall stands, three tiles wide. sells: what people look for there. */
export const HALL = [4, 0, 6, 2];
export const STALLS = [
  { x: 0, y: 1, art: 'stall3', sells: (k) => ['potato', 'radish', 'cucumber', 'pumpkin', 'mushroom'].includes(k) },
  { x: 11, y: 1, art: 'stall', sells: (k) => ['bean', 'leek', 'cabbage'].includes(k) },
  { x: 0, y: 6, art: 'stall', sells: (k) => !!CROPS[k] && !GOODS[k].veg },
  { x: 3, y: 6, art: 'stall3', sells: (k) => ['flatbread', 'bread', 'cake', 'nutcake'].includes(k) },
  { x: 8, y: 6, art: 'stall', sells: (k) => ['pickles', 'jam', 'wine', 'dried', 'tea', 'juice'].includes(k) },
  { x: 11, y: 6, art: 'stall3', sells: () => true },
];
export const BUILDINGS = {
  farm: { name: 'Farm', w: 5, h: 2, door: 2, coins: 50, wood: 12, hours: 3, jobs: 2, trade: 'Farmer', fields: true, note: 'Farmers from here work the plots inside its circle and bring the harvest to the farm' },
  yard: { name: 'Builders\' yard', w: 4, h: 2, door: 1, coins: 200, wood: 20, hours: 5, stage: 1, jobs: 2, trade: 'Builder', note: 'Two more builders, so more is built at the same time. Every yard has its own upgrades. Each further one costs more' },
  hut: { name: 'Thatched hut', w: 4, h: 2, door: 1, coins: 40, wood: 10, hours: 6, home: true, tier: 1, next: 'cottage', note: HUT },
  hut2: { name: 'Tiled hut', w: 4, h: 2, door: 1, coins: 55, wood: 10, hours: 6, home: true, tier: 1, next: 'cottage2', note: HUT },
  hut3: { name: 'Mossy hut', w: 4, h: 2, door: 1, coins: 55, wood: 10, hours: 6, home: true, tier: 1, next: 'cottage3', note: HUT },
  cottage: { name: 'Cottage', w: 4, h: 2, door: 1, home: true, tier: 2, next: 'town' },
  cottage2: { name: 'Cottage', w: 4, h: 2, door: 1, home: true, tier: 2, next: 'town2' },
  cottage3: { name: 'Cottage', w: 4, h: 2, door: 1, home: true, tier: 2, next: 'town3' },
  town: { name: 'Townhouse', w: 4, h: 2, door: 1, home: true, tier: 3, next: 'manor' },
  town2: { name: 'Townhouse', w: 4, h: 2, door: 1, home: true, tier: 3, next: 'manor2' },
  town3: { name: 'Townhouse', w: 4, h: 2, door: 1, home: true, tier: 3, next: 'manor3' },
  manor: { name: 'Manor', w: 4, h: 2, door: 1, home: true, tier: 4 },
  manor2: { name: 'Manor', w: 4, h: 2, door: 1, home: true, tier: 4 },
  manor3: { name: 'Manor', w: 4, h: 2, door: 1, home: true, tier: 4 },
  shop: { name: 'Farm shop', w: 6, h: 3, door: 2, coins: 70, wood: 14, hours: 5, jobs: 2, trade: 'Seller', shop: true, note: 'Customers buy here, and that is where your coins come from. It needs a seller. Every further shop has customers and prices of its own' },
  // A shop of the highest level grows into it. There is one in the valley.
  farmersmarket: { name: 'Farmers market', w: 14, h: 8, door: 6, coins: 50000, planks: 160, bricks: 160, hours: 30, stage: 5, jobs: 8, trade: 'Seller', shop: true, note: 'A square with a hall and six stalls. People come from the whole country' },
  barn: { name: 'Barn', w: 5, h: 2, door: 2, coins: 60, wood: 14, hours: 6, jobs: 2, trade: 'Carrier', note: 'Keeps the harvest. Its carriers fetch it from the farms and take goods to the shop and the workshops' },
  well: { name: 'Well', w: 2, h: 1, door: 0, coins: 30, wood: 2, hours: 3, note: 'Water for homes nearby and for the farms around it. Every well holds only so much a day' },
  handmill: { name: 'Small mill', w: 4, h: 2, door: 1, coins: 25, wood: 6, hours: 3, jobs: 2, trade: 'Miller', makes: { from: 'wheat', n: 3, to: 'flour', gives: 2, hours: 0.4 }, output: 'flour', note: 'Grinds wheat into flour by hand. Can grow into a windmill', next: 'mill',
    rise: { name: 'Windmill', coins: 145, planks: 24, hours: 8, stage: 2, does: 'Windmill: more flour from less wheat, twice as fast' } },
  oven: { name: 'Stone oven', w: 5, h: 2, door: 1, coins: 35, wood: 6, hours: 4, jobs: 2, trade: 'Baker', makes: { from: 'flour', n: 2, to: 'flatbread', gives: 4, hours: 0.5 }, output: 'flatbread', note: 'Bakes flour into flatbread. Can grow into a bakery', next: 'bakery',
    rise: { name: 'Bakery', coins: 115, planks: 20, hours: 7, stage: 2, does: 'Bakery: bread for cottages, more flatbread, twice as fast' } },
  inn: { name: 'Village inn', w: 5, h: 2, door: 2, coins: 90, wood: 18, hours: 7, stage: 1, jobs: 2, inn: true, trade: 'Innkeeper', recipes: STEWS, adds: 'spice', output: 'stew', note: 'Cooks vegetables into stew. In your first village guests eat and drink here and pay for it. Can grow into a market inn', next: 'marketinn',
    rise: { name: 'Market inn', coins: 200, planks: 30, hours: 9, stage: 3, does: 'Market inn: soup for townhouses as well as stew, a quarter faster, and half as many guests again' } },
  marketinn: { name: 'Market inn', draw: 1.5, w: 5, h: 2, door: 2, planks: 30, hours: 10, stage: 3, jobs: 2, skill: 2, inn: true, trade: 'Innkeeper', recipes: [...STEWS, ...[['cabbage', 'Cabbage', 3, 2], ['leek', 'Leek', 3, 2], ['pumpkin', 'Pumpkin', 2, 3], ['mushroom', 'Mushroom', 2, 2]].map(([from, name, n, gives]) => ({ name: `${name} soup`, from, n, to: 'soup', gives, hours: 0.7 })), { name: 'Dried mushroom soup', from: 'dried', n: 1, to: 'soup', gives: 3, hours: 0.7 }], adds: 'spice', output: 'stew', note: 'Cooks vegetables into stew and soup. In your first village guests eat and drink here and pay for it' },
  lodge: { name: 'Woodcutter\'s lodge', w: 4, h: 2, door: 1, coins: 40, wood: 6, hours: 4, jobs: 2, trade: 'Woodcutter', output: 'wood', note: 'Fells grown trees within 18 tiles and plants new ones. Trees you mark with Clear come first, wherever they stand' },
  sawmill: { name: 'Sawmill', w: 5, h: 2, door: 2, coins: 110, wood: 24, hours: 8, stage: 1, jobs: 2, trade: 'Sawyer', makes: { from: 'wood', n: 3, to: 'planks', gives: 2, hours: 0.9 }, output: 'planks', note: 'Cuts wood into planks' },
  mill: { name: 'Windmill', w: 4, h: 2, door: 1, planks: 24, hours: 10, stage: 2, jobs: 2, skill: 2, trade: 'Miller', makes: { from: 'wheat', n: 4, to: 'flour', gives: 3, hours: 0.6 }, output: 'flour', note: 'Grinds wheat into flour' },
  bakery: { name: 'Bakery', w: 5, h: 2, door: 1, planks: 20, hours: 9, stage: 2, jobs: 2, skill: 2, trade: 'Baker', recipes: [{ name: 'Bread', from: 'flour', n: 2, to: 'bread', gives: 3, hours: 0.6 }, { name: 'Flatbread', from: 'flour', n: 2, to: 'flatbread', gives: 5, hours: 0.4 }], output: 'bread', note: 'Bakes flour into bread' },
  pickler: { name: 'Pickling shed', w: 4, h: 2, door: 1, jars: true, salt: true, coins: 90, wood: 0, planks: 10, hours: 5, stage: 3, jobs: 2, trade: 'Pickler', recipes: PICKLES.slice(0, 2), output: 'pickles', note: 'Puts vegetables and salt into jars from a pottery, where they never go bad. A trader buys the salt. Can grow into a pickle house', next: 'picklehouse',
    rise: { name: 'Pickle house', coins: 160, planks: 26, hours: 8, stage: 3, does: 'Pickle house: beans and radishes as well, more from every load, twice as fast' } },
  picklehouse: { name: 'Pickle house', w: 4, h: 2, door: 1, planks: 26, hours: 9, stage: 3, jobs: 2, skill: 2, trade: 'Pickler', recipes: PICKLES.map((o) => ({ ...o, and: ['jars', 3], gives: 3 })), output: 'pickles', note: 'Puts vegetables and salt into jars, where they never go bad' },
  press: { name: 'Fruit press', w: 5, h: 2, door: 1, jars: true, coins: 100, wood: 0, planks: 12, hours: 5, stage: 2, jobs: 2, trade: 'Fruit presser', recipes: [...JUICES, LEMONADE], output: 'juice', note: 'Presses fruit into juice, which never goes bad. It is filled into jars from a pottery. Guests drink it at the inn, and it makes cottages happier. Can grow into an orchard house', next: 'orchard',
    rise: { name: 'Orchard house', coins: 190, planks: 28, hours: 9, stage: 3, does: 'Orchard house: jam as well as juice, twice as fast' } },
  orchard: { name: 'Orchard house', w: 5, h: 2, door: 1, planks: 28, hours: 10, stage: 3, jobs: 2, skill: 2, trade: 'Jam maker', recipes: [...JUICES, ...['strawberry', 'cherry', 'blueberry', 'plum'].map((from) => ({ name: `${FRUIT[from]} jam`, from, n: 3, and: ['jars', 2], to: 'jam', gives: 2, hours: 0.9 })), LEMONADE], output: 'juice', note: 'Turns fruit into juice and jam, which never go bad. Both need jars' },
  claypit: { name: 'Clay pit', w: 5, h: 2, door: 1, coins: 60, wood: 12, hours: 4, stage: 2, jobs: 2, river: true, trade: 'Clay digger', makes: { to: 'clay', gives: 4, hours: 0.8 }, output: 'clay', note: 'Digs clay out of the river bank. Only near the river' },
  pottery: { name: 'Pottery', w: 5, h: 2, door: 1, coins: 110, wood: 0, planks: 14, hours: 6, stage: 2, jobs: 2, trade: 'Potter', recipes: [{ name: 'Clay jars', from: 'clay', n: 3, and: ['wood', 1], to: 'jars', gives: 6, hours: 0.7 }, GLASS_JARS], output: 'jars', note: 'Fires clay into jars for pickles, juice, jam and wine. Can grow into a brickworks', next: 'brickworks',
    rise: { name: 'Brickworks', coins: 210, planks: 28, hours: 9, stage: 3, does: 'Brickworks: bricks for townhouses and manors as well as jars, twice as fast' } },
  brickworks: { name: 'Brickworks', w: 5, h: 2, door: 1, planks: 28, hours: 10, stage: 3, jobs: 2, skill: 2, trade: 'Brickmaker', recipes: [{ name: 'Clay jars', from: 'clay', n: 3, and: ['wood', 1], to: 'jars', gives: 6, hours: 0.7 }, { name: 'Bricks', from: 'clay', n: 4, and: ['wood', 1], to: 'bricks', gives: 4, hours: 0.7 }, GLASS_JARS], output: 'jars', note: 'Fires clay into bricks and jars' },
  weaver: { name: 'Weaver\'s house', w: 5, h: 2, door: 1, coins: 220, wood: 0, planks: 28, hours: 9, stage: 3, jobs: 2, skill: 2, trade: 'Weaver', makes: { from: 'flax', n: 3, to: 'linen', gives: 2, hours: 0.8 }, output: 'linen', note: 'Weaves flax into linen' },
  tailor: { name: 'Tailor\'s shop', w: 4, h: 2, door: 1, coins: 260, wood: 0, planks: 28, hours: 9, stage: 3, jobs: 2, skill: 2, trade: 'Tailor', makes: { from: 'linen', n: 2, to: 'clothes', gives: 1, hours: 0.9 }, output: 'clothes', note: 'Sews linen into clothes' },
  school: { name: 'School', w: 5, h: 2, door: 2, coins: 320, wood: 0, planks: 40, hours: 12, stage: 3, jobs: 2, skill: 3, trade: 'Teacher', note: 'Teachers from townhouses and manors bring knowledge' },
  dock: { name: 'Landing stage', w: 5, h: 2, door: 2, coins: 260, wood: 20, planks: 40, hours: 10, stage: 3, one: true, jobs: 2, trade: 'Dock carrier', note: 'Half in the water. Boats bring goods from village to village' },
  tradepost: { name: 'Merchant house', w: 5, h: 2, door: 2, coins: 240, wood: 0, planks: 30, hours: 9, stage: 3, one: true, jobs: 1, trade: 'Trader', note: 'A trader goes to other villages with your list, buys what nobody here can grow or make, and sells your goods there' },
  steward: { name: 'Steward\'s office', w: 4, h: 2, door: 1, coins: 300, wood: 0, planks: 40, hours: 10, stage: 4, one: true, note: 'A steward sows, builds and hires here by your rules' },
  pastry: { name: 'Pastry shop', w: 4, h: 2, door: 1, coins: 280, wood: 0, planks: 30, hours: 10, stage: 3, char: 'baking', jobs: 2, skill: 2, trade: 'Pastry cook', recipes: ['strawberry', 'pumpkin', 'apple', 'blueberry', 'cherry', 'pear'].map((from) => ({ name: `${{ strawberry: 'Strawberry', pumpkin: 'Pumpkin', apple: 'Apple', blueberry: 'Blueberry', cherry: 'Cherry', pear: 'Pear' }[from]} cake`, from, n: 2, and: ['flour', 2], to: 'cake', gives: 2, hours: 0.9 })), adds: 'spice', output: 'cake', note: 'Bakes cakes from flour and fruit' },
  winery: { name: 'Winery', w: 5, h: 2, door: 1, coins: 340, wood: 0, planks: 36, hours: 11, stage: 3, char: 'wine', jobs: 2, skill: 2, trade: 'Winemaker', makes: { from: 'grape', n: 4, and: ['jars', 2], to: 'wine', gives: 2, hours: 1 }, output: 'wine', note: 'Presses grapes into wine and fills it into jars' },
  joiner: { name: 'Joiner\'s workshop', w: 5, h: 2, door: 1, coins: 320, wood: 0, planks: 30, hours: 11, stage: 3, char: 'craft', jobs: 2, skill: 2, trade: 'Joiner', makes: { from: 'planks', n: 4, and: ['linen', 1], to: 'furniture', gives: 1, hours: 1.3 }, output: 'furniture', note: 'Builds furniture from planks and linen' },
  drying: { name: 'Drying house', w: 4, h: 2, door: 1, coins: 240, wood: 0, planks: 26, hours: 9, stage: 3, char: 'forest', jobs: 2, skill: 1, trade: 'Mushroom drier', makes: { from: 'mushroom', n: 3, to: 'dried', gives: 2, hours: 0.7 }, output: 'dried', note: 'Dries mushrooms, which are worth much more then and keep for soup in winter' },
  greenhouse: { name: 'Greenhouse', w: 5, h: 2, door: 2, coins: 380, wood: 0, planks: 34, glass: 8, hours: 11, stage: 3, char: 'garden', jobs: 1, skill: 1, trade: 'Gardener', near: 12, note: 'While a gardener works here, plots within 12 tiles grow in winter as in summer. The middle of a plot counts' },
  bath: { name: 'Bath house', w: 5, h: 2, door: 1, coins: 420, wood: 0, planks: 40, hours: 12, stage: 3, char: 'spa', jobs: 1, skill: 2, trade: 'Bath keeper', note: 'While a keeper works here, a quarter more customers come to the farm shop' },
  // Large projects. What they need is in projects.js.
  observatory: { name: 'Observatory', w: 5, h: 3, door: 1, coins: 0, hours: 60, stage: 4, project: true, note: 'Large project in three parts. A knowledge point every day and more customers' },
  garden: { name: 'Botanical garden', w: 8, h: 3, door: 3, coins: 0, hours: 60, stage: 4, project: true, note: 'Large project in three parts. Better harvests everywhere and more customers' },
  greatbridge: { name: 'Great bridge', w: 8, h: 3, door: 0, coins: 0, hours: 72, stage: 4, project: true, note: 'Large project in three parts. Crosses the river far from the old bridge' },
  pond: { name: 'Pond', w: 2, h: 1, door: 0, coins: 35, wood: 0, hours: 3, show: true, note: 'Wild ducks settle here' },
  // Large decoration. nice: how much homes within 12 tiles like it.
  statue: { name: 'Statue', w: 2, h: 1, door: 0, coins: 2000, planks: 10, hours: 8, stage: 3, show: true, nice: 8, note: 'A farmer in bronze. Families within 12 tiles are proud of it' },
  bandstand: { name: 'Bandstand', w: 4, h: 2, door: 1, coins: 4000, planks: 60, hours: 14, stage: 3, show: true, nice: 12, note: 'For a large square. Families within 12 tiles love it' },
  clocktower: { name: 'Clock tower', w: 2, h: 2, door: 0, coins: 10000, planks: 120, hours: 24, stage: 4, show: true, nice: 18, note: 'Seen from everywhere. Nothing makes homes within 12 tiles happier' },
};
/** The step up to a bigger building: homes by their kind, small mills and ovens on their own. */
export const riseOf = (type) => BUILDINGS[type].rise ?? RISE[BUILDINGS[type].tier] ?? null;
/** What a workshop makes most of. */
export const makesOf = (b) => { const d = BUILDINGS[b.type]; return d.recipes ? d.recipes[b.recipe ?? 0] : d.makes ?? null; };
/** Everything a workshop makes side by side. n: place on the list of recipes. share: part of the batches, all together 1. */
export function mixOf(b) {
  const main = makesOf(b), parts = Object.entries(b.mix ?? {});
  if (!main) return [];
  if (!parts.length) return [{ m: main, n: b.recipe ?? 0, share: 1 }];
  const all = parts.reduce((sum, [, k]) => sum + k, 0);
  return parts.map(([n, k]) => ({ m: BUILDINGS[b.type].recipes[n], n: +n, share: k / all }));
}
export const outputsOf = (b) => { const list = [...new Set(mixOf(b).map(({ m }) => m.to))]; return list.length ? list : [BUILDINGS[b.type].output].filter(Boolean); };
/** Everything one batch takes, as [good, amount]. */
export const partsOf = (m) => [...(m.from ? [[m.from, m.n]] : []), ...(m.and ? [m.and] : []), ...(m.also ? [m.also] : [])];
/** What a workshop can add for better quality: one is enough for five loads. Without it the work goes on as usual. */
export const addsOf = (b) => (b.plain ? null : BUILDINGS[b.type].adds ?? null);
export const PINCH = 0.2, FINER = 25;
export const outputOf = (b) => makesOf(b)?.to ?? BUILDINGS[b.type].output;
// How many people live in a home of each tier.
export const ROOMS = { 1: 2, 2: 3, 3: 4, 4: 5 };
// Moving up: from huts to cottages, from cottages to townhouses. days: good days in a row.
export const RISE = {
  1: { name: 'Cottage', coins: 70, planks: 12, hours: 6, days: 3, stage: 2, wants: 'bread and two kinds of vegetables', can: 'millers, bakers, cooks, weavers, tailors and foremen' },
  2: { name: 'Townhouse', coins: 220, planks: 20, bricks: 16, hours: 9, days: 4, stage: 3, wants: 'soup or jam, clothes and a pretty place as well', can: 'teachers and stewards' },
  3: { name: 'Manor', coins: 900, planks: 40, bricks: 40, glass: 12, hours: 14, days: 5, stage: 4, wants: 'cake or wine, furniture and two goods from other villages as well', can: 'masters, a third faster in every workshop. A content manor also brings more customers' },
};
// flat: people can walk over it. nature: shown with the woods, not with the decoration.
export const DECOR = {
  fence: { name: 'Fence', coins: 1 },
  wall: { name: 'Stone wall', coins: 4 },
  hedge: { name: 'Hedge', coins: 3 },
  lantern: { name: 'Lantern', coins: 8 },
  bench: { name: 'Bench', coins: 6 },
  pot: { name: 'Flower pot', coins: 4, area: 2 },
  cone: { name: 'Clipped tree', coins: 7, area: 2 },
  fountain: { name: 'Fountain', coins: 45, stage: 1 },
  // over: people walk through below, so it can stand on a street as well.
  signpost: { name: 'Signpost', coins: 25, stage: 1 },
  arch: { name: 'Rose arch', coins: 60, stage: 1, over: true, note: 'People walk through it. It can stand over a street' },
  flagpole: { name: 'Flag pole', coins: 40, stage: 1 },
  bunting: { name: 'Bunting', coins: 30, stage: 1, over: true, note: 'People walk below it. It can hang over a street' },
  flowercart: { name: 'Cart with flowers', coins: 70, stage: 2 },
  parasol: { name: 'Table with parasol', coins: 80, stage: 2 },
  sundial: { name: 'Sundial', coins: 150, stage: 2 },
  daisies: { name: 'Daisies', coins: 2, area: 1, flat: true },
  pink: { name: 'Pink flowers', coins: 2, area: 1, flat: true },
  blue: { name: 'Blue flowers', coins: 2, area: 1, flat: true },
  oak: { name: 'Oak', coins: 3, area: 3, nature: true },
  birch: { name: 'Birch', coins: 3, area: 3, nature: true },
  pine: { name: 'Pine', coins: 3, area: 3, nature: true },
  blossom: { name: 'Blossoming tree', coins: 5, area: 3, nature: true, note: 'Only for show, it bears no fruit. Fruit grows on plots' },
  bush: { name: 'Bush', coins: 3, area: 2, nature: true },
  berry: { name: 'Berry bush', coins: 6, area: 2, nature: true, note: 'Rabbits like it' },
  nestbox: { name: 'Nest box', coins: 10, nature: true, note: 'A robin moves in and keeps pests off fields nearby' },
  rack: { name: 'Hay rack', coins: 20, nature: true, note: 'Brings deer if there are enough trees' },
  den: { name: 'Log den', coins: 14, nature: true, note: 'For hedgehogs, which keep pests off fields nearby, and foxes in pine woods' },
};
// Ground people walk on. pace is in path.js.
export const PATHS = { trail: { name: 'Trail', coins: 1, stage: 0, note: 'Faster than grass. On a trail from door to door, carts carry half more. Where people walk a lot, one appears by itself' }, road: { name: 'Cobbled street', coins: 3, stage: 0, note: 'Carts carry twice as much between the barn and a farm, a shop or a workshop. It has to be paved from door to door' },
  // area: drawn over an area, for whole squares.
  brick: { name: 'Brick paving', coins: 6, stage: 1, area: 1, note: 'Counts as a street. Drag over a whole area, also over streets you have' },
  flags: { name: 'Light flagstones', coins: 8, stage: 1, area: 1, note: 'Counts as a street. Drag over a whole area, also over streets you have' },
  tiles: { name: 'Patterned paving', coins: 12, stage: 2, area: 1, note: 'Counts as a street. Drag over a whole area, also over streets you have' } };

// What a home needs every day. any: one of these goods will do. kinds: how many different ones. days: for how long a family fetches it. winter: only then.
const WARM = (n) => ({ id: 'warm', name: 'Firewood', any: ['wood'], n, kinds: 1, winter: true });
const BREAD = { id: 'bread', name: 'Bread', any: ['bread'], n: 2, kinds: 1 }, VEG = { id: 'veg', name: 'Two kinds of vegetables', any: ['potato', 'radish', 'bean', 'cucumber', 'leek', 'cabbage', 'pumpkin', 'mushroom', 'pickles'], n: 1.5, kinds: 2 };
const TREAT = { id: 'treat', name: 'Soup or jam', any: ['soup', 'jam'], n: 1, kinds: 1 }, CLOTHES = { id: 'clothes', name: 'Clothes', any: ['clothes'], n: 0.25, kinds: 1, days: 4 };
export const NEEDS = {
  1: [{ id: 'food', name: 'Food', any: ['stew', 'flatbread', 'potato', 'radish', 'bean', 'cucumber', 'cabbage', 'leek', 'bread', 'pumpkin', 'soup', 'pickles', 'strawberry', 'mushroom', 'apple', 'blueberry', 'grape', 'cherry', 'pear', 'plum'], n: 3, kinds: 1 }, WARM(1)],
  2: [BREAD, VEG, WARM(1)],
  3: [BREAD, VEG, TREAT, CLOTHES, WARM(2)],
  4: [BREAD, VEG, TREAT, CLOTHES, { id: 'feast', name: 'Cake or wine', any: ['cake', 'wine'], n: 0.5, kinds: 1 }, { id: 'furniture', name: 'Furniture', any: ['furniture'], n: 0.125, kinds: 1, days: 8 }, { id: 'abroad', name: 'Two goods from other villages', any: ABROAD, n: 0.25, kinds: 2, days: 4 }, WARM(3)],
};
// Small wishes of cottages and better homes. Nobody misses them, but each one makes a family happier. takes: brought along from the barn. eats: every day. tier: only homes of this kind.
export const EXTRAS = [
  { id: 'meal', name: 'A warm meal or flatbread', any: ['stew', 'flatbread'], takes: 2, eats: 1, mood: 7 },
  { id: 'juice', name: 'Juice', any: ['juice'], takes: 1, eats: 0.5, mood: 10 },
  { id: 'abroad', name: 'Something from another village', any: ABROAD, takes: 1, eats: 0.25, mood: 6, tier: 2 },
  { id: 'abroad', name: 'Something from another village', any: ABROAD, takes: 1, eats: 0.25, mood: 12, tier: 3 },
];
// What a village is known for. Each one exists only once in the valley, and the choice stays.
export const CHARACTERS = {
  baking: { name: 'Baking town', icon: 'icon_bread', does: 'A quarter more bread and cake from the same flour', own: 'pastry' },
  wine: { name: 'Wine village', icon: 'icon_grape', does: 'Grapes give a quarter more', own: 'winery', land: 'hills', only: 'Grapes only grow in the hills' },
  garden: { name: 'Garden village', icon: 'icon_flower', does: 'Every home has much prettier surroundings', own: 'greenhouse' },
  craft: { name: 'Craft village', icon: 'icon_work', does: 'Workshops are a fifth faster', own: 'joiner' },
  forest: { name: 'Forest settlement', icon: 'icon_mushroom', does: 'Every tree felled gives twice the wood, mushrooms give a quarter more', own: 'drying', land: 'forest', only: 'Mushrooms only grow in the forest' },
  spa: { name: 'Spa village', icon: 'icon_can', does: 'Every family is happier', own: 'bath' },
};
// How pretty it has to be around a townhouse.
export const PRETTY = 6;
// Bought in at a high price, to close a gap.
export const IMPORTS = { wood: { n: 10, coins: 50 }, planks: { n: 10, coins: 130 }, bricks: { n: 10, coins: 130, stage: 3 } };
// Every further home costs this much more.
export const HOME_MORE = 10;
export const WELL_NEAR = 14, LODGE_REACH = 18, RIVER_NEAR = 13;

const SHE = ['Rosa', 'Marta', 'Ida', 'Clara', 'Greta', 'Nora', 'Lena', 'Hedwig', 'Frieda', 'Emma', 'Paula', 'Johanna', 'Lotte', 'Wilma', 'Anna', 'Elsa', 'Thea', 'Mina', 'Alma', 'Berta', 'Luise', 'Selma'];
const HE = ['Henrik', 'Anton', 'Jakob', 'Emil', 'Paul', 'Felix', 'Ludwig', 'Oskar', 'Theo', 'Gustav', 'Fritz', 'Hannes', 'Leo', 'August', 'Moritz', 'Konrad', 'Willi', 'Arthur', 'Franz', 'Erich', 'Julius'];
const LAST = ['Lindner', 'Brandt', 'Winter', 'Falk', 'Moser', 'Ahlers', 'Becker', 'Vogel', 'Hartmann', 'Lorenz', 'Kessler', 'Engel', 'Baum', 'Seidel', 'Kramer', 'Peters', 'Haas', 'Sommer', 'Keller', 'Roth', 'Busch', 'Fuchs', 'Ernst', 'Graf', 'Horn', 'Jansen', 'Kaiser', 'Lang', 'Maurer', 'Nagel', 'Otto', 'Pohl', 'Reuter', 'Sauer', 'Thiel', 'Ulrich', 'Voss', 'Wolff', 'Ziegler', 'Arndt', 'Bender', 'Conrad', 'Dietz', 'Ebert', 'Frank', 'Geiger', 'Hein', 'Immel', 'Jung', 'Koch', 'Linde', 'Marx', 'Noll', 'Opitz', 'Paulsen', 'Rau', 'Stein', 'Traub', 'Unger', 'Weiss'];
export const FAMILIES = LAST.map((l, i) => [SHE[i % SHE.length], HE[(i * 5) % HE.length], l]);
