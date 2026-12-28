import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RateCard } from '../components/RateCard';
import { NewBadge, SaveStatus } from '../components/Rating';
import { Versus } from '../components/Versus';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { ENOUGH, nextRound } from '../lib/taste';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** Goes through well known bottles one at a time. Each answer brings up the next one. */
export function RatePage() {
  const { all, byKey, shelf, rated, notHad, canEdit, quiz } = useApp();
  const fresh = () => nextRound(all, (k) => !!shelf[k]?.stars || notHad.includes(k));
  const [round, setRound] = useState<Whisky[]>(fresh);
  const [at, setAt] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!round.length || at < round.length) return;
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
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
  const count = round.filter((x) => shelf[x.key]?.stars).length;

  return (
    <div className="wrap max-w-4xl py-6 lg:py-7">
      <title>Rate whiskeys you know | Potstill</title>
      <h1 className="text-3xl sm:text-5xl">Rate whiskeys you know</h1>
      <p className="mt-2 text-lg text-mute" role="status">
        {left > 0 ? `${rated.length} of ${ENOUGH} rated. Then we can match bottles to you.` : `${rated.length} rated. The more you rate, the better we know your taste.`}
      </p>

      {w ? (
        <div className="mt-5">
          <RateCard whisky={w} at={at} total={round.length} onNext={() => setAt((i) => i + 1)} onBack={() => setAt(at - 1)} />
        </div>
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
            {!quiz && (
              <Link to="/quiz" className="btn min-h-12 px-6">
                Take the taste quiz
              </Link>
            )}
          </div>
        </section>
      )}
      {!w && <Versus className="mt-5" />}
      <NewBadge />
      <SaveStatus quiet />

      <section className="mt-8 border-t border-line pt-8">
        <h2 className="text-3xl">Looking for another one?</h2>
        <div className="mt-4">
          <WhiskyPicker
            chosen={[]}
            most={1}
            ideas={false}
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
