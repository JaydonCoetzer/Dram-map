import { ArrowRight, Check } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { savedWhiskies } from '../lib/shelf';
import { loadSteps, saveSteps, stepsOpen } from '../lib/steps';
import { ENOUGH } from '../lib/taste';
import { useApp } from '../state/AppState';

type Step = { title: string; about: string; done: boolean; to: string; state?: object };

/** What to try next, with a tick for what is done. Null for someone who has not started, or who is through. */
export function useNextSteps() {
  const { shelf, byKey, quiz, rated } = useApp();
  const [kept, setKept] = useState(loadSteps);
  const known = !!quiz || rated.length >= ENOUGH;
  const steps: Step[] = [
    { title: 'Tell us your taste', about: 'The quiz takes about two minutes.', done: known, to: '/quiz' },
    {
      title: 'Save a bottle to try',
      about: 'Tap the heart on any bottle.',
      done: Object.values(shelf).some((i) => i.want),
      to: known ? '/quiz' : '/whiskies',
    },
    {
      title: 'See it on the map',
      about: 'Whiskeys that taste alike sit close together.',
      done: !!kept.map,
      to: known ? '/map?taste=1' : '/map',
    },
    {
      title: `Rate ${ENOUGH} whiskeys you've had`,
      about: rated.length ? `${Math.min(rated.length, ENOUGH)} of ${ENOUGH} done. Then every bottle shows how well it suits you.` : 'Then every bottle shows how well it suits you.',
      done: rated.length >= ENOUGH,
      to: '/rate',
    },
  ];
  const started = known || savedWhiskies(shelf, byKey).length > 0;
  const open = started && stepsOpen(kept) && steps.some((s) => !s.done);
  const hide = () => {
    saveSteps({ hidden: true });
    setKept({ ...kept, hidden: true });
  };
  return { steps: open ? steps : null, hide };
}

/** Shown on the home page, and at the end of the quiz results. */
export function NextSteps({ steps, onHide }: { steps: Step[]; onHide?: () => void }) {
  const { state, pathname } = useLocation();
  const title = useRef<HTMLHeadingElement>(null);
  const next = steps.find((s) => !s.done);
  useEffect(() => {
    if (!loadSteps().since) saveSteps({ since: Date.now() });
  }, []);
  // Straight from the quiz: this is what they came for.
  const arriving = !!onHide && !!state?.next;
  useEffect(() => {
    if (!arriving) return;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: 'start' });
  }, [arriving]);
  return (
    <section aria-labelledby="steps-title" className={onHide ? 'wrap py-6 sm:py-8' : 'mt-9'}>
      <div className="rounded-lg bg-band p-4 sm:p-7">
        <h2 ref={title} id="steps-title" tabIndex={-1} className="scroll-mt-32 text-3xl outline-none sm:text-4xl">
          What to do next
        </h2>
        <p className="mt-1 text-mute">
          {steps.filter((s) => s.done).length} of {steps.length} done
        </p>
        <ol className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {steps.map((s) => (
            <li key={s.title}>
              <Link
                // On the results themselves, their matches are the page they are on.
                to={s.to === pathname ? '/whiskies' : s.to}
                className={`flex h-full items-center gap-3 rounded-lg border p-3.5 transition-[border-color,scale] duration-150 ease-out active:scale-[0.99] ${
                  s === next ? 'border-accent bg-tint' : 'border-line bg-page hover:border-ink'
                }`}
              >
                <span className={`grid h-7 w-7 flex-none place-items-center rounded-full border-2 ${s.done ? 'border-accent bg-accent text-page' : 'border-accent'}`}>
                  {s.done && <Check size="1rem" weight="bold" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug font-semibold">
                    {s.title}
                    {s.done && <span className="sr-only">, done</span>}
                  </span>
                  {!s.done && <span className="mt-0.5 block text-sm leading-snug text-mute">{s.about}</span>}
                </span>
                {!s.done && <ArrowRight size="1.2rem" className="flex-none" aria-hidden />}
              </Link>
            </li>
          ))}
        </ol>
        {onHide && (
          <button className="btn btn-quiet mt-2 -mb-2" onClick={onHide}>
            Hide this
          </button>
        )}
      </div>
    </section>
  );
}
