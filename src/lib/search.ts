import { brand, CATALOGUE, region, tasteNotes, type Whisky } from './whisky';

/** Lower case, without accents, apostrophes or "Year Old", so "Jack Daniel's" and "jack daniels" are the same. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’`]/g, '')
    .toLowerCase()
    // "D.E.W." and "DEW" are the same word.
    .replace(/\b(?:[a-z]\.){2,}/g, (x) => x.replaceAll('.', ''))
    .replace(/(\d+)\s*(yo|yrs?|years?)(\s+old)?\b/g, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

type Words = { name: string[]; /** Neighbouring words run together, for "lochlomond". */ joined: string[]; about: string };
const cache = new WeakMap<Whisky, Words>();
function wordsOf(w: Whisky): Words {
  let found = cache.get(w);
  if (!found) {
    const name = plain(w.name);
    // The first sentence says what it is: "A 12 year old single malt from Campbeltown."
    const kind = w.details?.about?.split('. ')[0] ?? '';
    const parts = name.split(' ');
    found = { name: parts, joined: parts.slice(1).map((n, i) => parts[i] + n), about: ` ${plain(`${region(w)} ${kind} ${tasteNotes(w)}`)}` };
    cache.set(w, found);
  }
  return found;
}

/** Longer words also find flavours and places, such as "honey" or "Islay". Only from the start of a word. */
function has(w: Words, word: string) {
  if (/^\d+$/.test(word)) return w.name.some((n) => (word.length === 2 ? n === word : n.startsWith(word)));
  if (word.length < 4) return w.name.some((n) => n.startsWith(word));
  return w.name.some((n) => n.includes(word)) || w.joined.includes(word) || w.about.includes(` ${word}`);
}

/** How many letters to add, drop or change to turn one word into the other. */
function slips(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Every word in a bottle name, and how many bottles use it. */
let known: Map<string, number> | null = null;
function vocabulary() {
  if (!known) {
    known = new Map();
    for (const w of CATALOGUE) for (const n of wordsOf(w).name) if (n.length > 3 && !/\d/.test(n)) known.set(n, (known.get(n) ?? 0) + 1);
  }
  return known;
}

function mend(word: string) {
  if (word.length < 4 || /\d/.test(word) || CATALOGUE.some((w) => has(wordsOf(w), word))) return word;
  const most = word.length < 6 ? 1 : 2;
  let best = { word, cost: Infinity };
  for (const [name, times] of vocabulary()) {
    if (name[0] !== word[0]) continue;
    // Half-typed names count too: "laphroi" is on its way to Laphroaig.
    const off = Math.min(slips(word, name), word.length > 5 && name.length > word.length ? slips(word, name.slice(0, word.length)) + 0.5 : 9);
    if (off > most) continue;
    const cost = off + Math.abs(name.length - word.length) / 10 - Math.min(times, 9) / 1000;
    if (cost < best.cost) best = { word: name, cost };
  }
  return best.word;
}

/** Short names and common spellings that no label uses. */
const ALSO: Record<string, string> = { jd: 'jack daniels', jw: 'johnnie walker', smokey: 'smoky', spicey: 'spicy' };
const FILLER = new Set(['whisky', 'whiskey', 'whiskies', 'whiskeys', 'the', 'and', 'a', 'of', 'from', 'with']);
const queries = new Map<string, string[]>();
function parse(query: string) {
  let words = queries.get(query);
  if (!words) {
    const typedWords = plain(query).split(' ').filter(Boolean);
    const all = typedWords.flatMap((x) => ALSO[x]?.split(' ') ?? x);
    const useful = all.filter((x) => !FILLER.has(x));
    words = (useful.length ? useful : all).map(mend);
    if (queries.size > 200) queries.clear();
    queries.set(query, words);
  }
  return words;
}

/** Every word must fit, in any order. Names may be misspelt. */
export const matchesSearch = (w: Whisky, query: string) => {
  const words = parse(query);
  if (!words.length || /^(whisk(e?y|e?ys|ies))$/.test(words.join(''))) return true;
  const own = wordsOf(w);
  return words.every((x) => has(own, x));
};

/** What we looked for instead, when a word was not spelt the way the label has it. */
export function mended(query: string): string | null {
  const words = parse(query);
  const typed = plain(query).split(' ').filter((x) => x && !FILLER.has(x));
  return words.length === typed.length && words.some((x, i) => x !== typed[i] && !ALSO[typed[i]])
    ? words.map((x) => x[0].toUpperCase() + x.slice(1)).join(' ')
    : null;
}

/** The rank of a bottle that only has the words in its region or tasting notes. */
export const MENTIONED = 3;

/** Lower is a better hit: the name itself, then names that start with it, then names that hold it, then flavours. */
export function searchRank(w: Whisky, query: string) {
  const words = parse(query);
  const q = words.join(' ');
  const { name } = wordsOf(w);
  const full = name.filter((n) => n !== 'the').join(' ');
  if (full === q) return 0;
  if (full.startsWith(q)) return 1;
  return words.every((x) => name.some((n) => n.includes(x))) ? 2 : MENTIONED;
}

/** The brand as its bottles spell it. Null for one or two bottles, or when a search for the name would find other brands too. */
export function brandFamily(w: Whisky, all: Whisky[]) {
  if (w.imported) return null;
  const names = all.filter((x) => !x.imported && brand(x.name) === brand(w.name)).map((x) => x.name.split(' '));
  const first = names[0] ?? [];
  let n = 0;
  while (n < first.length && names.every((x) => x[n] === first[n])) n++;
  const name = first.slice(0, n).join(' ');
  if (names.length < 3 || !name) return null;
  const count = all.filter((x) => matchesSearch(x, name)).length;
  return count === names.length ? { name, count } : null;
}
