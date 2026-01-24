/* UI layer — DOM helpers, the per-language look and toasts. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- per-language look: colour, script font, right-to-left ---------- */
const FONTS_LOADED = new Set(['Noto Sans JP', 'Noto Sans KR', 'Noto Naskh Arabic']);
function theme(el, l) {
  el.style.setProperty('--ink', l.ink); el.dataset.lang = l.id;
  if (l.rtl) el.dataset.rtl = ''; else delete el.dataset.rtl;
  if (l.font) {
    el.style.setProperty('--lfont', `'${l.font}'`);
    if (!FONTS_LOADED.has(l.font)) { FONTS_LOADED.add(l.font); const k = document.createElement('link'); k.rel = 'stylesheet';
      k.href = 'https://fonts.googleapis.com/css2?family=' + l.font.replace(/ /g, '+') + ':wght@500;700&display=swap'; document.head.appendChild(k) }
  }
}

/* ---------- toast ---------- */
// pic: a drawing to show beside it; to: a page it opens
function toast(msg, pic = '', to = '') {
  const t = document.createElement(to ? 'a' : 'div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; if (to) t.href = '#/' + to;
  if (pic) t.insertAdjacentHTML('afterbegin', pic);
  document.body.appendChild(t); setTimeout(() => t.classList.add('out'), pic ? 4500 : 2400); setTimeout(() => t.remove(), pic ? 5000 : 2900);
}

Bus.on('notice', m => toast(m));
