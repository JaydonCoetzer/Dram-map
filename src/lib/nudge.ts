import { NEWS_ENDS } from './news';
import { readLocal, writeLocal, type Personal, type ShelfItem } from './shelf';
import type { Whisky } from './whisky';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** After asking once, how long until we ask again, and how long when they say not now. */
const REST = 7 * DAY;
const LONG_REST = 21 * DAY;
/** The question stays for the rest of the visit, or until it is answered. */
const STAYS = 8 * HOUR;
/** Someone counts as returning when their list has something from an earlier day. */
const RETURNING = 12 * HOUR;

/** The home page asks people who come back if they have tried a new whisky. This is when it did, and when it may again. */
export type Nudge = {
  /** When we first knew they had a list. Null while it is empty. */
  since: number | null;
  /** When the question that is still open was first shown. */
  open: number | null;
  /** Ask nothing before this. */
  quiet: number;
};

const KEY = 'dm_tried';

/** Read as the site opens. A list that is there already counts as being from an earlier day. */
export function loadNudge(): Nudge {
  const saved = readLocal<Nudge>(KEY);
  if (saved) return saved;
  let had = false;
  try {
    had = Object.keys(localStorage).some((k) => k.startsWith('wk_') && Object.keys(readLocal<Partial<Personal>>(k)?.shelf ?? {}).length > 0);
  } catch {
    // Storage is off, and then we do not ask either.
  }
  return { since: had ? 0 : null, open: null, quiet: 0 };
}
export const saveNudge = (n: Nudge) => writeLocal(KEY, n);

export function nextNudge(n: Nudge, shelf: Record<string, ShelfItem>, now = Date.now()): Nudge {
  const since = Object.keys(shelf).length ? (n.since ?? now) : null;
  if (since === null) return { ...n, since, open: null };
  if (n.open && now - n.open < STAYS) return { ...n, since };
  // The message about the new quiz comes first. One thing at a time.
  const news = now < NEWS_ENDS && !readLocal('potstill_news');
  if (now < n.quiet || now - since < RETURNING || news) return { ...n, since, open: null };
  return { since, open: now, quiet: now + REST };
}
export const answered = (n: Nudge): Nudge => ({ ...n, open: null });
export const notNow = (n: Nudge, now = Date.now()): Nudge => ({ ...n, open: null, quiet: now + LONG_REST });

/** The bottles it is most likely to be: those they wanted to try or own, without stars yet. Longest saved first. */
export const likelyTried = (shelf: Record<string, ShelfItem>, byKey: Map<string, Whisky>, most = 3) =>
  Object.entries(shelf)
    .filter(([, i]) => (i.want || i.have) && !i.stars)
    .flatMap(([k]) => byKey.get(k) ?? [])
    .slice(0, most);
