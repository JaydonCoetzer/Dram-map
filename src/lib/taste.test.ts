import { describe, expect, it } from 'vitest';
import { LISTS, savedWhiskies, type ShelfItem } from './shelf';
import { badgesOf, because, ENOUGH, matchFor, nextRound, profileOf, ratedOf, ROUND } from './taste';
import { CATALOGUE } from './whisky';

const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const get = (k: string) => byKey.get(k)!;
const stars = (s: Record<string, number>): Record<string, ShelfItem> =>
  Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { stars: v }]));
const smokeLover = stars({ laphroaig10: 5, ardbeg10: 5, lagavulin16: 5, jameson: 2, glenfiddich12: 2 });

describe('match for you', () => {
  it('waits for enough ratings', () => {
    const few = ratedOf(stars({ laphroaig10: 5, jameson: 1 }), byKey);
    expect(few.length).toBeLessThan(ENOUGH);
    expect(matchFor(get('talisker10'), few)).toBeNull();
  });
  it('puts whiskies like the loved ones above those like the disliked ones', () => {
    const rated = ratedOf(smokeLover, byKey);
    const smoky = matchFor(get('ardbeguigeadail'), rated)!;
    const gentle = matchFor(get('glenlivet12'), rated)!;
    expect(smoky).toBeGreaterThan(75);
    expect(gentle).toBeLessThan(50);
    expect(because(get('ardbeguigeadail'), rated)).toBeTruthy();
  });
  it('stays between 1 and 99 for every whisky', () => {
    const rated = ratedOf(smokeLover, byKey);
    for (const w of CATALOGUE) expect(matchFor(w, rated)).toSatisfy((n: number) => n >= 1 && n <= 99);
  });
  it('listens to the flavours someone picked', () => {
    const plain = ratedOf(smokeLover, byKey);
    const own = ratedOf({ ...smokeLover, laphroaig10: { stars: 5, tastes: ['vanilla'] } }, byKey);
    expect(plain.find((r) => r.w.key === 'laphroaig10')!.tastes).toContain('smoky');
    expect(own.find((r) => r.w.key === 'laphroaig10')!.tastes).toEqual(['vanilla']);
  });
});

it('describes a smoke lover', () => {
  const p = profileOf(ratedOf(smokeLover, byKey));
  expect(p.smoke).toMatch(/smoky whiskies higher/);
  expect(p.enjoys.map((f) => f.name)).toContain('Smoky');
  expect(p.place).toBe('Islay and Islands');
});

describe('badges', () => {
  const earned = (shelf: Record<string, ShelfItem>, quiz = false) =>
    badgesOf(shelf, byKey, quiz).filter((b) => b.earned).map((b) => b.id);
  it('starts empty', () => expect(earned({})).toEqual([]));
  it('rewards variety', () => {
    expect(earned(smokeLover)).toEqual(expect.arrayContaining(['first', 'smoke']));
    expect(earned(smokeLover)).not.toContain('home');
    expect(earned({}, true)).toEqual(['quiz']);
  });
  it('never counts owning or wanting a bottle', () => {
    const owned = Object.fromEntries(CATALOGUE.map((w) => [w.key, { have: true, want: true }]));
    expect(earned(owned)).toEqual([]);
  });
});

it('asks about common bottles first, and never the same one twice', () => {
  const first = nextRound(CATALOGUE, () => false).map((w) => w.key);
  expect(first).toHaveLength(ROUND);
  expect(first[0]).toBe('jameson');
  const second = nextRound(CATALOGUE, (k) => first.includes(k)).map((w) => w.key);
  expect(second.filter((k) => first.includes(k))).toEqual([]);
});

it('finds saved whiskies again, last one first', () => {
  const shelf: Record<string, ShelfItem> = { jameson: { stars: 5 }, talisker10: { want: true }, ardbeg10: {}, bells: { stars: 2, have: true } };
  const saved = savedWhiskies(shelf, byKey).map((w) => w.key);
  expect(saved).toEqual(['bells', 'talisker10', 'jameson']);
  const count = Object.fromEntries(LISTS.map((l) => [l.id, saved.filter((k) => l.has(shelf[k])).length]));
  expect(count).toEqual({ all: 3, liked: 1, want: 1, rated: 2, own: 1 });
});
