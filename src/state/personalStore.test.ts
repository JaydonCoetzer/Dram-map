import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { convertFirstSite, emptyPersonal, GUEST_KEY, loadGuest, loadPersonal, startFresh, userKey, type ShelfItem } from '../lib/shelf';
import { PersonalStore, type Remote } from './personalStore';

function fakeRemote(rows: Record<string, ShelfItem> = {}) {
  const db = { rows: { ...rows }, profile: { quiz: null as never, imports: [] as never[] }, down: false };
  const check = () => {
    if (db.down) throw new Error('offline');
  };
  const remote: Remote = {
    load: async () => (check(), { shelf: { ...db.rows }, ...db.profile }),
    saveShelf: async (_, items) => {
      check();
      for (const [k, i] of items) db.rows[k] = i;
    },
    removeShelf: async (_, keys) => {
      check();
      for (const k of keys) delete db.rows[k];
    },
    saveProfile: async (_, p) => {
      check();
      db.profile = { quiz: p.quiz as never, imports: p.imports as never[] };
    },
  };
  return { db, remote };
}

beforeEach(() => {
  vi.useFakeTimers();
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
});
afterEach(() => vi.useRealTimers());

test('a new visitor starts with nothing', () => {
  expect(new PersonalStore(null).get().personal.shelf).toEqual({});
});

test('carries over ratings from the first site', () => {
  localStorage.setItem('dm_big', 'false');
  localStorage.setItem('dm_rate', '{"a":1,"b":-1,"c":1}');
  localStorage.setItem('dm_shelf', '{"c":{"stars":5,"note":"nice"},"d":{"want":true},"e":{"stars":3},"f":{"want":false}}');
  const { shelf } = new PersonalStore(null).get().personal;
  expect(shelf).toEqual({
    a: { stars: 4 },
    b: { stars: 2 },
    c: { stars: 5, note: 'nice' },
    d: { want: true, stars: undefined },
    e: { stars: 3 },
  });
});

test('first site visitors who never rated keep the six starting likes', () => {
  const p = convertFirstSite({ rate: null, shelf: null, quiz: null, imports: null });
  expect(Object.keys(p.shelf)).toHaveLength(6);
  expect(p.shelf.jameson).toEqual({ stars: 4 });
});

test('signing in keeps account ratings, adds device ratings and empties the guest copy', async () => {
  const { db, remote } = fakeRemote({ a: { stars: 5 } });
  const store = new PersonalStore(remote);
  store.updateItem('a', { stars: 1, note: 'mine' });
  store.updateItem('b', { want: true });
  await store.setUser('u1');
  await store.flush();
  expect(db.rows).toEqual({ a: { stars: 5, note: 'mine' }, b: { want: true } });
  expect(store.get()).toMatchObject({ sync: 'saved', carriedOver: 2 });
  expect(loadPersonal(GUEST_KEY)!.shelf).toEqual({});
  await store.setUser(null);
  expect(store.get().personal.shelf).toEqual({});
});

test('changes made offline survive a restart and are sent later', async () => {
  const { db, remote } = fakeRemote({ a: { stars: 5 }, b: { stars: 3 } });
  const store = new PersonalStore(remote);
  await store.setUser('u1');
  db.down = true;
  store.updateItem('a', { stars: 2 });
  store.updateItem('b', { stars: undefined });
  await vi.advanceTimersByTimeAsync(1000);
  expect(store.get().sync).toBe('save-failed');

  const later = new PersonalStore(remote);
  await later.setUser('u1');
  expect(later.get().personal.shelf.a.stars).toBe(2);
  expect(later.get().sync).toBe('save-failed');
  db.down = false;
  await vi.advanceTimersByTimeAsync(21_000);
  expect(db.rows).toEqual({ a: { stars: 2 } });
  expect(later.get().sync).toBe('saved');
  expect(loadPersonal(userKey('u1'))!.unsaved.shelf).toEqual([]);
});

test('a change made while another is being sent is not lost', async () => {
  const { db, remote } = fakeRemote();
  const store = new PersonalStore(remote);
  await store.setUser('u1');
  const save = remote.saveShelf;
  let first = true;
  remote.saveShelf = async (u, items) => {
    if (first) {
      first = false;
      store.updateItem('a', { note: 'second' });
    }
    await save(u, items);
  };
  store.updateItem('a', { note: 'first' });
  await vi.advanceTimersByTimeAsync(5000);
  expect(db.rows.a.note).toBe('second');
});

test('nothing can be changed until the account has loaded once', async () => {
  const { db, remote } = fakeRemote({ a: { stars: 5 } });
  db.down = true;
  const store = new PersonalStore(remote);
  await store.setUser('u1');
  expect(store.get().sync).toBe('load-failed');
  expect(store.updateItem('a', { want: true })).toBe(false);
  db.down = false;
  await store.retry();
  expect(store.updateItem('a', { want: true })).toBe(true);
  await store.flush();
  expect(db.rows.a).toEqual({ stars: 5, want: true });
});

test('starting fresh clears our own data and nothing else', () => {
  // Like the browser's storage: the names are listed, the methods are not.
  const storage = (kept: Record<string, string>) =>
    Object.create(
      {
        getItem(this: Record<string, string>, k: string) { return this[k] ?? null; },
        setItem(this: Record<string, string>, k: string, v: string) { this[k] = v; },
        removeItem(this: Record<string, string>, k: string) { delete this[k]; },
      },
      Object.getOwnPropertyDescriptors(kept),
    ) as Storage;
  const old = { shelf: { jameson: { stars: 5 } }, quiz: null, imports: [], unsaved: { shelf: [], profile: false } };
  const local = storage({ [GUEST_KEY]: JSON.stringify(old), dm_seen: '["jameson"]', dm_big: 'false', 'another-site': 'keep' });
  const session = storage({ potstill_pick: '1', other: 'keep' });
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', session);
  expect(startFresh()).toBe(true);
  expect(loadGuest()).toEqual(emptyPersonal());
  expect(Object.keys(local).sort()).toEqual(['another-site', GUEST_KEY]);
  expect(Object.keys(session)).toEqual(['other']);
});
