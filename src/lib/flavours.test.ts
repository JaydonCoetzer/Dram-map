import { expect, test } from 'vitest';
import { flavour, FAMILIES, flavoursOf, matched, togglePick, TYPES, wordsOf } from './flavours';
import type { ShelfItem } from './shelf';
import { ratedOf } from './taste';
import { tasteStory } from './tasteStory';
import { CATALOGUE } from './whisky';

const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const words = TYPES.flatMap(({ type }) => wordsOf(type));
const ids = (...picks: string[]) => picks.reduce(togglePick, [] as ReturnType<typeof togglePick>).map((p) => p.id);

test('every word on the wheel finds a bottle, and every such bottle is also under its type and family', () => {
  expect(words.length).toBeGreaterThan(80);
  expect(new Set(words.map((f) => f.id)).size).toBe(words.length);
  for (const f of words) {
    const found = CATALOGUE.filter((w) => matched(w, [f]).length);
    expect(found.length, f.id).toBeGreaterThan(0);
    for (const w of found) for (const id of f.inside) expect(matched(w, [flavour(id)!]).length, `${f.id} ${w.name}`).toBe(1);
  }
});

test('a word, its type and its family replace each other', () => {
  expect(ids('sweet', 'sweet.honey')).toEqual(['sweet.honey']);
  expect(ids('sweet.honey', 'sweet.toffee')).toEqual(['sweet.honey', 'sweet.toffee']);
  expect(ids('sweet.honey', 'sweet.toffee', 'smoky', 'sweet')).toEqual(['smoky', 'sweet']);
  expect(ids('sweet.honey', 'fruity')).toEqual(['fruity']);
  expect(ids('sweet.honey', 'sweet.honey')).toEqual([]);
});

test('words do not match inside other words', () => {
  const has = (id: string, notes: string) => flavour(id)!.find(notes);
  expect(has('floral.apple', 'Pineapple.')).toBe(false);
  expect(has('cereal.nuts', 'Coconut, nutmeg.')).toBe(false);
  expect(has('coastal.sea-salt', 'Salted caramel.')).toBe(false);
  expect(has('oily.wax', 'Red wax seal.')).toBe(false);
});

test('flavours saved under their first names still count', () => {
  expect(flavour('medicinal')!.id).toBe('coastal');
  const [r] = ratedOf({ laphroaig10: { stars: 5, tastes: ['medicinal', 'vegetative'] } }, byKey);
  expect(r.tastes).toEqual(['coastal', 'herbal']);
});

test('the taste reading follows the ratings, and stays silent with too little', () => {
  const read = (shelf: Record<string, ShelfItem>) => tasteStory(ratedOf(shelf, byKey), null);
  expect(read({})).toBeNull();
  expect(read({ jameson: { stars: 2 }, bells: { stars: 1 } })).toBeNull();
  const smoke = read({ laphroaig10: { stars: 5 }, talisker10: { stars: 5 }, ardbeg10: { stars: 4 }, jameson: { stars: 2 }, bells: { stars: 2 } })!;
  expect(smoke.likes.map((f) => f.id)).toContain('smoky');
  expect(smoke.says.join(' ')).toMatch(/of the 3 whiskeys you like/);
  expect(smoke.says.join(' ')).toMatch(/Laphroaig 10/);
  // A quiz alone is enough, and says so.
  const quiz = tasteStory([], { answers: { flavours: ['honey', 'sea'] }, r: 50, s: 50, budget: 1 })!;
  expect(quiz.likes.map((f) => f.id)).toEqual(['sweet', 'coastal']);
  expect(quiz.from).toBe('quiz');
  // Everyone who likes something gets a reading that never contradicts itself.
  for (const f of smoke.avoids) expect(smoke.likes).not.toContain(f);
});

test('every whisky with notes is somewhere on the wheel', () => {
  expect(FAMILIES).toHaveLength(6);
  expect(CATALOGUE.filter((w) => w.details?.nose && !flavoursOf(w).length)).toEqual([]);
});
