// The Wanderwords database, tested in a real (in-memory) Postgres with the same migration you run in Supabase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { loadCourse } from '../tools/build-seed.mjs';

const root = new URL('../', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8');
const OLD = read('supabase/migrations/20261215000000_wanderwords_progress.sql');
const NEW = read('supabase/migrations/20261216000000_wanderwords_db.sql');
const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222', OLDU = '33333333-3333-4333-8333-333333333333';

const db = new PGlite();
await db.exec(read('tests/supabase-stub.sql'));
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@x.com'), ('${B}', 'b@x.com'), ('${OLDU}', 'old@x.com')`);
// someone who synced with the older one-row table before this migration
await db.exec(OLD);
await db.query(`insert into public.wanderwords_progress (user_id, data) values ($1, $2)`, [OLDU, { xp: 40, xpBy: { dOld: 40 }, langs: { ta: { done: { 1: '2026-12-10' }, words: { 100: { box: 2, due: '2026-12-20', right: 2, wrong: 0 } }, stars: [101] } }, updated: 5 }]);
await db.exec(NEW);
await db.exec(NEW);   // running it twice must be harmless

async function as(user, sql, params = []) {
  await db.exec(user ? `set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`
                     : `set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try { return (await db.query(sql, params)).rows } finally { await db.exec('reset role;') }
}
const push = (u, p) => as(u, `select public.ww_push($1::jsonb)`, [JSON.stringify(p)]);
const pull = async u => (await as(u, `select public.ww_pull() as p`))[0].p;
const count = async (t, where = 'true') => (await db.query(`select count(*)::int as n from public.${t} where ${where}`)).rows[0].n;

test('the seed holds the whole built-in course', async () => {
  const C = loadCourse(), entries = C.UNITS.reduce((n, u) => n + u.items.length + u.sents.length, 0);
  assert.equal(await count('ww_languages'), C.LANGS.length);
  assert.equal(await count('ww_stops'), C.UNITS.length);
  assert.equal(await count('ww_stop_entries'), entries);
  assert.equal(await count('ww_translations'), C.LANGS.length * entries, 'every language has every word and sentence');
  assert.equal(await count('ww_dialogue_lines'), Object.values(C.DIALOGUES).flat().length);
  assert.equal(await count('ww_notes'), Object.keys(C.NOTES).length);
  assert.equal(await count('ww_script_tables'), Object.values(C.SCRIPTS).flat().length);
  assert.equal(await count('ww_ranks'), C.RANKS.length);
  const [ta] = (await db.query(`select text, roman from public.ww_translations where lang_id = 'ta' and en = 'Hello'`)).rows;
  assert.deepEqual(ta, { text: 'வணக்கம்', roman: 'vanakkam' });
  const [fr] = (await db.query(`select text, roman from public.ww_translations where lang_id = 'fr' and en = 'I like music.'`)).rows;
  assert.deepEqual(fr, { text: "J'aime/la/musique.", roman: '' }, 'apostrophes survive, sentence tiles keep their /');
});

test('visitors can read the course but nobody can change it through the app', async () => {
  assert.equal((await as(null, `select count(*)::int as n from public.ww_translations`))[0].n > 2000, true);
  assert.equal((await as(B, `select name from public.ww_languages where id = 'si'`))[0].name, 'Sinhala');
  for (const u of [null, A]) {
    await assert.rejects(as(u, `insert into public.ww_ranks (miles, name) values (99999, 'Hacker')`), /permission denied/);
    await assert.rejects(as(u, `update public.ww_translations set text = 'x' where lang_id = 'fr'`), /permission denied/);
    await assert.rejects(as(u, `delete from public.ww_stops`), /permission denied/);
  }
});

test('the course keeps itself consistent', async () => {
  await assert.rejects(db.query(`insert into public.ww_translations (lang_id, en, text) values ('fr', 'not a real entry', 'x')`), /foreign key/);
  await assert.rejects(db.query(`insert into public.ww_languages (id, name, native, city, airport, flight, gate, tts, ink) values ('zz', 'Z', 'Z', 'Z', 'zz', 'WW 1', 'A1', 'zz-ZZ', 'red')`), /check constraint/);
  await assert.rejects(db.query(`update public.ww_stops set icon = '<img src=x>' where id = 1`), /check constraint/);
  // renaming a word's English carries through to every language, conversation and tip
  await db.exec(`update public.ww_stop_entries set en = 'Hi there' where en = 'Hello'`);
  assert.equal(await count('ww_translations', `en = 'Hi there'`), 23);
  assert.equal(await count('ww_dialogue_lines', `en = 'Hi there'`) > 0, true);
  await db.exec(`update public.ww_stop_entries set en = 'Hello' where en = 'Hi there'`);
});

test('progress from the older table was copied over', async () => {
  const p = await pull(OLDU);
  assert.equal(p.xp, 40);
  assert.deepEqual(p.langs.ta.done, { 1: '2026-12-10' });
  assert.deepEqual(p.langs.ta.words['100'], { box: 2, due: '2026-12-20', right: 2, wrong: 0 });
  assert.deepEqual(p.langs.ta.stars, [101]);
});

test('visitors cannot read or write anyone’s progress', async () => {
  await assert.rejects(as(null, `select * from public.ww_landings`), /permission denied/);
  await assert.rejects(as(null, `select public.ww_pull()`), /permission denied/);
  await assert.rejects(push(null, { xp: 1 }), /permission denied/);
  await assert.rejects(as(A, `select public.ww_num('1')`), /permission denied/, 'helpers are internal');
});

test('push then pull gives back the same progress', async () => {
  assert.equal(await pull(A), null, 'nothing stored yet');
  const mine = {
    xp: 75, xpBy: { laptop: 75 }, streak: 3, last: '2026-12-14', day: { date: '2026-12-14', xp: 20 }, goal: 50, cur: 'ta',
    settings: { rate: 0.8, roman: true, sfx: false, voices: {} }, badges: { first: '2026-12-12' }, updated: 1000,
    langs: { ta: { done: { 1: '2026-12-12', 2: '2026-12-13' }, words: { 100: { box: 3, due: '2026-12-18', right: 3, wrong: 1 }, 101: { box: 1, due: '2026-12-15', right: 0, wrong: 1 } }, stars: [100], sounds: 7, lv: { 1: 4, 2: 2 }, st: { 1: '2026-12-13' } },
             fr: { done: { 1: '2026-12-14' }, words: {}, stars: [], sounds: 0, lv: {}, st: {} } }
  };
  const game = { freezes: 1, chests: 2, hearts: { n: 3, at: 1765000000000 }, quests: { date: '2026-12-14', list: [{ id: 'miles', goal: 50, have: 20 }], chest: '' }, frozen: ['2026-12-10'] };
  await push(A, { ...mine, ...game });
  assert.deepEqual(await pull(A), { ...mine, game });
});

test('two devices merge without losing anything', async () => {
  // the phone was used earlier and differently
  await push(A, { badges: { first: '2026-12-01', three: '2026-12-13', '<x>': '2026-01-01', bad: 'soon' }, xp: 30, xpBy: { phone: 30 }, streak: 2, last: '2026-12-13', day: { date: '2026-12-13', xp: 30 }, goal: 10, cur: 'fr', settings: { rate: 1.1 }, updated: 900,
    langs: { ta: { done: { 1: '2026-12-01', 3: '2026-12-13' }, words: { 100: { box: 1, due: '2026-12-14', right: 1, wrong: 0 }, 102: { box: 1, due: '2026-12-14', right: 1, wrong: 0 } }, stars: [101, 102], sounds: 9 },
             si: { done: { 1: '2026-12-13' }, words: { 100: { box: 1, due: '2026-12-14', right: 1, wrong: 0 } } } } });
  const p = await pull(A);
  assert.equal(p.xp, 105, 'miles from both devices add up');
  assert.deepEqual(p.xpBy, { laptop: 75, phone: 30 });
  assert.equal(p.streak, 3, 'the latest day keeps its streak'); assert.equal(p.last, '2026-12-14');
  assert.equal(p.goal, 50, 'settings: the newer copy (laptop, updated 1000) wins'); assert.equal(p.settings.rate, 0.8); assert.equal(p.cur, 'ta');
  assert.deepEqual(p.langs.ta.done, { 1: '2026-12-01', 2: '2026-12-13', 3: '2026-12-13' }, 'every stamp, with its first date');
  assert.equal(p.langs.ta.words['100'].right, 3, 'the more practised copy of a word wins');
  assert.ok(p.langs.ta.words['102'], 'a word only the phone knew is kept');
  assert.deepEqual(p.langs.ta.stars, [100], 'stars: the newer copy wins');
  assert.equal(p.langs.ta.sounds, 9);
  assert.deepEqual(p.badges, { first: '2026-12-01', three: '2026-12-13' }, 'badges from both devices, first date kept, junk dropped');
  assert.ok(p.langs.si, 'a language only the phone had is kept');
  // a newer device can un-star
  await push(A, { updated: 2000, langs: { ta: { stars: [] } } });
  assert.deepEqual((await pull(A)).langs.ta.stars, []);
});

test('nobody can see or change someone else’s progress', async () => {
  assert.equal(await pull(B), null);
  await push(B, { xp: 5, xpBy: { b: 5 }, langs: { ko: { done: { 1: '2026-12-14' } } } });
  assert.deepEqual(Object.keys((await pull(B)).langs), ['ko']);
  assert.equal((await as(B, `select * from public.ww_landings where user_id = '${A}'`)).length, 0);
  assert.equal((await as(B, `select * from public.ww_device_miles`)).length, 1, 'only their own row');
  await assert.rejects(as(B, `insert into public.ww_landings (user_id, lang_id, stop_id, landed_on) values ('${A}', 'fr', 9, '2026-01-01')`), /permission denied/);
  await assert.rejects(as(B, `update public.ww_device_miles set miles = 0`), /permission denied/);
  await assert.rejects(as(B, `delete from public.ww_word_memory`), /permission denied/);
  assert.equal((await pull(A)).xp, 105, 'A is untouched');
});

test('strange or hostile input is cleaned up or refused', async () => {
  const C = '44444444-4444-4444-8444-444444444444';
  await db.exec(`insert into auth.users (id, email) values ('${C}', 'c@x.com')`);
  await push(C, { xp: 'lots', xpBy: { 'bad device!': 5, ok: -3, good: 4 }, goal: 99999, cur: '<script>', streak: 7, last: 'yesterday', day: { date: '2026-02-31', xp: 5 },
    settings: 'nope', updated: 'soon',
    langs: { zz: { done: { 1: '2026-12-14' } }, fr: { done: { 1: '2026-12-14', 77: '2026-12-14', 2: 'today' }, words: { 5: { box: 1 }, 100: { box: 99, right: -1, due: 'x' }, 101: 'str' }, stars: [100, 'x', 5, 100] } } });
  const p = await pull(C);
  assert.deepEqual(p.xpBy, { good: 4 });
  assert.equal(p.goal, 1000); assert.equal(p.cur, ''); assert.equal(p.streak, 0); assert.equal(p.last, ''); assert.deepEqual(p.day, { date: '', xp: 0 });
  assert.deepEqual(p.settings, {});
  assert.deepEqual(Object.keys(p.langs), ['fr'], 'an unknown language is skipped');
  assert.deepEqual(p.langs.fr.done, { 1: '2026-12-14' }, 'unknown stop and bad date skipped');
  assert.deepEqual(p.langs.fr.words, { 100: { box: 6, due: '', right: 0, wrong: 0 } });
  assert.deepEqual(p.langs.fr.stars, [100]);
  await assert.rejects(push(C, [1, 2]), /must be an object/);
  await assert.rejects(push(C, { langs: { fr: { words: Object.fromEntries(Array.from({ length: 60000 }, (_, i) => [i, { box: 1, note: 'x'.repeat(40) }])) } } }), /too large/);
});

test('deleting my cloud copy removes only my rows', async () => {
  await as(A, `select public.ww_delete_my_progress()`);
  assert.equal(await pull(A), null);
  for (const t of ['ww_learners', 'ww_device_miles', 'ww_landings', 'ww_word_memory', 'ww_lang_progress', 'ww_starred']) assert.equal(await count(t, `user_id = '${A}'`), 0, t);
  assert.ok(await pull(B), 'B keeps theirs');
  await as(OLDU, `select public.ww_delete_my_progress()`);
  assert.equal(await count('wanderwords_progress', `user_id = '${OLDU}'`), 0, 'the old copy goes too');
});

test('running the migration again keeps edits made in the dashboard', async () => {
  await db.exec(`update public.ww_translations set text = 'Coucou' where lang_id = 'fr' and en = 'Hello'`);
  await db.exec(NEW);
  assert.equal((await db.query(`select text from public.ww_translations where lang_id = 'fr' and en = 'Hello'`)).rows[0].text, 'Coucou');
});

test('levels keep the highest and stories the first date, across devices', async () => {
  const D = '55555555-5555-4555-8555-555555555555';
  await db.exec(`insert into auth.users (id, email) values ('${D}', 'd@x.com')`);
  await push(D, { updated: 10, langs: { si: { done: { 1: '2026-12-10' }, lv: { 1: 3, 2: 1 }, st: { 1: '2026-12-12' } } } });
  await push(D, { updated: 5, langs: { si: { done: { 1: '2026-12-11' }, lv: { 1: 2, 2: 4, 3: 9, x: 2 }, st: { 1: '2026-12-11', 2: 'soon' } } } });
  const p = await pull(D);
  assert.deepEqual(p.langs.si.lv, { 1: 3, 2: 4 }, 'highest level wins; nonsense is dropped');
  assert.deepEqual(p.langs.si.st, { 1: '2026-12-11' }, 'first reading date wins');
});
