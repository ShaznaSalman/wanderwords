/* DOMAIN layer — the game around the lessons: levels in each stop, hearts, daily quests,
   streak freezes and stories. All of it lives in S, so it is saved, backed up and synced with the rest. */

/* ---------- levels: every stop has 4. Level 1 lands the stop (the stamp), 4 is "legendary" (a gold stamp) ---------- */
const LEVELS = [
  { n: 1, name: 'Learn', desc: 'Meet the words and phrases' },
  { n: 2, name: 'Practise', desc: 'Use them in sentences' },
  { n: 3, name: 'Master', desc: 'Type and listen, no help' },
  { n: 4, name: 'Legendary', desc: 'Everything at once. Only 3 mistakes allowed' }
];
const levelOf = (lang, unit) => Math.max(L(lang).lv?.[unit] || 0, L(lang).done[unit] ? 1 : 0);
function setLevel(lang, unit, n) {
  const P = L(lang); P.lv ||= {};
  if ((P.lv[unit] || 0) < n) P.lv[unit] = n;
  if (n >= 1 && !P.done[unit]) P.done[unit] = today();
}
const crowns = lang => UNITS.reduce((n, u) => n + levelOf(lang, u.id), 0);
const legends = st => Object.values(st.langs || {}).reduce((n, l) => n + Object.values(l.lv || {}).filter(v => v >= 4).length, 0);

/* ---------- hearts: 5, one lost per mistake in a lesson; one comes back every 30 minutes, or by practising ---------- */
const HEARTS = 5, HEART_MS = 30 * 60 * 1000;
const heartsOn = () => S.settings.hearts !== false;
function hearts() {
  const h = (S.hearts ||= { n: HEARTS, at: 0 });
  if (h.n < HEARTS && h.at) {
    const back = Math.floor((Date.now() - h.at) / HEART_MS);
    if (back > 0) { h.n = Math.min(HEARTS, h.n + back); h.at = h.n < HEARTS ? h.at + back * HEART_MS : 0 }
  }
  return h.n;
}
function loseHeart() {
  if (!heartsOn()) return HEARTS;
  const n = hearts(), h = S.hearts;
  if (n > 0) { h.n = n - 1; if (!h.at) h.at = Date.now() }
  return h.n;
}
function gainHeart(k = 1) { const n = hearts(); S.hearts.n = Math.min(HEARTS, n + k); if (S.hearts.n >= HEARTS) S.hearts.at = 0 }
const nextHeartIn = () => { hearts(); const h = S.hearts; return h.n >= HEARTS || !h.at ? 0 : Math.max(0, h.at + HEART_MS - Date.now()) };

/* ---------- streak freezes: keep the streak through a missed day. You can hold 2 ---------- */
const FREEZE_MAX = 2;
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 864e5);
// days missed since the last practice day, not counting today
const missedDays = () => S.last ? Math.max(0, daysBetween(S.last, today()) - 1) : 0;
// is the streak still alive, counting freezes that would cover the gap?
const streakAlive = () => !!S.last && (missedDays() === 0 || missedDays() <= (S.freezes || 0));
// called before a new practice day is counted: use freezes to cover missed days
function useFreezes() {
  const miss = missedDays();
  if (!miss || miss > (S.freezes || 0)) return 0;
  S.freezes -= miss; S.frozen = [...(S.frozen || []), ...Array.from({ length: miss }, (_, i) => new Date(Date.parse(S.last + 'T12:00') + (i + 1) * 864e5).toLocaleDateString('en-CA'))].slice(-30);
  S.last = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');   // as if yesterday was practised
  return miss;
}
function giveFreeze() { if ((S.freezes || 0) >= FREEZE_MAX) return false; S.freezes = (S.freezes || 0) + 1; return true }

/* ---------- daily quests: three a day, a treasure chest for finishing them all ---------- */
const QUESTS = [
  { id: 'miles', goal: d => d, text: n => `Earn ${n} miles`, of: 'miles' },
  { id: 'lessons', goal: () => 2, text: n => `Finish ${n} lessons`, of: 'lessons' },
  { id: 'perfect', goal: () => 1, text: () => 'Finish a lesson with no mistakes', of: 'perfect' },
  { id: 'combo', goal: () => 10, text: n => `Get ${n} answers right in a row`, of: 'combo' },
  { id: 'story', goal: () => 1, text: () => 'Read a story', of: 'story' },
  { id: 'review', goal: () => 1, text: () => 'Do a customs check (review)', of: 'review' },
  { id: 'level', goal: () => 1, text: () => 'Finish a level 2 or higher', of: 'level' },
  { id: 'listen', goal: () => 5, text: n => `Get ${n} listening questions right`, of: 'listen' }
];
// the same three for everyone on a given day, picked from the date; the first is always about miles
function questsToday() {
  const d = today(), q = S.quests;
  if (q?.date === d) return q;
  const seed = [...d].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7), rest = QUESTS.slice(1), a = seed % rest.length, b = (a + 1 + (seed >> 4) % (rest.length - 1)) % rest.length;
  S.quests = { date: d, list: [QUESTS[0], rest[a], rest[b]].map(x => ({ id: x.id, goal: x.goal(Math.max(20, Math.min(60, S.goal || 30))), have: 0 })), chest: '' };
  return S.quests;
}
const questText = q => QUESTS.find(x => x.id === q.id).text(q.goal);
// something happened: count it towards today's quests. 'combo' keeps the best run, the rest add up
function questTick(kind, n = 1) {
  const q = questsToday(); let done = false;
  for (const x of q.list) {
    if (QUESTS.find(y => y.id === x.id).of !== kind || x.have >= x.goal) continue;
    x.have = kind === 'combo' ? Math.max(x.have, n) : Math.min(x.goal, x.have + n);
    if (x.have >= x.goal) { x.have = x.goal; done = true; Bus.emit('quest', x) }
  }
  return done;
}
const questsDone = () => questsToday().list.every(x => x.have >= x.goal);
// open the chest once all three are done: a streak freeze if there is room, otherwise bonus miles and a heart refill
function openChest() {
  const q = questsToday(); if (q.chest || !questsDone()) return null;
  const prize = giveFreeze() ? { freeze: 1, miles: 10 } : { miles: 30, hearts: true };
  if (prize.hearts) gainHeart(HEARTS);
  q.chest = prize.freeze ? 'freeze' : 'miles'; S.chests = (S.chests || 0) + 1;
  return prize;
}

/* ---------- stories ---------- */
const storyDone = (lang, unit) => !!L(lang).st?.[unit];
function finishStory(lang, unit) { const P = L(lang); P.st ||= {}; if (!P.st[unit]) P.st[unit] = today(); questTick('story') }
const storyCount = st => Object.values(st.langs || {}).reduce((n, l) => n + Object.keys(l.st || {}).length, 0);
