/* UI layer — screen */
/* ================= phrasebook ================= */
VIEWS.phrases = (el, lang) => {
  const l = LANG(lang); if (!l) return go('');
  theme(el, l);
  el.innerHTML = `<div class="pagehead"><a class="back" href="#/route/${lang}">← ${esc(l.name)} route</a><h1>📖 ${esc(l.name)} phrasebook</h1>
    <div class="row"><input class="search" id="q" placeholder="Search in English or ${esc(l.name)}…"><label class="chk"><input type="checkbox" id="starOnly"> ★ starred only</label></div></div>
    <div id="pb"></div>`;
  const draw = () => {
    const q = plain($('#q', el).value), only = $('#starOnly', el).checked, P = L(lang);
    $('#pb', el).innerHTML = UNITS.map(u => {
      const ws = unitWords(lang, u.id).filter(w => (!only || P.stars.includes(w.id)) && (!q || plain(w.en + ' ' + w.text + ' ' + w.roman).includes(q)));
      if (!ws.length) return '';
      return `<section class="pbsec"><h3>${u.icon} ${esc(u.title)}${P.done[u.id] ? ' <span class="okmark">✓ landed</span>' : ''}</h3>
        ${ws.map(w => { const k = P.words[w.id]; return `<div class="pbrow"><button class="say" data-t="${esc(w.text)}">🔊</button>
          <span class="pt"><b>${esc(w.text)}</b>${w.roman ? `<i>${esc(w.roman)}</i>` : ''}</span><span class="pe">${esc(w.en)}</span>
          <span class="lvl" title="${k ? 'Memory level ' + k.box + ' of 6' : 'Not learned yet'}">${[1, 2, 3, 4, 5, 6].map(i => `<i class="${k && k.box >= i ? 'on' : ''}"></i>`).join('')}</span>
          <button class="star ${P.stars.includes(w.id) ? 'on' : ''}" data-star="${w.id}" title="Star">★</button></div>` }).join('')}</section>`;
    }).join('') || '<p class="empty">No words match that.</p>';
  };
  draw();
  $('#q', el).oninput = draw; $('#starOnly', el).onchange = draw;
  $('#pb', el).onclick = e => {
    const s = e.target.closest('[data-t]'); if (s) return speak(lang, s.dataset.t);
    const st = e.target.closest('[data-star]'); if (st) { const P = L(lang), id = +st.dataset.star; P.stars = P.stars.includes(id) ? P.stars.filter(x => x !== id) : [...P.stars, id]; save(); draw() }
  };
};
