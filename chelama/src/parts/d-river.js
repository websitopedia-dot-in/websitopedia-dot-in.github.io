
/* ---------- the dry river, the hollow in the sand and the rain ---------- */

const PIT = { x: 1.7, z: 0.5 };
const riverX = (z) => 0.9 + 2.6 * Math.sin((z - 7) * 0.17) - 0.04 * (z - 6);
const dome = (x, z, cx, cz, rx, rz, h) => { const a = (x - cx) / rx, b = (z - cz) / rz, r = a * a + b * b; return r < 1 ? h * Math.pow(1 - r, 0.72) : 0; };
function rockH(x, z) {
  const w = fbm(x * 0.4 + 7, z * 0.4 + 3) - 0.5, X = x + w * 2.2, Z = z + w * 2;
  let y = Math.max(dome(X, Z, -13, -15, 6.5, 5.5, 3.1), dome(X, Z, -20, -17, 8, 6, 4.6), dome(X, Z, 11.5, -11, 6.2, 5.5, 4.3), dome(X, Z, 6.0, -17, 4.8, 4.5, 3.6), dome(X, Z, 18, -15, 7, 6, 6.0));
  y += Math.max(0, y > 0 ? (fbm(x * 1.1, z * 1.1) - 0.4) * 1.1 * Math.min(1, y) : 0);
  const far = smooth(-18, -23, z);
  if (far > 0) {
    // the ranges behind, soft with distance
    y = Math.max(y, far * Math.exp(-Math.pow((z + 28 + Math.sin(x * 0.2)) / 4, 2)) * (0.8 + 5.4 * Math.pow(fbm(x * 0.13 + 31, 2), 1.3)), far * Math.exp(-Math.pow((z + 38) / 6, 2)) * (2.0 + 9 * Math.pow(fbm(x * 0.09 + 60, 7), 1.3)));
  }
  return y;
}
function bankH(x, z) {
  const d = Math.abs(x - riverX(z)), w = 4.1 + 0.8 * noise2(z * 0.35, 4) - 0.03 * (6 - z);
  return smooth(w - 0.3, w + 1.7, d);
}
function riverLand(x, z) {
  const b = bankH(x, z);
  let y = b * (0.85 + 0.5 * fbm(x * 0.4, z * 0.4 + 9)) + (1 - b) * (fbm(x * 0.7, z * 0.5) * 0.16 - 0.06 + Math.sin(z * 5 + Math.sin(x * 1.6) * 1.4 + fbm(x, z) * 5) * 0.011);
  y += rockH(x, z);
  const r = Math.hypot(x - PIT.x, (z - PIT.z) * 1.12), rough = (noise2(x * 5, z * 5) - 0.5);
  y += 0.13 * Math.exp(-Math.pow((r - 1.42 - rough * 0.2) / 0.22, 2)) + 0.3 * Math.exp(-(Math.pow((x - PIT.x - 2.1) / 0.55, 2) + Math.pow((z - PIT.z + 0.55) / 0.42, 2)));
  y -= 0.52 * smooth(1.26 + rough * 0.1, 0.45, r);
  return y;
}

// A material whose vertex colours move from "color" (dry) to "wetc" (after rain).
function wetMat(uni, extra) {
  const m = std('#ffffff', 0.96, 0, { vertexColors: true, ...extra });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWet = uni;
    s.vertexShader = 'attribute vec3 wetc;\nuniform float uWet;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = mix(color.rgb, wetc, uWet);');
  };
  return m;
}

function riverGround(uni) {
  const nx = low ? 170 : 300, nz = low ? 140 : 250, N = (nx + 1) * (nz + 1);
  const pos = new Float32Array(N * 3), cc = new Float32Array(N * 3), cw = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
  const C = (h) => col(h);
  const sand = C('#dcc6a8'), sand2 = C('#c9ae8c'), sandW = C('#a88f73'), soil = C('#b0563a'), soilW = C('#8f3f2a'), dry = C('#b39a5c'), green = C('#5e8f3c'), green2 = C('#7fae48'), gr = C('#bba79f'), gr2 = C('#998b88'), grW = C('#8d7f80'), scrub = C('#8f8652'), scrubW = C('#4f7a3e'), haze = C('#c9bfc6');
  const a = new Color(), b = new Color(); let k = 0;
  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = 12 - 52 * Math.pow(v, 1.75);
    for (let i = 0; i <= nx; i++, k++) {
      const u = i / nx * 2 - 1, x = 1.4 * (1 - v) + Math.sign(u) * Math.pow(Math.abs(u), 1.7) * (20 + v * 26);
      const y = riverLand(x, z), bk = bankH(x, z), rk = rockH(x, z), n = fbm(x * 1.4 + 30, z * 1.4), n2 = noise2(x * 6, z * 6);
      pos.set([x, y, z], k * 3); uv.set([x * 0.45, z * 0.45], k * 2);
      a.lerpColors(sand, sand2, clamp(n * 1.3 - 0.1 + n2 * 0.25, 0, 1)); b.copy(sandW).multiplyScalar(0.9 + n * 0.25);
      const r = Math.hypot(x - PIT.x, (z - PIT.z) * 1.12), damp = smooth(1.6, 1.0, r);
      a.lerp(sandW, damp * 0.85);
      // red soil shows on the cut bank, grass on top
      const top = smooth(0.7, 1, bk);
      a.lerp(soil, smooth(0.05, 0.3, bk)); b.lerp(soilW, smooth(0.05, 0.3, bk));
      a.lerp(dry, top * clamp(0.35 + n, 0, 1)); b.lerp(n2 > 0.5 ? green : green2, top * clamp(0.6 + n * 0.6, 0, 1));
      if (rk > 0.05) {
        const s = smooth(0.05, 0.5, rk), g2 = smooth(0.42, 0.66, fbm(x * 0.9 + 4, z * 0.9)) * 0.75;
        a.lerp(gr, s); b.lerp(grW, s); a.lerp(gr2, s * n2 * 0.7);
        a.lerp(scrub, s * g2); b.lerp(scrubW, s * g2);
      }
      const h = smooth(-16, -36, z) * 0.55; a.lerp(haze, h); b.lerp(haze, h);
      cc.set([a.r, a.g, a.b], k * 3); cw.set([b.r, b.g, b.b], k * 3);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, d = p + nx + 1; idx.push(p, p + 1, d, p + 1, d + 1, d); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('color', new BufferAttribute(cc, 3)); g.setAttribute('wetc', new BufferAttribute(cw, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const m = new Mesh(g, wetMat(uni, { map: canvasNoise(256, 176, 262, 5, 3) }));
  m.receiveShadow = true; m.castShadow = !low;
  return m;
}

// Toddy palm: a bare trunk with a round head of stiff fan leaves.
function palms(M, list, R) {
  const trunks = [], fans = [], g = new Group();
  const f = new Shape(), n = 11; f.moveTo(0, 0);
  for (let i = 0; i <= n * 2; i++) { const a = lerp(0.35, Math.PI - 0.35, i / (n * 2)), r = i % 2 ? 0.78 : 1; f.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  f.closePath();
  const fanG = new ShapeGeometry(f), fp = fanG.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, -Math.pow(Math.hypot(fp.getX(i), fp.getY(i)), 2) * 0.28);
  fanG.computeVertexNormals();
  list.forEach(([x, z, h]) => {
    const y = riverLand(x, z), lean = (R() - 0.5) * 0.12;
    trunks.push({ p: [x + lean * h * 0.5, y + h / 2, z], s: [1, h, 1], r: [0, 0, -lean] });
    for (let i = 0; i < 24; i++) { const a = i * 2.4, e = lerp(1.35, -0.75, i / 23), s = 0.62 + R() * 0.12; fans.push({ p: [x + lean * h + Math.cos(a) * Math.cos(e) * 0.2, y + h + 0.05 + Math.sin(e) * 0.24, z + Math.sin(a) * Math.cos(e) * 0.2], r: [0, -a - Math.PI / 2, 0], s, e, c: tint(i > 19 ? '#a08a4a' : '#5d8a43', 0.1, R) }); }
  });
  const m = new InstancedMesh(fanG, std('#ffffff', 0.8, 0, { side: DoubleSide }), fans.length);
  fans.forEach((q, i) => { tmp.position.set(...q.p); tmp.rotation.order = 'YXZ'; tmp.rotation.set(-(Math.PI / 2 - q.e), q.r[1], 0); tmp.scale.setScalar(q.s); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, q.c); });
  tmp.rotation.order = 'XYZ'; tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
  m.castShadow = true; m.frustumCulled = false;
  g.add(m, inst(new CylinderGeometry(0.07, 0.11, 1, 8), M.bark, trunks));
  g.userData.fans = m;
  return g;
}

function brassPot(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.13, 0], [0.16, 0.02], [0.15, 0.04], [0.27, 0.16], [0.31, 0.28], [0.27, 0.4], [0.15, 0.49], [0.125, 0.54], [0.14, 0.6], [0.2, 0.64], [0.19, 0.655], [0.125, 0.61], [0.11, 0.54], [0.13, 0.48]]), M.brass));
  const ring = new Mesh(new TorusGeometry(0.31, 0.009, 6, 48), M.brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.28; g.add(ring);
  return g;
}
function egret(M) {
  const g = new Group(), w = std('#fbfaf7', 0.8), k = std('#26222a', 0.7);
  const body = ball(0.12, w, 0, 0.36, 0, 14); body.scale.set(1.75, 0.85, 0.8); body.rotation.z = 0.28; g.add(body);
  const c = new CatmullRomCurve3([V(0.14, 0.4, 0), V(0.25, 0.47, 0), V(0.2, 0.58, 0), V(0.25, 0.68, 0)]);
  g.add(new Mesh(new TubeGeometry(c, 16, 0.026, 7), w), ball(0.04, w, 0.265, 0.69, 0, 10));
  const beak = new Mesh(new ConeGeometry(0.013, 0.13, 6), M.mango); beak.rotation.z = -Math.PI / 2 - 0.1; beak.position.set(0.36, 0.68, 0); g.add(beak);
  g.add(cyl(0.008, 0.008, 0.28, k, 0.01, 0.14, 0.03, 5), cyl(0.008, 0.008, 0.28, k, -0.03, 0.14, -0.03, 5));
  return g;
}
function cloudTex(seed) {
  return tex(256, 128, (g) => {
    const R = rng(seed);
    for (let i = 0; i < 46; i++) {
      const x = 128 + (R() - 0.5) * 170 * (0.4 + R() * 0.6), y = 72 + (R() - 0.6) * 46, r = 14 + R() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    }
  });
}

function riverView(M, el) {
  const g = new Group(), R = rng(41), uWet = { value: 0 };
  g.add(riverGround(uWet));

  // granite boulders over the hills, and stacks of them on the tops
  const rocks = [[], [], []], big = [[], [], []], G = ['#c9b0a5', '#b3a19b', '#a5989a', '#c2a698'];
  const put = (x, y, z, s, sq = 0.8) => (s > 0.42 ? big : rocks)[(R() * 3) | 0].push({ p: [x, y, z], s: [s * (0.9 + R() * 0.4), s * sq, s * (0.85 + R() * 0.35)], r: [(R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5], c: tint(G[(R() * 4) | 0], 0.07, R).lerp(col('#c9bfc6'), smooth(-14, -34, z) * 0.5) });
  for (let i = 0; i < (low ? 700 : 1500); i++) {
    const x = -24 + R() * 50, z = -4 - R() * 20, k = rockH(x, z);
    if (k < 0.25) continue;
    const s = 0.16 + Math.pow(R(), 3.2) * 1.05; put(x, riverLand(x, z) + s * 0.28, z, s);
  }
  for (let i = 0; i < 46; i++) { const z = 9 - R() * 20, sd = R() < 0.5 ? -1 : 1, x = riverX(z) + sd * (3.2 + R() * 4.5), s = 0.1 + Math.pow(R(), 2) * 0.42; if (Math.hypot(x - PIT.x, z - PIT.z) > 2.6 && z < 7.6) put(x, riverLand(x, z) + s * 0.25, z, s); }
  const tor = (x, z, sc, n) => { let y = riverLand(x, z) - 0.2 * sc; for (let i = 0; i < n; i++) { const s = sc * [1.25, 0.95, 1.08, 0.6][i]; put(x + (R() - 0.5) * 0.35 * sc, y + s * 0.62, z + (R() - 0.5) * 0.3 * sc, s, 0.74); y += s * 1.18; } };
  tor(10.2, -9.0, 0.95, 4); tor(12.6, -10, 1.15, 3); tor(8.4, -8.2, 0.65, 2); tor(6.0, -15.4, 0.95, 3); tor(17.4, -13.6, 1.2, 3);
  big.forEach((l, i) => g.add(inst(blobGeo(low ? 4 : 9, 0.34, i * 3 + 2, 0.5, 0.42), M.rock, l)));
  rocks.forEach((l, i) => g.add(inst(blobGeo(low ? 2 : 3, 0.34, i * 3 + 2, 0.5, 0.42), M.rock, l)));

  // scrub on the rocks, a mango orchard on the right bank, toddy palms on the left
  const leafDry = col('#d9bf86'), leafWet = col('#f2fff0'), lm = std('#ffffff', 0.88, 0, { vertexColors: true }), mm = std('#ffffff', 0.85, 0, { vertexColors: true });
  const scrub = [], crowns = [], trunks = [], fruit = [], tuft = [];
  for (let i = 0; i < (low ? 500 : 1300); i++) {
    const x = -24 + R() * 50, z = 3 - R() * 24, k = rockH(x, z), b = bankH(x, z); if (b < 0.95 || (k < 0.1 && R() < 0.6)) continue;
    const s = 0.1 + R() * 0.2; scrub.push({ p: [x, riverLand(x, z) + s * 0.4, z], s: [s * 1.2, s * 0.8, s * 1.2], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#77914a' : '#5d8045', 0.12, R).lerp(col('#c9bfc6'), smooth(-12, -30, z) * 0.5) });
  }
  for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) {
    const x = riverX(-1 - r * 1.75) + 6.1 + q * 1.8 + (R() - 0.5) * 0.3, z = -0.6 - r * 1.75 + (R() - 0.5) * 0.3; if (rockH(x, z) > 0.4) continue;
    const y = riverLand(x, z), s = 0.85 + R() * 0.3;
    trunks.push({ p: [x, y + 0.3, z], s: [1, 0.7, 1] });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.42 * s : 0; crowns.push({ p: [x + Math.cos(a) * d, y + 0.85 * s + (i ? 0 : 0.2) + R() * 0.12, z + Math.sin(a) * d], s: [0.4 * s, 0.33 * s, 0.4 * s], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f7a3c' : '#2f6636', 0.08, R) }); }
    if (r < 3) for (let i = 0; i < 12; i++) { const a = R() * 6.28, e = R() * 0.7 - 0.25; fruit.push({ p: [x + Math.cos(a) * 0.76 * s, y + 0.8 * s + e * 0.4, z + Math.sin(a) * 0.76 * s], s: [0.05, 0.075, 0.05], c: R() < 0.6 ? '#ffbf2b' : '#b9c23e' }); }
  }
  for (let i = 0; i < (low ? 200 : 620); i++) { const z = 9.5 - R() * 12, sd = R() < 0.5 ? -1 : 1, x = riverX(z) + sd * (4.6 + R() * 7); if (bankH(x, z) < 0.7) continue; const s = 0.1 + R() * 0.13; tuft.push({ p: [x, riverLand(x, z) + s * 0.55, z], s: [s * 0.55, s * 1.5, s * 0.55], r: [(R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5], c: tint('#9aa652', 0.14, R) }); }
  g.add(inst(blobGeo(1, 0.45, 5, 0.6), lm, scrub, false), inst(blobGeo(low ? 1 : 3, 0.42, 9), mm, crowns), inst(new CylinderGeometry(0.06, 0.09, 1, 7), M.bark, trunks), inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.5), fruit, false), inst(new ConeGeometry(1, 1, 5), std('#ffffff', 0.9), tuft, false));
  const pl = palms(M, [[4.7, -7.4, 2.7], [5.5, -8.2, 3.3], [6.4, -7.2, 2.4], [7.4, -8.4, 2.9]], R); g.add(pl);

  // the hollow: clear water with the sky in it
  const deep = tex(256, 256, (c) => { const q = c.createRadialGradient(128, 128, 10, 128, 128, 128); q.addColorStop(0, '#2f8478'); q.addColorStop(0.6, '#57aa9a'); q.addColorStop(0.92, '#a9c9ac'); q.addColorStop(1, '#cdbf9c'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); });
  const sky = std('#ffffff', 0.06, 0, { map: deep, transparent: true, opacity: 0.88, envMapIntensity: 0.7, normalMap: M.wave, normalScale: new Vector2(0.12, 0.12) });
  const pool = new Mesh(new CircleGeometry(1.3, 56), sky); pool.rotation.x = -Math.PI / 2; pool.position.set(PIT.x, -0.2, PIT.z); g.add(pool);
  const pot = brassPot(M); pot.position.set(PIT.x - 1.75, riverLand(PIT.x - 1.75, PIT.z + 0.25) - 0.02, PIT.z + 0.25); pot.rotation.z = 0.05; shade(pot); g.add(pot);
  const ladle = new Group(); const shell = new Mesh(new SphereGeometry(0.13, 20, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), std('#6b4630', 0.6, 0, { side: DoubleSide })); ladle.add(shell, beam(V(0.1, 0, 0), V(0.62, 0.2, 0.05), 0.014, M.wood));
  ladle.position.set(PIT.x - 0.95, 0.17, PIT.z + 1.12); ladle.rotation.set(0.1, 0.5, 0.1); shade(ladle); g.add(ladle);
  [[-1.5, -1.2, 0.4, 1], [-2.2, -2.2, 2.7, 0.92], [3.6, -2.6, -2.6, 1.0]].forEach(([x, z, r, s]) => { const e = egret(M); e.position.set(x, riverLand(x, z), z); e.rotation.y = r; e.scale.setScalar(s); shade(e); g.add(e); });

  // the river itself, waiting under the sand
  const flow = M.wave.clone(); flow.repeat.set(16, 22); flow.needsUpdate = true;
  const wm = std('#4f9a8d', 0.12, 0, { transparent: true, opacity: 0.86, normalMap: flow, normalScale: new Vector2(0.35, 0.35) });
  const river = new Mesh(new PlaneGeometry(56, 56), wm); river.rotation.x = -Math.PI / 2; river.position.set(0, -0.4, -16); g.add(river);

  // rain, rings and clouds
  const NR = low ? 380 : 1100, rp = new Float32Array(NR * 6), seed = [];
  for (let i = 0; i < NR; i++) seed.push([-9 + R() * 19, R() * 9, -6 + R() * 16, 8 + R() * 4]);
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(rp, 3));
  const rm = new LineBasicMaterial({ color: '#e6eef6', transparent: true, opacity: 0, fog: false }), rain = new LineSegments(rg, rm); rain.frustumCulled = false; g.add(rain);
  const ringM = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), rings = [];
  for (let i = 0; i < 26; i++) { const r = new Mesh(new TorusGeometry(1, 0.045, 3, 24), ringM); r.rotation.x = Math.PI / 2; r.userData = { o: R(), v: 0.8 + R() * 0.6, i }; rings.push(r); g.add(r); }
  const ct = [cloudTex(3), cloudTex(9)], cmat = ct.map((map) => new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0, fog: false, color: '#5b6078' })), clouds = [];
  for (let i = 0; i < 15; i++) { const s = new Sprite(cmat[i % 2]); s.userData = { x: -21 + i * 3.1, y: 9.6 + R() * 5.5, z: -20 - R() * 10, w: 11 + R() * 7 }; s.scale.set(s.userData.w, s.userData.w * 0.42, 1); clouds.push(s); g.add(s); }
  const fair = new SpriteMaterial({ map: ct[0], transparent: true, depthWrite: false, opacity: 0.85, fog: false }), fairs = [];
  for (let i = 0; i < 4; i++) { const s = new Sprite(fair); s.userData = { x: -16 + i * 11, y: 14 + (i % 2) * 2.6, z: -36, w: 8 + i * 1.5 }; s.scale.set(s.userData.w, s.userData.w * 0.36, 1); fairs.push(s); g.add(s); }

  const hz = [col('#f4ddd0'), col('#8d8fa6'), col('#cfe6e4')], sunC = [col('#fff0d8'), col('#c9d0ea'), col('#fff6e6')], fogC = new Color();
  let wet = -1, storm = 0, first = true, wasRaining = false;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.1, rot: 0, sun: [-7, 9, 6], cast: 13, fog: ['#f4ddd0', 13, 50], envI: 0.6,
    fit(camera, aspect) {
      const w = smooth(0.55, 1.6, aspect);
      camera.fov = lerp(50, 36, w);
      camera.position.set(lerp(1.7, 0.2, w), lerp(4.2, 3.9, w), lerp(11.6, 10.6, w));
      camera.lookAt(lerp(1.5, 0.1, w), lerp(2.7, 1.75, w), 0);
    },
    update(t, dt, v, reduce) {
      const want = el.dataset.rain === '1' ? 1 : 0;
      if (first || reduce) { wet = want; storm = 0; first = false; }
      else {
        const raining = want && wet < 0.985; if (wasRaining && !raining && want) document.dispatchEvent(new Event('raindone')); wasRaining = raining;
        storm = ease(storm, raining ? 1 : 0, dt, raining ? 1.6 : 0.9);
        if (want) wet = Math.min(1, wet + dt / 8.5 * smooth(0.25, 0.8, storm)); else wet = Math.max(0, wet - dt / 5);
      }
      const w = smooth(0, 1, wet);
      uWet.value = smooth(0, 0.6, wet);
      river.position.y = lerp(-0.4, 0.3, smooth(0.22, 1, wet));
      pool.position.y = lerp(-0.2, 0.02, smooth(0, 0.4, wet)); pool.visible = wet < 0.62;
      lm.color.lerpColors(leafDry, leafWet, w); mm.color.lerpColors(col('#f0e2c0'), leafWet, w); pl.userData.fans.material.color.copy(mm.color);
      M.rock.color.setScalar(lerp(1, 0.86, w));
      if (!reduce) { flow.offset.y = t * 0.09; flow.offset.x = Math.sin(t * 0.2) * 0.02; M.wave.offset.set(t * 0.012, t * 0.016); }
      const A = (list, k) => { fogC.lerpColors(list[0], list[2], w).lerp(list[1], k); return fogC; };
      v.scene.fog.color.copy(A(hz, storm)); v.key.color.copy(A(sunC, storm)); v.key.intensity = lerp(lerp(3.0, 2.5, w), 0.7, storm); v.hemi.intensity = lerp(0.8, 1.05, storm); v.scene.environmentIntensity = lerp(0.6, 0.5, storm);
      rm.opacity = storm * 0.5; rain.visible = storm > 0.02;
      if (rain.visible) for (let i = 0; i < NR; i++) { const s = seed[i], y = ((s[1] - t * s[3]) % 9 + 9) % 9, o = i * 6; rp[o] = s[0] + y * 0.09; rp[o + 1] = y; rp[o + 2] = s[2]; rp[o + 3] = s[0] + y * 0.09 + 0.03; rp[o + 4] = y + 0.34; rp[o + 5] = s[2]; }
      rg.attributes.position.needsUpdate = rain.visible;
      const surf = pool.visible ? pool.position.y : river.position.y;
      rings.forEach((r) => {
        const d = r.userData, k = (t * d.v + d.o) % 1, n = Math.floor(t * d.v + d.o), inPool = wet < 0.45;
        const a = hash2(d.i, n) * 6.28, q = Math.sqrt(hash2(n, d.i));
        r.visible = storm > 0.1 && !reduce; r.position.set(inPool ? PIT.x + Math.cos(a) * q * 0.9 : riverX(5) + (hash2(d.i, n) - 0.5) * 7, surf + 0.012, inPool ? PIT.z + Math.sin(a) * q * 0.8 : 9.5 - q * 9);
        r.scale.setScalar(tiny(k * (inPool ? 0.2 : 0.3))); 
      });
      cmat.forEach((m) => { m.opacity = clamp(storm * 1.25, 0, 0.96); });
      clouds.forEach((s, i) => { const d = s.userData; s.position.set(d.x + (1 - smooth(0, 1, storm)) * 14 + Math.sin(t * 0.07 + i) * 0.8, d.y, d.z); });
      fair.opacity = 0.85 * (1 - storm); fairs.forEach((s) => { const d = s.userData; s.position.set((((d.x + t * 0.12) + 30) % 60) - 30, d.y, d.z); });
      return !reduce;
    },
  };
}
