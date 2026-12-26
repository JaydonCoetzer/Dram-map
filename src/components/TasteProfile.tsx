import { Link } from 'react-router-dom';
import { ENOUGH, profileOf } from '../lib/taste';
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
  const { rated } = useApp();
  const left = ENOUGH - rated.length;
  if (left > 0)
    return (
      <section className="my-9 rounded-lg bg-tint p-6 sm:p-8">
        <h2 className="text-3xl">Rate {ENOUGH} whiskeys and we'll learn your taste</h2>
        <p className="mt-2 max-w-prose text-lg">
          Then every bottle shows how well it suits you.
          {rated.length > 0 && <strong> {rated.length} done, {left} to go.</strong>}
        </p>
        <Link to="/rate" className="btn btn-main mt-5">
          Rate whiskeys you know
        </Link>
      </section>
    );
  const { enjoys, avoids, smoke, place } = profileOf(rated);
  return (
    <section className="my-9 rounded-lg bg-tint p-6 sm:p-8">
      <h2 className="text-3xl">What your ratings say</h2>
      <p className="mt-2 text-lg">{smoke}</p>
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
        {place && (
          <div>
            <dt className="mb-2 font-bold">Best rated so far</dt>
            <dd className="text-lg">{place}</dd>
          </div>
        )}
      </dl>
      <p className="mt-5 text-mute">From {rated.length} ratings. The more you rate, the better it gets.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link to="/map?taste=1" className="btn btn-main">
          See my taste on the map
        </Link>
        <Link to="/rate" className="btn">
          Rate more whiskeys
        </Link>
      </div>
    </section>
  );
}
