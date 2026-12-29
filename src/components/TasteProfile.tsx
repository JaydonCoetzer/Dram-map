import { Link } from 'react-router-dom';
import { myProfile, strongest } from '../lib/profile';
import { listed } from '../lib/tasteStory';
import { ENOUGH, profileOf } from '../lib/taste';
import { leaning } from '../lib/versus';
import { FlavourProfile } from './FlavourProfile';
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

/** On My list: one line on their taste with a way to the full page, or how far they still have to go. */
export function TasteLine() {
  const { rated, quiz } = useApp();
  const shape = myProfile(rated, quiz);
  if (rated.length < ENOUGH) return <TasteProfile />;
  return (
    <section aria-label="Your taste" className="my-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg bg-tint p-5 sm:px-8">
      <p className="text-lg">
        Your taste: <strong>{shape ? `mostly ${listed(strongest(shape))}` : `from ${rated.length} ratings`}</strong>
      </p>
      <Link to="/quiz" className="btn">
        See my taste
      </Link>
    </section>
  );
}

/** What someone's ratings say about them, or how far they still have to go. `brief` leaves out what the quiz results already show. */
export function TasteProfile({ brief = false }: { brief?: boolean }) {
  const { rated, quiz, shelf, byKey } = useApp();
  const left = ENOUGH - rated.length;
  const again = (
    <Link to="/quiz" state={{ redo: true }} className="btn">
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
  const shape = brief ? null : myProfile(rated, quiz);
  return (
    <section className="my-9 rounded-lg bg-tint p-6 sm:p-8">
      <div className={shape ? 'grid items-center gap-x-10 gap-y-4 md:grid-cols-[minmax(0,1fr)_18rem]' : ''}>
      <div>
      <h2 className="text-3xl">What your ratings say</h2>
      <p className="mt-2 text-lg">
        {shape && <strong>Mostly {listed(strongest(shape))}. </strong>}
        {smoke} {leaning(shelf, byKey)}
      </p>
      <p className="mt-1 text-mute">From {rated.length} ratings.{rated.some((r) => r.top) && ' Your top 5 counts most.'} The more you rate, the better we know your taste.</p>
      </div>
      {shape && <FlavourProfile shape={shape} about="Your taste" className="mx-auto w-full max-w-72" />}
      </div>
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
        {!brief && (
          <>
            <Link to="/rate" className="btn">
              Rate more whiskeys
            </Link>
            {again}
          </>
        )}
      </div>
    </section>
  );
}
