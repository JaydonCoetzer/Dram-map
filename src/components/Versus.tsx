import { useRef } from 'react';
import { useKept } from '../lib/kept';
import { answer, leaning, MANY, nextPair, PAIRS } from '../lib/versus';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { InfoButton } from './InfoButton';

type Asked = [winner: string, loser: string];

/** Two bottles they gave 4 or 5 stars, side by side. Tapping the better one brings up the next two. */
export function Versus({ className = '' }: { className?: string }) {
  const { shelf, byKey, rated, updateItem, canEdit } = useApp();
  const [round, setRound] = useKept<{ done: Asked[] }>('dm_versus', { done: [] });
  const ready = useRef(0);
  const best = rated.filter((r) => r.stars >= 4).sort((a, b) => b.score - a.score);
  if (best.length < MANY) return null;
  const { done } = round;
  const pair = done.length < PAIRS ? nextPair(rated, shelf) : null;
  if (!pair && !done.length) return null;

  const say = (winner: Whisky, loser: Whisky, won: 0 | 1) => {
    // A second tap by accident should not answer the next pair.
    if (Date.now() < ready.current) return;
    ready.current = Date.now() + 350;
    for (const [key, patch] of answer(shelf, winner.key, loser.key, won)) updateItem(key, patch);
    setRound({ done: [...done, [winner.key, loser.key]] });
  };
  const undo = () => {
    const [winner, loser] = done.at(-1)!;
    const { [loser]: _gone, ...rest } = shelf[winner]?.versus ?? {};
    updateItem(winner, { versus: rest });
    setRound({ done: done.slice(0, -1) });
  };
  const more = !pair && !!nextPair(rated, shelf);
  const says = leaning(shelf, byKey);

  return (
    <section aria-labelledby="versus-title" className={`max-w-3xl rounded-lg bg-tint p-4 sm:p-7 ${className}`}>
      <div className="flex items-center gap-1">
        <h2 id="versus-title" className="text-3xl">
          {pair ? 'Which one is better?' : 'Thanks, that helps'}
        </h2>
        {pair && (
          <InfoButton about="Why we ask">
            You gave both of these 4 or 5 stars. Knowing which one you'd pick tells us more about your taste, so your matches,
            suggestions and map get closer. Your stars stay the same.
          </InfoButton>
        )}
      </div>
      <div aria-live="polite">
        {pair ? (
          <>
            <p className="sr-only">
              {pair[0].name} or {pair[1].name}?
            </p>
            <div key={pair.map((w) => w.key).join()} className="mt-3 grid grid-cols-2 gap-3 sm:gap-5">
              {pair.map((w, i) => (
                <button
                  key={w.key}
                  disabled={!canEdit}
                  onClick={() => say(w, pair[1 - i], 1)}
                  className="group flex min-w-0 flex-col rounded-lg border border-line bg-page p-3 text-center transition-[scale,border-color] duration-150 ease-out hover:border-accent active:scale-[0.98] sm:p-4"
                >
                  <span className="flex h-40 items-end justify-center rounded-lg bg-tile p-3 sm:h-60">
                    <span className="set-down flex h-full items-end">
                      <Bottle whisky={w} className="h-full max-h-34 w-auto max-w-full object-contain object-bottom sm:max-h-54" />
                    </span>
                  </span>
                  <span className="grid flex-1 place-items-center pt-3 leading-snug font-semibold wrap-anywhere sm:text-lg">{w.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-2 max-w-prose text-lg">
            Your favourite so far is <strong>{best[0].w.name}</strong>. {says}
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {pair && (
          <button className="btn px-4" disabled={!canEdit} onClick={() => say(pair[0], pair[1], 0)}>
            Too close to call
          </button>
        )}
        {more && (
          <button className="btn btn-main" onClick={() => setRound({ done: [] })}>
            Ask me {PAIRS} more
          </button>
        )}
        {done.length > 0 && (
          <button className="btn btn-quiet" disabled={!canEdit} onClick={undo}>
            Undo
          </button>
        )}
        {pair && (
          <span className="ml-auto text-mute">
            {done.length + 1} of {PAIRS}
          </span>
        )}
      </div>
    </section>
  );
}
