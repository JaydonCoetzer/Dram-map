import { distillery, type Whisky } from './whisky';

/**
 * The flavour wheel, clockwise from the top left. Each family has two types, and each type takes 30 degrees.
 * `notes` finds a type in our tasting notes. `words` are what a taster might notice, and are not matched.
 */
export const FAMILIES = [
  {
    name: 'Malty',
    colour: '#6b5434',
    types: [
      {
        name: 'Cereal',
        notes: /malt|cereal|biscuit|nutty|chocolate|espresso/i,
        words: ['malted drink', 'cooked grain', 'bran', 'chocolate', 'nuts', 'roast meat', 'gravy'],
      },
      {
        name: 'Fresh fruit',
        notes: /citrus|lemon|orange|peach|banana|soft fruit|fruity|^fruit|, fruit,/i,
        words: ['tropical fruit', 'peach', 'banana', 'ripe fruit', 'citrus', 'bubblegum'],
      },
    ],
  },
  {
    name: 'Fresh',
    colour: '#2f6b3a',
    types: [
      {
        name: 'Floral',
        // Maker's Mark has a red wax seal, which is not a flavour.
        notes: /floral|heather|grassy|apple|pear|orchard|waxy|wax\./i,
        words: ['cut grass', 'apples', 'pears', 'perfume', 'heather', 'clover', 'wax'],
      },
      {
        name: 'Vegetative',
        notes: /farmyard|vegetal|moss|musty|sulphur/i,
        words: ['struck match', 'cabbage', 'sulphur', 'must', 'moss'],
      },
    ],
  },
  {
    name: 'Woody',
    colour: '#5a3a26',
    types: [
      { name: 'Wood', notes: /\boak\b|\bchar\b/i, words: ['sandalwood', 'cigar box', 'sawdust', 'resin', 'oak'] },
      { name: 'Vanilla', notes: /vanilla|creamy/i, words: ['vanilla', 'coconut', 'cream soda', 'fudge'] },
    ],
  },
  {
    name: 'Spicy',
    colour: '#a83c0e',
    types: [
      { name: 'Oily', notes: /oily|\boil\b/i, words: ['linseed', 'butter', 'cooking oil'] },
      { name: 'Spice', notes: /spic|pepper/i, words: ['cinnamon', 'ginger', 'pepper', 'tobacco', 'rubber'] },
    ],
  },
  {
    name: 'Fruity',
    colour: '#8a2f5c',
    types: [
      {
        name: 'Dried fruit',
        notes: /dried fruit|raisin|fruitcake|sherr/i,
        words: ['raisins', 'dried figs', 'mince pies', 'fruit cake'],
      },
      {
        name: 'Sweet',
        notes: /honey|toffee|caramel|sweet|sugar/i,
        words: ['honey', 'jam', 'sugar', 'toffee', 'treacle'],
      },
    ],
  },
  {
    name: 'Peaty',
    colour: '#1f5a6b',
    types: [
      {
        name: 'Smoky',
        notes: /smok|peat/i,
        words: ['bonfire', 'peat', 'smoky tea', 'kippers', 'smoked salmon', 'embers'],
      },
      { name: 'Medicinal', notes: /medicinal|iodine|seaweed|\btar\b/i, words: ['iodine', 'antiseptic', 'soap', 'tar'] },
    ],
  },
] as const;

export type Family = (typeof FAMILIES)[number];
export type FlavourType = Family['types'][number];
export const TYPES: { family: Family; type: FlavourType; angle: number }[] = FAMILIES.flatMap((family, i) =>
  family.types.map((type, j) => ({ family, type, angle: i * 60 - 30 + j * 30 })),
);

export const slug = (name: string) => name.toLowerCase().replaceAll(' ', '-');

export const hasFlavour = (w: Whisky, type: FlavourType) => type.notes.test(distillery(w)?.taste ?? '');

/** A family or a type, by its slug. A family stands for either of its types. */
export function flavour(id: string) {
  const type = TYPES.find((t) => slug(t.type.name) === id);
  if (type) return { id, name: type.type.name, family: type.family, types: [type.type], angle: type.angle + 15 };
  const i = FAMILIES.findIndex((f) => slug(f.name) === id);
  return i < 0 ? null : { id, name: FAMILIES[i].name, family: FAMILIES[i], types: [...FAMILIES[i].types], angle: i * 60 };
}
export type Flavour = NonNullable<ReturnType<typeof flavour>>;

/** Tap once to add, again to remove. A type replaces its whole family, and the other way round. */
export function togglePick(picks: Flavour[], id: string) {
  const next = flavour(id);
  if (!next) return picks;
  if (picks.some((p) => p.id === id)) return picks.filter((p) => p.id !== id);
  const whole = next.types.length > 1;
  return [...picks.filter((p) => p.family !== next.family || (!whole && p.types.length === 1)), next];
}

/** Which of the picked flavours our notes mention for this whisky. */
export const matched = (w: Whisky, picks: Flavour[]) => picks.filter((p) => p.types.some((t) => hasFlavour(w, t)));

export const flavoursOf = (w: Whisky) => TYPES.filter((t) => hasFlavour(w, t.type));
