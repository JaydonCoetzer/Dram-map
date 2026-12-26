import { Heart, SlidersHorizontal } from '@phosphor-icons/react';
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { countFilters, fits, flipFilter, sortWhiskies, type FilterKey } from '../lib/filters';
import { matchesSearch } from '../lib/search';
import { LIST_SORTS, LISTS, savedWhiskies, type ListSort } from '../lib/shelf';
import { rand, type Whisky } from '../lib/whisky';
import { useApp, type ListView } from '../state/AppState';
import { Bottle } from './Bottle';
import { Cabinet, EmptyShelf } from './Cabinet';
import { ActiveFilters, FilterDialog } from './Filters';
import { SearchBox, StarRow } from './ui';

/** How many show before "See full list". */
const FIRST = 5;

/** One bottle as a row, so many fit on a screen and are easy to scan. `about` takes the place of their own note. */
export function Row({ whisky, about }: { whisky: Whisky; about?: string }) {
  const { shelf, updateItem, canEdit } = useApp();
  const item = shelf[whisky.key] ?? {};
  const note = item.note?.trim();
  const marks = [item.want && 'Want to try', item.have && 'I own it'].filter(Boolean).join(', ');
  return (
    <li className="relative flex rounded-lg bg-band">
      <Link to={`/whiskies/${whisky.key}`} className="group flex min-w-0 flex-1 items-center gap-4 rounded-lg p-3 pr-14">
        <span className="grid h-22 w-16 flex-none place-items-center rounded-lg bg-tile">
          <Bottle whisky={whisky} className="h-19 w-auto max-w-13 object-contain" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-lg leading-snug font-semibold [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">
            {whisky.name}
          </span>
          {!!item.stars && <StarRow stars={item.stars} className="mt-1" />}
          <span className="mt-1 text-sm text-mute">
            {[whisky.price && rand(whisky.price.rand), marks].filter(Boolean).join(', ') || 'No price yet'}
          </span>
          {about && <span className="mt-1 line-clamp-2 text-sm">{about}</span>}
          {note && !about && (
            <span className="mt-1 line-clamp-2 text-sm">
              <span className="sr-only">Your note: </span>
              {note}
            </span>
          )}
        </span>
      </Link>
      <button
        className="absolute top-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-arch text-ink transition-[scale] duration-150 ease-out active:scale-90"
        aria-pressed={!!item.want}
        aria-label={`Want to try ${whisky.name}`}
        disabled={!canEdit}
        onClick={() => updateItem(whisky.key, { want: !item.want })}
      >
        <Heart size="1.4rem" weight={item.want ? 'fill' : 'regular'} aria-hidden />
      </button>
    </li>
  );
}

/** Everything someone saved. A handful at first, with its own search, filters and order. */
export function MyList() {
  const { shelf, byKey, listView, setListView } = useApp();
  const { filters, query, full } = listView;
  const change = (next: Partial<ListView>) => setListView((v) => ({ ...v, ...next }));
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const top = useRef<HTMLElement>(null);
  const saved = useMemo(() => savedWhiskies(shelf, byKey), [shelf, byKey]);
  const current = LISTS.find((l) => l.id === params.get('list')) ?? LISTS[0];
  const sort = listView.sort ?? (current.id === 'liked' || current.id === 'rated' ? 'stars' : 'new');
  const q = query.trim().toLowerCase();
  const inList = saved.filter((w) => current.has(shelf[w.key]));
  const searched = inList.filter((w) => !q || matchesSearch(w, q) || shelf[w.key].note?.toLowerCase().includes(q));
  const narrowed = searched.filter((w) => fits(w, filters, shelf));
  const list =
    sort === 'new'
      ? narrowed
      : sort === 'stars'
        ? [...narrowed].sort((a, b) => (shelf[b.key].stars ?? 0) - (shelf[a.key].stars ?? 0))
        : sortWhiskies(narrowed, sort, []);
  const visible = full ? list : list.slice(0, FIRST);
  const own = {
    all: searched,
    filters,
    toggle: (key: FilterKey, value: string) => setListView((v) => ({ ...v, filters: flipFilter(v.filters, key, value) })),
    clear: () => change({ filters: {} }),
  };
  const active = countFilters(filters);

  return (
    <section ref={top} aria-label="Saved whiskeys" className="mt-5 scroll-mt-32">
      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="group"
        aria-label="Choose a list"
      >
        {LISTS.map((l) => (
          <button
            key={l.id}
            aria-pressed={l === current}
            className={`btn flex-none px-4 ${l === current ? 'btn-on' : ''}`}
            onClick={() => {
              change({ full: false });
              setParams(l.id === 'all' ? {} : { list: l.id }, { replace: true, preventScrollReset: true });
            }}
          >
            {l.name} <span className="tabular-nums">{saved.filter((w) => l.has(shelf[w.key])).length}</span>
          </button>
        ))}
      </div>
      {list.length > 0 && <Cabinet whiskies={list} name={current.name} />}
      {((saved.length > 1 && inList.length > 0) || q || active > 0) && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {(saved.length > FIRST || q) && (
            <div className="w-full md:w-auto md:max-w-md md:flex-1">
              <SearchBox id="my-search" value={query} onChange={(v) => change({ query: v })} placeholder="Find one of yours" />
            </div>
          )}
          <button className="btn" onClick={() => setOpen(true)}>
            <SlidersHorizontal size="1.3em" aria-hidden />
            Filters{active ? ` (${active})` : ''}
          </button>
          <select
            aria-label="Sort my list by"
            className="field w-auto min-w-40 flex-1 md:max-w-64"
            value={sort}
            onChange={(e) => change({ sort: e.target.value as ListSort })}
          >
            {LIST_SORTS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.title}
              </option>
            ))}
          </select>
        </div>
      )}
      {active > 0 && (
        <div className="mt-3">
          <ActiveFilters own={own} />
        </div>
      )}
      <p role="status" className="sr-only">
        {current.name}: {list.length} {list.length === 1 ? 'whisky' : 'whiskeys'}
      </p>
      {visible.length ? (
        <ul className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((w) => (
            <Row key={w.key} whisky={w} />
          ))}
          {/* Fills the last place of the grid on wide screens. */}
          {list.length > FIRST && (
            <li className="flex">
              <button
                className="btn w-full md:min-h-28 md:rounded-lg"
                aria-expanded={full}
                onClick={() => {
                  change({ full: !full });
                  if (full) top.current?.scrollIntoView();
                }}
              >
                {full ? 'Show fewer' : `See full list (${list.length})`}
              </button>
            </li>
          )}
        </ul>
      ) : !inList.length ? (
        <EmptyShelf>
          <p className="max-w-prose text-pretty">{current.empty}</p>
          <Link to="/whiskies" className="btn mt-3">
            Browse whiskeys
          </Link>
        </EmptyShelf>
      ) : (
        <div className="mt-5 rounded-lg bg-band px-6 py-7">
          <p className="max-w-prose text-lg">
            {current.id === 'all' ? (
              'None of your whiskeys match that.'
            ) : (
              <>Nothing in {current.name} matches that.</>
            )}
          </p>
          <button
            className="btn mt-4"
            onClick={() => {
              change({ query: '', filters: {} });
              setParams({}, { replace: true, preventScrollReset: true });
            }}
          >
            Show everything I saved
          </button>
        </div>
      )}
      <FilterDialog open={open} onClose={() => setOpen(false)} count={list.length} own={own} />
    </section>
  );
}

/** The last few saved bottles, for the home page. */
export function MyListPeek() {
  const { shelf, byKey } = useApp();
  const saved = savedWhiskies(shelf, byKey);
  if (!saved.length) return null;
  return (
    <section className="wrap pt-7 lg:pt-9" aria-labelledby="my-list-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="my-list-title" className="text-3xl">
          My list
        </h2>
        <Link to="/shelf" className="btn">
          {saved.length > 3 ? `See all ${saved.length}` : 'Open my list'}
        </Link>
      </div>
      <ul className="mt-5 grid gap-3 md:grid-cols-3">
        {saved.slice(0, 3).map((w) => (
          <Row key={w.key} whisky={w} />
        ))}
      </ul>
    </section>
  );
}

/** Says where a bottle went after a tap on its heart, with a way to go there. */
export function SavedNotice() {
  const { justSaved, setJustSaved } = useApp();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {justSaved && (
        <p key={justSaved.key} className="set-down on-dark pointer-events-auto flex items-center gap-4 rounded-lg bg-olive px-5 py-3 text-page shadow-lg">
          <span>
            Saved to <strong>Want to try</strong>
          </span>
          <Link to="/shelf?list=want" className="min-h-11 content-center font-semibold underline underline-offset-4" onClick={() => setJustSaved(null)}>
            See my list
          </Link>
        </p>
      )}
    </div>
  );
}
