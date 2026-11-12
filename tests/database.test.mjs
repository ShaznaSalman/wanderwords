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

