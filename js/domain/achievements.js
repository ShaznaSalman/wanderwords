/* DOMAIN layer — badges. Most are worked out from progress; a badge, once earned, is kept with its date in S.badges
   (synced, so it stays even if, say, a streak later breaks). Earning one announces Bus 'badge'. */
const stampCount = st => Object.values(st.langs || {}).reduce((n, l) => n + Object.keys(l.done || {}).length, 0);
const wordCount = st => Object.values(st.langs || {}).reduce((n, l) => n + Object.keys(l.words || {}).length, 0);
const started = st => LANGS.filter(l => Object.keys(st.langs?.[l.id]?.done || {}).length);
const BADGES = [
  { id: 'first',     icon: '🛬', name: 'First landing',     desc: 'Land your first stop',                          goal: 1,    of: st => stampCount(st) },
  { id: 'route',     icon: '🗺️', name: 'End of the line',   desc: 'Land the first 12 stops of one route',                   goal: 1,    of: st => started(st).some(l => UNITS.filter(u => !u.adv).every(u => st.langs[l.id].done[u.id])) ? 1 : 0 },
  { id: 'seasoned',  icon: '🧭', name: 'Seasoned traveller', desc: 'Land every advanced stop in one language',      goal: 1,    of: st => started(st).some(l => UNITS.filter(u => u.adv).every(u => st.langs[l.id].done[u.id])) ? 1 : 0 },
  { id: 'stamps25',  icon: '📕', name: 'Full visa page',     desc: 'Collect 25 stamps',                              goal: 25,   of: stampCount },
  { id: 'stamps100', icon: '📮', name: 'Stamp collector',   desc: 'Collect 100 stamps',                             goal: 100,  of: stampCount },
  { id: 'words100',  icon: '🎒', name: 'Heavy bag',          desc: 'Learn 100 words',                                goal: 100,  of: wordCount },
  { id: 'words500',  icon: '🧳', name: 'Excess baggage',     desc: 'Learn 500 words',                                goal: 500,  of: wordCount },
  { id: 'three',     icon: '🌍', name: 'Three tongues',      desc: 'Land a stop in 3 languages',                     goal: 3,    of: st => started(st).length },
  { id: 'ten',       icon: '🌐', name: 'Ten tongues',        desc: 'Land a stop in 10 languages',                    goal: 10,   of: st => started(st).length },
  { id: 'regions',   icon: '🧭', name: 'Around the world',   desc: 'Land a stop in every region',                    goal: REGIONS.length - 1, of: st => REGIONS.filter(r => r.id !== 'all' && started(st).some(l => l.regions?.includes(r.id))).length },
  { id: 'scripts',   icon: '✍️', name: 'Script collector',   desc: 'Land a stop in 3 languages with their own script', goal: 3,  of: st => started(st).filter(l => !l.latin).length },
  { id: 'india',     icon: '🪷', name: 'Incredible India',   desc: 'Land a stop in 2 languages of India',            goal: 2,    of: st => started(st).filter(l => /India/.test(l.where || '')).length },
  { id: 'island',    icon: '🏝️', name: 'Island hopper',      desc: 'Land a stop in both Sinhala and Tamil',          goal: 2,    of: st => started(st).filter(l => l.id === 'si' || l.id === 'ta').length },
  { id: 'talker',    icon: '💬', name: 'Chatterbox',         desc: 'Land 5 stops that end with a conversation',      goal: 5,    of: st => started(st).reduce((n, l) => n + Object.keys(st.langs[l.id].done).filter(u => DIALOGUES[u]).length, 0) },
  { id: 'streak7',   icon: '🔥', name: 'Week-long trip',     desc: 'Practise 7 days in a row',                       goal: 7,    of: st => streakNow() },
  { id: 'streak30',  icon: '🌋', name: 'Month abroad',       desc: 'Practise 30 days in a row',                      goal: 30,   of: st => streakNow() },
  { id: 'miles1000', icon: '✈️', name: 'Thousand miles',     desc: 'Fly 1,000 miles',                                goal: 1000, of: st => st.xp || 0 },
  { id: 'memory',    icon: '🧠', name: 'Long memory',        desc: 'Keep a word until it only needs a review every 32 days', goal: 1, of: st => Object.values(st.langs || {}).some(l => Object.values(l.words || {}).some(w => w.box >= 6)) ? 1 : 0 },
  { id: 'legend',    icon: '👑', name: 'Legendary',          desc: 'Finish level 4 of any stop',                     goal: 1,    of: st => legends(st) },
  { id: 'legend10',  icon: '👑', name: 'Living legend',      desc: 'Make 10 stops legendary',                        goal: 10,   of: st => legends(st) },
  { id: 'stories',   icon: '📖', name: 'Storyteller',        desc: 'Read 5 stories',                                 goal: 5,    of: storyCount },
  { id: 'chests',    icon: '🧰', name: 'Treasure hunter',    desc: 'Open 7 quest chests',                            goal: 7,    of: st => st.chests || 0 },
  { id: 'tough',     icon: '🎯', name: 'Tough cookie',       desc: 'Finish a hard-words review',                     goal: 1,    of: st => 0 }
];
function badgeList(st = S) {
  const got = st.badges || {};
  return BADGES.map(b => { const value = Math.min(b.goal, b.of(st)); return { ...b, value, earned: got[b.id] || (value >= b.goal ? today() : '') } });
}
function earn(id, quiet = false) {
  const b = BADGES.find(x => x.id === id); if (!b || (S.badges ||= {})[id]) return false;
  S.badges[id] = today(); if (!quiet) Bus.emit('badge', b); return true;
}
// after every change, award whatever has just been reached (several at once, e.g. after a sync, become one message)
Bus.on('saved', () => {
  const fresh = badgeList().filter(b => !(S.badges || {})[b.id] && b.value >= b.goal);
  if (!fresh.length) return;
  fresh.forEach(b => earn(b.id, fresh.length > 2));
  if (fresh.length > 2) Bus.emit('notice', `🏅 ${fresh.length} new badges: see your passport`);
  save();
});
