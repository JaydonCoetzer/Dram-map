import { ArrowsIn, ArrowsOut, Crosshair, SlidersHorizontal } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { FilterDialog } from '../components/Filters';
import { SearchBox } from '../components/ui';
import { countFilters, RATING_GROUPS, ratingGroup, type Shelf } from '../lib/filters';
import { brandEmblem } from '../lib/images';
import {
  badge,
  isPlaced,
  PRICE_BANDS,
  priceBand,
  rand,
  region,
  REGIONS,
  SMOKE_LEVELS,
  smokeLevel,
  styleWords,
  type Placed,
  type Point,
  type Whisky,
} from '../lib/whisky';
import { useApp } from '../state/AppState';

type ColourBy = 'region' | 'price' | 'smoke' | 'mine';
const COLOURS: Record<
  ColourBy,
  { title: string; groups: readonly { name: string; colour: string }[]; get: (w: Whisky, s: Shelf) => string | null }
> = {
  region: { title: 'Colour by region', groups: REGIONS, get: region },
  price: { title: 'Colour by price', groups: PRICE_BANDS, get: priceBand },
  smoke: { title: 'Colour by smoke level', groups: SMOKE_LEVELS, get: smokeLevel },
  mine: { title: 'Colour by my ratings', groups: RATING_GROUPS, get: ratingGroup },
};
const SHORT: Record<string, string> = {
  'Highlands and Lowlands': 'Highlands',
  'Islay and Islands': 'Islay, Islands',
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
const MAX_ZOOM = 14;
type View = { z: number; x: number; y: number };
type Size = { w: number; h: number };

const toScreen = (p: Point, v: View, s: Size): [number, number] => [
  (PAD + (p.rich / 100) * (s.w - 2 * PAD)) * v.z + v.x,
  (PAD + (1 - p.smoky / 100) * (s.h - 2 * PAD)) * v.z + v.y,
];
const clamp = (v: View, s: Size): View => ({
  z: v.z,
  x: Math.min(0, Math.max(s.w - s.w * v.z, v.x)),
  // Zoomed in, the bottom edge may rise, so bottles there can clear the details panel.
  y: Math.min(0, Math.max(s.h - s.h * v.z - (v.z > 1.5 ? s.h * 0.6 : 0), v.y)),
});
const zoomAt = (v: View, s: Size, factor: number, x = s.w / 2, y = s.h / 2): View => {
  const z = Math.min(MAX_ZOOM, Math.max(1, v.z * factor));
  return clamp({ z, x: x - ((x - v.x) * z) / v.z, y: y - ((y - v.y) * z) / v.z }, s);
};
/** `down` is where the point lands, as a share of the height. */
const centreOn = (p: Point, z: number, s: Size, down = 0.5): View => {
  const [x, y] = toScreen(p, { z: 1, x: 0, y: 0 }, s);
  return clamp({ z, x: s.w / 2 - x * z, y: s.h * down - y * z }, s);
};

export function MapPage() {
  const { shown, byKey, shelf, anchors, query, setQuery, filters, startSearch, liked, bigText } = useApp();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  // Kept in the address, so the phone's Back button leaves full screen instead of the map.
  const full = params.has('full');
  const focus = byKey.get(params.get('bottle') ?? '');
  const [by, setBy] = useState<ColourBy>('region');
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [near, setNear] = useState<Whisky[]>(focus ? [focus] : []);
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const [darkMode, setDarkMode] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const [fontsReady, setFontsReady] = useState(false);
  const [emblemsLoaded, setEmblemsLoaded] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const { groups, get } = COLOURS[by];
  const points = useMemo(
    () =>
      shown
        .filter(isPlaced)
        .filter((w) => !hidden.has(get(w, shelf) ?? ''))
        // Badges drawn first keep their place, so favourites and bottles with a price win.
        .sort((a, b) => +liked(b) - +liked(a) || +!!b.price - +!!a.price),
    [shown, hidden, get, shelf, liked],
  );
  // A bottle opened from its own page always shows, whatever the filters say.
  const drawn = useMemo<Placed[]>(
    () => (focus && isPlaced(focus) ? [focus, ...points.filter((w) => w.key !== focus.key)] : points),
    [points, focus],
  );

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(box.current!);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onMode = () => setDarkMode(mq.matches);
    mq.addEventListener('change', onMode);
    void document.fonts.ready.then(() => setFontsReady(true));
    return () => {
      watch.disconnect();
      mq.removeEventListener('change', onMode);
    };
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
    const onChange = () => !document.fullscreenElement && leaveFull();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.fullscreenElement && leaveFull();
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [full]);

  const centred = useRef(false);
  const lastSize = useRef<Size | null>(null);
  useEffect(() => {
    if (!size.w) return;
    const was = lastSize.current ?? size;
    lastSize.current = size;
    if (focus && isPlaced(focus) && !centred.current) {
      centred.current = true;
      // High enough to clear the panel with its details.
      setView(centreOn(focus, 3.2, size, 0.28));
      // Keep the same part of the map in view when its size changes.
    } else setView((v) => clamp({ z: v.z, x: (v.x * size.w) / was.w, y: (v.y * size.h) / was.h }, size));
  }, [size, focus]);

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
    const sans = '"Libre Franklin Variable", sans-serif';

    const [mx, my] = toScreen({ rich: 50, smoky: 50 }, view, size);
    g.strokeStyle = css.getPropertyValue('--line').trim();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(mx, 0);
    g.lineTo(mx, size.h);
    g.moveTo(0, my);
    g.lineTo(size.w, my);
    g.stroke();

    let current = true;
    const redraw = () => current && setEmblemsLoaded((n) => n + 1);
    // Emblems grow as you zoom in, so there is more to see.
    const R = rem * Math.min(1.6, 1 + view.z * 0.12);
    g.imageSmoothingQuality = 'high';
    const placed: { w: Placed; x: number; y: number; more: number }[] = [];
    for (const w of drawn) {
      const [x, y] = toScreen(w, view, size);
      if (x < -R || y < -R || x > size.w + R || y > size.h + R) continue;
      const over = placed.find((p) => Math.hypot(p.x - x, p.y - y) < R * 1.85);
      if (over) over.more++;
      else placed.push({ w, x, y, more: 0 });
    }

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const nearKeys = new Set(near.map((w) => w.key));
    for (const { w, x, y, more } of [...placed].reverse()) {
      const name = get(w, shelf);
      const colour = (groups.find((c) => c.name === name) ?? groups[groups.length - 1]).colour;
      const on = nearKeys.has(w.key);
      const r = on ? R + 4 : R;
      const text = badge(w);
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fillStyle = on ? '#fbe3c3' : '#fdfbf7';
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
        g.fillStyle = '#141b2d';
        g.font = `700 ${r * (text.length > 2 ? 0.7 : 0.9)}px ${sans}`;
        g.fillText(text, x, y + 1);
      }
      if (more) {
        g.beginPath();
        g.arc(x + r * 0.85, y - r * 0.85, rem * 0.5, 0, 7);
        g.fillStyle = '#141b2d';
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = '#fdfbf7';
        g.stroke();
        g.fillStyle = '#fdfbf7';
        g.font = `700 ${rem * 0.55}px ${sans}`;
        g.fillText('+' + Math.min(more, 99), x + r * 0.85, y - r * 0.82);
      }
    }

    // Full names once zoomed in, skipping any that would run into another.
    const outlined = (text: string, x: number, y: number, colour: string, width: number) => {
      g.lineJoin = 'round';
      g.lineWidth = width;
      g.strokeStyle = page;
      g.strokeText(text, x, y);
      g.fillStyle = colour;
      g.fillText(text, x, y);
    };
    if (view.z >= 3) {
      g.font = `600 ${rem * 0.8}px ${sans}`;
      const boxes: number[][] = [];
      for (const { w, x, y } of placed) {
        const half = g.measureText(w.name).width / 2;
        const ty = y + R + rem * 0.72;
        const b = [x - half, ty - rem * 0.5, x + half, ty + rem * 0.5];
        if (boxes.some((a) => b[0] < a[2] && b[2] > a[0] && b[1] < a[3] && b[3] > a[1])) continue;
        boxes.push(b);
        outlined(w.name, x, ty, ink, 4);
      }
    }

    // The corner names describe the whole map, so they go once zoomed into part of it.
    if (view.z <= 1.5) {
    g.font = `700 ${rem * 0.85}px ${sans}`;
    const edge = rem * 0.9;
    g.textAlign = 'left';
    outlined('Smoky and light', 10, edge, mute, 5);
    outlined('Gentle and light', 10, size.h - edge, mute, 5);
    g.textAlign = 'right';
    // The zoom buttons sit in the top right corner.
    outlined('Smoky and rich', size.w - 5 * rem, edge, mute, 5);
    outlined('Gentle and rich', size.w - 10, size.h - edge, mute, 5);
    }
    return () => {
      current = false;
    };
  }, [emblemsLoaded, drawn, near, view, size, by, groups, get, shelf, liked, bigText, darkMode, fontsReady]);

  /* ---------- fingers, mouse and wheel ---------- */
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
  const onUp = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (moved.current >= 8 || pointers.current.size) return;
    const [x, y] = at(e);
    setNear(
      drawn
        .map((w) => {
          const [px, py] = toScreen(w, view, size);
          return { w, d: Math.hypot(px - x, py - y) };
        })
        .filter((p) => p.d < 30)
        .sort((a, b) => a.d - b.d)
        .slice(0, 5)
        .map((p) => p.w),
    );
  };
  // React adds wheel listeners as passive, which cannot stop the page from scrolling.
  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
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
    if (!anchors.length) return navigate('/quiz');
    const mean = (k: 'rich' | 'smoky') => anchors.reduce((t, a) => t + a[k], 0) / anchors.length;
    setNear([]);
    setView(centreOn({ rich: mean('rich'), smoky: mean('smoky') }, 2.6, size));
  };
  const active = countFilters(filters);
  const zoomButton = 'btn h-13 w-13 p-0 text-xl';

  return (
    <div
      className={
        full
          ? 'flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]'
          : 'wrap flex min-h-0 flex-1 flex-col gap-2.5 py-3'
      }
    >
      <h1 className="sr-only">Flavour map</h1>
      {!full && (
      <div className="grid gap-2 md:grid-cols-[1fr_auto]">
        <div className="flex gap-2">
          <SearchBox
            id="map-search"
            placeholder="Search"
            value={query}
            onChange={(q) => {
              setNear([]);
              setQuery(q);
            }}
          />
          <button className="btn px-4" onClick={() => setOpen(true)}>
            <SlidersHorizontal size="1.3em" aria-hidden />
            Filters{active ? ` (${active})` : ''}
          </button>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Colour the badges by"
            className="field min-w-0 flex-1 px-3 md:w-60"
            value={by}
            onChange={(e) => {
              setBy(e.target.value as ColourBy);
              setHidden(new Set());
            }}
          >
            {Object.entries(COLOURS).map(([k, c]) => (
              <option key={k} value={k}>
                {c.title}
              </option>
            ))}
          </select>
          <button className="btn px-4 whitespace-nowrap" onClick={showTaste}>
            <Crosshair size="1.3em" aria-hidden />
            My taste
          </button>
        </div>
      </div>
      )}

      {!full && (
      <div className="-mx-4 flex flex-none gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Show or hide groups">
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
              className={`flex min-h-11 flex-none items-center gap-2 rounded-md border-2 px-3 text-sm font-semibold whitespace-nowrap ${on ? 'border-line' : 'border-dashed border-line text-mute line-through'}`}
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
      )}

      <div
        ref={box}
        className={`relative min-h-56 flex-1 overflow-hidden bg-page ${full ? '' : 'rounded-lg border-2 border-line'}`}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label="Flavour map. The Browse page lists the same bottles."
          className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            if (!pointers.current.size) moved.current = 0;
            pointers.current.set(e.pointerId, at(e));
          }}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        />
        <div className="absolute top-2 right-2 flex flex-col gap-2">
          <button
            className="btn h-13 w-13 flex-col gap-0 p-0 text-sm leading-none"
            aria-label={full ? 'Exit full screen' : 'Full screen'}
            title={full ? 'Exit full screen' : 'Full screen'}
            onClick={full ? leaveFull : enterFull}
          >
            {full ? <ArrowsIn size="1.4em" aria-hidden /> : <ArrowsOut size="1.4em" aria-hidden />}
            {full ? 'Exit' : 'Full'}
          </button>
          <button className={zoomButton} aria-label="Zoom in" onClick={() => setView((v) => zoomAt(v, size, 1.6))}>
            +
          </button>
          <button className={zoomButton} aria-label="Zoom out" onClick={() => setView((v) => zoomAt(v, size, 1 / 1.6))}>
            −
          </button>
          <button
            className="btn h-13 w-13 p-0"
            aria-label="Show the whole map"
            onClick={() => {
              setNear([]);
              setView({ z: 1, x: 0, y: 0 });
            }}
          >
            All
          </button>
        </div>
        {!drawn.length && (
          <div className="absolute inset-x-4 top-1/3 mx-auto max-w-sm rounded-lg border-2 border-line bg-page p-5 text-center">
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
        {near.length > 0 && (
          <section
            aria-label="Bottles at this spot"
            className="absolute inset-x-2 bottom-2 max-h-[62%] overflow-auto rounded-lg border-2 border-line bg-page p-2 sm:right-auto sm:w-96"
          >
            <div className="flex items-center justify-between pl-3">
              <p className="font-bold">{near.length > 1 ? 'Bottles at this spot' : 'Tap for details'}</p>
              <button className="btn min-h-11" onClick={() => setNear([])}>
                Close
              </button>
            </div>
            <ul className="mt-1 divide-y divide-line">
              {near.map((w) => (
                <li key={w.key}>
                  <Link to={`/whiskies/${w.key}`} className="group flex items-center gap-3 rounded-md p-2 hover:bg-tint">
                    <Bottle whisky={w} className="h-18 w-auto flex-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight font-bold group-hover:underline">{w.name}</span>
                      <span className="block text-sm text-mute">
                        {region(w)}. {styleWords(w)}
                      </span>
                    </span>
                    <span className="font-display font-semibold">{w.price ? rand(w.price.rand) : 'No price'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {!full && (
      <p className="flex-none text-center text-sm text-mute [@media(max-height:700px)]:hidden">
        Tap a badge to see the bottles. Zoom in to separate them. Dashed ring: position is estimated.
      </p>
      )}
      <FilterDialog
        open={open}
        onClose={() => {
          setNear([]);
          setOpen(false);
        }}
      />
    </div>
  );
}
