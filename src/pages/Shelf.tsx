import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { InfoButton } from '../components/InfoButton';
import { BadgeShelf } from '../components/Badges';
import { MyList } from '../components/MyList';
import { TasteProfile } from '../components/TasteProfile';
import { SaveStatus } from '../components/Rating';
import { pageUrl, ShareButton } from '../components/Share';
import { Grid, Rail, WhiskyCard } from '../components/ui';
import { countFilters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { isEmptyItem, savedWhiskies } from '../lib/shelf';
import { oneEach, spend } from '../lib/taste';
import { quizPicks, quizPoint, tasteName } from '../lib/quiz';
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
  const { all, byKey, shown, shelf, matchFor, rated: ratings, quiz, likedWhiskies, disliked, filters, query, startSearch } = useApp();
  const tastesLike = [
    ...likedWhiskies.map((w) => ({ rich: w.rich, smoky: w.smoky, name: w.name })),
    ...(quiz ? [{ ...quizPoint(quiz), name: 'your quiz taste' }] : []),
  ];
  const avoid = all.filter(isPlaced).filter(disliked);
  const limit = Math.round(spend(shelf, byKey) / 50) * 50;
  const scored = tastesLike.length
    ? shown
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
  const empty = !savedWhiskies(shelf, byKey).length;
  const first = useMemo(() => starters(all), [all]);
  const narrowed = countFilters(filters) > 0 || !!query.trim();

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
      <SaveStatus />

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
        <MyList />
      )}

      {tastesLike.length > 0 && (
        <section id="matches" className="mt-7 scroll-mt-16 border-t border-line py-7">
          <h2 className="text-3xl">Suggested for you</h2>
          <p className="mt-1 text-mute">Up to {rand(limit)}, going by what you like and own.</p>
          {narrowed && (
            <p className="mt-1">
              Only showing bottles that fit your search and filters.{' '}
              <button className="link min-h-11" onClick={() => startSearch()}>
                Clear them
              </button>
            </p>
          )}
          <div className="mt-5">
            {suggestions.length ? (
              <Rail whiskies={suggestions} label="Suggested for you" extra={(w) => why.get(w.key)!} />
            ) : (
              <p className="text-lg text-mute">Nothing fits these filters.</p>
            )}
          </div>
        </section>
      )}

      <TasteProfile />

      <section className="mb-10 rounded-lg bg-band p-6 sm:p-8">
        {quiz ? (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-mute">Your taste</p>
              <h2 className="text-3xl">{tasteName(quiz)[0]}</h2>
              <p className="mt-1 text-lg">{tasteName(quiz)[1]}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/quiz" className="btn">
                See all my matches
              </Link>
              <Link to="/quiz" state={{ redo: true }} className="btn">
                Take the quiz again
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 className="text-3xl">Tell us your taste</h2>
              <p className="mt-1 text-lg">Ten easy questions, no whisky knowledge needed.</p>
            </div>
            <Link to="/quiz" className="btn btn-main">
              Take the taste quiz
            </Link>
          </div>
        )}
      </section>

      {quiz && (
        <section className="pb-7">
          <h2 className="mb-5 text-3xl">Your quiz matches</h2>
          <Grid>
            {quizPicks(quiz, all, disliked, 4, ratings).map((w) => (
              <WhiskyCard key={w.key} whisky={w} />
            ))}
          </Grid>
        </section>
      )}

      <BadgeShelf />
    </div>
  );
}
