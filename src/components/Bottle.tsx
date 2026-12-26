import { bottlePhoto, brandEmblem } from '../lib/images';
import { age, brand, distillery, region, REGIONS, type Whisky } from '../lib/whisky';

export const SHAPES = [
  'M23 14h14v30c0 9 15 13 15 29v77a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V73c0-16 15-20 15-29z',
  'M23 14h14v34c0 6 17 8 17 22v82a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V70c0-14 17-16 17-22z',
  'M24 14h12v36c0 11 13 17 13 34v65q0 7-8 7H19q-8 0-8-7V84c0-17 13-23 13-34z',
  'M23 14h14v29q17 4 17 21v86q0 6-6 6H12q-6 0-6-6V64q0-17 17-21z',
];
const LABELS = [
  { paper: '#232522', ink: '#f8f2e7', rule: '#b79862' },
  { paper: '#f6f0e3', ink: '#1f3a2c', rule: '#b79862' },
  { paper: '#fffdf8', ink: '#3b2413', rule: '#3b2413' },
  { paper: '#e9dcc0', ink: '#2a1d10', rule: '#7c2d12' },
];

const hash = (s: string) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Shared shapes and shading. Rendered once, so 300 bottles do not carry 300 copies. */
export function BottleDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {SHAPES.map((d, i) => (
          <clipPath key={i} id={`bottle-${i}`}>
            <path d={d} />
          </clipPath>
        ))}
        <clipPath id="bottle-emblem-small">
          <circle cx="30" cy="104" r="13.2" />
        </clipPath>
        <clipPath id="bottle-emblem-large">
          <circle cx="30" cy="111" r="17.2" />
        </clipPath>
        <linearGradient id="bottle-round">
          <stop offset="0" stopColor="#1a0d04" stopOpacity=".5" />
          <stop offset=".16" stopColor="#fff" stopOpacity=".38" />
          <stop offset=".3" stopColor="#fff" stopOpacity=".04" />
          <stop offset=".72" stopColor="#1a0d04" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0d04" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id="bottle-label">
          <stop offset="0" stopColor="#000" stopOpacity=".24" />
          <stop offset=".22" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".26" />
        </linearGradient>
        <linearGradient id="bottle-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffdf9e" stopOpacity=".5" />
          <stop offset=".45" stopColor="#ffdf9e" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0d04" stopOpacity=".3" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** The real bottle where we have a photo of it, otherwise a drawing. */
export function Bottle({ whisky, className = '' }: { whisky: Whisky; className?: string }) {
  const photo = bottlePhoto(whisky);
  if (!photo) return <DrawnBottle whisky={whisky} className={className} />;
  return <img src={photo} alt="" loading="lazy" className={`max-w-full object-contain object-bottom ${className}`} />;
}

/** Drawn bottle, with the brand's own emblem on the label where we have it. Shape by brand, darker whisky when richer, cap in the region's colour. */
function DrawnBottle({ whisky, className }: { whisky: Whisky; className: string }) {
  const emblem = brandEmblem(whisky);
  const name = brand(whisky.name);
  const h = hash(name);
  const shape = h % SHAPES.length;
  const label = LABELS[(h >>> 3) % LABELS.length];
  const dark = Math.max(0, Math.min(1, (whisky.rich ?? 55) / 100));
  const liquid = `hsl(${Math.round(42 - dark * 24)} ${Math.round(78 - dark * 6)}% ${Math.round(56 - dark * 30)}%)`;
  const cap = REGIONS.find((r) => r.name === region(whisky))!.colour;
  const words = (distillery(whisky)?.prefix ?? name).toUpperCase().split(' ').slice(0, 2);
  const years = age(whisky);
  const [x, w] = shape === 2 ? [11, 38] : shape === 0 ? [8, 44] : [6, 48];
  const inner = w - 8;
  const text = (t: string, y: number, size: number) => (
    <text
      x="30"
      y={y}
      fontSize={size}
      textAnchor="middle"
      fontFamily="DM Sans Variable, sans-serif"
      fontWeight="650"
      fill={label.ink}
      {...(t.length * size * 0.74 > inner && { textLength: inner, lengthAdjust: 'spacingAndGlyphs' as const })}
    >
      {t}
    </text>
  );
  return (
    <svg viewBox="0 0 60 160" className={className} aria-hidden="true">
      <ellipse cx="30" cy="156.5" rx="26" ry="2.5" fill="#000" opacity=".28" />
      <g clipPath={`url(#bottle-${shape})`}>
        <rect width="60" height="160" fill="#aab6b4" opacity=".55" />
        <rect y="38" width="60" height="113" fill={liquid} />
        <rect y="38" width="60" height="113" fill="url(#bottle-glow)" />
        <rect width="60" height="160" x="0" fill="url(#bottle-round)" />
        <rect x={x} y="86" width={w} height="50" fill={label.paper} />
        <rect x={x} y="89" width={w} height="1" fill={label.rule} />
        <rect x={x} y="132" width={w} height="1" fill={label.rule} />
      </g>
      {emblem ? (
        <image
          href={emblem}
          x={years ? 16.5 : 12.5}
          y={years ? 90.5 : 93.5}
          width={years ? 27 : 35}
          height={years ? 27 : 35}
          clipPath={`url(#bottle-emblem-${years ? 'small' : 'large'})`}
        />
      ) : words[1] ? (
        <>
          {text(words[0], years ? 100 : 108, 8.5)}
          {text(words[1], years ? 109.5 : 119, 8.5)}
        </>
      ) : (
        text(words[0], years ? 105 : 113.5, 9)
      )}
      {years != null && (emblem ? text(String(years), 129.5, 12) : text(String(years), 127, 15))}
      <rect x={x} y="86" width={w} height="50" fill="url(#bottle-label)" />
      <rect x="21.5" y="3" width="17" height="24" rx="2" fill={cap} />
      <rect x="21.5" y="3" width="17" height="24" rx="2" fill="url(#bottle-round)" />
      <rect x="21.5" y="22" width="17" height="1.2" fill="#000" opacity=".28" />
    </svg>
  );
}
