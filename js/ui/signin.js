/* UI layer — the sign-in window (email link or 6-digit code). */
/* the sign-in window */
function signInModal() {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="card dlg" role="dialog" aria-modal="true" aria-labelledby="dlgT">
    <button class="x" data-close title="Close">✕</button>
    <p class="kicker">Cloud sync</p><h2 id="dlgT">Take your passport everywhere</h2>
    <p class="small">Sign in with your email and your miles, stamps and words follow you to every device. No password: we email you a sign-in link.</p>
    <form id="f1"><input class="type" type="email" id="em" required placeholder="you@example.com" autocomplete="email"><button class="btn big">Email me a sign-in link</button></form>
    <form id="f2" hidden><p>📬 Check your email and open the link <b>in this browser</b>. If the email shows a 6-digit code instead, type it here:</p>
      <input class="type" id="code" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code"><button class="btn">Sign in with the code</button></form>
    <p class="msg" id="msg" role="status"></p></div>`;
  document.body.appendChild(m);
  const close = () => m.remove(), msg = t => $('#msg', m).textContent = t;
  m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) close() };
  m.onkeydown = e => { if (e.key === 'Escape') close() };
  $('#em', m).focus();
  $('#f1', m).onsubmit = async e => {
    e.preventDefault(); const email = $('#em', m).value.trim(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('That email doesn’t look right.');
    msg('Sending…'); const err = await Cloud.sendLink(email);
    if (err) return msg(/rate|seconds|too many/i.test(err) ? 'Too many emails just now. Please wait a minute and try again.' : 'Could not send: ' + err);
    msg(''); $('#f1', m).hidden = true; $('#f2', m).hidden = false; $('#code', m).focus();
  };
  $('#f2', m).onsubmit = async e => {
    e.preventDefault(); msg('Checking…'); const err = await Cloud.verify($('#em', m).value.trim(), $('#code', m).value.trim());
    if (err) return msg('That code didn’t work. Use the newest email, or open its link.');
    close(); toast('☁ Signed in. Your progress is syncing.');
  };
}
