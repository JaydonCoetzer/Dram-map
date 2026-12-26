import { ArrowRight, Heart } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { TYPES } from '../lib/flavours';
import { isPlaced, rand, region, REGIONS, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { FlavourWheel } from './FlavourWheel';
import { StarRow } from './ui';

const COLOUR = new Map<string, string>(REGIONS.map((r) => [r.name, r.colour]));
const FLAVOUR_COUNT = TYPES.reduce((n, { type }) => n + type.words.length, 0);

/** Every bottle where it really sits on the flavour map, as plain dots. */
function MapDots({ all, className }: { all: Whisky[]; className: string }) {
  return (
    <svg viewBox="-3 -3 206 126" preserveAspectRatio="xMidYMid slice" className={className}>
      <path d="M100 0v120M0 60h200" stroke="var(--line)" strokeWidth=".6" />
      {all.filter(isPlaced).map((w) => (
        <circle key={w.key} cx={w.rich * 2} cy={120 - w.smoky * 1.2} r="2" fill={COLOUR.get(region(w))} />
      ))}
    </svg>
  );
}

/** A small picture beside the words on phones. From tablets up there is room to show the real thing. */
function Tile({ to, title, text, wide, tone, children }: { to: string; title: string; text: string; wide?: boolean; tone: string; children: ReactNode }) {
  return (
    <li className={wide ? 'lg:col-span-7' : 'lg:col-span-5'}>
      <Link
        to={to}
        className={`group flex h-full flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-lg p-4 sm:grid sm:grid-cols-2 sm:gap-6 sm:p-7 ${tone}`}
      >
        <span aria-hidden="true" inert className="grid h-24 w-22 min-w-0 flex-none sm:grid-cols-[minmax(0,1fr)] place-items-center sm:order-2 sm:h-52 sm:w-auto">
          {children}
        </span>
        <span className="min-w-0 flex-[1_1_12rem]">
          <span role="heading" aria-level={3} className="block font-display text-2xl leading-tight group-hover:underline group-hover:underline-offset-4 sm:text-[1.7rem]">
            {title}
            <ArrowRight
              size=".8em"
              className="ml-2 inline-block align-[-.06em] transition-transform duration-200 ease-out group-hover:translate-x-1"
              aria-hidden
            />
          </span>
          <span className="mt-1.5 block leading-snug text-pretty sm:mt-3 sm:text-lg sm:leading-normal">{text}</span>
        </span>
      </Link>
    </li>
  );
}

/** The site in one glance: what each part does, shown with the real thing. */
export function WhatYouCanDo({ settled }: { settled: boolean }) {
  const { all, byKey } = useApp();
  const some = (...keys: string[]) => keys.map((k) => byKey.get(k)).filter((w): w is Whisky => !!w);
  const [priced] = some('glenfiddich12');
  const prices = priced?.price
    ? [{ shop: priced.price.shop, rand: priced.price.rand }, ...priced.chains].filter((c, i, l) => l.findIndex((x) => x.shop === c.shop) === i).slice(0, 3)
    : [];
  const listed = some('talisker10', 'bainscapemountain');
  return (
    <section className="wrap py-12 lg:py-20" aria-labelledby="can-do">
      <h2 id="can-do" className="text-4xl sm:text-5xl">
        What you can do here
      </h2>
      <p className="mt-3 max-w-prose text-lg text-mute">
        Potstill helps you choose a whisky you'll like. It's free, you don't need an account, and we don't sell whisky.
      </p>
      <ul className="mt-6 grid gap-3 sm:gap-4 lg:mt-8 lg:grid-cols-12">
        <Tile wide to="/quiz" tone="bg-tint" title="Find your match" text="Answer 10 easy questions, and we'll pick bottles that suit your taste and budget.">
          <span className="flex items-end justify-center gap-1 sm:gap-5">
            {some('jameson', 'laphroaig10', 'macallan12').map((w, i) => (
              <Bottle key={w.key} whisky={w} className={`w-auto max-w-7 object-contain object-bottom sm:max-w-16 ${i === 1 ? 'h-24 sm:h-52' : 'h-20 sm:h-44'}`} />
            ))}
          </span>
        </Tile>
        <Tile to="/whiskies" tone="bg-band" title="Check prices" text="See what a bottle costs at South African shops, and what tastes similar for less.">
          {priced && <Bottle whisky={priced} className="h-24 w-auto max-w-22 object-contain sm:hidden" />}
          <span className="hidden w-full divide-y divide-line min-w-0 rounded-lg bg-arch px-3.5 py-2 text-sm sm:block">
            <span className="block py-2 text-base font-semibold">{priced?.name}</span>
            {prices.map((c) => (
              <span key={c.shop} className="flex items-baseline justify-between gap-2 py-2">
                <span className="text-mute">{c.shop}</span>
                <span className="font-semibold tabular-nums">{rand(c.rand)}</span>
              </span>
            ))}
          </span>
        </Tile>
        <Tile to="/map" tone="bg-band" title="See the map" text="Whiskies that taste alike sit close together. Find one you love, then try its neighbours.">
          <MapDots all={all} className="h-full w-full rounded-lg bg-arch" />
        </Tile>
        <Tile wide to="/flavours" tone="bg-tile [--wheel-gap:var(--tile)]" title="Search by flavour" text={`Honey, smoke, vanilla? Tap any of ${FLAVOUR_COUNT} flavours on a wheel to see which whiskies have it.`}>
          <FlavourWheel onPick={() => {}} className="h-24 w-24 sm:h-52 sm:w-52" />
        </Tile>
        <Tile wide to="/shelf" tone="bg-tint" title="Keep your own list" text="Save bottles to try and rate the ones you've had. The more you rate, the better we know your taste.">
          <span className="relative sm:hidden">
            {listed[0] && <Bottle whisky={listed[0]} className="h-24 w-auto" />}
            <span className="absolute -right-5 bottom-0 grid h-9 w-9 place-items-center rounded-full bg-arch">
              <Heart size="1.2rem" weight="fill" />
            </span>
          </span>
          <span className="hidden w-full gap-2.5 sm:grid">
            {listed.map((w, i) => (
              <span key={w.key} className="flex items-center gap-4 rounded-lg bg-arch p-3">
                <Bottle whisky={w} className="h-17 w-10 flex-none object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{w.name}</span>
                  {i ? <StarRow stars={4} className="mt-1" /> : <span className="text-mute">Want to try</span>}
                </span>
                {!i && <Heart size="1.4rem" weight="fill" className="flex-none" />}
              </span>
            ))}
          </span>
        </Tile>
        <Tile to="/compare" tone="bg-band" title="Compare" text="Put two or three side by side to see how taste and price differ.">
          <span className="flex items-end justify-center gap-2 sm:gap-6">
            {some('johnniewalkerblacklabel', 'chivasregal12').map((w) => (
              <Bottle key={w.key} whisky={w} className="h-24 w-auto max-w-9 object-contain object-bottom sm:h-48 sm:max-w-18" />
            ))}
          </span>
        </Tile>
      </ul>
      {!settled && (
        <p className="mt-6 text-lg">
          New to whisky?{' '}
          <Link to="/guide" className="link">
            Start with our short guide
          </Link>
          .
        </p>
      )}
    </section>
  );
}
