/*
 * Bhurbhuri (sample brand): one block of earth, always on screen (Three.js r187).
 *
 * There is one stage (#stage) and one block of land in it. The page never moves the
 * stage out of sight: on a phone it stays pinned above the text, on a wide screen
 * beside it. Every control changes this block, so whatever you can tap, you can
 * also see working.
 *
 * ui.js owns the state (window.BHU) and says "bhu" on document when it changes:
 *   view : hero | clod | roots | pair | cover | drum | order
 *   crop, field (deep | shallow), pair, cover, sky (rain | noon), drum, order
 * This file only listens and draws. Everything is built in code: no images or models.
 *
 * Fallbacks: without WebGL the flat SVG in the stage follows the same state. Reduced
 * motion jumps to the end of every change. Low-power phones get no shadows, pixel
 * ratio 1.25 and about 30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute, InstancedBufferAttribute,
  CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry, LatheGeometry,
  CatmullRomCurve3, RepeatWrapping, Vector2, Vector3, Color, MathUtils, PCFShadowMap,
  MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide, CanvasTexture, SRGBColorSpace, NoColorSpace, PMREMGenerator,
  ShaderChunk, DirectionalLight, HemisphereLight, NeutralToneMapping, DataTexture, RGBAFormat, LinearFilter, LinearMipmapLinearFilter,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement;
const B = window.BHU;
const stage = document.getElementById('stage'), canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 && coarse || (navigator.deviceMemory || 8) <= 3 || /[?&]lite\b/.test(location.search);

const { lerp, clamp } = MathUtils;
const V = (x, y, z) => new Vector3(x, y, z);
const UP = V(0, 1, 0);
const tmp = new Object3D();
const col = (c) => new Color(c);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const std = (color, rough = 0.8, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// Small seeded random, so the land looks the same on every visit.
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The block, in metres. Its top is y = 0.
const W = 1.7, D = 1.15, H = 1.85, FX = W / 2, FZ = D / 2;

/* A number that moves towards its target; reduced motion jumps. */
const eased = [];
function ease(v, k = 3) { const o = { v, to: v, k }; eased.push(o); return o; }
function runEased(dt) {
  let busy = false;
  for (const o of eased) {
    if (o.v === o.to) continue;
    if (reduce) { o.v = o.to; continue; }
    const step = o.rate ? Math.sign(o.to - o.v) * Math.min(Math.abs(o.to - o.v), o.rate * dt) : (o.to - o.v) * (1 - Math.exp(-dt * o.k));
    o.v += step; if (Math.abs(o.to - o.v) < 0.0006) o.v = o.to; else busy = true;
  }
  return busy;
}
