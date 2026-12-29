import { level, PART_COLOURS, PARTS, profile, type Part, type Profile } from '../lib/profile';
import type { Whisky } from '../lib/whisky';
import { MiniDial } from './Compass';

const STEP = 360 / PARTS.length;
const HUB = 17;
const RIM = 84;
const at = (r: number, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;
};
const slice = (r: number, i: number) =>
  `M${at(HUB, i * STEP - STEP / 2)}L${at(r, i * STEP - STEP / 2)}A${r} ${r} 0 0 1 ${at(r, i * STEP + STEP / 2)}L${at(HUB, i * STEP + STEP / 2)}A${HUB} ${HUB} 0 0 0 ${at(HUB, i * STEP - STEP / 2)}Z`;
const reach = (x: number) => HUB + (RIM - HUB) * Math.min(1, Math.max(0.05, x));
/** Where each name goes: beside its slice, outside the circle. */
const NAMES: Record<Part, { x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = {
  smoky: { x: 0, y: -93, anchor: 'middle' },
  rich: { x: 87, y: -28, anchor: 'start' },
  sweet: { x: 60, y: 82, anchor: 'start' },
  fruity: { x: -60, y: 82, anchor: 'end' },
  spicy: { x: -87, y: -28, anchor: 'end' },
};

/** The same five slices as a small icon. Bottles without a profile keep the needle. */
export function MiniProfile({ whisky, className = '' }: { whisky: Whisky; className?: string }) {
  const p = profile(whisky);
  if (!p) return <MiniDial whisky={whisky} className={className} />;
  return (
    <svg viewBox="-90 -90 180 180" className={className} aria-hidden="true">
      <circle r="85" className="fill-arch stroke-edge" strokeWidth="7" />
      {PARTS.map((k, i) => {
        const r = 14 + 64 * Math.max(0.08, p[k]);
        return (
          <path key={k} d={`M0 0L${at(r, (i - 0.5) * STEP)}A${r} ${r} 0 0 1 ${at(r, (i + 0.5) * STEP)}Z`} fill={PART_COLOURS[k]} strokeWidth="5" className="stroke-arch" />
        );
      })}
    </svg>
  );
}

const spoken = (p: Profile) => PARTS.map((k) => `${k} ${level(p[k])}`).join(', ');

/** Five slices that reach further out the stronger that flavour is. `mine` draws someone's own taste over it. */
export function FlavourProfile({ shape, mine, about, className = '' }: { shape: Profile; mine?: Profile | null; about: string; className?: string }) {
  return (
    <figure className={className}>
      <svg
        viewBox="-134 -110 268 204"
        className="w-full"
        role="img"
        aria-label={`${about}: ${spoken(shape)}.${mine ? ` Your taste: ${spoken(mine)}.` : ''}`}
      >
        <circle r={RIM + 3} className="fill-arch stroke-line" />
        {PARTS.map((k, i) => (
          <path key={k} d={`M${at(HUB, i * STEP + STEP / 2)}L${at(RIM + 3, i * STEP + STEP / 2)}`} className="stroke-line" />
        ))}
        {PARTS.map((k, i) => (
          <path key={k} d={slice(reach(shape[k]), i)} fill={PART_COLOURS[k]} strokeWidth="2.5" strokeLinejoin="round" className="stroke-arch" />
        ))}
        {/* The star from the P in the logo. */}
        <path d="M0-10Q1.8-1.8 10 0Q1.8 1.8 0 10Q-1.8 1.8-10 0Q-1.8-1.8 0-10Z" className="fill-accent" />
        {mine &&
          (['stroke-arch', 'stroke-ink'] as const).map((colour, layer) => (
            <g key={colour} className={colour} fill="none" strokeWidth={layer ? 2.5 : 6} strokeLinecap="round">
              {PARTS.map((k, i) => {
                const r = reach(mine[k]);
                return <path key={k} d={`M${at(r, (i - 0.42) * STEP)}A${r} ${r} 0 0 1 ${at(r, (i + 0.42) * STEP)}`} />;
              })}
            </g>
          ))}
        <g className="fill-ink text-[15px] font-semibold">
          {PARTS.map((k) => (
            <text key={k} x={NAMES[k].x} y={NAMES[k].y} textAnchor={NAMES[k].anchor}>
              {k[0].toUpperCase() + k.slice(1)}
            </text>
          ))}
        </g>
      </svg>
      {mine && (
        <figcaption className="mt-1 flex items-center justify-center gap-2 text-sm text-mute">
          <svg viewBox="0 0 24 6" className="w-6" aria-hidden="true">
            <path d="M2 3H22" className="stroke-ink" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          Your taste
        </figcaption>
      )}
    </figure>
  );
}
