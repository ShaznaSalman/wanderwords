# Wanderwords: learn a language, one flight at a time

A language-learning app with a travel theme. Every language has a host to visit, each lesson is a stop on the way there, and landing a stop stamps your passport.

> Wanderwords is a made-up airline, invented for this project.

## Languages

23 languages, grouped by region. On the home page you can pick a region tab, or search by language or country (try "India" or "Sri Lanka").

- **South Asia:** Hindi, Bengali, Tamil, Telugu, Marathi, Malayalam and Urdu (India), Sinhala (Sri Lanka). Tamil also covers Sri Lanka, Singapore and Malaysia.
- **East & Southeast Asia:** Mandarin Chinese, Japanese, Korean, Thai, Vietnamese, Indonesian
- **Europe:** French, Spanish, German, Italian, Portuguese, Russian, Turkish
- **Middle East & Africa:** Arabic, Swahili, Turkish, plus French and Portuguese
- **The Americas:** Spanish, Portuguese (Brazilian), French

Each has 12 stops: hello and goodbye, numbers, at the café, getting around, family and people, colours and sizes, days and time, small talk, shopping, weather, at the doctor, and free time. That's 95 words and phrases and 23 sentences per language. Languages written in other scripts show Latin letters underneath, and you can answer in either.

## How you learn

- **New words** come with audio (and a slow version), Latin letters under every non-Latin script, and tips.
- **Exercises:** what does it mean, how do you say it, listen and pick, type it (with accent buttons, or in Latin letters for non-Latin scripts), match the pairs, build the sentence, and say it out loud (microphone, in Chrome or Edge).
- **Mistakes** come back at the end of the lesson.
- **Customs check** is spaced-repetition review. Each word returns after 1, 2, 4, 8, 16 and 32 days, and drops back if you miss it.
- **Conversations:** 11 stops end with a short conversation. They speak, you pick your reply; the 💬 Conversations page lets you replay them, line by line or all at once.
- **Phrasebook:** every word, with search, stars and a memory-level bar.
- **Hard words:** a review of just the words you miss most (🎯 on the boarding pass).
- **Passport:** a book you page through. Make your own photo and write your name, see your miles, rank and streak, 18 badges sewn on as patches, a map of the languages you've started, and a visa page of stamps for each language. Turn pages with the buttons, the tabs or the arrow keys.
- **Install as an app:** on a phone or computer, install it from the Settings page (or the browser's install button). It opens in its own window and works offline.
- **Writing and sounds:** tables for every script: Devanagari, Tamil, Sinhala, Bengali, Telugu, Malayalam, Urdu, Arabic, Thai, Cyrillic, Chinese tones, kana and Hangul with a quiz, plus tricky sounds for the other languages.
- **Settings:** daily goal, voice choice, speaking speed, cloud sync and backups.

On a computer, press 1–4 to answer, Enter to check and Space to hear a word again.

## How it works

Plain HTML, CSS and JavaScript, with no framework and no build step, split into layers (see [ARCHITECTURE.md](ARCHITECTURE.md)):

- `js/content/`: the built-in course. The app uses it offline, and it seeds the database
- `js/domain/`: the app's rules (course lookups, progress, spaced repetition, answer checking), with no screen or storage code
- `js/services/`: this browser's storage, the database connection, course loading, cloud sync, and audio
- `js/ui/`: the router, header, sign-in window and one file per screen in `js/ui/views/`. `people.js` draws every portrait (the hosts and the traveller's photo) and `flora.js` the flowers and badges
- `js/main.js`: start-up
- `supabase/migrations/`: the database (tables, security rules, functions and the course seed)
- `tools/build-seed.mjs`: rebuilds the course seed in the migration from `js/content/`
- `tests/`: database tests (`npm install`, then `npm test`)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline mode and installing as an app (when you add a script to `index.html`, add it to `SHELL` in `sw.js` too; a test checks this)

Progress is stored in `localStorage`, so it works offline without an account. Sign in to sync it between devices (see below). Audio uses the browser's built-in voices. If a language has no voice, add it in Windows Settings → Time & language → Speech.

Run it by opening `index.html` in a browser. For the microphone, serve the folder from a local address instead, for example `python -m http.server`, then open http://localhost:8000/.

## Cloud sync (optional)

Sign in with your email (Sign in, top right) and your miles, stamps and learned words sync between devices. Each device keeps working offline. When it syncs, the copies are merged, so nothing learned on either device is lost, and miles earned on different devices add up.

It is off until you give the app its own Supabase project: put that project's address and publishable key in `js/config.js`. One-time setup in the Supabase dashboard:

1. **SQL Editor → New query:** paste `supabase/migrations/20261216000000_wanderwords_db.sql` and click **Run**. If Supabase warns about row level security, choose **Run without RLS**: the file turns it on for every table itself. It creates the course tables (filled with the whole course) and the progress tables, and copies over anything already saved in the older `wanderwords_progress` table.
2. **Authentication → URL Configuration → Redirect URLs:** add the address where the app is hosted, for example `https://shaznasalman.github.io/wanderwords/`. Without it, the sign-in link won't come back to the app.

## Changing the course from the dashboard

After step 1, the app reads its course from the database and falls back to the built-in copy if it can't. Edit it in **Table Editor**:

- **Fix a word:** `ww_translations`, find the language and the English, and change `text` (and `roman` for other scripts). Sentences keep a `/` between the tiles.
- **Hide a language or a stop:** untick `active` in `ww_languages` or `ww_stops`.
- **Add a word to a stop:** add a row to `ww_stop_entries` with the next free `pos`, then one row per language in `ww_translations`. A language missing a translation falls back to the built-in word if there is one; otherwise that language is hidden until it's complete.
- **Tips, conversations, writing tables, ranks:** `ww_notes`, `ww_dialogue_lines`, `ww_script_tables`, `ww_ranks`.

Changes reach the app the next time it's opened, or within 10 minutes. **Never change the `pos` of a word people have learned:** progress remembers words by stop and position, so add new words at the end.

Only the publishable key is in `js/config.js`. Never put a secret or `service_role` key there. To turn sync off, leave `url` empty.

## Putting it online

It's a static site, so any static host works:

- **GitHub Pages:** push the repository to GitHub, then open **Settings → Pages → Deploy from a branch → main → / (root)**.
- **Netlify:** import the repository and leave the build command empty.
