/*
 * Ombi (sample brand): a wheat company that stands on one stone hand mill (Three.js r187).
 *
 * The canvas fills the screen and stays there. The seven stops of the page stand round the rim
 * of one big lower stone, and scrolling (or dragging sideways) turns that stone until the next
 * stop faces you. Words sit above the picture and the controls below it, on the same screen, so
 * every tap shows at once.
 *
 * ui.js owns the state (window.OMB) and says "omb" on document when it changes.
 *   p     : where the page is, 0 to 6 (fractions while turning)
 *   free  : for each stop, the part of the screen left free for the picture [x, y, w, h]
 *   state : wheat, day, gap, turns, sift, dish, form, tonnes
 * This file only listens and draws. Everything is built in code: no images or models.
 *
 * Fallbacks: without WebGL a flat drawing follows the same state (ui.js). Reduced motion jumps
 * to the end of every change. Low-power phones (or ?lite) get no shadows, fewer plants, ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute, Fog, Points, PointsMaterial,
  CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, ConeGeometry, LatheGeometry, CircleGeometry, TubeGeometry, IcosahedronGeometry, ShapeGeometry, Shape, RingGeometry,
  CatmullRomCurve3, Vector2, Vector3, Color, MathUtils, PCFShadowMap, Sprite, SpriteMaterial, AdditiveBlending,
  MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide, CanvasTexture, SRGBColorSpace, PMREMGenerator, RepeatWrapping,
  DirectionalLight, HemisphereLight, NeutralToneMapping,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement, O = window.OMB;
const stage = document.getElementById('stage'), canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = ((navigator.hardwareConcurrency || 8) <= 4 && coarse) || (navigator.deviceMemory || 8) <= 3 || /[?&]lite\b/.test(location.search);
const Q = (weak, phone, desk) => (low ? weak : coarse ? phone : desk); // how much to draw

const { lerp, clamp } = MathUtils, PI = Math.PI, TAU = PI * 2;
const V = (x, y, z) => new Vector3(x, y, z), col = (c) => new Color(c), tmp = new Object3D();
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (color, rough = 0.8, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// small seeded random, so the stone looks the same on every visit
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), a), lerp(h(0, 1, 0), h(1, 1, 0), a), b), lerp(lerp(h(0, 0, 1), h(1, 0, 1), a), lerp(h(0, 1, 1), h(1, 1, 1), a), b), c);
}

/* a number that moves towards its target; reduced motion jumps */
const eased = [];
function ease(v, k = 4) { const o = { v, to: v, k }; eased.push(o); return o; }
function runEased(dt) {
  let busy = false;
  for (const o of eased) {
    if (o.v === o.to) continue; busy = true; if (reduce) { o.v = o.to; continue; }
    o.v += o.rate ? Math.sign(o.to - o.v) * Math.min(Math.abs(o.to - o.v), o.rate * dt) : (o.to - o.v) * (1 - Math.exp(-dt * o.k));
    if (Math.abs(o.to - o.v) < 0.0008) o.v = o.to;
  }
  return busy;
}
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const paint = (g, c, f) => { // one colour, or f(x,y,z) -> brightness, as vertex colours
  const n = g.attributes.position.count, a = new Float32Array(n * 3), q = g.attributes.position, k = col(c);
  for (let i = 0; i < n; i++) { const m = f ? f(q.getX(i), q.getY(i), q.getZ(i)) : 1; a[i * 3] = k.r * m; a[i * 3 + 1] = k.g * m; a[i * 3 + 2] = k.b * m; } g.setAttribute('color', new BufferAttribute(a, 3)); return g;
};
const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); return g.applyMatrix4(tmp.matrix); };
const warp = (g, f) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = f(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
const put = (im, i, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); };
const many = (g, m, n, parent) => { const o = new InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; parent.add(o); return o; };

const N = 7, STEP = TAU / N, RS = 7.1, HUB = 3; // stops round the rim, how far out they stand, radius of the upper stone
const GOLD = '#e0a03a', FLOUR = '#f7efdf', COPPER = '#d97f4a';
/* ---------- the stone, its flour, and the hills behind ---------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }

// pitted basalt, tileable: used as relief
const pits = canvasTex(512, 512, (g, S) => {
  const R = rng(4); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { const x = R() * S, y = R() * S, r = 0.6 + Math.pow(R(), 5) * 7, k = R(); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox < -9 || x + ox > S + 9 || y + oy < -9 || y + oy > S + 9) continue; g.fillStyle = k < 0.62 ? `rgba(20,20,20,${0.25 + R() * 0.3})` : `rgba(235,235,235,${0.1 + R() * 0.18})`; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.6 + k * 0.4), k * 6, 0, TAU); g.fill(); } }
}, false);
pits.wrapS = pits.wrapT = RepeatWrapping;
const relief = (n, m = n) => { const t = pits.clone(); t.repeat.set(n, m); t.needsUpdate = true; return t; };

// the face of a millstone: rows of chisel pecks, flour caught in them
function faceTex(S, rad, inner, flour) {
  return canvasTex(S, S, (g) => {
    const R = rng(9), k = S / 2 / rad, c = S / 2; g.fillStyle = '#383d45'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const a = R() * TAU, r = Math.sqrt(R()) * c, z = (10 + R() * 60) * S / 2048; g.fillStyle = R() < 0.5 ? 'rgba(18,20,26,.12)' : 'rgba(120,130,145,.07)'; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, z, 0, TAU); g.fill(); }
    for (let r = inner; r < rad - 0.18; r += 0.26) { const n = Math.round(TAU * r / 0.23); for (let i = 0; i < n; i++) { const a = (i + (Math.round(r / 0.26) % 2) * 0.5 + (R() - 0.5) * 0.25) / n * TAU, rr = r + (R() - 0.5) * 0.05, near = flour * Math.exp(-Math.max(0, r - inner) / 1.5) * (0.5 + R() * 0.7) + (R() < 0.035 ? 0.5 : 0); g.save(); g.translate(c + Math.cos(a) * rr * k, c + Math.sin(a) * rr * k); g.rotate(a); g.fillStyle = 'rgba(12,13,17,.75)'; g.beginPath(); g.ellipse(0, 0, 0.085 * k, 0.036 * k, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,158,170,.32)'; g.beginPath(); g.ellipse(0.012 * k, 0.03 * k, 0.075 * k, 0.012 * k, 0, 0, TAU); g.fill(); if (near > 0.12) { g.fillStyle = `rgba(247,239,223,${Math.min(0.92, near)})`; g.beginPath(); g.ellipse(0, 0, 0.07 * k, 0.028 * k, 0, 0, TAU); g.fill(); } g.restore(); } }
  });
}
// a flat ring or disc with uv from above
function disc(r0, r1, seg = 128) { const g = r0 ? new RingGeometry(r0, r1, seg, 3) : new CircleGeometry(r1, seg); g.rotateX(-PI / 2); return g; }
const discUV = (g, r) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / r / 2, 0.5 + p.getZ(i) / r / 2); return g; };

const uCut = { value: 0 }, uAim = { value: 0 }; // how far the upper stone is opened, and towards whom
function cutaway(m) { // hides a slice of the upper stone, fixed in space while the stone turns under it
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = uCut; s.uniforms.uAim = uAim; s.vertexShader = `varying vec3 vWd;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWd = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = `varying vec3 vWd; uniform float uCut, uAim;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat aa = atan(vWd.x, vWd.z) - uAim; aa = atan(sin(aa), cos(aa)); if (uCut > .001 && abs(aa) < uCut) discard;');
  };
  return m;
}

// a heap that lies in a ring round the upper stone
function ringHeap(r0, r1, h, seg = Q(72, 110, 160)) {
  const g = new BufferGeometry(), M = 9, p = [], ix = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, nx = Math.cos(a), nz = Math.sin(a), w = 0.75 + noise(nx * 3 + 9, nz * 3 + 9, 1) * 0.5; for (let j = 0; j <= M; j++) { const t = j / M, r = lerp(r0, r0 + (r1 - r0) * w, t), y = h * w * Math.pow(Math.sin(PI * Math.pow(t, 0.75)), 1.15) * (0.86 + noise(nx * 14 + 4, nz * 14, t * 5) * 0.28); p.push(nx * r, y, nz * r); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// a heap on a plate
function heap(r, h, seed = 1, seg = 48) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new Vector2(Math.max(0.0001, r * t), h * Math.pow(Math.cos(t * PI / 2), 1.25))); } const g = new LatheGeometry(pts.reverse(), seg); return warp(g, (x, y, z) => { const n = noise(x * 5 + seed * 7, y * 5, z * 5 + seed); return [x * (0.93 + n * 0.14), y * (0.9 + n * 0.2), z * (0.93 + n * 0.14)]; }); }

function world(scene) {
  const base = new Group(); scene.add(base); // everything that turns
  const R = 10, S = Q(1024, 2048, 2048), top = std('#ffffff', 0.86, 0, { map: faceTex(S, R, 3.2, 0.95), bumpMap: relief(26), bumpScale: 1.3 }), side = std('#40454e', 0.9, 0, { bumpMap: relief(40, 3), bumpScale: 2.2 });
  const face = mesh(discUV(disc(0, R - 0.16, 160), R), top, base); face.castShadow = false;
  const prof = [[R - 0.16, 0], [R - 0.05, -0.04], [R, -0.16], [R + 0.03, -0.8], [R - 0.02, -1.9], [R + 0.05, -3.2], [R, -6]].map((q) => new Vector2(...q)); const rim = new LatheGeometry(prof.reverse(), 200); warp(rim, (x, y, z) => { const n = (noise(x * 2.4 + 20, y * 2.4, z * 2.4 + 20) - 0.5) * 0.09 * (y < -0.1 ? 1 : 0.3); const k = 1 + n / R; return [x * k, y, z * k]; }); const wall = mesh(rim, side, base); wall.castShadow = false;
  // loose grain that never made it to the eye of the stone
  const R2 = rng(77), nG = Q(90, 170, 300), gr = many(grainGeo(6, 5), std('#d89a3c', 0.55), nG, base); gr.castShadow = false; const clear = (x, z) => { for (let k = 1; k < N; k++) if (k !== 3 && Math.hypot(x - Math.sin(k * STEP) * RS, z - Math.cos(k * STEP) * RS) < 2.25) return false; return true; }; for (let i = 0; i < nG; i++) { let x, z; do { const a = R2() * TAU, r = 4.2 + R2() * 5.4; x = Math.sin(a) * r; z = Math.cos(a) * r; } while (!clear(x, z)); put(gr, i, x, 0.035, z, 0, R2() * TAU, (R2() - 0.5) * 0.3, 0.085 + R2() * 0.03); }

  // the upper stone
  const hub = new Group(); base.add(hub); const upper = new Group(); hub.add(upper); const H = 0.95, eye = 0.52;
  const um = cutaway(std('#4a505a', 0.88, 0, { bumpMap: relief(9), bumpScale: 2, side: DoubleSide })), us = cutaway(std('#454a54', 0.9, 0, { bumpMap: relief(14, 1), bumpScale: 2.4 }));
  const domed = [[eye, H - 0.1], [eye + 0.14, H + 0.02], [1.3, H + 0.09], [2.3, H + 0.06], [HUB - 0.16, H - 0.05], [HUB - 0.02, H - 0.2]].map((q) => new Vector2(...q)); mesh(new LatheGeometry(domed, 96), um, upper);
  mesh(new LatheGeometry([[HUB - 0.02, H - 0.2], [HUB + 0.02, H * 0.5], [HUB - 0.02, 0.05]].reverse().map((q) => new Vector2(...q)), 120), us, upper); mesh(new LatheGeometry([[eye, 0.03], [eye, H - 0.1]].reverse().map((q) => new Vector2(...q)), 40), cutaway(std('#2b2f36', 0.95, 0, { side: DoubleSide })), upper);
  // two carved rings on top, filled with flour
  for (const r of [1.15, 2.62]) { const m = mesh(new TorusGeometry(r, 0.022, 6, 100), cutaway(std('#cfc7b6', 0.95)), upper, 0, H + (r < 2 ? 0.085 : 0.012), 0); m.rotation.x = PI / 2; m.castShadow = false; }
  const wood = std('#a5642f', 0.6), peg = mesh(new LatheGeometry([[0.001, 1.32], [0.1, 1.3], [0.17, 1.2], [0.13, 1.02], [0.12, 0.3], [0.15, 0], [0.15, -0.2]].map((q) => new Vector2(...q)), 20), wood, upper, 0, H, -2.05); const band = mesh(new CylinderGeometry(0.165, 0.175, 0.1, 20), std(COPPER, 0.3, 0.9), upper, 0, H + 0.08, -2.05); band.castShadow = false;
  const pile = mesh(at(heap(0.46, 0.34, 3), 0, 0, 0), std('#d89a3c', 0.6), hub, 0, H - 0.14, 0); const pg = many(grainGeo(7, 5), std('#e2a545', 0.5), 60, hub); for (let i = 0; i < 60; i++) { const a = R2() * TAU, r = Math.sqrt(R2()) * 0.42; put(pg, i, Math.sin(a) * r, H - 0.12 + 0.34 * Math.cos(r / 0.46 * 1.5), Math.cos(a) * r, R2(), R2() * TAU, R2(), 0.1); }
  const flour = mesh(ringHeap(HUB - 0.12, HUB + 0.95, 0.34), std(FLOUR, 0.95), hub);

  // the ground and the flat-topped hills west of Nashik
  const land = new Mesh(new CircleGeometry(160, 48), new MeshBasicMaterial({ color: 0x888888 })); land.rotation.x = -PI / 2; land.position.y = -6; scene.add(land);
  const hills = [ // each hill: where, half width, height, how wide the foot spreads
    [66, 0.8, [[-0.62, 0.13, 10, 0.2], [-0.2, 0.04, 11.4, 0.16], [0.24, 0.07, 10.6, 0.2], [0.62, 0.16, 9.4, 0.2]]], [92, 0.42, [[-0.78, 0.2, 11.6, 0.2], [-0.06, 0.07, 12.8, 0.18], [0.1, 0.02, 14.8, 0.1], [0.42, 0.1, 12.4, 0.2]]]].map(([r, k, L], q) => {
    const n = 420, p = [], ix = [], a0 = 1.35, rise = (a) => { let y = 4 + noise(a * 9, q) * 1.6; for (const [c, w, h, foot] of L) { const d = Math.abs(a - c) - w * (0.93 + noise(a * 40, q) * 0.14); y = Math.max(y, d < 0 ? h - noise(a * 26 + 3, q) * 0.7 : d < 0.012 ? lerp(h, h * 0.8, d / 0.012) : h * 0.8 * Math.pow(Math.max(0, 1 - (d - 0.012) / foot), 1.5)); } return y + noise(a * 60, q + 4) * 0.35; };
    for (let i = 0; i <= n; i++) { const a = lerp(-a0, a0, i / n), y = -6 + rise(a); p.push(Math.sin(a) * r, -7, -Math.cos(a) * r, Math.sin(a) * r, y, -Math.cos(a) * r); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); const m = new Mesh(g, new MeshBasicMaterial({ color: 0x888888, fog: false, side: DoubleSide })); m.k = k; scene.add(m); return m;
  });
  // the other stars, seen only at night
  const sp = [], R3 = rng(31); for (let i = 0; i < 420; i++) { const a = (R3() - 0.5) * 2.6, e = 0.03 + R3() * 0.75; sp.push(Math.sin(a) * Math.cos(e) * 130, Math.sin(e) * 130 - 6, -Math.cos(a) * Math.cos(e) * 130); } const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); const stars = new Points(sg, new PointsMaterial({ color: 0xdfeaff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
  const dark = col('#04151a'), c = new Color(); return { base, hub, upper, flour, face, pile: [pile, pg], H,
    tick(sky, night) { land.material.color.copy(sky).lerp(dark, 0.34); hills.forEach((m) => m.material.color.copy(c.copy(sky).lerp(dark, 0.42 * m.k))); stars.material.opacity = night; stars.visible = night > 0.01; } };
}
/* ---------- wheat: one grain, one ear, one plant ---------- */
function grainGeo(a = 12, b = 9) { const g = new SphereGeometry(1, a, b); return warp(g, (x, y, z) => { const t = 1 - Math.pow(Math.abs(x), 3) * 0.12, cr = z > 0 ? 0.34 * Math.exp(-(y * y) / 0.05) * (1 - x * x) : 0; return [x * 1, y * 0.48 * t, (z - cr) * 0.44 * t]; }); }

// a pointed husk, base at 0, along +y
const huskGeo = (a, b) => { const g = new SphereGeometry(1, a, b); return warp(g, (x, y, z) => { const t = (y + 1) / 2, w = Math.pow(Math.sin(PI * Math.pow(clamp(t, 0.0001, 0.9999), 0.72)), 0.85) * (1 - t * 0.12), l = Math.hypot(x, z) || 1; return [x / l * w * 0.3 * (l > 0.001 ? 1 : 0), t, z / l * w * 0.23 * (l > 0.001 ? 1 : 0)]; }); };

/* An ear of wheat along +y, `len` long. Bread wheat is looser; durum is dense with long dark awns. */
function earGeo({ nodes = 18, len = 2.4, awn = 1, durum = false, a = 9, b = 7, bend = 0.25, base = '#e3a63f', tip = '#f3cf78', beard = '#eec06a', aw = 3, seed = 5 } = {}) {
  const R = rng(seed), parts = [], H = huskGeo(a, b), B = col(base), T = col(tip), gap = len / nodes; parts.push(paint(at(new CylinderGeometry(0.018 * len, 0.03 * len, len, 6, 6), 0, len / 2 - 0.02, 0), '#c98f35'));
  for (let i = 0; i < nodes; i++) {
    const t = i / (nodes - 1), y = i * gap, side = i % 2 ? 1 : -1, s = gap * (durum ? 3.1 : 3.25) * (0.72 + 0.42 * Math.sin(PI * clamp(t * 0.82 + 0.16, 0, 1))), wide = durum ? 0.95 : 0.78;
    for (const f of i === nodes - 1 ? [0] : [-1, 1, 0]) {
      const out = side * (f ? 0.36 : 0.5) * (durum ? 0.78 : 1), sw = f * 0.4 + (R() - 0.5) * 0.08, sx = side * (f ? 0.1 : 0.17) * s * 0.62, sz = f * 0.13 * s; const rx = sw, rz = -out + (R() - 0.5) * 0.06;
      const h = paint(H.clone(), '#ffffff', (x, q, z) => 1), cc = h.attributes.color, pp = h.attributes.position, m = 0.9 + R() * 0.16; for (let v = 0; v < cc.count; v++) { const q = pp.getY(v), k = B.clone().lerp(T, smooth(0.1, 0.95, q)).multiplyScalar(m * (0.62 + 0.42 * smooth(0, 0.35, q))); cc.setXYZ(v, k.r, k.g, k.b); }
      parts.push(at(h, sx, y, sz, rx, 0, rz, [s * wide, s, s * wide]));
      if (awn && (f || R() < 0.75)) { const l = awn * len * (0.36 + R() * 0.12) * (0.7 + 0.45 * t), g = new CylinderGeometry(0.0012 * len, 0.0052 * len, l, aw, 4, true); g.translate(0, l / 2, 0); warp(g, (x, yy, z) => [x - side * 0.07 * l * Math.pow(yy / l, 2), yy, z]); paint(g, beard, (x, yy) => 0.8 + 0.35 * yy / l); tmp.position.set(0, s * 0.93, 0); const e = at(g, 0, s * 0.93, 0, f * 0.1, 0, side * 0.16); parts.push(at(e, sx, y, sz, rx * 0.75, 0, rz * 0.72)); }
    }
  }
  const g = join(parts); return bend ? bent(g, bend / len) : g;
}
// lean the whole thing over, more towards the tip
function bent(g, k) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.max(0, y) * k, r = 1 / k, c = Math.cos(a), s = Math.sin(a); p.setXY(i, r - (r - x) * c, y > 0 ? (r - x) * s : y); const nx = n.getX(i), ny = n.getY(i); n.setXY(i, nx * c + ny * s, -nx * s + ny * c); } return g; }
const earMat = () => std('#ffffff', 0.55, 0, { vertexColors: true, envMapIntensity: 0.9 });

// a long leaf that rises and hangs over
function leafGeo(l, w, droop, seg = 7) { const p = [], ix = []; for (let i = 0; i <= seg; i++) { const t = i / seg, a = t * droop, x = l * (Math.sin(a) / droop * 0.9), y = l * (droop > 0.01 ? (1 - Math.cos(a)) / -droop + t * 0.95 : t), q = w * Math.sin(PI * Math.pow(clamp(t * 0.94 + 0.06, 0, 1), 0.6)); p.push(x, y, -q, x, y + q * 0.25, 0, x, y, q); if (i < seg) { const b = i * 3; ix.push(b, b + 1, b + 3, b + 3, b + 1, b + 4, b + 1, b + 2, b + 4, b + 4, b + 2, b + 5); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
/* ---------- stops 0 to 2: the ear, the names, the star ---------- */
function stopEar(g) {
  const ear = new Group(); g.add(ear); const e = mesh(earGeo({ nodes: 20, len: 2.7, a: Q(9, 12, 16), b: Q(7, 9, 12), awn: 1, bend: 0.42, aw: 4 }), earMat(), ear, 0, 0.62, 0);
  mesh(bent(at(new CylinderGeometry(0.05, 0.06, 1, 8, 4), 0, 0.18, 0), 0.01), std('#c58c33', 0.6), ear); const l = mesh(leafGeo(1.5, 0.1, 1.7, 12), std('#d3a243', 0.7, 0, { side: DoubleSide }), ear, 0, 0.12, 0); l.rotation.y = 2.5; const l2 = mesh(leafGeo(1.25, 0.085, 1.9, 12), std('#b9bd55', 0.7, 0, { side: DoubleSide }), ear, 0, -0.1, 0); l2.rotation.y = -0.6;
  ear.position.set(-0.32, -0.05, 0); ear.rotation.set(0, 0.35, 0.05);
  // fallen grain round the foot
  const R = rng(12), n = Q(60, 90, 130), k = many(grainGeo(Q(8, 10, 14), Q(6, 8, 10)), std('#dc9f41', 0.5), n, g); for (let i = 0; i < n; i++) { const a = R() * TAU, r = 0.22 + Math.pow(R(), 0.7) * 1.7; put(k, i, Math.sin(a) * r * 1.15, 0.055 + (r < 0.6 ? R() * 0.1 : 0), Math.cos(a) * r * 0.8, (R() - 0.5) * 0.7, R() * TAU, (R() - 0.5) * 0.3, 0.115 + R() * 0.03); }
  return { box: { w: 3.0, h: 3.75, c: [0.05, 1.78, 0], depth: 0.6, yaw: -0.2, pitch: 0.125 }, tick(t) { if (!reduce) { e.rotation.z = Math.sin(t * 0.9) * 0.018; e.rotation.x = Math.sin(t * 0.7 + 1) * 0.02; } } };
}

/* Nashik district as a slab of land, west on the left. Drawn by eye from a map, not surveyed. */
const PLACE = { trimbak: [-1.62, 0.62], panchavati: [-0.32, 0.36], tapovan: [0.14, 0.5], godavari: [0.86, 0.5], kadava: [0.42, -0.42], niphad: [1.3, 0.02] };
function stopNames(g) {
  const W = 4.3, D = 2.5, gx = Q(56, 86, 120), gz = Q(34, 52, 70);
  const goda = new CatmullRomCurve3([[-1.86, 0.52], [-1.62, 0.62], [-1.2, 0.5], [-0.86, 0.28], [-0.32, 0.36], [0.14, 0.5], [0.5, 0.44], [0.86, 0.5], [1.34, 0.4], [1.75, 0.5], [2.15, 0.44]].map((q) => V(q[0], 0, q[1]))), kad = new CatmullRomCurve3([[-0.95, -1.02], [-0.5, -0.86], [0.0, -0.62], [0.42, -0.42], [0.86, -0.2], [1.1, 0.16], [1.36, 0.4]].map((q) => V(q[0], 0, q[1])));
  const gp = goda.getSpacedPoints(90), kp = kad.getSpacedPoints(60), near = (P, x, z) => { let d = 9; for (const q of P) d = Math.min(d, (q.x - x) ** 2 + (q.z - z) ** 2); return Math.sqrt(d); };
  const height = (x, z) => { // Sahyadri in the west with flat tops, open black-soil plain in the east
    const west = smooth(-0.55, -1.75, x + Math.sin(z * 2.1) * 0.22), n = noise(x * 1.9 + 7, z * 1.9 + 3), m = noise(x * 5 + 2, z * 5 + 8), north = smooth(-0.62, -1.15, z) * smooth(1.6, 0.4, x) * 0.6, k = Math.max(west, north); const mesa = smooth(0.4, 0.47, n) * 0.42 + smooth(0.56, 0.61, n) * 0.38; let y = 0.2 + k * (0.1 + mesa) + m * 0.035 * (0.4 + k); y -= 0.1 * Math.exp(-((near(gp, x, z) / 0.1) ** 2)) + 0.075 * Math.exp(-((near(kp, x, z) / 0.08) ** 2)); return Math.max(0.07, y); };
  const f = new PlaneGeometry(W, D, gx, gz); f.rotateX(-PI / 2); const q = f.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, height(q.getX(i), q.getZ(i))); f.computeVertexNormals(); const slab = new Group(); g.add(slab); const TW = Q(384, 640, 900), TH = Math.round(TW * D / W), pic = canvasTex(TW, TH, (x2, w, h) => { // fields, hedges, scrub and bare rock, painted from above
    const im = x2.createImageData(w, h), cr = ['#dca63f', '#e6bb58', '#6c9a3c', '#54823a', '#3a3432', '#8a9f45', '#c98f3c'].map((s) => new Color(s).convertLinearToSRGB()), rock = new Color('#86583a').convertLinearToSRGB(), grass = new Color('#7f9a4a').convertLinearToSRGB(), hedge = new Color('#2e4a2a').convertLinearToSRGB(), t = new Color();
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i / w - 0.5) * W, z = (j / h - 0.5) * D, y = height(x, z), sl = Math.hypot(height(x + 0.03, z) - y, height(x, z + 0.03) - y) / 0.03, hilly = Math.max(smooth(0.3, 0.42, y), smooth(0.5, 1.1, sl)); const wob = noise(x * 1.3 + 4, z * 1.3) * 0.9, u = (x + z * 0.3 + wob) * 4.6, v0 = (z - x * 0.18 + wob * 0.6) * 5.4, cu = Math.floor(u), v = v0 + hash(cu, 2, 5) * 0.8, cv = Math.floor(v), e = Math.min(u - cu, 1 - u + cu, v - cv, 1 - v + cv), r = hash(cu, cv, 9); t.copy(cr[Math.floor(r * 6.99)]).multiplyScalar(0.92 + 0.12 * (Math.floor((r > 0.5 ? u : v) * 9) % 2) + (hash(i, j, 1) - 0.5) * 0.08); if (e < 0.05) t.lerp(hedge, 0.75); if (hilly > 0) { const g2 = grass.clone().lerp(rock, smooth(0.35, 1.0, sl)).multiplyScalar(0.8 + noise(x * 14, z * 14) * 0.4); t.lerp(g2, hilly); } const k = (j * w + i) * 4; im.data[k] = t.r * 255; im.data[k + 1] = t.g * 255; im.data[k + 2] = t.b * 255; im.data[k + 3] = 255; } x2.putImageData(im, 0, 0); });
  mesh(f, std('#ffffff', 0.92, 0, { map: pic }), slab);
  // cut sides of the slab
  const edge = (n, P) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const [x, z] = P(i / n); p.push(x, 0, z, x, height(x, z), z); if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const e = new BufferGeometry(); e.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); e.setIndex(ix); e.computeVertexNormals(); mesh(e, std('#5a4334', 0.95, 0, { side: DoubleSide }), slab); }; edge(gx, (t) => [lerp(-W / 2, W / 2, t), D / 2]); edge(gx, (t) => [lerp(-W / 2, W / 2, t), -D / 2]); edge(gz, (t) => [-W / 2, lerp(-D / 2, D / 2, t)]); edge(gz, (t) => [W / 2, lerp(-D / 2, D / 2, t)]);
  const river = (P, w) => { const p = [], ix = []; P.forEach((v, i) => { const u = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), y = Math.min(height(v.x, v.z), height(v.x + u.z * w, v.z - u.x * w), height(v.x - u.z * w, v.z + u.x * w)) + 0.02; p.push(clamp(v.x - u.z * w, -W / 2, W / 2), y, v.z + u.x * w, clamp(v.x + u.z * w, -W / 2, W / 2), y, v.z - u.x * w); if (i < P.length - 1) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }); const e = new BufferGeometry(); e.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); e.setIndex(ix); e.computeVertexNormals(); const m = mesh(e, std('#4fb4d8', 0.18, 0.1, { side: DoubleSide, emissive: '#2aa7e0', emissiveIntensity: 0.15 }), slab); m.castShadow = false; return m; };
  const rg = river(gp.filter((v) => Math.abs(v.x) <= W / 2), 0.052), rk = river(kp, 0.04);
  // the five ears, each a little different, and the research station at Niphad
  const kinds = { trimbak: [false, '#dfa03a', '#f3cd74', '#edc268', 1, 17], panchavati: [true, '#b9742b', '#e0a24a', '#3c2c22', 1.25, 17], tapovan: [false, '#ecbb57', '#fae3a0', '#f4d68c', 0.85, 20], godavari: [true, '#d48f2c', '#f2bf55', '#5b4027', 1.3, 21], kadava: [false, '#c98b3b', '#eabf72', '#d9a95a', 1.05, 15] }, ears = {};
  for (const [k, v] of Object.entries(kinds)) { const [x, z] = PLACE[k], o = new Group(); o.position.set(x, height(x, z), z); g.add(o); mesh(new CylinderGeometry(0.018, 0.024, 0.5, 6), std('#c99a3c', 0.6), o, 0, 0.25, 0); mesh(earGeo({ nodes: v[5], len: 1.25, durum: v[0], base: v[1], tip: v[2], beard: v[3], awn: v[4], a: Q(6, 8, 10), b: Q(5, 6, 8), bend: v[0] ? 0.12 : 0.3, seed: v[5] + x * 10 }), earMat(), o, 0, 0.46, 0); o.rotation.y = 0.4; o.e = ease(0, 6); const dot = mesh(new CylinderGeometry(0.075, 0.075, 0.03, 20), std('#fff6e2', 0.6), g, x, height(x, z) + 0.02, z); o.dot = dot; o.key = k; ears[k] = o; }
  const [nx, nz] = PLACE.niphad, hut = new Group(); hut.position.set(nx, height(nx, nz), nz); g.add(hut); mesh(new BoxGeometry(0.3, 0.13, 0.16), std('#f4ead6', 0.9), hut, 0, 0.065, 0); const roof = mesh(new CylinderGeometry(0.13, 0.13, 0.34, 3), std('#b8502f', 0.8), hut, 0, 0.17, 0); roof.rotation.set(PI / 2, 0, PI / 2); roof.scale.set(1, 1, 0.55);
  let pick = 'trimbak'; return { box: { w: 4.45, h: 2.75, c: [0, 0.92, 0.1], depth: 1.2, yaw: 0.0, pitch: 0.46 },
    marks: [{ p: V(0, 0, 0), t: () => O.name(pick), up: true }, { p: V(nx, height(nx, nz) + 0.42, nz), t: () => O.name('niphad'), soft: true }],
    apply(s) { pick = s.wheat; for (const k in ears) ears[k].e.to = k === pick ? 1 : 0; const [x, z] = PLACE[pick]; this.marks[0].p.set(x, height(x, z) - 0.02, z + 0.24); },
    tick() { for (const k in ears) { const o = ears[k], e = o.e.v; o.scale.setScalar(Math.max(0.0001, e)); o.visible = e > 0.01; o.dot.scale.setScalar(1 + e * 0.6); } rg.material.emissiveIntensity = 0.15 + ears.godavari.e.v * 0.9; rk.material.emissiveIntensity = 0.15 + ears.kadava.e.v * 0.9; } };
}

/* Where Chitra stands over Nashik at five in the morning, worked out from its position (13h25m, -11.16 deg) for 20.0 N 73.79 E.
   Day 0 is 15 November 2026. Returns [azimuth, altitude] in radians, azimuth from north through east. */
function chitra(day) { const J = (Date.UTC(2026, 10, 14, 23, 30) - Date.UTC(2000, 0, 1, 12)) / 864e5 + day, h = MathUtils.degToRad(280.46061837 + 360.98564736629 * J + 73.79 - 201.298), la = MathUtils.degToRad(20), de = MathUtils.degToRad(-11.161); return [Math.atan2(-Math.cos(de) * Math.sin(h), Math.sin(de) * Math.cos(la) - Math.cos(de) * Math.cos(h) * Math.sin(la)), Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(h))]; }
O.chitra = chitra;
function stopStar(g) {
  const soil = mesh(warp(at(new CylinderGeometry(1.72, 1.8, 0.2, 60, 5), 0, 0.08, 0, 0, 0, 0, [1, 1, 0.62]), (x, y, z) => [x, y + (y > 0.1 ? Math.sin(z * 17) * 0.035 + noise(x * 6, z * 6) * 0.05 : 0), z]), std('#4a3528', 0.97), g);
  const n = Q(54, 90, 150), R = rng(5), P = []; for (let i = 0; i < n; i++) { const a = R() * TAU, r = Math.sqrt(R()); const x = Math.cos(a) * r * 1.5, z = Math.round((Math.sin(a) * r * 0.9) / 0.185) * 0.185; P.push([x, z, 0.85 + R() * 0.3, R() * TAU, (R() - 0.5) * 0.12]); }
  const blade = join([0, 1, 2, 3, 4].map((i) => at(leafGeo(0.5, 0.017, 1.15 + i * 0.12, 5), 0, 0.02 + i * 0.13, 0, 0, i * 2.4, 0, 1 - i * 0.08))); const stem = new CylinderGeometry(0.008, 0.013, 1, 5); stem.translate(0, 0.5, 0);
  const leafM = std('#6fae3f', 0.75, 0, { side: DoubleSide }), stemM = std('#83b04a', 0.7), earM = earMat(), L = many(blade, leafM, n, g), S = many(stem, stemM, n, g), E = many(earGeo({ nodes: 11, len: 0.34, a: 5, b: 4, awn: 1.1, aw: 3, bend: 0.2, base: '#ffffff', tip: '#ffffff', beard: '#ffffff' }), earM, n, g);
  const day = ease(0, 5), green = col('#7fb545'), gold = col('#e3ac45'), straw = col('#cfa04a'), leaf = col('#5fa23a'), c = new Color(); let was = -1;
  function grow(d) { const h = 0.04 + 0.92 * smooth(3, 66, d), out = smooth(50, 62, d), ripe = smooth(74, 104, d); P.forEach(([x, z, s, a, w], i) => { const y = h * s; put(L, i, x, 0.18, z, w, a, 0, [Math.max(0.05, h * 1.05) * s, y * 0.95, Math.max(0.05, h * 1.05) * s]); put(S, i, x, 0.18, z, w, a, w, [1, y, 1]); put(E, i, x - Math.sin(w) * y, 0.18 + Math.cos(w) * y * 0.99, z + Math.sin(w) * y, w, a, w + ripe * 0.22, Math.max(0.0001, out * (0.8 + ripe * 0.25))); }); for (const m of [L, S, E]) m.instanceMatrix.needsUpdate = true; leafM.color.copy(c.copy(leaf).lerp(straw, ripe)); stemM.color.copy(c.copy(green).lerp(straw, ripe)); earM.color.copy(c.copy(green).lerp(gold, ripe)); }
  // the star and the way it goes, looking south: east is on the left
  const sky = new Group(); sky.position.set(0, 1.0, -3.3); g.add(sky); const rad = 2.75, pos = (d) => { const [az, al] = chitra(d), b = az - PI; return V(Math.sin(b) * Math.cos(al) * rad * 0.86, Math.sin(al) * rad, 0); };
  const pathM = new MeshBasicMaterial({ color: 0xf6d98a, fog: false }), way = new InstancedMesh(new SphereGeometry(0.021, 8, 6), pathM, 36); for (let i = 0; i < 36; i++) { const p = pos(i * 3); put(way, i, p.x, p.y, p.z, 0, 0, 0, i % 5 ? 0.75 : 1.5); } way.frustumCulled = false; sky.add(way);
  const glowT = canvasTex(256, 256, (x, w) => { const r = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.09, 'rgba(225,238,255,.95)'); r.addColorStop(0.2, 'rgba(150,190,255,.35)'); r.addColorStop(1, 'rgba(120,170,255,0)'); x.fillStyle = r; x.fillRect(0, 0, w, w); x.globalCompositeOperation = 'lighter'; for (const [a, b] of [[w * 0.5, 2.2], [2.2, w * 0.5]]) { x.fillStyle = 'rgba(215,232,255,.55)'; x.beginPath(); x.ellipse(w / 2, w / 2, a, b, 0, 0, TAU); x.fill(); } });
  const star = new Sprite(new SpriteMaterial({ map: glowT, blending: AdditiveBlending, depthWrite: false, fog: false })); sky.add(star); const spot = V(0, 0, 0);
  return { box: { w: 4.5, h: 3.75, c: [0, 1.7, -0.6], depth: 1.4, yaw: 0, pitch: 0.085 },
    marks: [{ p: spot, t: () => O.name('chitra'), right: true }, { p: V(-1.95, 1.02, -3.3), t: () => O.name('east'), soft: true }, { p: V(1.95, 1.02, -3.3), t: () => O.name('west'), soft: true }],
    apply(s) { day.to = s.day; if (O.sliding) day.v = s.day; }, tick(t) { if (day.v !== was) { was = day.v; grow(was); const p = pos(was); star.position.copy(p); spot.copy(p).add(sky.position); spot.y += 0.26; } star.scale.setScalar(0.95 + (reduce ? 0 : Math.sin(t * 5) * 0.03 + Math.sin(t * 13) * 0.02)); } };
}
/* ---------- stops 3 to 6: the mill, the sieve, the kitchen, the sacks ---------- */
const GRIND = { lapsi: ['#c98f3f', 0.17, 0.62], rava: ['#eccb80', 0.07, 0.24], atta: ['#eadbbd', 0.0, 0.07] }; // colour, extra gap, size of the pieces at the rim

function stopMill(g, land) { // this one is the hub of the stone itself
  const spin = (land.spin = ease(0, 1)); spin.rate = 3.6; const lift = ease(0.07, 5), open = ease(0, 5), heapH = ease(0.6, 3), tint = col(GRIND.rava[0]), want = tint.clone(), A = 0.62;
  const R = rng(3), n = Q(420, 800, 1400), bits = many(new IcosahedronGeometry(1, 0), std('#ffffff', 0.7), n, g); bits.castShadow = false; const B = Array.from({ length: n }, () => [(R() * 2 - 1) * (A - 0.02), Math.sqrt(lerp(0.36, 9.2, R())), R() * TAU, R() * TAU, R()]);
  // powder under the grain, inside the opened slice
  const film = mesh((() => { const p = [], ix = [], M = 26, K = 22; for (let i = 0; i <= K; i++) for (let j = 0; j <= M; j++) { const a = lerp(-A, A, i / K), r = lerp(0.56, HUB + 0.02, j / M); p.push(Math.sin(a) * r, 0.022 + noise(a * 20 + 9, r * 9) * 0.03 * smooth(0.6, 2.4, r), Math.cos(a) * r); if (i < K && j < M) { const b = i * (M + 1) + j; ix.push(b, b + 1, b + M + 1, b + M + 1, b + 1, b + M + 2); } } const f = new BufferGeometry(); f.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); f.setIndex(ix); f.computeVertexNormals(); return f; })(), std(FLOUR, 0.95, 0, { side: DoubleSide }), g); film.castShadow = false;
  // the two cut faces of the upper stone
  const prof = new Shape(); [[0.52, 0.03], [HUB - 0.02, 0.05], [HUB + 0.02, land.H * 0.5], [HUB - 0.02, land.H - 0.2], [HUB - 0.16, land.H - 0.05], [2.3, land.H + 0.06], [1.3, land.H + 0.09], [0.66, land.H + 0.02], [0.52, land.H - 0.1]].forEach((q, i) => prof[i ? 'lineTo' : 'moveTo'](...q)); const capM = std('#6a7280', 0.95, 0, { side: DoubleSide, bumpMap: relief(0.9), bumpScale: 2.2 }), caps = [-1, 1].map((s) => { const m = mesh(new ShapeGeometry(prof), capM, g); m.s = s; return m; });
  // coarse pieces lying on the heap round the stone
  const nC = Q(260, 480, 900), crumbs = many(new IcosahedronGeometry(1, 0), std('#ffffff', 0.7), nC, g); crumbs.castShadow = false; const C = Array.from({ length: nC }, () => [R() * TAU, R(), R() * TAU, R()]); const c = new Color();
  let gap = '', sizeTo = 0; const size = ease(0.24, 5); land.flour.geometry.computeBoundingBox();
  function lay() { const gold = col('#dc9c3e'); B.forEach(([a, r, q, w, k], i) => { const t = smooth(0.7, 2.7, r), whole = 0.105, s = whole * lerp(1, size.v, t) * (0.75 + k * 0.5), y = 0.03 + s * 0.45; put(bits, i, Math.sin(a) * r, y, Math.cos(a) * r, q, w, k * 6, [s * lerp(1, 1, t), s * lerp(0.5, 0.8, t), s * lerp(0.48, 0.85, t)]); bits.setColorAt(i, c.copy(gold).lerp(tint, t * 0.92).multiplyScalar(0.86 + k * 0.28)); });
    C.forEach(([a, t, q, k], i) => { const r = HUB + 0.1 + t * 0.78, s = 0.105 * size.v * (0.7 + k * 0.6), y = 0.34 * heapH.v * Math.pow(Math.sin(PI * Math.pow(clamp((r - HUB + 0.12) / 1.07, 0, 1), 0.75)), 1.1) + 0.02; put(crumbs, i, Math.sin(a) * r, y, Math.cos(a) * r, q, k * 6, a, size.v < 0.1 ? 0.0001 : s); crumbs.setColorAt(i, c.copy(tint).multiplyScalar(0.84 + k * 0.32)); });
    for (const m of [bits, crumbs]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } film.material.color.copy(tint).lerp(col(FLOUR), 0.45); land.flour.material.color.copy(tint).lerp(col(FLOUR), 0.35); land.flour.scale.y = heapH.v; }
  let was = 0, first = true, seenT = O.state.turns; return { hub: true, box: { w: 5.3, h: 3.05, c: [0, 0.72, 0.8], depth: 1.4, yaw: 0, pitch: 0.5 },
    marks: [],
    apply(s) { const k = GRIND[s.gap]; want.set(k[0]); lift.to = k[1]; size.to = sizeTo = k[2]; if (s.turns !== seenT) { if (!O.byHand) spin.to = Math.max(spin.to, spin.v) + TAU * (s.turns - seenT); seenT = s.turns; } heapH.to = 0.55 + Math.min(1.1, s.turns * 0.16); if (first) { first = false; tint.copy(want); size.v = size.to; lift.v = lift.to; heapH.v = heapH.to; } },
    // the stone closes while it turns and opens when it stops, to show what happened inside
    tick(t, dt, near) { const turning = Math.abs(spin.to - spin.v) > 0.05 || O.grind; open.to = near > 0.5 && !turning ? A : 0; tint.lerp(want, reduce ? 1 : 1 - Math.exp(-dt * 5)); uCut.value = open.v; uAim.value = 0; const show = open.v > 0.02; bits.visible = film.visible = show; caps.forEach((m) => { m.visible = show; m.rotation.y = m.s * open.v - PI / 2; m.position.y = land.upper.position.y; }); land.upper.position.y = lift.v + (turning && !reduce ? Math.sin(t * 40) * 0.004 : 0); const now = size.v + heapH.v * 3 + tint.r * 7 + tint.b * 5; if (Math.abs(now - was) > 0.0005) { was = now; lay(); } } };
}

const parat = (r, d = 0.16) => new LatheGeometry([[0.001, 0], [r * 0.9, 0], [r * 0.97, d * 0.25], [r, d], [r + 0.05, d + 0.015], [r + 0.045, d + 0.035], [r - 0.02, d + 0.02], [r * 0.95, d * 0.32], [r * 0.88, 0.02], [0.001, 0.02]].map((q) => new Vector2(...q)), 72);
const copper = () => std(COPPER, 0.34, 0.82, { envMapIntensity: 1.7, side: DoubleSide });

function stopSieve(g) {
  mesh(parat(1.35, 0.2), copper(), g, -0.62, 0.02, 0); mesh(parat(0.62, 0.14), copper(), g, 1.42, 0.02, 0.25);
  const fl = mesh(heap(1.08, 1, 2, 64), std(FLOUR, 0.96), g, -0.62, 0.04, 0), br = mesh(heap(0.5, 1, 5, 40), std('#a8662d', 0.95), g, 1.42, 0.05, 0.25); const R = rng(8), nF = Q(120, 220, 360), flakes = many(new CylinderGeometry(1, 0.8, 0.16, 6), std('#ffffff', 0.85), nF, g); flakes.castShadow = false; const F = Array.from({ length: nF }, () => [R() * TAU, Math.sqrt(R()), R() * 6, R(), R() * 6]), c = new Color(); F.forEach((f, i) => flakes.setColorAt(i, c.set(f[3] < 0.5 ? '#b5722f' : '#d09a52').multiplyScalar(0.8 + f[3] * 0.4)));
  // the sieve: a wooden hoop with a net, hung over the plate
  const sv = new Group(); g.add(sv); sv.position.set(-0.62, 1.72, 0); const hoop = mesh(new LatheGeometry([[0.98, 0], [1.02, 0], [1.03, 0.4], [0.97, 0.4], [0.98, 0]].map((q) => new Vector2(...q)), 72), std('#b87a3c', 0.6, 0, { side: DoubleSide }), sv); mesh(new TorusGeometry(1.03, 0.025, 8, 72), copper(), sv, 0, 0.06, 0).rotation.x = PI / 2;
  const net = canvasTex(512, 512, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = 'rgba(232,236,240,.95)'; x.lineWidth = 2.6; for (let i = 0; i <= w; i += 11) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, w); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } }); const nm = new Mesh(new CircleGeometry(0.98, 48), std('#ffffff', 0.4, 0.5, { map: net, transparent: true, side: DoubleSide, alphaTest: 0.2 })); nm.rotation.x = -PI / 2; nm.position.y = 0.03; nm.receiveShadow = true; sv.add(nm);
  const nT = Q(90, 170, 260), over = many(new CylinderGeometry(1, 0.8, 0.2, 6), std('#ffffff', 0.85), nT, sv); over.castShadow = false; const T = Array.from({ length: nT }, () => [R() * TAU, Math.sqrt(R()) * 0.9, R() * 6, R()]); T.forEach((f, i) => over.setColorAt(i, c.set(f[3] < 0.55 ? '#a9642a' : '#d8a45c').multiplyScalar(0.8 + f[3] * 0.4)));
  const nP = Q(120, 260, 420), fall = many(new SphereGeometry(1, 5, 4), std('#fffaf0', 0.9), nP, g); fall.castShadow = fall.receiveShadow = false; const Fp = Array.from({ length: nP }, () => [R() * TAU, Math.sqrt(R()) * 0.82, R(), 0.8 + R() * 0.6]);
  const sift = ease(0, 5), shake = ease(0, 3), whole = col('#d9b98a'), white = col('#fffaf0'), oldS = { v: -1 }; let last = 0;
  return { box: { w: 4.3, h: 2.75, c: [0.12, 1.1, 0.1], depth: 1.2, yaw: 0.0, pitch: 0.4 },
    marks: [{ p: V(-0.62, 0.3, 1.42), t: () => O.kg.flour() }, { p: V(1.42, 0.24, 0.98), t: () => O.kg.bran() }],
    apply(s) { if (s.sift !== last) { shake.v = 1; shake.to = 0; last = s.sift; } sift.to = s.sift; },
    tick(t) { const q = sift.v / 280, w = shake.v; sv.position.x = -0.62 + (reduce ? 0 : Math.sin(t * 22) * 0.12 * w); sv.rotation.z = reduce ? 0 : Math.sin(t * 22 + 1) * 0.03 * w;
      if (oldS.v !== sift.v) { oldS.v = sift.v; const f = Math.cbrt(1 - sift.v / 1000); fl.scale.set(f, 0.86 * f, f); fl.material.color.copy(whole).lerp(white, Math.pow(q, 0.7)); const b = Math.cbrt(Math.max(0.0001, q)); br.scale.set(b, 0.62 * b, b); br.visible = q > 0.004; F.forEach(([a, r, u, k, v], i) => put(flakes, i, 1.42 + Math.cos(a) * r * 0.49 * b, 0.07 + 0.6 * b * Math.pow(Math.cos(r * PI / 2), 1.25), 0.25 + Math.sin(a) * r * 0.49 * b, u, v, k * 3, q > 0.004 ? 0.035 + k * 0.02 : 0.0001)); flakes.instanceMatrix.needsUpdate = true; T.forEach(([a, r, u, k], i) => put(over, i, Math.cos(a) * r, 0.05 + k * 0.05 * (1 + q), Math.sin(a) * r, u * 0.12, u, 0.1, k < 0.12 + q * 0.9 ? 0.03 + k * 0.022 : 0.0001)); over.instanceMatrix.needsUpdate = true; }
      fall.visible = !reduce; if (fall.visible) { Fp.forEach(([a, r, o, v], i) => { const u = (o + t * v * 0.9) % 1, on = i / nP < 0.12 + w; put(fall, i, sv.position.x + Math.cos(a) * r * (1 - u * 0.12), lerp(1.72, 0.35 + 0.55 * (1 - r), u * u * 0.5 + u * 0.5), Math.sin(a) * r * (1 - u * 0.12), 0, 0, 0, on ? 0.011 + v * 0.005 : 0.0001); }); fall.instanceMatrix.needsUpdate = true; } } };
}

/* five dishes, each on the same copper plate */
function strands(list, rad, colr, seg, rs = 5) { return join(list.map((pts) => paint(new TubeGeometry(new CatmullRomCurve3(pts), seg, rad, rs), colr))); }
const DISH = {
  poli(g) { // a stack of soft flat bread, one folded
    const tex = canvasTex(512, 512, (x, w) => { const R = rng(41); x.fillStyle = '#e9c88c'; x.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w / 2, q = 4 + Math.pow(R(), 3) * 30, d = R(); const h = x.createRadialGradient(0, 0, 0, 0, 0, q); h.addColorStop(0, `rgba(${d < 0.5 ? '134,72,26' : '188,120,54'},${0.25 + R() * 0.5})`); h.addColorStop(1, 'rgba(188,120,54,0)'); x.save(); x.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); x.scale(1, 0.6 + R() * 0.4); x.fillStyle = h; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); } });
    const m = std('#ffffff', 0.8, 0, { map: tex }), one = (s) => { const c = new SphereGeometry(1, 56, 14), u = c.attributes.uv, p = c.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 + p.getZ(i) * 0.5); warp(c, (x, y, z) => { const r = Math.hypot(x, z), k = 1 + (noise(x * 3 + s, z * 3, s) - 0.5) * 0.05; return [x * 1.02 * k, Math.sign(y) * Math.pow(Math.abs(y), 0.5) * 0.026 + (noise(x * 3.4 + s * 3, z * 3.4, s) - 0.45) * 0.14 * (0.35 + r * 0.65), z * 1.02 * k]; }); return c; };
    for (let i = 0; i < 6; i++) { const o = mesh(one(i + 1), m, g, (hash(i, 2, 1) - 0.5) * 0.08, 0.12 + i * 0.085, (hash(i, 5, 1) - 0.5) * 0.08); o.rotation.y = i * 1.3; }
    const f = one(9); warp(f, (x, y, z) => { if (z > 0) return [x, y + 0.045, z]; return [x, -y + 0.15 + 0.06 * Math.sin(-z * 2), -z * 0.96]; }); const o = mesh(f, m, g, 0.05, 0.66, -0.4); o.rotation.set(0.05, 0.35, 0); const pat = mesh(new CylinderGeometry(0.13, 0.17, 0.07, 24), std('#fff1b8', 0.35), g, -0.38, 0.72, 0.36); pat.rotation.z = 0.06;
  },
  sheera(g) { // rava cooked in ghee, in a bowl, with nuts
    mesh(new LatheGeometry([[0.001, 0], [0.55, 0], [0.86, 0.22], [0.98, 0.52], [1.02, 0.54], [0.99, 0.57], [0.94, 0.52], [0.8, 0.26], [0.5, 0.05], [0.001, 0.05]].map((q) => new Vector2(...q)), 64), std('#d8dbe0', 0.22, 0.95, { side: DoubleSide }), g, 0, 0.04, 0);
    const h = heap(0.93, 0.52, 4, 72); warp(h, (x, y, z) => { const n = noise(x * 22, y * 22, z * 22) * 0.035 + noise(x * 8, z * 8, 3) * 0.05; return [x, y + n, z]; }); mesh(h, std('#efbd55', 0.62), g, 0, 0.46, 0); const R = rng(6), nK = Q(300, 600, 900), k = many(new IcosahedronGeometry(1, 0), std('#f6cf74', 0.5), nK, g); k.castShadow = false; for (let i = 0; i < nK; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.9; put(k, i, Math.cos(a) * r, 0.5 + 0.52 * Math.pow(Math.cos(r / 0.93 * PI / 2), 1.25), Math.sin(a) * r, R() * 6, R() * 6, 0, 0.016 + R() * 0.014); }
    const nut = warp(at(new TorusGeometry(0.1, 0.042, 10, 18, 3.6), 0, 0, 0), (x, y, z) => [x * 1.15, y, z * 0.9]); for (const [x, z, r] of [[-0.12, 0.28, 0.4], [0.3, 0.12, 2], [-0.38, 0.02, 4], [0.1, -0.22, 1], [0.08, 0.52, 5.3]]) { const o = mesh(nut, std('#f8e2b4', 0.5), g, x, 0.55 + 0.52 * Math.pow(Math.cos(Math.hypot(x, z) / 0.93 * PI / 2), 1.25), z); o.rotation.set(-PI / 2 + z * 0.7, 0, r); } for (const [x, z] of [[0.18, 0.34], [-0.28, 0.42], [0.42, -0.12], [-0.12, 0.02], [0.44, 0.4]]) { const o = mesh(new SphereGeometry(0.062, 12, 8), std('#6b2c16', 0.45), g, x, 0.56 + 0.52 * Math.pow(Math.cos(Math.hypot(x, z) / 0.93 * PI / 2), 1.25), z); o.scale.set(1.3, 0.8, 0.9); }
  },
  shevaya(g) { // fine strands, dried in nests
    const R = rng(15), list = []; for (const [cx, cz, s, y0] of [[-0.58, 0.18, 1, 0.1], [0.6, 0.1, 1, 0.1], [0, -0.45, 1.02, 0.1], [0.02, 0.62, 0.86, 0.1], [0.02, 0.1, 0.94, 0.42]]) for (let i = 0; i < Q(12, 20, 30); i++) { const p = [], a0 = R() * TAU, r = (0.2 + R() * 0.32) * s, turns = 1.3 + R() * 0.9, tilt = R() * TAU, h = R(); for (let j = 0; j <= 12; j++) { const a = a0 + j / 12 * turns * TAU, k = r * (0.9 + 0.2 * Math.sin(a * 2 + tilt)); p.push(V(cx + Math.cos(a) * k, y0 + 0.02 + h * 0.3 * (1 - r / 0.62) + 0.1 * h + Math.sin(a * 1.5 + tilt) * 0.03, cz + Math.sin(a) * k)); } list.push(p); }
    mesh(strands(list, 0.0135, '#ffffff', Q(40, 60, 80), 4), std('#eec274', 0.55, 0, { vertexColors: true }), g);
  },
  kurdai(g) { // pressed in a spiral lattice, sun-dried, fried till it puffs
    const make = (seed, S) => { const R = rng(seed), list = []; for (let k = 0; k < 4; k++) { const p = [], n = 190, w = 5.3 + k * 0.7; for (let j = 0; j <= n; j++) { const t = j / n, a = t * TAU * 3.6 + k * 1.7, r = S * (0.12 + 0.76 * Math.pow(t, 0.7)) + S * 0.13 * Math.sin(a * w + k * 2), b = a + 0.16 * Math.cos(a * w + k); p.push(V(Math.cos(b) * r, 0.05 + k * 0.045 + 0.05 * Math.sin(a * w * 1.4 + k) + 0.12 * (r / S) ** 2 + R() * 0.012, Math.sin(b) * r)); } list.push(p); } return strands(list, 0.021, '#ffffff', Q(300, 440, 620), 6); };
    const m = std('#ffe9bd', 0.45, 0, { vertexColors: true, emissive: '#7a4f16', emissiveIntensity: 0.16 }); for (const [i, x, y, z, s2, rx, rz] of [[1, -0.5, 0, 0.12, 0.72, 0, 0], [2, 0.56, 0, 0.2, 0.7, 0, 0], [3, 0.03, 0.02, -0.55, 0.72, 0, 0], [4, 0.04, 0.24, 0.02, 0.74, 0.1, -0.12]]) { const o = mesh(make(i, s2), m, g, x, y, z); o.rotation.set(rx, i * 1.1, rz); }
  },
  lapsi(g) { // broken wheat with jaggery and milk, in a bowl
    mesh(new LatheGeometry([[0.001, 0], [0.5, 0], [0.84, 0.16], [1.02, 0.5], [1.05, 0.55], [1.0, 0.56], [0.94, 0.5], [0.76, 0.2], [0.46, 0.04], [0.001, 0.04]].map((q) => new Vector2(...q)), 64), copper(), g, 0, 0.04, 0);
    const d = mesh(new CylinderGeometry(0.955, 0.8, 0.12, 56), std('#d99a4e', 0.25), g, 0, 0.44, 0); d.castShadow = false; const R = rng(23), nK = Q(420, 800, 1300), k = many(grainGeo(6, 5), std('#ffffff', 0.45), nK, g); k.castShadow = false; const c = new Color(); for (let i = 0; i < nK; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.93; put(k, i, Math.cos(a) * r, 0.5 + 0.1 * (1 - r * r) + R() * 0.03, Math.sin(a) * r, R(), R() * 6, R(), 0.03 + R() * 0.026); k.setColorAt(i, c.set(R() < 0.6 ? '#dba055' : '#f1cc8c').multiplyScalar(0.85 + R() * 0.3)); }
    for (let i = 0; i < 9; i++) { const a = R() * TAU, r = R() * 0.6, o = mesh(new BoxGeometry(0.16, 0.022, 0.035), std('#f7edd6', 0.6), g, Math.cos(a) * r, 0.63, Math.sin(a) * r); o.rotation.set(0.1, R() * 6, 0.1); } for (const [x, z] of [[0.22, 0.2], [-0.3, 0.1], [0.05, -0.32], [-0.1, 0.42], [0.46, -0.1]]) { const o = mesh(new SphereGeometry(0.058, 12, 8), std('#6b2c16', 0.45), g, x, 0.63, z); o.scale.set(1.3, 0.75, 0.9); }
  },
};
function stopKitchen(g) {
  mesh(parat(1.5, 0.17), copper(), g, 0, 0.02, 0); const made = {}, spin = new Group(); g.add(spin); let pick = '', turn = 0;
  return { box: { w: 3.5, h: 2.05, c: [0, 0.5, 0.05], depth: 1.3, yaw: 0.0, pitch: 0.55 },
    apply(s) { if (s.dish !== pick) { pick = s.dish; if (!made[pick]) { const o = (made[pick] = new Group()); o.position.y = 0.05; DISH[pick](o); spin.add(o); o.e = ease(0, 7); } for (const k in made) made[k].e.to = k === pick ? 1 : 0; } },
    tick(t, dt) { if (!reduce) turn += dt * 0.16; spin.rotation.y = turn; for (const k in made) { const o = made[k], e = o.e.v; o.visible = e > 0.02; o.scale.setScalar(Math.max(0.0001, k === pick ? e : e * e)); } } };
}

function sackGeo() { // a filled sack lying down: fat in the middle, flat where the mouth is sewn
  const g = new BoxGeometry(1, 1, 1, 12, 5, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, y = p.getY(i) * 2, z = p.getZ(i) * 2, r = Math.pow(Math.pow(Math.abs(y), 3.2) + Math.pow(Math.abs(z), 3.2), 1 / 3.2) || 1, e = Math.pow(Math.abs(x), 7), k = Math.max(Math.abs(y), Math.abs(z)) / r; p.setXYZ(i, x * 0.5, (y * k * (1 - 0.72 * e) * (0.93 + 0.12 * noise(x * 3 + 4, z * 3))) * 0.5, z * k * (1 - 0.1 * e) * 0.5); } g.computeVertexNormals();
  const u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getY(i) * 1.6); u.setXY(i, p.getX(i) + 0.5, 0.5 + a / TAU); } return g; }
function sackSkin(base, ink) { // woven cloth, a colour stripe near one end, an ear of wheat printed on both faces
  return canvasTex(256, 512, (x, w, h) => { const R = rng(2); x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 5) { x.fillStyle = `rgba(70,45,20,${0.07 + R() * 0.12})`; x.fillRect(i, 0, 2, h); } for (let i = 0; i < h; i += 5) { x.fillStyle = `rgba(70,45,20,${0.07 + R() * 0.12})`; x.fillRect(0, i, w, 2); } x.fillStyle = ink; x.fillRect(w * 0.14, 0, w * 0.075, h); x.fillRect(w * 0.235, 0, w * 0.02, h);
    for (const y of [h * 0.5, 0, h]) { x.save(); x.translate(w * 0.62, y); x.rotate(PI / 2); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 13, 34 - k * 17, 6, 13, s * 0.6, 0, TAU); x.fill(); } x.beginPath(); x.ellipse(0, -52, 6, 13, 0, 0, TAU); x.fill(); x.fillRect(-1.5, -40, 3, 96); x.restore(); } }); }
function stopSacks(g) {
  const pal = mesh(join([0, 1, 2, 3, 4, 5, 6].map((i) => at(new BoxGeometry(3.6, 0.05, 0.2), 0, 0.1, -0.78 + i * 0.26)).concat([-1.5, 0, 1.5].map((x) => at(new BoxGeometry(0.12, 0.08, 1.8), x, 0.04, 0)))), std('#9c6a3b', 0.85), g); pal.castShadow = false;
  const MAX = 400, SX = 0.43, SY = 0.165, SZ = 0.34, skins = {}, im = many(sackGeo(), std('#ffffff', 0.92), MAX, g), shade = new Color(); for (let i = 0; i < MAX; i++) im.setColorAt(i, shade.set('#ffffff').multiplyScalar(0.82 + hash(i, 3, 7) * 0.2));
  const LAY = { 20: [5, 2, 2], 100: [5, 5, 4], 200: [8, 5, 5], 400: [8, 5, 10] }, TINT = { grain: ['#d2a566', '#3f8f7e'], lapsi: ['#d8b27a', '#8a4a22'], rava: ['#ecd6a4', '#d8912a'], atta: ['#f3ead6', '#c23b22'] }, from = ease(0, 1); from.rate = 1.25; let n = 0, form = '', done = -1, stack = [1, 1, 1];
  return { box: { w: 3.9, h: 2.45, c: [0, 0.98, 0], depth: 1.3, yaw: 0.32, pitch: 0.26 },
    apply(s) { const m = s.tonnes * 20; if (m !== n) { n = m; stack = LAY[n]; from.v = 0; from.to = 1; done = -1; } if (s.form !== form) { form = s.form; done = -1; im.material.map = skins[form] ||= sackSkin(...TINT[form]); im.material.needsUpdate = true; } },
    tick() { if (done === from.v) return; done = from.v; const [cx, cz, cy] = stack; for (let i = 0; i < MAX; i++) { const l = Math.floor(i / (cx * cz)), j = i % (cx * cz), x = j % cx, z = Math.floor(j / cx), on = i < n, e = on ? smooth(0, 1, clamp((from.v * 1.35 - i / n) * 5, 0, 1)) : 0; const px = (x - (cx - 1) / 2) * SX + (hash(i, 1, 2) - 0.5) * 0.025, pz = (z - (cz - 1) / 2) * SZ + (hash(i, 2, 2) - 0.5) * 0.02, py = 0.125 + SY * 0.5 + l * SY * 0.96 + (1 - e) * 1.6, ry = (hash(i, 4, 2) - 0.5) * 0.08, k = e > 0.01 ? 1 : 0.0001; put(im, i, px, py, pz, 0, ry + (hash(i, 6, 1) < 0.5 ? PI : 0), 0, [SX * 1.0 * k, SY * 1.14 * k, SZ * 1.04 * k]); } im.instanceMatrix.needsUpdate = true; } };
}
/* ---------- turning the stone, the light and the loop ---------- */
const hex = (s, d, k, hemi, env, dir, night = 0) => ({ sky: null, s, sun: col(d), k, hemi, env, dir: V(...dir), night });
const DAY = [ // sun colour, sun strength, sky light, reflections, where the light comes from, how much night
  hex(0, '#fff0d2', 3.4, 1.05, 0.8, [-0.75, 1.0, 0.8]), hex(1, '#fff2da', 3.3, 1.05, 0.75, [-0.8, 0.95, 0.65]), hex(2, '#b9ceff', 2.1, 0.75, 0.5, [0.5, 1, 0.75], 1), hex(3, '#ffdcb0', 3.0, 0.8, 0.62, [-1.0, 0.75, 0.6], 0.25), hex(4, '#ffe9cc', 3.3, 1.0, 0.8, [-0.7, 1.05, 0.7]), hex(5, '#ffeacb', 3.4, 1.0, 0.85, [-0.8, 1.0, 0.6]), hex(6, '#fff3df', 3.5, 1.1, 0.8, [-0.7, 0.95, 0.8]),
]; DAY.forEach((d, i) => { d.sky = col(O.sky[i]); });
function hasGL() { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } }
function skyEnv(renderer) {
  const s = new Scene(); s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x9fbdb8, side: BackSide }))); const panel = (w, h, p, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  panel(13, 7, [0, 9, 0], 0xffffff, 1.6); panel(4, 5, [-8, 5, 5], 0xffeccb, 6); panel(9, 2.5, [8, 2, 4], 0xffdca8, 1.8); const f = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x2c3036 })); f.rotation.x = -PI / 2; f.position.y = -2; s.add(f); const p = new PMREMGenerator(renderer), e = p.fromScene(s, 0.03).texture; p.dispose(); return e;
}
if (canvas && stage && O && hasGL()) { try { start(); } catch (e) { html.classList.remove('gl-on'); console.warn('3D could not start', e); } }

function start() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = !low; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.environment = skyEnv(renderer); scene.fog = new Fog(0xffffff, 26, 120); const camera = new PerspectiveCamera(26, 1, 0.3, 320);
  const hemi = new HemisphereLight(0xe8f4f2, 0x4a4038, 1), sun = new DirectionalLight(0xffffff, 3); scene.add(hemi, sun, sun.target); if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.022; sun.shadow.radius = 3; const c = sun.shadow.camera; Object.assign(c, { left: -5.4, right: 5.4, top: 5.4, bottom: -5.4, near: 1, far: 40 }); c.updateProjectionMatrix(); }
  const land = world(scene), make = [stopEar, stopNames, stopStar, stopMill, stopSieve, stopKitchen, stopSacks], stops = [], layer = document.querySelector('.marks');
  const get = (i) => { if (!stops[i] && make[i]) { const g = new Group(), a = i * STEP; const s = (stops[i] = make[i](g, land)); s.g = g; if (s.hub) scene.add(g); else { g.position.set(Math.sin(a) * RS, 0, Math.cos(a) * RS); g.rotation.y = a; land.base.add(g); } s.apply?.(O.state); for (const m of s.marks || []) { m.e = document.createElement('span'); if (m.soft) m.e.className = 'soft'; layer.append(m.e); } } return stops[i]; };
  let W = 0, H = 0, goal = [], refit = true, p = O.p, turn = 0, vel = 0, drag = null, raf = 0, last = 0, t = 0, dead = false, seen = true, shown = false, ratio = Q(1.25, 2, 1.75), slow = 0; const TAN = Math.tan(MathUtils.degToRad(13)), a = new Vector3(), b = new Vector3(), look = new Vector3();
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (w !== W || h !== H) { W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio)); renderer.setSize(w, h, false); refit = true; } }
  // where the camera stands for each stop, so that its box fills the free part of the screen
  function fit(i) { const s = get(i), o = s.box, [fx, fy, fw, fh] = O.free[i], pp = Math.min(fw * 0.97 / o.w, fh * 0.97 / o.h), d = H / (2 * pp * TAN) + (o.depth || 0.6); return { c: V(o.c[0], o.c[1], o.c[2] + (s.hub ? 0 : RS)), d, yaw: o.yaw, pitch: o.pitch, ox: W / 2 - (fx + fw / 2), oy: H / 2 - (fy + fh / 2) }; }
  function frame(ms) {
    raf = 0; if (dead || document.hidden || !seen) { last = 0; return; } if (low && !reduce && ms - last < 30) { request(); return; } const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016);
    // a device that can't keep up gets a coarser picture, then no shadows
    if (last && shown && !low && ms - last < 400) { slow = slow * 0.97 + (ms - last) * 0.03; if (slow > 42 && !reduce) { slow = 16; if (ratio > 1.1) { ratio = ratio > 1.5 ? 1.35 : 1; W = 0; } else if (sun.castShadow) sun.castShadow = false; } }
    last = ms; if (!reduce) t += dt; resize(); if (refit) { refit = false; goal = []; }
    let busy = runEased(dt); p += (O.p - p) * (reduce ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(O.p - p) < 0.0005) p = O.p; else busy = true; const i = Math.min(N - 1, Math.floor(p)), j = Math.min(N - 1, i + 1), f = smooth(0.1, 0.9, p - i); goal[i] ||= fit(i); goal[j] ||= fit(j); const A = goal[i], B = goal[j], q = (k) => lerp(A[k], B[k], f);
    if (!drag && turn) { turn *= Math.exp(-dt * 7); if (Math.abs(turn) < 0.001) turn = 0; busy = true; }
    const yaw = q('yaw') + (reduce ? 0 : Math.sin(t * 0.3) * 0.025), pitch = q('pitch'), d = q('d') * (1 + 0.12 * Math.sin(f * PI)); look.lerpVectors(A.c, B.c, f); camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d); camera.aspect = W / H; camera.far = d + 260; camera.setViewOffset(W, H, q('ox'), q('oy'), W, H); camera.lookAt(look); camera.updateMatrixWorld();
    // the big stone turns to the next stop; the upper one is driven by it, and by the visitor at the mill
    const pos = i + f; land.base.rotation.y = -pos * STEP + turn; land.upper.rotation.y = pos * STEP * 3.4 + (land.spin ? land.spin.v : 0); O.turned = turn;
    const D = DAY[i], E = DAY[j], sky = D.sky.clone().lerp(E.sky, f); scene.background = sky; scene.fog.color.copy(sky); scene.fog.near = d + 4; scene.fog.far = d + 95; sun.color.copy(D.sun).lerp(E.sun, f); sun.intensity = lerp(D.k, E.k, f); hemi.intensity = lerp(D.hemi, E.hemi, f); scene.environmentIntensity = lerp(D.env, E.env, f); a.copy(D.dir).lerp(E.dir, f).normalize(); sun.target.position.set(0, 0.8, look.z - 0.4); sun.position.copy(sun.target.position).addScaledVector(a, 20); html.style.setProperty('--sky', `#${sky.getHexString()}`); land.tick(sky, lerp(D.night, E.night, f));
    land.base.updateMatrixWorld();
    for (let k = 0; k < N; k++) { const s = stops[k]; if (!s) continue; const near = 1 - Math.abs(pos - k), e = s.hub ? 1 : smooth(0.12, 0.62, near); s.g.visible = s.hub || e > 0.001; if (!s.hub) s.g.scale.setScalar(Math.max(0.001, e)); if (s.g.visible) s.tick?.(t, dt, near); for (const m of s.marks || []) { const on = Math.abs(p - k) < 0.12 && Math.abs(turn) < 0.1; m.e.style.opacity = on ? 1 : 0; if (on) { s.g.updateMatrixWorld(); b.copy(m.p).applyMatrix4(s.g.matrixWorld).project(camera); const w = m.t(); if (m.w !== w) m.e.textContent = m.w = w; m.e.style.transform = `translate(${((b.x + 1) / 2 * W).toFixed(1)}px,${((1 - b.y) / 2 * H).toFixed(1)}px) translate(${m.right ? '14px' : '-50%'},-50%)`; } } }
    busy ||= eased.some((o) => o.v !== o.to); renderer.render(scene, camera); O.frames = (O.frames || 0) + 1; O.busy = busy; O.tris = renderer.info.render.triangles; if (!shown) { shown = true; html.classList.add('gl-on'); setTimeout(() => { for (let k = 0; k < N; k++) setTimeout(() => { if (!dead && !stops[k]) { get(k); request(); } }, 350 * k); }, 600); }
    if (!reduce || busy || drag) request();
  }
  function request() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  get(3); // the mill dresses the hub, which every stop shows
  document.addEventListener('omb', (e) => { if (e.detail === 'free') refit = true; else if (e.detail !== 'p') for (const s of stops) s?.apply?.(O.state); request(); });
  addEventListener('resize', request); document.addEventListener('visibilitychange', () => { last = 0; request(); }); new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = 0; if (seen) request(); }).observe(stage); rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  // drag sideways: the big stone follows the hand, and goes on to the next stop if pulled far enough. At the mill the hand turns the upper stone.
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, x0: e.clientX, mill: Math.round(O.p) === 3 && Math.abs(O.p - 3) < 0.2, s: land.spin.v }; canvas.setPointerCapture?.(e.pointerId); request(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; if (drag.mill) { O.grind = true; const v = d / W * TAU * 0.9; drag.sum = (drag.sum || 0) + Math.abs(v); land.spin.v += v; land.spin.to = land.spin.v; } else turn = clamp(turn + d / W * 1.15, -0.62, 0.62); });
  const end = () => { if (!drag) return; const g = drag; drag = null; O.grind = false; if (g.mill) { if (g.sum > 0.35) O.ground(land.spin); } else if (Math.abs(turn) > 0.13) document.dispatchEvent(new CustomEvent('omb-go', { detail: turn < 0 ? 1 : -1 })); request(); }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; html.classList.remove('gl-on'); }); request();
}
