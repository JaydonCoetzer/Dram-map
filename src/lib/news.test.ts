import { beforeEach, expect, test, vi } from 'vitest';
import { dueNews, markNews, NEWS_ENDS } from './news';

const during = NEWS_ENDS - 1000;
beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  });
});

test('the message shows once to someone who has been here, and only until it ends', () => {
  expect(dueNews(true, NEWS_ENDS)).toBe(false);
  expect(dueNews(true, during)).toBe(true);
  markNews();
  expect(dueNews(true, during)).toBe(false);
});

test('someone new does not get it on their first visit or the next', () => {
  expect(dueNews(false, during)).toBe(false);
  expect(dueNews(true, during)).toBe(false);
});
