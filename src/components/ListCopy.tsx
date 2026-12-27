import { useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { missingFrom, packList, unpackList } from '../lib/copy';
import { slug, TYPES } from '../lib/flavours';
import { useApp } from '../state/AppState';
import { InfoButton } from './InfoButton';
import { pageUrl, ShareButton } from './Share';

const TASTES = new Set(TYPES.map(({ type }) => slug(type.name)));

export function CopyButton({ label = 'Keep a copy', className }: { label?: string; className?: string }) {
  const { shelf } = useApp();
  return (
    <ShareButton
      label={label}
      className={className}
      title="A copy of my Potstill list"
      text="A copy of my Potstill list. Open this link to get it back, or to have it on another phone."
      url={pageUrl(`shelf${packList(shelf)}`)}
    />
  );
}

/** For lists that live on one device: a link that brings the list back, there or on another phone. */
export function KeepCopy() {
  const { sync } = useApp();
  if (sync !== 'device') return null;
  return (
    <span className="flex items-center">
      <CopyButton className="btn-quiet mt-1.5 text-accent underline decoration-1 underline-offset-4" />
      <InfoButton about="What a copy is for" className="mt-1.5 -ml-3">
        Your list is kept in this browser only. Send yourself this link by WhatsApp or email. Opening it brings back your
        whiskeys, stars and notes, on this phone or a new one. Make a new copy when your list has changed.
      </InfoButton>
    </span>
  );
}

/** Shown after opening such a link. Nothing is added until they say so. */
export function AddCopy() {
  const { shelf, byKey, updateItem, canEdit } = useApp();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const added = useRef(0);
  const copy = useMemo(() => unpackList(hash, (k) => byKey.has(k), TASTES), [hash, byKey]);
  if (!copy) return null;
  const extra = missingFrom(shelf, copy);
  const close = () => navigate('/shelf', { replace: true, preventScrollReset: true });
  const done = added.current > 0;
  const count = (n: number) => `${n} ${n === 1 ? 'whisky' : 'whiskeys'}`;
  return (
    <section aria-label="A copy of a list" role="status" className="mt-4 rounded-lg bg-tint p-5 sm:p-7">
      <h2 className="text-3xl">
        {done
          ? 'Your list is up to date'
          : extra.length
            ? `Add ${count(extra.length)} to My list?`
            : copy.length
              ? 'You already have everything in this copy'
              : 'This copy did not come through'}
      </h2>
      <p className="mt-2 max-w-prose">
        {done
          ? `We added ${count(added.current)}.`
          : extra.length
            ? 'They come from the copy you opened. Anything you saved here stays as it is.'
            : copy.length
              ? 'There is nothing to add.'
              : 'The link may have been cut short. Try opening it again from the original message.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {!done && extra.length > 0 && (
          <button
            className="btn btn-main"
            disabled={!canEdit}
            onClick={() => {
              added.current = extra.length;
              for (const [key, item] of extra) updateItem(key, item);
            }}
          >
            Add them
          </button>
        )}
        <button className="btn" onClick={close}>
          {!done && extra.length > 0 ? 'No thanks' : 'OK'}
        </button>
      </div>
    </section>
  );
}
