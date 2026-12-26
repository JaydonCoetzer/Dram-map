import type { KeyboardEvent } from 'react';
import { FAMILIES, slug, TYPES, wordsOf, type Flavour } from '../lib/flavours';

const HUB = 62;
const FAMILY = 190;
const TYPE = 298;
const WORD = 440;
const INK = '#141614';
const LIGHT = '#fffefa';
/** How far a picked slice slides out. */
const POP = 12;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `part` of the first colour, the rest of the second. */
const mix = (a: string, b: string, part: number) =>
  '#' + rgb(a).map((v, i) => Math.round(v * part + rgb(b)[i] * (1 - part)).toString(16).padStart(2, '0')).join('');
const light = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
};
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
/** Whichever of the two text colours stands out more on this slice. */
const textOn = (hex: string) => (contrast(LIGHT, hex) >= contrast(INK, hex) ? LIGHT : INK);
/** Middle tones suit neither text colour, so they move a little away from the one they get. */
function readable(hex: string) {
  const text = textOn(hex);
  let out = hex;
  while (contrast(text, out) < 4.6) out = mix(out, text === LIGHT ? INK : LIGHT, 0.97);
  return out;
}

/** 0 degrees is straight up, clockwise. */
const at = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
};
const wedge = (r1: number, r2: number, from: number, to: number) =>
  `M${at(r1, from)}L${at(r2, from)}A${r2} ${r2} 0 0 1 ${at(r2, to)}L${at(r1, to)}A${r1} ${r1} 0 0 0 ${at(r1, from)}Z`;

/** Text that follows the ring, turned over in the lower half so it is never upside down. */
function RingText({ r, deg, size, fill, children }: { r: number; deg: number; size: number; fill: string; children: string }) {
  const low = Math.cos((deg * Math.PI) / 180) < -0.01;
  const lines = children.split(' ');
  // The longest words get a little smaller, so they stay inside their slice.
  const fit = Math.min(size, 206 / Math.max(...lines.map((l) => l.length)));
  return (
    <text
      transform={`translate(${at(r, deg)}) rotate(${low ? deg + 180 : deg})`}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fit}
      fontWeight="700"
      fill={fill}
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
 * The outer words take taps too, but not the Tab key: there are over 80, and the page lists them as buttons once a type is picked.
 */
export function FlavourWheel({
  picks = [],
  liked = [],
  onPick,
  className = '',
}: {
  picks?: Flavour[];
  /** Types that get a gold edge, because this person enjoys them. */
  liked?: Flavour[];
  onPick: (id: string) => void;
  className?: string;
}) {
  const edge = WORD + POP + 6;
  const picked = (id: string) => picks.some((p) => p.id === id);
  const press = (id: string, label: string) => ({
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': picked(id),
    onClick: () => onPick(id),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onPick(id);
    },
  });
  /** Lit when it is picked, is inside something picked, or holds something picked. */
  const lit = (id: string, inside: string[] = []) =>
    !picks.length || picks.some((p) => p.id === id || inside.includes(p.id) || p.inside.includes(id));
  // Slices that are not picked fade to a pale tint of their own colour, with dark text.
  const tone = (colour: string, on: boolean) => readable(on ? colour : mix(colour, '#efeade', 0.24));
  const pop = (on: boolean, deg: number) => ({ transform: on ? `translate(${at(POP, deg).replace(' ', 'px, ')}px)` : 'none' });
  const pointed = picks.at(-1)?.angle ?? 45;

  return (
    <svg
      viewBox={`${-edge} ${-edge} ${edge * 2} ${edge * 2}`}
      className={className}
      role="group"
      aria-label="Flavour wheel"
    >
      <g className="stroke-(--wheel-gap)" strokeWidth="2.5" strokeLinejoin="round">
        {FAMILIES.map((f, i) => {
          const id = slug(f.name);
          const fill = tone(f.colour, lit(id));
          return (
            <g key={id} {...press(id, `${f.name} flavours`)} className="wheel-part" style={pop(picked(id), i * 60)}>
              <path d={wedge(HUB, FAMILY, i * 60 - 30, i * 60 + 30)} fill={fill} />
              <g stroke="none">
                <RingText r={(HUB + FAMILY) / 2 + 6} deg={i * 60} size={34} fill={textOn(fill)}>
                  {f.name}
                </RingText>
              </g>
            </g>
          );
        })}
        {TYPES.map(({ family, type, angle }) => {
          const id = slug(type.name);
          const top = slug(family.name);
          const step = 30 / type.words.length;
          const fill = tone(type.colour, lit(id, [top]));
          const out = picked(top) ? pop(true, Math.round(angle / 60) * 60) : pop(picked(id), angle + 15);
          return (
            <g key={id} style={out} className="wheel-group">
              <g {...press(id, type.name)} className="wheel-part">
                <path d={wedge(FAMILY, TYPE, angle, angle + 30)} fill={fill} />
                <g stroke="none">
                  <RingText r={(FAMILY + TYPE) / 2 + 6} deg={angle + 15} size={29} fill={textOn(fill)}>
                    {type.name}
                  </RingText>
                </g>
              </g>
              {wordsOf(type).map((f, k) => {
                const left = Math.sin((f.angle * Math.PI) / 180) < 0;
                const on = lit(f.id, f.inside);
                // Dark to light around each type, so neighbours never share a shade.
                const shade = (k / (type.words.length - 1)) * 0.68 - 0.24;
                const colour = tone(mix(shade < 0 ? '#17191a' : '#fbf6ea', type.colour, Math.abs(shade)), on);
                return (
                  <g
                    key={f.id}
                    aria-hidden="true"
                    data-word={f.id}
                    className="wheel-part"
                    onClick={() => onPick(f.id)}
                    style={pop(picked(f.id), f.angle)}
                  >
                    <path d={wedge(TYPE, WORD, angle + step * k, angle + step * (k + 1))} fill={colour} />
                    <text
                      transform={`translate(${at((TYPE + WORD) / 2, f.angle)}) rotate(${left ? f.angle + 90 : f.angle - 90})`}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="17.5"
                      fontWeight="600"
                      fill={textOn(colour)}
                      stroke="none"
                    >
                      {f.name}
                    </text>
                  </g>
                );
              })}
              {liked.some((l) => l.id === id) && (
                <path d={wedge(WORD + 3, WORD + 12, angle + 0.4, angle + 29.6)} fill="var(--color-gold)" stroke="none" />
              )}
            </g>
          );
        })}
      </g>
      {/* The same drop-shaped needle as the compass. It points to your latest pick. */}
      <circle r={HUB - 7} fill="var(--color-coal)" />
      <g
        className="transition-transform duration-500 ease-turn"
        style={{ transform: `rotate(${pointed}deg)` }}
        aria-hidden="true"
      >
        <path d="M0-49C4-29 15-17 15 2a15 15 0 0 1-30 0C-15-17-4-29 0-49Z" fill="var(--color-gold)" />
        <circle r="5" cy="2" fill="var(--color-coal)" />
      </g>
    </svg>
  );
}
