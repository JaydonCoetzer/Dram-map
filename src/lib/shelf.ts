import type { Quiz } from './quiz';
import { MERGED, toKey, type Imported } from './whisky';

export type ShelfItem = { stars?: number; want?: boolean; have?: boolean; note?: string; /** Flavour wheel slugs. */ tastes?: string[]; /** Other bottles it was put next to: 1 if this one was chosen, 0 if it was too close to call. */ versus?: Record<string, 0 | 1>; /** Place in their top 5, 1 is best. */ top?: number };

/** Everything personal: kept on this device, and in Supabase once signed in. */
export type Personal = {
  shelf: Record<string, ShelfItem>;
  quiz: Quiz | null;
  imports: Imported[];
  /** Changes not yet confirmed by Supabase. Always empty for guests. */
  unsaved: { shelf: string[]; profile: boolean };
};

export const emptyPersonal = (): Personal => ({
  shelf: {},
  quiz: null,
  imports: [],
  unsaved: { shelf: [], profile: false },
});

export const isEmptyItem = (i: ShelfItem | undefined) => !i || (!i.stars && !i.want && !i.have && !i.note?.trim() && !i.tastes?.length);

/** Pressing the star you already gave takes the rating away. */
export const toggleStars = (current: number | undefined, pressed: number) =>
  current === pressed ? undefined : pressed;

/* ---------- this device ---------- */

export const readLocal = <T>(key: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
};
export const writeLocal = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const GUEST_KEY = 'wk_guest';
export const userKey = (id: string) => `wk_user_${id}`;

export function loadPersonal(key: string): Personal | null {
  const saved = readLocal<Partial<Personal>>(key);
  if (!saved) return null;
  const personal = { ...emptyPersonal(), ...saved };
  const shelf = { ...personal.shelf };
  for (const [old, now] of Object.entries(MERGED)) {
    if (!shelf[old]) continue;
    shelf[now] = { ...shelf[old], ...shelf[now] };
    delete shelf[old];
  }
  return { ...personal, shelf };
}

/**
 * Forgets everything this site keeps in the browser for someone without an account, so the next page they see is a
 * first visit. Other sites can share this address's storage, so only our own names are touched. False if it is blocked.
 */
export function startFresh() {
  try {
    for (const store of [localStorage, sessionStorage])
      for (const key of Object.keys(store)) if (/^(dm_|potstill_)/.test(key)) store.removeItem(key);
  } catch {
    return false;
  }
  // Emptied and not removed, so other open tabs hear about it and do not write the old list back.
  return writeLocal(GUEST_KEY, emptyPersonal());
}

/** The first site showed these six as liked until the visitor rated something. */
const FIRST_SITE_LIKES = [
  'BenRiach 12',
  'Jameson',
  'Aberlour 12',
  'Glenfiddich 12',
  'Glenfiddich 15',
  'Glenmorangie 10 Original',
];

type FirstSite = {
  rate: Record<string, number> | null;
  shelf: Record<string, ShelfItem> | null;
  quiz: Quiz | null;
  imports: Imported[] | null;
};

/** Converts what the first version of the site kept in the browser. */
export function convertFirstSite(old: FirstSite): Personal {
  const rate = old.rate ?? Object.fromEntries(FIRST_SITE_LIKES.map((n) => [toKey(n), 1]));
  const shelf: Personal['shelf'] = {};
  for (const key of new Set([...Object.keys(rate), ...Object.keys(old.shelf ?? {})])) {
    const item = { ...old.shelf?.[key] };
    // It kept likes apart from stars. A like without stars was shown as 4 stars.
    item.stars ??= rate[key] === 1 ? 4 : rate[key] === -1 ? 2 : undefined;
    if (!isEmptyItem(item)) shelf[key] = item;
  }
  return { ...emptyPersonal(), shelf, quiz: old.quiz, imports: old.imports ?? [] };
}

/** Loads guest data. On the first run it carries over anything saved by the first site. */
export function loadGuest(): Personal {
  const saved = loadPersonal(GUEST_KEY);
  if (saved) return saved;
  // The first site always wrote dm_big, so its absence means a new visitor.
  const returning = readLocal('dm_big') != null;
  const guest = returning
    ? convertFirstSite({
        rate: readLocal('dm_rate'),
        shelf: readLocal('dm_shelf'),
        quiz: readLocal('dm_quiz'),
        imports: readLocal('dm_import'),
      })
    : emptyPersonal();
  writeLocal(GUEST_KEY, guest);
  return guest;
}

/* ---------- joining up on sign-in ---------- */

/**
 * Account data wins, except for changes this device has not managed to save yet.
 * Guest data only fills gaps, and everything it adds is marked to be saved.
 */
export function mergeOnSignIn(
  remote: Pick<Personal, 'shelf' | 'quiz' | 'imports'>,
  cached: Personal | null,
  guest: Personal,
): Personal {
  const shelf = { ...remote.shelf };
  const unsavedShelf = new Set<string>();
  for (const key of cached?.unsaved.shelf ?? []) {
    const item = cached!.shelf[key];
    if (item) shelf[key] = item;
    else delete shelf[key];
    unsavedShelf.add(key);
  }
  for (const [key, item] of Object.entries(guest.shelf)) {
    if (isEmptyItem(item) || unsavedShelf.has(key)) continue;
    const mine = shelf[key];
    const joined = { ...item, ...Object.fromEntries(Object.entries(mine ?? {}).filter(([, v]) => v)) };
    if (mine && (Object.keys(joined) as (keyof ShelfItem)[]).every((k) => (joined[k] || undefined) === (mine[k] || undefined)))
      continue;
    shelf[key] = joined;
    unsavedShelf.add(key);
  }
  const base = cached?.unsaved.profile ? cached : remote;
  const known = new Set(base.imports.map((i) => toKey(i.name)));
  const extra = guest.imports.filter((i) => !known.has(toKey(i.name)));
  return {
    shelf,
    quiz: base.quiz ?? guest.quiz,
    imports: [...base.imports, ...extra],
    unsaved: {
      shelf: [...unsavedShelf],
      profile: !!cached?.unsaved.profile || extra.length > 0 || (!base.quiz && !!guest.quiz),
    },
  };
}

/* ---------- finding what was saved ---------- */

/** The lists on the My list page. "Liked" is 4 or 5 stars, the same as everywhere else. */
export const LISTS = [
  { id: 'all', name: 'All', has: (i: ShelfItem) => !isEmptyItem(i), empty: 'Nothing saved yet.' },
  { id: 'top', name: 'Top 5', has: (i: ShelfItem) => !!i.top && (i.stars ?? 0) >= 4, empty: 'Your five favourites, in order. Give a whisky 4 or 5 stars and you can add it here.' },
  { id: 'liked', name: 'Liked', has: (i: ShelfItem) => (i.stars ?? 0) >= 4, empty: 'Whiskeys you give 4 or 5 stars show up here.' },
  { id: 'want', name: 'Want to try', has: (i: ShelfItem) => !!i.want, empty: 'Tap the heart on any bottle to add it here.' },
  { id: 'rated', name: 'Rated', has: (i: ShelfItem) => !!i.stars, empty: 'Open a whisky and tap a star to see it here.' },
  { id: 'own', name: 'I own it', has: (i: ShelfItem) => !!i.have, empty: 'Own a bottle? Open it and tap I own it.' },
] as const;

export const LIST_SORTS = [
  { key: 'new', title: 'Last saved' },
  { key: 'stars', title: 'My stars: high to low' },
  { key: 'name', title: 'Name: A to Z' },
  { key: 'low', title: 'Price: low to high' },
  { key: 'high', title: 'Price: high to low' },
  { key: 'smoky', title: 'Smokiest first' },
  { key: 'gentle', title: 'Gentlest first' },
] as const;
export type ListSort = (typeof LIST_SORTS)[number]['key'];

/** Every saved whisky, the last one added first. */
export const savedWhiskies = <W>(shelf: Record<string, ShelfItem>, byKey: Map<string, W>): W[] =>
  Object.keys(shelf)
    .filter((k) => !isEmptyItem(shelf[k]))
    .reverse()
    .flatMap((k) => byKey.get(k) ?? []);
