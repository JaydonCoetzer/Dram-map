import { ChartDonut, UserCircle, MagnifyingGlass, MapTrifold } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import { keepScroll, pageKey, SCROLLS } from '../lib/kept';
import { useApp } from '../state/AppState';
import { BottleDefs } from './Bottle';
import { Wordmark } from './Compass';
import { Menu } from './Menu';
import { SavedNotice } from './MyList';
import { News } from './News';

const NAV = [
  { to: '/', text: 'Home' },
  { to: '/whiskies', text: 'Browse' },
  { to: '/flavours', text: 'Flavours' },
  { to: '/shelf', text: 'My list' },
];

/** Three ways to choose by taste. They share one place in the menu, and this switch at the top of each. */
const WAYS = [
  { to: '/flavours', text: 'Wheel', Icon: ChartDonut },
  { to: '/map', text: 'Map', Icon: MapTrifold },
  { to: '/quiz', text: 'My taste', Icon: UserCircle },
];

/** On phones the tabs share the row between the page's margins. Wider screens set them side by side. */
const menuLink =
  'my-1 grid min-h-11 flex-auto place-items-center rounded-pill px-[min(0.6rem,1.4vw)] sm:flex-none font-semibold whitespace-nowrap max-[400px]:text-[0.95rem] transition-colors duration-150 hover:bg-band aria-[current=page]:bg-tint sm:px-4 lg:px-3 xl:px-4';

export function Layout() {
  const { user, authReady, accountsOn, recovering, carriedOver, dismissCarriedOver, startSearch } = useApp();
  const at = useLocation();
  const { pathname, search } = at;
  const navigate = useNavigate();
  const account = accountsOn && authReady ? (user ? 'Account' : 'Sign in') : null;
  const onMap = pathname === '/map';
  const byTaste = WAYS.some((w) => w.to === pathname);
  const here = (to: string) =>
    // The guide opens from the home page, so it counts as part of it.
    to === '/' ? pathname === '/' || pathname === '/guide' : to === '/flavours' ? byTaste : (to === '/whiskies' && pathname === '/brands') || pathname === to || pathname.startsWith(`${to}/`);
  const fullMap = onMap && new URLSearchParams(search).has('full');

  // Before a tap opens another page, note how far down this one was.
  const page = pageKey(at);
  useEffect(() => {
    const note = () => keepScroll(page);
    document.addEventListener('click', note, true);
    return () => document.removeEventListener('click', note, true);
  }, [page]);

  // A "reset my password" link signs the visitor in, then they still need to choose a new one.
  useEffect(() => {
    if (recovering) navigate('/account');
  }, [recovering, navigate]);

  return (
    <div className={onMap ? 'flex h-dvh flex-col' : 'flex min-h-dvh flex-col'}>
      <BottleDefs />
      <a
        href="#main"
        className="sr-only z-30 rounded-pill bg-page px-5 py-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {!fullMap && (
      /* On phones the name scrolls away and the menu stays, so it never covers much of the page. */
      <header className="sticky -top-14 z-20 border-b border-line bg-page pt-[env(safe-area-inset-top)] lg:top-0">
        <div className="wrap grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 lg:gap-x-4 lg:grid-cols-[1fr_auto_auto]">
          <Link to="/" className="flex h-14 min-w-0 items-center gap-3 justify-self-start">
            <Wordmark className="h-7.5 max-w-full text-[#1c261f]" />
          </Link>
          <div className="flex gap-2 sm:gap-3 lg:order-last">
            <Link
              to="/whiskies"
              state={{ search: true }}
              aria-label="Search whiskeys"
              className="btn w-11 flex-none px-0"
              onClick={() => pathname !== '/whiskies' && startSearch()}
            >
              <MagnifyingGlass size="1.3em" aria-hidden />
            </Link>
            {account && (
              <Link to="/account" className="btn px-4 whitespace-nowrap sm:px-5">
                {account}
              </Link>
            )}
            <Menu short={!!account} />
          </div>
          <nav
            aria-label="Main"
            className="-mx-4 border-t border-line px-4 max-[359px]:px-2 max-lg:col-span-2 sm:-mx-6 sm:px-2 lg:mx-0 lg:border-0 lg:px-0"
          >
            <div className="flex flex-wrap sm:justify-start">
            {NAV.map(({ to, text }) => (
              <Link
                key={to}
                to={to}
                aria-current={here(to) ? 'page' : undefined}
                className={menuLink}
              >
                {text}
              </Link>
            ))}
            </div>
          </nav>
        </div>
      </header>
      )}

      {carriedOver > 0 && (
        <div role="status" className="bg-tint">
          <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
            <p>
              We added {carriedOver} {carriedOver === 1 ? 'whisky' : 'whiskeys'} you had saved on this device to your
              account.
            </p>
            <button className="btn" onClick={dismissCarriedOver}>
              OK
            </button>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${onMap ? 'flex min-h-0 flex-col' : ''}`}>
        {byTaste && !fullMap && (
          <nav
            aria-label="Ways to choose by taste"
            className={`wrap w-full flex-none ${onMap ? 'pt-2.5 [@media(max-height:480px)]:hidden' : 'pt-4'}`}
          >
            <div className="@container sm:max-w-sm">
            <div className="grid grid-cols-3 rounded-pill border border-line bg-arch">
              {WAYS.map(({ to, text, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  aria-current={pathname === to ? 'page' : undefined}
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-pill font-semibold transition-colors duration-150 hover:bg-band aria-[current=page]:bg-accent aria-[current=page]:text-page"
                >
                  <Icon size="1.25em" className="@max-[17rem]:hidden" aria-hidden />
                  {text}
                </Link>
              ))}
            </div>
            </div>
          </nav>
        )}
        <Outlet />
      </main>

      {!onMap && (
        <footer className="on-dark bg-olive text-page">
          <div className="wrap grid gap-6 py-7 md:grid-cols-[1fr_2fr]">
            <div>
              <Wordmark className="h-10 max-w-full" letter="text-gold" />
              <p className="tagline mt-3 text-xl leading-snug">The independent whisky guide.</p>
              <p className="mt-1">We do not sell whisky.</p>
            </div>
            <div className="max-w-prose space-y-3">
              <p>
                Prices were checked in December 2026, so confirm with the shop before buying. A drawing means
                we have no photo of that bottle yet.
              </p>
              <p className="flex flex-wrap gap-x-6">
                <Link
                  to="/compare"
                  className="inline-block py-2 font-semibold underline underline-offset-4 hover:decoration-2"
                >
                  Compare whiskeys
                </Link>
                <Link
                  to="/credits"
                  className="inline-block py-2 font-semibold underline underline-offset-4 hover:decoration-2"
                >
                  Picture credits
                </Link>
              </p>
              <p>Not for sale to persons under 18. Enjoy responsibly.</p>
            </div>
          </div>
        </footer>
      )}

      <SavedNotice />
      <News />
      <ScrollRestoration storageKey={SCROLLS} getKey={pageKey} />
    </div>
  );
}
