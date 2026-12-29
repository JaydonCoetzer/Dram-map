import { isEmptyItem, type ShelfItem } from './shelf';

/** A list packed into a link, so it can be opened on another phone. The part after the # never leaves the browser. */
const START = '#copy=';
const pack = (t: string) => encodeURIComponent(t).replace(/[._~!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function packList(shelf: Record<string, ShelfItem>) {
  const items = Object.entries(shelf)
    .filter(([, i]) => !isEmptyItem(i))
    .map(([key, i]) =>
      [key, `${i.stars ?? 0}${i.want ? 'w' : ''}${i.have ? 'h' : ''}${i.top ? `t${i.top}` : ''}`, (i.tastes ?? []).map(pack).join('~'), pack(i.note ?? '')]
        .join('.')
        .replace(/\.+$/, ''),
    );
  return START + items.join('_');
}

/** Reads such a link. Anyone can write one, so anything that does not look right is left out. */
export function unpackList(hash: string, known: (key: string) => boolean, tastes: Set<string>): [string, ShelfItem][] | null {
  if (!hash.startsWith(START)) return null;
  const list = new Map<string, ShelfItem>();
  for (const part of hash.slice(START.length).split('_')) {
    const [key, marks = '', flavours = '', note = ''] = part.split('.');
    if (!known(key) || !/^[0-5]w?h?(t[1-5])?$/.test(marks)) continue;
    try {
      const item: ShelfItem = {};
      if (+marks[0]) item.stars = +marks[0];
      if (marks.includes('w')) item.want = true;
      if (marks.includes('h')) item.have = true;
      if (marks.includes('t')) item.top = +marks.slice(-1);
      const had = flavours.split('~').map(decodeURIComponent).filter((t) => tastes.has(t));
      if (had.length) item.tastes = [...new Set(had)];
      const text = decodeURIComponent(note).slice(0, 2000);
      if (text.trim()) item.note = text;
      if (!isEmptyItem(item)) list.set(key, item);
    } catch {
      // A link that was cut short.
    }
  }
  return [...list];
}

/** What a copy would add. Anything already saved here stays as it is. */
export const missingFrom = (shelf: Record<string, ShelfItem>, copy: [string, ShelfItem][]) => {
  // Two top fives cannot be joined, so the one here wins.
  const hasTop = Object.values(shelf).some((i) => i.top);
  return copy.flatMap(([key, item]): [string, ShelfItem][] => {
    const mine = shelf[key] ?? {};
    const extra = Object.fromEntries(Object.entries(item).filter(([k]) => !mine[k as keyof ShelfItem] && !(hasTop && k === 'top'))) as ShelfItem;
    return isEmptyItem(extra) ? [] : [[key, extra]];
  });
};
