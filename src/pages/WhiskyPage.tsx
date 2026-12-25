import { ArrowLeft } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { RatingPanel } from '../components/Rating';
import { Grid, RegionName, WhiskyCard } from '../components/ui';
import { countFilters, fits } from '../lib/filters';
import { bottlePhoto } from '../lib/images';
import { distance, distillery, howToServe, isPlaced, rand } from '../lib/whisky';
import { useApp } from '../state/AppState';
import { NotFound } from './NotFound';

const SHOPS = [
  ['Takealot', 'https://www.takealot.com/all?qsearch='],
  ['Makro', 'https://www.makro.co.za/search?q='],
  ['Checkers', 'https://www.checkers.co.za/search?q='],
];

function Scale({ from, to, value }: { from: string; to: string; value: number }) {
  const at = Math.max(2, Math.min(98, value));
  return (
    <div>
      <div className="flex justify-between font-semibold">
        <span>{from}</span>
        <span>{to}</span>
      </div>
      <div className="relative mt-2 h-3 rounded-full bg-line" aria-hidden="true">
        <span
          className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-page bg-copper"
          style={{ left: `${at}%` }}
        />
      </div>
      <span className="sr-only">{`${Math.round(Math.max(0, Math.min(100, value)))} out of 100 towards ${to.toLowerCase()}`}</span>
    </div>
  );
}

export function WhiskyPage() {
  const { key = '' } = useParams();
  const { all, byKey, filters, shelf, startSearch, query, markSeen } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const w = byKey.get(key);
  const found = !!w;
  useEffect(() => {
    if (found) markSeen(key);
  }, [found, key, markSeen]);
  if (!w) return <NotFound title="We don't have that whisky" />;

  const notes = distillery(w);
  const extra = w.imported;
  const here = isPlaced(w) ? w : null;
  const similar = here
    ? all
        .filter(isPlaced)
        .filter((x) => x.key !== w.key && fits(x, filters, shelf))
        .sort((a, b) => distance(here, a) - distance(here, b))
        .slice(0, 8)
    : [];
  const search = encodeURIComponent(w.name);

  return (
    <article className="wrap py-6 lg:py-10">
      <title>{`${w.name} | Whisky Kompas`}</title>
      <button
        className="btn"
        onClick={() => (location.key === 'default' ? navigate('/whiskies') : navigate(-1))}
      >
        <ArrowLeft size="1.2em" weight="bold" aria-hidden />
        Back
      </button>

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div className="grid place-items-center self-start rounded-lg bg-band py-8 md:sticky md:top-28">
          <Bottle whisky={w} className="h-72 w-auto md:h-[26rem]" />
          {!bottlePhoto(w) && <p className="mt-4 text-sm text-mute">Drawing. We have no photo of this bottle yet.</p>}
        </div>

        <div className="min-w-0 space-y-9">
          <header>
            <p className="text-lg text-mute">
              <RegionName whisky={w} />
            </p>
            <h1 className="mt-1 text-4xl leading-tight font-semibold sm:text-5xl">{w.name}</h1>
            {notes && <p className="mt-4 max-w-prose text-xl leading-normal">{notes.taste}</p>}
          </header>

          <section aria-labelledby="price-title" className="border-y border-line py-6">
            <h2 id="price-title" className="font-sans text-base tracking-normal text-mute">
              {w.price ? 'Lowest price we found' : 'No South African price found yet'}
            </h2>
            {w.price && (
              <>
                <p className="font-display text-4xl font-semibold sm:text-5xl">{rand(w.price.rand)}</p>
                <p className="mt-1 text-lg">
                  at {w.price.shop}
                  {w.price.note && <span className="text-mute"> ({w.price.note})</span>}
                </p>
              </>
            )}
            {w.chains.length > 0 && (
              <ul className="mt-3 max-w-md divide-y divide-line border-t border-line">
                {w.chains.map((c) => (
                  <li key={c.shop} className="flex justify-between gap-4 py-2">
                    <span>
                      {c.shop}
                      {c.note && <span className="block text-sm text-mute">{c.note}</span>}
                    </span>
                    <span className="font-semibold tabular-nums">{rand(c.rand)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-5 mb-2 font-bold">Check today's price</p>
            <div className="flex flex-wrap gap-3">
              {SHOPS.map(([name, url]) => (
                <a key={name} className="btn" href={url + search} target="_blank" rel="noreferrer">
                  {name}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ))}
            </div>
            <p className="mt-3 text-mute">Checked Dec 2026. Confirm price and stock before buying.</p>
          </section>

          <RatingPanel whisky={w} />

          <section aria-labelledby="taste-title">
            <h2 id="taste-title" className="text-2xl font-semibold">
              How it tastes
            </h2>
            {here ? (
              <div className="mt-4 max-w-lg space-y-6">
                <Scale from="Gentle" to="Smoky" value={here.smoky} />
                <Scale from="Light" to="Rich" value={here.rich} />
                <p>
                  {w.estimated && <span className="text-mute">This position is our estimate. </span>}
                  <Link to={`/map?bottle=${w.key}`} className="link">
                    See it on the flavour map
                  </Link>
                </p>
              </div>
            ) : (
              <p className="mt-3 text-mute">We have not placed this one on the flavour map yet.</p>
            )}
            <h3 className="mt-6 text-lg font-semibold">How to serve it</h3>
            <p className="mt-1 max-w-prose">{howToServe(w)}</p>
            {extra && (
              <p className="mt-3 max-w-prose">
                From your list:{' '}
                {[extra.score && `Meta Critic ${extra.score}`, extra.cost && `Cost ${extra.cost}`, extra.country, extra.type]
                  .filter(Boolean)
                  .join(', ') || 'no extra details'}
              </p>
            )}
          </section>

          {notes && (
            <section aria-labelledby="history-title">
              <h2 id="history-title" className="text-2xl font-semibold">
                History
              </h2>
              {notes.founded && (
                <p className="mt-3">
                  Dates from {notes.founded}, {notes.place}.
                </p>
              )}
              <p className="mt-2 max-w-prose">{notes.history}</p>
              <p className="mt-2 max-w-prose text-mute">
                Notes describe the brand or distillery, not this exact bottling.
              </p>
            </section>
          )}
        </div>
      </div>

      {here && (
        <section aria-labelledby="similar-title" className="mt-16 border-t border-line pt-10">
          <h2 id="similar-title" className="text-3xl font-semibold">
            Most similar
          </h2>
          {countFilters(filters) > 0 && (
            <p className="mt-2">
              Only showing bottles that fit your filters.{' '}
              <button className="link min-h-11" onClick={() => startSearch({ query })}>
                Clear filters
              </button>
            </p>
          )}
          <div className="mt-6">
            {similar.length ? (
              <Grid>
                {similar.map((x) => (
                  <WhiskyCard key={x.key} whisky={x} matchTo={here} />
                ))}
              </Grid>
            ) : (
              <p className="text-mute">No other bottles fit your filters.</p>
            )}
          </div>
        </section>
      )}
    </article>
  );
}
