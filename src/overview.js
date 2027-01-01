// Every upgrade of a village on one page: what stands at which level, what can be bought now, and what is at its best.
import { BUILDINGS, ROOMS, makesOf, riseOf } from './data.js';
import { upgrades, homes } from './rules.js';
import { canMoveUp } from './village.js';

export const GROUPS = ['Homes', 'Farms', 'Workshops', 'Storage, trade and village', 'Seeds'];
/** now: can be bought. learn: needs knowledge first. short: something is missing. later: opens with a later stage. busy: being built. best: nothing left. */
export const stateOf = (u) => (u.work ? 'busy' : !u.next ? 'best' : u.ok ? 'now' : /as a (hamlet|village|market town|valley|trading town)/.test(u.why) ? 'later' : u.why.startsWith('Learn ') ? 'learn' : 'short');

function homeSteps(s) {
  return homes(s).filter((b) => b.built >= 1).map((b) => {
    const d = BUILDINGS[b.type], rise = riseOf(b.type), can = rise ? canMoveUp(s, b) : null;
    return { key: `home:${b.id}`, id: b.id, name: d.name, icon: b.type, level: d.tier - 1, max: 3, now: { does: `${d.name}, room for ${ROOMS[d.tier]} people` }, next: rise && { ...rise, does: `Room for ${ROOMS[d.tier + 1]} people, who want ${rise.wants}` }, ok: !!can?.ok, why: can?.why ?? null, work: b.work, same: `tier${d.tier}` };
  });
}
/** Lists that belong together, in groups. Things of the same kind and level share one entry: u is the one to buy first, n how many there are. */
export function allUpgrades(s) {
  const farm = new Map(s.buildings.filter((b) => BUILDINGS[b.type].fields).map((b) => [b.id, b.title])), typeOf = (id) => s.buildings.find((b) => b.id === id)?.type;
  const list = [...homeSteps(s).map((u) => ({ ...u, in: 'Homes' })), ...upgrades(s).map((u) => {
    const type = typeOf(u.id), [kind, , key] = u.key.split(':');
    if (kind === 'seed') return { ...u, in: 'Seeds', same: u.key };
    if (farm.has(u.id)) return { ...u, in: 'Farms', same: key ?? 'farm', at: farm.get(u.id) };
    return { ...u, in: key !== 'cart' && (makesOf({ type }) || type === 'lodge') ? 'Workshops' : 'Storage, trade and village', same: `${kind}${key ?? type}` };
  })], out = new Map();
  for (const u of list) {
    const k = `${u.in}${u.same}${u.level}${!!u.work}`, o = out.get(k);
    if (!o) out.set(k, { in: u.in, u, n: 1, at: u.at ? [u.at] : [], ready: u.ok ? 1 : 0 });
    else { o.n++; if (u.at) o.at.push(u.at); if (u.ok) { o.ready++; if (!o.u.ok) o.u = u; } }
  }
  return { rows: [...out.values()], done: list.reduce((n, u) => n + u.level, 0), all: list.reduce((n, u) => n + u.max, 0) };
}
