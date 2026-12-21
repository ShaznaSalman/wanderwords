/* UI layer — screen */
/* ================= home: everyone you can go and meet ================= */
const countriesOf = l => (l.where || '').split(' · ').map(c => c.replace(/\s*\(.*\)$/, ''));
const CROWD = [['sw', 'ru', 'ta', 'it', 'ar'], ['si', 'ja', 'pt', 'hi', 'de', 'vi']];
VIEWS.board = el => {
  const totalDue = LANGS.reduce((n, l) => n + (S.langs[l.id] ? dueWords(l.id).length : 0), 0);
  const stamps = LANGS.reduce((n, l) => n + Object.keys(S.langs[l.id]?.done || {}).length, 0);
  const B = (S.board ||= { region: 'all', q: '' }), cur = S.cur && LANG(S.cur);
  // countries spoken in the most languages first: India, Switzerland, Singapore...
  const count = {}; LANGS.forEach(l => countriesOf(l).forEach(c => count[c] = (count[c] || 0) + 1));
  const chips = Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b)).slice(0, 12);
  el.innerHTML = `
    <section class="hero">
      ${garden([['twig3', 46, -6, 130, 20], ['sun', 57, -9, 120], ['berries', 70, -8, 120, -14], ['pink', 83, -10, 104], ['twig', 92, -4, 130, 28], ['lilac', 96, 34, 90], ['star', 43, 36, 46], ['tulip', 40, 62, 104, -12], ['star', 52, 8, 34], ['leaf', 93, 64, 110, 24]])}
      <div class="herotext"><h1>Say hello to the whole world</h1>
        <p class="lede">Pick someone to visit. Each stop on the way is a short lesson, and every landing stamps your passport.</p>
        <div class="row">${cur ? `<a class="btn sun" href="#/route/${cur.id}">Keep going with ${esc(cur.name)}</a>` : '<button class="btn sun" id="meet">Choose a language</button>'}<a class="btn clear" href="#/passport">Open my passport</a></div>
        <p class="herostats"><span><b>${S.xp}</b> miles</span><span><b>${stamps}</b> stamp${stamps === 1 ? '' : 's'}</span><span><b>${totalDue}</b> word${totalDue === 1 ? '' : 's'} to review</span></p></div>
      <div class="crowd" aria-hidden="true">${CROWD.map((r, i) => `<div class="r${i}">${r.map(id => hostPic(id)).join('')}</div>`).join(`<div class="hedge">${['twig', 'sun', 'twig3', 'pink', 'leaf', 'protea', 'twig2', 'lilac', 'twig', 'sun', 'twig3', 'pink'].map(k => FLORA[k]).join('')}</div>`)}</div>
    </section>
    ${S.cur ? questCard() : ''}
    <section class="finder" id="finder">
      <div class="regions" role="group" aria-label="Region">${REGIONS.map(r => `<button data-r="${r.id}">${esc(r.id === 'all' ? 'Everywhere' : r.name)} <small>${r.id === 'all' ? LANGS.length : LANGS.filter(l => l.regions?.includes(r.id)).length}</small></button>`).join('')}</div>
      <input class="search" id="bq" type="search" placeholder="Search a language or a country" value="${esc(B.q)}" aria-label="Search a language or a country">
      <div class="chips"><span>Spoken in</span>${chips.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c)} <small>${count[c]}</small></button>`).join('')}</div>
    </section>
    <section class="lands" id="rows" aria-label="Languages"></section>`;
  const draw = () => {
    const q = plain(B.q);
    const list = LANGS.filter(l => (B.region === 'all' || l.regions?.includes(B.region)) &&
      (!q || plain(l.name + ' ' + l.native + ' ' + l.city + ' ' + (l.where || '')).includes(q)));
    $$('.regions button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.r === B.region));
    $$('.chip', el).forEach(b => b.classList.toggle('on', plain(b.dataset.c) === q));
    $('#rows', el).innerHTML = list.map(l => {
      const d = Object.keys(S.langs[l.id]?.done || {}).length, due = S.langs[l.id] ? dueWords(l.id).length : 0;
      return `<a class="land" href="#/route/${l.id}" style="--ink:${l.ink};--bg:${hostBg(l.id)}" title="${esc(l.where || '')}">
        <span class="pic">${hostPic(l.id)}${d ? `<em>${d === UNITS.length ? 'Route finished' : `${d} of ${UNITS.length} stops`}</em>` : ''}</span>
        <span class="who"><b>${esc(l.name)}</b><i>${esc(l.native)}</i><small>${esc(hostOf(l.id).name)} in ${esc(l.city)}</small>${due ? `<small class="due">${due} to review</small>` : ''}</span></a>`;
    }).join('') || `<p class="noflights">Nothing matches “${esc(B.q)}”. Try a country like India, or a language like Tamil.</p>`;
  };
  draw(); bindQuests(el);
  $('#meet', el)?.addEventListener('click', () => $('#finder', el).scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }));
  $('.regions', el).onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; B.region = b.dataset.r; B.q = ''; $('#bq', el).value = ''; save(); draw() };
  $('.chips', el).onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const same = plain(B.q) === plain(b.dataset.c); B.q = same ? '' : b.dataset.c; B.region = 'all'; $('#bq', el).value = B.q; save(); draw() };
  let t; $('#bq', el).oninput = e => { clearTimeout(t); t = setTimeout(() => { B.q = e.target.value; save(); draw() }, 150) }; leave.push(() => clearTimeout(t));
};
