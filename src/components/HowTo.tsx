import { Link } from 'react-router-dom';
import { mainPart, PART_COLOURS } from '../lib/profile';
import { savedWhiskies } from '../lib/shelf';
import { ENOUGH, fame } from '../lib/taste';
import { distance, isPlaced, type Placed, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { Board } from './Cabinet';

/** The same colours as the real map: each bottle's main flavour. */
const colour = (w: Placed) => {
  const part = mainPart(w);
  return part ? PART_COLOURS[part] : '#8f918a';
};
const at = (w: Placed) => ({ x: 6 + w.rich * 1.88, y: 114 - w.smoky * 1.08 });

/** The real flavour map in small, with one bottle ringed and those that taste most like it picked out. */
function MapPicture({ all, star }: { all: Whisky[]; star: Placed }) {
  const placed = all.filter(isPlaced);
  const near = new Set(
    placed
      .filter((w) => w !== star)
      .sort((a, b) => distance(a, star) - distance(b, star))
      .slice(0, 8),
  );
  const s = at(star);
  return (
    <svg viewBox="0 0 200 120" className="block w-full rounded-lg bg-arch" aria-hidden="true">
      <path d="M100 0v120M0 60h200" stroke="var(--line)" strokeWidth=".5" />
      {placed.map((w) => (
        <circle key={w.key} cx={at(w).x} cy={at(w).y} r={near.has(w) ? 2.6 : 1.9} fill={colour(w)} opacity={near.has(w) ? 1 : 0.28} />
      ))}
      <circle cx={s.x} cy={s.y} r="11" fill="none" stroke="var(--color-gold)" strokeWidth="1.6" />
      <circle cx={s.x} cy={s.y} r="3.4" fill="var(--ink)" />
      <g className="fill-ink text-[6.5px] font-bold sm:text-[4.6px]" stroke="var(--arch)" strokeWidth="2.4" paintOrder="stroke" strokeLinejoin="round">
        <text x="5" y="9">Smoky and light</text>
        <text x="195" y="9" textAnchor="end">Smoky and rich</text>
        <text x="5" y="116">Gentle and light</text>
        <text x="195" y="116" textAnchor="end">Gentle and rich</text>
        <text x={Math.max(40, Math.min(160, s.x))} y={s.y > 34 ? s.y - 14 : s.y + 19} textAnchor="middle" className="text-[8px] sm:text-[6px]">
          {star.name}
        </text>
      </g>
    </svg>
  );
}

/** The three parts of the site worth knowing, each shown with the real thing and one button to start. */
export function HowTo() {
  const { all, byKey, shelf, quiz, rated } = useApp();
  const known = !!quiz || rated.length >= ENOUGH;
  const saved = savedWhiskies(shelf, byKey);
  const star = [
    ...saved.filter((w) => (shelf[w.key].stars ?? 0) >= 4).sort((a, b) => fame(b) - fame(a)),
    byKey.get('jameson'),
  ].find((w): w is Placed => !!w && isPlaced(w));
  // Their own bottles, with a few well-known ones beside them until there are enough to fill the shelf.
  const usual = ['bainscapemountain', 'talisker10', 'jameson', 'macallan12'].flatMap((k) => byKey.get(k) ?? []);
  const shown = [...new Set([...saved.slice(0, 5), ...(saved.length < 4 ? usual : [])])].slice(0, 5);
  const map = star && (
    <div className="flex flex-col rounded-lg bg-band p-4 sm:p-7 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <MapPicture all={all} star={star} />
      <h3 className="mt-5 text-3xl">The map shows what tastes alike</h3>
      <p className="mt-2 max-w-prose sm:text-lg">
        Every dot is a whisky. The closer two dots are, the more alike they taste. Find one you love, then try its
        neighbours.
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-4">
        <Link to={`/map?bottle=${star.key}`} className="btn btn-main">
          See what's near {star.name}
        </Link>
        <Link to="/map" className="link inline-flex min-h-11 items-center">
          Open the whole map
        </Link>
      </div>
    </div>
  );
  const list = (
    <div className="flex flex-col rounded-lg bg-tile p-4 sm:p-7 lg:col-start-1">
      <div className="-mx-1" aria-hidden="true">
        <div className="relative z-1 -mb-2 flex h-32 items-end justify-center gap-3 overflow-hidden sm:h-36 sm:gap-5">
          {shown.map((w) => (
            <Bottle key={w.key} whisky={w} className="h-full w-auto max-w-17 min-w-0 object-contain object-bottom" />
          ))}
        </div>
        <Board />
      </div>
      <h3 className="mt-6 text-3xl">My list remembers your whiskeys</h3>
      <p className="mt-2 max-w-prose sm:text-lg">
        {saved.length
          ? `You have saved ${saved.length} so far. Tap the heart or give stars on any bottle to add more.`
          : "Tap the heart on a bottle you want to try. Give stars to the ones you've had. They all go on your own shelf."}{' '}
        <strong>The more you rate, the better we know your taste.</strong>
      </p>
      <div className="mt-auto pt-4">
        <Link to={saved.length ? '/shelf' : '/rate'} className="btn btn-main">
          {saved.length ? 'Open my list' : 'Rate whiskeys you know'}
        </Link>
      </div>
    </div>
  );
  const quizCard = (
    <div className="rounded-lg bg-tint p-4 sm:p-7 lg:col-start-1">
      <h3 className="text-3xl">{known ? 'My taste picks bottles for you' : 'The quiz learns your taste'}</h3>
      <p className="mt-2 max-w-prose sm:text-lg">
        {known
          ? 'See which flavours you lean towards, and the whiskeys that suit you best.'
          : 'A few quick questions, from your favourite bottle to your favourite pudding, then whiskeys picked for you.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link to="/quiz" className="btn btn-main">
          {known ? 'See my taste' : 'Take the quiz'}
        </Link>
        {known && (
          <Link to="/quiz" state={{ redo: true }} className="link inline-flex min-h-11 items-center">
            {quiz ? 'Take the quiz again' : 'Take the quiz'}
          </Link>
        )}
      </div>
    </div>
  );
  return (
    <section className="wrap py-9 lg:py-12" aria-labelledby="how-to">
      <h2 id="how-to" tabIndex={-1} className="scroll-mt-20 outline-none text-4xl sm:text-5xl">
        How to use Potstill
      </h2>
      <div className={`mt-5 grid gap-4 lg:mt-7 lg:grid-cols-[1fr_1.25fr] ${saved.length ? 'lg:grid-rows-[1fr_auto]' : 'lg:grid-rows-[auto_1fr]'}`}>
        {/* The easiest first, and the map, which takes the most explaining, last. */}
        {saved.length > 0 && list}
        {quizCard}
        {!saved.length && list}
        {map}
      </div>
      <p className="mt-5 sm:text-lg">
        There is also a{' '}
        <Link to="/flavours" className="link">
          flavour wheel
        </Link>
        , and you can{' '}
        <Link to="/compare" className="link">
          compare bottles
        </Link>{' '}
        side by side.
      </p>
    </section>
  );
}
