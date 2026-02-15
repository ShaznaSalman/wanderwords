-- Wanderwords: each signed-in learner's progress, one private row per person.
-- Run it once in the Supabase SQL Editor of the project the app points at (js/config.js).
-- It only adds a new table; nothing that already exists is changed.

create table if not exists public.wanderwords_progress (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 500000),
  updated_at timestamptz not null default now()
);

create or replace function public.wanderwords_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists wanderwords_touch on public.wanderwords_progress;
create trigger wanderwords_touch before insert or update on public.wanderwords_progress
  for each row execute function public.wanderwords_touch();

-- only the owner can see or change their row
alter table public.wanderwords_progress enable row level security;
drop policy if exists "own progress: read" on public.wanderwords_progress;
drop policy if exists "own progress: add" on public.wanderwords_progress;
drop policy if exists "own progress: change" on public.wanderwords_progress;
drop policy if exists "own progress: remove" on public.wanderwords_progress;
create policy "own progress: read"   on public.wanderwords_progress for select to authenticated using (user_id = auth.uid());
create policy "own progress: add"    on public.wanderwords_progress for insert to authenticated with check (user_id = auth.uid());
create policy "own progress: change" on public.wanderwords_progress for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own progress: remove" on public.wanderwords_progress for delete to authenticated using (user_id = auth.uid());

-- newer Supabase projects give no table access by default: allow exactly what the app needs
revoke all on public.wanderwords_progress from anon, authenticated;
grant select, delete on public.wanderwords_progress to authenticated;
grant insert (user_id, data) on public.wanderwords_progress to authenticated;
grant update (data) on public.wanderwords_progress to authenticated;
