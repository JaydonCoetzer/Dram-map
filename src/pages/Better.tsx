import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RankThese } from '../components/RankThese';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { MOST_COMPARED } from '../lib/compare';
import { useApp } from '../state/AppState';

/** The quick way to say one whisky beats another: choose them, tap the better one, give stars. */
export function Better() {
  const { byKey } = useApp();
  const [params, setParams] = useSearchParams();
  const asked = params.get('w') ?? '';
  const chosen = useMemo(() => [...new Set(asked.split(','))].filter((k) => byKey.has(k)).slice(0, MOST_COMPARED), [asked, byKey]);
  const [adding, setAdding] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const set = (keys: string[]) => {
    if (keys.length > chosen.length) setAdding(false);
    setParams(keys.length ? { w: keys.join(',') } : {}, { replace: true, preventScrollReset: true });
  };
  const picking = chosen.length < 2 || adding;
  // The choosing part goes and the question takes its place, so start that from the top.
  const before = useRef(picking);
  useEffect(() => {
    if (before.current === picking) return;
    before.current = picking;
    top.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [picking]);

  return (
    <div className="wrap max-w-4xl py-6 lg:py-7">
      <title>Say which is better | Potstill</title>
      <h1 ref={top} tabIndex={-1} className="text-3xl outline-none sm:text-5xl">
        Say which is better
      </h1>
      {picking ? (
        <>
          <p className="mt-2 mb-5 text-lg text-mute">
            {chosen.length === 0 ? 'Choose the first one you had.' : chosen.length === 1 ? 'Now choose the one to put next to it.' : 'Choose a third one.'}
          </p>
          <WhiskyPicker chosen={chosen} most={adding ? MOST_COMPARED : 2} onChange={set} />
          {adding && (
            <button className="btn mt-5" onClick={() => setAdding(false)}>
              Just these two
            </button>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-lg text-mute">Tap the one you like more, then give stars.</p>
          <div className="-mt-3">
            <RankThese key={chosen.join()} list={chosen.map((k) => byKey.get(k)!)} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {chosen.length < MOST_COMPARED && (
              <button className="btn" onClick={() => setAdding(true)}>
                Add a third
              </button>
            )}
            <button className="btn" onClick={() => set([])}>
              Choose other bottles
            </button>
          </div>
        </>
      )}
    </div>
  );
}
