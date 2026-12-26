/* Rua: the land. Eighteen rows of terraces step down from the hill forest (north) to the river (south).
   Used by scene.js (3D) and by ui.js (the flat map drawn when 3D is not available). */
(() => {
  const ROWS = 18, TOP = -27, DEEP = 3, STEP = 0.27, W = 27;
  const Z = (i, x) => TOP + i * DEEP + 1.05 * Math.sin(x * 0.15 + i * 0.22) + 0.45 * Math.sin(x * 0.36 - i * 0.5 + 2); // the curved edge between two rows
  const level = (row) => (ROWS - 1 - row) * STEP, road = (z) => 9.7 + 0.8 * Math.sin(z * 0.17 + 0.4), HALF = 0.42;
  const river = (x) => 28.6 + 1.5 * Math.sin(x * 0.12 + 0.6) + 0.5 * Math.sin(x * 0.31); // middle of the river
  let s = 11; const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const at = (v) => (typeof v === 'number' ? () => v : v), roadL = (z) => road(z) - HALF, roadR = (z) => road(z) + HALF;
  const plots = [], add = (a, b, x0, x1, kind, extra) => { const p = { a, b, x0: at(x0), x1: at(x1), kind, y: level(b), off: (R() - 0.5) * 9, tint: R(), id: plots.length, ...extra }; const m = point(p, 0.5, 0.5); p.cx = m[0]; p.cz = m[1]; plots.push(p); return p; };
  // a place inside a plot: u goes east, v goes south, both 0 to 1
  function point(p, u, v) { let z = TOP + (p.a + (p.b + 1 - p.a) * v) * DEEP, x = 0; for (let i = 0; i < 3; i++) { const l = p.x0(z), r = p.x1(z); x = l + (r - l) * u; const n = Z(p.a, x), f = Z(p.b + 1, x); z = n + (f - n) * v; } return [x, z]; }
  const special = [
    [3, 3, -9.2, -0.4, 'rice', { rice: 'high', days: 105 }], [4, 4, -9.2, -0.4, 'rice', { rice: 'mid', days: 120 }], [5, 5, -9.2, -0.4, 'rice', { rice: 'low', days: 145 }], [6, 6, -9.2, -0.4, 'rice', { rice: 'scent', days: 148 }],
    [4, 6, 0.4, 8.0, 'yard', { yard: 'heaps' }], [8, 9, -7.6, 7.6, 'rice', { name: true }], [11, 13, -8.6, -0.9, 'yard', { yard: 'kitchen' }], [11, 13, 0.2, 8.0, 'yard', { yard: 'store' }], [15, 16, -6.4, 4.8, 'yard', { yard: 'village' }],
  ];
  for (const [a, b, x0, x1, kind, e] of special) add(a, b, x0, x1, kind, { special: true, ...e });
  for (let row = 0; row < ROWS; row++) { // everything else is ordinary paddy, cut into plots of different widths
    const taken = special.filter(([a, b]) => row >= a && row <= b).map(([, , x0, x1]) => [x0, x1]).sort((p, q) => p[0] - q[0]);
    const spans = []; let x = -W; for (const [l, r] of taken) { spans.push([x, l]); x = r; } spans.push([x, 'road']); spans.push(['road', W]);
    for (const [l, r] of spans) { const L = l === 'road' ? road(TOP + (row + 0.5) * DEEP) + HALF : l, E = r === 'road' ? road(TOP + (row + 0.5) * DEEP) - HALF : r, len = E - L; if (len < 0.5) continue; const n = Math.max(1, Math.round(len / (4 + R() * 1.8))), cut = [l === 'road' ? roadR : L]; for (let i = 1; i < n; i++) cut.push(L + len * i / n + (R() - 0.5) * 1.1); cut.push(r === 'road' ? roadL : E); for (let i = 0; i < n; i++) add(row, row, cut[i], cut[i + 1], 'rice'); }
  }
  const store = plots.find((p) => p.yard === 'store'), acres = plots.filter((p) => p.kind === 'rice' && !p.special && p.a > 5 && p.a < 17 && Math.abs(p.cx) < 20 && p.x1(p.cz) - p.x0(p.cz) > 2.6).sort((p, q) => Math.hypot(p.cx - store.cx, (p.cz - store.cz) * 1.1) - Math.hypot(q.cx - store.cx, (q.cz - store.cz) * 1.1)).slice(0, 25);
  acres.forEach((p, i) => { p.acre = i; });
  const ground = (x, z) => { let i = 0; while (i < ROWS && Z(i + 1, x) < z) i++; return level(Math.min(ROWS - 1, i)); };
  window.LAND = { ROWS, W, TOP, DEEP, Z, level, road, HALF, river, plots, point, acres, ground };
})();
