/* DOMAIN layer — reading the course: languages, stops, words, sentences and conversations.
   Works the same whether the course came from the database or from the built-in copy. */
const LANG = id => LANGS.find(l => l.id === id);
const COL = id => LANG(id).col;
const NONLATIN = id => !LANG(id).latin; // answers can be typed in the script or in Latin letters
// the text of one row in one language: looked up by the English in LEX, or (for the first languages' first eight stops) a column of the row
const cellOf = (row, lang) => LEX[lang]?.[row[0]] ?? (LANG(lang).col ? row[COL(lang)] : undefined) ?? '';

/* ---------- content lookups ---------- */
// one word or phrase in one language: {id, unit, en, text, roman}
function entry(row, lang, unit, i) {
  const [text, roman = ''] = cellOf(row, lang).split('|');
  return { id: row.id ?? unit * 100 + i, unit, en: row[0], text, roman, phrase: /\s/.test(text) && text.split(/\s/).length > 1 };
}
const unitWords = (lang, u) => UNITS.find(x => x.id === u).items.map((r, i) => entry(r, lang, u, i));
const allWords = lang => UNITS.flatMap(u => unitWords(lang, u.id));
const wordById = (lang, id) => allWords(lang).find(w => w.id === id);
function unitSents(lang, u) {
  return (UNITS.find(x => x.id === u).sents || []).map((r, i) => {
    const [tiles, roman = ''] = cellOf(r, lang).split('|');
    return { id: 'S' + u + '.' + i, en: r[0], tiles: tiles.split('/'), roman, text: tiles.split('/').join(LANG(lang).nospace ? '' : ' ') };
  });
}
const note = (lang, w) => NOTES[lang + ':' + w.en] || '';
// any word, phrase or sentence of the course by its English, e.g. for the conversations
function lineOf(lang, en) {
  for (const u of UNITS) {
    const i = u.items.findIndex(r => r[0] === en); if (i >= 0) return entry(u.items[i], lang, u.id, i);
    const s = unitSents(lang, u.id).find(x => x.en === en); if (s) return { en, text: s.text, roman: s.roman };
  }
  return null;
}
const dialogueOf = (lang, unit) => (DIALOGUES[unit] || []).map(([who, en]) => ({ who, ...lineOf(lang, en) })).filter(x => x.text);
