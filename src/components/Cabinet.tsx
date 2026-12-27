import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bottleShape } from '../lib/images';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle, SHAPES } from './Bottle';
import { StarRow } from './ui';

const room = (rail: HTMLElement) => parseFloat(getComputedStyle(rail).paddingRight);

/** Where the shelf has to scroll to for this bottle to stand at the right-hand end. */
const endOf = (rail: HTMLElement, i: number) => {
  const bottle = rail.children[i] as HTMLElement;
  return bottle.offsetLeft + bottle.offsetWidth - rail.clientWidth + room(rail);
};

/**
 * Someone's own bottles standing on a shelf that swipes sideways, all the same height. The one at the right-hand end is
 * the chosen one: it has a glow behind it, and its name, price and stars stand beside it. The first bottle starts there,
 * the rest wait on its left, and those already passed join the far left again, so the shelf stays full.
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
    rail.current!.scrollTo({ left: endOf(rail.current!, to), behavior: still ? 'instant' : 'smooth' });
    return to;
  };
  // So that Back returns to this bottle.
  const remember = () => setListView((v) => ({ ...v, bottle: chosen.key }));

  // A new list keeps the same bottle chosen if it has it.
  useLayoutEffect(() => {
    rail.current!.scrollTo({ left: endOf(rail.current!, index), behavior: 'instant' });
    setKey(chosen.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, name]);

  // The chosen bottle is the first one that has not yet passed a line near the right-hand end.
  useEffect(() => {
    const el = rail.current!;
    const bottles = [...el.querySelectorAll<HTMLElement>('[data-key]')];
    const waiting = new Set<Element>();
    const watch = new IntersectionObserver(
      (seen) => {
        for (const e of seen) waiting[e.isIntersecting ? 'add' : 'delete'](e.target);
        const now = bottles.find((b) => waiting.has(b));
        if (now) setKey(now.dataset.key);
      },
      { root: el, rootMargin: `0px -${Math.round(room(el)) + 26}px 0px 0px` },
    );
    for (const bottle of bottles) watch.observe(bottle);
    return () => watch.disconnect();
  }, [keys, name]);

  // With a mouse, the shelf can be dragged. Fingers already swipe it. The whole page is followed, because the chosen
  // bottle stands at the edge of the shelf and a quick drag leaves it at once.
  const drag = useRef<{ moved: boolean } | null>(null);
  const take = (x: number) => {
    const el = rail.current!;
    const from = el.scrollLeft;
    const held = { moved: false };
    drag.current = held;
    const done = new AbortController();
    const move = (e: PointerEvent) => {
      if (!held.moved && Math.abs(e.clientX - x) < 5) return;
      held.moved = true;
      el.style.scrollSnapType = 'none';
      el.scrollLeft = from - (e.clientX - x);
    };
    const letGo = () => {
      done.abort();
      // The click that ends a drag comes after this, and should not open a bottle.
      setTimeout(() => drag.current === held && (drag.current = null));
      if (!held.moved || !el.isConnected) return;
      // Glide to the nearest bottle, then let the shelf catch bottles again.
      const off = whiskies.map((_, i) => Math.abs(endOf(el, i) - el.scrollLeft));
      goTo(off.indexOf(Math.min(...off)));
      setTimeout(() => !drag.current && (el.style.scrollSnapType = ''), 600);
    };
    addEventListener('pointermove', move, { signal: done.signal });
    addEventListener('pointerup', letGo, { signal: done.signal });
    addEventListener('pointercancel', letGo, { signal: done.signal });
  };

  const arrow =
    'grid h-11 w-11 place-items-center rounded-full border border-line bg-arch transition-[opacity,border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.97] disabled:opacity-40';
  const marks = [item.want && 'Want to try', item.have && 'I own it'].filter(Boolean).join(', ');

  return (
    <div className="-mx-4 mt-3 [--tall:9rem] sm:mx-0 sm:[--tall:11rem]" role="group" aria-label={`Your shelf: ${name}`}>
      <div className="flex items-end pr-4 sm:pr-5">
        <div
          ref={rail}
          className="relative isolate z-1 -mb-4 flex select-none min-w-0 flex-1 snap-x snap-mandatory flex-row-reverse overflow-x-auto scroll-pr-7 overscroll-x-contain pt-6 pr-7 pb-2 [mask-image:linear-gradient(to_right,transparent,#000_1.5rem)] [scrollbar-width:none] md:cursor-grab md:active:cursor-grabbing [&::-webkit-scrollbar]:hidden"
          onKeyDown={(e) => {
            const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const to = goTo(index + step);
            (rail.current!.children[to] as HTMLElement).focus({ preventScroll: true });
          }}
          onPointerDown={(e) => e.pointerType === 'mouse' && e.button === 0 && take(e.clientX)}
          onDragStart={(e) => e.preventDefault()}
        >
          {whiskies.map((w, i) => (
            <button
              key={`${name} ${w.key}`}
              data-key={w.key}
              aria-label={w === chosen ? `Open ${w.name}` : w.name}
              tabIndex={w === chosen ? 0 : -1}
              className={`group relative flex h-(--tall) flex-none snap-end cursor-[inherit] items-end justify-center rounded-md outline-offset-[-3px] transition-opacity duration-200 ease-out ${i < index ? 'pointer-events-none opacity-0' : ''}`}
              style={{ width: widthOf(w) }}
              onClick={() => {
                if (drag.current?.moved) return;
                if (w !== chosen) return goTo(i);
                remember();
                navigate(`/whiskies/${w.key}`);
              }}
            >
              <span
                className={`pointer-events-none absolute -inset-x-6.5 -top-6 bottom-0 -z-1 bg-[radial-gradient(closest-side,#dcbd80,transparent)] transition-opacity duration-300 ease-out ${w === chosen ? 'opacity-75' : 'opacity-0'}`}
                aria-hidden="true"
              />
              <span
                className={`relative flex h-full flex-none origin-bottom items-end transition-[scale] duration-200 ease-out ${w === chosen ? 'z-1 scale-108' : 'group-hover:scale-103'}`}
              >
                <Standing whisky={w} delay={Math.min(Math.abs(i - index), 8) * 35} />
              </span>
            </button>
          ))}
          {/* Bottles that have passed the end, standing at the far left again. */}
          <div className="flex w-full flex-none flex-row-reverse overflow-x-clip" aria-hidden="true">
            {whiskies.slice(0, Math.min(whiskies.length - 1, 24)).map((w, i) => (
              <span
                key={w.key}
                className={`flex h-(--tall) flex-none items-end justify-center transition-opacity duration-200 ease-out ${i < index ? '' : 'pointer-events-none opacity-0'}`}
                style={{ width: widthOf(w) }}
                onClick={() => !drag.current?.moved && goTo(i)}
              >
                <Standing whisky={w} />
              </span>
            ))}
          </div>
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
              <button className={`${arrow} max-md:hidden`} aria-label="Next bottle, on the left" disabled={index === whiskies.length - 1} onClick={() => goTo(index + 1)}>
                <CaretLeft size="1.2em" weight="bold" aria-hidden />
              </button>
              <span className="tabular-nums">
                {index + 1} of {whiskies.length}
              </span>
              <button
                className={`${arrow} max-md:hidden`}
                aria-label="Back to the bottle before"
                disabled={index === 0}
                onClick={() => goTo(index - 1)}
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

const widthOf = (w: Whisky) => `calc(var(--tall) * ${bottleShape(w)} + 0.5rem)`;

/** One bottle, with the shadow where it touches the wood. */
const Standing = ({ whisky, delay = 0 }: { whisky: Whisky; delay?: number }) => (
  <span className="set-down relative flex h-full items-end" style={{ animationDelay: `${delay}ms` }}>
    <span className="absolute inset-x-[-4%] -bottom-1 h-2 rounded-[50%] bg-[#3a2811]/55 blur-[3px]" aria-hidden="true" />
    <Bottle whisky={whisky} className="relative h-full w-auto max-w-none!" />
  </span>
);

/** The wood: its top, where the bottles stand, and its front edge. */
export const Board = () => (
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
