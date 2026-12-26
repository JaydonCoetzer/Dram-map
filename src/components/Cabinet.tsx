import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';
import { StarRow } from './ui';

/**
 * Someone's own bottles standing on a shelf that swipes sideways. Whichever stands in the middle is a little larger,
 * and only that one shows its name, stars and price.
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

  /** The bottles stand close together, and the middle one moves its neighbours aside. Every bottle has the same width of shelf, so the place of each one is easy to work out. */
  const slot = () => (rail.current!.firstElementChild as HTMLElement).offsetWidth;
  const goTo = (i: number) => {
    const to = Math.max(0, Math.min(whiskies.length - 1, i));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.current!.scrollTo({ left: to * slot(), behavior: still ? 'instant' : 'smooth' });
    return to;
  };
  const open = () => {
    // So that Back returns to this bottle.
    setListView((v) => ({ ...v, bottle: chosen.key }));
    navigate(`/whiskies/${chosen.key}`);
  };

  // A new list keeps the same bottle in the middle if it has it. Otherwise it starts with bottles on both sides.
  useLayoutEffect(() => {
    const el = rail.current!;
    const same = whiskies.findIndex((w) => w.key === key);
    const start = same >= 0 ? same : Math.min(Math.floor((whiskies.length - 1) / 2), Math.floor(el.clientWidth / slot() / 2));
    el.scrollTo({ left: start * slot(), behavior: 'instant' });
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
    'absolute top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-arch transition-[opacity,scale] duration-150 ease-out hover:border-ink active:scale-[0.97] disabled:opacity-0 max-md:hidden';
  const marks = [item.want && 'Want to try', item.have && 'I own it'].filter(Boolean).join(', ');

  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-line bg-arch" role="group" aria-label={`Your shelf: ${name}`}>
      <div className="relative bg-linear-to-b from-tile to-[#f1f0e6]">
        {/* The board: its top, where the bottles stand, and its front edge. */}
        <div className="absolute inset-x-0 bottom-0 h-7" aria-hidden="true">
          <div className="h-4 bg-linear-to-b from-[#a98657] to-[#c6a675]" />
          <div className="h-3 border-t border-[#dcc296] bg-linear-to-b from-[#94713f] to-[#7a5b31]" />
        </div>
        <div
          ref={rail}
          className="relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-var(--slot)/2)] [--slot:3.125rem] sm:[--slot:3.625rem] pt-4 pb-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
              className={`group relative flex h-40 w-(--slot) flex-none snap-center items-end justify-center outline-offset-[-3px] sm:h-46 ${w === chosen ? 'z-1' : ''}`}
              onClick={() => (w === chosen ? open() : goTo(i))}
            >
              <span
                className={`relative flex h-full origin-bottom items-end transition-[scale,translate] duration-200 ease-out ${w === chosen ? '' : `scale-[0.74] ${i < index ? '-translate-x-3' : 'translate-x-3'}`}`}
              >
                <span
                  className="absolute inset-x-[-6%] -bottom-1 h-2.5 rounded-[50%] bg-[#3a2811]/55 blur-[3px]"
                  aria-hidden="true"
                />
                <Bottle whisky={w} className="relative h-full w-auto max-w-[calc(var(--slot)*1.36)]!" />
              </span>
            </button>
          ))}
        </div>
        <button className={`${arrow} left-3`} aria-label="Previous bottle" disabled={index === 0} onClick={() => goTo(index - 1)}>
          <CaretLeft size="1.2em" weight="bold" aria-hidden />
        </button>
        <button
          className={`${arrow} right-3`}
          aria-label="Next bottle"
          disabled={index === whiskies.length - 1}
          onClick={() => goTo(index + 1)}
        >
          <CaretRight size="1.2em" weight="bold" aria-hidden />
        </button>
      </div>
      {/* A steady height, so the page does not jump as bottles go by. */}
      <div className="grid min-h-21 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 md:grid-cols-[1fr_minmax(0,2fr)_1fr]">
        <div className="min-w-0 md:col-start-2 md:text-center">
          <p className="line-clamp-2 text-lg leading-snug font-semibold text-pretty">{chosen.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-mute md:justify-center">
            <span className={chosen.price ? 'font-semibold text-ink' : ''}>
              {chosen.price ? rand(chosen.price.rand) : 'No price yet'}
            </span>
            {!!item.stars && <StarRow stars={item.stars} />}
            {marks}
          </p>
        </div>
        <Link
          to={`/whiskies/${chosen.key}`}
          className="btn justify-self-end"
          aria-label={`View ${chosen.name}`}
          onClick={() => setListView((v) => ({ ...v, bottle: chosen.key }))}
        >
          View
        </Link>
      </div>
    </div>
  );
}
