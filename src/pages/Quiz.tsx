import { ArrowLeft, Check } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { RateCard } from '../components/RateCard';
import { SaveStatus } from '../components/Rating';
import { pageUrl, ShareButton } from '../components/Share';
import { Grid, WhiskyCard } from '../components/ui';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { enjoyed, QUESTIONS, quizMatches, scoreQuiz, STYLES, tasteName, type Answers, type Pick, type Quiz } from '../lib/quiz';
import { ENOUGH, nextRound } from '../lib/taste';
import { rand, region } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** Answers so far, so looking something up halfway does not lose them. */
const DRAFT = 'potstill_quiz';
type Draft = {
  step: number;
  answers: Answers;
  /** The bottles to rate in this quiz, and which one is up. */
  round?: string[];
  at?: number;
};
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
  const { quiz, setQuiz, all: whiskeys, byKey, canEdit, shelf, rated, notHad } = useApp();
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
  const page = draft?.step ?? -1;
  const shown = useRef(page);
  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);

  // Bottles they have not rated yet, so doing the quiz again teaches us something new.
  const needsRound = !!draft && QUESTIONS[draft.step].kind === 'rate' && canEdit && !draft.round?.some((k) => byKey.has(k));
  useEffect(() => {
    if (!needsRound) return;
    const fresh = nextRound(whiskeys, (k) => !!shelf[k]?.stars || notHad.includes(k), draft.answers.know === 'new' ? 5 : 8);
    setDraft({ ...draft, round: fresh.map((w) => w.key), at: 0 });
  });

  if (!draft && quiz) return <Results quiz={quiz} title={title} onRedo={() => setDraft({ step: 0, answers: quiz.answers ?? {} })} />;

  const { step, answers, round: keys, at = 0 } = draft ?? { step: 0, answers: {} as Answers };
  const q = QUESTIONS[step];
  const value = q.kind === 'rate' || q.kind === 'styles' ? undefined : answers[q.id];
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const set = (v: string | string[]) => setDraft({ ...draft, step, answers: { ...answers, [q.id]: v } });
  const next = (v?: string | string[]) => {
    const all = q.kind === 'rate' || q.kind === 'styles' ? answers : { ...answers, [q.id]: v ?? value ?? [] };
    if (step + 1 < QUESTIONS.length) return setDraft({ ...draft, step: step + 1, answers: all });
    setQuiz(scoreQuiz(all, byKey, rated));
    setDraft(null);
  };

  const round = (keys ?? []).map((k) => byKey.get(k)).filter((w) => !!w);
  const here = Math.min(at, Math.max(0, round.length - 1));
  const given = round.filter((w) => shelf[w.key]?.stars).length;
  const styled = [...(answers.enjoy ?? []), ...(answers.curious ?? [])];
  /** Each style is one they enjoy, one they want to try, or neither. */
  const setStyle = (id: string, kind: 'enjoy' | 'curious') => {
    const without = (list: string[] = []) => list.filter((x) => x !== id);
    const on = answers[kind]?.includes(id);
    const next = { ...answers, enjoy: without(answers.enjoy), curious: without(answers.curious) };
    if (!on) next[kind] = [...next[kind], id];
    setDraft({ ...draft, step, answers: next });
  };
  const ready = q.kind === 'styles' ? styled.length > 0 : picked.length > 0;
  const row = 'btn min-h-13 w-full justify-start gap-3 px-5 py-2.5 text-left text-base';
  const most = q.kind === 'many' ? (q.most ?? 99) : 1;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 lg:py-8">
      <title>Taste quiz | Potstill</title>
      <div className="flex min-h-12 items-center justify-between gap-4">
        {step ? (
          <button className="btn btn-quiet" onClick={() => setDraft({ ...draft, step: step - 1, answers })}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            Back
          </button>
        ) : quiz ? (
          <button className="btn btn-quiet" onClick={() => setDraft(null)}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            My matches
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
        {q.kind === 'rate' ? (
          round[here] && (
            <RateCard
              small
              whisky={round[here]}
              at={here}
              total={round.length}
              onNext={() =>
                here + 1 < round.length ? setDraft({ step, answers, round: keys, at: here + 1 }) : next()
              }
              onBack={() => setDraft({ step, answers, round: keys, at: here - 1 })}
            />
          )
        ) : q.kind === 'styles' ? (
          <ul className="divide-y divide-line">
            {STYLES.map((s) => (
              <li key={s.id} role="group" aria-label={s.label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <span className="min-w-0 flex-[1_1_9rem]">
                  <span className="block text-lg leading-tight font-semibold">{s.label}</span>
                  {s.hint && <span className="block text-sm text-mute">{s.hint}</span>}
                </span>
                <span className="flex gap-2">
                  {(['enjoy', 'curious'] as const).map((kind) => {
                    const on = !!answers[kind]?.includes(s.id);
                    return (
                      <button
                        key={kind}
                        disabled={!canEdit}
                        aria-pressed={on}
                        onClick={() => setStyle(s.id, kind)}
                        className={`btn px-3.5 whitespace-nowrap ${on ? 'btn-on' : ''}`}
                      >
                        {kind === 'enjoy' ? 'Enjoy it' : 'Want to try'}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        ) : q.kind === 'whisky' ? (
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
          <button className={`btn min-h-12 w-full text-lg ${ready ? 'btn-main' : ''}`} disabled={!canEdit} onClick={() => next()}>
            {q.kind === 'rate' ? (given || here ? 'Skip the rest' : 'Skip these') : ready ? 'Next' : q.kind === 'whisky' ? q.skip : 'Skip this one'}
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
  const { all, byKey, disliked, rated } = useApp();
  const { close, curious, missing, wild } = useMemo(
    () => quizMatches(quiz, all, disliked, 8, rated),
    [quiz, all, disliked, rated],
  );
  const [name, about] = tasteName(quiz);
  const loves = enjoyed(quiz.answers, byKey, rated).slice(0, 3).map((w) => w.name);
  const left = ENOUGH - rated.length;
  const newFirst = quiz.answers?.mood === 'new';

  const closeSection = (
    <section key="close" className="mt-8">
      <h2 className="mb-5 text-3xl">Bottles that fit your taste</h2>
      {close.length ? (
        <Picks picks={close} />
      ) : (
        <p className="text-lg">Nothing fits all your answers. Try a higher budget, or a little more smoke.</p>
      )}
    </section>
  );
  const curiousSection = (curious.length > 0 || missing.length > 0) && (
    <section key="curious" className="mt-9">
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
    <div className="wrap py-7 lg:py-9">
      <title>Your taste | Potstill</title>
      <h1 ref={title} tabIndex={-1} className="text-[min(2rem,10vw)] outline-none sm:text-5xl">
        Your taste: {name.toLowerCase()}
      </h1>
      <p className="mt-3 max-w-prose text-xl">
        {about}
        {loves.length > 0 && ` We started from ${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(loves)}.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn btn-main" onClick={onRedo}>
          Take the quiz again
        </button>
        <Link to="/rate" className="btn">
          Rate more whiskeys
        </Link>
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
      {left > 0 && (
        <p className="mt-4 max-w-prose text-mute">
          You have rated {rated.length} of {ENOUGH}. Rate {left} more and every bottle shows how well it suits you.
        </p>
      )}
      <SaveStatus />

      {newFirst ? [curiousSection, closeSection] : [closeSection, curiousSection]}

      {wild && (
        <section className="mt-9 grid items-center gap-6 rounded-lg bg-band p-5 sm:grid-cols-[16rem_minmax(0,1fr)] sm:gap-10 sm:p-8">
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
