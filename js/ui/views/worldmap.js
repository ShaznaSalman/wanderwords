/* UI layer — the world map in the passport: a pin for every language at its airport, lit once you land a stop there.
   A low-poly sketch of the continents (longitude/latitude), plus a close-up of South Asia, where eight of the languages live. */
const AIRPORTS = {
  CDG: [2.55, 49.0], MAD: [-3.56, 40.47], BER: [13.5, 52.37], FCO: [12.25, 41.8], HND: [139.78, 35.55], ICN: [126.44, 37.46],
  CAI: [31.4, 30.12], DEL: [77.1, 28.56], DAC: [90.4, 23.84], MAA: [80.17, 12.99], HYD: [78.43, 17.24], BOM: [72.87, 19.09],
  COK: [76.4, 10.15], LHE: [74.4, 31.52], CMB: [79.88, 7.18], PEK: [116.6, 40.08], BKK: [100.75, 13.69], CGK: [106.66, -6.13],
  HAN: [105.8, 21.22], GRU: [-46.47, -23.43], SVO: [37.41, 55.97], IST: [28.74, 41.26], NBO: [36.93, -1.32]
};
const LAND = [
  // North America, Greenland, South America
  [[-168, 66], [-140, 70], [-110, 73], [-85, 72], [-75, 62], [-62, 58], [-55, 50], [-66, 44], [-75, 35], [-81, 25], [-90, 29], [-97, 26], [-97, 20], [-88, 15], [-83, 9], [-79, 8], [-86, 13], [-92, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 40], [-124, 48], [-133, 56], [-150, 60], [-165, 60]],
  [[-55, 60], [-42, 60], [-20, 70], [-20, 80], [-45, 83], [-70, 78], [-58, 70]],
  [[-79, 8], [-72, 12], [-60, 10], [-50, 0], [-35, -6], [-38, -15], [-48, -25], [-58, -35], [-65, -42], [-68, -55], [-75, -50], [-73, -37], [-71, -18], [-81, -5], [-78, 2]],
  // Europe, Britain, Africa, Madagascar
  [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [3, 51], [8, 54], [10, 58], [5, 62], [15, 69], [28, 71], [40, 67], [45, 55], [40, 47], [30, 45], [28, 41], [22, 37], [18, 40], [12, 44], [15, 40], [10, 38], [3, 43], [-5, 36]],
  [[-5, 50], [2, 51], [0, 54], [-3, 59], [-6, 57], [-5, 53]],
  [[-17, 15], [-17, 21], [-10, 30], [-6, 36], [10, 37], [20, 32], [32, 31], [35, 28], [43, 12], [51, 12], [42, -2], [40, -15], [35, -24], [30, -33], [20, -35], [15, -28], [12, -17], [13, -6], [9, 4], [-8, 4], [-14, 10]],
  [[44, -25], [50, -25], [50, -15], [47, -13], [44, -17]],
  // Asia, Arabia, Sri Lanka, Japan
  [[28, 41], [36, 36], [35, 32], [44, 30], [48, 30], [56, 25], [57, 22], [60, 25], [67, 24], [70, 21], [72.8, 19], [73.5, 15.5], [75, 12], [76.5, 8.5], [77.5, 8], [80, 10.5], [80.3, 13.5], [80.2, 15.5], [82, 17], [86, 20], [88.5, 22], [90.5, 22.5], [92, 21], [94, 17], [98, 10], [100, 3], [104, 1], [103, 10], [109, 12], [106, 20], [110, 21], [117, 24], [122, 30], [121, 37], [126, 38], [129, 35], [130, 42], [140, 47], [143, 53], [135, 55], [140, 60], [155, 60], [163, 62], [180, 66], [180, 70], [140, 73], [110, 77], [90, 76], [70, 73], [60, 70], [45, 68], [40, 67], [45, 55], [40, 47], [50, 45], [47, 41], [42, 41]],
  [[36, 32], [35, 28], [39, 21], [43, 13], [45, 13], [52, 16], [57, 19], [59, 23], [56, 26], [51, 24], [48, 29]],
  [[79.8, 9.8], [81.3, 8.5], [81.8, 7], [81.2, 6.2], [80.1, 6], [79.7, 7.5]],
  [[130, 31], [132, 34], [135, 34], [140, 35], [141, 38], [142, 41], [140, 41], [139, 38], [136, 36], [131, 34]], [[140, 42], [145, 43], [143, 45], [141, 45]],
  // Southeast Asia and Oceania
  [[95, 5], [98, 4], [106, -3], [106, -6], [102, -4], [96, 2]], [[105, -6], [114, -7], [114, -8.5], [106, -7.5]], [[109, 1], [113, 4], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[120, 18], [122, 18], [126, 8], [124, 6], [121, 12]], [[131, -1], [141, -3], [150, -10], [143, -9], [137, -5]],
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -25], [151, -34], [146, -39], [140, -38], [135, -35], [131, -31], [115, -34], [114, -27]],
  [[172, -34], [178, -38], [175, -41], [171, -46], [167, -46], [172, -41]]
];
const xy = ([lon, lat]) => [lon + 180, 90 - lat];
// South Asia has its own close-up, so the world map leaves those names to it
const inInset = l => { const [lon, lat] = AIRPORTS[l.code]; return lon > 60 && lon < 97 && lat > 4 && lat < 40 };
const landPath = LAND.map(p => 'M' + p.map(c => xy(c).map(n => +n.toFixed(1)).join(',')).join('L') + 'Z').join('');

function worldMap() {
  const pins = LANGS.filter(l => AIRPORTS[l.code]).map(l => {
    const n = Object.keys(S.langs[l.id]?.done || {}).length;
    return { l, n, at: xy(AIRPORTS[l.code]) };
  });
  const on = pins.filter(p => p.n);
  const countries = new Set(on.flatMap(p => countriesOf(p.l)));
  const svg = (view, r, cls, labels) => `<svg class="wmap ${cls}" viewBox="${view}" role="img" aria-label="Map of the languages you are learning">
    <path class="land" d="${landPath}"/>
    ${pins.map(({ l, n, at: [x, y] }) => `<a href="#/route/${l.id}"><title>${esc(l.name)} · ${esc(l.city)}${n ? ` · ${n} of ${UNITS.length} stops` : ' · not started'}</title>
      <g class="pin ${n ? 'on' : ''}" style="--ink:${l.ink}">${n ? `<circle class="halo" cx="${x}" cy="${y}" r="${r * 2.2}"/>` : ''}<circle cx="${x}" cy="${y}" r="${n ? r * (1 + Math.min(n, 12) / 12) : r * .8}"/>
      ${n && (labels === 'all' || !inInset(l)) ? `<text x="${x + r * 2.4}" y="${y + r * .7}" style="font-size:${r * 2.6}px">${esc(l.name)}</text>` : ''}</g></a>`).join('')}
  </svg>`;
  return `<section class="world"><div class="whead"><h2>Your world</h2>
      <p class="small">${on.length ? `${on.length} language${on.length > 1 ? 's' : ''} · ${countries.size} countr${countries.size === 1 ? 'y' : 'ies'} where you can now say hello` : 'Land a stop in any language and its pin lights up.'}</p></div>
    <div class="wgrid">${svg('0 10 360 140', 2.2, 'big', 'outside')}<figure>${svg('240 50 37 36', .7, 'inset', 'all')}<figcaption>South Asia</figcaption></figure></div></section>`;
}
