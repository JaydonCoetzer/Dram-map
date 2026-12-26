import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { BearingRing, DIRECTIONS, PickDirection, type Direction } from '../components/Compass';
import { FlavourWheel } from '../components/FlavourWheel';
import { Rail, SearchBox } from '../components/ui';
import { COLLECTIONS, fits, type Filters } from '../lib/filters';
import { bottlePhoto, brandEmblem } from '../lib/images';
import { quizPicks, tasteName } from '../lib/quiz';
import {
  brand,
  distillery,
  isPlaced,
  nearest,
  rand,
  region,
  REGIONS,
  type Placed,
  type Point,
  type Whisky,
} from '../lib/whisky';
import { useApp } from '../state/AppState';

const WEEK = 6048e5;

/** Up to eight bottles that lie in one direction: photographed ones first, then the strongest, one per brand. */
function shelfFor(all: Whisky[], d: Direction) {
  const lean = (w: Placed) =>
    ({ Smoky: w.smoky, Gentle: -w.smoky, Rich: w.rich, Light: -w.rich })[d.name];
  const pool = all
    .filter(isPlaced)
    .filter((w) => w.price && w.price.rand < 2000 && fits(w, d.filters as unknown as Filters, {}))
    .sort((a, b) => +!!bottlePhoto(b) - +!!bottlePhoto(a) || +!!brandEmblem(b) - +!!brandEmblem(a) || lean(b) - lean(a));
  const brands = new Set<string>();
  return pool
    .filter((w) => !brands.has(brand(w.name)) && brands.add(brand(w.name)))
    .slice(0, 8);
}

function ShelfLine({ whiskies, label }: { whiskies: Whisky[]; label: string }) {
  return (
    <div
      className="overflow-x-auto [scrollbar-color:var(--color-sea-line)_transparent]"
      role="group"
      aria-label={label}
      tabIndex={0}
    >
      <ul className="wrap flex min-w-max gap-0 lg:min-w-0">
        {whiskies.map((w, i) => (
          <li key={w.key} className="flex w-36 flex-none lg:w-auto lg:min-w-0 lg:flex-1">
            <Link to={`/whiskies/${w.key}`} className="group flex w-full flex-col outline-offset-[-3px]">
              <span className="flex h-60 items-end justify-center pt-4 lg:h-72">
                <span className="set-down flex h-full items-end" style={{ animationDelay: `${i * 40}ms` }}>
                  <Bottle
                    whisky={w}
                    className="h-full w-auto transition-transform duration-200 ease-out group-hover:-translate-y-2"
                  />
                </span>
              </span>
              {/* the edge of the shelf, with a price ticket clipped to it */}
              <span className="flex flex-1 border-t-6 border-foam bg-sea-deep px-1.5 pt-2 pb-3">
                <span className="flex min-h-26 w-full flex-col rounded-sm bg-foam px-2.5 py-2 text-sea">
                  <span className="leading-tight font-bold text-pretty group-hover:underline">{w.name}</span>
                  <span className="mt-auto pt-1 font-display text-lg font-extrabold">{rand(w.price!.rand)}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Start the compass where the visitor's own favourites point. */
function ownDirection(anchors: Point[]): Direction {
  if (!anchors.length) return DIRECTIONS[2]; // Gentle: easy to like, and we have photos of these
  const mean = (k: 'rich' | 'smoky') => anchors.reduce((t, a) => t + a[k], 0) / anchors.length - 50;
  const [x, y] = [mean('rich'), mean('smoky')];
  return Math.abs(y) > Math.abs(x) ? DIRECTIONS[y > 0 ? 0 : 2] : DIRECTIONS[x > 0 ? 1 : 3];
}

export function Home() {
  const { all, byKey, shelf, quiz, anchors, disliked, seenKeys, startSearch } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(0);

  const [direction, setDirection] = useState(() => ownDirection(anchors));
  const line = useMemo(() => shelfFor(all, direction), [all, direction]);
  const pick = useMemo(() => {
    const pool = all.filter((w) => w.price && w.price.rand < 1500 && distillery(w) && bottlePhoto(w));
    return pool[Math.floor(Date.now() / WEEK) % pool.length];
  }, [all]);
  const collection = COLLECTIONS[tab];
  const inCollection = useMemo(
    () => all.filter((w) => fits(w, collection.filters, shelf)),
    [all, collection, shelf],
  );
  const best = useMemo(
    () =>
      inCollection
        .filter((w) => w.price)
        .sort(
          (a, b) =>
            +!!bottlePhoto(b) - +!!bottlePhoto(a) ||
            +!!distillery(b) - +!!distillery(a) ||
            nearest(a, anchors) - nearest(b, anchors) ||
            a.price!.rand - b.price!.rand,
        )
        .slice(0, 10),
    [inCollection, anchors],
  );
  const seen = seenKeys.map((k) => byKey.get(k)).filter((w): w is Whisky => !!w);

  const browse = (next: { filters?: Filters; query?: string }) => {
    startSearch(next);
    navigate('/whiskies');
  };

  return (
    <>
      <section className="on-sea overflow-hidden bg-sea text-foam">
        <div className="wrap grid grid-cols-1 items-center gap-x-14 gap-y-10 pt-8 lg:grid-cols-[1.35fr_1fr] lg:pt-10">
          <div>
            <h1 className="text-[min(2.4rem,11.5vw)] leading-[1.02] font-extrabold sm:text-6xl">Find whisky that tastes right to you</h1>
            <p className="mt-5 max-w-[34rem] text-lg text-sea-mute">
              {all.length} whiskies, {all.filter((w) => w.price).length} with South African prices. Turn the compass to
              see bottles that taste that way.
            </p>
            <div className="mt-6 max-w-[34rem]">
              <SearchBox id="home-search" value={query} onChange={setQuery} onSubmit={() => browse({ query })} />
            </div>
            <p className="mt-3">
              Not sure what you like?{' '}
              <Link
                to="/quiz"
                className="inline-block py-2 font-semibold text-flare underline decoration-2 underline-offset-4 hover:decoration-4"
              >
                {quiz ? 'Redo the taste quiz' : 'Take the taste quiz'}
              </Link>
            </p>
          </div>
          <PickDirection value={direction} onChange={setDirection} />
        </div>
        <div className="wrap mt-8 flex flex-wrap items-center justify-between gap-x-6">
          <h2 className="text-2xl font-extrabold" aria-live="polite">
            {direction.name} whiskies
          </h2>
          <button
            className="min-h-12 font-semibold text-flare underline decoration-2 underline-offset-4 hover:decoration-4"
            onClick={() => browse({ filters: direction.filters as unknown as Filters })}
          >
            See all {all.filter((w) => fits(w, direction.filters as unknown as Filters, shelf)).length}{' '}
            {direction.name.toLowerCase()} whiskies
          </button>
        </div>
        <ShelfLine key={direction.name} whiskies={line} label={`A shelf of ${direction.name.toLowerCase()} whiskies`} />
      </section>

      <section className="wrap py-14 lg:py-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Where to start</h2>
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

      <section className="bg-band py-14 lg:py-20">
        <div className="wrap">
          {quiz ? (
            <>
              <h2 className="text-3xl font-extrabold sm:text-4xl">Your taste: {tasteName(quiz)[0].toLowerCase()}</h2>
              <p className="mt-3 mb-6 text-lg text-mute">{tasteName(quiz)[1]} These fit your budget.</p>
              <Rail whiskies={quizPicks(quiz, all, disliked, 8)} label="Bottles that fit your taste" />
            </>
          ) : (
            <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <h2 className="text-3xl font-extrabold sm:text-4xl">Tell us what you like</h2>
                <p className="mt-3 max-w-prose text-lg text-mute">
                  Seven easy questions about chocolate, braai smoke and budget. We match you with bottles you can buy.
                </p>
              </div>
              <Link to="/quiz" className="btn btn-main px-8 text-lg">
                Start the taste quiz
              </Link>
            </div>
          )}
        </div>
      </section>

      {pick && (
        <section className="wrap grid items-center gap-8 py-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-20 lg:py-24">
          <div className="relative grid h-96 place-items-center overflow-hidden">
            <BearingRing className="absolute h-96 w-96 max-w-none text-accent" />
            <Bottle whisky={pick} className="relative h-72 w-auto" />
          </div>
          <div>
            <h2 className="text-xl text-mute">This week's pick</h2>
            <p className="mt-1 font-display text-3xl leading-tight font-extrabold text-balance lg:text-5xl">{pick.name}</p>
            <p className="mt-4 max-w-prose text-lg">
              {region(pick)}. {distillery(pick)!.taste}
            </p>
            <p className="mt-4 font-display text-3xl font-extrabold">{rand(pick.price!.rand)}</p>
            <Link to={`/whiskies/${pick.key}`} className="btn btn-main mt-5">
              View this whisky
            </Link>
          </div>
        </section>
      )}

      <section className="bg-band py-14 [--wheel-gap:var(--band)] lg:py-20">
        <div className="wrap grid grid-cols-1 items-center gap-8 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">Honey, bonfire or fruit cake?</h2>
            <p className="mt-3 max-w-prose text-lg text-mute">
              Tap a flavour you enjoy on the wheel, and we'll show you whiskies known for it.
            </p>
            <Link to="/flavours" className="btn btn-main mt-6">
              Open the flavour wheel
            </Link>
          </div>
          <FlavourWheel
            onPick={(taste) => navigate(`/flavours?taste=${taste}`)}
            className="mx-auto w-full max-w-md"
          />
        </div>
      </section>

      <section className="wrap py-14 lg:py-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Browse by region</h2>
        <ul className="mt-6 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          {REGIONS.map((r) => {
            const list = all.filter((w) => region(w) === r.name);
            const face = list.find(bottlePhoto) ?? list.find((w) => w.price) ?? list[0];
            return (
              <li key={r.name}>
                <button
                  onClick={() => browse({ filters: { region: [r.name] } })}
                  className="group flex w-full items-center gap-4 rounded-lg bg-band p-3 text-left transition-colors duration-150 hover:bg-tint"
                >
                  {face && <Bottle whisky={face} className="h-28 w-auto flex-none" />}
                  <span>
                    <span className="block font-display text-lg leading-tight font-extrabold group-hover:underline">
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
            <h2 className="mt-16 mb-5 text-3xl font-extrabold">You looked at</h2>
            <Rail whiskies={seen} label="Whiskies you looked at" />
          </>
        )}
      </section>

      <MapInvite all={all} />
    </>
  );
}

/** A real plot of every placed bottle, faded behind the invitation to open the map. */
function MapInvite({ all }: { all: Whisky[] }) {
  const placed = all.filter(isPlaced);
  return (
    <section className="on-sea bg-sea text-foam">
      <div className="wrap grid items-center gap-8 py-14 md:grid-cols-2 lg:gap-16 lg:py-20">
        <div>
          <h2 className="text-3xl font-extrabold sm:text-4xl">Every bottle on one map</h2>
          <p className="mt-3 max-w-prose text-lg text-sea-mute">
            Gentle to smoky, light to rich. Find a whisky you love, then try its neighbours.
          </p>
          <Link to="/map" className="btn btn-main mt-6">
            Open the flavour map
          </Link>
        </div>
        <figure>
          <svg viewBox="-3 -3 206 126" className="w-full rounded-lg bg-sea-deep" aria-hidden="true">
            <path d="M100 0v120M0 60h200" stroke="#4b7680" strokeWidth=".6" />
            {placed.map((w) => (
              <circle
                key={w.key}
                cx={w.rich * 2}
                cy={120 - w.smoky * 1.2}
                r="2.1"
                fill={REGIONS.find((r) => r.name === region(w))!.colour}
              />
            ))}
          </svg>
          <figcaption className="mt-2 flex justify-between text-sea-mute">
            <span>Light</span>
            <span>Smokier towards the top</span>
            <span>Rich</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
