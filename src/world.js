// The valley holds up to four villages. Each has its own people, buildings, plots and barn.
// Everything else (land, coins, time, knowledge, the farm shop) belongs to the valley as a whole.
const SHARED = ['version', 'hour', 'coins', 'next', 'order', 'stage', 'goal', 'ground', 'plants', 'chop', 'young', 'stay', 'seeds', 'made', 'prices', 'asks', 'hold', 'points', 'learned', 'studies', 'orders', 'trust', 'copied', 'glut',
  'visitors', 'guest', 'name', 'served', 'missed', 'gift', 'today', 'yesterday', 'known', 'wish', 'wait', 'innWait', 'lastMerchant', 'why', 'soldToday', 'soldYesterday', 'firsts', 'until', 'event', 'lastEvent', 'nextEvent', 'feast', 'party', 'evening', 'quiet', 'priced', 'seen', 'boats', 'ships', 'bulk', 'wonders', 'market', 'farFrom', 'guide', 'taught', 'hide', 'shown', 'tasks', 'villages'];
const OWN = ['id', 'place', 'title', 'character', 'buildings', 'plots', 'people', 'goods', 'wood', 'planks', 'clay', 'bricks', 'route', 'rules', 'plan', 'surplus', 'haste'];
const lists = new Set();
/** Forgets which chores could not be reached. */
export const forget = () => { for (const l of lists) { const set = l.deref(); if (set) set.clear(); else lists.delete(l); } };

/** One village. Shared things are read from and written to the valley, so rules never need to know the difference. */
export class Village {
  constructor(world, own) {
    const lost = new Set();
    lists.add(new WeakRef(lost));
    Object.defineProperties(this, { world: { value: world }, lost: { value: lost } });
    Object.assign(this, own);
  }
  toJSON() { return { ...this.world, villages: this.world.villages.map((v) => ({ ...v })) }; }
}
for (const k of SHARED) Object.defineProperty(Village.prototype, k, { get() { return this.world[k]; }, set(value) { this.world[k] = value; } });

/** Turns saved data into living villages and returns the first one. */
export function wake(data) {
  const world = { ...data };
  world.villages = data.villages.map((own) => new Village(world, own));
  return world.villages[0];
}
/** A valley with one village, from the time when there was only one. */
export function single(s, place, title) {
  const own = { id: 1, place, title, character: null }, world = {};
  for (const [k, value] of Object.entries(s)) (OWN.includes(k) ? own : world)[k] = value;
  return { ...world, villages: [own] };
}
