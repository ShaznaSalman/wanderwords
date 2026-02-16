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

