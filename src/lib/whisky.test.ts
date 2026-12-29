import { describe, expect, it, test } from 'vitest';
import csv from '../../data/whiskies.csv?raw';
import credits from '../data/image-credits.json';
import { mergeImports, parseWhiskyTable } from './csv';
import { COLLECTIONS, fits, sortWhiskies } from './filters';
import { brandFamily, matchesSearch, mended, searchRank } from './search';
import { fame, moreLike } from './taste';
import { FAMILIES, flavoursOf, matched, slug, togglePick, TYPES } from './flavours';
import { compareWords } from './compare';
import { asked, questionsFor, quizMatches, quizPicks, scoreQuiz, STYLES } from './quiz';
import details from '../data/details.json';
import { brand, CATALOGUE, distillery, forLess, isLiqueur, isPlaced, LOCAL_STORES, matchPercent, pricedAt, region, shops, soldOut, tasteNotes, toKey, withImports, type Placed } from './whisky';

test('catalogue matches the CSV export', () => {
  const lines = csv.trim().split(/\r?\n/).slice(1);
  const cells = (l: string) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replaceAll('""', '"'));
  expect(CATALOGUE).toHaveLength(lines.length);
  const byName = new Map(CATALOGUE.map((w) => [w.name, w]));
  for (const line of lines) {
    const [name, , rich, smoky, price, shop, estimated] = cells(line);
    const w = byName.get(name)!;
    expect(w, name).toBeDefined();
    expect(w.price?.rand ?? null, name).toBe(price ? +price : null);
    expect(w.price?.shop ?? '', name).toBe(shop);
    expect(w.estimated, name).toBe(estimated === 'yes');
    for (const [mine, csv] of [[w.rich, rich], [w.smoky, smoky]] as const)
      if (csv === '' || csv === 'NaN') expect(mine, name).toBeNull();
      else expect(Math.abs(mine! - +csv), name).toBeLessThanOrEqual(0.51);
  }
});

test('every key is unique and derived from the name', () => {
  expect(new Set(CATALOGUE.map((w) => w.key)).size).toBe(CATALOGUE.length);
  for (const w of CATALOGUE) expect(toKey(w.name)).toBe(w.key);
});

test('every home page collection has bottles', () => {
  for (const c of COLLECTIONS) expect(CATALOGUE.filter((w) => fits(w, c.filters, {})).length).toBeGreaterThan(5);
});

test('bottles without a price sort last both ways', () => {
  expect(sortWhiskies(CATALOGUE, 'low', []).at(-1)!.price).toBeNull();
  expect(sortWhiskies(CATALOGUE, 'high', []).at(-1)!.price).toBeNull();
});

const KEYS = new Map(CATALOGUE.map((w) => [w.key, w]));
const nobody = () => false;

test('the quiz fits how well someone knows whisky, each question can be skipped, and every whisky fits a style', () => {
  for (const know of [undefined, 'new', 'some', 'well']) {
    const list = questionsFor(know);
    expect(list.length).toBeLessThanOrEqual(8);
    expect(list.every((q) => q.skip)).toBe(true);
    // Someone new is never asked to name a whisky.
    expect(list.some((q) => q.id === 'loves')).toBe(know !== 'new');
  }
  expect(asked({ know: 'new', loves: ['jameson'], pudding: 'cake' })).toEqual({ know: 'new', pudding: 'cake' });
  for (const w of CATALOGUE.filter((x) => !isLiqueur(x))) expect([w.name, STYLES.filter((s) => s.test(w)).length]).toEqual([w.name, 1]);
});

test('quiz matches start from the whiskeys named, within budget, and skip dislikes', () => {
  const answers = { loves: ['talisker10', 'jameson'], wild: ['laphroaig10'], smoke: 'very', curious: ['rye'], budget: '1' };
  const quiz = scoreQuiz(answers, KEYS);
  expect(quiz.wide).toBe(true);
  const m = quizMatches(quiz, CATALOGUE, nobody);
  const shown = [...m.close, ...m.curious, m.wild!].map((p) => p.w);
  expect(m.close).toHaveLength(8);
  expect(new Set(shown).size).toBe(shown.length);
  expect(shown.every((w) => w.price!.rand < 1200)).toBe(true);
  expect(shown.some((w) => ['talisker10', 'jameson', 'laphroaig10'].includes(w.key))).toBe(false);
  for (const name of ['Talisker 10', 'Jameson']) expect(m.close.map((p) => p.why)).toContain(`Close in taste to ${name}`);
  expect(m.curious.length).toBeGreaterThan(0);
  expect(m.curious.every((p) => STYLES.find((s) => s.id === 'rye')!.test(p.w))).toBe(true);
  expect(m.wild!.why).toContain('Laphroaig 10');
  const gone = m.close[0].w;
  expect(quizPicks(quiz, CATALOGUE, (w) => w === gone, 8)).not.toContain(gone);
});

test('ratings steer the quiz matches, and rated bottles are not suggested again', () => {
  const give = (stars: Record<string, number>) =>
    Object.entries(stars).map(([k, n]) => ({ w: KEYS.get(k)!, stars: n, score: n, tastes: [] }));
  const smoky = give({ laphroaig10: 5, ardbeg10: 5, jameson: 1 });
  const light = give({ laphroaig10: 1, ardbeg10: 1, jameson: 5 });
  const smoke = (rated: typeof smoky) => {
    const shown = quizMatches(scoreQuiz({}, KEYS, rated), CATALOGUE, nobody, 8, rated).close.map((p) => p.w);
    expect(shown).toHaveLength(8);
    expect(shown.some((w) => rated.some((r) => r.w === w))).toBe(false);
    return shown.reduce((t, w) => t + w.smoky, 0) / 8;
  };
  expect(smoke(smoky)).toBeGreaterThan(55);
  expect(smoke(light)).toBeLessThan(30);
});

test('no smoke means no smoke, even with a smoky favourite', () => {
  const m = quizMatches(scoreQuiz({ loves: ['laphroaig10'], wild: ['ardbeg10'], smoke: 'none' }, KEYS), CATALOGUE, nobody);
  for (const p of [...m.close, ...m.curious, ...(m.wild ? [m.wild] : [])]) expect(p.w.smoky).toBeLessThanOrEqual(30);
});

test('a pudding steers someone new, gently, and explains the pick', () => {
  const pick = (pudding: string) => quizMatches(scoreQuiz({ know: 'new', pudding, budget: '1' }, KEYS), CATALOGUE, nobody).close;
  const rich = (pudding: string) => {
    const close = pick(pudding);
    expect(close).toHaveLength(8);
    expect(close.every((p) => p.w.smoky <= 45)).toBe(true);
    return close.reduce((t, p) => t + p.w.rich, 0) / 8;
  };
  expect(rich('light')).toBeLessThan(rich('middle'));
  expect(rich('middle')).toBeLessThan(rich('cake'));
  expect(pick('cake').map((p) => p.why)).toContain('Dried fruit, like the pudding you chose');
  // With a favourite to go by, the favourite leads.
  const near = scoreQuiz({ loves: ['glenlivet12'], pudding: 'cake' }, KEYS).r;
  expect(Math.abs(near - scoreQuiz({ loves: ['glenlivet12'] }, KEYS).r)).toBeLessThan(25);
});

test('a skipped quiz and results saved by the first quiz still give bottles', () => {
  expect(quizPicks(scoreQuiz({}, KEYS), CATALOGUE, nobody, 8)).toHaveLength(8);
  const old = quizPicks({ r: 65, s: 45, budget: 0, go: 'South African' }, CATALOGUE, nobody, 8);
  expect(old).toHaveLength(8);
  expect(old.some((w) => region(w) === 'South African')).toBe(true);
});

test('reads quoted CSV, semicolons and tabs, and clamps positions', () => {
  expect(parseWhiskyTable('\uFEFFWhisky,Smoky,Rich,Cost\r\n"A ""B"", C",150,-4,$$\r\n,1,2,3\r\n')).toEqual([
    { name: 'A "B", C', s: 100, r: 0, score: '', cost: '$$', country: '', type: '' },
  ]);
  expect(parseWhiskyTable('Name;Country\nFoo;Wales')![0].country).toBe('Wales');
  expect(parseWhiskyTable('Bottle\tMeta Critic\nFoo\t8.1')![0].score).toBe('8.1');
  expect(parseWhiskyTable('Nope,Smoky\nFoo,1')).toBeNull();
});

test('imports add new bottles and enrich known ones', () => {
  const rows = parseWhiskyTable('Whisky,Smoky,Rich,Cost\nZzz Test,10,20,$\nThe Aberlour 12 Year Old,1,1,$$')!;
  const all = withImports(mergeImports(rows, rows));
  expect(all).toHaveLength(CATALOGUE.length + 1);
  expect(all.find((w) => w.name === 'Zzz Test')).toMatchObject({ rich: 20, smoky: 10, type: 'Imported' });
  const known = all.find((w) => w.key === 'aberlour12')!;
  expect(known.imported!.cost).toBe('$$');
  expect(known.price!.rand).toBe(799);
});

test('every picture belongs to a whisky and has a credit', () => {
  const names = (files: Record<string, unknown>) =>
    Object.keys(files).map((p) => p.replace(/^.*\/|\.\w+$/g, '')).sort();
  const bottles = names(import.meta.glob('../assets/bottles/*'));
  const emblems = names(import.meta.glob('../assets/emblems/*'));
  expect(bottles).toEqual([...Object.keys(credits.bottles), ...Object.values(credits.shops).flatMap((s) => s.bottles)].sort());
  expect(emblems).toEqual([...Object.keys(credits.brands), ...Object.keys(credits.emblems), ...Object.values(credits.shops).flatMap((s) => s.emblems)].sort());
  for (const b of bottles) expect(CATALOGUE.some((w) => w.key === b), b).toBe(true);
  for (const e of emblems) expect(CATALOGUE.some((w) => w.key.startsWith(e)), e).toBe(true);
});

test('bottle details belong to a whisky and name their source', () => {
  for (const [key, d] of Object.entries(details)) {
    expect(CATALOGUE.some((w) => w.key === key), key).toBe(true);
    expect(d.source === 'Potstill' ? !d.url : d.source && d.url.startsWith('https://'), key).toBeTruthy();
  }
  // A bottle's own notes win over the brand's.
  expect(flavoursOf(CATALOGUE.find((w) => w.key === 'sailorshomejourney')!).map((t) => t.type.name)).toContain('Sweet');
});

test('flavour wheel: unique names, every type has a bottle, every tasting note has a flavour', () => {
  const names = [...FAMILIES, ...TYPES.map((t) => t.type)].map((x) => slug(x.name));
  expect(new Set(names).size).toBe(names.length);
  for (const { type } of TYPES)
    expect(CATALOGUE.some((w) => flavoursOf(w).some((t) => t.type === type)), type.name).toBe(true);
  for (const w of CATALOGUE) if (distillery(w)) expect(flavoursOf(w).length, w.name).toBeGreaterThan(0);
  const flavours = (name: string) => flavoursOf(CATALOGUE.find((w) => w.name.startsWith(name))!).map((t) => t.type.name);
  expect(flavours('Laphroaig')).toEqual(['Smoky', 'Coastal']);
  expect(flavours("Maker's Mark")).toContain('Sweet');
});

test('flavour picks add up, and a type and its family replace each other', () => {
  const pick = (...ids: string[]) => ids.reduce(togglePick, [] as ReturnType<typeof togglePick>);
  const ids = (p: ReturnType<typeof pick>) => p.map((x) => x.id);
  expect(ids(pick('sweet', 'smoky'))).toEqual(['sweet', 'smoky']);
  expect(ids(pick('sweet', 'dried-fruit', 'fruity'))).toEqual(['fruity']);
  expect(ids(pick('fruity', 'sweet', 'dried-fruit'))).toEqual(['sweet', 'dried-fruit']);
  expect(ids(pick('sweet', 'sweet', 'nonsense'))).toEqual([]);
  const highlandPark = CATALOGUE.find((w) => w.name === 'Highland Park 12')!;
  expect(ids(matched(highlandPark, pick('sweet', 'smoky', 'vanilla')))).toEqual(['sweet', 'smoky']);
});

test('search finds names, flavours and regions, but not the middle of a word', () => {
  const found = (q: string) => CATALOGUE.filter((w) => matchesSearch(w, q));
  expect(found('aberlour').every((w) => w.name.includes('Aberlour'))).toBe(true);
  expect(found('Honey').length).toBeGreaterThan(5);
  expect(found('honey').every((w) => /honey/i.test(w.name + tasteNotes(w)))).toBe(true);
  expect(CATALOGUE.filter((w) => region(w) === 'South African').every((w) => matchesSearch(w, 'south african'))).toBe(true);
  expect(found('innamon')).toHaveLength(0);
});

describe('similar for less', () => {
  it('only offers close bottles that cost at least a fifth less and are not sold out', () => {
    let offers = 0;
    for (const w of CATALOGUE) {
      for (const x of forLess(w, CATALOGUE)) {
        offers++;
        expect(x.key).not.toBe(w.key);
        expect(x.price!.rand).toBeLessThanOrEqual(w.price!.rand * 0.8);
        expect(matchPercent(x as Placed, w as Placed)).toBeGreaterThanOrEqual(90);
        expect(soldOut(x)).toBe(false);
      }
    }
    expect(offers).toBeGreaterThan(100);
  });
});

test('a merged bottle keeps its old name and ratings', () => {
  const kept = CATALOGUE.find((w) => w.key === toKey('Johnnie Walker Black'));
  expect(kept?.name).toBe('Johnnie Walker Black Label');
});

test('comparing says what differs in plain words', () => {
  const [a, b] = ['talisker10', 'jameson'].map((k) => CATALOGUE.find((w) => w.key === k)!);
  expect(compareWords([a])).toEqual([]);
  const words = compareWords([a, b]).join(' ');
  expect(words).toContain('Jameson costs R');
  expect(words).toContain('Talisker 10 is the smokier one.');
  expect(words).toContain('They taste quite different.');
  // Two alike and one apart: name the one that differs.
  const three = ['talisker10', 'laphroaigoakselect', 'johnniewalkerblacklabel'].map((k) => CATALOGUE.find((w) => w.key === k)!);
  expect(compareWords(three)).toContain('Johnnie Walker Black Label is the least smoky.');
});

test('liqueurs stay off the map and out of the quiz, but search finds them', () => {
  const liqueurs = CATALOGUE.filter(isLiqueur);
  expect(liqueurs.length).toBeGreaterThan(10);
  expect(liqueurs.every((w) => !isPlaced(w) && region(w) === 'Liqueurs and flavoured' && w.details?.about)).toBe(true);
  expect(CATALOGUE.filter((w) => matchesSearch(w, 'liqueur')).length).toBeGreaterThanOrEqual(liqueurs.length);
});

test('search forgives spelling, apostrophes and extra words', () => {
  const first = (q: string) =>
    CATALOGUE.filter((w) => matchesSearch(w, q)).sort((a, b) => searchRank(a, q) - searchRank(b, q) || fame(b) - fame(a))[0]?.name;
  const wanted: Record<string, string> = {
    'jack daniels': "Jack Daniel's",
    'johnny walker black': 'Johnnie Walker Black Label',
    laphroig: 'Laphroaig 10',
    laphroi: 'Laphroaig 10',
    glenfidich: 'Glenfiddich 12',
    'The Macallan 12 year old': 'Macallan 12',
    mccallan: 'Macallan 12',
    bells: "Bell's",
    'bains whisky': "Bain's Cape Mountain",
    'makers mark': "Maker's Mark",
    lagavullin: 'Lagavulin 16',
    jamesons: 'Jameson',
    'talisker 10 yo': 'Talisker 10',
    'glen livet 12': 'Glenlivet 12',
  };
  for (const [typed, name] of Object.entries(wanted)) expect(first(typed), typed).toBe(name);
  expect(mended('laphroig')).toBe('Laphroaig');
  expect(mended('talisker')).toBe(null);
  expect(CATALOGUE.filter((w) => matchesSearch(w, 'qwertyuiop'))).toHaveLength(0);
});

test('suggestions stay near the price of the bottle and do not repeat one brand', () => {
  for (const key of ['talisker10', 'macallan18', 'jameson', 'glenfiddich12']) {
    const w = CATALOGUE.find((x) => x.key === key) as Placed;
    const list = moreLike(w, CATALOGUE);
    expect(list.length, key).toBeGreaterThanOrEqual(4);
    for (const x of list) expect(x.price!.rand, `${key}: ${x.name}`).toBeLessThanOrEqual(Math.max(w.price!.rand * 1.6, w.price!.rand + 250));
    const brands = list.map((x) => brand(x.name));
    for (const b of brands) expect(brands.filter((y) => y === b).length).toBeLessThanOrEqual(2);
  }
});

test('every bottle named in the guide is in the catalogue', () => {
  const keys = ['glenfiddich12', 'johnniewalkerblacklabel', 'monkeyshoulder', 'bainscapemountain', 'redbreast12', 'makersmark', 'aberlour12', 'glenmorangie12', 'auchentoshan12', 'laphroaig10', 'glenscotiadoublecaskrumfinish', 'talisker10', 'auchentoshanamericanoak', 'glendronach12', 'boplaas6yeartawnyportfinish', 'balvenie12doublewood'];
  expect(keys.filter((k) => !CATALOGUE.some((w) => w.key === k))).toEqual([]);
});

test('best known first: common bottles lead, names lead a name search, and a flavour is not taken for a name', () => {
  const first = (q: string) => sortWhiskies(CATALOGUE.filter((w) => matchesSearch(w, q)), 'known', [], undefined, q)[0].name;
  expect(first('')).toBe('Jameson');
  expect(first('glenfiddich 18')).toBe('Glenfiddich 18');
  expect(first('macallan')).toBe('Macallan 12');
  expect(first('irish')).toBe('Jameson');
  expect(first('honey')).not.toMatch(/^Milk/);
});

test('a brand link opens exactly the bottles it counts', () => {
  const links = new Map(CATALOGUE.map((w) => brandFamily(w, CATALOGUE)).flatMap((f) => (f ? [[`${f.name} ${f.count}`, f]] : [])));
  for (const f of links.values()) expect(CATALOGUE.filter((x) => matchesSearch(x, f.name)).length, f.name).toBe(f.count);
  const of = (key: string) => brandFamily(CATALOGUE.find((w) => w.key === key)!, CATALOGUE);
  expect(of('johnniewalkerblacklabel')?.name).toBe('Johnnie Walker');
  expect(of('highlandpark12')).toBeNull();
});

it('never piles bottles we know nothing about onto one spot of the map', () => {
  const spots = new Map<string, number>();
  for (const w of CATALOGUE.filter(isPlaced)) spots.set(`${w.rich},${w.smoky}`, (spots.get(`${w.rich},${w.smoky}`) ?? 0) + 1);
  expect(Math.max(...spots.values())).toBeLessThanOrEqual(8);
});

it('finds what Checkers lists, with or without its price', () => {
  const there = CATALOGUE.filter((w) => shops(w).includes('Checkers'));
  expect(there.length).toBeGreaterThan(90);
  expect(there.some((w) => !pricedAt(w).includes('Checkers'))).toBe(true);
  for (const store of LOCAL_STORES) expect(CATALOGUE.filter((w) => shops(w).includes(store)).length, store).toBeGreaterThan(20);
  expect(CATALOGUE.every((w) => new Set(shops(w)).size === shops(w).length)).toBe(true);
});
