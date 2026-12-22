/* UI layer — screen */
/* ================= settings: goal, voices, cloud sync, backups, installing ================= */
VIEWS.settings = el => {
  el.innerHTML = `<div class="pagehead"><h1>Settings</h1></div>
    <section class="card settings" id="installCard"></section>
    <section class="card settings" id="cloudCard"></section>
    <section class="card settings"><h2>Learning</h2>
      <label>Daily goal <select id="goal">${[10, 30, 50, 80].map(g => `<option value="${g}" ${S.goal === g ? 'selected' : ''}>${g} miles a day${g === 10 ? ' (relaxed)' : g === 30 ? ' (steady)' : g === 50 ? ' (serious)' : ' (intense)'}</option>`).join('')}</select></label>
      <label>Speaking speed <input type="range" id="rate" min="0.5" max="1.2" step="0.1" value="${S.settings.rate}"> <span id="rateV">${S.settings.rate}</span></label>
      <label class="chk"><input type="checkbox" id="roman" ${S.settings.roman ? 'checked' : ''}> Show English letters under words written in another script</label>
      <label class="chk"><input type="checkbox" id="sfx" ${S.settings.sfx ? 'checked' : ''}> Sound effects</label>
      <label class="chk"><input type="checkbox" id="hearts" ${heartsOn() ? 'checked' : ''}> Hearts: each mistake in a stop costs a heart (turn off for no limits, e.g. with children)</label>
      <h3>Voices on this device</h3><div id="voices"></div>
      <h3>Your progress</h3>
      <div class="row"><button class="btn ghost" id="exp">⬇ Save a backup</button><label class="btn ghost">⬆ Open a backup<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="btn danger" id="reset">Start over</button></div>
      <p class="small">Your progress is saved in this browser only. Save a backup now and then, or to move to another computer.</p></section>`;
  const drawVoices = () => {
    $('#voices', el).innerHTML = LANGS.map(l => { const vs = voicesFor(l.id), cur = voiceFor(l.id);
      return `<div class="vrow"><span>${esc(l.name)}</span>${vs.length ? `<select data-v="${l.id}">${vs.map(v => `<option ${cur && cur.name === v.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select><button class="say" data-test="${l.id}">🔊</button>`
        : `<em>No ${esc(l.name)} voice in this browser. You can still learn with the text; to hear it, open Wanderwords in <b>Microsoft Edge</b>, which has voices for every language here (with the internet on).</em>`}</div>` }).join('');
  };
  drawVoices(); leave.push(Bus.on('voices', drawVoices));
  const drawCloud = () => {
    const c = $('#cloudCard', el); if (!c) return;
    if (typeof Cloud === 'undefined' || !Cloud.ready) { c.remove(); return }
    const u = Cloud.user, st = { ok: 'Synced ✓', syncing: 'Syncing…', offline: 'Offline: it will sync when you are back online', error: 'Could not reach the cloud. Your progress is safe here; try again later.' }[Cloud.status] || '';
    c.innerHTML = u ? `<h2>☁ Cloud sync</h2><p>Signed in as <b>${esc(u.email || '')}</b> · ${esc(st)}</p>
      <div class="row"><button class="btn ghost" id="cSync">↻ Sync now</button><button class="btn ghost" id="cOut">Sign out</button><button class="btn danger" id="cDel">Delete my cloud copy</button></div>
      <p class="small">Signing out keeps your progress on this computer. Deleting the cloud copy keeps it here too, and signs you out.</p>`
      : `<h2>☁ Cloud sync</h2><p>Sign in to keep your passport safe and use it on every device.</p><button class="btn big" id="cIn">Sign in with email</button>`;
    $('#cIn', c) && ($('#cIn', c).onclick = signInModal);
    $('#cSync', c) && ($('#cSync', c).onclick = () => Cloud.sync());
    $('#cOut', c) && ($('#cOut', c).onclick = async () => { await Cloud.signOut(); toast('Signed out. Your progress stays on this computer.') });
    $('#cDel', c) && ($('#cDel', c).onclick = async () => { if (!confirm('Delete your progress from the cloud? It stays on this computer.')) return; const err = await Cloud.deleteCloudCopy(); if (err) return toast('Could not delete: ' + err); await Cloud.signOut(); toast('Cloud copy deleted') });
  };
  drawCloud(); leave.push(Bus.on('cloud', drawCloud));
  const drawInstall = () => {
    const c = $('#installCard', el); if (!c) return;
    if (Pwa.installed || (!Pwa.canInstall && !Pwa.ios)) { c.hidden = true; return }
    c.hidden = false;
    c.innerHTML = `<h2>📲 Install Wanderwords</h2><p>Put it on your home screen or desktop like an app. It opens in its own window and works offline, even on a plane.</p>
      ${Pwa.canInstall ? '<button class="btn big" id="inst">Install the app</button>' : '<p class="small">On iPhone or iPad: tap the Share button, then <b>Add to Home Screen</b>.</p>'}`;
    $('#inst', c) && ($('#inst', c).onclick = () => Pwa.install());
  };
  drawInstall(); leave.push(Bus.on('install', drawInstall));
  $('#voices', el).onchange = e => { const s = e.target.closest('[data-v]'); if (s) { S.settings.voices[s.dataset.v] = s.value; save() } };
  $('#voices', el).onclick = e => { const b = e.target.closest('[data-test]'); if (b) { const w = unitWords(b.dataset.test, 1)[0]; speak(b.dataset.test, w.text) } };
  $('#goal', el).onchange = e => { S.goal = +e.target.value; save() };
  $('#rate', el).oninput = e => { S.settings.rate = +e.target.value; $('#rateV', el).textContent = e.target.value; save() };
  $('#roman', el).onchange = e => { S.settings.roman = e.target.checked; save() };
  $('#sfx', el).onchange = e => { S.settings.sfx = e.target.checked; save() };
  $('#hearts', el).onchange = e => { S.settings.hearts = e.target.checked; save() };
  $('#exp', el).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'wanderwords-backup-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) };
  $('#imp', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (typeof d !== 'object' || !d || typeof d.langs !== 'object') throw 0;
      if (!confirm('Replace your progress on this computer with this backup?')) return;
      S = Object.assign(DEF(), d); S.settings = Object.assign(DEF().settings, d.settings || {}); save(); toast('✓ Backup opened'); route();
    } catch (err) { toast('That file is not a Wanderwords backup') }
  };
  $('#reset', el).onclick = () => { if (confirm('Erase all your progress, stamps and settings on this computer? This cannot be undone.')) { S = DEF(); save(); toast('Fresh passport issued'); go('') } };
};
