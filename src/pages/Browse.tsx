import { SlidersHorizontal } from '@phosphor-icons/react';
import { matchesSearch, mended } from '../lib/search';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ActiveFilters, FilterDialog } from '../components/Filters';
import { Dropdown, Grid, SearchBox, WhiskyCard } from '../components/ui';
import { ENOUGH } from '../lib/taste';
import { COLLECTIONS, countFilters, SORTS, sortWhiskies, type SortKey } from '../lib/filters';
import { REGIONS } from '../lib/whisky';
import { PAGE_SIZE, useApp } from '../state/AppState';

type RegionName = (typeof REGIONS)[number]['name'];
const ABOUT: Record<RegionName, string> = {
  Speyside: 'Scotch from around the River Spey. Mostly fruity and sweet.',
  'Highlands and Lowlands': 'Scotch from the mainland. The Highlands range widely, and the Lowlands are light and soft.',
  'Islay and Islands': 'Scotch from the coast and islands. Often smoky, sometimes salty.',
  Irish: 'Often smooth and easy to drink, with little smoke.',
  American: 'Bourbon and its neighbours. Sweet, with vanilla from new oak casks.',
  'South African': 'Made close to home, where warm weather ages whisky faster.',
  Japanese: 'Careful, balanced whisky, inspired by Scotch.',
  'Rest of the world': 'Single malts from Taiwan, India, Israel and Wales.',
  'Blends and other': 'Whiskeys mixed from several distilleries, and a few that keep theirs secret.',
  'Liqueurs and flavoured': 'Sweet drinks made with whisky or in its style. Most are lower in alcohol.',
};

const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

export function Browse() {
  const { all, shown, query, setQuery, sort, setSort, anchors, matchFor, rated, filters, limit, setLimit, startSearch } = useApp();
  const [open, setOpen] = useState(false);
  // The search button at the top of every page brings people here, ready to type.
  const { state, key: visit } = useLocation();
  useEffect(() => {
    if (state?.search) document.getElementById('search')?.focus();
  }, [state, visit]);
  const sorted = useMemo(() => sortWhiskies(shown, sort, anchors, matchFor, query), [shown, sort, anchors, matchFor, query]);
  const active = countFilters(filters);
  const fixed = mended(query);
  // A filter left on from before can hide just what someone is looking for.
  const hidden = !shown.length && active && query.trim() ? all.filter((w) => matchesSearch(w, query)).length : 0;
  const only = filters.region?.length === 1 ? (filters.region[0] as RegionName) : null;
  return (
    <div className="relative overflow-x-clip">
      <title>{`${only ?? 'Browse whiskeys'} | Potstill`}</title>
      <div aria-hidden="true" className="arch absolute top-6 left-1/2 h-140 w-[min(34rem,94vw)] -translate-x-1/2 mask-[linear-gradient(#000_45%,transparent)]" />
      <div className="wrap relative pt-8 pb-9 lg:pt-12 lg:pb-12">
        <header className="mx-auto max-w-xl text-center">
          <h1 className="text-[min(2rem,10vw)] wrap-anywhere sm:text-6xl">{only ?? 'Browse whiskeys'}</h1>
          <p className={`mx-auto mt-4 max-w-[26rem] text-lg ${only ? '' : 'max-sm:hidden'}`}>
            {only ? ABOUT[only] : 'Search by name, flavour or region, or use the filters to narrow it down.'}
          </p>
          <div className="mx-auto mt-5 max-w-md sm:mt-6">
            <SearchBox id="search" value={query} onChange={setQuery} />
          </div>
        </header>
        <div
          className="-mx-4 mt-5 flex gap-2.5 sm:mt-8 overflow-x-auto px-4 pb-2 sm:mx-auto sm:max-w-2xl sm:flex-wrap sm:justify-center sm:px-0"
          role="group"
          aria-label="Quick picks"
        >
          <Link to="/brands" className="btn flex-none px-4">
            Brands A to Z
          </Link>
          {COLLECTIONS.map((c) => {
            const on = same(filters, c.filters);
            return (
              <button
                key={c.title}
                aria-pressed={on}
                className={`btn flex-none px-4 ${on ? 'btn-on' : ''}`}
                onClick={() => startSearch(on ? {} : { filters: c.filters })}
              >
                {c.title}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 sm:mt-6 sm:pb-6">
          <div className="contents sm:flex sm:items-center sm:gap-5">
            <button className="btn btn-main sm:px-8" onClick={() => setOpen(true)}>
              <SlidersHorizontal size="1.3em" aria-hidden />
              Filters{active ? ` (${active})` : ''}
            </button>
            <p role="status" className="text-lg max-sm:order-last max-sm:w-full">
              <span className="font-semibold text-accent">{shown.length.toLocaleString('en-US')}</span> {shown.length === 1 ? 'bottle' : 'bottles'}
            </p>
          </div>
          <Dropdown
            label="Sort by"
            className="max-sm:min-w-44 max-sm:flex-1 sm:w-64"
            value={sort}
            options={SORTS.map((s) => ({ value: s.key as SortKey, title: s.title }))}
            onChange={setSort}
          />
        </div>
        <div className="mt-4 mb-6 space-y-2">
          {fixed && shown.length > 0 && (
            <p>
              Showing results for <strong>{fixed}</strong>.
            </p>
          )}
          <ActiveFilters />
          {sort === 'match' && !anchors.length && rated.length < ENOUGH && (
            <p className="rounded-lg bg-tint px-5 py-3">
              We don't know your taste yet.{' '}
              <Link to="/quiz" state={{ redo: true }} className="link">
                Take the taste quiz
              </Link>{' '}
              or{' '}
              <Link to="/rate" className="link">
                rate {ENOUGH} whiskeys you know
              </Link>
              .
            </p>
          )}
        </div>
          {sorted.length ? (
            <Grid>
              {sorted.slice(0, limit).map((w) => (
                <WhiskyCard key={w.key} whisky={w} />
              ))}
            </Grid>
          ) : (
            <div className="rounded-lg bg-band px-6 py-8 text-center">
              <p className="font-display text-4xl">Nothing matches</p>
              <p className="mt-2 text-mute">
                {hidden
                  ? `Your filters are hiding ${hidden === 1 ? 'one bottle that matches' : `${hidden} bottles that match`} “${query.trim()}”.`
                  : active
                    ? 'Try a shorter name, or remove a filter.'
                    : 'Try a shorter name, or a flavour such as honey.'}
              </p>
              <button className="btn btn-main mt-5" onClick={() => startSearch(hidden ? { query } : {})}>
                {hidden ? `Show ${hidden === 1 ? 'it' : 'them'} without filters` : 'Show all whiskeys'}
              </button>
            </div>
          )}
          {sorted.length > limit && (
            <div className="mt-8 text-center">
              <p className="mb-3 text-mute">
                Showing {limit} of {sorted.length.toLocaleString('en-US')}
              </p>
              <button className="btn btn-main px-8" onClick={() => setLimit(limit + PAGE_SIZE)}>
                Show more
              </button>
            </div>
          )}
      </div>
      <FilterDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
