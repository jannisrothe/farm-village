import { BUILDINGS } from './data.js';
// Everything that can be made better: tools per farm, seeds and buildings.
// Tools and seeds are bought and work at once. Buildings need a builder's time.
export const TOOLS = {
  spade: { name: 'Spade', steps: [
    { name: 'Spade', icon: 'eq_spade', does: 'Digs and sows by hand' },
    { name: 'Steel spade', icon: 'eq_spade', coins: 45, does: 'Digs and sows 40% faster', speed: 0.6 },
    { name: 'Seed drill', icon: 'eq_drill', coins: 170, wood: 6, does: 'Digs and sows three times as fast', speed: 0.33 }] },
  can: { name: 'Watering', steps: [
    { name: 'Watering can', icon: 'icon_can', does: 'Waters one tile at a time', tiles: 1 },
    { name: 'Copper can', icon: 'eq_can', coins: 50, does: 'Waters 2 tiles at a time', tiles: 2 },
    { name: 'Water barrel', icon: 'eq_barrel', coins: 190, wood: 8, does: 'Waters 5 tiles at a time', tiles: 5 }] },
  sickle: { name: 'Harvesting', steps: [
    { name: 'By hand', icon: 'icon_hand', does: 'Picks every plant by hand' },
    { name: 'Sickle', icon: 'eq_sickle', coins: 45, does: 'Harvests 40% faster', speed: 0.6 },
    { name: 'Scythe', icon: 'eq_scythe', coins: 160, does: 'Harvests three times as fast', speed: 0.33 }] },
  cart: { name: 'Carrying', steps: [
    { name: 'Small cart', icon: 'eq_basket', does: 'Carries 16', load: 16 },
    { name: 'Hand cart', icon: 'eq_cart', coins: 60, wood: 4, does: 'Carries 30', load: 30 },
    { name: 'Big cart', icon: 'eq_cart', coins: 200, wood: 12, does: 'Carries 50, a little faster', load: 50, pace: 1.2 }] },
};
// level 0 is how it is built. hours: work for one builder.
const shop = (coins, planks) => [{ does: 'Room for 2 people', places: 2, speed: 1 }, { coins, planks, hours: 6, does: 'Room for 3 people, a quarter faster', places: 3, speed: 0.75 }];
export const WORKS = {
  inn: { name: 'Village inn', icon: 'inn', steps: shop(100, 10) },
  lodge: { name: 'Woodcutter\'s lodge', icon: 'lodge', steps: shop(110, 12) },
  sawmill: { name: 'Sawmill', icon: 'sawmill', steps: shop(150, 16) },
  mill: { name: 'Windmill', icon: 'mill', steps: shop(190, 20) },
  bakery: { name: 'Bakery', icon: 'bakery', steps: shop(190, 20) },
  marketinn: { name: 'Market inn', icon: 'marketinn', steps: [{ does: 'Room for 3 people', places: 3, speed: 1 }, { coins: 230, planks: 26, hours: 6, does: 'Room for 4 people, a quarter faster', places: 4, speed: 0.75 }] },
  picklehouse: { name: 'Pickle house', icon: 'picklehouse', steps: shop(190, 20) },
  orchard: { name: 'Orchard house', icon: 'orchard', steps: shop(230, 26) },
  claypit: { name: 'Clay pit', icon: 'claypit', steps: shop(90, 10) },
  brickworks: { name: 'Brickworks', icon: 'brickworks', steps: shop(200, 22) },
  weaver: { name: 'Weaver\'s house', icon: 'weaver', steps: shop(220, 24) },
  tailor: { name: 'Tailor\'s shop', icon: 'tailor', steps: shop(240, 24) },
  pantry: { name: 'Pantry', icon: 'pantry', steps: [{ does: 'Room for 80 goods', shelf: 80 }, { coins: 200, planks: 24, hours: 7, does: 'Room for 180 goods', shelf: 180 }] },
  pastry: { name: 'Pastry shop', icon: 'pastry', steps: shop(230, 26) },
  winery: { name: 'Winery', icon: 'winery', steps: shop(260, 28) },
  joiner: { name: 'Joiner\'s workshop', icon: 'joiner', steps: shop(250, 26) },
  drying: { name: 'Drying house', icon: 'drying', steps: shop(200, 22) },
  dock: { name: 'Landing stage', icon: 'dock', steps: [{ does: 'Boats for 40 goods', places: 1, shelf: 90, load: 34, boat: 40 }, { coins: 420, planks: 50, hours: 10, does: 'Loading crane: boats for 100 goods, work for a second carrier', places: 2, shelf: 220, load: 48, boat: 100 }] },
  farm: { name: 'Farm', icon: 'eq_plot', steps: [{ does: '2 farmers, plots within 10 tiles', reach: 10, places: 2 }, { coins: 80, wood: 10, hours: 4, does: '4 farmers, plots within 13 tiles', reach: 13, places: 4 }, { coins: 200, wood: 18, hours: 6, does: '6 farmers, plots within 16 tiles', reach: 16, places: 6 }] },
  barn: { name: 'Barn', icon: 'barn', steps: [{ does: 'Room for 120, work for 3 carriers', room: 120, places: 3, load: 24 }, { coins: 110, wood: 18, hours: 7, does: 'Room for 300, work for 5 carriers with bigger carts', room: 300, places: 5, load: 34 }] },
  shop: { name: 'Farm shop', icon: 'shop', steps: [{ does: 'Room for 80 goods, work for 1 seller', shelf: 80, places: 1 }, { coins: 160, wood: 16, hours: 6, does: 'Room for 180 goods, work for 2 sellers, more customers', shelf: 180, places: 2 }, { coins: 480, planks: 40, hours: 10, does: 'Market hall: room for 360 goods, work for 3 sellers, many more customers', places: 3, shelf: 360 }] },
  well: { name: 'Well', icon: 'well', steps: [{ does: 'Water for homes nearby' }, { coins: 130, wood: 8, hours: 5, does: 'Pump: fields within 9 tiles dry out half as fast', pump: 9 }] },
  yard: { name: 'Builders\' yard', icon: 'yard', steps: [{ does: 'Work for 1 builder', places: 1 }, { coins: 120, wood: 6, hours: 3, does: 'Work for 2 builders', places: 2 }, { coins: 280, wood: 14, hours: 5, does: 'Work for 3 builders', places: 3 }] },
};
export const SEEDS = [{ does: 'Normal harvest', more: 1 }, { coins: 110, does: 'A quarter more', more: 1.25 }, { coins: 320, does: 'Half as much again', more: 1.5 }];

export const tool = (b, key) => TOOLS[key].steps[b?.tools?.[key] ?? 0];
export const works = (type) => WORKS[type] ?? (BUILDINGS[type]?.fields ? WORKS.farm : null);
export const step = (b) => works(b.type)?.steps[b.level ?? 0] ?? {};
