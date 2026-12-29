import { expect, test } from 'vitest';
import { brands, letter } from './brands';
import { matchesSearch } from './search';

test('every brand has a name that finds all its bottles', () => {
  const list = brands();
  expect(list.length).toBeGreaterThan(200);
  expect(new Set(list.map((b) => b.name)).size).toBe(list.length);
  for (const b of list) {
    expect(b.logo, b.name).toBeTruthy();
    expect(b.bottles.filter((w) => !matchesSearch(w, b.name)).map((w) => w.name), b.name).toEqual([]);
  }
  expect(list.slice(0, 3).map((b) => b.name)).toEqual(['Jameson', 'Johnnie Walker', "Jack Daniel's"]);
  expect(letter({ name: 'The Sexton', logo: '', bottles: [] })).toBe('S');
});
