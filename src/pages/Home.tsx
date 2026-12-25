import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { Rail, SearchBox } from '../components/ui';
import { COLLECTIONS, fits, type Filters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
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
  type Whisky,
} from '../lib/whisky';
import { useApp } from '../state/AppState';

const WEEK = 6048e5;

/** Eight everyday bottles we have photos of, evenly spread from the lightest to the richest, one per brand. */
function shelfLine(all: Whisky[]) {
  const pool = all.filter(isPlaced).filter((w) => w.price && w.price.rand < 2000 && bottlePhoto(w));
  const out: Placed[] = [];
  for (let i = 0; i < 8; i++) {
    const target = 14 + i * 10.5;
    const next = pool
      .filter((w) => !out.some((o) => brand(o.name) === brand(w.name)))
      .sort((a, b) => Math.abs(a.rich - target) - Math.abs(b.rich - target))[0];
    if (next) out.push(next);
  }
  return out.sort((a, b) => a.rich - b.rich);
}

function ShelfLine({ whiskies }: { whiskies: Whisky[] }) {
  return (
    <div className="mt-10 lg:mt-12">
      <div className="wrap flex justify-between font-semibold text-navy-mute">
        <span>Lighter</span>
        <span>Richer</span>
      </div>
      <div
        className="overflow-x-auto [scrollbar-color:var(--color-navy-line)_transparent]"
        role="group"
        aria-label="A shelf of bottles, from lighter to richer"
        tabIndex={0}
      >
        <ul className="wrap flex min-w-max gap-0 lg:min-w-0">
          {whiskies.map((w) => (
            <li key={w.key} className="flex w-36 flex-none lg:w-auto lg:min-w-0 lg:flex-1">
              <Link to={`/whiskies/${w.key}`} className="group flex w-full flex-col outline-offset-[-3px]">
                <span className="relative flex h-60 items-end justify-center bg-[radial-gradient(closest-side,rgb(236_162_74/.34),transparent)] pt-4 lg:h-72">
                  <Bottle
                    whisky={w}
                    className="h-full w-auto transition-transform duration-200 ease-out group-hover:-translate-y-2"
                  />
                </span>
                {/* the edge of the shelf, with a price ticket clipped to it */}
                <span className="flex flex-1 border-t-8 border-[#5b3517] bg-[#38200e] px-1.5 pt-2 pb-3">
                  <span className="flex min-h-26 w-full flex-col rounded-sm bg-white px-2.5 py-2 text-navy">
                    <span className="leading-tight font-bold text-pretty group-hover:underline">{w.name}</span>
                    <span className="mt-auto pt-1 font-display text-lg font-semibold">{rand(w.price!.rand)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Home() {
  const { all, byKey, shelf, quiz, anchors, disliked, seenKeys, startSearch } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(0);

  const line = useMemo(() => shelfLine(all), [all]);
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
      <section className="on-navy overflow-hidden bg-navy text-bone">
        <div className="wrap grid items-end gap-x-14 gap-y-6 pt-10 lg:grid-cols-[1.15fr_1fr] lg:pt-14">
          <h1 className="text-[2.6rem] leading-[1.05] font-semibold sm:text-6xl">
            Find your next bottle of whisky
          </h1>
          <div>
            <p className="max-w-prose text-lg text-navy-mute">
              {all.length} whiskies, {all.filter((w) => w.price).length} with South African prices, and{' '}
              {all.filter((w) => region(w) === 'South African').length} made right here. No jargon.
            </p>
            <div className="mt-4">
              <SearchBox id="home-search" value={query} onChange={setQuery} onSubmit={() => browse({ query })} />
            </div>
            <p className="mt-3">
              Not sure what you like?{' '}
              <Link
                to="/quiz"
                className="inline-block py-2 font-semibold text-amber underline decoration-2 underline-offset-4 hover:decoration-4"
              >
                {quiz ? 'Redo the taste quiz' : 'Take the taste quiz'}
              </Link>
            </p>
          </div>
        </div>
        <ShelfLine whiskies={line} />
      </section>

      <section className="wrap py-14 lg:py-20">
        <h2 className="text-3xl font-semibold sm:text-4xl">Where to start</h2>
        <div className="mt-5 flex flex-wrap gap-2.5" role="group" aria-label="Collections">
          {COLLECTIONS.map((c, i) => (
            <button
              key={c.title}
              aria-pressed={i === tab}
              onClick={() => setTab(i)}
              className={`btn px-4 ${i === tab ? 'btn-main' : ''}`}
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
              <h2 className="text-3xl font-semibold sm:text-4xl">Your taste: {tasteName(quiz)[0].toLowerCase()}</h2>
              <p className="mt-3 mb-6 text-lg text-mute">{tasteName(quiz)[1]} These fit your budget.</p>
              <Rail whiskies={quizPicks(quiz, all, disliked, 8)} label="Bottles that fit your taste" />
            </>
          ) : (
            <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <h2 className="text-3xl font-semibold sm:text-4xl">Tell us what you like</h2>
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
        <section className="wrap grid items-center gap-8 py-14 sm:grid-cols-[16rem_1fr] lg:gap-16 lg:py-20">
          <div className="grid place-items-center rounded-lg bg-band py-6">
            <Bottle whisky={pick} className="h-72 w-auto" />
          </div>
          <div>
            <h2 className="text-xl text-mute">This week's pick</h2>
            <p className="mt-1 font-display text-3xl font-semibold text-balance sm:text-5xl">{pick.name}</p>
            <p className="mt-4 max-w-prose text-lg">
              {region(pick)}. {distillery(pick)!.taste}
            </p>
            <p className="mt-4 font-display text-3xl font-semibold">{rand(pick.price!.rand)}</p>
            <Link to={`/whiskies/${pick.key}`} className="btn btn-main mt-5">
              View this whisky
            </Link>
          </div>
        </section>
      )}

      <section className="wrap border-t border-line py-14 lg:py-20">
        <h2 className="text-3xl font-semibold sm:text-4xl">Browse by region</h2>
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
                    <span className="block font-display text-lg leading-tight font-semibold group-hover:underline">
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
            <h2 className="mt-16 mb-5 text-3xl font-semibold">You looked at</h2>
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
    <section className="on-navy bg-navy text-bone">
      <div className="wrap grid items-center gap-8 py-14 md:grid-cols-2 lg:gap-16 lg:py-20">
        <div>
          <h2 className="text-3xl font-semibold sm:text-4xl">Every bottle on one map</h2>
          <p className="mt-3 max-w-prose text-lg text-navy-mute">
            Gentle to smoky, light to rich. Find a whisky you love, then try its neighbours.
          </p>
          <Link to="/map" className="btn btn-main mt-6">
            Open the flavour map
          </Link>
        </div>
        <figure>
          <svg viewBox="-3 -3 206 126" className="w-full rounded-lg bg-navy-deep" aria-hidden="true">
            <path d="M100 0v120M0 60h200" stroke="#47516b" strokeWidth=".6" />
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
          <figcaption className="mt-2 flex justify-between text-navy-mute">
            <span>Light</span>
            <span>Smokier towards the top</span>
            <span>Rich</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
