import { flavour, hasFlavour, slug, TYPES, wordsOf, type Flavour } from './flavours';
import { quizFlavours, type Quiz } from './quiz';
import { ENOUGH, profileOf, type Rated } from './taste';
import { CATALOGUE, tasteNotes } from './whisky';

export type TasteStory = {
  /** The flavours they lean towards, strongest first. */
  likes: Flavour[];
  avoids: Flavour[];
  /** Plain sentences that say why. */
  says: string[];
  from: 'ratings' | 'quiz' | 'both';
};

const noted = CATALOGUE.filter((w) => tasteNotes(w));
/** How common a flavour is among all bottles, so one that nearly every whisky has does not look like a taste. */
const usual = new Map(TYPES.map(({ type }) => [slug(type.name), noted.filter((w) => hasFlavour(w, type)).length / noted.length]));
const common = (f: Flavour) => noted.filter((w) => f.find(tasteNotes(w))).length / noted.length;

export const listed = (words: string[], join = 'and') =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${join} ${words.at(-1)}`;

/** What someone's stars and quiz answers say about the flavours they enjoy. Null when there is too little to go on. */
export function tasteStory(rated: Rated[], quiz: Quiz | null): TasteStory | null {
  const loved = rated.filter((r) => r.stars >= 4).sort((a, b) => b.stars - a.stars);
  const not = rated.filter((r) => r.stars <= 2);
  const share = (list: Rated[], id: string) => (list.length ? list.filter((r) => r.tastes.includes(id)).length / list.length : 0);
  const byStars =
    loved.length < 2
      ? []
      : TYPES.map(({ type }) => slug(type.name))
          .map((id) => ({ id, share: share(loved, id), lead: share(loved, id) - usual.get(id)! * 0.6 - share(not, id) * 0.4 }))
          .filter((x) => x.share * loved.length >= 2 && x.share >= 0.34 && x.lead > 0)
          .sort((a, b) => b.lead - a.lead)
          .slice(0, 3)
          .map((x) => x.id);
  const byQuiz = quizFlavours(quiz).map(slug);
  const ids = [...new Set([...byStars, ...byQuiz])].slice(0, 4);
  if (!ids.length) return null;

  const says: string[] = [];
  if (loved.length > 1) {
    // Single words from the notes that keep coming back, the unusual ones first when they tie.
    const words = TYPES.flatMap(({ type }) => wordsOf(type))
      .map((f) => ({ f, n: loved.filter((r) => f.find(tasteNotes(r.w))).length }))
      .filter((x) => x.n > 1)
      .sort((a, b) => b.n - a.n || common(a.f) - common(b.f))
      .slice(0, 2);
    if (words.length) {
      const [a, b] = words;
      const word = a.f.word![0].toUpperCase() + a.f.word!.slice(1);
      says.push(
        `${word} comes up in ${a.n} of the ${loved.length} whiskeys you like${b ? `, and ${b.f.word} in ${b.n}` : ''}.`,
      );
    }
    says.push(`Your highest rated: ${listed(loved.slice(0, 3).map((r) => r.w.name))}.`);
  }
  const { smoke, avoids } = profileOf(rated);
  if (rated.length >= ENOUGH) says.push(smoke);
  const from = byStars.length ? (byQuiz.length ? 'both' : 'ratings') : 'quiz';
  const find = (list: string[]) => list.map((id) => flavour(id)).filter((f): f is Flavour => !!f);
  return {
    likes: find(ids),
    avoids: rated.length >= ENOUGH ? find(avoids.map((a) => a.slug).filter((id) => !ids.includes(id))) : [],
    says,
    from,
  };
}
