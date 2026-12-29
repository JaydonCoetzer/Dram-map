import { toKey, type Whisky } from './whisky';

/**
 * Pictures are found by file name, so adding one needs no code:
 *   src/assets/bottles/<whisky key>.webp      a photo of that exact bottle, background removed
 *   src/assets/emblems/<start of the key>.webp  a square crop of the brand's emblem
 */
const bottleFiles = import.meta.glob<string>('../assets/bottles/*.{webp,png,jpg}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const emblemFiles = import.meta.glob<string>('../assets/emblems/*.{webp,png,jpg,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const byName = (files: Record<string, string>) =>
  new Map(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]));
const bottles = byName(bottleFiles);
// Longest first, so "portcharlotte" would win over a shorter "port".
const emblems = [...byName(emblemFiles)].sort((a, b) => b[0].length - a[0].length);

export const bottlePhoto = (w: Whisky) => bottles.get(w.key);
/** Set in vite.config.ts from the photo files. */
declare const __BOTTLE_SHAPES__: Record<string, number>;
/** Width divided by height, of the photo or else of the drawing. */
export const bottleShape = (w: Whisky) => __BOTTLE_SHAPES__[w.key] ?? 60 / 160;
const emblemOf = (w: Whisky) => {
  const key = toKey(w.name);
  return emblems.find(([start]) => key.startsWith(start));
};
export const brandEmblem = (w: Whisky) => emblemOf(w)?.[1];
/** The start of the key that its brand's emblem is filed under. */
export const emblemStart = (w: Whisky) => emblemOf(w)?.[0];
export const emblemUrl = (start: string) => emblems.find(([s]) => s === start)?.[1];
