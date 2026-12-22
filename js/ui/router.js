/* UI layer — the hash router: #/view/arg/arg → VIEWS[view](el, ...args) */
/* ---------- router ---------- */
const VIEWS = {}; let leave = [];
function go(h) { location.hash = '#/' + h }
function route() {
  leave.forEach(f => { try { f() } catch (e) {} }); leave = [];
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const name = parts[0] || 'board'; const view = VIEWS[name] || VIEWS.board;
  const main = $('#main'); main.innerHTML = ''; scrollTo(0, 0);
  const el = document.createElement('div'); el.className = 'view v-' + name; main.appendChild(el);
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === name || (a.dataset.v === 'board' && name === 'route')));
  document.body.dataset.view = name;
  view(el, ...parts.slice(1));
}
addEventListener('hashchange', route);
// redraw when the progress or the course changes underneath, but never in the middle of a lesson
const redraw = () => { if (!['fly', 'review', 'story'].includes(document.body.dataset.view)) route() };
Bus.on('state-replaced', redraw); Bus.on('content-changed', redraw);
