/* DOMAIN layer — a learner's progress: miles, streak, stamps, words in memory, and how two devices' copies merge. */
/* ---------- saved state ---------- */
const KEY = 'wanderwords';
const DEF = () => ({ xp: 0, streak: 0, last: '', day: { date: '', xp: 0 }, goal: 30, cur: '', langs: {}, badges: {},
  settings: { rate: 0.9, roman: true, sfx: true, voices: {} } });
let S = DEF();
// miles are counted per device, so two devices that both earned miles add up when they sync (the local store sets the id)
let DEVICE = 'local';
// every change goes through save(): the local store writes it, the header redraws, cloud sync queues
function save() { S.updated = Date.now(); Bus.emit('saved') }
const L = lang => (S.langs[lang] ||= { done: {}, words: {}, stars: [], sounds: 0 });

function addXp(n) {
  const d = today();
  if (S.day.date !== d) S.day = { date: d, xp: 0 };
  S.day.xp += n; S.xpBy ||= {}; S.xpBy[DEVICE] = (S.xpBy[DEVICE] || 0) + n; S.xp = Object.values(S.xpBy).reduce((a, b) => a + b, 0);
  if (S.last !== d) {
    // a streak freeze covers the days you missed (domain/game.js), so the streak carries on
    if (typeof useFreezes === 'function' && useFreezes()) Bus.emit('frozen');
    const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA'); S.streak = S.last === y ? S.streak + 1 : 1; S.last = d;
  }
  if (typeof questTick === 'function') questTick('miles', n);
  save();
}
// a streak is alive if you practised today or yesterday, or if your freezes cover the days in between
const streakNow = () => { const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA'); return S.last === today() || S.last === y || (typeof streakAlive === 'function' && streakAlive()) ? S.streak : 0 };
const rank = () => { let r = RANKS[0]; for (const x of RANKS) if (S.xp >= x[0]) r = x; const nx = RANKS[RANKS.indexOf(r) + 1]; return { name: r[1], next: nx } };

/* ---------- spaced repetition (Leitner boxes: 1 day, 2, 4, 8, 16, 32) ---------- */
const GAPS = [0, 1, 2, 4, 8, 16, 32];
function mark(lang, id, ok) {
  const w = (L(lang).words[id] ||= { box: 0, due: '', right: 0, wrong: 0 });
  if (ok) { w.right++; w.box = Math.min(6, w.box + 1) } else { w.wrong++; w.box = 1 }
  w.due = new Date(Date.now() + GAPS[w.box] * 864e5).toLocaleDateString('en-CA');
}
const dueWords = lang => Object.entries(L(lang).words).filter(([, w]) => w.due && w.due <= today()).map(([id]) => +id);
const learned = lang => Object.keys(L(lang).words).length;
// the words you miss most: wrong at least once and not yet mastered, worst first
const hardWords = lang => Object.entries(L(lang).words).filter(([, w]) => w.wrong > 0 && w.box < 5)
  .sort(([, a], [, b]) => b.wrong / (b.right + b.wrong) - a.wrong / (a.right + a.wrong) || b.wrong - a.wrong).map(([id]) => +id).slice(0, 12);

/* merge two saved states, so no stop, stamp or learned word is ever lost */
function mergeState(a, b) {
  a = a || DEF(); b = b || DEF();
  const out = JSON.parse(JSON.stringify(a)), bNewer = (b.updated || 0) > (a.updated || 0), newer = bNewer ? b : a;
  out.xpBy = { ...(a.xpBy || {}) };
  for (const [d, n] of Object.entries(b.xpBy || {})) out.xpBy[d] = Math.max(out.xpBy[d] || 0, n);
  out.xp = Math.max(a.xp || 0, b.xp || 0, Object.values(out.xpBy).reduce((x, y) => x + y, 0));
  if ((b.last || '') > (a.last || '') || (b.last === a.last && (b.streak || 0) > (a.streak || 0))) { out.last = b.last; out.streak = b.streak }
  if (b.day?.date && (b.day.date > (a.day?.date || '') || (b.day.date === a.day?.date && (b.day.xp || 0) > (a.day?.xp || 0)))) out.day = { ...b.day };
  out.goal = newer.goal ?? out.goal; out.cur = newer.cur || a.cur || b.cur || '';
  out.settings = Object.assign(DEF().settings, a.settings || {}, bNewer ? b.settings || {} : {});
  out.langs = {};
  for (const id of new Set([...Object.keys(a.langs || {}), ...Object.keys(b.langs || {})])) {
    const x = a.langs?.[id] || {}, y = b.langs?.[id] || {};
    const done = { ...(y.done || {}) };
    for (const [u, d] of Object.entries(x.done || {})) if (!done[u] || d < done[u]) done[u] = d;   // keep the first landing date
    const words = { ...(y.words || {}) }, seen = w => (w.right || 0) + (w.wrong || 0);
    for (const [k, v] of Object.entries(x.words || {})) { const o = words[k]; if (!o || seen(v) > seen(o) || (seen(v) === seen(o) && (v.due || '') > (o.due || ''))) words[k] = v }
    const stars = (bNewer ? y.stars : x.stars) || x.stars || y.stars || [];
    const lv = { ...(y.lv || {}) };
    for (const [u, n] of Object.entries(x.lv || {})) lv[u] = Math.max(lv[u] || 0, n);   // keep the highest level
    const st = { ...(y.st || {}) };
    for (const [u, d] of Object.entries(x.st || {})) if (!st[u] || d < st[u]) st[u] = d;   // keep the first time a story was read
    out.langs[id] = { done, words, stars: [...stars], sounds: Math.max(x.sounds || 0, y.sounds || 0), lv, st };
  }
  out.badges = { ...(b.badges || {}) };
  for (const [k, d] of Object.entries(a.badges || {})) if (!out.badges[k] || d < out.badges[k]) out.badges[k] = d;   // keep the first date
  // hearts, today's quests and streak freezes: the newer copy wins (the cloud sends them as "game")
  const ga = { freezes: a.freezes, frozen: a.frozen, hearts: a.hearts, quests: a.quests, chests: a.chests, ...(a.game || {}) }, gb = { freezes: b.freezes, frozen: b.frozen, hearts: b.hearts, quests: b.quests, chests: b.chests, ...(b.game || {}) }, g = bNewer ? gb : ga;
  for (const k of ['freezes', 'frozen', 'hearts', 'quests', 'chests']) { const v = g[k] ?? (bNewer ? ga : gb)[k]; if (v !== undefined) out[k] = JSON.parse(JSON.stringify(v)); else delete out[k] }
  delete out.game;
  out.updated = Math.max(a.updated || 0, b.updated || 0);
  return out;
}
