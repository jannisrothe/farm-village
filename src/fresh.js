// Fresh food perishes. Every pile remembers when its parts were harvested or cooked: lots of [hour, how much], oldest first.
// Whatever leaves a pile is taken from the oldest lot. A lot that is too old goes bad and is thrown away. Jars, flour and cloth keep for good.
import { GOODS } from './data.js';
import { knows } from './town.js';

const DAY = 24, NEAR = 3; // lots from about the same hours count as one
const keeps = (s, good) => (GOODS[good]?.keeps ?? Infinity) * DAY * (knows(s, 'cellars') ? 1.5 : 1);
const total = (lots) => lots.reduce((n, l) => n + l[1], 0);

function add(lots, at, n) {
  if (n <= 1e-6) return;
  const same = lots.find((l) => Math.abs(l[0] - at) < NEAR);
  if (same) { same[0] = (same[0] * same[1] + at * n) / (same[1] + n); same[1] += n; } else lots.push([at, n]);
  lots.sort((a, b) => a[0] - b[0]);
}
/** The lots of a pile. What was taken since the last look is missing from the oldest ones, what nobody noted counts as fresh. */
export function lotsOf(s, pile) {
  const lots = pile.lots ??= [];
  let gone = total(lots) - pile.n;
  while (gone > 1e-6 && lots.length) { const n = Math.min(gone, lots[0][1]); lots[0][1] -= n; gone -= n; if (lots[0][1] <= 1e-6) lots.shift(); }
  add(lots, s.hour, -gone);
  return lots;
}
/** Puts goods on a pile. at: when they were harvested or cooked. */
export function lay(s, good, pile, n, q, at = s.hour) {
  if (n <= 0) return;
  if (GOODS[good].keeps) add(lotsOf(s, pile), at, n);
  pile.q = (pile.q * pile.n + q * n) / (pile.n + n); pile.n += n;
}
/** How old the next goods from this pile are, so that they don't get younger on the way. */
export function ageOf(s, good, pile, n) {
  if (!GOODS[good].keeps) return undefined;
  let left = n, hours = 0;
  for (const [at, some] of lotsOf(s, pile)) { const m = Math.min(left, some); hours += at * m; left -= m; if (left <= 1e-6) break; }
  return n - left > 1e-6 ? hours / (n - left) : s.hour;
}
/** How much of a pile goes bad within these hours. */
export const badIn = (s, good, pile, hours = DAY) => (GOODS[good].keeps && pile?.n > 0 ? total(lotsOf(s, pile).filter(([at]) => at + keeps(s, good) <= s.hour + hours)) : 0);
/** Throws away what is too old, everywhere in a village. */
export function perish(s) {
  for (const piles of [s.goods, ...s.buildings.flatMap((b) => [b.store, b.landed, b.table])]) for (const [good, pile] of Object.entries(piles ?? {})) {
    const bad = badIn(s, good, pile, 0);
    if (bad <= 0) continue;
    pile.lots = pile.lots.filter(([at]) => at + keeps(s, good) > s.hour); pile.n = total(pile.lots);
    (s.spoiled ??= {})[good] = (s.spoiled[good] ?? 0) + bad;
  }
}
