import { ArrowCounterClockwise, BookOpen, List, Scales, Star, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { isEmptyItem, startFresh } from '../lib/shelf';
import { useApp } from '../state/AppState';
import { CopyButton } from './ListCopy';

/** Useful pages that people need now and then, so they do not take up a tab. */
const PAGES = [
  { to: '/guide', text: 'Whisky guide', Icon: BookOpen },
  { to: '/compare', text: 'Compare bottles', Icon: Scales },
  { to: '/rate', text: 'Rate whiskeys you know', Icon: Star },
];

const row = 'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left font-semibold hover:bg-band';

export function Menu({ short }: { short: boolean }) {
  const { user } = useApp();
  const { key } = useLocation();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [key]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative flex-none">
      <button
        ref={button}
        type="button"
        className={`btn ${short ? 'max-sm:w-11 max-sm:px-0' : ''} max-[359px]:w-11 max-[359px]:px-0`}
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="more-menu"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size="1.3em" aria-hidden /> : <List size="1.3em" aria-hidden />}
        <span className={`${short ? 'max-sm:hidden' : ''} max-[359px]:hidden`}>Menu</span>
      </button>
      <div
        id="more-menu"
        hidden={!open}
        className="fade-in absolute top-full right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-edge bg-page p-2 shadow-[0_0.75rem_2rem_#2325222e]"
      >
        <nav aria-label="More">
          {PAGES.map(({ to, text, Icon }) => (
            <Link key={to} to={to} className={row} onClick={() => setOpen(false)}>
              <Icon size="1.4em" className="flex-none" aria-hidden />
              {text}
            </Link>
          ))}
        </nav>
        {/* With an account the list is not on this device alone, so clearing the device would not clear it. */}
        {!user && (
          <button
            type="button"
            className={`${row} mt-2 border-t border-line rounded-t-none pt-1`}
            onClick={() => {
              setOpen(false);
              setAsking(true);
            }}
          >
            <ArrowCounterClockwise size="1.4em" className="flex-none" aria-hidden />
            Start fresh
          </button>
        )}
      </div>
      {asking && (
        <AskFresh
          onClose={() => {
            setAsking(false);
            button.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function AskFresh({ onClose }: { onClose: () => void }) {
  const { shelf } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const saved = Object.values(shelf).some((i) => !isEmptyItem(i));
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="fresh-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(27rem,calc(100vw-2rem))] overflow-auto rounded-lg bg-page p-0 text-ink backdrop:bg-ink/50"
    >
      <div className="p-5 sm:p-7">
        <h2 id="fresh-title" className="text-3xl">
          Start fresh?
        </h2>
        <p className="mt-2">
          This clears your saved whiskeys, stars, notes and quiz answers from this device, as if it were your first visit.
          You can't undo it.
        </p>
        {failed && (
          <p role="alert" className="mt-3 font-semibold">
            Your browser did not let us clear it. Check that it allows this site to store data, then try again.
          </p>
        )}
        <div className="mt-5 grid gap-2.5">
          <button className="btn btn-main min-h-12" autoFocus onClick={() => dialog.current?.close()}>
            Keep everything
          </button>
          {saved && <CopyButton label="Keep a copy first" className="min-h-12" />}
          <button
            className="btn min-h-12 text-bad"
            onClick={() => {
              if (!startFresh()) return setFailed(true);
              window.scrollTo(0, 0);
              // A full reload, so nothing from before is left in memory either.
              window.location.assign(import.meta.env.BASE_URL);
            }}
          >
            Clear everything
          </button>
        </div>
      </div>
    </dialog>
  );
}
