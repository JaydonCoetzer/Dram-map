import { Heart } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { matchesSearch } from '../lib/filters';
import { LISTS, savedWhiskies } from '../lib/shelf';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { SearchBox, StarRow } from './ui';

const FIRST = 24;

/** One saved bottle as a row, so many fit on a screen and are easy to scan. */
function Row({ whisky }: { whisky: Whisky }) {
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
          {note && (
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

/** Everything someone saved, with a button for each kind and a search of its own. */
export function MyList() {
  const { shelf, byKey } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [everything, setEverything] = useState(false);
  const saved = useMemo(() => savedWhiskies(shelf, byKey), [shelf, byKey]);
  const current = LISTS.find((l) => l.id === params.get('list')) ?? LISTS[0];
  const q = query.trim().toLowerCase();
  const inList = saved.filter((w) => current.has(shelf[w.key]));
  const byStars = current.id === 'liked' || current.id === 'rated';
  const list = inList
    .filter((w) => !q || matchesSearch(w, q) || shelf[w.key].note?.toLowerCase().includes(q))
    .sort((a, b) => (byStars ? shelf[b.key].stars! - shelf[a.key].stars! : 0));
  const visible = everything || q ? list : list.slice(0, FIRST);

  return (
    <section aria-label="Saved whiskies" className="mt-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a list">
        {LISTS.map((l) => (
          <button
            key={l.id}
            aria-pressed={l === current}
            className={`btn px-4 ${l === current ? 'btn-on' : ''}`}
            onClick={() => {
              setEverything(false);
              setParams(l.id === 'all' ? {} : { list: l.id }, { replace: true, preventScrollReset: true });
            }}
          >
            {l.name} <span className="tabular-nums">{saved.filter((w) => l.has(shelf[w.key])).length}</span>
          </button>
        ))}
      </div>
      {(saved.length > 5 || q) && (
        <div className="mt-4 max-w-xl">
          <SearchBox id="my-search" value={query} onChange={setQuery} placeholder="Find one of yours" />
        </div>
      )}
      <p role="status" className="sr-only">
        {current.name}: {list.length} {list.length === 1 ? 'whisky' : 'whiskies'}
      </p>
      {visible.length ? (
        <ul className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((w) => (
            <Row key={w.key} whisky={w} />
          ))}
        </ul>
      ) : (
        <div className="mt-5 rounded-lg bg-band px-6 py-8">
          <p className="max-w-prose text-lg">
            {!inList.length ? (
              current.empty
            ) : current.id === 'all' ? (
              'None of your whiskies match that.'
            ) : (
              <>Nothing in {current.name} matches that.</>
            )}
          </p>
          {inList.length ? (
            <button className="btn mt-4" onClick={() => (setQuery(''), setParams({}, { replace: true, preventScrollReset: true }))}>
              Show everything I saved
            </button>
          ) : (
            <Link to="/whiskies" className="btn mt-4">
              Browse whiskies
            </Link>
          )}
        </div>
      )}
      {visible.length < list.length && (
        <button className="btn mt-6 px-8" onClick={() => setEverything(true)}>
          Show all {list.length}
        </button>
      )}
    </section>
  );
}

/** The last few saved bottles, for the home page. */
export function MyListPeek() {
  const { shelf, byKey } = useApp();
  const saved = savedWhiskies(shelf, byKey);
  if (!saved.length) return null;
  return (
    <section className="wrap pt-10 lg:pt-14" aria-labelledby="my-list-title">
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
