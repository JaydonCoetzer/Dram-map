import { ArrowLeft } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Grid, WhiskyCard } from '../components/ui';
import { QUESTIONS, quizPicks, scoreQuiz, tasteName } from '../lib/quiz';
import { useApp } from '../state/AppState';

export function QuizPage() {
  const { quiz, setQuiz, all, disliked, canEdit } = useApp();
  const { state } = useLocation();
  const [answers, setAnswers] = useState<number[]>(() => {
    // The home page asks the first question itself.
    const first: unknown = state?.first;
    return typeof first === 'number' && QUESTIONS[0].options[first] ? [first] : [];
  });
  const title = useRef<HTMLHeadingElement>(null);
  const step = answers.length;
  const done = step === QUESTIONS.length;

  // Move focus with the question, so screen readers read it and Tab starts at the answers.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else {
      title.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [step]);

  const answer = (i: number) => {
    const next = [...answers, i];
    if (next.length === QUESTIONS.length) setQuiz(scoreQuiz(next));
    setAnswers(next);
  };

  if (done && quiz) {
    const [name, about] = tasteName(quiz);
    const picks = quizPicks(quiz, all, disliked, 8);
    return (
      <div className="wrap py-10 lg:py-14">
        <p className="text-lg text-mute">Your taste</p>
        <title>Taste quiz | Potstill</title>
        <h1 ref={title} tabIndex={-1} className="text-5xl outline-none sm:text-5xl">
          {name}
        </h1>
        <p className="mt-3 text-xl">{about}</p>
        <h2 className="mt-10 mb-5 text-3xl">Bottles to try, in your budget</h2>
        <Grid>
          {picks.map((w) => (
            <WhiskyCard key={w.key} whisky={w} />
          ))}
        </Grid>
        <div className="mt-12 flex flex-wrap gap-3">
          <Link to="/shelf" className="btn btn-main">
            Go to my shelf
          </Link>
          <button className="btn" onClick={() => setAnswers([])}>
            Redo the quiz
          </button>
        </div>
      </div>
    );
  }

  const q = QUESTIONS[step] ?? QUESTIONS[0];
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 lg:py-14">
      <div className="flex min-h-12 items-center justify-between gap-4">
        {step ? (
          <button className="btn btn-quiet" onClick={() => setAnswers(answers.slice(0, -1))}>
            <ArrowLeft size="1.2em" weight="bold" aria-hidden />
            Back
          </button>
        ) : (
          <Link to="/" className="btn btn-quiet">
            Close
          </Link>
        )}
        <p className="text-mute">
          Question {step + 1} of {QUESTIONS.length}
        </p>
      </div>
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {QUESTIONS.map((_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i <= step ? 'bg-gold' : 'bg-line'}`} />
        ))}
      </div>
      <title>Taste quiz | Potstill</title>
      <h1 ref={title} tabIndex={-1} className="mt-10 text-3xl outline-none sm:text-4xl">
        {q.title}
      </h1>
      <div className="mt-6 grid gap-3">
        {q.options.map((o, i) => (
          <button
            key={`${step}-${o}`}
            disabled={!canEdit}
            onClick={() => answer(i)}
            className="btn min-h-16 justify-start px-6 text-left text-xl"
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
