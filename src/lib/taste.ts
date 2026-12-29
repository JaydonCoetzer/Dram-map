import { FAMILIES, flavoursOf, slug, typeId, TYPES } from './flavours';
import type { ShelfItem } from './shelf';
import { topKeys } from './topFive';
import { edges } from './versus';
import { brand, CATALOGUE, distance, isLiqueur, isPlaced, region, smokeLevel, soldOut, type Placed, type Whisky } from './whisky';

/** How many whiskeys someone rates before we say how well another one suits them. */
export const ENOUGH = 5;

/** `score` is the stars, moved a little by which of two liked bottles they prefer, and up for their top 5. */
export type Rated = { w: Whisky; stars: number; score: number; tastes: string[]; top?: boolean };

/** Flavour slugs for a bottle: what this person tasted, or else what our notes say. */
const ours = new WeakMap<Whisky, string[]>();
export function flavourSlugs(w: Whisky) {
  let found = ours.get(w);
  if (!found) ours.set(w, (found = flavoursOf(w).map((f) => slug(f.type.name))));
  return found;
}

export const ratedOf = (shelf: Record<string, ShelfItem>, byKey: Map<string, Whisky>): Rated[] => {
  const edge = edges(shelf);
  const top = topKeys(shelf);
  return Object.entries(shelf).flatMap(([key, i]) => {
    const w = byKey.get(key);
    return w && i.stars ? [{ w, stars: i.stars, score: i.stars + (edge.get(key) ?? 0) + (top.includes(key) ? 0.5 : 0), top: top.includes(key), tastes: i.tastes?.length ? i.tastes.map(typeId) : flavourSlugs(w) }] : [];
  });
};

/** 0 to 1: how alike two whiskeys are. Place on the map counts most, then shared flavours, then where it is from. */
function alike(w: Whisky, r: Rated) {
  const near = isPlaced(w) && isPlaced(r.w) ? Math.exp(-((distance(w, r.w) / 20) ** 2)) : 0;
  const mine = flavourSlugs(w);
  const all = new Set([...mine, ...r.tastes]).size;
  const shared = all ? mine.filter((f) => r.tastes.includes(f)).length / all : 0;
  return near * 0.6 + shared * 0.25 + (region(w) === region(r.w) ? 0.15 : 0);
}

/**
 * The match in per cent: how much we expect this person to enjoy a whisky, going by what they rated before.
 * Bottles that are more alike count for more. With nothing alike, it stays near their usual rating.
 */
export function matchFor(w: Whisky, rated: Rated[]): number | null {
  if (rated.length < ENOUGH) return null;
  const like = (score: number) => Math.min(1, (score - 1) / 4);
  const usual = rated.reduce((t, r) => t + like(r.score), 0) / rated.length;
  const hold = 0.25;
  let sum = usual * hold;
  let weight = hold;
  for (const r of rated) {
    const a = alike(w, r) ** 2 * (r.top ? 1.5 : 1);
    sum += a * like(r.score);
    weight += a;
  }
  return Math.min(99, Math.max(1, Math.round((sum / weight) * 100)));
}

/** The bottle they liked that is most like this one, to explain a good match. */
export function because(w: Whisky, rated: Rated[]) {
  const best = rated
    .filter((r) => r.stars >= 4 && r.w.key !== w.key)
    .map((r) => ({ w: r.w, a: alike(w, r) }))
    .sort((a, b) => b.a - a.a)[0];
  return best && best.a > 0.45 ? best.w : null;
}

/** What the ratings say in words. Only counts something once it has come up twice. */
export function profileOf(rated: Rated[]) {
  const mean = (list: Rated[]) => list.reduce((t, r) => t + r.score, 0) / list.length;
  const usual = rated.length ? mean(rated) : 0;
  const flavours = TYPES.map(({ type }) => {
    const list = rated.filter((r) => r.tastes.includes(slug(type.name)));
    return { name: type.name, slug: slug(type.name), times: list.length, stars: list.length ? mean(list) : 0 };
  }).filter((f) => f.times > 1);
  const enjoys = flavours
    .filter((f) => f.stars >= 3.5 && f.stars >= usual)
    .sort((a, b) => b.stars - a.stars || b.times - a.times)
    .slice(0, 4);
  const avoids = flavours
    .filter((f) => f.stars <= 2.7 && f.stars < usual)
    .sort((a, b) => a.stars - b.stars)
    .slice(0, 3);

  const smoky = rated.filter((r) => ['Smoky', 'Some smoke'].includes(smokeLevel(r.w) ?? ''));
  const gentle = rated.filter((r) => smokeLevel(r.w) === 'Gentle');
  const gap = smoky.length && gentle.length ? mean(smoky) - mean(gentle) : null;
  const smoke =
    gap == null
      ? smoky.length
        ? 'You have only rated whiskeys with some smoke. Try a gentle one to compare.'
        : 'You have only rated gentle whiskeys. Try one with some smoke to compare.'
      : gap > 0.6
        ? 'You rate smoky whiskeys higher than gentle ones.'
        : gap < -0.6
          ? 'You rate gentle whiskeys higher than smoky ones.'
          : 'You enjoy smoky and gentle whiskeys about the same.';

  return { enjoys, avoids, smoke };
}

/* ---------- one after the other ---------- */

/** Bottles most people here have come across, in a mixed order so the first few already say something. */
const COMMON = [
  'jameson', 'johnniewalkerblacklabel', 'jackdaniels', 'glenfiddich12',
  'bainscapemountain', 'bells', 'laphroaig10', 'johnniewalkerredlabel',
  'glenlivet12', 'threeshipsselect', 'jimbeam', 'chivasregal12',
  'macallan12', 'talisker10', 'monkeyshoulder', 'makersmark',
  'famousgrouse', 'glenmorangie12', 'bushmillsoriginal', 'ardbeg10',
  'jbrare', 'balvenie12doublewood', 'threeships5', 'lagavulin16',
  'tullamoredew', 'grantstriplewood', 'glenfiddich15', 'woodfordreserve',
  'jamesonselectreserve', 'highlandpark12', 'johnniewalkergreenlabel', 'suntorytoki',
  'bulleitbourbon', 'singleton12', 'bowmore12', 'jura10',
  'johnniewalkerdoubleblack', 'scottishleaderoriginal', 'dalmore12', 'buffalotrace',
  'bushmillsblackbush', 'redbreast12', 'johnniewalkerbluelabel', 'boplaassinglegrain',
  'oban14', 'caolila12', 'aberlour12', 'whitehorse',
  'gentlemanjack', 'auchentoshan12', 'kilbeggan', 'hibikiharmony',
  'dewars15', 'glendronach12',
];
export const ROUND = 10;

const RANK = new Map(COMMON.map((k, i) => [k, i]));
const KNOWN_BRANDS = new Set(CATALOGUE.filter((w) => RANK.has(w.key)).map((w) => brand(w.name)));
/** Higher for bottles more people will recognise: the common ones, then their brands, then what more shops stock. */
export const fame = (w: Whisky) =>
  RANK.has(w.key)
    ? 1000 - RANK.get(w.key)!
    : (KNOWN_BRANDS.has(brand(w.name)) ? 100 : 0) +
      w.chains.length * 20 +
      (w.price && !soldOut(w) ? 10 : 0) -
      // A plain bottling has a shorter name and a lower price than the rare ones.
      w.name.length / 4 -
      Math.min(20, (w.price?.rand ?? 2000) / 500);

/** 2 for a bottle most people know, 1 for another from the same brands, 0 for the rest. */
export const known = (w: Whisky) => (RANK.has(w.key) ? 2 : KNOWN_BRANDS.has(brand(w.name)) ? 1 : 0);

/** The next bottles to ask about: common ones first, then those sold by the most shops. */
export function nextRound(all: Whisky[], done: (key: string) => boolean, count = ROUND): Whisky[] {
  const rank = new Map(COMMON.map((k, i) => [k, i]));
  const place = (w: Whisky) => rank.get(w.key) ?? 1000 - w.chains.length * 100 + (w.price ? Math.min(w.price.rand / 100, 99) : 99);
  return all
    .filter((w) => !done(w.key) && !w.imported && !isLiqueur(w))
    .sort((a, b) => place(a) - place(b))
    .slice(0, count);
}

/* ---------- badges ---------- */

/**
 * Badges are for variety and for learning. None of them counts drinks, days in a row or bottles bought,
 * because an alcohol site should not reward drinking more.
 */
export const BADGES = [
  { id: 'first', name: 'First rating', how: 'Rate your first whisky', goal: 1 },
  { id: 'notes', name: 'Note taker', how: 'Write a note on 3 whiskeys', goal: 3 },
  { id: 'nose', name: 'Good nose', how: 'Say what you tasted in 3 whiskeys', goal: 3 },
  { id: 'quiz', name: 'Know yourself', how: 'Finish the taste quiz', goal: 1 },
  { id: 'home', name: 'Home ground', how: 'Rate 3 South African whiskeys', goal: 3 },
  { id: 'smoke', name: 'Fire and calm', how: 'Rate a smoky and a gentle whisky', goal: 2 },
  { id: 'scotland', name: 'Scottish tour', how: 'Rate one from each Scottish area', goal: 3 },
  { id: 'world', name: 'World traveller', how: 'Rate whiskeys from 4 countries', goal: 4 },
  { id: 'wheel', name: 'Full circle', how: `Rate one from all ${FAMILIES.length} flavour families`, goal: FAMILIES.length },
  { id: 'value', name: 'Good find', how: 'Give 4 stars or more to one under R400', goal: 1 },
] as const;
export type Badge = (typeof BADGES)[number] & { got: number; earned: boolean };

export function badgesOf(shelf: Record<string, ShelfItem>, byKey: Map<string, Whisky>, quizDone: boolean): Badge[] {
  const rated = ratedOf(shelf, byKey);
  const items = Object.values(shelf);
  const levels = new Set(rated.map((r) => smokeLevel(r.w)));
  const countries = new Set(
    rated.map(({ w }) => (w.type === 'Blend' ? 'Scotch' : w.type)).filter((t) => !['Imported', 'Whisky', 'Liqueur'].includes(t)),
  );
  const got: Record<(typeof BADGES)[number]['id'], number> = {
    first: rated.length,
    notes: items.filter((i) => i.note?.trim()).length,
    nose: items.filter((i) => i.tastes?.length).length,
    quiz: quizDone ? 1 : 0,
    home: rated.filter((r) => r.w.type === 'South African').length,
    smoke: +levels.has('Smoky') + +levels.has('Gentle'),
    scotland: ['Speyside', 'Highlands and Lowlands', 'Islay and Islands'].filter((p) => rated.some((r) => region(r.w) === p)).length,
    world: countries.size,
    wheel: FAMILIES.filter((f) => rated.some((r) => f.types.some((t) => r.tastes.includes(slug(t.name))))).length,
    value: rated.filter((r) => r.stars >= 4 && r.w.price && r.w.price.rand < 400).length,
  };
  return BADGES.map((b) => ({ ...b, got: Math.min(got[b.id], b.goal), earned: got[b.id] >= b.goal }));
}

/* ---------- picking bottles to show ---------- */

/** The best of a sorted list with one bottle per brand, so a row is not all Johnnie Walker. */
export function oneEach<T extends Whisky>(sorted: T[], most: number, per = 1): T[] {
  const seen = new Map<string, number>();
  const out: T[] = [];
  for (const w of sorted) {
    const n = seen.get(brand(w.name)) ?? 0;
    if (n >= per) continue;
    seen.set(brand(w.name), n + 1);
    if (out.push(w) === most) break;
  }
  return out;
}

/** The most a suggestion should cost: half as much again as the dearest bottle they liked or own, and at least R1,000. */
export function spend(shelf: Record<string, ShelfItem>, byKey: Map<string, Whisky>) {
  const paid = Object.entries(shelf).flatMap(([k, i]) => ((i.stars ?? 0) >= 4 || i.have ? (byKey.get(k)?.price?.rand ?? []) : []));
  return Math.max(1000, ...paid.map((p) => p * 1.5));
}

/** The most that a bottle "at a similar price" may cost. */
export const similarPrice = (w: Whisky) => (w.price ? Math.max(w.price.rand * 1.6, w.price.rand + 250) : Infinity);

/** Bottles that taste like this one and cost about the same or less. Fills up with dearer ones only if there are too few. */
export function moreLike(w: Placed, pool: Whisky[], most = 8): Placed[] {
  const near = pool
    .filter(isPlaced)
    .filter((x) => x.key !== w.key)
    .sort((a, b) => distance(a, w) - distance(b, w));
  const limit = similarPrice(w);
  const fair = oneEach(near.filter((x) => x.price && !soldOut(x) && x.price.rand <= limit && distance(x, w) < 22), most, 2);
  return fair.length >= 4 ? fair : [...new Set([...fair, ...near])].slice(0, most);
}
