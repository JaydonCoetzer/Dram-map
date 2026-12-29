import { createClient } from '@supabase/supabase-js';
import type { Remote } from '../state/personalStore';
import type { Quiz } from './quiz';
import type { ShelfItem } from './shelf';
import type { Imported } from './whisky';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** An expired or used email link comes back as #error_description=... Read it before anything clears the URL. */
export const linkError = new URLSearchParams(window.location.hash.slice(1)).get('error_description');

/** Null until the two environment variables are set. The site then works in guest mode only. */
export const supabase = url && key ? createClient(url, key) : null;

type Row = { whisky_key: string; stars: number | null; want: boolean; have: boolean; note: string; tastes: string[]; versus: Record<string, 0 | 1>; top: number | null };

export const remote: Remote | null = supabase && {
  async load(userId) {
    const [items, profile] = await Promise.all([
      supabase.from('shelf_items').select('whisky_key,stars,want,have,note,tastes,versus,top').eq('user_id', userId),
      supabase.from('profiles').select('quiz,imports').eq('user_id', userId).maybeSingle(),
    ]);
    if (items.error) throw items.error;
    if (profile.error) throw profile.error;
    const shelf: Record<string, ShelfItem> = {};
    for (const r of items.data as Row[])
      shelf[r.whisky_key] = { stars: r.stars ?? undefined, want: r.want, have: r.have, note: r.note, tastes: r.tastes?.length ? r.tastes : undefined, versus: Object.keys(r.versus ?? {}).length ? r.versus : undefined, top: r.top ?? undefined };
    return {
      shelf,
      quiz: (profile.data?.quiz ?? null) as Quiz | null,
      imports: (profile.data?.imports ?? []) as Imported[],
    };
  },
  async saveShelf(userId, items) {
    const { error } = await supabase.from('shelf_items').upsert(
      items.map(([whisky_key, i]) => ({
        user_id: userId,
        whisky_key,
        stars: i.stars ?? null,
        want: !!i.want,
        have: !!i.have,
        note: i.note ?? '',
        tastes: i.tastes ?? [],
        versus: i.versus ?? {},
        top: i.top ?? null,
      })),
    );
    if (error) throw error;
  },
  async removeShelf(userId, keys) {
    const { error } = await supabase.from('shelf_items').delete().eq('user_id', userId).in('whisky_key', keys);
    if (error) throw error;
  },
  async saveProfile(userId, { quiz, imports }) {
    const { error } = await supabase.from('profiles').upsert({ user_id: userId, quiz, imports });
    if (error) throw error;
  },
};
