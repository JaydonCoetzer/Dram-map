import type { ShelfItem } from './shelf';
import {
  age,
  AGE_BANDS,
  ageBand,
  bodyLevel,
  nearest,
  PRICE_BANDS,
  priceBand,
  region,
  REGIONS,
  shops,
  SMOKE_LEVELS,
  smokeLevel,
  tasteNotes,
  tastes,
  TASTES,
  type Point,
  type Whisky,
} from './whisky';

export type FilterKey = 'price' | 'region' | 'smoke' | 'body' | 'age' | 'shop' | 'taste' | 'mine';
export type Filters = Partial<Record<FilterKey, string[]>>;
export type Shelf = Record<string, ShelfItem>;

export const RATING_GROUPS = [
  { name: 'Liked', colour: '#27a35a' },
  { name: 'It was fine', colour: '#e8b52e' },
  { name: 'Not for me', colour: '#e04f66' },
  { name: 'Not rated', colour: '#8b919e' },
] as const;
export function ratingGroup(w: Whisky, shelf: Shelf) {
  const stars = shelf[w.key]?.stars;
  return !stars ? 'Not rated' : stars >= 4 ? 'Liked' : stars === 3 ? 'It was fine' : 'Not for me';
}

type Group = {
  key: FilterKey;
  title: string;
  options: (all: Whisky[]) => string[];
  get: (w: Whisky, shelf: Shelf) => string | string[] | null;
};
export const FILTER_GROUPS: Group[] = [
  { key: 'price', title: 'Price', options: () => PRICE_BANDS.map((b) => b.name), get: priceBand },
  { key: 'region', title: 'Region or country', options: () => REGIONS.map((r) => r.name), get: region },
  { key: 'smoke', title: 'Smoke', options: () => SMOKE_LEVELS.map((s) => s.name), get: smokeLevel },
  { key: 'body', title: 'Body', options: () => ['Light', 'Medium', 'Rich'], get: bodyLevel },
  { key: 'age', title: 'Age', options: () => AGE_BANDS, get: ageBand },
  {
    key: 'taste',
    title: 'Tastes like',
    options: () => TASTES.map(([name]) => name),
    get: tastes,
  },
  { key: 'shop', title: 'Shop', options: (all) => [...new Set(all.flatMap(shops))].sort(), get: shops },
  { key: 'mine', title: 'My ratings', options: () => RATING_GROUPS.map((r) => r.name), get: ratingGroup },
];

/** Switches one option on or off. */
export function flipFilter(filters: Filters, key: FilterKey, value: string): Filters {
  const now = filters[key] ?? [];
  const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
  const { [key]: _, ...rest } = filters;
  return next.length ? { ...rest, [key]: next } : rest;
}

const hits = (value: string | string[] | null, wanted: string[]) =>
  value != null && (Array.isArray(value) ? value.some((v) => wanted.includes(v)) : wanted.includes(value));

export const fits = (w: Whisky, filters: Filters, shelf: Shelf, skip?: FilterKey) =>
  FILTER_GROUPS.every((g) => {
    const wanted = filters[g.key];
    return g.key === skip || !wanted?.length || hits(g.get(w, shelf), wanted);
  });

/** How many bottles each option of a group would show, given the other groups. */
export function optionCounts(group: Group, all: Whisky[], filters: Filters, shelf: Shelf) {
  const counts: Record<string, number> = {};
  for (const w of all) {
    if (!fits(w, filters, shelf, group.key)) continue;
    for (const v of new Set([group.get(w, shelf) ?? []].flat())) counts[v] = (counts[v] ?? 0) + 1;
  }
  return counts;
}

export const countFilters = (filters: Filters) => Object.values(filters).reduce((t, v) => t + v.length, 0);

export const matchesSearch = (w: Whisky, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q || w.name.toLowerCase().includes(q)) return true;
  // Longer words also find flavours and places, such as "honey" or "Islay". Only from the start of a word.
  if (q.length < 4) return false;
  return ` ${region(w)} ${tasteNotes(w)}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').includes(` ${q}`);
};

export type SortKey =
  | 'name'
  | 'za'
  | 'low'
  | 'high'
  | 'match'
  | 'smoky'
  | 'gentle'
  | 'rich'
  | 'light'
  | 'old';
export const SORTS: { key: SortKey; title: string }[] = [
  { key: 'name', title: 'Name: A to Z' },
  { key: 'za', title: 'Name: Z to A' },
  { key: 'low', title: 'Price: low to high' },
  { key: 'high', title: 'Price: high to low' },
  { key: 'match', title: 'Best match for me' },
  { key: 'smoky', title: 'Smokiest first' },
  { key: 'gentle', title: 'Gentlest first' },
  { key: 'rich', title: 'Richest first' },
  { key: 'light', title: 'Lightest first' },
  { key: 'old', title: 'Oldest first' },
];

export function sortWhiskies(list: Whisky[], by: SortKey, anchors: Point[], matchFor?: (w: Whisky) => number | null) {
  const up = (get: (w: Whisky) => number | null | undefined) => (a: Whisky, b: Whisky) =>
    (get(a) ?? 1e9) - (get(b) ?? 1e9);
  const down = (get: (w: Whisky) => number | null | undefined) => (a: Whisky, b: Whisky) =>
    (get(b) ?? -1e9) - (get(a) ?? -1e9);
  const order: Record<SortKey, (a: Whisky, b: Whisky) => number> = {
    name: (a, b) => a.name.localeCompare(b.name),
    za: (a, b) => b.name.localeCompare(a.name),
    low: up((w) => w.price?.rand),
    high: down((w) => w.price?.rand),
    match: (a, b) => (matchFor?.(b) ?? 0) - (matchFor?.(a) ?? 0) || nearest(a, anchors) - nearest(b, anchors),
    smoky: down((w) => w.smoky),
    gentle: up((w) => w.smoky),
    rich: down((w) => w.rich),
    light: up((w) => w.rich),
    old: down(age),
  };
  return [...list].sort(order[by]);
}

/** The "Where to start" collections on the home page. */
export const COLLECTIONS: { title: string; about: string; filters: Filters }[] = [
  { title: 'Under R600', about: 'Good bottles, friendly price', filters: { price: ['Under R600'] } },
  { title: 'Proudly South African', about: 'Local distilleries', filters: { region: ['South African'] } },
  {
    title: 'Gentle and easy',
    about: 'No smoke, good to start with',
    filters: { smoke: ['Gentle'], body: ['Light', 'Medium'] },
  },
  { title: 'For smoke lovers', about: 'Braai smoke in a glass', filters: { smoke: ['Smoky'] } },
  {
    title: 'Sweet and fruity',
    about: 'Toffee, honey, orchard fruit',
    filters: { taste: ['Sweet', 'Fruity'] },
  },
  {
    title: 'Liqueurs',
    about: 'Honey, apple, cinnamon and cream',
    filters: { region: ['Liqueurs and flavoured'] },
  },
  { title: 'Special occasion', about: 'R1,200 to R2,500', filters: { price: ['R1,200 to R2,500'] } },
];
