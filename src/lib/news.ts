import { readLocal, writeLocal } from './shelf';

/** The one-time message about the new quiz. After this moment (the end of 3 January 2027 here) nobody sees it. */
export const NEWS_ENDS = Date.parse('2027-01-04T00:00:00+02:00');
const SEEN = 'potstill_news';
const NEWS = 'quiz-2026-12';

/**
 * Whether to show it on this visit. `returning` is false on a first visit, when there is nothing old to redo: then it
 * is marked as seen, so it does not turn up on their second visit either. It never shows if the browser cannot
 * remember that it did, because it would come back every time.
 */
export function dueNews(returning: boolean, now = Date.now()) {
  if (now >= NEWS_ENDS || readLocal(SEEN) === NEWS) return false;
  if (returning) return true;
  markNews();
  return false;
}

export const markNews = () => writeLocal(SEEN, NEWS);
