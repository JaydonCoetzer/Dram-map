import type { User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { fits, flipFilter, type FilterKey, type Filters, type SortKey } from '../lib/filters';
import { matchesSearch } from '../lib/search';
import { quizPoint } from '../lib/quiz';
import { setTextSize } from '../lib/textSize';
import { readLocal, toggleStars, writeLocal, type ListSort, type ShelfItem } from '../lib/shelf';
import { remote, supabase } from '../lib/supabase';
import { badgesOf, matchFor as match, ratedOf } from '../lib/taste';
import { isPlaced, withImports, type Point, type Whisky } from '../lib/whisky';
import { PersonalStore } from './personalStore';

const store = new PersonalStore(remote);

/** `sort` is null until the visitor picks one. */
export type ListView = { filters: Filters; sort: ListSort | null; query: string; full: boolean   /** The bottle to stand in the middle of the shelf again after a visit to its page. */
  bottle?: string;
};

export const PAGE_SIZE = 24;

function useAppState() {
  const { personal, sync, carriedOver } = useSyncExternalStore(store.subscribe, store.get);
  const { shelf, quiz, imports } = personal;

  /* ---------- who is signed in ---------- */
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      // Supabase asks that no other call is made inside this callback, so step out of it first.
      setTimeout(() => void store.setUser(session?.user.id ?? null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const again = () => void store.retry();
    window.addEventListener('online', again);
    window.addEventListener('storage', store.onStorage);
    return () => {
      window.removeEventListener('online', again);
      window.removeEventListener('storage', store.onStorage);
    };
  }, []);

  /** Returns 'unsaved' when changes could not be sent first, unless forced. */
  const signOut = useCallback(
    async (force = false): Promise<'done' | 'unsaved' | 'failed'> => {
      if (!supabase || !user) return 'done';
      if (!force && !(await store.retry())) return 'unsaved';
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) return 'failed';
      store.forgetDevice(user.id);
      return 'done';
    },
    [user],
  );

  /* ---------- whiskeys ---------- */
  const all = useMemo(() => withImports(imports), [imports]);
  const byKey = useMemo(() => new Map(all.map((w) => [w.key, w])), [all]);

  const liked = useCallback((w: Whisky) => (shelf[w.key]?.stars ?? 0) >= 4, [shelf]);
  const disliked = useCallback((w: Whisky) => [1, 2].includes(shelf[w.key]?.stars ?? 0), [shelf]);
  const likedWhiskies = useMemo(() => all.filter(isPlaced).filter(liked), [all, liked]);
  /** Points that stand for the visitor's taste: liked bottles, those named in the quiz, and the quiz result. */
  const anchors = useMemo<Point[]>(
    () => [
      ...new Set([...likedWhiskies, ...(quiz?.answers?.loves ?? []).map((k) => byKey.get(k)!).filter((w) => w && isPlaced(w))]),
      ...(quiz ? [quizPoint(quiz)] : []),
    ] as Point[],
    [likedWhiskies, quiz, byKey],
  );

  /* ---------- what the ratings add up to ---------- */
  const rated = useMemo(() => ratedOf(shelf, byKey), [shelf, byKey]);
  /** How well a whisky suits this person, or null until enough are rated. */
  const matchFor = useCallback((w: Whisky) => match(w, rated), [rated]);
  const badges = useMemo(() => badgesOf(shelf, byKey, !!quiz), [shelf, byKey, quiz]);

  const rate = useCallback((key: string, stars: number) => {
    const now = store.get().personal.shelf[key]?.stars;
    return store.updateItem(key, { stars: toggleStars(now, stars) });
  }, []);
  const updateItem = useCallback((key: string, patch: ShelfItem) => store.updateItem(key, patch), []);

  /* ---------- searching ---------- */
  const [filters, setFilters] = useState<Filters>({});
  const [query, setQueryState] = useState('');
  const [sort, setSortState] = useState<SortKey>('known');
  const [limit, setLimit] = useState(PAGE_SIZE);
  /** How My list is shown. Kept here, so coming back from a bottle finds it the same. */
  const [listView, setListView] = useState<ListView>({ filters: {}, sort: null, query: '', full: false });

  const setQuery = useCallback((q: string) => {
    setQueryState(q);
    setLimit(PAGE_SIZE);
  }, []);
  const setSort = useCallback((s: SortKey) => {
    setSortState(s);
    setLimit(PAGE_SIZE);
  }, []);
  const toggleFilter = useCallback((key: FilterKey, value: string) => {
    setLimit(PAGE_SIZE);
    setFilters((f) => flipFilter(f, key, value));
  }, []);
  /** Starts a fresh search, dropping whatever was set before. */
  const startSearch = useCallback((next: { filters?: Filters; query?: string } = {}) => {
    setFilters(next.filters ?? {});
    setQueryState(next.query ?? '');
    setLimit(PAGE_SIZE);
  }, []);
  const shown = useMemo(
    () => all.filter((w) => fits(w, filters, shelf) && matchesSearch(w, query)),
    [all, filters, shelf, query],
  );

  /* ---------- this device ---------- */
  const [bigText, setBigText] = useState(() => readLocal<boolean>('dm_big') ?? false);
  useEffect(() => {
    setTextSize(bigText);
    writeLocal('dm_big', bigText);
  }, [bigText]);

  const [seenKeys, setSeenKeys] = useState(() => readLocal<string[]>('dm_seen') ?? []);
  /** The bottle whose heart was just tapped, so the page can say where it went. */
  const [justSaved, setJustSaved] = useState<{ key: string } | null>(null);
  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(null), 7000);
    return () => clearTimeout(t);
  }, [justSaved]);

  /** Bottles this person said they have not had, so we do not ask again. */
  const [notHad, setNotHad] = useState(() => readLocal<string[]>('dm_nothad') ?? []);
  const markNotHad = useCallback((key: string, yes: boolean) => {
    setNotHad((s) => {
      const next = [...s.filter((k) => k !== key), ...(yes ? [key] : [])];
      writeLocal('dm_nothad', next);
      return next;
    });
  }, []);
  const markSeen = useCallback((key: string) => {
    setSeenKeys((s) => {
      const next = [key, ...s.filter((k) => k !== key)].slice(0, 4);
      writeLocal('dm_seen', next);
      return next;
    });
  }, []);

  return {
    accountsOn: !!supabase,
    user,
    authReady,
    recovering,
    setRecovering,
    signOut,
    sync,
    carriedOver,
    canEdit: store.ready,
    retrySync: () => void store.retry(),
    dismissCarriedOver: store.dismissCarriedOver,
    all,
    byKey,
    shelf,
    quiz,
    imports,
    liked,
    disliked,
    likedWhiskies,
    anchors,
    rated,
    matchFor,
    badges,
    rate,
    updateItem,
    setQuiz: (q: typeof quiz) => store.updateProfile({ quiz: q }),
    setImports: (i: typeof imports) => store.updateProfile({ imports: i }),
    filters,
    query,
    sort,
    limit,
    shown,
    setQuery,
    setSort,
    setLimit,
    toggleFilter,
    listView,
    setListView,
    startSearch,
    bigText,
    setBigText,
    seenKeys,
    notHad,
    markNotHad,
    justSaved,
    setJustSaved,
    markSeen,
  };
}

const Context = createContext<ReturnType<typeof useAppState> | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useAppState()}>{children}</Context.Provider>;
}

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('useApp needs AppStateProvider');
  return value;
}
