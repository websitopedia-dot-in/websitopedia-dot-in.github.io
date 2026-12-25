/* ---------- the basement room: street light on the stairs, a letter board, four seats ---------- */

const ITEMS = { blood: ['BLOOD TEST', 'खून की जाँच', 6], ecg: ['ECG', 'ईसीजी', 8], bp: ['BP CHECK', 'बीपी जाँच', 7], drop: ['SAMPLE DROP', 'सैंपल जमा', 2] };

function terrazzo() {
  const t = tex(512, 512, (g) => { g.fillStyle = '#d9e2d6'; g.fillRect(0, 0, 512, 512); const R = rng(8); for (let i = 0; i < 520; i++) { g.fillStyle = ['#8fb39b', '#e9a7ab', '#2f5a4f', '#f7f6ee', '#c9684f'][(R() * 5) | 0]; const x = R() * 512, y = R() * 512, r = 2 + R() * 7; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + R() * 0.5, q = r * (0.6 + R() * 0.7); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.fillStyle = '#b9a25e'; g.fillRect(0, 0, 512, 3); g.fillRect(0, 0, 3, 512); });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function tiles(a, b) {
  const t = tex(256, 256, (g) => { g.fillStyle = b; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const c = col(a); c.offsetHSL(0, 0, (hash2(i, j) - 0.5) * 0.035); g.fillStyle = '#' + c.getHexString(); g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function palm(M, seed = 3, n = 11, h = 2.3) { // an areca palm in a white pot
  const g = new Group(), R = rng(seed); g.add(new Mesh(lathe([[0, 0], [0.26, 0], [0.38, 0.66], [0.41, 0.68], [0.41, 0.74], [0.35, 0.74], [0.34, 0.64], [0, 0.64]], 40), M.white), cyl(0.34, 0.34, 0.02, M.dark, 0, 0.66, 0, 24));
  const lf = []; for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), L = h * (0.75 + R() * 0.4), out = 0.5 + R() * 0.6, pts = []; for (let k = 0; k <= 5; k++) { const q = k / 5; pts.push(V(Math.cos(a) * out * q * q * 1.4, 0.66 + L * (q - 0.3 * q * q * q), Math.sin(a) * out * q * q * 1.4)); }
    const cv = new CatmullRomCurve3(pts); g.add(new Mesh(new TubeGeometry(cv, 14, 0.016, 6), std('#a8b45a', 0.7)));
    for (let k = 0; k < 13; k++) { const q = 0.36 + k / 13 * 0.63, p = cv.getPoint(q), d = cv.getTangent(q); for (const s of [-1, 1]) { const side = V(-d.z, 0, d.x).normalize().multiplyScalar(s), dir = d.clone().multiplyScalar(0.75).add(side).add(V(0, -0.22, 0)).normalize(), len = 0.5 * (1 - Math.abs(q - 0.62) * 1.3); lf.push([p, dir, len]); } }
  }
  const s = new Shape(); s.moveTo(0, -0.0); s.quadraticCurveTo(0.055, 0.35, 0, 1); s.quadraticCurveTo(-0.055, 0.35, 0, 0); const geo = new ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false, curveSegments: 5 }), m = new InstancedMesh(geo, M.leaf, lf.length), o = new Object3D();
  lf.forEach(([p, d, l], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(UP, d); o.scale.set(1, l, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; g.add(m); return g;
}
// what sits on each seat once it is chosen
const PROP = {
  blood(M) { const g = new Group(); g.add(rbox(0.56, 0.08, 0.24, 0.03, M.white, 0, 0.05, 0), rbox(0.56, 0.05, 0.24, 0.02, M.white, 0, 0.24, 0)); for (const x of [-0.24, 0.24]) g.add(box(0.03, 0.2, 0.2, M.white, x, 0.15, 0)); ['#d23c25', '#8a63c9', '#8d979a'].forEach((c, i) => { const x = (i - 1) * 0.16; g.add(cyl(0.05, 0.05, 0.3, std('#7a1420', 0.2), x, 0.22, 0, 20), cyl(0.05, 0.05, 0.16, M.white, x, 0.4, 0, 20), cyl(0.064, 0.064, 0.13, std(c, 0.45), x, 0.51, 0, 20)); }); return g; },
  ecg(M) { const g = new Group(), t = tex(512, 128, (k) => paper(k, 512, 128, 26, 0, () => 0)), r = cyl(0.17, 0.17, 0.4, std('#fbdcdc', 0.8), 0, 0.17, 0, 36); r.rotation.z = Math.PI / 2; g.add(r); const c = cyl(0.05, 0.05, 0.41, M.dark, 0, 0.17, 0, 20); c.rotation.z = Math.PI / 2; g.add(c); const s = new Mesh(new PlaneGeometry(0.4, 0.62, 1, 12), std('#ffffff', 0.8, 0, { map: t, side: DoubleSide })), p = s.geometry.attributes.position, u = s.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const q = 0.5 - p.getY(i) / 0.62; p.setXYZ(i, p.getX(i), 0.02 + 0.05 * Math.pow(q, 3), q * 0.52 + 0.02); u.setXY(i, q * 0.9, u.getX(i)); } s.geometry.computeVertexNormals(); g.add(s); return g; },
  bp(M) { const g = new Group(), cu = rbox(0.5, 0.3, 0.2, 0.1, std('#27566b', 0.85), -0.05, 0.16, 0); g.add(cu, rbox(0.1, 0.31, 0.21, 0.03, std('#1d4152', 0.9), 0.1, 0.16, 0)); const d = cyl(0.15, 0.15, 0.06, M.steel, 0.12, 0.42, 0.06, 36); d.rotation.x = Math.PI / 2 - 0.25; const f = new Mesh(CircleGeo(0.128), std('#fdfcf6', 0.5)); f.position.set(0.12, 0.428, 0.096); f.rotation.x = -0.25; const nd = box(0.012, 0.1, 0.006, M.red, 0.14, 0.46, 0.1); nd.rotation.z = -0.6; g.add(d, f, nd); g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0.1, 0.28, 0.08), V(0.32, 0.2, 0.16), V(0.36, 0.08, 0.22), V(0.24, 0.07, 0.3)]), 20, 0.016, 8), M.dark)); const b = ball(0.075, M.dark, 0.18, 0.075, 0.32, 20); b.scale.set(1.35, 1, 1); g.add(b); return g; },
  drop(M) { const g = new Group(); g.add(cyl(0.15, 0.13, 0.3, std('#f6f3e4', 0.35), 0, 0.15, 0, 36), cyl(0.165, 0.165, 0.09, M.red, 0, 0.345, 0, 36)); const l = new Mesh(new CylinderGeometry(0.147, 0.139, 0.16, 36, 1, true, -0.9, 1.8), std('#ffffff', 0.7)); l.position.y = 0.16; g.add(l); for (let i = 0; i < 3; i++) g.add(box(0.12, 0.008, 0.004, M.dark, 0, 0.11 + i * 0.045, 0.146)); return g; },
};

function roomView(M, el) {
  const g = new Group(), FZ = -1.55, wallM = std('#b9d8c1', 0.95), dado = tiles('#1f5a4e', '#123c34'); dado.repeat.set(14, 1.5);
  const fl = terrazzo(); fl.repeat.set(9, 5); const floor = new Mesh(new PlaneGeometry(26, 14), std('#ffffff', 0.32, 0, { map: fl })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 4); g.add(floor);
  g.add(box(26, 9, 0.2, wallM, 0, 4.5, FZ - 0.1), box(26, 1.62, 0.06, std('#ffffff', 0.22, 0, { map: dado }), 0, 0.81, FZ), box(26, 0.09, 0.12, M.red, 0, 1.66, FZ + 0.02));
  // the stairs run up along the wall to the street
  const st = new Group(), step = std('#cfd6cb', 0.7), nose = std('#d23c25', 0.6), n = 12, x0 = -2.95, tr = 0.42, rs = 0.33;
  for (let i = 0; i < n; i++) { const h = (i + 1) * rs, x = x0 - (i + 0.5) * tr; st.add(box(tr, h, 1.5, step, x, h / 2, FZ + 0.78), box(0.05, 0.05, 1.5, nose, x + tr / 2 - 0.02, h - 0.022, FZ + 0.785)); }
  const slope = Math.atan2(rs, tr), rail = (z) => { const a = V(x0 + 0.05, 1.1, z), b = V(x0 - n * tr, 1.1 + n * rs, z); st.add(beam(a, b, 0.045, M.steel, 14), beam(V(a.x, 0, z), a, 0.035, M.steel, 12)); for (let i = 2; i < n; i += 3) st.add(beam(V(x0 - (i + 0.5) * tr, (i + 1) * rs, z), V(x0 - (i + 0.5) * tr, 1.1 + (i + 0.5) * rs, z), 0.028, M.steel, 10)); }; rail(FZ + 1.46); void slope;
  g.add(st);
  // the board
  const bw = 5.3, bh = 2.62, bd = new Group(); bd.position.set(0.05, 4.15, FZ + 0.2); g.add(bd); bd.add(rbox(bw + 0.24, bh + 0.24, 0.3, 0.07, M.red)); const c = document.createElement('canvas'); c.width = 1590; c.height = 786; const k = c.getContext('2d'), map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const face = new Mesh(new PlaneGeometry(bw, bh), new MeshBasicMaterial({ map, toneMapped: false })); face.position.z = 0.16; bd.add(face); for (const s of [-1, 1]) bd.add(beam(V(s * 2, bh / 2, 0), V(s * 2, 4, 0), 0.03, M.steelDk));
  const draw = (keys, out) => {
    const gr = k.createLinearGradient(0, 0, 0, 786); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(1, '#fbf1d8'); k.fillStyle = gr; k.fillRect(0, 0, 1590, 786); k.textBaseline = 'middle';
    k.fillStyle = '#d23c25'; k.textAlign = 'left'; k.font = '400 158px ' + FACE; k.fillText('मध्यांतर', 56, 112); k.textAlign = 'right'; k.fillStyle = '#12362f'; k.font = '700 84px ' + BODY; k.fillText(keys.length ? out : 'PICK A SEAT', 1534, 114);
    const on = ['blood', 'ecg', 'bp', 'drop'].filter((q) => keys.includes(q)), RH = Math.min(194, 582 / Math.max(1, on.length)), z = Math.min(1.12, RH / 142); k.fillStyle = 'rgba(18,54,47,0.28)'; for (let y = 204; y < 786; y += RH) k.fillRect(0, y, 1590, 5);
    on.forEach((q, i) => { const y = 204 + RH * (i + 0.55), I = ITEMS[q]; k.fillStyle = '#182420'; k.textAlign = 'left'; k.font = `700 ${112 * z}px ${BODY}`; k.fillText(I[0], 56, y); const w = k.measureText(I[0]).width; k.fillStyle = '#58716a'; k.font = `600 ${66 * z}px ${BODY}`; k.fillText(I[1], 56 + w + 36, y); k.fillStyle = '#d23c25'; k.textAlign = 'right'; k.font = `700 ${112 * z}px ${BODY}`; k.fillText(I[2] + ' MIN', 1534, y); });
    map.needsUpdate = true;
  };
  // the seats
  const X = (i) => (i - 1.5) * STEP + 0.05, seats = Object.keys(ITEMS).map((q, i) => { const s = new Group(); s.position.set(X(i), 0, 0.1); s.add(seatBack(M, String(i + 1))); const pan = seatPan(M); s.add(pan); const pr = PROP[q](M); pr.position.set(0, PAN + 0.15, 0.1); s.add(pr); g.add(s); return { q, pan, pr, a: -1.32, v: 0, up: 1 }; });
  for (let i = 0; i <= 4; i++) { const s = seatSide(M); s.position.set(X(i) - STEP / 2, 0, 0.1); g.add(s); }
  const pl = palm(M, 5, 12, 2.5); pl.position.set(3.75, 0, -0.35); g.add(pl);
  shade(g); face.castShadow = false;
  // daylight falling down the stairs, seen in the dusty air like a projector beam
  const beamT = tex(512, 512, (k) => { for (let i = 0; i < 34; i++) { const q = i / 33, a = lerp(0, 74, q), b = lerp(0, 150, q), sh = k.createLinearGradient(0, 0, 420, 512); sh.addColorStop(0, 'rgba(255,240,205,0.05)'); sh.addColorStop(0.55, 'rgba(255,240,205,0.032)'); sh.addColorStop(1, 'rgba(255,240,205,0.006)'); k.fillStyle = sh; k.beginPath(); k.moveTo(0, a * 0.6); k.lineTo(512, 300 + b); k.lineTo(512, 512); k.lineTo(140 + b * 0.8, 512); k.lineTo(0, 250 - a); k.fill(); } k.globalCompositeOperation = 'destination-in'; for (const [x0, y0, x1, y1] of [[200, 0, 505, 0], [0, 380, 0, 508]]) { const f = k.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = f; k.fillRect(0, 0, 512, 512); } });
  const beamM = new MeshBasicMaterial({ map: beamT, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), bm = new Mesh(new PlaneGeometry(9.2, 5.1), beamM); bm.position.set(-2.4, 2.5, 0.75); bm.renderOrder = 5; g.add(bm);
  const glow = new PointLight('#fff1cf', 9, 7, 1.6); glow.position.set(0, 4.1, 0.9); g.add(glow);
  let shown = null;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, clamp: 0.12, sun: [-6.6, 7.4, 4.2], cast: 7, live: true, envI: 0.5, keyI: 2.7, hemi: 0.5, rimI: 0.3,
    fit(cam, a, v) { const t = Math.tan(MathUtils.degToRad(12)), small = v.rect && v.rect.width < 700, wide = a > 1.25 && !small, w = a < 1 || small ? 5.8 : wide ? 8.4 : 6.6, h = small ? 5.55 : 6.5, d = Math.max(w / 2 / (t * a), h / 2 / t), cx = wide ? -0.55 : 0.05, cy = small ? Math.max(3.05, d * t - 0.5) : Math.max(2.72, d * t - 0.6); cam.position.set(cx + d * 0.045, cy + d * 0.045, d); cam.lookAt(cx, cy, 0); },
    update(t, dt, v, still) {
      const keys = (el.dataset.pick || '').split(',').filter(Boolean), sig = keys + el.dataset.out; if (sig !== shown) { shown = sig; draw(keys, el.dataset.out || ''); } let busy = false;
      seats.forEach((s) => { const on = keys.includes(s.q), goal = on ? 0 : -1.32; if (still) { s.a = goal; s.up = on ? 0 : 1; } else { s.v += ((goal - s.a) * 70 - s.v * 8.5) * dt; s.a += s.v * dt; if (s.a > 0) { s.a = 0; s.v *= -0.3; } if (s.a < -1.4) { s.a = -1.4; s.v *= -0.3; } s.up = ease(s.up, on && s.a > -0.25 ? 0 : 1, dt, on ? 7 : 14); } s.pan.rotation.x = s.a; s.pr.scale.setScalar(tiny(1 - s.up)); s.pr.visible = s.up < 0.98; s.pr.position.y = PAN + 0.15 + s.up * 0.5; if (Math.abs(goal - s.a) > 0.002) busy = true; });
      beamM.opacity = still ? 0.6 : 0.57 + Math.sin(t * 0.7) * 0.05; return busy;
    },
  };
}
