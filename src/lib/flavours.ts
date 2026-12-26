import { tasteNotes, type Whisky } from './whisky';

/**
 * The flavour wheel, clockwise from the top left. Three rings: a family, its two types, and the words of each type.
 * Every word is one our tasting notes really use, so each finds at least one bottle.
 * `notes` finds broader mentions of a type, on top of its own words.
 */
type Word = readonly [name: string, find: RegExp];
type TypeOf = { name: string; colour: string; notes: RegExp; words: readonly Word[] };
type FamilyOf = { name: string; colour: string; types: readonly [TypeOf, TypeOf] };

export const FAMILIES: readonly FamilyOf[] = [
  {
    name: 'Malty',
    colour: '#6f5333',
    types: [
      {
        name: 'Cereal',
        colour: '#8d6c42',
        notes: /malt|cereal|nutty|\boats?\b|porridge|popcorn|\bcorn\b/i,
        words: [
          ['coffee', /coffee|espresso|mocha/i],
          ['chocolate', /chocolate|cocoa|mocha/i],
          ['nuts', /\bnuts?\b|nutty|hazelnut|walnut|pecan/i],
          ['almond', /almond|marzipan/i],
          ['biscuit', /biscuit|digestive|shortbread/i],
          ['bread', /\bbread|brioche|pastry/i],
          ['barley', /barley(?! sugar)/i],
          ['malt', /\bmalt/i],
        ],
      },
      {
        name: 'Fresh fruit',
        colour: '#b5813f',
        notes: /soft fruit|stone fruit|ripe fruit|fresh fruit|fruity|^fruit|, fruit,|grape|melon|kiwi/i,
        words: [
          ['tropical fruit', /tropical|pineapple|mango/i],
          ['banana', /banana/i],
          ['peach', /peach|apricot|nectarine/i],
          ['berries', /berr(y|ies)|currant/i],
          ['cherry', /cherr(y|ies)/i],
          ['orange', /orange|mandarin|marmalade/i],
          ['lemon', /lemon|\blime\b/i],
          ['citrus', /citrus|grapefruit/i],
        ],
      },
    ],
  },
  {
    name: 'Fresh',
    colour: '#2f6b3a',
    types: [
      {
        name: 'Floral',
        colour: '#4d8a49',
        notes: /floral|orchard/i,
        words: [
          ['apple', /\bapples?\b/i],
          ['pear', /\bpears?\b/i],
          ['flowers', /flower|perfume|jasmine|lavender/i],
          ['rose', /\broses?\b/i],
          ['honeysuckle', /honeysuckle/i],
          ['blossom', /blossom/i],
          ['heather', /heather/i],
        ],
      },
      {
        name: 'Herbal',
        colour: '#33695a',
        notes: /herbal|farmyard|vegetal|sulphur/i,
        words: [
          ['cut grass', /\bgrass|\bhay\b/i],
          ['herbs', /\bherbs?\b/i],
          ['mint', /\bmint\b|menthol|peppermint/i],
          ['eucalyptus', /eucalyptus/i],
          ['pine', /\bpine\b/i],
          ['tea', /\btea\b/i],
          ['earth', /\bearthy?\b|\bmoss|musty/i],
        ],
      },
    ],
  },
  {
    name: 'Woody',
    colour: '#553725',
    types: [
      {
        name: 'Wood',
        colour: '#6a4a37',
        notes: /\bwoody\b/i,
        words: [
          ['oak', /\boak\b/i],
          ['charred oak', /\bchar\b|charred/i],
          ['cedar', /cedar|cigar box/i],
          ['sandalwood', /sandalwood/i],
          ['resin', /\bresin/i],
          ['leather', /leather/i],
          ['tobacco', /tobacco|\bcigars?\b(?! box)/i],
        ],
      },
      {
        name: 'Vanilla',
        colour: '#94815c',
        notes: /creamy/i,
        words: [
          ['vanilla', /vanilla/i],
          ['cream', /\bcream\b/i],
          ['custard', /custard|br[uû]l[eé]e/i],
          ['coconut', /coconut/i],
          ['fudge', /fudge/i],
          ['butterscotch', /butterscotch/i],
          ['marshmallow', /marshmallow/i],
        ],
      },
    ],
  },
  {
    name: 'Spicy',
    colour: '#a8480f',
    types: [
      {
        name: 'Oily',
        colour: '#cf8f2f',
        notes: /\boils?\b/i,
        words: [
          ['butter', /\bbutter(y|ed)?\b/i],
          ['oil', /oily|\boil\b/i],
          ['linseed', /linseed/i],
          // Maker's Mark has a red wax seal, which is not a flavour.
          ['wax', /waxy|\bwax\b(?! seal)/i],
        ],
      },
      {
        name: 'Spice',
        colour: '#b8452a',
        notes: /spic/i,
        words: [
          ['cinnamon', /cinnamon/i],
          ['ginger', /\bginger/i],
          ['pepper', /\bpepper\b|peppery/i],
          ['clove', /\bcloves?\b/i],
          ['nutmeg', /nutmeg/i],
          ['liquorice', /liquorice/i],
          ['aniseed', /aniseed/i],
        ],
      },
    ],
  },
  {
    name: 'Fruity',
    colour: '#8a2f5c',
    types: [
      {
        name: 'Dried fruit',
        colour: '#8f2f43',
        notes: /dried fruit|dark fruit/i,
        words: [
          ['fruit cake', /fruit ?cake|christmas|mince pie/i],
          ['sherry', /sherr/i],
          ['prune', /prune/i],
          ['plum', /\bplums?\b/i],
          ['date', /\bdates?\b(?! from)/i],
          ['fig', /\bfigs?\b/i],
          ['raisin', /raisin|sultana/i],
        ],
      },
      {
        name: 'Sweet',
        colour: '#a8487a',
        notes: /sweet(?! spice)/i,
        words: [
          ['jam', /\bjam\b/i],
          ['treacle', /treacle|molasses/i],
          ['syrup', /syrup/i],
          ['sugar', /sugar/i],
          ['caramel', /caramel/i],
          ['toffee', /toffee/i],
          ['honey', /\bhoney(comb)?\b/i],
        ],
      },
    ],
  },
  {
    name: 'Peaty',
    colour: '#1f5a6b',
    types: [
      {
        name: 'Smoky',
        colour: '#475257',
        notes: /smok/i,
        words: [
          ['peat', /\bpeat/i],
          ['wood smoke', /wood smoke|oak smoke/i],
          ['bonfire', /bonfire|campfire/i],
          ['embers', /embers/i],
          ['ash', /\bash\b/i],
          ['smoked meat', /bacon|smoked meat|barbecue|\bham\b/i],
        ],
      },
      {
        name: 'Coastal',
        colour: '#2b7683',
        notes: /medicinal smoke|coastal|maritime/i,
        words: [
          ['sea salt', /\bsalt\b|\bsalty\b|\bbrin[ey]/i],
          ['sea air', /\bsea\b(?! salt)|maritime|coastal/i],
          ['seaweed', /seaweed/i],
          ['iodine', /iodine/i],
          ['antiseptic', /antiseptic|medicinal/i],
          ['tar', /\btar\b/i],
        ],
      },
    ],
  },
];

export type Family = FamilyOf;
export type FlavourType = TypeOf;
export const TYPES: { family: Family; type: FlavourType; angle: number }[] = FAMILIES.flatMap((family, i) =>
  family.types.map((type, j) => ({ family, type, angle: i * 60 - 30 + j * 30 })),
);

export const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');

/** Two types got clearer names. Saved ratings and old links may still hold the first ones. */
const RENAMED: Record<string, string> = { vegetative: 'herbal', medicinal: 'coastal' };
export const typeId = (id: string) => RENAMED[id] ?? id;

const inType = (type: FlavourType, notes: string) => type.notes.test(notes) || type.words.some(([, find]) => find.test(notes));
export const hasFlavour = (w: Whisky, type: FlavourType) => inType(type, tasteNotes(w));

export type Flavour = {
  id: string;
  name: string;
  family: Family;
  /** Both types for a family, or else just the one. */
  types: FlavourType[];
  /** Set for a single word from the outer ring. */
  word?: string;
  /** What holds this slice: its family, and its type for a word. */
  inside: string[];
  /** Where the middle of its slice is, in degrees clockwise from the top. */
  angle: number;
  find: (notes: string) => boolean;
};

const WHEEL = new Map<string, Flavour>();
for (const [i, family] of FAMILIES.entries()) {
  const top = slug(family.name);
  WHEEL.set(top, {
    id: top,
    name: family.name,
    family,
    types: [...family.types],
    inside: [],
    angle: i * 60,
    find: (notes) => family.types.some((t) => inType(t, notes)),
  });
}
for (const { family, type, angle } of TYPES) {
  const id = slug(type.name);
  const top = slug(family.name);
  WHEEL.set(id, { id, name: type.name, family, types: [type], inside: [top], angle: angle + 15, find: (n) => inType(type, n) });
  type.words.forEach(([word, find], k) =>
    WHEEL.set(wordId(type, word), {
      id: wordId(type, word),
      name: word[0].toUpperCase() + word.slice(1),
      family,
      types: [type],
      word,
      inside: [top, id],
      angle: angle + (30 / type.words.length) * (k + 0.5),
      find: (n) => find.test(n),
    }),
  );
}

/** A word's own id, such as "sweet.honey". */
export function wordId(type: FlavourType, word: string) {
  return `${slug(type.name)}.${slug(word)}`;
}

/** Any slice of the wheel by its id: a family, a type or a word. */
export const flavour = (id: string) => WHEEL.get(typeId(id)) ?? null;
export const wordsOf = (type: FlavourType) => type.words.map(([word]) => WHEEL.get(wordId(type, word))!);

/** Tap once to add, again to remove. A slice takes the place of whatever it is inside, and of whatever is inside it. */
export function togglePick(picks: Flavour[], id: string) {
  const next = flavour(id);
  if (!next) return picks;
  if (picks.includes(next)) return picks.filter((p) => p !== next);
  return [...picks.filter((p) => !p.inside.includes(next.id) && !next.inside.includes(p.id)), next];
}

/** Which of the picked flavours our notes mention for this whisky. */
export const matched = (w: Whisky, picks: Flavour[]) => {
  const notes = tasteNotes(w);
  return picks.filter((p) => p.find(notes));
};

export const flavoursOf = (w: Whisky) => TYPES.filter((t) => hasFlavour(w, t.type));
