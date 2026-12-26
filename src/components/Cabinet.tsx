import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bottleShape } from '../lib/images';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { StarRow } from './ui';

/** Where the shelf has to scroll to for this bottle to stand in the middle. */
const middleOf = (rail: HTMLElement, i: number) => {
  const bottle = rail.children[i] as HTMLElement;
  return bottle.offsetLeft + bottle.offsetWidth / 2 - rail.clientWidth / 2;
};

/**
 * Someone's own bottles standing on a shelf that swipes sideways, all the same height. The one in the middle has a
 * glow behind it, and only that one shows its name, price and stars, beside the bottles.
 */
export function Cabinet({ whiskies, name }: { whiskies: Whisky[]; name: string }) {
  const { shelf, listView, setListView } = useApp();
  const navigate = useNavigate();
  const rail = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState(listView.bottle);
  const index = Math.max(0, whiskies.findIndex((w) => w.key === key));
  const chosen = whiskies[index];
  const item = shelf[chosen.key] ?? {};
  const keys = whiskies.map((w) => w.key).join();

  const goTo = (i: number) => {
    const to = Math.max(0, Math.min(whiskies.length - 1, i));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.current!.scrollTo({ left: middleOf(rail.current!, to), behavior: still ? 'instant' : 'smooth' });
    return to;
  };
  // So that Back returns to this bottle.
  const remember = () => setListView((v) => ({ ...v, bottle: chosen.key }));

  // A new list keeps the same bottle in the middle if it has it. Otherwise it starts with bottles on both sides.
  useLayoutEffect(() => {
    const el = rail.current!;
    let start = whiskies.findIndex((w) => w.key === key);
    if (start < 0) {
      const last = Math.floor((whiskies.length - 1) / 2);
      start = 0;
      while (start < last && middleOf(el, start) - middleOf(el, 0) < el.clientWidth / 2 - 48) start++;
    }
    el.scrollTo({ left: middleOf(el, start), behavior: 'instant' });
    setKey(whiskies[start].key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);

  // The bottle that crosses the middle line is the chosen one.
  useEffect(() => {
    const el = rail.current!;
    const watch = new IntersectionObserver(
      (seen) => {
        const now = seen.filter((e) => e.isIntersecting).at(-1);
        if (now) setKey((now.target as HTMLElement).dataset.key);
      },
      { root: el, rootMargin: '0px -50% 0px -50%' },
    );
    for (const bottle of el.children) watch.observe(bottle);
    return () => watch.disconnect();
  }, [keys]);

  const arrow =
    'grid h-11 w-11 flex-none place-items-center self-center rounded-full border border-line bg-arch transition-[opacity,scale] duration-150 ease-out hover:border-ink active:scale-[0.97] disabled:opacity-0 max-md:hidden';
  const marks = [item.want && 'Want to try', item.have && 'I own it'].filter(Boolean).join(', ');

  return (
    <div className="mt-4 [--tall:8.5rem] sm:[--tall:10.5rem]" role="group" aria-label={`Your shelf: ${name}`}>
      <div className="relative flex items-end gap-3">
        <button className={arrow} aria-label="Previous bottle" disabled={index === 0} onClick={() => goTo(index - 1)}>
          <CaretLeft size="1.2em" weight="bold" aria-hidden />
        </button>
        <div
          ref={rail}
          className="relative z-1 -mb-2.5 flex min-w-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain pt-5 pb-2 [mask-image:linear-gradient(to_right,transparent,#000_1.25rem,#000_calc(100%-1.25rem),transparent)] before:w-1/2 before:flex-none after:w-1/2 after:flex-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onKeyDown={(e) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const to = goTo(index + step);
            (rail.current!.children[to] as HTMLElement).focus({ preventScroll: true });
          }}
        >
          {whiskies.map((w, i) => (
            <button
              key={w.key}
              data-key={w.key}
              aria-label={w === chosen ? `Open ${w.name}` : w.name}
              tabIndex={w === chosen ? 0 : -1}
              className="relative flex h-(--tall) flex-none snap-center items-end justify-center outline-offset-[-3px]"
              style={{ width: `calc(var(--tall) * ${bottleShape(w)} + 0.5rem)` }}
              onClick={() => {
                if (w !== chosen) return goTo(i);
                remember();
                navigate(`/whiskies/${w.key}`);
              }}
            >
              <span
                className={`pointer-events-none absolute -inset-x-7 -top-4 bottom-0 -z-1 bg-[radial-gradient(closest-side,#d9b877,transparent)] transition-opacity duration-200 ease-out ${w === chosen ? 'opacity-70' : 'opacity-0'}`}
                aria-hidden="true"
              />
              <span
                className={`relative flex h-full flex-none origin-bottom items-end transition-[scale] duration-200 ease-out ${w === chosen ? 'z-1 scale-108' : ''}`}
              >
                <span className="absolute inset-x-[-4%] -bottom-1 h-2 rounded-[50%] bg-[#3a2811]/50 blur-[3px]" aria-hidden="true" />
                <Bottle whisky={w} className="relative h-full w-auto max-w-none!" />
              </span>
            </button>
          ))}
        </div>
        <button className={arrow} aria-label="Next bottle" disabled={index === whiskies.length - 1} onClick={() => goTo(index + 1)}>
          <CaretRight size="1.2em" weight="bold" aria-hidden />
        </button>
        <Link
          to={`/whiskies/${chosen.key}`}
          className="group w-[38%] max-w-60 flex-none pb-2.5 md:ml-3"
          aria-label={`View ${chosen.name}`}
          onClick={remember}
        >
          <span className="line-clamp-4 leading-snug font-semibold text-pretty underline decoration-line decoration-2 underline-offset-4 group-hover:decoration-accent sm:text-lg">
            {chosen.name}
          </span>
          <span className="mt-1 block font-semibold">{chosen.price ? rand(chosen.price.rand) : 'No price yet'}</span>
          {!!item.stars && <StarRow stars={item.stars} className="mt-0.5" />}
          {marks && <span className="block text-sm text-mute">{marks}</span>}
        </Link>
      </div>
      {/* The board: its top, where the bottles stand, and its front edge. */}
      <div className="overflow-hidden rounded-xs" aria-hidden="true">
        <div className="h-3.5 bg-linear-to-b from-[#a98657] to-[#c6a675]" />
        <div className="h-3 border-t border-[#dcc296] bg-linear-to-b from-[#94713f] to-[#7a5b31]" />
      </div>
    </div>
  );
}
