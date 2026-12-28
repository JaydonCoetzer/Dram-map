import { beforeEach, expect, test, vi } from 'vitest';
import { NEWS_ENDS } from './news';
import { answered, likelyTried, loadNudge, nextNudge, notNow, type Nudge } from './nudge';
import { CATALOGUE } from './whisky';

const DAY = 86_400_000;
const NOW = NEWS_ENDS + 10 * DAY;
const list = { jameson: { stars: 4 } };
const back: Nudge = { since: 0, open: null, quiet: 0 };

beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined }));

test('asks nothing of someone new, or on the visit when they start their list', () => {
  expect(nextNudge(loadNudge(), {}, NOW).open).toBeNull();
  const first = nextNudge(loadNudge(), list, NOW);
  expect(first.open).toBeNull();
  expect(nextNudge(first, list, NOW + DAY).open).not.toBeNull();
});
test('asks once, then leaves them alone for a week, or three after "Not now"', () => {
  const n = nextNudge(back, list, NOW);
  expect(n.open).toBe(NOW);
  expect(nextNudge(n, list, NOW + 1000).open).toBe(NOW);
  for (const state of [n, answered(n)]) {
    expect(nextNudge(state, list, NOW + 6 * DAY).open).toBeNull();
    expect(nextNudge(state, list, NOW + 8 * DAY).open).not.toBeNull();
  }
  expect(nextNudge(notNow(n, NOW), list, NOW + 20 * DAY).open).toBeNull();
});
test('offers bottles they wanted to try or own, but not ones with stars', () => {
  const shelf = { ...list, talisker10: { want: true }, macallan12: { have: true }, jura10: { want: true, stars: 3 } };
  expect(likelyTried(shelf, new Map(CATALOGUE.map((w) => [w.key, w]))).map((w) => w.key)).toEqual(['talisker10', 'macallan12']);
});
