import { Star } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { matchPercent, rand, region, REGIONS, styleWords, type Point, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';

export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="none" stroke="#eca24a" strokeWidth="3" />
      <path d="M33 15 27.5 27.5 20.5 20.5Z" fill="#eca24a" />
      <path d="M15 33 20.5 20.5 27.5 27.5Z" fill="#f6f1e8" />
    </svg>
  );
}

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

/** One whisky in a grid or a sideways row. The whole tile is a link. */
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
  const { shelf } = useApp();
  const item = shelf[whisky.key];
  const placed = whisky.rich != null;
  return (
    <Link to={`/whiskies/${whisky.key}`} className={`group flex flex-col rounded-lg ${className}`}>
      <span className="grid h-52 place-items-end justify-center rounded-lg bg-band pt-4 pb-3 transition-colors duration-150 group-hover:bg-tint">
        <Bottle whisky={whisky} className="h-44 w-auto" />
      </span>
      <span className="mt-3 text-lg leading-snug font-bold text-pretty hyphens-auto [overflow-wrap:anywhere] group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
        {whisky.name}
      </span>
      <span className="mt-1 text-sm text-mute">
        {region(whisky)}
        {placed && <span className="block">{styleWords(whisky)}</span>}
      </span>
      {!!item?.stars && <StarRow stars={item.stars} className="mt-1" />}
      {matchTo && placed && (
        <span className="mt-1 text-sm font-semibold text-good">
          {matchPercent(whisky as Whisky & Point, matchTo)}% match
        </span>
      )}
      {extra && <span className="mt-1 text-sm text-pretty text-good">{extra}</span>}
      <span className={`mt-auto pt-2 ${whisky.price ? 'font-display text-xl font-semibold' : 'text-mute'}`}>
        {whisky.price ? rand(whisky.price.rand) : 'No price yet'}
      </span>
    </Link>
  );
}

export const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">{children}</div>
);

export const Rail = ({ whiskies, label }: { whiskies: Whisky[]; label: string }) => (
  <div className="rail" role="group" aria-label={label} tabIndex={0}>
    {whiskies.map((w) => (
      <WhiskyCard key={w.key} whisky={w} className="w-44 flex-none snap-start scroll-mx-6" />
    ))}
  </div>
);

export function SearchBox({
  value,
  onChange,
  onSubmit,
  id,
  placeholder = 'Try Aberlour or Boplaas',
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  id: string;
  placeholder?: string;
}) {
  return (
    <form
      role="search"
      className="flex w-full gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
    >
      <label htmlFor={id} className="sr-only">
        Search by whisky name
      </label>
      <input
        id={id}
        type="search"
        className="field min-w-0 flex-1"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {onSubmit && <button className="btn btn-main">Search</button>}
    </form>
  );
}
