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

export function BadgeShelf() {
  const { badges } = useApp();
  const earned = badges.filter((b) => b.earned).length;
  return (
    <section id="badges" aria-labelledby="badges-title" className="scroll-mt-20 border-t border-line py-7">
      <h2 id="badges-title" className="text-3xl">
        Badges ({earned} of {badges.length})
      </h2>
      <p className="mt-2 max-w-prose text-mute">For trying different things, not for drinking more. Enjoy responsibly.</p>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
        {badges.map((b) => (
          <li key={b.id} className="flex flex-col items-center text-center">
            <BadgeMark badge={b} />
            <span className="mt-2 font-semibold">{b.name}</span>
            <span className="text-sm text-balance text-mute">{b.how}</span>
            <span className={`mt-1 text-sm font-semibold ${b.earned ? 'text-good' : ''}`}>
              {b.earned ? 'Earned' : b.goal > 1 ? `${b.got} of ${b.goal}` : 'Not yet'}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
