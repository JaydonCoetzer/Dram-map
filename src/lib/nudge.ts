import { NEWS_ENDS } from './news';
import { readLocal, writeLocal, type Personal, type ShelfItem } from './shelf';
import { ENOUGH, nextRound, type Rated } from './taste';
import { duelsOf, nextPair } from './versus';
import type { Whisky } from './whisky';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** After one question, how long until the next, and how long when they say not now. */
const REST = 3 * DAY;
const LONG_REST = 14 * DAY;
/** A question stays for the rest of the visit, or until it is answered. */
const STAYS = 8 * HOUR;
/** How long to leave a bottle alone after saving it, and after "Not yet". */
const SETTLE = 2 * DAY;
const NOT_YET = 30 * DAY;
/** Someone counts as returning when their list has something from an earlier day. */
const RETURNING = 12 * HOUR;
/** A few comparisons say enough. After these, we stop asking for them here. */
const FEW_PAIRS = 6;

export type Ask = { kind: 'tried' | 'known' | 'pair' | 'new'; keys: string[]; at: number };
export type Nudge = {
  /** When we first knew about each bottle on their list. */
  since: Record<string, number>;
  /** Bottles they have not tried yet, and when to ask again. */
  later: Record<string, number>;
  /** Ask nothing before this. */
  quiet: number;
  ask: Ask | null;
  last?: Ask['kind'];
  lastNew?: number;
};
type Known = {
  all: Whisky[];
  byKey: Map<string, Whisky>;
  shelf: Record<string, ShelfItem>;
  rated: Rated[];
  notHad: string[];
};

const KEY = 'dm_nudge';

/** Read as the site opens. Bottles already on the list before this feature count as there from an earlier day. */
export function loadNudge(): Nudge {
  const saved = readLocal<Nudge>(KEY);
  if (saved?.since) return saved;
  const since: Nudge['since'] = {};
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith('wk_')) for (const key of Object.keys(readLocal<Partial<Personal>>(k)?.shelf ?? {})) since[key] = 0;
  } catch {
    // Storage is off, and then nothing below is asked either.
  }
  return { since, later: {}, quiet: 0, ask: null };
}
export const saveNudge = (n: Nudge) => writeLocal(KEY, n);

/** Is the question from earlier still worth asking? */
const stands = (ask: Ask, { byKey, shelf, notHad }: Known) =>
  ask.keys.every((k) => byKey.has(k)) &&
  (ask.kind === 'pair'
    ? ask.keys.every((k) => (shelf[k]?.stars ?? 0) >= 4)
    : ask.keys.every((k) => !shelf[k]?.stars && !notHad.includes(k)));

/** Works out the one thing to ask on the home page now, if anything. */
export function nextNudge(n: Nudge, known: Known, now = Date.now()): Nudge {
  const { all, shelf, rated, notHad, byKey } = known;
  const since = Object.fromEntries(Object.keys(shelf).map((k) => [k, n.since[k] ?? now]));
  const next: Nudge = { ...n, since };
  if (n.ask && now - n.ask.at < STAYS && stands(n.ask, known)) return next;
  next.ask = null;
  if (now < n.quiet || !Object.values(since).some((t) => now - t > RETURNING)) return next;
  // The message about the new quiz comes first. One thing at a time.
  if (now < NEWS_ENDS && !readLocal('potstill_news')) return next;

  const asks: Ask[] = [];
  const tried = Object.entries(shelf)
    .filter(([k, i]) => (i.want || i.have) && !i.stars && byKey.has(k) && now - since[k] > SETTLE && now > (n.later[k] ?? 0))
    // One they own, then the one saved longest ago.
    .sort(([a, x], [b, y]) => +!!y.have - +!!x.have || since[a] - since[b])[0];
  if (tried) asks.push({ kind: 'tried', keys: [tried[0]], at: now });
  if (rated.length < ENOUGH) {
    const w = nextRound(all, (k) => !!shelf[k] || notHad.includes(k), 1)[0];
    if (w) asks.push({ kind: 'known', keys: [w.key], at: now });
  }
  const pair = duelsOf(shelf).length < FEW_PAIRS ? nextPair(rated, shelf, 3) : null;
  if (pair) asks.push({ kind: 'pair', keys: pair.map((w) => w.key), at: now });
  if (rated.length >= ENOUGH && now - (n.lastNew ?? 0) > LONG_REST) asks.push({ kind: 'new', keys: [], at: now });

  const ask = asks.find((a) => a.kind !== n.last) ?? asks[0];
  if (!ask) return next;
  return { ...next, ask, last: ask.kind, quiet: now + REST, ...(ask.kind === 'new' && { lastNew: now }) };
}

export const answered = (n: Nudge): Nudge => ({ ...n, ask: null });
export const notNow = (n: Nudge, now = Date.now()): Nudge => ({ ...n, ask: null, quiet: now + LONG_REST });
export const notYet = (n: Nudge, key: string, now = Date.now()): Nudge => ({ ...n, ask: null, later: { ...n.later, [key]: now + NOT_YET } });
