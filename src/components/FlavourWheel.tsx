import type { KeyboardEvent } from 'react';
import { FAMILIES, slug, TYPES, type Flavour } from '../lib/flavours';

const HUB = 74;
const FAMILY = 180;
const TYPE = 292;
const WORD = 425;
const INK = '#232522';
/** How far a picked slice slides out. */
const POP = 12;

/** 0 degrees is straight up, clockwise. */
const at = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
};
const wedge = (r1: number, r2: number, from: number, to: number) =>
  `M${at(r1, from)}L${at(r2, from)}A${r2} ${r2} 0 0 1 ${at(r2, to)}L${at(r1, to)}A${r1} ${r1} 0 0 0 ${at(r1, from)}Z`;

/** Text that follows the ring, turned over in the lower half so it is never upside down. */
function RingText({ r, deg, size, children }: { r: number; deg: number; size: number; children: string }) {
  const low = Math.cos((deg * Math.PI) / 180) < -0.01;
  const lines = children.split(' ');
  // The longest words get a little smaller, so they stay inside their slice.
  const fit = Math.min(size, 200 / Math.max(...lines.map((l) => l.length)));
  return (
    <text
      transform={`translate(${at(r, deg)}) rotate(${low ? deg + 180 : deg})`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fit}
      fontWeight="700"
      fill="#fff"
    >
      {lines.map((l, i) => (
        <tspan key={l} x="0" y={(i - (lines.length - 1) / 2) * fit * 1.05}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

/**
 * The flavour wheel. Every slice is a button that adds or removes that flavour.
 * The outer ring of flavour words only fits on large screens, so `words` turns it on.
 */
export function FlavourWheel({
  picks = [],
  onPick,
  words = false,
  className = '',
}: {
  picks?: Flavour[];
  onPick: (slug: string) => void;
  words?: boolean;
  className?: string;
}) {
  const edge = (words ? WORD : TYPE) + POP + 4;
  const has = (name: string) => picks.some((p) => p.id === slug(name));
  const press = (name: string, label: string) => ({
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': has(name),
    onClick: () => onPick(slug(name)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onPick(slug(name));
    },
  });
  const lit = (family: string, type?: string) =>
    !picks.length ||
    picks.some((p) => p.family.name === family && (!type || p.types.some((t) => t.name === type)));
  // Slices that are not picked turn grey, not pale, so their names stay readable.
  const tone = (colour: string, on: boolean) => (on ? colour : `color-mix(in srgb, ${colour} 12%, #625f4f)`);
  const pop = (on: boolean, deg: number) => ({ transform: on ? `translate(${at(POP, deg).replace(' ', 'px, ')}px)` : 'none' });
  const pointed = picks.at(-1)?.angle ?? 45;

  return (
    <svg
      viewBox={`${-edge} ${-edge} ${edge * 2} ${edge * 2}`}
      className={className}
      role="group"
      aria-label="Flavour wheel"
    >
      <g className="stroke-(--wheel-gap)" strokeWidth="3" strokeLinejoin="round">
        {FAMILIES.map((f, i) => (
          <g
            key={f.name}
            {...press(f.name, `${f.name} flavours`)}
            className="wheel-part"
            style={pop(has(f.name), i * 60)}
          >
            <path d={wedge(HUB, FAMILY, i * 60 - 30, i * 60 + 30)} fill={tone(f.colour, lit(f.name))} />
            <g stroke="none">
              <RingText r={(HUB + FAMILY) / 2 + 4} deg={i * 60} size={30}>
                {f.name}
              </RingText>
            </g>
          </g>
        ))}
        {TYPES.map(({ family, type, angle }, i) => {
          const step = 30 / type.words.length;
          const colour = tone(family.colour, lit(family.name, type.name));
          const out = has(family.name) ? pop(true, Math.round(angle / 60) * 60) : pop(has(type.name), angle + 15);
          return (
            <g key={type.name} {...press(type.name, type.name)} className="wheel-part" style={out}>
              <path
                d={wedge(FAMILY, TYPE, angle, angle + 30)}
                fill={`color-mix(in srgb, ${colour}, ${i % 2 ? '#fff 9%' : '#000 20%'})`}
              />
              <g stroke="none">
                <RingText r={(FAMILY + TYPE) / 2 + 10} deg={angle + 15} size={27}>
                  {type.name}
                </RingText>
              </g>
              {words &&
                type.words.map((word, k) => {
                  const deg = angle + step * (k + 0.5);
                  const left = Math.sin((deg * Math.PI) / 180) < 0;
                  return (
                    <g key={word}>
                      <path
                        d={wedge(TYPE, WORD, angle + step * k, angle + step * (k + 1))}
                        fill={`color-mix(in srgb, ${colour} ${k % 2 ? 22 : 34}%, #fff)`}
                      />
                      <text
                        transform={`translate(${at(TYPE + 11, deg)}) rotate(${left ? deg + 90 : deg - 90})`}
                        textAnchor={left ? 'end' : 'start'}
                        dominantBaseline="central"
                        fontSize="16"
                        fontWeight="600"
                        fill={INK}
                        stroke="none"
                      >
                        {word[0].toUpperCase() + word.slice(1)}
                      </text>
                    </g>
                  );
                })}
            </g>
          );
        })}
      </g>
      {/* The same drop-shaped needle as the compass. It points to your latest pick. */}
      <circle r={HUB - 8} fill="var(--color-coal)" />
      <g
        className="transition-transform duration-500 ease-turn"
        style={{ transform: `rotate(${pointed}deg)` }}
        aria-hidden="true"
      >
        <path d="M0-58C5-34 17-20 17 2a17 17 0 0 1-34 0C-17-20-5-34 0-58Z" fill="var(--color-gold)" />
        <circle r="6" cy="2" fill="var(--color-coal)" />
      </g>
    </svg>
  );
}
