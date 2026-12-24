
/* ---------- things that come out of the oven (merged, vertex-coloured shapes) ---------- */

// A surface from a function (u, v) => [x, y, z] with an optional colour (u, v) => Color.
function grid(nu, nv, f, c) {
  const p = [], cs = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    p.push(...f(i / nu, j / nv));
    if (c) { const k = c(i / nu, j / nv); cs.push(k.r, k.g, k.b); }
    if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  if (c) g.setAttribute('color', new BufferAttribute(new Float32Array(cs), 3));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}
// Colour a shape by position; f gets (x, y, z) and gives a Color, or pass one colour.
function paint(g, f) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), one = typeof f === 'function' ? null : col(f);
  for (let i = 0; i < p.count; i++) { const k = one || f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); g.applyMatrix4(tmp.matrix);
  tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); return g;
};
function join(list) {
  return mergeGeometries(list.map((g) => { const o = g.index ? g.toNonIndexed() : g.clone(); o.deleteAttribute('uv'); if (!o.attributes.color) paint(o, '#ffffff'); return o; }));
}
const mix = (a, b, t) => col(a).lerp(col(b), clamp(t, 0, 1));

const PALE = '#f3d79a', GOLD = '#dd9a3c', DEEP = '#a85a1d', CREAM = '#fff8ea', CHOC = '#3a2016';

// One leaf of puff pastry: wavy edge, slightly domed, browner towards the top.
function leafGeo(w, d, th, k, seed, raw = 0, sg = 14) {
  const g = new BoxGeometry(w, th, d, sg, 1, sg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (w / 2), ez = Math.abs(z) / (d / 2), e = Math.max(ex, ez);
    const n = noise2(x * 5 + seed * 3.1, z * 5 + seed * 1.7) - 0.5, corner = Math.pow(Math.min(ex, ez), 6) * 0.1;
    const out = 1 + (n * 0.09 * (1 - raw) + k * (1 - k) * 0.12) * smooth(0.75, 1, e) - corner;
    p.setXYZ(i, x * out, y + (1 - ex * ex * 0.8) * (1 - ez * ez * 0.8) * k * w * 0.2 * (1 - raw) + n * 0.05 * w * (1 - raw), z * out);
  }
  g.computeVertexNormals();
  return paint(g, (x, y, z) => {
    const e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)), n = noise2(x * 9 + seed, z * 9 - seed);
    if (raw) return mix('#f6e7c2', '#fff3d6', n);
    return e > 0.93 ? mix(PALE, GOLD, k * 0.75 + n * 0.3) : mix(GOLD, DEEP, k * 0.55 * smooth(0.15, 0.9, n) + (k > 0.95 ? 0.12 : 0));
  });
}
function puffGeo(w = 1, d = 0.8, h = 0.5, n = 9, seed = 1, sg = 9) {
  const list = [];
  for (let i = 0; i < n; i++) { const k = i / (n - 1), s = 1 - 0.05 * Math.abs(k - 0.45) - 0.03 * hash2(i, seed); list.push(at(leafGeo(w * s, d * s, h / n * 0.86, k, seed + i, 0, sg), (hash2(i, 3) - 0.5) * 0.03 * w, h * (0.04 + 0.86 * k), 0, 0, (hash2(i, 5) - 0.5) * 0.05, 0)); }
  return join(list);
}
// piped cream star
function rosetteGeo(r = 0.12, h = 0.14, color = CREAM, arms = 7, seg = 5, nu = 9) {
  const c = col(color), dk = c.clone().multiplyScalar(0.86);
  return grid(nu, arms * seg, (u, v) => { const a = v * Math.PI * 2, R = r * Math.pow(1 - u, 0.62) * (1 + 0.2 * Math.cos(arms * (a + u * 1.9))); return [Math.sin(a) * R, u * h, Math.cos(a) * R]; }, (u, v) => { const k = 0.5 + 0.5 * Math.cos(arms * (v * Math.PI * 2 + u * 1.9)); return dk.clone().lerp(c, k); });
}
const cherryGeo = (r = 0.07, s = 14) => join([paint(new SphereGeometry(r, s, s - 4), (x, y) => mix('#8f0f16', '#e0212b', y / r * 0.5 + 0.6)), paint(at(new CylinderGeometry(r * 0.07, r * 0.09, r * 1.9, 5), r * 0.25, r * 1.6, 0, 0, 0, -0.3), '#5d6b25')]);
const shaveGeo = (seed = 1, n = 16, R = 0.3, y = 0) => join(Array.from({ length: n }, (_, i) => { const a = hash2(i, seed) * 6.28, q = Math.sqrt(hash2(i, seed + 1)) * R; return paint(at(new BoxGeometry(0.1 + hash2(i, 7) * 0.08, 0.008, 0.024), Math.cos(a) * q, y + 0.015 + hash2(i, 4) * 0.035, Math.sin(a) * q, hash2(i, 5) - 0.5, hash2(i, 6) * 6, hash2(i, 8) - 0.5), i % 3 ? '#3a2016' : '#5b3420'); }));

function creamRollGeo(nu = 70, nv = 22) {
  const turns = 7, body = grid(nu, nv, (u, v) => {
    const a = v * Math.PI * 2, q = (u * turns - v + turns) % 1, r = (0.15 + 0.085 * u) * (0.9 + 0.16 * Math.sqrt(1 - Math.pow(2 * q - 1, 2) * 0.96));
    return [(u - 0.5) * 0.92, Math.cos(a) * r, Math.sin(a) * r];
  }, (u, v) => { const q = (u * turns - v + turns) % 1; return mix(DEEP, '#e7a94c', Math.sin(q * Math.PI) * 0.9 + (0.5 - 0.5 * Math.cos(v * 6.28)) * 0.1); });
  return at(join([body, at(rosetteGeo(0.2, 0.14), 0.42, 0, 0, 0, 0, -Math.PI / 2), at(rosetteGeo(0.13, 0.09), -0.42, 0, 0, 0, 0, Math.PI / 2)]), 0, 0.23, 0);
}
const bunGeo = (r = 0.25) => paint(at(new SphereGeometry(r, 20, 14), 0, r * 0.62, 0, 0, 0, 0, [1.06, 0.78, 1.06]), (x, y) => mix('#f5dfae', '#b4661f', smooth(r * 0.45, r * 1.2, y)));
const pavGeo = (nx = 3, nz = 2) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push(at(bunGeo(0.27), (i - (nx - 1) / 2) * 0.46, 0, (j - (nz - 1) / 2) * 0.46)); return join(l); };
function loafGeo(L = 1.05) {
  const g = grid(24, 28, (u, v) => {
    const a = v * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), end = 1 - Math.pow(Math.abs(2 * u - 1), 9) * 0.25;
    const hump = 0.06 * Math.abs(Math.sin(u * Math.PI * 3)); let x = Math.sign(sx) * Math.pow(Math.abs(sx), 0.45) * 0.23, y = Math.sign(cy) * Math.pow(Math.abs(cy), 0.5) * 0.22 + 0.24;
    if (y > 0.3) { x *= 1.1; y += hump * (y - 0.3) * 6; }
    return [(u - 0.5) * L, (y - 0.24) * end + 0.24, x * end];
  });
  const caps = [-1, 1].map((s) => at(grid(1, 28, (u, v) => { const a = v * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), k = u * 0.75; return [0, Math.sign(cy) * Math.pow(Math.abs(cy), 0.5) * 0.22 * k, Math.sign(sx) * Math.pow(Math.abs(sx), 0.45) * 0.23 * k * -s]; }), s * L * 0.5, 0.24, 0));
  return paint(join([g, ...caps]), (x, y, z) => mix('#e8b968', '#a5581b', smooth(0.24, 0.5, y) + 0.12 * noise2(x * 8, z * 8)));
}
const biscuitGeo = (r = 0.16, a = '#d9a055', b = '#b4732c') => { const g = new CylinderGeometry(r, r * 1.03, 0.055, 26, 1); at(g, 0, 0.03, 0); const l = [paint(g, (x, y, z) => mix(a, b, Math.hypot(x, z) / r * 0.7 + 0.3 * noise2(x * 30, z * 30)))]; for (let i = 0; i < 3; i++) for (let j = -1; j < 2; j++) l.push(paint(at(new CylinderGeometry(0.009, 0.009, 0.01, 6), (i - 1) * 0.07, 0.057, j * 0.06), '#8a5320')); return join(l); };
const nanGeo = (r = 0.15) => join([paint(at(new SphereGeometry(r, 20, 10, 0, 6.3, 0, 1.75), 0, r * 0.18, 0, 0, 0, 0, [1, 0.62, 1]), (x, y, z) => mix('#f2d08a', '#c98a3d', smooth(0.5, 1, Math.hypot(x, z) / r) + 0.25 * noise2(x * 24, z * 24))), ...[0, 1, 2, 3].map((i) => paint(at(new BoxGeometry(0.035, 0.014, 0.018), Math.cos(i * 2) * 0.03, r * 0.79, Math.sin(i * 2.4) * 0.03, 0, i, 0.2), i % 2 ? '#7fa642' : '#5d8430'))]);
const rusk = () => { const g = new BoxGeometry(0.34, 0.075, 0.17, 6, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z + (z < 0 ? -0.03 * (1 - Math.pow(x / 0.17, 2)) : 0)); } g.computeVertexNormals(); return paint(at(g, 0, 0.04, 0), (x, y, z) => mix('#e9b45f', '#b56f28', 0.8 * noise2(x * 26, z * 26) + (Math.abs(x) > 0.16 || Math.abs(z) > 0.08 ? 0.4 : 0))); };

// The square pastry every Delhi counter has: sponge, cream, sponge, cream, a swirl and a cherry.
const FLAV = {
  pine: { sponge: '#f7dd8f', cream: '#fff8ea', top: '#ffcf33', swirl: '#fff8ea', glossy: 1 },
  butter: { sponge: '#f3d79a', cream: '#f8dcae', top: '#eeb765', swirl: '#fbe6bf', nuts: 1 },
  forest: { sponge: '#4b2a1b', cream: '#fff8ea', top: '#fff8ea', swirl: '#fff8ea', shave: 1 },
  truffle: { sponge: '#4b2a1b', cream: '#5b331f', top: '#3a2016', swirl: '#6b3d25', glossy: 1 },
  rasmalai: { sponge: '#fbe9b4', cream: '#ffeab0', top: '#ffe28a', swirl: '#fff3cf', petals: 1 },
};
function pastryGeo(f, w = 0.42, d = 0.42) {
  const F = FLAV[f], l = [], hs = [[0.085, F.sponge], [0.035, F.cream], [0.075, F.sponge], [0.035, F.cream], [0.075, F.sponge], [0.04, F.top]]; let y = 0;
  hs.forEach(([h, c], i) => { l.push(paint(at(new BoxGeometry(w - (i % 2 ? 0 : 0.012), h, d - (i % 2 ? 0 : 0.012)), 0, y + h / 2, 0), (x, yy, z) => mix(c, i % 2 ? c : '#b98a4a', i % 2 ? 0 : 0.16 * noise2(x * 40, z * 40 + yy * 60)))); y += h; });
  if (F.shave) l.push(shaveGeo(3, 14, 0.19, y));
  if (F.nuts) for (let i = 0; i < 22; i++) l.push(paint(at(new IcosahedronGeometry(0.016, 0), (hash2(i, 1) - 0.5) * w * 0.85, y + 0.01, (hash2(i, 2) - 0.5) * d * 0.85), i % 2 ? '#c27a2a' : '#e2a94e'));
  if (F.petals) for (let i = 0; i < 9; i++) l.push(paint(at(new SphereGeometry(0.026, 6, 4), (hash2(i, 1) - 0.5) * w * 0.8, y + 0.006, (hash2(i, 2) - 0.5) * d * 0.8, 0, i, 0, [1, 0.2, 0.7]), i % 2 ? '#7fa642' : '#d95577'));
  l.push(at(rosetteGeo(0.1, 0.1, F.swirl, 7, 4, 5), 0, y - 0.005, 0));
  if (f !== 'butter' && f !== 'rasmalai') l.push(at(cherryGeo(0.052, 10), 0, y + 0.1, 0));
  return join(l);
}
function brownieGeo() {
  const g = new BoxGeometry(0.44, 0.17, 0.4, 10, 1, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (noise2(p.getX(i) * 14, p.getZ(i) * 14) - 0.5) * 0.04); g.computeVertexNormals();
  const l = [paint(at(g, 0, 0.085, 0), (x, y, z) => y > 0.14 ? mix('#5d3520', '#7d4c2d', noise2(x * 22, z * 22)) : mix('#2c170f', '#432417', noise2(x * 30, y * 40 + z * 30)))];
  for (let i = 0; i < 9; i++) l.push(paint(at(new IcosahedronGeometry(0.034, 0), (hash2(i, 11) - 0.5) * 0.34, 0.18, (hash2(i, 12) - 0.5) * 0.3, i, i * 2, 0, [1.3, 0.6, 0.9]), i % 2 ? '#c9975a' : '#a8723a'));
  return join(l);
}
function muffinGeo() {
  const cup = grid(4, 72, (u, v) => { const a = v * Math.PI * 2, r = (0.14 + 0.06 * u) * (1 + 0.045 * Math.sign(Math.cos(a * 18))); return [Math.sin(a) * r, u * 0.2, Math.cos(a) * r]; }, (u, v) => mix('#c4281a', '#e2584a', 0.5 + 0.5 * Math.cos(v * Math.PI * 36)));
  const dome = paint(at(new SphereGeometry(0.235, 20, 12, 0, 6.3, 0, 1.7), 0, 0.19, 0, 0, 0, 0, [1, 0.78, 1]), (x, y, z) => mix('#e8b25c', '#a9642a', smooth(0.2, 0.36, y) * 0.8 + 0.3 * noise2(x * 18, z * 18)));
  const chips = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, q = 0.05 + 0.13 * hash2(i, 2); return paint(at(new SphereGeometry(0.018, 6, 5), Math.cos(a) * q, 0.19 + Math.sqrt(Math.max(0, 0.055 - q * q)) * 0.8, Math.sin(a) * q), CHOC); });
  return join([cup, dome, ...chips]);
}
// A whole cake for the glass counter.
function miniCakeGeo(f, r = 0.3, h = 0.26) {
  const F = FLAV[f], c = f === 'truffle' ? '#4a2817' : f === 'butter' ? '#f8dcae' : f === 'rasmalai' ? '#ffeab0' : '#fff8ea', l = [];
  l.push(paint(at(new CylinderGeometry(r * 1.22, r * 1.22, 0.015, 32), 0, 0.008, 0), '#d9a23c'), paint(at(new CylinderGeometry(r, r, h, 36), 0, h / 2 + 0.015, 0), (x, y) => mix(c, '#c8a67c', 0.12 * (0.5 + 0.5 * Math.sin(y * 160)))), paint(at(new CylinderGeometry(r * 0.72, r * 0.72, 0.012, 32), 0, h + 0.02, 0), F.top));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; l.push(at(rosetteGeo(0.055, 0.06, F.swirl, 5, 3, 4), Math.cos(a) * r * 0.8, h + 0.012, Math.sin(a) * r * 0.8)); if (i % 3 === 0 && f !== 'butter') l.push(at(cherryGeo(0.03, 8), Math.cos(a) * r * 0.8, h + 0.08, Math.sin(a) * r * 0.8)); }
  if (F.shave) l.push(shaveGeo(5, 14, r * 0.55, h + 0.02));
  return join(l);
}
