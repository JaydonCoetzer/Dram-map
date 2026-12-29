import { quizPoint, type Quiz } from './quiz';
import type { ShelfItem } from './shelf';
import { topKeys } from './topFive';
import { edges } from './versus';
import { distance, isPlaced, type Placed, type Point, type Whisky } from './whisky';

/** How strongly a spot on the map pulls (above 0) or pushes away (below 0). */
export type Pull = Point & { weight: number };
export type TasteArea = { outline: Point[]; peak: Point };
export type TasteMap = {
  areas: TasteArea[];
  /** Every edge to draw, holes included. */
  outlines: Point[][];
  /** Where the pull is strongest. */
  cores: Point[][];
  at: (p: Point) => number;
};

/** A bottle many people know for each corner, laid out as on the map. */
export const CORNERS = [
  ['Smoky and light', 'laphroaig10'],
  ['Smoky and rich', 'lagavulin16'],
  ['Gentle and light', 'glenlivet12'],
  ['Gentle and rich', 'macallan12'],
] as const;

/** How far one bottle reaches, in map points out of 100. */
const REACH = 11;
/** The edge of an area. One bottle with 4 stars is enough to make a small one. */
const EDGE = 0.35;
const STEP = 2;
const FROM = -20;
const COUNT = 71;

/** Everything we know about someone's taste, as pulls. Ratings count most, and the quiz fades as they add up. */
export function pullsOf(shelf: Record<string, ShelfItem>, byKey: Map<string, Whisky>, quiz: Quiz | null): Pull[] {
  const pulls: Pull[] = [];
  const add = (w: Whisky | undefined, weight: number) => {
    if (w && isPlaced(w)) pulls.push({ rich: w.rich, smoky: w.smoky, weight });
  };
  let rated = 0;
  const edge = edges(shelf);
  const top = topKeys(shelf);
  for (const [key, item] of Object.entries(shelf)) {
    if (!item.stars) continue;
    rated++;
    add(byKey.get(key), ({ 1: -0.9, 2: -0.6, 3: 0, 4: 0.75, 5: 1 }[item.stars] ?? 0) * (1 + (edge.get(key) ?? 0) * 0.6 + (top.includes(key) ? 0.4 : 0)));
  }
  for (const key of quiz?.answers?.loves ?? []) if (!shelf[key]?.stars) add(byKey.get(key), 0.75);
  if (quiz) pulls.push({ ...quizPoint(quiz), weight: 0.6 / (1 + rated * 0.15) });
  return pulls.filter((p) => p.weight);
}

const inside = (p: Point, loop: Point[]) => {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = [loop[i], loop[j]];
    if (a.smoky > p.smoky !== b.smoky > p.smoky && p.rich < ((b.rich - a.rich) * (p.smoky - a.smoky)) / (b.smoky - a.smoky) + a.rich)
      odd = !odd;
  }
  return odd;
};

/** Walks round everything above `level`, the way a height line goes round a hill. */
function contours(grid: number[][], level: number): Point[][] {
  const next = new Map<string, { to: string; p: Point }>();
  const spot = (n: number) => FROM + n * STEP;
  for (let y = 0; y < COUNT - 1; y++)
    for (let x = 0; x < COUNT - 1; x++) {
      const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]];
      const high = corners.map(([cx, cy]) => grid[cy][cx] >= level);
      // Each side the line crosses, going round. It enters where low turns to high.
      const cross: { id: string; p: Point; up: boolean }[] = [];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        if (high[i] === high[j]) continue;
        const [[ax, ay], [bx, by]] = [corners[i], corners[j]];
        const t = (level - grid[ay][ax]) / (grid[by][bx] - grid[ay][ax]);
        cross.push({
          id: `${Math.min(ax, bx)},${Math.min(ay, by)},${ax === bx ? 'v' : 'h'}`,
          p: { rich: spot(ax + (bx - ax) * t), smoky: spot(ay + (by - ay) * t) },
          up: high[j],
        });
      }
      cross.forEach((c, i) => {
        if (c.up) next.set(c.id, { to: cross[(i + 1) % cross.length].id, p: c.p });
      });
    }
  const loops: Point[][] = [];
  while (next.size) {
    const loop: Point[] = [];
    let [id] = next.keys();
    for (let here = next.get(id); here; here = next.get(id)) {
      loop.push(here.p);
      next.delete(id);
      id = here.to;
    }
    if (loop.length > 5) loops.push(loop);
  }
  return loops;
}

/** The shape of someone's taste: one area, or several apart when they enjoy very different whiskeys. */
export function tasteMap(pulls: Pull[]): TasteMap | null {
  if (!pulls.some((p) => p.weight > 0)) return null;
  const build = (used: Pull[]): TasteMap => {
    const at = (p: Point) => used.reduce((t, a) => t + a.weight * Math.exp(-((distance(p, a) / REACH) ** 2)), 0);
    const grid = Array.from({ length: COUNT }, (_, y) =>
      Array.from({ length: COUNT }, (_, x) =>
        // The rim stays low, so every line closes.
        !x || !y || x === COUNT - 1 || y === COUNT - 1 ? -1 : at({ rich: FROM + x * STEP, smoky: FROM + y * STEP }),
      ),
    );
    const outlines = contours(grid, EDGE);
    const areas = outlines
      .filter((loop) => !outlines.some((o) => o !== loop && inside(loop[0], o)))
      .map((outline) => {
        let [peak, best] = [outline[0], -1];
        grid.forEach((row, y) =>
          row.forEach((v, x) => {
            const p = { rich: FROM + x * STEP, smoky: FROM + y * STEP };
            if (v > best && inside(p, outline)) [peak, best] = [p, v];
          }),
        );
        return { outline, peak, best };
      })
      .sort((a, b) => b.best - a.best);
    return { areas, outlines, cores: contours(grid, 1.1), at };
  };
  // Dislikes right beside the likes can cancel them out. Then they count for less, and in the end not at all.
  for (const share of [1, 0.5, 0]) {
    const found = build(pulls.map((p) => (p.weight < 0 ? { ...p, weight: p.weight * share } : p)));
    if (found.areas.length) return found;
  }
  // Nothing strong enough on its own yet.
  const most = Math.max(...pulls.map((p) => p.weight));
  return build(pulls.filter((p) => p.weight > 0).map((p) => ({ ...p, weight: (p.weight / most) * 0.6 })));
}

/** Bottles to try from each area in turn, so a small area is not forgotten. */
export function tasteIdeas(map: TasteMap, from: Placed[], score: (w: Placed) => number, count: number): Placed[] {
  const rows = map.areas.map(({ outline, peak }) => {
    const within = from.filter((w) => inside(w, outline)).sort((a, b) => score(b) - score(a));
    return within.length ? within : [...from].sort((a, b) => distance(a, peak) - distance(b, peak)).slice(0, 2);
  });
  const ideas = new Set<Placed>();
  for (let i = 0; ideas.size < count && rows.some((r) => i < r.length); i++)
    for (const row of rows) if (row[i] && ideas.size < count) ideas.add(row[i]);
  return [...ideas];
}
