/* SERVICES layer — the course content from the database (the ww_* tables), with the built-in course as the fallback.
   On start the last copy from the database (cached in this browser) is used straight away; a fresh copy is then
   fetched in the background, and the screens redraw if it changed. If the database can't be reached, or a language
   is incomplete there, the built-in course is used, so the app always works. */
const ContentRepo = (() => {
  const CACHE = 'wanderwordsContent', FRESH = 10 * 60 * 1000;
  const live = { LANGS, UNITS, LEX, NOTES, SCRIPTS, RANKS, REGIONS, DIALOGUES };    // the objects the app reads
  const base = JSON.parse(JSON.stringify(live));                                    // the built-in course
  let source = 'built-in', loadedAt = 0, pending = null;

  const reset = (obj, src) => { if (Array.isArray(obj)) { obj.length = 0; obj.push(...src) } else { for (const k of Object.keys(obj)) delete obj[k]; Object.assign(obj, src) } };
  const baseText = (lang, en) => {
    if (base.LEX[lang]?.[en]) return base.LEX[lang][en];
    const l = base.LANGS.find(x => x.id === lang); if (!l?.col) return '';
    for (const u of base.UNITS) for (const r of [...u.items, ...u.sents]) if (r[0] === en) return r[l.col] || '';
    return '';
  };
  // defence in depth: the database checks these too, and the screens escape text, but some fields go into attributes
  const ok = {
    lang: l => /^[a-z]{2,3}$/.test(l.id) && /^[A-Z]{3}$/.test(l.airport) && /^[A-Z]{2} \d{1,4}$/.test(l.flight) && /^[A-Z]\d{1,2}$/.test(l.gate)
      && /^#[0-9a-f]{6}$/i.test(l.ink) && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(l.tts) && /^[a-z0-9 ]{0,40}$/i.test(l.font || '') && !/[<>&"' ]/.test(l.accents || ''),
    stop: s => Number.isInteger(s.id) && !/[<>&"']/.test(s.icon || '')
  };

  // database rows → the same shapes as the built-in course (null if unusable)
  function build(raw) {
    const units = raw.stops.filter(s => s.active && ok.stop(s)).map(s => {
      const rows = kind => raw.entries.filter(e => e.stop_id === s.id && e.kind === kind).sort((a, b) => a.pos - b.pos)
        .map(e => kind === 'word' ? Object.assign([e.en], { id: s.id * 100 + e.pos }) : [e.en]);
      return { id: s.id, icon: s.icon, title: s.title, items: rows('word'), sents: rows('sentence') };
    }).filter(u => u.items.length);
    const ens = units.flatMap(u => [...u.items, ...u.sents].map(r => r[0]));
    const tr = {};
    for (const t of raw.translations) (tr[t.lang_id] ||= {})[t.en] = t.roman ? t.text + '|' + t.roman : t.text;
    const langs = [], lex = {};
    for (const l of raw.languages.filter(x => x.active)) {
      if (!ok.lang(l)) { console.warn('Wanderwords: skipping a language with odd settings:', l.id); continue }
      const d = {}; let missing = 0;
      for (const en of ens) { const v = tr[l.id]?.[en] || baseText(l.id, en); if (v) d[en] = v; else missing++ }
      if (missing) { console.warn(`Wanderwords: ${l.name} is missing ${missing} words or sentences, so it is hidden`); continue }
      lex[l.id] = d;
      langs.push({ id: l.id, name: l.name, native: l.native, city: l.city, code: l.airport, flight: l.flight, gate: l.gate, tts: l.tts, ink: l.ink, col: 0,
        regions: l.regions || [], where: l.where_spoken || '', latin: !!l.latin, font: l.font || undefined, nospace: !!l.nospace, rtl: !!l.rtl, accents: l.accents || '' });
    }
    if (!langs.length || !units.length) return null;
    const notes = {}; for (const n of raw.notes) notes[n.lang_id + ':' + n.en] = n.note;
    const scripts = {}; for (const s of [...raw.scripts].sort((a, b) => a.pos - b.pos)) (scripts[s.lang_id] ||= []).push({ title: s.title, rows: s.rows });
    const dialogues = {}; for (const d of [...raw.dialogues].sort((a, b) => a.pos - b.pos)) (dialogues[d.stop_id] ||= []).push([d.speaker, d.en]);
    const ranks = raw.ranks.length ? raw.ranks.map(r => [r.miles, r.name]).sort((a, b) => a[0] - b[0]) : base.RANKS;
    const regions = [base.REGIONS[0], ...raw.regions.map(r => ({ id: r.id, name: r.name }))];
    return { LANGS: langs, UNITS: units, LEX: lex, NOTES: notes, SCRIPTS: scripts, RANKS: ranks, REGIONS: regions, DIALOGUES: dialogues };
  }
  function apply(raw) { const c = build(raw); if (!c) return false; for (const k in live) reset(live[k], c[k]); return true }

  // never swap the course in the middle of a lesson: wait for the next screen (this runs before the router's own listener)
  addEventListener('hashchange', () => { if (pending) { const p = pending; pending = null; apply(p) } });

  async function refresh() {
    try {
      const [languages, regions, stops, entries, translations, dialogues, notes, scripts, ranks] = await Promise.all([
        Api.all('ww_languages', ['sort', 'id']), Api.all('ww_regions', ['sort', 'id']), Api.all('ww_stops', ['sort', 'id']),
        Api.all('ww_stop_entries', ['stop_id', 'kind', 'pos']), Api.all('ww_translations', ['lang_id', 'en']), Api.all('ww_dialogue_lines', ['stop_id', 'pos']),
        Api.all('ww_notes', ['lang_id', 'en']), Api.all('ww_script_tables', ['lang_id', 'pos']), Api.all('ww_ranks', ['miles'])]);
      const raw = { languages, regions, stops, entries, translations, dialogues, notes, scripts, ranks };
      loadedAt = Date.now();
      if (!build(raw)) return;                                    // empty or broken: keep what we have
      const same = JSON.stringify(raw) === JSON.stringify(LocalStore.read(CACHE, null)?.raw);
      LocalStore.write(CACHE, { at: loadedAt, raw }); source = 'database';
      if (same) return;
      if (['fly', 'review'].includes(document.body.dataset.view)) pending = raw;
      else { apply(raw); Bus.emit('content-changed') }
    } catch (e) { console.warn('Wanderwords: the course database is not reachable, using the copy in the app', e) }
  }

  return {
    get source() { return source },
    boot() {
      const cached = LocalStore.read(CACHE, null);
      if (cached?.raw && apply(cached.raw)) { source = 'cache'; loadedAt = cached.at || 0 }
      if (!Api.ready) return;
      refresh();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt > FRESH) refresh() });
    },
    refresh
  };
})();
