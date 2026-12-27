import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import casks from '../assets/photos/casks.webp';
import moor from '../assets/photos/moor.webp';
import welcome from '../assets/welcome.webp';
import { Bottle } from '../components/Bottle';
import { HowTo } from '../components/HowTo';
import { MyListPeek } from '../components/MyList';
import { Suggest } from '../components/Suggest';
import { Rail, SearchBox } from '../components/ui';
import { COLLECTIONS, fits, type Filters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { ENOUGH, fame, oneEach, spend } from '../lib/taste';
import { isEmptyItem } from '../lib/shelf';
import { quizPicks, tasteName } from '../lib/quiz';
import { isPlaced, nearest, region, REGIONS, soldOut, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

const BASICS = [
  ['What is whisky?', 'A spirit made from grain, water and yeast, then aged in wooden casks. The grain and the cask give it most of its flavour.'],
  ['Single malt or blend?', 'A single malt is made from malted barley at one distillery. A blend mixes malt and grain whiskeys, often for a softer taste.'],
  ['How do I taste it?', 'Smell it first, then take a small sip. A few drops of water can open up the flavour. There is no wrong way.'],
] as const;

export function Home() {
  const { all, byKey, shelf, quiz, anchors, disliked, seenKeys, startSearch, rated, matchFor } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState(0);
  const [asked, setAsked] = useState(0);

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
  const seen = seenKeys.map((k) => byKey.get(k)).filter((w): w is Whisky => !!w);

  const showHow = () => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const title = document.getElementById('how-to');
    title?.focus({ preventScroll: true });
    title?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  };
  const browse = (next: { filters?: Filters; query?: string }) => {
    startSearch(next);
    navigate('/whiskies');
  };

  return (
    <>
      <title>Potstill | Your free guide to whisky in South Africa</title>
      {/* Phones show the glass above the words. Wider screens put the words on the dark side of the photo. */}
      <section className="on-dark relative bg-moss text-[#fdf8ee] md:flex md:min-h-[clamp(30rem,46vw,42rem)] md:items-center">
        <div className="relative h-[clamp(8rem,21svh,14rem)] md:absolute md:inset-0 md:h-auto">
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
              Your free guide to whisky in South Africa. Find one you'll enjoy from {all.filter((w) => !w.imported).length} bottles.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                className="btn min-h-12 border-gold bg-gold px-6 text-lg text-coal hover:bg-[#cbb083]"
                onClick={() => setAsked(asked + 1)}
              >
                Suggest a whisky
              </button>
              <button
                className="btn min-h-12 border-current bg-moss/60 px-6 text-lg text-inherit hover:bg-moss"
                onClick={showHow}
              >
                How it works
              </button>
            </div>
          </div>
        </div>
      </section>

      <Suggest asked={asked} />

      <MyListPeek />

      <HowTo />

      {(quiz || forYou.length > 0) && (
        <section className="bg-band py-9 lg:py-12">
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
            ) : (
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
            )}
          </div>
        </section>
      )}

      <section className="wrap py-9 lg:py-12">
        <h2 className="text-4xl sm:text-5xl">Find a bottle</h2>
        <div className="mt-5 max-w-[34rem]">
          <SearchBox id="home-search" value={query} onChange={setQuery} onSubmit={() => browse({ query })} />
        </div>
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

    </>
  );
}
