import { distance, isPlaced, region, type Point, type Whisky } from './whisky';

export const QUESTIONS: { title: string; options: string[] }[] = [
  { title: 'How well do you know whisky?', options: ['I am new to it', 'I have favourites', 'I know it well'] },
  {
    title: 'Which chocolate would you pick?',
    options: ['Dark chocolate', 'Milk chocolate', 'Rather fruit or citrus'],
  },
  { title: 'Smoke from a braai. In your glass?', options: ['Yes, lots', 'A little', 'No thanks'] },
  { title: 'Toffee, vanilla, dried fruit?', options: ['Love it', 'Some is nice', 'I like it dry'] },
  { title: 'How do you usually drink it?', options: ['Neat or with water', 'Over ice', 'With a mixer'] },
  {
    title: 'What do you spend on a bottle?',
    options: ['Under R600', 'R600 to R1,200', 'R1,200 to R2,500', 'No limit'],
  },
  {
    title: 'What would you like to explore?',
    options: ['South African', 'Scotch', 'Irish', 'American', 'Surprise me'],
  },
];

/** r = rich, s = smoky, budget = answer index, go = what to explore. Short names match data saved by the first site. */
export type Quiz = { r: number; s: number; budget: number; go: string };

export function scoreQuiz(a: number[]): Quiz {
  let r = [75, 52, 28][a[1]] + [10, 0, -10][a[3]] + [5, 0, -8][a[4]];
  let s = [80, 45, 10][a[2]];
  if (a[0] === 0) {
    s = Math.min(s, 45);
    r = Math.min(r, 65);
  }
  return { r, s, budget: a[5], go: QUESTIONS[6].options[a[6]] };
}

export const quizPoint = (q: Quiz): Point => ({ rich: q.r, smoky: q.s });

export const tasteName = (q: Quiz): [string, string] =>
  q.s > 60
    ? ['Smoke lover', 'You enjoy bold, smoky pours.']
    : q.r > 65
      ? ['Rich and sweet', 'Dried fruit, toffee and sherry casks suit you.']
      : q.r < 45
        ? ['Light and fresh', 'Crisp, fruity and easy whiskies suit you.']
        : ['Smooth all rounder', 'Balanced, mellow whiskies suit you.'];

export function quizPicks(quiz: Quiz, all: Whisky[], disliked: (w: Whisky) => boolean, count: number) {
  const max = [600, 1200, 2500, Infinity][quiz.budget];
  const min = [0, 0, 600, 0][quiz.budget];
  const wanted = (w: Whisky) =>
    quiz.go === 'Scotch'
      ? ['Speyside', 'Highlands and Lowlands', 'Islay and Islands'].includes(region(w))
      : region(w) === quiz.go;
  return all
    .filter(isPlaced)
    .filter((w) => w.price && w.price.rand < max && w.price.rand >= min && !disliked(w))
    .map((w) => ({ w, score: distance(w, quizPoint(quiz)) - (wanted(w) ? 12 : 0) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((x) => x.w);
}
