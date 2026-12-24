
/* ---------- the calendar ---------- */

// Days are counted from 1 June (0) to 31 May (364).
const MON = [214, 245, 273, 304, 334, 0, 30, 61, 92, 122, 153, 183]; // Jan .. Dec
const D = (m, d) => MON[m - 1] + d - 1;
const ADUNU = window.ADUNU || (window.ADUNU = {});
// value of a list of [day, value] points (numbers or colours) at day d
function track(pts, d) {
  if (d <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return lerp(x, y, (d - a) / (b - a || 1)); }
  return pts[pts.length - 1][1];
}
const mixC = new Color();
function trackC(pts, d, out = mixC) {
  if (d <= pts[0][0]) return out.copy(pts[0][1]);
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return out.copy(x).lerp(y, (d - a) / (b - a || 1)); }
  return out.copy(pts[pts.length - 1][1]);
}
const cpts = (l) => l.map(([d, c]) => [d, col(c)]);

/* ---------- things that grow ---------- */

const uTime = { value: 0 };
/* A material for instanced plants and fruit. Each instance carries
   aOff (where a fruit hangs on its plant), aR.x (a random number) and
   aR.y (its turn, 0 to 1, when the rows are planted or cleared).
   Uniforms: uG plant size, uF fruit size, uP planted, uC cleared,
   uRipe ripeness, uKeep share of fruit still hanging, uW wind. */
function growMat(base, o = {}) {
  const U = { uG: { value: 1 }, uF: { value: 0 }, uP: { value: 1 }, uC: { value: 0 }, uRipe: { value: 0 }, uKeep: { value: 1 }, uTime, uW: { value: o.wind ?? 1 }, uDroop: { value: 0 }, uA: { value: col(o.a || '#ffffff') }, uB: { value: col(o.b || o.a || '#ffffff') }, uM: { value: col(o.m || o.a || '#ffffff') } };
  const vs = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec3 aOff; attribute vec2 aR; uniform float uG, uF, uP, uC, uTime, uW, uKeep, uDroop; varying float vR;\n${s.vertexShader}`.replace('#include <begin_vertex>', `
      float on = smoothstep(aR.y, aR.y + 0.03, uP * 1.03) * (1.0 - smoothstep(aR.y, aR.y + 0.03, uC * 1.03));
      vR = aR.x;
      ${o.fruit ? 'vec3 transformed = position * (uF * on * step(aR.x, uKeep) * (0.8 + 0.4 * fract(aR.x * 7.3))) + aOff * uG * on;' : 'vec3 transformed = position * uG * on * (0.88 + 0.24 * aR.x);'}
      float hh = transformed.y, ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
      transformed.xz += vec2(sin(uTime * 1.6 + ph), cos(uTime * 1.3 + ph * 1.3)) * 0.022 * hh * hh * uW;`);
  };
  base.onBeforeCompile = (s) => {
    vs(s);
    s.fragmentShader = `uniform vec3 uA, uB, uM; uniform float uRipe; varying float vR;\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      { float k = clamp(uRipe * 1.7 - vR * 0.7, 0.0, 1.0); diffuseColor.rgb *= k < 0.5 ? mix(uA, uM, k * 2.0) : mix(uM, uB, k * 2.0 - 1.0); }`);
  };
  const key = `grow${o.fruit ? 'f' : 'p'}`;
  base.customProgramCacheKey = () => key;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.onBeforeCompile = vs; depth.customProgramCacheKey = () => key + 'd';
  return { mat: base, U, depth };
}
// list: { p:[x,y,z], ry, s, off:[x,y,z], r, ord, rot:[x,y,z] }
function growInst(geo, G, list) {
  const m = inst(geo, G.mat, list.map((o) => ({ p: o.p, s: o.s ?? 1, r: [0, o.ry || 0, 0] })));
  const off = new Float32Array(list.length * 3), r = new Float32Array(list.length * 2);
  list.forEach((o, i) => { off.set(o.off || [0, 0, 0], i * 3); r[i * 2] = o.r ?? 0.5; r[i * 2 + 1] = (o.ord ?? 0) * 0.999; });
  const g = m.geometry = geo.clone();
  g.setAttribute('aOff', new InstancedBufferAttribute(off, 3)); g.setAttribute('aR', new InstancedBufferAttribute(r, 2));
  m.customDepthMaterial = G.depth;
  return m;
}

/* A bushy plant: folded leaves around a few stems. Normals point outwards from
   the middle of the plant, so the whole bush is lit like one soft shape. */
function plantGeo(o) {
  const R = rng(o.seed || 1), pos = [], nor = [], colr = [], ix = [], dark = col(o.dark), light = col(o.light), c = new Color(), n = new Vector3(), q = new Vector3();
  const push = (x, y, z, cc, k = 1) => {
    pos.push(x, y, z); n.set(x, (y - o.h * 0.45) * 0.8, z).normalize().multiplyScalar(0.8); n.y += 0.55; n.normalize(); nor.push(n.x, n.y, n.z); colr.push(cc.r * k, cc.g * k, cc.b * k);
  };
  const stem = (a, b, w) => { const i = pos.length / 3, s = col(o.stem || '#5c7a34'); for (const [px, pz] of [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]) { push(a[0] + px * w, a[1], a[2] + pz * w, s, 0.7); push(b[0] + px * w * 0.5, b[1], b[2] + pz * w * 0.5, s, 0.9); } for (let k = 0; k < 3; k++) { const A = i + k * 2, B = i + ((k + 1) % 3) * 2; ix.push(A, B, A + 1, B, B + 1, A + 1); } };
  const tips = [];
  for (let s = 0; s < (o.stems ?? 5); s++) { const a = s / (o.stems ?? 5) * 6.283 + R(), r = o.r * (0.35 + R() * 0.4), h = o.h * (0.6 + R() * 0.35); const mid = [Math.cos(a) * r * 0.35, h * 0.5, Math.sin(a) * r * 0.35], end = [Math.cos(a) * r, h, Math.sin(a) * r]; stem([0, 0, 0], mid, o.w || 0.018); stem(mid, end, (o.w || 0.018) * 0.7); tips.push(mid, end); }
  if (o.stake) { stem([0.03, 0, 0], [0.03, o.stake, 0], 0.02); }
  for (let i = 0; i < o.n; i++) {
    const v = Math.pow(R(), 0.8), y = o.h * (o.low + (1 - o.low) * v), a = i * 2.4 + R(), sh = Math.sin(Math.PI * clamp(0.16 + v * 0.8, 0, 1)), r = o.r * (0.35 + 0.65 * Math.sqrt(R())) * (0.45 + 0.6 * sh);
    const L = o.leaf * (0.75 + R() * 0.5), W = L * (o.wide || 0.42), cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a + R() - 0.5), dz = Math.sin(a + R() - 0.5), dip = (o.dip ?? 0.35) * (0.5 + R());
    const k = (0.55 + 0.5 * v) * (0.86 + R() * 0.28); c.copy(dark).lerp(light, clamp(v * 0.75 + R() * 0.35, 0, 1));
    const b = pos.length / 3; push(cx, y, cz, c, k * 0.8); push(cx + dx * L * 0.5 - dz * W * 0.5, y + 0.07 * L, cz + dz * L * 0.5 + dx * W * 0.5, c, k * 1.06); push(cx + dx * L * 0.5 + dz * W * 0.5, y + 0.07 * L, cz + dz * L * 0.5 - dx * W * 0.5, c, k); push(cx + dx * L, y - dip * L, cz + dz * L, c, k * 1.12); push(cx + dx * L * 0.52, y - 0.05 * L, cz + dz * L * 0.52, c, k * 0.86);
    ix.push(b, b + 1, b + 4, b, b + 4, b + 2, b + 1, b + 3, b + 4, b + 4, b + 3, b + 2);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(colr), 3)); g.setIndex(ix);
  return g;
}
const leafMat = () => std('#ffffff', 0.62, 0, { vertexColors: true, side: DoubleSide });
const GEO = {};
const plantOf = (k) => (GEO[k] ||= plantGeo({
  tomato: { seed: 3, h: 1.65, r: 0.42, n: low ? 90 : 170, leaf: 0.25, wide: 0.5, low: 0.1, dark: '#2c5a1f', light: '#6f9f3a', stake: 1.9, dip: 0.5 },
  capsicum: { seed: 8, h: 0.95, r: 0.36, n: low ? 60 : 110, leaf: 0.23, wide: 0.55, low: 0.2, dark: '#1f5527', light: '#5ca03c', dip: 0.35 },
  chilli: { seed: 5, h: 0.92, r: 0.46, n: low ? 80 : 170, leaf: 0.15, wide: 0.36, low: 0.22, dark: '#1f5a2a', light: '#66a544', dip: 0.25 },
  sick: { seed: 5, h: 0.92, r: 0.48, n: low ? 120 : 230, leaf: 0.17, wide: 0.42, low: 0.16, dark: '#d8d8d8', light: '#ffffff', dip: 0.25, stem: '#c9c9c9' },
}[k]));
const chilliGeo = () => (GEO.pod ||= (() => { const g = lathe([[0, -0.115], [0.006, -0.1], [0.0125, -0.05], [0.0145, -0.01], [0.009, 0.0], [0.003, 0.004], [0.0025, 0.022], [0, 0.023]], 6); return g; })());

// where fruit hangs on a bush
function hang(R, n, r, y0, y1) { const l = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, y = lerp(y0, y1, R()), q = r * (0.75 + R() * 0.35); l.push([Math.cos(a) * q, y, Math.sin(a) * q]); } return l; }

/* A crop: rows of plants with their flowers and fruit. at: [{x,z,ord}] */
function crop(kind, at, o) {
  const R = rng(o.seed || 9), g = new Group();
  const P = growMat(leafMat(), { a: '#ffffff', b: o.old || '#d9c27a' });
  const plants = at.map((q) => ({ p: [q.x + (R() - 0.5) * 0.08, q.y || 0, q.z + (R() - 0.5) * 0.08], ry: R() * 6.28, r: R(), ord: q.ord, s: 0.92 + R() * 0.16 }));
  g.add(growInst(plantOf(kind), P, plants));
  const mk = (geo, mat, opt, n, r, y0, y1) => { const G = growMat(mat, { fruit: true, ...opt }), l = []; plants.forEach((p) => hang(R, n, r, y0, y1).forEach((off) => l.push({ ...p, off, r: R(), s: p.s }))); const m = growInst(geo, G, l); m.castShadow = false; g.add(m); return G; };
  const F = mk(new CircleGeometry(o.fl || 0.03, 5), std('#ffffff', 0.7, 0, { side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), { a: o.flower }, low ? 5 : 9, o.r * 1.02, o.y0, o.y1);
  const X = mk(o.fruit, std('#ffffff', o.gloss || 0.3), { a: o.green, m: o.mid, b: o.ripe }, low ? Math.ceil(o.n / 2) : o.n, o.r, o.y0, o.y1);
  return { g, set(s) { P.U.uG.value = s.size; P.U.uP.value = F.U.uP.value = X.U.uP.value = s.planted; P.U.uC.value = F.U.uC.value = X.U.uC.value = s.cleared; P.U.uRipe.value = s.age || 0; F.U.uG.value = X.U.uG.value = s.size; F.U.uF.value = s.flower; X.U.uF.value = s.fruit; X.U.uRipe.value = s.ripe; X.U.uKeep.value = s.keep ?? 1; g.visible = s.planted > 0 && s.cleared < 1; } };
}
const tomatoGeo = () => (GEO.tom ||= (() => { const g = new SphereGeometry(0.052, low ? 8 : 12, low ? 6 : 9); g.scale(1, 0.86, 1); return g; })());
const capsGeo = () => (GEO.cap ||= (() => { const g = lathe([[0, -0.075], [0.022, -0.078], [0.036, -0.06], [0.043, -0.02], [0.04, 0.02], [0.026, 0.034], [0.008, 0.028], [0.006, 0.055], [0, 0.056]], 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.cos(a * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })());
const CROPS = {
  tomato: { seed: 9, fruit: tomatoGeo, n: 9, r: 0.42, y0: 0.35, y1: 1.35, flower: '#ffd92e', green: '#8fae4a', mid: '#f0902a', ripe: '#dc2413', gloss: 0.22 },
  capsicum: { seed: 19, fruit: capsGeo, n: 5, r: 0.33, y0: 0.38, y1: 0.74, flower: '#ffffff', green: '#2f7d2c', mid: '#8a9a26', ripe: '#f2b705', gloss: 0.18 },
  chilli: { seed: 29, fruit: chilliGeo, n: 16, r: 0.46, y0: 0.42, y1: 0.86, flower: '#ffffff', fl: 0.022, green: '#3f8a2a', mid: '#a5501a', ripe: '#cf1a0c', gloss: 0.24 },
};
const makeCrop = (k, at) => crop(k, at, { ...CROPS[k], fruit: CROPS[k].fruit() });

/* ---------- people, trees and things of the farm ---------- */

const FOLK = [
  { kind: 'saree', top: '#0c6b4f', bot: '#e8851c', trim: '#7a1626', hair: 'bun', bangles: 1, h: 1.56, skin: '#8f5b3c' },
  { kind: 'saree', top: '#f3b61f', bot: '#b3215a', trim: '#f3b61f', hair: 'plait', h: 1.58, skin: '#7c4c31' },
  { kind: 'saree', top: '#c0392b', bot: '#2a6fa3', trim: '#f0d9a0', hair: 'bun', bangles: 1, h: 1.54, skin: '#9a6444' },
  { kind: 'man', top: '#f1efe6', bot: '#d8d2c0', hair: 'short', sleeve: 0.6, h: 1.68, skin: '#7c4c31', shoe: '#4b3626' },
];
const ADVISER = { kind: 'kurta', top: '#d8310f', bot: '#2b3440', trim: '#f4f2ea', hair: 'plait', sleeve: 0.7, h: 1.62, skin: '#8f5b3c' };
function strawHat(p) { const m = std('#e0c176', 0.9), h = new Group(); h.add(cyl(0.24, 0.25, 0.015, m, 0, 0.1, 0, 28), cyl(0.1, 0.135, 0.11, m, 0, 0.155, 0, 20)); p.head.add(h); return p; }
// reach forward to pick / carry a crate / write on a pad
const POSE = { stand: [0.05, 0.12, -0.15, 0.05, 0.12, -0.15, 0, 0], pick: [-0.95, 0.05, -0.75, -0.6, 0.1, -1.1, 0.35, 0], carry: [-0.75, 0.0, -0.75, -0.75, 0.0, -0.75, 0.05, 0], write: [-0.55, 0.0, -1.35, -0.7, -0.15, -1.25, 0.4, 0], plant: [-0.9, 0.0, -0.1, -0.9, 0.0, -0.1, 0.5, -0.02], phone: [0.05, 0.12, -0.1, -0.5, 0.05, -1.7, 0.3, 0] };

function palmyra(R, h = 9) {
  const g = new Group(), tm = std('#5a4a3b', 0.95), lm = std('#ffffff', 0.7, 0, { vertexColors: true, side: DoubleSide });
  const path = new CatmullRomCurve3([V(0, 0, 0), V(0.1, h * 0.5, 0.05), V(0.05 + R() * 0.3, h, 0)]); g.add(new Mesh(new TubeGeometry(path, 10, 0.21, 9), tm)); const top = path.getPoint(1);
  // stiff round fans
  const fan = (() => { const pos = [0, 0, 0], c = [0.25, 0.36, 0.13], ix = [], N = 18; for (let i = 0; i <= N; i++) { const a = -2.2 + 4.4 * i / N, r = i % 2 ? 0.8 : 1.12; pos.push(Math.sin(a) * r, 0.5 + Math.cos(a) * r, i % 2 ? 0.05 : -0.05); c.push(0.17, 0.3, 0.09); if (i) ix.push(0, i, i + 1); } const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); q.setIndex(ix); q.computeVertexNormals(); return q; })();
  const l = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, e = lerp(1.9, 0.15, i / 26); tmp.position.set(top.x, top.y, top.z); const d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)); l.push({ d, p: top.clone().addScaledVector(d, 0.75) }); }
  const m = new InstancedMesh(fan, lm, l.length), up = V(0, 1, 0), q = tmp.quaternion; l.forEach((o, i) => { tmp.position.copy(o.p); tmp.quaternion.setFromUnitVectors(up, o.d); tmp.rotateY(i * 1.3); tmp.scale.setScalar(0.95); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); m.frustumCulled = false; g.add(m);
  g.add(inst(new SphereGeometry(0.16, 8, 6), std('#2c2019', 0.5), Array.from({ length: 9 }, (_, i) => ({ p: [top.x + Math.cos(i * 0.7) * 0.32, top.y - 0.25 - (i % 3) * 0.14, top.z + Math.sin(i * 0.7) * 0.32] }))));
  return shade(g);
}
// a broad tree: a trunk, boughs and a few thousand folded leaves in rounded masses
const treeGeo = () => (GEO.tree ||= (() => { const l = [], R = rng(41); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i < 7 ? 1.95 : i < 10 ? 0.95 : 0, y = i < 7 ? 2.5 + R() * 0.7 : 3.7 + R() * 0.4; const q = plantGeo({ seed: 50 + i, h: 2.3, r: 1.5, n: low ? 90 : 210, leaf: 0.5, wide: 0.42, low: 0.06, dark: '#1f4219', light: '#5f8a35', stems: 0, dip: 0.5 }); q.translate(Math.cos(a) * r, y - 1.0, Math.sin(a) * r); l.push(q); } return mergeGeometries(l); })());
const bushGeo = () => (GEO.bush ||= plantGeo({ seed: 71, h: 2.0, r: 1.25, n: low ? 120 : 300, leaf: 0.38, wide: 0.5, low: 0.02, dark: '#28501f', light: '#6c9440', stems: 0, dip: 0.4 }));
const treeMat = () => std('#ffffff', 0.8, 0, { vertexColors: true, side: DoubleSide });
function mango(R, s = 1) { const g = new Group(), t = std('#5b4433', 0.95); g.add(cyl(0.2, 0.34, 2.2, t, 0, 1.1, 0, 10)); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.add(beam(V(0, 1.9, 0), V(Math.cos(a) * 1.5, 3.1, Math.sin(a) * 1.5), 0.1, t)); } g.add(new Mesh(treeGeo(), treeMat())); g.rotation.y = R() * 6; g.scale.setScalar(s); return shade(g); }
function crates(M, n, kind) {
  const g = new Group(), R = rng(4), m = std(kind === 'tomato' ? '#2f6fa8' : '#d8310f', 0.6), b = [], f = [];
  for (let i = 0; i < n; i++) { const x = (i % 3) * 0.66, y = Math.floor(i / 6) * 0.33, z = (Math.floor(i / 3) % 2) * 0.46; b.push({ p: [x, y + 0.04, z], s: [0.6, 0.04, 0.4] }); for (const [sx, sz, w, d] of [[0, 0.19, 0.6, 0.025], [0, -0.19, 0.6, 0.025], [0.29, 0, 0.025, 0.4], [-0.29, 0, 0.025, 0.4]]) for (const yy of [0.09, 0.17, 0.26]) b.push({ p: [x + sx, y + yy, z + sz], s: [w, 0.055, d] }); if (i >= n - 6) for (let k = 0; k < 26; k++) f.push({ p: [x + (R() - 0.5) * 0.5, y + 0.25 + R() * 0.07, z + (R() - 0.5) * 0.32], s: 1, r: [R() * 3, R() * 3, R() * 3] }); }
  g.add(inst(new BoxGeometry(1, 1, 1), m, b)); g.add(inst(kind === 'tomato' ? tomatoGeo() : kind === 'capsicum' ? capsGeo() : chilliGeo(), std(kind === 'capsicum' ? '#f2b705' : '#d42a14', 0.3), f)); return g;
}
// a small pickup; the bed is behind the cab (-x), it drives towards +x
function pickup(M) {
  const g = new Group(), body = std('#f4f2ea', 0.35), st = new Shape(); st.moveTo(0, 0); st.lineTo(1.15, 0); st.lineTo(1.15, 0.52); st.lineTo(0.88, 0.62); st.lineTo(0.62, 1.28); st.lineTo(0, 1.3); st.lineTo(0, 0);
  const cab = new Mesh(new ExtrudeGeometry(st, { depth: 1.4, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), body); cab.position.set(0.45, 0.42, -0.7); g.add(cab);
  const ws = new Mesh(new PlaneGeometry(1.24, 0.6), M.glass); ws.position.set(1.262, 1.37, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotation.order = 'YXZ'; ws.rotation.x = -0.37; g.add(ws); for (const s of [-1, 1]) { const w = new Mesh(new PlaneGeometry(0.5, 0.45), M.glass); w.position.set(0.8, 1.38, s * 0.756); if (s < 0) w.rotation.y = Math.PI; g.add(w); }
  g.add(box(2.25, 0.09, 1.5, M.steel, -0.72, 0.62, 0), box(3.0, 0.14, 0.7, M.dark, -0.3, 0.45, 0)); for (const s of [-1, 1]) { g.add(box(2.25, 0.34, 0.05, body, -0.72, 0.84, s * 0.73)); g.add(box(2.25, 0.09, 0.06, M.red, -0.72, 0.78, s * 0.745)); } g.add(box(0.05, 0.34, 1.46, body, -1.83, 0.84, 0), box(0.06, 0.16, 1.5, M.dark, 1.68, 0.42, 0));
  const wh = []; for (const x of [1.0, -1.15]) for (const z of [-0.68, 0.68]) { const w = new Group(); const t = cyl(0.29, 0.29, 0.2, M.tyre, 0, 0, 0, 22); t.rotation.x = Math.PI / 2; const h = cyl(0.15, 0.15, 0.21, M.steel, 0, 0, 0, 8); h.rotation.x = Math.PI / 2; w.add(t, h); w.position.set(x, 0.29, z); g.add(w); wh.push(w); }
  const lamp = std('#fff3cf', 0.2, 0, { emissive: '#ffe6a0', emissiveIntensity: 0 }), tail = std('#c22', 0.3, 0, { emissive: '#ff2a12', emissiveIntensity: 0 }); for (const z of [-0.52, 0.52]) { g.add(ball(0.09, lamp, 1.67, 0.68, z, 12), box(0.03, 0.12, 0.12, tail, -1.86, 0.74, z)); }
  shade(g); return { g, wh, lamp, tail };
}
function tractor(M) {
  const g = new Group(), big = (r, w, x, z) => { const t = new Group(), a = cyl(r, r, w, M.tyre, 0, 0, 0, 26); a.rotation.x = Math.PI / 2; const h = cyl(r * 0.55, r * 0.55, w + 0.02, M.yellow, 0, 0, 0, 14); h.rotation.x = Math.PI / 2; t.add(a, h, inst(new BoxGeometry(1, 1, 1), M.tyre, Array.from({ length: 16 }, (_, i) => ({ p: [Math.cos(i * 0.3927) * r, Math.sin(i * 0.3927) * r, 0], s: [0.1, 0.09, w], r: [0, 0, i * 0.3927] })))); t.position.set(x, r, z); g.add(t); return t; };
  const w = [big(0.68, 0.38, -0.55, 0.72), big(0.68, 0.38, -0.55, -0.72), big(0.38, 0.22, 1.35, 0.6), big(0.38, 0.22, 1.35, -0.6)];
  g.add(box(1.5, 0.5, 0.6, M.red, 0.95, 1.02, 0), box(0.12, 0.44, 0.54, M.dark, 1.72, 1.0, 0), box(1.2, 0.4, 0.62, M.dark, -0.2, 0.78, 0), cyl(0.04, 0.04, 0.75, M.dark, 1.15, 1.6, 0.18, 8), box(0.5, 0.1, 0.5, M.dark, -0.55, 1.2, 0), box(0.1, 0.45, 0.5, M.dark, -0.8, 1.42, 0)); for (const s of [-1, 1]) { const f = new Mesh(new TorusGeometry(0.78, 0.09, 6, 16, 2.0), M.red); f.scale.z = 2.6; f.position.set(-0.55, 0.68, s * 0.72); f.rotation.z = 0.55; g.add(f); } const sw = new Mesh(new TorusGeometry(0.19, 0.025, 6, 18), M.dark); sw.position.set(0.12, 1.45, 0); sw.rotation.y = 1.2; g.add(sw);
  const rot = new Group(), dr = cyl(0.22, 0.22, 2.1, M.steel, 0, 0, 0, 10); dr.rotation.x = Math.PI / 2; rot.add(dr, inst(new BoxGeometry(1, 1, 1), M.dark, Array.from({ length: 30 }, (_, i) => ({ p: [Math.cos(i * 2.1) * 0.3, Math.sin(i * 2.1) * 0.3, -1 + i / 15], s: [0.22, 0.05, 0.05], r: [0, 0, i * 2.1] })))); rot.position.set(-1.75, 0.34, 0); g.add(rot, box(0.75, 0.08, 2.25, M.red, -1.75, 0.72, 0), box(0.8, 0.09, 0.1, M.dark, -1.2, 0.7, 0));
  const dv = person({ kind: 'man', top: '#e8851c', bot: '#54606a', hair: 'short', h: 1.6, skin: '#7c4c31' }); dv.set([-0.9, 0.05, -0.4, -0.9, 0.05, -0.4, 0.05, 0]); dv.legs.forEach(([h, k]) => { h.rotation.x = -1.35; k.rotation.x = 1.2; }); dv.g.rotation.y = Math.PI / 2; dv.g.position.set(-0.55, 0.45, 0); g.add(dv.g);
  return { g: shade(g), w, rot };
}
function haloSprite(c = '#ffffff', a = 1) { const t = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); return new Sprite(new SpriteMaterial({ map: t, color: c, transparent: true, opacity: a, depthWrite: false, fog: false })); }
