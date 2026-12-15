# Wanderwords architecture

Wanderwords is a static web app (HTML, CSS and plain JavaScript, no build step) with an optional backend on Supabase (Postgres, auth and its REST API). It is **offline first**: everything works with no account and no network, and the backend adds two things, a course you can edit from the dashboard and progress that follows you between devices.

## Tiers

```
┌──────────────────────────────── browser ────────────────────────────────┐
│  UI          js/ui/            router, header, sign-in, one file per screen │
│     ▲ events (Bus)    │ calls                                              │
│  Services    js/services/      local-store · api · content-repo ·          │
│                                progress-sync · audio                       │
│     ▲                 │                                                    │
│  Domain      js/domain/        course · progress (+ merge) · answers · util │
│     ▲                                                                       │
│  Content     js/content/       the built-in course (offline copy + seed)   │
└───────────────────────────────────┬─────────────────────────────────────────┘
                                    │ HTTPS: REST + RPC, publishable key, user JWT
┌───────────────────────────────────▼──────────── Supabase ──────────────────┐
│  Auth (email link / code)    PostgREST API    Postgres + row level security │
│  course tables (read by anyone)  ·  progress tables (own rows only)        │
│  functions: ww_pull · ww_push · ww_delete_my_progress                      │
└─────────────────────────────────────────────────────────────────────────────┘
```

Each layer only uses the layers below it. Lower layers announce changes on a small event bus (`Bus.emit`), and the UI listens. That way the domain never calls a screen, and the screens never touch storage directly.

| Layer | Folder | Job | Must not |
|---|---|---|---|
| Content | `js/content/` | The built-in course: languages, stops, words, sentences, conversations, tips, writing tables, ranks | depend on anything |
| Domain | `js/domain/` | Rules: looking words up, spaced repetition (boxes 1–32 days), hard words, miles and streaks, badges, merging two devices' progress, checking answers | touch the DOM, storage or the network |
| Services | `js/services/` | `local-store` (localStorage), `api` (the one Supabase client), `content-repo` (course from the database, cached, with fallback), `progress-sync` (pull → merge → push), `audio` (voices, sound effects), `pwa` (install prompt, registers `sw.js`) | draw anything |
| UI | `js/ui/` | Router, header, sign-in window, screens (`views/`) | write storage directly |
| Start-up | `js/main.js` | Boots the services and draws the first screen | — |

Events: `saved` (progress changed), `state-replaced` (sync brought in other devices' progress), `content-changed` (a new course arrived), `cloud` (sync status), `voices` (browser voices loaded), `notice` (a message for the user).

## Data flow

**Course.** At start-up `content-repo` applies the last copy from the database (cached in localStorage), then fetches a fresh one in the background, a page of 1,000 rows at a time. If it changed, the screens redraw, but never in the middle of a lesson. If the database can't be reached, the app keeps the built-in course. A language missing a word in the database falls back to the built-in word, or is hidden if there isn't one, so a half-finished edit can't break a lesson.

**Progress.** Every change calls `save()`. That writes localStorage straight away, and 2.5 seconds later (when signed in) `progress-sync` runs:

1. `ww_pull()` returns the cloud copy in the same shape the app keeps.
2. `mergeState(local, cloud)` combines the two.
3. `ww_push(merged)` stores the result.

The database applies the **same merge rules**, so two devices pushing at the same moment still lose nothing:

| What | Rule |
|---|---|
| Miles | kept per device and added up; each device's count only goes up |
| Stamps (landings) | union; the first landing date wins |
| Word memory | the copy practised more (right + wrong) wins; on a tie, the later due date |
| Settings, goal, current language, starred words | the newer copy wins (so un-starring sticks) |
| Streak and today's goal | the later day wins |
| Badges | union; the first date earned wins |

## Database

One migration file creates everything: `supabase/migrations/20261216000000_wanderwords_db.sql`. It is safe to run again, and running it again never undoes edits made in the dashboard. Its seed section is generated from `js/content/` by `node tools/build-seed.mjs`.

**Course tables** (anyone can read; only the dashboard can write):

| Table | Key | Holds |
|---|---|---|
| `ww_regions` | id | the region tabs on the board |
| `ww_languages` | id | name, city, airport, flight, gate, voice, colour, font, rtl / nospace / latin, accents, regions, `active` |
| `ww_stops` | id | icon, title, order, `active` |
| `ww_stop_entries` | stop, kind, pos · **en is unique** | the English of every word and sentence; word id = stop × 100 + pos |
| `ww_translations` | language, en | `text` (sentences use `/` between tiles) and `roman` |
| `ww_dialogue_lines` | stop, pos | speaker A or B (B is the learner), en |
| `ww_notes` | language, en | the tip on a word's card |
| `ww_script_tables` | language, pos | the Writing / Sounds tables |
| `ww_ranks` | miles | rank names |

Foreign keys keep it consistent. Renaming an entry's English carries through to every translation, conversation line and tip, and a translation for a word that doesn't exist is refused. Check constraints limit lengths and formats. Fields that end up in HTML attributes (colour, airport, flight, gate, voice, font, icon, accents) can only hold safe characters. The app checks them again, and escapes all text when it draws.

**Progress tables** (one set of rows per person):

| Table | Key | Holds |
|---|---|---|
| `ww_learners` | user | goal, current language, settings, streak and last day, today's miles, badges, `client_updated` |
| `ww_device_miles` | user, device | miles earned on each device |
| `ww_landings` | user, language, stop | first landing date (a passport stamp) |
| `ww_word_memory` | user, language, word | box 0–6, due date, right and wrong counts |
| `ww_lang_progress` | user, language | writing-quiz score, when the stars last changed |
| `ww_starred` | user, language, word | starred phrases |

Deleting an account deletes all of its rows (`on delete cascade`).

## Security

- **Row level security is on for every table.** Course tables have one read policy. Progress tables let a signed-in person select only rows where `user_id = auth.uid()`.
- **No direct writes.** `anon` and `authenticated` get `select` only. Progress changes go through `ww_push`, a `security definer` function with an empty `search_path`. It takes the user from `auth.uid()` (never from the request), validates every value, ignores unknown languages, stops and junk, caps sizes (3 MB per push, 5,000 words a language, 200 devices) and merges.
- **Function access.** Only signed-in users may execute `ww_pull`, `ww_push` and `ww_delete_my_progress`. The helper functions can't be called through the API at all.
- **Keys.** Only the publishable key is in `js/config.js`; the database rules decide what it can do. The service_role key and the database password never go in the app or on GitHub.
- **Sign-in.** Email link or 6-digit code (PKCE), with the session kept by supabase-js. Add the site's address to the allowed redirect URLs.
- **The page.** Course text is shown through `esc()`, and the attribute-bound fields are checked in both the database and the app.

## Offline and installing

`sw.js` caches every file the page loads (its `SHELL` list) and serves them from the cache, refreshing them in the background, so a new version appears on the next visit. Bump `VERSION` on a release to drop old caches. Fonts are cached on first use. Database calls always go to the network; offline, the app uses its own copy of the course and progress. `manifest.webmanifest` and `icons/` make it installable.

## Testing

| Command | Covers |
|---|---|
| `npm test` | Checks that every file the page loads is in the offline cache list, and that the manifest's icons exist. Then runs the real migration in an in-memory Postgres (PGlite) with a Supabase stand-in, run twice. Covers the seed matching the built-in course, visitors locked out of writes, consistency rules, import from the older table, push/pull round trip, the two-device merge rules, other people's rows, hostile input, deleting a cloud copy, and dashboard edits surviving a re-run. |

End-to-end checks (two browser "devices", a stranger, a visitor, and course edits in the database) run the real app against the same database through a local stand-in for the Supabase API.
