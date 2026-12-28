import { expect, test } from 'vitest';
import type { ShelfItem } from './shelf';
import { matchFor, ratedOf } from './taste';
import { answer, duelsOf, edges, leaning, nextPair } from './versus';
import { CATALOGUE, distance, type Placed } from './whisky';

const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const SMOKY = ['laphroaig10', 'ardbeg10', 'talisker10', 'lagavulin16'];
const GENTLE = ['glenlivet12', 'jameson', 'glenmorangie12', 'macallan12'];
const five = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, { stars: 5 } as ShelfItem]));
const put = (shelf: Record<string, ShelfItem>, a: string, b: string, won: 0 | 1 = 1) => {
  const next = { ...shelf };
  for (const [k, patch] of answer(shelf, a, b, won)) next[k] = { ...next[k], ...patch };
  return next;
};

test('asks only when enough bottles are liked, never the same pair twice, and it ends', () => {
  expect(nextPair(ratedOf(five(SMOKY.slice(0, 3)), byKey), five(SMOKY.slice(0, 3)))).toBeNull();
  let shelf: Record<string, ShelfItem> = { ...five([...SMOKY, ...GENTLE]), bells: { stars: 2 } };
  const seen = new Set<string>();
  for (let pair = nextPair(ratedOf(shelf, byKey), shelf); pair; pair = nextPair(ratedOf(shelf, byKey), shelf)) {
    const id = pair.map((w) => w.key).sort().join(' ');
    expect(seen.has(id)).toBe(false);
    expect(id).not.toContain('bells');
    seen.add(id);
    // The first pair should be two that differ most.
    if (seen.size === 1) expect(distance(pair[0] as Placed, pair[1] as Placed)).toBeGreaterThan(40);
    const [a, b] = SMOKY.includes(pair[1].key) && !SMOKY.includes(pair[0].key) ? [pair[1], pair[0]] : pair;
    shelf = put(shelf, a.key, b.key);
  }
  // Fewer than all 28 pairs, because some follow from the others.
  expect(seen.size).toBeGreaterThan(6);
  expect(seen.size).toBeLessThan(28);
});

test('choices move the match and say what they have in common, and stars stay the same', () => {
  const start = five([...SMOKY, ...GENTLE]);
  let shelf: Record<string, ShelfItem> = start;
  SMOKY.forEach((s, i) => (shelf = put(shelf, s, GENTLE[i])));
  const [smoky, gentle] = ['ardbeguigeadail', 'glenlivet15'].map((k) => byKey.get(k)!);
  const [before, after] = [ratedOf(start, byKey), ratedOf(shelf, byKey)];
  expect(matchFor(gentle, after)!).toBeLessThan(matchFor(gentle, before)!);
  expect(matchFor(smoky, after)!).toBeGreaterThan(matchFor(gentle, after)!);
  expect(after.every((r) => r.stars === 5)).toBe(true);
  expect(leaning(shelf, byKey)).toContain('smokier');
  expect(leaning(start, byKey)).toBeNull();
});

test('an answer can be changed, and stops counting when a bottle is no longer liked', () => {
  let shelf = put(five(SMOKY), 'laphroaig10', 'ardbeg10');
  shelf = put(shelf, 'ardbeg10', 'laphroaig10');
  expect(duelsOf(shelf)).toEqual([{ a: 'ardbeg10', b: 'laphroaig10', won: 1 }]);
  expect(edges(shelf).get('ardbeg10')).toBeGreaterThan(0);
  expect(edges(put(five(SMOKY), 'laphroaig10', 'ardbeg10', 0)).get('ardbeg10')).toBeCloseTo(0);
  expect(duelsOf({ ...shelf, laphroaig10: { ...shelf.laphroaig10, stars: 2 } })).toEqual([]);
});
