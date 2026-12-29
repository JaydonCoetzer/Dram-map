import { expect, it } from 'vitest';
import { missingFrom, packList, unpackList } from './copy';
import type { ShelfItem } from './shelf';
import { myProfile } from './profile';
import { ENOUGH, matchFor, ratedOf } from './taste';
import { setTop, topKeys } from './topFive';
import { CATALOGUE } from './whisky';

const save = (shelf: Record<string, ShelfItem>, keys: string[]) => {
  const next = { ...shelf };
  for (const [k, patch] of setTop(shelf, keys)) next[k] = { ...next[k], ...patch };
  return next;
};
const six = Object.fromEntries('abcdef'.split('').map((k) => [k, { stars: 5 }])) as Record<string, ShelfItem>;

it('keeps the order and never holds more than five', () => {
  const shelf = save(six, ['c', 'a', 'b']);
  expect(topKeys(shelf)).toEqual(['c', 'a', 'b']);
  expect(topKeys(save(shelf, ['a', 'b']))).toEqual(['a', 'b']);
  expect(topKeys(save(shelf, 'abcdef'.split('')))).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(setTop(shelf, ['c', 'a', 'b'])).toEqual([]);
});
it('drops a bottle that is no longer liked', () => {
  const shelf = save(six, ['a', 'b']);
  expect(topKeys({ ...shelf, a: { ...shelf.a, stars: 3 } })).toEqual(['b']);
});
it('travels in a copy, without mixing with a top 5 already there', () => {
  const shelf = save({ talisker10: { stars: 5 }, jameson: { stars: 4 } }, ['jameson', 'talisker10']);
  const copy = unpackList(packList(shelf), () => true, new Set())!;
  expect(topKeys(Object.fromEntries(copy))).toEqual(['jameson', 'talisker10']);
  expect(missingFrom({}, copy).every(([, i]) => i.top)).toBe(true);
  expect(missingFrom({ ardbeg10: { stars: 5, top: 1 } }, copy).some(([, i]) => i.top)).toBe(false);
});
it('pulls the taste circle towards the bottles in it', () => {
  const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
  const shelf: Record<string, ShelfItem> = { ardbeg10: { stars: 5 }, glenlivet12: { stars: 5 }, macallan12: { stars: 5 } };
  const plain = myProfile(ratedOf(shelf, byKey), null)!;
  expect(myProfile(ratedOf(save(shelf, ['ardbeg10']), byKey), null)!.smoky).toBeGreaterThan(plain.smoky + 0.05);
  expect(myProfile(ratedOf(save(shelf, ['macallan12']), byKey), null)!.rich).toBeGreaterThan(plain.rich);
});
it('counts for more than other bottles with the same stars', () => {
  const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
  const shelf: Record<string, ShelfItem> = { ardbeg10: { stars: 4 }, glenlivet12: { stars: 3 }, jameson: { stars: 3 }, macallan12: { stars: 3 }, bells: { stars: 2 } };
  expect(Object.keys(shelf).length).toBe(ENOUGH);
  const smoky = byKey.get('laphroaig10')!;
  expect(matchFor(smoky, ratedOf(save(shelf, ['ardbeg10']), byKey))!).toBeGreaterThan(matchFor(smoky, ratedOf(shelf, byKey))!);
});
