import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bottleShape } from '../lib/images';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle, SHAPES } from './Bottle';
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
  }, [keys, name]);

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
  }, [keys, name]);

  // With a mouse, the shelf can be dragged. Fingers already swipe it.
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null);
  const letGo = () => {
    const el = rail.current!;
    if (drag.current?.moved) {
      // Glide to the nearest bottle, then let the shelf catch bottles again.
      goTo(index);
      setTimeout(() => !drag.current && (el.style.scrollSnapType = ''), 600);
    }
    // The click that ends a drag comes after this, and should not open a bottle.
    const held = drag.current;
    setTimeout(() => drag.current === held && (drag.current = null));
  };

  const arrow =
    'grid h-11 w-11 place-items-center rounded-full border border-line bg-arch transition-[opacity,border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.97] disabled:opacity-40';
  const marks = [item.want && 'Want to try', item.have && 'I own it'].filter(Boolean).join(', ');

  return (
    <div className="-mx-4 mt-3 [--tall:9rem] sm:mx-0 sm:[--tall:11rem]" role="group" aria-label={`Your shelf: ${name}`}>
      <div className="flex items-end gap-3 pr-4 sm:pr-5 md:gap-8">
        <div
          ref={rail}
          className="relative isolate z-1 -mb-2.5 flex min-w-0 flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain pt-6 pb-2 [mask-image:linear-gradient(to_right,transparent,#000_1.5rem,#000_calc(100%-1.5rem),transparent)] before:w-1/2 before:flex-none after:w-1/2 after:flex-none [scrollbar-width:none] md:cursor-grab md:active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
          onKeyDown={(e) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const to = goTo(index + step);
            (rail.current!.children[to] as HTMLElement).focus({ preventScroll: true });
          }}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button === 0)
              drag.current = { x: e.clientX, from: e.currentTarget.scrollLeft, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons) return;
            if (!d.moved && Math.abs(e.clientX - d.x) < 5) return;
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            e.currentTarget.style.scrollSnapType = 'none';
            e.currentTarget.scrollLeft = d.from - (e.clientX - d.x);
          }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          onDragStart={(e) => e.preventDefault()}
        >
          {whiskies.map((w, i) => (
            <button
              key={`${name} ${w.key}`}
              data-key={w.key}
              aria-label={w === chosen ? `Open ${w.name}` : w.name}
              tabIndex={w === chosen ? 0 : -1}
              className="group relative flex h-(--tall) flex-none snap-center cursor-[inherit] items-end justify-center rounded-md outline-offset-[-3px]"
              style={{ width: `calc(var(--tall) * ${bottleShape(w)} + 0.5rem)` }}
              onClick={() => {
                if (drag.current?.moved) return;
                if (w !== chosen) return goTo(i);
                remember();
                navigate(`/whiskies/${w.key}`);
              }}
            >
              <span
                className={`pointer-events-none absolute -inset-x-9 -top-6 bottom-0 -z-1 bg-[radial-gradient(closest-side,#dcbd80,transparent)] transition-opacity duration-300 ease-out ${w === chosen ? 'opacity-75' : 'opacity-0'}`}
                aria-hidden="true"
              />
              <span
                className={`relative flex h-full flex-none origin-bottom items-end transition-[scale] duration-200 ease-out ${w === chosen ? 'z-1 scale-108' : 'group-hover:scale-103'}`}
              >
                <span
                  className="set-down relative flex h-full items-end"
                  style={{ animationDelay: `${Math.min(Math.abs(i - index), 8) * 35}ms` }}
                >
                  <span className="absolute inset-x-[-4%] -bottom-1 h-2 rounded-[50%] bg-[#3a2811]/55 blur-[3px]" aria-hidden="true" />
                  <Bottle whisky={w} className="relative h-full w-auto max-w-none!" />
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="w-[36%] max-w-64 flex-none pb-3 sm:w-60">
          <Link key={chosen.key} to={`/whiskies/${chosen.key}`} className="group fade-in block" aria-label={`View ${chosen.name}`} onClick={remember}>
            <span className="line-clamp-4 font-display leading-tight font-medium tracking-tight text-pretty text-xl group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4 sm:text-2xl">
              {chosen.name}
            </span>
            <span className="mt-1 block font-semibold">{chosen.price ? rand(chosen.price.rand) : 'No price yet'}</span>
            {!!item.stars && <StarRow stars={item.stars} className="mt-0.5" />}
            {marks && <span className="block text-sm text-mute">{marks}</span>}
          </Link>
          {whiskies.length > 1 && (
            <div className="mt-1 flex items-center gap-3 text-sm text-mute md:mt-2.5">
              <button className={`${arrow} max-md:hidden`} aria-label="Previous bottle" disabled={index === 0} onClick={() => goTo(index - 1)}>
                <CaretLeft size="1.2em" weight="bold" aria-hidden />
              </button>
              <span className="tabular-nums">
                {index + 1} of {whiskies.length}
              </span>
              <button
                className={`${arrow} max-md:hidden`}
                aria-label="Next bottle"
                disabled={index === whiskies.length - 1}
                onClick={() => goTo(index + 1)}
              >
                <CaretRight size="1.2em" weight="bold" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </div>
      <Board />
    </div>
  );
}

/** The wood: its top, where the bottles stand, and its front edge. */
const Board = () => (
  <div className="board" aria-hidden="true">
    <div className="h-3.5" />
    <div className="h-4" />
  </div>
);

/** What a list looks like before anything is in it: the same shelf, with room for bottles. */
export function EmptyShelf({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 mt-3 sm:mx-0">
      <div className="flex items-end gap-5 px-4 pt-6 sm:gap-10 sm:px-8">
        <div className="relative z-1 -mb-2 flex flex-none items-end gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <svg key={i} viewBox="0 0 60 160" className={`set-down h-28 w-auto sm:h-36 ${i ? 'max-sm:last:hidden' : ''}`} style={{ animationDelay: `${i * 35}ms` }}>
              <path d={SHAPES[i]} fill="var(--tile)" stroke="var(--line)" strokeWidth="1.5" strokeDasharray="4 3" />
            </svg>
          ))}
        </div>
        <div className="min-w-0 flex-1 pb-4">{children}</div>
      </div>
      <Board />
    </div>
  );
}
