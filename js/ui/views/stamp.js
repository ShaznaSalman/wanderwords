/* UI layer — screen */
/* ================= stamps ================= */
let STAMP_N = 0;
function stamp(lang, unit, date, opts = {}) {
  const l = LANG(lang), u = UNITS.find(x => x.id === unit), id = 'sp' + (++STAMP_N);
  const rot = opts.rot ?? ((unit * 37 + l.col * 11) % 24 - 12), size = opts.size || 150;
  return `<svg class="stamp ${opts.cls || ''}" viewBox="0 0 160 160" width="${size}" height="${size}" style="--ink:${l.ink};transform:rotate(${rot}deg)" aria-label="${esc(l.city)} stamp: ${esc(u.title)}">
    <defs><path id="${id}t" d="M30,80 a50,50 0 1,1 100,0"/><path id="${id}b" d="M24,80 a56,56 0 0,0 112,0"/></defs>
    <circle cx="80" cy="80" r="74" class="ring"/><circle cx="80" cy="80" r="66" class="ring thin"/><circle cx="80" cy="80" r="40" class="ring dash"/>
    <text class="arc"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">${esc(l.city.toUpperCase())} · ${l.code}</textPath></text>
    <text class="arc sm"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${esc(u.title.toUpperCase())}</textPath></text>
    <text x="80" y="78" class="ico" text-anchor="middle">${u.icon}</text>
    <text x="80" y="100" class="date" text-anchor="middle">${esc(date || '')}</text></svg>`;
}
