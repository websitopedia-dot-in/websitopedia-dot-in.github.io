/* ---------- the plant: leaves, bur, bud, flower, boll ---------- */
const C = { leaf: '#3f8f3f', leaf2: '#7dbb4a', stem: '#6d3b2c', bur: '#7b4a2b', cream: col('#fff0b8'), pink: col('#ff6da3'), soil: '#33241f' };
// a cotton leaf: five lobes on a fan, veins paler than the blade
function leafGeo(sec = 34, rings = 4) {
  const p = [], c = [], ix = [], A = col(C.leaf), B2 = col(C.leaf2), lobes = [[0, 1], [0.86, 0.86], [-0.86, 0.86], [1.75, 0.58], [-1.75, 0.58]];
  for (let i = 0; i <= sec; i++) for (let j = 0; j <= rings; j++) {
    const a = (i / sec - 0.5) * 5.3; let r = 0.42, w = 0; for (const [m, l] of lobes) { const d = (a - m) / 0.34; r = Math.max(r, l * Math.exp(-d * d * 0.75)); w = Math.max(w, Math.exp(-d * d * 14)); }
    const t = j / rings, R = r * t, x = Math.cos(a) * R, z = Math.sin(a) * R; p.push(x + 0.02, -0.26 * R * R + 0.05 * Math.sin(a * 3.6) * t - w * 0.03 * t + 0.03, z); const k = A.clone().lerp(B2, w * 0.75 + 0.12 * t), b = 0.82 + 0.3 * noise(x * 5, z * 5, 2); c.push(k.r * b, k.g * b, k.b * b);
    if (i < sec && j < rings) { const q = i * (rings + 1) + j; ix.push(q, q + rings + 1, q + 1, q + 1, q + rings + 1, q + rings + 2); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const tube = (pts, r, seg = 16, rad = 7) => new TubeGeometry(new CatmullRomCurve3(pts.map((q) => V(...q))), seg, r, rad);
// a curved blade given by profile(t) -> [r, y], width(t); used for bur points, bracts and husks
function blade(prof, width, cup, c0, c1, S = 12, U = 6, fringe = 0) {
  const p = [], c = [], ix = [], a = col(c0), b = col(c1); for (let s = 0; s <= S; s++) for (let u = 0; u <= U; u++) { const t = s / S, k = u / U * 2 - 1, [r, y] = prof(t), w = width(t) * (1 + (fringe ? fringe * Math.abs(Math.sin(t * 24)) * Math.abs(k) : 0)); p.push(r - cup * k * k * w, y + cup * 0.5 * k * k * w, k * w); const m = a.clone().lerp(b, t).multiplyScalar(0.86 + 0.24 * (1 - Math.abs(k))); c.push(m.r, m.g, m.b); if (s < S && u < U) { const q = s * (U + 1) + u; ix.push(q, q + 1, q + U + 1, q + 1, q + U + 2, q + U + 1); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const ring = (g, n, off = 0) => join(Array.from({ length: n }, (_, k) => at(g.clone(), 0, 0, 0, 0, k / n * PI * 2 + off, 0)));
const burGeo = (n = 5) => ring(blade((t) => [0.08 + 1.16 * Math.sin(t * 1.5), -0.98 + 0.66 * Math.sin(t * 2.2) - 0.16 * t * t * t], (t) => 0.5 * Math.sin(PI * (0.12 + 0.88 * t)) + 0.004, 0.42, C.bur, '#a8713f', 14, 8), n, -0.3);
const bractGeo = (c0, c1) => ring(blade((t) => [0.16 + 0.46 * Math.sin(t * 1.9), -0.5 + 1.0 * t], (t) => 0.46 * Math.sin(PI * (0.2 + 0.8 * t)) + 0.004, 0.35, c0, c1, 24, 8, 0.35), 3);
// the young bud, shut inside its three green leaves
const budGeo = () => ring(blade((t) => [0.1 + 0.44 * Math.sin(PI * Math.min(1, t * 0.9 + 0.08)), -0.5 + 1.32 * t], (t) => 0.52 * Math.sin(PI * (0.2 + 0.8 * t)) + 0.004, 0.42, '#4f8a35', '#9cc65a', 24, 8, 0.3), 3);
function greenBoll() { const g = new SphereGeometry(1, 44, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), up = (y + 1) / 2, s = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 2.5)), 14) * Math.sin(PI * up), r = 0.62 * s * (1 - 0.34 * smooth(0.45, 1, up)); p.setXYZ(i, x * r, y * 0.78 + 0.2 * Math.pow(up, 6) + 0.12, z * r); } g.computeVertexNormals(); return paint(g, '#7fb243', (x, y, z) => 0.72 + 0.34 * noise(x * 9, y * 9, z * 9) + 0.12 * y); }
// five petals that can stand open or twist shut
function flower() {
  const S = 12, U = 12, open = [], shut = [], ix = [], shade = []; for (let k = 0; k < 5; k++) { const b = open.length / 3, a0 = k / 5 * PI * 2; for (let s = 0; s <= S; s++) for (let u = 0; u <= U; u++) {
    const t = s / S, q = u / U * 2 - 1, edge = 1 - 0.13 * q * q * t, w = 1.32 * Math.sin(PI * (0.05 + 0.6 * t)) , r = 0.1 + 1.04 * Math.pow(t, 1.05) * edge, a = a0 + q * w * 0.92 / (0.55 + t * 0.62) * 0.8, y = 0.86 * Math.pow(t, 0.7) - 0.3 * t * t + 0.045 * Math.sin(q * 9 + k * 2) * t * t + 0.17 * q * t; open.push(Math.cos(a) * r, y, Math.sin(a) * r);
    const r2 = (0.1 + 0.27 * Math.sin(PI * Math.min(1, t * 0.86 + 0.06))) * (1 + 0.16 * q * t), a2 = a0 + q * 0.95 + t * 2.1; shut.push(Math.cos(a2) * r2, 1.2 * t, Math.sin(a2) * r2); shade.push([0.86 + 0.2 * t - 0.09 * Math.pow(Math.abs(Math.sin(q * 11)), 3) * (1 - 0.6 * t), smooth(0.34, 0.16, t)]);
    if (s < S && u < U) { const i = b + s * (U + 1) + u; ix.push(i, i + U + 1, i + 1, i + 1, i + U + 1, i + U + 2); } } }
  const g = new BufferGeometry(), pos = new Float32Array(open), c = new Float32Array(open.length); shade.forEach(([k, d], i) => { c[i * 3] = k * lerp(1, 0.62, d); c[i * 3 + 1] = k * lerp(1, 0.1, d); c[i * 3 + 2] = k * lerp(1, 0.28, d); }); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(c, 3)); g.setIndex(ix); let was = -1;
  const mat = std('#fff', 0.72, 0, { vertexColors: true, side: DoubleSide }), grp = new Group(), petals = mesh(g, mat, grp);
  const bits = [at(new CylinderGeometry(0.045, 0.075, 0.7, 8), 0, 0.42, 0)]; paint(bits[0], '#fff3c4'); const R = rng(8); for (let i = 0; i < 90; i++) { const y = 0.3 + R() * 0.46, a = R() * 6.28, r = 0.1 + R() * 0.07; bits.push(paint(at(new OctahedronGeometry(0.026, 0), Math.cos(a) * r, y, Math.sin(a) * r), '#ffcf3a')); } mesh(join(bits), std('#fff', 0.7, 0, { vertexColors: true }), grp);
  return { g: grp, set(o, pink) { if (Math.abs(o - was) > 1e-4) { was = o; for (let i = 0; i < pos.length; i++) pos[i] = lerp(shut[i], open[i], o); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); } mat.color.copy(C.cream).lerp(C.pink, pink); } };
}
// whole plants for the middle distance: one merged mesh, and where its open bolls hang
const LEAFFAR = (() => { const p = [0, 0, 0], ix = [], c = [0.3, 0.62, 0.22]; const R = [0.5, 0.62, 0.4, 0.86, 0.48, 1, 0.48, 0.86, 0.4, 0.62, 0.5]; R.forEach((r, i) => { const a = (i - 5) * 0.5; p.push(Math.cos(a) * r, -0.22 * r, Math.sin(a) * r); const k = i % 2 ? 1.15 : 0.72; c.push(0.2 * k, 0.5 * k, 0.17 * k); if (i) ix.push(0, i + 1, i); }); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
const LEAF = leafGeo(), LEAFLO = leafGeo(15, 2);
function plant(seed, h = 1.5, nl = 26, nb = 10, leaf = LEAFLO) {
  const R = rng(seed), g = [paint(tube([[0, 0, 0], [0.02, h * 0.5, 0.02], [0, h, 0]], 0.022, 6, 5), C.stem)], bolls = [], burs = burGeo(4);
  for (let i = 0; i < nl; i++) { const t = 0.18 + 0.82 * i / nl, a = i * 2.4 + R() * 0.6, L = h * 0.42 * (1.15 - t * 0.72) * (0.55 + R() * 0.55), x = Math.cos(a) * L, z = Math.sin(a) * L, y = h * t + L * 0.18; if (i % 2 === 0) g.push(paint(tube([[0, h * t * 0.94, 0], [x * 0.5, y - 0.02, z * 0.5], [x, y, z]], 0.009, 4, 4), C.stem)); g.push(at(leaf.clone(), x, y, z, 0, -a, -0.15 - R() * 0.5, h * (0.15 + R() * 0.075) * (1.1 - t * 0.35))); }
  for (let i = 0; i < nb; i++) { const t = 0.25 + 0.7 * i / nb, a = i * 2.4 + 1.1 + R(), L = h * (0.4 - t * 0.17), s = h * (0.066 + R() * 0.02), x = Math.cos(a) * L, z = Math.sin(a) * L, y = h * t + 0.04; bolls.push([x, y, z, s, R() * 6]); g.push(paint(tube([[0, h * t * 0.9, 0], [x * 0.6, y - 0.09, z * 0.6], [x, y - s * 0.5, z]], 0.008, 4, 4), C.stem)); if (leaf === LEAF) g.push(at(burs.clone(), x, y, z, 0, 0, 0, s)); }
  return { geo: join(g), bolls };
}
const leafMat = () => std('#fff', 0.78, 0, { vertexColors: true, side: DoubleSide });
// plants [x, z, turn, size] as instances, cotton included
function stand(list, parent, { kinds = 2, h = 1.5, nl = 26, nb = 10, S = 4, detail = 3, leaf, mat } = {}) {
  const cm = mat || cottonMat({ len: 0.2, freq: 14, deep: 0.84, tint: true }), base = locks(detail, 4), out = []; for (let k = 0; k < kinds; k++) { const { geo, bolls } = plant(11 + k * 7, h, nl, nb, leaf), mine = list.filter((_, i) => i % kinds === k), m = new InstancedMesh(geo, leafMat(), mine.length), f = fluffs(base, S, cm, mine.length * bolls.length, parent); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); const M = new Matrix4(); mine.forEach(([x, z, a, s = 1], i) => { tmp.position.set(x, 0, z); tmp.rotation.set(0, a, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); M.copy(tmp.matrix); bolls.forEach(([bx, by, bz, bs, ba], j) => { tmp.position.set(bx, by, bz); tmp.rotation.set(0, ba, 0); tmp.scale.setScalar(bs); tmp.updateMatrix(); f.setMatrixAt(i * bolls.length + j, tmp.matrix.premultiply(M)); }); }); out.push(m, f); } return out;
}
