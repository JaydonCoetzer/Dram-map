import { beforeEach, expect, test, vi } from 'vitest';
import { answered, loadNudge, nextNudge, notNow, notYet, type Nudge } from './nudge';
import { NEWS_ENDS } from './news';
import type { ShelfItem } from './shelf';
import { ratedOf } from './taste';
import { CATALOGUE } from './whisky';

const DAY = 86_400_000;
const NOW = NEWS_ENDS + 10 * DAY;
const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
const known = (shelf: Record<string, ShelfItem>) => ({ all: CATALOGUE, byKey, shelf, rated: ratedOf(shelf, byKey), notHad: [] });
const old = (shelf: Record<string, ShelfItem>): Nudge => ({ since: Object.fromEntries(Object.keys(shelf).map((k) => [k, 0])), later: {}, quiet: 0, ask: null });
const liked = { laphroaig10: { stars: 5 }, macallan12: { stars: 5 }, makersmark: { stars: 4 }, jameson: { stars: 4 }, jura10: { stars: 3 } };

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined }));

test('asks nothing of someone new, or on the visit when they start their list', () => {
  expect(nextNudge(loadNudge(), known({}), NOW).ask).toBeNull();
  const first = nextNudge(loadNudge(), known(liked), NOW);
  expect(first.ask).toBeNull();
  expect(nextNudge(first, known(liked), NOW + DAY).ask).not.toBeNull();
});
test('asks about a bottle they wanted to try, and leaves it alone for a month after "Not yet"', () => {
  const shelf = { ...liked, talisker10: { want: true } };
  const n = nextNudge(old(shelf), known(shelf), NOW);
  expect(n.ask).toMatchObject({ kind: 'tried', keys: ['talisker10'] });
  const later = notYet(n, 'talisker10', NOW);
  for (const d of [4, 8, 12]) expect(nextNudge(later, known(shelf), NOW + d * DAY).ask?.kind).not.toBe('tried');
  expect(nextNudge({ ...later, last: 'pair' }, known(shelf), NOW + 31 * DAY).ask?.kind).toBe('tried');
});
test('one question, then days of rest', () => {
  const n = nextNudge(old(liked), known(liked), NOW);
  expect(n.ask?.kind).toBe('pair');
  expect(nextNudge(n, known(liked), NOW + 1000).ask).toEqual(n.ask);
  expect(nextNudge(answered(n), known(liked), NOW + 2 * DAY).ask).toBeNull();
  expect(nextNudge(n, known(liked), NOW + 2 * DAY).ask).toBeNull();
  expect(nextNudge(answered(n), known(liked), NOW + 4 * DAY).ask?.kind).toBe('new');
  expect(nextNudge(notNow(n, NOW), known(liked), NOW + 13 * DAY).ask).toBeNull();
});
test('stops asking for comparisons after a few', () => {
  const keys = ['macallan12', 'makersmark', 'jameson'];
  const done: Record<string, ShelfItem> = {
    ...liked,
    laphroaig10: { stars: 5, versus: Object.fromEntries(keys.map((k) => [k, 0])) },
    macallan12: { stars: 5, versus: { makersmark: 0, jameson: 0 } },
    makersmark: { stars: 4, versus: { jameson: 0 } },
    ardbeg10: { stars: 5 },
    glenlivet12: { stars: 5 },
  };
  expect(nextNudge({ ...old(done), last: 'new', lastNew: NOW }, known(done), NOW + 5 * DAY).ask).toBeNull();
});
