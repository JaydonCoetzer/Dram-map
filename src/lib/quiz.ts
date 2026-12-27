import { hasFlavour, TYPES } from './flavours';
import { known, type Rated } from './taste';
import { brand, distance, isPlaced, soldOut, type Placed, type Point, type Whisky } from './whisky';

type Option = { id: string; label: string; hint?: string };
export type Question = { title: string; help?: string; /** The button for moving on without an answer. */ skip: string } & (
  | { id: 'smoke' | 'sound' | 'budget'; kind: 'one'; options: Option[] }
  | { id: 'curious'; kind: 'many'; options: Option[] }
  | { id: 'loves'; kind: 'whisky'; most: number }
  /** Star ratings, their favourites first. They are saved with the rest of the ratings, not with the quiz. */
  | { id: 'rate'; kind: 'rate' }
);

export type Answers = {
  /** Keys of up to three favourites. */
  loves?: string[];
  smoke?: string;
  /** Only asked when we know no bottle they like. */
  sound?: string;
  /** Styles they want to try. */
  curious?: string[];
  budget?: string;
  /* Longer quizzes before this one also asked these. Results saved then still use them. */
  know?: string;
  wild?: string[];
  enjoy?: string[];
  flavours?: string[];
  mood?: string;
};

const blended = (w: Whisky) => w.type === 'Blend';
/** American rye whiskey. Scotch aged in rye casks is not a rye. */
const rye = (w: Whisky) =>
  w.type === 'American' && (/\brye\b/i.test(w.name) || /American rye/i.test(w.details?.about ?? ''));

export const STYLES: (Option & { test: (w: Whisky) => boolean })[] = [
  { id: 'malt', label: 'Scotch single malt', hint: 'Glenfiddich, Macallan', test: (w) => w.type === 'Scotch' },
  { id: 'blend', label: 'Scotch blends', hint: "Bell's, Johnnie Walker", test: blended },
  { id: 'irish', label: 'Irish', hint: 'Jameson, Tullamore', test: (w) => w.type === 'Irish' },
  {
    id: 'bourbon',
    label: 'Bourbon and Tennessee',
    hint: "Maker's Mark, Jack Daniel's",
    test: (w) => w.type === 'American' && !rye(w),
  },
  { id: 'rye', label: 'American rye', hint: 'Spicy and dry', test: rye },
  {
    id: 'sa',
    label: 'South African',
    hint: "Bain's, Three Ships",
    test: (w) => w.type === 'South African',
  },
  { id: 'japanese', label: 'Japanese', hint: 'Often light and precise', test: (w) => w.type === 'Japanese' },
  {
    id: 'world',
    label: 'Rest of the world',
    hint: 'Taiwan, India, Israel, Wales',
    test: (w) => ['Taiwanese', 'Indian', 'Israeli', 'Welsh'].includes(w.type),
  },
];

/** `types` are names on the flavour wheel. `word` finishes "Has the ... you like". */
const FLAVOURS: (Option & { types: string[]; word: string })[] = [
  { id: 'honey', label: 'Honey and toffee', types: ['Sweet'], word: 'sweetness' },
  { id: 'vanilla', label: 'Vanilla and cream', types: ['Vanilla'], word: 'vanilla' },
  { id: 'dried', label: 'Raisins and fruit cake', types: ['Dried fruit'], word: 'dried fruit' },
  { id: 'fresh', label: 'Citrus and peach', types: ['Fresh fruit'], word: 'fresh fruit' },
  { id: 'floral', label: 'Apples and flowers', types: ['Floral'], word: 'apple and floral notes' },
  { id: 'spice', label: 'Pepper and cinnamon', types: ['Spice'], word: 'spice' },
  { id: 'nutty', label: 'Nuts and chocolate', types: ['Cereal'], word: 'nutty, malty side' },
  { id: 'sea', label: 'Sea salt and seaweed', types: ['Coastal'], word: 'seaside character' },
];

/** One easy choice stands for how rich they like it and which flavours to look for. */
const SOUNDS: (Option & { rich: number; flavours: string[] })[] = [
  { id: 'light', label: 'Light and fresh', hint: 'Apples, citrus and flowers', rich: 28, flavours: ['fresh', 'floral'] },
  { id: 'sweet', label: 'Smooth and sweet', hint: 'Honey, toffee and vanilla', rich: 48, flavours: ['honey', 'vanilla'] },
  { id: 'rich', label: 'Rich and fruity', hint: 'Raisins, spice and fruit cake', rich: 76, flavours: ['dried', 'spice'] },
];
const flavoursIn = (a?: Answers) => {
  const ids = a?.flavours ?? SOUNDS.find((x) => x.id === a?.sound)?.flavours ?? [];
  return FLAVOURS.filter((f) => ids.includes(f.id));
};

/** The wheel's types behind the flavours someone chose in the quiz. */
export const quizFlavours = (quiz: Quiz | null) => flavoursIn(quiz?.answers).flatMap((f) => f.types);

/**
 * Bottles first: what someone drinks says more than what they can describe. Always five questions. The fourth depends
 * on whether we know a bottle they like yet.
 */
export const questionsFor = (likesOne: boolean): Question[] => [
  {
    id: 'loves',
    kind: 'whisky',
    title: 'What are your favourite whiskeys?',
    help: 'Choose up to three. One is enough.',
    most: 3,
    skip: "I don't have one yet",
  },
  {
    id: 'rate',
    kind: 'rate',
    title: 'How would you rate these?',
    help: 'One tap each. The more you rate, the better we know your taste.',
    skip: 'Skip these',
  },
  {
    id: 'smoke',
    kind: 'one',
    title: 'How smoky do you like it?',
    help: 'Some whiskeys taste of smoke, a bit like a braai or a campfire. This is called peat.',
    options: [
      { id: 'none', label: 'No smoke, please', hint: 'Like Jameson' },
      { id: 'hint', label: 'Just a hint', hint: "Like Bell's" },
      { id: 'clear', label: 'Clearly smoky', hint: 'Like Highland Park 12' },
      { id: 'very', label: 'The smokier the better', hint: 'Like Laphroaig 10' },
    ],
    skip: "I don't know yet",
  },
  likesOne
    ? {
        id: 'curious',
        kind: 'many',
        title: 'Want to try something different?',
        help: 'Tap any you are curious about.',
        options: STYLES,
        skip: 'Stick to what I like',
      }
    : { id: 'sound', kind: 'one', title: 'Which sounds best to you?', options: SOUNDS, skip: "I don't know yet" },
  {
    id: 'budget',
    kind: 'one',
    title: 'What would you spend on a bottle?',
    options: [
      { id: '0', label: 'Under R600' },
      { id: '1', label: 'Under R1,200' },
      { id: '2', label: 'R600 to R2,500' },
      { id: '3', label: 'No limit' },
    ],
    skip: 'Skip this one',
  },
];

/** Their last answers, ready to change. Leaves out what the quiz no longer asks, so nothing hidden steers the results. */
export const startFrom = (a: Answers = {}): Answers => ({
  loves: a.loves,
  smoke: a.smoke === 'unsure' ? undefined : a.smoke,
  sound: a.sound,
  curious: a.curious,
  budget: a.budget,
});

/**
 * What is saved. r = rich, s = smoky, budget = answer index. The first quiz saved those and `go`, one style to
 * explore. This one also keeps the answers, so the results can be worked out again at any time.
 */
export type Quiz = { r: number; s: number; budget: number; go?: string; wide?: boolean; answers?: Answers };

/** Within this distance on the flavour map, two whiskeys taste close. */
const NEAR = 14;

const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const placedOf = (keys: string[] = [], byKey: Map<string, Whisky>) =>
  keys.map((k) => byKey.get(k)).filter((w): w is Placed => !!w && isPlaced(w));

/** What someone enjoys: the ones they named, then those they gave 4 or 5 stars, best first. */
export function enjoyed(a: Answers | undefined, byKey: Map<string, Whisky>, rated: Rated[] = []): Placed[] {
  const high = rated.filter((r) => r.stars >= 4).sort((x, y) => y.stars - x.stars);
  return placedOf([...new Set([...(a?.loves ?? []), ...high.map((r) => r.w.key)])], byKey);
}

export function scoreQuiz(a: Answers, byKey: Map<string, Whisky>, rated: Rated[] = []): Quiz {
  const loves = enjoyed(a, byKey, rated);
  // What they say counts for a little more than what they drink.
  const blend = (said: number | undefined, drinks: number[], fallback: number) =>
    Math.round(
      said == null ? (drinks.length ? mean(drinks) : fallback) : drinks.length ? said * 0.6 + mean(drinks) * 0.4 : said,
    );
  const smokes = loves.map((w) => w.smoky);
  return {
    r: blend(SOUNDS.find((x) => x.id === a.sound)?.rich, loves.map((w) => w.rich), 50),
    s: blend({ none: 10, hint: 32, clear: 64, very: 90 }[a.smoke ?? ''], smokes, 22),
    budget: +(a.budget ?? 3),
    wide: smokes.length > 1 && Math.max(...smokes) - Math.min(...smokes) > 45,
    answers: a,
  };
}

export const quizPoint = (q: Quiz): Point => ({ rich: q.r, smoky: q.s });

export const tasteName = (q: Quiz): [string, string] =>
  q.wide && q.answers?.smoke !== 'none'
    ? ['Open minded', 'You enjoy both smoky and gentle whiskeys.']
    : q.s > 60
      ? ['Smoke lover', 'You enjoy bold, smoky pours.']
      : q.r > 62
        ? ['Rich and sweet', 'Dried fruit, toffee and sherry casks suit you.']
        : q.r < 42
          ? ['Light and fresh', 'Crisp, fruity and easy whiskeys suit you.']
          : ['Smooth all rounder', 'Balanced, mellow whiskeys suit you.'];

/** The one style the first quiz asked about, in today's terms. */
const OLD_STYLES: Record<string, string[]> = {
  Scotch: ['malt'],
  Irish: ['irish'],
  American: ['bourbon', 'rye'],
  'South African': ['sa'],
};

const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

export type Pick = { w: Placed; why: string };
export type Matches = {
  /** Closest to what they told us. */
  close: Pick[];
  /** From the styles they are curious about. */
  curious: Pick[];
  /** Curious styles with nothing that fits the budget and the smoke answer. */
  missing: string[];
  wild: Pick | null;
};

/** Everything the results page shows. No bottle is in two places, and none is one they named or rated themselves. */
export function quizMatches(
  quiz: Quiz,
  all: Whisky[],
  disliked: (w: Whisky) => boolean,
  count = 8,
  rated: Rated[] = [],
): Matches {
  const a: Answers = quiz.answers ?? { curious: OLD_STYLES[quiz.go ?? ''] };
  const byKey = new Map(all.map((w) => [w.key, w]));
  // A handful, so that each still gets a bottle or two of its own.
  const loves = enjoyed(a, byKey, rated).slice(0, 6);
  const lows = rated.filter((r) => r.stars <= 2).map((r) => r.w).filter(isPlaced);
  const surprise = placedOf(a.wild, byKey)[0];
  const named = new Set([...(a.loves ?? []), ...(a.wild ?? []), ...rated.map((r) => r.w.key)]);
  const max = [600, 1200, 2500, Infinity][quiz.budget];
  const min = [0, 0, 600, 0][quiz.budget];
  // Styles they said they enjoy, or else those of their favourites, which is a weaker hint.
  const enjoy = a.enjoy ?? STYLES.filter((s) => loves.some(s.test)).map((s) => s.id);
  const bonus = a.enjoy ? 12 : 6;
  // "No smoke" means none at all, whatever else fits.
  const smokeLimit = { none: 30, hint: 50 }[a.smoke ?? ''] ?? (quiz.answers && !loves.length && (!a.smoke || a.smoke === 'unsure') ? 45 : 100);
  const pool = all
    .filter(isPlaced)
    .filter((w) => w.price && !soldOut(w) && w.price.rand < max && w.price.rand >= min)
    .filter((w) => w.smoky <= smokeLimit && !named.has(w.key) && !disliked(w));

  const liked = flavoursIn(a).map((f) => ({
    word: f.word,
    types: TYPES.filter((t) => f.types.includes(t.type.name)).map((t) => t.type),
  }));
  const shared = (w: Whisky) => liked.filter((f) => f.types.some((t) => hasFlavour(w, t))).map((f) => f.word);
  const inStyle = (w: Whisky, ids: string[] = []) => STYLES.some((s) => ids.includes(s.id) && s.test(w));
  const nearestLove = (w: Placed) =>
    loves.length ? loves.reduce((x, y) => (distance(w, y) < distance(w, x) ? y : x)) : null;

  /** Lower is better. A person can love two very different whiskeys, so the nearest one counts, not their average. */
  const taste = (w: Placed) => {
    const love = nearestLove(w);
    const said = distance(w, quizPoint(quiz));
    // With no limit, a collector's bottle must taste much closer to beat one that people normally buy.
    const dear = Math.max(0, Math.log2(w.price!.rand / 2500)) * 5;
    // Between two that suit them equally, name the one they can find. Not for someone who wants something different.
    const easy = known(w) * (a.mood === 'new' ? 0 : 3);
    // Close to one they did not like, and closer to that than to one they do.
    const low = Math.min(Infinity, ...lows.map((l) => distance(w, l)));
    const wary = low < NEAR && !(love && distance(w, love) <= low) ? NEAR - low : 0;
    return (love ? distance(w, love) * 0.6 + said * 0.4 : said) - shared(w).length * 5 + dear - easy + wary;
  };
  const cost = new Map(
    pool.map((w) => [w, taste(w) - (inStyle(w, enjoy) ? bonus : 0) - (!quiz.answers && inStyle(w, a.curious) ? 12 : 0)]),
  );
  const best = [...pool].sort((x, y) => cost.get(x)! - cost.get(y)!);

  const why = (w: Placed) => {
    const love = nearestLove(w);
    const words = shared(w);
    if (love && distance(w, love) <= NEAR) return `Close in taste to ${love.name}`;
    if (words.length) return `Has the ${listed(words)} you like`;
    const style = STYLES.find((s) => enjoy.includes(s.id) && s.test(w));
    return style ? `${style.label}, a style you enjoy` : 'Fits how light and smoky you like it';
  };

  const used = new Set<Whisky>();
  const brands = new Map<string, number>();
  /** Takes the best few, with no more than `each` from one brand. */
  const take = (from: Placed[], n: number, each: number, reason = why) => {
    const out: Pick[] = [];
    for (const w of from) {
      if (out.length === n) break;
      const b = brand(w.name);
      if (used.has(w) || (brands.get(b) ?? 0) >= each) continue;
      used.add(w);
      brands.set(b, (brands.get(b) ?? 0) + 1);
      out.push({ w, why: reason(w) });
    }
    return out;
  };

  // Curious styles first, so "close" cannot use up their best bottles. One of each style, then a second round.
  const curiousStyles = quiz.answers ? STYLES.filter((s) => a.curious?.includes(s.id)) : [];
  const byTaste = [...pool].sort((x, y) => taste(x) - taste(y));
  const room = a.mood === 'same' ? 2 : 4;
  const curious: Pick[] = [];
  for (let round = 0; round < 4 && curious.length < room; round++)
    for (const s of curiousStyles)
      if (curious.length < room) curious.push(...take(byTaste.filter(s.test), 1, 1));
  const missing = curiousStyles.filter((s) => !pool.some(s.test)).map((s) => s.label);

  // Near the whisky that surprised them. Without one, a style they did not mention that shares their flavours.
  let wild: Pick | null = null;
  if (quiz.answers) {
    const near = surprise
      ? pool.filter((w) => distance(w, surprise) <= 20).sort((x, y) => distance(x, surprise) - distance(y, surprise))
      : [];
    const other = near.filter((w) => brand(w.name) !== brand(surprise!.name));
    wild = take(other, 1, 1, () => `Close in taste to ${surprise!.name}, the one that surprised you`)[0] ?? null;
    wild ??=
      take(
        byTaste.filter((w) => !inStyle(w, enjoy) && !inStyle(w, a.curious) && distance(w, quizPoint(quiz)) > 12),
        1,
        1,
        (w) => {
          const words = shared(w);
          return words.length ? `A style you did not mention, with the ${listed(words)} you like` : 'A style you did not mention';
        },
      )[0] ?? null;
  }

  // Every whisky they named gets its share before the best of the rest fill up the list.
  const share = Math.max(1, Math.floor(count / (loves.length + 1)));
  const close = loves.flatMap((l) =>
    take(best.filter((w) => nearestLove(w) === l && distance(w, l) <= NEAR), share, 2),
  );
  close.push(...take(best, count - close.length, 2));
  close.sort((x, y) => cost.get(x.w)! - cost.get(y.w)!);
  return { close, curious, missing, wild };
}

/** A short list for the home page and the shelf. */
export const quizPicks = (quiz: Quiz, all: Whisky[], disliked: (w: Whisky) => boolean, count: number, rated: Rated[] = []): Whisky[] =>
  quizMatches(quiz, all, disliked, count, rated).close.map((p) => p.w);
