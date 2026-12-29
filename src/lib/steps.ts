import { readLocal, writeLocal } from './shelf';

/** What someone has found so far, for the short list of what to try next. */
export type Steps = {
  /** They opened the map. */
  map?: boolean;
  /** They put the list away. */
  hidden?: boolean;
  /** When they first saw the list. */
  since?: number;
};
const KEY = 'potstill_steps';
/** A week is long enough to be shown around. */
const LASTS = 7 * 86_400_000;

export const loadSteps = () => readLocal<Steps>(KEY) ?? {};
export const saveSteps = (part: Steps) => writeLocal(KEY, { ...loadSteps(), ...part });
/** True while the list may still be shown. */
export const stepsOpen = (s: Steps, now = Date.now()) => !s.hidden && !(s.since && now - s.since > LASTS);
