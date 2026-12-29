import { Crosshair, MagnifyingGlass } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
import { PART_COLOURS, PARTS } from '../lib/profile';
import { CORNERS } from '../lib/tasteMap';
import { useApp } from '../state/AppState';
import { Bottle } from './Bottle';

const mark = 'grid h-9 w-9 flex-none place-items-center rounded-full text-sm font-bold';

/** What the map shows and how to use it. Only opens when asked for. */
export function MapIntro({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { byKey } = useApp();
  useEffect(() => {
    if (!open) return ref.current?.close();
    ref.current?.showModal();
    // Screen readers start at the top, not at the button.
    heading.current?.focus();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="map-intro-title"
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-lg overscroll-contain rounded-lg bg-page p-0 text-ink backdrop:bg-coal/70"
    >
      {open && (
        <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-4 sm:px-7 sm:pt-7">
            <h2 ref={heading} tabIndex={-1} id="map-intro-title" className="text-3xl outline-none">
              How the map works
            </h2>
            <p className="mt-2">
              Each badge is a whisky, placed by how it tastes. Higher up is <strong>smokier</strong>, lower down is gentler.
              Further right is <strong>richer</strong>, further left is lighter. Price plays no part.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-line">
              {CORNERS.map(([name, key]) => {
                const w = byKey.get(key);
                return (
                  w && (
                    <li key={key} className="flex items-center gap-2.5 bg-tile p-2.5 sm:gap-4 sm:p-4">
                      <Bottle whisky={w} className="h-18 w-9 flex-none sm:h-22 sm:w-11" />
                      <span className="min-w-0 leading-tight">
                        <span className="block font-semibold">{name}</span>
                        <span className="mt-1 block text-sm text-mute">{w.name}</span>
                      </span>
                    </li>
                  )
                );
              })}
            </ul>
            <p className="mt-4">The colour of its ring is its main flavour:</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              {PARTS.map((k) => (
                <li key={k} className="flex items-center gap-1.5 font-semibold">
                  <span className="h-4 w-4 rounded-full" style={{ background: PART_COLOURS[k] }} aria-hidden />
                  {k[0].toUpperCase() + k.slice(1)}
                </li>
              ))}
            </ul>
            <ul className="mt-5 space-y-3.5 leading-snug">
              <li className="flex items-center gap-3">
                <span className={`${mark} bg-tint`}>
                  <MagnifyingGlass size="1.25rem" aria-hidden />
                </span>
                <span>
                  <strong>Find a bottle you like</strong> to see what tastes close to it.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className={`${mark} bg-coal text-page`} aria-hidden>
                  +7
                </span>
                <span>
                  <strong>Tap a numbered badge</strong> to see the other bottles there.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className={`${mark} bg-tint`}>
                  <Crosshair size="1.25rem" aria-hidden />
                </span>
                <span>
                  <strong>The green outline</strong> is your taste, once you rate a few. Tap <strong>Ideas for me</strong> for bottles to try.
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className={`${mark} border-3 border-dashed border-edge`} aria-hidden />
                <span>
                  <strong>A dashed ring</strong> means we estimated where it sits.
                </span>
              </li>
            </ul>
          </div>
          <div className="border-t border-line px-5 py-3 sm:px-7">
            <button className="btn btn-main w-full" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
