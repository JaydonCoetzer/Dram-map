import { flavoursOf, FAMILIES, TYPES, wordsOf, type FlavourType } from './flavours';
import { quizFlavours, type Quiz } from './quiz';
import type { Rated } from './taste';
import { CATALOGUE, isPlaced, tasteNotes, type Whisky } from './whisky';

/** Clockwise from the top. Smoke and richness come from the map, the rest from the tasting notes. */
export const PARTS = ['smoky', 'rich', 'sweet', 'fruity', 'spicy'] as const;
export type Part = (typeof PARTS)[number];
/** How strong each part is, from 0 to 1. */
export type Profile = Record<Part, number>;

const FROM: Record<'sweet' | 'fruity' | 'spicy', string[]> = {
  sweet: ['Sweet', 'Vanilla'],
  fruity: ['Fresh fruit', 'Dried fruit'],
  spicy: ['Spice'],
};
type Noted = keyof typeof FROM;
const NOTED = Object.keys(FROM) as Noted[];
const typesOf = (part: Noted) => TYPES.map((t) => t.type).filter((t) => FROM[part].includes(t.name));
const count = (types: FlavourType[], notes: string) =>
  types.reduce((n, t) => n + Math.max(wordsOf(t).filter((f) => f.find(notes)).length, t.notes.test(notes) ? 1 : 0), 0);
const ALL = FAMILIES.flatMap((f) => [...f.types]);

/** How much of what the notes mention belongs to this part. Long notes name more of everything, so count the share. */
const share = (part: Noted, notes: string) => count(typesOf(part), notes) / (count(ALL, notes) + 2);

/**
 * The shares found among our bottles, from the lowest to the highest in ten steps, so a part is strong when it is
 * strong next to other whiskeys. Written out because working them out slows every visit. A test checks them.
 */
export const USUAL: Record<Noted, number[]> = {
  sweet: [0.056, 0.1, 0.125, 0.167, 0.182, 0.2, 0.231, 0.267, 0.316, 0.4, 0.625],
  fruity: [0.059, 0.1, 0.125, 0.167, 0.182, 0.2, 0.222, 0.25, 0.273, 0.333, 0.545],
  spicy: [0.056, 0.077, 0.091, 0.1, 0.111, 0.125, 0.143, 0.167, 0.2, 0.25, 0.571],
};
export function usualShares(): Record<Noted, number[]> {
  const all = CATALOGUE.filter((w) => isPlaced(w) && tasteNotes(w));
  return Object.fromEntries(
    NOTED.map((part) => {
      const list = all.map((w) => share(part, tasteNotes(w))).filter((x) => x > 0).sort((a, b) => a - b);
      return [part, Array.from({ length: 11 }, (_, i) => +list[Math.round((i / 10) * (list.length - 1))].toFixed(3))];
    }),
  ) as Record<Noted, number[]>;
}
function strength(part: Noted, notes: string) {
  const mine = share(part, notes);
  if (!mine) return 0.08;
  const steps = USUAL[part];
  const up = steps.findIndex((x) => x > mine);
  if (up === 0) return 0.25;
  if (up < 0) return 0.95;
  return 0.25 + 0.07 * (up - 1 + (mine - steps[up - 1]) / (steps[up] - steps[up - 1]));
}

const found = new WeakMap<Whisky, Profile>();
/** Null for a bottle that is not on the map, or that has no tasting notes. */
export function profile(w: Whisky): Profile | null {
  const notes = tasteNotes(w);
  if (!isPlaced(w) || !notes || !flavoursOf(w).length) return null;
  let p = found.get(w);
  if (!p)
    found.set(
      w,
      (p = {
        smoky: w.smoky / 100,
        rich: w.rich / 100,
        sweet: strength('sweet', notes),
        fruity: strength('fruity', notes),
        spicy: strength('spicy', notes),
      }),
    );
  return p;
}

/** Someone's own profile: the middle of the bottles they gave 4 or 5 stars, or else their quiz answers. */
export function myProfile(rated: Rated[], quiz: Quiz | null): Profile | null {
  const loved = rated.flatMap((r) => {
    const p = r.stars >= 4 && profile(r.w);
    return p ? [{ p, weight: r.score - 3 }] : [];
  });
  if (loved.length > 1) {
    const total = loved.reduce((t, l) => t + l.weight, 0);
    return Object.fromEntries(PARTS.map((k) => [k, loved.reduce((t, l) => t + l.p[k] * l.weight, 0) / total])) as Profile;
  }
  const picked = quizFlavours(quiz);
  if (!quiz || !picked.length) return null;
  const said = (part: Noted) => (FROM[part].some((name) => picked.includes(name)) ? 0.8 : 0.35);
  return { smoky: quiz.s / 100, rich: quiz.r / 100, sweet: said('sweet'), fruity: said('fruity'), spicy: said('spicy') };
}

/** Its strongest one or two parts, strongest first. */
export const strongest = (p: Profile) => {
  const [a, b] = [...PARTS].sort((x, y) => p[y] - p[x]);
  return p[b] >= 0.5 && p[a] - p[b] < 0.3 ? [a, b] : [a];
};
export const level = (x: number) => (x < 0.34 ? 'a little' : x < 0.67 ? 'medium' : 'strong');
