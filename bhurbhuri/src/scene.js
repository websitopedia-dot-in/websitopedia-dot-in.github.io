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
/* ---------- earth: three tileable textures and one soil material ---------- */

// Tileable value noise on an n x n lattice.
function lattice(n, seed) {
  const R = rng(seed), t = new Float32Array(n * n); for (let i = 0; i < t.length; i++) t[i] = R();
  return (u, v) => {
    const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, X = ((xi % n) + n) % n, Y = ((yi % n) + n) % n, X1 = (X + 1) % n, Y1 = (Y + 1) % n;
    const p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
    return lerp(lerp(t[Y * n + X], t[Y * n + X1], p), lerp(t[Y1 * n + X], t[Y1 * n + X1], p), q);
  };
}
const N8 = lattice(8, 3), N16 = lattice(16, 5), N32 = lattice(32, 7), N64 = lattice(64, 11);
const fbmT = (u, v) => N8(u, v) * 0.45 + N16(u, v) * 0.28 + N32(u, v) * 0.17 + N64(u, v) * 0.1;
const relief = (x, z) => fbmT(x * 0.37 + 0.2, z * 0.37 + 0.6);

/* One RGBA texture holds four grey maps, so the soil needs one lookup per scale:
   R crumbly earth, G weathered rock, B basalt, A slow noise for the edges between them. */
function earthTex(S) {
  const crumbs = (seed, n, r0, r1, gap) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), R = rng(seed);
    g.fillStyle = `rgb(${gap},${gap},${gap})`; g.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, r = lerp(r0, r1, Math.pow(R(), 3)) * S / 512, k = 96 + R() * 90, m = 6 + Math.floor(R() * 4), a0 = R() * 6;
      const pts = Array.from({ length: m }, (_, j) => { const a = a0 + j / m * 6.283, q = r * (0.7 + R() * 0.5); return [Math.cos(a) * q, Math.sin(a) * q * 0.85]; });
      for (const ox of x < r * 1.3 ? [0, S] : x > S - r * 1.3 ? [0, -S] : [0]) for (const oy of y < r * 1.3 ? [0, S] : y > S - r * 1.3 ? [0, -S] : [0]) {
        const draw = (dx, dy, q, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo : g.moveTo).call(g, x + ox + dx + px * q, y + oy + dy + py * q)); g.fill(); };
        draw(r * 0.12, r * 0.2, 1.1, 'rgba(20,20,20,.55)'); draw(0, 0, 1, `rgb(${k},${k},${k})`); draw(-r * 0.14, -r * 0.2, 0.62, `rgba(255,255,255,${0.08 + R() * 0.12})`);
      }
    }
    return g.getImageData(0, 0, S, S).data;
  };
  const earth = crumbs(21, 5200, 2.2, 15, 58), murram = crumbs(33, 1500, 3, 30, 120);
  // basalt: cells with thin dark joints
  const R = rng(9), n = 6, pt = Array.from({ length: n * n }, () => [R(), R(), R()]), data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4, wob = (N32(u, v) - 0.5) * 0.35, cx = u * n + wob, cy = v * n + wob * 0.8, X = Math.floor(cx), Y = Math.floor(cy);
    let d1 = 9, d2 = 9, id = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = pt[(((Y + b) % n + n) % n) * n + ((X + a) % n + n) % n], dx = X + a + q[0] - cx, dy = (Y + b + q[1] - cy) * 1.25, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; id = q[2]; } else if (d < d2) d2 = d; }
    const f = fbmT(u, v);
    data[i] = earth[i] * (0.75 + 0.5 * f);
    data[i + 1] = murram[i] * (0.7 + 0.6 * f);
    data[i + 2] = (110 + id * 60 + (N64(u, v) - 0.5) * 60 + (0.5 - d1) * 40) * smooth(0.0, 0.1, d2 - d1);
    data[i + 3] = f * 255;
  }
  const t = new DataTexture(data, S, S, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = NoColorSpace; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// what the soil shader reads; the scene moves these
const soil = { uEarth: { value: null }, uRock: { value: 1.72 }, uWet: { value: 0.0 }, uDry: { value: 0 }, uLife: { value: 0.6 }, uBrew: { value: 0 }, uMud: { value: 0 } };

/* The soil is coloured by its real position: x or z along the face, y down. */
function soilMat(top) {
  const m = std('#ffffff', 0.95);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, soil);
    s.vertexShader = `varying vec3 vP; varying vec3 vNn;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNn = normal;');
    s.fragmentShader = `varying vec3 vP; varying vec3 vNn; uniform sampler2D uEarth; uniform float uRock, uWet, uDry, uLife, uBrew, uMud; vec3 gMix; float gWet;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `
        vec2 q = ${top ? 'vP.xz' : '(abs(vNn.x) > 0.6 ? vec2(vP.z + 3.1, vP.y) : vP.xy)'};
        vec4 a = texture2D(uEarth, q * 1.35), b = texture2D(uEarth, q * 0.42 + 0.31);
        float dep = -vP.y, n = b.a - 0.5;
        float rock = smoothstep(-0.02, 0.02, dep - uRock + n * 0.3);
        float mur = smoothstep(-0.05, 0.05, dep - uRock + 0.26 + n * 0.42 + (a.g - 0.5) * 0.12) * (1.0 - rock);
        float topS = 1.0 - smoothstep(0.2, 0.5, dep + n * 0.25);
        vec3 sub = mix(vec3(0.085, 0.062, 0.050), vec3(0.235, 0.178, 0.142), a.r);
        vec3 good = mix(vec3(0.030, 0.021, 0.017), vec3(0.150, 0.108, 0.085), a.r);
        vec3 tired = mix(vec3(0.15, 0.125, 0.105), vec3(0.33, 0.285, 0.24), a.r);
        vec3 c = mix(sub, mix(tired, good, uLife), topS);
        vec3 mu = mix(vec3(0.27, 0.165, 0.085), vec3(0.60, 0.42, 0.24), a.g);
        vec3 ba = mix(vec3(0.030, 0.034, 0.042), vec3(0.165, 0.178, 0.205), a.b);
        c = mix(c, mu, mur); c = mix(c, ba, rock);
        float drySkin = ${top ? 'uDry' : 'uDry * (1.0 - smoothstep(0.03, 0.2, dep + n * 0.12))'};
        c = mix(c, vec3(0.50, 0.43, 0.355) * (0.6 + a.r * 0.75), drySkin * 0.85 * (1.0 - rock));
        ${top ? `float ck = texture2D(uEarth, q * 0.62 + 0.17).b; c *= mix(1.0, smoothstep(0.02, 0.30, ck) * 0.8 + 0.2, uDry);
        c = mix(c, vec3(0.30, 0.20, 0.13) * (0.8 + 0.4 * a.a), uMud * 0.8);` : ''}
        gWet = (1.0 - smoothstep(-0.02, 0.03, dep - uWet + n * 0.16)) * step(0.004, uWet) * (1.0 - rock);
        c *= mix(vec3(1.0), vec3(0.50, 0.47, 0.47), gWet);
        c = mix(c, c * vec3(1.06, 1.05, 0.78) + vec3(0.018, 0.015, 0.0), gWet * uBrew);
        diffuseColor.rgb = c;
        gMix = mix(mix(vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), mur), vec3(0.0, 0.0, 1.3), rock);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.95, 0.52, gWet); ${top ? 'roughnessFactor = mix(roughnessFactor, 0.12, uMud);' : ''}`)
      .replace('#include <normal_fragment_maps>', `
        { float e = 0.0018; vec2 Q = ${top ? 'vP.xz' : '(abs(vNn.x) > 0.6 ? vec2(vP.z + 3.1, vP.y) : vP.xy)'};
          vec4 aX = texture2D(uEarth, (Q + vec2(e, 0.0)) * 1.35), aY = texture2D(uEarth, (Q + vec2(0.0, e)) * 1.35), a0 = texture2D(uEarth, Q * 1.35);
          vec2 d = vec2(dot(aX.rgb - a0.rgb, gMix), dot(aY.rgb - a0.rgb, gMix)) / e * ${top ? 'mix(0.010, 0.002, uMud)' : '0.0095'};
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 qx = dFdx(Q), qy = dFdy(Q); vec3 Tn = px * qy.y - py * qx.y, Bn = -px * qy.x + py * qx.x;
          float sg = qx.x * qy.y - qy.x * qx.y; if (abs(sg) > 0.0) { Tn = normalize(Tn) * sign(sg); Bn = normalize(Bn) * sign(sg); normal = normalize(normal - Tn * clamp(d.x, -1.1, 1.1) - Bn * clamp(d.y, -1.1, 1.1)); } }`);
  };
  m.customProgramCacheKey = () => `soil${top ? 1 : 0}`;
  return m;
}

function earthBlock(g) {
  soil.uEarth.value = earthTex(low ? 256 : 512);
  const side = soilMat(false), topM = soilMat(true);
  // the four sides, slightly uneven
  const face = (w, seat) => {
    const f = new PlaneGeometry(w, H, 60, 66), p = f.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), e = smooth(0, 0.08, w / 2 - Math.abs(x)) * smooth(0, 0.06, H / 2 - Math.abs(y));
      p.setZ(i, (relief(x * 2.2 + w, y * 2.2) - 0.5) * 0.05 * e);
    }
    f.translate(0, -H / 2, 0); seat(f); f.computeVertexNormals(); return f;
  };
  const sides = mergeGeometries([
    face(W, (f) => f.translate(0, 0, FZ)), face(D, (f) => f.rotateY(Math.PI / 2).translate(FX, 0, 0)),
    face(W, (f) => f.rotateY(Math.PI).translate(0, 0, -FZ)), face(D, (f) => f.rotateY(-Math.PI / 2).translate(-FX, 0, 0)),
  ]);
  const s = new Mesh(sides, side); s.receiveShadow = true; g.add(s);
  const t = new PlaneGeometry(W, D, 84, 58); t.rotateX(-Math.PI / 2);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, topY(p.getX(i), p.getZ(i)));
  t.computeVertexNormals();
  const tm = new Mesh(t, topM); tm.receiveShadow = true; g.add(tm);
  // loose crumbs lying on top
  const R = rng(4), geo = new IcosahedronGeometry(1, 0), list = [];
  for (let i = 0; i < 260; i++) { const x = (R() - 0.5) * (W - 0.05), z = (R() - 0.5) * (D - 0.05), r = 0.006 + Math.pow(R(), 4) * 0.022; list.push({ p: [x, topY(x, z) + r * 0.3, z], s: [r, r * 0.8, r], r: [R() * 6, R() * 6, 0], c: col('#5a463b').multiplyScalar(0.6 + R() * 0.6) }); }
  g.add(inst(geo, std('#ffffff', 1), list));
}
const topY = (x, z) => { const e = smooth(0, 0.07, FX - Math.abs(x)) * smooth(0, 0.07, FZ - Math.abs(z)); return ((relief(x * 1.9, z * 1.9) - 0.42) * 0.07 + (N16(x * 1.3 + 4, z * 1.3 + 4) - 0.5) * 0.018) * e; };

// list items: { p:[x,y,z], s:number|[x,y,z], r:[x,y,z], c:colour }
function inst(geo, mat, list, cast = true) {
  const m = new InstancedMesh(geo, mat, Math.max(1, list.length));
  list.forEach((it, i) => {
    tmp.position.set(...it.p); tmp.rotation.set(...(it.r || [0, 0, 0]));
    if (Array.isArray(it.s)) tmp.scale.set(...it.s); else tmp.scale.setScalar(it.s ?? 1);
    tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); if (it.c) m.setColorAt(i, it.c);
  });
  tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
  m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m;
}
/* ---------- roots and worms, drawn on the two cut faces ---------- */

const faceOff = (w, u, y) => (relief(u * 2.2 + w, (y + H / 2) * 2.2) - 0.5) * 0.05 * smooth(0, 0.08, w / 2 - Math.abs(u)) * smooth(0, 0.06, H / 2 - Math.abs(y + H / 2));
// a point on a face: u along it, y down, o out of it
const onFace = (f, u, y, o) => (f === 'front' ? V(u, y, FZ + o) : V(FX + o, y, -u));

/* Tubes that share one mesh. aT says when each point appears (0 to 1). */
class Threads {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; }
  // pts: [u, y, t]; r0 to r1 thickness; bury: 0 lies on the face, 1 half inside
  tube(f, pts, r0, r1, c0, c1, bury = 0.3) {
    const w = f === 'front' ? W : D, S = 5, m = pts.length; let q = -1;
    for (let k = 0; k < m; k++) {
      const [u, y, t] = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(m - 1, k + 1)], e = k / (m - 1);
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const r = lerp(r0, r1, e), o = faceOff(w, u, y) + r * (0.6 - bury), base = this.p.length / 3, c = c0.clone().lerp(c1, e);
      for (let s = 0; s < S; s++) {
        const g = s / S * 6.283, ca = Math.cos(g), sa = Math.sin(g), P = onFace(f, u - ty * ca * r, y + tx * ca * r, o + sa * r), Nn = onFace(f, -ty * ca, tx * ca, sa).sub(onFace(f, 0, 0, 0));
        this.p.push(P.x, P.y, P.z); this.n.push(Nn.x, Nn.y, Nn.z); this.c.push(c.r, c.g, c.b); this.t.push(t);
      }
      if (q >= 0) for (let s = 0; s < S; s++) { const n = (s + 1) % S; f === 'front' ? this.i.push(q + s, base + s, q + n, q + n, base + s, base + n) : this.i.push(q + s, q + n, base + s, q + n, base + n, base + s); }
      q = base;
    }
  }
  knot(f, u, y, r, t, c) {
    const w = f === 'front' ? W : D, g = KNOT, o = faceOff(w, u, y) + r * 0.6, C = onFace(f, u, y, o), b = this.p.length / 3, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { this.p.push(C.x + p.getX(i) * r, C.y + p.getY(i) * r, C.z + p.getZ(i) * r); this.n.push(p.getX(i), p.getY(i), p.getZ(i)); this.c.push(c.r, c.g, c.b); this.t.push(t); }
    for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i));
  }
  done(mat) {
    const g = new BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aT', this.t, 1]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), s));
    g.setIndex(this.i); const m = new Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; return m;
  }
}
const KNOT = (() => { const g = new IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4); })();

function threadMat(grow, extra = '') {
  const m = std('#ffffff', 0.62, 0, { vertexColors: true, emissive: '#d9b98a', emissiveIntensity: 0.2, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrow = grow; s.uniforms.uRock = soil.uRock; s.uniforms.uTime = uTime;
    s.vertexShader = `attribute float aT; varying float vT; uniform float uRock, uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; vT = aT; ${extra || `
      { float fl = -uRock + 0.05 + 0.035 * sin(position.x * 23.0 + position.z * 31.0) + 0.03 * sin(aT * 40.0 + position.x * 7.0); if (position.y < fl) transformed.y = fl + (position.y - fl) * 0.05; }`}`);
    s.fragmentShader = `varying float vT; uniform float uGrow;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vT > uGrow) discard;'); s.fragmentShader = oneSided(s.fragmentShader);
  };
  m.customProgramCacheKey = () => `thread${extra.length}`;
  return m;
}

const PALE = col('#fdf1d2'), PALE2 = col('#d9b985'), TAN = col('#efd3a0'), KNOTC = col('#e88f86');

/* One root system. kind: 'fine' (grasses: many equal roots) or 'tap' (one main root). */
function rootSystem(T, f, u0, o, R) {
  const w = (f === 'front' ? W : D) / 2 - 0.03, dmax = o.deep, walk = (u, y, ang, len, r, t0, t1, wob, pull) => {
    const n = Math.max(5, Math.round(len / 0.05)), pts = [[u, y, t0]]; let a = ang;
    for (let i = 1; i <= n; i++) { a += (R() - 0.5) * wob; a = lerp(a, 0, pull); u = clamp(u + Math.sin(a) * len / n, -w, w); y -= Math.cos(a) * len / n; if (y < -dmax) { y = -dmax + (R() - 0.5) * 0.01; } if (y > -0.012) y = -0.012; pts.push([u, y, lerp(t0, t1, i / n)]); }
    return pts;
  };
  const T1 = (y) => 0.96 * Math.pow(clamp(-y / dmax, 0, 1), 0.8);
  const twigs = (pts, n, l0, r, from) => { for (let i = 0; i < n; i++) { const k = 1 + Math.floor((from + (1 - from) * R()) * (pts.length - 2)), [u, y, t] = pts[k], s = R() < 0.5 ? -1 : 1, L = l0 * (0.4 + R() * 0.8); T.tube(f, walk(u, y, s * (0.9 + R() * 0.6), L, r, t + 0.02, Math.min(1, t + 0.02 + L * 0.5), 0.9, 0.06), r, r * 0.45, TAN, PALE2, 0.45); } };
  if (o.kind === 'fine') {
    for (let i = 0; i < o.n; i++) {
      const e = (i + 0.5) / o.n - 0.5, reach = i % 3 === 0 ? 1 : 0.45 + R() * 0.5, len = dmax * reach * 1.04, pts = walk(u0 + e * 0.05, -0.005, e * o.spread * 2 + (R() - 0.5) * 0.25, len, 0, 0, T1(-dmax * reach), 0.42, 0.07);
      T.tube(f, pts, o.r, o.r * 0.42, PALE, TAN, 0.35); twigs(pts, low ? 3 : o.twigs, o.twigL, o.r * 0.5, 0.05);
    }
  } else {
    const pts = walk(u0, 0, 0, dmax * 1.02, 0, 0, 0.96, 0.3, 0.16); T.tube(f, pts, o.r, o.r * 0.2, PALE, TAN, 0.25);
    for (let i = 0; i < o.n; i++) {
      const v = Math.pow((i + 0.3) / o.n, 1.35) * 0.85, k = 1 + Math.floor(v * (pts.length - 3)), [u, y, t] = pts[k], s = i % 2 ? 1 : -1, L = o.side * (1 - v * 0.75) * (0.6 + R() * 0.6), q = walk(u, y, s * (1.15 + R() * 0.25), L, 0, t + 0.01, Math.min(1, t + L * 0.6), 0.5, 0.045);
      T.tube(f, q, o.r * 0.42, o.r * 0.16, PALE, PALE2, 0.4); twigs(q, low ? 1 : 3, 0.12, o.r * 0.2, 0.2);
      if (o.knots && v < 0.45) for (let j = 0; j < 2; j++) { const p = q[Math.min(q.length - 1, 1 + Math.floor(R() * q.length * 0.7))]; T.knot(f, p[0] + (R() - 0.5) * 0.012, p[1] - 0.006, 0.0065 + R() * 0.0055, Math.min(0.95, p[2] + 0.25), KNOTC); }
    }
    if (o.knots) for (let j = 0; j < 5; j++) T.knot(f, u0 + (R() - 0.5) * 0.03, -0.04 - j * 0.035, 0.0085 + R() * 0.005, 0.35 + j * 0.03, KNOTC);
  }
}

/* Earthworms and their burrows. Each worm waits for its turn (aT) and then wriggles. */
function worms(grow) {
  const T = new Threads(), R = rng(77), pink = col('#ff8f86'), band = col('#ffc4b3'), tail = col('#e0675f'), dark = col('#1c120e');
  const spots = [['front', -0.62, -0.17], ['front', 0.3, -0.12], ['front', -0.2, -0.3], ['front', 0.62, -0.33], ['side', 0.2, -0.2], ['front', -0.55, -0.5], ['front', 0.06, -0.55], ['side', -0.3, -0.4], ['front', 0.45, -0.62], ['front', -0.3, -0.1], ['front', -0.72, -0.72], ['side', 0.3, -0.6], ['front', 0.2, -0.82], ['front', 0.7, -0.14], ['side', -0.1, -0.1], ['front', -0.42, -0.9]];
  spots.forEach(([f, u, y], k) => {
    const t = (k + 0.5) / spots.length, n = 18, L = 0.17 + R() * 0.07, a0 = R() * 6.28; let a = a0, U = u, Y = y; const pts = [];
    for (let i = 0; i <= n; i++) { pts.push([U, Math.min(-0.03, Y), t]); a += Math.sin(i * 0.55 + k) * 0.32; U = clamp(U + Math.cos(a) * L / n, -(f === 'front' ? FX : FZ) + 0.03, (f === 'front' ? FX : FZ) - 0.03); Y += Math.sin(a) * L / n * 0.8; }
    T.tube(f, pts, 0.024, 0.022, dark, dark, 0.95);
    const mid = Math.floor(n * 0.3); T.tube(f, pts.slice(0, mid + 1), 0.008, 0.0145, pink, pink, 0); T.tube(f, pts.slice(mid, mid + 4), 0.0168, 0.0168, band, band, 0); T.tube(f, pts.slice(mid + 3), 0.0145, 0.005, pink, tail, 0);
  });
  return T.done(threadMat(grow, `if (color.r > 0.1) { float w = sin(uTime * 2.2 + aT * 60.0 + (position.x + position.z) * 34.0) * 0.006; transformed.y += w; } if (position.y < -uRock + 0.04) vT = 9.0;`));
}
/* ---------- plants ---------- */

const uTime = { value: 0 };
// leaves and roots are lit the same from both sides
const oneSided = (f) => f.replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
class Plant {
  constructor(seed = 1, far = false) { this.far = far; this.R = rng(seed); this.p = []; this.n = []; this.c = []; this.i = []; }
  v(x, y, z, c, k = 1, up = 0.7) {
    this.p.push(x, y, z); const l = Math.hypot(x, z) || 1, a = x / l * 0.6, b = z / l * 0.6, m = Math.hypot(a, up, b);
    this.n.push(a / m, up / m, b / m); this.c.push(c.r * k, c.g * k, c.b * k); return this.p.length / 3 - 1;
  }
  // a long blade: leaves (x,y,z) towards angle a, rises, then bends over
  blade(x, y, z, a, L, w, rise, droop, c0, c1, S = 5, twist = 0.6) {
    if (this.far) S = 2;
    const dx = Math.cos(a), dz = Math.sin(a); let q = -1;
    for (let s = 0; s <= S; s++) {
      const t = s / S, h = y + L * (rise * t - droop * t * t), r = L * t * (1.05 - 0.35 * rise * (1 - t)), k = w * Math.sin(Math.PI * (0.16 + 0.82 * t)) * (s === S ? 0.1 : 1), tw = twist * t, px = -dz * Math.cos(tw), pz = dx * Math.cos(tw), py = Math.sin(tw), c = c0.clone().lerp(c1, t);
      const A = this.v(x + dx * r - px * k, h - py * k, z + dz * r - pz * k, c, 0.86), M = this.v(x + dx * r, h - k * 0.22, z + dz * r, c, 1.08), C = this.v(x + dx * r + px * k, h + py * k, z + dz * r + pz * k, c, 0.96);
      if (q >= 0) this.i.push(q, q + 1, A, q + 1, M, A, q + 1, q + 2, M, q + 2, C, M); q = A;
    }
    return this;
  }
  stem(pts, r0, r1, c0, c1) {
    let q = -1; pts.forEach(([x, y, z], k) => { const t = k / (pts.length - 1), r = lerp(r0, r1, t), c = c0.clone().lerp(c1, t), b = this.p.length / 3; for (let s = 0; s < 4; s++) { const g = s * 1.571; this.p.push(x + Math.cos(g) * r, y, z + Math.sin(g) * r); this.n.push(Math.cos(g) * 0.9, 0.3, Math.sin(g) * 0.9); this.c.push(c.r, c.g, c.b); } if (q >= 0) for (let s = 0; s < 4; s++) { const n = (s + 1) % 4; this.i.push(q + s, b + s, q + n, q + n, b + s, b + n); } q = b; });
    return this;
  }
  // a solid grain, bud, pod or cob: from a to b, thickest r
  grain(a, b, r, c, k = 1, S = 5, rings = 4) {
    if (this.far) { S = 4; rings = 2; }
    const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), X = V(0.31, 0.2, 0.93).cross(d).normalize(), Z = d.clone().normalize().cross(X); let q = -1;
    for (let i = 0; i <= rings; i++) { const t = i / rings, e = r * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.88)), 0.8), base = this.p.length / 3; for (let s = 0; s < S; s++) { const g = s / S * 6.283, ca = Math.cos(g), sa = Math.sin(g), nx = X.x * ca + Z.x * sa, ny = X.y * ca + Z.y * sa, nz = X.z * ca + Z.z * sa; this.p.push(a[0] + d.x * t + nx * e, a[1] + d.y * t + ny * e, a[2] + d.z * t + nz * e); this.n.push(nx, ny + 0.25, nz); const m = k * (0.82 + 0.25 * t); this.c.push(c.r * m, c.g * m, c.b * m); } if (q >= 0) for (let s = 0; s < S; s++) { const n = (s + 1) % S; this.i.push(q + s, q + n, base + s, q + n, base + n, base + s); } q = base; }
    return this;
  }
  // an open flower with n petals facing n = [x,y,z]
  flower(x, y, z, r, n, c, eye, tilt = [0, 1, 0]) {
    const Nn = V(...tilt).normalize(), X = V(0.3, 0.1, 0.95).cross(Nn).normalize(), Z = Nn.clone().cross(X), at = (a, q, up) => [x + (X.x * Math.cos(a) + Z.x * Math.sin(a)) * q + Nn.x * up, y + (X.y * Math.cos(a) + Z.y * Math.sin(a)) * q + Nn.y * up, z + (X.z * Math.cos(a) + Z.z * Math.sin(a)) * q + Nn.z * up];
    const m = this.v(x, y, z, eye, 1, 2);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 2.5 / n, A = this.v(...at(a - w, r * 0.72, r * 0.2), c, 0.86, 2), T = this.v(...at(a, r, r * 0.26), c, 1.08, 2), C = this.v(...at(a + w, r * 0.72, r * 0.2), c, 0.95, 2); this.i.push(m, A, T, m, T, C); }
    return this;
  }
  done() { const g = new BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), 3)); g.setIndex(this.i); return g; }
}
const G = { leaf: col('#4f9a3a'), leaf2: col('#86b94d'), dark: col('#2f7a3b'), gold: col('#e6b045'), gold2: col('#ffd573'), straw: col('#cfae5e'), green: col('#6fae45') };

/* far = the light version for the 64 small fields */
const SPECIES = {
  wheat: { h: 0.92, gap: [0.212, 0.115], root: { kind: 'fine', n: 9, spread: 0.55, r: 0.0052, twigs: 5, twigL: 0.13 },
    make(p, far) {
      for (let i = 0; i < (far ? 5 : 7); i++) {
        const a = i * 2.4, r = (far ? 0.03 : 0.012) + p.R() * (far ? 0.06 : 0.022), x = Math.cos(a) * r, z = Math.sin(a) * r, lean = 0.05 + p.R() * 0.05, h = 0.72 + p.R() * 0.12, tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, w = far ? 1.7 : 1;
        p.stem([[x, 0, z], [lerp(x, tx, 0.35), h * 0.5, lerp(z, tz, 0.35)], [tx, h, tz]], 0.0042 * w, 0.0026 * w, G.green, G.gold);
        for (let k = 0; k < (far ? 1 : 3); k++) p.blade(lerp(x, tx, k * 0.25), h * (0.06 + k * 0.22 + p.R() * 0.17), lerp(z, tz, k * 0.25), a + k * 2.2 + p.R(), 0.24 + p.R() * 0.12, 0.0085 * w, 1.15, 1.0, G.leaf, k > 1 ? G.gold : G.leaf2, far ? 3 : 6);
        const e = [Math.cos(a) * 0.022, 0.1, Math.sin(a) * 0.022], n = far ? 1 : 9;
        if (far) p.grain([tx, h, tz], [tx + e[0], h + 0.12, tz + e[2]], 0.0145, G.gold2, 1, 4, 3);
        else for (let k = 0; k < n; k++) { const t = k / n, s = k % 2 ? 1 : -1, cx = tx + e[0] * t, cy = h + e[1] * t, cz = tz + e[2] * t, ox = -Math.sin(a) * 0.0075 * s, oz = Math.cos(a) * 0.0075 * s; p.grain([cx + ox * 0.4, cy, cz + oz * 0.4], [cx + ox * 1.7, cy + 0.024, cz + oz * 1.7], 0.0068, G.gold2, 0.92 + p.R() * 0.16, 4, 3); if (k % 2 === 0 || k > 5) p.stem([[cx + ox * 1.5, cy + 0.02, cz + oz * 1.5], [cx + ox * 4, cy + 0.085, cz + oz * 4]], 0.0009, 0.0004, G.gold2, G.gold2); }
      }
    } },
  chickpea: { h: 0.45, gap: [0.3, 0.2], root: { kind: 'tap', n: 13, r: 0.0105, side: 0.3, knots: true },
    make(p, far) { const stems = far ? 4 : 8; for (let i = 0; i < stems; i++) { const a = i * 2.4, sp = 0.1 + p.R() * 0.05, h = 0.3 + p.R() * 0.12, x = Math.cos(a) * sp, z = Math.sin(a) * sp; p.stem([[0, 0, 0], [x * 0.5, h * 0.5, z * 0.5], [x, h, z]], 0.004, 0.002, G.dark, G.leaf);
      const fr = far ? 3 : 7; for (let k = 0; k < fr; k++) { const t = 0.2 + k / fr * 0.8, bx = x * t, by = h * t, bz = z * t, b = a + k * 2.1, L = 0.075; for (let j = 0; j < (far ? 1 : 6); j++) { const q = (j + 1) / 6, s = j % 2 ? 1 : -1; if (far) p.blade(bx, by, bz, b, 0.09, 0.03, 0.5, 0.4, G.dark, G.leaf2, 2); else p.blade(bx + Math.cos(b) * L * q, by + 0.02 * q, bz + Math.sin(b) * L * q, b + s * 1.1, 0.026, 0.008, 0.5, 0.4, G.dark, G.leaf2, 2, 0); }
        if (!far && k % 3 === 1) { const o = [bx + Math.cos(b + 1) * 0.03, by + 0.015, bz + Math.sin(b + 1) * 0.03]; if (i % 2) p.grain(o, [o[0] + 0.004, o[1] - 0.032, o[2]], 0.0115, col('#a9cf6b'), 1, 6, 4); else p.flower(...o, 0.017, 5, col('#d987c4'), col('#8d3f86'), [Math.cos(b + 1), 0.4, Math.sin(b + 1)]); } } } } },
  lentil: { h: 0.36, gap: [0.24, 0.15], root: { kind: 'tap', n: 14, r: 0.0075, side: 0.2, knots: true },
    make(p, far) { const stems = far ? 4 : 9; for (let i = 0; i < stems; i++) { const a = i * 2.4, sp = 0.09 + p.R() * 0.05, h = 0.22 + p.R() * 0.13, x = Math.cos(a) * sp, z = Math.sin(a) * sp; p.stem([[0, 0, 0], [x * 0.6, h * 0.5, z * 0.6], [x, h, z]], 0.003, 0.0014, G.leaf, G.leaf2);
      const fr = far ? 3 : 7; for (let k = 0; k < fr; k++) { const t = 0.18 + k / fr * 0.82, bx = x * t, by = h * t, bz = z * t, b = a + k * 2.4; for (let j = 0; j < (far ? 1 : 5); j++) { const q = (j + 1) / 5 * 0.06, s = j % 2 ? 1 : -1; p.blade(bx + Math.cos(b) * q, by + q * 0.3, bz + Math.sin(b) * q, b + s, far ? 0.08 : 0.024, far ? 0.022 : 0.0042, 0.6, 0.3, col('#7fae62'), col('#a9cb7e'), 2, 0); }
        if (!far && k % 3 === 2) { const o = [bx + Math.cos(b + 2) * 0.02, by, bz + Math.sin(b + 2) * 0.02]; if (i % 3) p.grain(o, [o[0], o[1] - 0.018, o[2] + 0.004], 0.0075, col('#c5b46a'), 1, 5, 3); else p.flower(...o, 0.01, 4, col('#ece6ff'), col('#8f86d6'), [Math.cos(b), 0.5, Math.sin(b)]); } } } } },
  mustard: { h: 1.3, gap: [0.34, 0.24], root: { kind: 'tap', n: 16, r: 0.0125, side: 0.27 },
    make(p, far) { p.stem([[0, 0, 0], [0.01, 0.5, 0], [0, 1.12, 0.01]], 0.008, 0.004, G.dark, G.leaf2); for (let i = 0; i < (far ? 4 : 9); i++) p.blade(0, 0.05 + i * (far ? 0.13 : 0.06), 0, i * 2.4, 0.27 - i * 0.012, 0.042, 0.8, 0.95, G.dark, G.leaf, far ? 3 : 5, 0.3);
      const tops = [[0, 1.12, 0.01]]; for (let i = 0; i < (far ? 4 : 8); i++) { const a = i * 2.4 + 0.5, h0 = 0.45 + i * 0.06, r = 0.13 + p.R() * 0.06, e = [Math.cos(a) * r, h0 + 0.38 + p.R() * 0.1, Math.sin(a) * r]; p.stem([[0, h0, 0], [e[0] * 0.75, h0 + 0.16, e[2] * 0.75], e], 0.004, 0.0024, G.leaf, G.leaf2); tops.push(e); }
      const Y = col('#ffd813'), Y2 = col('#f0b400'); tops.forEach((t) => { if (far) { for (let k = 0; k < 4; k++) p.flower(t[0] + Math.cos(k * 2.4) * 0.05, t[1] - 0.04 + k * 0.03, t[2] + Math.sin(k * 2.4) * 0.05, 0.062, 4, Y, Y2, [Math.cos(k * 2.4) * 0.7, 1, Math.sin(k * 2.4) * 0.7]); return; } for (let k = 0; k < 15; k++) { const a = k * 2.4, y = t[1] - 0.05 + k * 0.0085, r = 0.036 - k * 0.0012; p.flower(t[0] + Math.cos(a) * r, y, t[2] + Math.sin(a) * r, 0.0195, 4, Y, Y2, [Math.cos(a), 0.9, Math.sin(a)]); } for (let k = 0; k < 5; k++) { const a = k * 1.9, y = t[1] - 0.1 - k * 0.03; p.stem([[t[0] * 0.97, y, t[2] * 0.97], [t[0] * 0.97 + Math.cos(a) * 0.04, y + 0.045, t[2] * 0.97 + Math.sin(a) * 0.04]], 0.0032, 0.0012, G.leaf2, G.leaf2); } }); } },
  linseed: { h: 0.66, gap: [0.24, 0.09], root: { kind: 'tap', n: 18, r: 0.007, side: 0.17 },
    make(p, far) { const F = col('#3558e0'), F2 = col('#dfe7ff'); for (let i = 0; i < (far ? 3 : 5); i++) { const a = i * 2.4, r = 0.012 + p.R() * 0.02, h = 0.46 + p.R() * 0.1, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = x * 3, tz = z * 3; p.stem([[x, 0, z], [lerp(x, tx, 0.5), h * 0.6, lerp(z, tz, 0.5)], [tx, h, tz]], 0.0028, 0.0018, G.leaf, G.leaf2);
      for (let k = 0; k < (far ? 3 : 16); k++) { const t = 0.05 + k / 16 * 0.85, b = k * 2.4; p.blade(lerp(x, tx, t), h * t * (far ? 5 : 1), lerp(z, tz, t), b, far ? 0.08 : 0.042, far ? 0.014 : 0.0036, 1.0, 0.2, col('#5d9c5a'), col('#8cbf76'), 2, 0); }
      for (let k = 0; k < (far ? 2 : 5); k++) { const b = k * 1.257 + i, e = [tx + Math.cos(b) * 0.05, h + 0.05 + p.R() * 0.05, tz + Math.sin(b) * 0.05]; p.stem([[tx, h - 0.03, tz], e], 0.0016, 0.001, G.leaf2, G.leaf2); if (k % 4 === 3) p.grain(e, [e[0], e[1] + 0.02, e[2]], 0.0085, col('#c9b46a'), 1, 5, 3); else p.flower(...e, far ? 0.045 : 0.023, 5, F, F2, [Math.cos(b) * 0.5, 1, Math.sin(b) * 0.5]); } } } },
  kodo: { h: 0.62, gap: [0.24, 0.13], root: { kind: 'fine', n: 11, spread: 1.0, r: 0.0046, twigs: 4, twigL: 0.07 },
    make(p, far) { const w = far ? 2.4 : 1; for (let i = 0; i < (far ? 4 : 10); i++) { const a = i * 2.4, h = 0.36 + p.R() * 0.12, r = 0.02 + p.R() * 0.02, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = Math.cos(a) * (0.08 + p.R() * 0.05), tz = Math.sin(a) * (0.08 + p.R() * 0.05); p.stem([[x, 0, z], [lerp(x, tx, 0.4), h * 0.55, lerp(z, tz, 0.4)], [tx, h, tz]], 0.0036 * w, 0.0022 * w, col('#8a6b8f'), G.green); p.blade(x, 0.02, z, a + 0.7, 0.36, 0.0085 * w, 1.1, 0.95, G.leaf, G.leaf2, far ? 3 : 6); if (!far) p.blade(tx * 0.6, h * 0.55, tz * 0.6, a - 1, 0.24, 0.0075, 1.0, 1.0, G.leaf, G.leaf2, 5);
      for (let j = 0; j < (far ? 1 : 3); j++) { const b = a + (j - 1) * 0.75, L = 0.085, y0 = h + j * 0.018; if (far) { p.grain([tx, h, tz], [tx + Math.cos(b) * 0.05, h + 0.1, tz + Math.sin(b) * 0.05], 0.017, col('#b9743f'), 1, 3, 2); continue; } for (let k = 0; k < 9; k++) { const t = k / 9, cx = tx + Math.cos(b) * L * t, cy = y0 + 0.075 * t - 0.035 * t * t, cz = tz + Math.sin(b) * L * t, s = k % 2 ? 1 : -1; p.grain([cx, cy, cz], [cx - Math.sin(b) * 0.007 * s, cy + 0.008, cz + Math.cos(b) * 0.007 * s], 0.0056, k % 3 ? col('#a8683a') : col('#c58c4e'), 1, 4, 2); } } } } },
  paddy: { h: 0.95, gap: [0.24, 0.17], root: { kind: 'fine', n: 14, spread: 0.85, r: 0.005, twigs: 4, twigL: 0.1 },
    make(p, far) { const w = far ? 2.4 : 1; for (let i = 0; i < (far ? 5 : 10); i++) { const a = i * 2.4, r = 0.01 + p.R() * 0.025, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + p.R() * 0.1; p.blade(x, 0, z, a, 0.8 + p.R() * 0.15, 0.0095 * w, 1.25, 0.55, G.leaf, G.leaf2, far ? 3 : 7, 0.4); const tx = x + Math.cos(a + 0.5) * 0.06, tz = z + Math.sin(a + 0.5) * 0.06; p.stem([[x, 0, z], [tx, h, tz]], 0.0034 * w, 0.002 * w, G.green, G.leaf2);
      const sp = far ? 1 : 3; for (let j = 0; j < sp; j++) { const b = a + 0.5 + (j - 1) * 0.3, L = 0.17 + j * 0.015; const n = far ? 3 : 11; for (let k = 0; k < n; k++) { const t = (k + 1) / n, cx = tx + Math.cos(b) * L * t, cy = h + 0.13 * t - 0.24 * t * t, cz = tz + Math.sin(b) * L * t; p.grain([cx, cy, cz], [cx + Math.cos(b) * 0.004, cy - (far ? 0.05 : 0.02), cz + Math.sin(b) * 0.004], far ? 0.018 : 0.0056, G.gold2, 0.9 + p.R() * 0.15, 4, 3); } } } } },
  maize: { h: 1.85, gap: [0.52, 0.3], root: { kind: 'fine', n: 16, spread: 0.95, r: 0.0082, twigs: 7, twigL: 0.18 },
    make(p, far) { p.stem([[0, 0, 0], [0.005, 0.8, 0], [0, 1.6, 0]], 0.0155, 0.007, G.leaf, G.leaf2); for (let i = 0; i < (far ? 6 : 11); i++) { const a = (i % 2) * 3.14 + 0.6 + (p.R() - 0.5) * 0.7; p.blade(0, 0.18 + i * (far ? 0.23 : 0.125), 0, a, 0.56 - Math.abs(i - 4.5) * 0.03, 0.038, 1.0, 1.05, G.dark, G.leaf2, far ? 3 : 8, 0.5); }
      for (let i = 0; i < 8; i++) { const a = i * 0.785; p.stem([[0, 1.58, 0], [Math.cos(a) * 0.05, 1.74, Math.sin(a) * 0.05], [Math.cos(a) * 0.1, 1.78 + (i % 2) * 0.04, Math.sin(a) * 0.1]], 0.004, 0.0024, G.gold, G.gold2); }
      for (const [s, y] of [[1, 0.78], [-1, 0.94]]) { p.grain([0.018 * s, y, 0.012], [0.075 * s, y + 0.23, 0.05], 0.031, col('#a9cc62'), 1, 8, 6); p.grain([0.055 * s, y + 0.13, 0.034], [0.083 * s, y + 0.262, 0.055], 0.0235, col('#f6b71d'), 1, 9, 6); for (let k = 0; k < 4; k++) p.stem([[0.08 * s, y + 0.255, 0.053], [0.1 * s + (k - 1.5) * 0.012, y + 0.29 - k * 0.01, 0.07]], 0.002, 0.001, col('#8d4a2a'), col('#c07a48')); } } },
};
const geoOf = {}; const plantGeo = (k, far) => (geoOf[k + (far ? 1 : 0)] ||= (() => { const p = new Plant(k.length * 7 + 3, far); SPECIES[k].make(p, far); return p.done(); })());

// plants that lean in the wind and grow by one number
function plantMat(up, size = { value: 1 }) {
  const m = std('#ffffff', 0.72, 0, { vertexColors: true, side: DoubleSide, emissive: '#3a2f10', emissiveIntensity: 0.35 });
  const patch = (s) => { s.uniforms.uTime = uTime; s.uniforms.uUp = up; s.uniforms.uSize = size; s.vertexShader = `uniform float uTime, uUp, uSize;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position * uSize;
    { float ph = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7, k = clamp(uUp * 1.5 - fract(ph * 3.7) * 0.5, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); transformed.xz *= mix(0.25, 1.0, k); transformed.y *= k;
      float hh = transformed.y; transformed.xz += vec2(sin(uTime * 1.5 + ph), cos(uTime * 1.15 + ph * 1.3)) * 0.03 * hh * hh; if (k < 0.002) transformed = vec3(0.0, -0.3, 0.0); }`); s.fragmentShader = oneSided(s.fragmentShader); };
  m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'plant'; return m;
}
/* ---------- a stand of crops: plants on top, their roots below ---------- */

const young = { value: 0 };
function makeStand(rows) {
  // rows: [species, x positions along the front, z positions down the right face]
  const g = new Group(), up = ease(0), grow = ease(0), size = ease(1, 2.5), R = rng(12); up.rate = 0.9; grow.rate = 0.62;
  const uUp = { value: 0 }, uGrow = { value: 0 }, uSize = { value: 1 }, mat = plantMat(uUp, uSize); g.visible = false;
  const base = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s); s.uniforms.uYoung = young; s.vertexShader = `uniform float uYoung;\n${s.vertexShader}`.replace('#include <color_vertex>', '#include <color_vertex>\n{ float lum = dot(vColor.rgb, vec3(0.4, 0.5, 0.1)); vColor.rgb = mix(vColor.rgb, vec3(0.20, 0.46, 0.10) * (0.35 + lum * 1.6), uYoung); }'); };
  mat.customProgramCacheKey = () => 'plantY';
  const T = new Threads(), plants = new Group(); g.add(plants);
  rows.forEach(([k, xs, zs, gz]) => {
    const S = SPECIES[k], C = B.crops[k], list = [], n = Math.floor((D - 0.12) / gz);
    xs.forEach((x) => { for (let j = 0; j <= n; j++) { const z = FZ - 0.05 - j * (D - 0.11) / n, px = x + (R() - 0.5) * 0.03, pz = z + (j ? (R() - 0.5) * 0.03 : 0); if (low && j > 4 && j % 2) continue; list.push({ p: [px, topY(px, pz) - 0.004, pz], r: [(R() - 0.5) * 0.08, R() * 6.283, (R() - 0.5) * 0.08], s: 0.9 + R() * 0.16 }); } });
    plants.add(inst(plantGeo(k), mat, list));
    const o = { ...S.root, deep: C.root[C.root.length - 1] }, Rr = rng(k.length * 31 + 5);
    xs.forEach((x) => rootSystem(T, 'front', x, o, Rr)); zs.forEach((z) => rootSystem(T, 'side', z, o, Rr));
  });
  const roots = T.done(threadMat(uGrow)); g.add(roots);
  return { g, up, grow, size, on(v) { up.to = v ? 1 : 0; grow.to = v || 0; up.rate = v ? 0.9 : 2.6; grow.rate = v ? 0.62 : 2.2; }, tick() { uUp.value = up.v; uGrow.value = grow.v; uSize.value = size.v; g.visible = up.v > 0.002 || grow.v > 0.002; } };
}
const spread = (gap, w) => { const n = Math.max(1, Math.round((w - 0.14) / gap)), out = []; for (let i = 0; i <= n; i++) out.push(-(w - 0.14) / 2 + i * (w - 0.14) / n); return out; };
const single = (k) => { const S = SPECIES[k]; return makeStand([[k, spread(S.gap[0], W), spread(Math.max(0.24, S.gap[0]), D).slice(1), S.gap[1]]]); };
// two rows of wheat, one row of the partner
function paired(k) {
  const xs = spread(0.195, W), a = [], b = []; xs.forEach((x, i) => (i % 3 === 1 ? b : a).push(x));
  return makeStand([['wheat', a, [-0.12, 0.42], SPECIES.wheat.gap[1]], [k, b, [0.15], SPECIES[k].gap[1]]]);
}
/* ---------- straw, rain, noon, the drum, two clods, and the neighbours' fields ---------- */

function blob(detail, lump, seed) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = N16(x * 0.12 + z * 0.09 + seed * 0.31, y * 0.12 - z * 0.07 + seed * 0.17), f = N64(x * 0.11 + z * 0.13 + seed, y * 0.11 + z * 0.05), k = 1 - lump / 2 + lump * n + (f - 0.5) * lump * 0.45; p.setXYZ(i, x * k, y * k, z * k); c.fill(0.62 + 0.55 * f, i * 3, i * 3 + 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

function makeStraw() {
  const u = { value: 0 }, R = rng(8), parts = [];
  for (let i = 0; i < 7; i++) { const L = 0.1 + R() * 0.12, b = new BoxGeometry(L, 0.0035, 0.007 + R() * 0.004); b.deleteAttribute('uv'); b.rotateZ((R() - 0.5) * 0.25); b.rotateY(R() * 3.14); b.translate((R() - 0.5) * 0.12, 0.006 + i * 0.0035, (R() - 0.5) * 0.12); const n = b.attributes.position.count, c = new Float32Array(n * 3), k = col(['#e6c876', '#cfa850', '#f0dc9c', '#b98f44'][i % 4]); for (let j = 0; j < n; j++) c.set([k.r, k.g, k.b], j * 3); b.setAttribute('color', new BufferAttribute(c, 3)); parts.push(b); }
  const list = []; for (let i = 0; i < (low ? 340 : 620); i++) { const x = (R() - 0.5) * (W - 0.1), z = (R() - 0.5) * (D - 0.1); list.push({ p: [x, topY(x, z) + R() * 0.014, z], r: [(R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3], s: 0.85 + R() * 0.4 }); }
  const m = std('#ffffff', 0.85, 0, { vertexColors: true });
  m.onBeforeCompile = (s) => { s.uniforms.uS = u; s.vertexShader = `uniform float uS;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; { float ph = fract(instanceMatrix[3].x * 7.13 + instanceMatrix[3].z * 5.71), k = clamp(uS * 1.7 - ph * 0.7, 0.0, 1.0); transformed *= step(0.001, k); transformed.y += (1.0 - k) * (1.0 - k) * 0.9; }`); };
  const mesh = inst(mergeGeometries(parts), m, list); return { mesh, u };
}

function makeRain() {
  const R = rng(14), list = []; for (let i = 0; i < 190; i++) list.push({ p: [(R() - 0.5) * W * 1.02, 0, (R() - 0.5) * D * 1.05], s: [1, 0.7 + R() * 0.6, 1] });
  const u = { value: 0 }, m = new MeshBasicMaterial({ color: '#f3f8ff', transparent: true, opacity: 0.75, depthWrite: false });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = uTime; s.uniforms.uS = u; s.vertexShader = `uniform float uTime, uS;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; { float ph = fract(instanceMatrix[3].x * 9.7 + instanceMatrix[3].z * 13.3), f = fract(uTime * 1.35 + ph); transformed *= step(ph * 0.999, uS); transformed.y += (1.0 - f) * 1.35 / instanceMatrix[1].y; }`); };
  const mesh = inst(new CylinderGeometry(0.0022, 0.0022, 0.1, 4), m, list, false); mesh.receiveShadow = false; mesh.visible = false;
  // muddy water over the edge
  const T = new Threads(), mud = col('#9a6a40'), mud2 = col('#7b5030');
  for (let i = 0; i < 17; i++) { const f = i % 4 === 3 ? 'side' : 'front', w = (f === 'front' ? FX : FZ) - 0.06; let x = (R() - 0.5) * 2 * w, y = 0.006; const L = 0.28 + R() * 0.55, pts = []; for (let k = 0; k <= 16; k++) { pts.push([x, y, k / 16 * 0.9 + R() * 0.02]); y -= L / 16; x += (R() - 0.5) * 0.022; } const r = 0.007 + R() * 0.011; T.tube(f, pts, r, r * 0.7, mud, mud2, 0.35); T.knot(f, x, y, r * 1.2, 0.93, mud2); }
  const run = { value: 0 }, tm = threadMat(run, 'vT = aT + 0.0;'); tm.roughness = 0.12; tm.emissiveIntensity = 0; const trick = T.done(tm); return { mesh, u, trick, run };
}

function makeThermo() {
  const g = new Group(), glass = std('#eef4f6', 0.15, 0, { transparent: true, opacity: 0.55 }), red = std('#d8261c', 0.4, 0, { emissive: '#d8261c', emissiveIntensity: 0.35 }), plate = std('#fbf6e6', 0.6);
  const p = new Mesh(new BoxGeometry(0.15, 0.62, 0.018), plate); p.position.y = 0.36; g.add(p);
  const marks = []; for (let i = 0; i <= 10; i++) { const b = new BoxGeometry(i % 5 ? 0.028 : 0.05, 0.007, 0.004); b.translate(0.045, 0.13 + i * 0.046, 0.011); marks.push(b); } g.add(new Mesh(mergeGeometries(marks), std('#231c1a', 0.8)));
  const tube = new Mesh(new CylinderGeometry(0.021, 0.021, 0.54, 16), glass); tube.position.set(-0.02, 0.37, 0.022); g.add(tube);
  const bulb = new Mesh(new SphereGeometry(0.036, 20, 14), red); bulb.position.set(-0.02, 0.09, 0.024); g.add(bulb);
  const bar = new Mesh(new CylinderGeometry(0.0145, 0.0145, 1, 14).translate(0, 0.5, 0), red); bar.position.set(-0.02, 0.1, 0.022); g.add(bar);
  const stake = new Mesh(new CylinderGeometry(0.014, 0.004, 0.3, 10), std('#8d949c', 0.35, 0.8)); stake.position.y = -0.06; g.add(stake);
  g.traverse((o) => { if (o.isMesh && o !== tube) o.castShadow = true; }); g.position.set(0.56, 0, FZ - 0.17); g.rotation.set(-0.07, 0.25, 0.04); return { g, bar };
}

/* The 200 litre drum. Its wall lets the level show through. */
const DR = 0.28, DH = 0.82, DX = 0.3, DZ = -0.02;
function makeDrum() {
  const g = new Group(); g.position.set(DX, 0.015, DZ);
  const wall = std('#2b5fd0', 0.32, 0, { transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false }), solid = std('#2456c4', 0.4);
  const w = new Mesh(new CylinderGeometry(DR, DR * 0.98, DH, 48, 1, true), wall); w.position.y = DH / 2; w.renderOrder = 3; g.add(w);
  for (const [y, r] of [[0.012, 0.016], [DH * 0.33, 0.011], [DH * 0.66, 0.011], [DH, 0.017]]) { const t = new Mesh(new TorusGeometry(DR, r, 10, 56), solid); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; g.add(t); }
  const wood = std('#7a5636', 0.9), liqM = std('#5a7ea0', 0.18), liq = new Mesh(new CylinderGeometry(DR * 0.965, DR * 0.95, 1, 48).translate(0, 0.5, 0), liqM); liq.position.y = 0.012; g.add(liq);
  const foam = inst(new SphereGeometry(1, 10, 6), std('#e9dcae', 0.5), Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = DR * 0.9 * Math.sqrt((i + 0.5) / 34), s = 0.007 + (i % 5) * 0.003; return { p: [Math.cos(a) * r, 0, Math.sin(a) * r], s: [s, s * 0.5, s] }; }), false); g.add(foam);
  const stick = new Group(), st = new Mesh(new CylinderGeometry(0.013, 0.016, 1.12, 10), wood); st.position.y = 0.52; st.rotation.z = 0.2; st.castShadow = true; stick.add(st); g.add(stick);
  // a tap near the ground, and what runs from it
  const tap = new Mesh(new CylinderGeometry(0.018, 0.018, 0.09, 12), std('#c9a24a', 0.3, 0.8)); tap.rotation.x = Math.PI / 2; tap.position.set(-0.07, 0.09, DR + 0.03); g.add(tap);
  const flow = new Group(), fm = std('#6d6a2c', 0.14); const curve = new CatmullRomCurve3([V(-0.07, 0.085, DR + 0.07), V(-0.07, 0.07, DR + 0.12), V(-0.07, 0.0, DR + 0.145)]); const fp = curve.getPoints(12), fl = new Plant(2); fl.stem(fp.map((v) => [v.x, v.y, v.z]), 0.012, 0.016, col('#6d6a2c'), col('#6d6a2c')); flow.add(new Mesh(fl.done(), fm)); const pud = new Mesh(new CylinderGeometry(0.16, 0.18, 0.012, 32), fm); pud.position.set(-0.09, 0.012, DR + 0.16); pud.scale.set(1.5, 1, 0.7); flow.add(pud); g.add(flow);

  // what goes in: each one starts in the air above the drum
  const Rg = rng(6), things = {}, add = (k, o) => { o.traverse((x) => { if (x.isMesh) x.castShadow = true; }); const h = new Group(); h.add(o); h.visible = false; g.add(h); const e = ease(0); e.rate = 1.15; things[k] = { h, e }; };
  const dung = new Group(), dm = std('#6b5a2b', 0.95, 0, { vertexColors: true }); for (let i = 0; i < 6; i++) { const b = new Mesh(blob(2, 0.4, i), dm); b.scale.set(0.07, 0.045, 0.07); b.position.set((Rg() - 0.5) * 0.2, i * 0.05, (Rg() - 0.5) * 0.2); dung.add(b); } add('dung', dung);
  const pour = (c, r) => { const o = new Group(), m = std(c, 0.15, 0, { transparent: true, opacity: 0.88 }); const b = new Mesh(new CylinderGeometry(r, r * 0.6, 0.7, 14), m); b.position.y = 0.2; o.add(b); return o; };
  add('urine', pour('#e8b93a', 0.022)); add('water', pour('#cfe6ff', 0.06));
  const jag = new Group(), jm = std('#8a4a16', 0.45, 0, { vertexColors: true }); for (let i = 0; i < 2; i++) { const b = new Mesh(blob(2, 0.22, i + 9), jm); b.scale.set(0.075, 0.05, 0.075); b.position.set(i * 0.1 - 0.05, i * 0.07, 0); jag.add(b); } add('jaggery', jag);
  add('flour', new Group().add(inst(new IcosahedronGeometry(1, 0), std('#f6e3ad', 1), Array.from({ length: 130 }, () => { const a = Rg() * 6.28, r = Rg() * 0.07; return { p: [Math.cos(a) * r, Rg() * 0.5, Math.sin(a) * r], s: 0.006 + Rg() * 0.009 }; }))));
  add('soil', new Group().add(inst(new IcosahedronGeometry(1, 0), std('#4a3024', 1), Array.from({ length: 60 }, () => { const a = Rg() * 6.28, r = Rg() * 0.06; return { p: [Math.cos(a) * r, Rg() * 0.3, Math.sin(a) * r], s: 0.009 + Rg() * 0.014 }; }))));
  const level = ease(0.03, 2.2), tone = ease(0, 2), flowing = ease(0, 4), clear = col('#8fb9dc'), brew = col('#6d6a2c');
  return { g, things, level, tone, flowing, show: ease(0, 5),
    tick(t) {
      for (const k in things) { const { h, e } = things[k]; h.visible = e.v > 0.001 && e.v < 1; const f = e.v; h.position.y = lerp(1.25, 0.12 + level.v * DH, f * f); h.scale.setScalar(smooth(0, 0.15, f) * (1 - smooth(0.93, 1, f) * 0.9)); }
      liq.scale.y = Math.max(0.004, level.v * (DH - 0.05)); liqM.color.copy(clear).lerp(brew, tone.v); foam.position.y = 0.014 + liq.scale.y; foam.visible = tone.v > 0.45 && level.v > 0.4; foam.rotation.y = -t * 0.5; stick.rotation.y = reduce ? 0.6 : t * 1.1; flow.visible = flowing.v > 0.4 && level.v > 0.04; fm.color.copy(brew);
    } };
}

/* The drop test. One tired clod, one living clod, a plank, one metre of air. */
function makeClods() {
  const g = new Group(), R = rng(41), wood = std('#a9794a', 0.85);
  const plank = new Mesh(new BoxGeometry(1.5, 0.045, 0.56), wood); plank.position.set(0, 0.05, 0.14); plank.castShadow = plank.receiveShadow = true; g.add(plank);
  const grain = []; for (let i = 0; i < 6; i++) { const b = new BoxGeometry(1.5, 0.002, 0.004); b.translate(0, 0.0735, -0.1 + i * 0.095); grain.push(b); } g.add(new Mesh(mergeGeometries(grain), std('#7d5631', 0.9)));
  const Y = 0.075, pz = 0.14, clodT = std('#8d7a69', 1, 0, { vertexColors: true }), clodL = std('#4a3227', 1, 0, { vertexColors: true });
  const tired = { x: -0.4, t: 0, parts: [], state: 0 }, living = { x: 0.4, t: 0, state: 0 };
  [[-0.05, 0.13, 0.03, 0.15, -0.06, 0.02], [0.09, 0.12, 0.05, 0.12, 0.09, 0.06], [0.01, 0.2, -0.06, 0.105, 0.02, -0.17]].forEach(([x, y, z, r, ex, ez], i) => { const m = new Mesh(blob(4, 0.5, i + 3), clodT); m.scale.set(r, r * 0.92, r); m.castShadow = m.receiveShadow = true; g.add(m); tired.parts.push({ m, a: [x, y, z], b: [x + ex, r * 0.82, z + ez], r: (i - 1) * 0.5 }); });
  const core = new Mesh(blob(4, 0.42, 15), clodL); core.scale.set(0.165, 0.16, 0.165); core.castShadow = true; g.add(core);
  const N = low ? 260 : 520, bits = []; const crumbs = inst(new IcosahedronGeometry(1, 1), std('#ffffff', 1), Array.from({ length: N }, (_, i) => { const r = i < 26 ? 0.024 + R() * 0.018 : 0.006 + Math.pow(R(), 2) * 0.016; return { p: [0, 0, 0], s: r, c: col('#4f362a').multiplyScalar(0.7 + R() * 0.75) }; })); g.add(crumbs);
  for (let i = 0; i < N; i++) { const a = R() * 6.283, u = R() * 2 - 1, q = Math.cbrt(R()) * 0.15, s = Math.sqrt(1 - u * u), r = i < 26 ? 0.03 : 0.012, fr = 0.03 + Math.pow(R(), 0.75) * (i < 26 ? 0.15 : 0.31), fx = Math.cos(a) * fr * 1.05, fz = Math.sin(a) * fr * 0.78; bits.push({ p: [Math.cos(a) * s * q, 0.15 + u * q, Math.sin(a) * s * q], f: [fx, r * 0.6 + Math.max(0, 0.085 - fr * 0.36) * R(), fz], h: 0.05 + R() * 0.17, d: R() * 0.12, r: r / 1, s: (i < 26 ? 0.024 : 0.007) + R() * (i < 26 ? 0.02 : 0.011), w: R() * 9 }); }
  // each drop: 0..LIFT back up, then the fall, then the landing
  const LIFT = 0.4, FALL = 0.45, END = 1.7, HOLD = 0.92;
  const h = (c) => { if (c.state === 0) return HOLD; if (c.t < LIFT) return HOLD; const f = clamp((c.t - LIFT) / FALL, 0, 1); return HOLD * (1 - f * f); };
  function pose() {
    const k = (c) => (c.state === 0 ? 0 : clamp((c.t - LIFT - FALL) / 0.85, 0, 1));
    const a = k(tired), ha = h(tired), e = 1 - Math.pow(1 - clamp(a * 2.2, 0, 1), 3), hop = a > 0 && a < 0.5 ? Math.sin(a * 2 * Math.PI) * 0.045 : 0;
    tired.parts.forEach(({ m, a: p, b, r }) => { m.position.set(tired.x + lerp(p[0], b[0], e), Y + ha + lerp(p[1], b[1], e) + hop, pz + lerp(p[2], b[2], e)); m.rotation.set(e * r * 0.6, r + e * r, e * r); });
    const l = k(living), hl = h(living); core.visible = l === 0; core.position.set(living.x, Y + hl + 0.155, pz);
    bits.forEach((b, i) => { const s = clamp((l - b.d) / (1 - b.d) * 1.5, 0, 1), q = 1 - Math.pow(1 - s, 2.2); tmp.position.set(living.x + lerp(b.p[0], b.f[0], q), Y + hl + lerp(b.p[1], b.f[1], q) + b.h * 4 * q * (1 - q) * (l > 0 ? 1 : 0), pz + lerp(b.p[2], b.f[2], q)); tmp.rotation.set(b.w * q, b.w, 0); tmp.scale.setScalar(b.s); tmp.updateMatrix(); crumbs.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); crumbs.instanceMatrix.needsUpdate = true;
  }
  pose();
  return { g, drop(k) { const c = k === 'living' ? living : tired; c.t = c.state ? 0 : LIFT * 0.6; c.state = 1; if (reduce) c.t = END; }, reset() { tired.state = living.state = 0; pose(); }, tick(dt) { let b = false; for (const c of [tired, living]) if (c.state && c.t < END) { c.t += dt; b = true; } if (b || reduce) pose(); return b; } };
}

/* One block is one acre. Neighbouring blocks rise until there are enough for the order. */
function makeFields() {
  const g = new Group(), GAP = 0.13, cells = []; for (let c = 0; c < 9; c++) for (let r = 0; r < 9; r++) cells.push([c, r]); cells.sort((a, b) => Math.max(a[0] * 0.92, a[1] * 0.68) - Math.max(b[0] * 0.92, b[1] * 0.68) || a[0] + a[1] - b[0] - b[1]); cells.shift();
  const MAX = 72, body = inst(new BoxGeometry(W, H, D).translate(0, -H / 2, 0), soilMat(false), Array.from({ length: MAX }, () => ({ p: [0, -9, 0] }))), top = inst(new PlaneGeometry(W, D).rotateX(-Math.PI / 2), soilMat(true), Array.from({ length: MAX }, () => ({ p: [0, -9, 0] })), false); g.add(body, top);
  const n = ease(0); n.rate = 22; let need = 0; const PX = 7, PZ = low ? 3 : 4, uUp = { value: 1 }, sets = {}; let cur = null, last = -1, lastK = '';
  const at = (i) => [-cells[i][0] * (W + GAP), -cells[i][1] * (D + GAP)];
  function crop(k) { if (!sets[k]) { const m = inst(plantGeo(k, true), plantMat(uUp), Array.from({ length: MAX * PX * PZ }, () => ({ p: [0, -9, 0] }))); m.castShadow = !low && !coarse; sets[k] = m; g.add(m); } for (const q in sets) sets[q].visible = q === k; cur = sets[k]; }
  return { g, n, crop, want(c) { need = Math.min(MAX, c); n.to = need ? need + 5 : 0; last = -1; }, extent: (N) => { let x = 0, z = 0; for (let i = 0; i < N - 1; i++) { const [a, b] = at(i); x = Math.min(x, a); z = Math.min(z, b); } return [x, z]; },
    tick(k) {
      if (!cur || (n.v === last && k === lastK)) return; last = n.v; lastK = k; const R = rng(3); g.visible = n.v > 0.01;
      for (let i = 0; i < Math.min(need, Math.ceil(n.v)); i++) {
        const q = smooth(0, 5, n.v - i), [x, z] = at(i); tmp.position.set(x, q > 0 ? -(1 - q) * 1.4 : -9, z); tmp.scale.set(q > 0 ? 1 : 0, Math.max(0.001, q), q > 0 ? 1 : 0); tmp.updateMatrix(); body.setMatrixAt(i, tmp.matrix); top.setMatrixAt(i, tmp.matrix);
        for (let a = 0; a < PX; a++) for (let b = 0; b < PZ; b++) { const e = i * PX * PZ + a * PZ + b, s = smooth(0.6, 1, q); tmp.position.set(x + ((a + 0.5) / PX - 0.5) * W + (R() - 0.5) * 0.12, s > 0 ? -(1 - q) * 1.4 : -9, z + ((b + 0.5) / PZ - 0.5) * D + (R() - 0.5) * 0.1); tmp.rotation.y = R() * 6; tmp.scale.setScalar(s * (SPECIES[k].h < 0.7 ? 1.55 : 1.06)); tmp.updateMatrix(); cur.setMatrixAt(e, tmp.matrix); }
        tmp.rotation.y = 0;
      }
      const nn = Math.min(need, Math.ceil(n.v)); body.count = top.count = nn; cur.count = nn * PX * PZ;
      tmp.scale.setScalar(1); body.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = cur.instanceMatrix.needsUpdate = true;
    } };
}
/* ---------- the stage ---------- */

function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch (e) { return false; } }

function skyEnv(renderer) {
  const s = new Scene(); s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xb8ccea, side: BackSide })));
  const panel = (w, h, pos, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  panel(14, 8, [0, 9, 0], 0xffffff, 1.7); panel(4, 4, [-7, 6, 6], 0xfff0d0, 6); panel(9, 3, [8, 2, 4], 0xffe2b8, 1.6);
  const f = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x6f6660 })); f.rotation.x = -Math.PI / 2; f.position.y = -2; s.add(f);
  const p = new PMREMGenerator(renderer), e = p.fromScene(s, 0.03).texture; p.dispose(); return e;
}

if (canvas && stage && B && hasGL()) { try { start(); } catch (e) { html.classList.remove('gl-on'); console.warn('3D could not start', e); } }

function start() {
  performance.mark('bhu-start');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.06; renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.environment = skyEnv(renderer); scene.environmentIntensity = 0.62;
  const hemi = new HemisphereLight(0xdfeaff, 0x7a6250, 0.75); scene.add(hemi);
  const sun = new DirectionalLight(0xfff3dc, 2.5); sun.position.set(-2.4, 4.4, 5.4); scene.add(sun, sun.target); sun.target.position.set(0, -0.3, 0);
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; }
  const shadowBox = (s) => { const c = sun.shadow.camera; Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 14 + s * 3 }); c.updateProjectionMatrix(); };
  const land = new Group(); scene.add(land);
  earthBlock(land);

  const uWorm = { value: 0 }, worm = ease(0.4); worm.rate = 0.45; land.add(worms(uWorm));
  const straw = makeStraw(), sA = ease(0); sA.rate = 0.8; land.add(straw.mesh);
  const rain = makeRain(), rA = ease(0, 5), run = ease(0); run.rate = 0.55; land.add(rain.mesh, rain.trick);
  const thermo = makeThermo(), hot = ease(0.3, 1.8), tA = ease(0, 5); land.add(thermo.g);
  const clods = makeClods(), cA = ease(0, 6); land.add(clods.g);
  const drum = makeDrum(); land.add(drum.g);
  const fields = makeFields(); land.add(fields.g);
  const E = { rock: ease(1.72, 2.4), wet: ease(0), dry: ease(0, 2), life: ease(0.75, 1.6), brew: ease(0, 1.5), mud: ease(0, 2.5), young: ease(0, 3), noon: ease(0, 3), grey: ease(0, 3) }; E.wet.rate = 0.28;

  // the yellow line that follows the deepest root
  const lineM = new MeshBasicMaterial({ color: '#ffd21f', toneMapped: false }), mkLine = () => { const g = new Group(), a = new Mesh(new BoxGeometry(W + 0.12, 0.013, 0.013), lineM), b = new Mesh(new BoxGeometry(0.013, 0.013, D + 0.06), lineM); a.position.set(0, 0, FZ + 0.04); b.position.set(FX + 0.055, 0, 0.012); g.add(a, b); land.add(g); return g; };
  const lines = [mkLine(), mkLine()], depth = [ease(1.5, 3), ease(1, 3)], marks = stage.querySelector('.marks');
  const el = (c) => { const e = document.createElement('span'); e.className = c; marks.append(e); return e; };
  const ticks = [0.5, 1, 1.5].map((d) => ({ d, e: el('tick') })), flags = [0, 1].map(() => el('flag')), wetFlag = el('flag wet'), metre = el('tick');

  const stands = {}, stand = (k) => { if (!stands[k]) { stands[k] = k.startsWith('+') ? paired(k.slice(1)) : single(k); land.add(stands[k].g); } return stands[k]; };
  let active = null; const only = (k, deep = 1) => { if (k !== active && active) stands[active].on(0); active = k; if (k) stand(k).on(deep); };

  /* ---------- what each part of the page shows ---------- */
  const cam = { yaw: -0.52, pitch: 0.2, box: [-FX, FX, -H, 1, -FZ, FZ], pad: [0.08, 0.05] }; let refit = true, prevDrop = 0, order = 1;
  function apply() {
    const s = B.state, v = s.view, C = B.crops, set = (yaw, pitch, box, pad = [0.08, 0.05]) => { Object.assign(cam, { yaw, pitch, box, pad }); refit = true; };
    const full = (top, bot = H) => [-FX, FX, -bot, top, -FZ, FZ];
    E.rock.to = v === 'roots' && s.field === 'shallow' ? 0.42 : 1.72;
    E.young.to = v === 'cover' || v === 'drum' ? 1 : 0; E.wet.to = 0; E.dry.to = 0; E.brew.to = 0; E.mud.to = 0; E.life.to = 0.8; E.noon.to = 0; E.grey.to = 0; worm.to = 0.4; sA.to = 0; rA.to = 0; run.to = 0; tA.to = 0; cA.to = 0; drum.show.to = 0; fields.want(0); hot.to = 0.3;
    let k = 'wheat', sz = 1;
    if (v === 'hero') { set(-0.52, 0.17, full(0.96)); worm.to = 0.7; }
    if (v === 'clod') { k = null; cA.to = 1; set(-0.3, 0.2, [-0.84, 0.84, -0.5, 1.3, -0.3, FZ], [0.06, 0]); }
    if (v === 'roots') { k = s.crop; const c = C[k], d = c.root[c.root.length - 1]; depth[0].to = Math.min(d, s.field === 'shallow' ? 0.4 : 9); set(-0.5, 0.15, full(Math.max(0.62, c.h + 0.04), s.field === 'shallow' ? 1.0 : Math.max(1.1, d + 0.12)), [0.06, 0]); worm.to = 0.3; }
    if (v === 'pair') { k = s.pair === 'none' ? 'wheat' : `+${s.pair}`; depth[0].to = 1.5; depth[1].to = s.pair === 'none' ? 1.5 : C[s.pair].root.at(-1); set(-0.42, 0.15, full(s.pair === 'mustard' ? 1.42 : 0.96, 1.62), [0.06, 0]); worm.to = 0.3; }
    if (v === 'cover') {
      const c = s.cover === 'straw', r = s.sky === 'rain'; sz = 0.5; sA.to = c ? 1 : 0; rA.to = r ? 1 : 0; E.noon.to = r ? 0 : 1; E.grey.to = r ? 1 : 0; E.wet.to = r ? (c ? 0.62 : 0.15) : c ? 0.4 : 0.004; E.dry.to = r ? 0 : c ? 0.05 : 1; E.mud.to = r && !c ? 1 : 0; run.to = r && !c ? 1 : 0; tA.to = r ? 0 : 1; hot.to = c ? 0.42 : 0.94; E.life.to = c ? 0.8 : 0.35; worm.to = c ? 0.62 : 0.06;
      set(-0.46, 0.24, full(0.86, 0.95), [0.06, 0]);
    }
    if (v === 'drum') {
      sz = 0.36; drum.show.to = 1; const I = s.drum, n = B.mix.filter((q) => I[q]).length, w = !!I.water; B.mix.forEach((q) => { const e = drum.things[q].e; if (I[q]) e.to = 1; else { e.v = e.to = 0; } });
      drum.level.to = s.poured ? 0.02 : 0.03 + (w ? 0.6 : 0) + (n - (w ? 1 : 0)) * 0.055; drum.level.k = s.poured ? 1 : 2.2; drum.tone.to = I.dung ? 1 : n > (w ? 1 : 0) ? 0.45 : 0; drum.flowing.to = s.poured ? 1 : 0;
      E.life.to = s.poured ? 1 : 0.35; E.brew.to = s.poured ? 1 : 0; E.wet.to = s.poured ? 0.5 : 0; worm.to = s.poured ? 1 : 0.06; set(-0.42, 0.33, full(1.12, 0.92), [0.06, 0]);
    }
    if (v === 'order') { k = s.order.crop; order = B.acres(); fields.crop(k); fields.want(order - 1); const [x, z] = fields.extent(Math.min(73, order)); set(-0.6, 0.52, [x - FX, FX, order < 6 ? -H : -0.9, C[k].h * 0.9, z - FZ, FZ], [0.07, 0.03]); }
    if (s.drop.n !== prevDrop) { prevDrop = s.drop.n; if (s.drop.n) clods.drop(s.drop.k); else clods.reset(); }
    only(k, v === 'cover' || v === 'drum' ? 0.5 : 1); if (k) stands[k].size.to = sz;
    const span = v === 'order' ? Math.max(1.8, Math.hypot(cam.box[1] - cam.box[0], cam.box[5] - cam.box[4]) * 0.62) : 1.9; if (!low) { sun.target.position.set((cam.box[0] + cam.box[1]) / 2, -0.3, (cam.box[4] + cam.box[5]) / 2); sun.position.copy(sun.target.position).add(V(-2.4, 4.4, 5.4).multiplyScalar(Math.max(1, span / 3))); shadowBox(span); }
    request();
  }

  /* ---------- camera: fits a box into the stage, whatever its shape ---------- */
  const camera = new PerspectiveCamera(24, 1, 0.1, 160), goal = { p: V(0, 0, 8), t: V(0, 0, 0) }, now = { p: null, t: V(0, 0, 0) }; let CW = 0, CH = 0, turn = 0, vel = 0, drag = null;
  function fit() {
    const [x0, x1, y0, y1, z0, z1] = cam.box, tgt = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), yaw = -cam.yaw, dir = V(Math.sin(yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(yaw) * Math.cos(cam.pitch)); let dist = 8; const pt = V(0, 0, 0), right = V(0, 0, 0), up = V(0, 0, 0), aspect = CW / CH;
    camera.aspect = aspect; camera.updateProjectionMatrix(); const th = Math.tan(MathUtils.degToRad(camera.fov / 2)), mx = CW < 620 ? 0.06 : 0.09, sideL = clamp(74 / CW, 0.04, 0.2);
    for (let it = 0; it < 14; it++) {
      camera.position.copy(tgt).addScaledVector(dir, dist); camera.lookAt(tgt); camera.updateMatrixWorld(); let l = 9, r = -9, b = 9, t = -9;
      for (let i = 0; i < 8; i++) { pt.set(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0).project(camera); l = Math.min(l, pt.x); r = Math.max(r, pt.x); b = Math.min(b, pt.y); t = Math.max(t, pt.y); }
      const L = -1 + 2 * sideL, Rr = 1 - 2 * mx, To = 1 - 2 * cam.pad[0], Bo = -1 + 2 * cam.pad[1], k = Math.max((r - l) / (Rr - L), (t - b) / (To - Bo));
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      const cx = (l + r) / 2 - (L + Rr) / 2, cy = (t + b) / 2 - (To + Bo) / 2; tgt.addScaledVector(right, cx * dist * th * aspect * 0.9).addScaledVector(up, cy * dist * th * 0.9); dist *= lerp(1, k, 0.85);
    }
    goal.p.copy(tgt).addScaledVector(dir, dist); goal.t.copy(tgt); if (!now.p) { now.p = goal.p.clone(); now.t.copy(goal.t); }
  }

  const Q = V(0, 0, 0), put = (e, x, y, z, on, text) => { if (!on) { e.style.opacity = 0; return; } Q.set(x, y, z).applyMatrix4(land.matrixWorld).project(camera); const X = (Q.x + 1) / 2 * CW, Y = (1 - Q.y) / 2 * CH; if (text !== undefined && e.textContent !== text) { e.textContent = text; e._w = e.offsetWidth; } e.style.opacity = Y > 8 && Y < CH - 8 ? 1 : 0; e.style.transform = `translate(${Math.max(X, e._w + 3).toFixed(1)}px,${Y.toFixed(1)}px) translate(-100%,-50%)`; e._y = Y; };
  function labels() {
    const s = B.state, v = s.view, ruler = v === 'hero' || v === 'roots' || v === 'pair' || v === 'cover', st = active && stands[active], gr = st ? Math.min(1, st.grow.v * 1.04) : 0, X = -FX - 0.045, Z = FZ;
    const two = v === 'pair' && s.pair !== 'none', f0 = v === 'roots' || v === 'pair';
    lines[0].visible = f0 && gr > 0.05; lines[0].position.y = -depth[0].v * Math.pow(gr, 1.25); lines[1].visible = two && gr > 0.05; lines[1].position.y = -Math.min(depth[1].v, depth[1].v * Math.pow(Math.min(1, gr * 1.02), 1.25));
    put(flags[0], X - 0.02, lines[0].position.y, Z, lines[0].visible, B.metres(depth[0].v)); put(flags[1], X - 0.02, lines[1].position.y, Z, lines[1].visible, B.metres(depth[1].v));
    if (two && lines[1].visible && Math.abs(depth[0].v - depth[1].v) < 0.03) flags[1].style.opacity = 0;
    put(wetFlag, X - 0.02, -E.wet.v, Z, v === 'cover' && E.wet.v > 0.06, B.words.wet());
    const taken = [flags[0], flags[1], wetFlag].filter((e) => e.style.opacity === '1').map((e) => e._y);
    ticks.forEach(({ d, e }) => { put(e, X, -d, Z, ruler && d < (v === 'cover' ? 0.9 : 9), B.metres(d)); if (taken.some((y) => Math.abs(y - e._y) < 21)) e.style.opacity = 0; });
    put(metre, -0.66, 0.99, 0.14, v === 'clod', B.metres(1));
  }

  /* ---------- the loop ---------- */
  let raf = 0, last = 0, t = 0, dead = false, seen = true, shown = false;
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (w !== CW || h !== CH) { CW = w; CH = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : coarse ? 2 : 1.75)); renderer.setSize(w, h, false); refit = true; now.p = null; } }
  const base = { sun: col('#fff3dc'), noon: col('#ffe3a6'), rain: col('#c9d6e6') };
  function frame(ms) {
    raf = 0; if (dead || document.hidden || !seen) return; if (low && !reduce && ms - last < 30) { request(); return; }
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; if (!reduce) t += dt; uTime.value = t; resize(); if (refit) { refit = false; fit(); }
    let busy = runEased(dt); if (clods.tick(dt)) busy = true;
    for (const k in stands) stands[k].tick(); fields.tick(B.state.order.crop); drum.tick(t);
    soil.uRock.value = E.rock.v; soil.uWet.value = E.wet.v; soil.uDry.value = E.dry.v; soil.uLife.value = E.life.v; soil.uBrew.value = E.brew.v; soil.uMud.value = E.mud.v; young.value = E.young.v; uWorm.value = worm.v; straw.u.value = sA.v; straw.mesh.visible = sA.v > 0.002; rain.u.value = rA.v; rain.mesh.visible = rA.v > 0.02; rain.run.value = run.v; rain.trick.visible = run.v > 0.002;
    thermo.g.visible = tA.v > 0.01; thermo.g.scale.setScalar(Math.max(0.001, tA.v)); thermo.bar.scale.y = 0.5 * hot.v; clods.g.visible = cA.v > 0.01; clods.g.scale.set(1, Math.max(0.001, cA.v), 1); drum.g.visible = drum.show.v > 0.01; drum.g.scale.setScalar(Math.max(0.001, drum.show.v));
    sun.intensity = 2.5 + E.noon.v * 1.5 - E.grey.v * 1.35; sun.color.copy(base.sun).lerp(base.noon, E.noon.v).lerp(base.rain, E.grey.v); hemi.intensity = 0.75 + E.grey.v * 0.35;
    if (!drag) { turn += vel * dt; vel *= Math.pow(0.02, dt); turn += (0 - turn) * Math.min(1, dt * 0.9); } turn = clamp(turn, -0.55, 0.75);
    land.rotation.y = B.state.view === 'order' ? turn * 0.4 : turn + (reduce ? 0 : Math.sin(t * 0.35) * 0.045);
    const k = reduce ? 1 : 1 - Math.exp(-dt * 4.2); now.p ||= goal.p.clone(); now.p.lerp(goal.p, k); now.t.lerp(goal.t, k); if (now.p.distanceTo(goal.p) > 0.004) busy = true;
    camera.position.copy(now.p); camera.lookAt(now.t); camera.updateMatrixWorld(); land.updateMatrixWorld(); labels();
    renderer.render(scene, camera); window.BHU.frames = (window.BHU.frames || 0) + 1; window.BHU.busy = busy; window.BHU.tris = renderer.info.render.triangles;
    if (!shown) { shown = true; html.classList.add('gl-on'); }
    if (!reduce || busy || drag) request();
  }
  function request() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  document.addEventListener('bhu', apply); addEventListener('resize', request); document.addEventListener('visibilitychange', () => { last = 0; request(); });
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = 0; if (seen) request(); }).observe(stage);
  rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  // drag sideways to turn the block; up and down still scrolls the page
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, t: performance.now(), v: 0 }; vel = 0; canvas.setPointerCapture?.(e.pointerId); request(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(), d = (e.clientX - drag.x) * 0.007; turn += d; drag.v = d / Math.max(0.008, (n - drag.t) / 1000); drag.x = e.clientX; drag.t = n; });
  const end = () => { if (drag) { vel = clamp(drag.v, -3, 3); drag = null; } }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; html.classList.remove('gl-on'); });
  performance.mark('bhu-ready');
  apply();
}
