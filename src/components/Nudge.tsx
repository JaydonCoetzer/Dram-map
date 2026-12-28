import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { answered, loadNudge, nextNudge, notNow, notYet, saveNudge, type Nudge as State } from '../lib/nudge';
import { answer } from '../lib/versus';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { StarInput } from './Rating';
import { Close, Pair } from './Versus';

/** Read once, as the site opens, so bottles saved on this visit do not count as old. */
const opened = loadNudge();
saveNudge(opened);

/** One small question for someone who has been here before. It goes away once answered, and rests for some days. */
export function Nudge() {
  const app = useApp();
  const { byKey, shelf, updateItem, markNotHad, canEdit } = app;
  const [state, setState] = useState(() => {
    const next = nextNudge(loadNudge(), app);
    // Without storage it would come back every time, so then it does not show at all.
    return saveNudge(next) ? next : { ...next, ask: null };
  });
  const [thanks, setThanks] = useState<{ text: string; list?: boolean } | null>(null);
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (thanks) said.current?.focus({ preventScroll: true });
  }, [thanks]);

  const done = (next: State, words: typeof thanks) => {
    setState(next);
    saveNudge(next);
    setThanks(words);
  };
  const box = 'max-w-3xl rounded-lg bg-band p-4 sm:p-6';
  if (thanks)
    return (
      <div className="wrap py-6">
        <p ref={said} tabIndex={-1} className={`${box} outline-none`}>
          <strong>Thanks, that helps.</strong> {thanks.text}{' '}
          {thanks.list && (
            <Link to="/shelf" className="link">
              See My list
            </Link>
          )}
        </p>
      </div>
    );
  const { ask } = state;
  if (!ask || !canEdit) return null;
  const [w, other] = ask.keys.map((k) => byKey.get(k)) as (Whisky | undefined)[];
  if (ask.kind !== 'new' && !w) return null;
  const skip = (
    <button className="btn btn-quiet ml-0" onClick={() => done(notNow(state), null)}>
      Not now
    </button>
  );
  const better = 'Your suggestions now fit you a little better.';

  if (ask.kind === 'pair' && w && other)
    return (
      <section aria-labelledby="nudge-title" className="wrap py-6">
        <div className={box}>
          <h2 id="nudge-title" className="text-2xl sm:text-3xl">
            Which one is better?
          </h2>
          <p className="text-mute">You like both of these.</p>
          <Pair
            small
            pair={[w, other]}
            onAnswer={(winner, loser, won) => {
              for (const [key, patch] of answer(shelf, winner.key, loser.key, won)) updateItem(key, patch);
              done(answered(state), { text: better });
            }}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Close
              pair={[w, other]}
              onAnswer={(a, b, won) => {
                for (const [key, patch] of answer(shelf, a.key, b.key, won)) updateItem(key, patch);
                done(answered(state), { text: better });
              }}
            />
            {skip}
          </div>
        </div>
      </section>
    );

  if (ask.kind === 'new')
    return (
      <section aria-labelledby="nudge-title" className="wrap py-6">
        <div className={`${box} flex flex-wrap items-center justify-between gap-x-6 gap-y-3`}>
          <div>
            <h2 id="nudge-title" className="text-2xl sm:text-3xl">
              Tried a new whisky lately?
            </h2>
            <p className="text-mute">Give it a few stars while you remember it.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/rate#find" className="btn btn-main" onClick={() => saveNudge(answered(state))}>
              Rate it
            </Link>
            {skip}
          </div>
        </div>
      </section>
    );

  const item = shelf[w!.key];
  return (
    <section aria-labelledby="nudge-title" className="wrap py-6">
      <div className={`${box} grid grid-cols-[5rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-x-6`}>
        <Link to={`/whiskies/${w!.key}`} aria-label={`See ${w!.name}`} className="grid h-32 place-items-center rounded-lg bg-page p-2 sm:row-span-2 sm:h-full">
          <Bottle whisky={w!} className="h-28 w-auto max-w-full object-contain sm:h-44" />
        </Link>
        <div className="self-center">
          <h2 id="nudge-title" className="text-2xl leading-tight text-pretty wrap-anywhere sm:text-3xl">
            {item?.have ? `How is your ${w!.name}?` : ask.kind === 'tried' ? `Have you tried ${w!.name} yet?` : `Do you know ${w!.name}?`}
          </h2>
          {ask.kind === 'tried' && <p className="mt-1 text-mute">{item?.have ? 'You own this one.' : 'You wanted to try it.'}</p>}
        </div>
        <div className="col-span-2 sm:col-span-1 sm:col-start-2">
          <StarInput
            whisky={w!}
            onRate={() => {
              markNotHad(w!.key, false);
              if (item?.want) updateItem(w!.key, { want: false });
              done(answered(state), { text: item?.want ? `${w!.name} is now under Rated.` : better, list: true });
            }}
          />
          <div className="mt-1 flex flex-wrap gap-2">
            {!item?.have && (
              <button
                className="btn"
                onClick={() => {
                  if (ask.kind === 'tried') return done(notYet(state, w!.key), null);
                  markNotHad(w!.key, true);
                  done(answered(state), null);
                }}
              >
                {ask.kind === 'tried' ? 'Not yet' : "Haven't had it"}
              </button>
            )}
            {skip}
          </div>
        </div>
      </div>
    </section>
  );
}
