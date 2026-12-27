import { Check, Plus, X } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { matchesSearch, searchRank } from '../lib/search';
import { fame } from '../lib/taste';
import type { Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { SearchBox } from './ui';

/** Names most people here know, so nobody has to remember how one is spelled. */
const KNOWN = [
  'jameson',
  'johnniewalkerblacklabel',
  'glenfiddich12',
  'jackdaniels',
  'bainscapemountain',
  'laphroaig10',
  'macallan12',
  'threeshipsselect',
  'bells',
  'glenlivet12',
  'makersmark',
  'talisker10',
];

/** Choose up to `most` whiskeys, by tapping a well known one or by typing a name. */
export function WhiskyPicker({
  chosen,
  most,
  hide = [],
  ideas = true,
  onChange,
}: {
  chosen: string[];
  most: number;
  /** Already named in another question. */
  hide?: string[];
  /** Well known bottles to tap before anything is typed. */
  ideas?: boolean;
  onChange: (keys: string[]) => void;
}) {
  const { all, byKey, likedWhiskies } = useApp();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const typed = q.length > 1;
  const full = chosen.length >= most;
  const list = useMemo(() => {
    const free = (w?: Whisky): w is Whisky => !!w && !chosen.includes(w.key) && !hide.includes(w.key);
    if (!typed) return [...new Set([...likedWhiskies.slice(0, 3).map((w) => w.key), ...KNOWN])].map((k) => byKey.get(k)).filter(free).slice(0, 6);
    return all
      .filter((w) => free(w) && matchesSearch(w, q))
      .sort((a, b) => searchRank(a, q) - searchRank(b, q) || fame(b) - fame(a))
      .slice(0, 6);
  }, [typed, q, all, byKey, likedWhiskies, chosen, hide]);

  return (
    <div>
      {chosen.length > 0 && (
        <ul aria-label="Your choices" className="mb-5 grid grid-cols-1 gap-3">
          {chosen.map((k) => (
            <li key={k} className="flex items-center gap-3 rounded-lg bg-tint p-3">
              <Bottle whisky={byKey.get(k)!} className="h-16 w-10 flex-none" />
              <span className="min-w-0 flex-1 text-lg leading-tight font-semibold wrap-anywhere">{byKey.get(k)!.name}</span>
              <Check size="1.3rem" weight="bold" className="flex-none text-good max-[359px]:hidden" aria-hidden />
              <button
                className="grid h-12 w-12 flex-none place-items-center rounded-full bg-arch"
                aria-label={`Remove ${byKey.get(k)!.name}`}
                onClick={() => onChange(chosen.filter((x) => x !== k))}
              >
                <X size="1.2rem" weight="bold" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <>
          <SearchBox id="quiz-search" value={query} onChange={setQuery} placeholder="Type a name" />
          <p className={ideas || typed ? 'mt-5 text-mute' : ''} aria-live="polite">
            {!typed ? ideas && 'Or tap one of these' : list.length ? 'Tap yours' : 'We do not have that one. Try the brand name, and pick the closest.'}
          </p>
          <ul className="mt-3 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:gap-3">
            {(ideas || typed) && list.map((w) => (
              <li key={w.key}>
                <button
                  className="flex h-full w-full items-center gap-2 rounded-lg border border-line bg-arch p-2.5 text-left sm:gap-3 sm:p-3 hover:border-ink"
                  aria-label={`Choose ${w.name}`}
                  onClick={() => {
                    setQuery('');
                    onChange([...chosen, w.key]);
                  }}
                >
                  <Bottle whisky={w} className="h-16 w-10 flex-none" />
                  <span className="min-w-0 flex-1 leading-tight font-semibold wrap-anywhere">{w.name}</span>
                  <Plus size="1.3rem" weight="bold" className="flex-none min-[360px]:max-sm:hidden" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
