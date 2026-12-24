
/* ---------- the momo: a round of dough, closed pleat by pleat ---------- */

const PLEATS = 18;
const PROF = [[0, 0], [0.2, 0], [0.38, 0.012], [0.49, 0.09], [0.505, 0.21], [0.42, 0.335], [0.28, 0.42], [0.15, 0.475], [0.085, 0.53], [0.105, 0.6]];
const profCurve = new CatmullRomCurve3(PROF.map(([x, y]) => new Vector3(x, y, 0)));
const profAt = (() => { const q = new Vector3(), T = Array.from({ length: 65 }, (_, i) => profCurve.getPoint(i / 64).clone()); return (u) => { const f = clamp(u, 0, 1) * 64, i = Math.min(63, f | 0); return q.lerpVectors(T[i], T[i + 1], f - i); }; })();

// q pleats are done (0 = flat round, 18 = closed). Writes positions into g.
function momoShape(g, q, Mx, L) {
  const p = g.attributes.position;
  for (let j = 0; j <= L; j++) {
    const v = j / L, pr = profAt(v), cr = pr.x, cy = pr.y;
    for (let i = 0; i < Mx; i++) {
      const u = i / Mx, th = u * 6.28319, done = q >= PLEATS ? 1 : smooth(0, 1, clamp((q - u * PLEATS) * 0.6 + 0.4, 0, 1));
      // closed: folds lean over one another towards the top
      const s = (u * PLEATS + 0.9 * smooth(0.35, 1, v)) % 1, fold = s < 0.72 ? s / 0.72 : (1 - s) / 0.28, amp = 0.23 * smooth(0.36, 0.72, v);
      const r1 = cr * (1 + amp * (fold - 0.55)), y1 = cy + 0.012 * amp * fold;
      const r0 = v * 0.93 * (1 + 0.02 * Math.sin(th * 5 + 1)), y0 = 0.012 + 0.1 * smooth(0.35, 1, v) * (0.8 + 0.35 * Math.sin(th * 7)) * (q > 0 ? 1.7 : 1);
      const r = lerp(r0, r1, done), y = lerp(y0, y1, done), t2 = th + 0.32 * smooth(0.55, 1, v) * done;
      p.setXYZ(j * Mx + i, Math.cos(t2) * r, y, Math.sin(t2) * r);
    }
  }
  p.needsUpdate = true; g.computeVertexNormals(); g.attributes.normal.needsUpdate = true;
}
function momoGeo(Mx = 216, L = 40) {
  const g = new BufferGeometry(), ix = []; g.setAttribute('position', new BufferAttribute(new Float32Array((L + 1) * Mx * 3), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array((L + 1) * Mx * 3).fill(1), 3));
  for (let j = 0; j < L; j++) for (let i = 0; i < Mx; i++) { const a = j * Mx + i, b = j * Mx + (i + 1) % Mx, c = a + Mx, d = b + Mx; ix.push(a, c, b, b, c, d); }
  g.setIndex(ix); momoShape(g, PLEATS, Mx, L); g.userData = { Mx, L }; return g;
}
const COOKED = {
  raw: { a: '#f6ecd2', b: '#efe0bd', c: '#fff8e6', r: 0.75 },
  steam: { a: '#f4e8cb', b: '#e2cd9c', c: '#fffaf0', r: 0.28 },
  oil: { a: '#e0a04a', b: '#a8581c', c: '#f3c676', r: 0.36 },
  coal: { a: '#d2421a', b: '#2c100a', c: '#ee7a2c', r: 0.5 },
  chilli: { a: '#a8240e', b: '#5a0f06', c: '#d8501f', r: 0.14 },
};
// Colour by fire: pale and wet, golden and blistered, charred, or lacquered.
function momoColour(g, mode, seed = 1) {
  const C = COOKED[mode], a = col(C.a), b = col(C.b), hi = col(C.c), q = new Color(), p = g.attributes.position, c = g.attributes.color, { Mx, L } = g.userData;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = ((i / Mx) | 0) / L, u = (i % Mx) / Mx, s = (u * PLEATS + 0.9 * smooth(0.35, 1, v)) % 1, crest = smooth(0.4, 0.75, s) * smooth(1, 0.86, s) * smooth(0.4, 0.75, v), valley = smooth(0.8, 1, s) * smooth(0.4, 0.8, v);
    const n = noise2(x * 4 + seed * 5, z * 4 + y * 5 + seed), n2 = noise2(x * 11 + seed, z * 11 - y * 9);
    q.copy(a).lerp(hi, crest * 0.75);
    if (mode === 'steam') q.lerp(b, 0.35 * valley + 0.4 * smooth(0.12, 0, y));
    else if (mode === 'oil') q.lerp(b, 0.25 * valley + 0.65 * smooth(0.5, 0.8, n) + 0.5 * smooth(0.12, 0, y) + 0.35 * smooth(0.62, 0.75, n2));
    else if (mode === 'coal') q.lerp(b, clamp(0.35 * valley + 0.95 * smooth(0.55, 0.78, n) * (0.4 + 0.6 * smooth(0.1, 0.4, y)) + 0.7 * crest * smooth(0.45, 0.62, n2), 0, 0.95));
    else if (mode === 'chilli') q.lerp(b, 0.5 * valley + 0.35 * smooth(0.45, 0.8, n));
    else q.lerp(b, 0.4 * valley);
    c.setXYZ(i, q.r, q.g, q.b);
  }
  c.needsUpdate = true;
}
const smallM = {};
function momoSmall(mode) { if (smallM[mode]) return smallM[mode]; const g = momoGeo(72, 14); momoColour(g, mode, 2); return (smallM[mode] = g); }

const FILL = { veg: ['#e3e2b8', ['#e08a3c', '#a9bf6a', '#f1ead0', '#6f9a4a', '#efe6c0']], paneer: ['#fbf3dc', ['#fffaf0', '#f4e6c2', '#6aa03e', '#fff4d8']], chicken: ['#d9b18e', ['#e6c6a4', '#c4906a', '#6aa03e', '#dcb08a']] };

function momoView(M, el) {
  const g = new Group(), R = rng(12);
  const mk = std('#ffffff', 0.3, 0, { vertexColors: true, side: DoubleSide }), geo = momoGeo(), G2 = momoGeo();
  // where the six sit
  const spots = [[0, 0.52], [-1.18, 0.46], [1.18, 0.46], [-1.16, -0.62], [0, -0.66], [1.16, -0.62]];
  const main = new Mesh(geo, mk); main.position.set(0, 0, 0.52); main.rotation.y = Math.PI; g.add(main);
  const sibs = spots.slice(1).map(([x, z], i) => { const m = new Mesh(G2, mk); m.position.set(x, 0, z); m.rotation.y = i * 1.7 + 0.6; m.userData.s = 0.95; g.add(m); return m; });

  // one is cut in half, so the filling shows
  const cut = new Group(), plane = new Plane(new Vector3(0, 0, -1), 0), half = new Mesh(G2, mk.clone()); half.material.clippingPlanes = [plane]; half.rotation.y = 0.5; cut.add(half);
  const sh = new Shape(), inn = new Shape(); PROF.forEach(([x, y], i) => { i ? sh.lineTo(x, y) : sh.moveTo(x, y); }); [...PROF].reverse().forEach(([x, y]) => sh.lineTo(-x, y));
  const IN = [[0, 0.055], [0.3, 0.06], [0.42, 0.12], [0.43, 0.21], [0.35, 0.3], [0.2, 0.37], [0, 0.4]]; IN.forEach(([x, y], i) => { i ? inn.lineTo(x, y) : inn.moveTo(x, y); }); [...IN].reverse().forEach(([x, y]) => inn.lineTo(-x, y));
  const rindM = std('#f3e6c6', 0.5), rind = new Mesh(new ShapeGeometry(sh), rindM); rind.position.z = 0.001; const fillG = new Group(); fillG.position.z = 0.006; cut.add(rind, fillG);
  const inside = {}; for (const k in FILL) { const gr = new Group(), base = new Mesh(new ShapeGeometry(inn), std(FILL[k][0], 0.6)); gr.add(base); const l = [], r = rng(5); for (let i = 0; i < 120; i++) { const x = (r() - 0.5) * 0.8, y = 0.08 + r() * 0.29; if (Math.abs(x) > 0.41 - Math.max(0, y - 0.2) * 1.3) continue; const s = k === 'chicken' ? 0.03 : 0.024; l.push({ p: [x, y, 0.004], s: [s * (0.7 + r()), s * (0.6 + r() * 0.8), 0.02], r: [0, 0, r() * 6], c: pick(FILL[k][1], r) }); } gr.add(inst(blobGeo(1, 0.4, 3, 0.85), std('#ffffff', 0.5), l)); fillG.add(gr); inside[k] = gr; }
  cut.position.set(1.18, 0, 0.62); cut.rotation.y = -0.18; g.add(cut);

  // the filling of the one you pleat
  const heap = {}; for (const k in FILL) { const l = [], r = rng(8); for (let i = 0; i < 150; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 0.33; l.push({ p: [Math.cos(a) * q, 0.03 + mound(Math.cos(a) * q, Math.sin(a) * q, 0.36, 0.27) * (0.5 + 0.5 * r()), Math.sin(a) * q], s: 0.034 + r() * 0.03, r: [r() * 6, r() * 6, 0], c: pick(FILL[k][1], r) }); } heap[k] = inst(blobGeo(1, 0.4, 3, 0.75), std('#ffffff', 0.55), l); heap[k].position.z = 0.52; g.add(heap[k]); }

  // the four places
  const set = {}; const st = steam(12, 1.5, 0.34, 1.25); st.g.position.set(0, 0.35, -0.1);
  { const s = new Group(); // aluminium steamer tier with holes
    s.add(new Mesh(lathe([[0, -0.03], [2.02, -0.03], [2.02, 0.4], [2.12, 0.4], [2.12, -0.42], [1.95, -0.42], [1.95, -0.06], [0, -0.06]], 96), M.alu)); const h = []; for (let i = 0; i < 240; i++) { const a = i * 2.39996, q = Math.sqrt(i / 240) * 1.93; h.push({ p: [Math.cos(a) * q, -0.026, Math.sin(a) * q], r: [-1.5708, 0, 0] }); } s.add(inst(new CircleGeometry(0.036, 12), std('#4c4d50', 0.6), h, false)); for (const x of [-2.12, 2.12]) { const k = new Mesh(new TorusGeometry(0.2, 0.035, 8, 20, 3.14), M.alu); k.position.set(x, 0.1, 0); k.rotation.set(Math.PI / 2, 0, x > 0 ? -1.57 : 1.57); s.add(k); }
    s.add(st.g); set.steam = s; }
  const bub = []; let oilB;
  { const s = new Group(); s.add(new Mesh(lathe([[0, -0.5], [1.2, -0.42], [1.8, -0.1], [2.12, 0.3], [2.2, 0.34], [2.18, 0.38], [2.06, 0.33], [1.76, -0.02], [1.2, -0.34], [0, -0.42]], 96), M.iron)); const o = new Mesh(new CircleGeometry(1.93, 72), std('#c9851f', 0.06, 0, { transparent: true, opacity: 0.86 })); o.rotation.x = -Math.PI / 2; o.position.y = 0.13; o.renderOrder = 1; s.add(o);
    for (let i = 0; i < 150; i++) { const k = spots[i % 6], a = R() * 6.283, q = 0.47 + R() * R() * 0.22; bub.push([k[0] + Math.cos(a) * q, k[1] + Math.sin(a) * q, R(), 0.018 + R() * 0.036]); } oilB = inst(new SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.57), std('#ffe2a0', 0.08, 0, { transparent: true, opacity: 0.72 }), bub.map((b) => ({ p: [b[0], 0.13, b[1]], s: b[3] })), false); oilB.renderOrder = 2; s.add(oilB);
    for (const x of [-1, 1]) { const k = new Mesh(new TorusGeometry(0.26, 0.05, 10, 24), M.iron); k.position.set(x * 2.36, 0.36, 0); k.rotation.x = 1.3; s.add(k); } set.oil = s; }
  const bed = coalBed(low ? 260 : 520, 4.1, 2.5, R), heat = new PointLight('#ff5a1a', 0, 6, 1.4); heat.position.set(0, -0.1, 0.2);
  { const s = new Group(); bed.g.position.y = -0.42; s.add(bed.g, heat); for (const [w, d, x, z] of [[4.3, 0.12, 0, 1.28], [4.3, 0.12, 0, -1.36], [0.12, 2.76, -2.15, -0.04], [0.12, 2.76, 2.15, -0.04]]) s.add(box(w, 0.62, d, M.iron, x, -0.24, z)); for (const z of [0.5, -0.64]) { const r = cyl(0.022, 0.022, 5.1, M.steel, 0.25, 0.24, z, 10); r.rotation.z = Math.PI / 2; s.add(r); const k = new Mesh(new TorusGeometry(0.085, 0.02, 8, 20), M.steel); k.position.set(2.88, 0.24, z); s.add(k); } set.coal = s; }
  { const s = new Group(), p = plate(M); p.scale.setScalar(4.15); p.position.y = -0.16; s.add(p); const cg = new CircleGeometry(1, 120); cg.rotateX(-Math.PI / 2); { const q = cg.attributes.position; for (let i = 1; i < q.count; i++) { const a = i / 120 * 6.283, k = 1 + 0.05 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 9); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } cg.deleteAttribute('uv'); } const sauce = new Mesh(cg, M.wet.clone()); paint(sauce.geometry, '#96180a', (q, x, y, z) => q.lerp(col('#c93a12'), smooth(0.45, 0.8, noise2(x * 6, z * 6)))); sauce.scale.set(1.62, 1, 1.24); sauce.position.set(0, 0.03, -0.02); s.add(sauce);
    const l1 = [], l2 = [], l3 = []; for (let i = 0; i < 17; i++) { const a = i * 2.4 + 0.3, q = 0.35 + (i / 17) * 1.35, it = { p: [Math.cos(a) * q, 0.1 + R() * 0.05, Math.sin(a) * q * 0.82], r: [(R() - 0.5) * 0.7, R() * 6, (R() - 0.5) * 0.7], s: 1.7 + R() * 0.8 }; (i % 3 === 0 ? l1 : i % 3 === 1 ? l2 : l3).push(it); } s.add(inst(bits.capsiSq(), M.wet, l1), inst(bits.redSq(), M.wet, l2), inst(bits.onion(), M.wet, l3));
    const sp = [], se = []; for (let i = 0; i < 90; i++) { const k = spots[i % 6], a = R() * 6.283, q = R() * 0.42; const y = q < 0.12 ? 0.56 : 0.5 - q * 0.42; (i % 2 ? sp : se).push({ p: [k[0] + Math.cos(a) * q, y - 0.0, k[1] + Math.sin(a) * q], r: [i % 2 ? 1.2 + R() * 0.6 : 0, R() * 6, 0], s: i % 2 ? 2.4 : 2.6 }); } s.add(inst(bits.spring(), M.food, sp), inst(bits.seed(), M.food, se)); set.chilli = s; }
  { const s = new Group(); const b = box(4.6, 0.16, 3.1, M.wood, 0, -0.085, -0.05); s.add(b); const fl = new Mesh(new CircleGeometry(1.25, 40), std('#ffffff', 1, 0, { transparent: true, opacity: 0.5, map: tex(256, 256, (k) => { k.clearRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { const a = hash2(i, 1) * 6.28, q = Math.pow(hash2(i, 2), 0.7) * 126; k.fillStyle = `rgba(255,252,240,${0.5 * (1 - q / 130)})`; k.beginPath(); k.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 1 + hash2(i, 3) * 6, 0, 7); k.fill(); } }) })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.002, 0.45); s.add(fl);
    const pin = new Group(); const pr = cyl(0.1, 0.1, 1.15, M.white, 0, 0, 0, 20); pr.material = std('#d9b483', 0.6); pin.add(pr, cyl(0.045, 0.055, 0.32, pr.material, 0, 0.72, 0, 14), cyl(0.055, 0.045, 0.32, pr.material, 0, -0.72, 0, 14)); pin.rotation.set(Math.PI / 2, 0, 1.15); pin.position.set(-1.35, 0.1, -0.75); s.add(pin); for (const [x, z] of [[1.25, -0.8], [1.5, -0.3], [0.8, -1.0]]) { const d = ball(0.2, std('#f3e7ca', 0.8), x, 0.13, z, 20); d.scale.y = 0.72; s.add(d); } set.raw = s; }
  for (const k in set) { shade(set[k]); g.add(set[k]); }
  oilB.castShadow = false;

  let shown = '', mode = '', q = PLEATS, pop = 1, fillK = '', close = 1;
  const settle = (raw) => { sibs.forEach((m, i) => { m.visible = !raw && i !== 1; }); cut.visible = !raw; };
  function apply() {
    const pl = +(el.dataset.pleat ?? PLEATS), fire = el.dataset.fire || 'steam', f = el.dataset.fill || 'veg', want = pl >= PLEATS ? fire : 'raw';
    if (f !== fillK) { fillK = f; for (const k in heap) heap[k].visible = false; for (const k in inside) inside[k].visible = k === f; }
    if (want !== mode) { mode = want; for (const k in set) set[k].visible = k === mode; momoColour(geo, mode, 1); momoColour(G2, mode, 4); mk.roughness = half.material.roughness = COOKED[mode].r; rindM.color.set(mode === 'steam' || mode === 'raw' ? '#f3e6c6' : COOKED[mode].a); settle(mode === 'raw'); heat.intensity = mode === 'coal' ? 3 : 0; if (shown) pop = 0; shown = mode; const up = mode === 'coal' ? 0.08 : mode === 'oil' ? -0.02 : 0; [main, ...sibs, cut].forEach((m) => { m.position.y = up; }); for (const k in heap) heap[k].position.y = up; }
    return pl;
  }
  apply();
  shade(g);
  return {
    group: g, raw: true, fov: 26, rot: 0, clamp: 0.6, spin: 0, still: true, sun: [-2.6, 5, 2.4], cast: 3.4, envI: 0.8,
    fit(cam, a) { const w = 5.0, h = 3.5, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan) + 0.8; cam.position.set(0, d * 0.56 + 0.1, d * 0.83); cam.lookAt(0, 0.06, 0); },
    update(t, dt, v, still) {
      clock.value = still ? 1.4 : t; const target = apply(); let busy = false;
      if (Math.abs(q - target) > 0.01) { q = still ? target : q + (target - q) * Math.min(1, dt * (target >= PLEATS || target === 0 ? 7 : 9)); if (Math.abs(q - target) < 0.02) q = target; momoShape(geo, q, geo.userData.Mx, geo.userData.L); busy = true; }
      heap[fillK].visible = q < PLEATS - 0.5; heap[fillK].scale.setScalar(lerp(1, 0.86, clamp(q / PLEATS, 0, 1)));
      if (pop < 1) { pop = still ? 1 : Math.min(1, pop + dt * 1.7); busy = true; }
      [main, sibs[0], sibs[2], sibs[3], sibs[4], cut].forEach((m, i) => { const k = mode === 'raw' ? 1 : backOut(seg01(pop, i * 0.08, 0.6 + i * 0.08)), b = i ? 0.95 : 1; m.scale.set(b, b * tiny(k), b); });
      if (mode === 'steam') st.tick(t, still); if (mode === 'coal') bed.tick(still ? 0 : t);
      if (mode === 'oil') { bub.forEach((b, i) => { const u = (still ? b[2] : t * 1.6 + b[2] * 9) % 1; tmp.position.set(b[0], 0.13, b[1]); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(tiny(b[3] * Math.sin(u * Math.PI))); tmp.updateMatrix(); oilB.setMatrixAt(i, tmp.matrix); }); oilB.instanceMatrix.needsUpdate = true; }
      // the half that is cut always faces the camera's side
      cut.updateWorldMatrix(true, false); plane.normal.set(0, 0, -1).transformDirection(cut.matrixWorld); plane.constant = -plane.normal.dot(tmpV.setFromMatrixPosition(cut.matrixWorld));
      return busy;
    },
  };
}
const tmpV = new Vector3();
