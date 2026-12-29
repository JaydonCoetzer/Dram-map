import { expect, test } from 'vitest';
import { stepsOpen } from './steps';

test('the list of what to do next goes away when hidden, and after a week', () => {
  const now = Date.UTC(2026, 11, 29);
  expect(stepsOpen({}, now)).toBe(true);
  expect(stepsOpen({ since: now - 2 * 86_400_000 }, now)).toBe(true);
  expect(stepsOpen({ since: now - 8 * 86_400_000 }, now)).toBe(false);
  expect(stepsOpen({ hidden: true }, now)).toBe(false);
});
