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

create or replace function public.ww_delete_my_progress() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  delete from public.ww_starred       where user_id = uid;
  delete from public.ww_lang_progress where user_id = uid;
  delete from public.ww_word_memory   where user_id = uid;
  delete from public.ww_landings      where user_id = uid;
  delete from public.ww_device_miles  where user_id = uid;
  delete from public.ww_learners      where user_id = uid;
  if to_regclass('public.wanderwords_progress') is not null then
    execute 'delete from public.wanderwords_progress where user_id = $1' using uid;
  end if;
end $$;

-- only signed-in people may call the app's functions; the helpers are internal
revoke all on function public.ww_pull(), public.ww_push(jsonb), public.ww_delete_my_progress() from public, anon, authenticated;
grant execute on function public.ww_pull(), public.ww_push(jsonb), public.ww_delete_my_progress() to authenticated;
revoke all on function public.ww_num(text), public.ww_date(text), public.ww_obj(jsonb), public.ww_touch() from public, anon, authenticated;

-- ============================================================ seed: the built-in course
-- Generated by tools/build-seed.mjs from js/content/. It only ADDS what is missing,
-- so running this file again never undoes your edits in the Table Editor.
-- >>> seed
insert into public.ww_regions (id, name, sort) values
  ('southasia', 'South Asia', 1),
  ('eastasia', 'East & Southeast Asia', 2),
  ('europe', 'Europe', 3),
  ('mea', 'Middle East & Africa', 4),
  ('americas', 'The Americas', 5)
on conflict (id) do nothing;

insert into public.ww_languages (id, name, native, city, airport, flight, gate, tts, ink, font, rtl, nospace, latin, accents, regions, where_spoken, sort) values
  ('fr', 'French', 'Français', 'Paris', 'CDG', 'WW 101', 'A1', 'fr-FR', '#2e5aa8', '', false, false, true, 'éèêàâçîïôùûœ', array['europe', 'americas', 'mea']::text[], 'France · Belgium · Switzerland · Canada · Senegal · Côte d’Ivoire', 1),
  ('es', 'Spanish', 'Español', 'Madrid', 'MAD', 'WW 214', 'A4', 'es-ES', '#c2413b', '', false, false, true, 'áéíóúñü¿¡', array['europe', 'americas']::text[], 'Spain · Mexico · Argentina · Colombia · Peru · Chile · Cuba · USA', 2),
  ('de', 'German', 'Deutsch', 'Berlin', 'BER', 'WW 330', 'B2', 'de-DE', '#2f7d5b', '', false, false, true, 'äöüß', array['europe']::text[], 'Germany · Austria · Switzerland · Liechtenstein', 3),
  ('it', 'Italian', 'Italiano', 'Rome', 'FCO', 'WW 452', 'B7', 'it-IT', '#b8651b', '', false, false, true, 'àèéìòù', array['europe']::text[], 'Italy · Switzerland · San Marino', 4),
  ('ja', 'Japanese', '日本語', 'Tokyo', 'HND', 'WW 808', 'C3', 'ja-JP', '#a1306b', 'Noto Sans JP', false, true, false, '', array['eastasia']::text[], 'Japan', 5),
  ('ko', 'Korean', '한국어', 'Seoul', 'ICN', 'WW 912', 'C9', 'ko-KR', '#6b4fa0', 'Noto Sans KR', false, false, false, '', array['eastasia']::text[], 'South Korea · North Korea', 6),
  ('ar', 'Arabic', 'العربية', 'Cairo', 'CAI', 'WW 616', 'D2', 'ar-SA', '#13807a', 'Noto Naskh Arabic', true, false, false, '', array['mea']::text[], 'Egypt · Saudi Arabia · UAE · Morocco · Jordan · Iraq · Qatar · Oman', 7),
  ('hi', 'Hindi', 'हिन्दी', 'New Delhi', 'DEL', 'WW 379', 'F8', 'hi-IN', '#d1622b', 'Noto Sans Devanagari', false, false, false, '', array['southasia']::text[], 'India (north & central) · Fiji', 8),
  ('bn', 'Bengali', 'বাংলা', 'Dhaka', 'DAC', 'WW 416', 'G9', 'bn-IN', '#0f7b6c', 'Noto Sans Bengali', false, false, false, '', array['southasia']::text[], 'Bangladesh · India (West Bengal, Tripura)', 9),
  ('ta', 'Tamil', 'தமிழ்', 'Chennai', 'MAA', 'WW 453', 'H1', 'ta-IN', '#b0262f', 'Noto Sans Tamil', false, false, false, '', array['southasia', 'eastasia']::text[], 'India (Tamil Nadu) · Sri Lanka · Singapore · Malaysia', 10),
  ('te', 'Telugu', 'తెలుగు', 'Hyderabad', 'HYD', 'WW 490', 'D2', 'te-IN', '#7a5c12', 'Noto Sans Telugu', false, false, false, '', array['southasia']::text[], 'India (Andhra Pradesh, Telangana)', 11),
  ('mr', 'Marathi', 'मराठी', 'Mumbai', 'BOM', 'WW 527', 'E3', 'mr-IN', '#c2410c', 'Noto Sans Devanagari', false, false, false, '', array['southasia']::text[], 'India (Maharashtra, Goa)', 12),
  ('ml', 'Malayalam', 'മലയാളം', 'Kochi', 'COK', 'WW 564', 'F4', 'ml-IN', '#237a3b', 'Noto Sans Malayalam', false, false, false, '', array['southasia']::text[], 'India (Kerala, Lakshadweep)', 13),
  ('ur', 'Urdu', 'اردو', 'Lahore', 'LHE', 'WW 601', 'G5', 'ur-PK', '#1d6b52', 'Noto Nastaliq Urdu', true, false, false, '', array['southasia']::text[], 'Pakistan · India', 14),
  ('si', 'Sinhala', 'සිංහල', 'Colombo', 'CMB', 'WW 638', 'H6', 'si-LK', '#8a1c3c', 'Noto Sans Sinhala', false, false, false, '', array['southasia']::text[], 'Sri Lanka', 15),
  ('zh', 'Mandarin Chinese', '中文', 'Beijing', 'PEK', 'WW 675', 'D7', 'zh-CN', '#c8102e', 'Noto Sans SC', false, true, false, '', array['eastasia']::text[], 'China · Taiwan · Singapore', 16),
  ('th', 'Thai', 'ไทย', 'Bangkok', 'BKK', 'WW 712', 'E8', 'th-TH', '#2d3e8f', 'Noto Sans Thai', false, true, false, '', array['eastasia']::text[], 'Thailand', 17),
  ('id', 'Indonesian', 'Bahasa Indonesia', 'Jakarta', 'CGK', 'WW 749', 'F9', 'id-ID', '#b3262b', '', false, false, true, '', array['eastasia']::text[], 'Indonesia', 18),
  ('vi', 'Vietnamese', 'Tiếng Việt', 'Hanoi', 'HAN', 'WW 786', 'G1', 'vi-VN', '#a8201a', '', false, false, true, 'ăâđêôơưàáảãạ', array['eastasia']::text[], 'Vietnam', 19),
  ('pt', 'Portuguese', 'Português', 'São Paulo', 'GRU', 'WW 823', 'H2', 'pt-BR', '#1f7a3f', '', false, false, true, 'áâãàçéêíóôõú', array['americas', 'europe', 'mea']::text[], 'Brazil · Portugal · Angola · Mozambique · Cape Verde', 20),
  ('ru', 'Russian', 'Русский', 'Moscow', 'SVO', 'WW 860', 'D3', 'ru-RU', '#3b4a9e', '', false, false, false, '', array['europe']::text[], 'Russia · Belarus · Kazakhstan · Kyrgyzstan', 21),
  ('tr', 'Turkish', 'Türkçe', 'Istanbul', 'IST', 'WW 897', 'E4', 'tr-TR', '#c0262d', '', false, false, true, 'çğıİöşü', array['europe', 'mea']::text[], 'Türkiye · Cyprus', 22),
  ('sw', 'Swahili', 'Kiswahili', 'Nairobi', 'NBO', 'WW 934', 'F5', 'sw-KE', '#16723f', '', false, false, true, '', array['mea']::text[], 'Kenya · Tanzania · Uganda · DR Congo', 23)
on conflict (id) do nothing;

insert into public.ww_stops (id, icon, title, sort) values
  (1, '👋', 'Hello & goodbye', 1),
  (2, '🔢', 'Numbers 1 to 10', 2),
  (3, '☕', 'At the café', 3),
  (4, '🚆', 'Getting around', 4),
  (5, '👪', 'Family & people', 5),
  (6, '🎨', 'Colours & sizes', 6),
  (7, '📅', 'Days & time', 7),
  (8, '💬', 'Small talk', 8),
  (9, '🛍️', 'Shopping', 9),
  (10, '🌦️', 'Weather', 10),
  (11, '🩺', 'At the doctor', 11),
  (12, '🎵', 'Free time', 12)
on conflict (id) do nothing;

insert into public.ww_stop_entries (stop_id, kind, pos, en) values
  (1, 'word', 0, 'Hello'),
  (1, 'word', 1, 'Goodbye'),
  (1, 'word', 2, 'Thank you'),
  (1, 'word', 3, 'Please'),
  (1, 'word', 4, 'Yes'),
  (1, 'word', 5, 'No'),
  (1, 'word', 6, 'Excuse me'),
  (1, 'word', 7, 'Nice to meet you'),
  (1, 'word', 8, 'Good night'),
  (1, 'sentence', 0, 'Hello, my name is Sam.'),
  (1, 'sentence', 1, 'Thank you, goodbye!'),
  (2, 'word', 0, 'one'),
  (2, 'word', 1, 'two'),
  (2, 'word', 2, 'three'),
  (2, 'word', 3, 'four'),
  (2, 'word', 4, 'five'),
  (2, 'word', 5, 'six'),
  (2, 'word', 6, 'seven'),
  (2, 'word', 7, 'eight'),
  (2, 'word', 8, 'nine'),
  (2, 'word', 9, 'ten'),
  (2, 'sentence', 0, 'Two coffees, please.'),
  (3, 'word', 0, 'water'),
  (3, 'word', 1, 'coffee'),
  (3, 'word', 2, 'tea'),
  (3, 'word', 3, 'bread'),
  (3, 'word', 4, 'rice'),
  (3, 'word', 5, 'apple'),
  (3, 'word', 6, 'delicious'),
  (3, 'word', 7, 'The bill, please'),
  (3, 'sentence', 0, 'I would like a coffee, please.'),
  (3, 'sentence', 1, 'The bread is delicious.'),
  (4, 'word', 0, 'station'),
  (4, 'word', 1, 'train'),
  (4, 'word', 2, 'airport'),
  (4, 'word', 3, 'hotel'),
  (4, 'word', 4, 'ticket'),
  (4, 'word', 5, 'left'),
  (4, 'word', 6, 'right'),
  (4, 'word', 7, 'straight ahead'),
  (4, 'word', 8, 'A ticket, please'),
  (4, 'sentence', 0, 'Where is the station?'),
  (4, 'sentence', 1, 'The hotel is on the left.'),
  (5, 'word', 0, 'mother'),
  (5, 'word', 1, 'father'),
  (5, 'word', 2, 'friend'),
  (5, 'word', 3, 'family'),
  (5, 'word', 4, 'child'),
  (5, 'word', 5, 'man'),
  (5, 'word', 6, 'woman'),
  (5, 'sentence', 0, 'This is my friend.'),
  (5, 'sentence', 1, 'I love my family.'),
  (6, 'word', 0, 'red'),
  (6, 'word', 1, 'blue'),
  (6, 'word', 2, 'green'),
  (6, 'word', 3, 'yellow'),
  (6, 'word', 4, 'black'),
  (6, 'word', 5, 'white'),
  (6, 'word', 6, 'big'),
  (6, 'word', 7, 'small'),
  (6, 'sentence', 0, 'The apple is red.'),
  (6, 'sentence', 1, 'The hotel is big.'),
  (7, 'word', 0, 'today'),
  (7, 'word', 1, 'tomorrow'),
  (7, 'word', 2, 'yesterday'),
  (7, 'word', 3, 'now'),
  (7, 'word', 4, 'Monday'),
  (7, 'word', 5, 'Friday'),
  (7, 'word', 6, 'Sunday'),
  (7, 'word', 7, 'See you tomorrow'),
  (7, 'sentence', 0, 'Today is Monday.'),
  (7, 'sentence', 1, 'What time is it now?'),
  (8, 'word', 0, 'How are you?'),
  (8, 'word', 1, 'I''m fine'),
  (8, 'word', 2, 'happy'),
  (8, 'word', 3, 'tired'),
  (8, 'word', 4, 'I''m hungry'),
  (8, 'word', 5, 'I don''t understand'),
  (8, 'word', 6, 'Do you speak English?'),
  (8, 'word', 7, 'Cheers!'),
  (8, 'sentence', 0, 'I''m fine, thank you.'),
  (8, 'sentence', 1, 'Sorry, I don''t understand.'),
  (9, 'word', 0, 'shop'),
  (9, 'word', 1, 'money'),
  (9, 'word', 2, 'cheap'),
  (9, 'word', 3, 'expensive'),
  (9, 'word', 4, 'How much is it?'),
  (9, 'word', 5, 'I''ll take it'),
  (9, 'word', 6, 'Can I pay by card?'),
  (9, 'sentence', 0, 'This is too expensive.'),
  (9, 'sentence', 1, 'I want to buy this.'),
  (10, 'word', 0, 'weather'),
  (10, 'word', 1, 'hot'),
  (10, 'word', 2, 'cold'),
  (10, 'word', 3, 'rain'),
  (10, 'word', 4, 'sun'),
  (10, 'word', 5, 'wind'),
  (10, 'word', 6, 'snow'),
  (10, 'sentence', 0, 'It is raining today.'),
  (10, 'sentence', 1, 'It is very hot.'),
  (11, 'word', 0, 'doctor'),
  (11, 'word', 1, 'hospital'),
  (11, 'word', 2, 'medicine'),
  (11, 'word', 3, 'head'),
  (11, 'word', 4, 'stomach'),
  (11, 'word', 5, 'I''m sick'),
  (11, 'word', 6, 'Help!'),
  (11, 'sentence', 0, 'I need a doctor.'),
  (11, 'sentence', 1, 'My head hurts.'),
  (12, 'word', 0, 'music'),
  (12, 'word', 1, 'book'),
  (12, 'word', 2, 'movie'),
  (12, 'word', 3, 'sport'),
  (12, 'word', 4, 'beach'),
  (12, 'word', 5, 'I like it'),
  (12, 'word', 6, 'Let''s go!'),
  (12, 'sentence', 0, 'I like music.'),
  (12, 'sentence', 1, 'Do you want to go to the beach?')
on conflict (stop_id, kind, pos) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('fr', 'Hello', 'Bonjour', ''),
  ('fr', 'Goodbye', 'Au revoir', ''),
  ('fr', 'Thank you', 'Merci', ''),
  ('fr', 'Please', 'S''il vous plaît', ''),
  ('fr', 'Yes', 'Oui', ''),
  ('fr', 'No', 'Non', ''),
  ('fr', 'Excuse me', 'Excusez-moi', ''),
  ('fr', 'Nice to meet you', 'Enchanté', ''),
  ('fr', 'Good night', 'Bonne nuit', ''),
  ('fr', 'Hello, my name is Sam.', 'Bonjour,/je/m''appelle/Sam.', ''),
  ('fr', 'Thank you, goodbye!', 'Merci,/au/revoir !', ''),
  ('fr', 'one', 'un', ''),
  ('fr', 'two', 'deux', ''),
  ('fr', 'three', 'trois', ''),
  ('fr', 'four', 'quatre', ''),
  ('fr', 'five', 'cinq', ''),
  ('fr', 'six', 'six', ''),
  ('fr', 'seven', 'sept', ''),
  ('fr', 'eight', 'huit', ''),
  ('fr', 'nine', 'neuf', ''),
  ('fr', 'ten', 'dix', ''),
  ('fr', 'Two coffees, please.', 'Deux/cafés,/s''il/vous/plaît.', ''),
  ('fr', 'water', 'l''eau', ''),
  ('fr', 'coffee', 'le café', ''),
  ('fr', 'tea', 'le thé', ''),
  ('fr', 'bread', 'le pain', ''),
  ('fr', 'rice', 'le riz', ''),
  ('fr', 'apple', 'la pomme', ''),
  ('fr', 'delicious', 'délicieux', ''),
  ('fr', 'The bill, please', 'L''addition, s''il vous plaît', ''),
  ('fr', 'I would like a coffee, please.', 'Je/voudrais/un/café,/s''il/vous/plaît.', ''),
  ('fr', 'The bread is delicious.', 'Le/pain/est/délicieux.', ''),
  ('fr', 'station', 'la gare', ''),
  ('fr', 'train', 'le train', ''),
  ('fr', 'airport', 'l''aéroport', ''),
  ('fr', 'hotel', 'l''hôtel', ''),
  ('fr', 'ticket', 'le billet', ''),
  ('fr', 'left', 'à gauche', ''),
  ('fr', 'right', 'à droite', ''),
  ('fr', 'straight ahead', 'tout droit', ''),
  ('fr', 'A ticket, please', 'Un billet, s''il vous plaît', ''),
  ('fr', 'Where is the station?', 'Où/est/la/gare ?', ''),
  ('fr', 'The hotel is on the left.', 'L''hôtel/est/à/gauche.', ''),
  ('fr', 'mother', 'la mère', ''),
  ('fr', 'father', 'le père', ''),
  ('fr', 'friend', 'l''ami', ''),
  ('fr', 'family', 'la famille', ''),
  ('fr', 'child', 'l''enfant', ''),
  ('fr', 'man', 'l''homme', ''),
  ('fr', 'woman', 'la femme', ''),
  ('fr', 'This is my friend.', 'C''est/mon/ami.', ''),
  ('fr', 'I love my family.', 'J''aime/ma/famille.', ''),
  ('fr', 'red', 'rouge', ''),
  ('fr', 'blue', 'bleu', ''),
  ('fr', 'green', 'vert', ''),
  ('fr', 'yellow', 'jaune', ''),
  ('fr', 'black', 'noir', ''),
  ('fr', 'white', 'blanc', ''),
  ('fr', 'big', 'grand', ''),
  ('fr', 'small', 'petit', ''),
  ('fr', 'The apple is red.', 'La/pomme/est/rouge.', ''),
  ('fr', 'The hotel is big.', 'L''hôtel/est/grand.', ''),
  ('fr', 'today', 'aujourd''hui', ''),
  ('fr', 'tomorrow', 'demain', ''),
  ('fr', 'yesterday', 'hier', ''),
  ('fr', 'now', 'maintenant', ''),
  ('fr', 'Monday', 'lundi', ''),
  ('fr', 'Friday', 'vendredi', ''),
  ('fr', 'Sunday', 'dimanche', ''),
  ('fr', 'See you tomorrow', 'À demain', ''),
  ('fr', 'Today is Monday.', 'Aujourd''hui,/c''est/lundi.', ''),
  ('fr', 'What time is it now?', 'Quelle/heure/est-il/maintenant ?', ''),
  ('fr', 'How are you?', 'Comment ça va ?', ''),
  ('fr', 'I''m fine', 'Ça va bien', ''),
  ('fr', 'happy', 'heureux', ''),
  ('fr', 'tired', 'fatigué', ''),
  ('fr', 'I''m hungry', 'J''ai faim', ''),
  ('fr', 'I don''t understand', 'Je ne comprends pas', ''),
  ('fr', 'Do you speak English?', 'Parlez-vous anglais ?', ''),
  ('fr', 'Cheers!', 'Santé !', ''),
  ('fr', 'I''m fine, thank you.', 'Ça/va/bien,/merci.', ''),
  ('fr', 'Sorry, I don''t understand.', 'Désolé,/je/ne/comprends/pas.', ''),
  ('fr', 'shop', 'le magasin', ''),
  ('fr', 'money', 'l''argent', ''),
  ('fr', 'cheap', 'bon marché', ''),
  ('fr', 'expensive', 'cher', ''),
  ('fr', 'How much is it?', 'C''est combien ?', ''),
  ('fr', 'I''ll take it', 'Je le prends', ''),
  ('fr', 'Can I pay by card?', 'Je peux payer par carte ?', ''),
  ('fr', 'This is too expensive.', 'C''est/trop/cher.', ''),
  ('fr', 'I want to buy this.', 'Je/veux/acheter/ça.', ''),
  ('fr', 'weather', 'le temps', ''),
  ('fr', 'hot', 'chaud', ''),
  ('fr', 'cold', 'froid', ''),
  ('fr', 'rain', 'la pluie', ''),
  ('fr', 'sun', 'le soleil', ''),
  ('fr', 'wind', 'le vent', ''),
  ('fr', 'snow', 'la neige', ''),
  ('fr', 'It is raining today.', 'Il/pleut/aujourd''hui.', ''),
  ('fr', 'It is very hot.', 'Il/fait/très/chaud.', ''),
  ('fr', 'doctor', 'le médecin', ''),
  ('fr', 'hospital', 'l''hôpital', ''),
  ('fr', 'medicine', 'le médicament', ''),
  ('fr', 'head', 'la tête', ''),
  ('fr', 'stomach', 'le ventre', ''),
  ('fr', 'I''m sick', 'Je suis malade', ''),
  ('fr', 'Help!', 'Au secours !', ''),
  ('fr', 'I need a doctor.', 'J''ai/besoin/d''un/médecin.', ''),
  ('fr', 'My head hurts.', 'J''ai/mal/à/la/tête.', ''),
  ('fr', 'music', 'la musique', ''),
  ('fr', 'book', 'le livre', ''),
  ('fr', 'movie', 'le film', ''),
  ('fr', 'sport', 'le sport', ''),
  ('fr', 'beach', 'la plage', ''),
  ('fr', 'I like it', 'J''aime ça', ''),
  ('fr', 'Let''s go!', 'Allons-y !', ''),
  ('fr', 'I like music.', 'J''aime/la/musique.', ''),
  ('fr', 'Do you want to go to the beach?', 'Tu/veux/aller/à/la/plage ?', '')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('es', 'Hello', 'Hola', ''),
  ('es', 'Goodbye', 'Adiós', ''),
  ('es', 'Thank you', 'Gracias', ''),
  ('es', 'Please', 'Por favor', ''),
  ('es', 'Yes', 'Sí', ''),
  ('es', 'No', 'No', ''),
  ('es', 'Excuse me', 'Perdón', ''),
  ('es', 'Nice to meet you', 'Mucho gusto', ''),
  ('es', 'Good night', 'Buenas noches', ''),
  ('es', 'Hello, my name is Sam.', 'Hola,/me/llamo/Sam.', ''),
  ('es', 'Thank you, goodbye!', 'Gracias,/adiós.', ''),
  ('es', 'one', 'uno', ''),
  ('es', 'two', 'dos', ''),
  ('es', 'three', 'tres', ''),
  ('es', 'four', 'cuatro', ''),
  ('es', 'five', 'cinco', ''),
  ('es', 'six', 'seis', ''),
  ('es', 'seven', 'siete', ''),
  ('es', 'eight', 'ocho', ''),
  ('es', 'nine', 'nueve', ''),
  ('es', 'ten', 'diez', ''),
  ('es', 'Two coffees, please.', 'Dos/cafés,/por/favor.', ''),
  ('es', 'water', 'el agua', ''),
  ('es', 'coffee', 'el café', ''),
  ('es', 'tea', 'el té', ''),
  ('es', 'bread', 'el pan', ''),
  ('es', 'rice', 'el arroz', ''),
  ('es', 'apple', 'la manzana', ''),
  ('es', 'delicious', 'delicioso', ''),
  ('es', 'The bill, please', 'La cuenta, por favor', ''),
  ('es', 'I would like a coffee, please.', 'Quisiera/un/café,/por/favor.', ''),
  ('es', 'The bread is delicious.', 'El/pan/está/delicioso.', ''),
  ('es', 'station', 'la estación', ''),
  ('es', 'train', 'el tren', ''),
  ('es', 'airport', 'el aeropuerto', ''),
  ('es', 'hotel', 'el hotel', ''),
  ('es', 'ticket', 'el billete', ''),
  ('es', 'left', 'a la izquierda', ''),
  ('es', 'right', 'a la derecha', ''),
  ('es', 'straight ahead', 'todo recto', ''),
  ('es', 'A ticket, please', 'Un billete, por favor', ''),
  ('es', 'Where is the station?', '¿Dónde/está/la/estación?', ''),
  ('es', 'The hotel is on the left.', 'El/hotel/está/a/la/izquierda.', ''),
  ('es', 'mother', 'la madre', ''),
  ('es', 'father', 'el padre', ''),
  ('es', 'friend', 'el amigo', ''),
  ('es', 'family', 'la familia', ''),
  ('es', 'child', 'el niño', ''),
  ('es', 'man', 'el hombre', ''),
  ('es', 'woman', 'la mujer', ''),
  ('es', 'This is my friend.', 'Este/es/mi/amigo.', ''),
  ('es', 'I love my family.', 'Amo/a/mi/familia.', ''),
  ('es', 'red', 'rojo', ''),
  ('es', 'blue', 'azul', ''),
  ('es', 'green', 'verde', ''),
  ('es', 'yellow', 'amarillo', ''),
  ('es', 'black', 'negro', ''),
  ('es', 'white', 'blanco', ''),
  ('es', 'big', 'grande', ''),
  ('es', 'small', 'pequeño', ''),
  ('es', 'The apple is red.', 'La/manzana/es/roja.', ''),
  ('es', 'The hotel is big.', 'El/hotel/es/grande.', ''),
  ('es', 'today', 'hoy', ''),
  ('es', 'tomorrow', 'mañana', ''),
  ('es', 'yesterday', 'ayer', ''),
  ('es', 'now', 'ahora', ''),
  ('es', 'Monday', 'lunes', ''),
  ('es', 'Friday', 'viernes', ''),
  ('es', 'Sunday', 'domingo', ''),
  ('es', 'See you tomorrow', 'Hasta mañana', ''),
  ('es', 'Today is Monday.', 'Hoy/es/lunes.', ''),
  ('es', 'What time is it now?', '¿Qué/hora/es/ahora?', ''),
  ('es', 'How are you?', '¿Cómo estás?', ''),
  ('es', 'I''m fine', 'Estoy bien', ''),
  ('es', 'happy', 'feliz', ''),
  ('es', 'tired', 'cansado', ''),
  ('es', 'I''m hungry', 'Tengo hambre', ''),
  ('es', 'I don''t understand', 'No entiendo', ''),
  ('es', 'Do you speak English?', '¿Habla inglés?', ''),
  ('es', 'Cheers!', '¡Salud!', ''),
  ('es', 'I''m fine, thank you.', 'Estoy/bien,/gracias.', ''),
  ('es', 'Sorry, I don''t understand.', 'Lo/siento,/no/entiendo.', ''),
  ('es', 'shop', 'la tienda', ''),
  ('es', 'money', 'el dinero', ''),
  ('es', 'cheap', 'barato', ''),
  ('es', 'expensive', 'caro', ''),
  ('es', 'How much is it?', '¿Cuánto cuesta?', ''),
  ('es', 'I''ll take it', 'Me lo llevo', ''),
  ('es', 'Can I pay by card?', '¿Puedo pagar con tarjeta?', ''),
  ('es', 'This is too expensive.', 'Es/demasiado/caro.', ''),
  ('es', 'I want to buy this.', 'Quiero/comprar/esto.', ''),
  ('es', 'weather', 'el tiempo', ''),
  ('es', 'hot', 'caliente', ''),
  ('es', 'cold', 'frío', ''),
  ('es', 'rain', 'la lluvia', ''),
  ('es', 'sun', 'el sol', ''),
  ('es', 'wind', 'el viento', ''),
  ('es', 'snow', 'la nieve', ''),
  ('es', 'It is raining today.', 'Hoy/llueve.', ''),
  ('es', 'It is very hot.', 'Hace/mucho/calor.', ''),
  ('es', 'doctor', 'el médico', ''),
  ('es', 'hospital', 'el hospital', ''),
  ('es', 'medicine', 'el medicamento', ''),
  ('es', 'head', 'la cabeza', ''),
  ('es', 'stomach', 'el estómago', ''),
  ('es', 'I''m sick', 'Estoy enfermo', ''),
  ('es', 'Help!', '¡Socorro!', ''),
  ('es', 'I need a doctor.', 'Necesito/un/médico.', ''),
  ('es', 'My head hurts.', 'Me/duele/la/cabeza.', ''),
  ('es', 'music', 'la música', ''),
  ('es', 'book', 'el libro', ''),
  ('es', 'movie', 'la película', ''),
  ('es', 'sport', 'el deporte', ''),
  ('es', 'beach', 'la playa', ''),
  ('es', 'I like it', 'Me gusta', ''),
  ('es', 'Let''s go!', '¡Vamos!', ''),
  ('es', 'I like music.', 'Me/gusta/la/música.', ''),
  ('es', 'Do you want to go to the beach?', '¿Quieres/ir/a/la/playa?', '')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('de', 'Hello', 'Hallo', ''),
  ('de', 'Goodbye', 'Auf Wiedersehen', ''),
  ('de', 'Thank you', 'Danke', ''),
  ('de', 'Please', 'Bitte', ''),
  ('de', 'Yes', 'Ja', ''),
  ('de', 'No', 'Nein', ''),
  ('de', 'Excuse me', 'Entschuldigung', ''),
  ('de', 'Nice to meet you', 'Freut mich', ''),
  ('de', 'Good night', 'Gute Nacht', ''),
  ('de', 'Hello, my name is Sam.', 'Hallo,/ich/heiße/Sam.', ''),
  ('de', 'Thank you, goodbye!', 'Danke,/auf/Wiedersehen!', ''),
  ('de', 'one', 'eins', ''),
  ('de', 'two', 'zwei', ''),
  ('de', 'three', 'drei', ''),
  ('de', 'four', 'vier', ''),
  ('de', 'five', 'fünf', ''),
  ('de', 'six', 'sechs', ''),
  ('de', 'seven', 'sieben', ''),
  ('de', 'eight', 'acht', ''),
  ('de', 'nine', 'neun', ''),
  ('de', 'ten', 'zehn', ''),
  ('de', 'Two coffees, please.', 'Zwei/Kaffee,/bitte.', ''),
  ('de', 'water', 'das Wasser', ''),
  ('de', 'coffee', 'der Kaffee', ''),
  ('de', 'tea', 'der Tee', ''),
  ('de', 'bread', 'das Brot', ''),
  ('de', 'rice', 'der Reis', ''),
  ('de', 'apple', 'der Apfel', ''),
  ('de', 'delicious', 'lecker', ''),
  ('de', 'The bill, please', 'Die Rechnung, bitte', ''),
  ('de', 'I would like a coffee, please.', 'Ich/möchte/einen/Kaffee,/bitte.', ''),
  ('de', 'The bread is delicious.', 'Das/Brot/ist/lecker.', ''),
  ('de', 'station', 'der Bahnhof', ''),
  ('de', 'train', 'der Zug', ''),
  ('de', 'airport', 'der Flughafen', ''),
  ('de', 'hotel', 'das Hotel', ''),
  ('de', 'ticket', 'die Fahrkarte', ''),
  ('de', 'left', 'links', ''),
  ('de', 'right', 'rechts', ''),
  ('de', 'straight ahead', 'geradeaus', ''),
  ('de', 'A ticket, please', 'Eine Fahrkarte, bitte', ''),
  ('de', 'Where is the station?', 'Wo/ist/der/Bahnhof?', ''),
  ('de', 'The hotel is on the left.', 'Das/Hotel/ist/links.', ''),
  ('de', 'mother', 'die Mutter', ''),
  ('de', 'father', 'der Vater', ''),
  ('de', 'friend', 'der Freund', ''),
  ('de', 'family', 'die Familie', ''),
  ('de', 'child', 'das Kind', ''),
  ('de', 'man', 'der Mann', ''),
  ('de', 'woman', 'die Frau', ''),
  ('de', 'This is my friend.', 'Das/ist/mein/Freund.', ''),
  ('de', 'I love my family.', 'Ich/liebe/meine/Familie.', ''),
  ('de', 'red', 'rot', ''),
  ('de', 'blue', 'blau', ''),
  ('de', 'green', 'grün', ''),
  ('de', 'yellow', 'gelb', ''),
  ('de', 'black', 'schwarz', ''),
  ('de', 'white', 'weiß', ''),
  ('de', 'big', 'groß', ''),
  ('de', 'small', 'klein', ''),
  ('de', 'The apple is red.', 'Der/Apfel/ist/rot.', ''),
  ('de', 'The hotel is big.', 'Das/Hotel/ist/groß.', ''),
  ('de', 'today', 'heute', ''),
  ('de', 'tomorrow', 'morgen', ''),
  ('de', 'yesterday', 'gestern', ''),
  ('de', 'now', 'jetzt', ''),
  ('de', 'Monday', 'Montag', ''),
  ('de', 'Friday', 'Freitag', ''),
  ('de', 'Sunday', 'Sonntag', ''),
  ('de', 'See you tomorrow', 'Bis morgen', ''),
  ('de', 'Today is Monday.', 'Heute/ist/Montag.', ''),
  ('de', 'What time is it now?', 'Wie/spät/ist/es/jetzt?', ''),
  ('de', 'How are you?', 'Wie geht''s?', ''),
  ('de', 'I''m fine', 'Mir geht''s gut', ''),
  ('de', 'happy', 'glücklich', ''),
  ('de', 'tired', 'müde', ''),
  ('de', 'I''m hungry', 'Ich habe Hunger', ''),
  ('de', 'I don''t understand', 'Ich verstehe nicht', ''),
  ('de', 'Do you speak English?', 'Sprechen Sie Englisch?', ''),
  ('de', 'Cheers!', 'Prost!', ''),
  ('de', 'I''m fine, thank you.', 'Mir/geht''s/gut,/danke.', ''),
  ('de', 'Sorry, I don''t understand.', 'Entschuldigung,/ich/verstehe/nicht.', ''),
  ('de', 'shop', 'das Geschäft', ''),
  ('de', 'money', 'das Geld', ''),
  ('de', 'cheap', 'billig', ''),
  ('de', 'expensive', 'teuer', ''),
  ('de', 'How much is it?', 'Wie viel kostet das?', ''),
  ('de', 'I''ll take it', 'Ich nehme es', ''),
  ('de', 'Can I pay by card?', 'Kann ich mit Karte zahlen?', ''),
  ('de', 'This is too expensive.', 'Das/ist/zu/teuer.', ''),
  ('de', 'I want to buy this.', 'Ich/möchte/das/kaufen.', ''),
  ('de', 'weather', 'das Wetter', ''),
  ('de', 'hot', 'heiß', ''),
  ('de', 'cold', 'kalt', ''),
  ('de', 'rain', 'der Regen', ''),
  ('de', 'sun', 'die Sonne', ''),
  ('de', 'wind', 'der Wind', ''),
  ('de', 'snow', 'der Schnee', ''),
  ('de', 'It is raining today.', 'Heute/regnet/es.', ''),
  ('de', 'It is very hot.', 'Es/ist/sehr/heiß.', ''),
  ('de', 'doctor', 'der Arzt', ''),
  ('de', 'hospital', 'das Krankenhaus', ''),
  ('de', 'medicine', 'das Medikament', ''),
  ('de', 'head', 'der Kopf', ''),
  ('de', 'stomach', 'der Bauch', ''),
  ('de', 'I''m sick', 'Ich bin krank', ''),
  ('de', 'Help!', 'Hilfe!', ''),
  ('de', 'I need a doctor.', 'Ich/brauche/einen/Arzt.', ''),
  ('de', 'My head hurts.', 'Mein/Kopf/tut/weh.', ''),
  ('de', 'music', 'die Musik', ''),
  ('de', 'book', 'das Buch', ''),
  ('de', 'movie', 'der Film', ''),
  ('de', 'sport', 'der Sport', ''),
  ('de', 'beach', 'der Strand', ''),
  ('de', 'I like it', 'Das gefällt mir', ''),
  ('de', 'Let''s go!', 'Los geht''s!', ''),
  ('de', 'I like music.', 'Ich/mag/Musik.', ''),
  ('de', 'Do you want to go to the beach?', 'Willst/du/zum/Strand/gehen?', '')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('it', 'Hello', 'Ciao', ''),
  ('it', 'Goodbye', 'Arrivederci', ''),
  ('it', 'Thank you', 'Grazie', ''),
  ('it', 'Please', 'Per favore', ''),
  ('it', 'Yes', 'Sì', ''),
  ('it', 'No', 'No', ''),
  ('it', 'Excuse me', 'Scusi', ''),
  ('it', 'Nice to meet you', 'Piacere', ''),
  ('it', 'Good night', 'Buona notte', ''),
  ('it', 'Hello, my name is Sam.', 'Ciao,/mi/chiamo/Sam.', ''),
  ('it', 'Thank you, goodbye!', 'Grazie,/arrivederci!', ''),
  ('it', 'one', 'uno', ''),
  ('it', 'two', 'due', ''),
  ('it', 'three', 'tre', ''),
  ('it', 'four', 'quattro', ''),
  ('it', 'five', 'cinque', ''),
  ('it', 'six', 'sei', ''),
  ('it', 'seven', 'sette', ''),
  ('it', 'eight', 'otto', ''),
  ('it', 'nine', 'nove', ''),
  ('it', 'ten', 'dieci', ''),
  ('it', 'Two coffees, please.', 'Due/caffè,/per/favore.', ''),
  ('it', 'water', 'l''acqua', ''),
  ('it', 'coffee', 'il caffè', ''),
  ('it', 'tea', 'il tè', ''),
  ('it', 'bread', 'il pane', ''),
  ('it', 'rice', 'il riso', ''),
  ('it', 'apple', 'la mela', ''),
  ('it', 'delicious', 'delizioso', ''),
  ('it', 'The bill, please', 'Il conto, per favore', ''),
  ('it', 'I would like a coffee, please.', 'Vorrei/un/caffè,/per/favore.', ''),
  ('it', 'The bread is delicious.', 'Il/pane/è/delizioso.', ''),
  ('it', 'station', 'la stazione', ''),
  ('it', 'train', 'il treno', ''),
  ('it', 'airport', 'l''aeroporto', ''),
  ('it', 'hotel', 'l''albergo', ''),
  ('it', 'ticket', 'il biglietto', ''),
  ('it', 'left', 'a sinistra', ''),
  ('it', 'right', 'a destra', ''),
  ('it', 'straight ahead', 'sempre dritto', ''),
  ('it', 'A ticket, please', 'Un biglietto, per favore', ''),
  ('it', 'Where is the station?', 'Dov''è/la/stazione?', ''),
  ('it', 'The hotel is on the left.', 'L''albergo/è/a/sinistra.', ''),
  ('it', 'mother', 'la madre', ''),
  ('it', 'father', 'il padre', ''),
  ('it', 'friend', 'l''amico', ''),
  ('it', 'family', 'la famiglia', ''),
  ('it', 'child', 'il bambino', ''),
  ('it', 'man', 'l''uomo', ''),
  ('it', 'woman', 'la donna', ''),
  ('it', 'This is my friend.', 'Questo/è/il/mio/amico.', ''),
  ('it', 'I love my family.', 'Amo/la/mia/famiglia.', ''),
  ('it', 'red', 'rosso', ''),
  ('it', 'blue', 'blu', ''),
  ('it', 'green', 'verde', ''),
  ('it', 'yellow', 'giallo', ''),
  ('it', 'black', 'nero', ''),
  ('it', 'white', 'bianco', ''),
  ('it', 'big', 'grande', ''),
  ('it', 'small', 'piccolo', ''),
  ('it', 'The apple is red.', 'La/mela/è/rossa.', ''),
  ('it', 'The hotel is big.', 'L''albergo/è/grande.', ''),
  ('it', 'today', 'oggi', ''),
  ('it', 'tomorrow', 'domani', ''),
  ('it', 'yesterday', 'ieri', ''),
  ('it', 'now', 'adesso', ''),
  ('it', 'Monday', 'lunedì', ''),
  ('it', 'Friday', 'venerdì', ''),
  ('it', 'Sunday', 'domenica', ''),
  ('it', 'See you tomorrow', 'A domani', ''),
  ('it', 'Today is Monday.', 'Oggi/è/lunedì.', ''),
  ('it', 'What time is it now?', 'Che/ore/sono/adesso?', ''),
  ('it', 'How are you?', 'Come stai?', ''),
  ('it', 'I''m fine', 'Sto bene', ''),
  ('it', 'happy', 'felice', ''),
  ('it', 'tired', 'stanco', ''),
  ('it', 'I''m hungry', 'Ho fame', ''),
  ('it', 'I don''t understand', 'Non capisco', ''),
  ('it', 'Do you speak English?', 'Parla inglese?', ''),
  ('it', 'Cheers!', 'Salute!', ''),
  ('it', 'I''m fine, thank you.', 'Sto/bene,/grazie.', ''),
  ('it', 'Sorry, I don''t understand.', 'Scusi,/non/capisco.', ''),
  ('it', 'shop', 'il negozio', ''),
  ('it', 'money', 'i soldi', ''),
  ('it', 'cheap', 'economico', ''),
  ('it', 'expensive', 'caro', ''),
  ('it', 'How much is it?', 'Quanto costa?', ''),
  ('it', 'I''ll take it', 'Lo prendo', ''),
  ('it', 'Can I pay by card?', 'Posso pagare con la carta?', ''),
  ('it', 'This is too expensive.', 'È/troppo/caro.', ''),
  ('it', 'I want to buy this.', 'Voglio/comprare/questo.', ''),
  ('it', 'weather', 'il tempo', ''),
  ('it', 'hot', 'caldo', ''),
  ('it', 'cold', 'freddo', ''),
  ('it', 'rain', 'la pioggia', ''),
  ('it', 'sun', 'il sole', ''),
  ('it', 'wind', 'il vento', ''),
  ('it', 'snow', 'la neve', ''),
  ('it', 'It is raining today.', 'Oggi/piove.', ''),
  ('it', 'It is very hot.', 'Fa/molto/caldo.', ''),
  ('it', 'doctor', 'il medico', ''),
  ('it', 'hospital', 'l''ospedale', ''),
  ('it', 'medicine', 'la medicina', ''),
  ('it', 'head', 'la testa', ''),
  ('it', 'stomach', 'lo stomaco', ''),
  ('it', 'I''m sick', 'Sono malato', ''),
  ('it', 'Help!', 'Aiuto!', ''),
  ('it', 'I need a doctor.', 'Ho/bisogno/di/un/medico.', ''),
  ('it', 'My head hurts.', 'Mi/fa/male/la/testa.', ''),
  ('it', 'music', 'la musica', ''),
  ('it', 'book', 'il libro', ''),
  ('it', 'movie', 'il film', ''),
  ('it', 'sport', 'lo sport', ''),
  ('it', 'beach', 'la spiaggia', ''),
  ('it', 'I like it', 'Mi piace', ''),
  ('it', 'Let''s go!', 'Andiamo!', ''),
  ('it', 'I like music.', 'Mi/piace/la/musica.', ''),
  ('it', 'Do you want to go to the beach?', 'Vuoi/andare/in/spiaggia?', '')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('ja', 'Hello', 'こんにちは', 'konnichiwa'),
  ('ja', 'Goodbye', 'さようなら', 'sayōnara'),
  ('ja', 'Thank you', 'ありがとう', 'arigatō'),
  ('ja', 'Please', 'お願いします', 'onegaishimasu'),
  ('ja', 'Yes', 'はい', 'hai'),
  ('ja', 'No', 'いいえ', 'iie'),
  ('ja', 'Excuse me', 'すみません', 'sumimasen'),
  ('ja', 'Nice to meet you', 'はじめまして', 'hajimemashite'),
  ('ja', 'Good night', 'おやすみなさい', 'oyasuminasai'),
  ('ja', 'Hello, my name is Sam.', 'こんにちは、/私は/サムです。', 'konnichiwa, watashi wa Samu desu'),
  ('ja', 'Thank you, goodbye!', 'ありがとう、/さようなら。', 'arigatō, sayōnara'),
  ('ja', 'one', 'いち', 'ichi'),
  ('ja', 'two', 'に', 'ni'),
  ('ja', 'three', 'さん', 'san'),
  ('ja', 'four', 'よん', 'yon'),
  ('ja', 'five', 'ご', 'go'),
  ('ja', 'six', 'ろく', 'roku'),
  ('ja', 'seven', 'なな', 'nana'),
  ('ja', 'eight', 'はち', 'hachi'),
  ('ja', 'nine', 'きゅう', 'kyū'),
  ('ja', 'ten', 'じゅう', 'jū'),
  ('ja', 'Two coffees, please.', 'コーヒーを/二つ/ください。', 'kōhī o futatsu kudasai'),
  ('ja', 'water', '水', 'mizu'),
  ('ja', 'coffee', 'コーヒー', 'kōhī'),
  ('ja', 'tea', 'お茶', 'ocha'),
  ('ja', 'bread', 'パン', 'pan'),
  ('ja', 'rice', 'ご飯', 'gohan'),
  ('ja', 'apple', 'りんご', 'ringo'),
  ('ja', 'delicious', 'おいしい', 'oishii'),
  ('ja', 'The bill, please', 'お会計お願いします', 'okaikei onegaishimasu'),
  ('ja', 'I would like a coffee, please.', 'コーヒーを/ください。', 'kōhī o kudasai'),
  ('ja', 'The bread is delicious.', 'パンは/おいしいです。', 'pan wa oishii desu'),
  ('ja', 'station', '駅', 'eki'),
  ('ja', 'train', '電車', 'densha'),
  ('ja', 'airport', '空港', 'kūkō'),
  ('ja', 'hotel', 'ホテル', 'hoteru'),
  ('ja', 'ticket', '切符', 'kippu'),
  ('ja', 'left', '左', 'hidari'),
  ('ja', 'right', '右', 'migi'),
  ('ja', 'straight ahead', 'まっすぐ', 'massugu'),
  ('ja', 'A ticket, please', '切符をください', 'kippu o kudasai'),
  ('ja', 'Where is the station?', '駅は/どこ/ですか。', 'eki wa doko desu ka'),
  ('ja', 'The hotel is on the left.', 'ホテルは/左/です。', 'hoteru wa hidari desu'),
  ('ja', 'mother', 'お母さん', 'okāsan'),
  ('ja', 'father', 'お父さん', 'otōsan'),
  ('ja', 'friend', '友達', 'tomodachi'),
  ('ja', 'family', '家族', 'kazoku'),
  ('ja', 'child', '子供', 'kodomo'),
  ('ja', 'man', '男の人', 'otoko no hito'),
  ('ja', 'woman', '女の人', 'onna no hito'),
  ('ja', 'This is my friend.', 'こちらは/友達/です。', 'kochira wa tomodachi desu'),
  ('ja', 'I love my family.', '家族が/大好きです。', 'kazoku ga daisuki desu'),
  ('ja', 'red', '赤', 'aka'),
  ('ja', 'blue', '青', 'ao'),
  ('ja', 'green', '緑', 'midori'),
  ('ja', 'yellow', '黄色', 'kiiro'),
  ('ja', 'black', '黒', 'kuro'),
  ('ja', 'white', '白', 'shiro'),
  ('ja', 'big', '大きい', 'ōkii'),
  ('ja', 'small', '小さい', 'chiisai'),
  ('ja', 'The apple is red.', 'りんごは/赤いです。', 'ringo wa akai desu'),
  ('ja', 'The hotel is big.', 'ホテルは/大きいです。', 'hoteru wa ōkii desu'),
  ('ja', 'today', '今日', 'kyō'),
  ('ja', 'tomorrow', '明日', 'ashita'),
  ('ja', 'yesterday', '昨日', 'kinō'),
  ('ja', 'now', '今', 'ima'),
  ('ja', 'Monday', '月曜日', 'getsuyōbi'),
  ('ja', 'Friday', '金曜日', 'kin''yōbi'),
  ('ja', 'Sunday', '日曜日', 'nichiyōbi'),
  ('ja', 'See you tomorrow', 'また明日', 'mata ashita'),
  ('ja', 'Today is Monday.', '今日は/月曜日/です。', 'kyō wa getsuyōbi desu'),
  ('ja', 'What time is it now?', '今/何時/ですか。', 'ima nanji desu ka'),
  ('ja', 'How are you?', 'お元気ですか', 'ogenki desu ka'),
  ('ja', 'I''m fine', '元気です', 'genki desu'),
  ('ja', 'happy', '嬉しい', 'ureshii'),
  ('ja', 'tired', '疲れた', 'tsukareta'),
  ('ja', 'I''m hungry', 'お腹がすいた', 'onaka ga suita'),
  ('ja', 'I don''t understand', 'わかりません', 'wakarimasen'),
  ('ja', 'Do you speak English?', '英語を話せますか', 'eigo o hanasemasu ka'),
  ('ja', 'Cheers!', '乾杯', 'kanpai'),
  ('ja', 'I''m fine, thank you.', '元気です、/ありがとう。', 'genki desu, arigatō'),
  ('ja', 'Sorry, I don''t understand.', 'すみません、/わかりません。', 'sumimasen, wakarimasen'),
  ('ja', 'shop', '店', 'mise'),
  ('ja', 'money', 'お金', 'okane'),
  ('ja', 'cheap', '安い', 'yasui'),
  ('ja', 'expensive', '高い', 'takai'),
  ('ja', 'How much is it?', 'いくらですか', 'ikura desu ka'),
  ('ja', 'I''ll take it', 'これをください', 'kore o kudasai'),
  ('ja', 'Can I pay by card?', 'カードで払えますか', 'kādo de haraemasu ka'),
  ('ja', 'This is too expensive.', 'これは/高すぎます。', 'kore wa takasugimasu'),
  ('ja', 'I want to buy this.', 'これを/買いたいです。', 'kore o kaitai desu'),
  ('ja', 'weather', '天気', 'tenki'),
  ('ja', 'hot', '暑い', 'atsui'),
  ('ja', 'cold', '寒い', 'samui'),
  ('ja', 'rain', '雨', 'ame'),
  ('ja', 'sun', '太陽', 'taiyō'),
  ('ja', 'wind', '風', 'kaze'),
  ('ja', 'snow', '雪', 'yuki'),
  ('ja', 'It is raining today.', '今日は/雨が/降っています。', 'kyō wa ame ga futte imasu'),
  ('ja', 'It is very hot.', 'とても/暑いです。', 'totemo atsui desu'),
  ('ja', 'doctor', '医者', 'isha'),
  ('ja', 'hospital', '病院', 'byōin'),
  ('ja', 'medicine', '薬', 'kusuri'),
  ('ja', 'head', '頭', 'atama'),
  ('ja', 'stomach', 'お腹', 'onaka'),
  ('ja', 'I''m sick', '具合が悪いです', 'guai ga warui desu'),
  ('ja', 'Help!', '助けて！', 'tasukete'),
  ('ja', 'I need a doctor.', '医者が/必要です。', 'isha ga hitsuyō desu'),
  ('ja', 'My head hurts.', '頭が/痛いです。', 'atama ga itai desu'),
  ('ja', 'music', '音楽', 'ongaku'),
  ('ja', 'book', '本', 'hon'),
  ('ja', 'movie', '映画', 'eiga'),
  ('ja', 'sport', 'スポーツ', 'supōtsu'),
  ('ja', 'beach', 'ビーチ', 'bīchi'),
  ('ja', 'I like it', '好きです', 'suki desu'),
  ('ja', 'Let''s go!', '行こう！', 'ikō'),
  ('ja', 'I like music.', '音楽が/好きです。', 'ongaku ga suki desu'),
  ('ja', 'Do you want to go to the beach?', 'ビーチに/行きませんか？', 'bīchi ni ikimasen ka')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('ko', 'Hello', '안녕하세요', 'annyeonghaseyo'),
  ('ko', 'Goodbye', '안녕히 가세요', 'annyeonghi gaseyo'),
  ('ko', 'Thank you', '감사합니다', 'gamsahamnida'),
  ('ko', 'Please', '부탁합니다', 'butakhamnida'),
  ('ko', 'Yes', '네', 'ne'),
  ('ko', 'No', '아니요', 'aniyo'),
  ('ko', 'Excuse me', '실례합니다', 'sillyehamnida'),
  ('ko', 'Nice to meet you', '만나서 반갑습니다', 'mannaseo bangapseumnida'),
  ('ko', 'Good night', '안녕히 주무세요', 'annyeonghi jumuseyo'),
  ('ko', 'Hello, my name is Sam.', '안녕하세요,/저는/샘입니다.', 'annyeonghaseyo, jeoneun Saemimnida'),
  ('ko', 'Thank you, goodbye!', '감사합니다,/안녕히/가세요.', 'gamsahamnida, annyeonghi gaseyo'),
  ('ko', 'one', '하나', 'hana'),
  ('ko', 'two', '둘', 'dul'),
  ('ko', 'three', '셋', 'set'),
  ('ko', 'four', '넷', 'net'),
  ('ko', 'five', '다섯', 'daseot'),
  ('ko', 'six', '여섯', 'yeoseot'),
  ('ko', 'seven', '일곱', 'ilgop'),
  ('ko', 'eight', '여덟', 'yeodeol'),
  ('ko', 'nine', '아홉', 'ahop'),
  ('ko', 'ten', '열', 'yeol'),
  ('ko', 'Two coffees, please.', '커피/두/잔/주세요.', 'keopi du jan juseyo'),
  ('ko', 'water', '물', 'mul'),
  ('ko', 'coffee', '커피', 'keopi'),
  ('ko', 'tea', '차', 'cha'),
  ('ko', 'bread', '빵', 'ppang'),
  ('ko', 'rice', '밥', 'bap'),
  ('ko', 'apple', '사과', 'sagwa'),
  ('ko', 'delicious', '맛있어요', 'masisseoyo'),
  ('ko', 'The bill, please', '계산서 주세요', 'gyesanseo juseyo'),
  ('ko', 'I would like a coffee, please.', '커피/주세요.', 'keopi juseyo'),
  ('ko', 'The bread is delicious.', '빵이/맛있어요.', 'ppang-i masisseoyo'),
  ('ko', 'station', '역', 'yeok'),
  ('ko', 'train', '기차', 'gicha'),
  ('ko', 'airport', '공항', 'gonghang'),
  ('ko', 'hotel', '호텔', 'hotel'),
  ('ko', 'ticket', '표', 'pyo'),
  ('ko', 'left', '왼쪽', 'oenjjok'),
  ('ko', 'right', '오른쪽', 'oreunjjok'),
  ('ko', 'straight ahead', '똑바로', 'ttokbaro'),
  ('ko', 'A ticket, please', '표 주세요', 'pyo juseyo'),
  ('ko', 'Where is the station?', '역이/어디예요?', 'yeogi eodiyeyo'),
  ('ko', 'The hotel is on the left.', '호텔은/왼쪽에/있어요.', 'hotereun oenjjoge isseoyo'),
  ('ko', 'mother', '어머니', 'eomeoni'),
  ('ko', 'father', '아버지', 'abeoji'),
  ('ko', 'friend', '친구', 'chingu'),
  ('ko', 'family', '가족', 'gajok'),
  ('ko', 'child', '아이', 'ai'),
  ('ko', 'man', '남자', 'namja'),
  ('ko', 'woman', '여자', 'yeoja'),
  ('ko', 'This is my friend.', '이/사람은/제/친구예요.', 'i sarameun je chinguyeyo'),
  ('ko', 'I love my family.', '저는/가족을/사랑해요.', 'jeoneun gajogeul saranghaeyo'),
  ('ko', 'red', '빨간색', 'ppalgansaek'),
  ('ko', 'blue', '파란색', 'paransaek'),
  ('ko', 'green', '초록색', 'choroksaek'),
  ('ko', 'yellow', '노란색', 'noransaek'),
  ('ko', 'black', '검은색', 'geomeunsaek'),
  ('ko', 'white', '흰색', 'huinsaek'),
  ('ko', 'big', '커요', 'keoyo'),
  ('ko', 'small', '작아요', 'jagayo'),
  ('ko', 'The apple is red.', '사과는/빨개요.', 'sagwaneun ppalgaeyo'),
  ('ko', 'The hotel is big.', '호텔이/커요.', 'hoteri keoyo'),
  ('ko', 'today', '오늘', 'oneul'),
  ('ko', 'tomorrow', '내일', 'naeil'),
  ('ko', 'yesterday', '어제', 'eoje'),
  ('ko', 'now', '지금', 'jigeum'),
  ('ko', 'Monday', '월요일', 'woryoil'),
  ('ko', 'Friday', '금요일', 'geumyoil'),
  ('ko', 'Sunday', '일요일', 'iryoil'),
  ('ko', 'See you tomorrow', '내일 봐요', 'naeil bwayo'),
  ('ko', 'Today is Monday.', '오늘은/월요일이에요.', 'oneureun woryoirieyo'),
  ('ko', 'What time is it now?', '지금/몇/시예요?', 'jigeum myeot siyeyo'),
  ('ko', 'How are you?', '잘 지내요?', 'jal jinaeyo'),
  ('ko', 'I''m fine', '잘 지내요', 'jal jinaeyo'),
  ('ko', 'happy', '행복해요', 'haengbokhaeyo'),
  ('ko', 'tired', '피곤해요', 'pigonhaeyo'),
  ('ko', 'I''m hungry', '배고파요', 'baegopayo'),
  ('ko', 'I don''t understand', '이해가 안 돼요', 'ihaega an dwaeyo'),
  ('ko', 'Do you speak English?', '영어 할 줄 아세요?', 'yeongeo hal jul aseyo'),
  ('ko', 'Cheers!', '건배', 'geonbae'),
  ('ko', 'I''m fine, thank you.', '잘/지내요,/감사합니다.', 'jal jinaeyo, gamsahamnida'),
  ('ko', 'Sorry, I don''t understand.', '죄송해요,/이해가/안/돼요.', 'joesonghaeyo, ihaega an dwaeyo'),
  ('ko', 'shop', '가게', 'gage'),
  ('ko', 'money', '돈', 'don'),
  ('ko', 'cheap', '싸요', 'ssayo'),
  ('ko', 'expensive', '비싸요', 'bissayo'),
  ('ko', 'How much is it?', '얼마예요?', 'eolmayeyo'),
  ('ko', 'I''ll take it', '이거 살게요', 'igeo salgeyo'),
  ('ko', 'Can I pay by card?', '카드로 계산할 수 있어요?', 'kadeuro gyesanhal su isseoyo'),
  ('ko', 'This is too expensive.', '너무/비싸요.', 'neomu bissayo'),
  ('ko', 'I want to buy this.', '이거/사고/싶어요.', 'igeo sago sipeoyo'),
  ('ko', 'weather', '날씨', 'nalssi'),
  ('ko', 'hot', '더워요', 'deowoyo'),
  ('ko', 'cold', '추워요', 'chuwoyo'),
  ('ko', 'rain', '비', 'bi'),
  ('ko', 'sun', '해', 'hae'),
  ('ko', 'wind', '바람', 'baram'),
  ('ko', 'snow', '눈', 'nun'),
  ('ko', 'It is raining today.', '오늘/비가/와요.', 'oneul biga wayo'),
  ('ko', 'It is very hot.', '정말/더워요.', 'jeongmal deowoyo'),
  ('ko', 'doctor', '의사', 'uisa'),
  ('ko', 'hospital', '병원', 'byeongwon'),
  ('ko', 'medicine', '약', 'yak'),
  ('ko', 'head', '머리', 'meori'),
  ('ko', 'stomach', '배', 'bae'),
  ('ko', 'I''m sick', '아파요', 'apayo'),
  ('ko', 'Help!', '도와주세요!', 'dowajuseyo'),
  ('ko', 'I need a doctor.', '의사가/필요해요.', 'uisaga piryohaeyo'),
  ('ko', 'My head hurts.', '머리가/아파요.', 'meoriga apayo'),
  ('ko', 'music', '음악', 'eumak'),
  ('ko', 'book', '책', 'chaek'),
  ('ko', 'movie', '영화', 'yeonghwa'),
  ('ko', 'sport', '운동', 'undong'),
  ('ko', 'beach', '해변', 'haebyeon'),
  ('ko', 'I like it', '좋아요', 'joayo'),
  ('ko', 'Let''s go!', '가자!', 'gaja'),
  ('ko', 'I like music.', '저는/음악을/좋아해요.', 'jeoneun eumageul joahaeyo'),
  ('ko', 'Do you want to go to the beach?', '해변에/갈래요?', 'haebyeone gallaeyo')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('ar', 'Hello', 'مرحبا', 'marhaban'),
  ('ar', 'Goodbye', 'مع السلامة', 'maʿa as-salāma'),
  ('ar', 'Thank you', 'شكرا', 'shukran'),
  ('ar', 'Please', 'من فضلك', 'min faḍlik'),
  ('ar', 'Yes', 'نعم', 'naʿam'),
  ('ar', 'No', 'لا', 'lā'),
  ('ar', 'Excuse me', 'لو سمحت', 'law samaḥt'),
  ('ar', 'Nice to meet you', 'تشرفنا', 'tasharrafnā'),
  ('ar', 'Good night', 'تصبح على خير', 'tuṣbiḥ ʿalā khayr'),
  ('ar', 'Hello, my name is Sam.', 'مرحبا،/اسمي/سام.', 'marhaban, ismī Sām'),
  ('ar', 'Thank you, goodbye!', 'شكرا،/مع/السلامة!', 'shukran, maʿa as-salāma'),
  ('ar', 'one', 'واحد', 'wāḥid'),
  ('ar', 'two', 'اثنان', 'ithnān'),
  ('ar', 'three', 'ثلاثة', 'thalātha'),
  ('ar', 'four', 'أربعة', 'arbaʿa'),
  ('ar', 'five', 'خمسة', 'khamsa'),
  ('ar', 'six', 'ستة', 'sitta'),
  ('ar', 'seven', 'سبعة', 'sabʿa'),
  ('ar', 'eight', 'ثمانية', 'thamāniya'),
  ('ar', 'nine', 'تسعة', 'tisʿa'),
  ('ar', 'ten', 'عشرة', 'ʿashara'),
  ('ar', 'Two coffees, please.', 'قهوتان/من/فضلك.', 'qahwatān min faḍlik'),
  ('ar', 'water', 'ماء', 'māʾ'),
  ('ar', 'coffee', 'قهوة', 'qahwa'),
  ('ar', 'tea', 'شاي', 'shāy'),
  ('ar', 'bread', 'خبز', 'khubz'),
  ('ar', 'rice', 'أرز', 'aruzz'),
  ('ar', 'apple', 'تفاحة', 'tuffāḥa'),
  ('ar', 'delicious', 'لذيذ', 'ladhīdh'),
  ('ar', 'The bill, please', 'الحساب من فضلك', 'al-ḥisāb min faḍlik'),
  ('ar', 'I would like a coffee, please.', 'أريد/قهوة/من/فضلك.', 'urīd qahwa min faḍlik'),
  ('ar', 'The bread is delicious.', 'الخبز/لذيذ.', 'al-khubz ladhīdh'),
  ('ar', 'station', 'المحطة', 'al-maḥaṭṭa'),
  ('ar', 'train', 'القطار', 'al-qiṭār'),
  ('ar', 'airport', 'المطار', 'al-maṭār'),
  ('ar', 'hotel', 'الفندق', 'al-funduq'),
  ('ar', 'ticket', 'تذكرة', 'tadhkara'),
  ('ar', 'left', 'على اليسار', 'ʿalā al-yasār'),
  ('ar', 'right', 'على اليمين', 'ʿalā al-yamīn'),
  ('ar', 'straight ahead', 'إلى الأمام', 'ilā al-amām'),
  ('ar', 'A ticket, please', 'تذكرة من فضلك', 'tadhkara min faḍlik'),
  ('ar', 'Where is the station?', 'أين/المحطة؟', 'ayna al-maḥaṭṭa'),
  ('ar', 'The hotel is on the left.', 'الفندق/على/اليسار.', 'al-funduq ʿalā al-yasār'),
  ('ar', 'mother', 'أم', 'umm'),
  ('ar', 'father', 'أب', 'ab'),
  ('ar', 'friend', 'صديق', 'ṣadīq'),
  ('ar', 'family', 'عائلة', 'ʿāʾila'),
  ('ar', 'child', 'طفل', 'ṭifl'),
  ('ar', 'man', 'رجل', 'rajul'),
  ('ar', 'woman', 'امرأة', 'imraʾa'),
  ('ar', 'This is my friend.', 'هذا/صديقي.', 'hādhā ṣadīqī'),
  ('ar', 'I love my family.', 'أحب/عائلتي.', 'uḥibbu ʿāʾilatī'),
  ('ar', 'red', 'أحمر', 'aḥmar'),
  ('ar', 'blue', 'أزرق', 'azraq'),
  ('ar', 'green', 'أخضر', 'akhḍar'),
  ('ar', 'yellow', 'أصفر', 'aṣfar'),
  ('ar', 'black', 'أسود', 'aswad'),
  ('ar', 'white', 'أبيض', 'abyaḍ'),
  ('ar', 'big', 'كبير', 'kabīr'),
  ('ar', 'small', 'صغير', 'ṣaghīr'),
  ('ar', 'The apple is red.', 'التفاحة/حمراء.', 'at-tuffāḥa ḥamrāʾ'),
  ('ar', 'The hotel is big.', 'الفندق/كبير.', 'al-funduq kabīr'),
  ('ar', 'today', 'اليوم', 'al-yawm'),
  ('ar', 'tomorrow', 'غدا', 'ghadan'),
  ('ar', 'yesterday', 'أمس', 'ams'),
  ('ar', 'now', 'الآن', 'al-ān'),
  ('ar', 'Monday', 'الاثنين', 'al-ithnayn'),
  ('ar', 'Friday', 'الجمعة', 'al-jumuʿa'),
  ('ar', 'Sunday', 'الأحد', 'al-aḥad'),
  ('ar', 'See you tomorrow', 'أراك غدا', 'arāka ghadan'),
  ('ar', 'Today is Monday.', 'اليوم/الاثنين.', 'al-yawm al-ithnayn'),
  ('ar', 'What time is it now?', 'كم/الساعة/الآن؟', 'kam as-sāʿa al-ān'),
  ('ar', 'How are you?', 'كيف حالك؟', 'kayfa ḥāluk'),
  ('ar', 'I''m fine', 'أنا بخير', 'anā bikhayr'),
  ('ar', 'happy', 'سعيد', 'saʿīd'),
  ('ar', 'tired', 'متعب', 'mutʿab'),
  ('ar', 'I''m hungry', 'أنا جائع', 'anā jāʾiʿ'),
  ('ar', 'I don''t understand', 'لا أفهم', 'lā afham'),
  ('ar', 'Do you speak English?', 'هل تتكلم الإنجليزية؟', 'hal tatakallam al-injlīziyya'),
  ('ar', 'Cheers!', 'في صحتك', 'fī ṣiḥḥatik'),
  ('ar', 'I''m fine, thank you.', 'أنا/بخير،/شكرا.', 'anā bikhayr, shukran'),
  ('ar', 'Sorry, I don''t understand.', 'آسف،/لا/أفهم.', 'āsif, lā afham'),
  ('ar', 'shop', 'متجر', 'matjar'),
  ('ar', 'money', 'نقود', 'nuqūd'),
  ('ar', 'cheap', 'رخيص', 'rakhīṣ'),
  ('ar', 'expensive', 'غالي', 'ghālī'),
  ('ar', 'How much is it?', 'بكم هذا؟', 'bikam hādhā'),
  ('ar', 'I''ll take it', 'سآخذه', 'saākhudhuh'),
  ('ar', 'Can I pay by card?', 'هل يمكنني الدفع بالبطاقة؟', 'hal yumkinunī ad-dafʿ bil-biṭāqa'),
  ('ar', 'This is too expensive.', 'هذا/غالٍ/جدا.', 'hādhā ghālin jiddan'),
  ('ar', 'I want to buy this.', 'أريد/شراء/هذا.', 'urīd shirāʾ hādhā'),
  ('ar', 'weather', 'الطقس', 'aṭ-ṭaqs'),
  ('ar', 'hot', 'حار', 'ḥārr'),
  ('ar', 'cold', 'بارد', 'bārid'),
  ('ar', 'rain', 'مطر', 'maṭar'),
  ('ar', 'sun', 'شمس', 'shams'),
  ('ar', 'wind', 'ريح', 'rīḥ'),
  ('ar', 'snow', 'ثلج', 'thalj'),
  ('ar', 'It is raining today.', 'إنها/تمطر/اليوم.', 'innahā tumṭir al-yawm'),
  ('ar', 'It is very hot.', 'الجو/حار/جدا.', 'al-jaww ḥārr jiddan'),
  ('ar', 'doctor', 'طبيب', 'ṭabīb'),
  ('ar', 'hospital', 'مستشفى', 'mustashfā'),
  ('ar', 'medicine', 'دواء', 'dawāʾ'),
  ('ar', 'head', 'رأس', 'raʾs'),
  ('ar', 'stomach', 'بطن', 'baṭn'),
  ('ar', 'I''m sick', 'أنا مريض', 'anā marīḍ'),
  ('ar', 'Help!', 'النجدة!', 'an-najda'),
  ('ar', 'I need a doctor.', 'أحتاج/إلى/طبيب.', 'aḥtāj ilā ṭabīb'),
  ('ar', 'My head hurts.', 'رأسي/يؤلمني.', 'raʾsī yuʾlimunī'),
  ('ar', 'music', 'موسيقى', 'mūsīqā'),
  ('ar', 'book', 'كتاب', 'kitāb'),
  ('ar', 'movie', 'فيلم', 'film'),
  ('ar', 'sport', 'رياضة', 'riyāḍa'),
  ('ar', 'beach', 'شاطئ', 'shāṭiʾ'),
  ('ar', 'I like it', 'يعجبني', 'yuʿjibunī'),
  ('ar', 'Let''s go!', 'هيا بنا!', 'hayyā binā'),
  ('ar', 'I like music.', 'أحب/الموسيقى.', 'uḥibb al-mūsīqā'),
  ('ar', 'Do you want to go to the beach?', 'هل/تريد/الذهاب/إلى/الشاطئ؟', 'hal turīd adh-dhahāb ilā ash-shāṭiʾ')
on conflict (lang_id, en) do nothing;

insert into public.ww_translations (lang_id, en, text, roman) values
  ('hi', 'Hello', 'नमस्ते', 'namaste'),
  ('hi', 'Goodbye', 'फिर मिलेंगे', 'phir milenge'),
  ('hi', 'Thank you', 'धन्यवाद', 'dhanyavaad'),
  ('hi', 'Please', 'कृपया', 'kripya'),
  ('hi', 'Yes', 'हाँ', 'haan'),
  ('hi', 'No', 'नहीं', 'nahin'),
  ('hi', 'Excuse me', 'माफ़ कीजिए', 'maaf kijiye'),
  ('hi', 'Nice to meet you', 'आपसे मिलकर ख़ुशी हुई', 'aapse milkar khushi hui'),
  ('hi', 'Good night', 'शुभ रात्रि', 'shubh raatri'),
  ('hi', 'Hello, my name is Sam.', 'नमस्ते,/मेरा/नाम/सैम/है।', 'namaste, mera naam Sam hai'),
  ('hi', 'Thank you, goodbye!', 'धन्यवाद,/फिर/मिलेंगे!', 'dhanyavaad, phir milenge'),
  ('hi', 'one', 'एक', 'ek'),
  ('hi', 'two', 'दो', 'do'),
  ('hi', 'three', 'तीन', 'teen'),
  ('hi', 'four', 'चार', 'chaar'),
  ('hi', 'five', 'पाँच', 'paanch'),
  ('hi', 'six', 'छह', 'chhah'),
  ('hi', 'seven', 'सात', 'saat'),
  ('hi', 'eight', 'आठ', 'aath'),
  ('hi', 'nine', 'नौ', 'nau'),
  ('hi', 'ten', 'दस', 'das'),
  ('hi', 'Two coffees, please.', 'दो/कॉफ़ी/दीजिए।', 'do coffee dijiye'),
  ('hi', 'water', 'पानी', 'paani'),
  ('hi', 'coffee', 'कॉफ़ी', 'coffee'),
  ('hi', 'tea', 'चाय', 'chaay'),
  ('hi', 'bread', 'रोटी', 'roti'),
  ('hi', 'rice', 'चावल', 'chaawal'),
  ('hi', 'apple', 'सेब', 'seb'),
  ('hi', 'delicious', 'स्वादिष्ट', 'swaadisht'),
  ('hi', 'The bill, please', 'बिल दीजिए', 'bill dijiye'),
  ('hi', 'I would like a coffee, please.', 'मुझे/एक/कॉफ़ी/चाहिए।', 'mujhe ek coffee chaahiye'),
  ('hi', 'The bread is delicious.', 'रोटी/स्वादिष्ट/है।', 'roti swaadisht hai'),
  ('hi', 'station', 'स्टेशन', 'steshan'),
  ('hi', 'train', 'ट्रेन', 'tren'),
  ('hi', 'airport', 'हवाई अड्डा', 'hawaai adda'),
  ('hi', 'hotel', 'होटल', 'hotal'),
  ('hi', 'ticket', 'टिकट', 'tikat'),
  ('hi', 'left', 'बाएँ', 'baayen'),
  ('hi', 'right', 'दाएँ', 'daayen'),
  ('hi', 'straight ahead', 'सीधे', 'seedhe'),
  ('hi', 'A ticket, please', 'एक टिकट दीजिए', 'ek tikat dijiye'),
  ('hi', 'Where is the station?', 'स्टेशन/कहाँ/है?', 'steshan kahaan hai'),
  ('hi', 'The hotel is on the left.', 'होटल/बाईं/तरफ़/है।', 'hotal baayin taraf hai'),
  ('hi', 'mother', 'माँ', 'maa'),
  ('hi', 'father', 'पिता', 'pita'),
  ('hi', 'friend', 'दोस्त', 'dost'),
  ('hi', 'family', 'परिवार', 'parivaar'),
  ('hi', 'child', 'बच्चा', 'bachcha'),
  ('hi', 'man', 'आदमी', 'aadmi'),
  ('hi', 'woman', 'औरत', 'aurat'),
  ('hi', 'This is my friend.', 'यह/मेरा/दोस्त/है।', 'yah mera dost hai'),
  ('hi', 'I love my family.', 'मुझे/अपने/परिवार/से/प्यार/है।', 'mujhe apne parivaar se pyaar hai'),
  ('hi', 'red', 'लाल', 'laal'),
  ('hi', 'blue', 'नीला', 'neela'),
  ('hi', 'green', 'हरा', 'hara'),
  ('hi', 'yellow', 'पीला', 'peela'),
  ('hi', 'black', 'काला', 'kaala'),
  ('hi', 'white', 'सफ़ेद', 'safed'),
  ('hi', 'big', 'बड़ा', 'bada'),
  ('hi', 'small', 'छोटा', 'chhota'),
  ('hi', 'The apple is red.', 'सेब/लाल/है।', 'seb laal hai'),
  ('hi', 'The hotel is big.', 'होटल/बड़ा/है।', 'hotal bada hai'),
  ('hi', 'today', 'आज', 'aaj'),
  ('hi', 'tomorrow', 'कल', 'kal'),
  ('hi', 'yesterday', 'कल', 'kal'),
  ('hi', 'now', 'अभी', 'abhi'),
  ('hi', 'Monday', 'सोमवार', 'somvaar'),
  ('hi', 'Friday', 'शुक्रवार', 'shukravaar'),
  ('hi', 'Sunday', 'रविवार', 'ravivaar'),
  ('hi', 'See you tomorrow', 'कल मिलते हैं', 'kal milte hain'),
  ('hi', 'Today is Monday.', 'आज/सोमवार/है।', 'aaj somvaar hai'),
  ('hi', 'What time is it now?', 'अभी/कितने/बजे/हैं?', 'abhi kitne baje hain'),
  ('hi', 'How are you?', 'आप कैसे हैं?', 'aap kaise hain'),
  ('hi', 'I''m fine', 'मैं ठीक हूँ', 'main theek hoon'),
  ('hi', 'happy', 'ख़ुश', 'khush'),
  ('hi', 'tired', 'थका हुआ', 'thaka hua'),
  ('hi', 'I''m hungry', 'मुझे भूख लगी है', 'mujhe bhookh lagi hai'),
  ('hi', 'I don''t understand', 'मुझे समझ नहीं आया', 'mujhe samajh nahin aaya'),
  ('hi', 'Do you speak English?', 'क्या आप अंग्रेज़ी बोलते हैं?', 'kya aap angrezi bolte hain'),
  ('hi', 'Cheers!', 'चियर्स!', 'cheers'),
  ('hi', 'I''m fine, thank you.', 'मैं/ठीक/हूँ,/धन्यवाद।', 'main theek hoon, dhanyavaad'),
  ('hi', 'Sorry, I don''t understand.', 'माफ़/कीजिए,/मुझे/समझ/नहीं/आया।', 'maaf kijiye, mujhe samajh nahin aaya'),
  ('hi', 'shop', 'दुकान', 'dukaan'),
  ('hi', 'money', 'पैसा', 'paisa'),
  ('hi', 'cheap', 'सस्ता', 'sasta'),
  ('hi', 'expensive', 'महँगा', 'mahanga'),
  ('hi', 'How much is it?', 'यह कितने का है?', 'yah kitne ka hai'),
  ('hi', 'I''ll take it', 'मैं यह लूँगा', 'main yah loonga'),
  ('hi', 'Can I pay by card?', 'क्या मैं कार्ड से पैसे दे सकता हूँ?', 'kya main card se paise de sakta hoon'),
  ('hi', 'This is too expensive.', 'यह/बहुत/महँगा/है।', 'yah bahut mahanga hai'),
  ('hi', 'I want to buy this.', 'मुझे/यह/खरीदना/है।', 'mujhe yah kharidna hai'),
  ('hi', 'weather', 'मौसम', 'mausam'),
  ('hi', 'hot', 'गरम', 'garam'),
  ('hi', 'cold', 'ठंडा', 'thanda'),
  ('hi', 'rain', 'बारिश', 'baarish'),
  ('hi', 'sun', 'धूप', 'dhoop'),
  ('hi', 'wind', 'हवा', 'hawa'),
  ('hi', 'snow', 'बर्फ़', 'barf'),
  ('hi', 'It is raining today.', 'आज/बारिश/हो/रही/है।', 'aaj baarish ho rahi hai'),
  ('hi', 'It is very hot.', 'बहुत/गरमी/है।', 'bahut garmi hai'),
  ('hi', 'doctor', 'डॉक्टर', 'doctor'),
  ('hi', 'hospital', 'अस्पताल', 'aspataal'),
  ('hi', 'medicine', 'दवाई', 'dawaai'),
  ('hi', 'head', 'सिर', 'sir'),
  ('hi', 'stomach', 'पेट', 'pet'),
  ('hi', 'I''m sick', 'मैं बीमार हूँ', 'main beemaar hoon'),
  ('hi', 'Help!', 'बचाओ!', 'bachaao'),
  ('hi', 'I need a doctor.', 'मुझे/डॉक्टर/चाहिए।', 'mujhe doctor chaahiye'),
  ('hi', 'My head hurts.', 'मेरे/सिर/में/दर्द/है।', 'mere sir mein dard hai'),
  ('hi', 'music', 'संगीत', 'sangeet'),
  ('hi', 'book', 'किताब', 'kitaab'),
  ('hi', 'movie', 'फ़िल्म', 'film'),
  ('hi', 'sport', 'खेल', 'khel'),
  ('hi', 'beach', 'समुद्र तट', 'samudra tat'),
  ('hi', 'I like it', 'मुझे पसंद है', 'mujhe pasand hai'),
  ('hi', 'Let''s go!', 'चलो!', 'chalo'),
  ('hi', 'I like music.', 'मुझे/संगीत/पसंद/है।', 'mujhe sangeet pasand hai'),
  ('hi', 'Do you want to go to the beach?', 'क्या/तुम/समुद्र तट/चलोगे?', 'kya tum samudra tat chaloge')
on conflict (lang_id, en) do nothing;

