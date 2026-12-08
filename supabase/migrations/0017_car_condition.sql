-- 2car: condition report — the seller's checklist about a car (crash, flood, papers, service)
-- with photos of the service book. Run in Supabase Dashboard > SQL Editor after 0016.
-- Safe to run more than once.
--
-- Shape (checked loosely here, fully in src/lib/condition.ts):
--   { "items": { "no_flood": "yes" | "no" | "unknown", ... },
--     "note": "...", "docs": ["<uid>/<car>/docs/<file>.jpg", ...],
--     "service_km": 85000, "service_date": "2026-10" }
-- Cars are already readable by everyone (when published) and editable by their seller,
-- so the column needs no new policies. Photos live in the seller's own storage folder.

alter table public.cars
  add column if not exists condition            jsonb,
  add column if not exists condition_updated_at timestamptz;

do $$
begin
  alter table public.cars add constraint cars_condition_shape check (
    condition is null
    or (
      jsonb_typeof(condition) = 'object'
      and jsonb_typeof(coalesce(condition -> 'items', '{}'::jsonb)) = 'object'
      and jsonb_typeof(coalesce(condition -> 'docs', '[]'::jsonb)) = 'array'
      and jsonb_array_length(coalesce(condition -> 'docs', '[]'::jsonb)) <= 6
      and char_length(coalesce(condition ->> 'note', '')) <= 1000
      and pg_column_size(condition) <= 8000
    )
  );
exception when duplicate_object then null;
end;
$$;

-- When the checklist changes, record when (buyers see "อัปเดตเมื่อ ...").
create or replace function public.touch_car_condition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.condition is not null then new.condition_updated_at := now(); end if;
  elsif new.condition is distinct from old.condition then
    new.condition_updated_at := case when new.condition is null then null else now() end;
  else
    new.condition_updated_at := old.condition_updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists cars_touch_condition on public.cars;
create trigger cars_touch_condition
  before insert or update on public.cars
  for each row execute function public.touch_car_condition();

-- "No crash, no flood" search filter.
create index if not exists cars_condition_clean_idx on public.cars ((condition -> 'items' ->> 'no_flood'), (condition -> 'items' ->> 'no_major_crash'))
  where condition is not null;
