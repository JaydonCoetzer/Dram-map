import { Check, Heart, Minus, Plus, Star } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { slug, typeId, TYPES } from '../lib/flavours';
import { isEmptyItem } from '../lib/shelf';
import { ENOUGH } from '../lib/taste';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { BadgeMark } from './Badges';
import { TopFiveButton } from './TopFive';

const WORDS = ['', 'Not for me', 'Not great', 'It was fine', 'I like it', 'I love it'];

/** Five stars to tap. */
export function StarInput({ whisky, onRate, small }: { whisky: Whisky; onRate?: () => void; /** Only the stars, in a list. */ small?: boolean }) {
  const { shelf, rate } = useApp();
  const stars = shelf[whisky.key]?.stars ?? 0;
  const [hover, setHover] = useState(0);
  const lit = hover || stars;
  return (
    <>
      <div
        className={`-ml-2 flex ${small ? 'max-w-60' : 'mt-3 max-w-sm'}`}
        role="group"
        aria-label={`Your rating of ${whisky.name}`}
        onPointerLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              if (!onRate || stars !== i) rate(whisky.key, i);
              onRate?.();
            }}
            // Not on enter: the next bottle appears under a mouse that has not moved, and would look rated already.
            onPointerMove={(e) => e.pointerType === 'mouse' && setHover(i)}
            aria-pressed={stars === i}
            aria-label={`${i} out of 5 stars: ${WORDS[i]}`}
            className={`grid min-w-0 flex-1 place-items-center rounded-full transition-[color,scale] duration-150 ease-out active:scale-90 ${small ? 'h-11' : 'h-14'} ${i <= lit ? 'text-accent' : 'text-mute'}`}
          >
            <Star size={small ? '1.75rem' : '2.4rem'} weight={i <= lit ? 'fill' : 'regular'} aria-hidden />
          </button>
        ))}
      </div>
      {!small && <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-lg font-semibold">{lit ? WORDS[lit] : 'Tap a star to rate it'}</span>
        {!onRate && stars > 0 && (
          <button type="button" className="link min-h-11" onClick={() => rate(whisky.key, stars)}>
            Remove rating
          </button>
        )}
      </div>}
    </>
  );
}

/** Says so when something just done on this page earned a badge. */
export function NewBadge() {
  const { badges } = useApp();
  const before = useRef(new Set(badges.filter((b) => b.earned).map((b) => b.id)));
  const fresh = badges.filter((b) => b.earned && !before.current.has(b.id));
  const last = fresh[fresh.length - 1];
  return (
    <div role="status">
      {last && (
        <p className="mt-4 flex items-center gap-3 rounded-lg bg-tint p-3">
          <BadgeMark badge={last} className="h-12 w-12" />
          <span>
            <strong className="block">New badge: {last.name}</strong>
            <Link to="/shelf#badges" className="link">
              See your badges
            </Link>
          </span>
        </p>
      )}
    </div>
  );
}

/** "Which flavours did you taste?" Shown once there is a rating, because it teaches the match. */
function Tasted({ whisky }: { whisky: Whisky }) {
  const { shelf, updateItem } = useApp();
  const picked = (shelf[whisky.key]?.tastes ?? []).map(typeId);
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    updateItem(whisky.key, { tastes: next.length ? next : undefined });
  };
  return (
    <div className="mt-2 mb-6" role="group" aria-labelledby="tasted-title">
      <h3 id="tasted-title" className="font-sans text-base font-bold tracking-normal">
        What did you taste?
      </h3>
      <p className="text-mute">Tap any that fit. It helps us learn your taste.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {TYPES.map(({ type }) => {
          const on = picked.includes(slug(type.name));
          return (
            <button
              key={type.name}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(slug(type.name))}
              className={`btn px-4 ${on ? 'btn-on' : ''}`}
            >
              {type.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What most people come to a bottle's page to do, right under its name. */
export function QuickActions({ whisky, quiet, children }: { whisky: Whisky; quiet?: boolean; children?: React.ReactNode }) {
  const { shelf, updateItem, canEdit } = useApp();
  const item = shelf[whisky.key] ?? {};
  return (
    <div className="mt-5 flex flex-wrap gap-2.5">
      <button
        type="button"
        disabled={!canEdit}
        aria-pressed={!!item.want}
        className={`btn ${item.want ? 'btn-on' : item.stars || item.have || quiet ? '' : 'btn-main'}`}
        onClick={() => updateItem(whisky.key, { want: !item.want })}
      >
        <Heart size="1.3em" weight={item.want ? 'fill' : 'regular'} aria-hidden />
        Want to try
      </button>
      {/* Scrolls instead of linking, so Back still leaves the page in one tap. */}
      <button
        type="button"
        className={`btn ${item.stars ? 'btn-on' : ''}`}
        onClick={() => {
          const panel = document.getElementById('rating');
          panel?.scrollIntoView();
          panel?.querySelector('button')?.focus({ preventScroll: true });
        }}
      >
        <Star size="1.3em" weight={item.stars ? 'fill' : 'regular'} aria-hidden />
        {item.stars ? `You gave it ${item.stars} out of 5` : 'Rate it'}
      </button>
      <button
        type="button"
        disabled={!canEdit}
        aria-pressed={!!item.have}
        className={`btn ${item.have ? 'btn-on' : ''}`}
        onClick={() => updateItem(whisky.key, { have: !item.have })}
      >
        {item.have && <Check size="1.2em" weight="bold" aria-hidden />}
        I own it
      </button>
      {children}
    </div>
  );
}

export function RatingPanel({ whisky }: { whisky: Whisky }) {
  const { shelf, canEdit, rated } = useApp();
  const item = shelf[whisky.key] ?? {};
  const left = ENOUGH - rated.length;

  return (
    <section id="rating" aria-labelledby="rating-title" className="scroll-mt-36 rounded-lg bg-band p-5 sm:p-7">
      <h2 id="rating-title" className="text-3xl">
        Your rating
      </h2>
      <fieldset disabled={!canEdit}>
        <StarInput key={whisky.key} whisky={whisky} />
        <TopFiveButton key={`top-${whisky.key}`} whisky={whisky} />
        <More key={`more-${whisky.key}`} whisky={whisky} />
      </fieldset>
      {!isEmptyItem(item) && (
        <p className="mt-3">
          This one is in{' '}
          <Link to="/shelf" className="link">
            My list
          </Link>
          .
        </p>
      )}
      <NewBadge key={`badge-${whisky.key}`} />
      {left > 0 && rated.length > 0 && (
        <p className="mt-4">
          Rate {left} more to see how well each whisky suits you.{' '}
          <Link to="/rate" className="link">
            Rate whiskeys you know
          </Link>
        </p>
      )}
      <SaveStatus quiet />
    </section>
  );
}

/** Flavours and a note, for those who want them. Open from the start once there is something in it. */
function More({ whisky }: { whisky: Whisky }) {
  const { shelf } = useApp();
  const item = shelf[whisky.key];
  const [open, setOpen] = useState<boolean | null>(null);
  // Ratings from an account can arrive after the page does. Once open, it stays open while a note is cleared.
  if (open === null && (item?.note || item?.tastes?.length)) setOpen(true);
  return (
    <div className="mt-3">
      <button type="button" className="btn" aria-expanded={!!open} onClick={() => setOpen(!open)}>
        {open ? <Minus size="1.2em" aria-hidden /> : <Plus size="1.2em" aria-hidden />}
        {item?.stars ? 'Flavours and a note' : 'Add a note'}
      </button>
      {open && (
        <div className="fade-in mt-5">
          {!!item?.stars && <Tasted whisky={whisky} />}
          <Note whisky={whisky} />
        </div>
      )}
    </div>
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

/** Says in plain words where the ratings are kept and whether they are safe. Quiet leaves out the everyday message that My list already has. */
export function SaveStatus({ quiet = false }: { quiet?: boolean }) {
  const { sync, accountsOn, retrySync, shelf } = useApp();
  // Announce "Saved" only after something was being saved, not on every page load.
  const [changed, setChanged] = useState(false);
  const before = useRef(sync);
  useEffect(() => {
    if (before.current === 'saving' && sync === 'saved') setChanged(true);
    before.current = sync;
  }, [sync]);

  let text: React.ReactNode = null;
  if (sync === 'device' && quiet && !accountsOn) text = null;
  else if (sync === 'device')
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
    <p role="status" className={text || !quiet ? 'mt-3 min-h-7 text-mute' : ''}>
      {text}
    </p>
  );
}
