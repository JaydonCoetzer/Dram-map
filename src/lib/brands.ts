import { emblemStart, emblemUrl } from './images';
import { fame } from './taste';
import { CATALOGUE, toKey, type Whisky } from './whisky';

export type Brand = { name: string; logo: string; bottles: Whisky[] };

/** Brands that go by more than the start of their file name. */
const FULL: Record<string, string> = { tullamore: 'Tullamore D.E.W.', woodford: 'Woodford Reserve', greatking: 'Great King St.' };

/** "Jack Daniel's" from "Jack Daniel's Honey" and the start of its file name, "jackdaniel". */
function named(whisky: Whisky, start: string) {
  if (FULL[start]) return FULL[start];
  const words = whisky.name.split(' ');
  let n = 1;
  while (n < words.length && toKey(words.slice(0, n).join(' ')).length < start.length) n++;
  return words.slice(0, n).join(' ');
}

let list: Brand[] | undefined;
/** Every brand we have a logo for, best known first. Its bottles are best known first too. */
export function brands(): Brand[] {
  if (list) return list;
  const groups = new Map<string, Whisky[]>();
  for (const w of [...CATALOGUE].sort((a, b) => fame(b) - fame(a))) {
    const start = emblemStart(w);
    if (start) groups.set(start, [...(groups.get(start) ?? []), w]);
  }
  return (list = [...groups].map(([start, bottles]) => ({ name: named(bottles[0], start), logo: emblemUrl(start)!, bottles })));
}

/** Where a brand sits in the alphabet: "The Sexton" is under S, and "1792" under 0-9. */
export const sortName = (b: Brand) => b.name.replace(/^the /i, '').toLowerCase();
export const letter = (b: Brand) => (/^[a-z]/.test(sortName(b)) ? sortName(b)[0].toUpperCase() : '0-9');
