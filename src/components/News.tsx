import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { dueNews, markNews } from '../lib/news';
import { isEmptyItem } from '../lib/shelf';
import { useApp } from '../state/AppState';
import { Dialog } from './Dialog';

/** Tells people who have been here before that the quiz has changed. Once, and only for a week. */
export function News() {
  const { shelf, quiz, seenKeys, notHad } = useApp();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [due, setDue] = useState(() =>
    dueNews(!!quiz || seenKeys.length > 0 || notHad.length > 0 || Object.values(shelf).some((i) => !isEmptyItem(i))),
  );
  // Not in the middle of the quiz, a sign-in or adding a copied list. It waits for the next page.
  const show = due && !['/quiz', '/account'].includes(pathname) && !hash.startsWith('#copy');
  useEffect(() => {
    if (show && !markNews()) setDue(false);
  }, [show]);
  if (!show) return null;

  return (
    <Dialog title="We've made some updates" onClose={() => setDue(false)}>
      {(close) => (
        <>
          <p className="mt-2">
            The taste quiz is new: a few quick questions about the whiskeys and flavours you like. Start it again for better
            suggestions.
          </p>
          <p className="mt-2">Your saved whiskeys, stars and notes stay as they are.</p>
          <div className="mt-5 grid gap-2.5">
            <button
              className="btn btn-main min-h-12"
              autoFocus
              onClick={() => {
                close();
                navigate('/quiz', { state: { fresh: true } });
              }}
            >
              Redo my taste quiz
            </button>
            <button className="btn min-h-12" onClick={close}>
              Skip
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
