/*
 * Sri Venkateswara devotional site: 3D scenes (Three.js r187).
 *
 * Two WebGL views:
 *  1. Hero (#hero-gl): a night journey up to the temple. A golden gateway
 *     with bells, lamp-lit path, the Mahadwaram gopuram, the golden Ananda
 *     Nilayam vimana, layered hills, stars, mist, light rays, falling flower
 *     petals and golden particles. Scrolling moves the camera through the
 *     gateway toward the temple.
 *  2. Temple explorer (#temple-gl): the temple complex on its plateau with
 *     the seven hills around it. Orbit, zoom and touch controls, sunrise /
 *     day / sunset / night lighting, and buttons that fly the camera to
 *     each place.
 *
 * Everything is built in code from simple shapes. Nothing here is drawn from
 * a survey of the real temple: it is an artistic representation, and the
 * page says so. No image of the deity is drawn anywhere in 3D.
 *
 * Each view renders only while it is on screen. Low-power devices get
 * pixel ratio 1, no antialiasing, no shadows and fewer particles. Reduced
 * motion stops idle animation and the scroll-driven camera flight.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gsap } from 'gsap';
import { state, ringBell } from './state.js';

const { low, reduce } = state;
const V3 = THREE.Vector3;

/* ---------------------------------------------------------------- utils */
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const merge = (parts) => {
  const mixed = parts.some((p) => !p.index);
  const norm = parts.map((p) => {
    let q = mixed && p.index ? p.toNonIndexed() : p;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    if (!q.attributes.normal) q.computeVertexNormals();
    return q;
  });
  const g = mergeGeometries(norm, false);
  parts.forEach((p) => p.dispose());
  return g;
};
function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); a *= 0.5; f *= 2.03; } return s; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = () => canvasTex(128, 128, (g, w) => {
  const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(0.25, 'rgba(255,200,110,.55)');
  r.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w);
});
const mistTex = () => canvasTex(256, 128, (g, w, h) => {
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * w, y = h * (0.35 + Math.random() * 0.3), r = 20 + Math.random() * 50;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
});
const rayTex = () => canvasTex(64, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,220,150,0)'); gr.addColorStop(0.35, 'rgba(255,215,140,.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const s = g.createLinearGradient(0, 0, w, 0);
  s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = s; g.fillRect(0, 0, w, h);
});

function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' });
  r.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.outputColorSpace = THREE.SRGBColorSpace;
  if (!low) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; }
  const pm = new THREE.PMREMGenerator(r);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return { r, env };
}

function mats(env) {
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0a93e, metalness: 1, roughness: 0.3, envMap: env, envMapIntensity: 1.2 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0xb9822a, metalness: 1, roughness: 0.42, envMap: env, envMapIntensity: 1 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xe6d6b4, roughness: 0.92, metalness: 0, envMap: env, envMapIntensity: 0.25 });
  const stone2 = new THREE.MeshStandardMaterial({ color: 0xcdbb98, roughness: 0.95, envMap: env, envMapIntensity: 0.2 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xbfae8e, roughness: 1, envMap: env, envMapIntensity: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x140a08, roughness: 1 });
  const maroon = new THREE.MeshStandardMaterial({ color: 0x6d1424, roughness: 0.7, envMap: env, envMapIntensity: 0.3 });
  const water = new THREE.MeshStandardMaterial({ color: 0x1c4a55, roughness: 0.08, metalness: 0.4, envMap: env, envMapIntensity: 1.1, transparent: true, opacity: 0.92 });
  return { gold, goldDark, stone, stone2, paving, dark, maroon, water };
}
function mesh(geo, mat, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
}

/* ------------------------------------------------------------ builders */
function kalasaGeo(s = 1) {
  const pts = [[0, 0], [0.32, 0], [0.36, 0.08], [0.22, 0.18], [0.42, 0.42], [0.36, 0.7], [0.14, 0.82], [0.2, 0.9], [0.08, 1.02], [0.1, 1.2], [0.0, 1.45]]
    .map(([x, y]) => new THREE.Vector2(x * s, y * s));
  return new THREE.LatheGeometry(pts, 14);
}

/* A tiered gateway tower (gopuram). Returns { group, height }. */
function gopuram(M, { w = 16, d = 9, tiers = 7, baseH = 6, tierH = 2.6 } = {}) {
  const parts = [];
  const gw = w * 0.26, gh = baseH * 0.72;
  parts.push(box(w + 2.4, 1, d + 2.4, 0, 0.5, 0));
  parts.push(box(w + 1.2, 0.5, d + 1.2, 0, 1.25, 0));
  const sideW = (w - gw) / 2;
  parts.push(box(sideW, baseH, d, -(gw / 2 + sideW / 2), 1.5 + baseH / 2, 0));
  parts.push(box(sideW, baseH, d, gw / 2 + sideW / 2, 1.5 + baseH / 2, 0));
  parts.push(box(gw, baseH - gh, d, 0, 1.5 + gh + (baseH - gh) / 2, 0));
  for (let k = -3; k <= 3; k++) {
    if (Math.abs(k) < 1) continue;
    const x = k * (w / 7.4);
    for (const zs of [1, -1]) parts.push(box(0.5, baseH, 0.35, x, 1.5 + baseH / 2, zs * (d / 2 + 0.17)));
  }
  let y = 1.5 + baseH;
  parts.push(box(w + 1, 0.55, d + 1, 0, y + 0.27, 0)); y += 0.55;
  for (let i = 0; i < tiers; i++) {
    const s = 1 - (i + 1) * 0.088, tw = w * s, td = d * (1 - (i + 1) * 0.055);
    parts.push(box(tw, tierH, td, 0, y + tierH / 2, 0));
    const n = Math.max(3, Math.round(tw / 1.7));
    for (let j = 0; j < n; j++) {
      const x = (j - (n - 1) / 2) * (tw / n);
      const tall = j % 2 === 0 ? 0.66 : 0.5;
      for (const zs of [1, -1]) parts.push(box((tw / n) * 0.52, tierH * tall, 0.4, x, y + tierH * 0.46, zs * (td / 2 + 0.18)));
    }
    const m = Math.max(2, Math.round(td / 1.9));
    for (let j = 0; j < m; j++) {
      const z = (j - (m - 1) / 2) * (td / m);
      for (const xs of [1, -1]) parts.push(box(0.4, tierH * 0.55, (td / m) * 0.5, xs * (tw / 2 + 0.18), y + tierH * 0.46, z));
    }
    parts.push(box(tw + 0.7, 0.36, td + 0.7, 0, y + tierH + 0.18, 0));
    for (const xs of [1, -1]) for (const zs of [1, -1]) parts.push(box(0.6, 0.6, 0.6, xs * (tw / 2), y + tierH + 0.66, zs * (td / 2)));
    y += tierH + 0.36;
  }
  const topW = w * (1 - tiers * 0.088), topD = d * (1 - tiers * 0.055);
  const vault = new THREE.CylinderGeometry(topD * 0.48, topD * 0.48, topW * 0.96, 22, 1).rotateZ(Math.PI / 2).scale(1, 1.15, 1).translate(0, y + 0.2, 0);
  parts.push(vault);
  for (const xs of [1, -1]) parts.push(new THREE.CylinderGeometry(topD * 0.62, topD * 0.62, 0.3, 22).rotateZ(Math.PI / 2).translate(xs * topW * 0.48, y + 0.2, 0));
  const g = new THREE.Group();
  g.add(mesh(merge(parts), M.stone));
  const door = mesh(box(gw * 0.98, gh - 0.1, d + 0.05, 0, 1.5 + gh / 2, 0), M.dark, false, false);
  g.add(door);
  const kal = [];
  const kn = 7;
  for (let i = 0; i < kn; i++) {
    const x = (i - (kn - 1) / 2) * (topW * 0.86 / (kn - 1));
    kal.push(kalasaGeo(1.05).translate(x, y + topD * 0.55, 0));
  }
  g.add(mesh(merge(kal), M.gold));
  const bands = [];
  bands.push(box(w + 1.02, 0.18, d + 1.02, 0, 1.5 + baseH + 0.45, 0));
  bands.push(box(gw + 0.8, 0.5, 0.3, 0, 1.5 + gh + 0.25, d / 2 + 0.16));
  bands.push(box(gw + 0.8, 0.5, 0.3, 0, 1.5 + gh + 0.25, -d / 2 - 0.16));
  g.add(mesh(merge(bands), M.goldDark));
  return { group: g, height: y + topD * 0.55 + 1.5 };
}

/* The golden vimana over the sanctum (Ananda Nilayam). */
function vimana(M, s = 1) {
  const stoneParts = [box(15 * s, 1.6 * s, 15 * s, 0, 0.8 * s, 0), box(13.6 * s, 0.6 * s, 13.6 * s, 0, 1.9 * s, 0)];
  const gold = [];
  let y = 2.2 * s;
  gold.push(box(11 * s, 6 * s, 11 * s, 0, y + 3 * s, 0));
  for (let k = -2; k <= 2; k++) for (const [ax, sgn] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
    const off = k * 2.2 * s, out = sgn * (5.5 * s + 0.2 * s);
    gold.push(ax === 'x' ? box(0.6 * s, 6 * s, 0.4 * s, off, y + 3 * s, out) : box(0.4 * s, 6 * s, 0.6 * s, out, y + 3 * s, off));
  }
  y += 6 * s;
  gold.push(box(12.2 * s, 0.7 * s, 12.2 * s, 0, y + 0.35 * s, 0)); y += 0.7 * s;
  gold.push(box(8.6 * s, 3 * s, 8.6 * s, 0, y + 1.5 * s, 0));
  for (const xs of [1, -1]) for (const zs of [1, -1]) {
    gold.push(new THREE.SphereGeometry(1 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(xs * 4.6 * s, y + 3 * s, zs * 4.6 * s));
    gold.push(kalasaGeo(0.55 * s).translate(xs * 4.6 * s, y + 3.9 * s, zs * 4.6 * s));
  }
  for (const [x, z] of [[0, 4.6], [0, -4.6], [4.6, 0], [-4.6, 0]]) {
    gold.push(new THREE.CylinderGeometry(0.9 * s, 0.9 * s, 2.2 * s, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(x ? Math.PI / 2 : 0).scale(1, 1, 1).translate(x * s, y + 3.1 * s, z * s));
  }
  y += 3 * s;
  gold.push(box(9.2 * s, 0.5 * s, 9.2 * s, 0, y + 0.25 * s, 0)); y += 0.5 * s;
  gold.push(new THREE.CylinderGeometry(2.7 * s, 3.1 * s, 2 * s, 8).rotateY(Math.PI / 8).translate(0, y + 1 * s, 0)); y += 2 * s;
  const prof = [[0, 0], [3.7, 0], [4.05, 0.7], [3.9, 1.8], [3.2, 3.0], [2.0, 3.9], [0.9, 4.3], [0, 4.4]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  gold.push(new THREE.LatheGeometry(prof, 8).rotateY(Math.PI / 8).translate(0, y, 0)); y += 4.4 * s;
  gold.push(kalasaGeo(1.4 * s).translate(0, y - 0.1 * s, 0));
  const g = new THREE.Group();
  g.add(mesh(merge(stoneParts), M.stone));
  g.add(mesh(merge(gold), M.gold));
  return { group: g, height: y + 2 * s };
}

function dhwaja(M, h = 16) {
  const g = new THREE.Group();
  g.add(mesh(merge([box(3, 1.2, 3, 0, 0.6, 0), box(2.4, 0.6, 2.4, 0, 1.5, 0)]), M.stone));
  const parts = [box(1.7, 1.2, 1.7, 0, 2.4, 0), new THREE.CylinderGeometry(0.28, 0.42, h, 14).translate(0, 3 + h / 2, 0)];
  for (let i = 1; i < 8; i++) parts.push(new THREE.TorusGeometry(0.42 - i * 0.015, 0.08, 6, 16).rotateX(Math.PI / 2).translate(0, 3 + (h * i) / 8, 0));
  parts.push(box(1.6, 0.25, 0.3, 0, 3 + h - 0.6, 0));
  parts.push(kalasaGeo(0.5).translate(0, 3 + h, 0));
  g.add(mesh(merge(parts), M.gold));
  return g;
}

/* Rectangular enclosure wall with a gap on the +z side for the gopuram. */
function prakara(M, W, D, h, t, gap) {
  const parts = [];
  const seg = (len, x, z, rot) => {
    const g = box(len, h, t, 0, h / 2, 0); const c = box(len, 0.35, t + 0.5, 0, h + 0.17, 0);
    for (const q of [g, c]) { if (rot) q.rotateY(Math.PI / 2); q.translate(x, 0, z); parts.push(q); }
  };
  seg(W, 0, -D / 2, false);
  seg(D, -W / 2, 0, true); seg(D, W / 2, 0, true);
  const side = (W - gap) / 2;
  seg(side, -(gap / 2 + side / 2), D / 2, false); seg(side, gap / 2 + side / 2, D / 2, false);
  return mesh(merge(parts), M.stone2);
}

/* Pillared corridors along the inside of a rectangle. */
function corridors(M, W, D, inset = 3, spacing = 4.2, gap = 20) {
  const stoneParts = [];
  const add = (x, z) => {
    stoneParts.push(box(0.9, 0.5, 0.9, x, 0.25, z), box(0.62, 3.8, 0.62, x, 2.4, z), box(1.15, 0.45, 1.15, x, 4.5, z));
  };
  for (let x = -W / 2 + inset; x <= W / 2 - inset + 0.01; x += spacing) { add(x, -D / 2 + inset); if (Math.abs(x) > gap / 2) add(x, D / 2 - inset); }
  for (let z = -D / 2 + inset + spacing; z <= D / 2 - inset - spacing + 0.01; z += spacing) { add(-W / 2 + inset, z); add(W / 2 - inset, z); }
  const roof = [];
  const rw = inset * 2 - 0.2;
  roof.push(box(W - 0.5, 0.5, rw, 0, 4.95, -D / 2 + inset - 0.2));
  roof.push(box(rw, 0.5, D - 0.5, -W / 2 + inset - 0.2, 4.95, 0));
  roof.push(box(rw, 0.5, D - 0.5, W / 2 - inset + 0.2, 4.95, 0));
  const fs = (W - gap) / 2;
  roof.push(box(fs, 0.5, rw, -(gap / 2 + fs / 2), 4.95, D / 2 - inset + 0.2));
  roof.push(box(fs, 0.5, rw, gap / 2 + fs / 2, 4.95, D / 2 - inset + 0.2));
  const g = new THREE.Group();
  g.add(mesh(merge(stoneParts), M.stone));
  g.add(mesh(merge(roof), M.stone2));
  return g;
}

function smallMandapam(M, s = 1, goldTop = true) {
  const g = new THREE.Group();
  const p = [box(5 * s, 0.6 * s, 5 * s, 0, 0.3 * s, 0)];
  for (const xs of [1, -1]) for (const zs of [1, -1]) p.push(box(0.45 * s, 3 * s, 0.45 * s, xs * 1.9 * s, 2.1 * s, zs * 1.9 * s));
  p.push(box(5.2 * s, 0.5 * s, 5.2 * s, 0, 3.85 * s, 0), box(3.6 * s, 1 * s, 3.6 * s, 0, 4.6 * s, 0));
  g.add(mesh(merge(p), M.stone));
  const top = [new THREE.LatheGeometry([[0, 0], [1.9, 0], [2, 0.6], [1.4, 1.5], [0.5, 1.9], [0, 1.95]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 8).translate(0, 5.1 * s, 0), kalasaGeo(0.5 * s).translate(0, 7 * s, 0)];
  g.add(mesh(merge(top), goldTop ? M.gold : M.stone));
  return g;
}

function pushkarini(M, W = 34, D = 34, steps = 6) {
  const g = new THREE.Group();
  const parts = [];
  for (let i = 0; i <= steps; i++) {
    const w = W - i * 2.2, d = D - i * 2.2, y = -i * 0.45, t = 1.1;
    parts.push(box(w, 0.45, t, 0, y - 0.22, d / 2 - t / 2), box(w, 0.45, t, 0, y - 0.22, -d / 2 + t / 2));
    parts.push(box(t, 0.45, d, w / 2 - t / 2, y - 0.22, 0), box(t, 0.45, d, -w / 2 + t / 2, y - 0.22, 0));
  }
  parts.push(box(W + 1.2, 0.5, 1, 0, 0.25, D / 2 + 0.5), box(W + 1.2, 0.5, 1, 0, 0.25, -D / 2 - 0.5));
  parts.push(box(1, 0.5, D, W / 2 + 0.5, 0.25, 0), box(1, 0.5, D, -W / 2 - 0.5, 0.25, 0));
  g.add(mesh(merge(parts), M.stone2));
  const w = mesh(new THREE.PlaneGeometry(W - steps * 2.2, D - steps * 2.2).rotateX(-Math.PI / 2).translate(0, -steps * 0.45 - 0.05, 0), M.water, false, true);
  g.add(w);
  const c = smallMandapam(M, 0.75);
  c.position.y = -steps * 0.45 - 0.1;
  g.add(c);
  return { group: g, water: w };
}

function bell(M, s = 1) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.12, 0], [0.2, -0.05], [0.28, -0.25], [0.33, -0.55], [0.42, -0.78], [0.5, -0.86], [0.46, -0.9]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const body = new THREE.LatheGeometry(prof, 20);
  const top = new THREE.TorusGeometry(0.08 * s, 0.03 * s, 6, 12).translate(0, 0.06 * s, 0);
  g.add(mesh(merge([body, top]), M.gold));
  const cl = mesh(new THREE.SphereGeometry(0.08 * s, 10, 8).translate(0, -0.82 * s, 0), M.goldDark);
  g.add(cl);
  return g;
}

/* Golden gateway (torana) for the hero foreground. */
function torana(M) {
  const g = new THREE.Group();
  const st = [], gd = [];
  for (const xs of [1, -1]) {
    const x = xs * 5.6;
    st.push(box(1.8, 0.8, 1.8, x, 0.4, 0), box(1.25, 9.4, 1.25, x, 5.5, 0), box(1.9, 0.7, 1.9, x, 10.5, 0));
    for (let k = 0; k < 5; k++) gd.push(box(1.32, 0.2, 1.32, x, 1.6 + k * 2.1, 0));
    gd.push(new THREE.SphereGeometry(0.55, 14, 10).translate(x, 11.2, 0));
  }
  st.push(box(13.4, 1, 1.6, 0, 11.3, 0));
  gd.push(box(13.6, 0.22, 1.7, 0, 10.8, 0), box(13.6, 0.22, 1.7, 0, 11.85, 0));
  const arch = new THREE.TorusGeometry(5.0, 0.32, 10, 48, Math.PI).translate(0, 11.9, 0);
  gd.push(arch);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI, r = 5.0;
    gd.push(kalasaGeo(0.32).translate(Math.cos(a) * r, 11.9 + Math.sin(a) * r + 0.2, 0));
  }
  gd.push(kalasaGeo(1).translate(0, 17.1, 0));
  g.add(mesh(merge(st), M.maroon));
  g.add(mesh(merge(gd), M.gold));
  const bells = [];
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 10.75, 0);
    const chain = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 5).translate(0, -0.7, 0), M.goldDark, false, false);
    const b = bell(M, 1.05); b.position.y = -1.4;
    pivot.add(chain, b);
    pivot.userData = { phase: Math.random() * 6, amp: 0.035, kick: 0 };
    g.add(pivot); bells.push(pivot);
  }
  return { group: g, bells };
}

function lampPost(M, glowMat) {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.45, 0], [0.5, 0.15], [0.14, 0.3], [0.12, 1.4], [0.22, 1.5], [0.12, 1.6], [0.1, 2.3], [0.4, 2.45], [0.5, 2.6], [0, 2.62]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(mesh(new THREE.LatheGeometry(prof, 12), M.goldDark, false, false));
  const s = new THREE.Sprite(glowMat); s.scale.set(1.8, 1.8, 1); s.position.y = 2.9;
  g.add(s);
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6).scale(1, 1.8, 1), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  f.position.y = 2.75; g.add(f);
  g.userData.glow = s;
  return g;
}

/* ------------------------------------------------------------ sky */
function sky(radius = 900) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x070a1f) }, mid: { value: new THREE.Color(0x1d1440) }, bot: { value: new THREE.Color(0x5a2238) },
      sunDir: { value: new V3(0, 0.15, -1).normalize() }, sunCol: { value: new THREE.Color(0xffb35a) }, sunAmt: { value: 0.35 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,mid,bot,sunCol,sunDir; uniform float sunAmt; varying vec3 vP;
      void main(){ float h=vP.y; vec3 c = h>0.08 ? mix(mid, top, smoothstep(0.08,0.65,h)) : mix(bot, mid, smoothstep(-0.05,0.08,h));
      float s = max(dot(normalize(vP), normalize(sunDir)),0.); c += sunCol*(pow(s,8.)*0.55+pow(s,180.)*1.6)*sunAmt;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
}
function stars(n, radius = 800) {
  const pos = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
  const r = rand(7);
  for (let i = 0; i < n; i++) {
    const u = r(), v = 0.04 + r() * 0.96, th = u * Math.PI * 2, phi = Math.acos(v);
    pos[i * 3] = Math.sin(phi) * Math.cos(th) * radius; pos[i * 3 + 1] = Math.cos(phi) * radius; pos[i * 3 + 2] = Math.sin(phi) * Math.sin(th) * radius;
    sz[i] = 0.6 + Math.pow(r(), 3) * 2.6; ph[i] = r() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { t: { value: 0 }, op: { value: 1 }, dpr: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: 'attribute float size; attribute float ph; uniform float t,dpr; varying float vA; void main(){ vA=0.6+0.4*sin(t*1.7+ph); gl_PointSize=size*dpr; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float op; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d); gl_FragColor=vec4(vec3(1.,.95,.85), a*vA*op); }',
  });
  return new THREE.Points(g, m);
}

/* Falling petals: marigold, rose and jasmine. */
function petals(n, bounds) {
  // a soft teardrop petal, slightly cupped
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.21); sh.bezierCurveTo(0.2, -0.12, 0.17, 0.14, 0, 0.21); sh.bezierCurveTo(-0.17, 0.14, -0.2, -0.12, 0, -0.21);
  const g = new THREE.ShapeGeometry(sh, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (x * x) * 2.2 + (y * y) * 0.4); }
  // unlit, so petals never turn into dark shapes against the night sky
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const im = new THREE.InstancedMesh(g, m, n);
  const cols = [0xf28c1e, 0xf6a623, 0xd8344a, 0xc22a3d, 0xfff4e0, 0xf9e6c8];
  const r = rand(11), data = [];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    data.push({ x: bounds.x0 + r() * (bounds.x1 - bounds.x0), y: bounds.y0 + r() * (bounds.y1 - bounds.y0), z: bounds.z0 + r() * (bounds.z1 - bounds.z0),
      vy: 0.35 + r() * 0.5, sw: 0.5 + r() * 1.2, ph: r() * 6.28, rx: r() * 6, ry: r() * 6, rs: 0.4 + r() * 1.2, s: 0.7 + r() * 0.7 });
    im.setColorAt(i, c.setHex(cols[Math.floor(r() * cols.length)]).multiplyScalar(0.55 + r() * 0.35));
  }
  const o = new THREE.Object3D();
  const update = (t, dt) => {
    for (let i = 0; i < n; i++) {
      const d = data[i];
      if (!reduce) { d.y -= d.vy * dt; if (d.y < bounds.y0) d.y = bounds.y1; }
      o.position.set(d.x + Math.sin(t * d.sw * 0.6 + d.ph) * 0.8, d.y, d.z + Math.cos(t * d.sw * 0.4 + d.ph) * 0.5);
      o.rotation.set(d.rx + t * d.rs, d.ry + t * d.rs * 0.7, Math.sin(t + d.ph));
      o.scale.setScalar(d.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  return { mesh: im, update };
}

function goldDust(n, bounds, tex) {
  const pos = new Float32Array(n * 3), base = [];
  const r = rand(23);
  for (let i = 0; i < n; i++) {
    base.push([bounds.x0 + r() * (bounds.x1 - bounds.x0), bounds.y0 + r() * (bounds.y1 - bounds.y0), bounds.z0 + r() * (bounds.z1 - bounds.z0), 0.15 + r() * 0.4, r() * 6.28]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size: 0.28, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc76b, opacity: 0.9 });
  const pts = new THREE.Points(g, m);
  const update = (t) => {
    for (let i = 0; i < n; i++) {
      const b = base[i];
      const yy = reduce ? b[1] : bounds.y0 + ((b[1] - bounds.y0 + t * b[3]) % (bounds.y1 - bounds.y0));
      pos[i * 3] = b[0] + Math.sin(t * 0.3 + b[4]) * 0.6; pos[i * 3 + 1] = yy; pos[i * 3 + 2] = b[2] + Math.cos(t * 0.25 + b[4]) * 0.6;
    }
    g.attributes.position.needsUpdate = true;
  };
  update(0);
  return { points: pts, update };
}

function ridge(width, z, height, color, seed, rough = 1) {
  const seg = 120, sh = new THREE.Shape();
  sh.moveTo(-width / 2, -40);
  for (let i = 0; i <= seg; i++) {
    const x = -width / 2 + (i / seg) * width, u = i / seg;
    const y = height * (0.35 + 0.65 * fbm(u * 6 * rough + seed, seed)) + Math.sin(u * Math.PI * 7 + seed) * height * 0.12;
    sh.lineTo(x, y);
  }
  sh.lineTo(width / 2, -40); sh.closePath();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color, fog: true }));
  m.position.z = z;
  return m;
}

/* -------------------------------------------------------- render loop */
const views = [];
function loop() {
  let prev = performance.now();
  const step = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    for (const v of views) if (v.visible || v.dirty) { v.tick(now / 1000, dt); v.dirty = false; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function watch(el, v) {
  new IntersectionObserver((es) => { for (const e of es) v.visible = e.isIntersecting; }, { rootMargin: '80px' }).observe(el);
}
function fit(renderer, camera, el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  // widen the view on tall phone screens so the temple and arch still fit
  if (camera.userData.baseFov == null) camera.userData.baseFov = camera.fov;
  const a = w / h; camera.fov = a < 1 ? Math.min(78, camera.userData.baseFov / Math.pow(a, 0.55)) : camera.userData.baseFov;
  camera.updateProjectionMatrix();
}

/* ============================================================ HERO */
function initHero() {
  const canvas = document.getElementById('hero-gl');
  if (!canvas) return;
  const { r, env } = makeRenderer(canvas);
  const M = mats(env);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a1030, 0.0075);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);

  const skyM = sky(); scene.add(skyM);
  const st = stars(low ? 900 : 2200); scene.add(st);
  scene.add(new THREE.HemisphereLight(0x6f6aa8, 0x2a1410, 0.55));
  const key = new THREE.DirectionalLight(0xffcf8a, 1.4); key.position.set(-18, 30, 30);
  if (!low) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 140 }); }
  scene.add(key);
  const templeLight = new THREE.PointLight(0xffb84d, 900, 90, 1.6); templeLight.position.set(0, 18, -40); scene.add(templeLight);
  const gateLight = new THREE.PointLight(0xffc670, 120, 30, 1.8); gateLight.position.set(0, 9, 23); scene.add(gateLight);

  const ground = mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2b1d1c, roughness: 1 }), false, true);
  scene.add(ground);
  const path = mesh(new THREE.PlaneGeometry(7, 90).rotateX(-Math.PI / 2).translate(0, 0.02, 0), M.paving, false, true);
  scene.add(path);

  const gop = gopuram(M, { w: 18, d: 10, tiers: 7 }); gop.group.position.set(0, 0, -34); scene.add(gop.group);
  const wall = new THREE.Group();
  const wp = [box(26, 9, 2, -22, 4.5, 0), box(26, 9, 2, 22, 4.5, 0), box(26, 0.5, 2.6, -22, 9.2, 0), box(26, 0.5, 2.6, 22, 9.2, 0)];
  wall.add(mesh(merge(wp), M.stone2)); wall.position.z = -34; scene.add(wall);
  const vim = vimana(M, 1.05); vim.group.position.set(0, 2, -66); scene.add(vim.group);

  const glowT = glowTex();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffc66b, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.set(70, 70, 1); halo.position.set(0, 24, -72); scene.add(halo);

  const rays = new THREE.Group();
  const rmat = new THREE.MeshBasicMaterial({ map: rayTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7 + i * 1.5, 70), rmat.clone());
    p.position.set((i - 2) * 6, 34, -50); p.rotation.z = (i - 2) * 0.16; p.material.opacity = 0.35 + (i % 2) * 0.2;
    p.userData.ph = i * 1.3; rays.add(p);
  }
  scene.add(rays);

  const ridges = [
    ridge(700, -150, 34, 0x1f1838, 1.3), ridge(800, -210, 52, 0x18132e, 3.1), ridge(900, -290, 70, 0x120f25, 5.7, 0.8), ridge(1000, -380, 90, 0x0d0b1d, 8.2, 0.7),
  ];
  ridges.forEach((m) => scene.add(m));

  const tor = torana(M); tor.group.position.set(0, 0, 20); scene.add(tor.group);

  const lampGlow = new THREE.SpriteMaterial({ map: glowT, color: 0xffb54a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const lamps = [];
  for (let z = 14; z >= -26; z -= 6.5) for (const x of [-4.6, 4.6]) { const l = lampPost(M, lampGlow); l.position.set(x, 0, z); scene.add(l); lamps.push(l); }

  const mist = []; const mt = mistTex();
  for (let i = 0; i < (low ? 6 : 12); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, opacity: 0.32, depthWrite: false, color: 0xd8c8ff }));
    s.scale.set(60 + Math.random() * 40, 18 + Math.random() * 8, 1);
    s.position.set((Math.random() - 0.5) * 120, 1 + Math.random() * 6, -20 - Math.random() * 100);
    s.userData.v = 0.4 + Math.random() * 0.8; scene.add(s); mist.push(s);
  }
  const pet = petals(low ? 120 : 320, { x0: -16, x1: 16, y0: 0, y1: 18, z0: -30, z1: 46 }); scene.add(pet.mesh);
  const dust = goldDust(low ? 260 : 700, { x0: -22, x1: 22, y0: 0, y1: 26, z0: -60, z1: 40 }, glowT); scene.add(dust.points);

  const curve = new THREE.CatmullRomCurve3([new V3(0, 4.4, 46), new V3(0, 4.2, 32), new V3(0, 4.0, 22), new V3(0, 3.7, 12), new V3(0, 3.3, 0), new V3(0, 3.0, -10)]);
  const look0 = new V3(0, 10, -40), look1 = new V3(0, 15, -50);
  const intro = { k: reduce ? 1 : 0 };
  const from = new V3(0, 22, 95);
  const cur = new V3(), look = new V3();
  if (!reduce) gsap.to(intro, { k: 1, duration: 5, ease: 'power2.inOut', delay: 0.2 });
  html.classList.add('hero-gl-on');

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const b of tor.bells) {
      if (ray.intersectObject(b, true).length) { b.userData.kick = 1; ringBell(1); break; }
    }
  });
  html.addEventListener('vk:bell', () => tor.bells.forEach((b, i) => { b.userData.kick = Math.max(b.userData.kick, 0.6 - i * 0.1); }));

  const view = { visible: true, dirty: true };
  let mx = 0, my = 0;
  if (!state.coarse && !reduce) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
  view.tick = (t, dt) => {
    const p = reduce ? 0.18 : state.heroProgress;
    curve.getPointAt(Math.min(1, p), cur);
    if (intro.k < 1) cur.lerpVectors(from, cur, intro.k);
    camera.position.copy(cur);
    camera.position.x += mx * 1.4; camera.position.y -= my * 0.8;
    look.lerpVectors(look0, look1, p); camera.lookAt(look);
    st.material.uniforms.t.value = t;
    pet.update(t, dt); dust.update(t);
    for (const s of mist) { if (!reduce) { s.position.x += s.userData.v * dt; if (s.position.x > 80) s.position.x = -80; } }
    for (const b of tor.bells) {
      const u = b.userData; u.kick *= Math.pow(0.35, dt);
      b.rotation.z = Math.sin(t * 1.6 + u.phase) * (reduce ? 0 : u.amp) + Math.sin(t * 7) * u.kick * 0.35;
    }
    rays.children.forEach((m) => { m.material.opacity = 0.25 + 0.15 * Math.sin(t * 0.5 + m.userData.ph); });
    lamps.forEach((l, i) => { l.userData.glow.material.opacity = 0.75 + 0.2 * Math.sin(t * 9 + i * 1.7); });
    halo.material.opacity = 0.6 + 0.1 * Math.sin(t * 0.7);
    r.render(scene, camera);
  };
  const resize = () => { fit(r, camera, canvas); view.dirty = true; };
  addEventListener('resize', resize); resize();
  watch(canvas, view);
  views.push(view);
  r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); html.classList.remove('hero-gl-on'); html.classList.add('hero-gl-lost'); view.tick = () => {}; });
}
const html = document.documentElement;

/* ======================================================== TEMPLE EXPLORER */
const PRESETS = {
  sunrise: { top: 0x3b5d9c, mid: 0xe7a77a, bot: 0xf6c48a, sun: [1, 0.12, 0.35], sunCol: 0xffb067, sunAmt: 1, hemi: [0x9fb6e8, 0x6a4b2f, 0.8], light: 2.2, fog: 0xdcae8f, fogD: 0.0021, stars: 0, exp: 0.95, lamps: 0.3, env: 0.9 },
  day: { top: 0x2f6fc0, mid: 0x8fbbe6, bot: 0xd6e4ee, sun: [0.4, 0.9, 0.3], sunCol: 0xfff2d6, sunAmt: 0.4, hemi: [0xbfd8ff, 0x7a6a4a, 1.1], light: 2.6, fog: 0xbcd0e0, fogD: 0.0016, stars: 0, exp: 0.9, lamps: 0, env: 1.1 },
  sunset: { top: 0x2a1f4e, mid: 0xc4566a, bot: 0xf59a52, sun: [-1, 0.08, -0.25], sunCol: 0xff8a3d, sunAmt: 1.1, hemi: [0x9a7ab8, 0x5a3220, 0.7], light: 2.0, fog: 0xc07a6a, fogD: 0.0024, stars: 0.15, exp: 1.0, lamps: 0.6, env: 0.85 },
  night: { top: 0x050818, mid: 0x161440, bot: 0x3a1e3a, sun: [0.3, 0.6, -0.7], sunCol: 0x9db4ff, sunAmt: 0.08, hemi: [0x4a5590, 0x1a1010, 0.45], light: 0.35, fog: 0x1a1430, fogD: 0.0028, stars: 1, exp: 1.15, lamps: 1, env: 0.55 },
};
const SPOTS = {
  gopuram: { pos: [26, 18, 92], target: [0, 14, 45] },
  dhwaja: { pos: [16, 9, 44], target: [0, 9, 27] },
  vimana: { pos: [-26, 26, 34], target: [0, 12, 0] },
  corridor: { pos: [28, 5, 30], target: [-6, 4, 38] },
  tank: { pos: [104, 22, 46], target: [72, -2, 2] },
  varaha: { pos: [72, 10, -50], target: [56, 4, -30] },
  hills: { pos: [-150, 70, 210], target: [0, 20, 0] },
  home: { pos: [88, 52, 122], target: [8, 6, 0] },
};
const TANK = { x: 72, z: 2, w: 34, d: 34 };

function heightAt(x, z) {
  const rr = Math.hypot(x, z);
  let h = 0;
  const pl = smooth(92, 150, rr);
  h += pl * (14 + fbm(x * 0.012 + 3, z * 0.012) * 40);
  const peaks = [[0, 210, 64], [0.9, 200, 52], [1.8, 230, 70], [2.7, 195, 48], [3.6, 215, 60], [4.5, 205, 56], [5.4, 225, 66]];
  for (const [a, r0, ph] of peaks) {
    const px = Math.cos(a) * r0, pz = Math.sin(a) * r0;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    h += ph * Math.exp(-d2 / (2 * 46 * 46));
  }
  h += (fbm(x * 0.05, z * 0.05) - 0.5) * 2.2 * smooth(60, 100, rr);
  if (Math.abs(x - TANK.x) < TANK.w / 2 + 1 && Math.abs(z - TANK.z) < TANK.d / 2 + 1) h = Math.min(h, -3.5);
  return h;
}
function terrain(segs) {
  const size = 640;
  const g = new THREE.PlaneGeometry(size, size, segs, segs).rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const c1 = new THREE.Color(0x4b6b3a), c2 = new THREE.Color(0x35512c), c3 = new THREE.Color(0x7a6a52), c4 = new THREE.Color(0xb3a27f), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z);
    p.setY(i, h);
    const rr = Math.hypot(x, z);
    c.copy(c1).lerp(c2, smooth(10, 40, h)).lerp(c3, smooth(45, 80, h));
    c.lerp(c4, 1 - smooth(70, 95, rr));
    c.multiplyScalar(0.9 + fbm(x * 0.1, z * 0.1) * 0.2);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false, true);
}
function trees(n) {
  const g = merge([new THREE.CylinderGeometry(0.25, 0.35, 2, 5).translate(0, 1, 0), new THREE.IcosahedronGeometry(2, 0).scale(1, 1.25, 1).translate(0, 3.8, 0)]);
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), n);
  const r = rand(5), o = new THREE.Object3D(), c = new THREE.Color();
  let k = 0;
  for (let tries = 0; k < n && tries < n * 6; tries++) {
    const a = r() * Math.PI * 2, rr = 88 + r() * 220, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.abs(x - TANK.x) < 26 && Math.abs(z - TANK.z) < 26) continue;
    const h = heightAt(x, z); if (h > 75) continue;
    o.position.set(x, h - 0.3, z); o.scale.setScalar(0.7 + r() * 1.2); o.rotation.y = r() * 6; o.updateMatrix();
    im.setMatrixAt(k, o.matrix); im.setColorAt(k, c.setHSL(0.26 + r() * 0.06, 0.45, 0.2 + r() * 0.12)); k++;
  }
  im.count = k; im.castShadow = !low;
  return im;
}

function initTemple() {
  const canvas = document.getElementById('temple-gl');
  if (!canvas) return;
  const { r, env } = makeRenderer(canvas);
  const M = mats(env);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xdcae8f, 0.002);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 3000);
  const skyM = sky(1400); scene.add(skyM);
  const st = stars(low ? 700 : 1800, 1300); scene.add(st);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2); scene.add(sun); scene.add(sun.target);
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 1, far: 500 }); sun.shadow.bias = -0.0008; }

  scene.add(terrain(low ? 110 : 190));
  scene.add(trees(low ? 260 : 650));
  const pave = mesh(new THREE.PlaneGeometry(84, 104).rotateX(-Math.PI / 2).translate(0, 0.05, 0), M.paving, false, true); scene.add(pave);

  const outerW = 80, outerD = 100;
  scene.add(prakara(M, outerW, outerD, 8, 1.8, 20));
  scene.add(corridors(M, outerW, outerD, 3.2, 4.4, 20));
  const g1 = gopuram(M, { w: 20, d: 11, tiers: 5, baseH: 7, tierH: 2.7 }); g1.group.position.set(0, 0, outerD / 2); scene.add(g1.group);
  const innerW = 44, innerD = 54;
  scene.add(prakara(M, innerW, innerD, 6.5, 1.4, 11));
  const g2 = gopuram(M, { w: 11, d: 6, tiers: 3, baseH: 5.5, tierH: 2.1 }); g2.group.position.set(0, 0, innerD / 2); scene.add(g2.group);
  const dh = dhwaja(M, 16); dh.position.set(0, 0, 33); scene.add(dh);
  const balipeetam = mesh(merge([box(3, 1, 3, 0, 0.5, 0)]), M.gold); balipeetam.position.set(0, 0, 37.5); scene.add(balipeetam);
  const vim = vimana(M, 1); vim.group.position.set(0, 0, -2); scene.add(vim.group);
  const inner = corridors(M, innerW, innerD, 2.6, 4, 11); scene.add(inner);
  for (const [x, z, s] of [[-30, -38, 0.7], [30, -38, 0.7], [-28, 30, 0.55]]) { const m = smallMandapam(M, s); m.position.set(x, 0, z); scene.add(m); }

  const tank = pushkarini(M, TANK.w, TANK.d, 6); tank.group.position.set(TANK.x, 0, TANK.z); scene.add(tank.group);
  const varaha = new THREE.Group();
  const vp = [box(8, 1, 8, 0, 0.5, 0), box(6, 5, 6, 0, 3.5, 0), box(6.8, 0.5, 6.8, 0, 6.25, 0), box(4.4, 2, 4.4, 0, 7.5, 0)];
  varaha.add(mesh(merge(vp), M.stone));
  varaha.add(mesh(merge([new THREE.LatheGeometry([[0, 0], [2.4, 0], [2.6, 0.6], [1.9, 1.9], [0.7, 2.5], [0, 2.6]].map(([a, b]) => new THREE.Vector2(a, b)), 8).translate(0, 8.5, 0), kalasaGeo(0.7).translate(0, 11, 0)]), M.gold));
  varaha.position.set(56, 0, -30); scene.add(varaha);

  const glowT = glowTex();
  const lampMat = new THREE.SpriteMaterial({ map: glowT, color: 0xffb04a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const lampGroup = new THREE.Group();
  const addLamp = (x, y, z, s = 3) => { const sp = new THREE.Sprite(lampMat); sp.position.set(x, y, z); sp.scale.set(s, s, 1); lampGroup.add(sp); };
  for (let x = -outerW / 2; x <= outerW / 2; x += 6) { addLamp(x, 9.2, -outerD / 2); if (Math.abs(x) > 12) addLamp(x, 9.2, outerD / 2); }
  for (let z = -outerD / 2; z <= outerD / 2; z += 6) { addLamp(-outerW / 2, 9.2, z); addLamp(outerW / 2, 9.2, z); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; addLamp(Math.cos(a) * 9, 3, -2 + Math.sin(a) * 9, 2.4); }
  for (let x = -TANK.w / 2; x <= TANK.w / 2; x += 5) { addLamp(TANK.x + x, 1.4, TANK.z + TANK.d / 2 + 0.5, 2); addLamp(TANK.x + x, 1.4, TANK.z - TANK.d / 2 - 0.5, 2); }
  scene.add(lampGroup);
  const vimLight = new THREE.PointLight(0xffb85a, 0, 70, 1.5); vimLight.position.set(0, 26, 12); scene.add(vimLight);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffc66b, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  halo.scale.set(44, 44, 1); halo.position.set(0, 16, -2); scene.add(halo);
  const pet = petals(low ? 60 : 140, { x0: -40, x1: 40, y0: 0, y1: 30, z0: -50, z1: 60 }); scene.add(pet.mesh);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.minDistance = 14; controls.maxDistance = 420; controls.maxPolarAngle = Math.PI * 0.485;
  controls.autoRotateSpeed = 0.6; controls.zoomToCursor = true;
  controls.listenToKeyEvents(canvas);
  camera.position.set(...SPOTS.home.pos); controls.target.set(...SPOTS.home.target); controls.update();

  const view = { visible: false, dirty: true, preset: 'sunrise' };
  const P = { top: new THREE.Color(), mid: new THREE.Color(), bot: new THREE.Color(), sunCol: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), sun: new V3(), sunAmt: 0, hemi: 0, light: 0, fogD: 0, stars: 0, exp: 1, lamps: 0, env: 1 };
  const apply = () => {
    const u = skyM.material.uniforms;
    u.top.value.copy(P.top); u.mid.value.copy(P.mid); u.bot.value.copy(P.bot); u.sunCol.value.copy(P.sunCol); u.sunAmt.value = P.sunAmt;
    u.sunDir.value.copy(P.sun).normalize();
    sun.position.copy(P.sun).normalize().multiplyScalar(260); sun.color.copy(P.sunCol).lerp(new THREE.Color(0xffffff), 0.45); sun.intensity = P.light;
    hemi.color.copy(P.hs); hemi.groundColor.copy(P.hg); hemi.intensity = P.hemi;
    scene.fog.color.copy(P.fog); scene.fog.density = P.fogD;
    st.material.uniforms.op.value = P.stars; st.visible = P.stars > 0.01;
    r.toneMappingExposure = P.exp;
    lampMat.opacity = P.lamps; vimLight.intensity = P.lamps * 1600; halo.material.opacity = P.lamps * 0.55;
    for (const m of Object.values(M)) if (m.envMap) m.envMapIntensity = (m === M.gold ? 1.25 : m === M.goldDark ? 1 : m === M.water ? 1.1 : 0.25) * P.env;
    view.dirty = true;
  };
  const setP = (name, dur = 1.6) => {
    const q = PRESETS[name]; if (!q) return;
    view.preset = name;
    const tgt = { top: new THREE.Color(q.top), mid: new THREE.Color(q.mid), bot: new THREE.Color(q.bot), sunCol: new THREE.Color(q.sunCol), fog: new THREE.Color(q.fog), hs: new THREE.Color(q.hemi[0]), hg: new THREE.Color(q.hemi[1]) };
    const num = { sunAmt: q.sunAmt, hemi: q.hemi[2], light: q.light, fogD: q.fogD, stars: q.stars, exp: q.exp, lamps: q.lamps, env: q.env };
    const sunT = new V3(...q.sun);
    if (reduce || dur === 0) {
      for (const k in tgt) P[k].copy(tgt[k]); Object.assign(P, num); P.sun.copy(sunT); apply(); return;
    }
    const from = {}; for (const k in tgt) from[k] = P[k].clone(); const fromN = {}; for (const k in num) fromN[k] = P[k]; const fromS = P.sun.clone();
    const o = { k: 0 };
    gsap.to(o, { k: 1, duration: dur, ease: 'sine.inOut', onUpdate: () => {
      for (const k in tgt) P[k].copy(from[k]).lerp(tgt[k], o.k);
      for (const k in num) P[k] = fromN[k] + (num[k] - fromN[k]) * o.k;
      P.sun.copy(fromS).lerp(sunT, o.k); apply();
    } });
  };
  setP('sunrise', 0);

  let flying = null;
  const fly = (name) => {
    const s = SPOTS[name]; if (!s) return;
    controls.autoRotate = false;
    if (flying) flying.kill();
    const p0 = camera.position.clone(), t0 = controls.target.clone(), p1 = new V3(...s.pos), t1 = new V3(...s.target);
    if (reduce) { camera.position.copy(p1); controls.target.copy(t1); controls.update(); view.dirty = true; return; }
    const o = { k: 0 };
    const lift = Math.max(0, 40 - Math.min(p0.y, p1.y)) * 0.5;
    flying = gsap.to(o, { k: 1, duration: 2.2, ease: 'power2.inOut', onUpdate: () => {
      camera.position.lerpVectors(p0, p1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * lift;
      controls.target.lerpVectors(t0, t1, o.k); controls.update(); view.dirty = true;
    } });
  };
  controls.addEventListener('change', () => { view.dirty = true; });
  controls.addEventListener('start', () => { if (flying) flying.kill(); html.dispatchEvent(new CustomEvent('vk:temple-user')); });

  view.tick = (t, dt) => {
    controls.update();
    st.material.uniforms.t.value = t;
    if (!reduce) pet.update(t, dt);
    tank.water.material.roughness = 0.06 + 0.03 * Math.sin(t * 0.8);
    r.render(scene, camera);
  };
  const resize = () => { fit(r, camera, canvas); view.dirty = true; };
  new ResizeObserver(resize).observe(canvas); resize();
  watch(canvas, view);
  views.push(view);
  html.classList.add('temple-gl-on');
  r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); html.classList.remove('temple-gl-on'); html.classList.add('temple-gl-lost'); view.tick = () => {}; });

  const api = {
    preset: (n) => setP(n), fly, reset: () => fly('home'),
    rotate: (on) => { controls.autoRotate = on; if (on && flying) flying.kill(); view.dirty = true; },
    snap: (n, pos, target) => { setP(n, 0); if (pos) { camera.position.set(...pos); controls.target.set(...target); controls.update(); } view.tick(performance.now() / 1000, 0); return canvas.toDataURL('image/jpeg', 0.9); },
  };
  window.__vkTemple = api;
  html.dispatchEvent(new CustomEvent('vk:temple-ready', { detail: api }));
}

export function start() {
  initHero();
  initTemple();
  loop();
}
