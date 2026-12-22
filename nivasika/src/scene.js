/*
 * Nivasika Developers (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The apartment tower that rises floor by
 * floor, the tower crane, the three project models, the gated layout plan,
 * the furnished flat plans and the house key are all built in code; the
 * facades, signs and room labels are drawn on 2D canvases. There are no
 * image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-stage (hero), data-zone
 * (layout plan), data-unit (flat plans) or data-done (site visit key).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning and the loops; the scene then
 * redraws only on scroll, resize, drag or a button press.
 * Low-power devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry,
  Shape, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Box3, Color, MathUtils, Quaternion,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const DISPLAY = '"Syne", "Arial Black", sans-serif';
const SANS = '"Archivo", system-ui, sans-serif';
const UP = new Vector3(0, 1, 0);
const CircleGeo = (r) => new CircleGeometry(r, 64);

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
    ? Promise.all([document.fonts.load(`800 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// An open sky over a light ground, for glass, steel and painted walls.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x9fb4c2, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(14, 6, [0, 9, 0], [0, 0, 0], 0xf4f8ff, 2.4);          // sky dome
  panel(3, 3, [-7, 5, 5], [0, 0, 0], 0xfff1d6, 6.0);           // sun
  panel(8, 2, [0, 1.5, -10], [0, 0, 0], 0xdfe9f2, 1.6);        // far horizon
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xffd9a8, 1.8);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xcfe4ff, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x6f6a5c }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1; s.add(floor);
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

  const env = studioEnv(renderer);
  const M = materials();
  const views = [];
  const build = BUILD(M);
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = build[el.dataset.view];
    if (b) views.push(makeView(el, b(el), env));
  });
  if (!views.length) return;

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
  document.addEventListener('viewchange', request);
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
  const hemi = new HemisphereLight(0xeef3f8, 0x6b5a44, 0.75);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, 1.55);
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
    grd.addColorStop(0, 'rgba(30,26,20,0.38)');
    grd.addColorStop(0.45, 'rgba(30,26,20,0.13)');
    grd.addColorStop(1, 'rgba(30,26,20,0)');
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

const std = (color, rough = 0.6, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const metal = (color, rough = 0.15) => new MeshPhysicalMaterial({ color, metalness: 1, roughness: rough });
const glow = (color, k = 1.6) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), toneMapped: false });

function materials() {
  return {
    concrete: std('#cdc8bd', 0.92),
    concreteDk: std('#a29c90', 0.95),
    plaster: std('#f1ebdf', 0.85),
    plasterDk: std('#ddd3c2', 0.85),
    soil: std('#8c6c4b', 1),
    soilDk: std('#5f4631', 1),
    grass: std('#86a85d', 0.95),
    grassDk: std('#5f8642', 0.95),
    road: std('#4b5056', 0.9),
    paving: std('#d8cfbf', 0.85),
    line: std('#f2efe6', 0.6),
    glass: new MeshPhysicalMaterial({ color: '#8fb6c8', roughness: 0.06, metalness: 0.2, clearcoat: 1 }),
    glassRail: new MeshPhysicalMaterial({ color: '#d4ecf3', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }),
    amber: std('#e8902c', 0.5, 0.05),
    amberGlow: glow('#ffb04a', 1.5),
    slate: std('#24343b', 0.55, 0.2),
    teal: std('#2e6475', 0.55),
    steel: metal('#c4c9ce', 0.3),
    rebar: metal('#7a6a5c', 0.5),
    yellow: std('#f2b705', 0.45, 0.1),
    brass: metal('#c9a04a', 0.22),
    wood: std('#b07a48', 0.6),
    woodLt: std('#d6b083', 0.65),
    woodFloor: std('#c99a69', 0.62),
    marble: new MeshPhysicalMaterial({ color: '#efebe4', roughness: 0.22, clearcoat: 0.6 }),
    tile: std('#d9d2c4', 0.5),
    bathTile: std('#cfe1e4', 0.4),
    granite: new MeshPhysicalMaterial({ color: '#2c2a2a', roughness: 0.2, clearcoat: 0.8 }),
    fabric: std('#5f8592', 0.95),
    fabric2: std('#c8714b', 0.95),
    linen: std('#f4f1ea', 0.95),
    rug: std('#d9a35f', 1),
    white: std('#f7f5f0', 0.5),
    black: std('#1d1f21', 0.6),
    leaf: std('#4f8a3c', 0.8),
    leafLt: std('#77a64a', 0.8),
    leafDk: std('#3a6a2e', 0.8),
    trunk: std('#6b4a2e', 0.9),
    flower: std('#e2577a', 0.7),
    water: new MeshPhysicalMaterial({ color: '#45b2cc', roughness: 0.05, transmission: 0, clearcoat: 1, metalness: 0.1 }),
    carRed: new MeshPhysicalMaterial({ color: '#b8352b', roughness: 0.3, clearcoat: 1 }),
    carWhite: new MeshPhysicalMaterial({ color: '#eceae6', roughness: 0.3, clearcoat: 1 }),
    carBlue: new MeshPhysicalMaterial({ color: '#2e5f73', roughness: 0.3, clearcoat: 1 }),
    tyre: std('#18191b', 0.85),
    solar: new MeshPhysicalMaterial({ color: '#1d3557', roughness: 0.15, metalness: 0.4, clearcoat: 1 }),
    lampGlow: glow('#ffd48a', 1.3),
  };
}

/* ---------- small builders ---------- */

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
// A box that sits on y (its bottom at y).
function block(w, h, d, mat, x = 0, y = 0, z = 0) { return box(w, h, d, mat, x, y + h / 2, z); }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new Mesh(new CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
function ball(r, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new Mesh(new SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), mat);
  m.position.set(x, y, z);
  return m;
}
const ease = (x) => x * x * (3 - 2 * x);
const approach = (cur, target, step) => (Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step);

function tree(M, x, z, s = 1, kind = 0) {
  const g = new Group();
  g.add(cyl(0.025 * s, 0.035 * s, 0.32 * s, M.trunk, 0, 0.16 * s, 0, 8));
  if (kind === 1) {
    // a tall, narrow ashoka tree
    const c = new Mesh(new ConeGeometry(0.11 * s, 0.6 * s, 10), M.leafDk);
    c.position.y = 0.52 * s; g.add(c);
  } else {
    const a = ball(0.17 * s, kind === 2 ? M.leafLt : M.leaf, 0, 0.42 * s, 0, 12);
    const b = ball(0.12 * s, M.leafLt, 0.08 * s, 0.52 * s, 0.05 * s, 10);
    g.add(a, b);
  }
  g.position.set(x, 0, z);
  return g;
}
function car(M, mat, x, z, ry = 0, s = 1) {
  const g = new Group();
  g.add(block(0.42, 0.09, 0.2, mat, 0, 0.035, 0));
  g.add(block(0.24, 0.07, 0.18, M.glass, -0.02, 0.125, 0));
  g.add(block(0.22, 0.012, 0.185, mat, -0.02, 0.195, 0));
  for (const [wx, wz] of [[0.13, 0.1], [-0.13, 0.1], [0.13, -0.1], [-0.13, -0.1]]) {
    const w = cyl(0.045, 0.045, 0.03, M.tyre, wx, 0.045, wz, 14); w.rotation.x = Math.PI / 2; g.add(w);
  }
  g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s);
  return g;
}
function lamp(M, x, z, h = 0.5) {
  const g = new Group();
  g.add(cyl(0.008, 0.012, h, M.slate, 0, h / 2, 0, 8));
  g.add(ball(0.028, M.lampGlow, 0, h + 0.02, 0, 10));
  g.position.set(x, 0, z);
  return g;
}

/* ---------- canvas textures for walls, signs and labels ---------- */

// One floor of wall with window bays. lit: 0 = day map, >0 = window-glow
// emissive map with a seeded set of lit windows.
function facadeTex(bays, lit = 0, seed = 1) {
  const R = rng(seed);
  return tex(bays * 64, 64, (g, w, h) => {
    g.fillStyle = lit ? '#000' : '#efe6d6';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < bays; i++) {
      const x = i * 64;
      if (!lit) {
        g.fillStyle = '#d9cdb8'; g.fillRect(x, 0, 64, 6);
        g.fillStyle = '#34515c'; g.fillRect(x + 10, 14, 44, 38);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 12, 16, 18, 34);
        g.fillStyle = '#efe6d6'; g.fillRect(x + 31, 14, 2, 38);
        g.fillStyle = '#c9bca6'; g.fillRect(x + 8, 52, 48, 4);
      } else if (R() < 0.55) {
        g.fillStyle = R() < 0.5 ? '#ffcf7a' : '#ffe2a8';
        g.fillRect(x + 10, 14, 44, 38);
      }
    }
  });
}
function glassTex(cols, rows) {
  return tex(cols * 32, rows * 32, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#5f8ea3'); grd.addColorStop(0.5, '#9cc6d6'); grd.addColorStop(1, '#4d7a8f');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8dde0';
    for (let i = 0; i <= cols; i++) g.fillRect(i * 32 - 1, 0, 3, h);
    for (let j = 0; j <= rows; j++) g.fillRect(0, j * 32 - 2, w, 4);
  });
}
function latticeTex() {
  return tex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#f2b705'; g.lineWidth = 7;
    g.strokeRect(3, 0, w - 6, h);
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(4, 0); g.lineTo(w - 4, h); g.moveTo(w - 4, 0); g.lineTo(4, h); g.stroke();
  });
}
function signTex(text, sub, bg = '#24343b', fg = '#f7f2e8') {
  return tex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8902c'; g.fillRect(0, h - 10, w, 10);
    g.fillStyle = fg; g.textBaseline = 'middle';
    g.font = `800 ${sub ? 54 : 64}px ${DISPLAY}`;
    spaced(g, text, w / 2, sub ? 50 : 60, 6);
    if (sub) { g.font = `600 24px ${SANS}`; g.fillStyle = '#e8b36a'; spaced(g, sub, w / 2, 96, 4); }
  });
}
function ftIn(u) {
  const inches = Math.round(u * 8 * 12);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}
function labelTex(name, w, d) {
  return tex(256, 72, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(36,52,59,0.88)';
    g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 14); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 24px ${SANS}`; g.fillText(name.toUpperCase(), W / 2, 26);
    g.fillStyle = '#f2b46a'; g.font = `600 20px ${SANS}`;
    g.fillText(w ? `${ftIn(w)} × ${ftIn(d)}` : 'open to sky', W / 2, 52);
  });
}

/* ---------- hero: a tower that rises floor by floor ---------- */

function hero(M, el) {
  const g = new Group();
  const N = 12, FH = 0.34, W = 3.2, D = 2.0;
  const R = rng(21);

  // site plate
  g.add(box(7.4, 0.14, 5.8, M.soil, 0, -0.07, 0));
  g.add(box(7.42, 0.03, 5.82, M.soilDk, 0, -0.15, 0));

  /* foundation: pit, piles, raft and a small excavator */
  const F = new Group();
  const pit = box(W + 0.7, 0.012, D + 0.7, M.soilDk, 0, 0.006, 0);
  F.add(pit);
  const piles = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const p = cyl(0.07, 0.07, 0.12, M.concrete, -W / 2 + 0.2 + i * (W - 0.4) / 3, 0.06, -D / 2 + 0.2 + j * (D - 0.4) / 2, 14);
    const r1 = cyl(0.006, 0.006, 0.12, M.rebar, 0, 0.11, 0, 5); p.add(r1);
    piles.push(p); F.add(p);
  }
  const raft = block(W + 0.14, 0.06, D + 0.14, M.concreteDk, 0, 0, 0);
  F.add(raft);
  const digger = new Group();
  digger.add(block(0.36, 0.07, 0.24, M.tyre, 0, 0, 0));
  digger.add(block(0.3, 0.16, 0.22, M.yellow, -0.02, 0.07, 0));
  digger.add(block(0.12, 0.12, 0.12, M.glass, 0.07, 0.2, 0.04));
  const arm = new Group();
  arm.add(box(0.36, 0.04, 0.05, M.yellow, 0.18, 0, 0));
  const fore = new Group(); fore.position.x = 0.36;
  fore.add(box(0.04, 0.26, 0.04, M.yellow, 0, -0.13, 0));
  fore.add(box(0.1, 0.06, 0.1, M.slate, 0.03, -0.27, 0));
  arm.add(fore);
  arm.position.set(0.12, 0.2, 0);
  digger.add(arm);
  digger.position.set(-2.55, 0, 1.6); digger.rotation.y = -0.6;
  const mound = ball(0.32, M.soil, -2.8, -0.12, 2.15, 14); mound.scale.y = 0.6;
  F.add(digger, mound);
  g.add(F);

  /* floors */
  const frontMat = [0, 1, 2].map((k) => std('#ffffff', 0.85, 0, {
    map: facadeTex(4), emissive: '#ffffff', emissiveMap: facadeTex(4, 1, 30 + k), emissiveIntensity: 0,
  }));
  const sideMat = [0, 1, 2].map((k) => std('#ffffff', 0.85, 0, {
    map: facadeTex(3), emissive: '#ffffff', emissiveMap: facadeTex(3, 1, 60 + k), emissiveIntensity: 0,
  }));
  const tower = new Group();
  g.add(tower);
  const frames = [], facades = [];
  const colX = [-W / 2 + 0.08, -W / 6, W / 6, W / 2 - 0.08];
  const colZ = [-D / 2 + 0.08, D / 2 - 0.08];
  for (let f = 0; f < N; f++) {
    const fr = new Group();
    for (const x of colX) for (const z of colZ) fr.add(block(0.09, FH - 0.04, 0.09, M.concrete, x, 0, z));
    fr.add(block(W + 0.08, 0.045, D + 0.08, M.concrete, 0, FH - 0.045, 0));
    // starter bars poking up from the newest slab
    const bars = new Group();
    for (const x of colX) for (const z of colZ) bars.add(cyl(0.005, 0.005, 0.1, M.rebar, x, FH + 0.04, z, 5));
    fr.add(bars); fr.userData.bars = bars;
    fr.position.y = f * FH;
    tower.add(fr); frames.push(fr);

    const fa = new Group();
    if (f === 0) {
      // stilt floor: glass lobby and parked cars
      fa.add(block(1.1, FH - 0.06, 0.7, M.glass, 0, 0, 0.35));
      fa.add(block(1.16, 0.03, 0.76, M.slate, 0, FH - 0.075, 0.35));
      fa.add(car(M, M.carWhite, -1.05, 0.2, Math.PI / 2, 0.75));
      fa.add(car(M, M.carBlue, 1.05, 0.25, Math.PI / 2, 0.75));
      fa.add(car(M, M.carRed, 1.05, -0.45, Math.PI / 2, 0.75));
    } else {
      const k = f % 3, hh = FH - 0.05;
      fa.add(block(W - 0.04, hh, 0.04, frontMat[k], 0, 0, D / 2 - 0.03));
      fa.add(block(W - 0.04, hh, 0.04, frontMat[(k + 1) % 3], 0, 0, -D / 2 + 0.03));
      fa.add(block(0.04, hh, D - 0.06, sideMat[k], W / 2 - 0.03, 0, 0));
      fa.add(block(0.04, hh, D - 0.06, sideMat[(k + 2) % 3], -W / 2 + 0.03, 0, 0));
      // balconies with glass rails
      for (const bx of [-0.8, 0.8]) {
        fa.add(block(0.95, 0.035, 0.34, M.plasterDk, bx, 0, D / 2 + 0.17));
        fa.add(block(0.95, 0.12, 0.012, M.glassRail, bx, 0.035, D / 2 + 0.335));
        fa.add(block(0.012, 0.12, 0.33, M.glassRail, bx - 0.47, 0.035, D / 2 + 0.17));
        fa.add(block(0.012, 0.12, 0.33, M.glassRail, bx + 0.47, 0.035, D / 2 + 0.17));
        fa.add(block(0.95, 0.01, 0.012, M.steel, bx, 0.155, D / 2 + 0.335));
      }
      // amber fins at the corners of the front
      for (const fx of [-W / 2 - 0.02, W / 2 + 0.02]) fa.add(block(0.05, FH, 0.16, M.amber, fx, 0, D / 2 - 0.02));
    }
    fa.position.y = f * FH;
    tower.add(fa); facades.push(fa);
  }
  // roof: parapet, water tank, lift room and solar panels
  const roof = new Group();
  const top = N * FH;
  roof.add(block(W + 0.08, 0.08, 0.04, M.plasterDk, 0, 0, D / 2 + 0.02));
  roof.add(block(W + 0.08, 0.08, 0.04, M.plasterDk, 0, 0, -D / 2 - 0.02));
  roof.add(block(0.04, 0.08, D + 0.08, M.plasterDk, W / 2 + 0.02, 0, 0));
  roof.add(block(0.04, 0.08, D + 0.08, M.plasterDk, -W / 2 - 0.02, 0, 0));
  roof.add(block(0.7, 0.32, 0.6, M.plaster, 0.9, 0, -0.4));
  roof.add(block(0.74, 0.03, 0.64, M.amber, 0.9, 0.32, -0.4));
  roof.add(block(0.5, 0.16, 0.4, M.slate, 0.9, 0.35, -0.4));
  const sign = new Mesh(new PlaneGeometry(1.5, 0.375), new MeshBasicMaterial({ map: signTex('NIVASIKA'), toneMapped: false }));
  sign.position.set(-0.55, 0.3, D / 2 + 0.03); roof.add(sign);
  roof.add(block(1.54, 0.3, 0.03, M.slate, -0.55, 0.0, D / 2 + 0.0));
  for (let i = 0; i < 3; i++) {
    const s = box(0.32, 0.02, 0.22, M.solar, -1.1 + i * 0.36, 0.1, -0.45);
    s.rotation.x = -0.35; roof.add(s);
    roof.add(block(0.02, 0.08, 0.02, M.steel, -1.1 + i * 0.36, 0, -0.36));
  }
  roof.position.y = top;
  tower.add(roof);

  /* tower crane */
  const crane = new Group();
  const H = 5.7;
  const lat = latticeTex();
  const latMat = (rx, ry) => {
    const t = lat.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry);
    return new MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, side: DoubleSide, roughness: 0.5 });
  };
  crane.add(block(0.5, 0.12, 0.5, M.concreteDk, 0, 0, 0));
  crane.add(block(0.18, H, 0.18, latMat(1, H / 0.2), 0, 0.12, 0));
  const head = new Group();
  head.position.y = H + 0.12;
  head.add(block(0.26, 0.2, 0.22, M.yellow, 0.02, 0, 0));
  head.add(block(0.12, 0.12, 0.16, M.glass, -0.12, 0.02, 0.1));
  const jibL = 4.2, cjL = 1.3;
  head.add(box(jibL, 0.14, 0.14, latMat(jibL / 0.18, 1), -jibL / 2, 0.27, 0));
  head.add(box(cjL, 0.12, 0.2, latMat(cjL / 0.18, 1), cjL / 2, 0.27, 0));
  head.add(block(0.3, 0.26, 0.26, M.concrete, cjL - 0.2, 0.08, 0));
  const apex = new Mesh(new ConeGeometry(0.11, 0.55, 4), M.yellow);
  apex.position.y = 0.48; apex.rotation.y = Math.PI / 4; head.add(apex);
  // tie lines from the apex to both arm ends
  for (const [x, y] of [[-jibL * 0.85, 0.34], [cjL - 0.05, 0.34]]) {
    const len = Math.hypot(x, 0.75 - y);
    const tie = cyl(0.006, 0.006, len, M.slate, x / 2, (0.75 + y) / 2, 0, 5);
    tie.rotation.z = Math.atan2(x, 0.75 - y);
    head.add(tie);
  }
  const trolley = new Group();
  trolley.add(box(0.16, 0.05, 0.16, M.slate, 0, 0.17, 0));
  const cable = cyl(0.005, 0.005, 1, M.slate, 0, 0, 0, 5);
  trolley.add(cable);
  const hook = new Group();
  hook.add(box(0.07, 0.07, 0.05, M.amber, 0, 0, 0));
  const load = new Group();
  for (let i = 0; i < 5; i++) load.add(box(0.5, 0.025, 0.025, M.rebar, 0, -0.14 - (i % 2) * 0.025, -0.05 + i * 0.025));
  load.add(cyl(0.003, 0.003, 0.14, M.slate, -0.18, -0.07, 0, 4), cyl(0.003, 0.003, 0.14, M.slate, 0.18, -0.07, 0, 4));
  hook.add(load);
  trolley.add(hook);
  head.add(trolley);
  crane.add(head);
  crane.position.set(2.75, 0, -1.25);
  g.add(crane);

  /* landscape: lawn, drive, trees, wall, gate, lamps */
  const L = new Group();
  L.add(box(7.2, 0.02, 5.6, M.grass, 0, 0.01, 0));
  L.add(box(1.0, 0.025, 2.2, M.paving, 0, 0.012, 1.85));
  L.add(box(6.6, 0.026, 0.5, M.road, 0, 0.013, 2.45));
  L.add(box(W + 0.5, 0.024, D + 0.5, M.paving, 0, 0.012, 0));
  for (let i = 0; i < 9; i++) L.add(box(0.28, 0.003, 0.04, M.line, -3 + i * 0.75, 0.028, 2.45));
  // compound wall with a gap for the gate
  for (const [w, x, z, rot] of [[2.8, -2.3, 2.85, 0], [2.8, 2.3, 2.85, 0], [5.6, -3.65, 0, 1], [5.6, 3.65, 0, 1], [7.3, 0, -2.85, 0]]) {
    const wl = block(w, 0.16, 0.05, M.plasterDk, x, 0, z); if (rot) wl.rotation.y = Math.PI / 2; L.add(wl);
    const cap = block(w, 0.02, 0.07, M.amber, x, 0.16, z); if (rot) cap.rotation.y = Math.PI / 2; L.add(cap);
  }
  for (const gx of [-0.85, 0.85]) L.add(block(0.14, 0.5, 0.14, M.slate, gx, 0, 2.85));
  const arch = new Mesh(new PlaneGeometry(1.6, 0.26), new MeshBasicMaterial({ map: signTex('NIVASIKA', 'CREST RESIDENCY'), toneMapped: false }));
  arch.position.set(0, 0.56, 2.93); L.add(arch);
  L.add(block(1.84, 0.28, 0.05, M.slate, 0, 0.43, 2.88));
  const trees = [];
  for (const [x, z, k] of [[-3.2, -2.4, 0], [-3.2, -1.2, 1], [-3.2, 0.1, 0], [-3.2, 1.3, 2], [-2.4, 2.4, 1], [2.4, 2.4, 1], [3.25, 1.5, 0], [3.25, 0.4, 2], [-1.6, -2.45, 1], [-0.4, -2.45, 0], [0.9, -2.45, 1], [-2.2, 1.6, 2], [2.1, 1.7, 0]]) {
    const t = tree(M, x, z, 0.9 + R() * 0.35, k); trees.push(t); L.add(t);
  }
  // flower beds by the drive
  for (const fx of [-0.75, 0.75]) {
    L.add(block(0.32, 0.05, 1.4, M.grassDk, fx, 0, 1.7));
    for (let i = 0; i < 6; i++) L.add(ball(0.035, M.flower, fx + (R() - 0.5) * 0.2, 0.07, 1.1 + i * 0.22, 8));
  }
  const lamps = [[-0.75, 2.2], [0.75, 2.2], [-2.6, -0.6], [2.6, 0.8], [-2.6, 1.2]].map(([x, z]) => lamp(M, x, z));
  L.add(...lamps);
  const visitor = car(M, M.carRed, -1.6, 2.45, 0, 1);
  L.add(visitor);
  g.add(L);

  let p = +el.dataset.stage || 1;
  const keyDay = new Color(0xfffaf2), keyDusk = new Color(0xffb870), hemiDay = new Color(0xeef3f8), hemiDusk = new Color(0x9aa6c8);
  const setGrow = (obj, k) => { obj.visible = k > 0.002; obj.scale.y = Math.max(0.002, k); };

  return {
    group: g, rot: -0.55, spin: 0, sway: 0.12, clamp: 0.85, fov: 30, elev: 0.3, look: 0.8, back: 0.25, margin: 1.08,
    shadow: false, still: true, size: { w: 7.4, h: 6.6 },
    update(t, dt, v) {
      const target = +el.dataset.stage || 1;
      p = reduce ? target : approach(p, target, dt * 1.15);
      // foundation
      const fp = smooth(0.15, 1, p);
      piles.forEach((pl, i) => setGrow(pl, smooth(0.15 + i * 0.03, 0.55 + i * 0.03, p)));
      setGrow(raft, smooth(0.7, 1, p));
      F.visible = true;
      digger.visible = p < 2.2;
      digger.position.y = -0.6 * smooth(1.6, 2.2, p);
      mound.visible = p < 2.2;
      arm.rotation.z = reduce ? -0.2 : -0.35 + Math.sin(t * 1.3) * 0.25;
      fore.rotation.z = reduce ? 0 : Math.sin(t * 1.3 + 1) * 0.3;
      pit.visible = fp < 1.2;
      // structure, floor by floor
      let topFloor = -1;
      frames.forEach((fr, f) => {
        const k = ease(smooth(1 + f / N, 1 + (f + 1) / N, p));
        setGrow(fr, k);
        if (k > 0.002) topFloor = f;
      });
      frames.forEach((fr, f) => { fr.userData.bars.visible = f === topFloor && p < 2.95; });
      // walls, windows and balconies
      facades.forEach((fa, f) => setGrow(fa, ease(smooth(2 + f / N, 2 + (f + 1) / N, p))));
      const rk = smooth(2.85, 3, p);
      roof.visible = rk > 0.002; roof.scale.setScalar(Math.max(0.002, rk));
      // crane arrives with the structure and leaves at handover
      const ck = smooth(0.5, 1.2, p) * (1 - smooth(3.15, 3.75, p));
      setGrow(crane, ck);
      head.rotation.y = reduce ? 0.2 : 0.35 + Math.sin(t * 0.23) * 0.55;
      const tx = -1.2 - (reduce ? 1.2 : 1.2 + Math.sin(t * 0.37) * 1.1);
      trolley.position.set(tx, 0.27, 0);
      const drop = reduce ? 1.4 : 1.4 + Math.sin(t * 0.61) * 0.7;
      cable.scale.y = drop; cable.position.y = 0.14 - drop / 2;
      hook.position.y = 0.14 - drop - 0.03;
      load.visible = p < 3.05;
      // landscape and dusk lights at handover
      const lk = smooth(3, 3.9, p);
      L.visible = lk > 0.002;
      L.children.forEach((c) => { c.scale.y = Math.max(0.002, lk); });
      trees.forEach((tr, i) => tr.scale.setScalar(Math.max(0.002, smooth(3 + i * 0.04, 3.5 + i * 0.04, p))));
      const dusk = smooth(3.1, 4, p);
      [...frontMat, ...sideMat].forEach((m) => { m.emissiveIntensity = dusk * 1.35; });
      M.lampGlow.color.setRGB(1.3 * (0.35 + dusk * 0.85), 1.1 * (0.32 + dusk * 0.7), 0.7 * (0.3 + dusk * 0.4));
      v.key.color.copy(keyDay).lerp(keyDusk, dusk);
      v.key.intensity = 1.55 - dusk * 0.75;
      v.hemi.color.copy(hemiDay).lerp(hemiDusk, dusk);
      v.hemi.intensity = 0.75 - dusk * 0.35;
      v.scene.environmentIntensity = 0.9 - dusk * 0.45;
      return Math.abs(p - target) > 0.0001;
    },
  };
}

/* ---------- project models ---------- */

function towerBlock(M, w, d, floors, fh, x, z, frontSet) {
  const g = new Group();
  const h = floors * fh;
  const mk = (bays, seed) => {
    const t = facadeTex(bays); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1, floors);
    const e = facadeTex(bays, 1, seed); e.wrapS = e.wrapT = RepeatWrapping; e.repeat.set(1, floors);
    return std('#ffffff', 0.85, 0, { map: t, emissive: '#ffffff', emissiveMap: e, emissiveIntensity: 0.25 });
  };
  const fm = mk(frontSet || 4, 11 + floors), sm = mk(3, 17 + floors);
  const body = new Mesh(new BoxGeometry(w, h, d), [sm, sm, M.plasterDk, M.plasterDk, fm, fm]);
  body.position.y = h / 2;
  g.add(body);
  for (let f = 1; f < floors; f++) {
    g.add(block(w * 0.5, 0.025, 0.12, M.plasterDk, 0, f * fh, d / 2 + 0.06));
    g.add(block(w * 0.5, 0.06, 0.008, M.glassRail, 0, f * fh + 0.025, d / 2 + 0.12));
  }
  g.add(block(0.05, h, 0.1, M.amber, -w / 2 - 0.01, 0, d / 2 - 0.02));
  g.add(block(w * 0.4, 0.14, d * 0.4, M.plaster, w * 0.15, h, -d * 0.1));
  g.position.set(x, 0, z);
  return g;
}

function prResidency(M) {
  const g = new Group();
  g.add(box(3.2, 0.06, 2.4, M.grass, 0, -0.03, 0));
  g.add(box(3.0, 0.02, 0.4, M.paving, 0, 0.01, 0.85));
  g.add(towerBlock(M, 0.9, 0.7, 12, 0.2, -0.65, -0.25));
  g.add(towerBlock(M, 0.9, 0.7, 10, 0.2, 0.65, -0.1));
  g.add(block(0.6, 0.18, 0.35, M.glass, 0, 0, 0.55));
  g.add(block(0.66, 0.02, 0.4, M.amber, 0, 0.18, 0.55));
  for (const [x, z, k] of [[-1.4, 0.9, 0], [-1.4, 0.2, 1], [1.4, 0.9, 1], [1.4, 0.3, 0], [-0.1, -0.95, 2], [1.35, -0.8, 1]]) g.add(tree(M, x, z, 0.75, k));
  return { group: g, rot: -0.5, spin: 0.25, fov: 28, elev: 0.25, look: 0.8, shadow: true, still: true };
}

function villa(M, x, z, ry, roofMat) {
  const g = new Group();
  g.add(block(0.62, 0.28, 0.5, M.plaster, 0, 0, 0));
  g.add(block(0.46, 0.24, 0.42, M.plaster, -0.06, 0.28, -0.03));
  g.add(block(0.66, 0.025, 0.54, M.plasterDk, 0, 0.28, 0));
  // gable roof
  for (const s of [-1, 1]) {
    const r = box(0.54, 0.02, 0.27, roofMat, -0.06, 0.6, s * 0.11);
    r.rotation.x = s * 0.5; g.add(r);
  }
  g.add(block(0.2, 0.2, 0.012, M.wood, 0.12, 0, 0.255));
  g.add(block(0.18, 0.12, 0.012, M.glass, -0.17, 0.08, 0.255));
  g.add(block(0.16, 0.12, 0.012, M.glass, -0.06, 0.35, 0.185));
  g.add(block(0.2, 0.05, 0.1, M.glassRail, 0.18, 0.305, 0.22));
  g.add(block(0.62, 0.02, 0.3, M.paving, 0, 0, 0.42));
  g.add(block(0.7, 0.06, 0.02, M.amber, 0, 0, 0.6));
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}
function prVillas(M) {
  const g = new Group();
  g.add(box(3.2, 0.06, 2.4, M.grass, 0, -0.03, 0));
  g.add(box(3.1, 0.02, 0.34, M.road, 0, 0.01, 0.95));
  const roofs = [M.teal, M.amber, M.teal];
  [-1.05, 0, 1.05].forEach((x, i) => g.add(villa(M, x, -0.05, 0, roofs[i])));
  g.add(car(M, M.carWhite, -0.75, 0.55, Math.PI / 2, 0.8));
  for (const [x, z, k] of [[-1.45, -0.85, 0], [-0.5, -0.9, 1], [0.5, -0.88, 0], [1.45, -0.8, 2], [1.4, 0.6, 1], [0.55, 0.58, 2]]) g.add(tree(M, x, z, 0.7, k));
  return { group: g, rot: -0.45, spin: 0.25, fov: 28, elev: 0.35, look: 0.7, shadow: true, still: true };
}
function prSquare(M) {
  const g = new Group();
  g.add(box(3.2, 0.06, 2.4, M.paving, 0, -0.03, 0));
  g.add(box(3.1, 0.02, 0.34, M.road, 0, 0.01, 0.95));
  const gt = glassTex(6, 6); gt.wrapS = gt.wrapT = RepeatWrapping;
  const glassMat = new MeshPhysicalMaterial({ map: gt, roughness: 0.08, metalness: 0.35, clearcoat: 1 });
  const body = new Mesh(new BoxGeometry(1.9, 1.5, 1.1), [glassMat, glassMat, M.plasterDk, M.plasterDk, glassMat, glassMat]);
  body.position.set(0, 0.42 + 0.75, -0.2); g.add(body);
  g.add(block(2.1, 0.42, 1.3, M.slate, 0, 0, -0.2));
  for (let i = 0; i < 5; i++) {
    g.add(block(0.32, 0.26, 0.012, M.glass, -0.8 + i * 0.4, 0.04, 0.455));
    const aw = box(0.34, 0.012, 0.14, i % 2 ? M.amber : M.teal, -0.8 + i * 0.4, 0.34, 0.51); aw.rotation.x = 0.35; g.add(aw);
  }
  const sign = new Mesh(new PlaneGeometry(1.4, 0.35), new MeshBasicMaterial({ map: signTex('NIVASIKA', 'SQUARE'), toneMapped: false }));
  sign.position.set(0, 1.78, 0.36); g.add(sign);
  g.add(block(1.9, 0.08, 1.1, M.plasterDk, 0, 1.92, -0.2));
  g.add(block(0.5, 0.2, 0.4, M.plaster, 0.5, 2.0, -0.35));
  g.add(car(M, M.carBlue, 0.9, 0.95, 0, 0.8), car(M, M.carRed, -0.6, 0.95, Math.PI, 0.8));
  for (const x of [-1.35, 1.35]) g.add(tree(M, x, 0.6, 0.7, 1));
  return { group: g, rot: -0.5, spin: 0.25, fov: 28, elev: 0.25, look: 0.8, shadow: true, still: true };
}

/* ---------- layout plan of a gated community ---------- */

function sitePlan(M, el) {
  const g = new Group();
  const R = rng(5);
  g.add(box(8.2, 0.12, 6.2, M.soilDk, 0, -0.06, 0));
  g.add(box(8.0, 0.02, 6.0, M.grass, 0, 0.01, 0));
  // ring road and the entry road
  const RX = 3.4, RZ = 2.35, RW = 0.36;
  for (const [w, d, x, z] of [[2 * RX + RW, RW, 0, -RZ], [2 * RX + RW, RW, 0, RZ], [RW, 2 * RZ, -RX, 0], [RW, 2 * RZ, RX, 0], [RW + 0.2, 0.65, 0, RZ + 0.45]]) {
    g.add(box(w, 0.022, d, M.road, x, 0.022, z));
  }
  for (let i = 0; i < 12; i++) g.add(box(0.22, 0.004, 0.03, M.line, -3.0 + i * 0.55, 0.035, -RZ));
  for (let i = 0; i < 12; i++) g.add(box(0.22, 0.004, 0.03, M.line, -3.0 + i * 0.55, 0.035, RZ));
  // boundary wall
  for (const [w, x, z, rot] of [[3.6, -2.2, 3.0, 0], [3.6, 2.2, 3.0, 0], [6.0, -4.0, 0, 1], [6.0, 4.0, 0, 1], [8.0, 0, -3.0, 0]]) {
    const wl = block(w, 0.12, 0.05, M.plasterDk, x, 0, z); if (rot) wl.rotation.y = Math.PI / 2; g.add(wl);
  }
  // perimeter trees
  for (let i = 0; i < 14; i++) g.add(tree(M, -3.7 + i * 0.57, -2.8, 0.55, i % 3));
  for (let i = 0; i < 8; i++) { g.add(tree(M, -3.78, -2.2 + i * 0.6, 0.55, (i + 1) % 3)); g.add(tree(M, 3.78, -2.2 + i * 0.6, 0.55, i % 3)); }

  const zones = {};
  const zone = (key, x0, z0, x1, z1) => {
    const zg = new Group();
    const pad = new Group();
    pad.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    zg.add(pad);
    // a glowing edge that shows when this zone is picked
    const edge = new Group();
    const w = x1 - x0, d = z1 - z0, t = 0.04;
    edge.add(box(w + t, 0.02, t, M.amberGlow, 0, 0.035, -d / 2), box(w + t, 0.02, t, M.amberGlow, 0, 0.035, d / 2));
    edge.add(box(t, 0.02, d, M.amberGlow, -w / 2, 0.035, 0), box(t, 0.02, d, M.amberGlow, w / 2, 0.035, 0));
    edge.visible = false;
    pad.add(edge);
    g.add(zg);
    zones[key] = { pad, edge, lift: 0 };
    return pad;
  };

  // towers
  const tw = zone('towers', -3.05, -2.0, -0.65, -0.05);
  tw.add(box(2.3, 0.03, 1.85, M.paving, 0, 0.025, 0));
  tw.add(towerBlock(M, 0.8, 0.6, 7, 0.17, -0.55, -0.2, 3));
  tw.add(towerBlock(M, 0.8, 0.6, 6, 0.17, 0.55, 0.25, 3));
  // clubhouse and pool
  const cl = zone('club', -0.45, -2.0, 1.25, -0.4);
  cl.add(box(1.6, 0.03, 1.5, M.paving, 0, 0.025, 0));
  cl.add(block(0.8, 0.28, 0.55, M.plaster, -0.3, 0.04, -0.4));
  cl.add(block(0.8, 0.14, 0.012, M.glass, -0.3, 0.08, -0.12));
  cl.add(block(0.9, 0.04, 0.65, M.amber, -0.3, 0.32, -0.4));
  cl.add(box(0.9, 0.035, 0.5, M.water, 0.15, 0.05, 0.35));
  cl.add(box(1.0, 0.03, 0.06, M.white, 0.15, 0.05, 0.63), box(1.0, 0.03, 0.06, M.white, 0.15, 0.05, 0.07));
  for (let i = 0; i < 3; i++) cl.add(block(0.08, 0.02, 0.18, M.white, 0.62, 0.04, 0.15 + i * 0.16));
  cl.add(tree(M, 0.6, -0.5, 0.6, 2));
  // villas
  const vl = zone('villas', 1.55, -2.0, 3.15, 2.0);
  vl.add(box(1.5, 0.03, 3.9, M.grass, 0, 0.022, 0));
  vl.add(box(0.2, 0.026, 3.9, M.road, 0, 0.026, 0));
  const vroof = [M.teal, M.amber];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const v = villa(M, s * 0.46, -1.6 + i * 0.8, s > 0 ? -Math.PI / 2 : Math.PI / 2, vroof[(i + (s > 0)) % 2]);
    v.scale.setScalar(0.62); vl.add(v);
  }
  // park, jogging track and play area
  const pk = zone('park', -3.05, 0.3, 1.25, 2.0);
  pk.add(box(4.2, 0.03, 1.6, M.grassDk, 0, 0.022, 0));
  const track = new Mesh(new RingGeometry(0.58, 0.68, 48), M.fabric2);
  track.rotation.x = -Math.PI / 2; track.scale.x = 2.6; track.position.y = 0.04; pk.add(track);
  for (let i = 0; i < 10; i++) pk.add(tree(M, -1.6 + R() * 3.2, -0.35 + R() * 0.7, 0.5 + R() * 0.25, i % 3));
  pk.add(block(0.5, 0.02, 0.4, M.rug, 1.65, 0.035, 0.3));
  pk.add(block(0.04, 0.18, 0.04, M.amber, 1.5, 0.04, 0.2), block(0.04, 0.18, 0.04, M.amber, 1.8, 0.04, 0.2));
  pk.add(block(0.36, 0.03, 0.04, M.amber, 1.65, 0.2, 0.2));
  const slide = box(0.06, 0.02, 0.3, M.teal, 1.75, 0.12, 0.45); slide.rotation.x = 0.5; pk.add(slide);
  // gate and security
  const gt = zone('gate', -0.75, 2.75, 0.75, 3.2);
  gt.add(block(0.08, 0.36, 0.08, M.slate, -0.38, 0.02, 0), block(0.08, 0.36, 0.08, M.slate, 0.38, 0.02, 0));
  gt.add(block(0.9, 0.12, 0.06, M.slate, 0, 0.38, 0));
  const gs = new Mesh(new PlaneGeometry(0.85, 0.11), new MeshBasicMaterial({ map: signTex('NIVASIKA'), toneMapped: false }));
  gs.position.set(0, 0.44, 0.035); gt.add(gs);
  gt.add(block(0.22, 0.18, 0.2, M.plaster, 0.6, 0.02, -0.05), block(0.26, 0.02, 0.24, M.amber, 0.6, 0.2, -0.05));
  const boom = box(0.5, 0.02, 0.02, M.amber, 0.12, 0.14, 0.12); gt.add(boom);

  // a car that drives round the ring road
  const mover = car(M, M.carRed, 0, 0, 0, 0.6);
  g.add(mover);
  const per = 4 * RX + 4 * RZ;
  const along = (s) => {
    s = ((s % per) + per) % per;
    const a = 2 * RX, b = 2 * RZ;
    if (s < a) return [-RX + s, RZ - 0.08, 0];
    s -= a; if (s < b) return [RX - 0.08, RZ - s, Math.PI / 2];
    s -= b; if (s < a) return [RX - s, -RZ + 0.08, Math.PI];
    s -= a; return [-RX + 0.08, -RZ + s, -Math.PI / 2];
  };

  return {
    group: g, rot: 0, spin: 0, sway: 0.1, clamp: 0.7, fov: 30, elev: 0.85, look: 0.45, back: 0.0, margin: 0.95,
    size: { w: 8.4, h: 1.6 }, shadow: false, still: true,
    update(t, dt) {
      const pick = el.dataset.zone || '';
      let busy = false;
      for (const [k, z] of Object.entries(zones)) {
        const tgt = k === pick ? 1 : 0;
        const nl = reduce ? tgt : approach(z.lift, tgt, dt * 3);
        if (nl !== z.lift) busy = true;
        z.lift = nl;
        z.pad.position.y = ease(z.lift) * 0.38;
        z.edge.visible = z.lift > 0.05;
      }
      if (!reduce) {
        const [x, z, ry] = along(t * 0.8);
        mover.position.set(x, 0.03, z); mover.rotation.y = -ry;
        boom.rotation.z = Math.max(0, Math.sin(t * 0.5)) * 1.2;
      }
      return busy;
    },
  };
}

/* ---------- furnished flat plans ---------- */

const LAYOUTS = {
  '2bhk': { w: 4.0, d: 3.5, rooms: [
    ['Kitchen', 0, 0, 1.3, 1.3, 'kitchen'],
    ['Bath', 1.3, 0, 1.0, 0.8, 'bath'],
    ['Master bedroom', 2.3, 0, 1.7, 1.5, 'master'],
    ['Living & dining', 0, 1.3, 2.3, 1.7, 'living'],
    ['Bedroom 2', 2.3, 1.5, 1.7, 1.5, 'bed'],
    ['Passage', 1.3, 0.8, 1.0, 0.5, 'hall'],
    ['Balcony', 0, 3.0, 4.0, 0.5, 'balcony'],
  ] },
  '3bhk': { w: 5.2, d: 3.9, rooms: [
    ['Kitchen', 0, 0, 1.3, 1.3, 'kitchen'],
    ['Dining', 1.3, 0, 1.2, 1.3, 'dining'],
    ['Master bedroom', 2.5, 0, 1.6, 1.7, 'master'],
    ['Bath', 4.1, 0, 1.1, 0.9, 'bath'],
    ['Bedroom 3', 4.1, 0.9, 1.1, 1.5, 'bed'],
    ['Living', 0, 1.3, 2.5, 2.1, 'living'],
    ['Bedroom 2', 2.5, 1.7, 1.6, 1.7, 'bed'],
    ['Bath 2', 4.1, 2.4, 1.1, 1.0, 'bath'],
    ['Balcony', 0, 3.4, 5.2, 0.5, 'balcony'],
  ] },
  villa: { w: 5.6, d: 3.8, rooms: [
    ['Sit-out garden', 0, 0, 2.6, 1.4, 'garden'],
    ['Kitchen', 2.6, 0, 1.4, 1.4, 'kitchen'],
    ['Pooja', 4.0, 0, 0.8, 1.4, 'pooja'],
    ['Bath', 4.8, 0, 0.8, 1.4, 'bath'],
    ['Living', 0, 1.4, 2.6, 2.4, 'living'],
    ['Dining', 2.6, 1.4, 1.4, 1.2, 'dining'],
    ['Stairs', 2.6, 2.6, 1.4, 1.2, 'stairs'],
    ['Guest bedroom', 4.0, 1.4, 1.6, 2.4, 'bed'],
  ] },
};

function furnish(M, type, w, d) {
  const g = new Group();
  const cx = w / 2, cz = d / 2;
  if (type === 'living') {
    g.add(block(1.1, 0.05, 0.75, M.rug, cx, 0, cz + 0.05));
    g.add(block(1.0, 0.09, 0.3, M.fabric, cx, 0, d - 0.25), block(1.0, 0.1, 0.08, M.fabric, cx, 0.09, d - 0.14));
    g.add(block(0.3, 0.09, 0.55, M.fabric, cx - 0.65, 0, d - 0.55), block(0.08, 0.1, 0.55, M.fabric, cx - 0.76, 0.09, d - 0.55));
    for (let i = 0; i < 3; i++) g.add(block(0.14, 0.08, 0.05, i === 1 ? M.fabric2 : M.linen, cx - 0.3 + i * 0.3, 0.1, d - 0.18));
    g.add(block(0.45, 0.06, 0.28, M.wood, cx, 0, cz + 0.05));
    g.add(block(0.9, 0.08, 0.14, M.slate, cx, 0, 0.12), block(0.7, 0.32, 0.02, M.black, cx, 0.14, 0.08));
    g.add(cyl(0.05, 0.04, 0.1, M.amber, 0.2, 0.05, 0.2, 12), ball(0.09, M.leaf, 0.2, 0.2, 0.2, 10));
  } else if (type === 'kitchen') {
    g.add(block(w - 0.1, 0.16, 0.26, M.wood, cx, 0, 0.18), block(w - 0.1, 0.02, 0.28, M.granite, cx, 0.16, 0.18));
    g.add(block(0.26, 0.16, d * 0.55, M.wood, 0.18, 0, 0.32 + d * 0.27), block(0.28, 0.02, d * 0.55, M.granite, 0.18, 0.16, 0.32 + d * 0.27));
    g.add(block(0.2, 0.01, 0.14, M.black, cx + 0.15, 0.18, 0.18));
    g.add(block(0.2, 0.34, 0.2, M.steel, w - 0.17, 0, d - 0.18));
  } else if (type === 'dining') {
    g.add(block(0.6, 0.12, 0.36, M.wood, cx, 0.02, cz), block(0.6, 0.015, 0.36, M.woodLt, cx, 0.14, cz));
    for (const [x, z] of [[-0.18, -0.28], [0.18, -0.28], [-0.18, 0.28], [0.18, 0.28]]) {
      g.add(block(0.14, 0.08, 0.14, M.woodLt, cx + x, 0, cz + z), block(0.14, 0.12, 0.02, M.woodLt, cx + x, 0.08, cz + z + Math.sign(z) * 0.06));
    }
    g.add(block(0.04, 0.24, 0.04, M.slate, cx, 0.15, cz), ball(0.05, M.lampGlow, cx, 0.42, cz, 10));
  } else if (type === 'master' || type === 'bed') {
    const bw = type === 'master' ? 0.62 : 0.52;
    const bx = Math.min(cx, w - bw / 2 - 0.1);
    g.add(block(bw + 0.06, 0.1, 0.78, M.wood, bx, 0, 0.47));
    g.add(block(bw, 0.06, 0.7, M.linen, bx, 0.1, 0.5));
    g.add(block(bw, 0.065, 0.32, type === 'master' ? M.fabric2 : M.fabric, bx, 0.105, 0.7));
    g.add(block(bw + 0.06, 0.2, 0.04, M.wood, bx, 0, 0.08));
    for (const s of [-1, 1]) g.add(block(bw * 0.38, 0.04, 0.12, M.white, bx + s * bw * 0.23, 0.16, 0.22));
    g.add(block(Math.min(w - 0.2, 0.9), 0.34, 0.2, M.woodLt, Math.min(w - 0.2, 0.9) / 2 + 0.1, 0, d - 0.14));
    g.add(block(0.12, 0.08, 0.12, M.wood, Math.max(0.12, bx - bw / 2 - 0.12), 0, 0.15));
  } else if (type === 'bath') {
    g.add(cyl(0.06, 0.05, 0.1, M.white, 0.18, 0.05, d - 0.2, 14), block(0.14, 0.12, 0.05, M.white, 0.18, 0.06, d - 0.08));
    g.add(block(0.24, 0.1, 0.16, M.white, w - 0.2, 0.06, 0.14), block(0.24, 0.06, 0.16, M.slate, w - 0.2, 0, 0.14));
    g.add(block(0.012, 0.3, 0.35, M.glassRail, w * 0.45, 0, d * 0.35));
  } else if (type === 'balcony') {
    g.add(block(w, 0.14, 0.012, M.glassRail, cx, 0.04, d - 0.02), block(w, 0.012, 0.02, M.steel, cx, 0.18, d - 0.02));
    for (const x of [0.25, w - 0.25]) g.add(cyl(0.06, 0.045, 0.1, M.fabric2, x, 0.05, cz, 12), ball(0.09, M.leafLt, x, 0.17, cz, 10));
    g.add(block(0.16, 0.08, 0.16, M.woodLt, cx - 0.15, 0, cz), block(0.16, 0.08, 0.16, M.woodLt, cx + 0.15, 0, cz));
  } else if (type === 'pooja') {
    g.add(block(w - 0.2, 0.22, 0.16, M.woodLt, cx, 0, 0.13), block(w - 0.16, 0.02, 0.2, M.amber, cx, 0.22, 0.13));
    g.add(ball(0.03, M.lampGlow, cx - 0.12, 0.27, 0.12, 8), ball(0.03, M.lampGlow, cx + 0.12, 0.27, 0.12, 8));
    g.add(block(0.24, 0.01, 0.24, M.flower, cx, 0, cz + 0.2));
  } else if (type === 'stairs') {
    for (let i = 0; i < 7; i++) g.add(block(0.45, 0.05 + i * 0.05, 0.14, M.marble, 0.3, 0, d - 0.12 - i * 0.14));
    g.add(block(0.012, 0.18, 1.0, M.glassRail, 0.54, 0.25, d - 0.55));
  } else if (type === 'garden') {
    g.add(block(0.04, 0.34, 0.04, M.slate, cx - 0.3, 0, cz), block(0.04, 0.34, 0.04, M.slate, cx + 0.3, 0, cz), block(0.64, 0.03, 0.04, M.slate, cx, 0.34, cz));
    g.add(block(0.4, 0.04, 0.16, M.wood, cx, 0.1, cz));
    for (const [x, z, k] of [[0.25, 0.25, 0], [w - 0.25, 0.25, 1], [0.3, d - 0.3, 2]]) g.add(tree(M, x, z, 0.55, k));
  }
  return g;
}

function flatPlan(M, el) {
  const g = new Group();
  const floorMat = { living: M.marble, dining: M.marble, hall: M.marble, kitchen: M.tile, bath: M.bathTile, master: M.woodFloor, bed: M.woodFloor, balcony: M.tile, pooja: M.woodLt, stairs: M.marble, garden: M.grass };
  const WH = 0.3, T = 0.05;
  const layouts = {};
  for (const [key, L] of Object.entries(LAYOUTS)) {
    const lg = new Group();
    const inner = new Group();
    inner.position.set(-L.w / 2, 0, -L.d / 2);
    lg.add(inner);
    inner.add(block(L.w + 0.2, 0.06, L.d + 0.2, M.concreteDk, L.w / 2, -0.06, L.d / 2));
    for (const [name, x, z, w, d, type] of L.rooms) {
      const rg = new Group();
      rg.position.set(x, 0, z);
      rg.add(block(w, 0.012, d, floorMat[type], w / 2, 0, d / 2));
      const open = type === 'balcony' || type === 'garden' || type === 'hall';
      if (!open) {
        rg.add(block(w, WH, T, M.plaster, w / 2, 0, T / 2));
        rg.add(block(T, WH, d, M.plaster, T / 2, 0, d / 2));
        // doorway gap in the wall facing the living area
        rg.add(block(w * 0.55, WH, T, M.plaster, w * 0.275 + w * 0.45, 0, d - T / 2));
        rg.add(block(w * 0.15, WH, T, M.plaster, w * 0.075, 0, d - T / 2));
        rg.add(block(T, WH, d, M.plaster, w - T / 2, 0, d / 2));
        // amber top edge on the cut walls
        rg.add(block(w, 0.008, T + 0.004, M.amber, w / 2, WH, T / 2), block(T + 0.004, 0.008, d, M.amber, T / 2, WH, d / 2));
      }
      rg.add(furnish(M, type, w, d));
      const lw = Math.min(1.25, Math.max(0.85, w * 0.72));
      const lab = new Mesh(new PlaneGeometry(lw, lw * 72 / 256), new MeshBasicMaterial({ map: labelTex(name, type === 'garden' ? 0 : w, d), transparent: true, depthWrite: false, toneMapped: false }));
      lab.rotation.x = -Math.PI / 2;
      lab.position.set(w / 2, WH + 0.12, d * 0.5);
      lab.renderOrder = 5;
      rg.add(lab);
      inner.add(rg);
    }
    lg.visible = false;
    g.add(lg);
    layouts[key] = lg;
  }
  let shown = el.dataset.unit || '2bhk', next = shown, k = 1, out = 0;
  layouts[shown].visible = true;
  const setK = (lg, s) => { lg.visible = s > 0.002; lg.scale.set(1, Math.max(0.002, s), 1); lg.position.y = (1 - s) * -0.15; };
  return {
    group: g, rot: 0.25, spin: 0, sway: 0.18, clamp: 0.9, fov: 30, elev: 1.15, look: 0.4, back: 0.0, margin: 0.94,
    size: { w: 5.8, h: 1.4 }, shadow: false, still: true,
    update(t, dt) {
      const want = el.dataset.unit || '2bhk';
      if (want !== next) { next = want; out = 1; }
      if (out > 0) {
        out = reduce ? 0 : Math.max(0, out - dt * 4);
        setK(layouts[shown], out);
        if (out === 0) { shown = next; k = reduce ? 1 : 0; }
        return true;
      }
      if (k < 1) {
        k = Math.min(1, k + dt * 2.2);
        Object.entries(layouts).forEach(([key, lg]) => { if (key !== shown) lg.visible = false; });
        setK(layouts[shown], Math.min(1, ease(k) * 1.0));
        return true;
      }
      setK(layouts[shown], 1);
      Object.entries(layouts).forEach(([key, lg]) => { if (key !== shown) lg.visible = false; });
      return false;
    },
  };
}

/* ---------- a house key for the site visit form ---------- */

function houseKey(M, el) {
  const g = new Group();
  const holder = new Group();
  g.add(holder);
  // house-shaped tag
  const s = new Shape();
  s.moveTo(-0.5, -0.55); s.lineTo(0.5, -0.55); s.lineTo(0.5, 0.15); s.lineTo(0, 0.6); s.lineTo(-0.5, 0.15); s.lineTo(-0.5, -0.55);
  const tagGeo = new ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 });
  tagGeo.translate(0, 0, -0.04);
  const tag = new Group();
  tag.add(new Mesh(tagGeo, M.amber));
  const faceCanvas = (done) => tex(256, 256, (gg, w, h) => {
    gg.fillStyle = '#24343b'; gg.fillRect(0, 0, w, h);
    gg.fillStyle = '#f7f2e8'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
    if (done) {
      gg.font = `800 31px ${DISPLAY}`; gg.fillText('WELCOME', w / 2, 100); gg.fillText('HOME', w / 2, 142);
      gg.fillStyle = '#e8b36a'; gg.font = `600 20px ${SANS}`; gg.fillText('SITE VISIT BOOKED', w / 2, 196);
    } else {
      gg.font = `800 120px ${DISPLAY}`; gg.fillText('N', w / 2, 118);
      gg.fillStyle = '#e8b36a'; gg.font = `600 22px ${SANS}`; gg.fillText('NIVASIKA', w / 2, 200);
    }
  });
  const faceMat = new MeshBasicMaterial({ map: faceCanvas(false), toneMapped: false });
  const face = new Mesh(new PlaneGeometry(0.72, 0.72), faceMat);
  face.position.set(0, -0.12, 0.075);
  tag.add(face);
  const back = face.clone(); back.rotation.y = Math.PI; back.position.z = -0.075; tag.add(back);
  const hole = new Mesh(new TorusGeometry(0.06, 0.018, 10, 24), M.brass);
  hole.position.set(0, 0.42, 0); tag.add(hole);
  tag.position.set(-0.35, 0, 0);
  holder.add(tag);
  // ring and key
  const ring = new Mesh(new TorusGeometry(0.2, 0.018, 10, 40), M.brass);
  ring.position.set(-0.14, 0.6, 0); ring.rotation.y = 0.6;
  holder.add(ring);
  const key = new Group();
  const bow = new Mesh(new TorusGeometry(0.13, 0.05, 12, 32), M.brass);
  key.add(bow);
  key.add(box(0.07, 0.75, 0.035, M.brass, 0, -0.5, 0));
  for (let i = 0; i < 4; i++) key.add(box(0.07 + (i % 2) * 0.05, 0.05, 0.035, M.brass, 0.05 + (i % 2) * 0.03, -0.62 - i * 0.07, 0));
  key.add(box(0.12, 0.03, 0.04, M.brass, 0, -0.18, 0));
  key.position.set(0.16, 0.48, 0.02); key.rotation.z = 0.3;
  holder.add(key);
  let flip = 0, wasDone = false;
  return {
    group: g, rot: 0.2, spin: 0.3, fov: 26, elev: 0.05, look: 0.95, back: 0.3, margin: 1.15, shadow: true, still: true,
    update(t, dt) {
      const done = el.dataset.done === '1';
      if (done !== wasDone) { wasDone = done; flip = 1; faceMat.map = faceCanvas(done); faceMat.needsUpdate = true; }
      flip = Math.max(0, flip - dt * 1.3);
      holder.rotation.z = reduce ? 0 : Math.sin(t * 1.1) * 0.06;
      tag.rotation.y = ease(flip) * Math.PI * 2;
      holder.position.y = 0.1 + (reduce ? 0 : Math.sin(t * 1.4) * 0.025);
      return flip > 0;
    },
  };
}

/* ---------- build table ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    pr1: () => prResidency(M),
    pr2: () => prVillas(M),
    pr3: () => prSquare(M),
    plan: (el) => sitePlan(M, el),
    unit: (el) => flatPlan(M, el),
    key: (el) => houseKey(M, el),
  };
}
