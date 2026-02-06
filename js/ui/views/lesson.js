/* UI layer — screen */
/* ================= flying a lesson ================= */
function optionsFor(lang, w, n = 4) {
  const pool = shuffle(allWords(lang).filter(x => x.id !== w.id)).sort((a, b) => (b.unit === w.unit) - (a.unit === w.unit));
  const k = x => plain(x.text) || x.text.replace(/[\s?!.,、。]/g, ''), out = [w], seen = new Set([w.en.toLowerCase(), k(w)]);
  for (const x of pool) { if (out.length >= n) break; if (seen.has(x.en.toLowerCase()) || seen.has(k(x))) continue; seen.add(x.en.toLowerCase()); seen.add(k(x)); out.push(x) }
  return shuffle(out);
}
const QUIZ = ['choose', 'reverse', 'listen', 'type'];
function quizFor(w, i) {
  const types = QUIZ.filter(t => !(t === 'type' && w.text.includes('…')));
  return { t: types[(i + w.id) % types.length], w };
}
function planLesson(lang, unit, mode) {
  const steps = [];
  if (mode === 'review' || mode === 'practice' || mode === 'hard') {
    const ids = mode === 'review' ? dueWords(lang) : mode === 'hard' ? hardWords(lang) : Object.keys(L(lang).words).map(Number);
    shuffle(ids).slice(0, 12).forEach((id, i) => { const w = wordById(lang, id); if (w) steps.push(quizFor(w, i + Math.floor(Math.random() * 4))) });
    return steps;
  }
  const words = unitWords(lang, unit), fresh = mode === 'new';
  for (let g = 0; g < words.length; g += 4) {
    const grp = words.slice(g, g + 4);
    if (fresh) grp.forEach(w => steps.push({ t: 'intro', w }));
    if (grp.length >= 3) steps.push({ t: 'match', ws: grp });
    grp.forEach((w, i) => steps.push(quizFor(w, i + g)));
  }
  unitSents(lang, unit).forEach(s => steps.push({ t: 'build', s }));
  if (dialogueOf(lang, unit).some(x => x.who === 'B')) steps.push({ t: 'talk', unit });
  if (canListen()) { const w = pick(words.filter(x => !x.text.includes('…'))); steps.push({ t: 'speak', w }) }
  shuffle(words).slice(0, 2).forEach(w => steps.push({ t: 'listen', w }));
  return steps;
}

VIEWS.fly = (el, lang, unit) => runLesson(el, lang, +unit, L(lang).done[+unit] ? 'again' : 'new');
VIEWS.review = (el, lang, kind) => {
  const l = LANG(lang); if (!l) return go('');
  if (kind === 'hard') {
    if (!hardWords(lang).length) { el.innerHTML = `<section class="empty card"><h2>🎯 No hard words</h2><p>Words you get wrong come here, so you can practise just those. Nothing yet: nice flying!</p><a class="btn" href="#/route/${lang}">Back to the route</a></section>`; return }
    return runLesson(el, lang, 0, 'hard');
  }
  if (!learned(lang)) { el.innerHTML = `<section class="empty card"><h2>🛂 Nothing to declare</h2><p>Learn some words on your first stop, then they'll come back here for review.</p><a class="btn" href="#/fly/${lang}/1">Fly stop 1</a></section>`; return }
  if (!dueWords(lang).length) {
    el.innerHTML = `<section class="empty card"><h2>🛂 Nothing to declare today</h2><p>Every word in your bag is fresh. Words come back for review after 1, 2, 4, 8, 16 and 32 days, so you remember them for good.</p>
      <div class="row"><a class="btn" id="prac">Practise anyway</a><a class="btn ghost" href="#/route/${lang}">Back to the route</a></div></section>`;
    $('#prac', el).onclick = () => { el.innerHTML = ''; runLesson(el, lang, 0, 'practice') }; return;
  }
  runLesson(el, lang, 0, 'review');
};

function runLesson(el, lang, unit, mode) {
  const l = LANG(lang); if (!l || (unit && !UNITS.find(u => u.id === unit))) return go('');
  const P = L(lang);
  if (mode === 'new' && unit > 1 && !P.done[unit - 1]) { toast('🔒 Land the stop before this one first'); return go('route/' + lang) }
  S.cur = lang; save();
  const st = { steps: planLesson(lang, unit, mode), i: 0, right: 0, wrong: 0, again: new Set(), miles: 0 };
  if (!st.steps.length) return go('route/' + lang);
  const u = UNITS.find(x => x.id === unit);
  theme(el, l);
  el.innerHTML = `
    <div class="flybar"><a class="x" href="#/route/${lang}" title="Leave this lesson (Esc)">✕</a>
      <div class="track"><i id="trk"></i><span class="pl" id="pl">✈</span></div>
      <span class="face" style="--bg:${hostBg(lang)}">${hostPic(lang)}</span><span class="flyname">${mode === 'review' ? '🛂 Customs check' : mode === 'practice' ? '🛂 Practice' : mode === 'hard' ? '🎯 Hard words' : u.icon + ' ' + esc(u.title)}</span></div>
    <div class="stage" id="stage"></div>
    <div class="foot" id="foot"><div class="fb" id="fb"></div><button class="btn big" id="go">Check</button></div>`;
  const stage = $('#stage', el), foot = $('#foot', el), btn = $('#go', el), fb = $('#fb', el);
  let answer = null, phase = 'check', replay = null;

  const progress = () => { const p = st.i / st.steps.length * 100; $('#trk', el).style.width = p + '%'; $('#pl', el).style.left = p + '%' };
  const setReady = on => { btn.disabled = !on };
  function result(ok, msg, w) {
    phase = 'next'; foot.className = 'foot ' + (ok ? 'good' : 'bad'); btn.disabled = false; btn.textContent = 'Continue';
    fb.innerHTML = msg; sfx(ok ? 'ok' : 'no');
    if (w) { mark(lang, w.id, ok); if (ok) { st.right++; st.miles += 2 } else { st.wrong++; if (!st.again.has(w.id)) { st.again.add(w.id); st.steps.push(quizFor(w, st.steps.length)) } } }
  }
  const correctLine = w => `<b>${esc(w.text)}</b>${w.roman ? ` <i>${esc(w.roman)}</i>` : ''} · ${esc(w.en)}`;
  function next() {
    if (phase === 'check' && answer) { answer(); return }
    st.i++; progress();
    if (st.i >= st.steps.length) return finish();
    show();
  }
  btn.onclick = next;
  function show() {
    const s = st.steps[st.i]; answer = null; replay = null; phase = 'check';
    foot.className = 'foot'; fb.innerHTML = ''; btn.textContent = 'Check'; btn.disabled = true;
    stage.innerHTML = ''; const card = document.createElement('div'); card.className = 'card q q-' + s.t; stage.appendChild(card);
    STEPS[s.t](card, s);
    card.querySelector('input,button.opt,.tile')?.focus?.({ preventScroll: true });
  }
  const say = w => speak(lang, w.text);
  const audioBtn = (w, big) => `<button class="say ${big ? 'big' : ''}" data-say title="Hear it (Space)">🔊</button>${big ? '' : ''}`;
  const roman = w => S.settings.roman && w.roman ? `<span class="roman">${esc(w.roman)}</span>` : '';
  const bindSay = (card, w) => { replay = () => say(w); $$('[data-say]', card).forEach(b => b.onclick = () => say(w)); $$('[data-slow]', card).forEach(b => b.onclick = () => speak(lang, w.text, true)) };

