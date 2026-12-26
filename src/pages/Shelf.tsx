import { Link } from 'react-router-dom';
import { SaveStatus } from '../components/Rating';
import { Grid, WhiskyCard } from '../components/ui';
import { countFilters } from '../lib/filters';
import { quizPicks, quizPoint, tasteName } from '../lib/quiz';
import { distance, isPlaced, matchPercent, type Whisky } from '../lib/whisky';
import { useApp } from '../state/AppState';

function Section({ title, list, empty, notes }: { title: string; list: Whisky[]; empty: string; notes?: boolean }) {
  const { shelf } = useApp();
  return (
    <section className="border-t border-line py-9">
      <h2 className="mb-5 text-2xl font-extrabold">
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

export function ShelfPage() {
  const { all, shown, shelf, quiz, likedWhiskies, disliked, filters, query, startSearch } = useApp();
  const tastesLike = [
    ...likedWhiskies.map((w) => ({ rich: w.rich, smoky: w.smoky, name: w.name })),
    ...(quiz ? [{ ...quizPoint(quiz), name: 'your quiz taste' }] : []),
  ];
  const avoid = all.filter(isPlaced).filter(disliked);
  const suggestions = tastesLike.length
    ? shown
        .filter(isPlaced)
        .filter((w) => w.price && !shelf[w.key]?.stars)
        .map((w) => {
          const near = tastesLike.reduce((a, b) => (distance(w, b) < distance(w, a) ? b : a));
          const score = matchPercent(w, near) - (avoid.some((d) => distance(w, d) < 12) ? 20 : 0);
          return { w, near, score };
        })
        .sort((a, b) => b.score - a.score || a.w.price!.rand - b.w.price!.rand)
        .slice(0, 8)
    : [];
  const narrowed = countFilters(filters) > 0 || !!query.trim();

  return (
    <div className="wrap py-8 lg:py-12">
      <h1 className="text-4xl font-extrabold">My shelf</h1>
      <SaveStatus />

      <section className="mt-3 mb-10 rounded-lg bg-band p-6 sm:p-8">
        {quiz ? (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-mute">Your taste</p>
              <h2 className="text-3xl font-extrabold">{tasteName(quiz)[0]}</h2>
              <p className="mt-1 text-lg">{tasteName(quiz)[1]}</p>
            </div>
            <Link to="/quiz" className="btn">
              Redo the quiz
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <h2 className="text-2xl font-extrabold">Tell us your taste</h2>
              <p className="mt-1 text-lg">Seven quick questions, no whisky knowledge needed.</p>
            </div>
            <Link to="/quiz" className="btn btn-main">
              Take the taste quiz
            </Link>
          </div>
        )}
      </section>

      {quiz && (
        <section className="pb-9">
          <h2 className="mb-5 text-2xl font-extrabold">Your quiz matches</h2>
          <Grid>
            {quizPicks(quiz, all, disliked, 4).map((w) => (
              <WhiskyCard key={w.key} whisky={w} />
            ))}
          </Grid>
        </section>
      )}

      {tastesLike.length > 0 && (
        <section className="border-t border-line py-9">
          <h2 className="text-2xl font-extrabold">Suggested for you</h2>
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
                {suggestions.map(({ w, near, score }) => (
                  <WhiskyCard key={w.key} whisky={w} extra={`${score}% match with ${near.name}`} />
                ))}
              </Grid>
            ) : (
              <p className="text-lg text-mute">Nothing fits these filters.</p>
            )}
          </div>
        </section>
      )}

      <Section
        title="Want to try"
        list={all.filter((w) => shelf[w.key]?.want)}
        empty="Open a whisky and press Want to try."
      />
      <Section
        title="On my shelf"
        list={all.filter((w) => shelf[w.key]?.have)}
        empty="Open a whisky and press On my shelf."
      />
      <Section
        title="Rated by me"
        list={all.filter((w) => shelf[w.key]?.stars)}
        empty="Give a whisky stars to see it here."
        notes
      />
    </div>
  );
}
