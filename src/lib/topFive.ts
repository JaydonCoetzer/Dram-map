import type { ShelfItem } from './shelf';

export const TOP = 5;
type Shelf = Record<string, ShelfItem>;

/** The bottles in someone's top 5, best first. Only those that still have 4 or 5 stars. */
export const topKeys = (shelf: Shelf): string[] =>
  Object.keys(shelf)
    .filter((k) => shelf[k].top && (shelf[k].stars ?? 0) >= 4)
    .sort((a, b) => shelf[a].top! - shelf[b].top!)
    .slice(0, TOP);

/** The changes to save so that exactly these are the top 5, in this order. */
export const setTop = (shelf: Shelf, keys: string[]): [string, ShelfItem][] =>
  [...new Set([...Object.keys(shelf).filter((k) => shelf[k].top), ...keys])].flatMap((k): [string, ShelfItem][] => {
    const top = keys.slice(0, TOP).indexOf(k) + 1 || undefined;
    return top === shelf[k]?.top ? [] : [[k, { top }]];
  });
