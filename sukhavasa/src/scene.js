/*
 * Sukhavasa Hotel & Banquets (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The hotel by the lake, the guest rooms,
 * the dining table, the banquet hall, the amenities and the reception bell
 * are all built in code; signs, floors and the window view are drawn on 2D
 * canvases. There are no image or model files.
 *
 * Events from ui.js: 'timechange' (hero day / sunset / night, read from
 * data-time), 'roomchange' (room type, read from data-room), 'layoutchange'
 * (hall seating, read from data-layout) and 'bookcheck' (rings the bell,
 * read from data-ring).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning, the boat and the flicker; the scene
 * then redraws only on scroll, resize, drag or a button press. Low-power
 * devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  ConeGeometry, ShapeGeometry, ExtrudeGeometry, Shape, TubeGeometry, CatmullRomCurve3,
  Sprite, SpriteMaterial, AdditiveBlending, Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const DISPLAY = '"Gloock", Georgia, serif';
const SANS = '"Albert Sans", system-ui, sans-serif';
const BRAND = 'SUKHAVASA';

function hasGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

// Small seeded random, so the shapes look the same on every visit.
function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lathe = (pts, segs = 48) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), segs);
const V = (x, y, z) => new Vector3(x, y, z);
const tmp = new Object3D();
const backOut = (x) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/* ---------- 2D canvas textures ---------- */

function tex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function spaced(g, text, x, y, spacing) {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = x - total / 2;
  g.textAlign = 'left';
  [...text].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + spacing; });
}

/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A soft daylight room: blue sky above, warm sand below and a bright sun
// panel, used as the reflection and fill light for every view.
function dayEnv(renderer) {
  const s = new Scene();
  const sky = new SphereGeometry(10, 32, 16);
  const col = [], top = new Color('#9cc6e6'), hor = new Color('#fbe9d6'), gnd = new Color('#b89a7a'), c = new Color();
  const p = sky.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3));
    col.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new (sky.attributes.position.constructor)(new Float32Array(col), 3));
  s.add(new Mesh(sky, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const sun = new Mesh(new PlaneGeometry(3, 3), new MeshBasicMaterial({ color: new Color('#fff3dc').multiplyScalar(6), side: DoubleSide }));
  sun.position.set(5, 6, 4); sun.lookAt(0, 0, 0); s.add(sun);
  const strip = new Mesh(new PlaneGeometry(1, 6), new MeshBasicMaterial({ color: new Color('#ffffff').multiplyScalar(2.5), side: DoubleSide }));
  strip.position.set(-7, 2, 1); strip.lookAt(0, 0, 0); s.add(strip);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.02).texture;
  pmrem.dispose();
  return env;
}

function start() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !low, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const env = dayEnv(renderer);
  const M = materials();
  const views = [];
  const build = BUILD(M);
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = build[el.dataset.view];
    if (b) views.push(makeView(el, b(el), env));
  });
  if (!views.length) return;

  /* ---------- render loop ---------- */
  let W = 0, H = 0, raf = 0, last = 0, t = 0, stopped = false, shown = false;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); }
  }

  function frame(now) {
    raf = 0;
    if (stopped || document.hidden) return;
    if (low && !reduce && now - last < 30) { request(); return; }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (!reduce) t += dt;

    resize();
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    let moving = false;
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W || r.width < 2 || r.height < 2) continue;
      v.rect = r;
      if (v.update(t, dt)) moving = true;
      const y = H - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene, v.camera);
    }
    if (!shown) { shown = true; html.classList.add('gl-on'); }
    if (!reduce || moving) request();
  }
  function request() { if (!raf && !stopped) raf = requestAnimationFrame(frame); }

  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  ['timechange', 'roomchange', 'layoutchange', 'bookcheck'].forEach((n) => document.addEventListener(n, request));
  document.addEventListener('visibilitychange', () => { last = 0; request(); });
  rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  views.forEach((v) => { v.request = request; });
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stopped = true;
    html.classList.remove('gl-on');
  });
  request();
}

/* ---------- views ---------- */

function makeView(el, model, env) {
  const scene = new Scene();
  scene.environment = env;
  scene.environmentIntensity = model.envI ?? 0.9;
  const hemi = new HemisphereLight(0xfff4e6, 0x6b5a48, 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfff1dc, 1.6);
  key.position.set(2.5, 4, 3);
  scene.add(key);

  const pivot = new Group();
  scene.add(pivot);
  const obj = model.group;
  pivot.add(obj);

  const box = new Box3().setFromObject(obj);
  const c = box.getCenter(new Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z;
  obj.position.y -= box.min.y;
  const size = box.getSize(new Vector3());
  const wide = model.size ? model.size.w : Math.max(size.x, size.z);
  if (model.size) size.y = model.size.h;
  if (model.shadow) scene.add(contactShadow(wide * 1.1));

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.05, 80);
  const base = model.rot || 0;
  const v = {
    el, scene, camera, pivot, model, hemi, key, rect: null,
    size: { w: wide, h: size.y }, aspect: 0,
    rot: base, vel: 0, hover: 0, hoverT: 0,
    phase: Math.random() * 6.28, drag: null, request: () => {},
  };

  function fit(aspect) {
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const m = model.margin || 1.18;
    const d = Math.max((v.size.h / 2) * m / tan, (v.size.w / 2) * m / (tan * aspect)) + v.size.w * (model.back ?? 0.45);
    const cy = v.size.h * 0.5;
    camera.aspect = aspect;
    camera.position.set(0, cy + d * (model.elev ?? 0.22), d);
    camera.lookAt(0, cy * (model.look ?? 0.92), 0);
    camera.updateProjectionMatrix();
  }

  v.update = (t, dt) => {
    const aspect = v.rect.width / v.rect.height;
    if (aspect !== v.aspect) { v.aspect = aspect; fit(aspect); }
    v.hover += (v.hoverT - v.hover) * Math.min(1, dt * 5);
    if (!v.drag) {
      v.rot += v.vel * dt;
      v.vel *= Math.pow(0.04, dt);
      if (!reduce) v.rot += (model.spin ?? 0.35) * (1 + v.hover * 2.2) * dt;
    }
    if (model.clamp) {
      const lim = model.clamp;
      if (Math.abs(v.rot - base) > lim) { v.rot = MathUtils.clamp(v.rot, base - lim, base + lim); v.vel = 0; }
      if (!v.drag) v.rot += (base - v.rot) * Math.min(1, dt * 0.8);
    }
    const sway = model.sway && !reduce ? Math.sin(t * 0.4 + v.phase) * model.sway : 0;
    pivot.rotation.y = v.rot + sway;
    pivot.position.y = (reduce || model.still ? 0 : Math.sin(t * 1.3 + v.phase) * 0.012) + v.hover * 0.03;
    const busy = model.update ? model.update(t, dt, v, reduce) : false;
    return busy || Math.abs(v.vel) > 0.01 || !!v.drag;
  };

  // Drag to turn (horizontal); vertical swipes still scroll the page.
  el.dataset.drag = '';
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    v.drag = { x: e.clientX, t: performance.now(), speed: 0 };
    v.vel = 0;
    el.setPointerCapture?.(e.pointerId);
    v.request();
  });
  el.addEventListener('pointermove', (e) => {
    if (!v.drag) return;
    const now = performance.now();
    const step = (e.clientX - v.drag.x) * 0.01;
    v.rot += step;
    v.drag.speed = step / Math.max(0.008, (now - v.drag.t) / 1000);
    v.drag.x = e.clientX; v.drag.t = now;
    v.request();
  });
  const end = () => {
    if (!v.drag) return;
    v.vel = MathUtils.clamp(v.drag.speed, -6, 6);
    v.drag = null;
    v.request();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  const card = el.closest('article') || el;
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
  card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(40,24,10,0.45)');
    grd.addColorStop(0.45, 'rgba(40,24,10,0.16)');
    grd.addColorStop(1, 'rgba(40,24,10,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(size, size * 0.8),
    new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

/* ---------- materials ---------- */

const std = (color, rough = 0.7, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
function materials() {
  return {
    wall: std('#f3e7d3', 0.85),
    wallWarm: std('#ead3b4', 0.85),
    terra: std('#b9532f', 0.75),
    terraLt: std('#d47a52', 0.75),
    stone: std('#c8b394', 0.9),
    stoneDk: std('#9c8467', 0.9),
    sand: std('#e6d2ad', 1),
    grass: std('#8faa6b', 1),
    grassDk: std('#6f8f52', 1),
    deck: std('#efe4d1', 0.6),
    wood: std('#8a5a36', 0.6),
    woodLt: std('#c49061', 0.55),
    teak: std('#6d4128', 0.5),
    brass: std('#c79a4a', 0.28, 1),
    steel: std('#d9dde2', 0.18, 1),
    chrome: std('#e9ecef', 0.08, 1),
    white: std('#fbf8f2', 0.7),
    linen: std('#f6f1e8', 0.95),
    cream: std('#efe1c6', 0.9),
    sage: std('#8ea283', 0.9),
    leaf: std('#4f7a3c', 0.8, 0, { side: DoubleSide }),
    leafLt: std('#77a052', 0.8),
    trunk: std('#8d6b4a', 0.95),
    navy: std('#25324a', 0.6),
    maroon: std('#8e2635', 0.8),
    blush: std('#e8b7a6', 0.9),
    dark: std('#22252b', 0.35),
    glass: new MeshPhysicalMaterial({ color: '#dfeef3', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false }),
  };
}

/* ---------- small builders ---------- */

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new Mesh(new CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}

// A palm: curved trunk with rings and a crown of drooping fronds.
function palm(M, h = 0.55, seed = 1) {
  const r = rng(seed);
  const g = new Group();
  const lean = (r() - 0.5) * 0.14;
  const pts = [V(0, 0, 0), V(lean * 0.4, h * 0.4, 0), V(lean, h * 0.8, lean * 0.3), V(lean * 1.3, h, lean * 0.4)];
  const curve = new CatmullRomCurve3(pts);
  g.add(new Mesh(new TubeGeometry(curve, 16, h * 0.028, 7), M.trunk));
  const top = pts[3];
  const frondGeo = (() => {
    const s = new Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.09, 0.035, 0.24, 0);
    s.quadraticCurveTo(0.09, -0.035, 0, 0);
    const geo = new ShapeGeometry(s, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, -x * x * 2.2); }
    geo.computeVertexNormals();
    return geo;
  })();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const f = new Mesh(frondGeo, i % 2 ? M.leaf : M.leafLt.clone());
    f.material.side = DoubleSide;
    f.position.copy(top);
    f.rotation.set(-Math.PI / 2 + 0.25 + r() * 0.2, 0, 0, 'YXZ');
    f.rotation.y = (i / n) * Math.PI * 2 + r() * 0.3;
    f.scale.setScalar(h / 0.55 * (0.9 + r() * 0.25));
    g.add(f);
  }
  const nut = new Mesh(new SphereGeometry(h * 0.04, 8, 6), M.trunk); nut.position.copy(top); g.add(nut);
  return g;
}
// A round shade tree.
function tree(M, s = 1, seed = 2) {
  const r = rng(seed);
  const g = new Group();
  g.add(cyl(0.018 * s, 0.026 * s, 0.18 * s, M.trunk, 0, 0.09 * s, 0, 8));
  for (let i = 0; i < 5; i++) {
    const b = new Mesh(new SphereGeometry((0.09 + r() * 0.05) * s, 12, 9), i % 2 ? M.grassDk : M.leafLt);
    b.position.set((r() - 0.5) * 0.12 * s, (0.24 + r() * 0.1) * s, (r() - 0.5) * 0.12 * s);
    g.add(b);
  }
  return g;
}
// A pool lounger.
function lounger(M, cushion) {
  const g = new Group();
  g.add(box(0.1, 0.012, 0.22, M.teak, 0, 0.03, 0.02));
  const back = box(0.1, 0.012, 0.1, M.teak, 0, 0.07, -0.11); back.rotation.x = -0.75; g.add(back);
  g.add(box(0.092, 0.014, 0.21, cushion, 0, 0.042, 0.02));
  const bc = box(0.092, 0.014, 0.095, cushion, 0, 0.078, -0.103); bc.rotation.x = -0.75; g.add(bc);
  for (const [x, z] of [[-0.044, 0.12], [0.044, 0.12], [-0.044, -0.08], [0.044, -0.08]]) g.add(box(0.01, 0.03, 0.01, M.teak, x, 0.015, z));
  return g;
}
// A beach / pool umbrella.
function umbrella(M, mat, s = 1) {
  const g = new Group();
  g.add(cyl(0.004 * s, 0.004 * s, 0.26 * s, M.white, 0, 0.13 * s, 0, 6));
  const top = new Mesh(new ConeGeometry(0.13 * s, 0.05 * s, 8, 1, true), mat);
  top.material.side = DoubleSide;
  top.position.y = 0.26 * s; g.add(top);
  return g;
}

/* ---------- hero: the hotel by the lake, day to night ---------- */

function signTex() {
  return tex(1024, 192, (g, w, h) => {
    g.fillStyle = '#1d2433'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c47c'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffe4ad'; g.textBaseline = 'middle';
    g.font = `400 104px ${DISPLAY}`; spaced(g, BRAND, w / 2, h / 2 + 6, 22);
  });
}
function archWindowGeo(w, h) {
  const s = new Shape();
  const r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return new ShapeGeometry(s, 8);
}

function hero(M, el) {
  const g = new Group();
  const r = rng(11);

  // Ground: a stone plinth with a garden on top and a lake along the front.
  const W = 3.4, D = 2.4;
  g.add(box(W, 0.2, D, M.stoneDk, 0, -0.16, 0));
  g.add(box(W, 0.06, 1.55, M.stone, 0, -0.03, -0.425));
  const lawn = box(W - 0.04, 0.012, 1.5, M.grass, 0, 0.006, -0.44); g.add(lawn);
  const water = new MeshPhysicalMaterial({ color: '#4c9db3', roughness: 0.08, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92 });
  const lake = box(W - 0.02, 0.04, 0.84, water, 0, -0.06, 0.77); g.add(lake);
  // Ghat steps down to the lake.
  for (let i = 0; i < 3; i++) g.add(box(1.5, 0.02, 0.05, M.stone, -0.6, -0.01 - i * 0.02, 0.36 + i * 0.045));
  // Jetty.
  g.add(box(0.12, 0.012, 0.5, M.woodLt, 1.05, -0.012, 0.58));
  for (const z of [0.4, 0.6, 0.8]) for (const x of [0.995, 1.105]) g.add(cyl(0.008, 0.008, 0.08, M.wood, x, -0.04, z, 6));

  // Main block: ground floor with arches, four guest floors, roof terrace.
  const X0 = -1.05, X1 = 0.65, Z0 = -1.08, Z1 = -0.4;
  const BW = X1 - X0, BD = Z1 - Z0, BX = (X0 + X1) / 2, BZ = (Z0 + Z1) / 2;
  const GF = 0.24, FH = 0.19, NF = 4;
  const topY = GF + FH * NF;
  g.add(box(BW, GF, BD, M.wallWarm, BX, GF / 2, BZ));
  g.add(box(BW, FH * NF, BD - 0.06, M.wall, BX, GF + FH * NF / 2, BZ - 0.03));
  for (let f = 0; f <= NF; f++) g.add(box(BW + 0.02, 0.018, BD - 0.03, M.terra, BX, GF + f * FH, BZ - 0.015));
  g.add(box(BW + 0.03, 0.05, BD + 0.01, M.terra, BX, topY + 0.02, BZ));
  // Parapet with small jaali posts.
  for (let i = 0; i <= 24; i++) g.add(box(0.012, 0.06, 0.012, M.wall, X0 + i * BW / 24, topY + 0.07, Z1 - 0.02));

  // Windows: instanced arches. Colours change with the time of day.
  const winGeo = archWindowGeo(0.11, 0.135);
  const cols = 8, front = [];
  for (let f = 0; f < NF; f++) for (let i = 0; i < cols; i++) front.push([X0 + (i + 0.5) * BW / cols, GF + f * FH + 0.03, Z1 - 0.06 + 0.001, 0]);
  const sideN = 3;
  for (let f = 0; f < NF; f++) for (let i = 0; i < sideN; i++) front.push([X0 - 0.001, GF + f * FH + 0.03, Z0 + (i + 0.5) * (BD - 0.06) / sideN, -Math.PI / 2]);
  // Lobby arches on the ground floor.
  const lobby = [];
  for (let i = 0; i < 7; i++) if (i !== 3) lobby.push([X0 + (i + 0.5) * BW / 7, 0.03, Z1 + 0.001, 0, 1.55]);
  const allWin = front.map((w) => [...w, 1]).concat(lobby);
  const winMat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const wins = new InstancedMesh(winGeo, winMat, allWin.length);
  const lit = allWin.map((w, i) => (i >= front.length ? 1 : r() < 0.72 ? 1 : 0));
  allWin.forEach(([x, y, z, ry, s], i) => {
    tmp.position.set(x, y, z); tmp.rotation.set(0, ry, 0); tmp.scale.set(s, s, 1); tmp.updateMatrix();
    wins.setMatrixAt(i, tmp.matrix);
    wins.setColorAt(i, new Color('#9fbccb'));
  });
  g.add(wins);
  // Balconies with railings on alternate windows.
  const balc = new InstancedMesh(new BoxGeometry(0.15, 0.012, 0.06), M.wall, NF * cols / 2);
  const rail = new InstancedMesh(new BoxGeometry(0.15, 0.045, 0.006), M.terra, NF * cols / 2);
  let bi = 0;
  for (let f = 0; f < NF; f++) for (let i = (f % 2); i < cols; i += 2) {
    const x = X0 + (i + 0.5) * BW / cols, y = GF + f * FH + 0.025;
    tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1);
    tmp.position.set(x, y, Z1 - 0.03); tmp.updateMatrix(); balc.setMatrixAt(bi, tmp.matrix);
    tmp.position.set(x, y + 0.028, Z1 - 0.002); tmp.updateMatrix(); rail.setMatrixAt(bi, tmp.matrix);
    bi++;
  }
  balc.count = rail.count = bi;
  g.add(balc, rail);

  // Entrance porch with a sign, and a drive in front.
  const porch = new Group();
  porch.position.set(BX, 0, Z1 + 0.13);
  porch.add(box(0.46, 0.03, 0.26, M.terra, 0, 0.22, 0));
  for (const x of [-0.2, 0.2]) porch.add(cyl(0.013, 0.015, 0.21, M.wall, x, 0.105, 0.11, 10));
  const sTex = signTex();
  const signMat = new MeshBasicMaterial({ map: sTex, toneMapped: false });
  const sign = new Mesh(new PlaneGeometry(0.42, 0.079), signMat);
  sign.position.set(0, 0.275, 0.115); porch.add(sign);
  porch.add(box(0.44, 0.08, 0.01, M.navy, 0, 0.275, 0.105));
  g.add(porch);
  const drive = box(0.5, 0.004, 0.42, M.sand, BX, 0.014, -0.12); g.add(drive);
  // Rooftop sign with the brand.
  const roofSign = new Mesh(new PlaneGeometry(0.62, 0.116), signMat);
  roofSign.position.set(BX, topY + 0.16, Z1 - 0.09);
  g.add(roofSign, box(0.64, 0.13, 0.012, M.navy, BX, topY + 0.16, Z1 - 0.097));
  g.add(cyl(0.006, 0.006, 0.12, M.dark, BX - 0.25, topY + 0.08, Z1 - 0.1, 6), cyl(0.006, 0.006, 0.12, M.dark, BX + 0.25, topY + 0.08, Z1 - 0.1, 6));

  // Two chhatris (domed pavilions) on the roof corners.
  const chhatri = (x, z) => {
    const c = new Group(); c.position.set(x, topY + 0.045, z);
    c.add(box(0.16, 0.014, 0.16, M.terra, 0, 0.007, 0));
    for (const [px, pz] of [[-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06], [0.06, 0.06]]) c.add(cyl(0.008, 0.008, 0.11, M.wall, px, 0.069, pz, 8));
    c.add(box(0.17, 0.016, 0.17, M.terra, 0, 0.13, 0));
    const dome = new Mesh(lathe([[0, 0.12], [0.03, 0.115], [0.06, 0.09], [0.078, 0.05], [0.08, 0.02], [0.074, 0]], 24), M.wall);
    dome.position.y = 0.138; c.add(dome);
    c.add(cyl(0.004, 0.006, 0.05, M.brass, 0, 0.28, 0, 6));
    g.add(c);
  };
  chhatri(X0 + 0.14, Z1 - 0.16); chhatri(X1 - 0.14, Z1 - 0.16);
  // Roof garden pergola.
  for (let i = 0; i < 6; i++) g.add(box(0.008, 0.008, 0.32, M.wood, BX - 0.25 + i * 0.1, topY + 0.15, BZ - 0.06));

  // Side wing with a terrace restaurant.
  const WX0 = 0.66, WX1 = 1.42, WZ0 = -1.0, WZ1 = -0.45;
  const wingH = GF + FH;
  g.add(box(WX1 - WX0, wingH, WZ1 - WZ0, M.wallWarm, (WX0 + WX1) / 2, wingH / 2, (WZ0 + WZ1) / 2));
  g.add(box(WX1 - WX0 + 0.02, 0.03, WZ1 - WZ0 + 0.02, M.terra, (WX0 + WX1) / 2, wingH + 0.01, (WZ0 + WZ1) / 2));
  const wingWin = new InstancedMesh(winGeo, winMat, 10);
  const wingWinCols = [];
  for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) {
    const s = f === 0 ? 1.35 : 1;
    tmp.position.set(WX0 + (i + 0.5) * (WX1 - WX0) / 5, f === 0 ? 0.03 : GF + 0.03, WZ1 + 0.001);
    tmp.rotation.set(0, 0, 0); tmp.scale.set(s, s, 1); tmp.updateMatrix();
    wingWin.setMatrixAt(f * 5 + i, tmp.matrix); wingWin.setColorAt(f * 5 + i, new Color('#9fbccb'));
    wingWinCols.push(1);
  }
  g.add(wingWin);
  // Terrace: umbrellas and string lights.
  const umbCols = [M.terraLt, M.cream, M.sage];
  for (let i = 0; i < 3; i++) { const u = umbrella(M, umbCols[i], 0.8); u.position.set(WX0 + 0.14 + i * 0.24, wingH + 0.025, (WZ0 + WZ1) / 2 + 0.05); g.add(u); }
  const bulbs = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    bulbs.push(V(WX0 + 0.02 + u * (WX1 - WX0 - 0.04), wingH + 0.2 - Math.sin(u * Math.PI) * 0.04, WZ1 - 0.02));
  }

  // Pool and deck in front of the wing.
  const PX = 1.0, PZ = -0.1;
  g.add(box(0.86, 0.01, 0.42, M.deck, PX, 0.017, PZ));
  const poolMat = new MeshStandardMaterial({ color: '#58c7d6', roughness: 0.1, metalness: 0.05, emissive: '#1fb8d0', emissiveIntensity: 0 });
  g.add(box(0.66, 0.006, 0.22, poolMat, PX, 0.021, PZ - 0.02));
  g.add(box(0.68, 0.012, 0.012, M.white, PX, 0.022, PZ + 0.095), box(0.68, 0.012, 0.012, M.white, PX, 0.022, PZ - 0.135));
  for (let i = 0; i < 3; i++) { const l = lounger(M, i % 2 ? M.white : M.blush); l.scale.setScalar(0.62); l.position.set(PX - 0.22 + i * 0.22, 0.022, PZ + 0.16); l.rotation.y = Math.PI; g.add(l); }

  // Palms, trees, lamp posts.
  for (const [x, z, h, s] of [[-1.5, -0.22, 0.6, 3], [-1.32, 0.18, 0.5, 4], [0.48, 0.16, 0.48, 5], [1.5, 0.2, 0.58, 6], [1.52, -0.42, 0.5, 7], [-0.35, 0.22, 0.42, 8]]) {
    const p = palm(M, h, s); p.position.set(x, 0.012, z); g.add(p);
  }
  for (const [x, z, s, sd] of [[-1.48, -0.95, 1.2, 1], [-1.4, -0.6, 0.9, 2], [1.5, -0.95, 1.1, 3], [-1.25, -1.05, 0.9, 4]]) { const t = tree(M, s, sd); t.position.set(x, 0.012, z); g.add(t); }
  const lampPos = [[-1.1, 0.28], [-0.75, 0.28], [-0.05, 0.28], [0.3, 0.05], [0.3, -0.25], [-0.6, -0.15]];
  const bulbMat = new MeshBasicMaterial({ color: '#e9e2cf', toneMapped: false });
  for (const [x, z] of lampPos) {
    g.add(cyl(0.004, 0.006, 0.13, M.dark, x, 0.077, z, 6));
    const b = new Mesh(new SphereGeometry(0.014, 10, 8), bulbMat); b.position.set(x, 0.148, z); g.add(b);
    bulbs.push(V(x, 0.148, z));
  }
  const bulbG = new InstancedMesh(new SphereGeometry(0.008, 8, 6), bulbMat, 13);
  for (let i = 0; i < 13; i++) { tmp.position.copy(bulbs[i]); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix(); bulbG.setMatrixAt(i, tmp.matrix); }
  g.add(bulbG);

  // Warm glows (sprites) that only show at dusk and night.
  const glowTex = tex(64, 64, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(0.3, 'rgba(255,190,110,.45)'); gr.addColorStop(1, 'rgba(255,180,100,0)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const glows = bulbs.map((p, i) => {
    const s = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.position.copy(p); s.scale.setScalar(i < 13 ? 0.06 : 0.16); g.add(s); return s;
  });
  const poolGlow = new Sprite(new SpriteMaterial({ map: glowTex, color: '#7fe6f2', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  poolGlow.position.set(PX, 0.05, PZ); poolGlow.scale.set(0.9, 0.35, 1); g.add(poolGlow);

  // A shikara boat that rows around the lake, with a ripple behind it.
  const boat = new Group();
  const hull = new Mesh(lathe([[0, 0], [0.03, 0.004], [0.042, 0.02], [0.044, 0.03]], 16), M.wood);
  hull.scale.set(1, 1, 3.4); boat.add(hull);
  boat.add(box(0.07, 0.006, 0.12, M.maroon, 0, 0.03, 0));
  const canopy = box(0.08, 0.008, 0.12, M.terraLt, 0, 0.1, 0); boat.add(canopy);
  for (const [x, z] of [[-0.035, -0.05], [0.035, -0.05], [-0.035, 0.05], [0.035, 0.05]]) boat.add(cyl(0.003, 0.003, 0.07, M.woodLt, x, 0.065, z, 5));
  const lantern = new Mesh(new SphereGeometry(0.009, 8, 6), bulbMat); lantern.position.set(0, 0.04, 0.14); boat.add(lantern);
  const boatGlow = new Sprite(new SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  boatGlow.scale.setScalar(0.12); boatGlow.position.copy(lantern.position); boat.add(boatGlow);
  boat.position.y = -0.04;
  g.add(boat);
  const ripples = [0, 1, 2].map(() => {
    const m = new Mesh(new TorusGeometry(1, 0.06, 4, 32), new MeshBasicMaterial({ color: '#eaf7fb', transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = -0.038; m.scale.setScalar(0.02); g.add(m); return m;
  });
  // Moon reflection streak on the lake at night.
  const streak = new Mesh(new PlaneGeometry(0.14, 0.7), new MeshBasicMaterial({ map: glowTex, color: '#cfe0ff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  streak.rotation.x = -Math.PI / 2; streak.position.set(-0.9, -0.037, 0.78); g.add(streak);

  const cDayWin = new Color('#9fbccb'), cLit = new Color('#ffcf7e'), cDark = new Color('#33405a'), cDusk = new Color('#f0b98a');
  const cDayWater = new Color('#4c9db3'), cDuskWater = new Color('#e7a2a0'), cNightWater = new Color('#1d2c4a');
  const cBulbOff = new Color('#e9e2cf'), cBulbOn = new Color('#ffe2a4');
  const keyDay = new Color('#fff1dc'), keyDusk = new Color('#ffab6b'), keyNight = new Color('#8fa6d8');
  const hemiDay = new Color('#fff4e6'), hemiDusk = new Color('#ffcfb0'), hemiNight = new Color('#4a5a86');
  const c = new Color();
  let tod = Number(el.dataset.time) || 0, applied = -1;
  const apply = (v, s) => {
    const dusk = 1 - Math.min(1, Math.abs(s - 1)), night = smooth(1, 2, s), dark = smooth(0.6, 2, s);
    // lights
    if (s <= 1) v.key.color.copy(keyDay).lerp(keyDusk, s); else v.key.color.copy(keyDusk).lerp(keyNight, s - 1);
    v.key.intensity = MathUtils.lerp(1.6, 0.35, smooth(0, 2, s)) + dusk * 0.2;
    v.key.position.set(MathUtils.lerp(2.5, -3.5, smooth(0, 1, s)), MathUtils.lerp(4, 1.2, smooth(0, 1, s)) + night * 2.5, 3);
    if (s <= 1) v.hemi.color.copy(hemiDay).lerp(hemiDusk, s); else v.hemi.color.copy(hemiDusk).lerp(hemiNight, s - 1);
    v.hemi.intensity = MathUtils.lerp(0.55, 0.3, smooth(0, 2, s));
    v.scene.environmentIntensity = MathUtils.lerp(0.9, 0.18, smooth(0.3, 2, s));
    // windows
    for (let i = 0; i < allWin.length; i++) {
      c.copy(cDayWin).lerp(cDusk, dusk * 0.6);
      c.lerp(lit[i] ? cLit : cDark, dark);
      wins.setColorAt(i, c);
    }
    wins.instanceColor.needsUpdate = true;
    for (let i = 0; i < 10; i++) wingWin.setColorAt(i, c.copy(cDayWin).lerp(cDusk, dusk * 0.6).lerp(cLit, dark));
    wingWin.instanceColor.needsUpdate = true;
    // water, pool, lamps, signs
    if (s <= 1) water.color.copy(cDayWater).lerp(cDuskWater, s * 0.7); else water.color.copy(cDayWater).lerp(cDuskWater, 0.7).lerp(cNightWater, s - 1);
    poolMat.emissiveIntensity = dark * 1.1;
    bulbMat.color.copy(cBulbOff).lerp(cBulbOn, dark).multiplyScalar(1 + dark * 0.6);
    signMat.color.setScalar(MathUtils.lerp(0.85, 1.35, dark));
    glows.forEach((gl) => { gl.material.opacity = dark; });
    poolGlow.material.opacity = dark * 0.7;
    boatGlow.material.opacity = dark;
    streak.material.opacity = night * 0.55;
  };
  return {
    group: g, fov: 24, margin: 1.02, elev: 0.42, look: 0.55, back: 0.25, spin: 0, sway: 0.12, rot: -0.32, clamp: 0.75, envI: 0.9,
    update(t, dt, v, reduced) {
      const target = Number(el.dataset.time) || 0;
      if (reduced) tod = target; else tod += MathUtils.clamp(target - tod, -dt * 1.1, dt * 1.1);
      if (Math.abs(tod - applied) > 0.0005) { apply(v, tod); applied = tod; }
      // boat on an oval around the lake
      const a = t * 0.16;
      const bx = Math.cos(a) * 1.25, bz = 0.77 + Math.sin(a) * 0.22;
      boat.position.x = bx; boat.position.z = bz;
      boat.rotation.y = Math.atan2(-Math.sin(a) * 1.25, Math.cos(a) * 0.22) + Math.PI;
      boat.rotation.z = reduced ? 0 : Math.sin(t * 2.1) * 0.04;
      ripples.forEach((rp, i) => {
        const k = ((t * 0.45 + i / 3) % 1);
        const ab = a - 0.25 - k * 0.15;
        rp.position.x = Math.cos(ab) * 1.25; rp.position.z = 0.77 + Math.sin(ab) * 0.22;
        rp.scale.setScalar(0.02 + k * 0.09);
        rp.material.opacity = reduced ? 0 : (1 - k) * 0.5 * (1 - smooth(1, 2, tod) * 0.6);
      });
      if (!reduced) glows.forEach((gl, i) => { gl.material.opacity = smooth(0.6, 2, tod) * (0.8 + Math.sin(t * 3 + i * 1.7) * 0.2); });
      return Math.abs(target - tod) > 0.001;
    },
  };
}

/* ---------- rooms: a cut-away room that refurnishes itself ---------- */

function plankTex() {
  const t = tex(512, 512, (g, w, h) => {
    const r = rng(21);
    for (let i = 0; i < 8; i++) {
      const y = i * h / 8;
      for (let x = (i % 2) * -128; x < w; x += 256) {
        const l = 0.5 + r() * 0.12;
        g.fillStyle = `hsl(28, 38%, ${(l * 68).toFixed(1)}%)`;
        g.fillRect(x + 1, y + 1, 254, h / 8 - 2);
        g.strokeStyle = 'rgba(70,40,20,.15)'; g.lineWidth = 1;
        for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x, y + 8 + k * 11 + r() * 4); g.bezierCurveTo(x + 80, y + 4 + k * 11, x + 160, y + 14 + k * 11, x + 256, y + 8 + k * 11); g.stroke(); }
      }
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(2, 2);
  return t;
}
function viewTex() {
  return tex(512, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#8ec2e4'); sky.addColorStop(1, '#fde7cf');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fb7a6';
    g.beginPath(); g.moveTo(0, h * 0.6); g.bezierCurveTo(w * 0.2, h * 0.42, w * 0.35, h * 0.5, w * 0.5, h * 0.56); g.bezierCurveTo(w * 0.7, h * 0.44, w * 0.85, h * 0.5, w, h * 0.55); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    const lake = g.createLinearGradient(0, h * 0.62, 0, h);
    lake.addColorStop(0, '#6fb2c6'); lake.addColorStop(1, '#3f8aa3');
    g.fillStyle = lake; g.fillRect(0, h * 0.62, w, h);
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 18; i++) g.fillRect((i * 97) % w, h * 0.68 + (i * 37) % (h * 0.3), 30, 2);
    g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(w * 0.78, h * 0.2, 26, 0, 6.29); g.fill();
  });
}
function bed(M, wide = 0.9) {
  const g = new Group();
  g.add(box(wide, 0.12, 1.0, M.teak, 0, 0.06, 0));
  g.add(box(wide - 0.04, 0.1, 0.96, M.linen, 0, 0.17, 0));
  const duvet = box(wide - 0.02, 0.05, 0.62, M.white, 0, 0.215, 0.18); g.add(duvet);
  g.add(box(wide, 0.02, 0.16, M.terra, 0, 0.245, 0.26));
  g.add(box(wide + 0.1, 0.5, 0.05, M.wood, 0, 0.25, -0.5));
  g.add(box(wide + 0.02, 0.36, 0.02, M.blush, 0, 0.3, -0.47));
  const pn = wide > 0.7 ? 2 : 1;
  for (let i = 0; i < pn; i++) {
    const p = new Mesh(new SphereGeometry(0.1, 14, 10), M.white);
    p.scale.set(wide / pn * 4.0 * 0.95, 0.55, 1.05); p.scale.x = Math.min(p.scale.x, 1.9);
    p.position.set(pn === 1 ? 0 : (i - 0.5) * wide * 0.48, 0.26, -0.34); g.add(p);
  }
  return g;
}
function nightstand(M) {
  const g = new Group();
  g.add(box(0.2, 0.22, 0.18, M.wood, 0, 0.11, 0));
  g.add(box(0.16, 0.004, 0.005, M.brass, 0, 0.16, 0.091));
  g.add(cyl(0.012, 0.03, 0.12, M.brass, 0, 0.28, 0, 12));
  const shade = new Mesh(lathe([[0.06, 0], [0.045, 0.08]], 20), M.cream); shade.material.side = DoubleSide;
  shade.position.y = 0.3; g.add(shade);
  return g;
}
function desk(M) {
  const g = new Group();
  g.add(box(0.6, 0.03, 0.26, M.woodLt, 0, 0.36, 0));
  for (const x of [-0.27, 0.27]) g.add(box(0.03, 0.36, 0.24, M.woodLt, x, 0.18, 0));
  const ch = new Group(); ch.position.set(0, 0, 0.22);
  ch.add(box(0.2, 0.04, 0.2, M.sage, 0, 0.22, 0));
  ch.add(box(0.2, 0.22, 0.03, M.sage, 0, 0.35, 0.1));
  for (const [x, z] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) ch.add(cyl(0.008, 0.008, 0.2, M.brass, x, 0.1, z, 6));
  g.add(ch);
  const laptop = box(0.16, 0.008, 0.11, M.dark, -0.12, 0.38, -0.02); g.add(laptop);
  const scr = box(0.16, 0.1, 0.006, M.dark, -0.12, 0.43, -0.075); scr.rotation.x = -0.25; g.add(scr);
  return g;
}
function armchair(M, mat) {
  const g = new Group();
  g.add(box(0.32, 0.14, 0.3, mat, 0, 0.13, 0));
  g.add(box(0.32, 0.3, 0.07, mat, 0, 0.29, -0.13));
  for (const x of [-0.15, 0.15]) g.add(box(0.05, 0.2, 0.3, mat, x, 0.2, 0));
  for (const [x, z] of [[-0.13, -0.12], [0.13, -0.12], [-0.13, 0.12], [0.13, 0.12]]) g.add(cyl(0.008, 0.006, 0.06, M.teak, x, 0.03, z, 6));
  const cush = box(0.18, 0.12, 0.05, M.terraLt, 0, 0.26, -0.08); cush.rotation.x = -0.2; g.add(cush);
  return g;
}
function sofa(M) {
  const g = new Group();
  g.add(box(0.8, 0.14, 0.32, M.navy, 0, 0.12, 0));
  g.add(box(0.8, 0.26, 0.08, M.navy, 0, 0.27, -0.13));
  for (const x of [-0.38, 0.38]) g.add(box(0.06, 0.2, 0.32, M.navy, x, 0.18, 0));
  for (let i = 0; i < 3; i++) g.add(box(0.24, 0.05, 0.27, std('#34435f', 0.8), (i - 1) * 0.25, 0.21, 0.015));
  const c1 = box(0.16, 0.13, 0.05, M.terraLt, -0.25, 0.3, -0.07); c1.rotation.z = 0.15; g.add(c1);
  const c2 = box(0.16, 0.13, 0.05, M.cream, 0.25, 0.3, -0.07); c2.rotation.z = -0.15; g.add(c2);
  return g;
}
function coffeeTable(M) {
  const g = new Group();
  g.add(cyl(0.17, 0.17, 0.025, M.woodLt, 0, 0.17, 0, 28));
  g.add(cyl(0.02, 0.05, 0.16, M.brass, 0, 0.08, 0, 10));
  g.add(cyl(0.035, 0.03, 0.06, M.white, 0.05, 0.21, 0, 14));
  const fl = new Mesh(new SphereGeometry(0.035, 10, 8), M.terraLt); fl.position.set(0.05, 0.25, 0); g.add(fl);
  g.add(box(0.12, 0.015, 0.09, M.maroon, -0.07, 0.19, 0.03));
  return g;
}
function plantPot(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.07, 0], [0.09, 0.16], [0.095, 0.17]], 20), M.terra));
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const l = new Mesh(new SphereGeometry(0.06, 8, 6), M.leaf);
    l.scale.set(0.5, 1.6, 0.18);
    l.position.set((r() - 0.5) * 0.06, 0.28 + r() * 0.08, (r() - 0.5) * 0.06);
    l.rotation.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9);
    g.add(l);
  }
  return g;
}
function luggage(M) {
  const g = new Group();
  g.add(box(0.36, 0.02, 0.2, M.woodLt, 0, 0.22, 0));
  for (const x of [-0.16, 0.16]) { const a = box(0.015, 0.25, 0.015, M.woodLt, x, 0.11, -0.08); a.rotation.x = 0.3; g.add(a); const b = a.clone(); b.position.z = 0.08; b.rotation.x = -0.3; g.add(b); }
  g.add(box(0.3, 0.12, 0.18, M.terra, 0, 0.29, 0));
  g.add(box(0.08, 0.015, 0.02, M.dark, 0, 0.355, 0));
  return g;
}
function tvWall(M) {
  const g = new Group();
  g.add(box(0.02, 0.26, 0.46, M.dark, 0, 0.66, 0));
  g.add(box(0.025, 0.06, 0.6, M.teak, 0.0, 0.46, 0));
  return g;
}

const ROOMS = ['deluxe', 'premier', 'suite'];
function roomView(M, el) {
  const g = new Group();
  const RW = 2.2, RD = 1.8, WH = 1.0;
  const floorMat = new MeshStandardMaterial({ map: plankTex(), roughness: 0.55 });
  g.add(box(RW, 0.05, RD, floorMat, 0, -0.025, 0));
  g.add(box(RW + 0.04, 0.08, RD + 0.04, M.stoneDk, 0, -0.07, 0));
  const wallMat = std('#efe2cf', 0.95), accent = std('#c9d3c0', 0.95);
  g.add(box(RW, WH, 0.05, accent, 0, WH / 2, -RD / 2 - 0.025));
  g.add(box(0.05, WH, RD + 0.05, wallMat, -RW / 2 - 0.025, WH / 2, -0.025));
  g.add(box(RW, 0.04, 0.012, M.white, 0, 0.02, -RD / 2 + 0.006), box(0.012, 0.04, RD, M.white, -RW / 2 + 0.006, 0.02, 0));
  // Window (grows into balcony doors for the bigger rooms).
  const win = new Group(); win.position.set(0.62, 0, -RD / 2 + 0.002); g.add(win);
  const view = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: viewTex(), toneMapped: false }));
  win.add(view);
  const frameT = box(1, 0.03, 0.03, M.white), frameB = frameT.clone(), frameL = box(0.03, 1, 0.03, M.white), frameR = frameL.clone(), frameM = box(0.02, 1, 0.025, M.white);
  win.add(frameT, frameB, frameL, frameR, frameM);
  const curtL = box(0.1, 1, 0.03, M.blush), curtR = curtL.clone(); win.add(curtL, curtR);
  const setWin = (w, h, y0) => {
    view.scale.set(w, h, 1); view.position.set(0, y0 + h / 2, 0.001);
    frameT.scale.x = frameB.scale.x = w + 0.03; frameT.position.set(0, y0 + h, 0.01); frameB.position.set(0, y0, 0.01);
    frameL.scale.y = frameR.scale.y = frameM.scale.y = h; frameL.position.set(-w / 2, y0 + h / 2, 0.01); frameR.position.set(w / 2, y0 + h / 2, 0.01); frameM.position.set(0, y0 + h / 2, 0.01);
    curtL.scale.y = curtR.scale.y = WH - 0.06; curtL.position.set(-w / 2 - 0.07, (WH - 0.06) / 2 + 0.03, 0.03); curtR.position.set(w / 2 + 0.07, (WH - 0.06) / 2 + 0.03, 0.03);
  };
  // Wall art above the bed.
  const art = new Mesh(new PlaneGeometry(0.34, 0.22), new MeshBasicMaterial({ map: tex(256, 160, (c, w, h) => {
    c.fillStyle = '#f6efe2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d47a52'; c.beginPath(); c.arc(w * 0.35, h * 0.55, 40, 0, 6.29); c.fill();
    c.fillStyle = '#8ea283'; c.fillRect(w * 0.5, h * 0.3, 70, 70);
    c.strokeStyle = '#25324a'; c.lineWidth = 4; c.beginPath(); c.moveTo(20, h - 30); c.bezierCurveTo(w * 0.4, h * 0.2, w * 0.6, h, w - 20, 30); c.stroke();
  }) }));
  art.position.set(-0.85, 0.66, -RD / 2 + 0.003); g.add(art);
  const rug = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial({ roughness: 1, map: tex(256, 256, (c, w, h) => {
    c.fillStyle = '#e8d9c1'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b9532f'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.strokeStyle = '#25324a'; c.lineWidth = 3; c.strokeRect(32, 32, w - 64, h - 64);
    c.fillStyle = 'rgba(185,83,47,.35)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.save(); c.translate(64 + i * 43, 64 + j * 43); c.rotate(Math.PI / 4); c.fillRect(-8, -8, 16, 16); c.restore(); }
  }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = 0.004; g.add(rug);

  // Furniture with a place (or none) for each room type: [x, z, rotation, scale].
  const items = [
    { o: bed(M, 0.92), at: { deluxe: [-0.25, -0.38, 0, 1], premier: [-0.25, -0.38, 0, 1], suite: [-0.62, -0.38, 0, 0.82] } },
    { o: bed(M, 0.92), at: { suite: [0.3, -0.38, 0, 0.82] } },
    { o: nightstand(M), at: { deluxe: [-0.88, -0.78, 0, 1], premier: [-0.88, -0.78, 0, 1], suite: [-0.15, -0.78, 0, 0.9] } },
    { o: nightstand(M), at: { deluxe: [0.38, -0.78, 0, 1], premier: [0.38, -0.78, 0, 1], suite: [0.82, -0.78, 0, 0.9] } },
    { o: desk(M), at: { deluxe: [-0.88, 0.3, Math.PI / 2, 1], premier: [-0.88, 0.42, Math.PI / 2, 1] } },
    { o: armchair(M, M.sage), at: { deluxe: [0.78, 0.45, -2.5, 1], suite: [0.85, 0.55, -2.4, 1] } },
    { o: sofa(M), at: { premier: [0.45, 0.62, Math.PI, 1], suite: [-0.82, 0.42, Math.PI / 2, 1] } },
    { o: coffeeTable(M), at: { premier: [0.45, 0.25, 0, 1], suite: [-0.42, 0.42, 0, 1] } },
    { o: plantPot(M), at: { deluxe: [0.95, -0.25, 0, 1], premier: [0.98, -0.62, 0, 1.1], suite: [0.2, 0.75, 0, 1] } },
    { o: luggage(M), at: { deluxe: [0.85, -0.1, -Math.PI / 2, 1], suite: [0.95, 0.05, -Math.PI / 2, 1] } },
    { o: armchair(M, M.terraLt), at: { premier: [0.85, -0.08, -Math.PI / 2, 0.95] } },
  ];
  const tv = tvWall(M); tv.position.set(-RW / 2 + 0.01, 0, -0.1); g.add(tv);
  const rugAt = { deluxe: [-0.25, 0.05, 1.3, 1.05], premier: [-0.15, 0.15, 1.6, 1.2], suite: [-0.15, 0.05, 1.7, 1.2] };
  const winAt = { deluxe: [0.62, 0.6, 0.5, 0.3], premier: [0.6, 0.95, 0.84, 0.06], suite: [0.6, 0.95, 0.84, 0.06] };
  items.forEach((it) => {
    const first = it.at.deluxe || it.at.premier || it.at.suite;
    it.cur = { x: first[0], z: first[1], r: first[2], s: first[3], w: 0 };
    g.add(it.o);
  });
  // Balcony rail beyond the doors.
  const balc = new Group(); balc.position.set(0.6, 0, -RD / 2 - 0.2); g.add(balc);
  balc.add(box(1.0, 0.03, 0.4, M.stone, 0, 0.015, 0));
  for (let i = 0; i <= 10; i++) balc.add(box(0.01, 0.3, 0.01, M.dark, -0.5 + i * 0.1, 0.18, -0.19));
  balc.add(box(1.0, 0.015, 0.02, M.dark, 0, 0.33, -0.19));
  const cur = { win: winAt.deluxe.slice(), rug: rugAt.deluxe.slice(), balc: 0 };
  let started = false;

  const place = (type, k, reduced) => {
    let busy = false;
    for (const it of items) {
      const at = it.at[type];
      const tw = at ? 1 : 0;
      if (at) {
        if (it.cur.w < 0.02 || reduced) { it.cur.x = at[0]; it.cur.z = at[1]; it.cur.r = at[2]; it.cur.s = at[3]; }
        else {
          it.cur.x += (at[0] - it.cur.x) * k; it.cur.z += (at[1] - it.cur.z) * k;
          it.cur.r += (at[2] - it.cur.r) * k; it.cur.s += (at[3] - it.cur.s) * k;
        }
      }
      it.cur.w = reduced ? tw : it.cur.w + MathUtils.clamp(tw - it.cur.w, -k * 1.4, k * 0.9);
      const w = it.cur.w;
      it.o.visible = w > 0.01;
      const sc = it.cur.s * (tw ? backOut(Math.min(1, w)) : w);
      it.o.scale.setScalar(Math.max(0.001, sc));
      it.o.position.set(it.cur.x, (1 - w) * 0.35, it.cur.z);
      it.o.rotation.y = it.cur.r;
      if (Math.abs(tw - w) > 0.003 || (at && (Math.abs(at[0] - it.cur.x) > 0.002 || Math.abs(at[1] - it.cur.z) > 0.002))) busy = true;
    }
    const ta = winAt[type], ra = rugAt[type];
    for (let i = 0; i < 4; i++) {
      cur.win[i] += (ta[i] - cur.win[i]) * (reduced ? 1 : k); cur.rug[i] += (ra[i] - cur.rug[i]) * (reduced ? 1 : k);
      if (Math.abs(ta[i] - cur.win[i]) > 0.002) busy = true;
    }
    win.position.x = cur.win[0];
    setWin(cur.win[1], cur.win[2], cur.win[3]);
    rug.position.set(cur.rug[0], 0.004, cur.rug[1]); rug.scale.set(cur.rug[2], cur.rug[3], 1);
    const tb = type === 'deluxe' ? 0 : 1;
    cur.balc += (tb - cur.balc) * (reduced ? 1 : k);
    balc.visible = cur.balc > 0.02; balc.scale.set(1, Math.max(0.001, cur.balc), Math.max(0.001, cur.balc));
    return busy;
  };
  return {
    group: g, fov: 26, margin: 1.07, elev: 0.75, look: 0.25, back: 0.3, spin: 0, sway: 0.1, rot: -0.62, clamp: 0.55, envI: 0.85,
    size: { w: 2.4, h: 1.1 },
    update(t, dt, v, reduced) {
      const type = ROOMS.includes(el.dataset.room) ? el.dataset.room : 'deluxe';
      if (!started) { started = true; place(type, 1, true); return false; }
      return place(type, Math.min(1, dt * 4.5), reduced);
    },
  };
}

/* ---------- dining: a table with a cloche that lifts ---------- */

function dinnerView(M) {
  const g = new Group();
  const cloth = std('#f7f2e8', 0.95, 0, { side: DoubleSide });
  // Table with a draped cloth.
  g.add(cyl(0.03, 0.06, 0.5, M.teak, 0, 0.25, 0, 12));
  g.add(cyl(0.2, 0.22, 0.03, M.teak, 0, 0.015, 0, 24));
  const top = new CylinderGeometry(0.62, 0.66, 0.18, 64, 3, true);
  const p = top.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0.05) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + Math.sin(a * 12) * 0.03 * (0.09 - y) / 0.18; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  }
  top.computeVertexNormals();
  const drape = new Mesh(top, cloth); drape.position.y = 0.45; g.add(drape);
  g.add(cyl(0.62, 0.62, 0.012, cloth, 0, 0.546, 0, 64));
  const Y = 0.552;
  // Runner.
  g.add(box(0.3, 0.003, 1.3, M.terra, 0, Y, 0));

  // A steel thali with katoris on each side.
  const thali = (x, rot) => {
    const t = new Group(); t.position.set(x, Y, 0); t.rotation.y = rot;
    t.add(new Mesh(lathe([[0, 0], [0.17, 0], [0.19, 0.022], [0.195, 0.026], [0.185, 0.028], [0.165, 0.006], [0, 0.006]], 40), M.steel));
    const dishes = ['#e3a43a', '#7a8f3a', '#f1e7d0', '#b4462c'];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * 0.95 + i * 0.42;
      const k = new Mesh(lathe([[0, 0], [0.035, 0], [0.042, 0.035], [0.038, 0.035], [0.032, 0.006], [0, 0.006]], 24), M.steel);
      k.position.set(Math.cos(a) * 0.11, 0.006, Math.sin(a) * 0.11); t.add(k);
      const f = cyl(0.036, 0.036, 0.004, std(dishes[i], 0.6), Math.cos(a) * 0.11, 0.032, Math.sin(a) * 0.11, 20); t.add(f);
    }
    const rice = new Mesh(new SphereGeometry(0.05, 16, 10, 0, 6.29, 0, Math.PI / 2), M.white); rice.scale.y = 0.6; rice.position.set(0.04, 0.006, 0.05); t.add(rice);
    for (let i = 0; i < 2; i++) { const roti = cyl(0.05, 0.05, 0.004, std('#e2b878', 0.8), 0.06, 0.01 + i * 0.005, -0.06, 24); roti.rotation.z = 0.08 * i; t.add(roti); }
    // glass and spoon
    const gl = new Mesh(lathe([[0, 0], [0.03, 0], [0.034, 0.1], [0.032, 0.1], [0.027, 0.005], [0, 0.005]], 24), M.glass);
    gl.position.set(0.12, 0, -0.2); t.add(gl);
    const wtr = cyl(0.028, 0.029, 0.06, std('#cfe8f0', 0.05, 0, { transparent: true, opacity: 0.6 }), 0.12, 0.035, -0.2, 20); t.add(wtr);
    const sp = box(0.012, 0.004, 0.16, M.steel, 0.23, 0.003, 0.02); t.add(sp);
    const nap = box(0.1, 0.012, 0.16, M.sage, -0.26, 0.006, 0.02); t.add(nap);
    g.add(t);
  };
  thali(-0.36, 0); thali(0.36, Math.PI);

  // Centre: a biryani handi under a silver cloche.
  const handi = new Group(); handi.position.set(0, Y, 0.02); g.add(handi);
  handi.add(new Mesh(lathe([[0, 0], [0.11, 0], [0.13, 0.015], [0.135, 0.02], [0.12, 0.022], [0, 0.012]], 40), M.brass));
  const biryani = new Mesh(new SphereGeometry(0.09, 24, 12, 0, 6.29, 0, Math.PI / 2), std('#e7a53e', 0.85)); biryani.scale.y = 0.55; biryani.position.y = 0.014; handi.add(biryani);
  const r = rng(31);
  const garnish = new InstancedMesh(new SphereGeometry(0.006, 6, 4), std('#3f7d34', 0.7), 22);
  for (let i = 0; i < 22; i++) {
    const a = r() * 6.28, d = r() * 0.075, yy = 0.014 + Math.sqrt(Math.max(0, 0.0081 - d * d)) * 0.55;
    tmp.position.set(Math.cos(a) * d, yy, Math.sin(a) * d); tmp.scale.set(1, 0.5, 1.6); tmp.rotation.set(0, a, 0); tmp.updateMatrix(); garnish.setMatrixAt(i, tmp.matrix);
  }
  handi.add(garnish);
  for (let i = 0; i < 3; i++) { const e = new Mesh(new SphereGeometry(0.018, 12, 8), M.white); e.scale.set(1, 0.8, 1.3); e.position.set(Math.cos(i * 2.1) * 0.04, 0.05, Math.sin(i * 2.1) * 0.04); handi.add(e); }
  const cloche = new Group(); handi.add(cloche);
  const dome = new Mesh(lathe([[0.125, 0], [0.124, 0.03], [0.115, 0.07], [0.095, 0.11], [0.06, 0.14], [0.02, 0.152], [0, 0.154]], 40), M.chrome);
  dome.material = M.chrome.clone(); dome.material.side = DoubleSide; cloche.add(dome);
  const knob = new Mesh(new SphereGeometry(0.016, 14, 10), M.brass); knob.position.y = 0.165; cloche.add(knob);
  // Steam puffs.
  const steamTex = tex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const steam = [0, 1, 2, 3, 4].map((i) => { const s = new Sprite(new SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); s.userData.ph = i / 5; handi.add(s); return s; });

  // Candle in a brass holder, flowers in a small vase.
  const candle = new Group(); candle.position.set(0.02, Y, -0.32); g.add(candle);
  candle.add(new Mesh(lathe([[0, 0], [0.05, 0], [0.05, 0.01], [0.02, 0.02], [0.015, 0.05], [0.03, 0.06], [0.03, 0.066], [0, 0.066]], 24), M.brass));
  candle.add(cyl(0.017, 0.017, 0.12, M.cream, 0, 0.126, 0, 14));
  const flameTex = tex(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h * 0.65, 2, w / 2, h * 0.6, w / 2); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.4, 'rgba(255,190,80,.85)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(w / 2, h * 0.6, w / 2, h * 0.42, 0, 0, 6.29); c.fill(); });
  const flame = new Sprite(new SpriteMaterial({ map: flameTex, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  flame.position.y = 0.205; flame.scale.set(0.035, 0.07, 1); candle.add(flame);
  const vase = new Group(); vase.position.set(-0.05, Y, 0.38); g.add(vase);
  vase.add(new Mesh(lathe([[0, 0], [0.03, 0], [0.04, 0.04], [0.02, 0.09], [0.024, 0.1], [0, 0.1]], 20), M.terra));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    const st = cyl(0.002, 0.002, 0.1, M.leaf, Math.cos(a) * 0.012, 0.14, Math.sin(a) * 0.012, 4); vase.add(st);
    const f = new Mesh(new SphereGeometry(0.022, 10, 8), i % 2 ? M.blush : M.white); f.position.set(Math.cos(a) * 0.03, 0.19 + (i % 3) * 0.01, Math.sin(a) * 0.03); vase.add(f);
  }
  // Two cane chairs.
  for (const [x, ry] of [[-0.78, Math.PI / 2], [0.78, -Math.PI / 2]]) {
    const c = new Group(); c.position.set(x, 0, 0); c.rotation.y = ry;
    c.add(box(0.3, 0.04, 0.3, M.woodLt, 0, 0.3, 0));
    c.add(box(0.3, 0.3, 0.03, M.woodLt, 0, 0.47, -0.14));
    c.add(box(0.26, 0.03, 0.26, M.maroon, 0, 0.335, 0.01));
    for (const [px, pz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) c.add(cyl(0.012, 0.01, 0.3, M.wood, px, 0.15, pz, 6));
    g.add(c);
  }
  return {
    group: g, fov: 26, margin: 0.86, elev: 0.6, look: 0.75, back: 0.2, spin: 0.12, shadow: true, envI: 0.95,
    update(t, dt, v, reduced) {
      const cyc = (t % 7) / 7;
      const open = reduced ? 1 : smooth(0.12, 0.3, cyc) * (1 - smooth(0.8, 0.95, cyc));
      cloche.position.set(-open * 0.06, open * 0.26, 0); cloche.rotation.z = open * 0.45;
      steam.forEach((s) => {
        const k = (t * 0.35 + s.userData.ph) % 1;
        s.position.set(Math.sin(k * 6 + s.userData.ph * 9) * 0.03, 0.06 + k * 0.22, 0);
        s.scale.setScalar(0.04 + k * 0.08);
        s.material.opacity = reduced ? 0.25 : open * Math.sin(k * Math.PI) * 0.55;
      });
      const fl = reduced ? 1 : 1 + Math.sin(t * 17) * 0.06 + Math.sin(t * 7.3) * 0.08;
      flame.scale.set(0.035 * (2 - fl), 0.07 * fl, 1);
    },
  };
}

/* ---------- events: a banquet hall that changes its seating ---------- */

function parquetTex() {
  const t = tex(256, 256, (g, w, h) => {
    const r = rng(41);
    const s = 32;
    for (let i = 0; i < w / s; i++) for (let j = 0; j < h / s; j++) {
      const l = 52 + r() * 10;
      g.fillStyle = `hsl(30, 40%, ${l}%)`;
      if ((i + j) % 2) for (let k = 0; k < 4; k++) g.fillRect(i * s, j * s + k * 8, s - 1, 7);
      else for (let k = 0; k < 4; k++) g.fillRect(i * s + k * 8, j * s, 7, s - 1);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(5, 4);
  return t;
}
function backdropTex() {
  return tex(1024, 384, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#5e1c2a'); gr.addColorStop(1, '#8e2635');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232,196,124,.9)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(w * 0.2, h); g.lineTo(w * 0.2, h * 0.45); g.quadraticCurveTo(w * 0.5, -h * 0.05, w * 0.8, h * 0.45); g.lineTo(w * 0.8, h); g.stroke();
    g.fillStyle = '#ffe4ad'; g.textBaseline = 'middle';
    g.font = `400 70px ${DISPLAY}`; spaced(g, BRAND, w / 2, h * 0.5, 16);
    g.font = `600 26px ${SANS}`; spaced(g, 'BANQUETS & EVENTS', w / 2, h * 0.68, 10);
    const r = rng(9);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,${200 + r() * 40},${150 + r() * 60},.85)`; g.beginPath(); g.arc(r() * w, r() * h * 0.3 + 10, 2 + r() * 3, 0, 6.29); g.fill(); }
  });
}
function chairGeo() {
  const cushion = mergeGeometries([
    new BoxGeometry(0.085, 0.018, 0.085).translate(0, 0.095, 0),
    new BoxGeometry(0.08, 0.075, 0.012).translate(0, 0.15, -0.036),
  ]);
  const legs = [[-0.035, -0.035], [0.035, -0.035], [-0.035, 0.035], [0.035, 0.035]].map(([x, z]) => new BoxGeometry(0.008, 0.09, 0.008).translate(x, 0.045, z));
  const frame = mergeGeometries([...legs, new BoxGeometry(0.09, 0.012, 0.012).translate(0, 0.195, -0.04), new BoxGeometry(0.008, 0.1, 0.008).translate(-0.04, 0.145, -0.04), new BoxGeometry(0.008, 0.1, 0.008).translate(0.04, 0.145, -0.04)]);
  return mergeGeometries([cushion, frame], true);
}
const LAYOUTS = ['theatre', 'classroom', 'banquet', 'cocktail'];
function hallView(M, el) {
  const g = new Group();
  const HW = 3.0, HD = 2.4;
  g.add(box(HW, 0.05, HD, new MeshStandardMaterial({ map: parquetTex(), roughness: 0.45 }), 0, -0.025, 0));
  g.add(box(HW + 0.06, 0.06, HD + 0.06, M.stoneDk, 0, -0.06, 0));
  // Walls (back and left), with a stage and a backdrop.
  const wallM = std('#efe2cf', 0.9);
  g.add(box(HW, 0.7, 0.04, wallM, 0, 0.35, -HD / 2 - 0.02));
  g.add(box(0.04, 0.7, HD, wallM, -HW / 2 - 0.02, 0.35, 0));
  for (let i = 0; i < 5; i++) g.add(box(0.06, 0.7, 0.06, M.cream, -HW / 2 + 0.02, 0.35, -HD / 2 + 0.3 + i * 0.5));
  g.add(box(1.5, 0.08, 0.42, M.teak, 0, 0.04, -HD / 2 + 0.21));
  g.add(box(1.5, 0.012, 0.42, M.maroon, 0, 0.086, -HD / 2 + 0.21));
  const back = new Mesh(new PlaneGeometry(1.4, 0.52), new MeshBasicMaterial({ map: backdropTex(), toneMapped: false }));
  back.position.set(0, 0.36, -HD / 2 + 0.005); back.material.color.setScalar(0.9); g.add(back);
  g.add(box(0.5, 0.012, 0.25, M.white, 0, 0.098, -HD / 2 + 0.24));
  // Flower stands either side of the stage.
  for (const x of [-0.85, 0.85]) {
    g.add(cyl(0.012, 0.03, 0.26, M.brass, x, 0.13, -HD / 2 + 0.2, 10));
    for (let i = 0; i < 7; i++) { const f = new Mesh(new SphereGeometry(0.03, 10, 8), i % 2 ? M.blush : M.white); f.position.set(x + Math.cos(i) * 0.04, 0.29 + (i % 3) * 0.02, -HD / 2 + 0.2 + Math.sin(i) * 0.04); g.add(f); }
  }
  // Instanced chairs and three kinds of table.
  const N = 96;
  const chairs = new InstancedMesh(chairGeo(), [std('#8e2635', 0.8), M.brass], N);
  const roundGeo = mergeGeometries([new CylinderGeometry(0.15, 0.16, 0.012, 28).translate(0, 0.13, 0), new CylinderGeometry(0.155, 0.17, 0.11, 28, 1, true).translate(0, 0.075, 0)]);
  const rounds = new InstancedMesh(roundGeo, std('#f7f2e8', 0.95, 0, { side: DoubleSide }), 9);
  const longs = new InstancedMesh(new BoxGeometry(0.62, 0.11, 0.12).translate(0, 0.055, 0), std('#f3ece0', 0.9), 12);
  const tallGeo = mergeGeometries([new CylinderGeometry(0.06, 0.06, 0.01, 20).translate(0, 0.2, 0), new CylinderGeometry(0.008, 0.008, 0.2, 8).translate(0, 0.1, 0), new CylinderGeometry(0.04, 0.04, 0.008, 16).translate(0, 0.004, 0)]);
  const talls = new InstancedMesh(tallGeo, std('#f3ece0', 0.6), 12);
  const centres = new InstancedMesh(new SphereGeometry(0.03, 10, 8), M.blush, 9);
  g.add(chairs, rounds, longs, talls, centres);

  const H2 = HD / 2;
  const targets = {};
  // theatre: 8 rows of 12, facing the stage
  targets.theatre = [];
  for (let row = 0; row < 8; row++) for (let j = 0; j < 12; j++) {
    const side = j < 6 ? -1 : 1, k = j % 6;
    targets.theatre.push([side * (0.17 + k * 0.17), -H2 + 0.68 + row * 0.2, Math.PI, 1]);
  }
  // classroom: 6 rows of two long tables, 4 chairs behind each
  targets.classroom = [];
  for (let row = 0; row < 6; row++) for (const side of [-1, 1]) for (let k = 0; k < 4; k++) targets.classroom.push([side * 0.55 + (k - 1.5) * 0.15, -H2 + 0.76 + row * 0.28, Math.PI, 1]);
  // banquet: 9 round tables with 8 chairs each
  const rt = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) rt.push([(j - 1) * 0.92, -H2 + 0.85 + i * 0.6]);
  targets.banquet = [];
  rt.forEach(([x, z]) => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; targets.banquet.push([x + Math.cos(a) * 0.26, z + Math.sin(a) * 0.26, -a - Math.PI / 2, 1]); } });
  // cocktail: tall tables, a few chairs along the sides
  targets.cocktail = [];
  for (let k = 0; k < 9; k++) targets.cocktail.push([-HW / 2 + 0.12, -H2 + 0.7 + k * 0.17, -Math.PI / 2 + Math.PI, 1]);
  for (let k = 0; k < 9; k++) targets.cocktail.push([HW / 2 - 0.12, -H2 + 0.7 + k * 0.17, Math.PI / 2 + Math.PI, 1]);
  const tallAt = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) tallAt.push([(j - 1.5) * 0.6, -H2 + 0.8 + i * 0.55]);
  const longAt = [];
  for (let row = 0; row < 6; row++) for (const side of [-1, 1]) longAt.push([side * 0.55, -H2 + 0.67 + row * 0.28]);
  for (const L of LAYOUTS) {
    const arr = targets[L];
    // Spare chairs fold away near the left wall.
    while (arr.length < N) { const i = arr.length; arr.push([-HW / 2 + 0.15 + (i % 3) * 0.02, H2 - 0.15 - (i % 8) * 0.02, 0, 0]); }
  }
  const cur = targets.banquet.map((a) => a.slice());
  let from = cur.map((a) => a.slice()), layout = null, t0 = 0;
  const tw = { round: 1, long: 0, tall: 0 };

  const setTables = () => {
    rt.forEach(([x, z], i) => {
      tmp.rotation.set(0, 0, 0);
      tmp.position.set(x, 0, z); tmp.scale.setScalar(Math.max(0.001, tw.round)); tmp.updateMatrix(); rounds.setMatrixAt(i, tmp.matrix);
      tmp.position.set(x, 0.155, z); tmp.scale.set(tw.round, tw.round * 0.8, tw.round); tmp.updateMatrix(); centres.setMatrixAt(i, tmp.matrix);
    });
    longAt.forEach(([x, z], i) => { tmp.rotation.set(0, 0, 0); tmp.position.set(x, 0, z); tmp.scale.set(1, Math.max(0.001, tw.long), Math.max(0.001, tw.long)); tmp.updateMatrix(); longs.setMatrixAt(i, tmp.matrix); });
    tallAt.forEach(([x, z], i) => { tmp.rotation.set(0, 0, 0); tmp.position.set(x, 0, z); tmp.scale.set(tw.tall, Math.max(0.001, tw.tall), tw.tall); tmp.updateMatrix(); talls.setMatrixAt(i, tmp.matrix); });
    rounds.instanceMatrix.needsUpdate = centres.instanceMatrix.needsUpdate = longs.instanceMatrix.needsUpdate = talls.instanceMatrix.needsUpdate = true;
  };
  const setChairs = (hop) => {
    for (let i = 0; i < N; i++) {
      const [x, z, ry, s] = cur[i];
      tmp.position.set(x, hop ? hop[i] : 0, z); tmp.rotation.set(0, ry, 0); tmp.scale.setScalar(Math.max(0.001, s)); tmp.updateMatrix();
      chairs.setMatrixAt(i, tmp.matrix);
    }
    chairs.instanceMatrix.needsUpdate = true;
  };
  setTables(); setChairs();
  const hop = new Float32Array(N);
  const angLerp = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  return {
    group: g, fov: 26, margin: 0.98, elev: 0.85, look: 0.2, back: 0.2, spin: 0, sway: 0.08, rot: -0.35, clamp: 0.6, envI: 0.85,
    update(t, dt, v, reduced) {
      const L = LAYOUTS.includes(el.dataset.layout) ? el.dataset.layout : 'banquet';
      const now = performance.now() / 1000;
      if (L !== layout) {
        from = cur.map((a) => a.slice()); layout = L; t0 = now;
      }
      const T = targets[L];
      const el2 = reduced ? 99 : now - t0;
      let busy = false;
      for (let i = 0; i < N; i++) {
        const d = (i % 12) * 0.04 + Math.floor(i / 12) * 0.05;
        const k = smooth(d, d + 0.7, el2);
        const f = from[i], to = T[i];
        cur[i][0] = MathUtils.lerp(f[0], to[0], k);
        cur[i][1] = MathUtils.lerp(f[1], to[1], k);
        cur[i][2] = angLerp(f[2], to[2], k);
        cur[i][3] = MathUtils.lerp(f[3], to[3], k);
        hop[i] = Math.sin(k * Math.PI) * 0.12 * (f[3] && to[3] ? 1 : 0.3);
        if (k < 1) busy = true;
      }
      setChairs(hop);
      const want = { round: L === 'banquet' ? 1 : 0, long: L === 'classroom' ? 1 : 0, tall: L === 'cocktail' ? 1 : 0 };
      for (const kk of ['round', 'long', 'tall']) {
        const sp = reduced ? 1 : dt * 2.2;
        const prev = tw[kk];
        tw[kk] += MathUtils.clamp(want[kk] - tw[kk], -sp, sp);
        if (prev !== tw[kk]) busy = true;
      }
      setTables();
      return busy;
    },
  };
}

/* ---------- amenities ---------- */

function spaView(M) {
  const g = new Group();
  const tray = new Mesh(lathe([[0, 0], [0.36, 0], [0.38, 0.03], [0.36, 0.035], [0, 0.025]], 40), M.teak);
  tray.scale.set(1, 1, 0.62); g.add(tray);
  const basalt = std('#2c2e30', 0.35);
  [[0.12, 0.05, 0.09], [0.1, 0.12, 0.075], [0.08, 0.185, 0.06], [0.06, 0.24, 0.045]].forEach(([r, y, h], i) => {
    const s = new Mesh(new SphereGeometry(r, 24, 14), basalt); s.scale.set(1, h / r * 0.55, 0.9); s.position.set(-0.12 + i * 0.006, y, -0.02); s.rotation.y = i; g.add(s);
  });
  // frangipani on top
  const fr = new Group(); fr.position.set(-0.11, 0.27, -0.02);
  for (let i = 0; i < 5; i++) { const p = new Mesh(new SphereGeometry(0.03, 12, 8), M.white); p.scale.set(1, 0.25, 0.55); p.position.set(Math.cos(i * 1.257) * 0.026, 0, Math.sin(i * 1.257) * 0.026); p.rotation.y = -i * 1.257; fr.add(p); }
  fr.add(new Mesh(new SphereGeometry(0.012, 10, 8), std('#f2c14e', 0.6)));
  g.add(fr);
  // rolled towels
  for (let i = 0; i < 2; i++) { const tw = cyl(0.04, 0.04, 0.16, M.white, 0.14, 0.07 + i * 0.075, 0.02 - i * 0.01, 24); tw.rotation.x = Math.PI / 2; tw.rotation.z = 0.15; g.add(tw); }
  // candle
  g.add(cyl(0.035, 0.035, 0.07, M.cream, 0.2, 0.06, -0.12, 20));
  const flameTex = tex(64, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h * 0.65, 2, w / 2, h * 0.6, w / 2); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.4, 'rgba(255,190,80,.85)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = gr; c.beginPath(); c.ellipse(w / 2, h * 0.6, w / 2, h * 0.42, 0, 0, 6.29); c.fill(); });
  const flame = new Sprite(new SpriteMaterial({ map: flameTex, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  flame.position.set(0.2, 0.12, -0.12); flame.scale.set(0.03, 0.06, 1); g.add(flame);
  // a sprig of leaves
  for (let i = 0; i < 4; i++) { const l = new Mesh(new SphereGeometry(0.03, 8, 6), M.leaf); l.scale.set(0.4, 0.08, 1); l.position.set(0.02 + i * 0.03, 0.03, 0.12); l.rotation.y = 0.5 + i * 0.3; g.add(l); }
  return { group: g, fov: 26, margin: 1.15, elev: 0.35, spin: 0.3, shadow: true, update(t, dt, v, r) { const f = r ? 1 : 1 + Math.sin(t * 15) * 0.07; flame.scale.set(0.03 * (2 - f), 0.06 * f, 1); } };
}
function poolView(M) {
  const g = new Group();
  g.add(box(0.9, 0.04, 0.6, M.deck, 0, 0.02, 0));
  const water = new MeshPhysicalMaterial({ color: '#4fc3d4', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.92 });
  g.add(box(0.9, 0.03, 0.22, water, 0, 0.02, 0.38));
  g.add(box(0.9, 0.012, 0.03, M.white, 0, 0.042, 0.27));
  const l = lounger(M, M.blush); l.scale.setScalar(1.6); l.position.set(-0.12, 0.04, -0.02); l.rotation.y = Math.PI; g.add(l);
  const u = umbrella(M, M.terraLt, 2.0); u.position.set(0.22, 0.04, -0.12); g.add(u);
  const towel = box(0.14, 0.008, 0.08, M.navy, -0.12, 0.125, -0.12); towel.rotation.y = 0.3; g.add(towel);
  const drink = new Group(); drink.position.set(0.12, 0.04, 0.05);
  drink.add(cyl(0.04, 0.04, 0.12, M.white, 0, 0.06, 0, 16));
  drink.add(new Mesh(lathe([[0, 0], [0.018, 0], [0.024, 0.07], [0, 0.07]], 16), std('#f08a4b', 0.1, 0, { transparent: true, opacity: 0.85 })).translateY(0.12));
  const straw = cyl(0.002, 0.002, 0.08, M.terra, 0.01, 0.2, 0, 4); straw.rotation.z = 0.3; drink.add(straw);
  g.add(drink);
  const ring = new Mesh(new TorusGeometry(0.055, 0.02, 10, 24), M.terraLt); ring.rotation.x = -Math.PI / 2; ring.position.set(-0.2, 0.045, 0.38); g.add(ring);
  return { group: g, fov: 26, margin: 1.1, elev: 0.45, spin: 0.25, shadow: true, update(t, dt, v, r) { ring.position.y = 0.045 + (r ? 0 : Math.sin(t * 1.6) * 0.006); ring.rotation.z = r ? 0 : t * 0.3; } };
}
function carView(M) {
  const g = new Group();
  const s = new Shape();
  s.moveTo(-0.42, 0.06); s.lineTo(0.43, 0.06); s.quadraticCurveTo(0.47, 0.07, 0.46, 0.13); s.lineTo(0.42, 0.16);
  s.lineTo(0.2, 0.18); s.quadraticCurveTo(0.12, 0.27, 0.02, 0.27); s.lineTo(-0.2, 0.27); s.quadraticCurveTo(-0.28, 0.26, -0.33, 0.18);
  s.lineTo(-0.42, 0.17); s.quadraticCurveTo(-0.45, 0.12, -0.42, 0.06);
  const body = new ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 });
  body.translate(0, 0, -0.15);
  const paint = new MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.25, metalness: 0.3, clearcoat: 1 });
  g.add(new Mesh(body, paint));
  const ws = new Shape();
  ws.moveTo(0.17, 0.185); ws.quadraticCurveTo(0.11, 0.255, 0.02, 0.255); ws.lineTo(-0.19, 0.255); ws.quadraticCurveTo(-0.26, 0.245, -0.3, 0.185); ws.lineTo(0.17, 0.185);
  const winGeo = new ExtrudeGeometry(ws, { depth: 0.344, bevelEnabled: false }); winGeo.translate(0, 0.002, -0.172);
  g.add(new Mesh(winGeo, std('#2a3a4a', 0.1, 0.4)));
  const tyre = std('#1c1d1f', 0.8);
  for (const [x, z] of [[-0.26, 0.17], [0.27, 0.17], [-0.26, -0.17], [0.27, -0.17]]) {
    const w = cyl(0.065, 0.065, 0.05, tyre, x, 0.065, z, 24); w.rotation.x = Math.PI / 2; g.add(w);
    const h = cyl(0.035, 0.035, 0.052, M.chrome, x, 0.065, z, 16); h.rotation.x = Math.PI / 2; g.add(h);
  }
  g.add(box(0.012, 0.03, 0.08, std('#fff6d8', 0.2, 0, { emissive: '#fff1c0', emissiveIntensity: 0.6 }), 0.47, 0.115, 0.11));
  g.add(box(0.012, 0.03, 0.08, std('#fff6d8', 0.2, 0, { emissive: '#fff1c0', emissiveIntensity: 0.6 }), 0.47, 0.115, -0.11));
  g.add(box(0.06, 0.02, 0.02, M.terra, -0.05, 0.3, 0));
  const plate = new Mesh(new PlaneGeometry(0.11, 0.03), new MeshBasicMaterial({ map: tex(256, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2433'; c.font = `700 34px ${SANS}`; c.textBaseline = 'middle'; spaced(c, 'GUEST', w / 2, h / 2, 6); }) }));
  plate.position.set(0.485, 0.08, 0); plate.rotation.y = Math.PI / 2; g.add(plate);
  return { group: g, fov: 26, margin: 1.1, elev: 0.3, spin: 0.3, shadow: true, rot: 0.6 };
}
function gymView(M) {
  const g = new Group();
  const mat = cyl(0.05, 0.05, 0.5, M.sage, -0.05, 0.05, 0.12, 24); mat.rotation.z = Math.PI / 2; g.add(mat);
  const dumb = (x, z, ry) => {
    const d = new Group(); d.position.set(x, 0.05, z); d.rotation.y = ry;
    const bar = cyl(0.012, 0.012, 0.2, M.chrome, 0, 0, 0, 10); bar.rotation.z = Math.PI / 2; d.add(bar);
    for (const sx of [-1, 1]) { const w = cyl(0.05, 0.05, 0.05, M.dark, sx * 0.08, 0, 0, 6); w.rotation.z = Math.PI / 2; d.add(w); }
    g.add(d);
  };
  dumb(-0.1, -0.1, 0.3); dumb(0.12, -0.14, -0.2);
  const kb = new Group(); kb.position.set(0.22, 0, 0.12);
  const bell = new Mesh(new SphereGeometry(0.07, 20, 14), M.terra); bell.scale.y = 0.95; bell.position.y = 0.065; kb.add(bell);
  const handle = new Mesh(new TorusGeometry(0.04, 0.01, 8, 20, Math.PI), M.dark); handle.position.y = 0.12; kb.add(handle);
  g.add(kb);
  const bottle = new Group(); bottle.position.set(-0.28, 0, -0.12);
  bottle.add(new Mesh(lathe([[0, 0], [0.03, 0], [0.03, 0.14], [0.02, 0.16], [0.02, 0.18], [0, 0.18]], 16), std('#7fc4d0', 0.2)));
  g.add(bottle);
  return { group: g, fov: 26, margin: 1.15, elev: 0.4, spin: 0.3, shadow: true };
}

/* ---------- booking: the reception bell and a key card ---------- */

function cardTex() {
  return tex(512, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#b9532f'); gr.addColorStop(1, '#7e3220');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,228,173,.55)'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * 0.85, h * 0.85, 60 + i * 28, Math.PI, Math.PI * 1.5); g.stroke(); }
    g.fillStyle = '#ffe4ad'; g.textBaseline = 'middle';
    g.font = `400 54px ${DISPLAY}`; spaced(g, BRAND, w * 0.42, h * 0.32, 8);
    g.font = `600 20px ${SANS}`; spaced(g, 'HOTEL & BANQUETS', w * 0.42, h * 0.48, 7);
    g.font = `700 28px ${SANS}`; g.textAlign = 'left'; g.fillText('ROOM  304', 42, h * 0.78);
  });
}
function bookView(M, el) {
  const g = new Group();
  // bell
  const bell = new Group(); bell.position.set(-0.13, 0, 0);
  bell.add(new Mesh(lathe([[0, 0], [0.12, 0], [0.125, 0.01], [0.12, 0.03], [0.09, 0.035], [0, 0.035]], 40), std('#2b2622', 0.4)));
  const dome = new Mesh(lathe([[0.1, 0], [0.098, 0.02], [0.09, 0.05], [0.07, 0.08], [0.04, 0.098], [0, 0.104]], 40), M.brass);
  dome.position.y = 0.035; bell.add(dome);
  const plunger = new Group(); plunger.position.y = 0.14; bell.add(plunger);
  plunger.add(cyl(0.006, 0.006, 0.04, M.brass, 0, -0.01, 0, 8));
  plunger.add(new Mesh(new SphereGeometry(0.018, 14, 10), M.brass).translateY(0.012));
  g.add(bell);
  const rings = [0, 1, 2].map(() => { const r = new Mesh(new TorusGeometry(1, 0.025, 6, 40), new MeshBasicMaterial({ color: '#c79a4a', transparent: true, opacity: 0, depthWrite: false })); r.position.set(-0.13, 0.12, 0); r.scale.setScalar(0.08); g.add(r); return r; });
  // card holder and key card
  const holder = new Group(); holder.position.set(0.16, 0, 0.02); holder.rotation.y = -0.4;
  holder.add(box(0.2, 0.02, 0.09, M.teak, 0, 0.01, 0));
  holder.add(box(0.2, 0.03, 0.012, M.teak, 0, 0.035, 0.03));
  const card = new Group(); holder.add(card);
  const cm = new MeshStandardMaterial({ map: cardTex(), roughness: 0.35 });
  const cardMesh = new Mesh(new BoxGeometry(0.17, 0.106, 0.004), [M.terra, M.terra, M.terra, M.terra, cm, M.terra]);
  cardMesh.position.y = 0.053; card.add(cardMesh);
  card.position.set(0, 0.02, 0.0); card.rotation.x = -0.25;
  g.add(holder);
  // key tag
  const tag = new Group(); tag.position.set(0.02, 0.006, 0.15); tag.rotation.y = 0.5;
  tag.add(cyl(0.035, 0.035, 0.012, M.terra, 0, 0, 0, 6));
  const kr = new Mesh(new TorusGeometry(0.02, 0.004, 8, 20), M.brass); kr.rotation.x = Math.PI / 2; kr.position.set(-0.05, 0.002, 0); tag.add(kr);
  g.add(tag);
  let seen = el.dataset.ring || '0', ringT = -9;
  return {
    group: g, fov: 26, margin: 1.2, elev: 0.4, spin: 0, sway: 0.25, rot: -0.2, clamp: 0.8, shadow: true,
    update(t, dt, v, reduced) {
      const now = performance.now() / 1000;
      if ((el.dataset.ring || '0') !== seen) { seen = el.dataset.ring; ringT = now; }
      const k = now - ringT;
      const press = reduced ? 0 : Math.max(0, 1 - Math.abs(k - 0.08) / 0.08);
      plunger.position.y = 0.14 - press * 0.02;
      dome.scale.setScalar(1 + (k < 0.6 && !reduced ? Math.sin(k * 60) * 0.02 * (1 - k / 0.6) : 0));
      rings.forEach((r, i) => {
        const kk = (k - 0.08 - i * 0.12) / 0.9;
        const on = kk > 0 && kk < 1;
        r.material.opacity = on ? (1 - kk) * 0.8 : 0;
        r.scale.setScalar(0.08 + Math.max(0, kk) * 0.25);
        r.rotation.x = Math.PI / 2;
      });
      const up = reduced ? (k < 4 ? 1 : 0) : smooth(0.2, 0.7, k) * (1 - smooth(3.4, 4.0, k));
      card.position.y = 0.02 + up * 0.12; card.rotation.x = -0.25 + up * 0.25; card.rotation.y = up * Math.sin(Math.min(k, 3) * 2) * 0.3;
      return k < 4.2;
    },
  };
}

/* ---------- registry ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    room: (el) => roomView(M, el),
    dinner: () => dinnerView(M),
    hall: (el) => hallView(M, el),
    spa: () => spaView(M),
    pool: () => poolView(M),
    car: () => carView(M),
    gym: () => gymView(M),
    book: (el) => bookView(M, el),
  };
}
