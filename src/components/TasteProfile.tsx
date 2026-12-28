import { Link } from 'react-router-dom';
import { ENOUGH, profileOf } from '../lib/taste';
import { leaning } from '../lib/versus';
import { useApp } from '../state/AppState';

const Pills = ({ list }: { list: { name: string; slug: string }[] }) => (
  <span className="flex flex-wrap gap-2">
    {list.map((f) => (
      <Link key={f.slug} to={`/flavours?taste=${f.slug}`} className="btn px-4">
        {f.name}
      </Link>
    ))}
  </span>
);

/** What someone's ratings say about them, or how far they still have to go. */
export function TasteProfile() {
  const { rated, quiz, shelf, byKey } = useApp();
  const left = ENOUGH - rated.length;
  const again = (
    <Link to="/quiz" state={quiz ? { redo: true } : undefined} className="btn">
      {quiz ? 'Take the quiz again' : 'Take the quiz'}
    </Link>
  );
  if (left > 0)
    return (
      <section className="my-9 rounded-lg bg-tint p-6 sm:p-8">
        <h2 className="text-3xl">Rate {ENOUGH} whiskeys and we'll learn your taste</h2>
        <p className="mt-2 max-w-prose text-lg">
          Then every bottle shows how well it suits you.
          {rated.length > 0 && <strong> {rated.length} done, {left} to go.</strong>}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to="/rate" className="btn btn-main">
            Rate whiskeys you know
          </Link>
          {again}
        </div>
      </section>
    );
  const { enjoys, avoids, smoke } = profileOf(rated);
  return (
    <section className="my-9 rounded-lg bg-tint p-6 sm:p-8">
      <h2 className="text-3xl">What your ratings say</h2>
      <p className="mt-2 text-lg">
        {smoke} {leaning(shelf, byKey)}
      </p>
      <p className="mt-1 text-mute">From {rated.length} ratings. The more you rate, the better we know your taste.</p>
      <dl className="mt-5 grid gap-x-12 gap-y-5 sm:grid-cols-2">
        <div>
          <dt className="mb-2 font-bold">Flavours you enjoy</dt>
          <dd>{enjoys.length ? <Pills list={enjoys} /> : 'No clear favourites yet. Rate a few more.'}</dd>
        </div>
        {avoids.length > 0 && (
          <div>
            <dt className="mb-2 font-bold">Less to your taste</dt>
            <dd>
              <Pills list={avoids} />
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/map?taste=1" className="btn btn-main">
          See my taste on the map
        </Link>
        <Link to="/rate" className="btn">
          Rate more whiskeys
        </Link>
        {again}
      </div>
    </section>
  );
}
