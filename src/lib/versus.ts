import type { ShelfItem } from './shelf';
import type { Rated } from './taste';
import { distance, isPlaced, type Whisky } from './whisky';

/** How many bottles need 4 or 5 stars before we ask which of two is better. */
export const MANY = 4;
/** How many pairs to ask about in a row. */
export const PAIRS = 5;

type Shelf = Record<string, ShelfItem>;
/** `won` is 1 when `a` was chosen over `b`, and 0 when it was too close to call. */
type Duel = { a: string; b: string; won: 0 | 1 };

const liked = (i: ShelfItem | undefined) => (i?.stars ?? 0) >= 4;

/** Every answer that still counts: both bottles still have 4 or 5 stars. */
export const duelsOf = (shelf: Shelf): Duel[] =>
  Object.entries(shelf).flatMap(([a, item]) =>
    liked(item) ? Object.entries(item.versus ?? {}).flatMap(([b, won]) => (liked(shelf[b]) ? [{ a, b, won }] : [])) : [],
  );

/** Up to 0.6 of a star more or less for bottles that were chosen, or passed over, in favour of another they like. */
export function edges(shelf: Shelf): Map<string, number> {
  const net = new Map<string, { sum: number; n: number }>();
  const add = (key: string, by: number) => {
    const at = net.get(key) ?? { sum: 0, n: 0 };
    net.set(key, { sum: at.sum + by, n: at.n + 1 });
  };
  for (const { a, b, won } of duelsOf(shelf)) {
    add(a, won);
    add(b, -won);
  }
  return new Map([...net].map(([k, { sum, n }]) => [k, (0.6 * sum) / (n + 1)]));
}

/** The changes to save when `winner` is chosen over `loser`, or when neither is. A pair is only ever noted once. */
export function answer(shelf: Shelf, winner: string, loser: string, won: 0 | 1): [string, ShelfItem][] {
  const { [winner]: before, ...rest } = shelf[loser]?.versus ?? {};
  return [
    [winner, { versus: { ...shelf[winner]?.versus, [loser]: won } }],
    ...(before === undefined ? [] : [[loser, { versus: rest }] as [string, ShelfItem]]),
  ];
}

/**
 * The next two to choose between: about as well liked as each other, but different in taste, because that says most.
 * Leaves out pairs already answered, and those that follow from other answers.
 */
export function nextPair(rated: Rated[], shelf: Shelf, least = MANY): [Whisky, Whisky] | null {
  const list = rated.filter((r) => r.stars >= 4);
  if (list.length < least) return null;
  const duels = duelsOf(shelf);
  const asked = new Map<string, number>();
  const met = new Set<string>();
  const beat = new Map<string, string[]>();
  for (const { a, b, won } of duels) {
    for (const k of [a, b]) asked.set(k, (asked.get(k) ?? 0) + 1);
    met.add(`${a} ${b}`).add(`${b} ${a}`);
    if (won) beat.set(a, [...(beat.get(a) ?? []), b]);
  }
  const below = new Map<string, Set<string>>();
  for (const { w } of list) {
    const seen = new Set<string>();
    const todo = [...(beat.get(w.key) ?? [])];
    for (let k = todo.pop(); k; k = todo.pop()) {
      if (seen.has(k)) continue;
      seen.add(k);
      todo.push(...(beat.get(k) ?? []));
    }
    below.set(w.key, seen);
  }
  let best: { pair: [Whisky, Whisky]; cost: number } | null = null;
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]];
      const [ka, kb] = [a.w.key, b.w.key];
      if (met.has(`${ka} ${kb}`) || below.get(ka)!.has(kb) || below.get(kb)!.has(ka)) continue;
      const apart = isPlaced(a.w) && isPlaced(b.w) ? Math.min(distance(a.w, b.w), 50) / 50 : 0;
      const cost = Math.abs(a.score - b.score) * 1.5 + ((asked.get(ka) ?? 0) + (asked.get(kb) ?? 0)) * 0.35 - apart;
      if (!best || cost < best.cost - 1e-9) best = { pair: [a.w, b.w], cost };
    }
  return best?.pair ?? null;
}

/** What the choices have in common, once there are enough to tell. */
export function leaning(shelf: Shelf, byKey: Map<string, Whisky>): string | null {
  const sides = { smoky: [0, 0], rich: [0, 0] };
  for (const { a, b, won } of duelsOf(shelf)) {
    const [x, y] = [byKey.get(a), byKey.get(b)];
    if (!won || !x || !y || !isPlaced(x) || !isPlaced(y)) continue;
    for (const side of ['smoky', 'rich'] as const) if (Math.abs(x[side] - y[side]) >= 12) sides[side][x[side] > y[side] ? 0 : 1]++;
  }
  const says = (['smoky', 'rich'] as const).flatMap((side) => {
    const [more, less] = sides[side];
    const most = Math.max(more, less);
    if (most < 3 || most / (more + less) < 0.7) return [];
    return { word: side === 'smoky' ? (more > less ? 'smokier' : 'gentler') : more > less ? 'richer' : 'lighter' };
  });
  if (!says.length) return null;
  return `Between two you like, you mostly pick the ${says.map((s) => s.word).join(' or ')} one.`;
}
