
/* ---------- food ---------- */

function paint(g, c, f) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, q = new Color(), b = col(c);
  for (let i = 0; i < n; i++) { q.copy(b); if (f) f(q, p.getX(i), p.getY(i), p.getZ(i), i); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new BufferAttribute(a, 3)); return g;
}
const pick = (arr, R) => arr[(R() * arr.length) | 0];
const mound = (x, z, R, h) => h * Math.pow(Math.max(0, 1 - (x * x + z * z) / (R * R)), 0.72) * (0.82 + 0.36 * noise2(x * 5 + 3, z * 5 + 8));

// Noodles lying over a mound. All strands sit in one geometry, in order, so a
// draw range can show the first few or all of them.
function strands(n, R, h, y0, seed, cols, rad = 0.0125, len = 20, seg = 26, side = 5) {
  const rnd = rng(seed), gs = [];
  for (let k = 0; k < n; k++) {
    let a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.86, x = Math.cos(a) * r, z = Math.sin(a) * r, d = rnd() * 6.283, w = (rnd() - 0.5) * 0.5;
    const pts = [], lift = 0.01 + rnd() * h * 0.22, ph = rnd() * 6;
    for (let i = 0; i < len; i++) {
      pts.push(V(x, y0 + mound(x, z, R, h) + lift + 0.014 * Math.sin(i * 0.8 + ph), z));
      w = clamp(w + (rnd() - 0.5) * 0.4, -0.55, 0.55); d += w; let nx = x + Math.cos(d) * R * 0.115, nz = z + Math.sin(d) * R * 0.115;
      if (Math.hypot(nx, nz) > R * 0.95) { d = Math.atan2(-z, -x) + (rnd() - 0.5); nx = x + Math.cos(d) * R * 0.1; nz = z + Math.sin(d) * R * 0.1; }
      x = nx; z = nz;
    }
    const g = new TubeGeometry(new CatmullRomCurve3(pts), seg, rad * (0.9 + rnd() * 0.25), side); g.deleteAttribute('uv');
    const c = tint(pick(cols, rnd), 0.07, rnd); gs.push(paint(g, c));
  }
  const m = mergeGeometries(gs); m.userData.per = m.index.count / n; return m;
}
let grainG; const grainGeo = () => (grainG ||= new CapsuleGeometry(0.0105, 0.038, 2, 6));
function grains(n, R, h, y0, seed, cols, mat, size = low ? 1.25 : 1) {
  if (low) n = Math.round(n * 0.6);
  const rnd = rng(seed), l = [];
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.98, x = Math.cos(a) * r, z = Math.sin(a) * r; l.push({ p: [x, y0 + mound(x, z, R, h) + rnd() * 0.022, z], r: [(rnd() - 0.5) * 0.8, rnd() * 6.3, 1.57 + (rnd() - 0.5) * 0.8], s: size, c: tint(pick(cols, rnd), 0.06, rnd) }); }
  return inst(grainGeo(), mat, l);
}

// Small cut vegetables and garnish, one geometry each.
const G = {};
const bits = {
  carrot: () => (G.carrot ||= paint(new BoxGeometry(0.12, 0.016, 0.018), '#f07818')),
  cabbage: () => (G.cabbage ||= paint(bent(0.13, 0.03, 0.4), '#d8e8a4', (q, x) => q.offsetHSL(0, 0, x * 0.6))),
  capsi: () => (G.capsi ||= paint(bent(0.13, 0.034, 0.9), '#3f8f2a')),
  capsiSq: () => (G.capsiSq ||= paint(bent(0.13, 0.11, 0.6), '#3c8a29', (q, x, y, z) => q.offsetHSL(0, 0, Math.abs(z) * 0.5))),
  redSq: () => (G.redSq ||= paint(bent(0.12, 0.1, 0.6), '#d1261a')),
  onion: () => (G.onion ||= paint(bent(0.13, 0.1, 0.9), '#f1d6dc', (q, x, y, z) => { if (Math.abs(z) > 0.04) q.set('#b04f7c'); })),
  spring: () => (G.spring ||= paint(new TorusGeometry(0.019, 0.007, 5, 10), '#5fae34')),
  chilli: () => (G.chilli ||= paint(new TorusGeometry(0.018, 0.008, 5, 9), '#d61f12')),
  flake: () => (G.flake ||= paint(new BoxGeometry(0.018, 0.004, 0.014), '#c22312')),
  garlic: () => (G.garlic ||= paint(blobGeo(1, 0.5, 5, 0.9).scale(0.016, 0.012, 0.014), '#e6b765')),
  leaf: () => (G.leaf ||= paint(new SphereGeometry(1, 7, 4).scale(0.03, 0.005, 0.019), '#3f8d2f')),
  seed: () => (G.seed ||= paint(new SphereGeometry(1, 6, 4).scale(0.011, 0.005, 0.007), '#fbf0d2')),
};
function bent(l, w, k) { // a strip with a curl
  const g = new PlaneGeometry(l, w, 6, 2), h = [g]; g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, k * 3 * (l * l / 4 - p.getX(i) ** 2));
  const b = g.clone(); b.translate(0, -0.012, 0); b.index.array.reverse(); h.push(b); const m = mergeGeometries(h); m.deleteAttribute('uv'); m.computeVertexNormals(); return m;
}
function scatter(kind, n, R, h, y0, rnd, M, mat, up = 0.02, s = 1) {
  const l = []; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r; const flat = kind === 'spring' || kind === 'chilli'; l.push({ p: [x, y0 + mound(x, z, R, h) + up + rnd() * 0.02, z], r: [(flat ? 1.57 : 0) + (rnd() - 0.5) * 0.9, rnd() * 6.3, (rnd() - 0.5) * 0.9], s: s * (0.8 + rnd() * 0.45) }); }
  return inst(bits[kind](), mat || M.food, l);
}

// Pieces
const lump = (() => { const c = {}; return (s) => (c[s] ||= (() => { const g = blobGeo(3, 0.55, s, 0.62); g.scale(1, 0.72, 0.85); return g; })()); })();
function cubeGeo(base, top, char = 0.5) { // paneer: a soft cube, toasted on its edges
  const g = new BoxGeometry(1, 0.82, 1, 5, 5, 5); g.deleteAttribute('uv'); const p = g.attributes.position, q = new Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const l = q.length(), k = lerp(1, 0.66 / l, 0.28); p.setXYZ(i, q.x * k, q.y * k, q.z * k); }
  g.computeVertexNormals();
  const t = col(top), b = col('#2b130b'); return paint(g, base, (c, x, y, z) => { const n = noise2(x * 5 + z * 3 + 2, y * 5 - z * 4 + 5); c.lerp(t, smooth(0.35, 0.75, n)); const e = smooth(0.62, 0.86, Math.hypot(x, y, z)); c.lerp(b, char * e * smooth(0.45, 0.7, noise2(x * 7 + 9, z * 7 + y * 6))); });
}
function chaapGeo() { // soya chaap: wound layers on a stick
  const g = new CylinderGeometry(0.5, 0.44, 2.1, 20, 26); g.deleteAttribute('uv'); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.13 * Math.sin(y * 13 + a * 1.4) - 0.35 * smooth(0.75, 1.05, Math.abs(y)); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const b = col('#5a2a10'); return paint(g, '#e9b566', (c, x, y, z) => { c.lerp(b, 0.75 * smooth(0.4, 0.66, noise2(x * 5 + y * 2, z * 5 + y * 3 + 4))); });
}
function mushGeo() { const g = lathe([[0, -0.55], [0.2, -0.55], [0.18, -0.15], [0.5, -0.1], [0.56, 0.1], [0.42, 0.36], [0.18, 0.48], [0, 0.5]], 20); g.deleteAttribute('uv'); const b = col('#4d1c0b'); return paint(g, '#d9803a', (c, x, y, z) => { c.lerp(b, 0.7 * smooth(0.5, 0.72, noise2(x * 6 + 1, z * 6 + y * 5))); }); }
function prawnGeo() {
  const pts = [], N = 16; for (let i = 0; i <= N; i++) { const a = -0.6 + i / N * 4.1; pts.push(V(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42)); }
  const cv = new CatmullRomCurve3(pts), g = new TubeGeometry(cv, 36, 0.2, 10), p = g.attributes.position; g.deleteAttribute('uv');
  const c0 = new Vector3(); for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 11) / 36; cv.getPoint(u, c0); const k = (0.95 - 0.62 * u) * (1 + 0.12 * Math.cos(u * 44)); p.setXYZ(i, c0.x + (p.getX(i) - c0.x) * k, (p.getY(i)) * k, c0.z + (p.getZ(i) - c0.z) * k); }
  g.computeVertexNormals(); const t = new ConeGeometry(0.17, 0.34, 6); t.deleteAttribute('uv'); t.scale(1, 1, 0.35); t.rotateX(Math.PI / 2); t.rotateY(-0.5); t.translate(-0.42, 0, -0.2);
  return paint(mergeGeometries([g, t]), '#f7a06a', (c, x, y, z, i) => { const u = Math.floor(i / 11) / 36; c.lerp(col('#e2451c'), 0.75 * smooth(0.1, 0.9, Math.cos(u * 44) * 0.5 + 0.5) * smooth(0, 1, u + 0.3)); });
}
function lolliGeo() { // a chicken lollipop
  const b = blobGeo(3, 0.42, 9, 0.6); b.scale(0.5, 0.46, 0.5); paint(b, '#c5341a', (c, x, y, z) => c.lerp(col('#5e1208'), smooth(0.45, 0.75, noise2(x * 6 + 3, z * 6 + y * 5))));
  const s = new CylinderGeometry(0.075, 0.09, 0.85, 10); s.translate(0, 0.72, 0); s.deleteAttribute('uv'); const e = new SphereGeometry(0.12, 10, 8); e.translate(0, 1.14, 0); e.deleteAttribute('uv');
  return mergeGeometries([b.index ? b.toNonIndexed() : b, paint(s, '#f3e6cd').toNonIndexed(), paint(e, '#f3e6cd').toNonIndexed()]);
}

// Crockery
const plateGeo = () => (G.plate ||= lathe([[0, 0], [0.3, 0], [0.31, 0.012], [0.42, 0.035], [0.515, 0.085], [0.525, 0.098], [0.508, 0.1], [0.41, 0.052], [0.3, 0.03], [0, 0.03]], 72));
const bowlGeo = () => (G.bowl ||= lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.33, 0.12], [0.42, 0.27], [0.435, 0.3], [0.418, 0.302], [0.32, 0.14], [0.15, 0.05], [0, 0.05]], 72));
function plate(M) { const g = new Group(); g.add(new Mesh(plateGeo(), M.enamel)); const r = new Mesh(new TorusGeometry(0.518, 0.0125, 8, 72), M.rim); r.rotation.x = Math.PI / 2; r.position.y = 0.097; g.add(r); return g; }
function bowl(M, s = 1) { const g = new Group(); g.add(new Mesh(bowlGeo(), M.enamel)); const r = new Mesh(new TorusGeometry(0.428, 0.0125, 8, 72), M.rim); r.rotation.x = Math.PI / 2; r.position.y = 0.302; g.add(r); g.scale.setScalar(s); return g; }
// A round of liquid with a slightly uneven top.
function pool(r, y, c, rough = 0.18, swirl) {
  const g = new Mesh(new CircleGeometry(r, 48), std('#ffffff', rough, 0, { map: tex(256, 256, (k) => {
    k.fillStyle = c; k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { const a = hash2(i, 1) * 6.28, q = Math.sqrt(hash2(i, 2)) * 124; k.fillStyle = i % 3 ? 'rgba(255,190,110,.10)' : 'rgba(40,5,0,.12)'; k.beginPath(); k.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 3 + hash2(i, 3) * 11, 2 + hash2(i, 4) * 6, a, 0, 7); k.fill(); }
    if (swirl) { k.strokeStyle = swirl; k.lineCap = 'round'; k.lineWidth = 7; k.beginPath(); for (let i = 0; i < 130; i++) { const a = i * 0.13, q = 8 + i * 0.66; k.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } k.stroke(); }
  }) }));
  g.rotation.x = -Math.PI / 2; g.position.y = y; return g;
}

const NOOD = ['#e9b75a', '#e0a546', '#f0c673', '#d99a3c'], RICE = ['#f7ecd0', '#f1dfb4', '#fbf5e4'], FRICE = ['#edcf92', '#e6bd74', '#f4e0b0'];

// Everything the kitchen sends out. Each dish is about one unit across.
function dish(M, kind, seed = 3) {
  const R = rng(seed * 31 + 7), g = new Group(), [base, opt] = kind.split(':');
  const add = (...x) => g.add(...x);
  const veg = (h, r, y, k = 1) => add(scatter('carrot', 9 * k, r, h, y, R, M), scatter('cabbage', 10 * k, r, h, y, R, M), scatter('capsi', 8 * k, r, h, y, R, M), scatter('spring', 14 * k, r, h, y, R, M, null, 0.03));
  const chunks = (n, r, h, y, c, c2, s = 0.085, mat = M.wet) => { const ge = [1, 2, 3].map((i) => paint(lump(i).clone(), c, (q, x, yy, z) => q.lerp(col(c2), smooth(0.4, 0.75, noise2(x * 3 + i, z * 3 + yy * 2))))); ge.forEach((gg, j) => { const l = []; for (let i = j; i < n; i += 3) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * r; l.push({ p: [Math.cos(a) * q, y + mound(Math.cos(a) * q, Math.sin(a) * q, r * 1.15, h) + s * 0.4, Math.sin(a) * q], s: s * (0.85 + R() * 0.4), r: [R() * 6, R() * 6, R() * 6] }); } add(inst(gg, mat, l)); }); };
  const cubes = (geo, n, r, h, y, s, mat = M.wet) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, q = Math.sqrt((i + 0.4) / n) * r; l.push({ p: [Math.cos(a) * q, y + mound(Math.cos(a) * q, Math.sin(a) * q, r * 1.2, h) + s * 0.35, Math.sin(a) * q], s: s * (0.9 + R() * 0.25), r: [R() * 0.7, R() * 6, R() * 0.7] }); } add(inst(geo, mat, l)); };
  const rings = () => { const l = []; for (let i = 0; i < 4; i++) l.push({ p: [0.27 + (i % 2) * 0.06, 0.05 + i * 0.013, -0.18 + i * 0.1], r: [1.57 + (R() - 0.5) * 0.3, 0, 0], s: [1, 1, 1.3] }); add(inst(paint(new TorusGeometry(0.075, 0.011, 6, 26), '#b34a86', (q, x, y, z) => { if (z > 0) q.set('#f4dfe8'); }), M.food, l)); const w = new Mesh(new SphereGeometry(0.08, 14, 8, 0, 3.14), M.lime || (M.lime = std('#9cc93a', 0.45, 0, { side: DoubleSide }))); w.scale.set(1, 1, 0.55); w.position.set(-0.32, 0.075, 0.2); w.rotation.set(-1.2, 0.4, 0); add(w); };

  if (base === 'momo') {
    add(plate(M)); if (opt === 'chilli') add(pool(0.36, 0.045, '#a51d0c', 0.12));
    const full = seed % 2 === 0, n = opt === 'coal' || opt === 'chilli' ? 6 : full ? 9 : 5, l = [];
    for (let i = 0; i < n; i++) { const c = i === 0 && n > 5, a = i / (c || n > 5 ? n - 1 : n) * 6.283 + 0.4, q = c ? 0 : n > 5 ? 0.275 : 0.215; l.push({ p: [Math.cos(a) * q, 0.035, Math.sin(a) * q], s: n > 6 ? 0.225 : 0.29, r: [0, R() * 6, 0] }); }
    add(inst(momoSmall(opt), opt === 'chilli' ? M.wet : M.food, l));
    if (opt === 'chilli') add(scatter('capsiSq', 8, 0.36, 0.1, 0.05, R, M, M.wet), scatter('onion', 7, 0.36, 0.1, 0.05, R, M, M.wet), scatter('spring', 20, 0.36, 0.13, 0.06, R, M)); else { const p = new Mesh(lathe([[0, 0], [0.08, 0], [0.1, 0.06], [0.09, 0.06], [0.075, 0.03], [0, 0.03]], 24), M.enamel), s = pool(0.082, 0.045, '#c31f0e', 0.15); const b = new Group(); b.add(p, s); b.position.set(0.39, 0.06, 0.3); add(b); }
  } else if (base === 'soup' || base === 'thukpa') {
    add(bowl(M, 1.12)); const y = 0.27; add(pool(0.44, y, opt === 'dark' ? '#8a3d12' : base === 'thukpa' ? '#dd9a35' : '#c9782a', 0.08));
    if (base === 'thukpa') { const s = new Mesh(strands(26, 0.33, 0.07, y - 0.02, 5, NOOD, 0.014), M.wet); add(s); veg(0.07, 0.33, y, 1); add(scatter('leaf', 12, 0.24, 0.09, y, R, M, null, 0.05)); if (opt === 'chicken') chunks(7, 0.2, 0.06, y, '#e8c79a', '#b9793d', 0.055); }
    else { add(scatter('carrot', 6, 0.36, 0, y, R, M, null, 0.004), scatter('spring', 26, 0.38, 0, y, R, M, null, 0.006), scatter('cabbage', 6, 0.34, 0, y, R, M, null, 0)); if (opt === 'dark') { const cr = strands(9, 0.17, 0.1, y, 8, ['#d58b2b', '#c4761f'], 0.009, 8, 12); add(new Mesh(cr, M.food)); } }
  } else if (base === 'nood' || base === 'rice' || base === 'chow') {
    add(plate(M)); const h = 0.2, r = 0.4, y = 0.035;
    const hot = opt === 'chilli' || opt === 'hot';
    if (base !== 'nood') add(grains(base === 'chow' ? 560 : 1050, r, h * (base === 'chow' ? 0.9 : 1), y, seed, hot ? ['#e79a4a', '#dd7f35'] : opt === 'jeera' ? RICE : FRICE, M.white2 || (M.white2 = std('#ffffff', 0.55))), new Mesh(new SphereGeometry(1, 28, 12, 0, 6.3, 0, 1.57).scale(r * 0.9, h * 0.72, r * 0.9).translate(0, y, 0), std(hot ? '#cf6a2a' : '#d9b36c', 0.8)));
    if (base !== 'rice') { const s = new Mesh(strands(base === 'chow' ? 38 : 72, r, h, y, seed + 4, hot ? ['#dd8433', '#cf6d27', '#e79a45'] : NOOD, 0.0125), M.wet); add(s); }
    if (opt === 'jeera') add(scatter('leaf', 14, r * 0.6, h, y, R, M, null, 0.03), scatter('seed', 60, r, h, y, R, M, std('#5a3a1c', 0.8), 0.02, 0.9)); else veg(h, r, y, 1);
    if (hot) add(scatter('chilli', 22, r, h, y, R, M, null, 0.035), scatter('garlic', 50, r, h, y, R, M, null, 0.025));
    if (opt === 'chicken') chunks(11, r * 0.8, h, y, '#e0ab6c', '#a5602a', 0.055);
    if (opt === 'egg') chunks(14, r * 0.85, h, y, '#ffd85c', '#fbf3d6', 0.05, M.food);
  } else if (base === 'dry') { // starters tossed in sauce
    add(plate(M)); const S = { potato: ['#d9702a', '#8c2a0c'], manch: ['#7b3518', '#3f150a'], paneer: ['#c23a16', '#7a1a0a'], chicken: ['#b22a12', '#6a1207'] }[opt] || ['#b22a12', '#6a1207'];
    add(pool(0.35, 0.04, S[1], 0.12));
    if (opt === 'potato') { const l = []; for (let i = 0; i < 74; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.34, x = Math.cos(a) * q, z = Math.sin(a) * q; l.push({ p: [x, 0.05 + mound(x, z, 0.38, 0.17) * (0.3 + R() * 0.75), z], r: [(R() - 0.5) * 0.9, R() * 6, (R() - 0.5) * 0.9], s: [0.21, 0.034, 0.034] }); } add(inst(paint(new CapsuleGeometry(0.5, 0.0, 3, 8).rotateZ(Math.PI / 2), S[0], (q, x, y, z) => q.lerp(col(S[1]), 0.5 * smooth(0.3, 0.8, noise2(x * 4, z * 4 + y)))), M.wet, l), scatter('seed', 90, 0.33, 0.17, 0.06, R, M, null, 0.03)); }
    else if (opt === 'paneer') cubes(cubeGeo('#d8562a', '#a8240e', 0.4), 15, 0.29, 0.13, 0.05, 0.12);
    else if (opt === 'lolli') { const l = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; l.push({ p: [Math.cos(a) * 0.23, 0.12, Math.sin(a) * 0.23], s: 0.21, r: [Math.sin(a) * -0.65, 0, Math.cos(a) * 0.65] }); } add(inst(lolliGeo(), M.wet, l)); }
    else if (opt === 'prawn') { const l = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / 8) * 0.29; l.push({ p: [Math.cos(a) * q, 0.09 + (i < 3 ? 0.05 : 0), Math.sin(a) * q], s: 0.17, r: [(R() - 0.5) * 0.6, R() * 6, (R() - 0.5) * 0.6] }); } add(inst(prawnGeo(), M.wet, l)); }
    else chunks(opt === 'manch' ? 13 : 17, 0.3, 0.13, 0.05, S[0], S[1], opt === 'manch' ? 0.1 : 0.088);
    if (opt !== 'potato' && opt !== 'lolli') add(scatter('capsiSq', opt === 'prawn' ? 3 : 8, 0.32, 0.12, 0.06, R, M, M.wet, 0.05), scatter('onion', opt === 'prawn' ? 3 : 7, 0.32, 0.12, 0.06, R, M, M.wet, 0.05));
    add(scatter('spring', 30, 0.32, 0.15, 0.07, R, M, null, 0.07));
  } else if (base === 'tikka') {
    add(plate(M)); rings();
    const ge = opt === 'paneer' ? cubeGeo('#e8842c', '#d5521a', 0.9) : opt === 'chaap' ? chaapGeo() : mushGeo(), l = [], pp = [], rods = [];
    for (let k = 0; k < 2; k++) { const z = -0.13 + k * 0.17; rods.push({ p: [-0.09, 0.115, z], r: [0, 0, 1.57], s: [1, 1, 1] }); for (let i = 0; i < (opt === 'chaap' ? 3 : 4); i++) { if (opt === 'chaap') l.push({ p: [-0.31 + i * 0.2, 0.115, z], s: 0.105, r: [0, 0, 1.57] }); else { l.push({ p: [-0.34 + i * 0.155, 0.115, z], s: opt === 'paneer' ? 0.14 : 0.18, r: [k * 0.4, (R() - 0.5) * 0.3, opt === 'paneer' ? 0 : 1.57] }); if (i < 3) pp.push({ p: [-0.34 + (i + 0.5) * 0.155, 0.115, z], r: [0, 0, 1.4], s: 0.8 }); } } }
    add(inst(ge, M.food, l), inst(new CylinderGeometry(0.007, 0.007, 0.84, 6), M.wood, rods)); if (pp.length) add(inst(bits.capsiSq(), M.food, pp.filter((_, i) => i % 2)), inst(bits.redSq(), M.food, pp.filter((_, i) => i % 2 === 0)));
    add(scatter('leaf', 14, 0.34, 0.06, 0.06, R, M, null, 0.05));
  } else if (base === 'curry') {
    add(bowl(M, 1.06)); const y = 0.255, C = { dal: ['#4e2212', '#fff3dc'], shahi: ['#dd7422', '#ffe9c4'], rajma: ['#8e2d14', null], palak: ['#48702a', '#f4ead0'] }[opt];
    add(pool(0.415, y, C[0], 0.14, C[1]));
    if (opt === 'shahi' || opt === 'palak') cubes(cubeGeo('#fff2d2', '#f7dda6', 0.05), 8, 0.27, 0.02, y - 0.025, 0.115, M.food);
    if (opt === 'rajma' || opt === 'dal') { const l = []; for (let i = 0; i < (opt === 'dal' ? 70 : 34); i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.37; l.push({ p: [Math.cos(a) * q, y, Math.sin(a) * q], s: opt === 'dal' ? [0.02, 0.011, 0.015] : [0.044, 0.024, 0.027], r: [0, R() * 6, 0], c: opt === 'dal' ? '#32140b' : '#7a1f12' }); } add(inst(new SphereGeometry(1, 10, 7), M.white3 || (M.white3 = std('#ffffff', 0.2)), l)); }
    add(scatter('leaf', 9, 0.16, 0, y, R, M, null, 0.015)); if (opt === 'dal') { const b = new Mesh(blobGeo(2, 0.2, 2, 0.9), std('#ffe27a', 0.25)); b.scale.set(0.055, 0.03, 0.05); b.position.set(0.1, y + 0.01, -0.06); add(b); }
  }
  return shade(g);
}
