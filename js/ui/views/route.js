/* UI layer — screen */
/* ================= a language's route map ================= */
VIEWS.route = (el, lang) => {
  const l = LANG(lang); if (!l) return go('');
  S.cur = lang; save(); theme(el, l);
  const P = L(lang), due = dueWords(lang).length, n = learned(lang), hard = hardWords(lang).length;
  const next = UNITS.find(u => !P.done[u.id]);
  const per = 6, rows = Math.ceil(UNITS.length / per);
  const pos = UNITS.map((u, i) => { const r = Math.floor(i / per), c = r % 2 ? per - 1 - i % per : i % per; return [9 + c * (82 / (per - 1)), rows > 1 ? (rows === 3 ? [15, 41, 81][r] : 22 + r * (56 / (rows - 1))) + (c % 2 ? 5 : -5) : 50] });
  el.innerHTML = `
    <section class="ticket">
      <div class="thost" style="--bg:${hostBg(lang)}">${hostPic(lang)}</div>
      <div class="tmain"><p class="kicker">Flight ${l.flight}, to see ${esc(hostOf(lang).name)}</p>
        <h1>${esc(l.name)} <span class="nat">${esc(l.native)}</span></h1>
        <div class="tgrid"><div><small>From</small><b>Home</b></div><div class="arrow">✈ ✈ ✈</div><div><small>To</small><b>${esc(l.city)} ${l.code}</b></div>
          <div><small>Stops landed</small><b>${Object.keys(P.done).length}/${UNITS.length}</b></div><div><small>Words in your bag</small><b>${n}</b></div><div><small>Levels reached</small><b>${crowns(lang)}/${UNITS.length * 4}</b></div></div></div>
      <div class="tstub">
        <a class="btn big" href="#/fly/${lang}/${(next || UNITS[0]).id}">${next ? (Object.keys(P.done).length ? '▶ Continue' : '▶ Start flying') : '▶ Fly again'}</a>
        <a class="btn ${due ? 'warn' : 'ghost'}" href="#/review/${lang}">🛂 Customs check${due ? ` · ${due} due` : ''}</a>
        ${hard ? `<a class="btn ghost" href="#/review/${lang}/hard" title="Practise only the words you miss most">🎯 Hard words · ${hard}</a>` : ''}
        <div class="tlinks"><a href="#/stories/${lang}">📖 Stories</a><a href="#/talk/${lang}">💬 Conversations</a><a href="#/phrases/${lang}">📖 Phrasebook</a><a href="#/sounds/${lang}">🔤 ${NONLATIN(lang) ? 'Writing' : 'Sounds'}</a></div>
      </div>
    </section>
    <section class="map" aria-label="Route" style="--rows:${rows}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mapline"><path d="${pos.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ')}"/></svg>
      ${UNITS.map((u, i) => {
        const done = P.done[u.id], open = done || u.id === 1 || P.done[u.id - 1], cur = next && next.id === u.id;
        return `${u.adv && !UNITS[i - 1]?.adv ? `<div class="advband"></div><p class="advtag">✦ Seasoned traveller ✦</p>` : ''}<a class="stop ${u.adv ? 'adv' : ''} ${done ? 'done' : ''} ${cur ? 'cur' : ''} ${open ? '' : 'locked'}" style="left:${pos[i][0]}%;top:${pos[i][1]}%"
          ${open ? `href="#/fly/${lang}/${u.id}"` : 'aria-disabled="true"'} title="${open ? '' : u.adv && !UNITS[i - 1]?.adv ? 'Land all 12 first stops to open the advanced stops' : 'Land the stop before this one first'}">
          <span class="dot">${open ? levelRing(levelOf(lang, u.id)) : ''}${open ? u.icon : '🔒'}${levelOf(lang, u.id) >= 4 ? `<span class="crownmark">${ICON.crown}</span>` : ''}</span><span class="lbl"><b>Stop ${u.id}${done ? ` · Level ${levelOf(lang, u.id)}` : ''}</b>${esc(u.title)}</span>
          ${done ? stamp(lang, u.id, '', { size: 64, cls: 'mini', rot: (i % 2 ? 9 : -8) }) : ''}${cur ? '<span class="plane">✈</span>' : ''}</a>`;
      }).join('')}
    </section>
    <div class="routeside">${questCard()}</div>`;
  bindQuests(el);
  // tapping an open stop shows its levels and story
  $$('.stop:not(.locked)', el).forEach(a => a.onclick = e => { e.preventDefault(); stopSheet(lang, +a.getAttribute('href').split('/').pop()) });
  $$('.stop.locked', el).forEach(a => a.onclick = e => { e.preventDefault(); toast('🔒 Land the stop before this one first') });
};
