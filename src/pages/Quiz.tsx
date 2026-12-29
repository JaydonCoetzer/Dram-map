import {
  ArrowLeft, BeerBottle, BowlSteam, Bread, Cake, Campfire, Check, Coffee, Flower, IceCream, OrangeSlice, PintGlass,
  TeaBag, Tree, Waves, type Icon,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bottle } from '../components/Bottle';
import { NextSteps, useNextSteps } from '../components/NextSteps';
import { RateRound } from '../components/Versus';
import { SaveStatus } from '../components/Rating';
import { TasteProfile } from '../components/TasteProfile';
import { pageUrl, ShareButton } from '../components/Share';
import { FlavourProfile } from '../components/FlavourProfile';
import { Grid, Rail, WhiskyCard } from '../components/ui';
import { WhiskyPicker } from '../components/WhiskyPicker';
import { asked, enjoyed, questionsFor, quizMatches, scoreQuiz, startFrom, tasteName, type Answers, type Pick, type Quiz } from '../lib/quiz';
import { myProfile } from '../lib/profile';
import { suggestions } from '../lib/suggest';
import { ENOUGH, nextRound, spend } from '../lib/taste';
import { rand, region } from '../lib/whisky';
import { useApp } from '../state/AppState';

/** Pictures for the everyday questions. */
const ICONS: Record<string, Icon | undefined> = {
  'pudding light': OrangeSlice, 'pudding middle': IceCream, 'pudding rich': BowlSteam, 'pudding cake': Cake,
  'drink crisp': PintGlass, 'drink tea': TeaBag, 'drink ginger': BeerBottle, 'drink coffee': Coffee,
  'smell garden': Flower, 'smell baking': Bread, 'smell sea': Waves, 'smell fire': Campfire, 'smell wood': Tree,
};

/** Answers so far, so looking something up halfway does not lose them. */
const DRAFT = 'potstill_quiz8';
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
    return d?.answers && questionsFor(d.answers.know)[d.step] ? d : null;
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
    // Starting over: nothing filled in. Their old matches stay until they finish.
    if (state?.fresh) return { step: 0, answers: {} };
    // Enough ratings show a taste too, so nobody has to do the quiz to see theirs.
    const known = quiz?.answers || rated.length >= ENOUGH;
    return readDraft() ?? (known && !state?.redo ? null : { step: 0, answers: startFrom(quiz?.answers) });
  });
  /** They answered the last question just now. */
  const [finished, setFinished] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    keepDraft(draft);
    // Used once. Otherwise coming back to this page would start the quiz again.
    if (!state) return;
    // Asked for from the results on this very page, which is already open.
    if (!draft) setDraft({ step: 0, answers: startFrom(quiz?.answers) });
    navigate('/quiz', { replace: true, state: null, preventScrollReset: true });
  }, [draft, state, navigate, quiz]);

  // Move focus with the question, so screen readers read it and Tab starts at the answers.
  const page = draft?.step ?? -1;
  const shown = useRef(page);
  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);

  const questions = questionsFor(draft?.answers.know);
  // Their favourites, then well known bottles. Never one with stars already, so doing the quiz again teaches us more.
  const needsRound = !!draft && questions[draft.step].kind === 'rate' && canEdit && !draft.round;
  useEffect(() => {
    if (!needsRound) return;
    const loves = asked(draft.answers).loves ?? [];
    const mine = loves.filter((k) => byKey.has(k) && !shelf[k]?.stars);
    const done = (k: string) => !!shelf[k]?.stars || notHad.includes(k) || loves.includes(k);
    const fresh = nextRound(whiskeys, done, (draft.answers.know === 'new' ? 5 : 6) - mine.length);
    setDraft({ ...draft, round: [...mine, ...fresh.map((w) => w.key)], at: 0 });
  });

  if (!draft && quiz) return <Results quiz={quiz} title={title} finished={finished} onRedo={() => setDraft({ step: 0, answers: startFrom(quiz.answers) })} />;
  if (!draft) return <FromRatings title={title} />;

  const { step, answers, round: keys, at = 0 } = draft ?? { step: 0, answers: {} as Answers };
  const q = questions[step];
  const value = q.kind === 'rate' ? undefined : answers[q.id];
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const set = (v: string[]) =>
    // Other favourites mean other bottles to rate.
    setDraft({ step, answers: { ...answers, [q.id]: v }, ...(q.kind !== 'whisky' && { round: keys, at }) });
  const next = (v?: string) => {
    const all = q.kind === 'rate' ? answers : { ...answers, [q.id]: v ?? value ?? (q.kind === 'one' ? undefined : []) };
    if (step + 1 < questions.length)
      // How well they know whisky decides which bottles to rate.
      return setDraft({ step: step + 1, answers: all, ...(q.id !== 'know' && { round: keys, at }) });
    setQuiz(scoreQuiz(asked(all), byKey, rated));
    setFinished(true);
    setDraft(null);
  };

  const round = (keys ?? []).map((k) => byKey.get(k)).filter((w) => !!w);
  const here = Math.min(at, Math.max(0, round.length - 1));
  const given = round.filter((w) => shelf[w.key]?.stars).length;
  const ready = picked.length > 0;
  const row = 'btn min-h-13 w-full justify-start gap-3 px-5 py-2.5 text-left text-base';

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 lg:py-8">
      <title>Taste quiz | Potstill</title>
      <div className="flex min-h-12 items-center justify-between gap-4">
        {step ? (
          <button className="btn btn-quiet" onClick={() => setDraft({ ...draft, step: step - 1, answers })}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            Back
          </button>
        ) : quiz || rated.length >= ENOUGH ? (
          <button className="btn btn-quiet" onClick={() => setDraft(null)}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            My taste
          </button>
        ) : (
          <Link to="/" className="btn btn-quiet">
            Close
          </Link>
        )}
        <p className="text-right text-mute">
          {/* The first answer decides how many there are. */}
          Question {step + 1} {step > 0 && `of ${questions.length}`}
        </p>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {questions.map((x, i) => (
          <span key={x.id} className={`h-2 flex-1 rounded-full ${i <= step ? 'bg-gold' : 'bg-line'}`} />
        ))}
      </div>
      <h1 ref={title} tabIndex={-1} className="mt-5 text-3xl outline-none sm:mt-8 sm:text-4xl">
        {q.title}
      </h1>
      {q.help && <p className="mt-2 text-lg text-mute sm:mt-3">{q.help}</p>}

      <div className="mt-4 sm:mt-6" key={q.id}>
        {q.kind === 'rate' ? (
          round[here] && (
            <RateRound
              small
              had={answers.loves?.includes(round[here].key)}
              whisky={round[here]}
              at={here}
              total={round.length}
              onNext={() =>
                here + 1 < round.length ? setDraft({ step, answers, round: keys, at: here + 1 }) : next()
              }
              onBack={() => setDraft({ step, answers, round: keys, at: here - 1 })}
            />
          )
        ) : q.kind === 'whisky' ? (
          <WhiskyPicker
            chosen={picked.filter((k) => byKey.has(k))}
            most={q.most}
            onChange={set}
          />
        ) : (
          <div className={`grid gap-3 ${q.kind === 'many' ? 'grid-cols-1 gap-2.5 min-[360px]:grid-cols-2' : 'grid-cols-1'}`} role="group" aria-label={q.title}>
            {q.options.map((o) => {
              const on = picked.includes(o.id);
              const Icon = ICONS[`${q.id} ${o.id}`];
              return (
                <button
                  key={o.id}
                  disabled={!canEdit}
                  aria-pressed={on}
                  onClick={() =>
                    q.kind === 'one' ? next(o.id) : set(on ? picked.filter((x) => x !== o.id) : [...picked, o.id])
                  }
                  className={`${row} ${q.kind === 'many' ? 'rounded-lg px-3.5' : ''} ${on ? 'btn-on' : ''}`}
                >
                  {Icon && <Icon size="1.7em" className="flex-none" aria-hidden />}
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

      {/* Every question has a way on, answered or not. */}
      <div
        className={`-mx-4 bg-page px-4 ${
          // Rating has its own buttons, which must never end up behind this one.
          q.kind === 'rate' ? 'py-2' : 'mt-4 py-4 [@media(min-height:42rem)]:sticky [@media(min-height:42rem)]:bottom-0'
        }`}
      >
        <button className={`btn min-h-12 w-full ${q.kind === 'rate' ? 'border-transparent bg-transparent underline underline-offset-4' : 'text-lg'} ${ready ? 'btn-main' : ''}`} disabled={!canEdit} onClick={() => next()}>
          {ready ? 'Next' : q.kind === 'rate' && (given || here) ? 'Skip the rest' : q.skip}
        </button>
      </div>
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

/** Their taste going by stars alone, for those who rated plenty but have not done the quiz. */
function FromRatings({ title }: { title: React.RefObject<HTMLHeadingElement | null> }) {
  const { all, byKey, shelf, rated, anchors, matchFor } = useApp();
  const picks = useMemo(
    () => suggestions('like', { all, shelf, rated, anchors, matchFor, limit: spend(shelf, byKey) }).slice(0, 8),
    [all, byKey, shelf, rated, anchors, matchFor],
  );
  return (
    <div className="wrap py-5">
      <title>Your taste | Potstill</title>
      <h1 ref={title} tabIndex={-1} className="text-[min(2rem,10vw)] outline-none sm:text-5xl">
        My taste
      </h1>
      <div className="-mt-4">
        <TasteProfile />
      </div>
      {picks.length > 0 && (
        <section aria-labelledby="picks-title">
          <h2 id="picks-title" className="mb-5 text-3xl">
            Bottles that fit your taste
          </h2>
          <Rail whiskies={picks} label="Bottles that fit your taste" extra={(w) => `${matchFor(w)}% match for you`} />
        </section>
      )}
    </div>
  );
}

function Results({
  quiz,
  title,
  finished,
  onRedo,
}: {
  quiz: Quiz;
  title: React.RefObject<HTMLHeadingElement | null>;
  finished: boolean;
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
  const shape = myProfile(rated, quiz);
  const { steps } = useNextSteps();
  const home = (
    <Link to="/" state={{ next: true }} className="btn btn-main">
      {finished ? "Done, what's next?" : 'Go to the home page'}
    </Link>
  );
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
    <div className="wrap py-5">
      <title>Your taste | Potstill</title>
      <div className={shape ? 'grid items-center gap-x-12 gap-y-4 md:grid-cols-[minmax(0,1fr)_18rem]' : ''}>
      <div>
      {finished && (
        <p className="mb-2 flex items-center gap-2 font-semibold text-good">
          <Check size="1.2em" weight="bold" aria-hidden />
          All done, thank you
        </p>
      )}
      <h1 ref={title} tabIndex={-1} className="text-[min(2rem,10vw)] outline-none sm:text-5xl">
        Your taste: {name.toLowerCase()}
      </h1>
      <p className="mt-3 max-w-prose text-xl">
        {about}
        {loves.length > 0 && ` We started from ${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(loves)}.`}
      </p>
      </div>
      {shape && <FlavourProfile shape={shape} about="Your taste" className="mx-auto w-full max-w-72" />}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        {home}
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
      <p className="mt-4 max-w-prose text-mute">
        The more you rate, the better these get.{' '}
        {left > 0
          ? `Rate ${left} more and every bottle shows how well it suits you.`
          : `You have rated ${rated.length} so far.`}{' '}
        <Link to="/rate" className="link">
          Rate more whiskeys
        </Link>
      </p>
      <SaveStatus quiet />

      {newFirst ? [curiousSection, closeSection] : [closeSection, curiousSection]}

      {left <= 0 && <TasteProfile brief />}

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

      {steps ? <NextSteps steps={steps} /> : <div className="mt-9">{home}</div>}

      <p className="mt-7 text-mute">
        Changed your mind?{' '}
        <button className="link min-h-11" onClick={onRedo}>
          Take the quiz again
        </button>{' '}
        whenever you like.
      </p>
    </div>
  );
}
