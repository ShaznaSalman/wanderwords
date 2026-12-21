/* UI layer — the header: current language, streak, today's goal, miles and the cloud button. */
/* ---------- header (hud) ---------- */
function drawHud() {
  const h = $('#hud'); if (!h) return;
  const r = rank(), cur = S.cur && LANG(S.cur);
  const dayXp = S.day.date === today() ? S.day.xp : 0, pct = Math.min(100, Math.round(dayXp / S.goal * 100));
  h.innerHTML = `
    ${cur ? `<a class="hudlang" href="#/route/${cur.id}" title="Continue ${esc(cur.name)}"><span class="tag" style="--ink:${cur.ink}">${cur.code}</span>${esc(cur.name)}</a>` : ''}
    <span class="hudpill streakpill" title="Days in a row${S.freezes ? `. ${S.freezes} streak freeze${S.freezes > 1 ? 's' : ''} ready` : ''}">${ICON.flame}<b>${streakNow()}</b> day${streakNow() === 1 ? '' : 's'}${S.freezes ? `<span class="frz">${ICON.freeze}${S.freezes}</span>` : ''}</span>
    ${heartsOn() ? `<span class="hudpill heartpill" title="${hearts() < HEARTS ? `Next heart in ${fmtWait(nextHeartIn())}. Practise to win one back` : 'Hearts: each mistake in a stop costs one'}">${ICON.heart}<b>${hearts()}</b></span>` : ''}
    <span class="hudgoal" title="Today's goal: ${S.goal} miles"><i style="width:${pct}%"></i><b>${dayXp}/${S.goal}</b> miles today</span>
    <span class="hudpill" title="${r.next ? (r.next[0] - S.xp) + ' miles to ' + r.next[1] : 'Top rank'}">✈ <b>${S.xp}</b> · ${esc(r.name)}</span>${cloudPill()}<a class="hudme" href="#/passport" aria-label="Your passport">${myPic()}</a>`;
  $('#cloudPill', h)?.addEventListener('click', () => Cloud.user ? go('settings') : signInModal());
}
function cloudPill() {
  if (typeof Cloud === 'undefined' || !Cloud.ready) return '';
  const t = { out: ['☁ Sign in', 'Sign in to sync your progress between devices'], syncing: ['☁ Syncing…', 'Saving to the cloud'], ok: ['☁ Synced', 'Your progress is saved in the cloud'],
    offline: ['☁ Offline', 'Saved here; it will sync when you are back online'], error: ['☁ Can’t sync', 'Saved here. Tap to see your account'] }[Cloud.status] || ['☁', ''];
  return `<button class="hudpill cloud ${Cloud.status}" id="cloudPill" title="${t[1]}">${t[0]}</button>`;
}
Bus.on('saved', drawHud); Bus.on('badge', b => toast(`New badge: ${b.name}`, patch(b, BADGES.findIndex(x => x.id === b.id)), 'passport/badges')); Bus.on('cloud', drawHud); Bus.on('state-replaced', drawHud);
