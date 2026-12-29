import { expect, it } from 'vitest';
import { myProfile, nextToYours, PARTS, profile, strongest, tasteWords, USUAL, usualShares } from './profile';
import type { Rated } from './taste';
import { CATALOGUE } from './whisky';

const of = (key: string) => CATALOGUE.find((w) => w.key === key)!;
const rate = (key: string, stars: number): Rated => ({ w: of(key), stars, score: stars, tastes: [] });

it('gives well-known bottles the shape people expect', () => {
  expect(strongest(profile(of('laphroaig10'))!)).toEqual(['smoky']);
  expect(profile(of('macallan12'))!.rich).toBeGreaterThan(profile(of('glenlivet12'))!.rich);
  expect(profile(of('makersmark'))!.sweet).toBeGreaterThan(0.7);
});
it('stays between 0 and 1 for every bottle', () => {
  for (const w of CATALOGUE) {
    const p = profile(w);
    if (p) for (const k of PARTS) expect(p[k], w.name).toSatisfy((x: number) => x >= 0 && x <= 1);
  }
});
it('goes by the bottles someone likes, not the ones they do not', () => {
  const smoky = myProfile([rate('laphroaig10', 5), rate('ardbeg10', 4), rate('makersmark', 1)], null)!;
  expect(strongest(smoky)[0]).toBe('smoky');
  expect(myProfile([rate('laphroaig10', 5)], null)).toBeNull();
  expect(myProfile([], { answers: { pudding: 'light' }, r: 30, s: 20, budget: 1 })?.rich ?? 0.3).toBeCloseTo(0.3);
});
it('compares with shares that still match our bottles', () => {
  const now = usualShares();
  for (const part of ['sweet', 'fruity', 'spicy'] as const)
    now[part].forEach((x, i) => expect(Math.abs(x - USUAL[part][i]), `Put these in USUAL: ${JSON.stringify(now)}`).toBeLessThan(0.03));
});
it('describes a bottle by smoke and body first, then what stands out', () => {
  expect(tasteWords(of('macallan12'))).toBe('Gentle, rich, spicy');
  expect(tasteWords(of('laphroaig10'))).toBe('Smoky, light');
  expect(tasteWords(of('talisker10'))).toBe('Smoky, spicy');
});

it('says in words how a bottle differs from your taste', () => {
  const mine = { smoky: 0.2, rich: 0.4, sweet: 0.6, fruity: 0.4, spicy: 0.4 };
  expect(nextToYours({ ...mine, rich: 0.8, fruity: 0.7, sweet: 0.35 }, mine)).toBe('Richer, fruitier and less sweet than you usually like.');
  expect(nextToYours({ ...mine, smoky: 0.3 }, mine)).toBe('Very close to what you usually like.');
});
