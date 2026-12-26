import credits from '../data/image-credits.json';
import { useApp } from '../state/AppState';

const PRODUCT = 'https://world.openfoodfacts.org/product/';

export function Credits() {
  const { all, byKey } = useApp();
  const emblems = Object.entries(credits.emblems).map(([start, code]) => {
    const example = all.find((w) => w.key.startsWith(start));
    return { name: example ? `${example.name} label` : start, code };
  });
  const list = (items: { name: string; code: string }[]) => (
    <ul className="mt-3 gap-x-8 sm:columns-2">
      {items.map((i) => (
        <li key={i.name}>
          <a className="link inline-block py-1.5" href={PRODUCT + i.code} target="_blank" rel="noreferrer">
            {i.name}
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="wrap max-w-4xl py-8 lg:py-12">
      <title>Picture credits | Potstill</title>
      <h1 className="text-5xl">Picture credits</h1>
      <div className="mt-4 max-w-prose space-y-3 text-lg">
        <p>
          The first group of bottle photos and label details below comes from{' '}
          <a className="link" href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">
            Open Food Facts
          </a>{' '}
          contributors, shared under the{' '}
          <a
            className="link"
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noreferrer"
          >
            Creative Commons BY-SA 3.0
          </a>{' '}
          licence. We cropped them, removed backgrounds and adjusted contrast. Our edited versions carry the same
          licence.
        </p>
        <p>
          Brand names, emblems and label designs belong to their owners. We show them only to identify each whisky.
          Potstill is independent and is not connected to any of these brands.
        </p>
      </div>
      <h2 className="mt-10 text-3xl">Photos from Open Food Facts</h2>
      {list(Object.entries(credits.bottles).map(([key, code]) => ({ name: byKey.get(key)?.name ?? key, code })))}
      {Object.entries(credits.shops).map(([shop, { url, bottles }]) => (
        <section key={shop}>
          <h2 className="mt-10 text-3xl">Photos from {shop}</h2>
          <p className="mt-3 max-w-prose">
            These belong to{' '}
            <a className="link" href={url} target="_blank" rel="noreferrer">
              {shop}
            </a>{' '}
            or the brands, and are not covered by the licence above. The matching emblems on the map were cut from them.
          </p>
          <ul className="mt-3 gap-x-8 sm:columns-2">
            {bottles.map((key) => (
              <li key={key} className="py-1.5">
                {byKey.get(key)?.name ?? key}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h2 className="mt-10 text-3xl">Emblems</h2>
      {list(emblems)}
    </div>
  );
}
