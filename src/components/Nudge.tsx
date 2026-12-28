import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { answered, likelyTried, loadNudge, nextNudge, notNow, saveNudge, type Nudge as State } from '../lib/nudge';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { StarInput } from './Rating';
import { WhiskyPicker } from './WhiskyPicker';

/** Read once, as the site opens, so a list started on this visit does not count as an old one. */
saveNudge(loadNudge());

/** Asks someone who comes back if they have tried a new whisky, and lets them rate it on the spot. */
export function Nudge() {
  const { byKey, shelf, updateItem, markNotHad, canEdit } = useApp();
  const [state, setState] = useState(() => {
    const next = nextNudge(loadNudge(), shelf);
    // Without storage it would come back every time, so then it does not show at all.
    return saveNudge(next) ? next : { ...next, open: null };
  });
  const [w, setW] = useState<Whisky | null>(null);
  const [thanks, setThanks] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) title.current?.focus({ preventScroll: true });
    moved.current = true;
  }, [w, thanks]);
  const close = (next: State) => {
    setState(next);
    saveNudge(next);
  };

  if ((!state.open && !thanks) || !canEdit) return null;
  const likely = likelyTried(shelf, byKey);
  return (
    <section aria-labelledby="nudge-title" className="wrap py-6">
      <div className="max-w-3xl rounded-lg bg-band p-4 sm:p-6">
        {thanks && w ? (
          <>
            <h2 ref={title} id="nudge-title" tabIndex={-1} className="text-2xl outline-none sm:text-3xl">
              Thanks, that helps
            </h2>
            <p className="mt-1">
              {w.name} is now under Rated, and your suggestions fit you a little better.{' '}
              <Link to="/shelf" className="link">
                See My list
              </Link>
            </p>
          </>
        ) : w ? (
          <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-x-6">
            <div className="grid h-32 place-items-center rounded-lg bg-page p-2 sm:row-span-2 sm:h-full">
              <Bottle whisky={w} className="h-28 w-auto max-w-full object-contain sm:h-44" />
            </div>
            <h2 ref={title} id="nudge-title" tabIndex={-1} className="self-center text-2xl leading-tight text-pretty wrap-anywhere outline-none sm:text-3xl">
              How was {w.name}?
            </h2>
            <div className="col-span-2 sm:col-span-1 sm:col-start-2">
              <StarInput
                whisky={w}
                onRate={() => {
                  markNotHad(w.key, false);
                  if (shelf[w.key]?.want) updateItem(w.key, { want: false });
                  close(answered(state));
                  setThanks(true);
                }}
              />
              <button className="btn mt-1" onClick={() => setW(null)}>
                Choose another
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 ref={title} id="nudge-title" tabIndex={-1} className="text-2xl outline-none sm:text-3xl">
              Tried a new whisky lately?
            </h2>
            <p className="mt-1 text-mute">Rate it while you remember it.{likely.length > 0 && ' Was it one of these?'}</p>
            {likely.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2.5 sm:max-w-md sm:gap-4">
                {likely.map((b) => (
                  <li key={b.key}>
                    <button
                      onClick={() => setW(b)}
                      className="flex h-full w-full flex-col items-center rounded-lg border border-line bg-page p-2.5 text-center transition-[scale,border-color] duration-150 ease-out hover:border-accent active:scale-[0.98]"
                    >
                      <Bottle whisky={b} className="h-24 w-auto max-w-full object-contain sm:h-28" />
                      <span className="mt-2 grid flex-1 place-items-center text-sm leading-snug font-semibold wrap-anywhere">{b.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <WhiskyPicker
                chosen={[]}
                most={1}
                ideas={false}
                hide={Object.keys(shelf).filter((k) => shelf[k].stars)}
                onChange={([key]) => setW(byKey.get(key) ?? null)}
              />
            </div>
            <button className="btn btn-quiet mt-2" onClick={() => close(notNow(state))}>
              Not now
            </button>
          </>
        )}
      </div>
    </section>
  );
}
