import { Info } from '@phosphor-icons/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/** A small "i" that explains the thing beside it. It only ever opens when tapped. */
export function InfoButton({ about, children, className = '' }: { about: string; children: ReactNode; className?: string }) {
  const [place, setPlace] = useState<{ left: number; width: number; above: boolean } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const open = !!place;

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setPlace(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setPlace(null);
      button.current?.focus();
    };
    const close = () => setPlace(null);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const toggle = () => {
    if (open) return setPlace(null);
    // Kept inside the screen, whichever side the button is on.
    const at = button.current!.getBoundingClientRect();
    const page = document.documentElement.clientWidth;
    const width = Math.min(parseFloat(getComputedStyle(document.documentElement).fontSize) * 21, page - 24);
    const left = Math.max(12, Math.min(page - 12 - width, at.left + at.width / 2 - width / 2));
    setPlace({ left: left - at.left, width, above: at.bottom > innerHeight * 0.62 });
  };

  return (
    <span ref={box} className={`relative inline-flex flex-none ${className}`}>
      <button
        ref={button}
        type="button"
        aria-label={about}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={toggle}
        className={`grid h-11 w-11 place-items-center rounded-full transition-colors duration-150 hover:bg-tint ${open ? 'bg-tint' : ''}`}
      >
        <Info size="1.5rem" aria-hidden />
      </button>
      {place && (
        <span
          id={id}
          role="status"
          style={{ left: place.left, width: place.width }}
          className={`fade-in absolute z-10 block rounded-lg border border-edge bg-arch p-4 text-left font-sans text-base leading-normal font-normal tracking-normal text-ink ${place.above ? 'bottom-full mb-1' : 'top-full mt-1'}`}
        >
          {children}
        </span>
      )}
    </span>
  );
}
