import { isPlaced, matchPercent, rand, soldOut, type Whisky } from './whisky';

export const MOST_COMPARED = 3;
/** Smaller gaps than this on the 0 to 100 scales are too close to call. */
const GAP = 10;

/** The differences that matter, in plain sentences. */
export function compareWords(list: Whisky[]): string[] {
  if (list.length < 2) return [];
  const two = list.length === 2;
  const out: string[] = [];

  const priced = list.filter((w) => w.price && !soldOut(w)).sort((a, b) => a.price!.rand - b.price!.rand);
  if (priced.length === list.length) {
    const [low, next] = priced;
    const gap = Math.round(next.price!.rand - low.price!.rand);
    if (!gap) out.push(two ? 'They cost about the same.' : 'The two cheapest cost about the same.');
    else out.push(two ? `${low.name} costs ${rand(gap)} less.` : `${low.name} is the cheapest, by ${rand(gap)}.`);
  }

  const placed = list.filter(isPlaced);
  if (placed.length === list.length) {
    for (const [key, more, most, least, same] of [
      ['smoky', 'smokier', 'smokiest', 'least smoky', 'They are about equally smoky.'],
      ['rich', 'richer', 'richest', 'lightest', 'They are about equally rich.'],
    ] as const) {
      const order = [...placed].sort((a, b) => b[key] - a[key]);
      const [top, next] = order;
      const [low, last] = [order.at(-2)!, order.at(-1)!];
      if (top[key] - next[key] >= GAP) out.push(`${top.name} is the ${two ? `${more} one` : most}.`);
      else if (low[key] - last[key] >= GAP) out.push(`${last.name} is the ${least}.`);
      else if (top[key] - last[key] < GAP) out.push(same);
    }
    if (two) {
      const match = matchPercent(placed[0], placed[1]);
      out.push(
        match >= 85
          ? `They taste very alike: a ${match}% match.`
          : match >= 60
            ? `They taste fairly alike: a ${match}% match.`
            : 'They taste quite different.',
      );
    }
  }
  return out;
}
