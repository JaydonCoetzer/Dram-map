import { hasFlavour, TYPES } from './flavours';
import { known, type Rated } from './taste';
import { brand, distance, isPlaced, soldOut, type Placed, type Point, type Whisky } from './whisky';

type Option = { id: string; label: string; hint?: string };
export type Question = { title: string; help?: string; /** The button for moving on without an answer. */ skip: string } & (
  | { id: 'know' | 'pudding' | 'drink' | 'smell' | 'smoke' | 'budget'; kind: 'one'; options: Option[] }
  | { id: 'curious'; kind: 'many'; options: Option[] }
  | { id: 'loves'; kind: 'whisky'; most: number }
  /** Star ratings, their favourites first. They are saved with the rest of the ratings, not with the quiz. */
  | { id: 'rate'; kind: 'rate' }
);

export type Answers = {
  /** 'new', 'some' or 'well'. Decides which questions come next. */
  know?: string;
  /** Keys of up to three favourites. */
  loves?: string[];
  /** Everyday tastes. Each stands for flavours to look for. */
  pudding?: string;
  drink?: string;
  smell?: string;
  smoke?: string;
  /** Styles they want to try. */
  curious?: string[];
  budget?: string;
  /* Earlier quizzes also asked these. Results saved then still use them. */
  sound?: string;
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
    test: (w) => ['Taiwanese', 'Chinese', 'Indian', 'Israeli', 'Welsh', 'English'].includes(w.type),
  },
];

/** `types` are names on the flavour wheel. `word` finishes "Has the ... you like", and `note` starts a reason. */
const FLAVOURS: { id: string; types: string[]; word: string; note: string }[] = [
  { id: 'honey', types: ['Sweet'], word: 'sweetness', note: 'Honey and toffee' },
  { id: 'vanilla', types: ['Vanilla'], word: 'vanilla', note: 'Vanilla' },
  { id: 'dried', types: ['Dried fruit'], word: 'dried fruit', note: 'Dried fruit' },
  { id: 'fresh', types: ['Fresh fruit'], word: 'fresh fruit', note: 'Fresh fruit' },
  { id: 'floral', types: ['Floral'], word: 'apple and floral notes', note: 'Apples and flowers' },
  { id: 'spice', types: ['Spice'], word: 'spice', note: 'Spice' },
  { id: 'nutty', types: ['Cereal'], word: 'nutty, malty side', note: 'Nuts and malt' },
  { id: 'sea', types: ['Coastal'], word: 'seaside character', note: 'A taste of the sea' },
  { id: 'smoke', types: ['Smoky'], word: 'smoke', note: 'Smoke' },
  { id: 'wood', types: ['Wood'], word: 'oak and leather', note: 'Oak and leather' },
];

/** `rich` is where it points on the map, from light to rich. */
type Clue = Option & { flavours: string[]; rich?: number };
const PUDDINGS: Clue[] = [
  { id: 'light', label: 'Fruit salad or lemon sorbet', flavours: ['fresh'], rich: 28 },
  { id: 'middle', label: 'Milk tart or crème brûlée', flavours: ['vanilla'], rich: 48 },
  { id: 'rich', label: 'Malva pudding or sticky toffee', flavours: ['honey'], rich: 66 },
  { id: 'cake', label: 'Christmas cake', flavours: ['dried'], rich: 80 },
];
const DRINKS: Clue[] = [
  { id: 'crisp', label: 'Lemonade', flavours: ['fresh'], rich: 30 },
  { id: 'tea', label: 'Rooibos with honey', flavours: ['honey'], rich: 45 },
  { id: 'ginger', label: 'Ginger beer', flavours: ['spice'], rich: 55 },
  { id: 'coffee', label: 'Strong coffee', flavours: ['nutty'], rich: 72 },
];
const SMELLS: Clue[] = [
  { id: 'garden', label: 'Flowers in a garden', flavours: ['floral'], rich: 30 },
  { id: 'baking', label: 'Bread in the oven', flavours: ['nutty'] },
  { id: 'sea', label: 'Sea air', flavours: ['sea'] },
  { id: 'fire', label: 'A braai or campfire', flavours: ['smoke'] },
  { id: 'wood', label: 'Old wood and leather', flavours: ['wood'], rich: 68 },
];
/** The one flavour question of the five-question quiz. */
const SOUNDS: Record<string, string[]> = { light: ['fresh', 'floral'], sweet: ['honey', 'vanilla'], rich: ['dried', 'spice'] };

const cluesIn = (a?: Answers) =>
  [
    { from: 'the pudding you chose', clue: PUDDINGS.find((x) => x.id === a?.pudding) },
    { from: 'the drink you chose', clue: DRINKS.find((x) => x.id === a?.drink) },
    { from: 'the smell you love', clue: SMELLS.find((x) => x.id === a?.smell) },
  ].flatMap(({ from, clue }) => (clue ? [{ from, clue }] : []));

/** The flavours to look for. `from` says which everyday answer pointed to it, when they did not name it themselves. */
function flavoursIn(a?: Answers): ((typeof FLAVOURS)[number] & { from?: string })[] {
  const named = a?.flavours ?? SOUNDS[a?.sound ?? ''];
  if (named) return FLAVOURS.filter((f) => named.includes(f.id));
  const clues = cluesIn(a);
  return FLAVOURS.flatMap((f) => {
    const by = clues.find(({ clue }) => clue.flavours.includes(f.id));
    return by ? [{ ...f, from: by.from }] : [];
  });
}

/** The wheel's types behind the flavours someone chose in the quiz. */
export const quizFlavours = (quiz: Quiz | null) => flavoursIn(quiz?.answers).flatMap((f) => f.types);

const KNOW: Question = {
  id: 'know',
  kind: 'one',
  title: 'How well do you know whisky?',
  help: 'So we ask you the right questions.',
  options: [
    { id: 'new', label: 'I am new to it' },
    { id: 'some', label: 'I have a few favourites' },
    { id: 'well', label: 'I know it well' },
  ],
  skip: 'Skip this one',
};
const LOVES: Question = {
  id: 'loves',
  kind: 'whisky',
  title: 'What are your favourite whiskeys?',
  help: 'Choose up to three. One is enough.',
  most: 3,
  skip: "I can't think of one",
};
const RATE: Question = {
  id: 'rate',
  kind: 'rate',
  title: 'How would you rate these?',
  help: 'One tap each. The more you rate, the better we know your taste.',
  skip: 'Skip these',
};
const PUDDING: Question = {
  id: 'pudding',
  kind: 'one',
  title: 'Which pudding would you choose?',
  options: PUDDINGS,
  skip: 'None of these',
};
const DRINK: Question = {
  id: 'drink',
  kind: 'one',
  title: 'And something to drink?',
  options: DRINKS,
  skip: 'None of these',
};
const SMELL: Question = {
  id: 'smell',
  kind: 'one',
  title: 'Which smell do you love most?',
  help: 'Much of what we taste in whisky is really smell.',
  options: SMELLS,
  skip: 'None of these',
};
const SMOKE: Question = {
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
};
const CURIOUS: Question = {
  id: 'curious',
  kind: 'many',
  title: 'Want to try something different?',
  help: 'Tap any you are curious about.',
  options: STYLES,
  skip: 'Stick to what I like',
};
const BUDGET: Question = {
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
};

/**
 * Someone new gets everyday questions they can answer without knowing any whisky, then a few bottles. Everyone else
 * starts with their favourites and their stars, which say the most. The quick, fun ones break up the rest.
 */
export const questionsFor = (know?: string): Question[] =>
  know === 'new'
    ? [KNOW, PUDDING, DRINK, SMELL, SMOKE, RATE, BUDGET]
    : [KNOW, LOVES, RATE, PUDDING, SMOKE, SMELL, CURIOUS, BUDGET];

/** Only the answers to questions this person was asked, so nothing left over from before steers the results. */
export function asked(a: Answers): Answers {
  const ids = questionsFor(a.know).map((q) => q.id as string);
  return Object.fromEntries(Object.entries(a).filter(([id]) => ids.includes(id)));
}

/** Their last answers, ready to change. */
export const startFrom = (a: Answers = {}): Answers => asked({ ...a, smoke: a.smoke === 'unsure' ? undefined : a.smoke });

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
  // What they say about smoke counts for a little more than what they drink. A pudding only hints, so it counts for less.
  const blend = (said: number | undefined, drinks: number[], fallback: number, trust: number) =>
    Math.round(
      said == null
        ? drinks.length ? mean(drinks) : fallback
        : drinks.length ? said * trust + mean(drinks) * (1 - trust) : said,
    );
  const smokes = loves.map((w) => w.smoky);
  const clues = cluesIn(a).flatMap(({ clue }) => clue.rich ?? []);
  return {
    r: blend(clues.length ? mean(clues) : undefined, loves.map((w) => w.rich), 50, 0.35),
    s: blend({ none: 10, hint: 32, clear: 64, very: 90 }[a.smoke ?? ''], smokes, a.smell === 'fire' ? 40 : 22, 0.6),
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
    ...f,
    look: TYPES.filter((t) => f.types.includes(t.type.name)).map((t) => t.type),
  }));
  const shared = (w: Whisky) => liked.filter((f) => f.look.some((t) => hasFlavour(w, t)));
  // However many flavours there are, together they never outweigh where a bottle sits on the map.
  const each = Math.min(5, 15 / Math.max(1, liked.length));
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
    const easy = known(w) * (a.mood === 'new' ? 0 : a.know === 'new' ? 5 : 3);
    // Close to one they did not like, and closer to that than to one they do.
    const low = Math.min(Infinity, ...lows.map((l) => distance(w, l)));
    const wary = low < NEAR && !(love && distance(w, love) <= low) ? NEAR - low : 0;
    return (love ? distance(w, love) * 0.6 + said * 0.4 : said) - shared(w).length * each + dear - easy + wary;
  };
  const cost = new Map(
    pool.map((w) => [w, taste(w) - (inStyle(w, enjoy) ? bonus : 0) - (!quiz.answers && inStyle(w, a.curious) ? 12 : 0)]),
  );
  const best = [...pool].sort((x, y) => cost.get(x)! - cost.get(y)!);

  const why = (w: Placed) => {
    const love = nearestLove(w);
    const words = shared(w);
    if (love && distance(w, love) <= NEAR) return `Close in taste to ${love.name}`;
    const hint = words.find((f) => f.from);
    if (hint) return `${hint.note}, like ${hint.from}`;
    if (words.length) return `Has the ${listed(words.map((f) => f.word))} you like`;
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
          const words = shared(w).filter((f) => !f.from).map((f) => f.word);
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
