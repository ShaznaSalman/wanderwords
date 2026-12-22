/* UI layer — flowers, leaves, and the badges as sewn-on patches. */
const FLORA = (() => {
  const C = CLOTH, G = '#2f7a5a', G2 = '#1d5b4a';
  const svg = (s, box = '0 0 100 100') => `<svg class="flora" viewBox="${box}" aria-hidden="true">${s}</svg>`;
  const ring = (n, f) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n} 50 50)">${f(i)}</g>`).join('');
  const twig = (c, n = 4) => li('M50 98Q46 50 54 8', c, 3) + Array.from({ length: n }, (_, i) => { const y = 82 - i * 20; return pa(`M49 ${y}Q28 ${y - 4} 20 ${y - 22}Q42 ${y - 24} 49 ${y}Z`, c) + pa(`M50 ${y - 6}Q72 ${y - 10} 80 ${y - 28}Q58 ${y - 30} 50 ${y - 6}Z`, c) }).join('');
  return {
    sun: svg(ring(12, i => pa('M50 50L41 18Q50 2 59 18Z', i % 2 ? C.coral : '#f2735c')) + ci(50, 50, 17, C.saffron) + ring(8, () => ci(50, 40, 2, C.plum)) + ci(50, 50, 4, C.plum)),
    protea: svg(li('M50 98V70', G, 5) + pa('M50 76Q8 74 10 30Q26 34 32 46Q34 18 50 8Q66 18 68 46Q74 34 90 30Q92 74 50 76Z', C.coral) + pa('M50 76Q26 66 32 34Q44 42 50 56Q56 42 68 34Q74 66 50 76Z', '#f58f78') + pa('M50 76Q38 60 50 30Q62 60 50 76Z', C.cream) + li('M44 60L40 48M50 58V42M56 60L60 48', C.plum, 2)),
    tulip: svg(li('M50 98Q52 76 50 56', G, 4.5) + pa('M50 88Q30 84 26 62Q46 66 50 88Z', G) + pa('M28 30Q30 62 50 62Q70 62 72 30L60 42L50 22L40 42Z', C.saffron) + pa('M40 42L50 22L60 42L50 62Z', C.coral) + [[44, 48], [50, 40], [56, 48], [50, 54]].map(a => ci(a[0], a[1], 1.8, C.plum)).join('')),
    daisy: svg(ring(8, () => ci(50, 24, 9, C.cream, 17)) + ci(50, 50, 12, C.saffron)),
    pink: svg(ring(5, () => pa('M50 50Q26 30 38 10Q50 18 62 10Q74 30 50 50Z', C.pink) + li('M50 46V24', C.coral, 2)) + ci(50, 50, 7, C.saffron)),
    lilac: svg(ring(6, () => ci(50, 26, 12, C.lilac, 18) + li('M50 44V28', C.cream, 1.8)) + ci(50, 50, 8, C.saffron)),
    twig: svg(twig(G)), twig2: svg(twig(C.teal)), twig3: svg(twig('#e7a13a')),
    berries: svg(li('M50 98Q50 50 46 10M50 72Q30 60 24 40M50 60Q70 50 76 30M48 40Q34 30 34 16', G2, 3) + [[46, 8], [24, 38], [76, 28], [34, 14], [18, 52], [84, 42]].map(a => ci(a[0], a[1], 7, C.coral)).join('')),
    leaf: svg(pa('M50 96Q8 60 50 6Q92 60 50 96Z', G) + li('M50 92V22M50 74L34 60M50 74L66 60M50 54L38 42M50 54L62 42', '#8cc3a0', 2.4)),
    star: svg(ring(5, () => ci(50, 32, 6, C.coral, 14)) + ci(50, 50, 5, C.saffron))
  };
})();
/* scatter: [[flower, left %, top %, size px, turn]] */
const garden = list => `<div class="garden" aria-hidden="true">${list.map(([k, x, y, s, r = 0]) => `<i style="left:${x}%;top:${y}%;width:${s}px;--r:${r}deg">${FLORA[k]}</i>`).join('')}</div>`;

/* ---------- badges ---------- */
const BADGE_ART = (() => {
  const C = CLOTH, plane = (c, t = '') => `<g transform="translate(50 50) ${t}">${pa('M0-30Q5-30 5-18V-8L30 8V14L5 7V20L12 26V30L0 27L-12 30V26L-5 20V7L-30 14V8L-5-8V-18Q-5-30 0-30Z', c)}</g>`;
  const cloud = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${ci(0, 0, 10, C.white, 6)}${ci(-8, 3, 7, C.white, 4)}${ci(9, 3, 8, C.white, 4)}</g>`;
  const bubble = (x, y, w, h, c, f = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${c}"/>` + pa(f > 0 ? `M${x + 8} ${y + h - 4}v13l12-11Z` : `M${x + w - 8} ${y + h - 4}v13l-12-11Z`, c);
  return {
    first: plane(C.white, 'scale(.9) rotate(125) translate(0 6)') + li('M22 78H78', C.saffron, 5, 'stroke-dasharray="9 8"'),
    route: pa('M20 30L40 22L60 30L80 22V70L60 78L40 70L20 78Z', C.cream) + pa('M40 22L60 30V78L40 70Z', '#f3d9ad') + li('M28 64Q40 44 50 54T70 36', C.coral, 4, 'stroke-dasharray="1 8"') + ci(70, 34, 6, C.coral),
    stamps25: `<rect x="28" y="18" width="44" height="62" rx="6" fill="${C.plum}"/><rect x="33" y="18" width="3" height="62" fill="${C.saffron}"/>` + `<circle cx="54" cy="44" r="12" fill="none" stroke="${C.saffron}" stroke-width="3.5"/>` + li('M42 44H66M54 32V56M46 66H62', C.saffron, 3),
    stamps100: pa('M42 20Q50 12 58 20Q60 36 56 48H44Q40 36 42 20Z', C.saffron) + pa('M24 62Q24 48 40 48H60Q76 48 76 62Z', C.coral) + `<rect x="22" y="62" width="56" height="8" rx="3" fill="${C.ink}"/>` + li('M28 80H72', C.cream, 4, 'stroke-dasharray="10 5"'),
    words100: `<rect x="28" y="30" width="44" height="50" rx="13" fill="${C.coral}"/>` + li('M40 30Q40 16 50 16T60 30', C.ink, 4) + `<rect x="34" y="52" width="32" height="22" rx="6" fill="${C.saffron}"/>` + li('M28 44H72M50 58V64', C.ink, 3),
    words500: `<rect x="20" y="34" width="60" height="42" rx="7" fill="${C.saffron}"/>` + li('M40 34V24H60V34', C.ink, 4.5) + li('M32 34V76M68 34V76', C.plum, 5) + petals(50, 55, 12, C.coral, C.cream),
    three: bubble(18, 18, 34, 24, C.coral) + bubble(48, 34, 34, 24, C.cream, -1) + bubble(24, 56, 34, 22, C.saffron) + ci(30, 30, 2.6, C.white) + ci(40, 30, 2.6, C.white) + ci(60, 46, 2.6, C.ink) + ci(70, 46, 2.6, C.ink) + ci(36, 67, 2.6, C.ink) + ci(46, 67, 2.6, C.ink),
    ten: ci(50, 50, 30, C.sky) + pa('M30 30Q44 24 48 34Q40 42 44 50Q32 58 24 46Q22 36 30 30ZM56 46Q70 40 78 50Q76 68 62 74Q56 66 60 60Q50 54 56 46Z', '#2f7a5a') + `<ellipse cx="50" cy="50" rx="40" ry="12" fill="none" stroke="${C.coral}" stroke-width="4" transform="rotate(-24 50 50)" stroke-dasharray="3 7" stroke-linecap="round"/>`,
    scripts: `<rect x="22" y="20" width="44" height="58" rx="4" fill="${C.cream}"/>` + li('M30 34H58M30 46H50M30 58H44', C.teal, 4) + `<g transform="rotate(38 66 50)"><rect x="61" y="18" width="11" height="44" rx="3" fill="${C.coral}"/>${pa('M61 62H72L66.500 78Z', C.ink)}</g>`,
    india: pa('M50 74Q16 72 12 46Q32 46 50 74ZM50 74Q84 72 88 46Q68 46 50 74Z', '#f7c3bb') + pa('M50 74Q24 58 28 30Q46 42 50 74ZM50 74Q76 58 72 30Q54 42 50 74Z', C.pink) + pa('M50 74Q34 48 50 20Q66 48 50 74Z', C.coral) + li('M26 80H74', '#2f7a5a', 5),
    island: ci(50, 76, 34, C.sky, 8) + pa('M26 74Q50 50 74 74Z', C.saffron) + li('M50 66Q52 46 44 32', '#86502f', 5) + pa('M44 32Q26 22 18 36Q32 32 44 32ZM44 32Q52 12 70 20Q56 22 44 32ZM44 32Q66 30 68 46Q56 36 44 32ZM44 32Q34 12 22 18Q36 20 44 32Z', '#2f7a5a') + ci(74, 26, 8, C.coral),
    talker: bubble(16, 22, 44, 30, C.cream) + bubble(40, 46, 44, 28, C.coral, -1) + li('M26 34H50M26 42H42', C.teal, 3.6) + li('M50 57H74M50 65H66', C.white, 3.6),
    streak7: pa('M50 14Q76 38 74 58Q72 80 50 80T26 58Q26 46 36 38Q38 48 44 48Q42 28 50 14Z', C.coral) + pa('M50 44Q64 56 62 66Q60 78 50 78T38 66Q38 58 50 44Z', C.saffron),
    streak30: `<rect x="20" y="24" width="60" height="54" rx="7" fill="${C.cream}"/>` + pa('M20 40V31Q20 24 27 24H73Q80 24 80 31V40Z', C.coral) + li('M34 18V30M66 18V30', C.ink, 4.5) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => ci(31 + (i % 4) * 12.700, 51 + Math.floor(i / 4) * 15, 4, i === 7 ? C.coral : C.teal)).join(''),
    miles1000: cloud(26, 34) + cloud(76, 66, 1.1) + plane(C.coral, 'scale(1.02) rotate(48)'),
    memory: ci(46, 48, 22, '#a7a4d6', 20) + ci(28, 46, 13, C.lilac, 17) + pa('M60 44Q80 46 78 68Q77 78 68 76Q72 66 64 60Q56 58 60 44Z', '#a7a4d6') + ci(54, 42, 2.8, C.ink) + pa('M58 60Q60 70 70 66Q62 64 62 58Z', C.white) + petals(72, 28, 11, C.coral, C.saffron),
    seasoned: `<rect x="18" y="34" width="64" height="44" rx="7" fill="#b4553b"/>` + pa('M38 34V26Q38 22 42 22H58Q62 22 62 26V34', 'none') + li('M38 34V26Q38 22 42 22H58Q62 22 62 26V34', C.ink, 4) + li('M18 52H82', '#8a3d2a', 3) + ci(32, 44, 7, C.saffron) + `<rect x="52" y="58" width="18" height="12" rx="2" fill="${C.cream}" transform="rotate(-8 61 64)"/>` + ci(70, 42, 5, C.teal || '#2f7d74') + petals(30, 66, 7, C.coral, C.saffron) + ci(24, 78, 3, C.ink) + ci(76, 78, 3, C.ink),
    legend: pa('M16 70L20 32L36 50L50 22L64 50L80 32L84 70Z', '#f3c02e') + `<rect x="16" y="68" width="68" height="12" rx="3" fill="#e0a21c"/>` + [[20, 32], [50, 22], [80, 32]].map(a => ci(a[0], a[1], 6, C.coral)).join('') + ci(50, 56, 6, C.teal) + ci(36, 74, 3, C.cream) + ci(64, 74, 3, C.cream),
    legend10: [[-1, 30], [1, 70]].map(([d, x]) => `<g transform="translate(${x - 50} ${d < 0 ? 6 : 6}) rotate(${d * 10} 50 50)">` + pa('M30 64L32 40L42 52L50 34L58 52L68 40L70 64Z', '#f3c02e') + `<rect x="30" y="62" width="40" height="8" rx="2" fill="#e0a21c"/></g>`).join('') + pa('M28 60L30 30L42 46L50 20L58 46L70 30L72 60Z', '#ffd84a') + `<rect x="28" y="58" width="44" height="10" rx="3" fill="#e0a21c"/>` + ci(50, 20, 5, C.coral) + li('M22 82Q50 92 78 82', C.cream, 4),
    stories: pa('M50 28Q34 18 14 22V78Q34 74 50 84Z', C.cream) + pa('M50 28Q66 18 86 22V78Q66 74 50 84Z', '#f3d9ad') + li('M50 28V84M14 22V78Q34 74 50 84Q66 74 86 78V22', C.ink, 3.5) + li('M22 36Q32 33 42 38M22 48Q32 45 42 50M22 60Q32 57 42 62M58 38Q68 33 78 36M58 50Q68 45 78 48', '#b4553b', 3) + ci(68, 62, 7, C.coral),
    chests: pa('M16 52H84V82Q84 86 80 86H20Q16 86 16 82Z', '#a0532d') + pa('M16 52L24 20H76L84 52Z', '#5a2e18') + pa('M20 52Q50 34 80 52Z', C.saffron) + ci(36, 46, 7, '#ffd84a') + ci(52, 42, 8, '#ffd84a') + ci(66, 47, 6, '#ffd84a') + li('M16 52H84M32 52V86M68 52V86', C.saffron, 6) + li('M50 12V6M32 16L28 10M68 16L72 10', C.saffron, 3),
    tough: pa('M50 20Q58 20 62 23Q60 32 70 34Q72 42 80 44Q82 80 50 80Q20 78 20 50T50 20Z', '#d99a55') + [[40, 38], [34, 56], [52, 52], [48, 68], [64, 62], [62, 46]].map(a => ci(a[0], a[1], 4, C.plum)).join('') + ci(72, 22, 2.5, '#d99a55') + ci(80, 30, 2, '#d99a55'),
    regions: ci(50, 50, 31, C.cream) + `<circle cx="50" cy="50" r="31" fill="none" stroke="${C.ink}" stroke-width="4"/>` + pa('M50 24L58 50L50 76L42 50Z', C.teal) + pa('M50 24L58 50H42Z', C.coral) + ci(50, 50, 3.5, C.cream)
  };
})();
const PATCH_SHAPE = [
  Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return ci(60 + 44 * Math.cos(a), 60 + 44 * Math.sin(a), 14, 'currentColor') }).join('') + ci(60, 60, 48, 'currentColor'),
  '<rect x="8" y="8" width="104" height="104" rx="26" fill="currentColor"/>',
  '<circle cx="60" cy="60" r="55" fill="currentColor"/>',
  '<path d="M60 3L112 32V88L60 117L8 88V32Z" fill="currentColor" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>'
];
const PATCH_BG = ['deep', 'plum', 'teal', 'lilac', 'pink', 'deep', 'teal', 'plum', 'lilac'];
function patch(b, i) {
  const stitch = [`<circle cx="60" cy="60" r="47"/>`, '<rect x="15" y="15" width="90" height="90" rx="20"/>', '<circle cx="60" cy="60" r="48"/>', '<path d="M60 12L104 36V84L60 108L16 84V36Z"/>'][i % 4];
  return `<svg class="patch" viewBox="0 0 120 120" style="color:${CLOTH[PATCH_BG[i % PATCH_BG.length]]}" aria-hidden="true">${PATCH_SHAPE[i % 4]}<g fill="none" stroke="#fff1da" stroke-width="2.2" stroke-dasharray="5 4" opacity=".85">${stitch}</g>
    <g transform="translate(60 60) scale(.82) translate(-50 -50)">${BADGE_ART[b.id] || `<text x="50" y="64" font-size="44" text-anchor="middle">${esc(b.icon)}</text>`}</g></svg>`;
}
