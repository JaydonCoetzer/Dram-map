import { expect, test } from 'vitest';
import { missingFrom, packList, unpackList } from './copy';

const known = (k: string) => ['talisker10', 'jameson', 'bells'].includes(k);
const tastes = new Set(['smoky', 'dried-fruit']);
const shelf = {
  talisker10: { stars: 5, have: true, tastes: ['smoky', 'dried-fruit'], note: 'Braai at St. Lucia_2024 ~ 100% #1\nLekker é' },
  jameson: { want: true },
};

test('a copied list comes back the same', () => {
  expect(Object.fromEntries(unpackList(packList(shelf), known, tastes)!)).toEqual(shelf);
  expect(packList(shelf)).toMatch(/^#copy=[\w.~%-]+$/);
});

test('a broken or made-up link adds nothing odd', () => {
  expect(unpackList('#badges', known, tastes)).toBeNull();
  expect(unpackList('#copy=__proto__.5_jameson.9_talisker10.4w.nonsense.%E0%A4_bells.0', known, tastes)).toEqual([]);
  expect(unpackList('#copy=jameson.3.made-up', known, tastes)).toEqual([['jameson', { stars: 3 }]]);
});

test('what is saved here is never overwritten', () => {
  expect(missingFrom({ jameson: { stars: 2 } }, [['jameson', { stars: 5, want: true }], ['bells', { stars: 4 }]])).toEqual([
    ['jameson', { want: true }],
    ['bells', { stars: 4 }],
  ]);
  expect(missingFrom(shelf, Object.entries(shelf))).toEqual([]);
});
