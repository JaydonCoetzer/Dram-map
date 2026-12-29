import { MagnifyingGlassMinus, MagnifyingGlassPlus, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { useKept } from '../lib/kept';
import { Dropdown } from '../components/ui';
import { InfoButton } from '../components/InfoButton';
import { FlavourWheel } from '../components/FlavourWheel';
import { Row } from '../components/MyList';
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
  // Many gentle whiskeys mention a wisp of smoke. Someone who picks smoke wants the ones that really have it first.
  const smoke = picks.some((p) => p.types.some((t) => t.name === 'Smoky'));
  const faint = (w: Whisky) => +(smoke && (w.smoky ?? 0) <= 40);
  return all
    .map((w) => ({ w, hits: matched(w, picks) }))
    .filter((x) => x.hits.length)
    .sort((a, b) => +!!b.w.price - +!!a.w.price || +!!bottlePhoto(b.w) - +!!bottlePhoto(a.w) || fame(b.w) - fame(a.w))
    .map((x) => {
      const turn = turns.get(brand(x.w.name)) ?? 0;
      turns.set(brand(x.w.name), turn + 1);
      return { ...x, turn };
    })
    .sort((a, b) => b.hits.length - a.hits.length || faint(a.w) - faint(b.w) || a.turn - b.turn);
}

/** A few words from the tasting notes, starting with the ones that match what was picked. */
function noteWords(w: Whisky, picks: Flavour[]) {
  const words = [...new Set(tasteNotes(w).toLowerCase().split(/[,.]\s*/).filter(Boolean))];
  const fits = (word: string) => picks.some((p) => p.find(word));
  const list = [...words.filter(fits), ...words.filter((x) => !fits(x))].slice(0, 4).join(', ');
  return list.charAt(0).toUpperCase() + list.slice(1);
}

const count = (n: number) => `${n} ${n === 1 ? 'whisky' : 'whiskeys'}`;

/** Flavours to begin with, for someone who has not picked one yet. */
const STARTERS = ['sweet.honey', 'vanilla', 'fresh-fruit', 'dried-fruit', 'spice', 'smoky'].map((id) => flavour(id)!);

/** What we have learnt about someone's taste in one line, with the reasons a tap away. */
function YourTaste({ story, onShow }: { story: TasteStory | null; onShow: () => void }) {
  const { rated } = useApp();
  if (!story)
    return (
      <p className="mt-2 max-w-prose text-mute">
        <Link to="/rate" className="link">
          Rate whiskeys you know
        </Link>{' '}
        or{' '}
        <Link to="/quiz" state={{ redo: true }} className="link">
          take the quiz
        </Link>
        , and we'll mark your own flavours in gold.
      </p>
    );
  return (
    <section
      className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-lg bg-tint px-4 py-3"
      aria-labelledby="your-taste"
    >
      <div className="min-w-0 flex-[1_1_16rem]">
        <h2 id="your-taste" className="font-sans text-lg leading-snug font-normal tracking-normal text-pretty">
          Your taste: <strong>{listed(story.likes.map((f) => f.name.toLowerCase()))}</strong>, marked in gold on the wheel.
        </h2>
        <details className="mt-0.5">
          <summary className="link inline-block cursor-pointer list-none py-1 [&::-webkit-details-marker]:hidden">
            Why?
          </summary>
          <ul className="mt-1 space-y-1.5">
            {story.says.map((s) => (
              <li key={s}>{s}</li>
            ))}
            {story.avoids.length > 0 && (
              <li>Less to your taste: {listed(story.avoids.map((f) => f.name.toLowerCase()))}.</li>
            )}
            <li className="text-mute">
              {story.from === 'quiz'
                ? 'From your quiz answers.'
                : story.from === 'both'
                  ? 'From your ratings and quiz answers.'
                  : 'From your ratings.'}{' '}
              <Link to="/rate" className="link">
                {rated.length < ENOUGH ? `Rate ${ENOUGH - rated.length} more` : 'Rate more'}
              </Link>{' '}
              for a clearer picture.
            </li>
          </ul>
        </details>
      </div>
      <button className="btn btn-main" onClick={onShow}>
        Show whiskeys like this
      </button>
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
  // How far the results were opened, for as long as the picks stay the same.
  const [opened, setOpened] = useKept('dm_wheel', { picks: '', limit: STEP });
  const limit = opened.picks === params.toString() ? opened.limit : STEP;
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
    const next = new URLSearchParams();
    if (nextPicks.length) next.set('taste', nextPicks.map((p) => p.id).join(','));
    if (nextBudget) next.set('budget', String(nextBudget));
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const pick = (id: string) => update(togglePick(picks, id), budget);
  const showResults = () => {
    // On a wide screen they are already beside the wheel.
    const top = results.current?.getBoundingClientRect().top ?? 0;
    if (matchMedia('(min-width: 64rem)').matches && top > 0 && top < innerHeight / 2) return;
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
    <div className="wrap py-5">
      <title>Flavour wheel | Potstill</title>
      <div className="flex items-center gap-1">
        <h1 className="text-5xl sm:text-6xl">Flavour wheel</h1>
        <InfoButton about="How the flavour wheel works">
          The middle has the big flavour families. Each ring outwards is more exact, such as Fruity, then Dried fruit,
          then raisin. The words come from the tasting notes of our bottles.
        </InfoButton>
      </div>
      <p className="mt-2 max-w-prose text-lg">
        Start in the middle and work outwards: each ring is more exact. Tap any flavour to see the whiskeys that have it.
      </p>
      <YourTaste story={story} onShow={showTaste} />
      <div className="mt-4 grid grid-cols-1 items-start gap-x-12 gap-y-6 lg:mt-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20">
          <div
            ref={frame}
            className={`-mx-4 sm:mx-0 ${zoomed ? 'aspect-square overflow-auto overscroll-contain rounded-lg border border-line max-lg:max-h-[70vh] max-lg:w-[calc(100%+2rem)] sm:max-lg:w-full' : ''}`}
            {...(zoomed && { tabIndex: 0, role: 'group', 'aria-label': 'Zoomed in wheel. Drag to move around.' })}
          >
            <FlavourWheel
              picks={picks}
              liked={story?.likes.filter((f) => f.inside.length === 1)}
              onPick={pick}
              className={
                zoomed
                  ? 'block w-[230%] max-w-none'
                  : 'mx-auto block w-full max-w-3xl lg:max-w-[max(34rem,min(100%,calc(100dvh-6rem)))]'
              }
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2.5 lg:hidden">
            <button className="btn" onClick={zoom} aria-pressed={zoomed}>
              {zoomed ? <MagnifyingGlassMinus size="1.3em" aria-hidden /> : <MagnifyingGlassPlus size="1.3em" aria-hidden />}
              {zoomed ? 'Whole wheel' : 'Zoom in'}
            </button>
            {last && (
              <button className="btn btn-main flex-1" onClick={showResults}>
                {full.length ? `See ${count(full.length)}` : 'See the closest'}
              </button>
            )}
          </div>
        </div>

        {last ? (
          <section aria-labelledby="found-title">
            <h2
              id="found-title"
              ref={results}
              tabIndex={-1}
              aria-live="polite"
              className="scroll-mt-32 text-2xl text-balance outline-none sm:text-3xl lg:scroll-mt-20"
            >
              {full.length
                ? `${count(full.length)} with ${listed(picks.map((p) => p.name.toLowerCase()))}${picks.every((p) => p.word) ? '' : ' flavours'}`
                : list.length
                  ? 'No whisky has all of these. Here are the closest.'
                  : 'Nothing at this price. Try a higher one.'}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {picks.map((p) => (
                <button key={p.id} className="btn btn-on px-4" onClick={() => pick(p.id)} aria-label={`Remove ${p.name}`}>
                  {p.name}
                  <X size="1em" weight="bold" aria-hidden />
                </button>
              ))}
              <Dropdown
                id="budget"
                label="Most you want to pay"
                value={BUDGETS.includes(budget) ? budget : 0}
                options={[{ value: 0, title: 'Any price' }, ...BUDGETS.map((b) => ({ value: b, title: `Up to R${b.toLocaleString('en-US')}` }))]}
                onChange={(most) => update(picks, most)}
              />
              <button className="link min-h-11 px-1" onClick={() => update([], budget)}>
                Clear all
              </button>
            </div>
            {closer.length > 0 && (
              <div
                className="-mx-4 mt-2 flex items-center gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
                role="group"
                aria-label={`More exact than ${closerThan.toLowerCase()}`}
              >
                <span className="flex-none text-mute" aria-hidden="true">
                  Or try
                </span>
                {closer.map((f) => (
                  <button key={f.id} className="btn flex-none px-3.5" onClick={() => pick(f.id)}>
                    {f.name}
                  </button>
                ))}
              </div>
            )}
            <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:max-lg:grid-cols-2">
              {list.slice(0, limit).map(({ w, hits }) => (
                <Row
                  key={w.key}
                  whisky={w}
                  about={full.length ? noteWords(w, picks) : `Has ${listed(hits.map((h) => h.name.toLowerCase()))}`}
                />
              ))}
            </ul>
            {list.length > limit && (
              <button className="btn btn-main mt-4 w-full" onClick={() => setOpened({ picks: params.toString(), limit: limit + STEP })}>
                Show more
              </button>
            )}
            {list.length > 0 && (
              <p className="mt-4 text-sm text-mute">
                Based on tasting notes for the bottle where we have them, and otherwise for the brand.
              </p>
            )}
          </section>
        ) : (
          <section aria-labelledby="start-title">
            <h2 id="start-title" className="text-2xl sm:text-3xl">
              Not sure where to start?
            </h2>
            <p className="mt-2">Try one of these. Your whiskeys will show here.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {STARTERS.map((f) => (
                <button key={f.id} className="btn px-4" onClick={() => pick(f.id)}>
                  {f.name}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
