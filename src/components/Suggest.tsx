import { ArrowsClockwise, Compass, Fire, Heart, MapPin, OrangeSlice, Cookie, ThumbsUp } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { flavoursFor, MOODS, reasonFor, suggestions, type Mood } from '../lib/suggest';
import { spend } from '../lib/taste';
import { isPlaced, rand, region, type Placed } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { InfoButton } from './InfoButton';

const ICONS = { like: ThumbsUp, sweet: Cookie, fruity: OrangeSlice, smoky: Fire, different: Compass };
/** How each flavour reads in a sentence. */
const NAMES: Record<string, string> = {
  'fresh-fruit': 'fresh fruit',
  'dried-fruit': 'dried fruit',
  sweet: 'sweetness',
  smoky: 'smoke',
  coastal: 'sea air',
  floral: 'flowers',
  herbal: 'herbs',
  oily: 'an oily feel',
  wood: 'oak',
};
const SAVED = 'potstill_pick';
type Pick = { mood: Mood; key: string; why: string | null; seen: string[] };

function lastPick(): Pick | null {
  try {
    return JSON.parse(sessionStorage.getItem(SAVED) ?? 'null');
  } catch {
    return null;
  }
}

/** One tap on what you feel like, one whisky to try. `asked` goes up each time the banner's button is pressed. */
export function Suggest({ asked }: { asked: number }) {
  const { all, byKey, shelf, rated, anchors, matchFor, updateItem, canEdit, setJustSaved } = useApp();
  // Kept for this visit, so Back from a bottle returns to it.
  const [pick, setPick] = useState(lastPick);
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const taste = useMemo(
    () => ({ all, shelf, rated, anchors, matchFor, limit: spend(shelf, byKey) }),
    [all, shelf, rated, anchors, matchFor, byKey],
  );
  const knows = anchors.length > 0;
  const moods = knows ? [MOODS[0], MOODS[4], ...MOODS.slice(1, 4)] : MOODS.slice(1);

  const draw = (mood: Mood) => {
    const seen = pick?.mood === mood ? pick.seen : [];
    const pool = suggestions(mood, taste);
    let fresh = pool.filter((w) => !seen.includes(w.key));
    const again = !fresh.length;
    if (again) fresh = pool.filter((w) => w.key !== pick?.key);
    // The best few first, but not the same one for everybody.
    const w: Placed | undefined = fresh[Math.floor(Math.random() * Math.min(4, fresh.length))];
    if (!w) return;
    const next = { mood, key: w.key, why: reasonFor(w, mood, taste), seen: again ? [w.key] : [...seen, w.key] };
    setPick(next);
    try {
      sessionStorage.setItem(SAVED, JSON.stringify(next));
    } catch {
      // Private browsing: it still works, but Back starts afresh.
    }
  };

  const drawNow = useRef(draw);
  useEffect(() => {
    drawNow.current = draw;
  });
  useEffect(() => {
    if (!asked) return;
    if (knows) drawNow.current('like');
    title.current?.focus({ preventScroll: true });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    // Only a press on the button starts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);

  const whisky = pick && byKey.get(pick.key);
  const flavours = whisky ? flavoursFor(whisky, pick.mood).map((id) => NAMES[id] ?? id) : [];
  const wanted = whisky && !!shelf[whisky.key]?.want;

  return (
    <section ref={section} className="scroll-mt-14 bg-tint py-7 lg:py-10" aria-labelledby="suggest-title">
      <div className="wrap">
        <div className="flex items-center gap-1">
          <h2 ref={title} id="suggest-title" tabIndex={-1} className="text-4xl outline-none sm:text-5xl">
            What do you feel like?
          </h2>
          <InfoButton about="How we choose">
            {knows
              ? 'We go by the whiskeys you like and your quiz answers. The more you rate, the better this gets.'
              : 'Tap one and we suggest a whisky you can buy in South Africa. Rate a few bottles, or take the quiz, and we can suggest ones for your own taste.'}{' '}
            Suggestions cost up to {rand(Math.round(taste.limit / 50) * 50)}.
          </InfoButton>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap" role="group" aria-labelledby="suggest-title">
          {moods.map(({ id, label }, i) => {
            const Icon = ICONS[id];
            const on = pick?.mood === id;
            return (
              <button
                key={id}
                aria-pressed={on}
                onClick={() => draw(id)}
                className={`btn min-h-12 px-3 leading-tight sm:px-5 ${on ? 'btn-main' : ''} ${moods.length % 2 && !i ? 'max-sm:col-span-2' : ''}`}
              >
                <Icon size="1.4em" className="flex-none" aria-hidden />
                {label}
              </button>
            );
          })}
        </div>

        <div aria-live="polite" className="@container">
          {whisky && isPlaced(whisky) && (
            <div key={whisky.key} className="mt-5 grid grid-cols-1 items-center @[19em]:grid-cols-[7.5rem_minmax(0,1fr)] gap-x-5 gap-y-4 rounded-lg bg-page p-4 sm:@[19em]:grid-cols-[14rem_minmax(0,1fr)] sm:gap-x-10 sm:p-7">
              <Link
                to={`/whiskies/${whisky.key}`}
                tabIndex={-1}
                aria-hidden
                className="flex h-52 items-end justify-center self-stretch overflow-hidden rounded-lg bg-tile px-3 pt-5 pb-4 sm:row-span-2 sm:h-72"
              >
                <span className="set-down flex h-full items-end">
                  <Bottle whisky={whisky} className="h-full max-h-42 w-auto max-w-full object-contain object-bottom sm:max-h-62" />
                </span>
              </Link>
              <div className="min-w-0 sm:self-end">
                <h3 className="text-3xl wrap-anywhere sm:text-5xl">
                  <Link to={`/whiskies/${whisky.key}`} className="hover:underline hover:underline-offset-4">
                    {whisky.name}
                  </Link>
                </h3>
                <p className="mt-1.5 text-mute">{region(whisky)}</p>
                {pick.why && <p className="mt-2 font-semibold text-good sm:text-lg">{pick.why}</p>}
                {flavours.length > 0 && <p className="mt-2 sm:text-lg">Look out for {new Intl.ListFormat('en-GB').format(flavours)}.</p>}
                <p className="mt-2 text-xl font-semibold">{rand(whisky.price!.rand)}</p>
              </div>
              <div className="col-span-full flex flex-wrap gap-2.5 max-sm:*:flex-auto sm:col-span-1 sm:col-start-2 sm:self-start">
                <button className="btn btn-main px-3 sm:px-5" onClick={() => draw(pick.mood)}>
                  <ArrowsClockwise size="1.3em" aria-hidden />
                  Another one
                </button>
                <button
                  className={`btn px-3 sm:px-5 ${wanted ? 'btn-on' : ''}`}
                  aria-pressed={!!wanted}
                  disabled={!canEdit}
                  onClick={() => {
                    updateItem(whisky.key, { want: !wanted });
                    setJustSaved(wanted ? null : { key: whisky.key });
                  }}
                >
                  <Heart size="1.3em" weight={wanted ? 'fill' : 'regular'} aria-hidden />
                  Want to try
                </button>
                <Link to={`/map?bottle=${whisky.key}`} className="btn px-3 sm:px-5">
                  <MapPin size="1.3em" aria-hidden />
                  See what tastes like it
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
