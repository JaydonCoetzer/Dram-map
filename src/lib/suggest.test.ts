import { expect, test } from 'vitest';
import { fits, upTo } from './filters';
import { MOODS, reasonFor, suggestions, type Taste } from './suggest';
import { matchFor, ratedOf } from './taste';
import { CATALOGUE, isPlaced, LOCAL_STORES, shops, type Placed } from './whisky';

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

test('in a store with a budget, every button still finds a bottle that is there and fits', () => {
  const print: string[] = [];
  const bare: string[] = [];
  for (const [who, t] of [['new', person({})], ['fan', smokeFan]] as const)
    for (const shop of LOCAL_STORES)
      for (const limit of [300, 500, 800, 2000])
        for (const { id } of MOODS) {
          if (id === 'like' && who === 'new') continue;
          const list = suggestions(id, { ...t, shop, limit, budget: true });
          print.push(`${who} ${shop} ${limit} ${id}: ${list.map((w) => `${w.name} R${w.price!.rand}`).join('; ')}`);
          if (!list.length) bare.push(`${who} ${shop} ${limit} ${id}`);
          expect(list.every((w) => shops(w).includes(shop) && w.price!.rand <= limit)).toBe(true);
        }
  if (process.env.SHOW) console.log(print.join('\n'), bare);
  expect(bare.filter((b) => !b.includes(' 300 ') && !b.endsWith('different'))).toEqual([]);
});
test('in a store, a bottle they saved to try comes first', () => {
  const t = { ...smokeFan, shelf: { ...smokeFan.shelf, lagavulin16: { want: true } }, shop: 'Checkers', limit: 2000 };
  const [first] = suggestions('smoky', t);
  expect(first.key).toBe('lagavulin16');
  expect(reasonFor(first, 'smoky', t)).toBe('You saved this one to try.');
});

test('"See all" on the home page finds every bottle in that shop at that price', () => {
  const found = CATALOGUE.filter((w) => fits(w, { shop: ['TOPS at SPAR'], price: [upTo(500)] }, {}));
  const byHand = CATALOGUE.filter((w) => shops(w).includes('TOPS at SPAR') && w.price && w.price.rand <= 500);
  expect(found.length).toBeGreaterThan(10);
  expect(found).toEqual(byHand);
});
