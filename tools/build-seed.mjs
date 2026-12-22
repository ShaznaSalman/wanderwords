// Writes the built-in course (js/content/) into the seed part of the database migration.
// Run it after changing the built-in course:   node tools/build-seed.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const MIGRATION = ROOT + 'supabase/migrations/20261216000000_wanderwords_db.sql';

export function loadCourse() {
  const ctx = vm.createContext({ console, window: {} });
  const files = ['data.js', 'langs-more.js', 'stops-more.js', 'advanced.js', 'extras.js'].map(f => readFileSync(ROOT + 'js/content/' + f, 'utf8'));
  vm.runInContext(files.join('\n;\n') + '\n;globalThis.__C = { LANGS, UNITS, LEX, NOTES, SCRIPTS, RANKS, REGIONS, DIALOGUES };', ctx);
  return ctx.__C;
}

const q = v => v == null ? 'null' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const arr = a => `array[${a.map(q).join(', ')}]::text[]`;
const insert = (table, cols, rows, conflict) => rows.length
  ? `insert into public.${table} (${cols.join(', ')}) values\n  ${rows.map(r => '(' + r.join(', ') + ')').join(',\n  ')}\non conflict ${conflict} do nothing;\n`
  : '';

export function seedSql(C) {
  const out = [];
  out.push(insert('ww_regions', ['id', 'name', 'sort'], C.REGIONS.filter(r => r.id !== 'all').map((r, i) => [q(r.id), q(r.name), i + 1]), '(id)'));
  out.push(insert('ww_languages', ['id', 'name', 'native', 'city', 'airport', 'flight', 'gate', 'tts', 'ink', 'font', 'rtl', 'nospace', 'latin', 'accents', 'regions', 'where_spoken', 'sort'],
    C.LANGS.map((l, i) => [q(l.id), q(l.name), q(l.native), q(l.city), q(l.code), q(l.flight), q(l.gate), q(l.tts), q(l.ink), q(l.font || ''), !!l.rtl, !!l.nospace, !!l.latin, q(l.accents || ''), arr(l.regions || []), q(l.where || ''), i + 1]), '(id)'));
  out.push(insert('ww_stops', ['id', 'icon', 'title', 'sort'], C.UNITS.map(u => [u.id, q(u.icon), q(u.title), u.id]), '(id)'));
  const entries = C.UNITS.flatMap(u => [...u.items.map((r, i) => [u.id, 'word', i, r[0]]), ...u.sents.map((r, i) => [u.id, 'sentence', i, r[0]])]);
  out.push(insert('ww_stop_entries', ['stop_id', 'kind', 'pos', 'en'], entries.map(([s, k, p, en]) => [s, q(k), p, q(en)]), '(stop_id, kind, pos)'));
  const known = new Set(entries.map(e => e[3]));
  const cell = (l, en) => {
    if (C.LEX[l.id]?.[en]) return C.LEX[l.id][en];
    if (l.col) for (const u of C.UNITS) for (const r of [...u.items, ...u.sents]) if (r[0] === en) return r[l.col];
    return '';
  };
  const tr = [];
  for (const l of C.LANGS) for (const en of known) {
    const v = cell(l, en); if (!v) throw Error(`${l.id} has no "${en}"`);
    const [text, roman = ''] = v.split('|'); tr.push([q(l.id), q(en), q(text), q(roman)]);
  }
  // translations are many: one statement per language keeps each one readable in the SQL Editor
  for (const l of C.LANGS) out.push(insert('ww_translations', ['lang_id', 'en', 'text', 'roman'], tr.filter(r => r[0] === q(l.id)), '(lang_id, en)'));
  out.push(insert('ww_dialogue_lines', ['stop_id', 'pos', 'speaker', 'en'],
    Object.entries(C.DIALOGUES).flatMap(([s, lines]) => lines.map(([who, en], i) => { if (!known.has(en)) throw Error('dialogue line not in the course: ' + en); return [+s, i, q(who), q(en)] })), '(stop_id, pos)'));
  const notes = Object.entries(C.NOTES).map(([k, note]) => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1), note] });
  for (const n of notes) if (!known.has(n[1])) throw Error('note for a word not in the course: ' + n.join(' / '));
  out.push(insert('ww_notes', ['lang_id', 'en', 'note'], notes.map(n => n.map(q)), '(lang_id, en)'));
  out.push(insert('ww_script_tables', ['lang_id', 'pos', 'title', 'rows'],
    Object.entries(C.SCRIPTS).flatMap(([lang, groups]) => groups.map((g, i) => [q(lang), i, q(g.title), arr(g.rows)])), '(lang_id, pos)'));
  out.push(insert('ww_ranks', ['miles', 'name'], C.RANKS.map(([m, n]) => [m, q(n)]), '(miles)'));
  return out.join('\n');
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const C = loadCourse(), sql = seedSql(C);
  const m = readFileSync(MIGRATION, 'utf8'), a = m.indexOf('-- >>> seed\n'), b = m.indexOf('-- <<< seed');
  if (a < 0 || b < 0) throw Error('seed markers not found');
  writeFileSync(MIGRATION, m.slice(0, a + 12) + sql + m.slice(b));
  console.log(`seed written: ${C.LANGS.length} languages, ${C.UNITS.length} stops, ${(sql.match(/\n  \(/g) || []).length + C.LANGS.length} rows`);
}
