import credits from '../data/image-credits.json';
import { useApp } from '../state/AppState';

const PRODUCT = 'https://world.openfoodfacts.org/product/';

/** Stock pictures, each free to use under the Pexels licence. */
const STOCK = [
  ['Tasting glasses', 'Doug Brown', 'photo/14641303'],
  ['Highland moorland', 'Daniel J. Schwarz', 'photo/34482318'],
  ['Peat bog', 'Raul Ling', 'photo/29070548'],
  ['Scottish coast', 'Ray Bilcliff', 'photo/24335195'],
  ['Barley', 'Ylanite Koppens', 'photo/8545776'],
  ['Copper still, at a tequila distillery', 'Los Muertos Crew', 'photo/10040002'],
  ['Casks', 'Rachel Claire', 'photo/6752422'],
  ['Glass on a bar', 'Marcelo Verfe', 'photo/17533225'],
  ['Clip of whisky being poured', 'Paul', 'video/11590175'],
] as const;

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
    <div className="wrap max-w-4xl py-8 lg:py-8">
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
      <h2 className="mt-7 text-3xl">Photos from Open Food Facts</h2>
      {list(Object.entries(credits.bottles).map(([key, code]) => ({ name: byKey.get(key)?.name ?? key, code })))}
      {Object.entries(credits.shops).map(([shop, { url, bottles }]) => (
        <section key={shop}>
          <h2 className="mt-7 text-3xl">Photos from {shop}</h2>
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
      <h2 className="mt-7 text-3xl">Photos from Pexels</h2>
      <p className="mt-3 max-w-prose">Free to use under the Pexels licence. We cropped them.</p>
      <ul className="mt-3 gap-x-8 sm:columns-2">
        {STOCK.map(([name, by, path]) => (
          <li key={path}>
            <a className="link inline-block py-1.5" href={`https://www.pexels.com/${path}/`} target="_blank" rel="noreferrer">
              {name}, by {by}
            </a>
          </li>
        ))}
      </ul>
      <h2 className="mt-7 text-3xl">Brand logos on the map</h2>
      <p className="mt-3 max-w-prose">
        These logos come from the brands' own websites. They belong to the brands, and we only fitted them into a circle.
      </p>
      <ul className="mt-3 gap-x-8 sm:columns-2">
        {[...new Set(Object.values(credits.brands).map((site) => site.replace(/^www\./, '')))].sort().map((site) => (
          <li key={site} className="py-1.5">
            {site}
          </li>
        ))}
      </ul>
      <h2 className="mt-7 text-3xl">Emblems from labels</h2>
      {list(emblems)}
    </div>
  );
}
