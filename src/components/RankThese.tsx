import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENOUGH } from '../lib/taste';
import { forget, orderOf, settle } from '../lib/versus';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { InfoButton } from './InfoButton';
import { StarInput } from './Rating';

const names = (list: Whisky[]) => new Intl.ListFormat('en-GB').format(list.map((w) => w.name));

/** Under a comparison: stars for each bottle, and which of them is best. Both teach us someone's taste. */
export function RankThese({ list }: { list: Whisky[] }) {
  const { shelf, updateItem, canEdit, rated } = useApp();
  // Best first. An answer waits here until the bottles have stars, because it only means something next to those.
  const [order, setOrder] = useState(() => orderOf(shelf, list.map((w) => w.key)));
  const [close, setClose] = useState(false);
  const keys = list.map((w) => w.key).join();
  useEffect(() => {
    if (!canEdit || (!order.length && !close)) return;
    for (const [key, patch] of settle(shelf, close ? [] : order, keys.split(','))) updateItem(key, patch);
  }, [order, close, shelf, keys, canEdit, updateItem]);

  const byKey = new Map(list.map((w) => [w.key, w]));
  const left = list.filter((w) => !order.includes(w.key));
  const done = close || left.length < 2;
  const ranked = [...order.map((k) => byKey.get(k)!), ...(left.length === 1 ? left : [])];
  const bare = list.filter((w) => !shelf[w.key]?.stars);
  const best = byKey.get(order[0]);
  const above = best ? list.find((w) => (shelf[w.key]?.stars ?? 0) > (shelf[best.key]?.stars ?? 9)) : undefined;
  const again = () => {
    for (const [key, patch] of forget(shelf, keys.split(','))) updateItem(key, patch);
    setOrder([]);
    setClose(false);
  };

  return (
    <section id="rank" aria-labelledby="rank-title" className="mt-7 scroll-mt-32 rounded-lg bg-tint p-4 sm:p-7 lg:scroll-mt-20">
      <div className="flex items-center gap-1">
        <h2 id="rank-title" tabIndex={-1} className="text-3xl outline-none">
          Have you tried these?
        </h2>
        <InfoButton about="Why we ask">
          Your stars, and which one you'd pick, tell us more about your taste. Your matches, suggestions and map get closer
          with each answer.
        </InfoButton>
      </div>
      <p className="mt-1 text-mute">Give stars to the ones you've had.</p>
      <ul className={`mt-3 grid grid-cols-1 gap-2.5 ${list.length > 2 ? 'lg:grid-cols-3' : 'md:grid-cols-2'}`}>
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

      <div className="mt-5" aria-live="polite">
        {done ? (
          <>
            <p className="text-lg">
              {close ? (
                'Too close to call.'
              ) : (
                <>
                  You like <strong>{ranked[0].name}</strong> best{ranked.length > 2 && `, then ${ranked[1].name}, then ${ranked[2].name}`}.
                </>
              )}{' '}
              {bare.length
                ? `Give stars to ${names(bare)} too, so this counts towards your taste.`
                : above
                  ? `You gave ${above.name} more stars, so change those if you've changed your mind.`
                  : 'This now counts towards your taste.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {rated.length >= ENOUGH && (
                <Link to="/quiz" className="btn">
                  See my taste
                </Link>
              )}
              <button className="btn btn-quiet ml-0" disabled={!canEdit} onClick={again}>
                Choose again
              </button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-2xl">{order.length ? 'And of the other two?' : list.length > 2 ? 'Which one is best?' : 'Which one is better?'}</h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {left.map((w) => (
                <button key={w.key} className="btn min-h-12 max-sm:w-full" disabled={!canEdit} onClick={() => setOrder([...order, w.key])}>
                  {w.name}
                </button>
              ))}
              {order.length ? (
                <button className="btn btn-quiet ml-0" onClick={again}>
                  Choose again
                </button>
              ) : (
                <button className="btn btn-quiet ml-0" disabled={!canEdit} onClick={() => setClose(true)}>
                  Too close to call
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
