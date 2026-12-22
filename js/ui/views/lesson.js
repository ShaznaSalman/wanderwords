/* UI layer — screen */
/* ================= flying a lesson ================= */
function optionsFor(lang, w, n = 4) {
  const pool = shuffle(allWords(lang).filter(x => x.id !== w.id)).sort((a, b) => (b.unit === w.unit) - (a.unit === w.unit));
  const k = x => plain(x.text) || x.text.replace(/[\s?!.,、。]/g, ''), out = [w], seen = new Set([w.en.toLowerCase(), k(w)]);
  for (const x of pool) { if (out.length >= n) break; if (seen.has(x.en.toLowerCase()) || seen.has(k(x))) continue; seen.add(x.en.toLowerCase()); seen.add(k(x)); out.push(x) }
  return shuffle(out);
}
const QUIZ = ['choose', 'reverse', 'listen', 'type'];
function quizFor(w, i, types = QUIZ) {
  const ok = types.filter(t => !((t === 'type' || t === 'dictate') && w.text.includes('…')));
  return { t: (ok.length ? ok : ['reverse'])[(i + w.id) % (ok.length || 1)], w };
}
// a word's key for comparing tiles: no spaces or punctuation, any case
const tileKey = w => w.toLowerCase().replace(/[\s?!.,;:¿¡、。？！，؟،۔]/g, '');
// tiles from other sentences that are different words from this sentence's
function decoyTiles(lang, s, n) {
  return shuffle(UNITS.flatMap(u => unitSents(lang, u.id)).filter(x => x.id !== s.id).flatMap(x => x.tiles)
    .filter((t, i, a) => tileKey(t) && !s.tiles.some(x => tileKey(x) === tileKey(t)) && a.findIndex(y => tileKey(y) === tileKey(t)) === i)).slice(0, n);
}
// sentences that can have a word taken out: at least 2 tiles that are real words
const blankable = s => s.tiles.filter(t => tileKey(t)).length >= 2;

/* what each level of a stop asks of you. Level 1 learns, 2 uses, 3 produces without help, 4 is all of it under pressure */
function planLesson(lang, unit, mode, lvl = 1) {
  const steps = [];
  if (mode === 'review' || mode === 'practice' || mode === 'hard') {
    const ids = mode === 'review' ? dueWords(lang) : mode === 'hard' ? hardWords(lang) : Object.keys(L(lang).words).map(Number);
    shuffle(ids).slice(0, 12).forEach((id, i) => { const w = wordById(lang, id); if (w) steps.push(quizFor(w, i + Math.floor(Math.random() * 4))) });
    return steps;
  }
  const u = UNITS.find(x => x.id === unit), adv = !!u.adv, voice = !!voiceFor(lang);
  const words = unitWords(lang, unit), sents = unitSents(lang, unit), fresh = mode === 'new';
  const typed = w => !w.text.includes('…'), hasTalk = dialogueOf(lang, unit).some(x => x.who === 'B');
  if (lvl <= 1) {
    for (let g = 0; g < words.length; g += 4) {
      const grp = words.slice(g, g + 4);
      if (fresh) grp.forEach(w => steps.push({ t: 'intro', w }));
      if (grp.length >= 3) steps.push({ t: 'match', ws: grp });
      grp.forEach((w, i) => steps.push(quizFor(w, i + g)));
    }
    sents.forEach(s => steps.push({ t: 'build', s }));
    if (adv) sents.filter(blankable).slice(0, 1).forEach(s => steps.push({ t: 'fill', s }));
    if (hasTalk) steps.push({ t: 'talk', unit });
    if (canListen()) { const w = pick(words.filter(typed)); if (w) steps.push({ t: 'speak', w }) }
    shuffle(words).slice(0, 2).forEach(w => steps.push({ t: 'listen', w }));
    return steps;
  }
  if (lvl === 2) {
    for (let g = 0; g < words.length; g += 4) { const grp = words.slice(g, g + 4); if (grp.length >= 3) steps.push({ t: 'match', ws: grp }) }
    shuffle(words).forEach((w, i) => steps.push(quizFor(w, i, ['reverse', 'listen', 'type'])));
    sents.forEach(s => { if (blankable(s)) steps.push({ t: 'fill', s }); steps.push({ t: 'build', s }) });
    if (adv) sents.filter(blankable).forEach(s => steps.push({ t: 'fix', s }));
    if (hasTalk) steps.push({ t: 'talk', unit });
    return steps;
  }
  if (lvl === 3) {
    shuffle(words).forEach((w, i) => steps.push(quizFor(w, i, voice ? ['type', 'dictate', 'type'] : ['type'])));
    sents.forEach((s, i) => {
      steps.push({ t: 'translate', s });
      if (blankable(s)) steps.push({ t: i % 2 || adv ? 'fix' : 'fill', s });
      if (voice && (i === 0 || adv)) steps.push({ t: 'dictate', w: s });
    });
    if (hasTalk) steps.push({ t: 'talk', unit });
    return steps;
  }
  // level 4, legendary: everything, mixed, and harder
  shuffle(words).slice(0, 6).forEach((w, i) => steps.push(quizFor(w, i, voice ? ['type', 'dictate', 'reverse'] : ['type', 'reverse'])));
  sents.forEach(s => { steps.push({ t: 'translate', s }); if (blankable(s)) steps.push({ t: 'fix', s }); if (voice) steps.push({ t: 'dictate', w: s }) });
  const out = shuffle(steps); if (hasTalk) out.push({ t: 'talk', unit });
  return out;
}

// #/fly/lang/unit[/level]: with no level, the next level to play
VIEWS.fly = (el, lang, unit, lvl) => {
  if (!LANG(lang) || !UNITS.find(u => u.id === +unit)) return go('');
  const have = levelOf(lang, +unit), want = Math.min(4, Math.max(1, +lvl || Math.min(4, have + 1)));
  runLesson(el, lang, +unit, L(lang).done[+unit] ? 'again' : 'new', want);
};
VIEWS.review = (el, lang, kind) => {
  const l = LANG(lang); if (!l) return go('');
  if (kind === 'hard') {
    if (!hardWords(lang).length) { el.innerHTML = `<section class="empty card"><h2>🎯 No hard words</h2><p>Words you get wrong come here, so you can practise just those. Nothing yet: nice flying!</p><a class="btn" href="#/route/${lang}">Back to the route</a></section>`; return }
    return runLesson(el, lang, 0, 'hard');
  }
  if (!learned(lang)) { el.innerHTML = `<section class="empty card"><h2>🛂 Nothing to declare</h2><p>Learn some words on your first stop, then they'll come back here for review.</p><a class="btn" href="#/fly/${lang}/1">Fly stop 1</a></section>`; return }
  if (!dueWords(lang).length) {
    el.innerHTML = `<section class="empty card"><h2>🛂 Nothing to declare today</h2><p>Every word in your bag is fresh. Words come back for review after 1, 2, 4, 8, 16 and 32 days, so you remember them for good.</p>
      ${heartsOn() && hearts() < HEARTS ? `<p class="note">${ICON.heart} Practising wins back a heart.</p>` : ''}
      <div class="row"><a class="btn" id="prac">Practise anyway</a><a class="btn ghost" href="#/route/${lang}">Back to the route</a></div></section>`;
    $('#prac', el).onclick = () => { el.innerHTML = ''; runLesson(el, lang, 0, 'practice') }; return;
  }
  runLesson(el, lang, 0, 'review');
};

// you ran out of hearts (or are out before starting): practise, wait, or turn hearts off
function outOfHearts(el, lang) {
  el.innerHTML = `<section class="empty card nohearts"><div class="bigheart">${ICON.heartEmpty}</div><h2>Out of hearts</h2>
    <p>Hearts stop you rushing: each mistake in a stop costs one. Practising words you know wins one back, and one comes back by itself every 30 minutes.</p>
    <p class="small">Next heart in <b>${fmtWait(nextHeartIn())}</b>.</p>
    <div class="row c"><a class="btn big" href="#/review/${lang}">Practise to win a heart</a><a class="btn ghost" href="#/route/${lang}">Back to the route</a></div>
    <p class="small">Learning with children, or just want no limits? You can turn hearts off in <a href="#/settings">Settings</a>.</p></section>`;
}

function runLesson(el, lang, unit, mode, lvl = 1) {
  const l = LANG(lang); if (!l || (unit && !UNITS.find(u => u.id === unit))) return go('');
  const P = L(lang), stopLesson = mode === 'new' || mode === 'again', legend = stopLesson && lvl === 4;
  if (stopLesson && unit > 1 && !P.done[unit - 1] && !P.done[unit]) { toast('🔒 Land the stop before this one first'); return go('route/' + lang) }
  if (stopLesson && lvl > levelOf(lang, unit) + 1) { toast(`🔒 Finish level ${lvl - 1} first`); return go('route/' + lang) }
  if (stopLesson && heartsOn() && !hearts()) { theme(el, l); return outOfHearts(el, lang) }
  S.cur = lang; save();
  const st = { steps: planLesson(lang, unit, mode, lvl), i: 0, right: 0, wrong: 0, again: new Set(), miles: 0, run: 0, best: 0 };
  if (!st.steps.length) return go('route/' + lang);
  const u = UNITS.find(x => x.id === unit);
  const LIMIT = 3; let left = legend ? st.steps.length * 25 + 60 : 0, timer = null, over = false;
  theme(el, l);
  const title = mode === 'review' ? '🛂 Customs check' : mode === 'practice' ? '🛂 Practice' : mode === 'hard' ? '🎯 Hard words' : `${u.icon} ${esc(u.title)}`;
  el.innerHTML = `
    <div class="flybar ${legend ? 'legendbar' : ''}"><a class="x" href="#/route/${lang}" title="Leave this lesson (Esc)">✕</a>
      <div class="track"><i id="trk"></i><span class="pl" id="pl">✈</span></div>
      <span class="face" style="--bg:${hostBg(lang)}">${hostPic(lang)}</span><span class="flyname">${title}${stopLesson ? `<small class="lvtag ${legend ? 'gold' : ''}">${legend ? ICON.crown : ''}Level ${lvl} · ${LEVELS[lvl - 1].name}</small>` : ''}</span>
      <span class="flystat" id="fstat"></span></div>
    <div class="stage" id="stage"></div>
    <div class="foot" id="foot"><div class="fb" id="fb"></div><button class="btn big" id="go">Check</button></div>`;
  const stage = $('#stage', el), foot = $('#foot', el), btn = $('#go', el), fb = $('#fb', el), fstat = $('#fstat', el);
  let answer = null, phase = 'check', replay = null;

  // the right of the bar: hearts in a stop; mistakes left and the clock in a legendary round
  function drawStat() {
    if (legend) fstat.innerHTML = `<span class="tries" title="Mistakes left">${Array.from({ length: LIMIT }, (_, i) => i < LIMIT - st.wrong ? ICON.heart : ICON.heartEmpty).join('')}</span><span class="clock ${left <= 30 ? 'low' : ''}" title="Time left">${ICON.clock}${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`;
    else if (stopLesson) fstat.innerHTML = heartRow();
  }
  if (legend) { timer = setInterval(() => { if (over) return; left--; drawStat(); if (left <= 0) fail('time') }, 1000); leave.push(() => clearInterval(timer)) }
  drawStat();

  const progress = () => { const p = st.i / st.steps.length * 100; $('#trk', el).style.width = p + '%'; $('#pl', el).style.left = p + '%' };
  const setReady = on => { btn.disabled = !on };
  // every right or wrong answer is counted here: memory, the combo, hearts, quests
  function scored(ok, w, kind) {
    if (ok) {
      st.right++; st.run++; st.best = Math.max(st.best, st.run); questTick('combo', st.run);
      if (kind === 'listen' || kind === 'dictate') questTick('listen');
    } else {
      st.wrong++; st.run = 0;
      if (stopLesson && !legend) loseHeart();
    }
    if (w && typeof w.id === 'number') mark(lang, w.id, ok);
    drawStat();
  }
  // w: the word or sentence asked about (counted), null (counted, no word), or left out (not counted, e.g. matching)
  function result(ok, msg, w) {
    phase = 'next'; foot.className = 'foot ' + (ok ? 'good' : 'bad'); btn.disabled = false; btn.textContent = 'Continue';
    const s = st.steps[st.i];
    if (w !== undefined) {
      scored(ok, w, s.t);
      if (ok) st.miles += 2;
      else if (w && typeof w.id === 'number' && !st.again.has(w.id) && !legend) { st.again.add(w.id); st.steps.push(quizFor(w, st.steps.length)) }
    }
    fb.innerHTML = msg + (ok && w !== undefined && st.run >= 5 && st.run % 5 === 0 ? ` <span class="combo">${ICON.flame}${st.run} in a row!</span>` : ''); sfx(ok ? 'ok' : 'no');
  }
  const correctLine = w => `<b>${esc(w.text)}</b>${w.roman ? ` <i>${esc(w.roman)}</i>` : ''} · ${esc(w.en)}`;
  function next() {
    if (over) return;
    if (phase === 'check' && answer) { answer(); return }
    if (legend && st.wrong > LIMIT) return fail('mistakes');
    if (stopLesson && !legend && heartsOn() && !hearts()) return fail('hearts');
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
  const audioBtn = (w, big) => `<button class="say ${big ? 'big' : ''} ${voiceFor(lang) ? '' : 'novoice'}" data-say title="Hear it (Space)">🔊</button>`;
  const roman = w => S.settings.roman && w.roman ? `<span class="roman">${esc(w.roman)}</span>` : '';
  const bindSay = (card, w) => { replay = () => say(w); $$('[data-say]', card).forEach(b => b.onclick = () => say(w)); $$('[data-slow]', card).forEach(b => b.onclick = () => speak(lang, w.text, true)) };

  function choices(card, opts, label, isRight, w) {
    const box = document.createElement('div'); box.className = 'opts';
    box.innerHTML = opts.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd>${label(o)}</button>`).join('');
    card.appendChild(box); let chosen = -1;
    box.onclick = e => { const b = e.target.closest('.opt'); if (!b || phase !== 'check') return; chosen = +b.dataset.i; $$('.opt', box).forEach(x => x.classList.toggle('sel', x === b)); setReady(true); sfx('tap') };
    answer = () => {
      if (chosen < 0) return; const ok = isRight(opts[chosen]);
      $$('.opt', box).forEach((x, i) => { x.disabled = true; if (isRight(opts[i])) x.classList.add('right'); else if (i === chosen) x.classList.add('wrong') });
      if (!ok || st.steps[st.i].t !== 'listen') say(w);
      result(ok, ok ? pick(['Nice landing!', 'Smooth!', 'Spot on!', 'Correct!']) + ' ' + correctLine(w) : 'Not quite. ' + correctLine(w), w);
    };
  }
  // a text box with the language's accent buttons; Enter checks
  function typeBox(card, placeholder) {
    const cjk = NONLATIN(lang);
    card.insertAdjacentHTML('beforeend', `<input class="type" id="ans" dir="auto" autocomplete="off" spellcheck="false" lang="${l.tts}" placeholder="${esc(placeholder || (cjk ? l.native + ' or English letters' : 'Type your answer'))}">
      ${cjk ? '' : `<div class="accents">${[...new Set((l.accents || '').split(''))].map(c => `<button class="tile sm" data-c="${c}">${c}</button>`).join('')}</div>`}`);
    const inp = $('#ans', card);
    inp.oninput = () => setReady(inp.value.trim().length > 0);
    inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) { e.preventDefault(); e.stopPropagation(); next() } };
    $$('.accents [data-c]', card).forEach(b => b.onclick = () => { const p = inp.selectionStart ?? inp.value.length; inp.value = inp.value.slice(0, p) + b.dataset.c + inp.value.slice(inp.selectionEnd ?? p); inp.focus(); inp.setSelectionRange(p + 1, p + 1); setReady(true) });
    return inp;
  }
  // check typed text against a word or a whole sentence; a sentence with one small slip still counts
  function judge(typed, w) {
    const r = check(lang, typed, w);
    if (r !== 'no' || NONLATIN(lang) || !w.tiles) return r;
    return similar(plain(typed), plain(w.text)) >= 0.9 ? 'typo' : 'no';
  }
  const verdict = (r, w) => r === 'ok' ? 'Correct! ' + correctLine(w) : r === 'accent' ? 'Right, but mind the accents: ' + correctLine(w) : r === 'typo' ? 'Almost! Watch the spelling: ' + correctLine(w) : 'Not quite. ' + correctLine(w);
  const sentLine = s => `<b>${esc(s.text)}</b>${s.roman ? ` <i>${esc(s.roman)}</i>` : ''}`;

  const STEPS = {
    intro(card, { w }) {
      card.innerHTML = `<p class="kicker">New word for your bag</p>
        <div class="wordbig">${esc(w.text)}</div>${roman(w)}
        <p class="mean">${esc(w.en)}</p>
        <div class="row c">${audioBtn(w)}<button class="say" data-slow title="Slowly">🐢</button></div>
        ${note(lang, w) ? `<p class="note">💡 ${esc(note(lang, w))}</p>` : ''}`;
      bindSay(card, w); setTimeout(() => say(w), 250);
      phase = 'next'; btn.textContent = 'Got it'; btn.disabled = false;
    },
    choose(card, { w }) {
      card.innerHTML = `<p class="kicker">What does this mean?</p><div class="prompt"><button class="say big" data-say>🔊</button><div><div class="wordmid">${esc(w.text)}</div>${roman(w)}</div></div>`;
      bindSay(card, w); setTimeout(() => say(w), 200);
      choices(card, optionsFor(lang, w), o => esc(o.en), o => o.en === w.en, w);
    },
    reverse(card, { w }) {
      card.innerHTML = `<p class="kicker">How do you say…</p><div class="prompt"><div class="wordmid en">“${esc(w.en)}”</div></div>`;
      choices(card, optionsFor(lang, w), o => `${esc(o.text)}${S.settings.roman && o.roman ? `<small>${esc(o.roman)}</small>` : ''}`, o => o.text === w.text, w);
    },
    listen(card, s) {
      const { w } = s;
      if (!voiceFor(lang)) { s.t = 'choose'; card.className = 'card q q-choose'; return STEPS.choose(card, s) }
      card.innerHTML = `<p class="kicker">Listen. Which one did you hear?</p><div class="prompt"><button class="say huge" data-say>🔊</button><button class="say" data-slow title="Slowly">🐢</button></div>`;
      bindSay(card, w); setTimeout(() => say(w), 200);
      choices(card, optionsFor(lang, w), o => `${esc(o.text)}${S.settings.roman && o.roman ? `<small>${esc(o.roman)}</small>` : ''}`, o => o.text === w.text, w);
    },
    type(card, { w }) {
      card.innerHTML = `<p class="kicker">Write this in ${esc(l.name)}</p><div class="prompt"><div class="wordmid en">“${esc(w.en)}”</div></div>`;
      const inp = typeBox(card);
      answer = () => { const r = judge(inp.value, w); inp.disabled = true; say(w); result(r !== 'no', verdict(r, w), w) };
    },
    // translate a whole sentence by typing it
    translate(card, { s }) {
      card.innerHTML = `<p class="kicker">Translate this sentence</p><div class="prompt"><span class="face" style="--bg:${hostBg(lang)}">${hostPic(lang)}</span><div class="wordmid en">“${esc(s.en)}”</div></div>`;
      const inp = typeBox(card, `Write it in ${l.name}`);
      answer = () => { const r = judge(inp.value, s); inp.disabled = true; speak(lang, s.text); if (r !== 'no') st.miles += 2; result(r !== 'no', verdict(r, s), null) };
    },
    // write down what you hear: a word or a whole sentence
    dictate(card, x) {
      const { w } = x;
      if (!voiceFor(lang)) { if (w.tiles) { x.t = 'translate'; x.s = w } else x.t = 'type'; card.className = 'card q q-' + x.t; return STEPS[x.t](card, x) }
      card.innerHTML = `<p class="kicker">Write down what you hear</p><div class="prompt"><button class="say huge" data-say title="Hear it (Space)">🔊</button><button class="say" data-slow title="Slowly">🐢</button></div>`;
      bindSay(card, w); setTimeout(() => say(w), 250);
      const inp = typeBox(card, NONLATIN(lang) ? `${l.native} or English letters` : 'Type what you hear');
      answer = () => { const r = judge(inp.value, w); inp.disabled = true; if (r !== 'no') st.miles += 1; result(r !== 'no', verdict(r, w), w.tiles ? null : w) };
    },
    // fill in the missing word: one word of a sentence is gone, pick it
    fill(card, x) {
      const { s } = x, spots = s.tiles.map((t, i) => tileKey(t) ? i : -1).filter(i => i >= 0), gap = x.gap ?? (x.gap = pick(spots));
      const wrongs = x.wrongs || (x.wrongs = decoyTiles(lang, s, 3));
      if (wrongs.length < 2) { x.t = 'build'; card.className = 'card q q-build'; return STEPS.build(card, x) }
      const opts = shuffle([s.tiles[gap], ...wrongs]), sep = l.nospace ? '' : ' ';
      card.innerHTML = `<p class="kicker">Fill in the missing word</p><p class="mean">“${esc(s.en)}”</p>
        <div class="gapline" dir="auto">${s.tiles.map((t, i) => i === gap ? '<span class="gap" id="gap">&nbsp;</span>' : `<span>${esc(t)}</span>`).join(sep)}</div>`;
      const box = document.createElement('div'); box.className = 'opts row2';
      box.innerHTML = opts.map((o, i) => `<button class="opt" data-i="${i}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join(''); card.appendChild(box);
      let chosen = -1;
      box.onclick = e => { const b = e.target.closest('.opt'); if (!b || phase !== 'check') return; chosen = +b.dataset.i; $$('.opt', box).forEach(y => y.classList.toggle('sel', y === b)); $('#gap', card).textContent = opts[chosen]; setReady(true); sfx('tap') };
      answer = () => {
        const ok = tileKey(opts[chosen]) === tileKey(s.tiles[gap]);
        $$('.opt', box).forEach((y, i) => { y.disabled = true; if (tileKey(opts[i]) === tileKey(s.tiles[gap])) y.classList.add('right'); else if (i === chosen) y.classList.add('wrong') });
        $('#gap', card).textContent = s.tiles[gap]; $('#gap', card).classList.add(ok ? 'right' : 'wrong'); speak(lang, s.text);
        if (ok) st.miles += 1;
        result(ok, (ok ? 'Yes! ' : 'Not quite. ') + sentLine(s), null);
      };
    },
    // spot the mistake: one word of the sentence has been swapped for a wrong one; tap it
    fix(card, x) {
      const { s } = x, spots = s.tiles.map((t, i) => tileKey(t) ? i : -1).filter(i => i >= 0), bad = x.bad ?? (x.bad = pick(spots));
      const wrong = x.wrong ?? (x.wrong = decoyTiles(lang, s, 1)[0]);
      if (!wrong) { x.t = 'build'; card.className = 'card q q-build'; return STEPS.build(card, x) }
      const shown = s.tiles.map((t, i) => i === bad ? wrong : t), sep = l.nospace ? '' : ' ';
      card.innerHTML = `<p class="kicker">Spot the mistake</p><p class="mean">It should mean: “${esc(s.en)}”</p>
        <p class="small">One word is wrong. Tap it.</p><div class="gapline fixline" dir="auto">${shown.map((t, i) => tileKey(t) ? `<button class="tile" data-i="${i}">${esc(t)}</button>` : `<span>${esc(t)}</span>`).join(sep)}</div>`;
      let chosen = -1;
      card.onclick = e => { const b = e.target.closest('.tile[data-i]'); if (!b || phase !== 'check') return; chosen = +b.dataset.i; $$('.tile[data-i]', card).forEach(y => y.classList.toggle('sel', y === b)); setReady(true); sfx('tap') };
      answer = () => {
        const ok = chosen === bad;
        $$('.tile[data-i]', card).forEach(y => { y.disabled = true; if (+y.dataset.i === bad) { y.classList.add('wrongword'); y.innerHTML = `<s>${esc(wrong)}</s> ${esc(s.tiles[bad])}` } else if (+y.dataset.i === chosen) y.classList.add('wrong') });
        speak(lang, s.text); if (ok) st.miles += 1;
        result(ok, (ok ? 'Sharp eyes! ' : `Not that one: “${esc(wrong)}” was the mistake. `) + sentLine(s), null);
      };
    },
    match(card, { ws }) {
      card.innerHTML = `<p class="kicker">Match the pairs</p><div class="match"><div class="col" id="mL"></div><div class="col" id="mR"></div></div>`;
      const L1 = shuffle(ws), R1 = shuffle(ws);
      $('#mL', card).innerHTML = L1.map(w => `<button class="tile m" data-id="${w.id}">${esc(w.text)}</button>`).join('');
      $('#mR', card).innerHTML = R1.map(w => `<button class="tile m" data-id="${w.id}">${esc(w.en)}</button>`).join('');
      let sel = null, left = ws.length, slips = 0;
      card.onclick = e => {
        const b = e.target.closest('.tile.m'); if (!b || b.classList.contains('gone')) return;
        const side = b.parentElement.id;
        if (side === 'mL') speak(lang, wordById(lang, +b.dataset.id).text);
        if (!sel || sel.parentElement.id === side) { $$('.tile.m.sel', card).forEach(x => x.classList.remove('sel')); sel = b; b.classList.add('sel'); return }
        if (wordById(lang, +sel.dataset.id).text === wordById(lang, +b.dataset.id).text) { [sel, b].forEach(x => { x.classList.remove('sel'); x.classList.add('gone') }); sfx('ok'); sel = null; if (!--left) { st.miles += 3; result(true, slips ? `All matched, with ${slips} slip${slips > 1 ? 's' : ''}.` : 'All matched — perfect!') } }
        else { slips++; sfx('no'); [sel, b].forEach(x => { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake', 'sel'), 400) }); sel = null }
      };
    },
    build(card, { s }) {
      const others = decoyTiles(lang, s, 2);
      card.innerHTML = `<p class="kicker">Build the sentence</p><div class="prompt"><div class="wordmid en">“${esc(s.en)}”</div></div>
        <div class="lineup" id="ans"></div><div class="bank" id="bank">${shuffle([...s.tiles, ...others]).map((t, i) => `<button class="tile" data-k="${i}">${esc(t)}</button>`).join('')}</div>`;
      const ans = $('#ans', card), bank = $('#bank', card);
      card.onclick = e => { const b = e.target.closest('.tile'); if (!b || phase !== 'check') return; sfx('tap'); (b.parentElement === bank ? ans : bank).appendChild(b); setReady(ans.children.length > 0) };
      answer = () => {
        const got = $$('.tile', ans).map(b => b.textContent), ok = got.join('|') === s.tiles.join('|');
        speak(lang, s.text); $$('.tile', card).forEach(b => b.disabled = true);
        if (ok) st.miles += 2;
        result(ok, (ok ? 'Perfect sentence! ' : 'Not quite. ') + sentLine(s), null);
      };
    },
    talk(card, { unit }) {
      // a short conversation: they say their line, you pick your reply
      const d = dialogueOf(lang, unit), mine = new Set(d.map(x => x.text));
      const pool = UNITS.flatMap(u => [...unitWords(lang, u.id).filter(w => w.phrase || u.id === unit), ...unitSents(lang, u.id)]).filter(x => x.text && !x.text.includes('…') && !mine.has(x.text));
      card.innerHTML = `<p class="kicker">💬 A conversation · you are the traveller</p><div class="chat" id="chat"></div><div class="opts talkopts" id="topts"></div>`;
      const chat = $('#chat', card), box = $('#topts', card); fb.textContent = 'Listen, then pick what you would say.';
      let i = 0, slips = 0;
      const bubble = (x, cls) => { const b = document.createElement('div'); b.className = 'bub ' + cls; b.innerHTML = `<span class="face" style="--bg:${cls === 'them' ? hostBg(lang) : CLOTH.saffron}">${cls === 'them' ? hostPic(lang) : myPic()}</span><button class="say" title="Hear it again">🔊</button><div><b>${esc(x.text)}</b>${x.roman && S.settings.roman ? `<i>${esc(x.roman)}</i>` : ''}<small>${esc(x.en)}</small></div>`;
        b.querySelector('.say').onclick = () => speak(lang, x.text, false, cls === 'them' ? 0.8 : 1.25); chat.appendChild(b); b.scrollIntoView?.({ block: 'nearest' }) };
      const step = () => {
        box.innerHTML = ''; window.__talkWant = null;
        if (i >= d.length) {
          st.miles += 3;
          return result(true, slips ? `Conversation done, with ${slips} slip${slips > 1 ? 's' : ''}. Listen to it again any time under 💬 Conversations.` : 'Conversation done — you sounded like a local!', null);
        }
        const x = d[i];
        if (x.who === 'A') { bubble(x, 'them'); let moved = false; const on = () => { if (moved) return; moved = true; i++; setTimeout(step, 250) }; speak(lang, x.text, false, 0.8, on); setTimeout(on, 1600 + x.text.length * 60); return }
        const seen = new Set([x.text]), opts = [x];
        for (const y of shuffle(pool)) { if (opts.length >= 3) break; if (seen.has(y.text)) continue; seen.add(y.text); opts.push(y) }
        const order = shuffle(opts); window.__talkWant = x.text;
        box.innerHTML = `<p class="kicker">Your reply:</p>` + order.map((o, k) => `<button class="opt" data-k="${k}"><kbd>${k + 1}</kbd>${esc(o.text)}${S.settings.roman && o.roman ? `<small>${esc(o.roman)}</small>` : ''}</button>`).join('');
        box.onclick = e => {
          const b = e.target.closest('.opt'); if (!b || phase !== 'check') return; const o = order[+b.dataset.k];
          if (o.text !== x.text) { slips++; sfx('no'); b.classList.add('shake', 'wrong'); b.disabled = true; if (x.id) mark(lang, x.id, false); return }
          sfx('ok'); if (x.id) mark(lang, x.id, true); st.miles += 2; box.innerHTML = ''; bubble(x, 'me'); speak(lang, x.text, false, 1.25); i++; setTimeout(step, 900);
        };
      };
      step();
    },
    speak(card, { w }) {
      card.innerHTML = `<p class="kicker">Say it out loud</p><div class="wordbig">${esc(w.text)}</div>${roman(w)}<p class="mean">${esc(w.en)}</p>
        <div class="row c"><button class="say" data-say>🔊</button><button class="btn mic" id="mic">🎤 Tap and speak</button></div>
        <p class="heard" id="heard"></p><button class="link" id="skip">I can't talk right now — skip</button>`;
      bindSay(card, w);
      const R = window.SpeechRecognition || window.webkitSpeechRecognition;
      $('#skip', card).onclick = () => { phase = 'next'; next() };
      $('#mic', card).onclick = () => {
        let rec; try { rec = new R() } catch (e) { return toast('The microphone is not available') }
        rec.lang = l.tts; rec.maxAlternatives = 5; rec.interimResults = false;
        $('#mic', card).textContent = '🎙 Listening…'; $('#mic', card).classList.add('on');
        rec.onresult = e => {
          const alts = [...e.results[0]].map(a => a.transcript), want = NONLATIN(lang) ? w.text.replace(/\s/g, '') : plain(w.text);
          const best = Math.max(...alts.map(a => similar(NONLATIN(lang) ? a.replace(/\s/g, '') : plain(a), want)));
          $('#heard', card).textContent = 'I heard: “' + alts[0] + '”';
          // speaking never costs a heart: microphones mishear
          const ok = best >= 0.7; if (ok) st.miles += 3;
          result(ok, ok ? 'Great pronunciation! ' + correctLine(w) : 'Close — try saying it a bit slower next time. ' + correctLine(w));
        };
        rec.onerror = ev => { $('#mic', card).textContent = '🎤 Tap and speak'; $('#mic', card).classList.remove('on'); $('#heard', card).textContent = ev.error === 'not-allowed' ? 'The microphone is blocked. Allow it in the browser, or skip.' : 'I didn\'t catch that. Try again, or skip.' };
        rec.onend = () => { $('#mic', card)?.classList.remove('on') };
        rec.start();
      };
    }
  };

  // the lesson stops early: out of hearts, too many mistakes in a legendary round, or out of time
  function fail(why) {
    if (over) return; over = true; clearInterval(timer); foot.remove(); sfx('no');
    const keep = Math.round(st.miles / 2);
    if (keep) addXp(keep); else save();
    if (why === 'hearts') return outOfHearts(stage, lang);
    stage.innerHTML = `<div class="card landed failed"><div class="landhost" style="--bg:${hostBg(lang)}">${hostPic(lang)}</div>
      <h2>${why === 'time' ? 'Out of time!' : 'Too many mistakes'}</h2>
      <p>A legendary round allows ${LIMIT} mistakes and has a clock. You got ${st.right} right${keep ? ` and keep ${keep} miles` : ''}. Have another go: it gets easier every time.</p>
      <div class="row c"><button class="btn big" id="again">Try again</button><a class="btn ghost" href="#/route/${lang}">Back to the route</a></div></div>`;
    $('#again', stage).onclick = () => { leave.forEach(f => { try { f() } catch (x) {} }); leave = []; el.innerHTML = ''; runLesson(el, lang, unit, mode, 4) };
  }

  function finish() {
    over = true; clearInterval(timer);
    const first = stopLesson && !P.done[unit], before = stopLesson ? levelOf(lang, unit) : 0, levelUp = stopLesson && lvl > before;
    const total = st.right + st.wrong, acc = total ? Math.round(st.right / total * 100) : 100;
    const bonus = (stopLesson ? 10 + (lvl - 1) * 4 : 5) + (legend ? 10 + Math.floor(left / 10) : 0);
    if (stopLesson) setLevel(lang, unit, lvl);
    if (mode === 'hard') earn('tough');
    let heartBack = false;
    if (!stopLesson && heartsOn() && hearts() < HEARTS) { gainHeart(); heartBack = true }
    questTick('lessons'); if (!st.wrong) questTick('perfect');
    if (stopLesson && lvl >= 2) questTick('level');
    if (!stopLesson) questTick('review');
    addXp(st.miles + bonus);
    const nextU = UNITS.find(x => !P.done[x.id]), now = levelOf(lang, unit);
    sfx('done'); if (first || (legend && levelUp)) setTimeout(() => sfx('stamp'), 650);
    foot.remove();
    const nextLvl = stopLesson && lvl < 4 ? lvl + 1 : 0;
    const head = first ? 'Stamped! You landed in ' + esc(u.title) : legend ? (levelUp ? 'Legendary!' : 'Legendary again!') : stopLesson ? (levelUp ? `Level ${lvl} done!` : 'Smooth flight!') : mode === 'hard' ? 'Hard words, tamed!' : 'Customs cleared!';
    const goNext = first && nextU ? `<a class="btn big" href="#/fly/${lang}/${nextU.id}">Next stop: ${nextU.icon} ${esc(nextU.title)}</a>` : nextLvl && levelUp ? `<a class="btn big" href="#/fly/${lang}/${unit}/${nextLvl}">Level ${nextLvl}: ${LEVELS[nextLvl - 1].name}</a>` : '';
    stage.innerHTML = `<div class="card landed ${first ? 'first' : ''} ${legend ? 'gold' : ''}">
      ${first ? `<div class="stampin">${stamp(lang, unit, new Date().toLocaleDateString(), { size: 190 })}</div>` : legend && levelUp ? `<div class="stampin goldstamp">${stamp(lang, unit, 'LEGENDARY', { size: 190 })}</div>` : ''}<div class="landhost" style="--bg:${hostBg(lang)}">${hostPic(lang)}</div>
      <h2>${head}</h2>
      ${stopLesson ? `<div class="lvdone"><span class="sdot" style="--ink:${l.ink}">${levelRing(now)}<i>${u.icon}</i></span><p>${now >= 4 ? 'All 4 levels: this stop is legendary.' : `Level ${now} of 4 for this stop.`}${storyDone(lang, unit) ? '' : ` Its story is open now: <a href="#/story/${lang}/${unit}">read it</a>.`}</p></div>` : ''}
      <div class="landstats"><div><b>+${st.miles + bonus}</b><span>miles</span></div><div><b>${acc}%</b><span>accuracy</span></div><div><b>${st.best}</b><span>best run</span></div><div><b>${learned(lang)}</b><span>words in your bag</span></div></div>
      ${heartBack ? `<p class="note">${ICON.heart} You won back a heart. You have ${hearts()} of ${HEARTS}.</p>` : ''}
      <div class="row c">${goNext}<a class="btn ${goNext ? 'ghost' : 'big'}" href="#/route/${lang}">Back to the route</a></div>
      ${!nextU && first ? `<p class="note">🎉 You've landed every stop on the ${esc(l.name)} route. Customs check keeps your words fresh.</p>` : ''}</div>
      ${questCard(true)}`;
    bindQuests(stage);
  }

  const onKey = e => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { go('route/' + lang); return }
    if (e.key === 'Enter' && !btn.disabled && btn.isConnected) { e.preventDefault(); next(); return }
    if (e.key === ' ' && replay) { e.preventDefault(); replay(); return }
    const n = +e.key; if (n >= 1 && n <= 4) $$('.opt', stage)[n - 1]?.click();
  };
  addEventListener('keydown', onKey); leave.push(() => removeEventListener('keydown', onKey));
  progress(); show();
}
