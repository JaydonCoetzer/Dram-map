import { SlidersHorizontal } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ActiveFilters, FilterDialog, FilterSidebar } from '../components/Filters';
import { Grid, SearchBox, WhiskyCard } from '../components/ui';
import { countFilters, SORTS, sortWhiskies, type SortKey } from '../lib/filters';
import { PAGE_SIZE, useApp } from '../state/AppState';

export function Browse() {
  const { shown, query, setQuery, sort, setSort, anchors, filters, limit, setLimit, startSearch } = useApp();
  const [open, setOpen] = useState(false);
  const sorted = useMemo(() => sortWhiskies(shown, sort, anchors), [shown, sort, anchors]);
  const active = countFilters(filters);
  return (
    <div className="wrap py-8 lg:py-12">
      <h1 className="text-4xl font-extrabold wrap-anywhere">Browse whiskies</h1>
      <div className="mt-6 grid gap-x-12 lg:grid-cols-[17rem_1fr]">
        <FilterSidebar />
        <div className="min-w-0">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <SearchBox id="search" value={query} onChange={setQuery} />
            <div className="flex gap-3">
              <button className="btn flex-1 px-4 lg:hidden" onClick={() => setOpen(true)}>
                <SlidersHorizontal size="1.3em" aria-hidden />
                Filters{active ? ` (${active})` : ''}
              </button>
              <select
                aria-label="Sort by"
                className="field min-w-0 flex-1 px-3 sm:w-56"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 mb-6 space-y-2">
            <p role="status" className="text-lg font-semibold">
              {shown.length} {shown.length === 1 ? 'bottle' : 'bottles'}
            </p>
            <ActiveFilters />
            {sort === 'match' && !anchors.length && (
              <p className="rounded-md bg-tint px-4 py-3">
                We don't know your taste yet.{' '}
                <Link to="/quiz" className="link">
                  Take the taste quiz
                </Link>{' '}
                or give a few whiskies 4 or 5 stars.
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
            <div className="rounded-lg bg-band px-6 py-12 text-center">
              <p className="font-display text-2xl font-extrabold">Nothing matches</p>
              <p className="mt-2 text-mute">Try a shorter name, or remove a filter.</p>
              <button className="btn btn-main mt-5" onClick={() => startSearch()}>
                Show all whiskies
              </button>
            </div>
          )}
          {sorted.length > limit && (
            <div className="mt-12 text-center">
              <p className="mb-3 text-mute">
                Showing {limit} of {sorted.length}
              </p>
              <button className="btn btn-main px-8" onClick={() => setLimit(limit + PAGE_SIZE)}>
                Show more
              </button>
            </div>
          )}
        </div>
      </div>
      <FilterDialog open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
