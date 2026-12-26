import { ArrowLeft } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { NewBadge, SaveStatus, StarInput } from '../components/Rating';
import { RegionName } from '../components/ui';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { ENOUGH, nextRound } from '../lib/taste';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** Goes through well known bottles one at a time. Each answer brings up the next one. */
export function RatePage() {
  const { all, byKey, shelf, rated, notHad, markNotHad, updateItem, canEdit } = useApp();
  const fresh = () => nextRound(all, (k) => !!shelf[k]?.stars || notHad.includes(k));
  const [round, setRound] = useState<Whisky[]>(fresh);
  const [at, setAt] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    // Read the next bottle out loud, but leave the page alone when it first opens.
    if (moved.current) title.current?.focus({ preventScroll: true });
    moved.current = true;
    if (at >= round.length) window.scrollTo({ top: 0 });
  }, [at, round]);

  // Until an account has loaded we do not know what was rated before, so wait before choosing bottles.
  const ready = useRef(canEdit);
  useEffect(() => {
    if (canEdit && !ready.current) {
      ready.current = true;
      setRound(fresh());
      setAt(0);
    }
  });

  const w = round[at];
  const left = ENOUGH - rated.length;
  const next = () => setAt((i) => i + 1);
  const count = round.filter((x) => shelf[x.key]?.stars).length;

  return (
    <div className="wrap max-w-4xl py-6 lg:py-10">
      <title>Rate whiskies you know | Potstill</title>
      <h1 className="text-3xl sm:text-5xl">Rate whiskies you know</h1>
      <p className="mt-2 text-lg text-mute" role="status">
        {left > 0 ? `${rated.length} of ${ENOUGH} rated. Then we can match bottles to you.` : `${rated.length} rated. Each one makes your matches better.`}
      </p>

      {w ? (
        <section className="mt-5 rounded-lg bg-band p-5 sm:p-8">
          <div className="flex items-center justify-between gap-4 text-mute">
            <span>
              Bottle {at + 1} of {round.length}
            </span>
            {at > 0 && (
              <button className="btn btn-quiet" onClick={() => setAt(at - 1)}>
                <ArrowLeft size="1.2em" weight="bold" aria-hidden />
                Previous
              </button>
            )}
          </div>
          <div key={w.key} className="set-down mt-3 grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-5 gap-y-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-x-10">
            <div className="grid h-52 place-items-center rounded-lg bg-tile p-3 sm:row-span-2 sm:h-88">
              <Bottle whisky={w} className="h-44 w-auto max-w-full object-contain sm:h-76" />
            </div>
            <div className="sm:self-end">
              <p className="text-mute">
                <RegionName whisky={w} />
              </p>
              <h2 ref={title} tabIndex={-1} className="mt-1 text-3xl leading-tight wrap-anywhere outline-none sm:text-5xl">
                {w.name}
              </h2>
            </div>
            <fieldset disabled={!canEdit} className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:self-start">
              <StarInput
                whisky={w}
                onRate={() => {
                  markNotHad(w.key, false);
                  next();
                }}
              />
              <div className="mt-3 grid gap-3 sm:flex sm:flex-wrap">
                <button
                  className="btn min-h-12 px-6"
                  onClick={() => {
                    markNotHad(w.key, true);
                    next();
                  }}
                >
                  Haven't had it
                </button>
                <button
                  className="btn min-h-12 px-6"
                  onClick={() => {
                    markNotHad(w.key, true);
                    updateItem(w.key, { want: true });
                    next();
                  }}
                >
                  No, but I want to try it
                </button>
              </div>
            </fieldset>
          </div>
        </section>
      ) : (
        <section className="mt-5 rounded-lg bg-tint p-6 sm:p-10">
          <h2 ref={title} tabIndex={-1} className="text-3xl outline-none sm:text-5xl">
            {!round.length ? 'You have been through them all' : count ? `You rated ${count} this time` : 'None of those? No problem'}
          </h2>
          <p className="mt-3 max-w-prose text-lg">
            {left > 0
              ? `Rate ${left} more and we can say how well each whisky suits you.`
              : 'Your matches are up to date. Stop here, or carry on with ten more.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {round.length > 0 && (
              <button
                className={`btn min-h-12 px-6 ${left > 0 ? 'btn-main' : ''}`}
                onClick={() => {
                  setRound(fresh());
                  setAt(0);
                }}
              >
                Show me ten more
              </button>
            )}
            <Link to={left > 0 ? '/shelf' : '/shelf#matches'} className={`btn min-h-12 px-6 ${left > 0 ? '' : 'btn-main'}`}>
              {left > 0 ? 'Go to My list' : 'See my matches'}
            </Link>
          </div>
        </section>
      )}
      <NewBadge />
      <SaveStatus />

      <section className="mt-8 border-t border-line pt-8">
        <h2 className="text-3xl">Or choose one yourself</h2>
        <div className="mt-4">
          <WhiskyPicker
            chosen={[]}
            most={1}
            hide={Object.keys(shelf).filter((k) => shelf[k].stars)}
            onChange={([key]) => {
              const chosen = byKey.get(key);
              if (!chosen) return;
              setRound([...round.slice(0, at), chosen, ...round.slice(at).filter((x) => x.key !== key)]);
              window.scrollTo({ top: 0 });
            }}
          />
        </div>
      </section>
    </div>
  );
}
