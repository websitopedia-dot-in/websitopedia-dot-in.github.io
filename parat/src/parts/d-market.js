
/* ---------- the market at half past four, and after dark ---------- */

function shopSign() {
  return tex(2048, 420, (g, w, h) => {
    g.fillStyle = '#c4281a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a81f13'; for (let i = 0; i < 40; i++) g.fillRect(0, i * 11, w, 1);
    g.strokeStyle = '#ffdf86'; g.lineWidth = 12; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 4; g.strokeRect(44, 44, w - 88, h - 88);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let fs = 250; do { fs -= 6; g.font = `400 ${fs}px ${FACE}`; } while (g.measureText('परत').width + g.measureText('Parat Bakers').width + 80 > w - 210); const x0 = (w - g.measureText('परत').width - g.measureText('Parat Bakers').width - 80) / 2;
    const lay = (s, x, y) => { ['#5e0d06', '#8d4313', '#dd9a3c', '#ffcf6b'].forEach((c, i) => { g.fillStyle = c; g.fillText(s, x, y + 18 - i * 6); }); g.fillStyle = '#fff6da'; g.fillText(s, x, y - 6); };
    lay('परत', x0, 268); lay('Parat Bakers', x0 + g.measureText('परत').width + 80, 268);
    g.fillStyle = '#ffdf86'; g.font = `700 50px ${BODY}`; g.textAlign = 'center'; g.fillText('PATTIES   ·   PASTRIES   ·   CAKES   ·   BISCUITS', w / 2, 366);
  });
}
function wallTex(base, streak) {
  const t = tex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '60,50,40'},${0.02 + hash2(i, 1) * 0.04})`; g.fillRect(hash2(i, 2) * 256, hash2(i, 3) * 256, 4 + hash2(i, 4) * 40, 2 + hash2(i, 5) * (streak ? 70 : 12)); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 2); return t;
}
function brickTex() {
  return tex(512, 512, (g) => { g.fillStyle = '#b39a84'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = ['#a24a33', '#96412c', '#ae553b', '#8c3b28'][(hash2(r, c) * 4) | 0]; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28); } });
}

function auto(M) {
  const g = new Group(), green = std('#1f7a45', 0.4, 0.15), yel = std('#f7c62f', 0.5), blk = M.dark;
  const s = new Shape(); s.moveTo(-1.25, 0.32); s.lineTo(0.55, 0.32); s.lineTo(0.95, 0.42); s.quadraticCurveTo(1.18, 0.62, 1.02, 0.98); s.lineTo(0.62, 1.02); s.lineTo(0.5, 0.52); s.lineTo(-0.25, 0.5); s.lineTo(-0.32, 0.98); s.lineTo(-1.25, 0.98); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 1.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), green); b.position.z = -0.58; g.add(b);
  const h = new Shape(); h.moveTo(-1.3, 0.98); h.lineTo(-0.36, 0.98); h.lineTo(-0.34, 1.62); h.lineTo(0.66, 1.64); h.lineTo(0.72, 1.72); h.quadraticCurveTo(0.2, 1.98, -0.7, 1.9); h.quadraticCurveTo(-1.32, 1.82, -1.3, 0.98);
  const hood = new Mesh(new ExtrudeGeometry(h, { depth: 1.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), yel); hood.position.z = -0.59; g.add(hood);
  for (const z of [-0.58, 0.58]) g.add(beam(V(1.0, 0.98, z), V(0.66, 1.68, z), 0.028, blk));
  const ws = box(0.02, 0.62, 1.1, std('#cfe4dc', 0.1, 0.1, { transparent: true, opacity: 0.35 }), 0.84, 1.32, 0); ws.rotation.z = 0.45; g.add(ws);
  g.add(box(0.5, 0.14, 1.0, blk, -0.1, 0.62, 0), box(0.12, 0.4, 1.0, blk, -0.3, 0.8, 0));
  for (const [x, z] of [[0.88, 0], [-0.85, 0.52], [-0.85, -0.52]]) { const w = new Mesh(new TorusGeometry(0.2, 0.07, 10, 24), blk); w.position.set(x, 0.27, z); g.add(w); const c = cyl(0.13, 0.13, 0.08, M.steel, x, 0.27, z, 16); c.rotation.x = Math.PI / 2; g.add(c); }
  const lamp = ball(0.09, std('#fff6d8', 0.3, 0, { emissive: '#ffe9a8', emissiveIntensity: 0.2 }), 1.12, 0.8, 0, 12); g.add(lamp);
  g.add(box(0.03, 0.12, 0.4, yel, -1.31, 0.6, 0), box(1.6, 0.05, 0.02, yel, -0.5, 0.78, 0.64));
  return { g, lamp };
}
function scooter(M) {
  const g = new Group(), c = std('#e8e3d4', 0.35, 0.1), blk = M.dark;
  const s = new Shape(); s.moveTo(-0.75, 0.42); s.lineTo(-0.7, 0.75); s.quadraticCurveTo(-0.4, 0.84, -0.05, 0.72); s.lineTo(0, 0.34); s.lineTo(0.42, 0.32); s.lineTo(0.62, 0.95); s.lineTo(0.72, 0.95); s.lineTo(0.58, 0.22); s.lineTo(-0.1, 0.2); s.lineTo(-0.35, 0.28); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), c); b.position.z = -0.11; g.add(b);
  for (const x of [-0.55, 0.72]) { const w = new Mesh(new TorusGeometry(0.2, 0.06, 10, 24), blk); w.position.set(x, 0.26, 0); g.add(w); const hub = cyl(0.1, 0.1, 0.1, M.steel, x, 0.26, 0, 14); hub.rotation.x = Math.PI / 2; g.add(hub); }
  g.add(box(0.62, 0.09, 0.26, blk, -0.4, 0.86, 0), beam(V(0.7, 0.9, 0), V(0.62, 1.12, 0), 0.03, blk), beam(V(0.6, 1.14, -0.3), V(0.6, 1.14, 0.3), 0.022, blk), beam(V(0.72, 0.3, 0), V(0.68, 0.9, 0), 0.03, M.steelDk));
  const bx = box(0.46, 0.4, 0.46, M.red, -0.72, 1.12, 0); g.add(bx, box(0.47, 0.06, 0.47, M.butter, -0.72, 1.24, 0));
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
  g.add(inst(blobGeo(2, 0.5, 2, 0.4), M.leaves, bl), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), lf));
  g.position.set(x, 0, z); return g;
}

function marketView(M, el) {
  const g = new Group(), R = rng(7);
  const brick = brickTex(); brick.wrapS = brick.wrapT = RepeatWrapping;
  const bmat = (rx, ry) => { const t = brick.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std('#ffffff', 0.92, 0, { map: t }); };
  const pista = std('#ffffff', 0.9, 0, { map: wallTex('#b5d6ab', true) }), cream = std('#ffffff', 0.92, 0, { map: wallTex('#ead9b4', true) }), grey = std('#ffffff', 0.92, 0, { map: wallTex('#c7c5b8', true) });

  // pavement of kota stone, a kerb and the road
  const kota = tex(512, 512, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = hash2(i, j); c.fillStyle = `rgb(${138 + k * 26},${150 + k * 24},${134 + k * 22})`; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(60,70,60,.55)'; c.lineWidth = 3; c.strokeRect(i * 128, j * 128, 128, 128); } }); kota.wrapS = kota.wrapT = RepeatWrapping; kota.repeat.set(17, 2);
  const pave = box(60, 0.18, 4, std('#ffffff', 0.62, 0, { map: kota }), 0, -0.09, 1.5); g.add(pave);
  const kerb = []; for (let i = 0; i < 60; i++) kerb.push({ p: [-29.5 + i, -0.1, 3.6], s: [0.98, 0.24, 0.24], c: i % 2 ? '#e9e4d2' : '#2f2c2a' }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.85), kerb));
  const road = box(60, 0.1, 9, std('#6d6b69', 0.95), 0, -0.24, 8.2); g.add(road);

  // the row of shops
  const D = -4.2; const H = 4.2;
  for (const [x, w, m] of [[-13.5, 6.6, cream], [-6.9, 6, grey], [7, 6.2, cream], [13.4, 6.4, grey]]) {
    g.add(box(w, H, 4, m, x, H / 2, D / 2 - 0.1));
    const sh = tex(128, 256, (c) => { const col0 = x === -6.9 ? '#5f8aa0' : x === 7 ? '#8a9aa0' : '#7a8f76'; c.fillStyle = col0; c.fillRect(0, 0, 128, 256); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, i * 10, 128, 3); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, i * 10 + 4, 128, 2); } });
    g.add(box(w - 1.5, 2.55, 0.1, std('#ffffff', 0.55, 0.3, { map: sh }), x, 1.3, -0.12));
    g.add(box(w - 0.9, 0.75, 0.14, std(x === -6.9 ? '#2d6a8a' : x === 7 ? '#e9c04a' : '#5c8f54', 0.7), x, 3.12, 0.02), box(w - 0.5, 0.12, 1.0, grey, x, 2.68, 0.35));
  }
  // piers of brick between the shops
  for (const x of [-3.62, 3.62, -10.2, 10.2]) g.add(box(0.7, H + 0.2, 0.5, bmat(1, 5), x, H / 2 + 0.1, 0));
  g.add(box(40, 0.22, 4.6, grey, 0, H + 0.1, -2.1), box(40, 0.3, 0.14, pista, 0, H + 0.33, 0.06), box(40, 0.08, 0.24, grey, 0, H + 0.5, 0.06));
  // tanks, a dish and wires on the roof
  for (const [x, s] of [[-9.3, 1], [-8.0, 0.85], [9.2, 1]]) { const y = H + 0.2; const t = new Mesh(lathe([[0, 0], [0.55, 0], [0.57, 0.1], [0.55, 0.3], [0.58, 0.36], [0.55, 0.42], [0.55, 0.72], [0.58, 0.78], [0.55, 0.84], [0.55, 1.05], [0.36, 1.24], [0.2, 1.28], [0.2, 1.36], [0, 1.36]].map(([a, b]) => [a * s, b * s]), 28), std('#26282a', 0.55)); t.position.set(x, y + 0.45, -1.3); g.add(t); for (const d of [-0.35, 0.35]) g.add(box(0.12, 0.5, 0.9, bmat(1, 1), x + d, y + 0.25, -1.3)); }
  const dish = new Mesh(new SphereGeometry(0.42, 20, 8, 0, 6.3, 0, 0.9), std('#d8d8d2', 0.5, 0.2, { side: DoubleSide })); dish.rotation.set(2.1, 0, 0.5); dish.position.set(-10.6, H + 1.4, -0.8); g.add(dish, beam(V(-10.6, H + 0.3, -0.8), V(-10.6, H + 1.2, -0.8), 0.035, M.steelDk));

  // our shop: an open front with shelves and a tube light
  const shopIn = std('#dcebd2', 0.85, 0, { emissive: '#ffe3b0', emissiveIntensity: 0.04 });
  g.add(box(6.6, 0.1, 3.4, std('#cfc8b4', 0.5), 0, 0.03, -1.8), box(6.6, 3, 0.1, shopIn, 0, 1.5, -2.6), box(0.1, 3, 2.6, shopIn, -3.25, 1.5, -1.3), box(0.1, 3, 2.6, shopIn, 3.25, 1.5, -1.3), box(6.6, 0.1, 2.7, shopIn, 0, 2.92, -1.3), box(6.6, H - 2.9, 0.3, pista, 0, 2.9 + (H - 2.9) / 2, -0.1));
  const sign = new Mesh(new BoxGeometry(6.3, 1.292, 0.16), [M.red, M.red, M.red, M.red, new MeshStandardMaterial({ map: shopSign(), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 }), M.red]); sign.material[4].emissiveMap = sign.material[4].map; sign.position.set(0, 3.72, 0.16); g.add(sign);
  const tubes = std('#ffffff', 0.4, 0, { emissive: '#f5fff0', emissiveIntensity: 0.7 }); for (const x of [-1.6, 1.6]) { const t = cyl(0.035, 0.035, 1.9, tubes, x, 2.78, -1.2, 10); t.rotation.z = Math.PI / 2; g.add(t); }
  // wall shelves with loaves, rusks and jars of biscuits
  const loaf = [], jars = [], jarLid = [], jarIn = [];
  for (const y of [1.45, 2.0, 2.5]) g.add(box(5.6, 0.05, 0.42, M.wood, 0, y, -2.34));
  for (let i = 0; i < 9; i++) loaf.push({ p: [-2.5 + i * 0.32, 1.48, -2.3], s: 0.62, r: [0, 1.57, 0] }, { p: [0.2 + i * 0.3, 2.03, -2.3], s: 0.58, r: [0, 1.57, 0] });
  for (let i = 0; i < 6; i++) { const x = 0.72 + i * 0.36; jars.push({ p: [x, 1.64, -2.3], s: [1, 1, 1] }); jarLid.push({ p: [x, 1.84, -2.3], c: '#c4281a' }); jarIn.push({ p: [x, 1.61, -2.3], c: ['#d9a055', '#b4732c', '#f2d08a'][i % 3] }); }
  g.add(inst(loafGeo(), M.food, loaf), inst(new CylinderGeometry(0.135, 0.135, 0.26, 16), jarMatOf(), jarIn), inst(new CylinderGeometry(0.15, 0.15, 0.36, 16), M.glass, jars, false), inst(new CylinderGeometry(0.12, 0.12, 0.06, 16), std('#ffffff', 0.5), jarLid));
  g.add(inst(pavGeo(3, 2), M.food, [-2.1, -1.2, -0.45].map((x) => ({ p: [x, 2.03, -2.3], s: 0.5 }))), inst(miniCakeGeo('forest'), M.cream, [{ p: [-2.2, 2.53, -2.3] }, { p: [2.2, 2.53, -2.3] }]), inst(miniCakeGeo('pine'), M.cream, [{ p: [-1.3, 2.53, -2.3] }, { p: [1.2, 2.53, -2.3] }]));

  // the glass counter
  const cz = 0.28, cw = 5.1; g.add(box(cw, 0.34, 0.86, M.steel, 0, 0.17, cz), box(cw + 0.06, 0.06, 0.92, M.steel, 0, 1.42, cz)); for (const x of [-cw / 2, -cw / 6, cw / 6, cw / 2]) for (const z of [-0.4, 0.4]) g.add(box(0.04, 1.08, 0.04, M.steel, x, 0.88, cz + z));
  for (const y of [0.38, 0.72, 1.06]) g.add(box(cw - 0.06, 0.02, 0.78, std('#dff0e6', 0.1, 0.1, { transparent: true, opacity: 0.4 }), 0, y, cz));
  const pane = box(cw, 1.06, 0.015, M.glass, 0, 0.88, cz + 0.42); g.add(pane);
  const kinds = ['pine', 'forest', 'butter', 'truffle', 'rasmalai']; kinds.forEach((f, k) => { const a = [], b = []; for (let i = 0; i < 7; i++) if ((i + k) % 5 === 0 || (i * 2 + 1) % 5 === k) a.push({ p: [-2.2 + i * 0.73, 0.4, cz], s: 1 }); for (let i = 0; i < 24; i++) if (((i / 5) | 0) === k) for (const z of [-0.18, 0.18]) b.push({ p: [-2.36 + i * 0.205, 0.74, cz + z], s: 0.42 }); g.add(inst(miniCakeGeo(f), M.cream, a), inst(pastryGeo(f), M.cream, b)); });
  const pt = [], cr = [], mu = []; for (let i = 0; i < 12; i++) for (const z of [-0.2, 0.18]) pt.push({ p: [-2.36 + i * 0.235, 1.08, cz + z], s: 0.21, r: [0, 0.1 * (i % 3), 0] }); for (let i = 0; i < 5; i++) for (const z of [-0.2, 0.18]) cr.push({ p: [0.72 + i * 0.2, 1.08, cz + z], s: 0.33, r: [0, 1.57, 0] }); for (let i = 0; i < 4; i++) for (const z of [-0.2, 0.18]) mu.push({ p: [1.78 + i * 0.2, 1.08, cz + z], s: 0.42 });
  g.add(inst(puffGeo(1, 0.8, 0.45, 6, 1, 4), M.food, pt), inst(creamRollGeo(42, 9), M.food, cr), inst(muffinGeo(), M.food, mu));
  // on top: a bell jar, a till and a tray that has just come out
  g.add(box(1.2, 0.05, 0.7, M.steelDk, -1.5, 1.48, cz)); const hot = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) hot.push({ p: [-1.92 + i * 0.28, 1.5, cz - 0.15 + j * 0.3], s: 0.25 }); g.add(inst(puffGeo(1, 0.8, 0.45, 7, 4, 5), M.food, hot));
  g.add(box(0.34, 0.16, 0.3, M.dark, 1.95, 1.53, cz), box(0.36, 0.22, 0.03, std('#3c5a4c', 0.4, 0, { emissive: '#7dffb0', emissiveIntensity: 0.25 }), 1.95, 1.71, cz - 0.1));
  // the baker, at work behind the counter
  const bk = new Group(), sk = std('#9a6544', 0.7), ap = std('#f4f1e6', 0.8), sh1 = std('#5d7f95', 0.8);
  bk.add(new Mesh(new CapsuleGeometry(0.24, 0.55, 6, 16), sh1)); bk.children[0].position.y = 1.25; bk.add(box(0.36, 0.7, 0.08, ap, 0, 1.18, 0.21), ball(0.155, sk, 0, 1.86, 0, 18), ball(0.16, M.dark, 0, 1.89, -0.03, 16), cyl(0.165, 0.155, 0.13, ap, 0, 2.02, 0, 18)); const cap2 = ball(0.18, ap, 0, 2.1, 0, 16); cap2.scale.y = 0.55; bk.add(cap2);
  for (const s of [-1, 1]) { bk.add(beam(V(s * 0.27, 1.55, 0.02), V(s * 0.36, 1.3, 0.24), 0.07, sh1, 10), beam(V(s * 0.36, 1.3, 0.24), V(s * 0.16, 1.32, 0.46), 0.05, sk, 10)); } bk.position.set(0.25, 0.06, -0.62); g.add(bk);

  // awning in red and butter stripes
  const aw = tex(512, 64, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff3cf' : '#c4281a'; c.fillRect(i * 32, 0, 32, 64); } });
  const awm = std('#ffffff', 0.85, 0, { map: aw, side: DoubleSide }); const ag = grid(1, 64, (u, v) => [(v - 0.5) * 6.5, 3.04 - u * 0.34, 0.12 + u * 1.05]); { const uv = []; for (let i = 0; i <= 1; i++) for (let j = 0; j <= 64; j++) uv.push(j / 64, i); ag.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); } const am = new Mesh(ag, awm); g.add(am);
  const fr = grid(1, 128, (u, v) => [(v - 0.5) * 6.5, 2.7 - u * (0.13 + 0.09 * Math.abs(Math.sin(v * Math.PI * 16))), 1.17]); { const uv = []; for (let i = 0; i <= 1; i++) for (let j = 0; j <= 128; j++) uv.push(j / 128, i); fr.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); } g.add(new Mesh(fr, awm));

  // bougainvillea coming over the parapet
  const br = [], gl = []; for (let i = 0; i < (low ? 500 : 1100); i++) { const u = R(), a = R(), dr = Math.pow(a, 1.6), x = 5.9 + u * 3.4 + (R() - 0.5) * 0.5, y = H + 0.62 - dr * (1.2 + 1.35 * Math.sin(u * 3.1)) + (R() - 0.5) * 0.25; const it = { p: [x, y, 0.22 + 0.35 * Math.sin(dr * 2.6) + (R() - 0.5) * 0.28], s: [0.075, 0.018, 0.06], r: [R() * 3, R() * 3, R() * 3] }; if (R() < 0.7) br.push({ ...it, c: tint('#d61f74', 0.18, R) }); else gl.push({ ...it, c: tint('#3f7a3a', 0.16, R) }); }
  g.add(inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.75), br), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), gl));

  // trees, an auto, the delivery scooter, a sleeping dog and two stools
  g.add(tree(M, R, -9.4, 2.2, 6.4, 2.5, '#4f7d3a'), tree(M, R, 11.2, 1.6, 7.4, 2.9, '#5a8440'));
  const at1 = auto(M); at1.g.position.set(7.4, -0.18, 5.0); at1.g.rotation.y = Math.PI + 0.12; g.add(at1.g);
  const sc = scooter(M); sc.position.set(-4.7, 0, 2.7); sc.rotation.y = 0.5; g.add(sc);
  const dog = new Group(), dm = std('#c08a50', 0.95), d1 = new Mesh(new TorusGeometry(0.24, 0.12, 10, 24, 5.2), dm); d1.rotation.x = -Math.PI / 2; d1.scale.z = 0.95; d1.position.y = 0.11; dog.add(d1, ball(0.12, dm, 0.12, 0.13, 0.2, 14)); const mz = ball(0.06, dm, 0.01, 0.1, 0.26, 10); dog.add(mz, ball(0.02, M.dark, -0.05, 0.1, 0.28, 8)); for (const s of [-0.05, 0.06]) { const e = new Mesh(new ConeGeometry(0.045, 0.09, 6), std('#8f6135', 0.95)); e.position.set(0.16 + s, 0.25, 0.17); dog.add(e); } dog.position.set(4.3, 0, 2.2); dog.scale.setScalar(1.25); g.add(dog);
  g.add(cyl(0.36, 0.36, 0.04, M.steel, -2.2, 0.72, 2.5, 28), cyl(0.03, 0.03, 0.7, M.steelDk, -2.2, 0.36, 2.5, 10), cyl(0.2, 0.24, 0.03, M.steelDk, -2.2, 0.02, 2.5, 20)); for (const x of [-2.95, -1.45]) g.add(cyl(0.18, 0.18, 0.05, M.red, x, 0.46, 2.6, 20), cyl(0.12, 0.16, 0.44, M.steelDk, x, 0.22, 2.6, 12));
  g.add(cyl(0.12, 0.12, 0.015, M.white, -2.3, 0.75, 2.5, 20)); const p1 = new Mesh(puffGeo(1, 0.8, 0.45, 7, 3, 5), M.food); p1.scale.setScalar(0.17); p1.position.set(-2.3, 0.76, 2.5); g.add(p1); g.add(cyl(0.045, 0.035, 0.1, std('#b5713a', 0.2), -2.02, 0.79, 2.6, 14));
  // chalkboard on the pavement
  const cb = tex(256, 360, (c) => { c.fillStyle = '#26302b'; c.fillRect(0, 0, 256, 360); c.fillStyle = '#ffdf86'; c.textAlign = 'center'; c.font = `400 70px ${FACE}`; c.fillText('गरम', 128, 92); c.fillText('पैटीज़', 128, 170); c.fillStyle = '#fff'; c.font = `700 60px ${BODY}`; c.fillText('4:30', 128, 262); c.font = `700 30px ${BODY}`; c.fillText('PM', 128, 306); });
  const cbm = box(0.62, 0.9, 0.04, M.wood, 2.55, 0.5, 2.0); cbm.rotation.set(-0.16, -0.22, 0); const cbf = new Mesh(new PlaneGeometry(0.54, 0.8), std('#ffffff', 0.9, 0, { map: cb })); cbf.position.z = 0.025; cbm.add(cbf); g.add(cbm);

  // strings of bulbs
  const bulbs = [], wire = [], str = (a, b, sag, n) => { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push(V(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag, lerp(a[2], b[2], u))); } pts.forEach((p, i) => { if (i && i < n) bulbs.push({ p: [p.x, p.y - 0.09, p.z], s: 1 }); }); wire.push(new TubeGeometry(new CatmullRomCurve3(pts), n * 2, 0.012, 4)); };
  str([-9.3, 4.6, 2.3], [-3.3, 4.4, 0.4], 0.5, 12); str([-9.3, 4.1, 2.3], [-3.3, 3.1, 1.2], 0.45, 12); str([3.3, 4.4, 0.4], [11.1, 4.9, 1.7], 0.6, 15); str([3.3, 3.1, 1.2], [11.1, 4.3, 1.7], 0.55, 15);
  const bm = std('#fff2cc', 0.4, 0, { emissive: '#ffb648', emissiveIntensity: 0.3 }); wire.forEach((w) => g.add(new Mesh(w, M.dark))); g.add(inst(new SphereGeometry(0.06, 10, 8), bm, bulbs, false));

  // flats behind, soft in the haze
  const lit = std('#8b8a7c', 0.6, 0, { emissive: '#ffc56a', emissiveIntensity: 0 }), dim = std('#77786e', 0.6), wl = [], wd = [], bal = [];
  const flats = [[-22, 13, 7], [-15, 10.5, 6.5], [16, 11, 7], [23.6, 14, 7]]; flats.forEach(([x, h, w], k) => { const z = -13 - (k % 2) * 3; g.add(box(w, h, 5, k % 2 ? std('#d9c9a4', 0.95) : std('#c9826a', 0.95), x, h / 2, z)); for (let f = 1; f < h / 2.9 - 0.4; f++) { bal.push({ p: [x, f * 2.9 + 0.55, z + 2.9], s: [w * 0.9, 0.8, 0.08], c: k % 2 ? '#b9d8b0' : '#ead9b4' }, { p: [x, f * 2.9 + 0.12, z + 2.75], s: [w * 0.94, 0.1, 0.6], c: '#d8d3c4' }); for (let i = 0; i < 4; i++) (hash2(k * 9 + f, i) > 0.42 ? wl : wd).push({ p: [x + (i - 1.5) * w * 0.22, f * 2.9 + 1.55, z + 2.52], s: [0.95, 1.2, 0.05] }); } });
  g.add(inst(new BoxGeometry(1, 1, 1), lit, wl, false), inst(new BoxGeometry(1, 1, 1), dim, wd, false), inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), bal));

  const glow = new PointLight('#ffdca0', 0, 9, 1.6); glow.position.set(0, 2.3, 0.9); g.add(glow);
  const spill = new PointLight('#ffb65c', 0, 13, 1.7); spill.position.set(0, 1.9, 4.6); g.add(spill);
  shade(g); [pane, road].forEach((o) => { o.castShadow = false; });

  // steam from the tray on the counter
  const puffs = steam(7, 0.5); puffs.g.position.set(-1.5, 1.7, cz); g.add(puffs.g);
  // H1 is the top of the parapet. Refit when the text wraps differently or a font arrives.
  const H1 = 4.85, hero = el.closest('.hero'), copy = hero?.querySelector('.hero-copy p'), bar = hero?.querySelector('.live');
  let view = null;
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (view) { view.aspect = 0; view.request(); } }); [el, copy, copy?.previousElementSibling, bar].forEach((x) => x && ro.observe(x)); }
  let m = el.dataset.mood === 'night' ? 1 : 0;
  const fogD = col('#dfe3cf'), fogN = col('#4a3550');
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.12, sun: [-7, 11, 13], cast: 15, fog: ['#dfe3cf', 24, 52], envI: 0.7,
    fit(camera, aspect, v) {
      // the street fits between the end of the headline text and the top of the clock bar,
      // both measured on the page, so the shop sign can never sit under the text
      view = v; const r = el.getBoundingClientRect(), H = r.height, W = r.width, wide = aspect > 1.15;
      const from = (copy ? copy.getBoundingClientRect().bottom - r.top : H * 0.35) + 14, to = bar ? bar.getBoundingClientRect().top - r.top : H;
      const foot = wide ? 1.2 : 0.75, s = Math.max(W / 33, Math.min((to - from) / (H1 + foot), W / (wide ? 15.5 : 7))), tall = H / s, d = tall / 2 / Math.tan(MathUtils.degToRad(13));
      camera.fov = 26; camera.position.set(0, 2.35, d); camera.lookAt(0, 2.35, 0);
      // a lens shift keeps the row of shops upright
      const base = (H - to + foot * s) / H; const fh = 1000, fw = 1000 * aspect; camera.setViewOffset(fw, fh, 0, -(0.5 - base) * fh + (2.35 / tall) * fh, fw, fh);
    },
    update(t, dt, v, still) {
      const goal = el.dataset.mood === 'night' ? 1 : 0; m = still ? goal : ease(m, goal, dt, 2.2); if (Math.abs(m - goal) < 0.004) m = goal;
      v.key.color.set('#fff0d2').lerp(col('#8fa0e8'), m); v.key.intensity = lerp(2.1, 0.42, m);
      v.hemi.color.set('#eef4ea').lerp(col('#76689e'), m); v.hemi.groundColor.set('#8a7a5c').lerp(col('#3a2d3a'), m); v.hemi.intensity = lerp(0.85, 0.62, m);
      v.scene.environmentIntensity = lerp(0.62, 0.2, m); v.scene.fog.color.copy(fogD).lerp(fogN, m);
      glow.intensity = lerp(2, 26, m); spill.intensity = lerp(0, 15, m); shopIn.emissiveIntensity = lerp(0.1, 0.42, m); tubes.emissiveIntensity = lerp(0.8, 3, m); sign.material[4].emissiveIntensity = lerp(0, 0.5, m);
      bm.emissiveIntensity = lerp(0.35, 3.2, m) * (still ? 1 : 0.94 + 0.06 * Math.sin(t * 5)); lit.emissiveIntensity = lerp(0, 0.95, m); at1.lamp.material.emissiveIntensity = lerp(0.1, 1.6, m);
      if (!still) { bk.rotation.y = Math.sin(t * 0.7) * 0.22; bk.position.x = 0.25 + Math.sin(t * 0.31) * 0.35; dog.scale.y = 1.25 * (1 + 0.035 * Math.sin(t * 1.6)); }
      puffs.tick(t, still);
      return m !== goal;
    },
  };
}
const jarMatOf = () => std('#ffffff', 0.7);

let steamTex;
function steam(n, w, op = 0.28) {
  steamTex ||= tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const g = new Group(), sp = Array.from({ length: n }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); return s; });
  return { g, tick(t, still, k = 1) { sp.forEach((s, i) => { const u = still ? 0.45 : (t * 0.28 + i / n) % 1; s.position.set((hash2(i, 1) - 0.5) * w * 2 + Math.sin(t + i) * 0.06, u * w * 1.7, (hash2(i, 2) - 0.5) * w * 0.5); s.scale.setScalar(w * (0.35 + u * 0.8)); s.material.opacity = Math.sin(u * Math.PI) * op * k; }); } };
}
