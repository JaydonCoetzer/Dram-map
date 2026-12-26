import { ArrowLeft, Check } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { pageUrl, ShareButton } from '../components/Share';
import { Grid, WhiskyCard } from '../components/ui';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { QUESTIONS, quizMatches, scoreQuiz, tasteName, type Answers, type Pick, type Quiz } from '../lib/quiz';
import { rand, region } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** Answers so far, so looking something up halfway does not lose them. */
const DRAFT = 'potstill_quiz';
type Draft = { step: number; answers: Answers };
function readDraft(): Draft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as Draft | null;
    return d && QUESTIONS[d.step] && d.answers ? d : null;
  } catch {
    return null;
  }
}
function keepDraft(d: Draft | null) {
  try {
    if (d) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {
    // Private windows can refuse. The quiz still works.
  }
}

export function QuizPage() {
  const { quiz, setQuiz, byKey, canEdit } = useApp();
  const { state } = useLocation();
  const navigate = useNavigate();
  // Null shows the results.
  const [draft, setDraft] = useState<Draft | null>(() => {
    // The home page asks the first question itself.
    const first: unknown = state?.first;
    if (QUESTIONS[0].kind === 'one' && QUESTIONS[0].options.some((o) => o.id === first))
      return { step: 1, answers: { know: first as string } };
    return readDraft() ?? (quiz?.answers && !state?.redo ? null : { step: 0, answers: quiz?.answers ?? {} });
  });
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    keepDraft(draft);
    // Used once. Otherwise coming back to this page would start the quiz again.
    if (state) navigate('/quiz', { replace: true, state: null, preventScrollReset: true });
  }, [draft, state, navigate]);

  // Move focus with the question, so screen readers read it and Tab starts at the answers.
  const at = draft?.step ?? -1;
  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [at]);

  if (!draft && quiz) return <Results quiz={quiz} title={title} onRedo={() => setDraft({ step: 0, answers: quiz.answers ?? {} })} />;

  const { step, answers } = draft ?? { step: 0, answers: {} };
  const q = QUESTIONS[step];
  const value = answers[q.id];
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const set = (v: string | string[]) => setDraft({ step, answers: { ...answers, [q.id]: v } });
  const next = (v?: string | string[]) => {
    const all = { ...answers, [q.id]: v ?? value ?? [] };
    if (step + 1 < QUESTIONS.length) return setDraft({ step: step + 1, answers: all });
    setQuiz(scoreQuiz(all, byKey));
    setDraft(null);
  };
  const row = 'btn min-h-13 w-full justify-start gap-3 px-5 py-2.5 text-left text-base';
  const most = q.kind === 'one' ? 1 : (q.most ?? 99);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 lg:py-12">
      <title>Taste quiz | Potstill</title>
      <div className="flex min-h-12 items-center justify-between gap-4">
        {step ? (
          <button className="btn btn-quiet" onClick={() => setDraft({ step: step - 1, answers })}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            Back
          </button>
        ) : (
          <Link to="/" className="btn btn-quiet">
            Close
          </Link>
        )}
        <p className="text-right text-mute">
          Question {step + 1} of {QUESTIONS.length}
        </p>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {QUESTIONS.map((x, i) => (
          <span key={x.id} className={`h-2 flex-1 rounded-full ${i <= step ? 'bg-gold' : 'bg-line'}`} />
        ))}
      </div>
      <h1 ref={title} tabIndex={-1} className="mt-8 text-3xl outline-none sm:text-4xl">
        {q.title}
      </h1>
      {q.help && <p className="mt-3 text-lg text-mute">{q.help}</p>}

      <div className="mt-6" key={q.id}>
        {q.kind === 'whisky' ? (
          <WhiskyPicker
            chosen={picked.filter((k) => byKey.has(k))}
            most={q.most}
            hide={q.id === 'wild' ? answers.loves : answers.wild}
            onChange={set}
          />
        ) : (
          <div className={`grid grid-cols-1 gap-3 ${q.kind === 'many' ? 'sm:grid-cols-2' : ''}`} role="group" aria-label={q.title}>
            {q.options.map((o) => {
              const on = picked.includes(o.id);
              return (
                <button
                  key={o.id}
                  disabled={!canEdit || (q.kind === 'many' && !on && picked.length >= most)}
                  aria-pressed={on}
                  onClick={() =>
                    q.kind === 'one' ? next(o.id) : set(on ? picked.filter((x) => x !== o.id) : [...picked, o.id])
                  }
                  className={`${row} ${on ? 'btn-on' : ''}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight">{o.label}</span>
                    {o.hint && <span className={`mt-0.5 block text-sm font-normal ${on ? '' : 'text-mute'}`}>{o.hint}</span>}
                  </span>
                  {on && <Check size="1.4rem" weight="bold" className="flex-none" aria-hidden />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {q.kind !== 'one' && (
        <div className="-mx-4 mt-4 bg-page px-4 py-4 [@media(min-height:42rem)]:sticky [@media(min-height:42rem)]:bottom-0">
          <button className={`btn min-h-12 w-full text-lg ${picked.length ? 'btn-main' : ''}`} disabled={!canEdit} onClick={() => next()}>
            {picked.length ? 'Next' : q.kind === 'whisky' ? q.skip : 'Skip this one'}
          </button>
        </div>
      )}
    </div>
  );
}

const Picks = ({ picks }: { picks: Pick[] }) => (
  <Grid>
    {picks.map(({ w, why }) => (
      <WhiskyCard key={w.key} whisky={w} extra={why} />
    ))}
  </Grid>
);

function Results({
  quiz,
  title,
  onRedo,
}: {
  quiz: Quiz;
  title: React.RefObject<HTMLHeadingElement | null>;
  onRedo: () => void;
}) {
  const { all, byKey, disliked } = useApp();
  const { close, curious, missing, wild } = useMemo(() => quizMatches(quiz, all, disliked), [quiz, all, disliked]);
  const [name, about] = tasteName(quiz);
  const loves = (quiz.answers?.loves ?? []).map((k) => byKey.get(k)?.name).filter(Boolean);
  const newFirst = quiz.answers?.mood === 'new';

  const closeSection = (
    <section key="close" className="mt-12">
      <h2 className="mb-5 text-3xl">Bottles that fit your taste</h2>
      {close.length ? (
        <Picks picks={close} />
      ) : (
        <p className="text-lg">Nothing fits all your answers. Try a higher budget, or a little more smoke.</p>
      )}
    </section>
  );
  const curiousSection = (curious.length > 0 || missing.length > 0) && (
    <section key="curious" className="mt-14">
      <h2 className="mb-5 text-3xl">For your curious side</h2>
      {curious.length > 0 && <Picks picks={curious} />}
      {missing.length > 0 && (
        <p className={`text-lg text-mute ${curious.length ? 'mt-6' : ''}`}>
          Nothing in your budget and smoke level from: {missing.join(', ')}.
        </p>
      )}
    </section>
  );

  return (
    <div className="wrap py-10 lg:py-14">
      <title>Your taste | Potstill</title>
      <h1 ref={title} tabIndex={-1} className="text-[min(2rem,10vw)] outline-none sm:text-5xl">
        Your taste: {name.toLowerCase()}
      </h1>
      <p className="mt-3 max-w-prose text-xl">
        {about}
        {loves.length > 0 && ` We started from ${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(loves as string[])}.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn" onClick={onRedo}>
          Change my answers
        </button>
        <ShareButton
          label="Share my matches"
          title="My whisky matches"
          text={[
            `My whisky taste: ${name.toLowerCase()}`,
            ...[...close.slice(0, 4), ...curious.slice(0, 2), ...(wild ? [wild] : [])].map((p) => `- ${p.w.name}, ${rand(p.w.price!.rand)}`),
          ].join('\n')}
          url={pageUrl('quiz')}
        />
      </div>

      {newFirst ? [curiousSection, closeSection] : [closeSection, curiousSection]}

      {wild && (
        <section className="mt-14 grid items-center gap-6 rounded-lg bg-band p-5 sm:grid-cols-[16rem_minmax(0,1fr)] sm:gap-10 sm:p-8">
          <span className="grid h-72 place-items-end justify-center rounded-lg bg-tile pt-6 pb-5">
            <Bottle whisky={wild.w} className="h-60 w-auto" />
          </span>
          <div>
            <h2 className="text-3xl">Your wild card</h2>
            <p className="mt-4 text-2xl leading-tight font-semibold">{wild.w.name}</p>
            <p className="mt-2 text-lg">{wild.why}.</p>
            <p className="mt-2 text-lg text-mute">
              {region(wild.w)}, {rand(wild.w.price!.rand)}
            </p>
            <Link to={`/whiskies/${wild.w.key}`} className="btn btn-main mt-5">
              See this whisky
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
