/* UI layer — the people. One portrait is put together from parts (skin, hair, headwear, clothes, cloth pattern),
   so every language has its own host and each traveller can make their own passport photo. */
const SKIN = [['#f8d6bd', '#ebb898'], ['#ecba94', '#d79a70'], ['#cd9063', '#b0724a'], ['#a1653f', '#834d2f'], ['#744430', '#5a3122'], ['#4f2d24', '#3a1f19']];
const HAIRC = ['#231a2b', '#4b2c26', '#86502f', '#c25f35', '#e5b457', '#b7b1bd'];
const CLOTH = { coral: '#e4523f', saffron: '#f3a632', teal: '#1c7a74', deep: '#12494f', pink: '#f4a9a8', lilac: '#8480c9', cream: '#fff1da', olive: '#8b9440', plum: '#7d2f55', sky: '#7db7c9', ink: '#2b2233', white: '#fffaf0' };
let PART_N = 0;
const pa = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const li = (d, c, w = 2, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const ci = (x, y, r, f, ry = r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}"/>`;
const petals = (x, y, r, c, mid, n = 5) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${y - r * .62}" rx="${r * .42}" ry="${r * .6}" fill="${c}" transform="rotate(${i * 360 / n} ${x} ${y})"/>`).join('') + ci(x, y, r * .3, mid);

/* cloth patterns, drawn over a 200 x 80 area starting at y */
const PATTERN = {
  none: () => '',
  stripes: (y, a, b) => [0, 1, 2, 3, 4].map(i => `<rect x="0" y="${y + 6 + i * 15}" width="200" height="6" fill="${i % 2 ? b : a}"/>`).join(''),
  dots: (y, a, b) => Array.from({ length: 50 }, (_, i) => ci(8 + (i % 10) * 20 + (Math.floor(i / 10) % 2) * 10, y + 8 + Math.floor(i / 10) * 15, 3.4, i % 3 ? a : b)).join(''),
  zigzag: (y, a, b) => [0, 1, 2].map(k => li('M-4 ' + (y + 14 + k * 24) + Array.from({ length: 21 }, (_, i) => `l10 ${i % 2 ? -10 : 10}`).join(''), k % 2 ? b : a, 5)).join(''),
  diamonds: (y, a, b) => Array.from({ length: 40 }, (_, i) => { const x = (i % 10) * 22 + (Math.floor(i / 10) % 2) * 11, t = y + 4 + Math.floor(i / 10) * 18; return pa(`M${x} ${t}l8 9-8 9-8-9Z`, i % 2 ? a : b) }).join(''),
  flowers: (y, a, b) => Array.from({ length: 24 }, (_, i) => { const x = 12 + (i % 6) * 35 + (Math.floor(i / 6) % 2) * 17, t = y + 10 + Math.floor(i / 6) * 19; return petals(x, t, 8, i % 2 ? a : b, i % 2 ? b : a) }).join(''),
  stitches: (y, a, b) => Array.from({ length: 66 }, (_, i) => li(`M${(i % 11) * 19 + (i % 3) * 2} ${y + 8 + Math.floor(i / 11) * 12}v6`, i % 4 ? a : b, 2.6)).join(''),
  band: (y, a, b) => li(`M100 ${y}V${y + 80}`, a, 20) + li(`M100 ${y}V${y + 80}`, b, 9, 'stroke-dasharray="1 13"')
};

/* hair: what shows behind the head, and what sits on the forehead */
const PART = c => pa('M65 98Q60 47 100 45Q101 62 84 74Q70 83 65 98Z', c) + pa('M135 98Q140 47 100 45Q99 62 116 74Q130 83 135 98Z', c);
const FRINGE = c => pa('M65 92Q58 42 100 42Q142 42 135 92L130 80Q100 72 70 80Z', c);
const HAIR = {
  none: () => ['', ''],
  long: c => [pa('M60 92Q52 34 100 33Q148 34 140 92Q142 140 154 178Q128 190 116 150H84Q72 190 46 178Q58 140 60 92Z', c), PART(c)],
  wavy: c => [pa('M60 88Q50 32 100 32Q150 32 140 88Q156 104 146 124Q160 142 148 160Q152 182 126 182Q112 170 114 148H86Q88 170 74 182Q48 182 52 160Q40 142 54 124Q44 104 60 88Z', c), PART(c)],
  bob: c => [pa('M60 90Q50 32 100 32Q150 32 140 90Q146 124 138 140Q120 146 114 130H86Q80 146 62 140Q54 124 60 90Z', c), FRINGE(c)],
  bun: c => [ci(100, 29, 21, c, 18) + pa('M62 92Q56 36 100 36Q144 36 138 92Z', c), PART(c)],
  buns: c => [ci(62, 45, 17, c) + ci(138, 45, 17, c) + pa('M62 92Q56 36 100 36Q144 36 138 92Z', c), FRINGE(c)],
  afro: c => [[[58, 62], [72, 40], [100, 30], [128, 40], [142, 62], [146, 90], [54, 90], [60, 114], [140, 114]].map(([x, y]) => ci(x, y, 25, c)).join('') + ci(100, 76, 46, c), pa('M66 88Q68 56 100 55Q132 56 134 88Q124 68 100 67Q76 68 66 88Z', c)],
  curly: c => ['', [[68, 72], [71, 56], [84, 46], [100, 42], [116, 46], [129, 56], [132, 72], [92, 56], [108, 56]].map(([x, y]) => ci(x, y, 12, c)).join('')],
  short: c => ['', pa('M64 90Q54 38 98 36Q148 34 136 90Q134 72 124 64Q98 72 80 60Q70 70 64 90Z', c)],
  quiff: c => ['', pa('M64 88Q58 52 76 46Q84 28 112 32Q146 36 136 88Q133 70 124 64Q104 66 88 58Q70 66 64 88Z', c)],
  braid: c => [pa('M62 92Q54 34 100 34Q146 34 138 92Z', c), PART(c)]
};
const braidOver = c => [0, 1, 2, 3, 4, 5].map(i => ci(141 - i * .5, 112 + i * 15, 9.5 - i * .7, c, 10)).join('') + ci(138, 198, 5, '#e4523f') + pa('M134 200L142 200L145 214H131Z', c);

/* headwear: [behind the head, in front] */
const HEAD = {
  none: () => ['', ''],
  wrap: (a, b, c, id) => [pa('M66 74L44 14L74 24L88 2L108 18L134 0L140 24L162 22L134 74Z', b) + pa('M66 74L44 14L74 24Z', c) + pa('M88 2L108 18L102 60Z', a) + pa('M140 24L162 22L134 74Z', a) + [[62, 34], [84, 26], [122, 22], [132, 44], [74, 48], [110, 40]].map(([x, y], i) => pa(`M${x} ${y}l6 7-6 7-6-7Z`, [CLOTH.ink, CLOTH.cream, CLOTH.coral][i % 3])).join(''),
    pa('M62 84Q58 44 100 42Q142 44 138 84Q120 62 100 62Q80 62 62 84Z', a) + `<clipPath id="${id}w"><path d="M62 84Q58 44 100 42Q142 44 138 84Q120 62 100 62Q80 62 62 84Z"/></clipPath><g clip-path="url(#${id}w)">${[70, 84, 98, 112, 126].map((x, i) => li(`M${x} 88L${x + (x - 98) * -.25} 38`, [b, c, CLOTH.ink][i % 3], 5)).join('')}</g>`],
  hijab: (a, b) => ['', pa('M100 26Q154 26 150 94Q152 134 170 170Q140 192 100 190Q60 192 30 170Q48 134 50 94Q46 26 100 26ZM100 56Q70 56 70 94Q71 130 100 133Q129 130 130 94Q130 56 100 56Z', a, 'fill-rule="evenodd"') + li('M68 108Q74 146 128 160M62 140Q84 168 120 174', b, 2.6, 'opacity=".75"')],
  veil: (a, b) => [pa('M100 20Q160 22 154 96Q156 150 176 196H24Q44 150 46 96Q40 22 100 20Z', a), pa('M100 20Q160 22 154 96Q156 150 176 196H150Q132 150 138 92Q138 42 100 40Q62 42 62 92Q68 150 50 196H24Q44 150 46 96Q40 22 100 20Z', a) + li('M52 190Q70 148 64 92Q64 43 100 42Q136 43 136 92Q130 148 148 190', b, 3.5, 'stroke-dasharray="1 8"')],
  crown: (a, b, c) => ['', [[66, 66, 11], [78, 50, 13], [100, 42, 15], [122, 50, 13], [134, 66, 11]].map(([x, y, r], i) => li(`M${x} ${y}l${(x - 100) / 4} -16`, '#3f7a52', 5) + petals(x, y, r + 2, [a, b, c][i % 3], i % 2 ? CLOTH.cream : CLOTH.saffron, 6)).join('')],
  flower: (a, b) => ['', li('M134 72Q148 66 150 56M134 76Q150 80 154 72', '#3f7a52', 5) + petals(133, 66, 17, a, b, 6)],
  cap: (a, b) => ['', pa('M64 74L69 36Q100 24 131 36L136 74Q100 62 64 74Z', a) + li('M67 66Q100 54 133 66', b, 3, 'stroke-dasharray="5 5"')],
  turban: (a, b) => ['', pa('M60 80Q46 30 100 24Q154 30 140 80Q124 64 100 52Q76 64 60 80Z', a) + li('M62 70Q84 54 124 32M138 70Q116 54 76 32M58 56Q74 46 100 28', b, 3)],
  band: (a, b) => ['', li('M66 74Q100 50 134 74', a, 8) + li('M68 73Q100 50 132 73', b, 2.5, 'stroke-dasharray="1 7"')]
};

const BODY = 'M14 222Q14 168 70 157L86 150Q100 168 114 150L130 157Q186 168 186 222Z';
const NECK = {
  round: (a, b) => li('M84 152Q100 174 116 152', b, 5),
  vee: (a, b, sk) => pa('M84 151L100 184L116 151Q100 166 84 151Z', sk) + li('M84 151L100 184L116 151', b, 5),
  high: (a, b) => pa('M82 136Q100 146 118 136L120 158Q100 170 80 158Z', a) + li('M83 139Q100 148 117 139M100 150V176', b, 3) + ci(100, 168, 3, b),
  wrap: (a, b, sk) => pa('M84 151L100 178L116 151Q100 164 84 151Z', sk) + li('M82 150L122 210', b, 9) + li('M118 150L84 200', b, 9) + li('M118 150L84 200', a, 2.5),
  shirt: (a, b) => pa('M84 148L70 158L86 176L100 164L114 176L130 158L116 148L100 164Z', b) + li('M100 166V220', b, 3) + ci(100, 182, 2.4, b) + ci(100, 200, 2.4, b),
  drape: (a, b) => pa('M48 163L72 156Q96 190 178 214L176 222H118Q66 206 48 163Z', b) + li('M52 164Q76 206 130 220', CLOTH.saffron, 4, 'stroke-dasharray="1 7"'),
  scarf: (a, b) => pa('M78 144Q100 160 122 144L128 160Q100 178 72 160Z', b) + pa('M108 164L128 200L112 206L98 168Z', b) + li('M112 172L122 198', a, 2.5, 'stroke-dasharray="4 4"')
};

