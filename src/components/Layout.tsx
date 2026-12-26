import { BookOpen, House, MagnifyingGlass, MapTrifold, Star, type Icon } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppState';
import { BottleDefs } from './Bottle';
import { Logo } from './Compass';

const NAV: { to: string; text: string; icon: Icon }[] = [
  { to: '/', text: 'Home', icon: House },
  { to: '/whiskies', text: 'Browse', icon: MagnifyingGlass },
  { to: '/map', text: 'Map', icon: MapTrifold },
  { to: '/shelf', text: 'My shelf', icon: Star },
  { to: '/guide', text: 'Guide', icon: BookOpen },
];

export function Layout() {
  const { bigText, setBigText, user, authReady, accountsOn, recovering, carriedOver, dismissCarriedOver } = useApp();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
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
        className="sr-only z-30 rounded-md bg-page px-4 py-3 font-bold focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      {!fullMap && (
      <header className="sticky top-0 z-20 border-b border-line bg-page pt-[env(safe-area-inset-top)]">
        <div className="wrap flex min-h-18 items-center gap-3 py-2">
          <Link to="/" className="mr-auto flex min-h-12 min-w-0 items-center gap-3">
            <Logo className="h-10 w-10 flex-none max-[359px]:hidden" />
            <span className="font-display text-2xl leading-none max-[359px]:text-lg sm:text-3xl">Whisky Kompas</span>
          </Link>
          <nav aria-label="Main" className="hidden lg:flex">
            {NAV.map(({ to, text }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className="grid min-h-12 place-items-center border-b-2 border-transparent px-4 font-semibold hover:border-line aria-[current=page]:border-gold"
              >
                {text}
              </NavLink>
            ))}
          </nav>
          <button
            className="btn px-3 sm:px-4"
            onClick={() => setBigText(!bigText)}
            aria-label={bigText ? 'Smaller text' : 'Bigger text'}
          >
            <span className="sm:hidden">{bigText ? 'A−' : 'A+'}</span>
            <span className="hidden sm:inline">{bigText ? 'Smaller text' : 'Bigger text'}</span>
          </button>
          {accountsOn && authReady && (
            <Link to="/account" className="btn px-3 whitespace-nowrap sm:px-4">
              {user ? 'Account' : 'Sign in'}
            </Link>
          )}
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
                <p className="font-display text-3xl leading-none">Whisky Kompas</p>
                <p className="mt-1">An independent guide. We do not sell whisky.</p>
              </div>
            </div>
            <div className="max-w-prose space-y-3">
              <p>
                Prices were checked in December 2026, so confirm with the shop before buying. Bottles we have no photo of
                are drawn.
              </p>
              <p>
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

      {!fullMap && (
      <nav
        aria-label="Main"
        className="sticky bottom-0 z-20 grid grid-cols-5 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map(({ to, text, icon: I }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className="flex min-h-16 flex-col items-center justify-center gap-0.5 border-t-3 border-transparent text-[min(0.875rem,4.2vw)] font-semibold text-mute aria-[current=page]:border-gold aria-[current=page]:text-ink"
          >
            <I size="1.5rem" aria-hidden />
            <span className="whitespace-nowrap">{text}</span>
          </NavLink>
        ))}
      </nav>
      )}
      <ScrollRestoration />
    </div>
  );
}
