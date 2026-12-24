
/* ---------- the lane, served on a steel tray ---------- */

function laneView(M, el) {
  const g = new Group(), R = rng(17), W = 17.4, D = 8.7;
  const rr = (w, d, r) => { const s = new Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const rim = rr(W + 0.9, D + 0.9, 1.5); rim.holes.push(rr(W, D, 1.2)); const e = { bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 3 };
  const tray = new Mesh(new ExtrudeGeometry(rim, { depth: 0.24, ...e }), M.steel); tray.rotation.x = -Math.PI / 2; tray.position.y = -0.2; g.add(tray);
  const base = new Mesh(new ExtrudeGeometry(rr(W, D, 1.2), { depth: 0.1, bevelEnabled: false }), std('#a08678', 0.95)); base.rotation.x = -Math.PI / 2; base.position.y = -0.1; g.add(base);

  const path = new CatmullRomCurve3([[-7.6, 2.1], [-5.6, 1.9], [-4.5, 0.4], [-2.4, -0.5], [-0.6, 0.3], [0.5, 1.7], [2.5, 1.9], [3.8, 0.7], [5.2, 0.15], [6.4, 0.1]].map(([x, z]) => V(x, 0, z)));
  const P = path.getSpacedPoints(120), near = (x, z) => { let m = 1e9; for (const p of P) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const zAt = (x) => { let b = P[0], m = 1e9; for (const p of P) { const d = Math.abs(p.x - x); if (d < m) { m = d; b = p; } } return b.z; };
  { const pos = [], ix = [], q = new Vector3(), n = 120; for (let i = 0; i <= n; i++) { path.getPointAt(i / n, q); const t = path.getTangentAt(i / n), w = 0.52 + 0.05 * Math.sin(i * 0.4); pos.push(q.x - t.z * w, 0.012, q.z + t.x * w, q.x + t.z * w, 0.012, q.z - t.x * w); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); lg.setIndex(ix); lg.computeVertexNormals(); const m = new Mesh(lg, std('#d8c7ae', 0.95, 0, { side: DoubleSide })); m.receiveShadow = true; g.add(m); }
  const road = box(1.15, 0.02, D - 0.3, std('#59565a', 0.95), -8.0, 0.006, 0); g.add(road); { const l = []; for (let i = 0; i < 9; i++) l.push({ p: [-8.0, 0.022, -3.9 + i], s: [0.05, 0.01, 0.45] }); g.add(inst(new BoxGeometry(1, 1, 1), M.white, l)); }

  // houses: low in front of the lane, tall behind it
  const REST = V(6.55, 0, -1.25), TREE = V(-1.0, 0, 1.75), body = [], par = [], win = [], dark = [], shut = [], awn = [], tank = [], leg = [], bal = [], CO = ['#e8a9a0', '#a9cdbb', '#f0dfb8', '#d8b48c', '#9fb9cf', '#c97a5c', '#efe6d6', '#d9c06a'];
  for (let i = 0; i < 15; i++) for (let j = 0; j < 8; j++) {
    const x = -6.9 + i * 1.08 + (R() - 0.5) * 0.1, z = -4.0 + j * 1.12 + (R() - 0.5) * 0.1, dn = near(x, z); if (x > 8.2 || dn < 0.98 || Math.hypot(x - REST.x, z - REST.z) < 1.55 || Math.hypot(x - TREE.x, z - TREE.z) < 0.95 || (x < -6.4 && z > 0.6) || (z > 3.6)) continue;
    const front = z > zAt(x), h = front ? 0.42 + R() * 0.38 : 0.95 + R() * 0.95 + Math.min(1.1, dn * 0.28), w = 0.94 + R() * 0.1, c = tint(pick(CO, R), 0.06, R);
    body.push({ p: [x, h / 2, z], s: [w, h, w], c }); par.push({ p: [x, h + 0.03, z], s: [w * 1.04, 0.06, w * 1.04], c: tint(c, 0.12, R) }, { p: [x, h + 0.062, z], s: [w * 0.9, 0.012, w * 0.9], c: '#b9a99c' });
    const fl = Math.max(1, Math.round((h - 0.1) / 0.48)); for (let f = front ? 0 : 1; f < fl; f++) for (const s of [-0.24, 0.24]) (R() < 0.62 ? win : dark).push({ p: [x + s, 0.27 + f * 0.48, z + w / 2 + 0.004], s: [0.17, 0.23, 0.02] });
    if (!front) { shut.push({ p: [x, 0.19, z + w / 2 + 0.006], s: [0.66, 0.34, 0.02], c: pick(['#5f8aa0', '#8a9aa0', '#ffdc93', '#ffdc93', '#7a8f76'], R) }); awn.push({ p: [x, 0.41, z + w / 2 + 0.12], r: [0.42, 0, 0], s: [0.86, 0.025, 0.3], c: pick(['#d92c1a', '#1f49c9', '#4d9a2e', '#ffc02e', '#f6f3ec'], R) }); if (fl > 1 && R() < 0.7) bal.push({ p: [x, 0.6, z + w / 2 + 0.09], s: [w * 0.86, 0.13, 0.16], c: tint(c, 0.16, R) }); }
    if (R() < 0.45) { tank.push({ p: [x + (R() - 0.5) * 0.4, h + 0.2, z - 0.15], s: 1 }); leg.push({ p: [tank[tank.length - 1].p[0], h + 0.07, z - 0.15], s: [0.2, 0.1, 0.2] }); }
  }
  const B = new BoxGeometry(1, 1, 1), lit = std('#ffe2a0', 0.5, 0, { emissive: '#ffb648', emissiveIntensity: 0.85 });
  g.add(inst(B, std('#ffffff', 0.9), body), inst(B, std('#ffffff', 0.9), par), inst(B, lit, win, false), inst(B, std('#4b4a57', 0.4), dark, false), inst(B, std('#ffffff', 0.7), shut, false), inst(B, std('#ffffff', 0.8), awn), inst(B, std('#ffffff', 0.9), bal), inst(new CylinderGeometry(0.13, 0.13, 0.2, 14), std('#26282a', 0.5), tank), inst(B, std('#a24a33', 0.9), leg));

  const label = (txt, w, h, bg, fg, fam = BODY, px = 0.62) => { const t = tex(512, Math.round(512 * h / w), (c, a, b) => { c.fillStyle = bg; c.fillRect(0, 0, a, b); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = b * px; do { f -= 2; c.font = `700 ${f}px ${fam}`; } while (c.measureText(txt).width > a * 0.9); c.fillText(txt, a / 2, b * 0.54); }); return new Mesh(new PlaneGeometry(w, h), std('#ffffff', 0.5, 0, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35, side: DoubleSide })); };
  // 1. the metro gate
  { const m = new Group(); m.add(box(1.1, 0.72, 0.8, std('#d5d9dc', 0.4, 0.2), 0, 0.36, 0), box(1.3, 0.09, 1.0, std('#1f49c9', 0.5), 0, 0.78, 0), box(0.62, 0.5, 0.03, std('#2c2f3a', 0.3), 0, 0.27, 0.41), box(0.09, 1.7, 0.09, M.steel, 0.85, 0.85, 0.3)); const s = label('METRO', 0.86, 0.3, '#1f49c9', '#ffffff'); s.position.set(0.85, 1.6, 0.36); m.add(s, box(0.92, 0.36, 0.05, M.white, 0.85, 1.6, 0.32)); m.position.set(-7.15, 0, 3.2); m.rotation.y = 0.1; g.add(m); }
  // 2. the market arch
  { const m = new Group(), s = new Shape(); s.moveTo(-0.85, 0); s.lineTo(-0.85, 1.2); s.lineTo(0.85, 1.2); s.lineTo(0.85, 0); s.lineTo(0.58, 0); s.lineTo(0.58, 0.5); s.absarc(0, 0.5, 0.58, 0, Math.PI, false); s.lineTo(-0.58, 0); s.closePath(); const a = new Mesh(new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), std('#f3ead8', 0.8)); a.position.z = -0.1; m.add(a, box(1.86, 0.09, 0.3, M.chilli, 0, 1.24, 0)); const l = label('बाज़ार', 0.7, 0.26, '#d92c1a', '#fff3cf', FACE, 0.8); l.position.set(0, 1.42, 0.06); m.add(l, box(0.76, 0.32, 0.05, M.white, 0, 1.42, 0.03)); m.position.set(-5.35, 0, 1.72); m.rotation.y = 0.95; g.add(m); }
  // 3. the peepal tree with its platform
  { const m = new Group(); m.add(cyl(0.6, 0.62, 0.17, std('#f3efe4', 0.9), 0, 0.085, 0, 28), cyl(0.56, 0.56, 0.02, std('#a4402a', 0.9), 0, 0.18, 0, 28), cyl(0.09, 0.15, 0.95, std('#6b5240', 0.95), 0, 0.6, 0, 12)); const l = [], f = []; for (let i = 0; i < 24; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.72; l.push({ p: [Math.cos(a) * q, 1.32 + (R() - 0.35) * 0.62 * (1 - q), Math.sin(a) * q], s: 0.2 + R() * 0.2, r: [R() * 3, R() * 3, 0], c: tint('#4f8a35', 0.12, R) }); } for (let i = 0; i < 240; i++) { const b = l[(R() * 24) | 0], a = R() * 6.283, k = Math.acos(2 * R() - 1), q = b.s * 1.08; f.push({ p: [b.p[0] + Math.sin(k) * Math.cos(a) * q, b.p[1] + Math.cos(k) * q, b.p[2] + Math.sin(k) * Math.sin(a) * q], s: [0.05, 0.014, 0.036], r: [R() * 3, R() * 3, 0], c: tint('#69a83f', 0.18, R) }); } m.add(inst(blobGeo(2, 0.5, 2, 0.45), M.vc, l), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), f)); m.position.copy(TREE); g.add(m); }
  // 4. us
  const smokeAt = V(REST.x + 0.55, 1.85, REST.z - 0.25);
  { const m = new Group(), yel = std('#ffc02e', 0.7); m.add(box(1.9, 1.3, 1.5, yel, 0, 0.65, 0), box(1.93, 0.42, 1.53, M.dado, 0, 0.21, 0), box(1.98, 0.08, 1.58, M.white, 0, 1.33, 0), box(1.42, 0.62, 0.03, std('#fff0c4', 0.4, 0, { emissive: '#ffb648', emissiveIntensity: 0.7 }), 0, 0.42, 0.76), box(0.3, 0.86, 0.3, M.steel, 0.55, 1.55, -0.25), cyl(0.2, 0.2, 0.05, M.steel, 0.55, 2.02, -0.25, 16)); const s = label('लपट  Lapat', 1.76, 0.44, '#5a1021', '#ffc02e', FACE, 0.86); s.position.set(0, 1.04, 0.82); m.add(box(1.84, 0.5, 0.06, M.white, 0, 1.04, 0.78), s); for (const x of [-0.45, 0.1, 0.48]) { const p = new Group(); p.add(cyl(0.07, 0.09, 0.32, pick([M.chilli, M.rim, M.white], R), 0, 0.16, 0, 12), ball(0.065, std('#8f5b3c', 0.7), 0, 0.39, 0, 12)); p.position.set(x, 0.02, 0.98); m.add(p); } m.position.copy(REST); g.add(m); }
  const lamp = new PointLight('#ffb65c', 3.2, 3.6, 1.6); lamp.position.set(REST.x, 0.9, REST.z + 1.4); g.add(lamp);
  // people in the lane, and you
  { const a = [], b = []; for (let i = 0; i < 16; i++) { const q = path.getPointAt(0.05 + i * 0.058), s = (R() - 0.5) * 0.7; a.push({ p: [q.x + s * 0.4, 0.13, q.z + s], s: 1, c: pick(['#1f49c9', '#f6f3ec', '#4d9a2e', '#7a4a8c', '#e88a2c', '#46505c'], R) }); b.push({ p: [q.x + s * 0.4, 0.31, q.z + s], s: 1, c: pick(['#8f5b3c', '#b57d55', '#6e452c'], R) }); } g.add(inst(new CylinderGeometry(0.045, 0.065, 0.25, 10), std('#ffffff', 0.8), a), inst(new SphereGeometry(0.048, 10, 8), std('#ffffff', 0.7), b)); }
  const you = new Group(); you.add(cyl(0.09, 0.12, 0.42, M.chilli, 0, 0.22, 0, 16), ball(0.095, std('#b57d55', 0.65), 0, 0.53, 0, 18), ball(0.098, M.dark, 0, 0.555, -0.02, 18)); const halo = new Mesh(new TorusGeometry(0.27, 0.03, 8, 40), new MeshBasicMaterial({ color: '#ffc02e', toneMapped: false })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.04; you.add(halo); const pin = new Mesh(new ConeGeometry(0.11, 0.2, 4), new MeshBasicMaterial({ color: '#ffc02e', toneMapped: false })); pin.rotation.x = Math.PI; you.add(pin); g.add(you);
  // the smell: puffs that leave the chimney and go down the lane
  steam(1, 1); const N = low ? 40 : 80, puffs = Array.from({ length: N }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, color: '#ffc964', transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); s.renderOrder = 6; g.add(s); return s; });
  shade(g); base.castShadow = false; halo.castShadow = pin.castShadow = false;
  let u = -1; const q = new Vector3(), q2 = new Vector3(); let camX = null;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, clamp: 0.5, still: true, sun: [-4.5, 4.6, 4], cast: 10.5, envI: 0.55,
    fit() {},
    update(t, dt, v, still) {
      const to = +(el.dataset.t ?? 0), a = v.camera.aspect; let busy = false; if (u < 0) u = to; if (Math.abs(u - to) > 0.0005) { u = still ? to : ease(u, to, dt, 9); busy = true; }
      v.key.color.set('#ffd7a8'); v.key.intensity = 1.35; v.hemi.color.set('#cfc4ea'); v.hemi.intensity = 0.55;
      path.getPointAt(clamp(u, 0, 1), q); you.position.set(q.x, 0.01, q.z); const st = Math.min(1, Math.abs(u - to) * 60); you.position.y = 0.01 + (still ? 0 : Math.abs(Math.sin(t * 9)) * 0.05 * st); pin.position.y = 0.92 + (still ? 0 : Math.sin(t * 3) * 0.05); pin.rotation.y = still ? 0 : t;
      const wide = a > 1.5, w = wide ? 19.4 : a > 1 ? 13 : 9.2, tan = Math.tan(MathUtils.degToRad(12)), d = wide ? Math.max(w / 2 / (tan * a), 11.4 / 2 / tan) : w / 2 / (tan * a) , lim = Math.max(0, 9.2 - w / 2), cx = wide ? 0 : clamp(q.x, -lim, lim); camX = camX === null || still ? cx : ease(camX, cx, dt, 5); if (Math.abs(camX - cx) > 0.01) busy = true;
      v.camera.position.set(camX, d * 0.7, d * 0.72); v.camera.lookAt(camX, 0.3, 0.1);
      puffs.forEach((s, i) => { const k = still ? i / N : (t * 0.035 + i / N) % 1; if (k < 0.1) { const m = k / 0.1; q2.set(smokeAt.x - 0.2 * m, smokeAt.y + 0.55 * Math.sin(m * 3.14) - m * 0.95 + 0.15, smokeAt.z + m * 1.6); path.getPointAt(1, q); q2.lerp(q.setY(0.85), smooth(0.4, 1, m)); } else { path.getPointAt(1 - (k - 0.1) / 0.9, q2); q2.y = 0.8 + 0.12 * Math.sin(k * 40 + i) - 0.2 * k; q2.x += (hash2(i, 3) - 0.5) * 0.3; q2.z += (hash2(i, 4) - 0.5) * 0.3; } s.position.copy(q2); s.scale.setScalar(0.75 + 0.75 * k + 0.15 * hash2(i, 5)); s.material.opacity = (0.95 - 0.55 * k) * smooth(0, 0.03, k) * smooth(1, 0.94, k); });
      lamp.intensity = 3 + (still ? 0 : 0.3 * Math.sin(t * 5)); return busy;
    },
  };
}
