import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { InfoButton } from '../components/InfoButton';
import { BadgeShelf } from '../components/Badges';
import { AddCopy, KeepCopy } from '../components/ListCopy';
import { MyList } from '../components/MyList';
import { TasteProfile, useTasteWords } from '../components/TasteProfile';
import { Versus } from '../components/Versus';
import { SaveStatus } from '../components/Rating';
import { pageUrl, ShareButton } from '../components/Share';
import { Grid, Rail, WhiskyCard } from '../components/ui';
import { bottlePhoto } from '../lib/images';
import { isEmptyItem, savedWhiskies } from '../lib/shelf';
import { ENOUGH, oneEach, spend } from '../lib/taste';
import { quizPoint } from '../lib/quiz';
import { brand, distance, isPlaced, matchPercent, rand, soldOut, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** The visitor's lists as a message, for WhatsApp or email. */
function listAsText(parts: [string, Whisky[]][], stars: (w: Whisky) => number | undefined) {
  return parts
    .filter(([, list]) => list.length)
    .map(([title, list]) =>
      [
        `${title}:`,
        ...list.map((w) => {
          const extra = title === 'Rated by me' ? `${stars(w)} out of 5` : w.price ? rand(w.price.rand) : '';
          return `- ${w.name}${extra ? `, ${extra}` : ''}`;
        }),
      ].join('\n'),
    )
    .join('\n\n');
}

/** Four gentle, affordable bottles from four brands, to begin with. */
function starters(all: Whisky[]) {
  const brands = new Set<string>();
  return all
    .filter((w) => isPlaced(w) && w.smoky < 30 && w.price && w.price.rand < 600 && !soldOut(w) && bottlePhoto(w))
    .sort((a, b) => a.price!.rand - b.price!.rand)
    .filter((w) => !brands.has(brand(w.name)) && brands.add(brand(w.name)))
    .slice(0, 4);
}

export function ShelfPage() {
  const { all, byKey, shelf, matchFor, quiz, likedWhiskies, disliked } = useApp();
  const tastesLike = [
    ...likedWhiskies.map((w) => ({ rich: w.rich, smoky: w.smoky, name: w.name })),
    ...(quiz ? [{ ...quizPoint(quiz), name: 'your quiz taste' }] : []),
  ];
  const avoid = all.filter(isPlaced).filter(disliked);
  const limit = Math.round(spend(shelf, byKey) / 50) * 50;
  const scored = tastesLike.length
    ? all
        .filter(isPlaced)
        .filter((w) => w.price && w.price.rand <= limit && !soldOut(w) && isEmptyItem(shelf[w.key]))
        .map((w) => {
          const near = tastesLike.reduce((a, b) => (distance(w, b) < distance(w, a) ? b : a));
          const mine = matchFor(w);
          const score = mine ?? matchPercent(w, near) - (avoid.some((d) => distance(w, d) < 12) ? 20 : 0);
          return { w, score, text: mine == null ? `${score}% match with ${near.name}` : `${score}% match for you` };
        })
        .sort((a, b) => b.score - a.score || a.w.price!.rand - b.w.price!.rand)
    : [];
  const why = new Map(scored.map((s) => [s.w.key, s.text]));
  const suggestions = oneEach(scored.map((s) => s.w), 8);
  const want = all.filter((w) => shelf[w.key]?.want);
  const have = all.filter((w) => shelf[w.key]?.have);
  const rated = all.filter((w) => shelf[w.key]?.stars);
  const taste = useTasteWords();
  const empty = !savedWhiskies(shelf, byKey).length;
  const first = useMemo(() => starters(all), [all]);

  return (
    <div className="wrap py-8 lg:py-8">
      <title>My list | Potstill</title>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h1 className="text-5xl">My list</h1>
          <InfoButton about="How My list works">
            Tap the heart on any bottle to save it here. Open a bottle to give it stars, write a note or mark it as one
            you own. On your shelf, swipe or tap a bottle to see its name and price.
          </InfoButton>
        </div>
        {!empty && (
          <ShareButton
            label="Share my list"
            title="My whisky list"
            text={listAsText([['Want to try', want], ['I own it', have], ['Rated by me', rated]], (w) => shelf[w.key]?.stars)}
            url={pageUrl()}
          />
        )}
      </div>
      <AddCopy />
      <div className="flex flex-wrap items-center gap-x-6">
        <SaveStatus />
        {!empty && <KeepCopy />}
      </div>

      {empty ? (
        <section className="mt-2 pb-7">
          <h2 className="text-3xl">Start your list</h2>
          <p className="mt-2 mb-6 max-w-prose text-lg">
            Tap the heart on a bottle you'd like to try. Open a bottle to give it stars, write a note or mark it as one
            you own. You will find them all here.
          </p>
          <Grid>
            {first.map((w) => (
              <WhiskyCard key={w.key} whisky={w} />
            ))}
          </Grid>
          <Link to="/whiskies" className="btn mt-8">
            Browse whiskeys
          </Link>
        </section>
      ) : (
        <>
          <MyList />
          <Versus className="mt-8" />
        </>
      )}

      {suggestions.length > 0 && (
        <section id="matches" className="mt-7 scroll-mt-16 border-t border-line py-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h2 className="text-3xl">Suggested for you</h2>
              <p className="mt-1 text-mute">
                {taste && (
                  <>
                    Your taste is <strong className="text-ink">{taste}</strong>.{' '}
                  </>
                )}
                Up to {rand(limit)}, going by what you like and own.
              </p>
            </div>
            {rated.length >= ENOUGH && (
              <Link to="/quiz" className="btn">
                See my taste
              </Link>
            )}
          </div>
          <div className="mt-5">
            <Rail whiskies={suggestions} label="Suggested for you" extra={(w) => why.get(w.key)!} />
          </div>
        </section>
      )}

      {(rated.length < ENOUGH || !suggestions.length) && <TasteProfile />}

      <BadgeShelf />
    </div>
  );
}
