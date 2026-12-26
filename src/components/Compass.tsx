import { useState } from 'react';
import { bodyLevel, isPlaced, smokeLevel, styleWords, type Whisky } from '../lib/whisky';

/** The four points of the flavour compass match the axes of the flavour map. */
export const DIRECTIONS = [
  { name: 'Smoky', angle: 0, filters: { smoke: ['Smoky'] }, place: 'top-0 left-1/2 -translate-x-1/2' },
  { name: 'Rich', angle: 90, filters: { body: ['Rich'] }, place: 'top-1/2 right-0 -translate-y-1/2' },
  { name: 'Gentle', angle: 180, filters: { smoke: ['Gentle'] }, place: 'bottom-0 left-1/2 -translate-x-1/2' },
  { name: 'Light', angle: 270, filters: { body: ['Light'] }, place: 'top-1/2 left-0 -translate-y-1/2' },
] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** A ring of bearing marks, a bolder one every 30 degrees. Takes the text colour. */
export function BearingRing({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" transform="rotate(-90.7 100 100)">
        <circle cx="100" cy="100" r="95" strokeWidth="5" pathLength="360" strokeDasharray=".7 4.3" />
        <circle cx="100" cy="100" r="93" strokeWidth="9" pathLength="360" strokeDasharray="1.4 28.6" />
      </g>
    </svg>
  );
}

/** Logo: a compass whose needle is a drop of whisky, pointing to smoky and rich. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="none" stroke="var(--color-foam)" strokeWidth="3" />
      <g transform="rotate(45 24 24)">
        <path d="M24 5.5C27 14 32 19 32 26a8 8 0 0 1-16 0C16 19 21 14 24 5.5Z" fill="var(--color-flare)" />
        <circle cx="24" cy="26" r="2.8" fill="var(--color-sea)" />
      </g>
    </svg>
  );
}

/** Where a whisky sits: the needle runs from the middle of the map to the whisky's own spot. */
function needle(w: { rich: number; smoky: number }, reach: number, shortest = 0.3) {
  const [dx, dy] = [(w.rich - 50) / 50, (50 - w.smoky) / 50];
  const length = Math.hypot(dx, dy);
  const fit = length > 1 ? 1 / length : 1;
  return {
    angle: (Math.atan2(dx, -dy) * 180) / Math.PI,
    // Never so short that it cannot be seen.
    length: Math.max(shortest, length * fit) * reach,
  };
}

export function MiniDial({ whisky, className = '' }: { whisky: Whisky; className?: string }) {
  if (!isPlaced(whisky)) return null;
  const n = needle(whisky, 9.5, 0.8);
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d={`M12 ${12 - n.length}L15 13a3 3 0 0 1-6 0Z`}
        transform={`rotate(${n.angle} 12 12)`}
        className="fill-accent"
      />
    </svg>
  );
}

export function FlavourDial({ whisky, className = '' }: { whisky: Whisky; className?: string }) {
  if (!isPlaced(whisky)) return null;
  const n = needle(whisky, 60);
  return (
    <div className={`relative ${className}`} role="img" aria-label={`Flavour compass: ${styleWords(whisky)}`}>
      <BearingRing className="w-full text-mute" />
      <svg viewBox="0 0 200 200" className="absolute inset-0 w-full" aria-hidden="true">
        <g className="fill-ink text-[15px] font-bold" textAnchor="middle">
          <text x="100" y="32">Smoky</text>
          <text x="100" y="180">Gentle</text>
          <text x="184" y="105" textAnchor="end">Rich</text>
          <text x="16" y="105" textAnchor="start">Light</text>
        </g>
        <g transform={`rotate(${n.angle} 100 100)`}>
          <path d={`M100 ${100 - n.length}L108 100a8 8 0 0 1-16 0Z`} className="fill-accent" />
          <circle cx="100" cy="100" r="2.6" className="fill-page" />
        </g>
      </svg>
    </div>
  );
}

/** "Smoky and rich", in the words the filters use. */
export const flavourWords = (w: Whisky) => {
  const body = bodyLevel(w)?.toLowerCase();
  return `${smokeLevel(w)} and ${body === 'medium' ? 'medium bodied' : body}`;
};

/** The compass visitors turn themselves. */
export function PickDirection({ value, onChange }: { value: Direction; onChange: (d: Direction) => void }) {
  // Kept running past 360, so the needle always takes the short way round.
  const [angle, setAngle] = useState<number>(value.angle);
  const turn = (d: Direction) => {
    const step = ((((d.angle - angle) % 360) + 540) % 360) - 180;
    setAngle(angle + step);
    onChange(d);
  };
  return (
    <div role="group" aria-label="Pick a flavour" className="relative mx-auto aspect-square w-full max-w-72 sm:max-w-80">
      <BearingRing className="absolute inset-6 text-sea-line" />
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-6 transition-transform duration-500 ease-turn"
        style={{ transform: `rotate(${angle}deg)` }}
        aria-hidden="true"
      >
        <path d="M100 172 90 104h20Z" fill="var(--color-sea-line)" />
        <path d="M100 30C106 62 118 78 118 100a18 18 0 0 1-36 0C82 78 94 62 100 30Z" fill="var(--color-flare)" />
        <circle cx="100" cy="100" r="6" fill="var(--color-sea)" />
      </svg>
      {DIRECTIONS.map((d) => (
        <button
          key={d.name}
          aria-pressed={d === value}
          onClick={() => turn(d)}
          className={`btn absolute w-[30%] min-w-fit px-2 ${d.place} ${d === value ? 'border-foam bg-foam text-sea' : 'border-sea-line bg-sea text-foam hover:border-foam'}`}
        >
          {d.name}
        </button>
      ))}
    </div>
  );
}
