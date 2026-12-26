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
