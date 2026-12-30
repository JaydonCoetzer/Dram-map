import { expect, test } from 'vitest';
import type { ShelfItem } from './shelf';
import { matchFor, ratedOf } from './taste';
import { answer, duelsOf, edges, forget, leaning, nextPair, orderOf, settle } from './versus';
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

test('putting three bottles in order is saved once they have stars, and moves the match', () => {
  const keys = ['laphroaig10', 'jameson', 'talisker10'];
  // Kept without stars, but it only counts once they are there.
  const early = Object.fromEntries(settle({}, ['talisker10'], keys));
  expect(early.talisker10.versus).toEqual({ laphroaig10: 1, jameson: 1 });
  expect(duelsOf(early)).toEqual([]);
  const four = Object.fromEntries([...keys, 'glenlivet12', 'bells'].map((k) => [k, { stars: 4 } as ShelfItem]));
  const save = (shelf: Record<string, ShelfItem>, list: [string, ShelfItem][]) =>
    list.reduce((s, [k, patch]) => ({ ...s, [k]: { ...s[k], ...patch } }), shelf);
  let shelf = save(four, settle(four, ['talisker10'], keys));
  expect(duelsOf(shelf)).toHaveLength(2);
  expect(orderOf(shelf, keys)).toEqual(['talisker10']);
  shelf = save(shelf, settle(shelf, ['talisker10', 'laphroaig10'], keys));
  expect(orderOf(shelf, keys)).toEqual(['talisker10', 'laphroaig10']);
  expect(settle(shelf, ['talisker10', 'laphroaig10'], keys)).toEqual([]);
  const smoky = byKey.get('ardbeg10')!;
  const gentle = byKey.get('tullamoredew')!;
  const gap = (s: Record<string, ShelfItem>) => matchFor(smoky, ratedOf(s, byKey))! - matchFor(gentle, ratedOf(s, byKey))!;
  expect(gap(shelf)).toBeGreaterThan(gap(four));
  // Another order replaces it, and it can be taken back.
  const other = save(shelf, settle(shelf, ['jameson', 'laphroaig10'], keys));
  expect(orderOf(other, keys)).toEqual(['jameson', 'laphroaig10']);
  expect(duelsOf(save(other, forget(other, keys)))).toEqual([]);
  const even = save(four, settle(four, [], keys));
  expect(duelsOf(even).every((d) => d.won === 0)).toBe(true);
  expect(settle(even, [], keys)).toEqual([]);
});
