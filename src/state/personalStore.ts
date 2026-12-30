import type { Quiz } from '../lib/quiz';
import {
  emptyPersonal,
  GUEST_KEY,
  isEmptyItem,
  loadGuest,
  loadPersonal,
  mergeOnSignIn,
  userKey,
  writeLocal,
  type Personal,
  type ShelfItem,
} from '../lib/shelf';
import type { Imported } from '../lib/whisky';

/** The calls the store makes to the database. Every method throws on failure. */
export type Remote = {
  load(userId: string): Promise<Pick<Personal, 'shelf' | 'quiz' | 'imports'>>;
  saveShelf(userId: string, items: [string, ShelfItem][]): Promise<void>;
  removeShelf(userId: string, keys: string[]): Promise<void>;
  saveProfile(userId: string, profile: { quiz: Quiz | null; imports: Imported[] }): Promise<void>;
};

export type Sync =
  | 'device' // guest: saved in this browser only
  | 'loading' // signed in, nothing to show yet
  | 'load-failed' // signed in, could not fetch and nothing cached
  | 'saving'
  | 'saved'
  | 'save-failed'; // kept on this device, will retry

export type Snapshot = {
  personal: Personal;
  sync: Sync;
  /** How many whiskeys were carried from this device into the account at sign-in. */
  carriedOver: number;
};

const SAVE_DELAY = 600;
const RETRY_DELAY = 20_000;

/**
 * Holds one person's ratings, notes, quiz and imports. Changes show at once, are kept
 * in the browser, and are sent to Supabase shortly after when someone is signed in.
 */
export class PersonalStore {
  private userId: string | null = null;
  private snapshot: Snapshot;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private flushing: Promise<boolean> | null = null;
  private loaded = false;

  constructor(private remote: Remote | null) {
    this.snapshot = { personal: loadGuest(), sync: 'device', carriedOver: 0 };
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = () => this.snapshot;

  private get storageKey() {
    return this.userId ? userKey(this.userId) : GUEST_KEY;
  }
  private set(next: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    this.listeners.forEach((fn) => fn());
  }
  private setPersonal(personal: Personal, more: Partial<Snapshot> = {}) {
    const kept = writeLocal(this.storageKey, personal);
    this.set({ personal, ...more });
    return kept;
  }

  /** Call whenever the signed-in user changes. */
  async setUser(userId: string | null) {
    if (userId === this.userId) return;
    clearTimeout(this.timer);
    this.userId = userId;
    this.loaded = false;
    if (!userId) {
      this.set({ personal: loadGuest(), sync: 'device', carriedOver: 0 });
      return;
    }
    const cached = loadPersonal(userKey(userId));
    this.set({ personal: cached ?? emptyPersonal(), sync: cached ? 'saving' : 'loading', carriedOver: 0 });
    await this.load();
  }

  private async load() {
    const userId = this.userId;
    if (!userId || !this.remote) return;
    const hadCache = this.snapshot.sync !== 'loading';
    try {
      const remote = await this.remote.load(userId);
      if (this.userId !== userId) return;
      const guest = loadGuest();
      const before = new Set(this.snapshot.personal.unsaved.shelf);
      const merged = mergeOnSignIn(remote, this.snapshot.personal, guest);
      this.loaded = true;
      const kept = this.setPersonal(merged, {
        sync: 'saved',
        carriedOver: merged.unsaved.shelf.filter((k) => !before.has(k)).length,
      });
      if (kept) writeLocal(GUEST_KEY, emptyPersonal());
      if (this.dirty) void this.flush();
    } catch {
      if (this.userId !== userId) return;
      this.set({ sync: hadCache ? 'save-failed' : 'load-failed' });
      this.schedule(RETRY_DELAY);
    }
  }

  private get dirty() {
    const { unsaved } = this.snapshot.personal;
    return unsaved.profile || unsaved.shelf.length > 0;
  }
  private schedule(delay: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.retry(), delay);
  }

  /** Tries again now: fetches if that never worked, otherwise sends what is waiting. */
  async retry(): Promise<boolean> {
    if (!this.userId) return true;
    if (!this.loaded) {
      if (this.snapshot.sync === 'load-failed') this.set({ sync: 'loading' });
      await this.load();
      if (!this.loaded) return false;
    }
    return this.flush();
  }

  /** Sends waiting changes. Resolves true once everything is stored. */
  flush(): Promise<boolean> {
    this.flushing ??= this.send().finally(() => (this.flushing = null));
    return this.flushing;
  }

  private async send(): Promise<boolean> {
    const userId = this.userId;
    if (!userId || !this.remote) return true;
    clearTimeout(this.timer);
    try {
      while (this.dirty) {
        const sent = this.snapshot.personal;
        this.set({ sync: 'saving' });
        const keys = sent.unsaved.shelf;
        const gone = keys.filter((k) => isEmptyItem(sent.shelf[k]) && !Object.keys(sent.shelf[k]?.versus ?? {}).length);
        const kept = keys.filter((k) => !gone.includes(k));
        if (kept.length) await this.remote.saveShelf(userId, kept.map((k) => [k, sent.shelf[k]]));
        if (gone.length) await this.remote.removeShelf(userId, gone);
        if (sent.unsaved.profile) await this.remote.saveProfile(userId, sent);
        if (this.userId !== userId) return false;
        // Anything changed again while we were sending stays in the queue.
        const now = this.snapshot.personal;
        this.setPersonal({
          ...now,
          unsaved: {
            shelf: now.unsaved.shelf.filter((k) => !keys.includes(k) || now.shelf[k] !== sent.shelf[k]),
            profile: now.unsaved.profile && (now.quiz !== sent.quiz || now.imports !== sent.imports),
          },
        });
      }
      this.set({ sync: 'saved' });
      return true;
    } catch {
      if (this.userId !== userId) return false;
      this.set({ sync: 'save-failed' });
      this.schedule(RETRY_DELAY);
      return false;
    }
  }

  /* ---------- changes ---------- */

  /** Until the first fetch works we could overwrite ratings we have not seen, so changes wait. */
  get ready() {
    return this.snapshot.sync !== 'loading' && this.snapshot.sync !== 'load-failed';
  }

  private change(personal: Personal) {
    const kept = this.setPersonal(personal, this.userId ? { sync: 'saving' } : {});
    if (this.userId) this.schedule(SAVE_DELAY);
    return kept;
  }

  updateItem(key: string, patch: ShelfItem) {
    if (!this.ready) return false;
    const p = this.snapshot.personal;
    const shelf = { ...p.shelf, [key]: { ...p.shelf[key], ...patch } };
    const unsaved = this.userId ? { ...p.unsaved, shelf: [...new Set([...p.unsaved.shelf, key])] } : p.unsaved;
    return this.change({ ...p, shelf, unsaved });
  }

  updateProfile(patch: { quiz?: Quiz | null; imports?: Imported[] }) {
    if (!this.ready) return false;
    const p = this.snapshot.personal;
    return this.change({ ...p, ...patch, unsaved: { ...p.unsaved, profile: !!this.userId } });
  }

  dismissCarriedOver = () => this.set({ carriedOver: 0 });

  /** Another tab changed the same data. */
  onStorage = (event: { key: string | null }) => {
    if (event.key !== this.storageKey) return;
    const personal = loadPersonal(this.storageKey);
    if (personal) this.set({ personal });
  };

  /** Clears the signed-in copy from this device, for shared computers. */
  forgetDevice(userId: string) {
    try {
      localStorage.removeItem(userKey(userId));
    } catch {
      /* storage is blocked, so there is nothing to clear */
    }
  }
}
