import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SaveStatus } from '../components/Rating';
import { linkError, supabase } from '../lib/supabase';
import { useApp } from '../state/AppState';

const MIN_PASSWORD = 8;
const returnTo = () => `${window.location.origin}${import.meta.env.BASE_URL}account`;

/** Turns Supabase's error codes into something a person can act on. */
function explain(error: { code?: string; message: string; status?: number }) {
  switch (error.code) {
    case 'invalid_credentials':
      return "That email and password don't match. Check both, or use “Forgot my password”.";
    case 'email_not_confirmed':
      return 'Please confirm your email first. Look for our message in your inbox or spam folder.';
    case 'user_already_exists':
    case 'email_exists':
      return 'There is already an account for that email. Choose “Sign in” instead.';
    case 'weak_password':
      return `Please choose a stronger password, with at least ${MIN_PASSWORD} characters.`;
    case 'same_password':
      return 'That is your current password. Please choose a different one.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many tries in a short time. Please wait a few minutes and try again.';
    case 'email_address_invalid':
    case 'validation_failed':
      return "That email address doesn't look right. Please check it.";
    case 'signup_disabled':
      return 'New accounts are closed at the moment.';
    // Someone asked for a sign-in link without having an account.
    case 'otp_disabled':
      return 'We have no account for that email. Choose “Create account” instead.';
  }
  if (!error.status) return "We can't reach the server. Check your internet connection and try again.";
  return 'Something went wrong on our side. Please try again in a few minutes.';
}

const Shell = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6 lg:py-16">
    <title>{`${title} | Potstill`}</title>
    <h1 className="text-5xl">{title}</h1>
    {children}
  </div>
);

const Problem = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="rounded-md border-2 border-bad px-4 py-3 font-semibold text-bad">
      {children}
    </p>
  ) : null;

function PasswordField({
  value,
  onChange,
  label,
  isNew,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  isNew: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor="password" className="text-lg font-bold">
        {label}
      </label>
      {isNew && (
        <p id="password-help" className="text-mute">
          At least {MIN_PASSWORD} characters. Three words in a row works well.
        </p>
      )}
      <div className="mt-1 flex gap-2">
        <input
          id="password"
          type={show ? 'text' : 'password'}
          required
          minLength={isNew ? MIN_PASSWORD : undefined}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          aria-describedby={isNew ? 'password-help' : undefined}
          className="field min-h-14 min-w-0 flex-1 text-lg"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="btn w-24" aria-pressed={show} onClick={() => setShow(!show)}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

type Mode = 'signin' | 'signup' | 'link' | 'forgot';

function SignIn() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(
    linkError ? 'That email link has expired or was already used. Please ask for a new one.' : '',
  );
  const [sent, setSent] = useState(false);

  const go = (next: Mode) => {
    setMode(next);
    setProblem('');
    setSent(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setProblem('');
    const address = email.trim();
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) setProblem(explain(error));
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: returnTo() },
        });
        if (error) setProblem(explain(error));
        // No session means Supabase wants the email confirmed first.
        else if (!data.session) setSent(true);
      } else if (mode === 'link') {
        const { error } = await supabase.auth.signInWithOtp({
          email: address,
          options: { emailRedirectTo: returnTo(), shouldCreateUser: false },
        });
        if (error) setProblem(explain(error));
        else setSent(true);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: returnTo() });
        if (error) setProblem(explain(error));
        else setSent(true);
      }
    } catch {
      setProblem(explain({ message: '' }));
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <Shell title="Check your email">
        <div role="status" className="mt-5 space-y-3 text-lg">
          <p>
            We sent a message to <strong className="break-words">{email.trim()}</strong>.
          </p>
          <p>
            {mode === 'signup'
              ? 'Open it and tap the link to finish creating your account.'
              : mode === 'link'
                ? 'Open it and tap the link to sign in.'
                : 'Open it and tap the link to choose a new password.'}
          </p>
          <p className="text-mute">
            Nothing after a few minutes? Look in your spam or junk folder.
            {mode === 'signup' && ' If you already have an account with this email, sign in instead.'}
          </p>
        </div>
        <button className="btn mt-6" onClick={() => go('signin')}>
          Back to sign in
        </button>
      </Shell>
    );

  const text = {
    signin: ['Sign in', 'Sign in'],
    signup: ['Create your account', 'Create account'],
    link: ['Sign in by email', 'Email me a sign-in link'],
    forgot: ['Forgot your password?', 'Email me a reset link'],
  }[mode];
  const usesPassword = mode === 'signin' || mode === 'signup';

  return (
    <Shell title={text[0]}>
      <p className="mt-3 text-lg text-mute">
        {mode === 'link'
          ? 'No password needed. We email you a link, you tap it, and you are in.'
          : mode === 'forgot'
            ? 'Type your email and we will send you a link to choose a new one.'
            : 'Your ratings, notes and shelf will be there on your phone, tablet and computer.'}
      </p>
      {usesPassword && (
        <div className="mt-6 grid grid-cols-2 gap-2" role="group" aria-label="Sign in or create an account">
          <button className={`btn ${mode === 'signin' ? 'btn-on' : ''}`} aria-pressed={mode === 'signin'} onClick={() => go('signin')}>
            Sign in
          </button>
          <button className={`btn ${mode === 'signup' ? 'btn-on' : ''}`} aria-pressed={mode === 'signup'} onClick={() => go('signup')}>
            Create account
          </button>
        </div>
      )}
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Problem>{problem}</Problem>
        <div>
          <label htmlFor="email" className="text-lg font-bold">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            className="field mt-1 min-h-14 text-lg"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {usesPassword && (
          <PasswordField
            label={mode === 'signup' ? 'Choose a password' : 'Password'}
            isNew={mode === 'signup'}
            value={password}
            onChange={setPassword}
          />
        )}
        <button className="btn btn-main min-h-14 w-full text-lg" disabled={busy}>
          {busy ? 'One moment…' : text[1]}
        </button>
      </form>
      <div className="mt-6 flex flex-col items-start gap-1">
        {mode === 'signin' && (
          <>
            <button className="link min-h-11" onClick={() => go('forgot')}>
              Forgot my password
            </button>
            <button className="link min-h-11" onClick={() => go('link')}>
              Email me a sign-in link instead
            </button>
          </>
        )}
        {!usesPassword && (
          <button className="link min-h-11" onClick={() => go('signin')}>
            Back to sign in
          </button>
        )}
        <p className="mt-3 text-mute">You can use the whole site without an account.</p>
      </div>
    </Shell>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setProblem('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setProblem(explain(error));
      else onDone();
    } catch {
      setProblem(explain({ message: '' }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Shell title="Choose a new password">
      <form onSubmit={submit} className="mt-6 space-y-5">
        <Problem>{problem}</Problem>
        <PasswordField label="New password" isNew value={password} onChange={setPassword} />
        <button className="btn btn-main min-h-14 w-full text-lg" disabled={busy}>
          {busy ? 'One moment…' : 'Save new password'}
        </button>
      </form>
    </Shell>
  );
}

function Member() {
  const { user, shelf, signOut } = useApp();
  const [state, setState] = useState<'idle' | 'busy' | 'unsaved' | 'failed'>('idle');
  const items = Object.values(shelf);
  const leave = async (force: boolean) => {
    setState('busy');
    const result = await signOut(force);
    setState(result === 'done' ? 'idle' : result);
  };
  return (
    <Shell title="Your account">
      <p className="mt-3 text-lg">
        Signed in as <strong className="break-words">{user!.email}</strong>
      </p>
      <dl className="mt-6 divide-y divide-line border-y border-line text-lg">
        {(
          [
            ['Whiskies rated', items.filter((i) => i.stars).length],
            ['Want to try', items.filter((i) => i.want).length],
            ['On your shelf', items.filter((i) => i.have).length],
          ] as const
        ).map(([label, n]) => (
          <div key={label} className="flex justify-between py-3">
            <dt>{label}</dt>
            <dd className="font-bold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      <SaveStatus />
      {state === 'unsaved' && (
        <div className="mt-4">
          <Problem>
            Some changes are not saved to your account yet. If you sign out now, you will lose them.
          </Problem>
          <button className="btn mt-3" onClick={() => void leave(true)}>
            Sign out and lose those changes
          </button>
        </div>
      )}
      {state === 'failed' && (
        <Problem>We couldn't sign you out. Check your internet connection and try again.</Problem>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/shelf" className="btn btn-main">
          Go to my shelf
        </Link>
        <button className="btn" disabled={state === 'busy'} onClick={() => void leave(false)}>
          {state === 'busy' ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </Shell>
  );
}

export function Account() {
  const { accountsOn, authReady, user, recovering, setRecovering } = useApp();
  if (!accountsOn)
    return (
      <Shell title="Accounts are not open yet">
        <p className="mt-3 text-lg">
          You can still use the whole site. Your ratings and notes are saved in this browser, on this device.
        </p>
        <Link to="/shelf" className="btn btn-main mt-6">
          Go to my shelf
        </Link>
      </Shell>
    );
  if (!authReady) return <Shell title="One moment…">{null}</Shell>;
  if (user && recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  return user ? <Member /> : <SignIn />;
}
