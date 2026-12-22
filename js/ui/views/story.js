/* UI layer — screen */
/* ================= stories: a short scene with your host, line by line, with questions in between =================
   Built from each stop's conversation, so every language has them without new translations. */
const sceneArt = (lang, unit, big) => {
  const u = UNITS.find(x => x.id === unit);
  return `<div class="scene ${big ? 'big' : ''}" style="--bg:${hostBg(lang)}">
    ${garden([['sun', 4, -14, big ? 110 : 70], ['twig', 92, 8, big ? 120 : 80, 20], ['pink', 84, 62, big ? 80 : 54], ['leaf', 2, 58, big ? 90 : 60, -20], ['berries', 40, 70, big ? 80 : 50, 10]])}
    <span class="scp host">${hostPic(lang)}</span><span class="scp icon">${u.icon}</span><span class="scp me">${myPic()}</span></div>`;
};

VIEWS.stories = (el, lang) => {
  const l = LANG(lang); if (!l) return go('');
  theme(el, l);
  const read = UNITS.filter(u => storyDone(lang, u.id)).length;
  el.innerHTML = `<section class="card storyhead"><div><p class="kicker">${ICON.book} Stories</p><h1>Stories with ${esc(hostOf(lang).name)}</h1>
      <p class="lede">A short scene for every stop: read along, listen, and answer as you go. Each opens after level 1 of its stop.</p><p class="small">${read} of ${UNITS.length} read</p></div>
      <div class="landhost" style="--bg:${hostBg(lang)}">${hostPic(lang)}</div></section>
    <section class="storylist">${UNITS.map(u => {
      const open = levelOf(lang, u.id) > 0, done = storyDone(lang, u.id);
      return `<a class="storycard ${open ? '' : 'shut'} ${done ? 'read' : ''}" ${open ? `href="#/story/${lang}/${u.id}"` : 'aria-disabled="true"'}>
        ${sceneArt(lang, u.id)}<div><small>Stop ${u.id}${u.adv ? ' · Seasoned traveller' : ''}</small><b>${esc(storyTitle(lang, u.id))}</b>
        <span>${done ? 'Read ✓' : open ? 'New story' : 'Finish level 1 of this stop'}</span></div></a>`;
    }).join('')}</section>
    <p class="c"><a class="btn ghost" href="#/route/${lang}">Back to the route</a></p>`;
  $$('.storycard.shut', el).forEach(a => a.onclick = e => { e.preventDefault(); toast('🔒 Finish level 1 of this stop to open its story') });
};

VIEWS.story = (el, lang, unitId) => {
  const l = LANG(lang), unit = +unitId, u = UNITS.find(x => x.id === unit); if (!l || !u) return go('');
  if (!levelOf(lang, unit)) { toast('🔒 Finish level 1 of this stop to open its story'); return go('stories/' + lang) }
  const lines = dialogueOf(lang, unit);
  if (!lines.length) { toast('This stop has no story yet'); return go('stories/' + lang) }
  theme(el, l); S.cur = lang;
  const host = hostOf(lang).name;
  // other lines to choose from in the questions: this stop's words first, then the rest of the course
  const pool = shuffle(UNITS.flatMap(x => [...unitWords(lang, x.id), ...unitSents(lang, x.id)]).filter(x => x.text && !x.text.includes('…') && !lines.some(y => y.text === x.text)))
    .sort((a, b) => (b.unit === unit) - (a.unit === unit));
  const others = (x, key, n = 2) => { const seen = new Set([x[key]]), out = []; for (const y of pool) { if (out.length >= n) break; if (seen.has(y[key])) continue; seen.add(y[key]); out.push(y) } return out };
  // the plan: each line, with a question before your lines (what do you say?) and after every other host line (what did they mean?)
  const plan = [{ t: 'open' }]; let hostLines = 0;
  lines.forEach(x => {
    if (x.who === 'B') plan.push({ t: 'say', x });
    plan.push({ t: 'line', x });
    if (x.who === 'A' && hostLines++ % 2 === 1) plan.push({ t: 'mean', x });
  });
  plan.push({ t: 'end' });
  let i = 0, right = 0, asked = 0, phase = 'next';
  el.innerHTML = `<div class="flybar"><a class="x" href="#/stories/${lang}" title="Leave the story (Esc)">✕</a>
      <div class="track"><i id="trk"></i><span class="pl" id="pl">${ICON.book}</span></div><span class="flyname">${ICON.book} Story</span></div>
    <div class="stage storystage"><div class="card storybook">${sceneArt(lang, unit, true)}<h2>${esc(storyTitle(lang, unit))}</h2><div class="tale" id="tale"></div><div id="ask"></div></div></div>
    <div class="foot" id="foot"><div class="fb" id="fb"></div><button class="btn big" id="go">Start</button></div>`;
  const tale = $('#tale', el), ask = $('#ask', el), btn = $('#go', el), fb = $('#fb', el), foot = $('#foot', el);
  const progress = () => { const p = i / (plan.length - 1) * 100; $('#trk', el).style.width = p + '%'; $('#pl', el).style.left = p + '%' };
  const line = x => {
    const me = x.who === 'B', d = document.createElement('div'); d.className = 'tline ' + (me ? 'me' : 'them');
    d.innerHTML = `<span class="face" style="--bg:${me ? CLOTH.saffron : hostBg(lang)}">${me ? myPic() : hostPic(lang)}</span>
      <div><small>${me ? 'You' : esc(host)}</small><button class="tsay" title="Hear it again">🔊</button><b dir="auto">${esc(x.text)}</b>${x.roman && S.settings.roman ? `<i>${esc(x.roman)}</i>` : ''}
      <button class="ten" title="Show what it means">Show English</button></div>`;
    d.querySelector('.tsay').onclick = () => speak(lang, x.text, false, me ? 1.25 : 0.8);
    d.querySelector('.ten').onclick = e => { e.target.outerHTML = `<em>${esc(x.en)}</em>` };
    tale.appendChild(d); d.scrollIntoView?.({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); speak(lang, x.text, false, me ? 1.25 : 0.8);
  };
  function question(kind, x) {
    const key = kind === 'say' ? 'text' : 'en', opts = shuffle([x, ...others(x, key)]);
    ask.innerHTML = `<p class="kicker">${kind === 'say' ? `${esc(host)} is waiting. What do you say?` : `What did ${esc(host)} just say?`}</p>
      ${kind === 'say' ? `<p class="mean">You want to say: “${esc(x.en)}”</p>` : ''}
      <div class="opts">${opts.map((o, k) => `<button class="opt" data-k="${k}"><kbd>${k + 1}</kbd>${esc(o[key])}${kind === 'say' && S.settings.roman && o.roman ? `<small>${esc(o.roman)}</small>` : ''}</button>`).join('')}</div>`;
    phase = 'ask'; btn.disabled = true; btn.textContent = 'Check'; asked++;
    let chosen = -1;
    ask.onclick = e => { const b = e.target.closest('.opt'); if (!b || phase !== 'ask') return; chosen = +b.dataset.k; $$('.opt', ask).forEach(y => y.classList.toggle('sel', y === b)); btn.disabled = false; sfx('tap') };
    btn.onclick = () => {
      if (phase !== 'ask' || chosen < 0) return;
      const ok = opts[chosen][key] === x[key];
      $$('.opt', ask).forEach((y, k) => { y.disabled = true; if (opts[k][key] === x[key]) y.classList.add('right'); else if (k === chosen) y.classList.add('wrong') });
      if (ok) { right++; if (x.id) mark(lang, x.id, true) } else if (x.id) mark(lang, x.id, false);
      sfx(ok ? 'ok' : 'no'); foot.className = 'foot ' + (ok ? 'good' : 'bad');
      fb.innerHTML = ok ? 'Yes! ' + (kind === 'say' ? '' : `“${esc(x.en)}”`) : `Not quite: ${kind === 'say' ? `<b>${esc(x.text)}</b>` : `“${esc(x.en)}”`}`;
      phase = 'next'; btn.textContent = 'Continue'; btn.onclick = step;
    };
  }
  function step() {
    ask.innerHTML = ''; ask.onclick = null; foot.className = 'foot'; fb.innerHTML = ''; btn.disabled = false; btn.textContent = 'Continue'; btn.onclick = step;
    const s = plan[i++]; progress();
    if (s.t === 'open') { fb.textContent = `You arrive in ${l.city}. ${host} is there.`; return step() }
    if (s.t === 'line') { line(s.x); return }
    if (s.t === 'say' || s.t === 'mean') return question(s.t, s.x);
    // the end
    const first = !storyDone(lang, unit), miles = 6 + right * 2;
    finishStory(lang, unit); addXp(miles); sfx('done');
    foot.remove();
    ask.innerHTML = `<div class="storyend"><h3>The end</h3><p>${right} of ${asked} questions right · <b>+${miles}</b> miles${first ? ' · a new story for your passport' : ''}</p>
      <div class="row c">${(() => { const nx = UNITS.find(x => x.id > unit && levelOf(lang, x.id) && !storyDone(lang, x.id)); return nx ? `<a class="btn big" href="#/story/${lang}/${nx.id}">Next story: ${esc(nx.title)}</a>` : '' })()}
      <a class="btn ghost" href="#/stories/${lang}">All stories</a><a class="btn ghost" href="#/route/${lang}">Back to the route</a></div></div>`;
    ask.scrollIntoView?.({ block: 'nearest' });
  }
  btn.onclick = step;
  const onKey = e => {
    if (e.key === 'Escape') { go('stories/' + lang); return }
    if (e.key === 'Enter' && btn.isConnected && !btn.disabled) { e.preventDefault(); btn.click(); return }
    const n = +e.key; if (n >= 1 && n <= 4) $$('.opt', ask)[n - 1]?.click();
  };
  addEventListener('keydown', onKey); leave.push(() => removeEventListener('keydown', onKey));
  progress();
};
