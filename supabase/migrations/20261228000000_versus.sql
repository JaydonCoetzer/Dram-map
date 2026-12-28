-- Which of two liked whiskies a member prefers: {"talisker10": 1} on a row means it was chosen over Talisker 10, 0 means too close to call.
alter table public.shelf_items
  add column versus jsonb not null default '{}' check (jsonb_typeof(versus) = 'object' and pg_column_size(versus) < 20000);
