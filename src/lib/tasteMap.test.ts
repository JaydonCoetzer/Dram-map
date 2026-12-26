import { expect, test } from 'vitest';
import { fame } from './taste';
import { CORNERS, tasteIdeas, tasteMap, pullsOf } from './tasteMap';
import { CATALOGUE, isPlaced } from './whisky';

const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const taste = (shelf: Record<string, { stars: number }>, quiz: Parameters<typeof pullsOf>[2] = null) =>
  tasteMap(pullsOf(shelf as never, byKey, quiz));
const width = (m: NonNullable<ReturnType<typeof taste>>) => {
  const xs = m.outlines[0].map((p) => p.rich);
  return Math.max(...xs) - Math.min(...xs);
};

test('nothing liked means no shape', () => {
  expect(taste({})).toBeNull();
  expect(taste({ laphroaig10: { stars: 1 } })).toBeNull();
});

test('two very different favourites give two areas, and ideas from both', () => {
  const m = taste({ laphroaig10: { stars: 5 }, glenlivet12: { stars: 5 } })!;
  expect(m.areas).toHaveLength(2);
  const ideas = tasteIdeas(m, CATALOGUE.filter(isPlaced), m.at, 8);
  expect(ideas).toHaveLength(8);
  expect(ideas.some((w) => w.smoky > 60)).toBe(true);
  expect(ideas.some((w) => w.smoky < 40)).toBe(true);
});

test('the shape changes with every rating', () => {
  const one = taste({ glenlivet12: { stars: 4 } })!;
  const more = taste({ glenlivet12: { stars: 5 }, jameson: { stars: 5 }, glenfiddich12: { stars: 5 } })!;
  expect(one.areas).toHaveLength(1);
  expect(width(more)).toBeGreaterThan(width(one));
  // A dislike next to it takes a bite out.
  const w = byKey.get('glenlivet12')!;
  const beside = CATALOGUE.filter(isPlaced).find((x) => x !== w && Math.abs(x.rich - w.rich!) < 4 && Math.abs(x.smoky - w.smoky!) < 4)!;
  const bitten = taste({ glenlivet12: { stars: 5 }, [beside.key]: { stars: 1 } })!;
  expect(bitten.at(beside)).toBeLessThan(taste({ glenlivet12: { stars: 5 } })!.at(beside));
  expect(bitten.areas.length).toBeGreaterThan(0);
});

test('every line closes', () => {
  const shelf = Object.fromEntries(CATALOGUE.filter(isPlaced).slice(0, 60).map((w, i) => [w.key, { stars: (i % 5) + 1 }]));
  for (const loop of taste(shelf)!.outlines) {
    const [a, b] = [loop[0], loop.at(-1)!];
    expect(Math.hypot(a.rich - b.rich, a.smoky - b.smoky)).toBeLessThan(3);
  }
});

test('well-known bottles stand for a crowded spot', () => {
  const top = [...CATALOGUE].sort((a, b) => fame(b) - fame(a)).slice(0, 60).map((w) => w.key);
  for (const k of ['jameson', 'jackdaniels', 'laphroaig10', 'glenfiddich12', 'bells']) expect(top).toContain(k);
});

test('the introduction shows a bottle that really sits in each corner', () => {
  for (const [name, key] of CORNERS) {
    const w = byKey.get(key)!;
    expect(`${w.smoky! > 50 ? 'Smoky' : 'Gentle'} and ${w.rich! > 50 ? 'rich' : 'light'}`, key).toBe(name);
  }
});
