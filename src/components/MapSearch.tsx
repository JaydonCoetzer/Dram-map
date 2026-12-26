import { ArrowRight, MagnifyingGlass, X } from '@phosphor-icons/react';
import { useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { isPlaced, rand, region, type Whisky } from '../lib/whisky';
import { Bottle } from './Bottle';

const SHOWN = 8;

/** Finds one bottle to put in the middle of the map, or lights up every match. Nothing is taken off the map. */
export function MapSearch({
  value,
  onChange,
  matches,
  onPick,
  onShowAll,
}: {
  value: string;
  onChange: (v: string) => void;
  /** Best match first. */
  matches: Whisky[];
  onPick: (w: Whisky) => void;
  onShowAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = matches.slice(0, SHOWN);
  const onMap = matches.filter(isPlaced).length;
  const typed = value.trim().length > 1;
  const showing = open && typed;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const pick = (w: Whisky) => {
    if (!isPlaced(w)) return;
    close();
    // Puts the phone's keyboard away, so the map is not hidden behind it.
    (document.activeElement as HTMLElement | null)?.blur();
    onPick(w);
  };
  const showAll = () => {
    close();
    (document.activeElement as HTMLElement | null)?.blur();
    onShowAll();
  };
  const submit = () => {
    const name = value.trim().toLowerCase();
    const chosen =
      list[active] ?? matches.find((w) => w.name.toLowerCase() === name) ?? (matches.length === 1 ? matches[0] : null);
    if (chosen && isPlaced(chosen)) pick(chosen);
    else if (onMap) showAll();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && showing) {
      // Closes the list only. A second Escape leaves full screen.
      e.stopPropagation();
      e.preventDefault();
      close();
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && typed && list.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % list.length : i <= 0 ? list.length - 1 : i - 1));
    }
  };

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && close()}
    >
      <label htmlFor="map-search" className="sr-only">
        Find a bottle on the map
      </label>
      <MagnifyingGlass size="1.3rem" className="search-icon" aria-hidden />
      <input
        id="map-search"
        type="text"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        role="combobox"
        aria-expanded={showing}
        aria-controls="map-matches"
        aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `map-match-${active}` : undefined}
        className="field search pr-12 text-base"
        placeholder="Find a bottle"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          className="search-clear"
          onClick={() => {
            onChange('');
            close();
          }}
        >
          <X size="1.2em" weight="bold" aria-hidden />
        </button>
      )}
      {showing && (
        // Pressing the list must not take focus from the search box, or the list would close before the tap lands.
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-10 mt-1 max-h-[min(26rem,52dvh)] overflow-auto overscroll-contain rounded-lg border border-line bg-page shadow-[0_12px_32px_#13140d29]"
        >
          {onMap > 1 && (
            <button
              type="button"
              className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line bg-tint px-4 py-2 text-left font-semibold hover:underline"
              onClick={showAll}
            >
              Show all {onMap} on the map
              <ArrowRight size="1.2em" aria-hidden />
            </button>
          )}
          {!list.length && <p className="px-4 py-3">No match. Try a shorter name, or a flavour such as honey.</p>}
          <ul id="map-matches" role="listbox" aria-label="Matching bottles">
            {list.map((w, i) => {
              const row = 'flex w-full items-center gap-3 px-3 py-2 text-left';
              const inside = (
                <>
                  <Bottle whisky={w} className="h-13 w-9 flex-none" />
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-semibold">{w.name}</span>
                    <span className="block text-sm text-mute">
                      {isPlaced(w) ? region(w) : 'Not on the map yet. Open its page.'}
                      {isPlaced(w) && w.price ? `, ${rand(w.price.rand)}` : ''}
                    </span>
                  </span>
                </>
              );
              return (
                <li
                  key={w.key}
                  id={`map-match-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={`cursor-pointer border-b border-line last:border-0 hover:bg-tint ${i === active ? 'bg-tint' : ''}`}
                  onClick={() => pick(w)}
                >
                  {isPlaced(w) ? (
                    <div className={row}>{inside}</div>
                  ) : (
                    <Link to={`/whiskies/${w.key}`} tabIndex={-1} className={row}>
                      {inside}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </form>
  );
}
