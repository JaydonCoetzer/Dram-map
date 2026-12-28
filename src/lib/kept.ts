import { useEffect, useState } from 'react';

/**
 * State that lasts as long as the tab. Phones often reload a page that was in the background or low on memory,
 * and Back should still find a list as it was left.
 */
export function useKept<T extends object>(key: string, start: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return { ...start, ...JSON.parse(sessionStorage.getItem(key) ?? '{}') };
    } catch {
      return start;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Private browsing: it still works, until the page reloads.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export const SCROLLS = 'dm_scroll';

/** One name for each step in the browser's history. The first page of a visit has none of its own, so it goes by its address. */
export const pageKey = (at: { key: string; pathname: string }) => (at.key === 'default' ? `first ${at.pathname}` : at.key);

/** The router only writes down scroll positions when a page closes, which a phone can skip. So do it on every tap too. */
export function keepScroll(page: string) {
  try {
    sessionStorage.setItem(SCROLLS, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(SCROLLS) ?? '{}'), [page]: window.scrollY }));
  } catch {
    // Private browsing.
  }
}
