-- Personal data for Whisky Kompas members. The whisky list itself ships with the site.
-- Every table is private: a member can only see and change their own rows.

create table public.shelf_items (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  whisky_key text        not null check (char_length(whisky_key) between 1 and 120),
  stars      smallint    check (stars between 1 and 5),
  want       boolean     not null default false,
  have       boolean     not null default false,
  note       text        not null default '' check (char_length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (user_id, whisky_key)
);
comment on table public.shelf_items is 'One row per member per whisky: star rating, want to try, on my shelf, note.';

create table public.profiles (
  user_id    uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  quiz       jsonb,
  imports    jsonb       not null default '[]' check (jsonb_typeof(imports) = 'array' and pg_column_size(imports) < 2000000),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Taste quiz result and whiskies the member added from a file.';

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger shelf_items_touch before update on public.shelf_items
  for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

alter table public.shelf_items enable row level security;
alter table public.profiles    enable row level security;

create policy "Members manage their own shelf" on public.shelf_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Members manage their own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.shelf_items, public.profiles from anon, authenticated;
grant select, insert, update, delete on public.shelf_items, public.profiles to authenticated;
