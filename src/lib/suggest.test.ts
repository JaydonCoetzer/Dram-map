import { expect, test } from 'vitest';
import { MOODS, reasonFor, suggestions, type Taste } from './suggest';
import { matchFor, ratedOf } from './taste';
import { CATALOGUE, isPlaced, type Placed } from './whisky';

const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const person = (stars: Record<string, number>): Taste => {
  const shelf = Object.fromEntries(Object.entries(stars).map(([k, n]) => [k, { stars: n }]));
  const rated = ratedOf(shelf, byKey);
  return {
    all: CATALOGUE,
    shelf,
    rated,
    anchors: rated.filter((r) => r.stars >= 4 && isPlaced(r.w)).map((r) => r.w as Placed),
    matchFor: (w) => matchFor(w, rated),
    limit: 1000,
  };
};
const smokeFan = person({ laphroaig10: 5, talisker10: 5, ardbeg10: 4, glenlivet12: 2, jameson: 2 });

test('every mood has bottles to buy within the limit', () => {
  const print: string[] = [];
  for (const [who, t] of [['new', person({})], ['fan', smokeFan], ['one', person({ jameson: 4 })]] as const)
    for (const { id } of MOODS) {
      if (id === 'like' && who === 'new') continue;
      const list = suggestions(id, t);
      print.push(`${who} ${id}: ${list.map((w) => `${w.name} [${reasonFor(w, id, t) ?? ''}]`).join('; ')}`);
      expect(list.length, `${who} ${id}`).toBeGreaterThan(4);
      expect(list.every((w) => w.price!.rand <= 1000 && !t.shelf[w.key])).toBe(true);
    }
  if (process.env.SHOW) console.log(print.join('\n'));
});

test('suggestions follow the ratings', () => {
  const mean = (list: Placed[]) => list.reduce((n, w) => n + w.smoky, 0) / list.length;
  expect(mean(suggestions('like', smokeFan))).toBeGreaterThan(55);
  expect(suggestions('different', person({})).every((w) => !['Scotch', 'Irish', 'Blend', 'American'].includes(w.type))).toBe(true);
});
