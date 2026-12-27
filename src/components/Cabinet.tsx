import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { bottleShape } from '../lib/images';
import { rand, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { Bottle, SHAPES } from './Bottle';
import { StarRow } from './ui';

const room = (rail: HTMLElement) => parseFloat(getComputedStyle(rail).paddingRight);

/** Where the shelf has to scroll to for this bottle to stand at the right-hand end. */
const endOf = (rail: HTMLElement, bottle: HTMLElement) =>
  bottle.offsetLeft + bottle.offsetWidth - rail.clientWidth + room(rail);

/** How many places the shelf has ready on each side. More than one good swipe can cover. */
const AHEAD = 60;

/**
 * Someone's own bottles standing on a shelf that swipes sideways, all the same height. The one at the right-hand end is
 * the chosen one: it has a glow behind it, and its name, price and stars stand beside it. The rest wait on its left.
 *
 * The shelf never ends. Its places are numbered without limit, and place 13 on a shelf of 12 holds the first bottle
 * again. Only one round of places shows at a time, starting at the chosen one, so a bottle that passes the end joins
 * the back of the row and none is ever seen twice. When the shelf comes to rest, more places are laid out around it.
 */
export function Cabinet({ whiskies, name }: { whiskies: Whisky[]; name: string }) {
  const { shelf, listView, setListView } = useApp();
  const navigate = useNavigate();
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ moved: boolean } | null>(null);
  const count = whiskies.length;
  const bottleAt = (place: number) => ((place % count) + count) % count;
  const list = `${name} ${whiskies.map((w) => w.key).join()}`;
  /** `place` is the chosen one, and `middle` is the one the laid-out places are centred on. */
  const start = (key?: string) => {
    const place = Math.max(0, whiskies.findIndex((w) => w.key === key));
    return { list, place, middle: place, key: whiskies[place].key };
  };
  const [saved, setView] = useState(() => start(listView.bottle));
  // A new list keeps the same bottle chosen if it has it.
  const view = saved.list === list ? saved : start(saved.key);
  if (view !== saved) setView(view);
  const { place, middle } = view;
  const index = bottleAt(place);
  const chosen = whiskies[index];
  const item = shelf[chosen.key] ?? {};
  const ahead = count > 1 ? AHEAD : 0;
  const places = Array.from({ length: ahead * 2 + 1 }, (_, i) => middle - ahead + i);

  /** Only bottles in view or soon to be are drawn. The other places just keep their width. */
  const near = (at: number) => at >= place - 10 && at < place + Math.min(count, 26);

  const standing = (at: number) => rail.current?.querySelector<HTMLElement>(`[data-place="${at}"]`);
  /** Until when a glide we started may still be running. */
  const gliding = useRef(0);
  const goTo = (at: number) => {
    const bottle = standing(at);
    if (!bottle) return;
    gliding.current = Date.now() + 800;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.current!.scrollTo({ left: endOf(rail.current!, bottle), behavior: still ? 'instant' : 'smooth' });
  };
  // So that Back returns to this bottle.
  const remember = () => setListView((v) => ({ ...v, bottle: chosen.key }));

  // Before it is drawn, so laying out new places does not show.
  useLayoutEffect(() => {
    const bottle = standing(place);
    if (bottle) rail.current!.scrollTo({ left: endOf(rail.current!, bottle), behavior: 'instant' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, middle]);

  // The chosen bottle is the first one that has not yet passed a line near the right-hand end.
  useEffect(() => {
    const el = rail.current!;
    const bottles = [...el.querySelectorAll<HTMLElement>('[data-place]')];
    const waiting = new Set<Element>();
    const watch = new IntersectionObserver(
      (seen) => {
        for (const e of seen) waiting[e.isIntersecting ? 'add' : 'delete'](e.target);
        const now = bottles.find((b) => waiting.has(b));
        if (!now) return;
        const at = Number(now.dataset.place);
        setView((v) => (v.list !== list || v.place === at ? v : { ...v, place: at, key: whiskies[bottleAt(at)].key }));
      },
      { root: el, rootMargin: `0px -${Math.round(room(el)) + 26}px 0px 0px` },
    );
    for (const bottle of bottles) watch.observe(bottle);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, middle]);

  // Once it has come to rest away from the middle, lay out new places around it. Never under a finger or while it
  // still glides, because that would stop it short.
  const touching = useRef(false);
  useEffect(() => {
    if (Math.abs(place - middle) < AHEAD / 6) return;
    let last = NaN;
    const wait = setInterval(() => {
      const now = rail.current!.scrollLeft;
      const resting = now === last && Date.now() > gliding.current;
      if (resting && !touching.current && !drag.current) setView((v) => ({ ...v, middle: v.place }));
      last = now;
    }, 200);
    return () => clearInterval(wait);
  }, [place, middle]);

  // With a mouse, the shelf can be dragged. Fingers already swipe it. The whole page is followed, because the chosen
  // bottle stands at the edge of the shelf and a quick drag leaves it at once.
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
      const off = [...el.querySelectorAll<HTMLElement>('[data-place]')].map((b) => ({ b, far: Math.abs(endOf(el, b) - el.scrollLeft) }));
      goTo(Number(off.reduce((a, b) => (b.far < a.far ? b : a)).b.dataset.place));
      setTimeout(() => !drag.current && (el.style.scrollSnapType = ''), 600);
    };
    addEventListener('pointermove', move, { signal: done.signal });
    addEventListener('pointerup', letGo, { signal: done.signal });
    addEventListener('pointercancel', letGo, { signal: done.signal });
  };

  const arrow =
    'grid h-11 w-11 place-items-center rounded-full border border-line bg-arch transition-[opacity,border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.97]';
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
            goTo(place + step);
            standing(place + step)?.focus({ preventScroll: true });
          }}
          onPointerDown={(e) => e.pointerType === 'mouse' && e.button === 0 && take(e.clientX)}
          onDragStart={(e) => e.preventDefault()}
          onTouchStart={() => (touching.current = true)}
          onTouchEnd={() => (touching.current = false)}
          onTouchCancel={() => (touching.current = false)}
        >
          {places.map((at) => {
            const w = whiskies[bottleAt(at)];
            const on = at === place;
            const shown = at >= place && at < place + count;
            return (
              <button
                key={`${name} ${at}`}
                data-place={at}
                data-key={shown ? w.key : undefined}
                aria-label={on ? `Open ${w.name}` : w.name}
                aria-hidden={!shown}
                tabIndex={on ? 0 : -1}
                className={`group relative flex h-(--tall) flex-none snap-end cursor-[inherit] items-end justify-center rounded-md outline-offset-[-3px] transition-opacity duration-200 ease-out ${shown ? '' : 'pointer-events-none opacity-0'}`}
                style={{ width: widthOf(w) }}
                onClick={() => {
                  if (drag.current?.moved) return;
                  if (!on) return goTo(at);
                  remember();
                  navigate(`/whiskies/${w.key}`);
                }}
              >
                <span
                  className={`pointer-events-none absolute -inset-x-6.5 -top-6 bottom-0 -z-1 bg-[radial-gradient(closest-side,#dcbd80,transparent)] transition-opacity duration-300 ease-out ${on ? 'opacity-75' : 'opacity-0'}`}
                  aria-hidden="true"
                />
                <span
                  className={`relative flex h-full flex-none origin-bottom items-end transition-[scale] duration-200 ease-out ${on ? 'z-1 scale-108' : 'group-hover:scale-103'}`}
                >
                  {near(at) && <Standing whisky={w} delay={Math.min(Math.abs(at - middle), 8) * 35} />}
                </span>
              </button>
            );
          })}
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
          {count > 1 && (
            <div className="mt-1 flex items-center gap-3 text-sm text-mute md:mt-2.5">
              <button className={`${arrow} max-md:hidden`} aria-label="Next bottle, on the left" onClick={() => goTo(place + 1)}>
                <CaretLeft size="1.2em" weight="bold" aria-hidden />
              </button>
              <span className="tabular-nums">
                {index + 1} of {count}
              </span>
              <button
                className={`${arrow} max-md:hidden`}
                aria-label="Back to the bottle before"
                onClick={() => goTo(place - 1)}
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
const Standing = memo(({ whisky, delay }: { whisky: Whisky; delay: number }) => (
  <span className="set-down relative flex h-full items-end" style={{ animationDelay: `${delay}ms` }}>
    <span className="absolute inset-x-[-4%] -bottom-1 h-2 rounded-[50%] bg-[#3a2811]/55 blur-[3px]" aria-hidden="true" />
    <Bottle whisky={whisky} className="relative h-full w-auto max-w-none!" />
  </span>
));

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
