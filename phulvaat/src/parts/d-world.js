/* ---------- the walk: one long field below the hills, a day from dawn to lamplight ---------- */
const GAP = 44, N = 8;
// sky, sun colour, sun strength, sun direction, sky light, how strongly the far field shows
const DAY = P.sky.map((s, i) => ({ sky: col(s), sun: col(['#ffd9c2', '#fff3da', '#fff8e8', '#fffaf0', '#ffe3b0', '#ffcf9a', '#ffb98a', '#7f86d8'][i]), k: [2.7, 2.9, 3.1, 3.2, 2.9, 2.9, 2.6, 0.35][i], dir: V(...[[-5, 4.2, 5], [-4, 6, 5], [-3, 8, 5], [3, 8, 5], [4.5, 6.5, 5], [5, 5.2, 5], [6, 3.6, 5], [-4, 6, 3]][i]).normalize(), hemi: [0.95, 0.95, 1, 1, 0.95, 0.9, 0.9, 0.4][i], env: [0.55, 0.55, 0.55, 0.55, 0.52, 0.5, 0.48, 0.24][i] }));

function rowsTexture() { // the far rows, seen edge on: dark leaves with white dots
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), R = rng(4); x.fillStyle = '#2f6b35'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 520; i++) { x.fillStyle = ['#255a2d', '#3d8240', '#5aa04a', '#1f4c28'][i % 4]; const a = R() * 512, b = R() * 256, r = 8 + R() * 7, d = R() * 6.3; x.beginPath(); for (let k = 0; k < 10; k++) { const q = d + k * 0.628, l = k % 2 ? r * 0.45 : r; x.lineTo(a + Math.cos(q) * l, b + Math.sin(q) * l); } x.fill(); } for (let i = 0; i < 150; i++) { x.fillStyle = '#fffdf5'; x.beginPath(); x.arc(R() * 512, R() * 250, 3 + R() * 4, 0, 7); x.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
function soilTexture() { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), R = rng(9); x.fillStyle = '#6b6b6b'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const k = 70 + R() * 120 | 0; x.fillStyle = `rgba(${k},${k},${k},.5)`; const r = 1 + R() * R() * 9; x.beginPath(); x.ellipse(R() * 512, R() * 512, r, r * 0.7, R() * 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(28,28,28,.55)'; for (let i = 0; i < 46; i++) { let a = R() * 512, b = R() * 512, d = R() * 6.3; x.lineWidth = 0.8 + R() * 1.6; x.beginPath(); x.moveTo(a, b); for (let s = 0; s < 9; s++) { d += (R() - 0.5) * 1.5; a += Math.cos(d) * 14; b += Math.sin(d) * 14; x.lineTo(a, b); } x.stroke(); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t; }

function world(scene) {
  const T = soilTexture(); T.repeat.set(70, 26); const ground = new Mesh(new PlaneGeometry(420, 156), std('#8a5f50', 1, 0, { map: T, bumpMap: T, bumpScale: 1.6 })); ground.rotation.x = -PI / 2; ground.position.set(150, 0, -40); ground.receiveShadow = true; scene.add(ground);
  // two ranges of flat-topped hills
  const hills = [[-74, 15, 0.016, 0.62, 3], [-96, 25, 0.011, 0.8, 8]].map(([z, h, f, k, s]) => { const p = [], ix = []; for (let i = 0; i <= 220; i++) { const x = (i / 220 - 0.5) * 420, n = noise(x * f + s, 1.5, 2), m = noise(x * f * 4 + s, 4, 1), y = h * (0.28 + smooth(0.28, 0.62, n) * 0.72 + m * 0.16); p.push(x, -4, 0, x, y, 0); if (i < 220) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); const m = new Mesh(g, new MeshBasicMaterial({ fog: false, toneMapped: false })); m.position.z = z; scene.add(m); return { m, k }; });
  const disc = new Mesh(new CircleGeometry(9, 64), new MeshBasicMaterial({ fog: false, toneMapped: false })); disc.position.z = -110; scene.add(disc);
  // the near rows are plants, the far ones long hedges; both are tiles that follow the camera
  const far = new Group(), R = rng(21), rt = rowsTexture(); scene.add(far); const hedge = new CylinderGeometry(0.66, 0.72, 48, 7, 36, true); hedge.rotateX(PI / 2); { const p = hedge.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.74 + 0.62 * noise(p.getX(i) * 1.6 + 5, p.getY(i) * 1.6, p.getZ(i) * 1.25); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i)); } hedge.computeVertexNormals(); } const uv = hedge.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 7, uv.getX(i) * 1);
  const nx = Math.floor(GAP / 2.2), H = new InstancedMesh(hedge, std('#fff', 1, 0, { map: rt }), nx * 5); let q = 0; for (let t = -2; t <= 2; t++) for (let i = 0; i < nx; i++) { tmp.position.set((t + i / nx) * GAP, 0.55, -45.5); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 0.95, 1); tmp.updateMatrix(); H.setMatrixAt(q++, tmp.matrix); } H.frustumCulled = false; far.add(H);
  // a cotton bush for the near rows: a dome of leaves with open bolls between them
  const bits = [], R2 = rng(5), nl = Q(16, 22, 24), core = paint(at(new IcosahedronGeometry(0.72, 1), 0, -0.1, 0, 0, 0, 0, [1, 1.05, 1]), '#1f4a26', (x, y) => 0.55 + 0.4 * y); bits.push(core);
  for (let i = 0; i < nl; i++) { const y = 1 - (i + 0.5) / nl * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4; const g = LEAFFAR.clone(), k = 0.72 + 0.5 * (y + 0.7) / 1.7; const c = g.attributes.color; for (let q = 0; q < c.count; q++) c.setXYZ(q, c.getX(q) * k, c.getY(q) * k, c.getZ(q) * k); bits.push(at(g, Math.cos(a) * r * 0.62, y * 0.86, Math.sin(a) * r * 0.62, 0, -a, -0.75 + y * 0.6, 0.5 + R2() * 0.16)); }
  for (let i = 0; i < Q(6, 9, 9); i++) { const a = R2() * 6.3, y = R2() * 1.35 - 0.4, r = Math.sqrt(Math.max(0.1, 1 - y * y)) * 1.02; for (let k = 0; k < (low ? 1 : 2); k++) bits.push(paint(at(new IcosahedronGeometry(low ? 0.15 : 0.12, 0), Math.cos(a) * r + (k - 1) * 0.08, y + (k % 2) * 0.08, Math.sin(a) * r + (k % 2) * 0.07), '#fffaf0')); }
  const tuft = join(bits), rows = Q(5, 6, 7), bm = std('#fff', 0.95, 0, { vertexColors: true, side: DoubleSide });
  // tile by tile, so that tiles off the screen are skipped
  for (let t = -2; t <= 3; t++) { const r = rng(77 + (t & 1)), half = Math.floor(nx / 2), B1 = new InstancedMesh(tuft, bm, half * rows); let n = 0; for (let i = 0; i < half; i++) for (let j = 0; j < rows; j++) { tmp.position.set((t / 2 + i / nx) * GAP + (r() - 0.5) * 0.25, 0.66 + r() * 0.1, -9.2 - j * 1.35 - r() * 0.3); tmp.rotation.set(0, r() * 6.3, 0); tmp.scale.set(0.74 + r() * 0.12, 0.74 + r() * 0.2, 0.74); tmp.updateMatrix(); B1.setMatrixAt(n++, tmp.matrix); } B1.computeBoundingSphere(); B1.receiveShadow = true; far.add(B1); }
  const c = new Color(), white = col('#fff');
  return { far, tick(x, sky, p, cam, yaw) {
    far.position.x = Math.round(x / GAP) * GAP; for (const h of hills) { h.m.position.x = x * (h.k > 0.8 ? 0.93 : 0.86); h.m.material.color.copy(sky).multiplyScalar(h.k); }
    // the sun: up in the morning, over your head at noon, down behind the hills by evening
    const a = p / 6, h = Math.sin(clamp(a, 0, 1.1) * PI); { const w = yaw - 0.17; disc.position.set(cam.x - Math.sin(w) * 165, 17 + h * 90, cam.z - Math.cos(w) * 165); disc.lookAt(cam.x, disc.position.y, cam.z); } disc.material.color.copy(c.copy(sky).lerp(white, 0.5).lerp(col('#ffcf6a'), 0.45)); disc.visible = p < 0.9;
    far.visible = true;
  } };
}
