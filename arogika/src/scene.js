/*
 * Arogika Multispeciality Clinic (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The clinic floor, the specialty objects,
 * the X-ray, the ECG monitor, the medicines and the token machine are all
 * built in code; screens and signs are drawn on 2D canvases. There are no
 * image or model files.
 *
 * Events from ui.js: 'stepchange' (hero visit step, read from data-step),
 * 'specchange' (specialty, read from data-spec) and 'bookcheck' (prints a
 * token, read from data-ring and data-token).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning, the walking and the beating; the
 * scene then redraws only on scroll, resize, drag or a button press.
 * Low-power devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  ConeGeometry, CapsuleGeometry, TubeGeometry, CatmullRomCurve3, ExtrudeGeometry, Shape,
  Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, PMREMGenerator, DirectionalLight, HemisphereLight,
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

const DISPLAY = '"Lexend", system-ui, sans-serif';
const SANS = '"Onest", system-ui, sans-serif';
const BRAND = 'AROGIKA';
const TEAL = '#0e8a7e', CORAL = '#ff6b57', INK = '#0f2e34';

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
    ? Promise.all([document.fonts.load(`600 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A bright, cool room: pale sky above, soft grey floor below and two light
// panels, used as the reflection and fill light for every view.
function dayEnv(renderer) {
  const s = new Scene();
  const sky = new SphereGeometry(10, 32, 16);
  const col = [], top = new Color('#bfe1ee'), hor = new Color('#f4fbf9'), gnd = new Color('#9fb2ae'), c = new Color();
  const p = sky.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3));
    col.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new (sky.attributes.position.constructor)(new Float32Array(col), 3));
  s.add(new Mesh(sky, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const panel = new Mesh(new PlaneGeometry(4, 2.5), new MeshBasicMaterial({ color: new Color('#ffffff').multiplyScalar(5), side: DoubleSide }));
  panel.position.set(3, 7, 3); panel.lookAt(0, 0, 0); s.add(panel);
  const strip = new Mesh(new PlaneGeometry(1, 6), new MeshBasicMaterial({ color: new Color('#e6fff9').multiplyScalar(2.5), side: DoubleSide }));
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
  ['stepchange', 'specchange', 'bookcheck'].forEach((n) => document.addEventListener(n, request));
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
  const hemi = new HemisphereLight(0xf4fbff, 0x5b6f6c, 0.6);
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
    grd.addColorStop(0, 'rgba(10,40,44,0.45)');
    grd.addColorStop(0.45, 'rgba(10,40,44,0.16)');
    grd.addColorStop(1, 'rgba(10,40,44,0)');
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
    slab: std('#dfe9e6', 0.9),
    plinth: std('#9fb6b1', 0.9),
    wall: std('#f8fbfa', 0.85),
    wallTeal: std('#cfe8e2', 0.85),
    teal: std(TEAL, 0.5),
    tealLt: std('#7cc8bd', 0.6),
    tealDk: std('#0a5e57', 0.5),
    coral: std(CORAL, 0.55),
    coralLt: std('#ffb3a6', 0.7),
    white: std('#ffffff', 0.55),
    offwhite: std('#eef3f2', 0.7),
    grey: std('#9aa8ab', 0.6),
    dark: std('#24333a', 0.4),
    ink: std(INK, 0.45),
    steel: std('#d7dde0', 0.2, 1),
    chrome: std('#eef2f4', 0.08, 1),
    wood: std('#c99b6d', 0.6),
    grass: std('#9cc98a', 1),
    grassDk: std('#6fa864', 1),
    leaf: std('#4f9a5b', 0.8),
    leafLt: std('#7dbf6a', 0.8),
    trunk: std('#8d6b4a', 0.95),
    skin: std('#c68a64', 0.7),
    lilac: std('#b9b3e6', 0.85),
    sky: std('#a9d6e8', 0.6),
    sun: std('#ffd27a', 0.6),
    glass: new MeshPhysicalMaterial({ color: '#e8f6f8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false }),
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
function ball(r, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new Mesh(new SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), mat);
  m.position.set(x, y, z);
  return m;
}
function tube(points, r, mat, seg = 40) {
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => V(...p))), seg, r, 8, false), mat);
}
const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

// A person: capsule body and round head. Staff wear white with a teal collar.
function person(M, body, s = 1) {
  s *= 1.3;
  const g = new Group();
  const b = new Mesh(new CapsuleGeometry(0.034, 0.07, 6, 14), body);
  b.position.y = 0.072; g.add(b);
  g.add(ball(0.029, M.skin, 0, 0.158, 0, 16));
  if (body === M.white) g.add(new Mesh(new TorusGeometry(0.024, 0.008, 8, 18), M.teal).rotateX(Math.PI / 2).translateZ(-0.122));
  g.scale.setScalar(s);
  return g;
}
function chair(M, mat = M.teal) {
  const g = new Group();
  g.add(box(0.075, 0.012, 0.07, mat, 0, 0.045, 0));
  g.add(box(0.075, 0.07, 0.012, mat, 0, 0.085, -0.03));
  for (const [x, z] of [[-0.03, -0.028], [0.03, -0.028], [-0.03, 0.028], [0.03, 0.028]]) g.add(cyl(0.004, 0.004, 0.045, M.steel, x, 0.022, z, 6));
  return g;
}
function plant(M, s = 1) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.03, 0], [0.04, 0.06], [0.042, 0.065], [0, 0.065]], 20), M.white));
  const r = rng(7);
  for (let i = 0; i < 7; i++) {
    const l = ball(0.03 + r() * 0.015, i % 2 ? M.leaf : M.leafLt, (r() - 0.5) * 0.05, 0.09 + r() * 0.07, (r() - 0.5) * 0.05, 10);
    l.scale.y = 1.3; g.add(l);
  }
  g.scale.setScalar(s);
  return g;
}
function tree(M, s = 1, seed = 3) {
  const g = new Group();
  g.add(cyl(0.012, 0.018, 0.16, M.trunk, 0, 0.08, 0, 8));
  const r = rng(seed);
  for (let i = 0; i < 5; i++) g.add(ball(0.07 + r() * 0.03, i % 2 ? M.leaf : M.leafLt, (r() - 0.5) * 0.09, 0.2 + r() * 0.08, (r() - 0.5) * 0.09, 12));
  g.scale.setScalar(s);
  return g;
}
function screenTex(draw, w = 256, h = 160) { return new MeshBasicMaterial({ map: tex(w, h, draw), toneMapped: false }); }

function signTex() {
  return tex(512, 160, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = TEAL; g.beginPath(); g.roundRect(26, 30, 100, 100, 26); g.fill();
    g.fillStyle = '#fff'; g.fillRect(64, 46, 24, 68); g.fillRect(42, 68, 68, 24);
    g.fillStyle = CORAL; g.beginPath(); g.arc(102, 54, 9, 0, 6.29); g.fill();
    g.fillStyle = INK; g.font = `600 64px ${DISPLAY}`; g.textBaseline = 'middle';
    spaced(g, BRAND, 320, 72, 6);
    g.fillStyle = TEAL; g.font = `700 22px ${SANS}`;
    spaced(g, 'MULTISPECIALITY CLINIC', 320, 122, 4);
  });
}

/* ---------- hero: an open-top clinic floor and a patient's visit ---------- */

// Room spots: where the patient stands or sits, how they face, whether they
// sit, and the walk out to the corridor.
const SPOTS = [
  { room: 'out', p: [-0.3, 0.88], face: Math.PI * 0.85, exit: [[-0.6, 0.86], [-0.6, 0.62], [-0.6, 0.16]] },
  { room: 'rec', p: [-0.76, 0.36], face: -Math.PI / 2, exit: [[-0.6, 0.16]] },
  { room: 'con', p: [-0.6, -0.37], face: Math.PI, sit: true, exit: [[-0.66, -0.24], [-0.66, 0]] },
  { room: 'lab', p: [0.93, -0.32], face: -Math.PI / 2, sit: true, exit: [[0.55, -0.3], [0.55, 0]] },
  { room: 'pha', p: [0.69, 0.37], face: Math.PI / 2, exit: [[0.43, 0.3], [0.43, 0]] },
];

function hero(M, el) {
  const g = new Group();
  // ground and lawn
  g.add(box(2.74, 0.08, 2.16, M.plinth, 0, -0.045, 0.1));
  g.add(box(2.7, 0.02, 2.12, M.slab, 0, -0.01, 0.1));
  const lawn = box(2.7, 0.012, 0.5, M.grass, 0, -0.002, 0.93); g.add(lawn);
  g.add(box(0.34, 0.014, 0.52, M.offwhite, -0.6, 0.0, 0.92)); // path to the door
  const ROOMS = {
    con: { x: [-1.2, 0], z: [-0.8, -0.12], c: '#dcecf6' },
    lab: { x: [0, 1.2], z: [-0.8, -0.12], c: '#e6e3f7' },
    rec: { x: [-1.2, 0], z: [0.12, 0.6], c: '#f6efe4' },
    pha: { x: [0, 1.2], z: [0.12, 0.6], c: '#e1f2e3' },
  };
  const floors = {};
  for (const [k, r] of Object.entries(ROOMS)) {
    const m = new MeshStandardMaterial({ color: r.c, roughness: 0.6, emissive: new Color(TEAL), emissiveIntensity: 0 });
    const f = new Mesh(new PlaneGeometry(r.x[1] - r.x[0], r.z[1] - r.z[0]), m);
    f.rotation.x = -Math.PI / 2; f.position.set((r.x[0] + r.x[1]) / 2, 0.003, (r.z[0] + r.z[1]) / 2);
    g.add(f); floors[k] = m;
  }
  const corr = new Mesh(new PlaneGeometry(2.4, 0.24), std('#f3f6f5', 0.6)); corr.rotation.x = -Math.PI / 2; corr.position.set(0, 0.003, 0); g.add(corr);
  // corridor guide line
  const guide = new Mesh(new PlaneGeometry(2.2, 0.012), std(TEAL, 0.6)); guide.rotation.x = -Math.PI / 2; guide.position.set(0, 0.005, 0); g.add(guide);

  // walls
  const T = 0.03, WH = 0.3, IH = 0.2;
  const wallX = (x0, x1, z, h, mat = M.wall) => g.add(box(x1 - x0, h, T, mat, (x0 + x1) / 2, h / 2, z));
  const wallZ = (z0, z1, x, h, mat = M.wall) => g.add(box(T, h, z1 - z0, mat, x, h / 2, (z0 + z1) / 2));
  wallX(-1.23, 1.23, -0.815, WH, M.wallTeal);
  wallZ(-0.83, 0.62, -1.215, WH);
  wallZ(-0.83, 0.62, 1.215, WH);
  wallX(-1.23, -0.76, 0.615, 0.1); wallX(-0.44, 1.23, 0.615, 0.1);
  wallZ(-0.8, -0.12, 0, IH); wallZ(0.12, 0.6, 0, IH);
  wallX(-1.2, -0.76, -0.12, IH); wallX(-0.54, 0.44, -0.12, IH); wallX(0.66, 1.2, -0.12, IH);
  wallX(-1.2, -0.92, 0.12, IH); wallX(-0.28, 0.3, 0.12, IH); wallX(0.56, 1.2, 0.12, IH);
  // wall tops in teal
  for (const [x, z, w, d] of [[0, -0.815, 2.46, T], [-1.215, -0.1, T, 1.45], [1.215, -0.1, T, 1.45]]) g.add(box(w + 0.004, 0.012, d + 0.004, M.teal, x, WH + 0.006, z));
  // front glass at the low front wall
  g.add(box(0.47, 0.2, 0.006, M.glass, -1.0, 0.2, 0.615), box(1.66, 0.2, 0.006, M.glass, 0.39, 0.2, 0.615));

  // entrance canopy and sign
  const can = new Group(); g.add(can);
  can.add(box(0.44, 0.016, 0.26, M.white, -0.6, 0.31, 0.72), box(0.44, 0.02, 0.012, M.teal, -0.6, 0.31, 0.85));
  can.add(cyl(0.008, 0.008, 0.31, M.steel, -0.8, 0.155, 0.83, 8), cyl(0.008, 0.008, 0.31, M.steel, -0.4, 0.155, 0.83, 8));
  const pylon = new Group(); pylon.position.set(-1.02, 0, 0.92); pylon.rotation.y = 0.35; g.add(pylon);
  pylon.add(box(0.03, 0.2, 0.03, M.ink, -0.14, 0.1, 0), box(0.03, 0.2, 0.03, M.ink, 0.14, 0.1, 0));
  const sm = new MeshStandardMaterial({ map: signTex(), roughness: 0.4, emissive: new Color('#ffffff'), emissiveIntensity: 0.15, emissiveMap: null });
  pylon.add(new Mesh(new BoxGeometry(0.42, 0.13, 0.025), [M.white, M.white, M.white, M.white, sm, M.white]).translateY(0.26));
  // garden
  g.add(at(tree(M, 1.1, 4), 0.55, 0, 0.92), at(tree(M, 0.9, 9), 1.08, 0, 0.84), at(tree(M, 0.8, 12), -1.2, 0, 1.08));
  for (let i = 0; i < 7; i++) g.add(ball(0.035, i % 2 ? M.grassDk : M.leafLt, -0.1 + i * 0.1, 0.02, 0.69, 10));
  const bench = new Group(); bench.position.set(0.15, 0, 0.92); g.add(bench);
  bench.add(box(0.24, 0.015, 0.07, M.wood, 0, 0.05, 0), box(0.24, 0.05, 0.012, M.wood, 0, 0.085, -0.03), box(0.015, 0.05, 0.06, M.ink, -0.1, 0.025, 0), box(0.015, 0.05, 0.06, M.ink, 0.1, 0.025, 0));

  // reception
  const desk = new Group(); desk.position.set(-0.98, 0, 0.36); g.add(desk);
  desk.add(box(0.13, 0.11, 0.34, M.white, 0, 0.055, 0), box(0.006, 0.08, 0.3, M.teal, 0.067, 0.05, 0), box(0.17, 0.012, 0.38, M.offwhite, 0.01, 0.115, 0));
  desk.add(box(0.008, 0.045, 0.07, M.dark, -0.02, 0.145, -0.05).rotateY(0.3));
  g.add(at(person(M, M.white), -1.1, 0, 0.36, Math.PI / 2));
  const tok = new Mesh(new PlaneGeometry(0.24, 0.12), screenTex((c, w, h) => {
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7ee0d2'; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText('NOW SEEING', w / 2, 46);
    c.fillStyle = '#fff'; c.font = `600 64px ${DISPLAY}`; c.fillText('A-07', w / 2, 122);
  }));
  tok.position.set(-0.018, 0.145, 0.36); tok.rotation.y = -Math.PI / 2; g.add(tok);
  for (let i = 0; i < 3; i++) g.add(at(chair(M, M.coralLt), -0.12 - i * 0.09, 0, 0.53, Math.PI));
  g.add(at(person(M, M.sky, 0.95), -0.21, 0.028, 0.53, Math.PI));
  g.add(at(plant(M, 1.1), -1.13, 0, 0.55), at(plant(M), -0.06, 0, 0.18));

  // consultation room
  const cd = new Group(); cd.position.set(-0.6, 0, -0.55); g.add(cd);
  cd.add(box(0.28, 0.012, 0.13, M.wood, 0, 0.09, 0));
  cd.add(box(0.012, 0.09, 0.12, M.white, -0.13, 0.045, 0), box(0.012, 0.09, 0.12, M.white, 0.13, 0.045, 0));
  cd.add(box(0.085, 0.055, 0.006, M.dark, 0.06, 0.13, -0.035), box(0.01, 0.03, 0.01, M.dark, 0.06, 0.105, -0.035));
  cd.add(box(0.05, 0.004, 0.07, M.white, -0.05, 0.098, 0.01));
  g.add(at(chair(M, M.ink), -0.6, 0, -0.7, 0), at(person(M, M.white), -0.6, 0.03, -0.7, 0));
  g.add(at(chair(M, M.teal), -0.6, 0, -0.37, Math.PI));
  const bed = new Group(); bed.position.set(-1.05, 0, -0.48); g.add(bed);
  bed.add(box(0.12, 0.07, 0.34, M.white, 0, 0.035, 0), box(0.13, 0.025, 0.35, M.tealLt, 0, 0.083, 0), box(0.09, 0.02, 0.06, M.white, 0, 0.105, -0.13));
  bed.add(box(0.13, 0.008, 0.36, M.white, 0, 0.098, 0).translateY(0.0));
  for (let i = 0; i < 6; i++) g.add(box(0.004, 0.22, 0.05, M.sky, -0.9, 0.12, -0.7 + i * 0.045).rotateY(i % 2 ? 0.4 : -0.4));
  const poster = new Mesh(new PlaneGeometry(0.14, 0.18), screenTex((c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = CORAL; c.beginPath(); c.arc(w * 0.38, h * 0.36, 34, 0, 6.29); c.arc(w * 0.62, h * 0.36, 34, 0, 6.29); c.fill();
    c.beginPath(); c.moveTo(w * 0.2, h * 0.42); c.lineTo(w * 0.5, h * 0.72); c.lineTo(w * 0.8, h * 0.42); c.fill();
    c.strokeStyle = TEAL; c.lineWidth = 6; c.beginPath(); c.moveTo(16, h * 0.86); c.lineTo(80, h * 0.86); c.lineTo(100, h * 0.78); c.lineTo(120, h * 0.94); c.lineTo(140, h * 0.82); c.lineTo(w - 16, h * 0.86); c.stroke();
  }, 200, 256));
  poster.position.set(-0.32, 0.18, -0.798); g.add(poster);
  g.add(at(plant(M, 0.9), -0.12, 0, -0.72));

  // laboratory
  g.add(box(0.95, 0.1, 0.12, M.white, 0.64, 0.05, -0.73), box(0.97, 0.012, 0.13, M.offwhite, 0.64, 0.106, -0.73));
  const mic = new Group(); mic.position.set(0.36, 0.112, -0.73); g.add(mic);
  mic.add(box(0.05, 0.01, 0.06, M.dark, 0, 0.005, 0), box(0.012, 0.08, 0.012, M.dark, 0, 0.045, -0.02), cyl(0.008, 0.008, 0.05, M.white, 0, 0.07, 0.0, 10).rotateX(0.5));
  for (let i = 0; i < 5; i++) g.add(cyl(0.007, 0.007, 0.05, [M.coral, M.sun, M.lilac, M.sky, M.tealLt][i], 0.56 + i * 0.022, 0.137, -0.73, 8));
  g.add(cyl(0.035, 0.035, 0.04, M.steel, 0.82, 0.13, -0.73), cyl(0.03, 0.03, 0.006, M.teal, 0.82, 0.153, -0.73));
  g.add(box(0.11, 0.26, 0.1, M.white, 0.1, 0.13, -0.68), box(0.006, 0.08, 0.006, M.steel, 0.15, 0.17, -0.628));
  const pc = new Group(); pc.position.set(0.93, 0, -0.32); pc.rotation.y = -Math.PI / 2; g.add(pc);
  pc.add(box(0.08, 0.018, 0.08, M.lilac, 0, 0.05, 0), box(0.08, 0.09, 0.016, M.lilac, 0, 0.1, -0.035), box(0.016, 0.012, 0.11, M.white, 0.05, 0.08, 0.01), cyl(0.015, 0.02, 0.045, M.steel, 0, 0.022, 0, 8));
  g.add(at(person(M, M.white), 0.78, 0, -0.43, Math.PI * 0.75));

  // pharmacy
  const sh = new Group(); sh.position.set(1.14, 0, 0.36); g.add(sh);
  sh.add(box(0.1, 0.28, 0.44, M.white, 0, 0.14, 0));
  const colors = ['#ff6b57', '#0e8a7e', '#ffd27a', '#7cc8bd', '#b9b3e6', '#ffffff', '#a9d6e8'];
  const bx = new InstancedMesh(new BoxGeometry(0.03, 0.045, 0.035), std('#ffffff', 0.6), 3 * 10);
  const r = rng(21); const cc = new Color();
  let n = 0;
  for (let s = 0; s < 3; s++) {
    sh.add(box(0.1, 0.008, 0.44, M.offwhite, -0.01, 0.06 + s * 0.08, 0));
    for (let i = 0; i < 10; i++) {
      tmp.position.set(-0.055, 0.087 + s * 0.08, -0.19 + i * 0.042); tmp.rotation.set(0, (r() - 0.5) * 0.3, 0); tmp.scale.set(1, 0.8 + r() * 0.4, 1); tmp.updateMatrix();
      bx.setMatrixAt(n, tmp.matrix); bx.setColorAt(n, cc.set(colors[(r() * colors.length) | 0])); n++;
    }
  }
  sh.add(bx);
  g.add(box(0.09, 0.1, 0.34, M.white, 0.85, 0.05, 0.37), box(0.11, 0.012, 0.36, M.offwhite, 0.85, 0.106, 0.37), box(0.006, 0.07, 0.3, M.coral, 0.803, 0.05, 0.37));
  g.add(box(0.03, 0.01, 0.05, M.dark, 0.84, 0.117, 0.3));
  g.add(at(person(M, M.white), 1.0, 0, 0.37, -Math.PI / 2));
  const rx = new Mesh(new PlaneGeometry(0.1, 0.1), screenTex((c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#27a05a'; c.fillRect(w * 0.38, 18, w * 0.24, h - 36); c.fillRect(18, h * 0.38, w - 36, h * 0.24);
  }, 128, 128));
  rx.position.set(0.019, 0.15, 0.36); rx.rotation.y = Math.PI / 2; g.add(rx);

  // the patient and markers
  const pat = person(M, M.coral); g.add(pat);
  const ring = new Mesh(new TorusGeometry(0.075, 0.008, 8, 40), new MeshBasicMaterial({ color: CORAL, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.rotation.x = Math.PI / 2; g.add(ring);
  const pin = new Group(); pin.scale.setScalar(1.4); g.add(pin);
  pin.add(ball(0.04, M.teal, 0, 0.05, 0, 18));
  const pc2 = new Mesh(new ConeGeometry(0.03, 0.06, 18), M.teal); pc2.rotation.x = Math.PI; pc2.position.y = 0.01; pin.add(pc2);
  pin.add(ball(0.016, M.white, 0, 0.05, 0.026, 10));
  const phone = box(0.025, 0.045, 0.005, M.dark); phone.position.set(0.03, 0.1, 0.035); pat.add(phone);

  // walking
  let step = -1, path = null, seg = 0, pos = new Vector2(...SPOTS[0].p), face = SPOTS[0].face, sit = 0, walk = 0;
  const route = (a, b) => {
    const A = SPOTS[a], B = SPOTS[b];
    const pts = [pos.clone(), ...A.exit.map((p) => new Vector2(...p)), ...B.exit.slice().reverse().map((p) => new Vector2(...p)), new Vector2(...B.p)];
    return pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 0.005);
  };
  return {
    group: g, fov: 24, margin: 1.0, elev: 0.82, look: 0.0, back: -0.14, spin: 0, sway: 0.08, rot: -0.3, clamp: 0.6, envI: 0.85,
    size: { w: 3.05, h: 0.55 },
    update(t, dt, v, reduced) {
      const s = MathUtils.clamp(Number(el.dataset.step) || 0, 0, 4);
      if (s !== step) {
        if (step < 0 || reduced) { pos.set(...SPOTS[s].p); face = SPOTS[s].face; path = null; }
        else { path = route(step, s); seg = 1; }
        step = s;
      }
      let busy = false;
      if (path) {
        busy = true;
        let left = dt * 0.5;
        while (left > 0 && path) {
          const tgt = path[seg];
          const d = pos.distanceTo(tgt);
          if (d <= left) { pos.copy(tgt); left -= d; seg++; if (seg >= path.length) path = null; }
          else { const dir = tgt.clone().sub(pos).normalize(); pos.addScaledVector(dir, left); face = Math.atan2(dir.x, dir.y); left = 0; }
        }
        walk += dt * 9;
      }
      const sp = SPOTS[step];
      const tf = path ? face : sp.face;
      let df = tf - pat.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df));
      pat.rotation.y += df * (reduced ? 1 : Math.min(1, dt * 8));
      const ts = !path && sp.sit ? 1 : 0;
      sit += (ts - sit) * (reduced ? 1 : Math.min(1, dt * 6));
      pat.position.set(pos.x, (path && !reduced ? Math.abs(Math.sin(walk)) * 0.012 : 0) + sit * 0.022, pos.y);
      phone.visible = step === 0 && !path;
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4);
      ring.position.set(sp.p[0], 0.008, sp.p[1]);
      ring.scale.setScalar(path ? 0.001 : 1 + pulse * 0.25);
      ring.material.opacity = 0.9 - pulse * 0.5;
      pin.position.set(sp.p[0], 0.3 + (reduced ? 0 : Math.sin(t * 2.2) * 0.02), sp.p[1]);
      pin.rotation.y = reduced ? 0 : t * 1.5;
      for (const [k, m] of Object.entries(floors)) {
        const tgt = k === sp.room ? 0.22 : 0;
        m.emissiveIntensity += (tgt - m.emissiveIntensity) * (reduced ? 1 : Math.min(1, dt * 4));
        if (Math.abs(tgt - m.emissiveIntensity) > 0.003) busy = true;
      }
      return busy;
    },
  };
}

/* ---------- specialties: one object for each ---------- */

const red = () => new MeshPhysicalMaterial({ color: '#d7383f', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });

function heartObj(M) {
  const g = new Group();
  const h = new Group(); g.add(h);
  const m = red();
  h.add(ball(0.15, m, -0.09, 0.36, 0, 32), ball(0.15, m, 0.09, 0.36, 0, 32));
  const c = new Mesh(new ConeGeometry(0.215, 0.32, 40), m); c.rotation.x = Math.PI; c.position.y = 0.2; h.add(c);
  h.scale.z = 0.72;
  const dk = std('#a8242c', 0.4);
  h.add(tube([[0.03, 0.42, 0], [0.04, 0.55, 0], [-0.04, 0.6, 0], [-0.12, 0.56, 0], [-0.14, 0.5, 0]], 0.035, dk));
  h.add(tube([[0.1, 0.44, -0.02], [0.13, 0.56, -0.02]], 0.022, std('#3a5fae', 0.4)));
  h.add(tube([[-0.02, 0.55, 0], [-0.03, 0.66, 0]], 0.015, dk), tube([[-0.08, 0.59, 0], [-0.1, 0.68, 0]], 0.014, dk));
  g.userData.anim = (t, r) => { const b = r ? 0 : Math.pow(Math.max(0, Math.sin(t * 7.5)), 8); h.scale.set(1 + b * 0.06, 1 + b * 0.06, 0.72 * (1 + b * 0.06)); };
  return g;
}
function teddy(M) {
  const g = new Group();
  const fur = std('#b07a4f', 0.95), lt = std('#e3c09a', 0.95);
  const body = ball(0.14, fur, 0, 0.19, 0, 24); body.scale.set(1, 1.1, 0.9); g.add(body);
  g.add(ball(0.09, lt, 0, 0.18, 0.06, 18).translateZ(0.0));
  g.add(ball(0.11, fur, 0, 0.4, 0, 24));
  g.add(ball(0.045, fur, -0.08, 0.49, 0, 14), ball(0.045, fur, 0.08, 0.49, 0, 14));
  g.add(ball(0.025, lt, -0.08, 0.49, 0.02, 10), ball(0.025, lt, 0.08, 0.49, 0.02, 10));
  g.add(ball(0.045, lt, 0, 0.375, 0.09, 14), ball(0.014, M.dark, 0, 0.39, 0.132, 10));
  g.add(ball(0.012, M.dark, -0.04, 0.43, 0.095, 8), ball(0.012, M.dark, 0.04, 0.43, 0.095, 8));
  for (const s of [-1, 1]) {
    const a = ball(0.055, fur, s * 0.15, 0.24, 0.04, 14); a.scale.set(0.9, 1.3, 0.9); a.rotation.z = s * 0.5; g.add(a);
    const l = ball(0.065, fur, s * 0.08, 0.06, 0.07, 14); l.scale.set(1, 0.9, 1.25); g.add(l);
    g.add(ball(0.035, lt, s * 0.08, 0.06, 0.145, 10));
    const bw = new Mesh(new ConeGeometry(0.03, 0.06, 12), M.coral); bw.rotation.z = s * Math.PI / 2; bw.position.set(s * 0.03, 0.305, 0.1); g.add(bw);
  }
  g.add(ball(0.014, M.coral, 0, 0.305, 0.105, 10));
  g.userData.anim = (t, r) => { g.rotation.z = r ? 0 : Math.sin(t * 2) * 0.04; };
  return g;
}
function otoscope(M) {
  const g = new Group();
  const o = new Group(); o.position.set(-0.08, 0, 0); g.add(o);
  o.add(cyl(0.032, 0.03, 0.26, M.ink, 0, 0.13, 0, 24));
  for (let i = 0; i < 6; i++) o.add(cyl(0.034, 0.034, 0.008, M.dark, 0, 0.05 + i * 0.025, 0, 24));
  o.add(cyl(0.036, 0.036, 0.02, M.chrome, 0, 0.27, 0, 24));
  const head = cyl(0.05, 0.05, 0.06, M.white, 0, 0.32, 0, 28); head.rotation.z = Math.PI / 2; o.add(head);
  const lens = cyl(0.04, 0.04, 0.004, M.glass, -0.033, 0.32, 0, 24); lens.rotation.z = Math.PI / 2; o.add(lens);
  const sp = new Mesh(new ConeGeometry(0.03, 0.1, 24, 1, true), M.dark); sp.rotation.z = -Math.PI / 2; sp.position.set(0.08, 0.32, 0); o.add(sp);
  const glow = ball(0.012, new MeshBasicMaterial({ color: '#fff6c8', toneMapped: false }), 0.13, 0.32, 0, 10); o.add(glow);
  const f = new Group(); f.position.set(0.17, 0, 0.04); f.rotation.z = -0.12; g.add(f);
  f.add(cyl(0.01, 0.01, 0.1, M.steel, 0, 0.05, 0, 10), ball(0.016, M.steel, 0, 0.1, 0, 10));
  f.add(box(0.06, 0.014, 0.014, M.steel, 0, 0.11, 0));
  f.add(box(0.012, 0.22, 0.012, M.steel, -0.024, 0.22, 0), box(0.012, 0.22, 0.012, M.steel, 0.024, 0.22, 0));
  g.userData.anim = (t, r) => { glow.scale.setScalar(r ? 1 : 1 + Math.sin(t * 5) * 0.25); f.rotation.z = -0.12 + (r ? 0 : Math.sin(t * 40) * 0.004); };
  return g;
}
function skinBlock(M) {
  const g = new Group();
  const W = 0.42, D = 0.34;
  g.add(box(W, 0.1, D, std('#f2d48a', 0.8), 0, 0.05, 0));
  g.add(box(W, 0.14, D, std('#f0a39b', 0.75), 0, 0.17, 0));
  g.add(box(W, 0.03, D, std('#e2b08b', 0.7), 0, 0.255, 0));
  const r = rng(5);
  for (let i = 0; i < 26; i++) g.add(ball(0.018 + r() * 0.01, std('#f7e2a8', 0.8), -W / 2 + 0.02 + r() * (W - 0.04), 0.03 + r() * 0.05, D / 2 + 0.002, 10).translateZ(-0.012));
  const hair = std('#3a2a20', 0.6);
  for (let i = 0; i < 9; i++) {
    const x = -0.17 + (i % 3) * 0.17 + (r() - 0.5) * 0.05, z = -0.12 + ((i / 3) | 0) * 0.12 + (r() - 0.5) * 0.04;
    const hm = cyl(0.004, 0.005, 0.2, hair, x, 0.25, z, 6); hm.rotation.z = 0.35; hm.rotation.x = (r() - 0.5) * 0.3; g.add(hm);
    g.add(ball(0.014, std('#c97c6a', 0.7), x - 0.03, 0.16, z, 8));
  }
  g.add(tube([[-W / 2, 0.14, D / 2 - 0.01], [-0.05, 0.12, D / 2 - 0.01], [0.08, 0.15, D / 2 - 0.01], [W / 2, 0.13, D / 2 - 0.01]], 0.012, std('#c3323c', 0.4)));
  g.add(tube([[-W / 2, 0.1, D / 2 - 0.01], [-0.02, 0.105, D / 2 - 0.01], [0.1, 0.09, D / 2 - 0.01], [W / 2, 0.1, D / 2 - 0.01]], 0.012, std('#3a5fae', 0.4)));
  const b = new Group(); b.position.set(0.3, 0, 0.12); g.add(b);
  b.add(new Mesh(lathe([[0, 0], [0.05, 0], [0.055, 0.01], [0.055, 0.1], [0.03, 0.12], [0.02, 0.13], [0, 0.13]], 28), new MeshPhysicalMaterial({ color: '#c77a2c', roughness: 0.1, transmission: 0.3, thickness: 0.05 })));
  b.add(cyl(0.024, 0.024, 0.025, M.dark, 0, 0.14, 0, 20), new Mesh(new CapsuleGeometry(0.018, 0.04, 6, 12), M.dark).translateY(0.19));
  return g;
}
function bone(M) {
  const g = new Group();
  const bn = new Group(); bn.position.y = 0.16; bn.rotation.z = 1.25; bn.rotation.y = 0.3; g.add(bn);
  const ivory = std('#efe6d2', 0.55);
  bn.add(cyl(0.035, 0.035, 0.42, ivory, 0, 0, 0, 24));
  for (const s of [-1, 1]) { bn.add(ball(0.055, ivory, -0.035, s * 0.22, 0, 22), ball(0.055, ivory, 0.035, s * 0.22, 0, 22)); }
  const band = new Mesh(new CylinderGeometry(0.05, 0.05, 0.1, 24, 1, true), std(TEAL, 0.8, 0, { side: DoubleSide })); bn.add(band);
  bn.add(new Mesh(new TorusGeometry(0.05, 0.006, 8, 24), M.white).rotateX(Math.PI / 2).translateZ(0.05), new Mesh(new TorusGeometry(0.05, 0.006, 8, 24), M.white).rotateX(Math.PI / 2).translateZ(-0.05));
  g.userData.anim = (t, r) => { bn.position.y = 0.16 + (r ? 0 : Math.sin(t * 1.6) * 0.015); };
  return g;
}
function scanTex() {
  return tex(320, 220, (c, w, h) => {
    c.fillStyle = '#0b1416'; c.fillRect(0, 0, w, h);
    c.save(); c.beginPath(); c.moveTo(w / 2, 14); c.arc(w / 2, 14, 190, Math.PI * 0.27, Math.PI * 0.73); c.closePath(); c.clip();
    const r = rng(3);
    for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(200,210,210,${r() * 0.25})`; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = '#000'; c.beginPath(); c.ellipse(w / 2, 120, 80, 55, 0, 0, 6.29); c.fill();
    c.fillStyle = 'rgba(235,240,240,.85)'; c.beginPath(); c.arc(w / 2 - 28, 108, 22, 0, 6.29); c.fill();
    c.beginPath(); c.ellipse(w / 2 + 14, 128, 38, 24, 0.3, 0, 6.29); c.fill();
    c.restore();
    c.fillStyle = '#7ee0d2'; c.font = `600 14px ${SANS}`; c.fillText('SCAN', 12, 24); c.fillText('12:04', w - 54, 24);
  });
}
function ultrasound(M) {
  const g = new Group();
  g.add(cyl(0.14, 0.15, 0.02, M.offwhite, 0, 0.01, 0, 32), cyl(0.016, 0.016, 0.3, M.steel, 0, 0.16, 0, 12));
  const cons = box(0.26, 0.03, 0.15, M.white, 0, 0.32, 0.02); cons.rotation.x = 0.15; g.add(cons);
  for (let i = 0; i < 6; i++) g.add(cyl(0.008, 0.008, 0.006, i === 2 ? M.coral : M.tealLt, -0.08 + i * 0.03, 0.34, 0.05, 10));
  const scr = new Group(); scr.position.set(0, 0.48, -0.04); scr.rotation.x = -0.12; g.add(scr);
  scr.add(box(0.29, 0.21, 0.02, M.white));
  const s = new Mesh(new PlaneGeometry(0.26, 0.18), new MeshBasicMaterial({ map: scanTex(), toneMapped: false })); s.position.z = 0.011; scr.add(s);
  scr.add(box(0.02, 0.06, 0.02, M.steel, 0, -0.12, -0.005));
  const pr = new Group(); pr.position.set(0.15, 0.3, 0.05); pr.rotation.z = -0.3; g.add(pr);
  pr.add(new Mesh(new CapsuleGeometry(0.018, 0.07, 6, 12), M.white), box(0.05, 0.02, 0.03, M.tealLt, 0, -0.055, 0));
  g.add(tube([[0.15, 0.25, 0.05], [0.18, 0.12, 0.08], [0.1, 0.08, 0.05], [0.04, 0.25, 0.0]], 0.006, M.dark));
  return g;
}
function family(M) {
  const g = new Group();
  const gm = new Group(); gm.position.set(-0.12, 0.0, 0.04); gm.rotation.y = 0.3; g.add(gm);
  const dev = new Mesh(new CapsuleGeometry(0.06, 0.1, 8, 16), M.white); dev.scale.z = 0.35; dev.position.y = 0.12; dev.rotation.x = -0.25; gm.add(dev);
  const scr = new Mesh(new PlaneGeometry(0.08, 0.06), screenTex((c, w, h) => {
    c.fillStyle = '#d9f2ec'; c.fillRect(0, 0, w, h);
    c.fillStyle = INK; c.font = `600 74px ${DISPLAY}`; c.textAlign = 'center'; c.fillText('108', w / 2, 100);
    c.font = `600 22px ${SANS}`; c.fillText('mg/dL', w / 2, 136);
  }));
  scr.position.set(0, 0.145, 0.022); scr.rotation.x = -0.25; gm.add(scr);
  gm.add(box(0.03, 0.03, 0.022, M.teal, 0, 0.09, 0.014).rotateX(-0.25));
  const strip = box(0.016, 0.06, 0.002, M.white, 0, 0.24, -0.03); strip.rotation.x = -0.25; gm.add(strip);
  const drop = new Mesh(lathe([[0, 0], [0.014, 0.006], [0.018, 0.018], [0.012, 0.032], [0, 0.05]], 20), red()); drop.position.set(-0.02, 0, 0.16); g.add(drop);
  const st = new Group(); st.position.set(0.08, 0, -0.02); g.add(st);
  const cp = cyl(0.05, 0.05, 0.022, M.chrome, 0.12, 0.011, 0.14, 28); st.add(cp);
  st.add(cyl(0.042, 0.042, 0.024, M.ink, 0.12, 0.012, 0.14, 28));
  const tm = std('#1f5f63', 0.45);
  st.add(tube([[0.12, 0.02, 0.1], [0.1, 0.06, 0.0], [0.02, 0.1, -0.05], [0.04, 0.22, -0.1], [0.1, 0.27, -0.1]], 0.009, tm));
  st.add(tube([[0.1, 0.27, -0.1], [0.04, 0.33, -0.1], [0.03, 0.4, -0.09]], 0.006, M.chrome), tube([[0.1, 0.27, -0.1], [0.17, 0.33, -0.1], [0.18, 0.4, -0.09]], 0.006, M.chrome));
  st.add(ball(0.012, M.dark, 0.03, 0.41, -0.085, 10), ball(0.012, M.dark, 0.18, 0.41, -0.085, 10));
  return g;
}
function otLamp(M) {
  const g = new Group();
  g.add(box(0.36, 0.02, 0.06, M.offwhite, 0, 0.01, 0), box(0.06, 0.02, 0.36, M.offwhite, 0, 0.01, 0));
  g.add(cyl(0.03, 0.04, 0.16, M.white, 0, 0.09, 0, 16));
  g.add(box(0.4, 0.04, 0.15, M.white, 0, 0.19, 0), box(0.42, 0.012, 0.16, std('#5aa7c9', 0.8), 0, 0.216, 0));
  g.add(box(0.1, 0.02, 0.12, M.white, -0.16, 0.232, 0));
  g.add(cyl(0.014, 0.014, 0.42, M.ink, -0.25, 0.21, -0.1, 10), box(0.28, 0.022, 0.022, M.ink, -0.12, 0.42, -0.1), box(0.022, 0.06, 0.022, M.ink, 0.02, 0.39, -0.1));
  const dome = new Mesh(lathe([[0.15, 0], [0.145, 0.02], [0.12, 0.05], [0.07, 0.07], [0, 0.075]], 36), std('#7cc8bd', 0.4, 0, { side: DoubleSide }));
  dome.position.set(0.02, 0.3, -0.06); dome.rotation.x = 0.35; g.add(dome);
  const lm = new MeshBasicMaterial({ color: '#fffbe6', toneMapped: false });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; const l = cyl(0.02, 0.02, 0.004, lm, 0.08 * Math.cos(a), 0.012, 0.08 * Math.sin(a), 16); dome.add(l); }
  dome.add(cyl(0.025, 0.025, 0.004, lm, 0, 0.012, 0, 16));
  const spot = new Mesh(new PlaneGeometry(0.3, 0.2), new MeshBasicMaterial({ map: tex(64, 64, (c, w, h) => { const r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,250,220,.7)'); r.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, toneMapped: false }));
  spot.rotation.x = -Math.PI / 2; spot.position.set(0.01, 0.223, 0); g.add(spot);
  return g;
}
function labRack(M) {
  const g = new Group();
  g.add(box(0.36, 0.012, 0.1, M.white, 0, 0.006, 0), box(0.36, 0.012, 0.1, M.white, 0, 0.12, 0));
  g.add(box(0.012, 0.12, 0.1, M.white, -0.18, 0.06, 0), box(0.012, 0.12, 0.1, M.white, 0.18, 0.06, 0));
  const glass = new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.9, thickness: 0.02, transparent: true, opacity: 0.6 });
  const cols = ['#d7383f', '#f2c14e', '#7d5fc4', '#3a8fd1', '#2fb07a'];
  const tubes = [];
  cols.forEach((c, i) => {
    const x = -0.14 + i * 0.07;
    const tg = new Group(); tg.position.set(x, 0.012, 0); g.add(tg);
    tg.add(cyl(0.02, 0.02, 0.2, glass, 0, 0.1, 0, 18));
    tg.add(cyl(0.017, 0.017, 0.1 + (i % 3) * 0.025, std(c, 0.3), 0, 0.05 + (i % 3) * 0.0125, 0, 16));
    tg.add(cyl(0.023, 0.023, 0.03, std(c, 0.5), 0, 0.21, 0, 18));
    tubes.push(tg);
  });
  const fl = new Group(); fl.position.set(0.3, 0, 0.06); g.add(fl);
  fl.add(new Mesh(lathe([[0, 0], [0.07, 0], [0.072, 0.01], [0.03, 0.12], [0.02, 0.13], [0.02, 0.18], [0.024, 0.185]], 32), glass));
  fl.add(new Mesh(lathe([[0, 0.004], [0.066, 0.004], [0.04, 0.08], [0, 0.08]], 32), std('#24b3a2', 0.2)));
  g.userData.anim = (t, r) => { tubes.forEach((tg, i) => { tg.position.y = 0.012 + (r ? 0 : Math.max(0, Math.sin(t * 2 - i * 0.7)) * 0.02); }); };
  return g;
}
function calmChair(M) {
  const g = new Group();
  const rug = new Mesh(new CylinderGeometry(0.3, 0.3, 0.006, 40), std('#e8e3f6', 1)); rug.position.y = 0.003; g.add(rug);
  const ch = new Group(); ch.position.set(-0.06, 0, 0); ch.rotation.y = 0.5; g.add(ch);
  const up = M.lilac;
  ch.add(box(0.26, 0.07, 0.24, up, 0, 0.13, 0.01), box(0.26, 0.26, 0.06, up, 0, 0.26, -0.11).rotateX(-0.12));
  ch.add(box(0.05, 0.13, 0.24, up, -0.15, 0.16, 0.0), box(0.05, 0.13, 0.24, up, 0.15, 0.16, 0.0));
  for (const [x, z] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]]) ch.add(cyl(0.008, 0.006, 0.09, M.wood, x, 0.045, z, 8));
  ch.add(box(0.12, 0.1, 0.03, M.coralLt, 0.03, 0.22, -0.06).rotateZ(0.2));
  const tb = new Group(); tb.position.set(0.22, 0, -0.04); g.add(tb);
  tb.add(cyl(0.075, 0.075, 0.012, M.wood, 0, 0.2, 0, 28), cyl(0.01, 0.01, 0.2, M.wood, 0, 0.1, 0, 8), cyl(0.05, 0.05, 0.008, M.wood, 0, 0.004, 0, 20));
  tb.add(box(0.05, 0.035, 0.035, M.white, -0.02, 0.224, 0.02), cyl(0.018, 0.016, 0.05, M.glass, 0.03, 0.231, -0.02, 14));
  g.add(at(plant(M, 1.8), 0.15, 0, -0.2));
  return g;
}
function physio(M) {
  const g = new Group();
  const b = ball(0.16, new MeshPhysicalMaterial({ color: '#21a596', roughness: 0.35, clearcoat: 0.5 }), -0.08, 0.16, -0.02, 32); g.add(b);
  const mat = cyl(0.05, 0.05, 0.3, M.coral, 0.12, 0.05, 0.16, 24); mat.rotation.z = Math.PI / 2; mat.rotation.y = 0.4; g.add(mat);
  const db = () => {
    const d = new Group();
    d.add(cyl(0.01, 0.01, 0.11, M.steel, 0, 0, 0, 10));
    d.add(cyl(0.03, 0.03, 0.03, M.ink, 0, 0.055, 0, 6), cyl(0.03, 0.03, 0.03, M.ink, 0, -0.055, 0, 6));
    d.rotation.z = Math.PI / 2; return d;
  };
  g.add(at(db(), 0.18, 0.03, -0.1, 0.3), at(db(), 0.25, 0.03, -0.02, 0.1));
  g.userData.anim = (t, r) => { b.position.y = 0.16 + (r ? 0 : Math.abs(Math.sin(t * 2.4)) * 0.03); b.scale.y = 1 - (r ? 0 : Math.max(0, 0.03 - Math.abs(Math.sin(t * 2.4)) * 0.2)); };
  return g;
}

const SCALE = { cardio: 1.05, ent: 1.35, ortho: 1.3, family: 1.25, psych: 1.0, gyn: 1.1, surgery: 1.15, lab: 1.25 };
const SPECS = ['cardio', 'paeds', 'ent', 'derma', 'ortho', 'gyn', 'family', 'surgery', 'lab', 'psych', 'physio'];
function specView(M, el) {
  const g = new Group();
  const make = { cardio: heartObj, paeds: teddy, ent: otoscope, derma: skinBlock, ortho: bone, gyn: ultrasound, family, surgery: otLamp, lab: labRack, psych: calmChair, physio };
  const disc = cyl(0.36, 0.38, 0.03, M.white, 0, 0.015, 0, 48); g.add(disc);
  g.add(new Mesh(new TorusGeometry(0.37, 0.006, 8, 64), M.teal).rotateX(Math.PI / 2).translateZ(-0.03));
  const objs = {};
  for (const k of SPECS) { const o = make[k](M); o.scale.multiplyScalar(SCALE[k] || 1.15); const w = new Group(); w.add(o); w.position.y = 0.03; w.visible = false; g.add(w); objs[k] = { w, o, s: 0 }; }
  let cur = null;
  return {
    group: g, fov: 26, margin: 1.12, elev: 0.38, look: 0.85, back: 0.4, spin: 0.35, size: { w: 0.8, h: 0.7 }, shadow: true,
    update(t, dt, v, reduced) {
      const k = SPECS.includes(el.dataset.spec) ? el.dataset.spec : 'cardio';
      if (cur === null) { cur = k; objs[k].s = 1; }
      cur = k;
      let busy = false;
      for (const [key, it] of Object.entries(objs)) {
        const tgt = key === k ? 1 : 0;
        it.s = reduced ? tgt : it.s + MathUtils.clamp(tgt - it.s, -dt * 5, dt * 3);
        it.w.visible = it.s > 0.01;
        const sc = tgt ? backOut(Math.min(1, it.s)) : it.s;
        it.w.scale.setScalar(Math.max(0.001, sc));
        it.w.position.y = 0.03 + (1 - it.s) * (tgt ? 0.25 : 0);
        it.w.rotation.y = (1 - it.s) * (tgt ? -1.4 : 1.4);
        if (Math.abs(tgt - it.s) > 0.003) busy = true;
        if (it.w.visible && it.o.userData.anim) it.o.userData.anim(t, reduced);
      }
      return busy;
    },
  };
}

/* ---------- facilities ---------- */

function ribTex() {
  return tex(256, 300, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b2a4a'); gr.addColorStop(1, '#061a30');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(220,240,255,.85)'; c.lineCap = 'round';
    c.lineWidth = 10; c.beginPath(); c.moveTo(w / 2, 40); c.lineTo(w / 2, 250); c.stroke();
    for (let i = 0; i < 8; i++) {
      const y = 70 + i * 22, s = 70 + Math.sin(i / 7 * Math.PI) * 26;
      c.lineWidth = 6;
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(w / 2 + d * 6, y); c.bezierCurveTo(w / 2 + d * s, y - 14, w / 2 + d * (s + 18), y + 20, w / 2 + d * (s - 6), y + 34); c.stroke(); }
    }
    c.lineWidth = 8; c.beginPath(); c.moveTo(60, 56); c.lineTo(w / 2 - 10, 46); c.moveTo(w - 60, 56); c.lineTo(w / 2 + 10, 46); c.stroke();
    c.fillStyle = 'rgba(160,210,255,.12)'; c.beginPath(); c.ellipse(w / 2 - 40, 150, 46, 90, 0, 0, 6.29); c.ellipse(w / 2 + 40, 150, 46, 90, 0, 0, 6.29); c.fill();
    c.fillStyle = '#7ee0d2'; c.font = `600 15px ${SANS}`; c.fillText('R', 16, 26);
  });
}
function xrayView(M) {
  const g = new Group();
  g.add(box(0.9, 0.02, 0.6, M.offwhite, 0.05, 0.01, 0.15));
  g.add(box(0.07, 0.62, 0.05, M.white, -0.2, 0.32, -0.08), box(0.12, 0.02, 0.12, M.grey, -0.2, 0.02, -0.08));
  const pan = new Group(); pan.position.set(-0.2, 0.36, -0.03); g.add(pan);
  pan.add(box(0.3, 0.36, 0.04, M.white));
  const pm = new MeshBasicMaterial({ map: ribTex(), toneMapped: false, color: new Color(0.55, 0.55, 0.55) });
  const p = new Mesh(new PlaneGeometry(0.25, 0.3), pm); p.position.z = 0.021; pan.add(p);
  pan.add(box(0.3, 0.02, 0.045, M.teal, 0, 0.19, 0));
  // tube stand
  g.add(box(0.06, 0.6, 0.06, M.white, 0.38, 0.3, 0.36), box(0.12, 0.02, 0.12, M.grey, 0.38, 0.02, 0.36));
  g.add(box(0.34, 0.04, 0.04, M.white, 0.24, 0.5, 0.36));
  const head = new Group(); head.position.set(0.08, 0.4, 0.36); g.add(head);
  head.add(box(0.14, 0.09, 0.11, M.offwhite, 0, 0.05, 0), cyl(0.04, 0.04, 0.16, M.white, 0, 0.05, 0, 20).rotateZ(Math.PI / 2));
  head.add(box(0.1, 0.07, 0.04, M.ink, 0, 0.0, -0.07), box(0.08, 0.05, 0.005, M.teal, 0, 0.0, -0.093));
  const beam = new Mesh(new CylinderGeometry(0.01, 0.12, 0.42, 4, 1, true), new MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }));
  beam.rotation.x = Math.PI / 2; beam.rotation.y = Math.PI / 4; beam.position.set(-0.06, 0.38, 0.15); beam.lookAt(-0.2, 0.36, -0.03); beam.rotateX(Math.PI / 2); g.add(beam);
  beam.position.set(-0.06, 0.38, 0.165);
  return {
    group: g, fov: 26, margin: 1.15, elev: 0.3, spin: 0, sway: 0.3, rot: 0.55, clamp: 0.9, shadow: true,
    update(t, dt, v, reduced) {
      const k = (t % 4) / 4;
      const f = reduced ? 1 : smooth(0.05, 0.12, k) * (1 - smooth(0.25, 0.6, k));
      const glow = reduced ? 1 : 0.55 + 0.45 * (smooth(0.08, 0.15, k) * (1 - smooth(0.4, 0.95, k)));
      pm.color.setScalar(glow);
      beam.material.opacity = f * 0.28;
      return false;
    },
  };
}
function ecgStrip() {
  const t = tex(512, 128, (c, w, h) => {
    c.fillStyle = '#071a1c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(126,224,210,.12)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#46f0c8'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath();
    const base = h * 0.6;
    for (let b = 0; b < 2; b++) {
      const o = b * 256;
      c.moveTo(o, base); c.lineTo(o + 40, base); c.quadraticCurveTo(o + 52, base - 14, o + 64, base);
      c.lineTo(o + 92, base); c.lineTo(o + 100, base + 10); c.lineTo(o + 112, base - 70); c.lineTo(o + 124, base + 22); c.lineTo(o + 132, base);
      c.lineTo(o + 160, base); c.quadraticCurveTo(o + 182, base - 22, o + 204, base); c.lineTo(o + 256, base);
    }
    c.stroke();
  });
  t.wrapS = RepeatWrapping;
  return t;
}
function ecgView(M) {
  const g = new Group();
  g.add(cyl(0.14, 0.15, 0.02, M.offwhite, 0, 0.01, 0, 5), cyl(0.016, 0.016, 0.34, M.steel, 0, 0.18, 0, 12));
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; g.add(ball(0.014, M.dark, 0.13 * Math.cos(a), 0.012, 0.13 * Math.sin(a), 8)); }
  const mon = new Group(); mon.position.set(0, 0.47, 0); mon.rotation.x = -0.08; g.add(mon);
  mon.add(box(0.46, 0.3, 0.05, M.white), box(0.46, 0.02, 0.052, M.teal, 0, -0.14, 0));
  const strip = ecgStrip();
  strip.repeat.x = 1;
  const s = new Mesh(new PlaneGeometry(0.3, 0.17), new MeshBasicMaterial({ map: strip, toneMapped: false })); s.position.set(-0.06, 0.02, 0.026); mon.add(s);
  const nums = new Mesh(new PlaneGeometry(0.1, 0.17), screenTex((c, w, h) => {
    c.fillStyle = '#071a1c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#46f0c8'; c.font = `600 20px ${SANS}`; c.fillText('HR', 12, 34);
    c.font = `600 60px ${DISPLAY}`; c.fillText('72', 12, 98);
    c.fillStyle = '#8fd3ff'; c.font = `600 20px ${SANS}`; c.fillText('SpO2', 12, 150);
    c.font = `600 48px ${DISPLAY}`; c.fillText('98', 12, 202);
    c.fillStyle = '#ffb36b'; c.font = `600 20px ${SANS}`; c.fillText('BP', 12, 250);
    c.font = `600 24px ${DISPLAY}`; c.fillText('120/80', 12, 288);
  }, 128, 320));
  nums.position.set(0.155, 0.02, 0.026); mon.add(nums);
  const led = ball(0.008, new MeshBasicMaterial({ color: CORAL, toneMapped: false }), 0.19, 0.125, 0.028, 8); mon.add(led);
  g.add(tube([[-0.2, 0.42, 0.0], [-0.28, 0.3, 0.08], [-0.22, 0.12, 0.14], [-0.05, 0.05, 0.2]], 0.006, M.dark));
  return {
    group: g, fov: 26, margin: 1.15, elev: 0.25, look: 0.95, spin: 0, sway: 0.3, rot: -0.35, clamp: 0.8, shadow: true,
    update(t, dt, v, reduced) {
      strip.offset.x = reduced ? 0 : t * 0.42;
      led.visible = reduced ? true : (t * 1.2 % 1) < 0.2;
      return false;
    },
  };
}
function pharmaView(M) {
  const g = new Group();
  const bt = new Group(); bt.position.set(-0.12, 0, -0.04); g.add(bt);
  bt.add(new Mesh(lathe([[0, 0], [0.075, 0], [0.08, 0.01], [0.08, 0.16], [0.06, 0.185], [0.045, 0.19], [0.045, 0.205], [0, 0.205]], 36), new MeshPhysicalMaterial({ color: '#b86a1e', roughness: 0.12, transmission: 0.25, thickness: 0.08 })));
  bt.add(cyl(0.055, 0.055, 0.05, M.white, 0, 0.225, 0, 32));
  for (let i = 0; i < 10; i++) bt.add(box(0.003, 0.045, 0.006, M.offwhite, 0.055 * Math.cos(i / 10 * 6.28), 0.225, 0.055 * Math.sin(i / 10 * 6.28)).rotateY(-i / 10 * 6.28));
  const lab = new Mesh(new CylinderGeometry(0.0815, 0.0815, 0.09, 36, 1, true, -0.9, 1.8), new MeshStandardMaterial({ map: tex(256, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = TEAL; c.fillRect(0, 0, w, 26);
    c.fillStyle = INK; c.font = `600 40px ${DISPLAY}`; c.textAlign = 'center'; c.fillText('Rx', w / 2, 78);
    c.font = `500 18px ${SANS}`; c.fillText('1 tablet after food', w / 2, 110);
  }), roughness: 0.7 }));
  lab.position.y = 0.09; bt.add(lab);
  const bl = new Group(); bl.position.set(0.14, 0.008, 0.1); bl.rotation.y = -0.4; g.add(bl);
  bl.add(box(0.22, 0.006, 0.12, M.chrome));
  const dm = new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, transmission: 0.6, thickness: 0.01, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const d = ball(0.016, dm, -0.08 + i * 0.04, 0.003, -0.025 + j * 0.05, 14); d.scale.set(1, 0.5, 1.5); bl.add(d);
    const p = ball(0.012, (i + j) % 3 ? M.white : M.coralLt, -0.08 + i * 0.04, 0.004, -0.025 + j * 0.05, 12); p.scale.set(1, 0.5, 1.4); if (i < 4 || j < 1) bl.add(p);
  }
  const caps = [];
  [[0.12, 0.08, -0.12, '#ff6b57'], [0.04, 0.05, 0.2, '#0e8a7e'], [0.22, 0.04, -0.02, '#f2c14e'], [-0.02, 0.25, 0.08, '#7d5fc4']].forEach(([x, y, z, c], i) => {
    const cg = new Group(); cg.position.set(x, y, z); g.add(cg);
    cg.add(new Mesh(new CapsuleGeometry(0.018, 0.04, 6, 14), M.white));
    const half = new Group(); half.add(cyl(0.0185, 0.0185, 0.032, std(c, 0.35), 0, 0.016, 0, 14), ball(0.0185, std(c, 0.35), 0, 0.032, 0, 14)); cg.add(half);
    cg.rotation.set(i, i * 2, 1.2); caps.push(cg);
  });
  return {
    group: g, fov: 26, margin: 1.2, elev: 0.45, spin: 0.25, sway: 0, shadow: true,
    update(t, dt, v, reduced) {
      if (!reduced) caps.forEach((c, i) => { c.rotation.x += dt * (0.5 + i * 0.2); c.rotation.z += dt * 0.3; c.position.y = [0.08, 0.05, 0.04, 0.25][i] + 0.05 + Math.sin(t * 1.4 + i * 1.7) * 0.025; });
      return false;
    },
  };
}

/* ---------- token machine: prints a token after the demo booking ---------- */

function ticketTex(tok) {
  return tex(200, 280, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = TEAL; c.fillRect(0, 0, w, 40);
    c.fillStyle = '#fff'; c.font = `700 20px ${SANS}`; c.textAlign = 'center'; c.fillText(BRAND, w / 2, 28);
    c.fillStyle = '#5a7074'; c.font = `600 18px ${SANS}`; c.fillText('YOUR TOKEN', w / 2, 86);
    c.fillStyle = INK; c.font = `600 70px ${DISPLAY}`; c.fillText(tok, w / 2, 166);
    c.strokeStyle = '#cfdedb'; c.setLineDash([6, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(16, 200); c.lineTo(w - 16, 200); c.stroke();
    c.fillStyle = '#5a7074'; c.font = `500 16px ${SANS}`; c.fillText('Please wait to be called', w / 2, 236);
    c.fillStyle = CORAL; c.fillRect(w / 2 - 30, 254, 60, 6);
  });
}
function tokenView(M, el) {
  const g = new Group();
  g.add(box(0.3, 0.04, 0.22, M.ink, 0, 0.02, 0));
  g.add(box(0.24, 0.5, 0.16, M.white, 0, 0.29, 0), box(0.245, 0.04, 0.165, M.teal, 0, 0.52, 0));
  const scrM = new MeshBasicMaterial({ toneMapped: false });
  const drawScr = (tok) => {
    scrM.map?.dispose();
    scrM.map = tex(240, 160, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0e8a7e'); gr.addColorStop(1, '#0a5e57');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.textAlign = 'center';
      if (tok) { c.font = `600 22px ${SANS}`; c.fillText('Booked. Your token', w / 2, 58); c.font = `600 54px ${DISPLAY}`; c.fillText(tok, w / 2, 120); }
      else { c.font = `600 30px ${DISPLAY}`; c.fillText('Welcome', w / 2, 72); c.font = `500 20px ${SANS}`; c.fillText('Book online, skip the queue', w / 2, 110); }
    });
    scrM.needsUpdate = true;
  };
  drawScr('');
  const scr = new Mesh(new PlaneGeometry(0.19, 0.127), scrM); scr.position.set(0, 0.4, 0.081); g.add(scr);
  g.add(box(0.14, 0.018, 0.02, M.dark, 0, 0.25, 0.08));
  g.add(cyl(0.02, 0.02, 0.01, M.coral, 0.07, 0.3, 0.081, 16).rotateX(Math.PI / 2));
  const tkM = new MeshStandardMaterial({ roughness: 0.8 });
  const tk = new Group(); tk.position.set(0, 0.25, 0.085); g.add(tk);
  const paper = new Mesh(new PlaneGeometry(0.1, 0.14), tkM); tk.add(paper);
  let seen = el.dataset.ring || '0', ringT = -9, tokCur = '';
  const setTok = (tk2) => { tkM.map?.dispose(); tkM.map = ticketTex(tk2); tkM.needsUpdate = true; };
  setTok('A-00');
  return {
    group: g, fov: 26, margin: 1.15, elev: 0.25, look: 0.9, spin: 0, sway: 0.25, rot: -0.35, clamp: 0.8, shadow: true,
    update(t, dt, v, reduced) {
      const now = performance.now() / 1000;
      if ((el.dataset.ring || '0') !== seen) {
        seen = el.dataset.ring; ringT = now;
        if (el.dataset.token && el.dataset.token !== tokCur) { tokCur = el.dataset.token; setTok(tokCur); drawScr(tokCur); }
      }
      const k = now - ringT;
      const out = reduced ? (k < 30 ? 1 : 0) : smooth(0.1, 1.1, k);
      tk.visible = out > 0.01;
      const len = 0.14 * out;
      paper.scale.y = Math.max(0.001, out);
      paper.position.y = -len / 2;
      tk.rotation.x = -1.15 + out * 0.5;
      tk.position.z = 0.09;
      return !reduced && k < 1.4;
    },
  };
}

/* ---------- registry ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    spec: (el) => specView(M, el),
    xray: () => xrayView(M),
    ecg: () => ecgView(M),
    pharma: () => pharmaView(M),
    token: (el) => tokenView(M, el),
  };
}
