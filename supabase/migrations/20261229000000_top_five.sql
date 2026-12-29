alter table public.shelf_items
  add column top smallint check (top between 1 and 5);
