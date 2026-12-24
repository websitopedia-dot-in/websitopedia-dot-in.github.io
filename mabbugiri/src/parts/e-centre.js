
/* ---------- the shared centre: six stations stepping down a slope ---------- */

const STN = [
  { x: -3.3, y: 1.15 }, { x: -2.0, y: 0.92 }, { x: -0.72, y: 0.69 }, { x: 0.62, y: 0.46 }, { x: 2.1, y: 0.23 }, { x: 3.62, y: 0.08 },
];
const PARCH = '#e6cf9c';
function plinth(w, d, h, topCol) {
  const g = new Group();
  const wall = tex(256, 128, (c, W, H) => {
    c.fillStyle = '#8f8a80'; c.fillRect(0, 0, W, H); const R = rng(5);
    for (let y = 0; y < H; y += 21) for (let x = -(y % 2) * 14; x < W; x += 34) { const k = 120 + R() * 60; c.fillStyle = `rgb(${k + 14},${k + 4},${k - 10})`; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, 31, 18, 6); c.fill(); }
  });
  wall.wrapS = wall.wrapT = RepeatWrapping; wall.repeat.set(w * 1.2, h * 1.4);
  const s = std('#ffffff', 0.95, 0, { map: wall });
  const m = new Mesh(new BoxGeometry(w, h, d), [s, s, std(topCol, 0.95), s, s, s]); m.position.y = -h / 2; g.add(m);
  return g;
}
function gableRoof(w, d, rise, mat) {
  const s = new Shape(), r = d / 2; s.moveTo(-r, 0); s.lineTo(0, rise); s.lineTo(r, 0); s.lineTo(r - 0.03, -0.03); s.lineTo(0, rise - 0.045); s.lineTo(-r + 0.03, -0.03); s.closePath();
  const m = new Mesh(new ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), mat); m.rotation.y = Math.PI / 2; m.position.x = -w / 2;
  const g = new Group(); g.add(m); return g;
}
function tileTex() {
  const t = tex(128, 128, (c, w, h) => { c.fillStyle = '#b4533a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 16) { const g = c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, '#7f3221'); g.addColorStop(0.5, '#cd6a4b'); g.addColorStop(1, '#7f3221'); c.fillStyle = g; c.fillRect(x, y, 16, 30); c.fillStyle = 'rgba(50,15,8,.5)'; c.fillRect(x, y + 28, 16, 4); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 3); return t;
}
function sackGeo() {
  const g = new SphereGeometry(1, 28, 18), p = g.attributes.position, e = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i < p.count; i++) {
    let x = e(p.getX(i), 0.42), y = e(p.getY(i), 0.62), z = e(p.getZ(i), 0.5);
    y *= 1 - 0.18 * x * x; z *= 1 - 0.1 * x * x; x *= 1 + 0.05 * Math.abs(z);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function heapOf(n, rx, rz, h, s, cols, seed) {
  const R = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const r = Math.sqrt(R()), a = R() * 6.283; out.push({ p: [Math.cos(a) * r * rx, h * (1 - r * r) + (R() - 0.5) * s, Math.sin(a) * r * rz], s: [s, s * 0.8, s * 0.8], r: [R(), R() * 6, 0], c: cols[(R() * cols.length) | 0] }); }
  return out;
}
const boxOf = (n, w, d, h, s, cols, seed) => { const R = rng(seed), out = []; for (let i = 0; i < n; i++) out.push({ p: [(R() - 0.5) * w, h + (R() - 0.5) * s * 0.8, (R() - 0.5) * d], s: [s, s * 0.7, s * 0.75], r: [R(), R() * 6, 0], c: cols[(R() * cols.length) | 0] }); return out; };
const REDS = ['#c61f35', '#a3152c', '#d6343c', '#d9542f'], PARS = ['#e6cf9c', '#dcc08a', '#efdcb2'];

function centreView(M, el) {
  const g = new Group(), D = 1.7;
  const pebble = new SphereGeometry(1, 8, 6), pm = std('#ffffff', 0.5), pp = std('#ffffff', 0.85);
  const S = STN.map((q, i) => { const s = new Group(); s.position.set(q.x, q.y, 0); const w = [1.24, 1.24, 1.22, 1.36, 1.5, 1.5][i]; s.add(plinth(w, D, q.y + 0.24, ['#7f9a58', '#b9b5aa', '#b9b5aa', '#b9b5aa', '#7f9a58', '#7f9a58'][i])); g.add(s); return s; });

  // 1. weigh and float
  { const s = S[0];
    s.add(box(0.42, 0.05, 0.36, M.steelDk, -0.3, 0.05, 0.38), cyl(0.018, 0.018, 0.6, M.steel, -0.3, 0.35, 0.18, 10));
    const face = tex(128, 128, (c) => { c.fillStyle = '#f6f3ea'; c.beginPath(); c.arc(64, 64, 62, 0, 6.29); c.fill(); c.strokeStyle = '#22302f'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; c.lineWidth = i % 6 ? 2 : 5; c.beginPath(); c.moveTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.lineTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.stroke(); } c.fillStyle = '#22302f'; c.font = `800 22px ${FACE}`; c.textAlign = 'center'; c.fillText('kg', 64, 100); });
    const dial = cyl(0.14, 0.14, 0.05, M.dark, -0.3, 0.72, 0.18, 32); dial.rotation.x = Math.PI / 2; s.add(dial);
    const f = new Mesh(new CircleGeometry(0.128, 32), std('#ffffff', 0.6, 0, { map: face })); f.position.set(-0.3, 0.72, 0.207); s.add(f);
    const nd = new Group(); nd.position.set(-0.3, 0.72, 0.213); nd.add(box(0.008, 0.1, 0.004, std('#c61f35', 0.5), 0, 0.045, 0)); s.add(nd); g.userData.needle = nd;
    const crate = std('#2f6f9f', 0.6);
    const mk = (x, y, z, sd) => { const c = new Group(); c.add(box(0.36, 0.02, 0.26, crate, 0, 0.01, 0), box(0.36, 0.15, 0.015, crate, 0, 0.085, 0.125), box(0.36, 0.15, 0.015, crate, 0, 0.085, -0.125), box(0.015, 0.15, 0.25, crate, 0.175, 0.085, 0), box(0.015, 0.15, 0.25, crate, -0.175, 0.085, 0)); c.add(inst(pebble, pm, boxOf(120, 0.32, 0.22, 0.135, 0.024, REDS, sd))); c.position.set(x, y, z); return c; };
    s.add(mk(-0.3, 0.075, 0.38, 3), mk(-0.33, 0, -0.5, 4), mk(-0.33, 0.16, -0.5, 6));
    const tank = new Group(); tank.position.set(0.3, 0, -0.1); const cw = 0.045;
    tank.add(box(0.5, 0.3, cw, M.concrete, 0, 0.15, 0.42), box(0.5, 0.3, cw, M.concrete, 0, 0.15, -0.42), box(cw, 0.3, 0.84, M.concrete, 0.25, 0.15, 0), box(cw, 0.3, 0.84, M.concrete, -0.25, 0.15, 0), box(0.46, 0.02, 0.8, M.water, 0, 0.24, 0));
    const fl = inst(pebble, pm, boxOf(110, 0.42, 0.76, 0.25, 0.024, ['#c61f35', '#d9542f', '#8f9a3a', '#a3152c'], 8)); tank.add(fl); g.userData.floaters = fl; s.add(tank); }
  // 2. pulper
  { const s = S[1], grn = std('#2f7a55', 0.45, 0.2);
    [[-0.28, 0.24], [0.28, 0.24], [-0.28, -0.24], [0.28, -0.24]].forEach(([x, z]) => s.add(beam(V(x * 1.15, 0, z * 1.15), V(x, 0.46, z), 0.022, M.steelDk)));
    s.add(box(0.7, 0.05, 0.58, grn, 0, 0.46, 0));
    const body = new Mesh(new CylinderGeometry(0.21, 0.21, 0.5, 32), grn); body.rotation.z = Math.PI / 2; body.position.set(0, 0.62, 0); s.add(body);
    const hop = new Mesh(new CylinderGeometry(0.4, 0.13, 0.3, 4, 1, true), std('#e0b23a', 0.5, 0.1, { side: DoubleSide })); hop.rotation.y = Math.PI / 4; hop.position.set(0, 0.97, 0); s.add(hop);
    const hp = inst(pebble, pm, heapOf(150, 0.24, 0.24, 0.06, 0.024, REDS, 11)); hp.position.set(0, 1.05, 0); s.add(hp);
    const wheel = new Group(); wheel.position.set(0.33, 0.62, 0); const rim = new Mesh(new TorusGeometry(0.2, 0.022, 10, 36), M.dark); rim.rotation.y = Math.PI / 2; wheel.add(rim);
    for (let i = 0; i < 3; i++) { const b = box(0.02, 0.4, 0.03, M.steelDk); b.rotation.x = i * Math.PI / 3; wheel.add(b); } s.add(wheel); g.userData.wheel = wheel;
    const chute = box(0.24, 0.02, 0.36, M.steel, 0, 0.36, 0.38); chute.rotation.x = 0.55; s.add(chute);
    const skins = inst(pebble, pm, heapOf(170, 0.28, 0.2, 0.15, 0.027, ['#8d1f2c', '#a83a3a', '#6e1a22'], 12)); skins.position.set(0, 0.0, 0.62); s.add(skins); }
  // 3. fermenting tanks
  { const s = S[2];
    [-0.38, 0.38].forEach((z, k) => { const t = new Group(); t.position.set(0, 0, z);
      t.add(box(0.9, 0.46, 0.05, M.concrete, 0, 0.23, 0.33), box(0.9, 0.46, 0.05, M.concrete, 0, 0.23, -0.33), box(0.05, 0.46, 0.7, M.concrete, 0.45, 0.23, 0), box(0.05, 0.46, 0.7, M.concrete, -0.45, 0.23, 0));
      t.add(box(0.86, 0.02, 0.62, std('#d9c08a', 0.9), 0, 0.31, 0), inst(pebble, pp, boxOf(420, 0.8, 0.58, 0.33, 0.021, PARS, 20 + k)));
      if (k === 0) t.add(box(0.86, 0.015, 0.62, M.water, 0, 0.37, 0)); s.add(t); });
    s.add(beam(V(0.28, 0.34, 0.5), V(0.5, 1.0, 0.62), 0.016, M.wood)); const pd = box(0.2, 0.02, 0.14, M.wood, 0.27, 0.34, 0.49); s.add(pd); }
  // 4. washing channel, folded back on itself
  { const s = S[3], seg = [[-0.6, 0.6, 0.58, 0.58], [0.55, 0.55, 0.62, 0.0], [0.6, -0.6, 0.0, 0.0], [-0.55, -0.55, 0.05, -0.58], [-0.6, 0.62, -0.58, -0.58]];
    seg.forEach(([x0, x1, z0, z1]) => { const L = Math.abs(x1 - x0), Z = Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (L > Z) { s.add(box(L, 0.2, 0.04, M.concrete, cx, 0.1, cz + 0.14), box(L, 0.2, 0.04, M.concrete, cx, 0.1, cz - 0.14), box(L, 0.02, 0.26, M.water, cx, 0.13, cz)); }
      else s.add(box(0.26, 0.02, Z - 0.2, M.water, cx, 0.13, cz)); });
    s.add(box(0.04, 0.2, 0.86, M.concrete, 0.7, 0.1, 0.29), box(0.04, 0.2, 0.86, M.concrete, -0.7 + 0.02, 0.1, -0.29)); }
  // 5. raised drying beds under a clear roof
  { const s = S[4];
    for (let i = 0; i < 3; i++) { const b = new Group(); b.position.set(0, 0.34, -0.52 + i * 0.52);
      b.add(box(1.32, 0.02, 0.36, std(i === 2 ? '#cbb487' : '#d8c08c', 0.95)), box(1.36, 0.05, 0.02, M.wood, 0, 0.02, 0.185), box(1.36, 0.05, 0.02, M.wood, 0, 0.02, -0.185), box(0.02, 0.05, 0.37, M.wood, 0.67, 0.02, 0), box(0.02, 0.05, 0.37, M.wood, -0.67, 0.02, 0));
      [-0.6, 0, 0.6].forEach((x) => [-0.15, 0.15].forEach((z) => b.add(cyl(0.014, 0.014, 0.34, M.woodDk, x, -0.17, z, 6))));
      b.add(inst(pebble, pp, boxOf(560, 1.28, 0.33, 0.02, 0.018, i === 0 ? ['#c98a4b', '#b3563a', '#a3152c'] : PARS, 30 + i))); s.add(b); }
    const pts = [], film = std('#e9f6f8', 0.15, 0, { transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false });
    const arch = new Mesh(new CylinderGeometry(0.9, 0.9, 1.44, 36, 1, true, 0, Math.PI), film); arch.rotation.z = Math.PI / 2; arch.rotation.y = 0; arch.rotation.x = 0; arch.scale.set(0.62, 1, 1); arch.position.y = 0.62; s.add(arch);
    for (let k = -1; k <= 1; k++) { const hoop = new Mesh(new TorusGeometry(0.9, 0.013, 8, 40, Math.PI), M.steel); hoop.rotation.y = Math.PI / 2; hoop.scale.set(1, 0.62, 1); hoop.position.set(k * 0.7, 0.62, 0); s.add(hoop); [-0.84, 0.84].forEach((z) => s.add(cyl(0.013, 0.013, 0.64, M.steel, k * 0.7, 0.31, z * 1.07, 8))); }
    const rake = new Group(); rake.add(beam(V(0, 0, 0), V(0.1, 0.42, 0.62), 0.011, M.wood), box(0.22, 0.03, 0.02, M.woodDk)); for (let i = 0; i < 6; i++) rake.add(box(0.008, 0.045, 0.008, M.woodDk, -0.095 + i * 0.038, -0.025, 0)); rake.position.set(0, 0.4, 0.42); s.add(rake); g.userData.rake = rake; }
  // 6. the store
  const lampMat = new MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffc561', emissiveIntensity: 1.6 });
  { const s = S[5], wall = std('#f0e6d2', 0.9), band = std('#2f6b4a', 0.9), roofM = std('#ffffff', 0.85, 0, { map: tileTex() });
    s.add(box(1.24, 0.95, 0.05, wall, 0, 0.475, -0.6), box(0.05, 0.95, 1.1, wall, 0.6, 0.475, -0.07), box(0.05, 0.95, 1.1, wall, -0.6, 0.475, -0.07), box(1.25, 0.16, 0.052, band, 0, 0.08, -0.6), box(0.054, 0.16, 1.11, band, 0.6, 0.08, -0.07), box(0.054, 0.16, 1.11, band, -0.6, 0.08, -0.07));
    const r = gableRoof(1.5, 1.6, 0.42, roofM); r.position.set(0, 0.95, -0.06); s.add(r);
    const sg = sackGeo(), list = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) list.push({ p: [-0.36 + x * 0.35, 0.09 + y * 0.135, -0.38 + z * 0.3], s: [0.17, 0.075, 0.125], r: [0, (hash2(x + y, z) - 0.5) * 0.14, 0], c: tint('#ffffff', 0.08, rng(x * 7 + y * 3 + z + 1)) });
    s.add(inst(sg, M.jute, list), box(1.05, 0.03, 0.62, M.wood, 0, 0.012, -0.24));
    s.add(ball(0.035, lampMat, 0, 0.86, 0.1), cyl(0.004, 0.004, 0.1, M.dark, 0, 0.92, 0.1, 5)); }
  // chutes between the stations
  const mid = (i) => V(STN[i].x, STN[i].y, 0);
  [[0, 1, 0.42, 1.12, 0], [1, 2, 0.34, 0.5, -0.38], [2, 3, 0.3, 0.24, 0.58], [3, 4, 0.18, 0.4, -0.52]].forEach(([a, b, ya, yb, z]) => {
    const A = mid(a).add(V(0.5, ya, z)), B = mid(b).add(V(b === 1 ? -0.16 : -0.5, yb, z)); g.add(beam(A, B, 0.036, M.steel, 12));
  });
  // small bushes around the terraces
  const R = rng(4), bl = []; STN.forEach((q, i) => { for (let k = 0; k < 4; k++) bl.push({ p: [q.x - 0.5 + R() * 1.0, q.y + 0.05, k % 2 ? 0.8 : -0.8], s: 0.05 + R() * 0.045, r: [0, R() * 6, 0], c: tint('#3f8a4a', 0.1, R) }); });
  g.add(inst(blobGeo(1, 0.4, 3), M.leaves, bl));
  shade(g);

  const foc = { x: 0.15, y: 0.8, d: 1, k: 0 }, W = 8.7, H = 2.9; let asp = 1;
  return {
    group: g, raw: true, spin: 0, still: true, sway: 0.05, rot: -0.12, clamp: 0.5, sun: [-3, 6, 4.5], cast: 5, envI: 0.75, fov: 26,
    fit(camera, aspect) { asp = aspect; },
    update(t, dt, v, reduce) {
      const n = parseInt(el.dataset.step || '0', 10), q = STN[n - 1];
      const tx = q ? q.x : 0.15, ty = q ? q.y + 0.42 : 0.74, tw = q ? 2.3 : W, th = q ? 1.95 : H, k = reduce ? 1 : Math.min(1, dt * 3.2);
      foc.w ??= tw; foc.h ??= th; if (foc.k === 0) { foc.x = tx; foc.y = ty; foc.k = 1; }
      const ox = foc.x; foc.x += (tx - foc.x) * k; foc.y += (ty - foc.y) * k; foc.w += (tw - foc.w) * k; foc.h += (th - foc.h) * k;
      const tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(foc.h / 2 / tan, foc.w / 2 / (tan * asp)) + 0.8, c = v.camera, a = v.pivot.rotation.y;
      const wx = foc.x * Math.cos(a), wz = -foc.x * Math.sin(a);
      c.aspect = asp; c.fov = 26; c.position.set(wx, foc.y + d * 0.34, wz + d); c.lookAt(wx, foc.y, wz); c.updateProjectionMatrix();
      const T = reduce ? 0 : t; g.userData.wheel.rotation.x = -T * 2.4; g.userData.floaters.position.y = Math.sin(T * 1.6) * 0.006;
      g.userData.needle.rotation.z = -1.9 + Math.sin(T * 0.8) * 0.06; g.userData.rake.position.x = Math.sin(T * 0.9) * 0.42;
      return !reduce || Math.abs(ox - foc.x) > 0.001;
    },
  };
}

/* ---------- one lot: a sack for every grower ---------- */

function vehicle(M, L, load, cab, axles) {
  const g = new Group(), body = std(cab, 0.4), glass = std('#22343d', 0.15, 0.2), bed = std('#e9e1cf', 0.7), dk = M.dark, hh = 0.62;
  g.add(box(L, 0.08, 0.5, dk, 0, 0.24, 0));
  const cx = -L / 2 + 0.27;
  g.add(box(0.5, 0.42, 0.62, body, cx, 0.46, 0), box(0.4, 0.28, 0.58, body, cx + 0.05, 0.8, 0), box(0.02, 0.22, 0.5, glass, cx - 0.155, 0.8, 0), box(0.24, 0.18, 0.585, glass, cx + 0.04, 0.82, 0), box(0.02, 0.07, 0.5, std('#f4f2ec', 0.5), cx - 0.255, 0.36, 0));
  [-0.22, 0.22].forEach((z) => { const l = ball(0.04, std('#fff6da', 0.2, 0, { emissive: '#ffd98a', emissiveIntensity: 0.8 }), cx - 0.255, 0.5, z, 12); g.add(l); });
  const bl = L - 0.6, bx = L / 2 - bl / 2; g.add(box(bl, 0.05, 0.68, bed, bx, 0.3, 0));
  [-0.33, 0.33].forEach((z) => { g.add(box(bl, hh * 0.5, 0.03, bed, bx, 0.45, z)); for (let i = 0; i <= Math.round(bl / 0.3); i++) g.add(box(0.03, hh * 0.5, 0.045, body, bx - bl / 2 + 0.015 + i * (bl - 0.03) / Math.round(bl / 0.3), 0.45, z)); });
  g.add(box(0.03, hh * 0.5, 0.66, bed, L / 2, 0.45, 0));
  const xs = [cx + 0.02]; for (let i = 0; i < axles; i++) xs.push(L / 2 - 0.28 - i * 0.32);
  xs.forEach((x) => [-0.29, 0.29].forEach((z) => { const w = cyl(0.15, 0.15, 0.11, std('#1c2224', 0.9), x, 0.15, z, 24); w.rotation.x = Math.PI / 2; const h = cyl(0.07, 0.07, 0.12, M.steel, x, 0.15, z, 16); h.rotation.x = Math.PI / 2; g.add(w, h); }));
  const s = [], R = rng(6); for (let l = 0; l < load; l++) for (let i = 0; i < Math.floor(bl / 0.37); i++) for (let z = -1; z <= 1; z += 2) s.push({ p: [bx - bl / 2 + 0.2 + i * 0.37, 0.4 + l * 0.14, z * 0.155], s: [0.18, 0.078, 0.145], r: [0, (R() - 0.5) * 0.1, 0], c: tint('#ffffff', 0.08, R) });
  g.add(inst(sackGeo(), M.jute, s));
  return shade(g);
}
function lotView(M, el) {
  const g = new Group(), R = rng(19), NX = 5, NZ = 4, NY = 5, SX = 0.4, SY = 0.165, SZ = 0.31;
  const floor = new Mesh(new CylinderGeometry(3.15, 3.15, 0.08, 72), std('#5c6f8f', 0.95)); floor.position.y = -0.04; floor.scale.z = 0.62; floor.receiveShadow = true; g.add(floor);
  const pal = new Group(); pal.position.set(-1.12, 0, -0.1); g.add(pal);
  for (let i = 0; i < 6; i++) pal.add(box(NX * SX + 0.1, 0.03, 0.17, M.wood, 0, 0.115, -0.56 + i * 0.224)); [-0.9, 0, 0.9].forEach((x) => pal.add(box(0.1, 0.1, 1.3, M.woodDk, x, 0.05, 0)));
  const slots = [];
  for (let y = 0; y < NY; y++) for (let z = NZ - 1; z >= 0; z--) for (let x = 0; x < NX; x++) slots.push({ x: (x - (NX - 1) / 2) * SX + (R() - 0.5) * 0.03, y: 0.13 + SY * (y + 0.5), z: (z - (NZ - 1) / 2) * SZ + (R() - 0.5) * 0.02, r: (R() - 0.5) * 0.12, k: 0 });
  // fill the back rows first, so the pile steps down towards the viewer
  slots.sort((a, b) => (a.y * 1.0 - a.z * -0.32) - (b.y * 1.0 - b.z * -0.32));
  const sacks = new InstancedMesh(sackGeo(), M.jute, slots.length); sacks.frustumCulled = false; pal.add(sacks);
  slots.forEach((s, i) => sacks.setColorAt(i, tint('#ffffff', 0.12, R)));
  const tagG = new BoxGeometry(0.07, 0.1, 0.004), tags = new InstancedMesh(tagG, std('#ffffff', 0.7), slots.length); tags.frustumCulled = false; pal.add(tags);
  const TC = ['#f3b800', '#c61f35', '#3f8a4a', '#f4f2ec', '#2f8fae']; slots.forEach((s, i) => tags.setColorAt(i, col(TC[(R() * 5) | 0])));

  // the weighing board
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const cx = cv.getContext('2d'), bt = new CanvasTexture(cv); bt.colorSpace = SRGBColorSpace; bt.anisotropy = 4;
  const post = new Group(); post.position.set(0.42, 0, -0.55); post.rotation.y = -0.12; g.add(post);
  post.add(cyl(0.025, 0.025, 1.25, M.steel, -0.3, 0.62, 0, 10), cyl(0.025, 0.025, 1.25, M.steel, 0.3, 0.62, 0, 10), box(0.98, 0.6, 0.05, M.dark, 0, 1.32, 0));
  const scr = new Mesh(new PlaneGeometry(0.92, 0.54), new MeshBasicMaterial({ map: bt, toneMapped: false })); scr.position.set(0, 1.32, 0.027); post.add(scr);
  function board(n, kg) {
    cx.fillStyle = '#0f1a26'; cx.fillRect(0, 0, 512, 300); cx.textAlign = 'center';
    cx.fillStyle = '#ffb273'; cx.font = `600 40px ${FACE}`; cx.fillText('Shared lot', 256, 62);
    cx.fillStyle = '#ffe08a'; cx.font = `800 118px ${FACE}`; cx.fillText(kg.toLocaleString('en-IN') + ' kg', 256, 180, 480);
    cx.fillStyle = '#b9c8dc'; cx.font = `600 40px ${FACE}`; cx.fillText(`${n} growers`, 256, 252); bt.needsUpdate = true;
  }
  const V3 = [vehicle(M, 1.5, 1, '#f4f2ec', 1), vehicle(M, 2.0, 2, '#f3b800', 1), vehicle(M, 2.7, 3, '#d8542f', 2)];
  V3.forEach((q) => { q.rotation.y = -0.42; q.userData.k = 0; g.add(q); });
  shade(g); [sacks, tags].forEach((m) => { m.castShadow = true; });
  let shown = 0, last = -1;
  return {
    group: g, spin: 0.1, still: true, sway: 0.08, rot: 0.02, clamp: 0.5, elev: 0.3, look: 0.86, back: 0.02, margin: 1.0, fov: 27,
    size: { w: 6.5, h: 1.95 }, center: { x: 0.12, z: 0 }, sun: [-2.5, 5, 4], cast: 0, envI: 0.75, shadow: false,
    update(t, dt, v, reduce) {
      const n = clamp(parseInt(el.dataset.growers || '40', 10), 1, 100), kg = n * 120;
      if (n !== last) { last = n; board(n, kg); }
      const from = shown; shown = reduce ? n : shown + clamp(n - shown, -dt * 70, dt * 70);
      let busy = Math.abs(shown - from) > 0.001;
      slots.forEach((s, i) => {
        const to = i < shown ? 1 : 0, was = s.k; s.k = reduce ? to : (to > s.k ? Math.min(1, s.k + dt * 3) : Math.max(0, s.k - dt * 5)); if (s.k !== was) busy = true;
        const drop = (1 - s.k) * (1 - s.k) * 1.1;
        tmp.position.set(s.x, s.y + drop, s.z); tmp.rotation.set(0, s.r, 0); tmp.scale.set(...(s.k > 0.02 ? [0.205, 0.092, 0.158] : [0.0001, 0.0001, 0.0001])); tmp.updateMatrix(); sacks.setMatrixAt(i, tmp.matrix);
        tmp.position.set(s.x + 0.1, s.y + drop - 0.012, s.z + 0.162); tmp.rotation.set(0.1, s.r, 0.12); tmp.scale.setScalar(s.k > 0.02 ? 0.85 : 0.0001); tmp.updateMatrix(); tags.setMatrixAt(i, tmp.matrix);
      });
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
      sacks.instanceMatrix.needsUpdate = true; tags.instanceMatrix.needsUpdate = true;
      const pick = kg <= 1500 ? 0 : kg <= 5000 ? 1 : 2;
      V3.forEach((q, i) => {
        const to = i === pick ? 1 : 0; q.userData.k = reduce ? to : q.userData.k + clamp(to - q.userData.k, -dt * 3, dt * 1.6); if (q.userData.k !== to) busy = true;
        const k = q.userData.k, e = 1 - Math.pow(1 - k, 3); q.visible = k > 0.01; q.position.set(1.55 + (1 - e) * 2.2, 0, 0.28 + (1 - e) * 0.9); q.scale.setScalar(tiny(Math.min(1, k * 2.5)));
      });
      return !reduce || busy;
    },
  };
}

function BUILD(M) {
  return {
    valley: (el) => valleyView(M, el),
    garden: (el) => gardenView(M, el),
    branch: (el) => branchView(M, el),
    centre: (el) => centreView(M, el),
    lot: (el) => lotView(M, el),
  };
}
