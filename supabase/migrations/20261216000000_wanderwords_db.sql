-- Wanderwords database
-- =====================
-- Run this whole file once in the Supabase SQL Editor (it is safe to run again).
--
--  1. COURSE CONTENT (ww_regions, ww_languages, ww_stops, ww_stop_entries, ww_translations,
--     ww_dialogue_lines, ww_notes, ww_script_tables, ww_ranks)
--     Anyone may read it; only you change it, from the dashboard's Table Editor.
--     The app reads it on start-up and keeps its built-in copy for offline use.
--  2. LEARNER PROGRESS (ww_learners, ww_device_miles, ww_landings, ww_word_memory,
--     ww_lang_progress, ww_starred)
--     One set of rows per signed-in person. Row level security: you only ever see your own rows,
--     and the app writes them only through ww_push, which checks and merges every value.
--  3. FUNCTIONS the app calls: ww_pull(), ww_push(p), ww_delete_my_progress()
--  4. A one-time copy of anyone's progress from the older wanderwords_progress table, if it exists.

-- ============================================================ 1. course content
create table if not exists public.ww_regions (
  id   text primary key check (id ~ '^[a-z]{2,20}$'),
  name text not null check (length(name) between 1 and 60),
  sort int  not null default 0
);

create table if not exists public.ww_languages (
  id           text primary key check (id ~ '^[a-z]{2,3}$'),
  name         text not null check (length(name) between 1 and 40),
  native       text not null check (length(native) between 1 and 40),
  city         text not null check (length(city) between 1 and 40),
  airport      text not null check (airport ~ '^[A-Z]{3}$'),
  flight       text not null check (flight ~ '^[A-Z]{2} [0-9]{1,4}$'),
  gate         text not null check (gate ~ '^[A-Z][0-9]{1,2}$'),
  tts          text not null check (tts ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),         -- the browser voice, e.g. ta-IN
  ink          text not null check (ink ~ '^#[0-9a-fA-F]{6}$'),                         -- the language's colour
  font         text not null default '' check (font ~ '^[A-Za-z0-9 ]{0,40}$'),          -- a Google font for the script
  rtl          boolean not null default false,                                          -- written right to left
  nospace      boolean not null default false,                                          -- no spaces between words (Japanese, Chinese, Thai)
  latin        boolean not null default false,                                          -- written in Latin letters
  accents      text not null default '' check (length(accents) <= 40 and accents !~ '[<>&"'' ]'),
  regions      text[] not null default '{}',
  where_spoken text not null default '' check (length(where_spoken) <= 300),
  sort         int  not null default 0,
  active       boolean not null default true                                            -- untick to hide a language
);

create table if not exists public.ww_stops (
  id     int  primary key check (id between 1 and 99),
  icon   text not null check (length(icon) between 1 and 16 and icon !~ '[<>&"'']'),
  title  text not null check (length(title) between 1 and 60),
  sort   int  not null default 0,
  active boolean not null default true
);

-- the English of every word and sentence; a word's id in learners' progress is stop × 100 + pos,
-- so never change the pos of a word people have learned: add new words at the end instead
create table if not exists public.ww_stop_entries (
  stop_id int  not null references public.ww_stops (id) on update cascade on delete cascade,
  kind    text not null check (kind in ('word', 'sentence')),
  pos     int  not null check (pos between 0 and 99),
  en      text not null unique check (length(en) between 1 and 200),
  primary key (stop_id, kind, pos)
);

-- one row per language and entry. text: the word in its own script; sentences put / between the tiles.
-- roman: Latin letters for languages in other scripts (empty for French, Spanish…)
create table if not exists public.ww_translations (
  lang_id text not null references public.ww_languages (id) on update cascade on delete cascade,
  en      text not null references public.ww_stop_entries (en) on update cascade on delete cascade,
  text    text not null check (length(text) between 1 and 300),
  roman   text not null default '' check (length(roman) <= 300),
  primary key (lang_id, en)
);

create table if not exists public.ww_dialogue_lines (
  stop_id int  not null references public.ww_stops (id) on update cascade on delete cascade,
  pos     int  not null check (pos between 0 and 50),
  speaker text not null check (speaker in ('A', 'B')),          -- B is the learner
  en      text not null references public.ww_stop_entries (en) on update cascade on delete cascade,
  primary key (stop_id, pos)
);

create table if not exists public.ww_notes (
  lang_id text not null references public.ww_languages (id) on update cascade on delete cascade,
  en      text not null references public.ww_stop_entries (en) on update cascade on delete cascade,
  note    text not null check (length(note) between 1 and 600),
  primary key (lang_id, en)
);

-- the Writing / Sounds page: each row of the table is "letter sound,letter sound,…"
create table if not exists public.ww_script_tables (
  lang_id text   not null references public.ww_languages (id) on update cascade on delete cascade,
  pos     int    not null check (pos between 0 and 20),
  title   text   not null check (length(title) between 1 and 80),
  rows    text[] not null check (cardinality(rows) between 1 and 40),
  primary key (lang_id, pos)
);

create table if not exists public.ww_ranks (
  miles int  primary key check (miles >= 0),
  name  text not null check (length(name) between 1 and 40)
);

-- everyone can read the course; nobody can change it through the app (only the dashboard can)
do $$
declare t text;
begin
  foreach t in array array['ww_regions','ww_languages','ww_stops','ww_stop_entries','ww_translations','ww_dialogue_lines','ww_notes','ww_script_tables','ww_ranks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "anyone can read" on public.%I', t);
    execute format('create policy "anyone can read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- ============================================================ 2. learner progress
create table if not exists public.ww_learners (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  goal           int  not null default 30 check (goal between 1 and 1000),           -- miles a day
  current_lang   text not null default '' check (current_lang ~ '^[a-z]{0,3}$'),
  settings       jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 20000),
  streak         int  not null default 0 check (streak between 0 and 100000),
  last_day       date,                                                                -- the last day with practice
  day_date       date,                                                                -- today's goal counter…
  day_miles      int  not null default 0 check (day_miles between 0 and 1000000),     -- …and its miles
  client_updated bigint not null default 0,                                           -- when the device last changed settings (ms)
  updated_at     timestamptz not null default now()
);
-- badges earned: { "first": "2026-12-14", … }, each with the first date it was earned
alter table public.ww_learners add column if not exists badges jsonb not null default '{}'
  check (jsonb_typeof(badges) = 'object' and pg_column_size(badges) < 10000);

-- miles are kept per device, so two devices that both earned miles add up
create table if not exists public.ww_device_miles (
  user_id uuid not null references auth.users (id) on delete cascade,
  device  text not null check (device ~ '^[A-Za-z0-9_-]{1,40}$'),
  miles   int  not null check (miles between 0 and 100000000),
  primary key (user_id, device)
);

-- passport stamps: a stop landed in a language, with the first date it was landed
create table if not exists public.ww_landings (
  user_id   uuid not null references auth.users (id) on delete cascade,
  lang_id   text not null references public.ww_languages (id) on update cascade,
  stop_id   int  not null references public.ww_stops (id) on update cascade,
  landed_on date not null,
  primary key (user_id, lang_id, stop_id)
);

-- spaced repetition: each learned word's memory box (0–6) and when it is next due
create table if not exists public.ww_word_memory (
  user_id     uuid not null references auth.users (id) on delete cascade,
  lang_id     text not null references public.ww_languages (id) on update cascade,
  word_id     int  not null check (word_id between 100 and 9999),
  box         smallint not null check (box between 0 and 6),
  due         date,
  right_count int  not null default 0 check (right_count between 0 and 1000000),
  wrong_count int  not null default 0 check (wrong_count between 0 and 1000000),
  primary key (user_id, lang_id, word_id)
);

create table if not exists public.ww_lang_progress (
  user_id       uuid not null references auth.users (id) on delete cascade,
  lang_id       text not null references public.ww_languages (id) on update cascade,
  sounds        int  not null default 0 check (sounds between 0 and 1000000),       -- writing-quiz score
  stars_updated bigint not null default 0,                                          -- when the starred list last changed (ms)
  primary key (user_id, lang_id)
);

create table if not exists public.ww_starred (
  user_id uuid not null references auth.users (id) on delete cascade,
  lang_id text not null references public.ww_languages (id) on update cascade,
  word_id int  not null check (word_id between 100 and 9999),
  primary key (user_id, lang_id, word_id)
);

create or replace function public.ww_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists ww_touch on public.ww_learners;
create trigger ww_touch before update on public.ww_learners for each row execute function public.ww_touch();

-- each person can read only their own rows; writing goes through ww_push only
do $$
declare t text;
begin
  foreach t in array array['ww_learners','ww_device_miles','ww_landings','ww_word_memory','ww_lang_progress','ww_starred'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for select to authenticated using (user_id = auth.uid())', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ============================================================ 3. functions
-- forgiving readers: anything that isn't a sensible number or date becomes null instead of an error
create or replace function public.ww_num(t text) returns bigint language sql immutable set search_path = '' as $$
  select case when t ~ '^[0-9]{1,12}$' then t::bigint end $$;
create or replace function public.ww_date(t text) returns date language plpgsql immutable set search_path = '' as $$
begin
  if t is null or t !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  return t::date;
exception when others then return null;
end $$;
create or replace function public.ww_obj(j jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j) = 'object' then j else '{}'::jsonb end $$;

-- everything the signed-in person has, in the same shape the app keeps in the browser (null if nothing yet)
create or replace function public.ww_pull() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  l public.ww_learners;
  langs jsonb;
begin
  if uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into l from public.ww_learners where user_id = uid;
  select coalesce(jsonb_object_agg(x.lang_id, jsonb_build_object(
      'done',   coalesce((select jsonb_object_agg(d.stop_id::text, d.landed_on::text) from public.ww_landings d where d.user_id = uid and d.lang_id = x.lang_id), '{}'),
      'words',  coalesce((select jsonb_object_agg(w.word_id::text, jsonb_build_object('box', w.box, 'due', coalesce(w.due::text, ''), 'right', w.right_count, 'wrong', w.wrong_count))
                          from public.ww_word_memory w where w.user_id = uid and w.lang_id = x.lang_id), '{}'),
      'stars',  coalesce((select jsonb_agg(s.word_id order by s.word_id) from public.ww_starred s where s.user_id = uid and s.lang_id = x.lang_id), '[]'),
      'sounds', coalesce((select p.sounds from public.ww_lang_progress p where p.user_id = uid and p.lang_id = x.lang_id), 0))), '{}')
    into langs
    from (select lang_id from public.ww_landings where user_id = uid
          union select lang_id from public.ww_word_memory where user_id = uid
          union select lang_id from public.ww_lang_progress where user_id = uid
          union select lang_id from public.ww_starred where user_id = uid) x;
  if l.user_id is null and langs = '{}'::jsonb and not exists (select 1 from public.ww_device_miles where user_id = uid) then
    return null;
  end if;
  return jsonb_build_object(
    'xp',      coalesce((select sum(miles) from public.ww_device_miles where user_id = uid), 0),
    'xpBy',    coalesce((select jsonb_object_agg(device, miles) from public.ww_device_miles where user_id = uid), '{}'),
    'streak',  coalesce(l.streak, 0),
    'last',    coalesce(l.last_day::text, ''),
    'day',     jsonb_build_object('date', coalesce(l.day_date::text, ''), 'xp', coalesce(l.day_miles, 0)),
    'goal',    coalesce(l.goal, 30),
    'cur',     coalesce(l.current_lang, ''),
    'settings', coalesce(l.settings, '{}'),
    'badges',  coalesce(l.badges, '{}'),
    'langs',   langs,
    'updated', coalesce(l.client_updated, 0));
end $$;

-- save the app's copy, merging with what is stored so that nothing is ever lost:
-- miles per device keep the highest; a stamp keeps its first date; a word keeps the most practised copy;
-- settings and starred words keep the newest; the streak keeps the latest day.
create or replace function public.ww_push(p jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cu bigint;
  lid text;
  lj jsonb;
  su bigint;
  last_d date; day_d date;
begin
  if uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'Progress must be an object' using errcode = '22023'; end if;
  if pg_column_size(p) > 3000000 then raise exception 'Progress is too large' using errcode = '22023'; end if;
  cu := coalesce(public.ww_num(p->>'updated'), 0);
  last_d := public.ww_date(p->>'last');
  day_d := public.ww_date(p->'day'->>'date');

  insert into public.ww_learners as o (user_id, goal, current_lang, settings, streak, last_day, day_date, day_miles, client_updated, badges)
  values (uid,
          least(greatest(coalesce(public.ww_num(p->>'goal'), 30), 1), 1000),
          case when coalesce(p->>'cur', '') ~ '^[a-z]{0,3}$' then coalesce(p->>'cur', '') else '' end,
          case when jsonb_typeof(p->'settings') = 'object' and pg_column_size(p->'settings') < 20000 then p->'settings' else '{}'::jsonb end,
          case when last_d is null then 0 else least(coalesce(public.ww_num(p->>'streak'), 0), 100000) end,
          last_d, day_d,
          case when day_d is null then 0 else least(coalesce(public.ww_num(p->'day'->>'xp'), 0), 1000000) end,
          cu,
          (select coalesce(jsonb_object_agg(b.key, b.d::text), '{}') from (
             select e.key, public.ww_date(e.value) as d from jsonb_each_text(public.ww_obj(p->'badges')) e
              where e.key ~ '^[a-z0-9-]{1,30}$' and public.ww_date(e.value) is not null limit 100) b))
  on conflict (user_id) do update set
    goal         = case when excluded.client_updated > o.client_updated then excluded.goal else o.goal end,
    current_lang = case when excluded.client_updated > o.client_updated then excluded.current_lang else o.current_lang end,
    settings     = case when excluded.client_updated > o.client_updated then excluded.settings else o.settings end,
    client_updated = greatest(o.client_updated, excluded.client_updated),
    badges = (select coalesce(jsonb_object_agg(k, v), '{}') from (
                select key as k, min(value) as v from (select * from jsonb_each_text(o.badges) union all select * from jsonb_each_text(excluded.badges)) t
                 group by key limit 100) u),
    streak   = case when excluded.last_day is not null and (o.last_day is null or excluded.last_day > o.last_day or (excluded.last_day = o.last_day and excluded.streak > o.streak)) then excluded.streak else o.streak end,
    last_day = case when excluded.last_day is not null and (o.last_day is null or excluded.last_day > o.last_day) then excluded.last_day else o.last_day end,
    day_miles = case when excluded.day_date is not null and (o.day_date is null or excluded.day_date > o.day_date or (excluded.day_date = o.day_date and excluded.day_miles > o.day_miles)) then excluded.day_miles else o.day_miles end,
    day_date  = case when excluded.day_date is not null and (o.day_date is null or excluded.day_date > o.day_date) then excluded.day_date else o.day_date end;

  insert into public.ww_device_miles (user_id, device, miles)
  select uid, d.key, least(public.ww_num(d.value #>> '{}'), 100000000)
    from jsonb_each(public.ww_obj(p->'xpBy')) d
   where d.key ~ '^[A-Za-z0-9_-]{1,40}$' and public.ww_num(d.value #>> '{}') is not null
   limit 200
  on conflict (user_id, device) do update set miles = greatest(public.ww_device_miles.miles, excluded.miles);

  for lid, lj in select key, value from jsonb_each(public.ww_obj(p->'langs')) limit 100 loop
    continue when jsonb_typeof(lj) is distinct from 'object' or not exists (select 1 from public.ww_languages where id = lid);

    insert into public.ww_landings (user_id, lang_id, stop_id, landed_on)
    select uid, lid, s.id, x.d
      from jsonb_each_text(public.ww_obj(lj->'done')) e
      cross join lateral (select public.ww_num(e.key) as sid, public.ww_date(e.value) as d) x
      join public.ww_stops s on s.id = x.sid
     where x.d is not null
    on conflict (user_id, lang_id, stop_id) do update set landed_on = least(public.ww_landings.landed_on, excluded.landed_on);

    insert into public.ww_word_memory as o (user_id, lang_id, word_id, box, due, right_count, wrong_count)
    select uid, lid, x.wid, x.box, x.due, x.r, x.w
      from jsonb_each(public.ww_obj(lj->'words')) e
      cross join lateral (select public.ww_num(e.key) as wid,
                                 least(coalesce(public.ww_num(e.value->>'box'), 0), 6)::smallint as box,
                                 public.ww_date(e.value->>'due') as due,
                                 least(coalesce(public.ww_num(e.value->>'right'), 0), 1000000)::int as r,
                                 least(coalesce(public.ww_num(e.value->>'wrong'), 0), 1000000)::int as w) x
     where jsonb_typeof(e.value) = 'object' and x.wid between 100 and 9999
     limit 5000
    on conflict (user_id, lang_id, word_id) do update set box = excluded.box, due = excluded.due, right_count = excluded.right_count, wrong_count = excluded.wrong_count
     where excluded.right_count + excluded.wrong_count > o.right_count + o.wrong_count
        or (excluded.right_count + excluded.wrong_count = o.right_count + o.wrong_count and coalesce(excluded.due, '-infinity') > coalesce(o.due, '-infinity'));

    select stars_updated into su from public.ww_lang_progress where user_id = uid and lang_id = lid;
    insert into public.ww_lang_progress as o (user_id, lang_id, sounds, stars_updated)
    values (uid, lid, least(coalesce(public.ww_num(lj->>'sounds'), 0), 1000000), cu)
    on conflict (user_id, lang_id) do update set sounds = greatest(o.sounds, excluded.sounds), stars_updated = greatest(o.stars_updated, excluded.stars_updated);
    -- starred words: the newer copy wins as a whole (so un-starring sticks)
    if su is null or cu >= su then
      delete from public.ww_starred where user_id = uid and lang_id = lid;
      insert into public.ww_starred (user_id, lang_id, word_id)
      select distinct uid, lid, public.ww_num(v #>> '{}')
        from jsonb_array_elements(case when jsonb_typeof(lj->'stars') = 'array' then lj->'stars' else '[]'::jsonb end) v
       where public.ww_num(v #>> '{}') between 100 and 9999
       limit 2000;
    end if;
  end loop;
end $$;

