import { ArrowsIn, ArrowsOut, Crosshair, Info, Minus, Plus, SlidersHorizontal, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { FilterDialog } from '../components/Filters';
import { MapIntro } from '../components/MapIntro';
import { MapSearch } from '../components/MapSearch';
import { Dropdown } from '../components/ui';
import { countFilters, fits, RATING_GROUPS, ratingGroup, type Shelf } from '../lib/filters';
import { matchesSearch, searchRank } from '../lib/search';
import { brandEmblem } from '../lib/images';
import {
  badge,
  isPlaced,
  matchPercent,
  PRICE_BANDS,
  priceBand,
  rand,
  region,
  REGIONS,
  smokeLevel,
  SMOKE_LEVELS,
  soldOut,
  type Placed,
  type Point,
  type Whisky,
} from '../lib/whisky';
import { mainPart, PART_COLOURS, PARTS, tasteWords } from '../lib/profile';
import { fame, moreLike, similarPrice } from '../lib/taste';
import { pullsOf, tasteIdeas, tasteMap } from '../lib/tasteMap';
import { saveSteps } from '../lib/steps';
import { useApp } from '../state/AppState';

type ColourBy = 'flavour' | 'region' | 'price' | 'smoke' | 'mine';
const named = (part: string) => part[0].toUpperCase() + part.slice(1);
const UNCLEAR = 'Mild or unknown';
const COLOURS: Record<
  ColourBy,
  { title: string; groups: readonly { name: string; colour: string }[]; get: (w: Whisky, s: Shelf) => string | null }
> = {
  flavour: {
    title: 'Colour by flavour',
    groups: [...PARTS.map((k) => ({ name: named(k), colour: PART_COLOURS[k] })), { name: UNCLEAR, colour: '#8f918a' }],
    get: (w) => named(mainPart(w) ?? UNCLEAR),
  },
  region: { title: 'Colour by region', groups: REGIONS.filter((r) => r.name !== 'Liqueurs and flavoured'), get: region },
  price: { title: 'Colour by price', groups: PRICE_BANDS, get: priceBand },
  smoke: { title: 'Colour by smoke level', groups: SMOKE_LEVELS, get: smokeLevel },
  mine: { title: 'Colour by my ratings', groups: RATING_GROUPS, get: ratingGroup },
};
const SHORT: Record<string, string> = {
  'Highlands and Lowlands': 'Highlands',
  'Islay and Islands': 'Islay, Islands',
  'Rest of the world': 'World',
  'Blends and other': 'Blends, other',
};

/** Emblems are fetched once and shared by every visit to the map. */
const emblemImages = new Map<string, HTMLImageElement>();
function emblemImage(w: Whisky, onLoad: () => void) {
  const url = brandEmblem(w);
  if (!url) return null;
  let img = emblemImages.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    emblemImages.set(url, img);
  }
  if (img.complete) return img.naturalWidth ? img : null;
  img.addEventListener('load', onLoad, { once: true });
  return null;
}

const PAD = 34;
/** From this width the panel sits beside the bottles instead of under them, and the zoom buttons beside the search. */
const WIDE = 700;
const MAX_ZOOM = 14;
type View = { z: number; x: number; y: number };
type Size = { w: number; h: number };

const toScreen = (p: Point, v: View, s: Size): [number, number] => [
  (PAD + (p.rich / 100) * (s.w - 2 * PAD)) * v.z + v.x,
  (PAD + (1 - p.smoky / 100) * (s.h - 2 * PAD)) * v.z + v.y,
];
// The edges may move inwards, so bottles there can clear the details panel.
const clamp = (v: View, s: Size): View => ({
  z: v.z,
  x: Math.min(s.w * 0.5, Math.max(s.w * (0.75 - v.z), v.x)),
  y: Math.min(s.h * 0.4, Math.max(s.h * (0.4 - v.z), v.y)),
});
const WHOLE: View = { z: 1, x: 0, y: 0 };
const zoomAt = (v: View, s: Size, factor: number, x = s.w / 2, y = s.h / 2): View => {
  const z = Math.min(MAX_ZOOM, v.z * factor);
  return z <= 1 ? WHOLE : clamp({ z, x: x - ((x - v.x) * z) / v.z, y: y - ((y - v.y) * z) / v.z }, s);
};
type Area = { left: number; top: number; right: number; bottom: number };
/** Zooms so that all these points fit in the free part of the map. */
const frame = (points: Point[], s: Size, free: Area, most: number, margin = 110): View => {
  const at = points.map((p) => toScreen(p, WHOLE, s));
  const xs = at.map((p) => p[0]);
  const ys = at.map((p) => p[1]);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const z = Math.min(
    most,
    Math.max(60, free.right - free.left - margin) / Math.max(1, right - left),
    Math.max(50, free.bottom - free.top - margin) / Math.max(1, bottom - top),
  );
  return clamp(
    {
      z: Math.max(0.5, z),
      x: (free.left + free.right) / 2 - ((left + right) / 2) * Math.max(0.5, z),
      y: (free.top + free.bottom) / 2 - ((top + bottom) / 2) * Math.max(0.5, z),
    },
    s,
  );
};
const NEIGHBOURS = 8;

const NONE: Placed[] = [];
/** Bottles that taste almost the same share a spot. Nudges them apart, so each neighbour can be seen and tapped. */
function spreadOut(list: Placed[], fixed: Placed | null, v: View, s: Size, r: number) {
  const at = list.map((w) => ({ w, p: toScreen(w, v, s) }));
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++) {
        const [a, b] = [at[i], at[j]];
        const gap = r * (a.w === fixed ? 3.2 : 2.5);
        let [dx, dy] = [b.p[0] - a.p[0], b.p[1] - a.p[1]];
        let d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        moved = true;
        // On exactly the same spot, each one leaves in its own direction.
        if (d < 0.5) [dx, dy, d] = [Math.cos(j * 2.4), Math.sin(j * 2.4), 1];
        const push = (gap - Math.min(d, gap)) / d;
        const share = a.w === fixed ? 1 : 0.5;
        b.p = [b.p[0] + dx * push * share, b.p[1] + dy * push * share];
        if (share < 1) a.p = [a.p[0] - dx * push * share, a.p[1] - dy * push * share];
      }
    if (!moved) break;
  }
  return new Map(at.map(({ w, p }) => [w.key, p]));
}
type Spot = { w: Placed; x: number; y: number; all: Placed[] };

export function MapPage() {
  // Ticks the map off the list of what to try next.
  useEffect(() => {
    saveSteps({ map: true });
  }, []);
  const { all, byKey, shelf, quiz, matchFor, filters, startSearch, liked, disliked } = useApp();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  // Kept in the address, so the phone's Back button leaves full screen instead of the map.
  const full = params.has('full');
  // The chosen bottle is in the address too, so coming back from its page finds the map as it was.
  const asked = byKey.get(params.get('bottle') ?? '');
  const focus = asked && isPlaced(asked) ? asked : null;
  const [find, setFind] = useState(focus?.name ?? '');
  const taste = !focus && params.has('taste');
  const [by, setBy] = useState<ColourBy>('flavour');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  const [near, setNear] = useState<Placed[]>([]);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [view, setView] = useState<View>(WHOLE);
  const [fontsReady, setFontsReady] = useState(false);
  const [emblemsLoaded, setEmblemsLoaded] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const { groups, get } = COLOURS[by];
  const points = useMemo(
    () =>
      all
        .filter(isPlaced)
        .filter((w) => fits(w, filters, shelf) && !hidden.has(get(w, shelf) ?? ''))
        // Badges drawn first keep their place, so favourites and then well-known bottles stand for their spot.
        .sort((a, b) => +liked(b) - +liked(a) || fame(b) - fame(a)),
    [all, filters, hidden, get, shelf, liked],
  );
  /** Search looks through every bottle, whatever the filters say. Names come before flavours and regions. */
  const matches = useMemo(() => {
    const q = find.trim().toLowerCase();
    if (q.length < 2) return [];
    return all
      .filter((w) => matchesSearch(w, q))
      .sort((a, b) => searchRank(a, q) - searchRank(b, q) || +isPlaced(b) - +isPlaced(a) || fame(b) - fame(a));
  }, [all, find]);
  /** The shape of the visitor's taste. Worked out again after every rating. */
  const mine = useMemo(() => tasteMap(pullsOf(shelf, byKey, quiz)), [shelf, byKey, quiz]);
  const zones = taste ? mine : null;
  /** What the map is looking around: one bottle, or the strongest part of the visitor's own taste. */
  const middle = useMemo<Point | null>(() => {
    return focus ?? zones?.areas[0]?.peak ?? null;
  }, [focus, zones]);
  const neighbours = useMemo(
    () =>
      zones
        ? tasteIdeas(
            zones,
            points.filter((w) => !shelf[w.key]?.stars && !quiz?.answers?.loves?.includes(w.key) && !soldOut(w)),
            (w) => (matchFor(w) ?? 0) + zones.at(w),
            NEIGHBOURS,
          )
        : focus
          ? moreLike(focus, points.filter((w) => !disliked(w)), NEIGHBOURS)
          : NONE,
    [zones, points, focus, disliked, shelf, quiz, matchFor],
  );
  const alikePrice = !!focus?.price && neighbours.length > 0 && neighbours.every((w) => w.price && w.price.rand <= similarPrice(focus));
  const hits = useMemo(() => (middle ? NONE : matches.filter(isPlaced)), [middle, matches]);
  /** These stand out, and the rest of the map fades behind them. */
  const lit = useMemo(
    () =>
      zones
        ? [...neighbours, ...points.filter((w) => liked(w) && !neighbours.includes(w))]
        : middle
          ? [...(focus ? [focus] : []), ...neighbours]
          : hits,
    [zones, points, liked, middle, focus, neighbours, hits],
  );
  const drawn = useMemo<Placed[]>(() => {
    const keys = new Set(lit.map((w) => w.key));
    return [...lit, ...points.filter((w) => !keys.has(w.key))];
  }, [points, lit]);

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(box.current!);
    void document.fonts.ready.then(() => setFontsReady(true));
    return () => watch.disconnect();
  }, []);

  const enterFull = () => {
    setParams((p) => (p.set('full', '1'), p), { state: { entered: true } });
    // Also hides the browser's own bars where that is allowed. iPhones do not, and the map still fills the page.
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const leaveFull = () => {
    if (state?.entered) navigate(-1);
    else setParams((p) => (p.delete('full'), p), { replace: true });
  };
  useEffect(() => {
    if (!full) return;
    // Coming back from a bottle's page, the browser may still be closing its own full screen. That is not a wish to leave.
    let native = false;
    const onChange = () => {
      if (document.fullscreenElement) native = true;
      else if (native) leaveFull();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.fullscreenElement && leaveFull();
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [full]);

  /* ---------- moving the view ---------- */
  const panel = useRef<HTMLElement>(null);
  const moving = useRef(0);
  /** Where the map was last sent. Forgotten once the visitor moves it, and worked out again if the size changes. */
  const goal = useRef<((s: Size) => View) | null>(null);
  const stop = () => cancelAnimationFrame(moving.current);
  const letGo = () => {
    stop();
    goal.current = null;
  };
  useEffect(() => stop, []);
  /** Glides there, so it is clear which way the map moved. */
  const glide = useCallback((to: View) => {
    stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setView(to);
    let from: View | null = null;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 380);
      const k = 1 - (1 - t) ** 4;
      setView((v) => {
        from ??= v;
        return {
          z: from.z + (to.z - from.z) * k,
          x: from.x + (to.x - from.x) * k,
          y: from.y + (to.y - from.y) * k,
        };
      });
      if (t < 1) moving.current = requestAnimationFrame(step);
    };
    moving.current = requestAnimationFrame(step);
  }, []);

  const wide = size.w >= WIDE;
  /** The part of the map that the panel leaves free. */
  const freeArea = (s: Size): Area => {
    const p = panel.current;
    const beside = s.w >= WIDE;
    return {
      left: beside && p ? p.offsetLeft + p.offsetWidth : 0,
      top: 0,
      right: s.w,
      bottom: !beside && p ? p.offsetTop : s.h,
    };
  };

  const lastSize = useRef<Size | null>(null);
  const lastGroup = useRef<Placed[]>(NONE);
  useLayoutEffect(() => {
    if (!size.w || !size.h) return;
    const was = lastSize.current;
    const resized = was !== size;
    lastSize.current = size;
    // A new bottle, or new filters around the same one.
    const isNew = lastGroup.current !== lit;
    lastGroup.current = lit;
    if (middle && isNew) goal.current = (s) =>
        zones
          ? frame([...zones.areas.flatMap((a) => a.outline), ...neighbours], s, freeArea(s), 4, 44)
          : frame([middle, ...neighbours], s, freeArea(s), 7);
    if (goal.current && (isNew || resized)) {
      const to = goal.current(size);
      if (was && !resized) glide(to);
      else {
        stop();
        setView(to);
      }
    } else if (was && resized) {
      // Keep the same part of the map in view when its size changes.
      setView((v) => clamp({ z: v.z, x: (v.x * size.w) / was.w, y: (v.y * size.h) / was.h }, size));
    }
  }, [size, middle, zones, neighbours, lit, glide]);

  // Leaving full screen goes back a step in the browser, where an older bottle may be waiting. Keep the current one.
  const inFull = useRef<{ bottle: string | null; taste: boolean } | null>(null);
  const bottle = params.get('bottle');
  useLayoutEffect(() => {
    if (full) {
      inFull.current = { bottle, taste };
      return;
    }
    const last = inFull.current;
    inFull.current = null;
    if (!last || (last.bottle === bottle && last.taste === taste)) return;
    setParams(
      (p) => {
        if (last.bottle) p.set('bottle', last.bottle);
        else p.delete('bottle');
        if (last.taste) p.set('taste', '1');
        else p.delete('taste');
        return p;
      },
      { replace: true, preventScrollReset: true },
    );
  }, [full, bottle, taste, setParams]);

  /** Looks around one bottle, the visitor's own taste, or nothing. */
  const choose = (w: Whisky | null, own = false) => {
    setNear([]);
    if (w) setFind(w.name);
    setParams(
      (p) => {
        if (w) p.set('bottle', w.key);
        else p.delete('bottle');
        if (own) p.set('taste', '1');
        else p.delete('taste');
        return p;
      },
      { replace: true, state, preventScrollReset: true },
    );
  };
  // Screen readers and Tab carry on from the panel, whose contents have just changed.
  const heading = useRef<HTMLHeadingElement>(null);
  const firstFocus = useRef(focus);
  useEffect(() => {
    if (focus && focus !== firstFocus.current) heading.current?.focus({ preventScroll: true });
    firstFocus.current = null;
  }, [focus]);
  const showMatches = () => {
    choose(null);
    const found = matches.filter(isPlaced);
    if (!found.length) return;
    goal.current = (s) =>
      frame(
        found,
        s,
        { left: 0, top: 0, right: s.w, bottom: s.h },
        5,
      );
    glide(goal.current(size));
  };
  const showEverything = () => {
    choose(null);
    setFind('');
    goal.current = () => WHOLE;
    glide(goal.current(size));
  };
  /** The buttons zoom in on the chosen bottle when there is one. */
  const zoomBy = (factor: number) => {
    letGo();
    setView((v) => {
      const [x, y] = middle ? toScreen(middle, v, size) : [size.w / 2, size.h / 2];
      const seen = x > 0 && y > 0 && x < size.w && y < size.h;
      return seen ? zoomAt(v, size, factor, x, y) : zoomAt(v, size, factor);
    });
  };

  /* ---------- drawing ---------- */
  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext('2d');
    if (!g || !size.w) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size.w * dpr;
    cv.height = size.h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--ink').trim();
    const mute = css.getPropertyValue('--mute').trim();
    const page = css.getPropertyValue('--page').trim();
    const rem = parseFloat(css.fontSize);
    const sans = '"DM Sans Variable", sans-serif';

    const [mx, my] = toScreen({ rich: 50, smoky: 50 }, view, size);
    g.strokeStyle = css.getPropertyValue('--line').trim();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(mx, 0);
    g.lineTo(mx, size.h);
    g.moveTo(0, my);
    g.lineTo(size.w, my);
    g.stroke();

    const trace = (loops: Point[][]) => {
      g.beginPath();
      for (const loop of loops) {
        loop.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...toScreen(p, view, size)));
        g.closePath();
      }
    };
    // The visitor's taste is always outlined. Opening it shades the areas as well.
    if (mine) {
      trace(mine.outlines);
      g.fillStyle = zones ? '#44524733' : '#6b8a5a24';
      g.fill('evenodd');
      g.lineWidth = 2.5;
      g.lineJoin = 'round';
      g.strokeStyle = '#445247';
      g.stroke();
      // Darker where several favourites meet.
      if (zones) {
        trace(zones.cores);
        g.fillStyle = '#4452472e';
        g.fill('evenodd');
      }
    }

    let current = true;
    const redraw = () => current && setEmblemsLoaded((n) => n + 1);
    // Emblems grow as you zoom in, so there is more to see.
    const R = rem * Math.min(zones && !wide ? 0.7 : middle && !wide ? 1.15 : 1.6, 1 + view.z * 0.12);
    g.imageSmoothingQuality = 'high';
    const placed: Spot[] = [];
    // On a phone the whole map is small, so groups there are bigger and stand clear of each other.
    const apart = !wide && !lit.length && view.z < 2 ? 2.4 : 1.95;
    const counts: { x: number; y: number; more: number; fade: number }[] = [];
    const spread = middle ? spreadOut(lit, focus, view, size, R) : null;
    for (const w of drawn) {
      const [x, y] = spread?.get(w.key) ?? toScreen(w, view, size);
      if (x < -R || y < -R || x > size.w + R || y > size.h + R) continue;
      const own = spread?.has(w.key);
      const over = !own && placed.find((p) => Math.hypot(p.x - x, p.y - y) < R * apart);
      if (over) {
        // Around a chosen bottle, tapping a neighbour always means that neighbour.
        if (!spread?.has(over.w.key)) over.all.push(w);
      }
      else placed.push({ w, x, y, all: [w] });
    }
    spots.current = placed;

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const nearKeys = new Set(near.map((w) => w.key));
    const litKeys = new Set(lit.map((w) => w.key));
    for (const { w, x, y, all: here } of [...placed].reverse()) {
      const more = here.length - 1;
      const chosen = w === focus;
      g.globalAlpha = lit.length && !litKeys.has(w.key) ? 0.28 : 1;
      const name = get(w, shelf);
      const colour = (groups.find((c) => c.name === name) ?? groups[groups.length - 1]).colour;
      const on = nearKeys.has(w.key);
      const r = chosen ? R * 1.45 : on ? R + 4 : R;
      if (chosen) {
        g.beginPath();
        g.arc(x, y, r + rem * 0.5, 0, 7);
        g.fillStyle = '#b79862';
        g.fill();
      }
      const text = badge(w);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = on ? '#e2e5d5' : '#fffdfa';
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = colour;
      g.setLineDash(w.estimated ? [4, 3] : []);
      g.stroke();
      g.setLineDash([]);
      if (liked(w)) {
        g.beginPath();
        g.arc(x, y, r + 3.5, 0, 7);
        g.lineWidth = 2;
        g.strokeStyle = ink;
        g.stroke();
      }
      const emblem = emblemImage(w, redraw);
      if (emblem) {
        g.save();
        g.beginPath();
        g.arc(x, y, r - 2.5, 0, 7);
        g.clip();
        g.drawImage(emblem, x - r + 2, y - r + 2, 2 * r - 4, 2 * r - 4);
        g.restore();
      } else {
        g.fillStyle = '#232522';
        g.font = `700 ${r * (text.length > 2 ? 0.7 : 0.9)}px ${sans}`;
        g.fillText(text, x, y + 1);
      }
      if (more) counts.push({ x: x + r * 0.8, y: y - r * 0.8, more, fade: g.globalAlpha });
    }
    // Counts go on last, so no badge covers them.
    g.font = `700 ${rem * 0.7}px ${sans}`;
    for (const { x, y, more, fade } of counts) {
      const text = `+${more}`;
      const [w, h] = [Math.max(rem, g.measureText(text).width + rem * 0.5), rem];
      g.globalAlpha = fade;
      g.beginPath();
      g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
      g.fillStyle = '#232522';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#fffdfa';
      g.stroke();
      g.fillStyle = '#fffdfa';
      g.fillText(text, x, y + 0.5);
    }
    g.globalAlpha = 1;

    // Full names once zoomed in, skipping any that would run into another.
    const outlined = (text: string, x: number, y: number, colour: string, width: number) => {
      g.lineJoin = 'round';
      g.lineWidth = width;
      g.strokeStyle = page;
      g.strokeText(text, x, y);
      g.fillStyle = colour;
      g.fillText(text, x, y);
    };
    // Bottles that stand out are always named, unless there are too many to read.
    const nameLit = lit.length <= 24;
    // Names stay clear of the panel too.
    const from = wide && panel.current ? panel.current.offsetLeft + panel.current.offsetWidth : 0;
    const floor = !wide && panel.current ? panel.current.offsetTop : size.h;
    // The corner names stay put at every zoom. Zoomed in, arrows show that they lie that way.
    const zoomed = view.z > 1.5 || lit.length > 0;
    const free = size.w - from;
    const labelSize = Math.min(rem * 0.85, free * (zoomed ? 0.045 : 0.05));
    g.font = `700 ${labelSize}px ${sans}`;
    const corners = (
      [
        ['Smoky and light', '↖', -1, rem],
        ['Smoky and rich', '↗', 1, rem],
        ['Gentle and light', '↙', -1, floor - rem],
        ['Gentle and rich', '↘', 1, floor - rem],
      ] as const
    ).map(([name, arrow, side, y]) => {
      const text = !zoomed ? name : side < 0 ? `${arrow} ${name}` : `${name} ${arrow}`;
      const w = g.measureText(text).width + rem * 0.7;
      return { text, w, y, x: side < 0 ? from + 4 + w / 2 : size.w - 4 - w / 2 };
    });
    // Drawn again over the badges, so a crowd never hides it.
    if (mine && !zones) {
      trace(mine.outlines);
      g.strokeStyle = page;
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#445247';
      g.lineWidth = 2.5;
      g.stroke();
    }
    // Its name sits on the upper edge that is on the screen, off the corner names and, if possible, off the badges.
    g.font = `700 ${rem * 0.8}px ${sans}`;
    const tagWide = g.measureText('My taste').width / 2 + rem * 0.45;
    const edge =
      mine && !zones
        ? mine.areas[0].outline
            .map((p) => toScreen(p, view, size))
            .sort((a, b) => a[1] - b[1])
            .filter(
              ([x, y]) =>
                x - tagWide > from + 4 && x + tagWide < size.w - 4 && y > rem && y < floor - rem &&
                !corners.some((c) => Math.abs(c.x - x) < c.w / 2 + tagWide && Math.abs(c.y - y) < rem * 1.5),
            )
        : [];
    const tag =
      edge.find(([x, y]) => !placed.some((p) => Math.abs(p.x - x) < tagWide + R && Math.abs(p.y - y) < rem * 0.65 + R)) ?? edge[0];
    if (view.z >= 1.2 || lit.length) {
      const boxes: number[][] = [];
      if (tag) boxes.push([tag[0] - tagWide, tag[1] - rem * 0.65, tag[0] + tagWide, tag[1] + rem * 0.65]);
      const star = focus && placed.find((p) => p.w === focus);
      const starSize = R * 1.45 + rem * 0.5;
      for (const e of corners) boxes.push([e.x - e.w / 2, e.y - rem * 0.8, e.x + e.w / 2, e.y + rem * 0.8]);
      if (star) boxes.push([star.x - starSize, star.y - starSize, star.x + starSize, star.y + starSize - 4]);
      // Names stay off the other badges, except the faded ones.
      if (!lit.length || nameLit)
        for (const p of placed)
          if (p !== star && (!lit.length || litKeys.has(p.w.key))) boxes.push([p.x - R + 3, p.y - R + 3, p.x + R - 3, p.y + R - 3]);
      for (const { w, x, y } of placed) {
        if (lit.length ? !(nameLit && litKeys.has(w.key)) : view.z < 1.2) continue;
        const chosen = w === focus;
        g.font = `${chosen ? 700 : 600} ${rem * (chosen ? 0.95 : 0.8)}px ${sans}`;
        const half = g.measureText(w.name).width / 2;
        const off = (chosen ? starSize : R) + rem * 0.72;
        // Below the badge if it fits, else above or beside it.
        const spots: [number, number][] = [
          [x, y + off],
          [x, y - off],
          [x + (chosen ? starSize : R) + half + 5, y],
          [x - (chosen ? starSize : R) - half - 5, y],
        ];
        const boxAt = (sx: number, sy: number) => {
          const tx = Math.max(from + half + 6, Math.min(size.w - half - 6, sx));
          return [tx - half, sy - rem * 0.5, tx + half, sy + rem * 0.5];
        };
        const taken = (b: number[]) =>
          b[1] < 0 || b[3] > floor || x < from || boxes.some((a) => b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1]);
        // The chosen bottle is always named, even where there is no free place for it.
        const spot = spots.find(([sx, sy]) => !taken(boxAt(sx, sy))) ?? (chosen ? spots[0] : null);
        if (!spot) continue;
        const b = boxAt(...spot);
        boxes.push(b);
        outlined(w.name, (b[0] + b[2]) / 2, spot[1], ink, 4);
      }
    }

    if (tag) {
      g.font = `700 ${rem * 0.8}px ${sans}`;
      g.beginPath();
      g.roundRect(tag[0] - tagWide, tag[1] - rem * 0.65, tagWide * 2, rem * 1.3, rem * 0.65);
      g.fillStyle = '#445247';
      g.fill();
      g.fillStyle = page;
      g.fillText('My taste', tag[0], tag[1] + 0.5);
    }

    g.font = `700 ${labelSize}px ${sans}`;
    for (const e of corners) {
      g.beginPath();
      g.roundRect(e.x - e.w / 2, e.y - rem * 0.7, e.w, rem * 1.4, rem * 0.7);
      g.fillStyle = page;
      g.globalAlpha = 0.9;
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = mute;
      g.fillText(e.text, e.x, e.y + 0.5);
    }
    return () => {
      current = false;
    };
  }, [emblemsLoaded, drawn, lit, middle, mine, zones, neighbours, focus, near, view, size, wide, by, groups, get, shelf, liked, fontsReady]);

  /* ---------- fingers, mouse and wheel ---------- */
  const spots = useRef<Spot[]>([]);
  const pointers = useRef(new Map<number, [number, number]>());
  const moved = useRef(0);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = canvas.current!.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const onMove = (e: React.PointerEvent) => {
    const map = pointers.current;
    const from = map.get(e.pointerId);
    if (!from) return;
    const to = at(e);
    map.set(e.pointerId, to);
    const other = [...map].find(([id]) => id !== e.pointerId)?.[1];
    if (map.size === 2 && other) {
      moved.current = 99;
      const a = Math.hypot(from[0] - other[0], from[1] - other[1]);
      const b = Math.hypot(to[0] - other[0], to[1] - other[1]);
      if (a) setView((v) => zoomAt(v, size, b / a, (to[0] + other[0]) / 2, (to[1] + other[1]) / 2));
    } else {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      moved.current += Math.hypot(dx, dy);
      setView((v) => clamp({ z: v.z, x: v.x + dx, y: v.y + dy }, size));
    }
  };
  /** Zooms into a crowded spot until its bottles come apart. False when zooming would not help. */
  const openUp = (group: Placed[]) => {
    if (group.length < 6 || middle) return false;
    const to = frame(group, size, { ...freeArea(size), left: 0 }, Math.min(MAX_ZOOM, view.z * 4));
    if (to.z < view.z * 1.4) return false;
    setNear([]);
    letGo();
    glide(to);
    return true;
  };
  const onUp = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (moved.current >= 8 || pointers.current.size) return;
    const [x, y] = at(e);
    const reach = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.9;
    const [hit] = spots.current
      .map((p) => ({ all: p.all, d: Math.hypot(p.x - x, p.y - y) }))
      .filter((p) => p.d < reach)
      .sort((a, b) => a.d - b.d);
    if (!hit) setNear([]);
    else if (hit.all.length === 1) choose(hit.all[0]);
    else if (!openUp(hit.all)) setNear(hit.all);
  };
  // React adds wheel listeners as passive, which cannot stop the page from scrolling.
  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      letGo();
      const [x, y] = at(e);
      setView((v) => zoomAt(v, size, e.deltaY < 0 ? 1.2 : 1 / 1.2, x, y));
    },
    [size],
  );
  useEffect(() => {
    const cv = canvas.current!;
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
  }, [onWheel]);

  const showTaste = () => {
    if (!mine) return navigate('/quiz');
    choose(null, true);
    setFind('');
  };
  const active = countFilters(filters);
  const zoomButton = 'grid h-full min-w-10 place-items-center rounded-pill px-2 text-[0.9375rem] font-semibold hover:bg-band';
  // Kept off the map itself, so no bottle or label ever sits under it.
  const mapControls = (
    <div role="group" aria-label="Map size" className="flex h-11 flex-none items-stretch rounded-pill border border-line bg-arch">
      <button className={zoomButton} aria-label="Zoom out" onClick={() => zoomBy(1 / 1.6)}>
        <Minus size="1.1em" weight="bold" aria-hidden />
      </button>
      <button className={zoomButton} aria-label="Zoom in" onClick={() => zoomBy(1.6)}>
        <Plus size="1.1em" weight="bold" aria-hidden />
      </button>
      <button className={`${zoomButton} px-3.5`} aria-label="Show the whole map" onClick={showEverything}>
        All
      </button>
      <button
        className={`${zoomButton} grid-flow-col gap-1.5 px-3.5 whitespace-nowrap`}
        aria-label={full ? 'Exit full screen' : 'Full screen'}
        onClick={full ? leaveFull : enterFull}
      >
        {full ? <ArrowsIn size="1.3em" aria-hidden /> : <ArrowsOut size="1.3em" aria-hidden />}
        <span className="max-[359px]:hidden">{full ? 'Exit' : 'Full'}</span>
        <span className="-ml-0.5 max-sm:hidden">{full ? 'full screen' : 'screen'}</span>
      </button>
    </div>
  );
  // Right under the map. With little height to spare, or on a big screen that is all map, they go beside the search.
  const below = !wide || (!full && !matchMedia('(max-height: 480px)').matches);

  const chip = 'flex min-h-11 flex-none items-center gap-2 rounded-pill border bg-arch px-3.5 text-[0.9375rem] font-semibold whitespace-nowrap';
  const several = near.length > 0;

  return (
    <div
      className={
        full
          ? 'flex min-h-0 flex-1 flex-col gap-2 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]'
          : 'wrap flex min-h-0 flex-1 flex-col gap-2 py-2.5'
      }
    >
      <title>Flavour map | Potstill</title>
      <h1 className="sr-only">Flavour map</h1>
      <div className={`flex flex-none gap-2 ${full ? 'px-2' : ''}`}>
        <MapSearch
          value={find}
          matches={matches}
          onPick={choose}
          onShowAll={showMatches}
          onChange={(q) => {
            setFind(q);
            setNear([]);
            if (!q && middle) choose(null);
          }}
        />
        {!below && mapControls}
      </div>

      <div
        className={`flex flex-none gap-2 overflow-x-auto pb-1 ${full ? 'px-2' : '-mx-4 px-4'}`}
        role="group"
        aria-label="Map choices"
      >
        <button className={`${chip} border-line hover:border-ink`} onClick={() => setOpen(true)}>
          <SlidersHorizontal size="1.3em" aria-hidden />
          Filters{active ? ` (${active})` : ''}
        </button>
        <button
          className={`${chip} hover:border-ink ${zones ? 'border-tint bg-tint' : 'border-line'}`}
          onClick={showTaste}
        >
          <Crosshair size="1.3em" aria-hidden />
          Ideas for me
        </button>
        <Dropdown
          label="Colour the badges by"
          className="flex-none px-3.5"
          value={by}
          options={Object.entries(COLOURS).map(([k, c]) => ({ value: k as ColourBy, title: c.title }))}
          onChange={(to) => {
            setBy(to);
            setHidden(new Set());
          }}
        />
        {groups.map((c) => {
          const on = !hidden.has(c.name);
          return (
            <button
              key={c.name}
              aria-pressed={on}
              aria-label={`Show ${c.name}`}
              onClick={() => {
                setNear([]);
                setHidden((h) => {
                  const next = new Set(h);
                  if (on) next.add(c.name);
                  else next.delete(c.name);
                  return next;
                });
              }}
              className={`${chip} border-line ${on ? '' : 'border-dashed text-mute line-through'}`}
            >
              <span
                className="h-4 w-4 rounded-full border-3"
                style={{ borderColor: c.colour, background: on ? c.colour : 'transparent' }}
              />
              {SHORT[c.name] ?? c.name}
            </button>
          );
        })}
      </div>

      <div
        ref={box}
        className={`relative min-h-80 flex-1 overflow-hidden bg-page ${full ? 'border-t border-line' : 'rounded-lg border border-line'}`}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label="Flavour map. The Browse page lists the same bottles."
          className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            letGo();
            e.currentTarget.setPointerCapture(e.pointerId);
            if (!pointers.current.size) moved.current = 0;
            pointers.current.set(e.pointerId, at(e));
          }}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        />
        {!drawn.length && (
          <div className="absolute inset-x-4 top-1/3 mx-auto max-w-sm rounded-lg border border-line bg-page p-5 text-center">
            <p className="font-bold">No bottles to show here</p>
            <button
              className="btn btn-main mt-3"
              onClick={() => {
                startSearch();
                setHidden(new Set());
              }}
            >
              Show all bottles
            </button>
          </div>
        )}
        {(several || middle) && (
          <section
            ref={panel}
            aria-label={several ? 'Bottles at this spot' : zones ? 'Your taste' : 'Closest in taste'}
            className={`absolute rounded-lg border border-line bg-page ${wide ? 'top-2 bottom-2 left-2 w-88 overflow-auto' : `inset-x-2 bottom-2 ${several ? 'max-h-[62%] overflow-auto' : ''}`}`}
          >
            <div className={`flex items-center gap-3 p-2 ${several ? 'sticky top-0 bg-page' : ''}`}>
              {!several && focus && wide && <Bottle whisky={focus} className="h-16 w-10 flex-none" />}
              <div className={`min-w-0 flex-1 ${several || !focus || !wide ? 'pl-2' : ''}`}>
                <h2 ref={heading} tabIndex={-1} className="font-sans text-lg leading-tight font-semibold outline-none">
                  {several ? `${near.length} bottles here` : (focus?.name ?? 'Your taste')}
                </h2>
                <p className="text-sm text-mute">
                  {several
                    ? 'Tap one to see what is near it.'
                    : focus
                      ? `${tasteWords(focus)}${focus.price ? `. ${rand(focus.price.rand)}` : wide ? '. No price yet' : ''}`
                      : wide
                        ? `${zones && zones.areas.length > 1 ? `The ${zones.areas.length} shaded areas are` : 'The shaded area is'} what you enjoy. Every rating changes the shape.`
                        : 'Grows as you rate'}
                </p>
              </div>
              {!several && focus && (
                <Link to={`/whiskies/${focus.key}`} className="btn btn-main px-3" aria-label={`Details of ${focus.name}`}>
                  Details
                </Link>
              )}
              {!several && zones && (
                <Link to="/rate" className="btn btn-main px-3 whitespace-nowrap">
                  Rate more
                </Link>
              )}
              <button
                className="btn w-12 flex-none px-0"
                aria-label="Close"
                onClick={() => {
                  if (several) return setNear([]);
                  choose(null);
                  setFind('');
                }}
              >
                <X size="1.2em" weight="bold" aria-hidden />
              </button>
            </div>
            {!several && (
              <h3 className="border-t border-line px-4 pt-1.5 font-sans text-sm font-semibold">
                {zones ? 'Try these next' : alikePrice ? 'Close in taste and price' : 'Closest in taste'}{active || hidden.size ? ', with your filters' : ''}
              </h3>
            )}
            {!several && !neighbours.length && (
              <p className="px-4 pt-1 pb-3">No other bottles fit your filters.</p>
            )}
            {/* A list beside the map on wide screens. On phones it runs sideways, so the map stays in view. */}
            <ul className={several || wide ? 'divide-y divide-line px-2 pb-2' : 'flex gap-2 overflow-x-auto px-2 pt-1 pb-2'}>
              {(several ? near : neighbours).map((w) => (
                <li key={w.key} className={several || wide ? '' : 'flex-none whitespace-nowrap'}>
                  <button
                    onClick={() => choose(w)}
                    className={`group w-full rounded-md p-2 text-left hover:bg-tint ${several || wide ? 'flex items-center gap-3' : 'block bg-band'}`}
                  >
                    {(several || wide) && <Bottle whisky={w} className="h-14 w-9 flex-none" />}
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight font-semibold group-hover:underline">{w.name}</span>
                      {(several || wide) && <span className="block text-sm text-mute">{region(w)}</span>}
                    </span>
                    <span className={`flex-none text-sm ${several || wide ? 'text-right' : 'flex gap-3 pt-1'}`}>
                      {!several && middle && (!zones || matchFor(w) != null) && (
                        <span className="block font-semibold text-good">{zones ? matchFor(w) : matchPercent(w, middle)}% match</span>
                      )}
                      {w.price ? rand(w.price.rand) : several || wide ? 'No price yet' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {(!full || !wide) && (
        <div className={`flex flex-none flex-wrap items-center gap-x-3 gap-y-1 justify-between ${wide ? '[@media(max-height:480px)]:hidden' : ''} ${full ? 'px-2 pb-2' : ''}`}>
          <button className="-ml-1 flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-sm leading-tight" onClick={() => setIntro(true)}>
            <Info size="1.5rem" className="flex-none" aria-hidden />
            <span>
              <span className="max-sm:hidden">Close together means similar taste. </span>
              <span className="link">How the map works</span>
            </span>
          </button>
          {below && mapControls}
        </div>
      )}
      <MapIntro
        open={intro}
        onClose={() => setIntro(false)}
      />
      <FilterDialog
        open={open}
        count={points.length}
        onClose={() => {
          setNear([]);
          setOpen(false);
        }}
      />
    </div>
  );
}
