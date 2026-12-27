import { flavourSlugs, fame, known, oneEach, because, type Rated } from './taste';
import { bottlePhoto } from './images';
import { isEmptyItem, type ShelfItem } from './shelf';
import { distance, isLiqueur, isPlaced, nearest, soldOut, type Placed, type Point, type Whisky } from './whisky';

/** What someone can feel like on the home page. "like" needs something to go on, so newcomers do not see it. */
export const MOODS = [
  { id: 'like', label: "Something I'll like" },
  { id: 'sweet', label: 'Sweet and gentle' },
  { id: 'fruity', label: 'Fruity and rich' },
  { id: 'smoky', label: 'Smoky' },
  { id: 'different', label: 'Something new' },
] as const;
export type Mood = (typeof MOODS)[number]['id'];

export type Taste = {
  all: Whisky[];
  shelf: Record<string, ShelfItem>;
  rated: Rated[];
  /** Bottles they said they enjoy, and where the quiz put them. */
  anchors: Point[];
  matchFor: (w: Whisky) => number | null;
  /** The most a suggestion should cost. */
  limit: number;
};

/** Where most people start, so none of these is "something new" for a newcomer. */
const USUAL = ['Scotch', 'Blend', 'Irish', 'American'];
const has = (w: Whisky, ...ids: string[]) => ids.some((id) => flavourSlugs(w).includes(id));
const triedTypes = (t: Taste) => new Set(t.rated.map((r) => r.w.type));

/** Bottles to pick from for a mood, all in stock with a price and a photo, one for each brand. */
export function suggestions(mood: Mood, t: Taste): Placed[] {
  const pool = t.all
    .filter(isPlaced)
    .filter(
      (w) =>
        w.price && w.price.rand <= t.limit && !soldOut(w) && !isLiqueur(w) && bottlePhoto(w) && isEmptyItem(t.shelf[w.key]),
    );
  const byFame = (list: Placed[]) => list.sort((a, b) => fame(b) - fame(a));
  const poor = t.rated.filter((r) => r.stars <= 2 && isPlaced(r.w)).map((r) => r.w as Placed);
  const safe = pool.filter((w) => !poor.some((p) => distance(p, w) < 10));
  if (mood === 'like')
    return oneEach(
      safe.sort((a, b) => (t.matchFor(b) ?? 0) - (t.matchFor(a) ?? 0) || nearest(a, t.anchors) - nearest(b, t.anchors)),
      12,
    );
  if (mood === 'sweet') return oneEach(byFame(pool.filter((w) => w.smoky <= 30 && has(w, 'sweet', 'vanilla'))), 14);
  if (mood === 'fruity') return oneEach(byFame(pool.filter((w) => w.smoky <= 40 && w.rich >= 50 && has(w, 'fresh-fruit', 'dried-fruit'))), 14);
  if (mood === 'smoky') return oneEach(byFame(pool.filter((w) => w.smoky > 66 && has(w, 'smoky'))), 14);

  const tried = triedTypes(t);
  const strange = safe.filter(
    (w) =>
      (t.anchors.length ? !tried.has(w.type) || nearest(w, t.anchors) > 22 : !USUAL.includes(w.type)) &&
      known(w) < 2,
  );
  // Mixed by country, so the first few are not all from the same place.
  const turn = new Map<string, number>();
  return oneEach(
    byFame(strange)
      .map((w) => {
        const n = turn.get(w.type) ?? 0;
        turn.set(w.type, n + 1);
        return { w, n: n + (tried.has(w.type) ? 1 : 0) };
      })
      .sort((a, b) => a.n - b.n)
      .map((x) => x.w),
    16,
  );
}

/** Up to three flavours to look out for, with what they asked for first. */
export function flavoursFor(w: Whisky, mood: Mood): string[] {
  const lead = { like: [], different: [], sweet: ['sweet', 'vanilla'], fruity: ['dried-fruit', 'fresh-fruit'], smoky: ['smoky', 'coastal'] }[mood] as string[];
  // Smoke is the first thing anyone notices, so it is never left out.
  const first = [...lead, 'smoky'];
  const place = (id: string) => (first.includes(id) ? first.indexOf(id) : 9);
  return [...flavourSlugs(w)].sort((a, b) => place(a) - place(b)).slice(0, 3);
}

/** One short reason for a suggestion, or null when its flavours say enough. */
export function reasonFor(w: Placed, mood: Mood, t: Taste): string | null {
  if (mood === 'like') {
    const mine = t.matchFor(w);
    const like = because(w, t.rated);
    if (mine != null) return `${mine}% match for you${like ? `, because you like ${like.name}` : ''}.`;
    return like ? `Close in taste to ${like.name}, which you like.` : 'Close to what you told us you enjoy.';
  }
  if (mood !== 'different') return null;
  const kind = w.type === 'Blend' ? 'blended' : w.type;
  const a = /^[AI]/.test(kind) ? 'An' : 'A';
  if (!t.rated.length && !USUAL.includes(w.type)) return `${a} ${kind} whisky, for a change from the usual.`;
  if (t.rated.length && !triedTypes(t).has(w.type)) return `You haven't rated ${a.toLowerCase()} ${kind} whisky yet.`;
  const near = t.anchors.length ? t.anchors.reduce((x, y) => (distance(w, y) < distance(w, x) ? y : x)) : null;
  if (!near) return null;
  const [smoke, rich] = [w.smoky - near.smoky, w.rich - near.rich];
  const how = Math.abs(smoke) > Math.abs(rich) ? (smoke > 0 ? 'Smokier' : 'Gentler') : rich > 0 ? 'Richer' : 'Lighter';
  return `${how} than what you usually like.`;
}
