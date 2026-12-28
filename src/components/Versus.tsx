import { useEffect, useRef, useState } from 'react';
import { useKept } from '../lib/kept';
import { answer, leaning, MANY, nextPair, PAIRS } from '../lib/versus';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { InfoButton } from './InfoButton';
import { RateCard } from './RateCard';

type Asked = [winner: string, loser: string];

type Answer = (winner: Whisky, loser: Whisky, won: 0 | 1) => void;
type Two = [Whisky, Whisky];

/** The two bottles as buttons. */
export function Pair({ pair, onAnswer, small }: { pair: Two; onAnswer: Answer; small?: boolean }) {
  const { canEdit } = useApp();
  const id = pair.map((w) => w.key).join();
  // A second tap by accident should not answer the next pair.
  const ready = useRef(0);
  useEffect(() => {
    ready.current = Date.now() + 350;
  }, [id]);
  return (
    <div key={id} className="mt-3 grid grid-cols-2 gap-3 sm:gap-5">
      {pair.map((w, i) => (
        <button
          key={w.key}
          disabled={!canEdit}
          onClick={() => Date.now() >= ready.current && onAnswer(w, pair[1 - i], 1)}
          className="group flex min-w-0 flex-col rounded-lg border border-line bg-page p-3 text-center transition-[scale,border-color] duration-150 ease-out hover:border-accent active:scale-[0.98] sm:p-4"
        >
          <span className={`flex w-full items-end justify-center rounded-lg bg-tile p-3 ${small ? 'h-32 sm:h-44' : 'h-40 sm:h-60'}`}>
            <span className="set-down flex h-full items-end">
              <Bottle whisky={w} className={`h-full w-auto max-w-full object-contain object-bottom ${small ? 'max-h-26 sm:max-h-38' : 'max-h-34 sm:max-h-54'}`} />
            </span>
          </span>
          <span className="grid flex-1 place-items-center self-center pt-3 leading-snug font-semibold wrap-anywhere sm:text-lg">{w.name}</span>
        </button>
      ))}
    </div>
  );
}

export const Close = ({ pair, onAnswer }: { pair: Two; onAnswer: Answer }) => (
  <button className="btn px-4" disabled={!useApp().canEdit} onClick={() => onAnswer(pair[0], pair[1], 0)}>
    Too close to call
  </button>
);

/** How many bottles in a round they have not had before we ask about two that they do know. */
const MISSES = 2;

/**
 * A round of bottles to rate. Someone who has not had many of them can say little with stars, so in between we ask
 * which of two they already like is better.
 */
export function RateRound(props: Parameters<typeof RateCard>[0]) {
  const { shelf, rated, updateItem } = useApp();
  const [misses, setMisses] = useState(0);
  const [pair, setPair] = useState<Two | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const before = useRef(pair);
  useEffect(() => {
    if (before.current === pair) return;
    before.current = pair;
    const title = box.current?.querySelector('h2');
    title?.focus({ preventScroll: true });
    // The one just answered may have been scrolled down, which would leave this title behind the menu.
    if ((title?.getBoundingClientRect().top ?? 200) < 120) box.current?.scrollIntoView();
  }, [pair]);
  const miss = () => {
    const two = misses + 1 >= MISSES ? nextPair(rated, shelf, 2) : null;
    // With nothing to ask yet, the count stays, so the next chance is taken.
    setMisses(two ? 0 : misses + 1);
    setPair(two);
  };
  const say: Answer = (winner, loser, won) => {
    for (const [key, patch] of answer(shelf, winner.key, loser.key, won)) updateItem(key, patch);
    setPair(null);
  };
  return (
    <div ref={box} className="scroll-mt-20">
      {pair ? (
        <section className={`rounded-lg bg-tint sm:p-8 ${props.small ? 'px-4 py-4' : 'p-5'}`}>
          <h2 tabIndex={-1} className="text-3xl outline-none">
            Which one is better?
          </h2>
          <p className="mt-1 text-mute">You like both of these.</p>
          <Pair pair={pair} onAnswer={say} />
          <div className="mt-3">
            <Close pair={pair} onAnswer={say} />
          </div>
        </section>
      ) : (
        <RateCard {...props} onMiss={miss} />
      )}
    </div>
  );
}

/** Two bottles they gave 4 or 5 stars, side by side. Tapping the better one brings up the next two. */
export function Versus({ className = '', least = MANY }: { className?: string; /** How many liked bottles it takes. */ least?: number }) {
  const { shelf, byKey, rated, updateItem, canEdit } = useApp();
  const [round, setRound] = useKept<{ done: Asked[] }>('dm_versus', { done: [] });
  const best = rated.filter((r) => r.stars >= 4).sort((a, b) => b.score - a.score);
  if (best.length < least) return null;
  const { done } = round;
  const pair = done.length < PAIRS ? nextPair(rated, shelf, least) : null;
  if (!pair && !done.length) return null;

  const say = (winner: Whisky, loser: Whisky, won: 0 | 1) => {
    for (const [key, patch] of answer(shelf, winner.key, loser.key, won)) updateItem(key, patch);
    setRound({ done: [...done, [winner.key, loser.key]] });
  };
  const undo = () => {
    const [winner, loser] = done.at(-1)!;
    const { [loser]: _gone, ...rest } = shelf[winner]?.versus ?? {};
    updateItem(winner, { versus: rest });
    setRound({ done: done.slice(0, -1) });
  };
  const more = !pair && !!nextPair(rated, shelf, least);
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
            <Pair pair={pair} onAnswer={say} />
          </>
        ) : (
          <p className="mt-2 max-w-prose text-lg">
            Your favourite so far is <strong>{best[0].w.name}</strong>. {says}
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {pair && <Close pair={pair} onAnswer={say} />}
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
