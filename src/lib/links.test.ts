import { expect, test } from 'vitest';
import links from '../data/links.json';
import { CATALOGUE } from './whisky';

test('nearly every price from the three shops leads to the bottle itself', () => {
  const pages = links as Record<string, Record<string, string>>;
  const byKey = new Map(CATALOGUE.map((w) => [w.key, w]));
  expect(Object.keys(pages).filter((k) => !byKey.has(k))).toEqual([]);
  expect(Object.values(pages).flatMap(Object.values).filter((p) => /[:?#\s]/.test(p))).toEqual([]);
  const missing = CATALOGUE.flatMap((w) =>
    [w.price, ...w.chains]
      .filter((o) => o && ['Whisky Brother', 'Norman Goodfellows', 'Decanter Liquor'].includes(o.shop) && !pages[w.key]?.[o.shop])
      .map((o) => `${w.name} at ${o!.shop}`),
  );
  expect(missing.length, missing.join(', ')).toBeLessThan(10);
});
