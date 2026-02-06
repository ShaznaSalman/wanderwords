/* UI layer — screen */
/* ================= conversations ================= */
VIEWS.talk = (el, lang) => {
  const l = LANG(lang); if (!l) return go('');
  theme(el, l); const P = L(lang);
  const list = UNITS.filter(u => dialogueOf(lang, u.id).length);
  el.innerHTML = `<div class="pagehead"><a class="back" href="#/route/${lang}">← ${esc(l.name)} route</a><h1>${esc(l.name)} conversations</h1>
    <p class="lede">Chat with ${esc(hostOf(lang).name)}: short everyday conversations made from words you learn on the route. Land a stop to open its conversation. Press ▶ to hear it, or 🔊 for one line.</p></div>
    <div class="talks">${list.map(u => {
      const open = P.done[u.id], d = dialogueOf(lang, u.id);
      return `<section class="talkcard card ${open ? '' : 'locked'}"><header><h3>${u.icon} ${esc(u.title)}</h3>${open ? `<button class="btn ghost" data-play="${u.id}">▶ Play</button>` : '<span class="lockmsg">🔒 land stop ' + u.id + ' first</span>'}</header>
        ${open ? `<div class="chat">${d.map((x, k) => `<div class="bub ${x.who === 'A' ? 'them' : 'me'}" data-u="${u.id}" data-k="${k}"><span class="face" style="--bg:${x.who === 'A' ? hostBg(lang) : CLOTH.saffron}">${x.who === 'A' ? hostPic(lang) : myPic()}</span><button class="say" title="Hear it">🔊</button><div><b>${esc(x.text)}</b>${x.roman && S.settings.roman ? `<i>${esc(x.roman)}</i>` : ''}<small>${esc(x.en)}</small></div></div>`).join('')}</div>` : ''}</section>`;
    }).join('')}</div>`;
  let token = 0;
  const pitch = x => x.who === 'A' ? 0.8 : 1.25;
  el.onclick = e => {
    const p = e.target.closest('[data-play]');
    if (p) {
      const u = +p.dataset.play, d = dialogueOf(lang, u), me = ++token, rows = $$(`.bub[data-u="${u}"]`, el);
      const go1 = k => { rows.forEach((r, j) => r.classList.toggle('now', j === k)); if (k >= d.length || me !== token) return rows.forEach(r => r.classList.remove('now'));
        let moved = false; const on = () => { if (moved || me !== token) return; moved = true; setTimeout(() => go1(k + 1), 350) };
        speak(lang, d[k].text, false, pitch(d[k]), on); setTimeout(on, 1800 + d[k].text.length * 70) };
      return go1(0);
    }
    const s = e.target.closest('.bub .say'); if (s) { token++; const b = s.closest('.bub'), x = dialogueOf(lang, +b.dataset.u)[+b.dataset.k]; speak(lang, x.text, false, pitch(x)) }
  };
  leave.push(() => { token++ });
};
