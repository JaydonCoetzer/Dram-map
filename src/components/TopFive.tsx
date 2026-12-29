import { Medal, Plus } from '@phosphor-icons/react';
import { useState } from 'react';
import { TOP, topKeys } from '../lib/topFive';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { pageUrl, ShareButton } from './Share';

/** For a bottle with 4 or 5 stars: puts it in the top 5, or asks which one makes way when that is full. */
export function TopFiveButton({ whisky }: { whisky: Whisky }) {
  const { shelf, byKey, saveTop } = useApp();
  const [asking, setAsking] = useState(false);
  const top = topKeys(shelf);
  const at = top.indexOf(whisky.key);
  if ((shelf[whisky.key]?.stars ?? 0) < 4) return null;
  return (
    <div className="mt-2">
      <button
        type="button"
        className={`btn ${at >= 0 ? 'btn-on' : ''}`}
        aria-pressed={at >= 0}
        aria-expanded={at < 0 && top.length >= TOP ? asking : undefined}
        onClick={() => {
          if (at >= 0) saveTop(top.filter((k) => k !== whisky.key));
          else if (top.length < TOP) saveTop([...top, whisky.key]);
          else setAsking(!asking);
        }}
      >
        <Medal size="1.3em" weight={at >= 0 ? 'fill' : 'regular'} aria-hidden />
        {at >= 0 ? `Number ${at + 1} in my top 5` : 'Add to my top 5'}
      </button>
      {asking && at < 0 && top.length >= TOP && (
        <div className="fade-in mt-3" role="group" aria-label="Choose a bottle to replace">
          <p className="font-semibold">Your top 5 is full. Which one makes way?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {top.map((k) => (
              <button
                key={k}
                type="button"
                className="btn px-4"
                onClick={() => {
                  saveTop(top.map((t) => (t === k ? whisky.key : t)));
                  setAsking(false);
                }}
              >
                {byKey.get(k)?.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Under the top 5 on My list: fills the open places from the best rated bottles, and shares the result. */
export function TopFiveHelp() {
  const { shelf, byKey, rated, canEdit, saveTop } = useApp();
  const top = topKeys(shelf);
  const more = rated
    .filter((r) => r.stars >= 4 && !top.includes(r.w.key))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  return (
    <div className="mt-5">
      {top.length < TOP && more.length > 0 && (
        <div role="group" aria-label="Add to my top 5">
          <p className="font-semibold">{top.length ? `Room for ${TOP - top.length} more. Tap to add:` : 'Tap your very favourite first:'}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {more.map(({ w }) => (
              <button key={w.key} type="button" className="btn px-4" disabled={!canEdit} onClick={() => saveTop([...top, w.key])}>
                <Plus size="1.1em" weight="bold" aria-hidden />
                {w.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {top.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ShareButton
            label="Share my top 5"
            title="My top 5 whiskeys"
            text={['My top 5 whiskeys', ...top.map((k, i) => `${i + 1}. ${byKey.get(k)?.name}`)].join('\n')}
            url={pageUrl()}
          />
          <p className="text-mute">These count most when we suggest bottles.</p>
        </div>
      )}
    </div>
  );
}
