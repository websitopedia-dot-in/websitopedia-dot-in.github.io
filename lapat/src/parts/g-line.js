
/* ---------- the kitchen: four fires in one row ---------- */

// An arm in two pieces that bends at the elbow.
function arm(sleeve, skin, r = 0.1) {
  const A = 0.46, B = 0.5, up = new Mesh(new CylinderGeometry(r * 0.86, r, 1, 14), sleeve), lo = new Mesh(new CylinderGeometry(r * 0.56, r * 0.72, 1, 14), skin), el = ball(r * 0.86, sleeve, 0, 0, 0, 14), hand = ball(r * 0.82, skin, 0, 0, 0, 14), g = new Group(); g.add(up, lo, el, hand);
  const d = new Vector3(), e = new Vector3(), bend = new Vector3();
  const put = (m, a, b) => { d.copy(b).sub(a); const l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); };
  g.set = (s, h, out) => { d.copy(h).sub(s); const l = Math.min(d.length(), A + B - 0.01), k = (A * A - B * B + l * l) / (2 * l), q = Math.sqrt(Math.max(0, A * A - k * k)); d.normalize(); bend.copy(out).addScaledVector(d, -out.dot(d)).normalize(); e.copy(s).addScaledVector(d, k).addScaledVector(bend, q); el.position.copy(e); hand.position.copy(h); put(up, s, e); put(lo, e, h); };
  return g;
}
function cook(M, o) { // from the waist up; the range hides the rest
  const g = new Group(), coat = std(o.coat, 0.8), ap = std(o.apron, 0.75), sk = std(o.skin, 0.62), hair = std('#1d1514', 0.6);
  const body = new Mesh(lathe([[0.36, 0.7], [0.35, 1.2], [0.39, 1.62], [0.37, 1.9], [0.24, 2.06], [0.12, 2.12], [0.1, 2.24]], 40), coat); body.scale.z = 0.7; g.add(body);
  const a = new Mesh(new LatheGeometry([[0.385, 0.7], [0.375, 1.2], [0.4, 1.58], [0.396, 1.72]].map(([x, y]) => new Vector2(x, y)), 30, -1.05, 2.1), ap); a.scale.z = 0.74; a.material.side = DoubleSide; g.add(a);
  for (const s of [-1, 1]) g.add(beam(V(s * 0.24, 1.7, 0.225), V(s * 0.13, 2.05, 0.1), 0.02, ap));
  const sc = new Mesh(new TorusGeometry(0.135, 0.042, 10, 26), std(o.scarf, 0.7)); sc.rotation.x = Math.PI / 2 - 0.15; sc.position.set(0, 2.1, 0.01); g.add(sc, cyl(0.095, 0.1, 0.2, sk, 0, 2.18, 0, 16));
  const head = new Group(); head.position.set(0, 2.46, 0.02); g.add(head);
  const f = ball(0.225, sk, 0, 0, 0, 30); f.scale.set(0.94, 1.12, 0.96); head.add(f); const jaw = ball(0.17, sk, 0, -0.1, 0.03, 22); jaw.scale.set(1, 0.85, 1); head.add(jaw);
  for (const s of [-1, 1]) { const e = ball(0.052, sk, s * 0.21, -0.01, -0.01, 12); e.scale.x = 0.5; head.add(e); head.add(ball(0.0215, hair, s * 0.078, 0.022, 0.2, 10)); const b = beam(V(s * 0.045, 0.1, 0.208), V(s * 0.12, 0.09 - (o.brow || 0), 0.187), 0.0105, hair, 6); head.add(b); }
  const nose = ball(0.034, sk, 0, -0.035, 0.225, 12); nose.scale.set(0.95, 1.05, 1); head.add(nose);
  if (o.tache) for (const s of [-1, 1]) { const m = beam(V(s * 0.004, -0.085, 0.222), V(s * 0.085, -0.108, 0.19), 0.017, hair, 8); head.add(m); }
  const smile = new Mesh(new TorusGeometry(0.052, 0.0085, 6, 16, 2.2), std('#7d2c26', 0.6)); smile.rotation.z = Math.PI + 0.47; smile.position.set(0, -0.095, 0.2); smile.rotation.x = 0.2; head.add(smile);
  const h2 = new Mesh(new SphereGeometry(0.232, 24, 12, 0, 6.3, 0, 1.45), hair); h2.scale.set(0.96, 1.1, 1); h2.position.set(0, 0.03, -0.03); h2.rotation.x = -0.3; head.add(h2);
  const cap = std(o.cap, 0.8); if (o.topi) { const c = new Mesh(lathe([[0.215, 0], [0.2, 0.13], [0.13, 0.2], [0, 0.215]], 26), cap); c.position.set(0, 0.11, 0); c.scale.z = 1.04; head.add(c); } else { head.add(cyl(0.225, 0.216, 0.11, cap, 0, 0.15, 0.005, 26)); const t = ball(0.228, cap, 0, 0.21, 0, 22); t.scale.y = 0.5; head.add(t); }
  const la = arm(coat, sk), ra = arm(coat, sk); g.add(la, ra);
  return { g, head, la, ra, SL: V(-0.35, 1.9, 0.02), SR: V(0.35, 1.9, 0.02) };
}

const STN = { steam: -3.35, wok: -1.05, coal: 1.35, slow: 3.5 };
function lineView(M, el) {
  const g = new Group(), R = rng(4), TOP = 0.98;

  // the wall: oil-painted up to the shoulder; above it the page's own yellow shows
  const wall = tex(512, 256, (c) => { c.fillStyle = '#5a1021'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(${i % 2 ? '255,170,150' : '20,0,5'},${0.02 + hash2(i, 1) * 0.035})`; c.fillRect(hash2(i, 2) * 512, hash2(i, 3) * 256, 2 + hash2(i, 4) * 6, 20 + hash2(i, 5) * 90); } }); wall.wrapS = wall.wrapT = RepeatWrapping; wall.repeat.set(12, 1);
  const Z = -1.75, WH = 2.36; g.add(box(60, WH, 0.1, std('#ffffff', 0.42, 0, { map: wall }), 0, WH / 2, Z), box(60, 0.07, 0.12, M.white, 0, WH + 0.035, Z), box(60, 0.05, 0.125, M.chilli, 0, WH + 0.095, Z));
  // the name on the wall, and each fire's dish beside its knob
  { const t = tex(1024, 400, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 300px ${FACE}`; c.fillStyle = '#2d0610'; c.fillText('लपट', 520, 222); c.fillStyle = '#ffc02e'; c.fillText('लपट', 508, 210); }); const m = new Mesh(new PlaneGeometry(2.0, 0.78), std('#ffffff', 0.5, 0, { map: t, transparent: true })); m.position.set(0.3, 1.82, Z + 0.06); g.add(m); }
  const words = [['steam', 'मोमो'], ['wok', 'चाउमीन'], ['coal', 'तंदूरी'], ['slow', 'दाल मखनी']];
  words.forEach(([k, w]) => { const t = tex(512, 160, (c) => { c.clearRect(0, 0, 512, 160); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 104px ${FACE}`; c.fillStyle = '#5a1021'; c.fillText(w, 256, 86); }); const m = new Mesh(new PlaneGeometry(1.1, 0.344), std('#ffffff', 0.5, 0, { map: t, transparent: true })); m.position.set(STN[k] + (k === 'slow' ? 0.82 : 0.76), 0.6, 0.594); g.add(m); });

  // counters
  const X0 = -4.45, X1 = 4.45; g.add(box(X1 - X0, 0.1, 1.5, M.steel, 0, TOP - 0.05, -0.1), box(X1 - X0, 0.9, 1.4, std('#e3e6e6', 0.42, 0.3), 0, 0.45, -0.12));
  for (const s of [-1, 1]) { g.add(box(14, 0.09, 1.4, M.steel, s * (X1 + 7.06), 0.9, -0.12), box(14, 0.84, 1.3, std('#d9dcdc', 0.45, 0.3), s * (X1 + 7.06), 0.42, -0.14)); }
  const nl = []; for (let i = 0; i < 34; i++) nl.push({ p: [-16.75 + i * 1.12, 0.46, 0.585], s: [0.012, 0.74, 0.01] }); g.add(inst(new BoxGeometry(1, 1, 1), std('#6e7476', 0.5, 0.5), nl));
  const knobs = {}; for (const k in STN) { const kn = new Group(); kn.add(cyl(0.135, 0.155, 0.1, M.chilli, 0, 0.05, 0, 30), box(0.035, 0.05, 0.2, M.white, 0, 0.11, -0.01)); kn.rotation.x = Math.PI / 2; const h = new Group(); h.add(kn); h.position.set(STN[k], 0.62, 0.59); g.add(h); const ring = cyl(0.21, 0.21, 0.012, M.enamel, 0, 0, 0, 30); ring.rotation.x = Math.PI / 2; h.add(ring); knobs[k] = h; }

  const burner = (x, r) => { const b = new Group(); b.add(cyl(r * 0.6, r * 0.75, 0.05, M.iron, 0, 0.02, 0, 26)); const t = new Mesh(new TorusGeometry(r * 1.05, 0.028, 8, 36), M.iron); t.rotation.x = Math.PI / 2; t.position.y = 0.2; b.add(t); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; b.add(beam(V(Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 1.05), V(Math.cos(a) * r * 1.05, 0.21, Math.sin(a) * r * 1.05), 0.026, M.iron), beam(V(Math.cos(a) * r * 1.05, 0.2, Math.sin(a) * r * 1.05), V(Math.cos(a) * r * 0.55, 0.2, Math.sin(a) * r * 0.55), 0.022, M.iron)); } b.position.set(x, TOP, 0); g.add(b); return b; };

  /* steam: an aluminium momo steamer, four tiers and a lid */
  const sx = STN.steam; burner(sx, 0.5); const fs = gasRing(0.36, 26); fs.position.set(sx, TOP + 0.03, 0); g.add(fs);
  const tier = lathe([[0, 0], [0.6, 0], [0.62, 0.02], [0.62, 0.25], [0.645, 0.262], [0.645, 0.29], [0.6, 0.29], [0.6, 0.03], [0, 0.03]], 64);
  const potS = new Mesh(lathe([[0, 0], [0.5, 0], [0.58, 0.05], [0.6, 0.36], [0.63, 0.38], [0.6, 0.4]], 64), M.alu); potS.position.set(sx, TOP + 0.22, 0); g.add(potS);
  const tiers = new Group(); for (let i = 0; i < 3; i++) { const t = new Mesh(tier, M.alu); t.position.y = i * 0.29; tiers.add(t); for (const s of [-1, 1]) { const h = new Mesh(new TorusGeometry(0.075, 0.014, 6, 14, 3.14), M.alu); h.position.set(s * 0.625, i * 0.29 + 0.14, 0); h.rotation.set(0, 0, s > 0 ? -1.57 : 1.57); tiers.add(h); } } tiers.position.set(sx, TOP + 0.6, 0); g.add(tiers);
  const mo = []; for (let i = 0; i < 9; i++) { const c = i === 0, a = i * 0.785; mo.push({ p: [sx + (c ? 0 : Math.cos(a) * 0.4), TOP + 1.38, c ? 0 : Math.sin(a) * 0.4], s: 0.33, r: [0, i * 1.3, 0] }); } g.add(inst(momoSmall('steam'), std('#ffffff', 0.3, 0, { vertexColors: true }), mo));
  const lid = new Group(); lid.add(new Mesh(lathe([[0.65, 0], [0.64, 0.05], [0.45, 0.17], [0.2, 0.23], [0, 0.24]], 56), std('#d9dcdc', 0.4, 0.75, { side: DoubleSide })), ball(0.06, M.iron, 0, 0.28, 0, 14)); g.add(lid);
  const s1 = steam(12, 0.85, 0.34, 0.85); s1.g.position.set(sx, TOP + 1.5, 0); g.add(s1.g);

  /* high flame: the wok */
  const wx = STN.wok, WR = 0.72; burner(wx, 0.42); const fw = gasRing(0.3, 30, 2); fw.position.set(wx, TOP + 0.04, 0); g.add(fw);
  const flares = [[-0.34, -0.3, 0.85, 1.35, 1], [0.05, -0.48, 1.0, 1.62, 2], [0.42, -0.34, 0.9, 1.45, 3], [0.62, -0.02, 0.6, 1.05, 4], [-0.6, -0.04, 0.5, 0.85, 5]].map(([x, z, w, h, s]) => { const f = flame(w, h, s, 0.1); f.position.set(wx + x, TOP + 0.12, z); g.add(f); return f; });
  const lick = [[-0.3, 0.34], [0, 0.42], [0.32, 0.32]].map(([x, z], i) => { const f = flame(0.42, 0.42, 7 + i, 0.42); f.position.set(wx + x, TOP + 0.05, z); g.add(f); return f; });
  const wok = new Group(); g.add(wok); const wm = std('#3a3433', 0.34, 0.7, { side: DoubleSide });
  const bowlY = (r) => 0.42 * (r / WR) ** 2; const wp = []; for (let i = 0; i <= 14; i++) wp.push([i / 14 * WR, bowlY(i / 14 * WR)]); wp.push([WR + 0.02, 0.43], [WR + 0.02, 0.45]); wok.add(new Mesh(lathe(wp, 64), wm)); const wr = new Mesh(new TorusGeometry(WR + 0.012, 0.018, 8, 64), wm); wr.rotation.x = Math.PI / 2; wr.position.y = 0.44; wok.add(wr);
  wok.add(beam(V(-WR, 0.4, -0.16), V(-WR - 0.42, 0.56, -0.38), 0.036, wm, 12), beam(V(-WR - 0.3, 0.51, -0.315), V(-WR - 0.62, 0.64, -0.485), 0.046, M.wood, 12));
  const heapN = new Mesh(strands(low ? 34 : 62, 0.5, 0.17, 0.17, 9, NOOD, 0.017, 18, 22), M.wet); wok.add(heapN); const under = new Mesh(new SphereGeometry(1, 24, 10, 0, 6.3, 0, 1.57), std('#b97f35', 0.6)); under.scale.set(0.46, 0.05, 0.46); under.position.y = 0.17; wok.add(under);
  const rv = rng(3); [['carrot', 14], ['cabbage', 12], ['capsi', 12], ['spring', 18]].forEach(([k, n]) => heapN.add(scatter(k, n, 0.46, 0.17, 0.17, rv, M, null, 0.03, 1.15)));
  // what is in the air during a toss
  const air = []; const NT = low ? 34 : 60; const loop = (s) => { const r = rng(s), pts = []; let a = r() * 6; let x = 0, y = 0, z = 0; for (let i = 0; i < 9; i++) { pts.push(V(x, y, z)); a += 0.5 + r() * 0.5; x += Math.cos(a) * 0.06; y += Math.sin(a) * 0.05; z += (r() - 0.5) * 0.05; } const t = new TubeGeometry(new CatmullRomCurve3(pts), 20, 0.0165, 5); t.deleteAttribute('uv'); t.center(); return paint(t, NOOD[s % 4]); };
  [loop(1), loop(2), loop(3), loop(6)].forEach((ge, k) => { const n = (NT / 4) | 0; air.push({ m: inst(ge, M.wet, Array.from({ length: n }, () => ({ p: [0, 0, 0], s: 0.001 }))), n, k, s: 1.25 }); });
  ['carrot', 'capsi', 'cabbage', 'spring'].forEach((b, k) => { const n = low ? 7 : 12; air.push({ m: inst(bits[b](), M.food, Array.from({ length: n }, () => ({ p: [0, 0, 0], s: 0.001 }))), n, k: k + 4, s: b === 'spring' ? 1.5 : 1.15 }); });
  air.forEach((a) => g.add(a.m));
  const ladle = new Group(); ladle.add(beam(V(0, 0, 0), V(0, 0.95, 0), 0.018, M.steel), (() => { const b = new Mesh(new SphereGeometry(0.115, 20, 10, 0, 6.3, 1.57, 1.57), std('#cfd3d4', 0.3, 0.9, { side: DoubleSide })); b.position.y = -0.0; return b; })()); g.add(ladle);
  const chef = cook(M, { coat: '#f4f1ea', apron: '#1f49c9', skin: '#b57d55', scarf: '#d92c1a', cap: '#f4f1ea', tache: false }); chef.g.position.set(wx - 0.72, 0.0, -0.98); chef.g.rotation.y = 0.22; g.add(chef.g);
  const s2 = steam(7, 0.7, 0.14, 1.2); s2.g.position.set(wx, TOP + 0.8, -0.1); g.add(s2.g);

  /* coals: the tandoor */
  const cx = STN.coal; const tH = 0.42; g.add(box(1.5, tH, 1.36, M.steel, cx, TOP + tH / 2, -0.1), box(1.54, 0.05, 1.4, M.steel, cx, TOP + tH, -0.1));
  const mouth = new Mesh(lathe([[0.4, -0.5], [0.42, -0.02], [0.44, 0.03], [0.55, 0.055], [0.6, 0.02], [0.61, -0.02]], 56), std('#b9683f', 0.95, 0, { side: DoubleSide })); mouth.position.set(cx, TOP + tH + 0.03, -0.1); g.add(mouth);
  const lidhole = new Mesh(new CircleGeometry(0.41, 40), new MeshBasicMaterial({ color: '#ff6a1c', toneMapped: false })); lidhole.rotation.x = -Math.PI / 2; lidhole.position.set(cx, TOP + tH + 0.034, -0.1); // the glow of the pit
  const pit = tex(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, '#fff0a8'); r.addColorStop(0.35, '#ff9a2e'); r.addColorStop(0.75, '#d63a0c'); r.addColorStop(1, '#4a1006'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }); lidhole.material.map = pit; lidhole.material.color.set('#ffffff'); g.add(lidhole);
  const ember = new PointLight('#ff6a24', 4, 3.2, 1.6); ember.position.set(cx, TOP + tH + 0.35, 0.0); g.add(ember);
  const fc = [flame(0.55, 0.6, 11), flame(0.4, 0.42, 13)]; fc[0].position.set(cx + 0.06, TOP + tH + 0.02, -0.2); fc[1].position.set(cx - 0.16, TOP + tH + 0.02, -0.05); fc.forEach((f) => g.add(f));
  const seekh = (kind) => { const k = new Group(); k.add(cyl(0.012, 0.012, 1.5, M.steel, 0, 0.75, 0, 8)); const ring = new Mesh(new TorusGeometry(0.05, 0.012, 6, 16), M.steel); ring.position.y = 1.55; k.add(ring); const l = [], a = [], b = []; for (let i = 0; i < 6; i++) { l.push({ p: [0, 0.16 + i * 0.165, 0], s: kind === 'paneer' ? 0.15 : 0.19, r: [0, i * 0.5, 0] }); if (i < 5) (i % 2 ? a : b).push({ p: [0, 0.243 + i * 0.165, 0], s: 1.15, r: [0, i, 0] }); } k.add(inst(kind === 'paneer' ? cubeGeo('#e8842c', '#d5521a', 0.9) : mushGeo(), M.food, l)); if (kind === 'paneer') k.add(inst(bits.capsiSq(), M.food, a), inst(bits.redSq(), M.food, b)); return k; };
  const sk1 = seekh('paneer'), sk2 = seekh('mush'); const still2 = []; [[-0.22, -0.28, 0.16], [0.24, -0.24, -0.2], [0.2, 0.08, -0.1]].forEach(([x, z, r]) => { const s = new Group(); s.add(cyl(0.012, 0.012, 0.75, M.steel, 0, 0.3, 0, 8)); const ring = new Mesh(new TorusGeometry(0.05, 0.012, 6, 16), M.steel); ring.position.y = 0.72; s.add(ring); s.position.set(cx + x, TOP + tH, z); s.rotation.z = r; still2.push(s); }); g.add(sk1, ...still2); void sk2;
  const chef2 = cook(M, { coat: '#3f5a3c', apron: '#f4f1ea', skin: '#8f5b3c', scarf: '#ffc02e', cap: '#f4f1ea', topi: true, tache: true, brow: 0.01 }); chef2.g.position.set(cx + 0.72, 0.0, -1.0); chef2.g.rotation.y = -0.3; g.add(chef2.g);

  /* low flame: the dal */
  const dx = STN.slow; burner(dx, 0.5); const fd = gasRing(0.34, 24, 1); fd.scale.set(1, 0.55, 1); fd.position.set(dx, TOP + 0.03, 0); g.add(fd);
  const degh = new Mesh(lathe([[0, 0], [0.45, 0.01], [0.66, 0.16], [0.72, 0.4], [0.64, 0.64], [0.56, 0.72], [0.66, 0.79], [0.67, 0.81], [0.6, 0.8], [0.53, 0.72], [0.52, 0.68]], 72), M.copper); degh.position.set(dx, TOP + 0.21, 0); g.add(degh);
  const dal = pool(0.545, TOP + 0.9, '#7a3a1e', 0.4, '#fbe7c6'); dal.position.x = dx; g.add(dal); const bl = []; for (let i = 0; i < 46; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.5; bl.push({ p: [dx + Math.cos(a) * q, TOP + 0.9, Math.sin(a) * q], s: [0.024, 0.012, 0.017], r: [0, R() * 6, 0], c: '#4a2010' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.2), bl));
  const bubs = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 12) * 0.46, b = ball(1, std('#5e2a16', 0.1), dx + Math.cos(a) * q, TOP + 0.895, Math.sin(a) * q, 14); g.add(b); return b; });
  const spoon = new Group(); spoon.add(beam(V(0, 0, 0), V(0.42, 1.0, -0.1), 0.021, M.steel), ball(0.1, M.steel, 0, 0, 0, 16)); spoon.position.set(dx + 0.12, TOP + 0.86, 0.02); g.add(spoon);
  const s3 = steam(8, 0.75, 0.2, 1.3); s3.g.position.set(dx, TOP + 1.0, 0); g.add(s3.g);

  /* the pass and the odds and ends of a kitchen */
  const small = (d, x, z, s, y = TOP) => { d.position.set(x, y, z); d.scale.multiplyScalar(s); g.add(d); };
  small(dish(M, 'momo:steam', 3), -2.2, 0.36, 0.62); small(dish(M, 'nood:veg', 2), 0.17, 0.36, 0.62); small(dish(M, 'curry:dal', 2), 2.5, 0.3, 0.6);
  // a rail with ladles, plates, bottles of sauce, spring onions
  const rail = cyl(0.018, 0.018, 1.6, M.steel, 2.55, 2.12, Z + 0.16, 10); rail.rotation.z = Math.PI / 2; void rail;
  const stack = (x, n) => { for (let i = 0; i < n; i++) { const p = plate(M); p.position.set(x, 0.95 + i * 0.045, -0.1); p.scale.setScalar(0.95); g.add(p); } }; stack(5.45, 9); stack(-5.6, 7);
  [[-6.6, '#b51d10'], [-6.32, '#2f7d32'], [-6.04, '#2a1512'], [6.5, '#b51d10'], [6.78, '#e8a21c']].forEach(([x, c]) => { const b = new Mesh(lathe([[0, 0], [0.1, 0], [0.1, 0.36], [0.04, 0.48], [0.035, 0.58], [0, 0.58]], 22), std(c, 0.2)); b.position.set(x, 0.95, -0.05); g.add(b, cyl(0.045, 0.045, 0.07, M.white, x, 1.56, -0.05, 16), cyl(0.102, 0.102, 0.15, M.haldi, x, 1.12, -0.05, 22)); });
  { const st2 = [], wh = []; for (let i = 0; i < 22; i++) { const z = -0.35 + (i % 6) * 0.05, y = 0.98 + ((i / 6) | 0) * 0.04; st2.push({ p: [7.9, y, z], r: [0, 0, 1.57 + (R() - 0.5) * 0.06], s: 1 }); wh.push({ p: [7.28, y, z], r: [0, 0, 1.57], s: 1 }); } g.add(inst(new CylinderGeometry(0.018, 0.014, 1.0, 7), std('#4d9a2e', 0.6), st2), inst(new CylinderGeometry(0.02, 0.024, 0.28, 7), std('#f4f3e4', 0.6), wh)); }
  for (const [x, c, n] of [[-7.7, '#e8842c', 9], [-8.9, '#4d9a2e', 7], [8.9, '#d92c1a', 9]]) { const b = new Mesh(lathe([[0, 0], [0.34, 0], [0.46, 0.24], [0.48, 0.25], [0.44, 0.25], [0.32, 0.04], [0, 0.04]], 40), M.steel); b.position.set(x, 0.95, -0.1); g.add(b); const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4, q = i ? 0.22 : 0; l.push({ p: [x + Math.cos(a) * q, 1.13 + (i < 4 ? 0.12 : 0), -0.1 + Math.sin(a) * q], s: [0.15, 0.14, 0.15], r: [R(), R() * 6, R()], c: tint(c, 0.08, R) }); } g.add(inst(blobGeo(2, 0.22, 4, 0.7), std('#ffffff', 0.35), l)); }
  shade(g); [lidhole, dal].forEach((o) => { o.castShadow = false; }); [...flares, ...lick, ...fc].forEach((f) => { f.castShadow = false; });

  const q = new Vector3(), a0 = new Vector3(), a1 = new Vector3(), out1 = V(-0.7, -0.5, 0.2), out2 = V(0.8, -0.5, 0.1);
  const cam0 = { x: 0, w: 8.9, y: 0 }; let first = true, level = { steam: 1, wok: 1, coal: 1, slow: 1 };
  const T = 2.5;
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, clamp: 0.32, still: true, sun: [-3, 5.5, 5], cast: 9, envI: 0.72,
    fit() {},
    update(t, dt, v, still) {
      clock.value = still ? 2.2 : t; const s = el.dataset.st || 'all', a = v.camera.aspect, narrow = v.rect.width < 700;
      // the camera: the whole row, or one fire close up
      const at = s === 'all' ? (narrow ? STN.wok + 0.1 : 0) : STN[s] + (s === 'wok' ? -0.1 : s === 'coal' ? 0.15 : 0);
      const H = 3.62, wide = s === 'all' ? (narrow ? 3.3 : 9.0) : (narrow ? 2.9 : 5.6), need = Math.max(wide, (s === 'all' ? H : 3.12) * a), low0 = s === 'all' ? 0.3 : 0.4;
      const k = first || still ? 1 : Math.min(1, dt * 3.2); cam0.x += (at - cam0.x) * k; cam0.w += (need - cam0.w) * k; cam0.y = first || still ? low0 : cam0.y + (low0 - cam0.y) * k; const moving = Math.abs(at - cam0.x) + Math.abs(need - cam0.w) > 0.01;
      const tan = Math.tan(MathUtils.degToRad(11)), d = cam0.w / a / 2 / tan, hh = cam0.w / a; v.camera.position.set(cam0.x, 1.7 + d * 0.23, d * 0.97 + 0.2); const mid = cam0.y + hh * 0.5; v.camera.lookAt(cam0.x, mid - 0.03 * hh, 0); // the front of the range sits on the bottom edge

      for (const n in level) { const to = s === 'all' || s === n ? 1 : 0.42; level[n] = first || still ? to : ease(level[n], to, dt, 3); knobs[n].rotation.z = lerp(0.9, n === 'slow' ? 0.5 : -1.1, level[n]); }
      first = false;
      const flick = still ? 0 : Math.sin(t * 23) * 0.06 + Math.sin(t * 37) * 0.04;
      fs.scale.y = 0.95 * level.steam + flick; fw.scale.y = 1.15 * level.wok + flick; fd.scale.y = 0.55 + flick * 0.5;
      // steamer: the lid lifts now and then
      const lu = still ? 0.5 : (t * 0.16) % 1, up = smooth(0.3, 0.42, lu) * smooth(0.86, 0.72, lu); lid.position.set(sx + up * 0.5, TOP + 1.47 + up * 0.42, -up * 0.1); lid.rotation.z = -up * 0.75; s1.tick(t, still, 0.45 + 0.75 * up);
      s3.tick(t, still); s2.tick(t, still);

      // the toss
      const u = still ? 0.5 : (t / T) % 1, push = smooth(0.0, 0.16, u) * smooth(0.34, 0.2, u), pull = smooth(0.2, 0.32, u) * smooth(0.78, 0.5, u);
      wok.position.set(wx + 0.14 * push - 0.12 * pull, TOP + 0.24 + 0.15 * pull, 0.02); wok.rotation.set(0.3, 0, -0.2 * push + 0.26 * pull); const away = smooth(0.24, 0.36, u) * smooth(0.86, 0.72, u); heapN.scale.set(1 - away * 0.12, 1 - away * 0.3, 1 - away * 0.12); under.scale.y = 0.05;
      wok.updateMatrixWorld(true);
      air.forEach((o) => { for (let i = 0; i < o.n; i++) { const r1 = hash2(i, o.k), r2 = hash2(i + 9, o.k * 3 + 1), r3 = hash2(i * 3, o.k + 7), w = (u - 0.24 - r1 * 0.1) / (0.42 + r2 * 0.1), on = w > 0 && w < 1; if (!on) { tmp.scale.setScalar(0.0001); tmp.position.set(0, -5, 0); } else { tmp.position.set(wx + lerp(0.62 + r3 * 0.12, -0.38 + r3 * 0.62, w), TOP + 0.62 + 4 * (0.62 + r2 * 0.72) * w * (1 - w), (r3 - 0.5) * 0.62 * (1 - w * 0.4)); tmp.rotation.set(w * (3 + r1 * 6), r2 * 6 + w * 3, w * (4 - r3 * 8)); tmp.scale.setScalar(o.s * smooth(0, 0.12, w) * smooth(1, 0.93, w)); } tmp.updateMatrix(); o.m.setMatrixAt(i, tmp.matrix); } o.m.instanceMatrix.needsUpdate = true; }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
      const burst = level.wok * (0.36 + 0.64 * smooth(0.18, 0.4, u) * smooth(0.95, 0.6, u)); flares.forEach((f, i) => f.userData.k(clamp(burst * (0.92 + 0.12 * Math.sin(t * 7 + i * 2)), 0, 1))); lick.forEach((f, i) => f.userData.k(level.wok * (0.75 + 0.2 * Math.sin(t * 9 + i * 2.2))));
      // left hand on the wok, right hand with the ladle
      g.updateMatrixWorld(true); q.set(-WR - 0.52, 0.61, -0.44).applyMatrix4(wok.matrixWorld); chef.la.set(chef.SL, inv2(chef, q, a0), out1);
      const lx = wx + 0.32 - away * 0.05, ly = TOP + 1.16 + away * 0.1, lz = -0.42; q.set(lx - 0.17, ly - 0.02, lz).applyMatrix4(g.matrixWorld); chef.ra.set(chef.SR, inv2(chef, q, a1), out2); ladle.position.set(lx + 0.12, TOP + 0.66 + away * 0.12, 0.05); aim(ladle, V(lx - 0.17, ly, lz)); chef.head.rotation.set(0.18 - pull * 0.16, 0.28, pull * 0.05);

      // the skewer comes up, is looked at, and goes back
      const su = still ? 0.5 : (t * 0.13 + 0.42) % 1, rise = smooth(0.12, 0.3, su) * smooth(0.92, 0.76, su); sk1.position.set(cx + 0.05 + rise * 0.06, TOP + tH - 0.92 + rise * 0.9, -0.12 + rise * 0.2); sk1.rotation.set(0, rise * 2.2 + (still ? 0 : t * 0.4 * rise), -0.1 * rise);
      sk1.updateMatrixWorld(true); q.set(0, 1.3, 0).applyMatrix4(sk1.matrixWorld); chef2.la.set(chef2.SL, inv2(chef2, q, a0), out1); q.set(cx + 0.66, TOP + tH + 0.1, 0.12).applyMatrix4(g.matrixWorld); chef2.ra.set(chef2.SR, inv2(chef2, q, a1), out2); chef2.head.rotation.set(0.24 - rise * 0.2, -0.34, 0);
      fc.forEach((f, i) => f.userData.k(level.coal * (0.62 + 0.18 * Math.sin(t * 5 + i * 3)))); ember.intensity = level.coal * (4 + 0.7 * Math.sin(t * 6));
      bubs.forEach((b, i) => { const w = still ? 0.4 : (t * 0.5 + i * 0.37) % 1; b.scale.setScalar(tiny(0.05 * smooth(0, 0.8, w) * smooth(1, 0.93, w))); b.scale.y *= 0.6; }); spoon.rotation.y = still ? 0 : Math.sin(t * 0.7) * 0.5;
      return moving;
    },
  };
}
const inv2 = (c, p, o) => c.g.worldToLocal(o.copy(p));
const aimV = new Vector3();
function aim(o, to) { aimV.copy(to).sub(o.position).normalize(); o.quaternion.setFromUnitVectors(UP, aimV); }
