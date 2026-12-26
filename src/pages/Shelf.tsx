import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BadgeShelf } from '../components/Badges';
import { TasteProfile } from '../components/TasteProfile';
import { SaveStatus } from '../components/Rating';
import { pageUrl, ShareButton } from '../components/Share';
import { Grid, WhiskyCard } from '../components/ui';
import { countFilters } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { quizPicks, quizPoint, tasteName } from '../lib/quiz';
import { brand, distance, isPlaced, matchPercent, rand, soldOut, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

function Section({ title, list, empty, notes }: { title: string; list: Whisky[]; empty: string; notes?: boolean }) {
  const { shelf } = useApp();
  return (
    <section className="border-t border-line py-9">
      <h2 className="mb-5 text-3xl">
        {title} ({list.length})
      </h2>
      {list.length ? (
        <Grid>
          {list.map((w) => {
            const note = notes ? shelf[w.key]?.note?.trim() : '';
            return (
              <div key={w.key} className="flex flex-col">
                <WhiskyCard whisky={w} className="flex-1" />
                {note && (
                  <p className="mt-2 line-clamp-3 border-t border-line pt-2 text-mute">
                    <span className="sr-only">Your note: </span>
                    {note}
                  </p>
                )}
              </div>
            );
          })}
        </Grid>
      ) : (
        <p className="text-lg text-mute">{empty}</p>
      )}
    </section>
  );
}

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
  const { all, shown, shelf, matchFor, quiz, likedWhiskies, disliked, filters, query, startSearch } = useApp();
  const tastesLike = [
    ...likedWhiskies.map((w) => ({ rich: w.rich, smoky: w.smoky, name: w.name })),
    ...(quiz ? [{ ...quizPoint(quiz), name: 'your quiz taste' }] : []),
  ];
  const avoid = all.filter(isPlaced).filter(disliked);
  const suggestions = tastesLike.length
    ? shown
        .filter(isPlaced)
        .filter((w) => w.price && !soldOut(w) && !shelf[w.key]?.stars)
        .map((w) => {
          const near = tastesLike.reduce((a, b) => (distance(w, b) < distance(w, a) ? b : a));
          const mine = matchFor(w);
          const score = mine ?? matchPercent(w, near) - (avoid.some((d) => distance(w, d) < 12) ? 20 : 0);
          return { w, score, text: mine == null ? `${score}% match with ${near.name}` : `${score}% match for you` };
        })
        .sort((a, b) => b.score - a.score || a.w.price!.rand - b.w.price!.rand)
        .slice(0, 8)
    : [];
  const want = all.filter((w) => shelf[w.key]?.want);
  const have = all.filter((w) => shelf[w.key]?.have);
  const rated = all.filter((w) => shelf[w.key]?.stars);
  const empty = !want.length && !have.length && !rated.length;
  const first = useMemo(() => starters(all), [all]);
  const narrowed = countFilters(filters) > 0 || !!query.trim();

  return (
    <div className="wrap py-8 lg:py-12">
      <title>My shelf | Potstill</title>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-5xl">My shelf</h1>
        {!empty && (
          <ShareButton
            label="Share my list"
            title="My whisky list"
            text={listAsText([['Want to try', want], ['On my shelf', have], ['Rated by me', rated]], (w) => shelf[w.key]?.stars)}
            url={pageUrl()}
          />
        )}
      </div>
      <SaveStatus />

      <TasteProfile />

      <section className="mb-10 rounded-lg bg-band p-6 sm:p-8">
        {quiz ? (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-mute">Your taste</p>
              <h2 className="text-3xl">{tasteName(quiz)[0]}</h2>
              <p className="mt-1 text-lg">{tasteName(quiz)[1]}</p>
            </div>
            <Link to="/quiz" className="btn">
              See all my matches
            </Link>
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
        <section className="pb-9">
          <h2 className="mb-5 text-3xl">Your quiz matches</h2>
          <Grid>
            {quizPicks(quiz, all, disliked, 4).map((w) => (
              <WhiskyCard key={w.key} whisky={w} />
            ))}
          </Grid>
        </section>
      )}

      {tastesLike.length > 0 && (
        <section className="border-t border-line py-9">
          <h2 className="text-3xl">Suggested for you</h2>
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
              <Grid>
                {suggestions.map(({ w, text }) => (
                  <WhiskyCard key={w.key} whisky={w} extra={text} />
                ))}
              </Grid>
            ) : (
              <p className="text-lg text-mute">Nothing fits these filters.</p>
            )}
          </div>
        </section>
      )}

      {empty ? (
        <section className="border-t border-line py-9">
          <h2 className="text-3xl">Start your shelf</h2>
          <p className="mt-2 mb-6 max-w-prose text-lg">
            Tap the heart on a bottle you'd like to try. Open a bottle to give it stars, write a note or mark it as one
            you own. They will all be kept here.
          </p>
          <Grid>
            {first.map((w) => (
              <WhiskyCard key={w.key} whisky={w} />
            ))}
          </Grid>
          <Link to="/whiskies" className="btn mt-8">
            Browse whiskies
          </Link>
        </section>
      ) : (
        <>
          <Section title="Want to try" list={want} empty="Tap the heart on any bottle to add it here." />
          <Section title="On my shelf" list={have} empty="Own a bottle? Open it and tap On my shelf." />
          <Section title="Rated by me" list={rated} empty="Open a whisky and tap a star to see it here." notes />
        </>
      )}
      <BadgeShelf />
    </div>
  );
}
