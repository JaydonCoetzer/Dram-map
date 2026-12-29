import { ArrowSquareOut } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { LOCAL_STORES, pricedAt, rand, shops, soldOut, type Whisky } from '../lib/whisky';

const SHOPS = [
  ['Whisky Brother', 'https://www.whiskybrother.com/search?q='],
  ['Norman Goodfellows', 'https://ngf.co.za/search?q='],
  ['Decanter Liquor', 'https://decanterliquor.co.za/?post_type=product&s='],
  ['Takealot', 'https://www.takealot.com/all?qsearch='],
  ['Makro', 'https://www.makro.co.za/search?q='],
  ['Checkers', 'https://www.checkers.co.za/search?q='],
  // These two sell only their own whisky.
  ['Boplaas', 'https://boplaas.co.za/?post_type=product&s='],
  ['Qualito', 'https://www.qualito.co.za/?post_type=product&s='],
];
/** Where we look for every bottle: three shops whose whole list we have read, and the stores found countrywide. */
const LOOKED_AT = [...LOCAL_STORES, 'Whisky Brother', 'Norman Goodfellows', 'Decanter Liquor'];
const names = (list: string[]) => new Intl.ListFormat('en-GB').format(list);

/** The shops whose own page for each bottle we know. The list is only fetched on a bottle's page, so the site opens faster. */
const PAGES: Record<string, string> = {
  'Whisky Brother': 'https://www.whiskybrother.com/products/',
  'Norman Goodfellows': 'https://ngf.co.za/products/',
  'Decanter Liquor': 'https://decanterliquor.co.za/shop/',
};
type Links = Record<string, Record<string, string>>;
let fetched: Links | null = null;
function useLinks() {
  const [links, setLinks] = useState(fetched);
  useEffect(() => {
    if (fetched) return;
    let here = true;
    import('../data/links.json').then(
      (m) => {
        fetched = m.default as Links;
        if (here) setLinks(fetched);
      },
      () => {}, // Offline: the buttons search the shop instead.
    );
    return () => {
      here = false;
    };
  }, []);
  return links;
}

/** The bottle's own page at a shop when we know it, or else that shop's search for it. */
function linkTo(w: Whisky, shop: string, links: Links | null) {
  const page = links?.[w.key]?.[shop];
  if (page) return PAGES[shop] + page;
  if (w.details?.source === shop && w.details.url) return w.details.url;
  const search = SHOPS.find(([n]) => n === shop)?.[1];
  return search && search + encodeURIComponent(w.name);
}
const NewTab = () => <span className="sr-only"> (opens in a new tab)</span>;

/** The price, one button to order, and every other place that has it a tap away. */
export function Buy({ whisky: w }: { whisky: Whisky }) {
  const links = useLinks();
  const shopLink = (shop: string) => linkTo(w, shop, links);
  const gone = soldOut(w);
  const offers = w.price ? [w.price, ...w.chains] : [];
  const order = offers.find((o) => !o.note?.startsWith('sold out') && shopLink(o.shop));
  const listed = shops(w).filter((name) => !pricedAt(w).includes(name));
  const missing = LOOKED_AT.filter((name) => !shops(w).includes(name));
  return (
    <section aria-labelledby="price-title" className="mt-4 rounded-lg bg-band p-4 sm:p-6">
      <h2 id="price-title" className="sr-only">
        Where to buy
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {w.price ? (
          <p>
            <span className="block text-3xl font-semibold tabular-nums sm:text-4xl">{rand(w.price.rand)}</span>
            <span className="text-mute">
              {gone ? `Last price at ${w.price.shop}, now sold out` : `${offers.length > 1 ? 'Lowest price, at' : 'at'} ${w.price.shop}`}
            </span>
          </p>
        ) : (
          <p className="font-semibold">No South African price found yet</p>
        )}
        {order && (
          <a className="btn btn-main min-h-12 max-sm:w-full" href={shopLink(order.shop)} target="_blank" rel="noreferrer">
            Buy at {order.shop}
            {order !== w.price && `, ${rand(order.rand)}`}
            <ArrowSquareOut size="1.2em" className="flex-none" aria-hidden />
            <NewTab />
          </a>
        )}
      </div>
      {listed.length > 0 && (
        <p className="mt-3">
          {w.price ? 'Also listed at' : 'Listed at'} {names(listed)}.
        </p>
      )}
      <details className="mt-1 -mb-2">
        <summary className="min-h-11 py-2.5 font-semibold">{offers.length > 1 ? `See all ${offers.length} prices` : w.price ? 'About this price' : 'Where we looked'}</summary>
        <div className="pb-3">
          {offers.length > 1 && (
            <ul className="mb-3 grid grid-cols-1 gap-2">
              {offers.map((o) => {
                const url = shopLink(o.shop);
                const row = 'flex min-h-12 flex-wrap items-center gap-x-3 rounded-lg bg-page px-4 py-2';
                const inside = (
                  <>
                    <span className={`flex-1 ${url ? 'font-semibold underline decoration-line underline-offset-4' : ''}`}>{o.shop}</span>
                    {o.note && <span className="text-sm text-mute">{o.note}</span>}
                    <span className="font-semibold tabular-nums">{rand(o.rand)}</span>
                    {url ? <ArrowSquareOut size="1.2em" className="flex-none" aria-hidden /> : <span className="w-[1.2em]" />}
                  </>
                );
                return (
                  <li key={o.shop}>
                    {url ? (
                      <a className={`${row} hover:bg-arch`} href={url} target="_blank" rel="noreferrer">
                        {inside}
                        <NewTab />
                      </a>
                    ) : (
                      <span className={row}>{inside}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-sm text-mute">
            {missing.length > 0 && `We could not find it at ${names(missing)}. `}Checked December 2026. Stock and prices change, so
            check with the shop. Potstill doesn't sell whisky: you order on the shop's own website.
          </p>
        </div>
      </details>
    </section>
  );
}
