import { useEffect } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppState';
import { BottleDefs } from './Bottle';
import { Logo } from './Compass';

const NAV = [
  { to: '/', text: 'Home' },
  { to: '/whiskies', text: 'Browse' },
  { to: '/flavours', text: 'Flavours' },
  { to: '/map', text: 'Map' },
  { to: '/shelf', text: 'My shelf' },
  { to: '/guide', text: 'Guide' },
];

const menuLink =
  'my-1 grid min-h-11 flex-none place-items-center rounded-pill px-[min(0.6rem,1.9vw)] font-semibold whitespace-nowrap max-[400px]:text-[0.95rem] transition-colors duration-150 hover:bg-band aria-[current=page]:bg-tint sm:px-4 lg:px-3 xl:px-4';

export function Layout() {
  const { bigText, setBigText, user, authReady, accountsOn, recovering, carriedOver, dismissCarriedOver } = useApp();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const account = accountsOn && authReady ? (user ? 'Account' : 'Sign in') : null;
  const onMap = pathname === '/map';
  const fullMap = onMap && new URLSearchParams(search).has('full');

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
      <header className="sticky -top-18 z-20 border-b border-line bg-page pt-[env(safe-area-inset-top)] lg:top-0">
        <div className="wrap grid grid-cols-[1fr_auto] items-center gap-x-3 lg:gap-x-4 lg:grid-cols-[1fr_auto_auto]">
          <Link to="/" className="flex h-18 min-w-0 items-center gap-3 justify-self-start">
            <Logo className="h-10 w-10 flex-none max-[359px]:hidden in-[.big]:max-[430px]:hidden" />
            <span className="font-display text-3xl leading-none max-[359px]:text-2xl">Potstill</span>
          </Link>
          <div className="flex gap-3 lg:order-last">
            <button
              className="btn px-4 whitespace-nowrap sm:px-5"
              onClick={() => setBigText(!bigText)}
              aria-label={bigText ? 'Smaller text' : 'Bigger text'}
            >
              {/* Next to a Sign in button there is only room for the short label on a phone. */}
              {account && <span className="sm:hidden">{bigText ? 'A-' : 'A+'}</span>}
              <span className={account ? 'max-sm:hidden' : ''}>{bigText ? 'Smaller text' : 'Bigger text'}</span>
            </button>
            {account && (
              <Link to="/account" className="btn px-4 whitespace-nowrap sm:px-5">
                {account}
              </Link>
            )}
          </div>
          <nav
            aria-label="Main"
            className="-mx-4 flex flex-wrap justify-between border-t border-line px-1 max-lg:col-span-2 sm:-mx-6 sm:justify-start sm:px-2 lg:mx-0 lg:border-0 lg:px-0"
          >
            {/* The Potstill name goes home too, which leaves room for the rest on a phone. */}
            {NAV.map(({ to, text }) => (
              <NavLink key={to} to={to} end={to === '/'} className={`${menuLink} ${to === '/' ? 'max-sm:hidden' : ''}`}>
                {text}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      )}

      {carriedOver > 0 && (
        <div role="status" className="bg-tint">
          <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
            <p>
              We added {carriedOver} {carriedOver === 1 ? 'whisky' : 'whiskies'} you had saved on this device to your
              account.
            </p>
            <button className="btn" onClick={dismissCarriedOver}>
              OK
            </button>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className={`flex-1 outline-none ${onMap ? 'flex min-h-0 flex-col' : ''}`}>
        <Outlet />
      </main>

      {!onMap && (
        <footer className="on-gold bg-gold text-coal">
          <div className="wrap grid gap-6 py-10 md:grid-cols-[1fr_2fr]">
            <div className="flex items-start gap-3">
              <Logo className="h-9 w-9 flex-none [--drop:var(--color-coal)] [--drop-eye:var(--color-gold)]" />
              <div>
                <p className="font-display text-3xl leading-none">Potstill</p>
                <p className="mt-1">An independent guide. We do not sell whisky.</p>
              </div>
            </div>
            <div className="max-w-prose space-y-3">
              <p>
                Prices were checked in December 2026, so confirm with the shop before buying. Bottles we have no photo of
                are drawn.
              </p>
              <p className="flex flex-wrap gap-x-6">
                <Link
                  to="/compare"
                  className="inline-block py-2 font-semibold underline underline-offset-4 hover:decoration-2"
                >
                  Compare whiskies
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

      <ScrollRestoration />
    </div>
  );
}
