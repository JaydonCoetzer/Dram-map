import { Check, X } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
import { countFilters, FILTER_GROUPS, optionCounts, type FilterKey, type Filters } from '../lib/filters';
import { LOCAL_STORES, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** The groups most people start with stay open. The rest open with a tap. */
const OPEN = new Set(['price', 'region', 'smoke']);

/** Filters for one list of bottles only, apart from the ones Browse and the map share. */
export type OwnFilters = { all: Whisky[]; filters: Filters; toggle: (key: FilterKey, value: string) => void; clear: () => void };

function Groups({ own }: { own?: OwnFilters }) {
  const app = useApp();
  const { shelf } = app;
  const { all, filters } = own ?? app;
  const toggleFilter = own?.toggle ?? app.toggleFilter;
  return (
    <div className="divide-y divide-line">
      {FILTER_GROUPS.map((g) => {
        const counts = optionCounts(g, all, filters, shelf);
        const chosen = filters[g.key] ?? [];
        // A short list only offers what is in it. Its own buttons already sort by rating.
        const listed = own ? g.options(all).filter((v) => counts[v] || chosen.includes(v)) : g.options(all);
        // A budget chosen on the home page can be switched off here too.
        const options = [...chosen.filter((v) => !listed.includes(v)), ...listed];
        if (own && (g.key === 'mine' || !options.length)) return null;
        return (
          <details key={g.key} open={OPEN.has(g.key) || chosen.length > 0}>
            <summary className="min-h-12 py-3 text-lg font-bold">{g.title}</summary>
            <div className="relative pb-4">
              {g.key === 'taste' && <p className="pb-2.5 text-sm text-mute">From the distillery's general notes.</p>}
              <div className="flex flex-wrap gap-2">
                {options.map((value) => {
                  const on = chosen.includes(value);
                  return (
                    <label
                      key={value}
                      className={`relative inline-flex min-h-11 items-center gap-2 rounded-pill border px-4 py-1.5 leading-tight font-semibold transition-[color,background-color,border-color,scale] duration-150 ease-out active:scale-[0.97] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${on ? 'border-olive bg-olive text-page' : 'border-line bg-arch hover:border-ink'}`}
                    >
                      <input type="checkbox" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" checked={on} onChange={() => toggleFilter(g.key, value)} />
                      {on && <Check size="1em" weight="bold" className="flex-none" aria-hidden />}
                      {value}
                      <span className={`text-sm font-normal tabular-nums ${on ? '' : 'text-mute'}`}>{counts[value] ?? 0}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}

/** The filters slide over the page, on every size of screen. */
export function FilterDialog({ open, onClose, count, own }: { open: boolean; onClose: () => void; count?: number; own?: OwnFilters }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { shown, startSearch, query } = useApp();
  const found = count ?? shown.length;
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label="Filters"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md overscroll-contain bg-page text-ink sm:rounded-l-lg backdrop:bg-coal/70"
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-3xl">Filters</h2>
            <button className="btn" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
            <Groups own={own} />
          </div>
          <div className="flex gap-3 border-t border-line px-4 py-3">
            <button className="btn" onClick={() => (own ? own.clear() : startSearch({ query }))}>
              Clear all
            </button>
            <button className="btn btn-main flex-1" onClick={onClose}>
              Show {found.toLocaleString('en-US')} {found === 1 ? 'bottle' : 'bottles'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}

/** What is switched on right now, each with its own remove button. */
export function ActiveFilters({ own }: { own?: OwnFilters }) {
  const app = useApp();
  const { setQuery, startSearch } = app;
  const filters = own?.filters ?? app.filters;
  const query = own ? '' : app.query;
  const toggleFilter = own?.toggle ?? app.toggleFilter;
  // All the local stores together read as one choice.
  const local = LOCAL_STORES.every((v) => filters.shop?.includes(v));
  const chips = Object.entries(filters).flatMap(([key, values]) =>
    values.filter((v) => !(local && key === 'shop' && LOCAL_STORES.includes(v))).map((v) => [key as FilterKey, v] as const),
  );
  if (!countFilters(filters) && !query.trim()) return null;
  const chip = (text: string, remove: () => void) => (
    <button
      key={text}
      onClick={remove}
      aria-label={`Remove ${text}`}
      className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-tint px-4 font-semibold hover:underline"
    >
      {text}
      <X size="1em" weight="bold" aria-hidden />
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {query.trim() && chip(`“${query.trim()}”`, () => setQuery(''))}
      {local && chip('Local stores', () => LOCAL_STORES.forEach((v) => toggleFilter('shop', v)))}
      {chips.map(([key, v]) => chip(v, () => toggleFilter(key, v)))}
      <button className="link min-h-11 px-2" onClick={() => (own ? own.clear() : startSearch())}>
        Clear all
      </button>
    </div>
  );
}
