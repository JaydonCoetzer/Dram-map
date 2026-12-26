import { MagnifyingGlassMinus, MagnifyingGlassPlus, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { FlavourWheel } from '../components/FlavourWheel';
import { Grid, WhiskyCard } from '../components/ui';
import { flavour, matched, slug, togglePick, wordsOf, type Flavour } from '../lib/flavours';
import { bottlePhoto } from '../lib/images';
import { ENOUGH, fame } from '../lib/taste';
import { listed, tasteStory, type TasteStory } from '../lib/tasteStory';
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
  const fits = (word: string) => picks.some((p) => p.find(word));
  const list = [...words.filter(fits), ...words.filter((x) => !fits(x))].slice(0, 4).join(', ');
  return list.charAt(0).toUpperCase() + list.slice(1);
}

const count = (n: number) => `${n} ${n === 1 ? 'whisky' : 'whiskies'}`;

/** What we have learnt about someone's taste, or how they can show us. */
function YourTaste({ story, onShow }: { story: TasteStory | null; onShow: () => void }) {
  const { rated } = useApp();
  if (!story)
    return (
      <section className="rounded-lg bg-band p-6" aria-labelledby="your-taste">
        <h2 id="your-taste" className="text-2xl">
          See your own taste here
        </h2>
        <p className="mt-2">Tell us what you like, and we'll mark your flavours on the wheel.</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link to="/rate" className="btn">
            Rate whiskies you know
          </Link>
          <Link to="/quiz" className="btn">
            Take the taste quiz
          </Link>
        </div>
      </section>
    );
  return (
    <section className="rounded-lg bg-tint p-6" aria-labelledby="your-taste">
      <h2 id="your-taste" className="text-2xl">
        What your taste shows
      </h2>
      <p className="mt-2 text-lg">
        You lean towards <strong>{listed(story.likes.map((f) => f.name.toLowerCase()))}</strong> flavours.
      </p>
      {story.says.length > 0 && (
        <ul className="mt-3 space-y-2">
          {story.says.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      )}
      {story.avoids.length > 0 && (
        <p className="mt-2">Less to your taste: {listed(story.avoids.map((f) => f.name.toLowerCase()))}.</p>
      )}
      <p className="mt-3 text-mute">
        {story.from === 'quiz' ? 'From your quiz answers.' : story.from === 'both' ? 'From your ratings and quiz answers.' : 'From your ratings.'}
        {rated.length < ENOUGH && ` Rate ${ENOUGH - rated.length} more for a clearer picture.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <button className="btn btn-main" onClick={onShow}>
          Show whiskies like this
        </button>
        <Link to="/rate" className="btn">
          Rate more
        </Link>
      </div>
    </section>
  );
}

export function Flavours() {
  const { all, rated, quiz } = useApp();
  const story = useMemo(() => tasteStory(rated, quiz), [rated, quiz]);
  const [zoomed, setZoomed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);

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
  // One step further out than the last pick. After a word, the other words beside it.
  const inType = last && last.types.length === 1 ? last.types[0] : null;
  const closerThan = inType ? inType.name : (last?.name ?? '');
  const closer = !last
    ? []
    : (inType ? wordsOf(inType) : last.types.map((t) => flavour(slug(t.name))!)).filter((f) => !picks.includes(f));
  // Zoom to the outer words, which are the small ones: beside the last pick, or else beside what they enjoy.
  const zoom = () => {
    flushSync(() => setZoomed(!zoomed));
    const f = frame.current;
    if (!f || zoomed) return;
    const angle = ((last ?? story?.likes[0] ?? flavour('sweet')!).angle * Math.PI) / 180;
    const half = f.scrollWidth / 2;
    f.scrollTo(half + Math.sin(angle) * half * 0.66 - f.clientWidth / 2, half - Math.cos(angle) * half * 0.66 - f.clientHeight / 2);
  };
  // The results only exist once the picks are in the address, so move to them after that.
  const toResults = useRef(false);
  useEffect(() => {
    if (!toResults.current || !taste) return;
    toResults.current = false;
    showResults();
  });
  const showTaste = () => {
    if (!story) return;
    update(story.likes.slice(0, 2), budget);
    toResults.current = true;
  };

  return (
    <div className="wrap py-6 lg:py-10">
      <title>Flavour wheel | Potstill</title>
      <h1 className="text-5xl sm:text-6xl">Flavour wheel</h1>
      <p className="mt-2 max-w-prose text-lg">
        Whisky can taste of honey, smoke, fruit and much more. Start in the middle and work outwards: each ring is more
        exact. Tap any flavour to see the whiskies that have it.
      </p>
      <div className="mt-4 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-12">
        <div>
          <div
            ref={frame}
            className={`-mx-4 sm:mx-0 ${zoomed ? 'aspect-square overflow-auto overscroll-contain rounded-lg border border-line max-lg:max-h-[70vh] max-lg:w-[calc(100%+2rem)] sm:max-lg:w-full' : ''}`}
            {...(zoomed && { tabIndex: 0, role: 'group', 'aria-label': 'Zoomed in wheel. Drag to move around.' })}
          >
            <FlavourWheel
              picks={picks}
              liked={story?.likes.filter((f) => f.inside.length === 1)}
              onPick={pick}
              className={zoomed ? 'block w-[230%] max-w-none' : 'mx-auto block w-full max-w-3xl'}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <button className="btn lg:hidden" onClick={zoom} aria-pressed={zoomed}>
              {zoomed ? <MagnifyingGlassMinus size="1.3em" aria-hidden /> : <MagnifyingGlassPlus size="1.3em" aria-hidden />}
              {zoomed ? 'Show the whole wheel' : 'Zoom in'}
            </button>
            {story && (
              <p className="flex items-center gap-2 text-mute">
                <span className="h-1.5 w-7 rounded-full bg-gold" aria-hidden="true" />
                Flavours you enjoy
              </p>
            )}
          </div>
        </div>
        <div>
          {last && (
            <div className="mb-8">
              <button className="btn btn-main w-full text-lg" onClick={showResults}>
                {full.length ? `See ${count(full.length)}` : 'See the closest matches'}
              </button>
              <div className="mt-6 flex items-center justify-between gap-4">
                <h2 className="text-xl">Your picks</h2>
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
              {closer.length > 0 && (
                <>
                  <h3 className="mt-5 mb-2 font-sans text-base font-bold tracking-normal">
                    More exact than {closerThan.toLowerCase()}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {closer.map((f) => (
                      <button key={f.id} className="btn px-4" onClick={() => pick(f.id)}>
                        {f.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          <YourTaste story={story} onShow={showTaste} />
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
              ? `${count(full.length)} with ${listed(picks.map((p) => p.name.toLowerCase()))}${picks.every((p) => p.word) ? '' : ' flavours'}`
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
                  full.length ? noteWords(w, picks) : `Has ${listed(hits.map((h) => h.name.toLowerCase()))}`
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
