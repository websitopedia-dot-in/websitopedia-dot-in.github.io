/* ---------- the colony block: a home visit, by the hour and the floor ---------- */

function scooter(M) {
  const g = new Group(), c = std('#e8e3d4', 0.35, 0.1), blk = M.dark;
  const s = new Shape(); s.moveTo(-0.75, 0.42); s.lineTo(-0.7, 0.75); s.quadraticCurveTo(-0.4, 0.84, -0.05, 0.72); s.lineTo(0, 0.34); s.lineTo(0.42, 0.32); s.lineTo(0.62, 0.95); s.lineTo(0.72, 0.95); s.lineTo(0.58, 0.22); s.lineTo(-0.1, 0.2); s.lineTo(-0.35, 0.28); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), c); b.position.z = -0.11; g.add(b);
  for (const x of [-0.55, 0.72]) { const w = new Mesh(new TorusGeometry(0.2, 0.06, 10, 24), blk); w.position.set(x, 0.26, 0); g.add(w); const hub = cyl(0.1, 0.1, 0.1, M.steel, x, 0.26, 0, 14); hub.rotation.x = Math.PI / 2; g.add(hub); }
  g.add(box(0.62, 0.09, 0.26, blk, -0.4, 0.86, 0), beam(V(0.7, 0.9, 0), V(0.62, 1.12, 0), 0.03, blk), beam(V(0.6, 1.14, -0.3), V(0.6, 1.14, 0.3), 0.022, blk), beam(V(0.72, 0.3, 0), V(0.68, 0.9, 0), 0.03, M.steelDk));
  const bx = box(0.46, 0.4, 0.46, M.white, -0.72, 1.12, 0); g.add(bx, box(0.47, 0.06, 0.47, std("#7d59cf", 0.5), -0.72, 1.24, 0));
  g.rotation.y = 0;
  return g;
}
function tree(M, R, x, z, h, spread, tone) {
  const g = new Group(), pts = [V(0, 0, 0), V(0.12, h * 0.3, 0.05), V(-0.08, h * 0.62, 0), V(0.1, h * 0.8, 0)];
  const tg = new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.2, 10), p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1.35 - p.getY(i) / h * 0.75; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.add(new Mesh(tg, M.bark));
  // Delhi's street trees wear a band of white and a band of red earth
  g.add(cyl(0.285, 0.31, 0.7, std('#f3efe4', 0.95), 0.03, 0.35, 0.01, 14), cyl(0.262, 0.286, 0.34, std('#a4402a', 0.95), 0.08, 0.87, 0.03, 14));
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; g.add(beam(V(0, h * 0.66, 0), V(Math.cos(a) * spread * 0.6, h * (0.86 + 0.06 * (i % 2)), Math.sin(a) * spread * 0.45), 0.055, M.bark, 6)); }
  const bl = [], lf = []; for (let i = 0; i < 30; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * spread, y = h * 0.9 + (R() - 0.25) * h * 0.3 * (1 - q / spread * 0.55); bl.push({ p: [Math.cos(a) * q, y, Math.sin(a) * q * 0.7], s: 0.42 + R() * 0.42, r: [R() * 3, R() * 3, 0], c: tint(tone, 0.1, R) }); }
  for (let i = 0; i < (low ? 260 : 620); i++) { const b = bl[(R() * bl.length) | 0], a = R() * 6.28, e = Math.acos(2 * R() - 1), q = b.s * 1.1; lf.push({ p: [b.p[0] + Math.sin(e) * Math.cos(a) * q, b.p[1] + Math.cos(e) * q, b.p[2] + Math.sin(e) * Math.sin(a) * q], s: [0.12, 0.03, 0.05], r: [R() * 3, R() * 3, R() * 3], c: tint(tone, 0.22, R) }); }
  g.add(inst(blobGeo(2, 0.5, 2, 0.4), M.leaf, bl), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), lf));
  g.position.set(x, 0, z); return g;
}
function brickTex() {
  return tex(512, 512, (g) => { g.fillStyle = '#b39a84'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = ['#a24a33', '#96412c', '#ae553b', '#8c3b28'][(hash2(r, c) * 4) | 0]; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28); } });
}

const FL = 1.62; // height of a floor
function jaali() { // a wall of round holes, the way the stairs of old colony blocks are lit
  const mk = (lit) => tex(256, 256, (c) => { c.fillStyle = lit ? '#000' : '#e7dcc6'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = lit ? '#fff' : '#3b2f3e'; c.beginPath(); c.arc(32 + i * 64, 32 + j * 64, 22, 0, 7); c.fill(); } });
  return [mk(false), mk(true)];
}
function homeView(M, el) {
  const g = new Group(), R = rng(21), brick = brickTex(); brick.wrapS = brick.wrapT = RepeatWrapping;
  const bmat = (rx, ry) => { const t = brick.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std('#ffffff', 0.92, 0, { map: t }); };
  const cream = std('#e6d3a8', 0.9), chaj = std('#cdb98d', 0.9), pane = '#33404f';
  // ground: lawn, path, kerb, lane
  const lawn = std('#ffffff', 1, 0, { map: (() => { const t = canvasNoise(128, 150, 255, 7, 3); t.repeat.set(16, 3); return t; })() }); lawn.color.set('#86a35c');
  g.add(box(70, 0.2, 9, lawn, 0, -0.1, -0.5), box(2.0, 0.06, 4.1, std('#cdbfa6', 0.95), 0, 0.02, 2.2), box(70, 0.4, 5.4, std('#75727c', 0.95), 0, -0.29, 6.6));
  const kb = []; for (let i = 0; i < 70; i++) kb.push({ p: [-34.5 + i, 0.0, 3.98], s: [0.98, 0.26, 0.2], c: i % 2 ? '#f3efe4' : '#e3b62c' }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.85), kb));
  // the block: four floors, two flats on each, stairs in the middle
  const W = 11.6, H = FL * 4; g.add(box(W, H, 3, bmat(9, 5), 0, H / 2, -2.6), box(W + 0.3, 0.22, 3.4, cream, 0, H + 0.1, -2.6), box(W, 0.55, 0.14, cream, 0, H + 0.42, -1.12), box(0.14, 0.55, 3, cream, -W / 2 + 0.07, H + 0.42, -2.6), box(0.14, 0.55, 3, cream, W / 2 - 0.07, H + 0.42, -2.6));
  for (let f = 1; f < 4; f++) g.add(box(W + 0.12, 0.16, 0.2, cream, 0, f * FL, -1.08));
  const [ja, jl] = jaali(), warm = '#ffc56b', stairs = [], flats = [], others = [];
  g.add(box(1.9, H + 1.1, 1.1, cream, 0, (H + 1.1) / 2, -1.3), box(2.2, 0.16, 1.5, chaj, 0, H + 1.16, -1.3));
  for (let f = 0; f < 4; f++) {
    const m = std('#ffffff', 0.8, 0, { map: ja, emissive: warm, emissiveMap: jl, emissiveIntensity: 0 }); stairs.push({ m, k: 0 });
    if (f) { const j = new Mesh(new PlaneGeometry(1.3, 1.3), m); j.position.set(0, f * FL + FL / 2 - 0.02, -0.735); g.add(j); }
    else { m.map = null; m.emissiveMap = null; m.color.set('#4a3b46'); g.add(box(1.1, 1.38, 0.06, m, 0, 0.7, -0.74), box(1.7, 0.12, 0.9, chaj, 0, 1.52, -0.4)); }
    for (const s of [-1, 1]) {
      const y = f * FL, wm = std(pane, 0.25, 0.1, { emissive: warm, emissiveIntensity: 0 }), dm = std('#5a4a52', 0.8, 0, { emissive: warm, emissiveIntensity: 0 });
      // the balcony: a dark recess, a door, a parapet
      g.add(box(1.72, 1.32, 0.05, dm, s * 2.05, y + 0.78, -1.08), box(0.62, 1.12, 0.07, std(['#3f7d74', '#8a5a3c', '#4b6fa5', '#7a7f4a'][(R() * 4) | 0], 0.6), s * 1.62, y + 0.66, -1.04), box(1.92, 0.12, 0.95, cream, s * 2.05, y + 0.06, -0.68), box(1.92, 0.5, 0.09, f ? cream : bmat(1.4, 0.4), s * 2.05, y + 0.36, -0.24), box(0.09, 0.5, 0.86, cream, s * 3.0, y + 0.36, -0.66));
      // the window under its chajja
      g.add(box(1.75, 0.95, 0.08, std('#f4efe2', 0.7), s * 4.3, y + 0.92, -1.08), box(1.55, 0.78, 0.1, wm, s * 4.3, y + 0.92, -1.06), box(1.95, 0.09, 0.62, chaj, s * 4.3, y + 1.48, -0.82));
      for (const d of [-0.39, 0, 0.39]) g.add(box(0.045, 0.78, 0.04, M.white, s * 4.3 + d, y + 0.92, -0.99)); for (let q = 0; q < 5; q++) g.add(box(1.55, 0.02, 0.02, M.steelDk, s * 4.3, y + 0.62 + q * 0.15, -0.96));
      const F = { wm, dm, k: 0, s, f, r: R() }; if (s > 0) flats[f] = F; else others.push(F);
      // washing and pots
      if (R() < 0.75) for (let q = 0; q < 4; q++) g.add(box(0.26, 0.34 + R() * 0.14, 0.02, std(['#d5587a', '#4b79c4', '#f3efe4', '#e9a63a', '#57a08a'][(R() * 5) | 0], 0.9), s * (1.5 + q * 0.33), y + 1.12, -0.32)); else g.add(beam(V(s * 1.3, y + 1.3, -0.3), V(s * 2.8, y + 1.3, -0.3), 0.01, M.dark));
      if (R() < 0.8) for (let q = 0; q < 3; q++) { const px = s * (1.3 + R() * 1.5); g.add(cyl(0.09, 0.07, 0.16, std('#b5643c', 0.9), px, y + 0.69, -0.24, 12)); const b = new Mesh(blobGeo(2, 0.5, q + f, 0.45), M.leaf.clone()); b.material.color.set('#5f9440'); b.scale.setScalar(0.15); b.position.set(px, y + 0.87, -0.24); g.add(b); }
    }
  }
  for (const [x, c] of [[-3.8, '#2b2b32'], [-2.7, '#2b2b32'], [3.4, '#e9e6f2'], [4.5, '#2b2b32']]) { const t = new Mesh(lathe([[0, 0], [0.42, 0], [0.44, 0.1], [0.42, 0.26], [0.45, 0.32], [0.42, 0.38], [0.42, 0.62], [0.28, 0.76], [0.15, 0.8], [0, 0.8]], 28), std(c, 0.6)); t.position.set(x, H + 0.2, -2.4); g.add(t); }
  // hedge and trees
  const hb = []; for (const s of [-1, 1]) for (let i = 0; i < 70; i++) hb.push({ p: [s * (1.45 + i * 0.17), 0.26 + R() * 0.12, 3.35 + (R() - 0.5) * 0.24], s: 0.22 + R() * 0.12, r: [R() * 3, R() * 3, 0], c: tint('#4f8038', 0.1, R) }); g.add(inst(blobGeo(1, 0.5, 5, 0.4), M.leaf, hb));
  g.add(tree(M, R, -6.3, 1.9, 5.6, 1.9, '#5f8d3a'), tree(M, R, 7.0, 1.6, 6.2, 2.1, '#6b9440'), tree(M, R, 11.5, -1, 5.3, 2.2, '#5c8a3e'), tree(M, R, -11.5, -1, 5.4, 2.3, '#668f3c'));
  for (const s of [-1, 1]) g.add(box(7, FL * 4, 3, bmat(6, 5), s * 13.4, FL * 2 - 0.1, -8), box(7.2, 0.22, 3.2, cream, s * 13.4, FL * 4, -8));
  const sc = scooter(M); sc.scale.setScalar(0.92); sc.position.set(0.9, -0.06, 5.0); g.add(sc);
  const lampPost = new Group(); lampPost.add(cyl(0.05, 0.07, 4.6, M.steelDk, 0, 2.3, 0, 10), beam(V(0, 4.55, 0), V(0.7, 4.75, 0.1), 0.035, M.steelDk)); const bulbM = std('#fff6dc', 0.4, 0, { emissive: '#ffd894', emissiveIntensity: 0 }); lampPost.add(box(0.4, 0.07, 0.16, bulbM, 0.8, 4.72, 0.1)); lampPost.position.set(-7.9, 0, 3.7); g.add(lampPost);
  shade(g);
  const street = new PointLight('#ffcf8a', 0, 11, 1.5); street.position.set(-3.6, 4.4, 6.0); g.add(street); const flatL = new PointLight('#ffbf66', 0, 5, 1.6); g.add(flatL);
  const moon = col('#8f9fe6'), dawn = col('#ffb37d'), noon = col('#fff4df'); let went = -1, climb = 0, ride = 1;
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, clamp: 0.32, sun: [-4, 8, 7], cast: 9, live: true, envI: 0.7, fog: [0xdfe3ee, 40, 90],
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(11)), w = a < 1 ? 9.4 : a < 1.7 ? 12.5 : 14, h = 9.7, d = Math.max(w / 2 / (t * a), h / 2 / t), cx = a < 1 ? 1.6 : 0.4, cy = Math.max(3.4, d * t - 1.5); cam.position.set(cx - d * 0.13, 2.2 + d * 0.075, d); cam.lookAt(cx, cy - 0.0, 0); },
    update(t, dt, v, still) {
      const h = +(el.dataset.min || 420) / 60, fl = +el.dataset.floor, day = smooth(5.7, 7.6, h) * (1 - smooth(16.9, 18.4, h)), low2 = clamp(Math.max(1 - Math.abs(h - 6.9) / 1.6, 1 - Math.abs(h - 17.2) / 1.5), 0, 1), dark = 1 - day, sx = Math.cos((h - 6.2) / 11.4 * 3.1416);
      v.key.color.copy(moon).lerp(noon, day).lerp(dawn, low2 * 0.8); v.key.intensity = lerp(0.36, 2.4, Math.max(day, low2 * 0.5)); v.key.position.set(-sx * 7, 6.4, 7); v.hemi.intensity = lerp(0.3, 0.75, day); v.rim.intensity = lerp(0.35, 1.2, day); v.scene.environmentIntensity = lerp(0.22, 0.72, day);
      // winter mist hangs over the lane until about nine
      const mist = (1 - smooth(7.4, 9.6, h)) * smooth(4, 6, h); v.scene.fog.color.set(el.dataset.haze || '#dfe3ee'); const dd = v.camera.position.z; v.scene.fog.near = dd + lerp(6, -1, mist); v.scene.fog.far = dd + lerp(60, 19, mist);
      if (fl !== went) { if (went >= 0 && !still) { climb = 0; ride = 0; } else climb = 9; went = fl; }
      ride = Math.min(1, ride + dt * 0.85); climb = still ? 9 : Math.min(9, climb + dt * (ride > 0.7 ? 2.3 : 0)); sc.position.x = lerp(-9, 0.9, 1 - Math.pow(1 - ride, 3));
      stairs.forEach((s, i) => { const on = i <= fl && climb > i ? 1 : 0; s.k = still ? on : ease(s.k, on, dt, 9); s.m.emissive.set('#ff8f1f').lerp(col(warm), dark); s.m.emissiveIntensity = s.k * lerp(1.25, 2.6, dark) * (i ? 1 : 0.55); });
      flats.forEach((F, i) => { const on = i === fl && climb > fl + 0.8 ? 1 : 0; F.k = still ? on : ease(F.k, on, dt, 6); const n = F.r < 0.55 ? smooth(0.6, 0.95, dark) * 0.45 : 0; F.wm.emissiveIntensity = Math.max(F.k * lerp(1.5, 1.9, dark), n); F.dm.emissiveIntensity = Math.max(F.k * lerp(0.9, 1.1, dark), n * 0.5); if (i === fl) { flatL.position.set(3.0, fl * FL + 0.9, 0.5); flatL.intensity = F.k * lerp(3, 11, dark); } });
      others.forEach((F) => { const n = F.r < 0.6 ? smooth(0.6, 0.95, dark) * 0.5 : 0; F.wm.emissiveIntensity = n; F.dm.emissiveIntensity = n * 0.4; });
      const st = smooth(0.55, 0.95, dark); bulbM.emissiveIntensity = st * 3; street.intensity = st * 20;
      return ride < 1 || climb < 9;
    },
  };
}
