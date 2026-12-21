/* UI layer — the game pieces: hand-drawn hearts, chest, streak freeze and level rings,
   the stop sheet (levels and story of one stop), the out-of-hearts screen and today's quests. */
const ICON = (() => {
  const C = CLOTH, s = (b, cls = '') => `<svg class="gi ${cls}" viewBox="0 0 100 100" aria-hidden="true">${b}</svg>`;
  const heart = (f, x = '') => s(pa('M50 86Q12 60 12 36Q12 16 31 15Q44 15 50 28Q56 15 69 15Q88 16 88 36Q88 60 50 86Z', f) +
    li('M50 77Q21 57 21 37Q21 24 32 24', '#fff1da', 3, 'stroke-dasharray="5 5" opacity=".75"') + ci(30, 34, 5, '#fff', 3.5), x);
  return {
    heart: heart(C.coral), heartEmpty: heart('#d9cfc2', 'off'),
    chest: s(pa('M14 46H86V84Q86 88 82 88H18Q14 88 14 84Z', '#a0532d') + pa('M14 46Q14 18 50 18Q86 18 86 46Z', '#c0703d') +
      li('M14 46H86M30 22V88M70 22V88', C.saffron, 6) + `<rect x="42" y="40" width="16" height="20" rx="4" fill="${C.saffron}"/>` + ci(50, 49, 3, '#5a2e18') + li('M50 50V55', '#5a2e18', 2.5)),
    chestOpen: s(pa('M14 50H86V84Q86 88 82 88H18Q14 88 14 84Z', '#a0532d') + pa('M14 50L22 14H78L86 50Z', '#5a2e18') + pa('M18 50Q50 30 82 50Z', C.saffron) +
      ci(36, 44, 7, '#ffd84a') + ci(52, 40, 8, '#ffd84a') + ci(66, 45, 6, '#ffd84a') + li('M14 50H86M30 50V88M70 50V88', C.saffron, 6) +
      li('M50 8V2M30 12L26 6M70 12L74 6', C.saffron, 3)),
    freeze: s(ci(50, 50, 40, '#cfe8f0') + `<circle cx="50" cy="50" r="40" fill="none" stroke="#7db7c9" stroke-width="4"/>` +
      [0, 60, 120].map(a => `<g transform="rotate(${a} 50 50)">${li('M50 20V80M42 26L50 34L58 26M42 74L50 66L58 74', '#2e6f8a', 5)}</g>`).join('') + ci(50, 50, 6, '#fffaf0')),
    flame: s(pa('M50 90Q20 88 22 60Q24 42 40 30Q38 46 48 50Q44 28 60 10Q62 32 74 44Q82 54 80 64Q78 88 50 90Z', C.coral) + pa('M50 88Q34 86 36 70Q38 58 48 52Q48 64 56 66Q58 58 62 54Q68 64 66 72Q64 86 50 88Z', C.saffron)),
    book: s(pa('M50 26Q34 16 12 20V80Q34 76 50 86Z', C.cream) + pa('M50 26Q66 16 88 20V80Q66 76 50 86Z', '#f3d9ad') + li('M50 26V86M12 20V80Q34 76 50 86Q66 76 88 80V20', C.ink, 3.5) +
      li('M20 34Q32 31 42 36M20 46Q32 43 42 48M58 36Q68 31 80 34M58 48Q68 43 80 46', '#b4553b', 3)),
    crown: s(pa('M14 72L18 30L36 50L50 22L64 50L82 30L86 72Z', '#f3c02e') + `<rect x="14" y="70" width="72" height="12" rx="3" fill="#e0a21c"/>` + [[18, 30], [50, 22], [82, 30]].map(a => ci(a[0], a[1], 6, C.coral)).join('') + ci(50, 56, 6, C.teal)),
    clock: s(ci(50, 54, 36, C.cream) + `<circle cx="50" cy="54" r="36" fill="none" stroke="${C.ink}" stroke-width="5"/>` + li('M50 54V32M50 54L64 62', C.coral, 5) + `<rect x="42" y="8" width="16" height="10" rx="3" fill="${C.ink}"/>`)
  };
})();

/* a stop's level ring: 4 arcs around the stop, filled as the levels are reached; all four in gold = legendary */
function levelRing(n) {
  const R = 46, arc = i => { const a0 = (-90 + i * 90 + 7) * Math.PI / 180, a1 = (-90 + (i + 1) * 90 - 7) * Math.PI / 180;
    return `M${50 + R * Math.cos(a0)} ${50 + R * Math.sin(a0)}A${R} ${R} 0 0 1 ${50 + R * Math.cos(a1)} ${50 + R * Math.sin(a1)}` };
  return `<svg class="lring ${n >= 4 ? 'gold' : ''}" viewBox="0 0 100 100" aria-hidden="true">${[0, 1, 2, 3].map(i => `<path d="${arc(i)}" class="${i < n ? 'on' : ''}"/>`).join('')}</svg>`;
}

const fmtWait = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min` };
const heartRow = () => heartsOn() ? `<span class="hearts" title="${hearts()} of ${HEARTS} hearts">${Array.from({ length: HEARTS }, (_, i) => i < hearts() ? ICON.heart : ICON.heartEmpty).join('')}</span>` : '';

/* ---------- the stop sheet: pick a level or read the story ---------- */
function stopSheet(lang, unit) {
  const u = UNITS.find(x => x.id === unit), P = L(lang), lv = levelOf(lang, unit), open = unit === 1 || P.done[unit - 1] || P.done[unit];
  const m = document.createElement('div'); m.className = 'modal';
  const row = x => {
    const got = lv >= x.n, can = open && x.n <= lv + 1, nextUp = x.n === lv + 1;
    return `<li class="lvl ${got ? 'got' : ''} ${can ? '' : 'shut'} ${nextUp ? 'up' : ''} ${x.n === 4 ? 'legend' : ''}">
      <span class="lvn">${x.n === 4 ? ICON.crown : x.n}</span><div><b>Level ${x.n} · ${x.name}</b><small>${x.desc}</small></div>
      ${can ? `<a class="btn ${nextUp ? '' : 'ghost'} sm" href="#/fly/${lang}/${unit}/${x.n}">${got ? 'Again' : x.n === 1 ? 'Start' : 'Play'}</a>` : `<span class="lock">Finish level ${x.n - 1}</span>`}</li>`;
  };
  m.innerHTML = `<div class="card dlg sheet" role="dialog" aria-modal="true" aria-labelledby="sheetT">
    <button class="x" data-close title="Close">✕</button>
    <div class="sheethead"><span class="sdot" style="--ink:${LANG(lang).ink}">${levelRing(lv)}<i>${u.icon}</i></span>
      <div><p class="kicker">Stop ${u.id}${u.adv ? ' · Seasoned traveller' : ''}</p><h2 id="sheetT">${esc(u.title)}</h2>
      <p class="small">${lv >= 4 ? 'Legendary! Every level done.' : lv ? `Level ${lv} of 4 done` : 'Each stop has 4 levels, each harder than the last.'}</p></div></div>
    <ol class="lvls">${LEVELS.map(row).join('')}</ol>
    <a class="storyrow ${lv ? '' : 'shut'}" ${lv ? `href="#/story/${lang}/${unit}"` : 'aria-disabled="true"'}>
      <span class="sface" style="--bg:${hostBg(lang)}">${hostPic(lang)}</span>${ICON.book}
      <div><b>Story: ${esc(storyTitle(lang, unit))}</b><small>${lv ? storyDone(lang, unit) ? 'Read ✓ · read it again' : 'Read and listen, then answer a few questions' : 'Opens after level 1'}</small></div></a>
    ${heartsOn() && !hearts() ? `<p class="note">${ICON.heartEmpty} You're out of hearts. <a href="#/review/${lang}">Practise</a> to win one back, or wait ${fmtWait(nextHeartIn())}.</p>` : ''}
  </div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.onclick = e => { if (e.target === m || e.target.closest('[data-close]') || e.target.closest('a[href]')) close() };
  m.onkeydown = e => { if (e.key === 'Escape') close() };
  leave.push(close);
  ($('.lvl.up a', m) || $('a.btn', m) || $('[data-close]', m)).focus();
}
const storyTitle = (lang, unit) => `${hostOf(lang).name} and you: ${UNITS.find(x => x.id === unit).title.toLowerCase()}`;

/* ---------- today's quests ---------- */
function questCard(compact = false) {
  const q = questsToday(), all = questsDone();
  return `<section class="card quests ${compact ? 'compact' : ''}" aria-label="Today's quests">
    <div class="qhead"><h2>Today's quests</h2><span class="freezes" title="Streak freezes keep your streak if you miss a day. You can hold ${FREEZE_MAX}.">${ICON.freeze}<b>${S.freezes || 0}</b><small>streak freeze${S.freezes === 1 ? '' : 's'}</small></span></div>
    <ul>${q.list.map(x => `<li class="${x.have >= x.goal ? 'ok' : ''}"><span>${esc(questText(x))}</span><span class="qbar"><i style="width:${Math.round(x.have / x.goal * 100)}%"></i></span><small>${x.have}/${x.goal}</small></li>`).join('')}</ul>
    <button class="chestbtn ${all && !q.chest ? 'ready' : ''}" id="chest" ${all && !q.chest ? '' : 'disabled'} title="${q.chest ? 'Opened today. New quests tomorrow' : all ? 'Open your chest' : 'Finish all three quests to open the chest'}">
      ${q.chest ? ICON.chestOpen : ICON.chest}<span>${q.chest ? 'Opened! New quests tomorrow' : all ? 'Open the chest!' : 'Finish all three to open'}</span></button></section>`;
}
function bindQuests(el) {
  const b = $('#chest', el); if (!b) return;
  b.onclick = () => {
    const prize = openChest(); if (!prize) return;
    if (prize.miles) addXp(prize.miles); else save();
    sfx('stamp');
    b.outerHTML = `<div class="prize">${ICON.chestOpen}<p>${prize.freeze ? `<b>A streak freeze!</b> It keeps your streak if you miss a day. Plus ${prize.miles} miles.` : `<b>${prize.miles} bonus miles</b> and your hearts are full. (You already hold ${FREEZE_MAX} streak freezes.)`}</p></div>`;
  };
}
Bus.on('frozen', () => toast('A streak freeze kept your streak going', ICON.freeze));
Bus.on('quest', x => toast('Quest done: ' + questText(x), ICON.chest));
