import {
  Campfire,
  ChartDonut,
  Compass,
  GlobeHemisphereWest,
  HouseLine,
  MapTrifold,
  NotePencil,
  Star,
  Tag,
  Wind,
  type Icon,
} from '@phosphor-icons/react';
import { useState } from 'react';
import type { Badge } from '../lib/taste';
import { useApp } from '../state/AppState';

const ICONS: Record<Badge['id'], Icon> = {
  first: Star,
  notes: NotePencil,
  nose: Wind,
  quiz: Compass,
  home: HouseLine,
  smoke: Campfire,
  scotland: MapTrifold,
  world: GlobeHemisphereWest,
  wheel: ChartDonut,
  value: Tag,
};

export function BadgeMark({ badge, className = 'h-16 w-16' }: { badge: Badge; className?: string }) {
  const Mark = ICONS[badge.id];
  return (
    <span
      className={`grid flex-none place-items-center rounded-full ${className} ${badge.earned ? 'bg-accent text-gold' : 'border border-dashed border-edge text-mute'}`}
    >
      <Mark size="50%" weight={badge.earned ? 'fill' : 'light'} aria-hidden />
    </span>
  );
}

/** The badges earned so far in one row. The rest, and how to get them, open on a tap. */
export function BadgeShelf() {
  const { badges } = useApp();
  const [all, setAll] = useState(false);
  const earned = badges.filter((b) => b.earned);
  return (
    <section id="badges" aria-labelledby="badges-title" className="scroll-mt-20 border-t border-line py-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="badges-title" className="text-3xl">
          Badges ({earned.length} of {badges.length})
        </h2>
        <button className="btn" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'See all badges'}
        </button>
      </div>
      {all && <p className="mt-2 max-w-prose text-mute">For trying different things, not for drinking more. Enjoy responsibly.</p>}
      {!all && !earned.length && <p className="mt-2 text-mute">Rate your first whisky to earn one.</p>}
      <ul className={all ? 'mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-5' : 'mt-4 flex flex-wrap gap-x-4 gap-y-4'}>
        {(all ? badges : earned).map((b) => (
          <li key={b.id} className={`flex flex-col items-center text-center ${all ? '' : 'w-18'}`}>
            <BadgeMark badge={b} className={all ? undefined : 'h-12 w-12'} />
            <span className={all ? 'mt-2 font-semibold' : 'mt-1.5 text-sm leading-tight'}>{b.name}</span>
            {all && (
              <>
                <span className="text-sm text-balance text-mute">{b.how}</span>
                <span className={`mt-1 text-sm font-semibold ${b.earned ? 'text-good' : ''}`}>
                  {b.earned ? 'Earned' : b.goal > 1 ? `${b.got} of ${b.goal}` : 'Not yet'}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
