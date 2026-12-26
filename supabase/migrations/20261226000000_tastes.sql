-- What a member tasted in each whisky, as names from the flavour wheel, such as 'smoky' or 'fresh-fruit'.
alter table public.shelf_items
  add column tastes text[] not null default '{}' check (cardinality(tastes) <= 12);
