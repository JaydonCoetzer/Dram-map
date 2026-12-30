import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENOUGH } from '../lib/taste';
import { forget, orderOf, settle } from '../lib/versus';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { InfoButton } from './InfoButton';
import { StarInput } from './Rating';

const names = (list: Whisky[]) => new Intl.ListFormat('en-GB').format(list.map((w) => w.name));

/** Two or three bottles: which is best, and stars for each. Both teach us someone's taste. */
export function RankThese({ list, title }: { list: Whisky[]; /** Asked first, where they may not have had them. */ title?: string }) {
  const { shelf, updateItem, canEdit, rated } = useApp();
  const keys = list.map((w) => w.key);
  // Best first.
  const [order, setOrder] = useState(() => orderOf(shelf, keys));
  const [close, setClose] = useState(false);
  // A second tap by accident should not answer the next question.
  const ready = useRef(0);
  useEffect(() => {
    ready.current = Date.now() + 350;
  }, [order]);

  const byKey = new Map(list.map((w) => [w.key, w]));
  const left = list.filter((w) => !order.includes(w.key));
  const done = close || left.length < 2;
  const ranked = [...order.map((k) => byKey.get(k)!), ...(left.length === 1 ? left : [])];
  const bare = list.filter((w) => !shelf[w.key]?.stars);
  const best = byKey.get(order[0]);
  const above = best && list.find((w) => (shelf[w.key]?.stars ?? 0) > (shelf[best.key]?.stars ?? 9));

  const say = (next: string[]) => {
    if (Date.now() < ready.current) return;
    for (const [key, patch] of settle(shelf, next, keys)) updateItem(key, patch);
    setOrder(next);
    setClose(!next.length);
  };
  const again = () => {
    for (const [key, patch] of forget(shelf, keys)) updateItem(key, patch);
    setOrder([]);
    setClose(false);
  };

  const Ask = title ? 'h3' : 'h2';
  return (
    <section id="rank" aria-labelledby="rank-title" className="mt-7 scroll-mt-32 rounded-lg bg-tint p-4 sm:p-7 lg:scroll-mt-20">
      {title && (
        <h2 id="rank-title" tabIndex={-1} className="text-3xl outline-none">
          {title}
        </h2>
      )}
      <div aria-live="polite">
        {done ? (
          <div className={title && 'mt-2'}>
            <p id={title ? undefined : 'rank-title'} className="text-xl">
              {close ? (
                'Too close to call.'
              ) : (
                <>
                  You like <strong>{ranked[0].name}</strong> {ranked.length > 2 ? 'best' : 'more'}
                  {ranked.length > 2 && `, then ${ranked[1].name}, then ${ranked[2].name}`}.
                </>
              )}
            </p>
            <p className="mt-1">
              {bare.length
                ? `Give stars to ${bare.length === 2 && list.length === 2 ? 'both' : names(bare)} so this counts towards your taste.`
                : above
                  ? `You gave ${above.name} more stars, so change those if you've changed your mind.`
                  : 'This now counts towards your taste.'}
            </p>
          </div>
        ) : (
          <>
            <div className={`flex items-center gap-1 ${title ? 'mt-1' : ''}`}>
              <Ask id={title ? undefined : 'rank-title'} className={title ? 'text-xl' : 'text-3xl'}>
                {order.length ? 'And of the other two?' : list.length > 2 ? 'Which one is best?' : 'Which one is better?'}
              </Ask>
              <InfoButton about="Why we ask">
                Which one you'd pick, and your stars, tell us more about your taste. Your matches, suggestions and map get
                closer with each answer.
              </InfoButton>
            </div>
            <div className={`mt-3 grid max-w-2xl gap-2.5 sm:gap-4 ${left.length > 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {left.map((w) => (
                <button
                  key={w.key}
                  disabled={!canEdit}
                  onClick={() => say([...order, w.key])}
                  className="flex min-w-0 flex-col items-center rounded-lg border border-line bg-page px-1.5 py-3 text-center transition-[scale,border-color] duration-150 ease-out hover:border-accent active:scale-[0.98]"
                >
                  <Bottle whisky={w} className="h-28 w-auto max-w-full object-contain object-bottom sm:h-40" />
                  <span className="mt-2 grid w-full flex-1 place-items-center text-sm leading-snug font-semibold wrap-anywhere sm:text-base">{w.name}</span>
                </button>
              ))}
            </div>
            {!order.length && (
              <button className="btn mt-3" disabled={!canEdit} onClick={() => say([])}>
                Too close to call
              </button>
            )}
          </>
        )}
      </div>

      <ul aria-label="Your stars" className={`mt-4 grid grid-cols-1 gap-2.5 ${list.length > 2 ? 'lg:grid-cols-3' : 'md:grid-cols-2'}`}>
        {list.map((w) => (
          <li key={w.key} className="flex items-center gap-3 rounded-lg bg-page p-3">
            <Bottle whisky={w} className="h-18 w-9 flex-none object-contain" />
            <div className="min-w-0 flex-1">
              <p className="leading-snug font-semibold wrap-anywhere">{w.name}</p>
              <fieldset disabled={!canEdit}>
                <StarInput whisky={w} small />
              </fieldset>
            </div>
          </li>
        ))}
      </ul>
      {(done || order.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {done && rated.length >= ENOUGH && (
            <Link to="/quiz" className="btn">
              See my taste
            </Link>
          )}
          <button className="btn btn-quiet ml-0" disabled={!canEdit} onClick={again}>
            Change my answer
          </button>
        </div>
      )}
    </section>
  );
}
