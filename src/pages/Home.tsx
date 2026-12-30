import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import casks from '../assets/photos/casks.webp';
import moor from '../assets/photos/moor.webp';
import welcome from '../assets/welcome.webp';
import { Bottle } from '../components/Bottle';
import { BrandLogo } from '../components/BrandLogo';
import { HowTo } from '../components/HowTo';
import { NextSteps, useNextSteps } from '../components/NextSteps';
import { Nudge } from '../components/Nudge';
import { Suggest } from '../components/Suggest';
import { Rail, SearchBox } from '../components/ui';
import { brands } from '../lib/brands';
import { COLLECTIONS, type Filters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { fame } from '../lib/taste';
import { region, REGIONS, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

export function Home() {
  const { all, byKey, seenKeys, startSearch } = useApp();
  const navigate = useNavigate();
  const { steps, hide } = useNextSteps();
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState(0);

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
              Your free guide to whisky in South Africa. Find one you'll enjoy from {all.filter((w) => !w.imported).length.toLocaleString('en-US')} bottles.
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

      {/* One thing at a time: being shown around comes before being asked anything. */}
      {steps ? <NextSteps steps={steps} onHide={hide} /> : <Nudge />}

      <Suggest asked={asked} />

      <section className="wrap pt-4" aria-labelledby="better-title">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg bg-tint p-4 sm:p-7">
          <div>
            <h2 id="better-title" className="text-2xl sm:text-3xl">
              Tasting two whiskeys or more?
            </h2>
            <p className="mt-1 max-w-prose">Tell us which one is better, and we get to know your taste.</p>
          </div>
          <Link to="/better" className="btn btn-main">
            Say which is better
          </Link>
        </div>
      </section>

      <HowTo />

      <section className="wrap lg:pt-2">
        <div className="grid items-center overflow-hidden rounded-lg bg-band sm:grid-cols-2">
          <img
            src={casks}
            alt="Oak casks stacked on wooden racks"
            loading="lazy"
            width="900"
            height="1080"
            className="aspect-2/1 h-full w-full bg-tile object-cover"
          />
          <div className="p-5 sm:p-9">
            <h2 className="text-4xl sm:text-5xl">New to whisky?</h2>
            <p className="mt-3 max-w-prose sm:text-lg">Our short guide explains the types, the regions and how to taste, in plain words.</p>
            <Link to="/guide" className="btn mt-5">
              Read the guide
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap py-9 lg:py-12">
        <h2 className="text-4xl sm:text-5xl">Find a bottle</h2>
        <div className="mt-5 max-w-[34rem]">
          <SearchBox id="home-search" value={query} onChange={setQuery} onSubmit={() => browse({ query })} />
        </div>
        <div className="-mx-4 mt-5 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 lg:gap-2" role="group" aria-label="Collections">
          {COLLECTIONS.map((c) => (
            <button key={c.title} onClick={() => browse({ filters: c.filters })} className="btn flex-none px-4 lg:px-3">
              {c.title}
            </button>
          ))}
        </div>
        <h3 className="mt-7 text-3xl">Popular brands</h3>
        <ul className="-mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-6 sm:gap-y-4 sm:px-0 lg:grid-cols-12">
          {brands().slice(0, 12).map((b) => (
            <li key={b.logo} className="w-22 flex-none sm:w-auto">
              <BrandLogo brand={b} />
            </li>
          ))}
        </ul>
        <Link to="/brands" className="btn mt-4">
          See all brands
        </Link>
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
    </>
  );
}
