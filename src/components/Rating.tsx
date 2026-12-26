import { Check, Star } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

const WORDS = ['', 'Not for me', 'Not great', 'It was fine', 'I like it', 'I love it'];

export function RatingPanel({ whisky }: { whisky: Whisky }) {
  const { shelf, rate, updateItem, canEdit } = useApp();
  const item = shelf[whisky.key] ?? {};
  const stars = item.stars ?? 0;
  const [hover, setHover] = useState(0);
  const lit = hover || stars;

  return (
    <section aria-labelledby="rating-title" className="rounded-lg bg-band p-5 sm:p-7">
      <h2 id="rating-title" className="text-2xl font-extrabold">
        Your rating
      </h2>
      <fieldset disabled={!canEdit}>
        <div className="mt-3 flex max-w-md gap-1.5" onPointerLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => rate(whisky.key, i)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
              aria-pressed={stars === i}
              aria-label={`${i} out of 5 stars: ${WORDS[i]}`}
              className={`grid h-14 flex-1 place-items-center rounded-md border-2 bg-page transition-colors duration-150 ${i <= lit ? 'border-accent text-accent' : 'border-line text-mute'}`}
            >
              <Star size="1.9rem" weight={i <= lit ? 'fill' : 'regular'} aria-hidden />
            </button>
          ))}
        </div>
        <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-lg font-semibold">{lit ? WORDS[lit] : 'Tap a star to rate it'}</span>
          {stars > 0 && (
            <button type="button" className="link min-h-11" onClick={() => rate(whisky.key, stars)}>
              Remove rating
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          {(
            [
              ['want', 'Want to try'],
              ['have', 'On my shelf'],
            ] as const
          ).map(([field, text]) => (
            <button
              key={field}
              type="button"
              aria-pressed={!!item[field]}
              onClick={() => updateItem(whisky.key, { [field]: !item[field] })}
              className={`btn ${item[field] ? 'btn-on' : ''}`}
            >
              {item[field] && <Check size="1.2em" weight="bold" aria-hidden />}
              {text}
            </button>
          ))}
        </div>
        <Note key={whisky.key} whisky={whisky} />
      </fieldset>
      <SaveStatus />
    </section>
  );
}

function Note({ whisky }: { whisky: Whisky }) {
  const { shelf, updateItem } = useApp();
  const saved = shelf[whisky.key]?.note ?? '';
  return (
    <div className="mt-5">
      <label htmlFor="note" className="font-bold">
        My note
      </label>
      <textarea
        id="note"
        rows={3}
        maxLength={2000}
        className="field mt-1"
        placeholder="Where you tried it, what you thought"
        value={saved}
        onChange={(e) => updateItem(whisky.key, { note: e.target.value })}
      />
    </div>
  );
}

/** Says in plain words where the ratings are kept and whether they are safe. */
export function SaveStatus() {
  const { sync, accountsOn, retrySync, shelf } = useApp();
  // Announce "Saved" only after something was being saved, not on every page load.
  const [changed, setChanged] = useState(false);
  const before = useRef(sync);
  useEffect(() => {
    if (before.current === 'saving' && sync === 'saved') setChanged(true);
    before.current = sync;
  }, [sync]);

  let text: React.ReactNode = null;
  if (sync === 'device')
    text = Object.keys(shelf).length ? (
      <>
        Saved on this device only.{' '}
        {accountsOn && (
          <>
            <Link to="/account" className="link">
              Sign in
            </Link>{' '}
            to keep your ratings on all your devices.
          </>
        )}
      </>
    ) : accountsOn ? (
      <>
        <Link to="/account" className="link">
          Sign in
        </Link>{' '}
        to keep your ratings on all your devices.
      </>
    ) : null;
  else if (sync === 'loading') text = 'Fetching your ratings…';
  else if (sync === 'saving') text = 'Saving…';
  else if (sync === 'saved') text = changed ? 'Saved to your account.' : null;
  else
    text = (
      <>
        {sync === 'load-failed'
          ? "We can't reach your account, so ratings are switched off for now. "
          : "We can't reach your account. Your changes are safe on this device and we will keep trying. "}
        <button type="button" className="link min-h-11" onClick={retrySync}>
          Try now
        </button>
      </>
    );
  return (
    <p role="status" className="mt-3 min-h-7 text-mute">
      {text}
    </p>
  );
}
