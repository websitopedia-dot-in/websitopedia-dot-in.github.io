/*
 * Phulvaat (sample brand): one day's walk with cotton, from the field to the bale (Three.js r187).
 *
 * The canvas fills the screen and stays there. The eight stops of the page stand in a row in
 * one world, and scrolling walks the camera from one to the next. Words sit above the picture
 * and the controls below it, on the same screen, so every tap shows at once.
 *
 * ui.js owns the state (window.PHU) and says "phu" on document when it changes.
 *   p     : where the page is, 0 to 7 (fractions while walking)
 *   free  : for each stop, the part of the screen left free for the picture [x, y, w, h]
 *   state : stage, guards, dew, bag, fed, press, bales, wick
 * This file only listens and draws. Everything is built in code: no images or models.
 *
 * Fallbacks: without WebGL a flat drawing follows the same state (ui.js). Reduced motion jumps
 * to the end of every change. Low-power phones get no shadows, fewer plants and about 30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute, Matrix4, Quaternion, Fog,
  CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry, OctahedronGeometry, LatheGeometry, CircleGeometry, TubeGeometry,
  CatmullRomCurve3, Vector2, Vector3, Color, MathUtils, PCFShadowMap, LineSegments, LineBasicMaterial, Sprite, SpriteMaterial, PointLight, AdditiveBlending,
  MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide, CanvasTexture, SRGBColorSpace, PMREMGenerator, RepeatWrapping,
  DirectionalLight, HemisphereLight, NeutralToneMapping,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement, P = window.PHU;
const stage = document.getElementById('stage'), canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = ((navigator.hardwareConcurrency || 8) <= 4 && coarse) || (navigator.deviceMemory || 8) <= 3 || /[?&]lite\b/.test(location.search);

const Q = (weak, phone, desk) => (low ? weak : coarse ? phone : desk); // how much to draw

const { lerp, clamp } = MathUtils;
const V = (x, y, z) => new Vector3(x, y, z), col = (c) => new Color(c), tmp = new Object3D(), PI = Math.PI;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (color, rough = 0.8, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// small seeded random, so the field looks the same on every visit
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), a), lerp(h(0, 1, 0), h(1, 1, 0), a), b), lerp(lerp(h(0, 0, 1), h(1, 0, 1), a), lerp(h(0, 1, 1), h(1, 1, 1), a), b), c);
}

/* a number that moves towards its target; reduced motion jumps */
const eased = [];
function ease(v, k = 3) { const o = { v, to: v, k }; eased.push(o); return o; }
function runEased(dt) {
  let busy = false;
  for (const o of eased) {
    if (o.v === o.to) continue; if (reduce) { o.v = o.to; busy = true; continue; }
    o.v += o.rate ? Math.sign(o.to - o.v) * Math.min(Math.abs(o.to - o.v), o.rate * dt) : (o.to - o.v) * (1 - Math.exp(-dt * o.k));
    if (Math.abs(o.to - o.v) < 0.0008) o.v = o.to; busy = true;
  }
  return busy;
}
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const paint = (g, c, f) => { // one colour, or f(x,y,z) -> brightness, as vertex colours
  const n = g.attributes.position.count, a = new Float32Array(n * 3), q = g.attributes.position, k = col(c); for (let i = 0; i < n; i++) { const m = f ? f(q.getX(i), q.getY(i), q.getZ(i)) : 1; a[i * 3] = k.r * m; a[i * 3 + 1] = k.g * m; a[i * 3 + 2] = k.b * m; } g.setAttribute('color', new BufferAttribute(a, 3)); return g;
};
const join = (list) => mergeGeometries(list.map((g) => { let q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); return g.applyMatrix4(tmp.matrix); };
/* ---------- cotton: a lump wrapped in thin shells, each with more gaps than the last ---------- */
const uTime = { value: 0 };
function lump(detail, amp = 0.16, f = 2.2, seed = 0) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * f + 9 + seed, y * f + 4, z * f + 7) - 0.5, m = noise(x * f * 2.3 + 3, y * f * 2.3 + seed, z * f * 2.3) - 0.5, k = 1 + amp * 2 * n + amp * 0.9 * m; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g;
}
function shells(base, S) {
  const p = base.attributes.position, n = base.attributes.normal, N = p.count, I = base.index, P2 = new Float32Array(N * S * 3), N2 = new Float32Array(N * S * 3), A = new Float32Array(N * S), ix = new Uint32Array(I.count * S);
  const K = base.attributes.color, C2 = K && new Float32Array(N * S * 3); for (let s = 0; s < S; s++) { if (K) C2.set(K.array, s * N * 3); P2.set(p.array, s * N * 3); N2.set(n.array, s * N * 3); A.fill(S > 1 ? s / (S - 1) : 0, s * N, (s + 1) * N); for (let i = 0; i < I.count; i++) ix[s * I.count + i] = I.array[i] + s * N; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P2, 3)); g.setAttribute('normal', new BufferAttribute(N2, 3)); g.setAttribute('aS', new BufferAttribute(A, 1)); if (K) g.setAttribute('color', new BufferAttribute(C2, 3)); g.setIndex(new BufferAttribute(ix, 1)); g.userData.first = I.count; return g;
}
function cottonMat({ color = '#fffdf6', tint = false, len = 0.12, freq = 26, deep = 0.7, damp = null } = {}) {
  const m = std(color, 1, 0, { emissive: '#fff4ea', emissiveIntensity: 0.1, vertexColors: tint }); const u = { uLen: { value: len }, uFq: { value: freq }, uDeep: { value: deep }, uDamp: damp || { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS; varying vec3 vF; uniform float uLen, uFq, uTime, uDamp;')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vS = aS; vF = position * uFq;
        #ifdef USE_INSTANCING
          vF += instanceMatrix[3].xyz * 7.3;
        #endif
        float L = uLen * (1. - uDamp * .75); transformed += objectNormal * aS * L; transformed.y -= aS * aS * L * .35; transformed.x += aS * aS * L * .3 * sin(uTime * 1.3 + position.y * 3.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vS; varying vec3 vF; uniform float uDeep, uDamp;
      float hs(vec3 p){ p = fract(p * .3183 + vec3(.71,.113,.419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float q = vn(vF) * .45 + vn(vF * 2.7 + 5.) * .55; if (vS > .01 && q < .16 + vS * .6) discard;
        float o = clamp(vS * 1.5 + (q - .5) * .5 + .12, 0., 1.); diffuseColor.rgb *= mix(mix(vec3(1.), vec3(.86,.8,.92), .8) * uDeep, vec3(1.06), o); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66,.7,.74), uDamp);`);
  };
  m.customProgramCacheKey = () => `cotton${tint}`; return m;
}
// the shadow only needs the solid middle, not every shell
const calm = (o) => { const g = o.geometry; o.onBeforeShadow = () => g.setDrawRange(0, g.userData.first); o.onAfterShadow = () => g.setDrawRange(0, Infinity); o.castShadow = o.receiveShadow = true; return o; };
const fluff = (base, S, mat, parent) => { const o = calm(new Mesh(shells(base, S), mat)); parent.add(o); return o; };
const fluffs = (base, S, mat, n, parent) => { const o = calm(new InstancedMesh(shells(base, S), mat, n)); o.frustumCulled = false; parent.add(o); return o; };

// five locks of cotton, as they sit in an open boll
function locks(detail, n = 5) {
  const list = []; for (let k = 0; k < n; k++) { const a = k / n * PI * 2 + 0.3, g = lump(detail, 0.2, 2.1, k * 3.7); at(g, 0, 0, 0, 0, 0, 0, [0.5, 0.74, 0.4]); at(g, 0.6, 0.1, 0, 0, 0, -0.55); g.computeVertexNormals();
    // darker where one lock meets the next, and underneath
    { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = smooth(0.5, 1.15, Math.abs(Math.atan2(z, Math.max(0.08, x))) / (PI / n)), v = 1 - 0.5 * d - 0.22 * smooth(-0.1, -0.7, y); c[i * 3] = Math.pow(v, 0.8); c[i * 3 + 1] = v; c[i * 3 + 2] = Math.pow(v, 0.82); } g.setAttribute('color', new BufferAttribute(c, 3)); }
    at(g, 0, 0, 0, 0, -a, 0); list.push(g); }
  const c = lump(Math.max(2, detail >> 1), 0.12, 2, 5); at(c, 0, 0.36, 0, 0, 0, 0, [0.4, 0.4, 0.4]); c.computeVertexNormals(); paint(c, '#cfc4c8'); list.push(c); return mergeGeometries(list);
}
// loose fibres that stick out of the edge
function hairs(base, n, L, seed = 3) {
  const R = rng(seed), p = base.attributes.position, m = base.attributes.normal, out = []; for (let i = 0; i < n; i++) { const j = Math.floor(R() * p.count); let q = V(p.getX(j), p.getY(j), p.getZ(j)), d = V(m.getX(j), m.getY(j), m.getZ(j)).add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.5)).normalize(); const c = V(R() - 0.5, R() - 0.7, R() - 0.5).multiplyScalar(0.9), l = L * (0.4 + R()); for (let s = 0; s < 6; s++) { const r = q.clone().addScaledVector(d, l / 6); out.push(q.x, q.y, q.z, r.x, r.y, r.z); q = r; d.addScaledVector(c, 0.45).normalize(); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3)); return new LineSegments(g, new LineBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.5 }));
}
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
/* ---------- stops 0 to 3: the boll, the flower, the guards, the picking ---------- */
function stopBoll(g) {
  const plantG = new Group(); g.add(plantG); const base = locks(Q(9, 14, 20)), M = cottonMat({ len: 0.13, freq: 46, deep: 0.8, tint: true }), boll = new Group(); boll.position.set(0, 2.9, 0); boll.scale.setScalar(1.35); plantG.add(boll);
  fluff(base, Q(7, 12, 16), M, boll); boll.add(hairs(base, low ? 200 : 700, 0.26)); mesh(burGeo(), std('#fff', 0.85, 0, { vertexColors: true, side: DoubleSide }), boll);
  const wood = std(C.stem, 0.85); mesh(tube([[0, 2.25, 0], [0.1, 1.5, -0.1], [-0.05, 0.6, -0.25], [0.1, -0.2, -0.2]], 0.1, 24, 9), wood, plantG); mesh(tube([[0, 1.5, -0.15], [0.9, 2.0, -0.6], [1.55, 2.75, -0.9]], 0.05, 16, 7), wood, plantG); mesh(tube([[0, 1.0, -0.2], [-0.9, 1.4, -0.5], [-1.75, 1.75, -0.5]], 0.05, 16, 7), wood, plantG);
  const lm = leafMat(), L = (x, y, z, rx, ry, rz, s) => { const m = mesh(LEAF, lm, plantG, x, y, z); m.rotation.set(rx, ry, rz); m.scale.setScalar(s); }; L(-1.75, 1.75, -0.5, 0.35, 2.7, -0.25, 1.25); L(0.35, 1.3, 0.1, 0.5, -0.5, -0.45, 1.15); L(-0.3, 0.85, 0.2, 0.55, 3.6, -0.35, 1.05); L(1.0, 2.0, -0.7, 0.3, 0.7, -0.1, 0.95);
  const b2 = new Group(); b2.position.set(1.6, 3.2, -0.95); b2.scale.setScalar(0.62); b2.rotation.z = -0.25; plantG.add(b2); const lo = locks(8); fluff(lo, 6, M, b2); mesh(burGeo(), std('#fff', 0.85, 0, { vertexColors: true, side: DoubleSide }), b2);
  return { box: { c: [0, 2.7, 0], w: 3.8, h: 3.5, yaw: 0.12, pitch: 0.07 }, tick(t) { plantG.rotation.z = reduce ? 0 : Math.sin(t * 0.7) * 0.014; } };
}

function stopFlower(g) {
  const wood = std(C.stem, 0.8), green = std('#5b8f3c', 0.8), lm = leafMat(); mesh(tube([[-0.5, -0.4, -0.5], [-0.35, 1, -0.4], [-0.1, 2.0, -0.1], [0.0, 2.55, 0]], 0.075, 24, 8), wood, g); mesh(tube([[-0.38, 0.9, -0.42], [-1.0, 1.35, -0.4], [-1.6, 1.6, -0.2]], 0.045, 12, 6), green, g); mesh(tube([[-0.25, 1.6, -0.25], [0.6, 1.75, -0.3], [1.3, 1.85, -0.1]], 0.045, 12, 6), green, g);
  const L = (x, y, z, rx, ry, rz, s) => { const m = mesh(LEAF, lm, g, x, y, z); m.rotation.set(rx, ry, rz); m.scale.setScalar(s); return m; }; const big = [L(-1.6, 1.6, -0.2, 0.45, 2.9, -0.3, 1.35), L(1.3, 1.85, -0.1, 0.45, -0.25, -0.35, 1.3), L(-0.35, 1.0, 0.1, 0.65, -1.3, -0.5, 1.1), L(0.1, 0.55, -0.6, 0.4, 0.8, -0.2, 1.1)];
  const top = new Group(); top.position.set(0, 3.1, 0); top.scale.setScalar(1.25); g.add(top);
  const fl = flower(), bracts = mesh(bractGeo('#4f8a35', '#8dbb52'), std('#fff', 0.8, 0, { vertexColors: true, side: DoubleSide }), top), bud = mesh(budGeo(), std('#fff', 0.8, 0, { vertexColors: true, side: DoubleSide }), top), gb = mesh(greenBoll(), std('#fff', 0.5, 0, { vertexColors: true }), top), dry = mesh(burGeo(), std('#fff', 0.85, 0, { vertexColors: true, side: DoubleSide }), top); fl.g.position.y = -0.42; fl.g.scale.setScalar(1.15); top.add(fl.g); fl.g.rotation.set(0.78, 0.25, 0); fl.g.position.z = 0.1;
  const lk = new Group(), base = locks(Q(8, 13, 18)); fluff(base, Q(6, 11, 14), cottonMat({ len: 0.13, freq: 46, deep: 0.8, tint: true }), lk); lk.add(hairs(base, 420, 0.24, 9)); top.add(lk);
  const E = { open: ease(0, 2.6), pink: ease(0, 1.8), petal: ease(1, 3), boll: ease(0, 2.6), burst: ease(0, 2.2), br: ease(1, 3), bud: ease(0, 3) };
  return { box: { c: [0, 3.0, 0], w: 3.7, h: 3.2, yaw: -0.1, pitch: 0.09 }, apply(s) { const k = s.stage; E.open.to = [0, 1, 0.42, 0, 0][k]; E.pink.to = k >= 2 ? 1 : 0; E.petal.to = k === 1 || k === 2 ? 1 : 0; E.bud.to = k ? 0 : 1; E.boll.to = k === 3 ? 1 : k === 4 ? 0 : 0; E.burst.to = k === 4 ? 1 : 0; E.br.to = k === 4 || !k ? 0 : 1; },
    tick(t) { fl.g.visible = E.petal.v > 0.02; fl.g.scale.setScalar(1.15 * Math.max(0.001, E.petal.v)); fl.set(E.open.v, E.pink.v); gb.visible = E.boll.v > 0.02; gb.scale.setScalar(Math.max(0.001, E.boll.v)); lk.visible = dry.visible = E.burst.v > 0.02; lk.scale.setScalar(Math.max(0.001, E.burst.v)); dry.scale.setScalar(Math.max(0.001, Math.min(1, E.burst.v * 1.4))); bud.visible = E.bud.v > 0.02; bud.scale.setScalar(Math.max(0.001, E.bud.v * 1.05)); bracts.visible = E.br.v > 0.02; bracts.scale.setScalar(Math.max(0.001, E.br.v) * lerp(0.74, 1.16, E.boll.v)); bracts.position.y = lerp(-0.34 - 0.3 * E.open.v, 0, E.boll.v); bracts.rotation.x = 0.3 * (1 - E.boll.v); big.forEach((m, i) => { m.rotation.x += (reduce ? 0 : Math.sin(t * 1.1 + i) * 0.0006); }); top.rotation.z = reduce ? 0 : Math.sin(t * 0.9) * 0.02; } };
}

function stopGuards(g) {
  // a corner of a field, six rows; each guard has its own place in it
  const R = rng(31), list = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) list.push([(i - 2.5) * 1.3 + (R() - 0.5) * 0.1, (j - 2) * 1.12 + (R() - 0.5) * 0.12, R() * 6.3, 0.95 + R() * 0.2]); stand(list, g, { kinds: 2, h: 1.45, nl: Q(18, 26, 32), nb: Q(6, 8, 9), S: Q(1, 2, 2), detail: 1 });
  const vc = std('#fff', 0.8, 0, { vertexColors: true, side: DoubleSide }), grp = {}, mk = (k) => { const o = new Group(); g.add(o); grp[k] = { o, e: ease(0, 4) }; return o; };
  // marigolds along the front
  { const o = mk('marigold'), head = [], rr = rng(3); for (let r = 0; r < 3; r++) for (let i = 0; i < 13 - r * 3; i++) { const a = i / (13 - r * 3) * 6.28 + r, q = 0.17 - r * 0.045; head.push(paint(at(new SphereGeometry(0.075, 6, 5), Math.cos(a) * q, 0.05 + r * 0.075, Math.sin(a) * q, 0, 0, 0, [1, 0.8, 1]), r % 2 ? '#ffb01f' : '#ff8a12')); } const one = [], lf = blade((t) => [t * 0.3, 0.1 * Math.sin(t * 2.6)], (t) => 0.06 * Math.sin(PI * (0.1 + 0.9 * t)) + 0.002, 0.2, '#2c6f33', '#5fa845', 3, 2); for (let i = 0; i < 54; i++) { const y = rr(), a = i * 2.4, r = 0.3 * Math.sqrt(1 - y * y * 0.8); one.push(at(lf.clone(), Math.cos(a) * r * 0.7, 0.05 + y * 0.42, Math.sin(a) * r * 0.7, 0, -a, 0.35, 0.9 + rr() * 0.4)); } for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3, r = k ? 0.24 : 0; one.push(at(join(head.map((h) => h.clone())), Math.cos(a) * r, 0.5 + rr() * 0.14, Math.sin(a) * r, rr() * 0.4, 0, rr() * 0.4, 0.95)); } const geo = join(one), n = 9, m = new InstancedMesh(geo, vc, n); for (let i = 0; i < n; i++) { tmp.position.set((i - (n - 1) / 2) * 0.92, 0, 3.25 + rr() * 0.1); tmp.rotation.set(0, rr() * 6, 0); tmp.scale.setScalar(1.15); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m); }
  // cowpea, low between the rows, with ladybirds
  { const o = mk('cowpea'), rr = rng(6), leaf = blade((t) => [t * 0.24, 0.05 * Math.sin(t * 3)], (t) => 0.085 * Math.sin(PI * (0.08 + 0.92 * t)) + 0.002, 0.1, '#5fae3a', '#a6d65c', 4, 2), one = []; for (let i = 0; i < 26; i++) { const a = rr() * 6.3, r = rr() * 0.36; one.push(at(leaf.clone(), Math.cos(a) * r, 0.12 + rr() * 0.25, Math.sin(a) * r, 0, rr() * 6.3, 0.2, 1 + rr() * 0.5)); } for (let i = 0; i < 4; i++) one.push(paint(at(new SphereGeometry(0.06, 7, 5), rr() * 0.5 - 0.25, 0.42, rr() * 0.5 - 0.25, 0, 0, 0, [1.2, 0.8, 0.7]), '#b978e0')); const geo = join(one), m = new InstancedMesh(geo, vc, 5 * 7); let q = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { tmp.position.set((i - 2) * 1.3, 0, (j - 3) * 0.8); tmp.rotation.set(0, rr() * 6, 0); tmp.scale.setScalar(1.05 + rr() * 0.3); tmp.updateMatrix(); m.setMatrixAt(q++, tmp.matrix); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m);
    const lb = [paint(at(new SphereGeometry(0.1, 12, 8, 0, 6.3, 0, 1.6), 0, 0, 0, 0, 0, 0, [1.15, 0.85, 1]), '#e0261b'), paint(at(new SphereGeometry(0.052, 8, 6), 0.115, 0.02, 0), '#15100f')]; for (const [x, z] of [[0.03, 0.05], [-0.05, 0.04], [0.03, -0.05], [-0.05, -0.04]]) lb.push(paint(at(new SphereGeometry(0.02, 6, 5), x, 0.078, z), '#15100f')); const lg = join(lb); for (let i = 0; i < 6; i++) { const m2 = mesh(lg, vc, o, (i % 5 - 2) * 1.3 + 0.1, 0.5, 2.4 - (i * 1.7) % 3.6); m2.rotation.y = i * 1.9; m2.scale.setScalar(1.7); } }
  // maize along two edges
  { const o = mk('maize'), rr = rng(12), one = [paint(tube([[0, 0, 0], [0.02, 1.2, 0], [0, 2.3, 0]], 0.035, 5, 6), '#86a84a')]; for (let i = 0; i < 9; i++) { const y = 0.3 + i * 0.2; one.push(at(blade((t) => [t * 0.8, 0.5 * Math.sin(t * 2.6) - 0.35 * t * t], (t) => 0.075 * Math.sin(PI * (0.14 + 0.86 * t)) + 0.002, 0.3, '#3f9440', '#8cc451', 7, 2), 0, y, 0, 0, i * 2.7, 0, 1.05 - i * 0.05)); } one.push(paint(at(new SphereGeometry(0.1, 8, 8), 0.1, 1.05, 0, 0, 0, -0.35, [0.75, 2.2, 0.75]), '#e9c44a')); for (let i = 0; i < 6; i++) one.push(paint(tube([[0, 2.28, 0], [Math.cos(i) * 0.09, 2.5, Math.sin(i) * 0.09], [Math.cos(i) * 0.24, 2.62, Math.sin(i) * 0.24]], 0.013, 4, 4), '#dcb463')); const geo = join(one), pts = []; for (let i = 0; i < 17; i++) pts.push([(i - 8) * 0.52, -3.4]); for (let i = 0; i < 12; i++) pts.push([4.25, (i - 6) * 0.56]); const m = new InstancedMesh(geo, vc, pts.length); pts.forEach(([x, z], i) => { tmp.position.set(x + rr() * 0.1, 0, z + rr() * 0.1); tmp.rotation.set(0, rr() * 6, 0); tmp.scale.setScalar(0.95 + rr() * 0.18); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m); }
  // perches with drongos
  const birds = []; { const o = mk('perch'), wood = std('#a97b4d', 0.9), black = std('#1b1f2e', 0.45); const bird = join([at(new SphereGeometry(0.2, 14, 10), 0, 0, 0, 0, 0, 0.75, [1.45, 0.8, 0.8]), at(new SphereGeometry(0.13, 12, 9), 0.22, 0.24, 0), at(new CylinderGeometry(0.002, 0.04, 0.16, 6), 0.38, 0.24, 0, 0, 0, -1.6), at(new BoxGeometry(0.5, 0.02, 0.08), -0.4, -0.22, 0.07, 0, -0.22, 0.55), at(new BoxGeometry(0.5, 0.02, 0.08), -0.4, -0.22, -0.07, 0, 0.22, 0.55)]); [[-1.95, 1.7, 0.5], [1.95, 0.4, 2.6], [-0.65, -1.7, -0.5]].forEach(([x, z, a], i) => { const q = new Group(); q.position.set(x, 0, z); o.add(q); mesh(new CylinderGeometry(0.045, 0.055, 2.5, 7), wood, q, 0, 1.25, 0); const bar = mesh(new CylinderGeometry(0.035, 0.035, 1.1, 7), wood, q, 0, 2.48, 0); bar.rotation.z = PI / 2; const b = mesh(bird, black, q, i ? 0.2 : -0.1, 2.74, 0); b.rotation.y = a; b.scale.setScalar(1.25); birds.push(b); }); }
  // scent traps: a yellow lid, a funnel and a clear sleeve
  { const o = mk('trap'), wood = std('#a97b4d', 0.9), yel = std('#ffd21f', 0.45), clear = std('#eaf6ff', 0.15, 0, { transparent: true, opacity: 0.42, side: DoubleSide }); clear.depthWrite = false; [[0.65, 1.7], [-3.25, -0.6]].forEach(([x, z]) => { const q = new Group(); q.position.set(x, 0, z); o.add(q); mesh(new CylinderGeometry(0.045, 0.055, 3, 7), wood, q, 0.3, 1.5, 0); const arm = mesh(new CylinderGeometry(0.025, 0.025, 0.4, 6), wood, q, 0.13, 2.92, 0); arm.rotation.z = PI / 2; mesh(new CylinderGeometry(0.42, 0.45, 0.07, 28), yel, q, 0, 2.86, 0); mesh(new CylinderGeometry(0.4, 0.12, 0.3, 24, 1, true), std('#ffd21f', 0.45, 0, { side: DoubleSide }), q, 0, 2.5, 0); const s = mesh(new CylinderGeometry(0.15, 0.1, 1.0, 16, 1, true), clear, q, 0, 1.9, 0); s.castShadow = false; const mo = paint(new SphereGeometry(0.07, 6, 5), '#8a4b52'); for (let i = 0; i < 7; i++) mesh(mo, std('#fff', 0.9, 0, { vertexColors: true }), q, (i % 3 - 1) * 0.055, 1.5 + i * 0.045, (i % 2 - 0.5) * 0.08); }); }
  // pink bollworm moths; the more guards, the fewer
  const wing = new CircleGeometry(0.15, 10); wing.scale(0.75, 1, 1); wing.translate(0.13, 0, 0); wing.rotateX(-PI / 2); const mm = std('#f6cdbd', 0.9, 0, { side: DoubleSide }), moths = Array.from({ length: 15 }, (_, i) => { const q = new Group(), a = new Mesh(wing, mm), b = new Mesh(wing, mm); b.rotation.y = PI; const c = new Group(); c.add(a); const d = new Group(); d.add(b); q.add(c, d); mesh(new SphereGeometry(0.05, 6, 5), std('#8a4b52', 0.9), q).scale.z = 2.4; g.add(q); return { q, c, d, r: rng(i * 13 + 2)(), i, e: ease(1, 2) }; });
  return { box: { c: [0.2, 1.2, 0.1], w: 8.0, h: 5.0, yaw: -0.4, pitch: 0.34, depth: 2.4 }, busy: true,
    apply(s) { let n = 0; for (const k in grp) { grp[k].e.to = s.guards[k] ? 1 : 0; n += s.guards[k] ? 1 : 0; } moths.forEach((m) => { m.e.to = m.i < 15 - n * 3 ? 1 : 0; }); },
    tick(t) { for (const k in grp) { const { o, e } = grp[k]; o.visible = e.v > 0.01; o.scale.set(1, Math.max(0.001, e.v), 1); } moths.forEach(({ q, c, d, r, i, e }) => { q.visible = e.v > 0.02; const a = t * (0.5 + r * 0.5) + i * 1.7; q.position.set((r * 7919 % 1 - 0.5) * 6 + Math.sin(a) * 0.9, 1.9 + (i % 4) * 0.28 + Math.sin(a * 2.3) * 0.22, (r * 3571 % 1 - 0.5) * 4.4 + Math.cos(a * 0.8) * 0.8); q.rotation.y = -a; q.scale.setScalar(1.35 * Math.max(0.001, e.v)); const f = reduce ? 0.5 : Math.sin(t * 17 + i) * 0.8 + 0.3; c.rotation.z = f; d.rotation.z = -f; }); birds.forEach((b, i) => { b.rotation.z = reduce ? 0 : Math.max(0, Math.sin(t * 1.4 + i * 2)) ** 8 * 0.25; }); } };
}

function stopPick(g) {
  const damp = { value: 0 }, wet = ease(1, 2.6), plastic = ease(1, 2.6), R = rng(17), M = cottonMat({ len: 0.24, freq: 17, deep: 0.82, damp });
  stand([[-2.5, -0.9, 0, 1.45], [2.6, -1.1, 2, 1.5], [-3.9, -2.4, 4, 1.4], [0.3, -2.9, 1, 1.55], [3.9, -2.9, 5, 1.45], [-1.7, -3.7, 3, 1.4]], g, { kinds: 2, h: 1.55, nl: Q(20, 26, 32), nb: Q(8, 10, 12), S: Q(2, 3, 4), detail: Q(1, 2, 2), leaf: LEAF, mat: cottonMat({ len: 0.2, freq: 13, deep: 0.84, damp, tint: true }) });
  // the bag: one soft shape, cloth or woven plastic
  const prof = [[0.05, 0], [0.8, 0.02], [1.06, 0.2], [1.16, 0.55], [1.12, 0.95], [1.02, 1.25], [1.08, 1.42], [1.2, 1.5], [1.24, 1.44]], sack = new LatheGeometry(new CatmullRomCurve3(prof.map(([r, y]) => V(r, y, 0))).getPoints(36).map((v) => new Vector2(v.x, v.y)), 72), sp = sack.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(a * 7 + y * 2) * Math.min(1, y) + 0.06 * (noise(x * 2, y * 2, z * 2) - 0.5); sp.setXYZ(i, x * k, y + 0.05 * Math.sin(a * 5) * smooth(1.1, 1.5, y), z * k); } sack.computeVertexNormals();
  const tex = (draw, rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const cloth = tex((x) => { x.fillStyle = '#ecd9b4'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 4) { x.fillStyle = 'rgba(150,115,70,.16)'; x.fillRect(i, 0, 1.6, 256); x.fillRect(0, i, 256, 1.6); } x.fillStyle = '#c7376a'; x.fillRect(0, 62, 256, 12); x.fillRect(0, 82, 256, 5); }, 6, 1), woven = tex((x) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { x.fillStyle = i % 8 < 3 ? ((i + j) % 2 ? '#1f56c8' : '#3b74e4') : (i + j) % 2 ? '#eef3fb' : '#cfd9ea'; x.fillRect(i * 8, j * 8, 7.4, 7.4); } }, 5, 2);
  const bagC = mesh(sack, std('#fff', 0.95, 0, { map: cloth, side: DoubleSide }), g), bagP = mesh(sack, std('#fff', 0.35, 0, { map: woven, side: DoubleSide }), g);
  // the heap
  const heap = new Group(); g.add(heap); const hb = lump(Q(4, 5, 7), 0.2, 1.8, 1), n = 46, hp = fluffs(hb, Q(3, 5, 6), M, n, heap); for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n) * 0.98, y = 1.34 + 0.78 * (1 - r * r) + (R() - 0.5) * 0.1; tmp.position.set(Math.cos(a) * r, y, Math.sin(a) * r); tmp.rotation.set(R() * 6, R() * 6, 0); tmp.scale.setScalar(0.27 + R() * 0.08); tmp.updateMatrix(); hp.setMatrixAt(i, tmp.matrix); }
  const spill = fluffs(hb, Q(3, 5, 8), M, 7, g); [[1.6, 0.9], [1.95, 0.55], [-1.5, 1.1], [1.3, 1.45], [-1.85, 0.75], [0.5, 1.75], [-0.6, 1.7]].forEach(([x, z], i) => { tmp.position.set(x, 0.17, z); tmp.rotation.set(i, i * 2, 0); tmp.scale.setScalar(0.2 + (i % 3) * 0.035); tmp.updateMatrix(); spill.setMatrixAt(i, tmp.matrix); });
  // plastic threads that came off the sack, dew on everything
  const th = []; for (let i = 0; i < 30; i++) { const a = i * 2.4 + 0.5, r = Math.sqrt((i + 1) / 31) * 1.05, y = 1.62 + 0.78 * (1 - r * r), d = R() * 6.3, l = 0.16 + R() * 0.2; th.push(paint(tube([[Math.cos(a) * r - Math.cos(d) * l, y - 0.02, Math.sin(a) * r - Math.sin(d) * l], [Math.cos(a) * r, y + 0.1 + R() * 0.08, Math.sin(a) * r], [Math.cos(a) * r + Math.cos(d + 0.6) * l, y, Math.sin(a) * r + Math.sin(d + 0.6) * l]], 0.013, 8, 5), i % 3 ? '#1f56c8' : '#0f8a7a')); } const threads = mesh(join(th), std('#fff', 0.35, 0, { vertexColors: true }), g);
  const drop = new SphereGeometry(1, 10, 8), D = 110, dew = new InstancedMesh(drop, std('#dff1ff', 0.04, 0, { transparent: true, opacity: 0.8 }), D); for (let i = 0; i < D; i++) { const a = i * 2.4, r = Math.sqrt(i / D) * 1.14, y = 1.6 + 0.8 * (1 - r * r) + R() * 0.05; tmp.position.set(Math.cos(a) * r, y, Math.sin(a) * r); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0.022 + R() * 0.026); tmp.updateMatrix(); dew.setMatrixAt(i, tmp.matrix); } dew.frustumCulled = false; g.add(dew);
  const mist = new Mesh(new PlaneGeometry(60, 5), new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity: 0.5, map: tex((x) => { const q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.65, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); }, 1, 1) })); mist.position.set(0, 1.3, -6); g.add(mist);
  return { wet, box: { c: [0, 1.4, 0], w: 4.2, h: 2.9, yaw: 0.1, pitch: 0.16, depth: 1.2 }, apply(s) { wet.to = s.dew === 'dew' ? 1 : 0; plastic.to = s.bag === 'plastic' ? 1 : 0; },
    tick() { damp.value = wet.v; const k = plastic.v; bagP.visible = k > 0.5; bagC.visible = !bagP.visible; const s = 1 - 0.1 * Math.sin(k * PI); bagC.scale.set(s, 2 - s, s); bagP.scale.copy(bagC.scale); threads.visible = k > 0.4; threads.scale.y = lerp(0.96, 1, k); threads.position.y = -0.14 * wet.v; heap.scale.y = 1 - 0.07 * wet.v; heap.position.y = 0; dew.visible = wet.v > 0.05; dew.position.y = -0.12 * wet.v; dew.material.opacity = 0.85 * wet.v; mist.visible = wet.v > 0.02; mist.material.opacity = 0.55 * wet.v; } };
}
/* ---------- stops 4 to 7: the gin, the press, the truck, the lamp ---------- */
const ENAMEL = '#1d8a63', enamel = () => std(ENAMEL, 0.38, 0.05), steel = () => std('#c9d0d6', 0.28, 0.85), dark = () => std('#2b2f36', 0.5, 0.4);
const rbox = (w, h, d, r = 0.06) => { const g = new BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, a = V(0, 0, 0), b = V(0, 0, 0); for (let i = 0; i < p.count; i++) { a.set(p.getX(i), p.getY(i), p.getZ(i)); b.set(clamp(a.x, -w / 2 + r, w / 2 - r), clamp(a.y, -h / 2 + r, h / 2 - r), clamp(a.z, -d / 2 + r, d / 2 - r)); a.sub(b); if (a.lengthSq() > 1e-9) { a.normalize(); n.setXYZ(i, a.x, a.y, a.z); b.addScaledVector(a, r); p.setXYZ(i, b.x, b.y, b.z); } } return g; };
const slab = (g, w, d, c = '#c98f5a') => { const m = mesh(new BoxGeometry(w, 0.12, d), std(c, 0.95), g, 0, 0.02, 0); m.castShadow = false; return m; };

function stopGin(g) {
  slab(g, 11, 7.4, '#b9693a'); const E = enamel(), S = steel(), D = dark(), fed = ease(0, 5), spin = { v: 0 }, m = new Group(); m.position.set(0, 0, -1.1); g.add(m);
  mesh(rbox(3.0, 0.5, 1.9), D, m, 0, 0.33, 0); for (const x of [-1.42, 1.42]) mesh(rbox(0.24, 2.5, 1.8, 0.08), E, m, x, 1.6, 0); mesh(rbox(3.0, 0.32, 1.7, 0.08), E, m, 0, 2.75, 0); mesh(rbox(2.7, 1.9, 0.14), std('#14684a', 0.6), m, 0, 1.6, -0.75);
  // hopper with its open front
  const hs = (w0, w1, h) => { const s = new BufferGeometry(); s.setAttribute('position', new BufferAttribute(new Float32Array([-w0 / 2, 0, 0, w0 / 2, 0, 0, w1 / 2, h, 0, -w1 / 2, h, 0]), 3)); s.setIndex([0, 1, 2, 0, 2, 3]); s.computeVertexNormals(); return s; }, E2 = std(ENAMEL, 0.38, 0.05, { side: DoubleSide });
  const back = mesh(hs(2.6, 3.7, 1.25), E2, m, 0, 2.9, -0.5); back.rotation.x = -0.35; const front = mesh(hs(2.6, 3.7, 0.62), E2, m, 0, 2.9, 0.5); front.rotation.x = 0.42; for (const s of [-1, 1]) { const q = mesh(hs(1.0, 1.75, 1.2), E2, m, s * 1.3, 2.9, 0); q.rotation.order = 'YXZ'; q.rotation.y = s * PI / 2; q.rotation.x = 0.42; }
  const M = cottonMat({ len: 0.24, freq: 17, deep: 0.82 }), hb = lump(Q(4, 5, 7), 0.2, 1.8, 1), R = rng(23), nK = 22, kap = fluffs(hb, Q(3, 5, 7), M, nK, m); const kp = []; for (let i = 0; i < nK; i++) kp.push([(R() - 0.5) * 2.6, 0, (R() - 0.5) * 0.95, 0.27 + R() * 0.08, R() * 6]);
  // two leather rollers with a spiral groove
  const rt = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#a4592c'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#5a2b12'; x.lineWidth = 7; for (let i = -6; i < 14; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.stroke(); } const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1, 5); return t; })();
  const rg = new CylinderGeometry(0.36, 0.36, 2.58, 40), rollers = [[1.92, 0.42], [1.92, -0.4]].map(([y, z]) => { const o = new Group(); o.position.set(0, y, z); m.add(o); const r = mesh(rg, std('#fff', 0.75, 0, { map: rt }), o); r.rotation.z = PI / 2; return r; }); const knife = mesh(rbox(2.6, 0.5, 0.05, 0.02), S, m, 0, 2.42, 0.62); knife.rotation.x = 0.35; const beat = mesh(rbox(2.56, 0.1, 0.09, 0.02), S, m, 0, 1.42, 0.62);
  const wheel = mesh(new TorusGeometry(0.62, 0.07, 10, 40), D, m, 1.72, 1.75, 0); wheel.rotation.y = PI / 2; const sp = []; for (let i = 0; i < 5; i++) sp.push(at(new BoxGeometry(0.05, 1.2, 0.07), 0, 0, 0, i * PI / 5, 0, 0)); const spokes = mesh(join(sp), D, m, 1.72, 1.75, 0);
  // chutes, left for lint, right for seed
  const ch = (s, c) => { const q = mesh(rbox(1.7, 0.07, 1.0, 0.02), std(c, 0.5), g, s * 1.95, 0.98, 0.0); q.rotation.set(0.3, 0, s * -0.55); }; ch(-1, '#e9e2d0'); ch(1, ENAMEL);
  // the fleece that comes off the front roller
  const fg = new PlaneGeometry(2.5, 1.5, 30, 20), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), t = (0.75 - y) / 1.5; fp.setXYZ(i, x - t * t * 0.35, 1.72 - t * 0.95, 0.8 + t * 0.55 + 0.06 * Math.sin(x * 4 + t * 3)); } fg.computeVertexNormals(); const fleece = calm(new Mesh(shells(fg, Q(4, 6, 8)), cottonMat({ len: 0.12, freq: 26, deep: 0.86 }))); fleece.material.side = DoubleSide; m.add(fleece);
  // the two heaps
  const lint = new Group(); lint.position.set(-3.1, 0.08, 0.9); g.add(lint); const lm = cottonMat({ len: 0.2, freq: 26, deep: 0.8 }), lb = lump(Q(6, 9, 13), 0.22, 1.7, 4); [[0, 0.55, 0, 1.0], [0.72, 0.35, 0.35, 0.62], [-0.68, 0.36, 0.3, 0.66], [0.1, 0.32, 0.75, 0.6], [-0.15, 1.15, -0.1, 0.62]].forEach(([x, y, z, s], i) => { const f = fluff(lb, Q(4, 7, 10), lm, lint); f.position.set(x, y, z); f.rotation.y = i * 1.7; f.scale.set(s, s * 0.82, s); });
  const seed = new Group(); seed.position.set(3.1, 0.08, 0.9); g.add(seed); const sg = paint(at(new SphereGeometry(0.095, 7, 6), 0, 0, 0, 0, 0, 0, [0.72, 1.25, 0.72]), '#9a8468', (x, y) => 0.75 + 2.2 * y + 0.25), nS = Q(240, 420, 640), seeds = new InstancedMesh(sg, std('#fff', 0.95, 0, { vertexColors: true }), nS); seeds.castShadow = seeds.receiveShadow = true; seeds.frustumCulled = false; for (let i = 0; i < nS; i++) { const a = i * 2.4, r = Math.sqrt(i / nS) * 1.25, y = 1.12 * Math.pow(1 - r / 1.27, 0.85) + 0.05; tmp.position.set(Math.cos(a) * r, y, Math.sin(a) * r); tmp.rotation.set(R() * 6, R() * 6, R() * 6); tmp.scale.setScalar(0.95 + R() * 0.3); tmp.updateMatrix(); seeds.setMatrixAt(i, tmp.matrix); } seed.add(seeds); const core = mesh(new CylinderGeometry(0.02, 1.2, 1.06, 24), std('#6d5a45', 1), seed, 0, 0.52, 0);
  // in the air
  const nF = 26, fall = new InstancedMesh(sg, seeds.material, nF), tuf = fluffs(lump(3, 0.3, 2, 6), 4, cottonMat({ len: 0.5, freq: 4, deep: 0.8 }), 14, g); fall.frustumCulled = false; g.add(fall); let last = -1, flow = 0, was = 0;
  return { fed, box: { c: [0, 1.95, 0], w: 8.6, h: 4.1, yaw: -0.1, pitch: 0.17, depth: 1.5 }, busy: true, apply(s) { fed.to = s.fed; fed.k = 7; },
    marks: [{ p: V(0, 4.45, -1.1), t: () => P.kg.left() }, { p: V(-3.1, 2.15, 0.9), t: () => P.kg.lint() }, { p: V(3.1, 1.75, 0.9), t: () => P.kg.seed() }],
    tick(t, dt) {
      const f = fed.v / 100, move = Math.abs(fed.v - was) > 0.02 || fed.v !== fed.to; was = fed.v; flow += ((move ? 1 : 0) - flow) * Math.min(1, dt * 5); if (!reduce) spin.v += dt * (0.4 + flow * 7); rollers[0].rotation.x = spin.v; rollers[1].rotation.x = -spin.v; wheel.rotation.x = spokes.rotation.x = spin.v; beat.position.y = 1.42 + (reduce ? 0 : Math.sin(spin.v * 9) * 0.05 * flow);
      if (Math.abs(f - last) > 0.001) { last = f; for (let i = 0; i < nK; i++) { const [x, , z, s, a] = kp[i], y = 3.05 + (i % 3) * 0.3 - f * 1.35; tmp.position.set(x * (1 - f * 0.3), y, z); tmp.rotation.set(a, a * 2, 0); tmp.scale.setScalar(y < 2.55 ? 0.0001 : s * (1 - 0.35 * f)); tmp.updateMatrix(); kap.setMatrixAt(i, tmp.matrix); } kap.instanceMatrix.needsUpdate = true; const a = Math.cbrt(f); lint.visible = seed.visible = f > 0.004; lint.scale.setScalar(Math.max(0.001, a)); seed.scale.setScalar(Math.max(0.001, a)); }
      fleece.visible = flow > 0.03 || (f > 0.004 && f < 0.995); fleece.scale.set(1, lerp(0.75, 1, flow), 1); fleece.position.y = lerp(0.42, 0, flow);
      for (let i = 0; i < nF; i++) { const q = (t * 1.1 + i / nF) % 1; tmp.position.set(lerp(1.35, 2.95, q), 1.3 - q * 0.75 + Math.sin(q * PI) * 0.12, (i % 5 - 2) * 0.12 + 0.2 + q * 0.6); tmp.rotation.set(i + t * 5, i, 0); tmp.scale.setScalar(flow > 0.05 ? 1.1 * flow : 0.0001); tmp.updateMatrix(); fall.setMatrixAt(i, tmp.matrix); } fall.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 14; i++) { const q = (t * 0.55 + i / 14) % 1; tmp.position.set(lerp(-1.3, -3.0, q), 1.5 - q * 0.7 + Math.sin(q * PI) * 0.45, (i % 4 - 1.5) * 0.2 + 0.2 + q * 0.6); tmp.rotation.set(i + t, i * 2, 0); tmp.scale.setScalar(flow > 0.05 ? 0.15 * flow * (0.7 + (i % 3) * 0.25) : 0.0001); tmp.updateMatrix(); tuf.setMatrixAt(i, tmp.matrix); } tuf.instanceMatrix.needsUpdate = true;
    } };
}

// a tied bale: soft sides, cotton cloth over the ends, steel straps, a paper tag. 1 unit = its length
function baleGeo(detail = 14) { const g = new BoxGeometry(1.5, 0.78, 0.78, detail * 2, detail, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const bulge = 0.045 * Math.abs(Math.sin((x / 1.5 + 0.5) * PI * 5)), k = 1 + bulge * 1.4, e = 1 - 0.05 * Math.pow(Math.abs(x) / 0.75, 6), n = (noise(x * 5, y * 5, z * 5) - 0.5) * 0.045; p.setXYZ(i, x * (1 - 0.05 * Math.pow(Math.max(Math.abs(y), Math.abs(z)) / 0.39, 6)) + n * 0.5, y * k * e + n, z * k * e + n); } g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; }
const strapGeo = () => join([-0.45, -0.15, 0.15, 0.45].map((x) => { const s = [], a = 0.405, t = 0.012; s.push(at(new BoxGeometry(0.035, t, a * 2), x, a, 0), at(new BoxGeometry(0.035, t, a * 2), x, -a, 0), at(new BoxGeometry(0.035, a * 2, t), x, 0, a), at(new BoxGeometry(0.035, a * 2, t), x, 0, -a)); return join(s); }));

function stopPress(g) {
  slab(g, 8, 6, '#c4502a'); const E = enamel(), S = steel(), D = dark(), ram = ease(0, 5), tied = ease(0, 4), out = ease(0, 3);
  mesh(rbox(3.7, 0.5, 2.3, 0.1), E, g, 0, 0.3, 0); mesh(rbox(3.7, 0.62, 1.7, 0.1), E, g, 0, 5.3, 0); for (const x of [-1.6, 1.6]) for (const z of [-0.6, 0.6]) mesh(new CylinderGeometry(0.12, 0.12, 4.6, 18), S, g, x, 2.8, z);
  const head = new Group(); g.add(head); mesh(rbox(2.9, 0.34, 1.6, 0.06), E, head, 0, 0, 0); mesh(new CylinderGeometry(0.34, 0.34, 3.2, 28), S, head, 0, 1.75, 0); mesh(new CylinderGeometry(0.5, 0.5, 0.9, 28), D, g, 0, 5.95, 0); const b = mesh(rbox(1.0, 0.26, 0.05, 0.02), std('#ffd21f', 0.5), g, 0, 5.3, 0.87); b.castShadow = false;
  const box = new BoxGeometry(1, 1, 1, Q(14, 20, 30), Q(14, 22, 34), Q(10, 16, 22)), p = box.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 5 + 3, y * 7, z * 5) - 0.5; p.setXYZ(i, x * (1 + n * 0.14), y * (1 + n * 0.05), z * (1 + n * 0.16)); } box.deleteAttribute('uv'); box.deleteAttribute('normal'); const bb = mergeVertices(box, 1e-4); bb.computeVertexNormals();
  const lm = cottonMat({ len: 0.05, freq: 60, deep: 0.8 }), pile = fluff(bb, Q(4, 7, 11), lm, g), straps = new Group(); g.add(straps); const sg = std('#3a3f47', 0.35, 0.7); for (const x of [-0.84, -0.28, 0.28, 0.84]) { const q = new Group(); q.position.x = x; straps.add(q); mesh(new BoxGeometry(0.07, 0.025, 1.5), sg, q, 0, 0.62, 0); mesh(new BoxGeometry(0.07, 0.025, 1.5), sg, q, 0, -0.62, 0); mesh(new BoxGeometry(0.07, 1.26, 0.025), sg, q, 0, 0, 0.745); mesh(new BoxGeometry(0.07, 1.26, 0.025), sg, q, 0, 0, -0.745); }
  const tag = new Group(); g.add(tag); mesh(new BoxGeometry(0.46, 0.3, 0.02), std('#ec3f7d', 0.7), tag); mesh(new BoxGeometry(0.3, 0.03, 0.025), std('#fff', 0.7), tag, 0, 0.04, 0); mesh(new BoxGeometry(0.2, 0.03, 0.025), std('#fff', 0.7), tag, -0.05, -0.05, 0);
  return { box: { c: [0, 3.05, 0], w: 4.6, h: 6.3, yaw: 0.3, pitch: 0.12, depth: 1 }, apply(s) { ram.to = [0, 1, 2, 3][s.press]; tied.to = s.press === 3 ? 1 : 0; out.to = s.press === 3 ? 1 : 0; },
    tick(t) { const r = ram.v, h = r < 1 ? lerp(3.5, 2.6, r) : r < 2 ? lerp(2.6, 1.8, r - 1) : lerp(1.8, 1.2, r - 2), base = 0.55, up = out.v > 0.6 && tied.v > 0.9 ? 1 : 0; pile.scale.set(2.42 + 0.0 * r, h, 1.42); pile.position.y = base + h / 2; lm.userData.u.uLen.value = lerp(0.07, 0.025, r / 3); head.position.y = base + h + 0.2 + smooth(0.55, 1, tied.v) * smooth(0, 1, out.v) * 1.7; straps.visible = tag.visible = tied.v > 0.3; straps.position.y = base + h / 2; straps.scale.set(1, h / 1.2, 1); tag.position.set(0.56, base + 0.62, 0.8); tag.scale.setScalar(Math.max(0.001, smooth(0.5, 1, tied.v))); } };
}

function stopTruck(g) {
  const bales = ease(10, 4), G2 = new Group(); G2.position.x = 0.4; g.add(G2); const D = dark(), pinkM = std('#e23a76', 0.35, 0.05), creamM = std('#fff0c4', 0.45), S = steel(), teal = std('#17806b', 0.45);
  // chassis, wheels, flat bed with low sides
  mesh(rbox(9.6, 0.26, 1.1), D, G2, 0, 0.92, 0); const bed = mesh(rbox(7.6, 0.16, 2.5, 0.04), std('#a9663a', 0.85), G2, 0.95, 1.2, 0); const side = (z) => { mesh(rbox(7.6, 0.34, 0.07, 0.02), teal, G2, 0.95, 1.4, z); for (let i = 0; i < 9; i++) { const d = mesh(new OctahedronGeometry(0.1, 0), i % 2 ? creamM : pinkM, G2, 0.95 + (i - 4) * 0.86, 1.4, z * 1.03); d.scale.set(1.5, 1.1, 0.25); } }; side(1.24); side(-1.24);
  const tyre = new CylinderGeometry(0.56, 0.56, 0.36, 34), hub = new CylinderGeometry(0.27, 0.27, 0.39, 20); for (const x of [-3.55, 2.5, 3.75]) for (const z of [-1.0, 1.0]) { const a = mesh(tyre, std('#22201f', 0.9), G2, x, 0.56, z), b = mesh(hub, creamM, G2, x, 0.56, z); a.rotation.x = b.rotation.x = PI / 2; }
  // cab
  mesh(rbox(1.75, 1.35, 2.35, 0.16), pinkM, G2, -4.0, 1.62, 0); mesh(rbox(1.45, 1.1, 2.2, 0.18), creamM, G2, -3.88, 2.72, 0); const glass = std('#223a52', 0.08, 0.2); mesh(rbox(0.05, 0.72, 1.85, 0.02), glass, G2, -4.62, 2.72, 0); for (const z of [1.105, -1.105]) mesh(rbox(0.86, 0.66, 0.05, 0.02), glass, G2, -3.95, 2.74, z); mesh(rbox(0.12, 0.5, 1.5, 0.04), S, G2, -4.9, 1.5, 0); mesh(rbox(0.22, 0.24, 2.5, 0.06), D, G2, -4.88, 1.02, 0); for (const z of [-0.92, 0.92]) { const l = mesh(new CylinderGeometry(0.17, 0.17, 0.08, 22), std('#fff6d8', 0.2, 0, { emissive: '#ffe9a8', emissiveIntensity: 0.5 }), G2, -4.9, 1.58, z); l.rotation.z = PI / 2; } mesh(rbox(1.2, 0.34, 2.3, 0.08), teal, G2, -3.95, 3.36, 0); for (let i = 0; i < 5; i++) { const d = mesh(new OctahedronGeometry(0.11, 0), creamM, G2, -4.4 + i * 0.22, 3.36, 1.17); d.scale.z = 0.25; } for (let i = 0; i < 3; i++) { const d = mesh(new OctahedronGeometry(0.17, 0), i === 1 ? std('#ffd21f', 0.5) : creamM, G2, -4.35 + i * 0.36, 1.68, 1.2); d.scale.z = 0.2; }
  // 25 bales: five along, two across, three high
  const pos = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) for (let z = 0; z < 2; z++) pos.push([4.0 - x * 1.52 - (y === 2 ? 0.0 : 0), 1.68 + y * 0.83, (z ? -1 : 1) * 0.56]); pos.length = 25; const M = cottonMat({ len: 0.035, freq: 44, deep: 0.86 }), cot = fluffs(baleGeo(Q(4, 5, 8)), Q(2, 4, 6), M, 25, G2), st = new InstancedMesh(strapGeo(), std('#3a3f47', 0.4, 0.6), 25), tg = new InstancedMesh(new BoxGeometry(0.02, 0.2, 0.28), std('#ec3f7d', 0.7), 25); st.castShadow = true; st.frustumCulled = tg.frustumCulled = false; G2.add(st, tg); let last = -1;
  return { box: { c: [0.2, 1.95, 0], w: 8.7, h: 4.3, yaw: 0.62, pitch: 0.15, depth: 3 }, apply(s) { bales.to = s.bales; bales.k = 3.2; },
    tick() { if (Math.abs(bales.v - last) < 0.001) return; last = bales.v; for (let i = 0; i < 25; i++) { const k = clamp(bales.v - i, 0, 1), [x, y, z] = pos[i], d = (1 - k) * (1 - k) * 2.4; tmp.position.set(x, y + d, z); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(k < 0.02 ? 0.0001 : Math.min(1, k * 2.5)); tmp.updateMatrix(); cot.setMatrixAt(i, tmp.matrix); st.setMatrixAt(i, tmp.matrix); tmp.position.x += 0.6; tmp.position.z += z > 0 ? 0.42 : -0.42; tmp.rotation.y = PI / 2; tmp.updateMatrix(); tg.setMatrixAt(i, tmp.matrix); } cot.instanceMatrix.needsUpdate = st.instanceMatrix.needsUpdate = tg.instanceMatrix.needsUpdate = true; } };
}

function stopLamp(g) {
  const roll = ease(0, 2.4), lit = ease(0, 1.8); lit.rate = 0.55; const floor = mesh(rbox(26, 0.7, 5.2, 0.05), std('#5d4a63', 0.8), g, 0, 0.0, -0.4); floor.castShadow = false;
  const brass = std('#d9a33c', 0.24, 1), cup = new LatheGeometry([[0, 0], [0.62, 0], [0.66, 0.06], [0.5, 0.13], [0.2, 0.2], [0.13, 0.34], [0.19, 0.44], [0.13, 0.54], [0.2, 0.62], [0.62, 0.72], [0.86, 0.94], [0.93, 1.16], [0.95, 1.2], [0.88, 1.19], [0.8, 0.98], [0.5, 0.82], [0, 0.78]].map(([r, y]) => new Vector2(r, y)), 72), lamp = new Group(); lamp.position.set(0, 0.35, 0.6); g.add(lamp); mesh(cup, brass, lamp); const ghee = mesh(new CircleGeometry(0.84, 48), std('#e9b84a', 0.12, 0, { transparent: true, opacity: 0.92 }), lamp, 0, 1.05, 0); ghee.rotation.x = -PI / 2; ghee.castShadow = false;
  // the wick: a loose tuft that rolls into a round base with a twisted tip
  const wick = new Group(); g.add(wick); const wb = lump(Q(7, 10, 14), 0.2, 1.8, 3), wm = cottonMat({ len: 0.3, freq: 34, deep: 0.82 }), tuft = fluff(wb, Q(5, 9, 12), wm, wick), tip = (() => { const s = new CylinderGeometry(0.035, 0.17, 1, 22, 26), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x) + 0, k = 1 + 0.22 * Math.sin(a * 3 + y * 17); p.setXYZ(i, x * k, y + 0.5, z * k); } s.deleteAttribute('uv'); s.computeVertexNormals(); return fluff(mergeVertices(s), low ? 3 : 5, cottonMat({ len: 0.05, freq: 26, deep: 0.74 }), wick); })();
  // flame
  const fl = new LatheGeometry(Array.from({ length: 22 }, (_, i) => { const t = i / 21; return new Vector2(0.15 * Math.pow(Math.sin(PI * Math.pow(t, 0.62)), 0.9) + 0.0005, t * 0.72); }), 24); { const p = fl.attributes.position, c = new Float32Array(p.count * 3), a = col('#ff7a12'), b = col('#fff3b8'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.72, k = b.clone().lerp(a, smooth(0.35, 1, y)); c.set([k.r * 1.25, k.g * 1.2, k.b], i * 3); } fl.setAttribute('color', new BufferAttribute(c, 3)); }
  const fm = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, fog: false }), flame = new Mesh(fl, fm); g.add(flame);
  const gt = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,190,90,.75)'); q.addColorStop(0.35, 'rgba(255,130,40,.22)'); q.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; })(), gm = new SpriteMaterial({ map: gt, blending: AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false }), glow = new Sprite(gm); g.add(glow);
  const pt = new PointLight('#ff9d42', 0, 26, 1.6); g.add(pt);
  // a row of clay lamps that catch, one after another
  const clay = mesh(new LatheGeometry([[0, 0], [0.24, 0], [0.4, 0.12], [0.46, 0.26], [0.42, 0.26], [0.34, 0.16], [0, 0.12]].map(([r, y]) => new Vector2(r, y)), 34), std('#c4633a', 0.85), g); clay.visible = false; const small = [-1.75, 1.75, -3.1, 3.1, -4.5, 4.5, -5.9, 5.9, -7.3, 7.3].map((x, i) => { const z = -0.95 - (i >> 1) * 0.12, a = mesh(clay.geometry, clay.material, g, x, 0.35, z), f = new Mesh(fl, fm), s = new Sprite(gm); f.position.set(x, 0.57, z); s.position.set(x, 0.8, z); g.add(f, s); return { x, f, s, d: Math.abs(x) / 9 }; });
  return { lit, box: { c: [0, 1.55, 0.6], w: 3.6, h: 2.75, yaw: 0.05, pitch: 0.24 }, busy: true, apply(s) { roll.to = s.wick ? 1 : 0; lit.to = s.wick === 2 ? 1 : 0; },
    tick(t) { const r = roll.v, on = smooth(0, 0.3, lit.v); wick.position.set(0, lerp(2.35, 1.52, smooth(0.35, 1, r)), 0.6); tuft.scale.set(lerp(0.62, 0.4, r), lerp(0.46, 0.13, r), lerp(0.55, 0.4, r)); tuft.rotation.y = r * 7; wm.userData.u.uLen.value = lerp(0.42, 0.14, r); tip.scale.set(1, Math.max(0.001, 0.62 * smooth(0.2, 0.9, r)), 1); tip.rotation.y = r * 9; tip.position.y = 0.02; const fy = wick.position.y + 0.55, w = reduce ? 0 : Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.03; flame.visible = glow.visible = on > 0.01; flame.position.set(0, fy, 0.6); flame.scale.set(on * (1 - w * 0.6), Math.max(0.001, on * (1.08 + w)), on * (1 - w * 0.6)); flame.rotation.z = w * 0.9; glow.position.set(0, fy + 0.25, 0.6); glow.scale.setScalar(4.6 * on * (1 + w * 0.5)); pt.position.set(0, fy + 0.5, 1.0); pt.intensity = 34 * on * (1 + w); small.forEach(({ f, s, d, x }) => { const k = smooth(0.25 + d * 0.6, 0.4 + d * 0.6, lit.v), v = reduce ? 0 : Math.sin(t * 8 + x) * 0.07; f.visible = s.visible = k > 0.01; f.scale.set(0.62 * k, Math.max(0.001, 0.62 * k * (1 + v)), 0.62 * k); s.scale.setScalar(2.1 * k); }); } };
}
/* ---------- the camera walk and the loop ---------- */
function hasGL() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
function skyEnv(renderer) {
  const s = new Scene(); s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xc3cbe0, side: BackSide }))); const panel = (w, h, p, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  panel(14, 8, [0, 9, 0], 0xffffff, 1.7); panel(4, 4, [-7, 6, 6], 0xfff0d0, 6); panel(9, 3, [8, 2, 4], 0xffe2b8, 1.6); const f = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x7a5c50 })); f.rotation.x = -PI / 2; f.position.y = -2; s.add(f); const p = new PMREMGenerator(renderer), e = p.fromScene(s, 0.03).texture; p.dispose(); return e;
}
if (canvas && stage && P && hasGL()) { try { start(); } catch (e) { html.classList.remove('gl-on'); console.warn('3D could not start', e); } }

function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = !low; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.environment = skyEnv(renderer); scene.fog = new Fog(0xffffff, 26, 120); const camera = new PerspectiveCamera(26, 1, 0.3, 260);
  const hemi = new HemisphereLight(0xe9ecff, 0x8a6a5c, 1), sun = new DirectionalLight(0xffffff, 3); scene.add(hemi, sun, sun.target); if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3; const c = sun.shadow.camera; Object.assign(c, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 46 }); c.updateProjectionMatrix(); }
  const land = world(scene), make = [stopBoll, stopFlower, stopGuards, stopPick, stopGin, stopPress, stopTruck, stopLamp], stops = [];
  const get = (i) => { if (!stops[i] && make[i]) { const g = new Group(); g.position.x = i * GAP; scene.add(g); stops[i] = make[i](g); stops[i].g = g; stops[i].apply?.(P.state); for (const m of stops[i].marks || []) { m.e = document.createElement('span'); document.querySelector('.marks').append(m.e); } } return stops[i]; };
  let W = 0, H = 0, goal = [], refit = true, p = P.p, turn = 0, vel = 0, drag = null, raf = 0, last = 0, t = 0, dead = false, seen = true, shown = false, ratio = Q(1.25, 2, 1.75), slow = 0; const TAN = Math.tan(MathUtils.degToRad(13)), a = new Vector3(), b = new Vector3(), look = new Vector3();
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w !== W || h !== H) { W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); renderer.setSize(w, h, false); refit = true; } }
  // where the camera stands for each stop, so that its box fills the free part of the screen
  function fit(i) { const o = get(i).box, [fx, fy, fw, fh] = P.free[i], pp = Math.min(fw * 0.94 / o.w, fh * 0.96 / o.h), d = H / (2 * pp * TAN) + (o.depth || 0.6); return { c: V(i * GAP + o.c[0], o.c[1], o.c[2]), d, yaw: o.yaw, pitch: o.pitch, ox: W / 2 - (fx + fw / 2), oy: H / 2 - (fy + fh / 2) }; }
  function frame(ms) {
    raf = 0; if (dead || document.hidden || !seen) { last = 0; return; } if (low && !reduce && ms - last < 30) { request(); return; } const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); 
    // a device that can't keep up gets a coarser picture, then no shadows
    if (last && shown && !low && ms - last < 400) { slow = slow * 0.97 + (ms - last) * 0.03; if (slow > 42 && !reduce) { slow = 16; if (ratio > 1.1) { ratio = ratio > 1.5 ? 1.35 : 1; W = 0; } else if (sun.castShadow) sun.castShadow = false; } }
    last = ms; if (!reduce) t += dt; uTime.value = t; resize(); if (refit) { refit = false; goal = []; }
    let busy = runEased(dt); p += (P.p - p) * (reduce ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(P.p - p) < 0.0005) p = P.p; else busy = true; const i = Math.min(N - 1, Math.floor(p)), j = Math.min(N - 1, i + 1), f = smooth(0.12, 0.88, p - i); goal[i] ||= fit(i); goal[j] ||= fit(j); const A = goal[i], B = goal[j], q = (k) => lerp(A[k], B[k], f);
    if (!drag) { turn += vel * dt; vel *= Math.pow(0.02, dt); turn += (0 - turn) * Math.min(1, dt * 0.7); } turn = clamp(turn, -0.85, 0.85); const sway = reduce ? 0 : Math.sin(t * 0.3) * 0.03, yaw = q('yaw') + turn + sway, pitch = q('pitch'), d = q('d') * (1 + 0.25 * Math.sin(f * PI)); look.lerpVectors(A.c, B.c, f); camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, Math.max(0.35, look.y + Math.sin(pitch) * d), look.z + Math.cos(yaw) * Math.cos(pitch) * d); camera.aspect = W / H; camera.far = d + 240; camera.setViewOffset(W, H, q('ox'), q('oy'), W, H); camera.lookAt(look); camera.updateMatrixWorld();
    // the hour of the day
    const D = DAY[i], E = DAY[j], sky = D.sky.clone().lerp(E.sky, f); scene.background = sky; scene.fog.color.copy(sky); scene.fog.near = d + 6; scene.fog.far = d + 105; sun.color.copy(D.sun).lerp(E.sun, f); sun.intensity = lerp(D.k, E.k, f); hemi.intensity = lerp(D.hemi, E.hemi, f); scene.environmentIntensity = lerp(D.env, E.env, f); a.copy(D.dir).lerp(E.dir, f).normalize(); const near = f > 0.5 ? B.c : A.c; sun.target.position.set(near.x, 1, 0); sun.position.copy(sun.target.position).addScaledVector(a, 22); html.style.setProperty('--sky', `#${sky.getHexString()}`); land.tick(look.x, sky, p, camera.position, yaw);
    for (let k = 0; k < N; k++) { const s = stops[k]; if (!s) continue; s.g.visible = k === i || (k === j && f > 0); if (s.g.visible) s.tick?.(t, dt); for (const m of s.marks || []) { const on = s.g.visible && Math.abs(p - k) < 0.12; m.e.style.opacity = on ? 1 : 0; if (on) { b.copy(m.p).add(s.g.position).project(camera); m.e.textContent = m.t(); m.e.style.transform = `translate(${((b.x + 1) / 2 * W).toFixed(1)}px,${((1 - b.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`; } } }
    renderer.render(scene, camera); P.frames = (P.frames || 0) + 1; P.busy = busy; P.tris = renderer.info.render.triangles; if (!shown) { shown = true; html.classList.add('gl-on'); setTimeout(() => { for (let k = 0; k < N; k++) setTimeout(() => { if (!dead && !stops[k]) { get(k); request(); } }, 350 * k); }, 600); }
    if (!reduce || busy || drag) request();
  }
  function request() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  P.where = () => { const k = Math.round(P.p); a.copy(goal[k]?.c || V(0, 0, 0)).project(camera); return [(a.x + 1) / 2 * W, (1 - a.y) / 2 * H]; };
  document.addEventListener('phu', (e) => { if (e.detail === 'free') refit = true; else if (e.detail !== 'p') for (const s of stops) s?.apply?.(P.state); request(); });
  addEventListener('resize', request); document.addEventListener('visibilitychange', () => { last = 0; request(); }); new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = 0; if (seen) request(); }).observe(stage); rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  // drag sideways to look round; up and down still scrolls the page
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, t: performance.now(), v: 0 }; vel = 0; canvas.setPointerCapture?.(e.pointerId); request(); }); canvas.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(), d = -(e.clientX - drag.x) * 0.006; turn += d; drag.v = d / Math.max(0.008, (n - drag.t) / 1000); drag.x = e.clientX; drag.t = n; }); const end = () => { if (drag) { vel = clamp(drag.v, -2.5, 2.5); drag = null; } }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; html.classList.remove('gl-on'); }); request();
}
