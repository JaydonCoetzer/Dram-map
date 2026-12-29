import detailData from '../data/details.json';
import distilleryData from '../data/distilleries.json';
import whiskyData from '../data/whiskies.json';

export type Price = { rand: number; shop: string; note?: string };
export type Imported = {
  name: string;
  /** Smoky, 0 to 100 */
  s: number | null;
  /** Rich, 0 to 100 */
  r: number | null;
  score: string;
  cost: string;
  country: string;
  type: string;
};
/** Notes for one exact bottle. `source` says who the tasting notes come from. */
export type Details = {
  about?: string;
  strength?: string;
  size?: string;
  nose?: string;
  palate?: string;
  finish?: string;
  source: string;
  url: string;
};
export type Whisky = {
  key: string;
  name: string;
  type: string;
  rich: number | null;
  smoky: number | null;
  /** True when the map position is a judgement, not read from a chart. */
  estimated: boolean;
  /** Set where the name alone does not say it. See region(). */
  region?: string;
  /** Raw [rich, smoky] positions as read from the two source charts. */
  charts?: { a: number[] | null; b: number[] | null };
  price: Price | null;
  chains: Price[];
  /** Checkers lists it on its website. We know that much, but not always its price. */
  checkers?: boolean;
  /** Other walk-in stores that list it, again without a price. */
  stores?: string[];
  imported?: Imported;
  details?: Details;
};
export type Distillery = { prefix: string; founded: string; place: string; history: string; taste: string };
export type Placed = Whisky & { rich: number; smoky: number };
export type Point = { rich: number; smoky: number };

const details = detailData as Record<string, Details>;
export const CATALOGUE = (whiskyData as Whisky[]).map((w) => (details[w.key] ? { ...w, details: details[w.key] } : w));
export const DISTILLERIES = distilleryData as Distillery[];

const bareName = (name: string) => name.replace(/^The /, '');

/** Bottles that were once listed twice. Old links and ratings lead to the one that stayed. */
export const MERGED: Record<string, string> = {
  johnniewalkerblack: 'johnniewalkerblacklabel',
  jimbeamwhitelabel: 'jimbeam',
  bruichladdichclassicladdie: 'bruichladdichladdieclassic',
};

/** Turns a bottle name into a stable id: "The Macallan 12 Year Old" and "Macallan 12" share one. */
export const toKey = (name: string) => {
  const key = name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/^the /, '')
    .replace(/(\d+)\s*(yo|year old|years old)\b/g, '$1')
    .replace(/[^a-z0-9]/g, '');
  return MERGED[key] ?? key;
};

export const isPlaced = (w: Whisky): w is Placed => w.rich != null && w.smoky != null;

export const brand = (name: string) =>
  bareName(name)
    .toLowerCase()
    .split(' ')
    .slice(0, /^(glen|loch|old|port|isle|the(?! inventer)|private|three|new|copper) /i.test(name) ? 2 : 1)
    .join(' ');

export const rand = (value: number) =>
  'R' + value.toLocaleString('en-US', { minimumFractionDigits: value % 1 ? 2 : 0 });

/* ---------- groups ---------- */

export const REGIONS = [
  { name: 'Speyside', colour: '#e8962e' },
  { name: 'Highlands and Lowlands', colour: '#8faa2c' },
  { name: 'Islay and Islands', colour: '#22a3c4' },
  { name: 'Irish', colour: '#27a35a' },
  { name: 'American', colour: '#e04f66' },
  { name: 'South African', colour: '#4a76ee' },
  { name: 'Japanese', colour: '#a566dc' },
  { name: 'Rest of the world', colour: '#b9783f' },
  { name: 'Blends and other', colour: '#8b919e' },
  { name: 'Liqueurs and flavoured', colour: '#c0579b' },
] as const;

const SPEYSIDE =
  /^(aberlour|balvenie|benriach|benromach|cragganmore|glenfiddich|glenlivet|glenfarclas|glen grant|glen rothes|glenrothes|macallan|the macallan|mortlach|glenallachie|tamdhu|tamnavulin|linkwood|speyburn|singleton|auchroisk|convalmore|aberargie|knockando|cardhu|strathisla|longmorn|glen elgin|glenburgie)/i;
const ISLANDS =
  /^(ardbeg|bowmore|bruichladdich|bunnahabhain|caol ila|lagavulin|laphroaig|octomore|port charlotte|port ellen|kilchoman|talisker|highland park|jura|isle of|ledaig|tobermory|arran|scapa|smokehead)/i;
const HIGHLANDS =
  /^(ancnoc|ardmore|auchentoshan|balblair|ben nevis|brora|clynelish|dalmore|dalwhinnie|deanston|edradour|glen garioch|glen ord|glen scotia|glengoyne|glenkinchie|glenmorangie|highland|holyrood|loch lomond|inchmurrin|oban|old pulteney|rosebank|springbank|tomatin|littlemill|glenlochy|aberfeldy|glendronach)/i;

export function region(w: Whisky): string {
  if (w.region) return w.region;
  if (['Irish', 'American', 'South African', 'Japanese'].includes(w.type)) return w.type;
  if (['Taiwanese', 'Chinese', 'Indian', 'Israeli', 'Welsh', 'English'].includes(w.type)) return 'Rest of the world';
  const name = bareName(w.name);
  if (SPEYSIDE.test(name)) return 'Speyside';
  if (ISLANDS.test(name)) return 'Islay and Islands';
  if (HIGHLANDS.test(name)) return 'Highlands and Lowlands';
  return 'Blends and other';
}

export const PRICE_BANDS = [
  { name: 'Under R600', colour: '#27a35a', test: (p?: number) => p != null && p < 600 },
  { name: 'R600 to R1,200', colour: '#4a76ee', test: (p?: number) => p != null && p >= 600 && p < 1200 },
  { name: 'R1,200 to R2,500', colour: '#e8962e', test: (p?: number) => p != null && p >= 1200 && p < 2500 },
  { name: 'R2,500 and up', colour: '#e04f66', test: (p?: number) => p != null && p >= 2500 },
  { name: 'No price', colour: '#8b919e', test: (p?: number) => p == null },
] as const;
export const priceBand = (w: Whisky): string => PRICE_BANDS.find((b) => b.test(w.price?.rand))!.name;

export const SMOKE_LEVELS = [
  { name: 'Gentle', colour: '#e8b52e' },
  { name: 'Some smoke', colour: '#e0702f' },
  { name: 'Smoky', colour: '#7a5cd0' },
] as const;
export const smokeLevel = (w: Whisky) =>
  !isPlaced(w) ? null : w.smoky > 66 ? 'Smoky' : w.smoky > 40 ? 'Some smoke' : 'Gentle';
export const bodyLevel = (w: Whisky) =>
  !isPlaced(w) ? null : w.rich > 66 ? 'Rich' : w.rich > 40 ? 'Medium' : 'Light';

/** "Gentle, medium" or "Not placed" when the whisky has no map position. */
export const styleWords = (w: Whisky) =>
  isPlaced(w) ? `${smokeLevel(w)}, ${bodyLevel(w)!.toLowerCase()}` : 'Not placed';

export function age(w: Whisky): number | null {
  const m = w.name.replace(/(No\.? ?|#)\d+/g, '').match(/\b([3-9]|[1-4]\d)\b(?!\.)/);
  return m ? +m[1] : null;
}
export const AGE_BANDS = ['No age shown', '10 years or less', '11 to 15 years', '16 years and up'];
export function ageBand(w: Whisky) {
  const a = age(w);
  return a == null ? AGE_BANDS[0] : a <= 10 ? AGE_BANDS[1] : a <= 15 ? AGE_BANDS[2] : AGE_BANDS[3];
}

/** The shop had none left when we checked, and nobody else we know of sells it. */
export const soldOut = (w: Whisky) => !!w.price?.note?.startsWith('sold out') && !w.chains.length;

/** The shops whose price we have. */
export const pricedAt = (w: Whisky) => [w.price?.shop, ...w.chains.map((c) => c.shop)].filter((s): s is string => !!s);
export const shops = (w: Whisky) => [...new Set([...pricedAt(w), ...(w.checkers ? ['Checkers'] : []), ...(w.stores ?? [])])];
/** Liquor stores found all over the country. */
export const LOCAL_STORES = ['Checkers', 'Pick n Pay', 'TOPS at SPAR', 'Liquor City', 'Ultra Liquors', 'Makro'];

export const distillery = (w: Whisky) =>
  DISTILLERIES.find((d) => bareName(w.name).toLowerCase().startsWith(d.prefix.toLowerCase()));

export const TASTES: [string, RegExp][] = [
  ['Sweet', /sweet|honey|toffee|caramel/i],
  ['Fruity', /fruit|apple|banana|citrus|orange|berr|pear|plum/i],
  ['Vanilla', /vanilla/i],
  ['Spicy', /spic|pepper|cinnamon|ginger/i],
  ['Nutty or chocolate', /nut|almond|chocolate|cocoa/i],
  ['Smoky', /smok|peat/i],
];
/** What this bottle tastes like: its own tasting notes when we have them, otherwise the brand's. */
export const tasteNotes = ({ details: d, ...w }: Whisky) =>
  d?.nose || d?.palate || d?.finish
    ? [d.nose, d.palate, d.finish].filter(Boolean).join(' ')
    : (distillery(w)?.taste ?? '');
export function tastes(w: Whisky) {
  const notes = tasteNotes(w);
  return notes ? TASTES.filter(([, re]) => re.test(notes)).map(([name]) => name) : [];
}

/** Sweetened or flavoured, so it has no place among the whiskeys on the map or in the quiz. */
export const isLiqueur = (w: Whisky) => w.type === 'Liqueur';

export const howToServe = (w: Whisky) =>
  isLiqueur(w)
    ? /cream/i.test(w.name)
      ? 'Cold, over ice or in coffee.'
      : 'Cold, over ice, or in a long drink.'
    :   (w.smoky ?? 0) > 66
    ? 'Neat, then add a few drops of water to open up the smoke.'
    : w.type === 'Blend' || w.type === 'American' || (w.rich ?? 100) < 40
      ? 'Good over ice or in a highball with soda and lemon.'
      : 'Neat in a tulip glass, a splash of water if it feels sharp.';

/** Two or three letters for the badge on the map. */
export function badge(w: Whisky) {
  const parts = bareName(w.name)
    .split(/[\s'-]+/)
    .filter((x) => /^[a-z]/i.test(x));
  const twoWords = brand(w.name).split(' ').length > 1 && parts[1];
  return (twoWords ? parts[0][0] + parts[1][0] : (parts[0] || w.name).slice(0, 3)).toUpperCase();
}

/* ---------- closeness ---------- */

export const distance = (a: Point, b: Point) => Math.hypot(a.rich - b.rich, a.smoky - b.smoky);
export const matchPercent = (a: Point, b: Point) => Math.max(0, Math.round(100 - distance(a, b) * 1.4));
/** Distance to the nearest anchor. 999 means "cannot tell", so it sorts last. */
export const nearest = (w: Whisky, anchors: Point[]) =>
  isPlaced(w) && anchors.length ? Math.min(...anchors.map((a) => distance(w, a))) : 999;

/** Bottles that taste close to this one and cost at least a fifth less. Closest first. */
export const forLess = (w: Whisky, all: Whisky[], most = 4) => {
  if (!isPlaced(w) || !w.price) return [];
  const limit = w.price.rand * 0.8;
  return all
    .filter(isPlaced)
    .filter((x) => x.key !== w.key && x.price && x.price.rand <= limit && !soldOut(x) && matchPercent(x, w) >= 90)
    .sort((a, b) => distance(a, w) - distance(b, w))
    .slice(0, most);
};

/* ---------- imported rows ---------- */

export function withImports(imports: Imported[]): Whisky[] {
  if (!imports.length) return CATALOGUE;
  const map = new Map(CATALOGUE.map((w) => [w.key, w]));
  for (const row of imports) {
    const key = toKey(row.name);
    if (!key) continue;
    const known = map.get(key);
    const both = row.r != null && row.s != null;
    map.set(
      key,
      known
        ? { ...known, imported: row }
        : {
            key,
            name: row.name,
            type: 'Imported',
            rich: both ? row.r : null,
            smoky: both ? row.s : null,
            estimated: false,
            price: null,
            chains: [],
            imported: row,
          },
    );
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
