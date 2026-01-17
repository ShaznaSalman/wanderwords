/* DOMAIN layer — checking typed and spoken answers, kindly. */
/* ---------- answer checking ---------- */
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/[¿¡!?.,;:'’"«»、。…\-ʿʾ]/g, ' ').replace(/\s+/g, ' ').trim();
// forgiving about long vowels and how people usually type them (aa/a, ee/ii/i, oo/uu/u, ou/o)
const romanKey = s => plain(s).replace(/\s/g, '').replace(/ou/g, 'o').replace(/aa/g, 'a').replace(/ee|ii/g, 'i').replace(/oo|uu/g, 'u').replace(/w/g, 'v');
const loose = s => plain(s).replace(/^(le|la|les|l|el|los|las|der|die|das|il|lo|gli|un|une|una|uno|ein|eine|einen|o|a|os|as|um|uma)\s+/, '');
// returns 'ok' | 'accent' (right but missing accents) | 'no'
function check(lang, typed, w) {
  const t = typed.trim(); if (!t) return 'no';
  if (NONLATIN(lang)) {
    const bare = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[\s?!.,、。？！，؟،۔\u064B-\u0652]/g, '');
    if (bare(t) === bare(w.text)) return 'ok';
    return romanKey(t) === romanKey(w.roman) ? 'ok' : 'no';
  }
  const exact = s => s.toLowerCase().replace(/[¿¡!?.,;:’'"]/g, ' ').replace(/\s+/g, ' ').trim();
  if (exact(t) === exact(w.text)) return 'ok';
  if (plain(t) !== plain(w.text) && loose(t) !== loose(w.text)) return 'no';
  // same letters: right, but say so if the accents (é, ñ, ü, ß…) were left out
  const bare = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  return bare(exact(w.text)) !== exact(w.text) && bare(exact(t)) === exact(t) ? 'accent' : 'ok';
}
// how alike two strings are (0 to 1), for the speaking exercise
function similar(a, b) {
  if (!a || !b) return 0; const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}
