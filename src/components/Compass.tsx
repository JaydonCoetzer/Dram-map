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

/** The name, with the star P as its first letter. Takes the text colour. */
export function Wordmark({ className = '', letter = '' }: { className?: string; letter?: string }) {
  return (
    <svg viewBox="122 61 2920 814" preserveAspectRatio="xMinYMid" className={className} fill="currentColor" role="img" aria-label="Potstill">
      <g className={letter}>
        <path
          fillRule="evenodd"
          d="M126 61.5H572C768 64 877 166 877 307C877 448 800 530 645.8 552.8C492.5 584.3 413.4 644.5 384.4 740V761C387 827 425.6 851 524 854V861H122.5V853C194 854 239.5 820 239.5 762V148C235 90 202 73 126 71ZM384.4 143C385 90 424.8 76 502.5 74.8C654 71 722 161 722 299.2C722 425.8 678.6 493.7 576.2 545C475.6 589.6 426.5 624.7 384.4 698.3Z"
        />
        <path d="M532.5 206C540 276 562 327 613 335.5C561 345 541 396 532.5 460C525 396 502 350 452.5 335.5C502 325 524 277 532.5 206Z" />
      </g>
      {/* "otstill" in Newsreader, set close so the o tucks under the P. */}
      <path d="M1022 848Q1057 848 1081 826Q1104 803 1116 758Q1127 712 1127 643Q1127 572 1116 524Q1105 476 1082 452Q1059 427 1023 427Q987 427 963 450Q940 472 929 517Q917 563 917 632Q917 703 928 751Q939 799 962 824Q986 848 1022 848ZM1019 872Q955 872 905 842Q855 812 826 759Q797 707 797 638Q797 569 827 516Q858 463 909 433Q961 404 1026 404Q1090 404 1140 433Q1190 463 1219 516Q1247 568 1247 637Q1247 706 1217 759Q1186 812 1134 842Q1082 872 1019 872ZM1451 738Q1451 769 1470 784Q1489 800 1523 800Q1543 800 1565 797Q1586 793 1615 785V801Q1572 829 1544 844Q1516 859 1494 866Q1473 872 1450 872Q1419 872 1393 859Q1368 846 1353 819Q1338 792 1338 749V483L1277 440V432Q1282 429 1294 422Q1306 415 1323 405Q1340 394 1360 382Q1380 370 1402 357Q1424 344 1445 331H1451V428ZM1410 470V414H1601L1594 470ZM1811 404Q1844 404 1870 410Q1895 416 1922 428L1938 548H1924L1861 429L1898 468Q1874 444 1853 435Q1832 425 1805 425Q1767 425 1747 441Q1726 457 1726 488Q1726 505 1734 519Q1741 533 1764 547Q1786 561 1833 577Q1868 589 1891 604Q1915 619 1928 637Q1942 655 1948 677Q1954 698 1954 722Q1954 766 1929 800Q1905 834 1864 853Q1824 872 1772 872Q1734 872 1706 865Q1677 858 1653 846L1629 707H1645L1722 849L1698 825Q1710 833 1723 838Q1736 844 1750 847Q1764 849 1778 849Q1815 849 1843 829Q1870 809 1870 768Q1870 752 1865 739Q1860 725 1847 714Q1835 702 1814 691Q1793 680 1761 669Q1718 655 1692 636Q1667 617 1656 592Q1644 568 1644 537Q1644 495 1667 465Q1689 436 1727 420Q1765 404 1811 404ZM2159 738Q2159 769 2178 784Q2197 800 2231 800Q2251 800 2273 797Q2294 793 2323 785V801Q2280 829 2252 844Q2224 859 2202 866Q2181 872 2158 872Q2127 872 2102 859Q2076 846 2061 819Q2046 792 2046 749V483L1985 440V432Q1990 429 2002 422Q2014 415 2031 405Q2048 394 2068 382Q2088 370 2110 357Q2132 344 2153 331H2159V428ZM2118 470V414H2310L2302 470ZM2438 346Q2406 346 2388 325Q2370 305 2370 279Q2370 253 2388 234Q2406 216 2438 216Q2469 216 2486 234Q2503 253 2503 279Q2503 305 2486 325Q2469 346 2438 346ZM2500 400V488V836L2554 849V862H2332V849L2387 835V502Q2382 498 2374 491Q2365 485 2354 476Q2342 467 2329 456V446L2495 400ZM2743 835 2798 849V862H2575V849L2630 835V305Q2624 301 2614 295Q2604 289 2590 280Q2576 272 2559 261V251L2738 211H2743V293ZM2987 835 3042 849V862H2819V849L2874 835V305Q2868 301 2858 295Q2848 289 2834 280Q2820 272 2803 261V251L2982 211H2987V293Z" />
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
      <BearingRing className="absolute inset-6 text-mute" />
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-6 transition-transform duration-500 ease-turn"
        style={{ transform: `rotate(${angle}deg)` }}
        aria-hidden="true"
      >
        <path d="M100 172 90 104h20Z" fill="var(--line)" />
        <path d="M100 30C106 62 118 78 118 100a18 18 0 0 1-36 0C82 78 94 62 100 30Z" fill="var(--color-gold)" />
        <circle cx="100" cy="100" r="6" fill="var(--color-coal)" />
      </svg>
      {DIRECTIONS.map((d) => (
        <button
          key={d.name}
          aria-pressed={d === value}
          onClick={() => turn(d)}
          className={`btn absolute w-[30%] min-w-fit px-2 ${d.place} ${d === value ? 'btn-main' : ''}`}
        >
          {d.name}
        </button>
      ))}
    </div>
  );
}
