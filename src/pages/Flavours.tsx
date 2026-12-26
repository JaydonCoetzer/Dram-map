import { X } from '@phosphor-icons/react';
import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FlavourWheel } from '../components/FlavourWheel';
import { Grid, WhiskyCard } from '../components/ui';
import { matched, togglePick, type Flavour } from '../lib/flavours';
import { bottlePhoto } from '../lib/images';
import { fame } from '../lib/taste';
import { brand, tasteNotes, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

const STEP = 8;
const BUDGETS = [400, 600, 1000, 2000];

/** Most matching flavours first, then price, photo and how well known it is, with one bottle of each brand before any brand repeats. */
function rank(all: Whisky[], picks: Flavour[]) {
  const turns = new Map<string, number>();
  return all
    .map((w) => ({ w, hits: matched(w, picks) }))
    .filter((x) => x.hits.length)
    .sort((a, b) => +!!b.w.price - +!!a.w.price || +!!bottlePhoto(b.w) - +!!bottlePhoto(a.w) || fame(b.w) - fame(a.w))
    .map((x) => {
      const turn = turns.get(brand(x.w.name)) ?? 0;
      turns.set(brand(x.w.name), turn + 1);
      return { ...x, turn };
    })
    .sort((a, b) => b.hits.length - a.hits.length || a.turn - b.turn);
}

/** A few words from the tasting notes, starting with the ones that match what was picked. */
function noteWords(w: Whisky, picks: Flavour[]) {
  const words = [...new Set(tasteNotes(w).toLowerCase().split(/[,.]\s*/).filter(Boolean))];
  const fits = (word: string) => picks.some((p) => p.types.some((t) => t.notes.test(word)));
  const list = [...words.filter(fits), ...words.filter((x) => !fits(x))].slice(0, 4).join(', ');
  return list.charAt(0).toUpperCase() + list.slice(1);
}

const either = (words: readonly string[]) => `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`;
const count = (n: number) => `${n} ${n === 1 ? 'whisky' : 'whiskies'}`;

export function Flavours() {
  const { all } = useApp();
  const [params, setParams] = useSearchParams();
  const taste = params.get('taste') ?? '';
  const budget = Number(params.get('budget')) || 0;
  const picks = useMemo(() => taste.split(',').reduce(togglePick, [] as Flavour[]), [taste]);
  const [limit, setLimit] = useState(STEP);
  const results = useRef<HTMLHeadingElement>(null);

  const ranked = useMemo(
    () => rank(budget ? all.filter((w) => w.price && w.price.rand <= budget) : all, picks),
    [all, budget, picks],
  );
  const full = ranked.filter((x) => x.hits.length === picks.length);
  // When nothing has every flavour, the closest ones are still worth a look.
  const list = full.length ? full : ranked;

  // Kept in the address, so Back from a whisky returns to the same picks.
  const update = (nextPicks: Flavour[], nextBudget: number) => {
    setLimit(STEP);
    const next = new URLSearchParams();
    if (nextPicks.length) next.set('taste', nextPicks.map((p) => p.id).join(','));
    if (nextBudget) next.set('budget', String(nextBudget));
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const pick = (id: string) => update(togglePick(picks, id), budget);
  const showResults = () => {
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };
  const last = picks.at(-1);

  return (
    <div className="wrap py-6 lg:py-10">
      <title>Flavour wheel | Potstill</title>
      <h1 className="text-5xl sm:text-6xl">Flavour wheel</h1>
      <p className="mt-2 max-w-prose text-lg text-mute">Tap the flavours you enjoy. Pick as many as you like.</p>
      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-12">
        <FlavourWheel picks={picks} onPick={pick} className="mx-auto w-full max-w-md lg:hidden" />
        <FlavourWheel picks={picks} onPick={pick} words className="hidden w-full lg:block" />
        <div className="lg:sticky lg:top-28">
          {last ? (
            <>
              <button className="btn btn-main w-full text-lg" onClick={showResults}>
                {full.length ? `See ${count(full.length)}` : 'See the closest matches'}
              </button>
              <div className="mt-6 flex items-center justify-between gap-4">
                <h2 className="text-xl">Your flavours</h2>
                <button className="link min-h-12" onClick={() => update([], budget)}>
                  Clear all
                </button>
              </div>
              <ul className="mt-1 flex flex-wrap gap-2.5">
                {picks.map((p) => (
                  <li key={p.id}>
                    <button className="btn btn-on px-4" onClick={() => pick(p.id)} aria-label={`Remove ${p.name}`}>
                      {p.name}
                      <X size="1em" weight="bold" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-lg">
                <strong>{last.name}:</strong> you might notice {either(last.types.flatMap((t) => [...t.words]))}.
              </p>
            </>
          ) : (
            <div className="rounded-lg bg-band p-6">
              <h2 className="text-xl">How it works</h2>
              <p className="mt-2 text-lg">
                Tap a big slice, like Peaty, for the whole family. Tap a smaller one, like Smoky, to be more exact. We
                find the whiskies that match.
              </p>
            </div>
          )}
          <label htmlFor="budget" className="mt-6 mb-2 block font-bold">
            Most you want to pay
          </label>
          <select
            id="budget"
            className="field"
            value={BUDGETS.includes(budget) ? budget : 0}
            onChange={(e) => update(picks, Number(e.target.value))}
          >
            <option value={0}>Any price</option>
            {BUDGETS.map((b) => (
              <option key={b} value={b}>
                Up to R{b.toLocaleString('en-US')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {last && (
        <section className="mt-12 border-t border-line pt-8" aria-labelledby="found-title">
          <h2
            id="found-title"
            ref={results}
            tabIndex={-1}
            aria-live="polite"
            className="scroll-mt-28 text-3xl outline-none sm:text-3xl"
          >
            {full.length
              ? `${count(full.length)} with ${picks.map((p) => p.name.toLowerCase()).join(' and ')} flavours`
              : list.length
                ? 'No whisky has all of these. Here are the closest.'
                : 'Nothing at this price. Try a higher one.'}
          </h2>
          <p className="mt-2 mb-6 max-w-prose text-mute">
            Based on tasting notes for the bottle where we have them, and otherwise for the brand.
          </p>
          <Grid>
            {list.slice(0, limit).map(({ w, hits }) => (
              <WhiskyCard
                key={w.key}
                whisky={w}
                extra={
                  full.length ? noteWords(w, picks) : `Has ${hits.map((h) => h.name.toLowerCase()).join(' and ')}`
                }
              />
            ))}
          </Grid>
          {list.length > limit && (
            <button className="btn btn-main mt-10 w-full sm:w-auto" onClick={() => setLimit(limit + STEP)}>
              Show more
            </button>
          )}
        </section>
      )}
    </div>
  );
}
