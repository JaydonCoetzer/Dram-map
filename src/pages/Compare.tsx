import { Plus, X } from '@phosphor-icons/react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { MiniDial } from '../components/Compass';
import { pageUrl, ShareButton } from '../components/Share';
import { SearchBox, StarRow } from '../components/ui';
import { compareWords, MOST_COMPARED } from '../lib/compare';
import { matchesSearch } from '../lib/filters';
import { flavoursOf } from '../lib/flavours';
import { age, distance, isPlaced, rand, region, soldOut, styleWords, toKey, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

const none = <span className="text-mute">Not known</span>;

export function Compare() {
  const { all, byKey, seenKeys, shelf } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const asked = params.get('w') ?? '';
  // Kept in the address, so a comparison can be shared or come back to.
  const chosen = useMemo(
    () =>
      [...new Set(asked.split(',').map(toKey))]
        .map((k) => byKey.get(k))
        .filter((w): w is Whisky => !!w)
        .slice(0, MOST_COMPARED),
    [asked, byKey],
  );
  const set = (list: Whisky[]) => {
    setQuery('');
    setParams(list.length ? { w: list.map((w) => w.key).join(',') } : {}, { replace: true, preventScrollReset: true });
  };

  const rest = useMemo(() => all.filter((w) => !chosen.includes(w)), [all, chosen]);
  const first = chosen.find(isPlaced);
  const typed = query.trim().length > 1;
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = (w: Whisky) => {
      const name = w.name.toLowerCase();
      return name.startsWith(q) ? 0 : name.includes(q) ? 1 : 2;
    };
    return rest.filter((w) => matchesSearch(w, q)).sort((a, b) => rank(a) - rank(b));
  }, [rest, query]);
  const [ideasTitle, ideas] = useMemo((): [string, Whisky[]] => {
    if (first)
      return [
        `Close in taste to ${first.name}`,
        rest
          .filter(isPlaced)
          .filter((w) => w.price && !soldOut(w))
          .sort((a, b) => distance(a, first) - distance(b, first)),
      ];
    const seen = seenKeys.map((k) => byKey.get(k)).filter((w): w is Whisky => !!w && !chosen.includes(w));
    if (seen.length > 1) return ['You looked at these', seen];
    return ['Sold at several shops', rest.filter((w) => w.price).sort((a, b) => b.chains.length - a.chains.length)];
  }, [first, rest, seenKeys, byKey, chosen]);
  const list = (typed ? found : ideas).slice(0, 6);

  const rows: { title: string; get: (w: Whisky) => ReactNode }[] = [
    {
      title: 'Lowest price we found',
      get: (w) =>
        w.price && (
          <>
            <span className="block text-2xl font-semibold">{rand(w.price.rand)}</span>
            <span className="text-mute">{soldOut(w) ? 'Sold out when checked' : `at ${w.price.shop}`}</span>
          </>
        ),
    },
    {
      title: 'Style',
      get: (w) =>
        isPlaced(w) && (
          <span className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
            <MiniDial whisky={w} className="h-9 w-9 flex-none" />
            {styleWords(w)}
          </span>
        ),
    },
    { title: 'Smoke, out of 100', get: (w) => isPlaced(w) && Math.round(w.smoky) },
    { title: 'Richness, out of 100', get: (w) => isPlaced(w) && Math.round(w.rich) },
    { title: 'Smell', get: (w) => w.details?.nose },
    { title: 'Taste', get: (w) => w.details?.palate },
    { title: 'Finish', get: (w) => w.details?.finish },
    {
      title: 'On the flavour wheel',
      get: (w) => flavoursOf(w).map(({ type }, i) => (i ? type.name.toLowerCase() : type.name)).join(', '),
    },
    { title: 'From', get: region },
    { title: 'Age', get: (w) => age(w) && `${age(w)} years` },
    { title: 'Alcohol', get: (w) => w.details?.strength },
    { title: 'Your stars', get: (w) => !!shelf[w.key]?.stars && <StarRow stars={shelf[w.key].stars!} /> },
  ];
  const says = compareWords(chosen);

  return (
    <div className="wrap py-8 lg:py-12">
      <title>Compare whiskies | Potstill</title>
      <h1 className="text-[min(2rem,10vw)] sm:text-5xl">Compare whiskies</h1>
      {chosen.length < 2 && (
        <p className="mt-3 max-w-prose text-lg">
          {chosen.length ? 'Now add one more to see them side by side.' : 'Pick two or three to see them side by side.'}
        </p>
      )}

      {says.length > 0 && (
        <section aria-label="In short" className="mt-6 rounded-lg bg-band p-5 text-lg sm:p-7">
          <ul className="space-y-2">
            {says.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
      )}

      {chosen.length > 0 && (
        <div className="relative mt-7 overflow-x-auto [scrollbar-color:var(--line)_transparent]" role="group" aria-label="Side by side" tabIndex={0}>
          <table className="w-full table-fixed text-left" style={{ minWidth: `${chosen.length * 8.5}rem`, maxWidth: `${chosen.length * 24}rem` }}>
            <thead>
              <tr>
                {chosen.map((w) => (
                  <th key={w.key} scope="col" className="pr-3 align-top font-semibold last:pr-0 sm:pr-6">
                    <span className="relative grid h-52 place-items-end justify-center rounded-lg bg-tile pt-6 pb-4 sm:h-72">
                      <Bottle whisky={w} className="h-40 w-auto sm:h-60" />
                      <button
                        className="absolute top-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full bg-arch"
                        aria-label={`Remove ${w.name}`}
                        onClick={() => set(chosen.filter((x) => x !== w))}
                      >
                        <X size="1.2rem" weight="bold" aria-hidden />
                      </button>
                    </span>
                    <Link
                      to={`/whiskies/${w.key}`}
                      className="mt-3 block pb-3 text-lg leading-snug underline decoration-line underline-offset-4 hyphens-auto [overflow-wrap:anywhere] hover:decoration-ink"
                    >
                      {w.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            {rows.map(({ title, get }) => {
              const cells = chosen.map(get);
              if (!cells.some((c) => c || c === 0)) return null;
              return (
                <tbody key={title} className="border-t border-line">
                  <tr>
                    <th scope="rowgroup" colSpan={chosen.length} className="pt-3 text-base font-normal text-mute">
                      <span className="sticky left-0">{title}</span>
                    </th>
                  </tr>
                  <tr>
                    {cells.map((c, i) => (
                      <td key={chosen[i].key} className="pt-0.5 pr-3 pb-3 align-top [overflow-wrap:anywhere] last:pr-0 sm:pr-6 sm:text-lg">
                        {c || c === 0 ? c : none}
                      </td>
                    ))}
                  </tr>
                </tbody>
              );
            })}
          </table>
        </div>
      )}

      {chosen.length > 1 && (
        <div className="mt-4">
          <ShareButton
            title="Compare whiskies"
            text={chosen.map((w) => w.name).join(' or ')}
            url={pageUrl(`compare?w=${chosen.map((w) => w.key).join(',')}`)}
            label="Share this comparison"
          />
        </div>
      )}

      {chosen.length < MOST_COMPARED && (
        <section aria-labelledby="add-title" className={chosen.length ? 'mt-10 border-t border-line pt-8' : 'mt-6'}>
          <h2 id="add-title" className={chosen.length ? 'text-3xl' : 'sr-only'}>
            {chosen.length > 1 ? 'Add a third' : 'Add a whisky'}
          </h2>
          <div className="mt-4 max-w-md">
            <SearchBox id="compare-search" value={query} onChange={setQuery} placeholder="Type a name" />
          </div>
          {list.length > 0 && (
            <>
              {!typed && (
                <h3 className="mt-6 font-sans text-base tracking-normal text-mute">
                  {ideasTitle}
                </h3>
              )}
              <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((w) => (
                  <li key={w.key}>
                    <button
                      className="flex h-full w-full items-center gap-3 rounded-lg border border-line bg-arch p-3 text-left hover:border-ink"
                      aria-label={`Add ${w.name}`}
                      onClick={() => set([...chosen, w])}
                    >
                      <Bottle whisky={w} className="h-16 w-10 flex-none" />
                      <span className="min-w-0 flex-1">
                        <span className="block leading-tight font-semibold">{w.name}</span>
                        <span className="text-mute">{w.price ? rand(w.price.rand) : 'No price yet'}</span>
                      </span>
                      <Plus size="1.3rem" weight="bold" className="flex-none" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {typed && !found.length && <p className="mt-4">No match. Try a shorter name.</p>}
        </section>
      )}
    </div>
  );
}
