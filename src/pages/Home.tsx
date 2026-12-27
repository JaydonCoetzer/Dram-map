import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import casks from '../assets/photos/casks.webp';
import moor from '../assets/photos/moor.webp';
import welcome from '../assets/welcome.webp';
import { Bottle } from '../components/Bottle';
import { DIRECTIONS, PickDirection, type Direction } from '../components/Compass';
import { FlavourWheel } from '../components/FlavourWheel';
import { MyListPeek } from '../components/MyList';
import { WhatYouCanDo } from '../components/WhatYouCanDo';
import { Rail, SearchBox } from '../components/ui';
import { COLLECTIONS, fits, type Filters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { ENOUGH, fame, oneEach, spend } from '../lib/taste';
import { isEmptyItem } from '../lib/shelf';
import { QUESTIONS, quizPicks, tasteName, type Question } from '../lib/quiz';
import {
  brand,
  distillery,
  isPlaced,
  nearest,
  PRICE_BANDS,
  rand,
  region,
  REGIONS,
  soldOut,
  type Point,
  type Whisky,
} from '../lib/whisky';
import { useApp } from '../state/AppState';

const WEEK = 6048e5;

/** The guide in three numbers. Each one opens its own list. */
const ways: { filters: Filters; text: string }[] = [
  { filters: {}, text: 'bottles to explore' },
  { filters: { price: PRICE_BANDS.map((b) => b.name).filter((n) => n !== 'No price') }, text: 'with a South African price' },
  { filters: { region: ['South African'] }, text: 'made in South Africa' },
];

const BASICS = [
  ['What is whisky?', 'A spirit made from grain, water and yeast, then aged in wooden casks. The grain and the cask give it most of its flavour.'],
  ['Single malt or blend?', 'A single malt is made from malted barley at one distillery. A blend mixes malt and grain whiskeys, often for a softer taste.'],
  ['How do I taste it?', 'Smell it first, then take a small sip. A few drops of water can open up the flavour. There is no wrong way.'],
] as const;

/** Up to six bottles that lie in one direction: photographed ones first, then the best known, one per brand. */
function shelfFor(all: Whisky[], d: Direction) {
  const pool = all
    .filter(isPlaced)
    .filter((w) => w.price && w.price.rand < 2000 && !soldOut(w) && fits(w, d.filters as unknown as Filters, {}))
    .sort((a, b) => +!!bottlePhoto(b) - +!!bottlePhoto(a) || fame(b) - fame(a));
  const brands = new Set<string>();
  return pool
    .filter((w) => !brands.has(brand(w.name)) && brands.add(brand(w.name)))
    .slice(0, 6);
}

function ShelfLine({ whiskies, label }: { whiskies: Whisky[]; label: string }) {
  return (
    <div
      className="overflow-x-auto [scrollbar-color:var(--line)_transparent]"
      role="group"
      aria-label={label}
      tabIndex={0}
    >
      <ul className="wrap flex min-w-max gap-3 pb-3 lg:min-w-0">
        {whiskies.map((w, i) => (
          <li key={w.key} className="flex w-40 flex-none lg:w-auto lg:min-w-0 lg:flex-1">
            <Link to={`/whiskies/${w.key}`} className="group flex w-full flex-col outline-offset-[-3px]">
              <span className="flex h-64 items-end justify-center rounded-lg bg-tile px-3 pt-6 pb-5 lg:h-72">
                <span className="set-down flex h-full items-end" style={{ animationDelay: `${i * 40}ms` }}>
                  <Bottle
                    whisky={w}
                    className="h-full w-auto transition-transform duration-200 ease-out group-hover:-translate-y-1.5"
                  />
                </span>
              </span>
              <span className="mt-3 leading-snug font-semibold text-pretty group-hover:underline group-hover:underline-offset-4">
                {w.name}
              </span>
              <span className="mt-auto pt-1">{rand(w.price!.rand)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Start the compass where the visitor's own favourites point. */
const FIRST = QUESTIONS[0] as Extract<Question, { kind: 'one' }>;

function ownDirection(anchors: Point[]): Direction {
  if (!anchors.length) return DIRECTIONS[2]; // Gentle: easy to like, and we have photos of these
  const mean = (k: 'rich' | 'smoky') => anchors.reduce((t, a) => t + a[k], 0) / anchors.length - 50;
  const [x, y] = [mean('rich'), mean('smoky')];
  return Math.abs(y) > Math.abs(x) ? DIRECTIONS[y > 0 ? 0 : 2] : DIRECTIONS[x > 0 ? 1 : 3];
}

export function Home() {
  const { all, byKey, shelf, quiz, anchors, disliked, seenKeys, startSearch, rated, matchFor } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(0);

  const [direction, setDirection] = useState(() => ownDirection(anchors));
  const line = useMemo(() => shelfFor(all, direction), [all, direction]);
  const pick = useMemo(() => {
    const pool = all.filter((w) => w.price && w.price.rand < 1500 && !soldOut(w) && distillery(w) && bottlePhoto(w));
    return pool[Math.floor(Date.now() / WEEK) % pool.length];
  }, [all]);
  const collection = COLLECTIONS[tab];
  const inCollection = useMemo(
    () => all.filter((w) => fits(w, collection.filters, shelf)),
    [all, collection, shelf],
  );
  const best = useMemo(
    () =>
      oneEach(
        inCollection
          .filter((w) => w.price && !soldOut(w))
          .sort(
            (a, b) =>
              +!!bottlePhoto(b) - +!!bottlePhoto(a) ||
              nearest(a, anchors) - nearest(b, anchors) ||
              fame(b) - fame(a),
          ),
        10,
        2,
      ),
    [inCollection, anchors],
  );
  /** Once someone has rated enough, their own picks take the place of the quiz invitation. */
  const forYou = useMemo(() => {
    if (quiz || rated.length < ENOUGH) return [];
    const limit = spend(shelf, byKey);
    return oneEach(
      all
        .filter((w) => isPlaced(w) && w.price && w.price.rand <= limit && !soldOut(w) && isEmptyItem(shelf[w.key]))
        .sort((a, b) => matchFor(b)! - matchFor(a)! || a.price!.rand - b.price!.rand),
      8,
    );
  }, [quiz, rated, shelf, byKey, all, matchFor]);
  /** Someone who has used the site before gets their own things first, and this overview at the end. */
  const settled = !!quiz || Object.values(shelf).some((i) => !isEmptyItem(i));
  const seen = seenKeys.map((k) => byKey.get(k)).filter((w): w is Whisky => !!w);

  const browse = (next: { filters?: Filters; query?: string }) => {
    startSearch(next);
    navigate('/whiskies');
  };

  return (
    <>
      <title>Potstill | Your free guide to whisky in South Africa</title>
      {/* Phones show the glass above the words. Wider screens put the words on the dark side of the photo. */}
      <section className="on-dark relative bg-moss text-[#fdf8ee] md:flex md:min-h-[clamp(30rem,46vw,42rem)] md:items-center">
        <div className="relative h-[clamp(9rem,28svh,16rem)] md:absolute md:inset-0 md:h-auto">
          <img
            src={welcome}
            alt="A crystal glass of whisky with ice, standing on a leather coaster in evening light"
            width="1200"
            height="600"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[62%_50%] md:object-left xl:object-center"
          />
          <div className="absolute inset-0 bg-linear-to-t from-moss to-transparent to-45% md:bg-linear-to-r md:from-moss/90 md:via-moss/70 md:via-35% md:to-60%" />
        </div>
        <div className="wrap relative pt-2 pb-8 md:py-9">
          <div className="md:max-w-[44%] lg:max-w-[40%] xl:max-w-[42%]">
            <h1 className="text-[min(2.5rem,13vw)] leading-[1.02] md:text-6xl xl:text-7xl">Welcome to Potstill</h1>
            <p className="mt-5 max-w-[30rem] text-xl">
              Your free guide to whisky in South Africa. See how {all.filter((w) => !w.imported).length} bottles taste, what
              they cost and which ones you'd enjoy.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/quiz" className="btn min-h-12 border-gold bg-gold px-6 text-lg text-coal hover:bg-[#cbb083]">
                Find my whisky
              </Link>
              <Link
                to="/whiskies"
                className="btn min-h-12 border-current bg-moss/60 px-6 text-lg text-inherit hover:bg-moss"
              >
                Browse whiskeys
              </Link>
            </div>
          </div>
        </div>
      </section>

      <MyListPeek />

      {!settled && <WhatYouCanDo settled={false} />}

      <section className="pb-9 lg:pb-12">
        <div className="wrap grid grid-cols-1 items-end gap-x-14 gap-y-10 pt-9 lg:grid-cols-[1.35fr_1fr] lg:pt-10">
          <div className="self-center">
            <h2 className="text-4xl sm:text-6xl">Find whisky that tastes right to you</h2>
            <p className="mt-5 max-w-[34rem] text-lg text-mute">
              Turn the compass to see bottles that taste that way, or search for one you know.
            </p>
            <div className="mt-6 max-w-[34rem]">
              <SearchBox id="home-search" value={query} onChange={setQuery} onSubmit={() => browse({ query })} />
            </div>
          </div>
          <div className="arch mx-auto w-full max-w-md px-6 pt-9 pb-6 sm:px-12 lg:pt-10">
            <PickDirection value={direction} onChange={setDirection} />
          </div>
        </div>
        <div className="wrap mb-5 flex flex-wrap items-center justify-between gap-x-6 border-t border-line pt-4">
          <h2 className="text-3xl" aria-live="polite">
            {direction.name} whiskeys
          </h2>
          <button className="link min-h-12" onClick={() => browse({ filters: direction.filters as unknown as Filters })}>
            See all {all.filter((w) => fits(w, direction.filters as unknown as Filters, shelf)).length}{' '}
            {direction.name.toLowerCase()} whiskeys
          </button>
        </div>
        <ShelfLine key={direction.name} whiskies={line} label={`A shelf of ${direction.name.toLowerCase()} whiskeys`} />
      </section>

      <section className="bg-band py-9 [--wheel-gap:var(--band)] lg:py-12">
        <div className="wrap grid grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-4xl sm:text-5xl">Honey, bonfire or fruit cake?</h2>
            <p className="mt-3 max-w-prose text-lg text-mute">
              Tap a flavour you enjoy, from a whole family to a single word, and we'll show you whiskeys that have it.
            </p>
            <Link to="/flavours" className="btn btn-main mt-6">
              Open the flavour wheel
            </Link>
          </div>
          <FlavourWheel
            onPick={(taste) => navigate(`/flavours?taste=${taste}`)}
            className="mx-auto w-full max-w-xl max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:max-w-none"
          />
        </div>
      </section>

      <section className="wrap py-9 lg:py-12">
        <h2 className="text-4xl sm:text-5xl">Where to start</h2>
        <div className="-mx-4 mt-5 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label="Collections">
          {COLLECTIONS.map((c, i) => (
            <button
              key={c.title}
              aria-pressed={i === tab}
              onClick={() => setTab(i)}
              className={`btn flex-none px-4 ${i === tab ? 'btn-main' : ''}`}
            >
              {c.title}
            </button>
          ))}
        </div>
        <p className="mt-5 mb-4 text-lg text-mute">{collection.about}.</p>
        <Rail key={tab} whiskies={best} label={collection.title} />
        <button className="btn btn-main mt-4 w-full sm:w-auto" onClick={() => browse({ filters: collection.filters })}>
          See all {inCollection.length} bottles
        </button>
      </section>

      <section className="wrap pb-9 lg:pb-12" aria-label="What is in the guide">
        <ul className="grid border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-line">
          {ways.map(({ filters, text }) => (
            <li key={text}>
              <button
                className="group flex w-full items-baseline gap-4 py-3 text-left sm:flex-col sm:gap-1 sm:px-6 sm:py-6"
                onClick={() => browse({ filters })}
              >
                <span className="min-w-[2.2em] font-display text-4xl sm:text-6xl">
                  {all.filter((w) => fits(w, filters, shelf)).length}
                </span>
                <span className="group-hover:underline group-hover:underline-offset-4">{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>


      <section className={`py-9 lg:py-12 ${quiz || forYou.length ? 'bg-band' : 'bg-tint'}`}>
        <div className="wrap">
          {quiz ? (
            <>
              <h2 className="text-4xl sm:text-5xl">Your taste: {tasteName(quiz)[0].toLowerCase()}</h2>
              <p className="mt-3 mb-6 text-lg text-mute">{tasteName(quiz)[1]} These fit your budget.</p>
              <Rail whiskies={quizPicks(quiz, all, disliked, 8, rated)} label="Bottles that fit your taste" />
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/quiz" className="btn">
                  See all my matches
                </Link>
                <Link to="/quiz" state={{ redo: true }} className="btn">
                  Take the quiz again
                </Link>
                <Link to="/rate" className="btn">
                  Rate whiskeys you know
                </Link>
              </div>
            </>
          ) : forYou.length ? (
            <>
              <h2 className="text-4xl sm:text-5xl">Picked from your ratings</h2>
              <p className="mt-3 mb-6 text-lg text-mute">Whiskeys we think you'll enjoy, at prices like the ones you know.</p>
              <Rail whiskies={forYou} label="Picked from your ratings" />
              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/map?taste=1" className="btn">
                  See my taste on the map
                </Link>
                <Link to="/rate" className="btn">
                  Rate more whiskeys
                </Link>
              </div>
            </>
          ) : (
            <div className="grid items-center gap-8 md:grid-cols-2 lg:gap-16">
              <div>
                <h2 className="text-4xl sm:text-5xl">Not sure what you like?</h2>
                <p className="mt-3 max-w-prose text-lg">
                  Rate a few whiskeys you know, or start fresh. Ten easy questions, then bottles picked for you.
                </p>
                <p className="mt-4 max-w-prose text-lg">
                  Know a few already?{' '}
                  <Link to="/rate" className="link">
                    Rate {ENOUGH} whiskeys
                  </Link>{' '}
                  and we'll learn your taste from those.
                </p>
              </div>
              <div className="rounded-lg bg-page p-5 text-ink sm:p-8">
                <h3 className="text-3xl">{FIRST.title}</h3>
                <div className="mt-5 grid gap-3">
                  {FIRST.options.map((o) => (
                    <Link key={o.id} to="/quiz" state={{ first: o.id }} className="btn min-h-12 justify-start px-5 text-left text-lg">
                      {o.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {pick && (
        <section className="wrap grid items-center gap-8 py-9 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-20 lg:py-14">
          <div className="grid place-items-end justify-center overflow-hidden rounded-lg bg-tile pt-8">
            <div className="arch grid h-96 w-[min(16rem,70vw)] place-items-end justify-center pb-6">
              <Bottle whisky={pick} className="h-76 w-auto" />
            </div>
          </div>
          <div>
            <h2 className="text-xl text-mute">This week's pick</h2>
            <p className="mt-1 font-display text-4xl leading-tight text-balance wrap-anywhere lg:text-5xl xl:text-6xl">{pick.name}</p>
            <p className="mt-4 max-w-prose text-lg">
              {region(pick)}. {distillery(pick)!.taste}
            </p>
            <p className="mt-4 text-3xl font-semibold">{rand(pick.price!.rand)}</p>
            <Link to={`/whiskies/${pick.key}`} className="btn btn-main mt-5">
              View this whisky
            </Link>
          </div>
        </section>
      )}

      <section className="on-dark relative flex min-h-72 items-end overflow-hidden bg-moss text-[#fdf8ee] sm:min-h-80 lg:min-h-104">
        <img
          src={moor}
          alt="A white cottage on open moorland in the Scottish Highlands"
          loading="lazy"
          width="1600"
          height="768"
          className="absolute inset-0 h-full w-full object-cover object-[50%_90%]"
        />
        <div className="absolute inset-0 bg-linear-to-t from-moss via-moss/45 via-40% to-transparent to-65%" />
        <div className="wrap relative w-full py-8 lg:py-8">
          <h2 className="text-4xl sm:text-5xl">Browse by region</h2>
          <p className="mt-2 text-lg">From the Scottish Highlands to the Cape.</p>
        </div>
      </section>
      <section className="wrap pt-6 pb-9 lg:pt-8 lg:pb-12">
        <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-5 lg:gap-x-4">
          {REGIONS.map((r) => {
            const list = all.filter((w) => region(w) === r.name).sort((a, b) => fame(b) - fame(a));
            const face = list.find(bottlePhoto) ?? list.find((w) => w.price) ?? list[0];
            return (
              <li key={r.name} className="w-40 flex-none sm:w-auto">
                <button
                  onClick={() => browse({ filters: { region: [r.name] } })}
                  className="group flex h-full w-full flex-col gap-3 rounded-lg bg-tile p-4 text-left sm:flex-row sm:items-center sm:gap-4 sm:p-3 lg:flex-col lg:items-start lg:p-5 transition-colors duration-150 hover:bg-tint"
                >
                  {face && <Bottle whisky={face} className="h-28 w-auto flex-none lg:h-40" />}
                  <span>
                    <span className="block font-display text-[1.35rem] leading-tight wrap-anywhere sm:text-2xl group-hover:underline">
                      {r.name}
                    </span>
                    <span className="mt-1 block text-mute">{list.length} bottles</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {seen.length > 0 && (
          <>
            <h2 className="mt-10 mb-5 text-4xl">You looked at</h2>
            <Rail whiskies={seen} label="Whiskeys you looked at" />
          </>
        )}
      </section>

      <section className="wrap grid gap-x-16 gap-y-6 pb-9 lg:grid-cols-[1fr_1.6fr] lg:pb-12">
        <div>
          <img
            src={casks}
            alt="Oak casks stacked on wooden racks"
            loading="lazy"
            width="900"
            height="1080"
            className="mb-6 aspect-2/1 h-auto w-full rounded-lg bg-tile object-cover lg:aspect-4/3"
          />
          <h2 className="text-4xl sm:text-5xl">Whisky, made simple</h2>
          <Link to="/guide" className="btn mt-6">
            Read the guide
          </Link>
        </div>
        <dl className="divide-y divide-line">
          {BASICS.map(([q, a]) => (
            <div key={q} className="py-5 first:pt-0">
              <dt className="font-display text-3xl leading-tight">{q}</dt>
              <dd className="mt-2 max-w-prose text-lg text-mute">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      {settled && <WhatYouCanDo settled />}
    </>
  );
}
