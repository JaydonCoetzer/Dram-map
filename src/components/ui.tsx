import { ArrowRight, CaretDown, CaretLeft, CaretRight, Heart, MagnifyingGlass, Star, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { matchPercent, rand, region, REGIONS, soldOut, type Point, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { tasteWords } from '../lib/profile';
import { MiniProfile } from './FlavourProfile';

export function StarRow({ stars, className = '' }: { stars: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-accent ${className}`}>
      <span className="sr-only">You gave this {stars} out of 5 stars</span>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size="1.1em" weight={i <= stars ? 'fill' : 'regular'} aria-hidden />
      ))}
    </span>
  );
}

export function RegionName({ whisky }: { whisky: Whisky }) {
  const name = region(whisky);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="h-3 w-3 flex-none rounded-full"
        style={{ background: REGIONS.find((r) => r.name === name)!.colour }}
      />
      {name}
    </span>
  );
}

/** One whisky in a grid or a sideways row. The whole tile is a link, with a heart in its corner. */
export function WhiskyCard({
  whisky,
  matchTo,
  extra,
  className = '',
}: {
  whisky: Whisky;
  matchTo?: Point;
  extra?: string;
  className?: string;
}) {
  const { shelf, updateItem, canEdit, matchFor, setJustSaved } = useApp();
  const item = shelf[whisky.key];
  const mine = matchTo || extra || item?.stars ? null : matchFor(whisky);
  const placed = whisky.rich != null;
  return (
    <div className={`relative flex ${className}`}>
      <Link to={`/whiskies/${whisky.key}`} className="group flex w-full min-w-0 flex-col rounded-lg">
        <span className="grid h-50 place-items-end justify-center rounded-lg bg-tile pt-5 pb-4 sm:h-64">
          <Bottle
            whisky={whisky}
            className="h-40 w-auto transition-transform duration-200 ease-out group-hover:-translate-y-1.5 sm:h-54"
          />
        </span>
        <span className="mt-2.5 text-base leading-snug font-semibold text-pretty hyphens-auto [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4">
          {whisky.name}
        </span>
        <span className="mt-1 text-sm text-mute">
          {placed ? (
            <span className="flex items-center gap-2">
              <MiniProfile whisky={whisky} className="h-5.5 w-5.5 flex-none" />
              {tasteWords(whisky)}
            </span>
          ) : (
            region(whisky)
          )}
        </span>
        {!!item?.stars && <StarRow stars={item.stars} className="mt-1" />}
        {matchTo && placed && (
          <span className="mt-1 text-sm font-semibold text-good">
            {matchPercent(whisky as Whisky & Point, matchTo)}% match
          </span>
        )}
        {mine != null && <span className="mt-1 text-sm font-semibold text-good">{mine}% match for you</span>}
        {extra && <span className="mt-1 text-sm text-pretty text-good">{extra}</span>}
        <span className={`mt-auto pt-1.5 ${whisky.price ? 'font-semibold' : 'text-mute'}`}>
          {whisky.price ? rand(whisky.price.rand) : 'No price yet'}
          {soldOut(whisky) && <span className="block text-sm font-normal text-mute">Sold out when checked</span>}
        </span>
      </Link>
      <button
        className="absolute top-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full bg-arch text-ink transition-[scale] duration-150 ease-out active:scale-90"
        aria-pressed={!!item?.want}
        aria-label={`Want to try ${whisky.name}`}
        title={item?.want ? 'On your Want to try list' : 'Want to try'}
        disabled={!canEdit}
        onClick={() => {
          updateItem(whisky.key, { want: !item?.want });
          setJustSaved(item?.want ? null : { key: whisky.key });
        }}
      >
        <Heart size="1.4rem" weight={item?.want ? 'fill' : 'regular'} aria-hidden />
      </button>
    </div>
  );
}

/**
 * A drop-down that looks like the other buttons. The real one lies over it, unseen and with larger text, because an
 * iPhone zooms the page in on any with text below 16px.
 */
export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
  className = '',
  id,
}: {
  label: string;
  value: T;
  options: readonly { value: T; title: string }[];
  onChange: (value: T) => void;
  className?: string;
  id?: string;
}) {
  return (
    <span
      className={`btn relative min-w-0 justify-between has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${className}`}
    >
      <span className="truncate" aria-hidden>
        {options.find((o) => o.value === value)?.title}
      </span>
      <CaretDown size="1em" weight="bold" className="flex-none" aria-hidden />
      <select
        id={id}
        aria-label={label}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[16px] opacity-0"
        value={value}
        onChange={(e) => onChange(options[e.target.selectedIndex].value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.title}
          </option>
        ))}
      </select>
    </span>
  );
}

export const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">{children}</div>
);

export function Rail({ whiskies, label, matchTo, extra }: { whiskies: Whisky[]; label: string; matchTo?: Point; extra?: (w: Whisky) => string }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ back: false, on: false });
  const look = () => {
    const r = row.current;
    if (!r) return;
    const back = r.scrollLeft > 8;
    const on = r.scrollLeft + r.clientWidth < r.scrollWidth - 8;
    setMore((m) => (m.back === back && m.on === on ? m : { back, on }));
  };
  useEffect(() => {
    look();
    const watch = new ResizeObserver(look);
    watch.observe(row.current!);
    return () => watch.disconnect();
  }, [whiskies.length]);
  const slide = (way: 1 | -1) => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: still ? 'auto' : 'smooth' });
  };
  // A finger swipes the row, and the arrow keys move it, so the buttons are only for a mouse.
  const arrow = (way: 1 | -1, side: string) => (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={() => slide(way)}
      className={`absolute top-24 hidden h-11 w-11 place-items-center rounded-full border border-line bg-arch shadow-[0_2px_10px_rgb(35_37_34/0.14)] transition-[border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.95] pointer-fine:grid ${side}`}
    >
      {way > 0 ? <CaretRight size="1.2em" weight="bold" /> : <CaretLeft size="1.2em" weight="bold" />}
    </button>
  );
  return (
    <div className="relative">
      <div ref={row} onScroll={look} className="rail" role="group" aria-label={label} tabIndex={0}>
        {whiskies.map((w) => (
          <WhiskyCard key={w.key} whisky={w} matchTo={matchTo} extra={extra?.(w)} className="w-40 flex-none sm:w-52 snap-start scroll-mx-6" />
        ))}
      </div>
      {more.back && arrow(-1, 'left-0 sm:-left-4')}
      {more.on && arrow(1, 'right-0 sm:-right-4')}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  onSubmit,
  id,
  placeholder = 'Try honey or Irish',
  label = 'Search by name, flavour or region',
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  id: string;
  placeholder?: string;
  label?: string;
}) {
  return (
    <form
      role="search"
      className="@container relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <MagnifyingGlass size="1.3rem" className="search-icon" aria-hidden />
      <input
        id={id}
        type="search"
        className={`field search ${onSubmit ? 'pr-16 @min-[18rem]:pr-30' : 'pr-14'}`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {onSubmit ? (
        <button className="btn btn-main absolute inset-y-0.5 right-0.5 min-h-0 @max-[18rem]:w-12 @max-[18rem]:px-0" aria-label="Search">
          <span className="@max-[18rem]:hidden">Search</span>
          <ArrowRight size="1.2em" weight="bold" className="@min-[18rem]:hidden" aria-hidden />
        </button>
      ) : (
        value && (
          <button type="button" aria-label="Clear search" className="search-clear" onClick={() => onChange('')}>
            <X size="1.2em" weight="bold" aria-hidden />
          </button>
        )
      )}
    </form>
  );
}
