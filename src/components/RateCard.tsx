import { ArrowLeft } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { StarInput } from './Rating';
import { RegionName } from './ui';

/** One bottle out of a round: give it stars, or say you have not had it. Each answer brings up the next one. */
export function RateCard({
  whisky: w,
  at,
  total,
  onNext,
  onBack,
  onMiss,
  small,
  had,
}: {
  whisky: Whisky;
  at: number;
  total: number;
  onNext: () => void;
  onBack?: () => void;
  /** They have not had this one. */
  onMiss?: () => void;
  /** Takes less room, so a question fits above it. */
  small?: boolean;
  /** One they named as a favourite, so there is no need to ask if they have had it. */
  had?: boolean;
}) {
  const { markNotHad, updateItem, canEdit } = useApp();
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(w.key);
  useEffect(() => {
    // Read the next bottle out loud, but leave the page alone when it first opens.
    if (shown.current !== w.key) title.current?.focus({ preventScroll: true });
    shown.current = w.key;
  }, [w.key]);
  const notHad = (want: boolean) => {
    markNotHad(w.key, true);
    if (want) updateItem(w.key, { want: true });
    onMiss?.();
    onNext();
  };

  return (
    <section className={`rounded-lg bg-band sm:p-8 ${small ? 'px-4 pt-2 pb-4' : 'p-5'}`}>
      <div className="flex min-h-11 items-center justify-between gap-4 text-mute">
        <span>
          Bottle {at + 1} of {total}
        </span>
        {onBack && at > 0 && (
          <button className="btn btn-quiet" onClick={onBack}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            Previous
          </button>
        )}
      </div>
      <div
        key={w.key}
        className={`set-down grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-5 sm:mt-3 sm:gap-y-4 ${small ? 'mt-1 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-8' : 'mt-3 gap-y-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-x-10'}`}
      >
        <div className={`grid place-items-center rounded-lg bg-tile p-3 sm:row-span-2 ${small ? 'h-32 sm:h-68' : 'h-52 sm:h-88'}`}>
          <Bottle whisky={w} className={`w-auto max-w-full object-contain ${small ? 'h-28 sm:h-58' : 'h-44 sm:h-76'}`} />
        </div>
        <div className="sm:self-end">
          <p className="text-mute">
            <RegionName whisky={w} />
          </p>
          <h2
            ref={title}
            tabIndex={-1}
            className={`mt-1 leading-tight wrap-anywhere outline-none ${small ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-5xl'}`}
          >
            {w.name}
          </h2>
        </div>
        <fieldset disabled={!canEdit} className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:self-start">
          <StarInput
            key={w.key}
            whisky={w}
            onRate={() => {
              markNotHad(w.key, false);
              onNext();
            }}
          />
          {had ? (
            <button className="btn mt-3 min-h-12 px-6" onClick={onNext}>
              Not sure
            </button>
          ) : (
            <div className={`mt-3 grid gap-3 sm:flex sm:flex-wrap ${small ? 'min-[360px]:grid-cols-2' : ''}`}>
              <button className={`btn min-h-12 ${small ? 'px-3 sm:px-6' : 'px-6'}`} onClick={() => notHad(false)}>
                Haven't had it
              </button>
              <button className={`btn min-h-12 ${small ? 'px-3 sm:px-6' : 'px-6'}`} onClick={() => notHad(true)}>
                {small ? 'I want to try it' : 'No, but I want to try it'}
              </button>
            </div>
          )}
        </fieldset>
      </div>
    </section>
  );
}
