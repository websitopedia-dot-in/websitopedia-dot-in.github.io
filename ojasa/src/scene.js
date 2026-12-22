/*
 * Ojasa Fitness Club (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The squat rack and barbell, the bumper
 * plates, the dumbbells, kettlebells, spin bike, yoga mats, aerobic step,
 * the gym floor plan, the member card and the meal box are all built in code;
 * the rack's LED counter, the tablet plan and the card face are drawn on 2D
 * canvases. There are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-load (hero), data-zone
 * (floor plan) or data-plan (member card).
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
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, CapsuleGeometry,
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

const DISPLAY = '"Anton", Impact, sans-serif';
const SANS = '"Barlow", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A dark gym hall with bright strip lights, for the metal, rubber and paint.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: 0x0c0d0f, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(8, 4, [0, 5.8, 0], [0, 0, 0], 0xffffff, 3.2);          // top soft box
  panel(1.2, 7, [-6, 1.5, 2], [0, 0, 0], 0xfff4e0, 5.5);       // left strip
  panel(1.2, 7, [6, 1.5, -1], [0, 0, 0], 0xffffff, 5.0);       // right strip
  panel(6, 0.9, [0, 0.6, 7], [0, 0, 0], 0xffffff, 3.5);        // front low strip
  panel(4, 3, [-3, 2.5, -8], [0, 0, 0], 0xffcf8a, 2.2);        // warm card
  panel(3, 3, [5, -1, 5], [0, 0, 0], 0x9fd0ff, 2.0);           // cool card
  panel(1.5, 1.5, [-5, -2, -4], [0, 0, 0], 0xff9fd8, 1.6);     // pink card (diamond fire)
  panel(1.5, 1.5, [3, 3, 7], [0, 0, 0], 0xb8ffd8, 1.4);        // green card
  const floor = new Mesh(new PlaneGeometry(20, 20), new MeshBasicMaterial({ color: 0x2a2620 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -5.9; s.add(floor);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.012).texture;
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
  const hemi = new HemisphereLight(0xf4f1ec, 0x3a4458, 0.6);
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
    grd.addColorStop(0, 'rgba(8,10,12,0.45)');
    grd.addColorStop(0.45, 'rgba(8,10,12,0.16)');
    grd.addColorStop(1, 'rgba(8,10,12,0)');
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
    chrome: metal('#eef0f2', 0.08),
    steel: metal('#c9cdd2', 0.32),
    knurl: metal('#a9aeb4', 0.55),
    steelDk: metal('#5d636a', 0.38),
    frame: std('#1b1e22', 0.38, 0.55),
    frameLt: std('#2c3035', 0.42, 0.5),
    rubber: std('#16181b', 0.85),
    rubberLt: std('#2b2e33', 0.9),
    floor: std('#25282c', 0.95),
    tile: std('#33373c', 0.92),
    leather: new MeshPhysicalMaterial({ color: '#141518', roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.5 }),
    volt: std('#c6f432', 0.42, 0.05),
    voltGlow: glow('#c6f432', 1.4),
    cyan: std('#35d0e0', 0.4, 0.05),
    cyanGlow: glow('#35d0e0', 1.5),
    white: std('#eef0ec', 0.55),
    wood: std('#b9864f', 0.62),
    woodDk: std('#7d5530', 0.7),
    cork: std('#c99a62', 0.95),
    mat: std('#1fa6a0', 0.85),
    matLt: std('#c6f432', 0.85),
    red: std('#d8342c', 0.62),
    blue: std('#2a6fdb', 0.62),
    yellow: std('#f2c230', 0.62),
    green: std('#2fa84f', 0.62),
    pink: std('#ef5f8f', 0.5),
    screen: new MeshStandardMaterial({ color: '#0c1416', emissive: '#35d0e0', emissiveIntensity: 0.35, roughness: 0.3 }),
    glass: new MeshPhysicalMaterial({ color: '#dff4f6', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    plastic: new MeshPhysicalMaterial({ color: '#f4f6f3', roughness: 0.25, transparent: true, opacity: 0.6, clearcoat: 0.6 }),
    rope: std('#2b2f35', 0.95),
    rice: std('#f6f3ea', 0.8),
    dal: std('#e9a72c', 0.5),
    leaf: std('#4f9a36', 0.7),
    tomato: std('#d73a2a', 0.45),
    apple: new MeshPhysicalMaterial({ color: '#c8262e', roughness: 0.35, clearcoat: 0.8 }),
    roti: std('#d9a96a', 0.9),
  };
}

/* ---------- small builders ---------- */

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 24) {
  const m = new Mesh(new CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
// A cylinder lying along the x axis.
function xcyl(r, len, mat, x = 0, y = 0, z = 0, seg = 32) {
  const m = new Mesh(new CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2), mat);
  m.position.set(x, y, z);
  return m;
}
function ball(r, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new Mesh(new SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), mat);
  m.position.set(x, y, z);
  return m;
}
function tube(points, r, mat, seg = 40) {
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => V(...p))), seg, r, 10, false), mat);
}
function setAt(inst, i, pos, quat, s) {
  tmp.position.copy(pos);
  if (quat) tmp.quaternion.copy(quat); else tmp.quaternion.identity();
  if (typeof s === 'number') tmp.scale.setScalar(s); else tmp.scale.copy(s || V(1, 1, 1));
  tmp.updateMatrix();
  inst.setMatrixAt(i, tmp.matrix);
}
const loop = (t, period) => ((t % period) + period) % period;
const ease = (x) => x * x * (3 - 2 * x);

// A hex dumbbell lying along x, resting on the floor.
function dumbbell(M, len = 0.34, r = 0.062, band = M.volt) {
  const g = new Group();
  const y = r * 0.87;
  g.add(xcyl(0.016, len, M.chrome, 0, y, 0, 16));
  for (const s of [-1, 1]) {
    const head = new Mesh(new CylinderGeometry(r, r, 0.085, 6).rotateZ(Math.PI / 2), M.rubber);
    head.rotation.x = Math.PI / 6;
    head.position.set(s * (len / 2 - 0.02), y, 0);
    g.add(head);
    const b = new Mesh(new CylinderGeometry(r * 0.72, r * 0.72, 0.012, 24).rotateZ(Math.PI / 2), band);
    b.position.set(s * (len / 2 - 0.068), y, 0);
    g.add(b);
  }
  return g;
}
// A cast-iron kettlebell.
function kettlebell(M, s = 1, band = M.volt) {
  const g = new Group();
  const body = ball(0.11, M.rubber, 0, 0.11, 0, 28);
  body.scale.y = 0.93;
  g.add(body);
  g.add(cyl(0.07, 0.07, 0.012, M.rubber, 0, 0.006, 0, 28));
  const h = new Mesh(new TorusGeometry(0.068, 0.017, 10, 28, Math.PI), M.rubber);
  h.position.y = 0.19;
  g.add(h);
  for (const x of [-0.068, 0.068]) g.add(cyl(0.017, 0.017, 0.04, M.rubber, x, 0.175, 0, 10));
  const ring = new Mesh(new TorusGeometry(0.107, 0.006, 6, 40), band);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.12;
  g.add(ring);
  g.scale.setScalar(s);
  return g;
}
// A flat bench with a padded top.
function bench(M, len = 1.1) {
  const g = new Group();
  const pad = box(0.28, 0.07, len, M.leather, 0, 0.44, 0);
  g.add(pad);
  g.add(box(0.06, 0.06, len * 0.85, M.frame, 0, 0.38, 0));
  for (const z of [-len * 0.4, len * 0.4]) {
    g.add(box(0.05, 0.36, 0.05, M.frame, 0, 0.2, z));
    g.add(box(0.42, 0.04, 0.07, M.frame, 0, 0.02, z));
    for (const x of [-0.2, 0.2]) g.add(box(0.05, 0.03, 0.08, M.rubber, x, 0.015, z));
  }
  return g;
}
// A rubber bumper plate standing on its edge, axis along x.
const PLATE = {
  25: { mat: 'red', t: 0.066 },
  20: { mat: 'blue', t: 0.056 },
  15: { mat: 'yellow', t: 0.046 },
  10: { mat: 'green', t: 0.036 },
  5: { mat: 'white', t: 0.03 },
};
function plate(M, kg, r = 0.225) {
  const g = new Group();
  const { mat, t } = PLATE[kg];
  g.add(xcyl(r, t, M[mat], 0, 0, 0, 56));
  for (const s of [-1, 1]) {
    const lip = new Mesh(new RingGeometry(r * 0.78, r * 0.86, 56), M.rubberLt);
    lip.rotation.y = s * Math.PI / 2; lip.position.x = s * (t / 2 + 0.0008);
    g.add(lip);
    const hub = new Mesh(new RingGeometry(0.026, 0.06, 32), M.chrome);
    hub.rotation.y = s * Math.PI / 2; hub.position.x = s * (t / 2 + 0.0012);
    g.add(hub);
  }
  return g;
}

// A canvas texture that can be redrawn.
function liveTex(w, h, draw) {
  const t = tex(w, h, draw);
  t.redraw = (...a) => { const c = t.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); t.needsUpdate = true; };
  return t;
}

/* ---------- hero: barbell on a squat rack, loaded with bumper plates ---------- */

// Plates on each side for each load, from the inside out.
const LOADS = { 20: [], 60: [20], 100: [25, 15], 140: [25, 25, 10] };

function hero(M, el) {
  const g = new Group();
  // rubber floor with a lifting platform
  g.add(box(3.0, 0.04, 1.9, M.floor, 0, 0.02, 0.1));
  g.add(box(1.0, 0.012, 1.86, M.wood, 0, 0.046, 0.1));
  for (const x of [-0.5, 0.5]) g.add(box(0.012, 0.014, 1.86, M.volt, x, 0.047, 0.1));
  const F = 0.04;
  // rack
  for (const x of [-0.55, 0.55]) {
    g.add(box(0.075, 2.05, 0.075, M.frame, x, F + 1.025, -0.15));
    g.add(box(0.075, 0.075, 1.0, M.frame, x, F + 0.04, 0.05));
    for (const z of [-0.42, 0.5]) g.add(box(0.11, 0.02, 0.11, M.rubber, x, F + 0.01, z));
    // holes up the front face
    for (let i = 0; i < 16; i++) g.add(box(0.02, 0.02, 0.004, M.rubber, x, F + 0.45 + i * 0.09, -0.11));
    // J-hooks and safety arms
    g.add(box(0.06, 0.1, 0.18, M.frameLt, x, F + 1.29, -0.03));
    g.add(box(0.06, 0.03, 0.04, M.volt, x, F + 1.36, 0.055));
    g.add(box(0.06, 0.05, 0.62, M.frameLt, x, F + 0.78, 0.16));
    g.add(box(0.062, 0.052, 0.06, M.volt, x, F + 0.78, 0.47));
  }
  g.add(box(1.17, 0.075, 0.075, M.frame, 0, F + 2.05, -0.15));
  g.add(box(1.17, 0.06, 0.06, M.frame, 0, F + 0.08, -0.15));
  // LED counter on the top bar
  const led = liveTex(512, 160, (c, w, h, n = 20) => {
    c.fillStyle = '#07090a'; c.fillRect(0, 0, w, h);
    c.font = `92px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#c6f432'; c.shadowColor = '#c6f432'; c.shadowBlur = 18;
    c.fillText(`${n} KG`, w / 2, h / 2 + 4);
  });
  const panel = new Mesh(new PlaneGeometry(0.5, 0.156), new MeshBasicMaterial({ map: led, toneMapped: false }));
  panel.position.set(0, F + 1.9, -0.106);
  g.add(box(0.54, 0.19, 0.04, M.frameLt, 0, F + 1.9, -0.13), panel);

  // barbell
  const bar = new Group();
  bar.position.set(0, F + 1.395, 0.02);
  bar.add(xcyl(0.0145, 1.36, M.knurl, 0, 0, 0, 16));
  for (const s of [-1, 1]) {
    bar.add(xcyl(0.034, 0.03, M.chrome, s * 0.695, 0, 0));
    bar.add(xcyl(0.026, 0.43, M.chrome, s * 0.925, 0, 0));
    bar.add(xcyl(0.029, 0.012, M.steel, s * 1.143, 0, 0));
  }
  g.add(bar);
  // every plate a load can use, per side
  const plates = [];
  for (const [load, list] of Object.entries(LOADS)) {
    for (const s of [-1, 1]) {
      let x = 0.712;
      list.forEach((k) => {
        const p = plate(M, k);
        const t = PLATE[k].t;
        p.userData = { load: +load, side: s, at: x + t / 2, p: 0 };
        x += t + 0.002;
        p.visible = false;
        p.scale.setScalar(0.001);
        bar.add(p);
        plates.push(p);
      });
    }
  }
  // spring collars
  const collars = [-1, 1].map((s) => {
    const c = new Group();
    c.add(new Mesh(new TorusGeometry(0.032, 0.008, 8, 28).rotateY(Math.PI / 2), M.volt));
    c.add(xcyl(0.006, 0.06, M.volt, 0, 0.05, 0, 8));
    c.userData.s = s;
    bar.add(c);
    return c;
  });
  // floor kit
  const d1 = dumbbell(M); d1.position.set(-1.05, F, 0.62); d1.rotation.y = 0.4; g.add(d1);
  const d2 = dumbbell(M); d2.position.set(-1.12, F, 0.84); d2.rotation.y = 0.25; g.add(d2);
  const kb = kettlebell(M, 1.15); kb.position.set(1.05, F, 0.66); kb.rotation.y = -0.5; g.add(kb);
  const lean = plate(M, 20); lean.position.set(1.12, F + 0.22, -0.32); lean.rotation.z = 0.12; lean.rotation.y = 0.35; g.add(lean);

  let shown = -1;
  return {
    group: g, rot: -0.38, spin: 0, clamp: 0.6, sway: 0.25, fov: 26, margin: 1.04, elev: 0.18, look: 0.8, back: 0.2, shadow: true,
    update(t, dt) {
      const load = +(el.dataset.load || 20);
      if (load !== shown) { shown = load; led.redraw(load); }
      let busy = false;
      for (const s of [-1, 1]) {
        const mine = plates.filter((p) => p.userData.side === s);
        const out = mine.some((p) => p.userData.load !== load && p.userData.p > 0.05);
        mine.forEach((p) => {
          const u = p.userData;
          const want = u.load === load ? (out ? 0 : 1) : 0;
          const k = want ? dt * 2.6 : dt * 4.5;
          u.p = reduce ? want : MathUtils.clamp(u.p + Math.sign(want - u.p) * k, 0, 1);
          if (u.p !== want) busy = true;
          const e = ease(u.p);
          p.visible = u.p > 0.002;
          p.scale.setScalar(MathUtils.lerp(0.6, 1, e));
          p.position.x = s * MathUtils.lerp(1.45, u.at, e);
        });
        let w = 0.712;
        LOADS[load].forEach((k) => { w += PLATE[k].t + 0.002; });
        const c = collars.find((q) => q.userData.s === s);
        const cx = s * (w + 0.012);
        c.position.x += (cx - c.position.x) * Math.min(1, dt * 3);
        if (reduce) c.position.x = cx;
        c.rotation.x = s * 0.6;
      }
      return busy;
    },
  };
}

/* ---------- the programs ---------- */

function pWeights(M) {
  const g = new Group();
  g.add(box(1.7, 0.03, 1.4, M.floor, 0, 0.015, 0));
  const b = bench(M, 1.05); b.position.set(0, 0.03, 0); b.rotation.y = 0.15; g.add(b);
  const d1 = dumbbell(M, 0.34, 0.066); d1.position.set(-0.45, 0.03, 0.3); d1.rotation.y = 1.3; g.add(d1);
  const d2 = dumbbell(M, 0.34, 0.066); d2.position.set(-0.55, 0.03, -0.05); d2.rotation.y = 1.45; g.add(d2);
  // a small stack of plates lying flat
  let y = 0.03;
  for (const [k, r] of [[25, 0.225], [20, 0.225], [10, 0.2], [5, 0.16]]) {
    const p = plate(M, k, r); p.rotation.z = Math.PI / 2; y += PLATE[k].t / 2; p.position.set(0.52, y, -0.3); p.rotation.x = k * 0.1; y += PLATE[k].t / 2 + 0.002; g.add(p);
  }
  return { group: g, rot: 0.6, spin: 0.3, fov: 28, elev: 0.42, shadow: true };
}

function pHiit(M) {
  const g = new Group();
  g.add(box(1.9, 0.03, 1.4, M.floor, 0, 0.015, 0));
  // plyo box
  const pb = new Group();
  pb.add(box(0.6, 0.5, 0.5, M.wood, 0, 0.25, 0));
  for (const y of [0.005, 0.495]) for (const z of [-0.245, 0.245]) pb.add(box(0.61, 0.012, 0.012, M.woodDk, 0, y, z));
  pb.add(box(0.2, 0.06, 0.004, M.woodDk, 0, 0.36, 0.252));
  pb.position.set(-0.45, 0.03, -0.2); pb.rotation.y = 0.3;
  g.add(pb);
  const kb = kettlebell(M, 1.1); kb.position.set(-0.45, 0.53, -0.2); g.add(kb);
  const kb2 = kettlebell(M, 0.85, M.cyan); kb2.position.set(0.05, 0.03, 0.35); kb2.rotation.y = 0.8; g.add(kb2);
  // battle rope from an anchor post, waving
  g.add(cyl(0.05, 0.06, 0.32, M.frame, 0.72, 0.19, -0.45, 20));
  g.add(new Mesh(new TorusGeometry(0.06, 0.014, 8, 24).rotateX(Math.PI / 2), M.volt).translateX(0.72).translateY(0.3).translateZ(-0.45));
  const N = 110;
  const rope = new InstancedMesh(new SphereGeometry(0.034, 10, 8), M.rope, N * 2);
  g.add(rope);
  const ends = [-1, 1].map((s) => {
    const h = cyl(0.03, 0.03, 0.14, M.volt);
    h.rotation.z = Math.PI / 2;
    g.add(h);
    return h;
  });
  const lay = (t) => {
    for (let side = 0; side < 2; side++) {
      const s = side ? 1 : -1;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const x = 0.72 - u * 1.25;
        const z = -0.45 + u * (0.95 + s * 0.12) + s * 0.04;
        const amp = 0.09 * u;
        const y = 0.064 + Math.max(0, Math.sin(u * 12 - t * 7 + side * 1.8)) * amp + amp * 0.3;
        setAt(rope, side * N + i, V(x, y, z), null, 1);
        if (i === N - 1) ends[side].position.set(x - 0.06, y, z);
      }
    }
    rope.instanceMatrix.needsUpdate = true;
  };
  lay(0);
  return {
    group: g, rot: 0.45, spin: 0.25, fov: 28, elev: 0.42, shadow: true,
    update(t) { if (!reduce) lay(t); return false; },
  };
}

function pCycle(M) {
  const g = new Group();
  g.add(box(1.6, 0.03, 1.0, M.floor, 0, 0.015, 0));
  const B = new Group();
  // feet
  B.add(box(0.12, 0.05, 0.58, M.frame, -0.48, 0.055, 0));
  B.add(box(0.12, 0.05, 0.58, M.frame, 0.42, 0.055, 0));
  for (const x of [-0.48, 0.42]) for (const z of [-0.26, 0.26]) B.add(cyl(0.03, 0.03, 0.025, M.rubber, x, 0.018, z, 12));
  // main frame tubes
  B.add(tube([[-0.48, 0.08, 0], [-0.3, 0.32, 0], [0, 0.42, 0], [0.42, 0.08, 0]], 0.034, M.frame, 30));
  B.add(tube([[-0.05, 0.4, 0], [-0.15, 0.7, 0], [-0.2, 0.86, 0]], 0.03, M.frame, 20));
  B.add(tube([[0.12, 0.3, 0], [0.32, 0.72, 0], [0.36, 0.95, 0]], 0.032, M.frame, 20));
  // saddle
  const seat = new Mesh(new SphereGeometry(0.09, 20, 12), M.leather);
  seat.scale.set(1.5, 0.35, 0.9); seat.position.set(-0.22, 0.9, 0); B.add(seat);
  // handlebars
  B.add(tube([[0.36, 0.96, -0.2], [0.42, 1.0, -0.2], [0.42, 1.0, 0.2], [0.36, 0.96, 0.2]], 0.017, M.rubber, 30));
  B.add(xcyl(0.016, 0.1, M.frame, 0.36, 0.96, 0, 12).rotateY(Math.PI / 2));
  const con = box(0.12, 0.08, 0.16, M.frameLt, 0.47, 1.04, 0); con.rotation.z = -0.5; B.add(con);
  const scr = new Mesh(new PlaneGeometry(0.13, 0.065), M.screen); scr.position.set(0.5, 1.07, 0); scr.rotation.set(0, Math.PI / 2, 0); scr.rotateX(-0.5); B.add(scr);
  // flywheel with a lime guard
  const fly = new Group();
  fly.add(new Mesh(new CylinderGeometry(0.2, 0.2, 0.04, 48).rotateX(Math.PI / 2), M.chrome));
  for (let i = 0; i < 5; i++) { const s = box(0.012, 0.36, 0.044, M.steelDk); s.rotation.z = i * Math.PI / 5; fly.add(s); }
  fly.position.set(0.3, 0.3, 0);
  B.add(fly);
  const guard = new Mesh(new TorusGeometry(0.21, 0.02, 8, 40, Math.PI * 1.1), M.volt);
  guard.position.set(0.3, 0.3, 0); guard.rotation.z = 0.4; B.add(guard);
  // crank and pedals
  const crank = new Group();
  crank.position.set(0, 0.36, 0);
  crank.add(xcyl(0.05, 0.03, M.steelDk, 0, 0, 0).rotateY(Math.PI / 2));
  const pedals = [];
  for (const s of [-1, 1]) {
    const arm = box(0.03, 0.17, 0.016, M.steel, 0, s * 0.07, s * 0.07);
    crank.add(arm);
    const ped = box(0.1, 0.02, 0.07, M.rubber, 0, s * 0.15, s * 0.12);
    crank.add(ped); pedals.push(ped);
  }
  B.add(crank);
  B.add(box(0.025, 0.025, 0.2, M.frameLt, 0.15, 0.33, 0).rotateZ(-0.6));
  B.rotation.y = Math.PI / 2 - 0.4;
  g.add(B);
  return {
    group: g, rot: -0.6, spin: 0.28, fov: 28, elev: 0.3, shadow: true,
    update(t) {
      if (reduce) return false;
      crank.rotation.z = -t * 5;
      pedals.forEach((p) => { p.rotation.z = t * 5; });
      fly.rotation.z = -t * 14;
      return false;
    },
  };
}

function pYoga(M) {
  const g = new Group();
  g.add(box(1.8, 0.03, 1.4, M.floor, 0, 0.015, 0));
  const mat = box(0.62, 0.008, 1.7, M.mat, -0.1, 0.034, 0); mat.rotation.y = 0.12; g.add(mat);
  const roll = cyl(0.07, 0.07, 0.62, M.matLt, 0.55, 0.1, -0.35, 32); roll.rotation.z = Math.PI / 2; roll.rotation.y = 0.5; g.add(roll);
  const spiral = new Mesh(new RingGeometry(0.02, 0.068, 32), M.rubberLt); spiral.position.set(0.55 + Math.cos(0.5) * 0.311, 0.1, -0.35 - Math.sin(0.5) * 0.311); spiral.rotation.y = Math.PI / 2 + 0.5; g.add(spiral);
  for (const [x, z, ry, up] of [[0.55, 0.25, 0.3, 0], [0.62, 0.48, -0.2, 1]]) {
    const b = box(0.23, 0.08, 0.15, M.cork, x, 0.03 + (up ? 0.115 : 0.04), z);
    if (up) b.rotation.z = Math.PI / 2;
    b.rotation.y = ry; g.add(b);
  }
  // strap and bottle
  g.add(tube([[-0.25, 0.042, 0.55], [-0.05, 0.042, 0.62], [0.12, 0.042, 0.52], [0.06, 0.042, 0.4], [-0.18, 0.042, 0.45]], 0.008, M.cyan, 40));
  const bottle = new Group();
  bottle.add(cyl(0.045, 0.045, 0.24, M.cyan, 0, 0.12, 0, 24));
  bottle.add(cyl(0.025, 0.04, 0.03, M.white, 0, 0.255, 0, 20));
  bottle.position.set(-0.62, 0.03, -0.5);
  g.add(bottle);
  // a small plant
  g.add(cyl(0.09, 0.07, 0.16, M.white, -0.65, 0.11, 0.48, 24));
  const r = rng(4);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.28, h = 0.18 + r() * 0.12;
    const l = new Mesh(new SphereGeometry(0.05, 10, 8), M.leaf);
    l.scale.set(0.4, 1.4, 0.15);
    l.position.set(-0.65 + Math.cos(a) * 0.05, 0.19 + h * 0.6, 0.48 + Math.sin(a) * 0.05);
    l.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
    g.add(l);
  }
  return { group: g, rot: 0.5, spin: 0.22, fov: 28, elev: 0.55, shadow: true };
}

function pAerobics(M) {
  const g = new Group();
  g.add(box(1.8, 0.03, 1.3, M.floor, 0, 0.015, 0));
  // aerobic step with risers
  const st = new Group();
  st.add(box(0.95, 0.05, 0.38, M.rubberLt, 0, 0.16, 0));
  for (let i = 0; i < 9; i++) st.add(box(0.9, 0.006, 0.012, M.rubber, 0, 0.188, -0.16 + i * 0.04));
  for (const x of [-0.36, 0.36]) {
    st.add(box(0.16, 0.07, 0.4, M.volt, x, 0.1, 0));
    st.add(box(0.18, 0.06, 0.42, M.volt, x, 0.035, 0));
  }
  st.position.set(-0.15, 0.03, 0.1); st.rotation.y = 0.15;
  g.add(st);
  for (const [x, z, ry] of [[-0.25, 0.48, 0.3], [-0.02, 0.5, 0.1]]) {
    const d = new Group();
    d.add(xcyl(0.014, 0.12, M.pink, 0, 0.035, 0, 12));
    for (const s of [-1, 1]) { const h = ball(0.035, M.pink, s * 0.07, 0.035, 0, 16); h.scale.x = 0.8; d.add(h); }
    d.position.set(x, 0.03, z); d.rotation.y = ry; g.add(d);
  }
  // speaker with a pulsing cone
  const sp = new Group();
  sp.add(box(0.34, 0.5, 0.3, M.frame, 0, 0.25, 0));
  const cone = new Mesh(new CircleGeometry(0.12, 40), M.rubberLt); cone.position.set(0, 0.2, 0.151); sp.add(cone);
  const rim = new Mesh(new RingGeometry(0.12, 0.135, 40), M.volt); rim.position.set(0, 0.2, 0.152); sp.add(rim);
  const tw = new Mesh(new CircleGeometry(0.04, 24), M.rubberLt); tw.position.set(0, 0.4, 0.151); sp.add(tw);
  const dot = new Mesh(new CircleGeometry(0.035, 24), M.steelDk); dot.position.set(0, 0.2, 0.154); sp.add(dot);
  sp.position.set(0.62, 0.03, -0.3); sp.rotation.y = -0.4;
  g.add(sp);
  return {
    group: g, rot: 0.3, spin: 0.24, fov: 28, elev: 0.38, shadow: true,
    update(t) {
      if (reduce) return false;
      const beat = Math.pow(Math.max(0, Math.sin(t * 8.4)), 6);
      dot.position.z = 0.154 + beat * 0.03;
      cone.scale.setScalar(1 + beat * 0.04);
      return false;
    },
  };
}

function planTex() {
  return tex(360, 480, (c, w, h) => {
    c.fillStyle = '#101315'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c6f432'; c.font = `46px ${DISPLAY}`; c.textAlign = 'left';
    c.fillText('WEEK 3', 26, 70);
    c.fillStyle = '#9aa3a8'; c.font = `600 22px ${SANS}`;
    c.fillText('Strength + fat loss', 26, 104);
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'], hs = [0.7, 0.45, 0.85, 0.3, 0.75, 0.95, 0.2];
    days.forEach((d, i) => {
      const x = 32 + i * 44, bh = hs[i] * 200;
      c.fillStyle = i === 5 ? '#c6f432' : '#35d0e0';
      c.fillRect(x, 340 - bh, 26, bh);
      c.fillStyle = '#9aa3a8'; c.font = `700 20px ${SANS}`; c.fillText(d, x + 6, 372);
    });
    c.fillStyle = '#ffffff'; c.font = `700 24px ${SANS}`;
    c.fillText('Squat  4 x 8', 26, 420);
    c.fillText('Row    3 x 12', 26, 454);
  });
}

function pCoach(M) {
  const g = new Group();
  g.add(box(1.7, 0.03, 1.3, M.floor, 0, 0.015, 0));
  // tablet on a stand
  const st = new Group();
  st.add(cyl(0.16, 0.18, 0.03, M.frame, 0, 0.015, 0, 32));
  st.add(cyl(0.018, 0.018, 1.0, M.steel, 0, 0.5, 0, 12));
  const tab = new Group();
  tab.add(box(0.36, 0.48, 0.02, M.frame));
  const face = new Mesh(new PlaneGeometry(0.33, 0.44), new MeshBasicMaterial({ map: planTex(), toneMapped: false }));
  face.position.z = 0.0105; tab.add(face);
  tab.position.set(0, 1.1, 0.02); tab.rotation.x = -0.25;
  st.add(tab);
  st.position.set(-0.25, 0.03, -0.2); st.rotation.y = 0.35;
  g.add(st);
  // medicine ball
  const mb = ball(0.16, M.rubber, 0.35, 0.19, 0.25, 32);
  g.add(mb);
  for (const r of [0, Math.PI / 2]) { const s = new Mesh(new TorusGeometry(0.161, 0.008, 6, 48), M.volt); s.position.copy(mb.position); s.rotation.y = r; g.add(s); }
  // shaker bottle
  const sh = new Group();
  sh.add(cyl(0.055, 0.05, 0.2, M.plastic, 0, 0.1, 0, 28));
  sh.add(cyl(0.05, 0.045, 0.08, M.white, 0, 0.04, 0, 28));
  sh.add(cyl(0.058, 0.058, 0.04, M.frame, 0, 0.22, 0, 28));
  sh.add(cyl(0.018, 0.022, 0.03, M.volt, 0, 0.255, 0, 16));
  sh.position.set(0.5, 0.03, -0.25);
  g.add(sh);
  // stopwatch
  const sw = new Group();
  sw.add(cyl(0.06, 0.06, 0.025, M.frame, 0, 0.0125, 0, 32));
  const dial = new Mesh(new CircleGeometry(0.05, 32), M.screen); dial.rotation.x = -Math.PI / 2; dial.position.y = 0.026; sw.add(dial);
  const hand = box(0.004, 0.002, 0.042, M.volt, 0, 0.028, -0.018); sw.add(hand);
  sw.add(cyl(0.012, 0.012, 0.025, M.steel, 0, 0.0125, -0.07, 12));
  sw.position.set(0.05, 0.03, 0.45);
  g.add(sw);
  return {
    group: g, rot: 0.25, spin: 0.24, fov: 28, elev: 0.3, shadow: true,
    update(t) {
      if (reduce) return false;
      const a = -t * 1.2;
      hand.position.set(Math.sin(a) * 0.018, 0.028, -Math.cos(a) * 0.018);
      hand.rotation.y = -a;
      return false;
    },
  };
}

/* ---------- the floor plan ---------- */

function treadmill(M) {
  const g = new Group();
  g.add(box(0.3, 0.07, 0.75, M.frame, 0, 0.035, 0));
  g.add(box(0.22, 0.012, 0.66, M.rubber, 0, 0.075, 0.02));
  for (const x of [-0.13, 0.13]) g.add(box(0.03, 0.5, 0.03, M.frameLt, x, 0.3, -0.33).rotateX(0.18));
  const con = box(0.3, 0.08, 0.12, M.frameLt, 0, 0.56, -0.38); con.rotation.x = 0.5; g.add(con);
  const s = new Mesh(new PlaneGeometry(0.2, 0.06), M.screen); s.position.set(0, 0.6, -0.34); s.rotation.x = -1.07; g.add(s);
  return g;
}
function cableTower(M) {
  const g = new Group();
  g.add(box(0.5, 0.04, 0.45, M.frame, 0, 0.02, 0));
  for (const x of [-0.2, 0.2]) g.add(box(0.05, 1.0, 0.05, M.frame, x, 0.52, -0.15));
  g.add(box(0.5, 0.05, 0.08, M.frame, 0, 1.02, -0.15));
  g.add(box(0.2, 0.36, 0.1, M.steelDk, 0, 0.22, -0.15));
  for (let i = 0; i < 8; i++) g.add(box(0.205, 0.004, 0.105, M.rubber, 0, 0.06 + i * 0.044, -0.15));
  g.add(box(0.18, 0.04, 0.04, M.volt, 0, 0.42, -0.15));
  g.add(box(0.28, 0.06, 0.3, M.leather, 0, 0.32, 0.1));
  return g;
}
function zoneTile(M, w, d) {
  const m = new MeshStandardMaterial({ color: '#30343a', roughness: 0.92 });
  const t = box(w - 0.04, 0.05, d - 0.04, m, 0, 0.025, 0);
  const e = new MeshBasicMaterial({ color: new Color('#c6f432').multiplyScalar(1.2), toneMapped: false, transparent: true, opacity: 0 });
  const edge = new Group();
  for (const [ww, dd, x, z] of [[w - 0.04, 0.02, 0, d / 2 - 0.03], [w - 0.04, 0.02, 0, -d / 2 + 0.03], [0.02, d - 0.04, w / 2 - 0.03, 0], [0.02, d - 0.04, -w / 2 + 0.03, 0]]) edge.add(box(ww, 0.008, dd, e, x, 0.054, z));
  return { t, m, e, edge };
}

function floorPlan(M, el) {
  const g = new Group();
  g.add(box(4.5, 0.06, 3.1, M.rubber, 0, -0.03, 0));
  // back walls
  g.add(box(4.5, 0.5, 0.05, M.frameLt, 0, 0.25, -1.575));
  g.add(box(0.05, 0.5, 3.1, M.frameLt, -2.25, 0.25, 0));
  g.add(box(4.5, 0.03, 0.06, M.volt, 0, 0.5, -1.575));
  const Z = {
    cardio: { x: -1.4, z: -0.8, w: 1.6, d: 1.4 },
    weights: { x: 0.2, z: -0.8, w: 1.6, d: 1.4 },
    machines: { x: 1.6, z: -0.8, w: 1.2, d: 1.4 },
    functional: { x: -1.0, z: 0.75, w: 2.4, d: 1.6 },
    studio: { x: 1.2, z: 0.75, w: 2.0, d: 1.6 },
  };
  const zones = {};
  for (const [k, z] of Object.entries(Z)) {
    const grp = new Group();
    grp.position.set(z.x, 0, z.z);
    const tile = zoneTile(M, z.w, z.d);
    grp.add(tile.t, tile.edge);
    const items = new Group(); items.position.y = 0.05; grp.add(items);
    zones[k] = { grp, tile, lift: 0 };
    g.add(grp);
    if (k === 'cardio') {
      for (let i = 0; i < 4; i++) { const tm = treadmill(M); tm.scale.setScalar(0.85); tm.position.set(-0.57 + i * 0.38, 0, 0.05); items.add(tm); }
    } else if (k === 'weights') {
      const rack = new Group();
      rack.add(box(1.2, 0.04, 0.3, M.frame, 0, 0.02, 0));
      for (const x of [-0.58, 0, 0.58]) rack.add(box(0.04, 0.42, 0.3, M.frame, x, 0.21, 0));
      rack.add(box(1.2, 0.03, 0.12, M.frame, 0, 0.25, 0.05));
      rack.add(box(1.2, 0.03, 0.12, M.frame, 0, 0.4, -0.06));
      for (let i = 0; i < 8; i++) {
        const d = dumbbell(M, 0.2, 0.03 + i * 0.003, i % 2 ? M.cyan : M.volt); d.rotation.y = Math.PI / 2;
        d.position.set(-0.52 + i * 0.148, 0.265, 0.05); rack.add(d);
        const d2 = dumbbell(M, 0.18, 0.026, M.volt); d2.rotation.y = Math.PI / 2;
        d2.position.set(-0.52 + i * 0.148, 0.415, -0.06); rack.add(d2);
      }
      rack.position.set(0, 0, -0.45); items.add(rack);
      for (const x of [-0.35, 0.35]) { const b = bench(M, 0.75); b.scale.setScalar(0.8); b.position.set(x, 0, 0.25); items.add(b); }
    } else if (k === 'machines') {
      for (const x of [-0.28, 0.28]) { const c = cableTower(M); c.scale.setScalar(0.85); c.position.set(x, 0, 0); items.add(c); }
    } else if (k === 'functional') {
      const rig = new Group();
      for (const x of [-0.8, 0, 0.8]) for (const z of [-0.25, 0.25]) rig.add(box(0.05, 1.0, 0.05, M.frame, x, 0.5, z));
      for (const z of [-0.25, 0.25]) rig.add(box(1.65, 0.05, 0.05, M.frame, 0, 1.0, z));
      for (const x of [-0.8, 0, 0.8]) rig.add(box(0.05, 0.05, 0.55, M.frame, x, 1.0, 0));
      for (const x of [-0.4, 0.4]) rig.add(xcyl(0.016, 0.78, M.chrome, x, 0.96, 0.25, 12));
      rig.add(box(1.65, 0.03, 0.03, M.volt, 0, 0.9, -0.25));
      rig.position.set(0, 0, -0.35);
      items.add(rig);
      [[0.5, 0.36, 0.3], [0.4, 0.28, 0.24], [0.3, 0.2, 0.2]].forEach(([w, h, d], i) => {
        const b = box(w, h, d, M.wood, -0.75 + i * 0.4, h / 2, 0.4); b.rotation.y = i * 0.2; items.add(b);
      });
      for (let i = 0; i < 4; i++) { const kb = kettlebell(M, 0.7, i % 2 ? M.cyan : M.volt); kb.position.set(0.45 + i * 0.16, 0, 0.45); items.add(kb); }
      const tyre = new Mesh(new TorusGeometry(0.22, 0.09, 12, 32), M.rubber); tyre.rotation.x = Math.PI / 2; tyre.position.set(0.85, 0.09, 0.0); items.add(tyre);
    } else {
      items.add(box(1.9, 0.6, 0.02, M.glass, 0, 0.3, -0.78));
      items.add(box(1.9, 0.02, 0.03, M.frameLt, 0, 0.6, -0.78));
      for (let i = 0; i < 5; i++) {
        const m = box(0.22, 0.01, 0.62, i % 2 ? M.mat : M.matLt, -0.72 + i * 0.36, 0.006, -0.1);
        items.add(m);
      }
      for (let i = 0; i < 3; i++) {
        const bk = new Group();
        bk.add(box(0.06, 0.04, 0.3, M.frame, 0, 0.02, 0));
        bk.add(box(0.03, 0.35, 0.03, M.frame, 0, 0.2, -0.06).rotateX(-0.25));
        bk.add(new Mesh(new CylinderGeometry(0.08, 0.08, 0.02, 24).rotateZ(Math.PI / 2), M.chrome).translateY(0.12).translateZ(0.1));
        bk.add(box(0.07, 0.025, 0.12, M.leather, 0, 0.38, -0.08));
        bk.position.set(-0.55 + i * 0.55, 0, 0.5); bk.rotation.y = Math.PI;
        items.add(bk);
      }
    }
  }
  const sel = new Color('#3a4515'), base = new Color('#30343a');
  return {
    group: g, rot: 0, spin: 0, clamp: 0.55, sway: 0.3, fov: 30, margin: 1.0, elev: 0.62, look: 0.12, back: 0.2, still: true,
    size: { w: 4.6, h: 2.6 },
    update(t, dt) {
      const k = el.dataset.zone || 'cardio';
      let busy = false;
      for (const [name, z] of Object.entries(zones)) {
        const on = name === k ? 1 : 0;
        z.lift += (on - z.lift) * Math.min(1, dt * 5);
        if (reduce) z.lift = on;
        if (Math.abs(on - z.lift) > 0.002) busy = true;
        z.grp.position.y = z.lift * 0.14;
        z.tile.m.color.copy(base).lerp(sel, z.lift);
        z.tile.e.opacity = z.lift;
      }
      return busy;
    },
  };
}

/* ---------- the member card on a reader ---------- */

const PLANS = {
  month: { name: 'MONTHLY', bg: ['#2a2f35', '#15181b'], ink: '#c6f432' },
  quarter: { name: 'QUARTERLY', bg: ['#1b8b97', '#0d3d44'], ink: '#ffffff' },
  half: { name: 'HALF YEARLY', bg: ['#c6f432', '#7fa317'], ink: '#111315' },
  year: { name: 'YEARLY', bg: ['#111315', '#000000'], ink: '#e9c46a' },
};
function memberCard(M, el) {
  const g = new Group();
  // reader post
  g.add(cyl(0.22, 0.26, 0.06, M.frame, 0, 0.03, 0, 40));
  g.add(cyl(0.1, 0.12, 0.62, M.frameLt, 0, 0.37, 0, 32));
  g.add(cyl(0.15, 0.13, 0.06, M.frame, 0, 0.71, 0, 40));
  const ringM = new MeshBasicMaterial({ color: new Color('#c6f432').multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.9 });
  const ring = new Mesh(new TorusGeometry(0.1, 0.012, 8, 48), ringM);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.745; g.add(ring);
  const face = liveTex(856, 540, (c, w, h, key = 'month') => {
    const P = PLANS[key];
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, P.bg[0]); gr.addColorStop(1, P.bg[1]);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.globalAlpha = 0.12; c.fillStyle = P.ink;
    for (let i = -4; i < 14; i++) { c.beginPath(); c.moveTo(i * 90, h); c.lineTo(i * 90 + 260, 0); c.lineTo(i * 90 + 300, 0); c.lineTo(i * 90 + 40, h); c.fill(); }
    c.globalAlpha = 1;
    c.fillStyle = P.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = `120px ${DISPLAY}`; c.fillText('OJASA', 56, 170);
    c.font = `700 30px ${SANS}`; c.fillText('FITNESS CLUB', 62, 214);
    c.font = `64px ${DISPLAY}`; c.fillText(P.name, 56, 392);
    c.font = `600 30px ${SANS}`; c.globalAlpha = 0.8; c.fillText('MEMBER  ·  0000 0000', 60, 470); c.globalAlpha = 1;
    // chip
    c.fillStyle = '#e8c766'; c.beginPath(); c.roundRect(680, 70, 120, 92, 14); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3;
    c.strokeRect(700, 92, 80, 48); c.beginPath(); c.moveTo(740, 70); c.lineTo(740, 162); c.stroke();
    // tap mark
    c.strokeStyle = P.ink; c.lineWidth = 8;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(730, 430, 26 + i * 24, -0.7, 0.7); c.stroke(); }
  });
  const back = tex(856, 540, (c, w, h) => {
    c.fillStyle = '#16191c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#000'; c.fillRect(0, 70, w, 90);
    c.fillStyle = '#9aa3a8'; c.font = `600 28px ${SANS}`; c.textAlign = 'left';
    c.fillText('Tap at the door. Valid at Ojasa Fitness Club.', 56, 260);
    c.fillText('Sample card for a concept website.', 56, 306);
    c.fillStyle = '#c6f432'; c.font = `70px ${DISPLAY}`; c.fillText('OJASA', 56, 470);
  });
  const edge = std('#22262b', 0.5, 0.2);
  const faceM = new MeshStandardMaterial({ map: face, roughness: 0.35, metalness: 0.1 });
  const backM = new MeshStandardMaterial({ map: back, roughness: 0.5 });
  const card = new Mesh(new BoxGeometry(0.856, 0.54, 0.012), [edge, edge, edge, edge, faceM, backM]);
  const holder = new Group();
  holder.position.y = 1.15;
  holder.add(card);
  g.add(holder);
  let shown = '', flip = 0;
  return {
    group: g, rot: 0, spin: 0, clamp: 0.7, sway: 0.35, fov: 26, margin: 1.12, elev: 0.12, look: 0.95, back: 0.3, shadow: true, still: true,
    update(t, dt) {
      const key = el.dataset.plan || 'month';
      if (key !== shown) { if (shown) flip = 1; shown = key; face.redraw(key); }
      flip = Math.max(0, flip - dt * 1.6);
      card.rotation.y = reduce ? 0 : Math.sin(t * 0.6) * 0.25 + ease(flip) * Math.PI * 2;
      holder.position.y = 1.15 + (reduce ? 0 : Math.sin(t * 1.4) * 0.03);
      const pulse = reduce ? 0.8 : 0.5 + 0.5 * Math.sin(t * 3);
      ring.scale.setScalar(1 + pulse * 0.15);
      ringM.opacity = 0.4 + pulse * 0.5;
      return flip > 0;
    },
  };
}

/* ---------- a meal box for the nutrition section ---------- */

function mealBox(M) {
  const g = new Group();
  g.add(box(1.6, 0.03, 1.2, M.floor, 0, 0.015, 0));
  // steel lunch box with three parts
  const b = new Group();
  b.add(box(0.8, 0.02, 0.5, M.steel, 0, 0.01, 0));
  for (const [w, d, x, z] of [[0.8, 0.02, 0, 0.24], [0.8, 0.02, 0, -0.24], [0.02, 0.5, 0.39, 0], [0.02, 0.5, -0.39, 0], [0.02, 0.48, 0.07, 0], [0.32, 0.02, 0.23, 0]]) {
    b.add(box(w, 0.09, d, M.steel, x, 0.055, z));
  }
  // rice
  const R = rng(8);
  const rice = new InstancedMesh(new CapsuleGeometry(0.006, 0.018, 3, 6), M.rice, 220);
  for (let i = 0; i < 220; i++) {
    const p = V(-0.36 + R() * 0.41, 0.04 + R() * 0.04, -0.21 + R() * 0.42);
    const q = new Quaternion().setFromAxisAngle(V(R(), R(), R()).normalize(), R() * 6.28);
    setAt(rice, i, p, q, 1);
  }
  b.add(rice);
  b.add(box(0.4, 0.05, 0.44, M.rice, -0.16, 0.035, 0));
  // dal
  const dal = cyl(0.1, 0.1, 0.06, M.dal, 0.23, 0.04, 0.12, 32); dal.scale.z = 0.9; b.add(dal);
  // salad
  for (let i = 0; i < 18; i++) {
    const s = ball(0.022 + R() * 0.012, i % 4 ? M.leaf : M.tomato, 0.12 + R() * 0.22, 0.05 + R() * 0.03, -0.2 + R() * 0.17, 10);
    s.scale.y = 0.6; b.add(s);
  }
  b.position.set(-0.15, 0.03, 0.05); b.rotation.y = 0.2;
  g.add(b);
  // rotis
  for (let i = 0; i < 3; i++) { const r = cyl(0.12, 0.12, 0.008, M.roti, 0.55, 0.035 + i * 0.009, 0.38, 32); r.rotation.y = i; g.add(r); }
  // apple and shaker
  const ap = ball(0.07, M.apple, 0.42, 0.1, -0.35, 24); ap.scale.y = 0.92; g.add(ap);
  g.add(cyl(0.005, 0.004, 0.04, M.woodDk, 0.42, 0.18, -0.35, 6));
  const sh = new Group();
  sh.add(cyl(0.055, 0.05, 0.22, M.plastic, 0, 0.11, 0, 28));
  sh.add(cyl(0.05, 0.045, 0.1, M.dal, 0, 0.05, 0, 28));
  sh.add(cyl(0.058, 0.058, 0.04, M.frame, 0, 0.24, 0, 28));
  sh.add(cyl(0.018, 0.022, 0.03, M.volt, 0, 0.275, 0, 16));
  sh.position.set(0.62, 0.03, -0.05);
  g.add(sh);
  return { group: g, rot: 0.3, spin: 0.2, fov: 28, elev: 0.6, shadow: true };
}

/* ---------- build table ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    p1: () => pWeights(M),
    p2: () => pHiit(M),
    p3: () => pCycle(M),
    p4: () => pYoga(M),
    p5: () => pAerobics(M),
    p6: () => pCoach(M),
    floor: (el) => floorPlan(M, el),
    card: (el) => memberCard(M, el),
    meal: () => mealBox(M),
  };
}
