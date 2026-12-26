/*
 * Rua (sample brand): a rice company standing on one still waterline (Three.js r187).
 *
 * The canvas fills the screen and stays there. A waterline crosses it from edge to edge. What
 * stands above the line is the field now; what hangs below it, in the water, is not a true
 * reflection but what the field will become. Both halves are real 3D scenes: the lower one is
 * built upright and turned upside down, drawn to a texture, then seen through moving water.
 * Scrolling (or dragging sideways) slides everything along the line; the turn button rolls the
 * whole world over, so the harvest stands on top.
 *
 * ui.js owns the state (window.RUA) and says "rua" on document when it changes.
 *   step(dt)       : moves the page and the words; P is where the page is, y the line in pixels
 *   up, down, ox, w: how much room the words leave above and below the line, stop by stop
 *   state          : land, day, form, dish, rice, tonnes, flip
 *   colours(id)    : sky and water colours of a stop
 * This file only listens and draws. Everything is built in code: no images or models.
 *
 * Fallbacks: without WebGL a flat drawing follows the same state (ui.js). Reduced motion jumps
 * to the end of every change. Low-power phones (or ?lite) get fewer plants, ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, InstancedMesh, InstancedBufferGeometry, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, LatheGeometry, CylinderGeometry, CircleGeometry, IcosahedronGeometry, LineSegments, Sprite, SpriteMaterial, CanvasTexture,
  Vector2, Vector3, Vector4, Plane, Color, MathUtils, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, BackSide, DoubleSide, PMREMGenerator, HalfFloatType, SRGBColorSpace,
  DirectionalLight, HemisphereLight,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement, O = window.RUA, S = O?.state;
const canvas = document.getElementById('gl'), stage = document.getElementById('stage');
const rmq = matchMedia('(prefers-reduced-motion: reduce)'); let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = ((navigator.hardwareConcurrency || 8) <= 4 && coarse) || (navigator.deviceMemory || 8) <= 3 || /[?&]lite\b/.test(location.search);
const Q = (weak, phone, desk) => (low ? weak : coarse ? phone : desk); // how much to draw

const { lerp, clamp } = MathUtils, PI = Math.PI, TAU = PI * 2;
const V = (x, y, z) => new Vector3(x, y, z), col = (c) => new Color(c), tmp = new Object3D();
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (color, rough = 0.8, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
// small seeded random, so the field looks the same on every visit
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - X), b = f(y - Y), c = f(z - Z), h = (i, j, k) => hash(X + i, Y + j, Z + k);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), a), lerp(h(0, 1, 0), h(1, 1, 0), a), b), lerp(lerp(h(0, 0, 1), h(1, 0, 1), a), lerp(h(0, 1, 1), h(1, 1, 1), a), b), c);
}
/* a number that moves towards its target; reduced motion jumps */
const eased = [];
function ease(v, k = 5) { const o = { v, to: v, k }; eased.push(o); return o; }
function runEased(dt) {
  let busy = false;
  for (const o of eased) { if (o.v === o.to) continue; busy = true; if (reduce || O.jump) { o.v = o.to; continue; } o.v += (o.to - o.v) * (1 - Math.exp(-dt * o.k)); if (Math.abs(o.to - o.v) < 0.0008) o.v = o.to; }
  return busy;
}
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
const paint = (g, c, f) => { // one colour, or f(x,y,z) -> brightness or a colour, as vertex colours
  const n = g.attributes.position.count, a = new Float32Array(n * 3), q = g.attributes.position, k = col(c), w = new Color();
  for (let i = 0; i < n; i++) { const m = f ? f(q.getX(i), q.getY(i), q.getZ(i)) : 1; w.copy(k); if (typeof m === 'number') w.multiplyScalar(m); else w.copy(m); a[i * 3] = w.r; a[i * 3 + 1] = w.g; a[i * 3 + 2] = w.b; } g.setAttribute('color', new BufferAttribute(a, 3)); return g;
};
const join = (list) => mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k); return q; }));
const set = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); return tmp.matrix; };
const at = (g, ...a) => g.applyMatrix4(set(...a));
const warp = (g, f) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = f(q.getX(i), q.getY(i), q.getZ(i)); q.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
const put = (im, i, ...a) => im.setMatrixAt(i, set(...a));
const many = (g, m, n, parent) => { const o = new InstancedMesh(g, m, n); o.frustumCulled = false; parent.add(o); return o; };
