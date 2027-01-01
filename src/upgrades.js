import { BUILDINGS } from './data.js';
// Everything that can be made better: tools per farm, seeds and buildings.
// stage: when it opens. Large steps come with the later stages and cost about one to three days of income there.
// know: what has to be learned first, see KNOWLEDGE in town.js.
// Tools and seeds are bought and work at once. Buildings need a builder's time.
// wide: how many times as many tiles at a time as the farm allows. far: how far away they may lie.
export const TOOLS = {
  spade: { name: 'Spade', steps: [
    { name: 'Spade', icon: 'eq_spade', does: 'Digs and sows by hand' },
    { name: 'Steel spade', icon: 'eq_spade', coins: 45, does: 'Digs and sows 40% faster', speed: 0.6 },
    { name: 'Seed drill', icon: 'eq_drill', coins: 170, wood: 6, does: 'Digs and sows three times as fast', speed: 0.33 },
    { name: 'Wide seed drill', icon: 'eq_drill', coins: 1000, planks: 20, stage: 3, know: 'gear1', does: 'Digs and sows four times as fast as by hand, half as many tiles again at a time', speed: 0.25, wide: 1.5, far: 4.5 },
    { name: 'Double seed drill', icon: 'eq_drill', coins: 5000, planks: 50, stage: 4, know: 'gear2', does: 'Digs and sows six times as fast as by hand, two and a half times as many tiles at a time', speed: 1 / 6, wide: 2.5, far: 6 },
    { name: 'Master\'s seed drill', icon: 'eq_drill', coins: 15000, planks: 90, stage: 5, know: 'gear3', does: 'Digs and sows nine times as fast as by hand, four times as many tiles at a time', speed: 1 / 9, wide: 4, far: 8 }] },
  can: { name: 'Watering', steps: [
    { name: 'Watering can', icon: 'icon_can', does: 'Waters one tile at a time. Holds water for 24 tiles', tiles: 1, holds: 24 },
    { name: 'Copper can', icon: 'eq_can', coins: 50, does: 'Waters 2 tiles at a time. Holds water for 40 tiles', tiles: 2, holds: 40 },
    { name: 'Water barrel', icon: 'eq_barrel', coins: 190, wood: 8, does: 'Waters 5 tiles at a time. Holds water for 80 tiles', tiles: 5, holds: 80 },
    { name: 'Large water barrel', icon: 'eq_barrel', coins: 1000, planks: 20, stage: 3, know: 'gear1', does: 'Waters 8 tiles at a time. Holds water for 140 tiles', tiles: 8, holds: 140, far: 4.5 },
    { name: 'Water wagon', icon: 'eq_barrel', coins: 5000, planks: 50, stage: 4, know: 'gear2', does: 'Waters 12 tiles at a time. Holds water for 240 tiles', tiles: 12, holds: 240, far: 6 },
    { name: 'Large water wagon', icon: 'eq_barrel', coins: 15000, planks: 90, stage: 5, know: 'gear3', does: 'Waters 18 tiles at a time. Holds water for 400 tiles', tiles: 18, holds: 400, far: 8 }] },
  sickle: { name: 'Harvesting', steps: [
    { name: 'By hand', icon: 'icon_hand', does: 'Picks every plant by hand' },
    { name: 'Sickle', icon: 'eq_sickle', coins: 45, does: 'Harvests 40% faster', speed: 0.6 },
    { name: 'Scythe', icon: 'eq_scythe', coins: 160, does: 'Harvests three times as fast', speed: 0.33 },
    { name: 'Fine scythe', icon: 'eq_scythe', coins: 1000, planks: 20, stage: 3, know: 'gear1', does: 'Harvests four times as fast as by hand, half as many tiles again at a time', speed: 0.25, wide: 1.5, far: 4.5 },
    { name: 'Wide scythe', icon: 'eq_scythe', coins: 5000, planks: 50, stage: 4, know: 'gear2', does: 'Harvests six times as fast as by hand, two and a half times as many tiles at a time', speed: 1 / 6, wide: 2.5, far: 6 },
    { name: 'Master\'s scythe', icon: 'eq_scythe', coins: 15000, planks: 90, stage: 5, know: 'gear3', does: 'Harvests nine times as fast as by hand, four times as many tiles at a time', speed: 1 / 9, wide: 4, far: 8 }] },
  // What a farmer carries from the field to the farm.
  cart: { name: 'Baskets', steps: [
    { name: 'Basket', icon: 'eq_basket', does: 'Carries 20 from the field to the farm', load: 20 },
    { name: 'Back basket', icon: 'eq_basket', coins: 40, wood: 2, does: 'Carries 40', load: 40 },
    { name: 'Large back basket', icon: 'eq_basket', coins: 120, wood: 6, does: 'Carries 80', load: 80 },
    { name: 'Carrying frame', icon: 'eq_basket', coins: 1000, planks: 20, stage: 3, know: 'gear1', does: 'Carries 120', load: 120 },
    { name: 'Large carrying frame', icon: 'eq_basket', coins: 5000, planks: 50, stage: 4, know: 'gear2', does: 'Carries 200', load: 200 },
    { name: 'Master\'s carrying frame', icon: 'eq_basket', coins: 15000, planks: 90, stage: 5, know: 'gear3', does: 'Carries 320', load: 320 }] },
};
/** Carts of a whole village: carriers of the barn and people from the workshops use them. */
export const CARTS = [
  { name: 'Small cart', does: 'Carries 16', load: 16 },
  { name: 'Hand cart', coins: 60, wood: 4, does: 'Carries 30', load: 30 },
  { name: 'Big cart', coins: 200, wood: 12, does: 'Carries 50, a little faster', load: 50, pace: 1.2 }];
// level 0 is how it is built. hours: work for one builder. jobs: how many people can work there from then on.
// One person runs a workplace. What gets better is what that person can do. speed: share of the usual time.
const shop = (coins, planks, speed = 0.5) => [{ does: 'Works at normal speed', speed }, { coins, planks, hours: 6, does: 'Twice as fast', speed: speed / 2 },
  { coins: 1500, planks: 50, bricks: 30, hours: 10, stage: 3, know: 'craft1', does: 'Three times as fast as at first', speed: speed / 3 },
  { coins: 8000, planks: 100, bricks: 80, hours: 16, stage: 4, know: 'craft2', does: 'Five times as fast as at first', speed: speed / 5 },
  { coins: 30000, planks: 180, bricks: 150, hours: 24, stage: 5, know: 'craft3', does: 'Eight times as fast as at first', speed: speed / 8 }];
export const WORKS = {
  inn: { name: 'Village inn', icon: 'inn', steps: shop(100, 10) },
  lodge: { name: 'Woodcutter\'s lodge', icon: 'lodge', steps: shop(110, 12) },
  sawmill: { name: 'Sawmill', icon: 'sawmill', steps: shop(150, 16) },
  mill: { name: 'Windmill', icon: 'mill', steps: shop(190, 20) },
  bakery: { name: 'Bakery', icon: 'bakery', steps: shop(190, 20) },
  marketinn: { name: 'Market inn', icon: 'marketinn', steps: shop(230, 26, 0.38) },
  picklehouse: { name: 'Pickle house', icon: 'picklehouse', steps: shop(190, 20) },
  orchard: { name: 'Orchard house', icon: 'orchard', steps: shop(230, 26) },
  claypit: { name: 'Clay pit', icon: 'claypit', steps: shop(90, 10) },
  brickworks: { name: 'Brickworks', icon: 'brickworks', steps: shop(200, 22) },
  weaver: { name: 'Weaver\'s house', icon: 'weaver', steps: shop(220, 24) },
  tailor: { name: 'Tailor\'s shop', icon: 'tailor', steps: shop(240, 24) },
  pastry: { name: 'Pastry shop', icon: 'pastry', steps: shop(230, 26) },
  winery: { name: 'Winery', icon: 'winery', steps: shop(260, 28) },
  joiner: { name: 'Joiner\'s workshop', icon: 'joiner', steps: shop(250, 26) },
  drying: { name: 'Drying house', icon: 'drying', steps: shop(200, 22) },
  // boat: what one boat to another village holds, a trading boat holds three times as much. load: the carts to and from the boats. About what a village of that stage makes in a day fits on all of them.
  dock: { name: 'Landing stage', icon: 'dock', steps: [{ does: 'Boats for 100 goods, trading boats for 300', shelf: 220, load: 50, boat: 100 },
    { coins: 420, planks: 50, hours: 10, does: 'Loading crane: boats for 300 goods, trading boats for 900, and carts for 120', shelf: 600, load: 120, boat: 300 },
    { coins: 3000, planks: 90, bricks: 40, hours: 14, stage: 3, does: 'Bigger boats for 600 goods, trading boats for 1,800, and carts for 200', shelf: 1200, load: 200, boat: 600 },
    { coins: 12000, planks: 150, bricks: 120, hours: 20, stage: 4, does: 'Cargo boats for 1,200 goods, trading boats for 3,600, and carts for 320', shelf: 2400, load: 320, boat: 1200 },
    { coins: 40000, planks: 260, bricks: 240, hours: 30, stage: 5, does: 'River barges for 2,500 goods, trading boats for 7,500, and carts for 500', shelf: 5000, load: 500, boat: 2500 }] },
  tradepost: { name: 'Merchant house', icon: 'tradepost', // size: how many times as much the neighbours have and buy.
    steps: [{ does: 'One trader with a cart for 40 goods', jobs: 1, load: 40, size: 1 }, { coins: 280, planks: 30, hours: 7, does: 'Two traders, each with a covered wagon for 120 goods, and neighbours trade twice as much', jobs: 2, load: 120, size: 2 },
      { coins: 1800, planks: 80, hours: 14, does: 'Three traders, each with two wagons for 350 goods, and neighbours trade five times as much as at first', jobs: 3, load: 350, size: 5 },
      { coins: 5000, planks: 140, bricks: 100, hours: 24, does: 'Four traders, each with a wagon train for 900 goods, and neighbours trade twelve times as much as at first', jobs: 4, load: 900, size: 12 }] },
  farm: { name: 'Farm', icon: 'eq_plot', steps: [{ does: 'Farmers work 3 tiles at a time, plots within 10 tiles. Room for 100 goods', reach: 10, hands: 3, tiles: 40, more: 6, keep: 100 }, { coins: 80, wood: 10, hours: 4, does: 'Farmers work 6 tiles at a time, plots within 13 tiles. Room for 180 goods', reach: 13, hands: 6, tiles: 50, more: 7.5, keep: 180 }, { coins: 200, wood: 18, hours: 6, does: 'Farmers work 10 tiles at a time, plots within 16 tiles. Room for 300 goods and a third farmer', jobs: 3, reach: 16, hands: 10, tiles: 65, more: 9, keep: 300 }] },
  barn: { name: 'Barn', icon: 'barn', steps: [{ does: 'Room for 180', room: 180, load: 50, pace: 1.3 }, { coins: 110, wood: 18, hours: 7, does: 'Room for 450, bigger and faster carts', room: 450, load: 80, pace: 1.5 }, { coins: 240, planks: 30, hours: 9, does: 'Room for 900, bigger and faster carts, and a third carrier', jobs: 3, room: 900, load: 120, pace: 1.7 }, { coins: 1500, planks: 40, bricks: 24, hours: 12, stage: 3, does: 'Room for 1,500, bigger and faster carts, and a fourth carrier', jobs: 4, room: 1500, load: 160, pace: 1.9 },
    { coins: 12000, planks: 140, bricks: 120, hours: 20, stage: 4, know: 'barns1', does: 'Room for 5,000, and bigger carts', jobs: 4, room: 5000, load: 260, pace: 2.1 },
    { coins: 40000, planks: 240, bricks: 240, hours: 30, stage: 5, know: 'barns2', does: 'Room for 12,000, and the biggest carts', jobs: 4, room: 12000, load: 420, pace: 2.3 }] },
  shop: { name: 'Farm shop', icon: 'shop', steps: [{ does: 'Room for 80 goods', shelf: 80, serves: 1 }, { coins: 160, wood: 16, hours: 6, does: 'Room for 180 goods, 2 customers served at once, more customers', shelf: 180, serves: 2 }, { coins: 1200, planks: 40, hours: 10, stage: 3, does: 'Market hall: room for 360 goods, 3 customers served at once, many more customers, and a third seller', jobs: 3, serves: 3, shelf: 360 },
    // draw: how many more customers come. market: how much more can be sold before prices fall.
    { coins: 6000, planks: 60, bricks: 40, hours: 14, stage: 4, know: 'shops1', does: 'Room for 600 goods, 4 customers served at once, a third more customers, and prices fall more slowly', jobs: 3, serves: 4, shelf: 600, draw: 1.35, market: 1.3 },
    { coins: 15000, planks: 90, bricks: 80, hours: 20, stage: 4, know: 'shops1', does: 'Room for 1,000 goods, 5 customers served at once, another quarter more customers, and prices fall slower still', jobs: 3, serves: 5, shelf: 1000, draw: 1.7, market: 1.7 }] },
  // basket: how much more one customer takes home.
  farmersmarket: { name: 'Farmers market', icon: 'market', steps: [{ does: 'Sells like the shop did until the stalls are up', jobs: 3, serves: 5, shelf: 1000, draw: 1.7, market: 1.7 },
    { coins: 50000, planks: 160, bricks: 160, hours: 30, stage: 5, know: 'shops2', does: 'Room for 3,000 goods, 8 sellers, a third more customers who buy almost four times as much each, and prices fall much more slowly', jobs: 8, serves: 5, shelf: 3000, draw: 2.3, market: 9, basket: 3.8 }] },
  // hold: water a day, about one for each tile. pump: how far away a farm or its fields may be. fill: hours to fill a can.
  well: { name: 'Well', icon: 'well', steps: [{ does: '120 water a day, for farms within 12 tiles', pump: 12, hold: 120, fill: 0.12 }, { name: 'Pump', coins: 130, wood: 8, hours: 5, does: 'Pump: 260 water a day, for farms within 16 tiles. Cans fill faster', pump: 16, hold: 260, fill: 0.08 }, { name: 'Deep well', coins: 320, planks: 20, hours: 8, does: 'Deep well: 500 water a day, for farms within 22 tiles. Cans fill faster still', pump: 22, hold: 500, fill: 0.05 }] },
  // teach: how many times as many points a teacher brings.
  school: { name: 'School', icon: 'school', steps: [{ does: 'A teacher brings one or two points a day', teach: 1 }, { name: 'Large school', coins: 6000, planks: 80, bricks: 60, hours: 16, stage: 4, does: 'Teachers bring twice as many points', teach: 2 },
    { name: 'Academy', coins: 25000, planks: 160, bricks: 120, hours: 24, stage: 5, does: 'Teachers bring three times as many points as at first', teach: 3 }] },
  yard: { name: 'Builders\' yard', icon: 'yard', steps: [{ does: 'Builds at normal speed', pace: 1 }, { coins: 120, wood: 6, hours: 3, does: 'Builds twice as fast', pace: 2 }, { coins: 280, wood: 14, hours: 5, does: 'Builds three times as fast', pace: 3 }] },
};
export const SEEDS = [{ does: 'Normal harvest', more: 1 }, { coins: 110, does: 'A quarter more', more: 1.25 }, { coins: 320, does: 'Half as much again', more: 1.5 },
  { coins: 3000, stage: 4, know: 'seeds1', does: 'Three quarters more', more: 1.75 }, { coins: 10000, stage: 5, know: 'seeds2', does: 'Twice as much', more: 2 }];

export const tool = (b, key) => TOOLS[key].steps[b?.tools?.[key] ?? 0];
/** How many tiles one farmer of this farm manages without anything left waiting. Measured in play, better tools help a lot. */
export const manages = (b) => { const { tiles, more } = step(b), t = b.tools ?? {}; return Math.round((tiles + more * ((t.spade ?? 0) + (t.can ?? 0) + (t.sickle ?? 0))) / 5) * 5; };
export const cartOf = (barn) => CARTS[barn?.tools?.cart ?? 0];
export const works = (type) => WORKS[type] ?? (BUILDINGS[type]?.fields ? WORKS.farm : null);
export const step = (b) => works(b.type)?.steps[b.level ?? 0] ?? {};
