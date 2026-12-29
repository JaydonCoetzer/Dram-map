import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { SearchBox } from '../components/ui';
import { brands, letter, sortName, type Brand } from '../lib/brands';
import { toKey } from '../lib/whisky';
import { useApp } from '../state/AppState';

export function Brands() {
  const { startSearch } = useApp();
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const out = new Map<string, Brand[]>();
    for (const b of brands().filter((x) => toKey(x.name).includes(toKey(query))).sort((a, b) => sortName(a).localeCompare(sortName(b))))
      out.set(letter(b), [...(out.get(letter(b)) ?? []), b]);
    return [...out];
  }, [query]);
  return (
    <div className="wrap py-8 lg:py-10">
      <title>Whisky brands | Potstill</title>
      <h1 className="text-[min(2rem,10vw)] sm:text-5xl">Whisky brands</h1>
      <p className="mt-3 max-w-prose text-lg">Tap a brand to see its bottles.</p>
      <div className="mt-5 max-w-md">
        <SearchBox id="brand-search" label="Find a brand" placeholder="Type a brand" value={query} onChange={setQuery} />
      </div>
      {groups.map(([name, list]) => (
        <section key={name} aria-labelledby={`brands-${name}`} className="mt-7 sm:grid sm:grid-cols-[4rem_1fr]">
          <h2 id={`brands-${name}`} className="text-3xl">
            {name}
          </h2>
          <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-x-2 gap-y-4 sm:mt-0 sm:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
            {list.map((b) => (
              <li key={b.logo}>
                <BrandLogo brand={b} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-8 max-w-prose border-t border-line pt-5">
        {groups.length ? 'These are the brands we have a logo for. ' : 'We have no logo for that brand. '}
        <Link to="/whiskies" state={{ search: true }} onClick={() => startSearch({ query })} className="link">
          Search every bottle
        </Link>{' '}
        to find the others.
      </p>
    </div>
  );
}
