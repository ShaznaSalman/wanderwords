/* UI layer — screen */
/* ================= writing & sounds ================= */
VIEWS.sounds = (el, lang) => {
  const l = LANG(lang); if (!l) return go('');
  const cjk = NONLATIN(lang), groups = SCRIPTS[lang] || [];
  const cells = r => r.split(',').map(c => { const i = c.indexOf(' '); return [c.slice(0, i), c.slice(i + 1)] });
  theme(el, l);
  el.innerHTML = `<div class="pagehead"><a class="back" href="#/route/${lang}">← ${esc(l.name)} route</a><h1>🔤 ${cjk ? 'Writing' : 'Sounds'} of ${esc(l.name)}</h1>
    <p class="lede">${cjk ? 'Tap a character to hear it. When you feel ready, take the quiz.' : 'Tap a card to hear the sound in a real word.'}</p>
    ${cjk ? '<button class="btn" id="quiz">✍ Take a 10-question quiz</button>' : ''}</div><div id="sq"></div>
    ${groups.map(g => `<section class="scr"><h3>${esc(g.title)}</h3>${g.rows.map(r => `<div class="srow">${cells(r).map(([a, b]) =>
      `<button class="sc ${cjk ? '' : 'wide'}" data-say="${esc(cjk ? a : b.replace(/\s*\(.*\)/, ''))}"><b>${esc(a)}</b><small>${esc(b)}</small></button>`).join('')}</div>`).join('')}</section>`).join('')}`;
  el.onclick = e => { const b = e.target.closest('[data-say]'); if (b) speak(lang, b.dataset.say) };
  const qb = $('#quiz', el); if (!qb) return;
  qb.onclick = () => {
    const all = groups.flatMap(g => g.rows.flatMap(cells)).filter(([a, b]) => /^[^\s()]+$/.test(b));
    if (all.length < 4) return toast('No quiz for this page yet');
    const qs = shuffle(all).slice(0, 10); let i = 0, score = 0; const box = $('#sq', el); qb.disabled = true;
    const ask = () => {
      if (i >= qs.length) { addXp(score); L(lang).sounds = Math.max(L(lang).sounds, score); save(); box.innerHTML = `<div class="card c"><h2>${score}/10</h2><p>${score >= 8 ? 'Excellent reading!' : 'Keep going — tap the tables below to practise.'} +${score} miles</p><button class="btn" id="again">Try again</button></div>`; $('#again', box).onclick = () => { i = 0; score = 0; qs.splice(0, 10, ...shuffle(all).slice(0, 10)); ask() }; qb.disabled = false; return }
      const [ch, rom] = qs[i], opts = shuffle([rom, ...shuffle(all.filter(x => x[1] !== rom)).slice(0, 3).map(x => x[1])]);
      box.innerHTML = `<div class="card c"><p class="kicker">Question ${i + 1} of 10</p><div class="wordbig">${esc(ch)}</div><div class="opts">${opts.map((o, k) => `<button class="opt" data-o="${esc(o)}"><kbd>${k + 1}</kbd>${esc(o)}</button>`).join('')}</div></div>`;
      box.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
      $$('.opt', box).forEach(b => b.onclick = () => {
        const ok = b.dataset.o === rom; if (ok) score++; sfx(ok ? 'ok' : 'no'); speak(lang, ch);
        $$('.opt', box).forEach(x => { x.disabled = true; if (x.dataset.o === rom) x.classList.add('right'); else if (x === b) x.classList.add('wrong') });
        setTimeout(() => { i++; ask() }, 900);
      });
    };
    ask();
  };
};
