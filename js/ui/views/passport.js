/* UI layer — screen */
/* ================= the passport: a book you page through =================
   #/passport opens it at the photo page; #/passport/badges, /world, /visas or /<language> open it at that page. */
let PASS_OPEN = false;
const niceDate = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function passportPages() {
  const doneOf = id => S.langs[id]?.done || {}, count = id => Object.keys(doneOf(id)).length;
  const on = LANGS.filter(l => count(l.id)), order = [...on, ...LANGS.filter(l => !count(l.id))];
  const stamps = on.reduce((n, l) => n + count(l.id), 0), words = LANGS.reduce((n, l) => n + (S.langs[l.id] ? learned(l.id) : 0), 0);
  const r = rank(), badges = badgeList(), got = badges.filter(b => b.earned), half = Math.ceil(badges.length / 2);
  const first = on.flatMap(l => Object.values(doneOf(l.id))).sort()[0];
  const mrz = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '');
  const line = s => esc(s.slice(0, 34).padEnd(34, '<'));

  const me = () => `<h2>Passport</h2>
    <div class="idrow"><div class="photo"><div id="myPhoto">${myPic()}</div><button class="btn ghost sm" data-do="photo">Change photo</button></div>
      <div class="idinfo"><label>Name<input id="pname" maxlength="30" value="${esc(myName())}" placeholder="Write your name" autocomplete="off"></label>
        <p><small>Rank</small><b>${esc(r.name)}</b></p><p><small>Nationality</small><b>Curious traveller</b></p>
        <p><small>First landing</small><b>${first ? niceDate(first) : 'Still to come'}</b></p></div></div>
    <p class="speaks"><small>Learning</small>${on.length ? on.map(l => `<button data-page="${l.id}" style="--ink:${l.ink}">${esc(l.name)}</button>`).join('') : 'No languages yet'}</p>
    <div class="mrz" id="mrz" aria-hidden="true">${line('P<WWD' + (mrz(myName()) || 'TRAVELLER') + '<<')}<br>${line('WW' + String(S.xp).padStart(6, '0') + '<' + String(stamps).padStart(3, '0') + 'STAMPS<' + String(got.length).padStart(2, '0') + 'BADGES')}</div>`;

  const trip = () => {
    const from = RANKS.filter(x => S.xp >= x[0]).at(-1)?.[0] || 0, pct = r.next ? Math.round((S.xp - from) / (r.next[0] - from) * 100) : 100;
    const soon = badges.filter(b => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 3);
    return `<h2>Your journey</h2>
      <div class="tallies">${[[S.xp, 'miles'], [stamps, stamps === 1 ? 'stamp' : 'stamps'], [words, words === 1 ? 'word' : 'words'], [streakNow(), streakNow() === 1 ? 'day in a row' : 'days in a row']].map(([n, t]) => `<p><b>${n}</b>${t}</p>`).join('')}</div>
      <h3>${r.next ? `${r.next[0] - S.xp} miles to ${esc(r.next[1])}` : 'You reached the top rank'}</h3><div class="meter" role="img" aria-label="${pct}% of the way"><i style="width:${pct}%"></i></div>
      ${soon.length ? `<h3>Nearly yours</h3><ul class="soon">${soon.map(b => `<li>${patch(b, badges.findIndex(x => x.id === b.id))}<span><b>${esc(b.name)}</b>${esc(b.desc)}</span><em>${b.value}/${b.goal}</em></li>`).join('')}</ul>` : '<h3>You have every badge!</h3>'}
      <p class="turnhint"><button class="btn sun" data-page="badges">See all badges</button></p>`;
  };
  const shelf = (a, z, title) => () => `<h2>${title}</h2><div class="patches">${badges.slice(a, z).map((b, i) => `<div class="bdg ${b.earned ? 'on' : ''}">${patch(b, a + i)}<b>${esc(b.name)}</b>
      <small>${b.earned ? `Earned ${niceDate(b.earned)}` : esc(b.desc)}</small>${!b.earned && b.goal > 1 ? `<span class="meter" role="img" aria-label="${b.value} of ${b.goal}"><i style="width:${Math.round(b.value / b.goal * 100)}%"></i></span>` : ''}</div>`).join('')}</div>`;
  const index = () => `<h2>Visas</h2><p class="small">${stamps} of ${LANGS.length * UNITS.length} stamps. Choose someone to see their page.</p>
    <div class="faces">${order.map(l => `<button data-page="${l.id}" class="${count(l.id) ? 'on' : ''}" style="--bg:${hostBg(l.id)}"><span>${hostPic(l.id)}</span><b>${esc(l.name.replace('Mandarin ', ''))}</b><small>${count(l.id)}/${UNITS.length}</small></button>`).join('')}</div>`;
  const visa = l => () => { const d = doneOf(l.id), n = count(l.id), h = hostOf(l.id), next = UNITS.find(u => !d[u.id]);
    return `<header class="visahead" style="--bg:${hostBg(l.id)};--ink:${l.ink}"><span class="vpic">${hostPic(l.id)}</span><div><h2>${esc(l.name)}</h2><p>${esc(l.native)}</p><small>${esc(h.name)} welcomes you to ${esc(l.city)}</small></div></header>
      <div class="vstamps">${UNITS.filter(u => !u.adv).map(u => d[u.id] ? `<div>${stamp(l.id, u.id, new Date(d[u.id] + 'T12:00').toLocaleDateString(), { size: 112 })}</div>` : `<div class="gap" title="${esc(u.title)}"><span>${u.icon}</span><small>${esc(u.title)}</small></div>`).join('')}</div>
      <h3 class="advhead">✦ Seasoned traveller ✦</h3><div class="vstamps adv">${UNITS.filter(u => u.adv).map(u => d[u.id] ? `<div>${stamp(l.id, u.id, new Date(d[u.id] + 'T12:00').toLocaleDateString(), { size: 84 })}</div>` : `<div class="gap" title="${esc(u.title)}"><span>${u.icon}</span><small>${esc(u.title)}</small></div>`).join('')}</div>
      <p class="vfoot"><span>${n === UNITS.length ? 'Every stop landed' : `${n} of ${UNITS.length} stamps`}${S.langs[l.id] && learned(l.id) ? `, ${learned(l.id)} words` : ''}</span><a class="btn sm" href="#/${next ? `fly/${l.id}/${next.id}` : `route/${l.id}`}">${n ? (next ? `Next: ${esc(next.title)}` : 'See the route') : `Visit ${esc(h.name)}`}</a></p>` };

  const list = [{ id: 'me', html: me }, { id: 'trip', html: trip }, { id: 'badges', html: shelf(0, half, `Badges <small>${got.length} of ${badges.length}</small>`) }, { id: 'badges2', html: shelf(half, badges.length, 'More badges') },
    { id: 'world', html: worldMap }, { id: 'visas', html: index }, ...order.map(l => ({ id: l.id, html: visa(l) }))];
  if (list.length % 2) list.push({ id: 'end', html: () => `<div class="endpage">${garden([['sun', 30, 30, 150], ['pink', 58, 24, 100], ['lilac', 18, 52, 90], ['twig', 64, 46, 130, 26], ['berries', 10, 18, 120, -20], ['tulip', 44, 58, 120]])}<p>Room for more adventures</p></div>` });
  return list;
}

VIEWS.passport = (el, page) => {
  const pages = passportPages(), one = matchMedia('(max-width: 900px)');
  const step = () => one.matches ? 1 : 2, snap = i => step() === 2 ? i - i % 2 : i, find = id => Math.max(0, pages.findIndex(p => p.id === id));
  if (page) PASS_OPEN = true;
  let at = snap(find(page)), busy = false;
  el.innerHTML = `
    <div class="passwrap ${PASS_OPEN ? '' : 'shut'}">
      <button class="cover" id="cover" aria-label="Open your passport">${garden([['sun', 6, 72, 110], ['protea', 34, 76, 112], ['pink', 66, 74, 96], ['twig', 78, 62, 120, 24], ['twig3', -4, 56, 110, -24], ['twig2', 74, -4, 110, 150], ['berries', 4, -3, 100, 170], ['lilac', 82, 84, 70], ['star', 46, 4, 44]])}
        <span class="ctitle">Wanderwords</span><span class="cring">${myPic()}</span><span class="cname">${esc(myName() || 'Passport')}</span><span class="copen">Tap to open</span></button>
      <div class="inside">
        <nav class="marks" aria-label="Passport pages">${[['me', 'Me'], ['badges', 'Badges'], ['world', 'World'], ['visas', 'Visas']].map(([k, n]) => `<button data-page="${k}">${n}</button>`).join('')}</nav>
        <div class="book" id="book"><div class="pg left"></div><div class="pg right"></div><div class="leaf" hidden><div class="pg front"></div><div class="pg back"></div></div></div>
        <div class="turner"><button class="btn ghost" data-turn="-1">Back</button><span id="pno" role="status"></span><button class="btn" data-turn="1">Turn the page</button></div>
      </div></div>`;
  const book = $('#book', el), left = $('.left', book), right = $('.right', book), leaf = $('.leaf', book);
  const put = (n, i) => { const p = pages[i]; n.innerHTML = p ? p.html() : ''; n.dataset.id = p ? p.id : '' };
  const label = () => {
    const here = pages[at].id, next = pages[at + 1]?.id, mark = at < find('badges') ? 'me' : at < find('world') ? 'badges' : here === 'world' ? 'world' : 'visas';
    $$('.marks button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.page === mark || (here === 'world' && next === 'visas' && step() === 2 && b.dataset.page === 'visas')));
    $('#pno', el).textContent = step() === 2 ? `Pages ${at + 1} and ${at + 2} of ${pages.length}` : `Page ${at + 1} of ${pages.length}`;
    $('[data-turn="-1"]', el).disabled = at === 0; $('[data-turn="1"]', el).disabled = at + step() >= pages.length;
    history.replaceState(null, '', '#/passport' + (at ? '/' + here : ''));
  };
  const show = () => { put(left, at); if (step() === 2) put(right, at + 1); else right.innerHTML = ''; label() };
  function turnTo(i) {
    i = snap(Math.max(0, Math.min(pages.length - 1, i))); if (busy || i === at) return;
    const fwd = i > at;
    if (step() === 1 || reduced()) { at = i; show(); if (step() === 1) book.scrollIntoView({ block: 'nearest' }); return }
    busy = true; sfx('tap');
    put($('.front', leaf), fwd ? at + 1 : at); put($('.back', leaf), fwd ? i : i + 1);
    if (fwd) put(right, i + 1); else put(left, i);
    leaf.className = 'leaf ' + (fwd ? 'fwd' : 'bwd'); leaf.hidden = false; at = i; label();
    let over = false; const end = () => { if (over) return; over = true; if (fwd) put(left, i); else put(right, i + 1); leaf.hidden = true; busy = false };
    leaf.onanimationend = e => { if (e.target === leaf) end() }; setTimeout(end, 900);
  }
  const openUp = () => { const w = $('.passwrap', el); if (!w.classList.contains('shut')) return; PASS_OPEN = true; w.classList.add('opening'); sfx('stamp'); setTimeout(() => { w.classList.remove('shut', 'opening'); $('.marks button', el)?.focus({ preventScroll: true }) }, reduced() ? 0 : 480) };
  show();
  $('#cover', el).onclick = openUp;
  el.onclick = e => {
    const t = e.target.closest('[data-turn],[data-page],[data-do]'); if (!t) return;
    if (t.dataset.turn) turnTo(at + t.dataset.turn * step()); else if (t.dataset.page) turnTo(find(t.dataset.page)); else photoBooth(() => show());
  };
  let nt; el.oninput = e => { if (e.target.id !== 'pname') return; S.settings.name = e.target.value.trim().slice(0, 30); clearTimeout(nt); nt = setTimeout(save, 400) };
  el.onchange = e => { if (e.target.id === 'pname') { clearTimeout(nt); save(); $('#mrz', el).innerHTML = $('.mrz', Object.assign(document.createElement('div'), { innerHTML: pages[0].html() })).innerHTML } };
  const key = e => { if (e.target.closest('input,dialog') || !PASS_OPEN) return; if (e.key === 'ArrowRight') turnTo(at + step()); if (e.key === 'ArrowLeft') turnTo(at - step()) };
  const refit = () => { at = snap(at); show() };
  addEventListener('keydown', key); one.addEventListener('change', refit);
  leave.push(() => { removeEventListener('keydown', key); one.removeEventListener('change', refit); clearTimeout(nt) });
};

/* ---------- the photo booth: choose each part of your portrait ---------- */
function photoBooth(done) {
  const d = document.createElement('dialog'); d.className = 'booth'; d.setAttribute('aria-labelledby', 'boothT');
  let pick = { ...PHOTO0, ...(S.settings.photo || {}) };
  const swatch = { skin: i => SKIN[i][0], hc: i => HAIRC[i], top: i => CLOTH[PHOTO[5][2][i].top], hcol: i => CLOTH[PHOTO[4][2][i].hcol[0]] };
  d.innerHTML = `<div class="bleft"><h2 id="boothT">Your photo</h2><div class="photo" id="bpic"></div><div class="row c"><button class="btn ghost sm" id="bmix">Surprise me</button></div></div>
    <div class="bright">${PHOTO.map(([k, n, list]) => `<fieldset><legend>${n}</legend><div class="opts2">${list.map((_, i) => `<label class="${swatch[k] ? 'sw' : 'th'}"><input type="radio" name="${k}" value="${i}" aria-label="${n} ${i + 1}">${swatch[k] ? `<span style="background:${swatch[k](i)}"></span>` : '<span class="mini"></span>'}</label>`).join('')}</div></fieldset>`).join('')}</div>
    <div class="row bfoot"><button class="btn ghost" id="bno">Cancel</button><button class="btn" id="bok">Use this photo</button></div>`;
  const draw = () => {
    $('#bpic', d).innerHTML = person(photoLook(pick));
    for (const [k, , list] of PHOTO) list.forEach((_, i) => { const inp = $(`input[name="${k}"][value="${i}"]`, d); inp.checked = pick[k] === i; const m = inp.nextElementSibling; if (m.className === 'mini') m.innerHTML = person(photoLook({ ...pick, [k]: i })) });
  };
  d.onchange = e => { pick[e.target.name] = +e.target.value; draw() };
  $('#bmix', d).onclick = () => { for (const [k, , list] of PHOTO) pick[k] = Math.floor(Math.random() * list.length); if (Math.random() < .7) pick.beard = 0; draw() };
  $('#bno', d).onclick = () => d.close(); d.onclose = () => d.remove(); d.onmousedown = e => { if (e.target === d) d.close() };
  $('#bok', d).onclick = () => { S.settings.photo = pick; save(); d.close(); done() };
  document.body.append(d); draw(); d.showModal(); leave.push(() => d.isConnected && d.close());
}
