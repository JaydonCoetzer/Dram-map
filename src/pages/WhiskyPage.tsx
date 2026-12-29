import { ArrowLeft, Scales } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { InfoButton } from '../components/InfoButton';
import { Bottle } from '../components/Bottle';
import { FlavourDial, flavourWords } from '../components/Compass';
import { FlavourProfile } from '../components/FlavourProfile';
import { QuickActions, RatingPanel } from '../components/Rating';
import { pageUrl, ShareButton } from '../components/Share';
import { Row } from '../components/MyList';
import { Rail, RegionName } from '../components/ui';
import { countFilters, fits } from '../lib/filters';
import { flavoursOf, slug } from '../lib/flavours';
import { bottlePhoto, brandEmblem } from '../lib/images';
import { distillery, forLess, howToServe, isLiqueur, isPlaced, matchPercent, rand, shops,
  LOCAL_STORES, pricedAt, soldOut, tasteNotes, toKey } from '../lib/whisky';
import { brandFamily } from '../lib/search';
import { myProfile, profile, standsOut, nextToYours, tasteWords } from '../lib/profile';
import { because, moreLike } from '../lib/taste';
import { useApp } from '../state/AppState';
import { NotFound } from './NotFound';

const SHOPS = [
  ['Whisky Brother', 'https://www.whiskybrother.com/search?q='],
  ['Norman Goodfellows', 'https://ngf.co.za/search?q='],
  ['Decanter Liquor', 'https://decanterliquor.co.za/?post_type=product&s='],
  ['Takealot', 'https://www.takealot.com/all?qsearch='],
  ['Makro', 'https://www.makro.co.za/search?q='],
  ['Checkers', 'https://www.checkers.co.za/search?q='],
];
/** Where we look for every bottle: three shops whose whole list we have read, and the stores found countrywide. */
const LOOKED_AT = [...LOCAL_STORES, 'Whisky Brother', 'Norman Goodfellows', 'Decanter Liquor'];
const names = (list: string[]) => new Intl.ListFormat('en-GB').format(list);
/** They sell only their own whisky. */
const MAKERS = [
  ['Boplaas', 'https://boplaas.co.za/?post_type=product&s='],
  ['Qualito', 'https://www.qualito.co.za/?post_type=product&s='],
];

/** A shop's name, as a link to this bottle there when we know its address. */
function Shop({ name, search }: { name: string; search: string }) {
  const url = [...SHOPS, ...MAKERS].find(([n]) => n === name)?.[1];
  if (!url) return name;
  return (
    <a className="link inline-flex min-h-11 items-center" href={url + search} target="_blank" rel="noreferrer">
      {name}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function WhiskyPage() {
  const key = toKey(useParams().key ?? '');
  const { all, byKey, filters, shelf, startSearch, query, markSeen, matchFor, rated, quiz } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const w = byKey.get(key);
  const buy = useRef<HTMLElement>(null);
  const found = !!w;
  useEffect(() => {
    if (found) markSeen(key);
  }, [found, key, markSeen]);
  if (!w) return <NotFound title="We don't have that whisky" />;

  const notes = distillery(w);
  const extra = w.imported;
  const own = w.details;
  const sips = [
    ['Smell', own?.nose],
    ['Taste', own?.palate],
    ['Finish', own?.finish],
  ].filter(([, text]) => text);
  const here = isPlaced(w) ? w : null;
  const family = brandFamily(w, all);
  const cheaper = forLess(w, all);
  const similar = here
    ? moreLike(here, all.filter(isPlaced).filter((x) => !cheaper.includes(x) && fits(x, filters, shelf)))
    : [];
  const mine = shelf[w.key]?.stars ? null : matchFor(w);
  const shape = profile(w);
  const myShape = myProfile(rated, quiz);
  const reason = mine != null && mine >= 60 ? because(w, rated) : null;
  const search = encodeURIComponent(w.name);
  const listed = shops(w).filter((name) => !pricedAt(w).includes(name));
  const missing = LOOKED_AT.filter((name) => !shops(w).includes(name));

  return (
    <article className="wrap pt-3 pb-7 lg:pt-5">
      <title>{`${w.name} | Potstill`}</title>
      <div className="flex flex-wrap items-center justify-between gap-3">
      <button
        className="btn btn-quiet"
        onClick={() => (location.key === 'default' ? navigate('/whiskies') : navigate(-1))}
      >
        <ArrowLeft size="1.2em" weight="bold" aria-hidden />
        Back
      </button>
      {!w.imported && (
        <ShareButton
          title={w.name}
          text={`${w.name}${w.price ? `, ${rand(w.price.rand)}` : ''}`}
          url={pageUrl(`whiskies/${w.key}`)}
        />
      )}
      </div>

      <div className="mt-3 grid gap-7 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div className="self-start md:sticky md:top-28">
          <div className="grid place-items-end justify-center overflow-hidden rounded-lg bg-tile pt-5 md:pt-7">
            <div className="arch grid h-68 w-[min(14rem,70vw)] place-items-end justify-center pt-6 pb-6 md:h-[30rem] md:w-80">
              <Bottle whisky={w} className="h-55 w-auto md:h-[25rem]" />
            </div>
          </div>
          {!bottlePhoto(w) && <p className="mt-3 text-center text-sm text-mute">Drawing. We have no photo of this bottle yet.</p>}
        </div>

        <div className="min-w-0 space-y-9">
          <header>
            <p className="text-lg text-mute">
              <RegionName whisky={w} />
            </p>
            <h1 className="mt-1 text-[min(2rem,10vw)] leading-tight wrap-anywhere hyphens-auto sm:text-6xl md:max-lg:text-[2.6rem]">{w.name}</h1>
            {w.price && (
              <p className="mt-2 text-mute">
                <span className="mr-2 text-2xl font-semibold text-ink sm:text-4xl">{rand(w.price.rand)}</span>
                <button
                  className="link min-h-11"
                  onClick={() => {
                    buy.current?.scrollIntoView();
                    buy.current?.focus({ preventScroll: true });
                  }}
                >
                  {soldOut(w) ? 'last price, now sold out' : w.chains.length ? `lowest of ${w.chains.length + 1} shops` : `at ${w.price.shop}`}
                </button>
              </p>
            )}
            {(own?.about || tasteNotes(w)) && (
              <p className="mt-4 max-w-prose text-xl leading-normal">{own?.about || tasteNotes(w)}</p>
            )}
            {(own?.strength || own?.size) && (
              <p className="mt-3 text-lg text-mute">
                {[own.strength && `${own.strength} alcohol`, own.size && `${own.size} bottle`].filter(Boolean).join(', ')}
              </p>
            )}
            {mine != null && (
              <div className="mt-3 flex items-center gap-1 text-lg">
                <p>
                  <strong className="text-good">{mine}% match for you</strong>
                  {reason && <span className="text-mute">, because you like {reason.name}</span>}
                </p>
                <InfoButton about="What the match means">
                  How much we think you'll enjoy this one, going by the stars you gave whiskeys that taste like it. It gets
                  better as you rate more.
                </InfoButton>
              </div>
            )}
            <QuickActions whisky={w}>
              <Link to={`/compare?w=${w.key}`} className="btn">
                <Scales size="1.3em" aria-hidden />
                Compare with another
              </Link>
            </QuickActions>
            {family && (
              <p className="mt-5">
                <button
                  className="group flex min-h-11 items-center gap-3 text-left"
                  onClick={() => {
                    startSearch({ query: family.name });
                    navigate('/whiskies');
                  }}
                >
                  {brandEmblem(w) && (
                    <img src={brandEmblem(w)} alt="" width="192" height="192" className="h-11 w-11 flex-none rounded-full border border-edge object-cover" />
                  )}
                  <span className="link">
                    See all {family.count} from {family.name}
                  </span>
                </button>
              </p>
            )}
          </header>

          <section aria-labelledby="taste-title" className="@container">
            <h2 id="taste-title" className="text-3xl">
              How it tastes
            </h2>
            {own && sips.length > 0 && (
              <>
                <dl className="mt-4 grid gap-4 rounded-lg bg-band p-5 text-lg sm:p-7">
                  {sips.map(([title, text]) => (
                    <div key={title} className="sm:grid sm:grid-cols-[6rem_1fr] sm:gap-4">
                      <dt className="font-bold">{title}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
                {!own.url && <p className="mt-3 text-mute">Our own short notes.</p>}
                {own.url && <p className="mt-3 text-mute">
                  Tasting notes from{' '}
                  <a className="link" href={own.url} target="_blank" rel="noreferrer">
                    {own.source}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  .
                </p>}
              </>
            )}
            {here ? (
              <div className={`mt-4 grid grid-cols-1 items-center gap-4 sm:gap-8 ${shape && myShape ? '' : shape ? '@[30em]:grid-cols-[18rem_minmax(0,1fr)]' : '@[20em]:grid-cols-[9.5rem_minmax(0,1fr)] sm:@[20em]:grid-cols-[13rem_minmax(0,1fr)]'}`}>
                {shape && myShape ? (
                  <div>
                    <div className="grid max-w-lg grid-cols-1 gap-x-2 gap-y-5 @[20em]:grid-cols-2 sm:gap-x-6">
                      <FlavourProfile shape={shape} title="This whisky" about={`How ${w.name} tastes`} className="mx-auto w-full max-w-52 @[20em]:max-w-none" />
                      <FlavourProfile shape={myShape} title="Your taste" about="Your taste" className="mx-auto w-full max-w-52 @[20em]:max-w-none" />
                    </div>
                    <p className="mt-3 text-lg font-semibold text-balance text-good">{nextToYours(shape, myShape)}</p>
                  </div>
                ) : shape ? (
                  <FlavourProfile shape={shape} about={`How ${w.name} tastes`} className="mx-auto w-full max-w-72" />
                ) : (
                  <FlavourDial whisky={w} className="w-full max-w-52" />
                )}
                <div className={shape && myShape ? 'order-first' : ''}>
                  <div className="flex items-center gap-1">
                    <p className="font-display text-2xl leading-tight">{flavourWords(w, standsOut(w))}</p>
                    <InfoButton about="How to read the flavours">
                      {shape && 'The further a colour reaches, the stronger that flavour is next to other whiskeys. A short smoky slice means gentle, and a short rich slice means light. '}
                      Smoke is the taste of peat fires, strongest in whiskeys from Islay. Rich whiskeys taste fuller and
                      sweeter, often from sherry casks. Light ones are fresher and easier to sip.
                    </InfoButton>
                  </div>
                  <p className="mt-3">
                  {w.estimated && <span className="text-mute">This position is our estimate. </span>}
                  <Link to={`/map?bottle=${w.key}`} className="link">
                    See it on the flavour map
                  </Link>
                </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-mute">{isLiqueur(w) ? 'Liqueurs are sweetened or flavoured, so they are not on the flavour map.' : 'We have not placed this one on the flavour map yet.'}</p>
            )}
            {flavoursOf(w).length > 0 && (
              <>
                <ul aria-label="Its flavours, on the flavour wheel" className="mt-5 flex flex-wrap gap-2.5">
                  {flavoursOf(w).map(({ type }) => (
                    <li key={type.name}>
                      <Link to={`/flavours?taste=${slug(type.name)}`} className="btn px-4">
                        {type.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h3 className="mt-6 text-2xl">How to serve it</h3>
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

          <RatingPanel whisky={w} />

          {!extra && (
            <section ref={buy} tabIndex={-1} aria-labelledby="price-title" className="scroll-mt-16 border-y border-line py-5 outline-none">
              <h2 id="price-title" className="text-2xl">
                {w.price ? 'Where to buy' : 'No South African price found yet'}
              </h2>
              {w.price && (
                <ul className="mt-1 flex flex-wrap gap-x-6">
                  {[w.price, ...w.chains].map((c) => (
                    <li key={c.shop} className="flex min-h-10 flex-wrap items-center gap-x-2">
                      <Shop name={c.shop} search={search} />
                      <span className="font-semibold tabular-nums">{rand(c.rand)}</span>
                      {c === w.price && soldOut(w) ? <span className="text-sm">(sold out)</span> : c.note && <span className="text-sm text-mute">({c.note})</span>}
                    </li>
                  ))}
                </ul>
              )}
              {listed.length > 0 && (
                <p className="mt-1.5">
                  {w.price ? 'Also listed at' : 'Listed at'} {names(listed)}.
                </p>
              )}
              <p className="mt-1.5 text-sm text-mute">
                {missing.length > 0 && `We could not find it at ${names(missing)}. `}Checked December 2026. Stock and prices differ
                from store to store, so check before you go.
              </p>
            </section>
          )}

          {notes && (
            <section aria-labelledby="history-title">
              <h2 id="history-title" className="text-3xl">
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

      {isLiqueur(w) && (
        <section aria-labelledby="liqueurs-title" className="mt-9 border-t border-line pt-7">
          <h2 id="liqueurs-title" className="mb-6 text-3xl">
            More liqueurs and flavoured whiskeys
          </h2>
          <Rail whiskies={all.filter((x) => isLiqueur(x) && x !== w)} label="More liqueurs and flavoured whiskeys" />
        </section>
      )}

      {cheaper.length > 0 && (
        <section aria-labelledby="less-title" className="mt-9 border-t border-line pt-7">
          <h2 id="less-title" className="text-3xl">
            Similar for less
          </h2>
          <p className="mt-2 mb-6 text-lg text-balance text-mute">Close in taste, and at least 20% cheaper.</p>
          {cheaper.length > 2 ? (
            <Rail whiskies={cheaper} label="Similar for less" matchTo={here!} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {cheaper.map((x) => (
                <Row key={x.key} whisky={x} about={`${tasteWords(x)}. ${matchPercent(x, here!)}% match`} />
              ))}
            </ul>
          )}
        </section>
      )}

      {here && (
        <section aria-labelledby="similar-title" className="mt-10 border-t border-line pt-7">
          <div className="flex items-center gap-1">
            <h2 id="similar-title" className="text-3xl">
              {cheaper.length ? 'More like this' : 'Most similar'}
            </h2>
            <InfoButton about="What the match between two bottles means">
              How close two bottles sit on the flavour map. 100% means the same spot. It is about style, not about which
              one is better.
            </InfoButton>
          </div>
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
              <Rail whiskies={similar} label={cheaper.length ? 'More like this' : 'Most similar'} matchTo={here} />
            ) : (
              <p className="text-mute">No other bottles fit your filters.</p>
            )}
          </div>
        </section>
      )}
    </article>
  );
}
