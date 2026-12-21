/*
 * Kaapivana Coffee Works (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The drum roaster, the coffee plant, the
 * curing yard, the grinder, the packing line, the bean grades, the blend jar,
 * the products and the cupping table are all built in code; labels and the
 * roaster screen are drawn on 2D canvases. There are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-roast (hero), data-grade
 * (grades) or data-a / data-r / data-c (blend lab).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning, steam and smoke; the scene then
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
  ConeGeometry, CapsuleGeometry, CircleGeometry, TubeGeometry, CatmullRomCurve3, ExtrudeGeometry, Shape,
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

const DISPLAY = '"DM Serif Display", Georgia, serif';
const SANS = '"Work Sans", system-ui, sans-serif';
const BRAND = 'KAAPIVANA';
const ESPRESSO = '#2b1810', CHERRY = '#a3241f', CREMA = '#e8d5b5', LEAF = '#2f6b3a', COPPER = '#b8693c';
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

// A bright, cool room: pale sky above, soft grey floor below and two light

// A warm roastery room: cream walls above, dark wooden floor below, a window
// and a lamp strip, used as the reflection and fill light for every view.
function warmEnv(renderer) {
  const s = new Scene();
  const sky = new SphereGeometry(10, 32, 16);
  const col = [], top = new Color('#f3e2c8'), hor = new Color('#fff6ea'), gnd = new Color('#5a3d2a'), c = new Color();
  const p = sky.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(gnd, Math.min(1, -y * 3));
    col.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new (sky.attributes.position.constructor)(new Float32Array(col), 3));
  s.add(new Mesh(sky, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const panel = new Mesh(new PlaneGeometry(4, 2.5), new MeshBasicMaterial({ color: new Color('#fff4e2').multiplyScalar(5), side: DoubleSide }));
  panel.position.set(3, 7, 3); panel.lookAt(0, 0, 0); s.add(panel);
  const strip = new Mesh(new PlaneGeometry(1, 6), new MeshBasicMaterial({ color: new Color('#ffd7a8').multiplyScalar(2.5), side: DoubleSide }));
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

  const env = warmEnv(renderer);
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
  const hemi = new HemisphereLight(0xfff3e4, 0x5a4030, 0.6);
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
    grd.addColorStop(0, 'rgba(40,22,12,0.45)');
    grd.addColorStop(0.45, 'rgba(40,22,12,0.16)');
    grd.addColorStop(1, 'rgba(40,22,12,0)');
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
    enamel: std(CHERRY, 0.32, 0.15),
    enamelDk: std('#4a1210', 0.4, 0.1),
    black: std('#1d1714', 0.45, 0.3),
    steel: std('#cfd3d6', 0.22, 1),
    steelDk: std('#5b5f63', 0.35, 1),
    chrome: std('#eef0f2', 0.08, 1),
    copper: std('#c8794a', 0.25, 1),
    brass: std('#d4a64a', 0.28, 1),
    wood: std('#a8723f', 0.62),
    woodDk: std('#6e4424', 0.7),
    jute: std('#b89a68', 0.95),
    kraft: std('#c99c69', 0.85),
    cream: std(CREMA, 0.7),
    concrete: std('#d9d1c3', 0.95),
    soil: std('#8a6a4b', 1),
    grass: std('#93b56d', 1),
    leaf: std(LEAF, 0.55),
    leafLt: std('#5f9a4a', 0.6),
    trunk: std('#7a5a3d', 0.9),
    cherry: std('#c8242b', 0.35),
    cherryRipe: std('#8e1222', 0.38),
    cherryUnripe: std('#8fae45', 0.5),
    cherryYel: std('#e3a92a', 0.45),
    dried: std('#5e2a1d', 0.9),
    parch: std('#d9c79c', 0.85),
    ceramic: std('#f7f3ec', 0.25),
    liquid: std('#3a1d10', 0.12),
    foam: std('#c99b6b', 0.85),
    grounds: std('#4a2a18', 1),
    powder: std('#6a3a22', 1),
    granule: std('#5a2f17', 0.6),
    paperW: std('#f4efe6', 0.9),
    smoke: new MeshBasicMaterial({ color: '#e9e2d8', transparent: true, opacity: 0.35, depthWrite: false }),
    glass: new MeshPhysicalMaterial({ color: '#f2f6f6', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false }),
    sight: new MeshPhysicalMaterial({ color: '#ffd9a8', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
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
function ball(r, mat, x = 0, y = 0, z = 0, seg = 20) {
  const m = new Mesh(new SphereGeometry(r, seg, Math.max(8, seg * 0.7 | 0)), mat);
  m.position.set(x, y, z);
  return m;
}
function tube(points, r, mat, seg = 40) {
  return new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map((p) => V(...p))), seg, r, 8, false), mat);
}

/* ---------- beans ---------- */

// A coffee bean: an oval, flat on one face with the centre groove.
function beanGeo(seg = 14) {
  const g = new SphereGeometry(1, seg, Math.max(8, seg * 0.75 | 0));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    let y = p.getY(i);
    y *= y > 0 ? 0.42 : 0.72;
    const gx = Math.abs(x);
    if (y > 0.12 && gx < 0.2) y -= 0.2 * (1 - gx / 0.2) * Math.min(1, (1 - Math.abs(z)) * 4);
    p.setXYZ(i, x * 0.72, y, z);
  }
  g.computeVertexNormals();
  return g;
}
const BEAN_GEO = beanGeo(14);
const BEAN_GEO_HI = beanGeo(28);

const ROASTS = {
  green: { c: '#97a061', r: 0.85, t: 'Green beans', temp: '28 °C', s: 'Loaded and waiting' },
  light: { c: '#b47740', r: 0.68, t: 'Light roast', temp: '198 °C', s: 'First crack' },
  medium: { c: '#7a4322', r: 0.52, t: 'Medium roast', temp: '212 °C', s: 'Sweet and balanced' },
  dark: { c: '#3a1d11', r: 0.3, t: 'Dark roast', temp: '226 °C', s: 'Second crack' },
};
const ROAST_KEYS = ['green', 'light', 'medium', 'dark'];

// A heap of instanced beans spread on a disc or a square.
function beanHeap(n, opts, mat) {
  const { r = 0.3, sq = 0, size = 0.02, h = 0.04, seed = 5, y0 = 0 } = opts;
  const im = new InstancedMesh(BEAN_GEO, mat, n);
  const rand = rng(seed);
  const base = [];
  for (let i = 0; i < n; i++) {
    let x, z;
    if (sq) { x = (rand() - 0.5) * sq; z = (rand() - 0.5) * (opts.sqz || sq); }
    else { const a = rand() * 6.283, d = Math.sqrt(rand()) * r; x = Math.cos(a) * d; z = Math.sin(a) * d; }
    const fall = sq ? 1 : 1 - Math.hypot(x, z) / r;
    const y = y0 + size * 0.4 + rand() * h * Math.max(0.15, fall);
    const rot = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
    const s = size * (0.85 + rand() * 0.3);
    base.push({ x, y, z, rot, s });
    tmp.position.set(x, y, z); tmp.rotation.set(...rot); tmp.scale.setScalar(s); tmp.updateMatrix();
    im.setMatrixAt(i, tmp.matrix);
    im.setColorAt(i, new Color('#ffffff').offsetHSL(0, 0, (rand() - 0.5) * 0.12));
  }
  im.instanceMatrix.needsUpdate = true;
  im.userData.base = base;
  return im;
}

function labelTex(title, sub, bg, fg, accent) {
  return tex(256, 320, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = accent; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
    // bean mark
    g.save(); g.translate(w / 2, 82); g.rotate(-0.5);
    g.fillStyle = accent; g.beginPath(); g.ellipse(0, 0, 26, 38, 0, 0, 6.29); g.fill();
    g.strokeStyle = bg; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(10, -10, -10, 10, 0, 32); g.stroke();
    g.restore();
    g.fillStyle = fg; g.textBaseline = 'middle';
    g.font = `400 33px ${DISPLAY}`; spaced(g, BRAND, w / 2, 160, 1);
    g.font = `700 22px ${SANS}`; spaced(g, title, w / 2, 214, 3);
    g.fillStyle = accent; g.font = `500 18px ${SANS}`; spaced(g, sub, w / 2, 250, 1);
  });
}

/* ---------- hero: a drum roaster with a cooling tray ---------- */

function panelDraw(g, w, h, key) {
  const R = ROASTS[key];
  g.fillStyle = '#120c09'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffb35c'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.font = `700 54px ${SANS}`; g.fillText(R.temp, w / 2, 62);
  g.fillStyle = '#f3e4cf'; g.font = `600 24px ${SANS}`; g.fillText(R.t.toUpperCase(), w / 2, 118);
  g.fillStyle = '#c08a5a'; g.font = `500 19px ${SANS}`; g.fillText(R.s, w / 2, 150);
  const k = ROAST_KEYS.indexOf(key);
  for (let i = 0; i < 4; i++) { g.fillStyle = i <= k ? ROASTS[ROAST_KEYS[i]].c : '#33261e'; g.fillRect(40 + i * 46, 176, 38, 10); }
}

function hero(M, el) {
  const g = new Group();
  // floor plate
  g.add(cyl(1.25, 1.28, 0.05, M.woodDk, 0, 0.025, 0.1, 64));
  g.add(cyl(1.2, 1.2, 0.012, M.concrete, 0, 0.056, 0.1, 64));

  // cabinet
  const R = new Group(); R.position.set(-0.15, 0.06, -0.2); g.add(R);
  R.add(box(0.95, 0.6, 0.66, M.enamel, 0, 0.3, 0));
  R.add(box(0.99, 0.04, 0.7, M.black, 0, 0.62, 0));
  R.add(box(0.99, 0.06, 0.7, M.black, 0, 0.03, 0));
  for (const x of [-0.42, 0.42]) R.add(box(0.03, 0.5, 0.012, M.copper, x, 0.33, 0.336));
  R.add(box(0.6, 0.05, 0.01, M.brass, 0, 0.5, 0.335));
  // drum body and faceplate
  const drumY = 0.9;
  const body = cyl(0.3, 0.3, 0.62, M.black, 0, drumY, -0.02, 40); body.rotation.x = Math.PI / 2; R.add(body);
  for (const z of [-0.25, 0.05]) { const ring = new Mesh(new TorusGeometry(0.302, 0.012, 8, 48), M.copper); ring.position.set(0, drumY, z); R.add(ring); }
  const face = cyl(0.33, 0.33, 0.05, M.steel, 0, drumY, 0.31, 48); face.rotation.x = Math.PI / 2; R.add(face);
  const rim = new Mesh(new TorusGeometry(0.33, 0.018, 10, 56), M.copper); rim.position.set(0, drumY, 0.335); R.add(rim);
  // sight glass with tumbling beans
  const winR = 0.17;
  const winBack = cyl(winR, winR, 0.02, M.black, 0, drumY + 0.02, 0.33, 40); winBack.rotation.x = Math.PI / 2; R.add(winBack);
  const tumble = new Group(); tumble.position.set(0, drumY + 0.02, 0.345); R.add(tumble);
  const beanMat = std('#ffffff', 0.85);
  const winBeans = new InstancedMesh(BEAN_GEO, beanMat, 46);
  const wr = rng(21), winData = [];
  for (let i = 0; i < 46; i++) winData.push({ a: wr() * 6.28, d: 0.04 + wr() * 0.11, sp: 0.6 + wr() * 0.8, rot: wr() * 6.28, s: 0.017 + wr() * 0.005 });
  tumble.add(winBeans);
  const paddle = box(0.3, 0.018, 0.01, M.steel, 0, 0, 0.002); tumble.add(paddle);
  const glass = cyl(winR, winR, 0.012, M.sight, 0, drumY + 0.02, 0.356, 40); glass.rotation.x = Math.PI / 2; R.add(glass);
  const winRim = new Mesh(new TorusGeometry(winR, 0.016, 10, 48), M.brass); winRim.position.set(0, drumY + 0.02, 0.36); R.add(winRim);
  // trier handle and door lever
  R.add(cyl(0.012, 0.012, 0.12, M.chrome, 0.24, drumY - 0.12, 0.38, 10).rotateX(Math.PI / 2));
  R.add(ball(0.022, M.black, 0.24, drumY - 0.12, 0.45, 12));
  const lever = box(0.16, 0.025, 0.025, M.chrome, -0.2, drumY - 0.24, 0.37); lever.rotation.z = -0.4; R.add(lever);
  // chute to the tray
  const chute = box(0.2, 0.02, 0.36, M.steel, 0, drumY - 0.36, 0.5); chute.rotation.x = 0.55; R.add(chute);
  R.add(box(0.02, 0.06, 0.36, M.steel, 0.1, drumY - 0.33, 0.5).rotateX(0.55));
  R.add(box(0.02, 0.06, 0.36, M.steel, -0.1, drumY - 0.33, 0.5).rotateX(0.55));
  // hopper with green beans
  R.add(cyl(0.05, 0.05, 0.12, M.steel, 0, drumY + 0.33, 0.02, 20));
  const hop = cyl(0.22, 0.06, 0.26, M.steel, 0, drumY + 0.52, 0.02, 36); R.add(hop);
  R.add(new Mesh(new TorusGeometry(0.22, 0.012, 8, 40), M.copper).rotateX(Math.PI / 2).translateZ(-(drumY + 0.65)).translateY(0.02));
  const hopTop = beanHeap(70, { r: 0.19, size: 0.02, h: 0.03, seed: 8, y0: 0 }, std(ROASTS.green.c, 0.85));
  hopTop.position.set(0, drumY + 0.6, 0.02); R.add(hopTop);
  // chimney
  R.add(tube([[0.22, drumY + 0.1, -0.3], [0.3, drumY + 0.25, -0.36], [0.32, drumY + 0.6, -0.36], [0.32, drumY + 1.0, -0.36]], 0.05, M.steelDk, 30));
  R.add(cyl(0.075, 0.06, 0.06, M.black, 0.32, drumY + 1.02, -0.36, 20));
  const puffs = [];
  for (let i = 0; i < 6; i++) { const p = ball(0.06, M.smoke.clone(), 0.32, drumY + 1.05, -0.36, 12); puffs.push(p); R.add(p); }
  // control panel
  const ctl = new Group(); ctl.position.set(0.56, 0.62, 0.05); R.add(ctl);
  ctl.add(box(0.16, 0.5, 0.2, M.black, 0, 0.25, 0));
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 200;
  const pg = pc.getContext('2d'); panelDraw(pg, 256, 200, 'green');
  const ptex = new CanvasTexture(pc); ptex.colorSpace = SRGBColorSpace;
  const scr = new Mesh(new PlaneGeometry(0.17, 0.133), new MeshBasicMaterial({ map: ptex, toneMapped: false }));
  scr.position.set(0, 0.36, 0.101); ctl.add(scr);
  scr.rotation.y = 0; ctl.rotation.y = -0.35;
  for (let i = 0; i < 3; i++) ctl.add(cyl(0.016, 0.016, 0.02, i === 0 ? M.copper : M.chrome, -0.045 + i * 0.045, 0.18, 0.105, 14).rotateX(Math.PI / 2));
  const lamp = ball(0.012, new MeshBasicMaterial({ color: '#ff8a3c' }), 0.05, 0.1, 0.1, 10); ctl.add(lamp);

  // cooling tray in front
  const T = new Group(); T.position.set(-0.15, 0.06, 0.62); g.add(T);
  for (const [x, z] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) T.add(cyl(0.02, 0.025, 0.3, M.black, x, 0.15, z, 10));
  T.add(cyl(0.44, 0.44, 0.04, M.steelDk, 0, 0.32, 0, 56));
  T.add(cyl(0.46, 0.45, 0.09, M.copper, 0, 0.37, 0, 56));
  T.add(new Mesh(new TorusGeometry(0.45, 0.018, 10, 64), M.copper).rotateX(Math.PI / 2).translateZ(-0.45));
  T.add(cyl(0.43, 0.43, 0.01, M.black, 0, 0.415, 0, 56));
  const trayBeans = beanHeap(260, { r: 0.4, size: 0.021, h: 0.035, seed: 3, y0: 0.42 }, std('#ffffff', 0.6));
  const spin = new Group(); spin.add(trayBeans); T.add(spin);
  const arm = new Group(); arm.position.y = 0.47; T.add(arm);
  arm.add(cyl(0.012, 0.012, 0.22, M.chrome, 0, 0.05, 0, 10));
  for (const a of [0, Math.PI / 2]) { const b = box(0.8, 0.02, 0.02, M.chrome, 0, 0, 0); b.rotation.y = a; arm.add(b); }

  // jute sack and scoop
  const sack = new Mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.06], [0.21, 0.2], [0.18, 0.32], [0.14, 0.36], [0.15, 0.38], [0, 0.38]], 28), M.jute);
  sack.position.set(0.72, 0.06, 0.45); g.add(sack);
  const sackBeans = beanHeap(40, { r: 0.13, size: 0.02, h: 0.03, seed: 11, y0: 0 }, std(ROASTS.green.c, 0.85));
  sackBeans.position.set(0.72, 0.42, 0.45); g.add(sackBeans);
  const scoop = new Mesh(lathe([[0, 0], [0.05, 0], [0.06, 0.07], [0.058, 0.075], [0.048, 0.01], [0, 0.01]], 24), M.copper);
  scoop.rotation.z = Math.PI / 2.2; scoop.position.set(0.48, 0.1, 0.78); g.add(scoop);
  g.add(cyl(0.01, 0.01, 0.12, M.wood, 0.42, 0.11, 0.78, 8).rotateZ(Math.PI / 2));

  // colour state
  const cur = new Color(ROASTS.green.c), tgt = new Color();
  let rough = 0.85, last = '', puffT = 0;
  const tint = new Color();
  return {
    group: g, fov: 28, margin: 1.12, elev: 0.36, look: 0.72, back: 0.35, spin: 0, clamp: 0.6, rot: -0.35, size: { w: 2.3, h: 2.25 },
    update(t, dt, v, reduced) {
      const key = ROASTS[el.dataset.roast] ? el.dataset.roast : 'green';
      if (key !== last) { last = key; panelDraw(pg, 256, 200, key); ptex.needsUpdate = true; }
      const R0 = ROASTS[key];
      tgt.set(R0.c);
      const k = reduced ? 1 : Math.min(1, dt * 2.2);
      cur.lerp(tgt, k);
      rough += (R0.r - rough) * k;
      // tray beans and window beans
      for (let i = 0; i < trayBeans.count; i++) { tint.copy(cur).offsetHSL(0, 0, ((i * 37) % 11 - 5) * 0.006); trayBeans.setColorAt(i, tint); }
      trayBeans.instanceColor.needsUpdate = true;
      trayBeans.material.roughness = rough;
      beanMat.color.copy(cur); beanMat.roughness = rough;
      const heat = ROAST_KEYS.indexOf(key) / 3;
      M.sight.color.set(heat > 0 ? '#ffb070' : '#d8e6e6');
      lamp.material.color.set(heat > 0 ? '#ff7a2e' : '#6a5a4c');
      // spinning parts
      const ts = reduced ? 0 : t;
      arm.rotation.y = ts * 0.9;
      spin.rotation.y = ts * 0.25;
      paddle.rotation.z = -ts * 2.4;
      for (let i = 0; i < winData.length; i++) {
        const b = winData[i];
        const a = b.a - ts * b.sp * 1.6;
        const d = b.d;
        const y = Math.max(-winR + 0.03, Math.sin(a) * d - 0.02);
        tmp.position.set(Math.cos(a) * d, y, 0);
        tmp.rotation.set(b.rot + ts * 2, b.rot, b.rot * 0.5);
        tmp.scale.setScalar(b.s); tmp.updateMatrix();
        winBeans.setMatrixAt(i, tmp.matrix);
      }
      winBeans.instanceMatrix.needsUpdate = true;
      // smoke grows with the roast
      puffT += reduced ? 0 : dt;
      puffs.forEach((p, i) => {
        const f = ((puffT * 0.35 + i / puffs.length) % 1);
        p.position.set(0.32 + Math.sin(f * 4 + i) * 0.05, drumY + 1.05 + f * 0.6, -0.36);
        p.scale.setScalar(0.5 + f * 1.6);
        p.material.opacity = (reduced ? 0.12 : 0.4 * (1 - f)) * (0.15 + heat);
      });
      return Math.abs(cur.r - tgt.r) + Math.abs(cur.g - tgt.g) > 0.004;
    },
  };
}

/* ---------- process: five small scenes ---------- */

function leafMesh(M, s, mat) {
  const l = new Mesh(new SphereGeometry(1, 16, 10), mat || M.leaf);
  l.scale.set(0.035 * s, 0.006 * s, 0.1 * s);
  return l;
}

function cherryBranch(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.16, 0], [0.18, 0.12], [0.2, 0.13], [0, 0.13]], 28), M.woodDk));
  g.add(cyl(0.17, 0.17, 0.01, M.soil, 0, 0.125, 0, 28));
  const stem = tube([[0, 0.12, 0], [0.01, 0.4, 0], [-0.02, 0.7, 0.01], [0, 0.95, 0]], 0.014, M.trunk, 30);
  g.add(stem);
  const r = rng(4), cherries = [];
  const mats = [M.cherry, M.cherryRipe, M.cherry, M.cherryYel, M.cherryUnripe];
  for (let i = 0; i < 5; i++) {
    const y = 0.32 + i * 0.13, dir = i % 2 ? 1 : -1;
    const len = 0.28 - i * 0.03;
    const br = tube([[0, y, 0], [dir * len * 0.5, y + 0.03, 0.02], [dir * len, y - 0.02, 0.04]], 0.006, M.trunk, 12);
    g.add(br);
    for (let j = 0; j < 3; j++) {
      const lx = dir * len * (0.35 + j * 0.3);
      for (const side of [-1, 1]) {
        const lf = leafMesh(M, 1 - i * 0.08, j % 2 ? M.leafLt : M.leaf);
        lf.position.set(lx, y + 0.02, 0.02 + side * 0.07); lf.rotation.set(side * 0.4, dir * 0.3, side * 0.2); g.add(lf);
      }
      // a cluster of cherries at the leaf joint
      for (let c = 0; c < 4; c++) {
        const ch = ball(0.022, mats[(i + j + c) % mats.length], lx + (r() - 0.5) * 0.04, y - 0.025 + (r() - 0.5) * 0.02, 0.04 + (r() - 0.5) * 0.04, 14);
        ch.scale.set(1, 0.9, 1); g.add(ch); cherries.push(ch);
      }
    }
  }
  for (let k = 0; k < 4; k++) { const lf = leafMesh(M, 0.8, M.leafLt); lf.position.set(0, 0.96 + k * 0.01, 0); lf.rotation.y = k * 1.4; lf.rotation.z = 0.5; g.add(lf); }
  return { group: g, fov: 26, margin: 1.12, elev: 0.2, look: 0.95, spin: 0.25, sway: 0.25, shadow: true };
}

function curingYard(M) {
  const g = new Group();
  g.add(box(1.2, 0.05, 0.9, M.concrete, 0, 0.025, 0));
  g.add(box(1.24, 0.03, 0.94, M.soil, 0, 0.012, 0));
  // drying cherries (dark) and parchment (pale) in two halves
  const a = beanHeap(160, { sq: 0.5, sqz: 0.7, size: 0.018, h: 0.012, seed: 2, y0: 0.05 }, std('#ffffff', 0.9));
  a.position.x = -0.28; for (let i = 0; i < 160; i++) a.setColorAt(i, new Color(i % 3 ? '#5e2a1d' : '#7a2c1f')); g.add(a);
  const b = beanHeap(160, { sq: 0.5, sqz: 0.7, size: 0.018, h: 0.012, seed: 9, y0: 0.05 }, std('#ffffff', 0.85));
  b.position.x = 0.3; for (let i = 0; i < 160; i++) b.setColorAt(i, new Color(i % 4 ? '#d9c79c' : '#c7b17f')); g.add(b);
  // raised drying bed at the back
  const bed = new Group(); bed.position.set(0, 0.05, -0.55); g.add(bed);
  for (const x of [-0.5, 0.5]) for (const z of [-0.08, 0.08]) bed.add(cyl(0.012, 0.012, 0.22, M.wood, x, 0.11, z, 8));
  bed.add(box(1.06, 0.015, 0.2, M.wood, 0, 0.22, 0));
  const bedB = beanHeap(90, { sq: 0.98, sqz: 0.16, size: 0.016, h: 0.008, seed: 4, y0: 0.23 }, std('#8a3a26', 0.85)); bed.add(bedB);
  // rake
  const rake = new Group(); g.add(rake);
  rake.add(box(0.28, 0.03, 0.03, M.wood, 0, 0.075, 0));
  for (let i = 0; i < 7; i++) rake.add(box(0.012, 0.03, 0.012, M.wood, -0.12 + i * 0.04, 0.055, 0));
  const handle = cyl(0.01, 0.01, 0.7, M.wood, 0, 0.3, 0.3, 8); handle.rotation.x = 0.75; rake.add(handle);
  // sun
  const sun = ball(0.07, new MeshBasicMaterial({ color: '#ffc45c' }), 0.5, 0.75, -0.4, 18); g.add(sun);
  return {
    group: g, fov: 26, margin: 1.05, elev: 0.6, look: 0.6, spin: 0, clamp: 0.5, rot: 0.15, size: { w: 1.2, h: 0.8 },
    update(t, dt, v, reduced) {
      const p = reduced ? 0 : Math.sin(t * 1.4);
      rake.position.set(-0.28 + Math.sin(t * 0.3) * 0.1 * (reduced ? 0 : 1), 0, 0.05 + p * 0.2);
      return false;
    },
  };
}

function roastBean(M) {
  const g = new Group();
  g.add(cyl(0.22, 0.25, 0.05, M.woodDk, 0, 0.025, 0, 40));
  const mat = std(ROASTS.green.c, 0.8);
  const bean = new Mesh(BEAN_GEO_HI, mat); bean.scale.setScalar(0.12); bean.position.y = 0.17; bean.rotation.x = -0.9; g.add(bean);
  const small = [];
  for (let i = 0; i < 3; i++) {
    const m = new Mesh(BEAN_GEO, std(ROASTS[ROAST_KEYS[i + 1]].c, ROASTS[ROAST_KEYS[i + 1]].r));
    m.scale.setScalar(0.05); const a = i * 2.1 + 0.4; m.position.set(Math.cos(a) * 0.17, 0.065, Math.sin(a) * 0.17); m.rotation.y = a; g.add(m); small.push(m);
  }
  const sparks = [];
  for (let i = 0; i < 8; i++) { const s = ball(0.012, M.smoke.clone(), 0, 0.3, 0, 8); sparks.push(s); g.add(s); }
  const c = new Color(), c2 = new Color();
  return {
    group: g, fov: 26, margin: 1.2, elev: 0.25, look: 0.85, spin: 0.5, shadow: true, size: { w: 0.5, h: 0.42 },
    update(t, dt, v, reduced) {
      const ph = reduced ? 0.6 : (t * 0.12) % 1; // 0..1 roast cycle
      const f = ph * 3, i = Math.min(2, Math.floor(f));
      c.set(ROASTS[ROAST_KEYS[i]].c); c2.set(ROASTS[ROAST_KEYS[i + 1]].c);
      mat.color.copy(c).lerp(c2, smooth(0, 1, f - i));
      mat.roughness = MathUtils.lerp(0.85, 0.3, ph);
      bean.scale.setScalar(0.12 * (1 + ph * 0.18));
      const crack = reduced ? 0 : Math.max(0, 1 - Math.abs(ph - 0.42) * 14) + Math.max(0, 1 - Math.abs(ph - 0.85) * 14);
      bean.position.y = 0.17 + crack * 0.02;
      sparks.forEach((s, k) => {
        const a = k / sparks.length * 6.28;
        const life = reduced ? 0 : (ph * 7 + k / sparks.length) % 1;
        s.position.set(Math.cos(a) * 0.1 * (1 + life), 0.22 + life * 0.25, Math.sin(a) * 0.1 * (1 + life));
        s.material.opacity = 0.5 * (1 - life) * ph;
        s.scale.setScalar(1 + life * 3);
      });
      return false;
    },
  };
}

function grinder(M) {
  const g = new Group();
  g.add(box(0.36, 0.08, 0.36, M.black, 0, 0.04, 0));
  g.add(box(0.2, 0.5, 0.22, M.enamel, 0, 0.33, -0.05));
  g.add(box(0.21, 0.03, 0.23, M.copper, 0, 0.58, -0.05));
  g.add(cyl(0.09, 0.09, 0.08, M.steel, 0, 0.64, -0.05, 32));
  const dial = new Group(); dial.position.set(0, 0.64, -0.05); g.add(dial);
  for (let i = 0; i < 12; i++) { const n = box(0.012, 0.03, 0.02, M.chrome, 0, 0, 0.092); n.position.set(Math.sin(i / 12 * 6.28) * 0.092, 0, Math.cos(i / 12 * 6.28) * 0.092); n.rotation.y = i / 12 * 6.28; dial.add(n); }
  // hopper
  g.add(new Mesh(lathe([[0.03, 0], [0.04, 0], [0.16, 0.22], [0.165, 0.24], [0.03, 0.24]], 32), M.glass).translateY(0.68).translateZ(-0.05));
  const hb = beanHeap(60, { r: 0.12, size: 0.018, h: 0.05, seed: 6, y0: 0 }, std(ROASTS.medium.c, 0.5));
  hb.position.set(0, 0.8, -0.05); g.add(hb);
  // spout and cup
  g.add(box(0.06, 0.05, 0.1, M.steel, 0, 0.45, 0.1));
  const cup = new Mesh(lathe([[0, 0], [0.07, 0], [0.085, 0.13], [0.09, 0.13], [0.076, 0.005], [0, 0.005]], 32), M.steel);
  cup.position.set(0, 0.08, 0.13); g.add(cup);
  const pile = new Mesh(new SphereGeometry(0.075, 24, 12, 0, 6.29, 0, Math.PI / 2), M.grounds); pile.position.set(0, 0.11, 0.13); g.add(pile);
  const dust = [];
  for (let i = 0; i < 14; i++) { const d = ball(0.006, M.grounds, 0, 0.4, 0.13, 6); dust.push(d); g.add(d); }
  return {
    group: g, fov: 26, margin: 1.15, elev: 0.25, look: 0.9, spin: 0.3, shadow: true,
    update(t, dt, v, reduced) {
      dial.rotation.y = reduced ? 0 : t * 0.8;
      const fill = reduced ? 0.8 : (t * 0.1) % 1;
      pile.scale.set(1, 0.2 + fill * 0.9, 1);
      dust.forEach((d, i) => {
        const f = ((reduced ? 0.3 : t * 1.4) + i / dust.length) % 1;
        d.position.set((Math.sin(i * 3.1) * 0.01), 0.43 - f * 0.28, 0.13 + Math.cos(i * 2.3) * 0.01);
        d.visible = !reduced;
      });
      return false;
    },
  };
}

// A stand-up pouch with a gusset and a one-way valve.
function pouchMesh(M, mat, label, w = 0.36, h = 0.5, d = 0.16) {
  const g = new Group();
  const geo = new BoxGeometry(w, h, d, 6, 12, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h + 0.5; // 0 bottom .. 1 top
    const squeeze = y > 0.62 ? 1 - smooth(0.62, 1, y) * 0.9 : 1;
    const belly = 1 + Math.sin(y * Math.PI) * 0.08;
    p.setZ(i, p.getZ(i) * squeeze * belly);
    p.setX(i, p.getX(i) * (1 + Math.sin(y * Math.PI) * 0.02));
  }
  geo.computeVertexNormals();
  const body = new Mesh(geo, mat); body.position.y = h / 2; g.add(body);
  g.add(box(w * 1.01, 0.03, d * 0.12, mat, 0, h - 0.01, 0));
  const lab = new Mesh(new PlaneGeometry(w * 0.78, w * 0.98), new MeshStandardMaterial({ map: label, roughness: 0.6 }));
  lab.position.set(0, h * 0.42, d / 2 * 1.07 + 0.002); g.add(lab);
  const valve = cyl(0.025, 0.025, 0.012, M.black, 0, h * 0.78, d * 0.33, 20); valve.rotation.x = Math.PI / 2 - 0.5; g.add(valve);
  return g;
}

function packLine(M) {
  const g = new Group();
  g.add(box(0.7, 0.05, 0.42, M.steelDk, 0, 0.025, 0));
  // conveyor rollers
  for (let i = 0; i < 7; i++) g.add(cyl(0.018, 0.018, 0.4, M.chrome, -0.3 + i * 0.1, 0.07, 0, 12).rotateX(Math.PI / 2));
  const belt = box(0.7, 0.008, 0.36, M.black, 0, 0.09, 0); g.add(belt);
  const pouch = pouchMesh(M, M.kraft, labelTex('FILTER COFFEE', '80 : 20 blend', '#f3e6d0', ESPRESSO, CHERRY), 0.22, 0.3, 0.1);
  pouch.position.set(0, 0.095, 0); g.add(pouch);
  // filling funnel
  g.add(cyl(0.12, 0.03, 0.14, M.steel, 0, 0.62, 0, 28));
  g.add(cyl(0.03, 0.03, 0.06, M.steel, 0, 0.52, 0, 16));
  g.add(box(0.03, 0.6, 0.03, M.steelDk, 0.28, 0.4, -0.15));
  g.add(box(0.3, 0.03, 0.03, M.steelDk, 0.14, 0.7, -0.15));
  const drops = [];
  for (let i = 0; i < 16; i++) { const d = ball(0.007, M.grounds, 0, 0.5, 0, 6); drops.push(d); g.add(d); }
  return {
    group: g, fov: 26, margin: 1.12, elev: 0.3, look: 0.8, spin: 0, clamp: 0.7, rot: -0.4,
    update(t, dt, v, reduced) {
      const ph = reduced ? 0.5 : (t * 0.2) % 1;
      // the pouch slides in, fills, slides out
      const x = ph < 0.25 ? MathUtils.lerp(-0.3, 0, smooth(0, 0.25, ph)) : ph > 0.75 ? MathUtils.lerp(0, 0.3, smooth(0.75, 1, ph)) : 0;
      pouch.position.x = x;
      const filling = !reduced && ph > 0.28 && ph < 0.72;
      drops.forEach((d, i) => {
        const f = (t * 1.6 + i / drops.length) % 1;
        d.visible = filling; d.position.set(Math.sin(i) * 0.008, 0.49 - f * 0.2, Math.cos(i) * 0.008);
      });
      return false;
    },
  };
}

/* ---------- bean grades in a sieve ---------- */

const GRADES = {
  aa: { s: 1.18, round: 0, col: '#9aa365' },
  a: { s: 1.0, round: 0, col: '#96a062' },
  b: { s: 0.86, round: 0, col: '#929b5e' },
  pb: { s: 0.92, round: 1, col: '#9aa168' },
  c: { s: 0.7, round: 0, col: '#8c935a', broken: 1 },
};
function meshTex() {
  const t = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#6d6a63'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26221e';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(10, 10);
  return t;
}
function gradeView(M, el) {
  const g = new Group();
  const frame = new Mesh(lathe([[0.42, 0], [0.44, 0], [0.44, 0.12], [0.42, 0.12]], 64), M.wood);
  frame.material = M.wood; g.add(frame);
  g.add(new Mesh(new TorusGeometry(0.43, 0.012, 8, 64), M.copper).rotateX(Math.PI / 2).translateZ(-0.12));
  const sieve = new Mesh(CircleGeo(0.42), std('#ffffff', 0.6, 0.6, { map: meshTex() })); sieve.rotation.x = -Math.PI / 2; sieve.position.y = 0.03; g.add(sieve);
  const roundGeo = new SphereGeometry(1, 14, 10);
  roundGeo.scale(0.62, 0.55, 0.85);
  const N = 150;
  const mat = std('#ffffff', 0.85);
  const flat = new InstancedMesh(BEAN_GEO, mat, N);
  const round = new InstancedMesh(roundGeo, mat, N);
  g.add(flat); g.add(round);
  tmp.position.set(0, 0.05, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0.001); tmp.updateMatrix();
  for (let i = 0; i < N; i++) { flat.setMatrixAt(i, tmp.matrix); round.setMatrixAt(i, tmp.matrix); }
  const r = rng(13), base = [];
  for (let i = 0; i < N; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 0.34;
    base.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: r() * 0.05 * (1 - d / 0.34), rot: [r() * 6.28, r() * 6.28, r() * 6.28], j: 0.85 + r() * 0.3, br: r() });
  }
  let s = 1, rd = 0, last = '';
  const col = new Color('#96a062'), ct = new Color();
  return {
    group: g, fov: 26, margin: 1.1, elev: 0.75, look: 0.5, spin: 0.15, shadow: true, size: { w: 0.9, h: 0.35 },
    update(t, dt, v, reduced) {
      const G = GRADES[el.dataset.grade] || GRADES.a;
      const k = reduced ? 1 : Math.min(1, dt * 4);
      s += (G.s - s) * k; rd += (G.round - rd) * k;
      ct.set(G.col); col.lerp(ct, k);
      const key = el.dataset.grade;
      for (let i = 0; i < N; i++) {
        const b = base[i];
        let sc = 0.028 * s * b.j;
        if (G.broken && b.br < 0.4) sc *= 0.6;
        tmp.position.set(b.x, 0.03 + sc * 0.5 + b.h, b.z); tmp.rotation.set(...b.rot);
        tmp.scale.setScalar(sc * (1 - rd)); tmp.updateMatrix(); flat.setMatrixAt(i, tmp.matrix);
        tmp.scale.setScalar(sc * rd); tmp.updateMatrix(); round.setMatrixAt(i, tmp.matrix);
        ct.copy(col).offsetHSL(0, 0, ((i * 29) % 9 - 4) * 0.01);
        flat.setColorAt(i, ct); round.setColorAt(i, ct);
      }
      flat.instanceMatrix.needsUpdate = round.instanceMatrix.needsUpdate = true;
      flat.instanceColor.needsUpdate = round.instanceColor.needsUpdate = true;
      flat.visible = rd < 0.99; round.visible = rd > 0.01;
      const busy = Math.abs(G.s - s) > 0.003 || Math.abs(G.round - rd) > 0.003 || key !== last;
      last = key;
      return busy;
    },
  };
}

/* ---------- blend lab: a jar of layers and a filter coffee ---------- */

function layerTex(base, dot, bean) {
  const t = tex(256, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(bean ? 3 : 9);
    if (bean) {
      for (let i = 0; i < 120; i++) {
        const x = r() * w, y = r() * h, a = r() * 3.14;
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = dot; g.beginPath(); g.ellipse(0, 0, 7, 10, 0, 0, 6.29); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 8); g.stroke();
        g.restore();
      }
    } else {
      for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? dot : 'rgba(0,0,0,.2)'; g.fillRect(r() * w, r() * h, 2, 2); }
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 1);
  return t;
}
function blendView(M, el) {
  const g = new Group();
  g.add(box(1.1, 0.04, 0.6, M.wood, 0, 0.02, 0));
  // jar
  const J = new Group(); J.position.set(-0.22, 0.04, 0); g.add(J);
  const JR = 0.17, JH = 0.5;
  J.add(new Mesh(lathe([[0, 0], [JR, 0], [JR + 0.005, 0.02], [JR + 0.005, JH], [JR - 0.02, JH + 0.04], [JR - 0.02, JH + 0.06], [0, JH + 0.06]].map(([x, y]) => [x, y]), 48), M.glass));
  J.add(cyl(JR - 0.01, JR - 0.01, 0.05, M.woodDk, 0, JH + 0.085, 0, 40));
  const LAYERS = [
    { k: 'a', mat: new MeshStandardMaterial({ map: layerTex('#6b3c1e', '#9a5f33', true), roughness: 0.6 }) },
    { k: 'r', mat: new MeshStandardMaterial({ map: layerTex('#2c160c', '#4e2a17', true), roughness: 0.45 }) },
    { k: 'c', mat: new MeshStandardMaterial({ map: layerTex('#7a4126', '#a35a34', false), roughness: 0.95 }) },
  ];
  LAYERS.forEach((L) => { L.m = new Mesh(new CylinderGeometry(JR - 0.008, JR - 0.008, 1, 40), L.mat); L.h = 0.15; L.m.scale.y = 0.001; L.m.position.y = 0.05; J.add(L.m); });
  // tumbler and dabara
  const C = new Group(); C.position.set(0.25, 0.04, 0.05); g.add(C);
  C.add(new Mesh(lathe([[0, 0], [0.16, 0], [0.17, 0.01], [0.16, 0.05], [0.13, 0.07], [0.17, 0.13], [0.18, 0.14], [0.17, 0.145], [0.12, 0.08], [0.14, 0.06], [0, 0.06]], 40), M.steel));
  C.add(new Mesh(lathe([[0, 0], [0.065, 0], [0.068, 0.01], [0.09, 0.32], [0.095, 0.33], [0.088, 0.33], [0.083, 0.31], [0.06, 0.02], [0, 0.02]], 40), M.steel).translateY(0.06));
  const coffee = cyl(0.086, 0.086, 0.01, M.foam, 0, 0.06 + 0.31, 0, 32); C.add(coffee);
  const steam = [];
  for (let i = 0; i < 4; i++) { const s = ball(0.03, M.smoke.clone(), 0, 0.42, 0, 10); steam.push(s); C.add(s); }
  const foamC = new Color(), foamT = new Color();
  return {
    group: g, fov: 26, margin: 1.15, elev: 0.18, look: 0.9, spin: 0, clamp: 0.6, rot: -0.2, size: { w: 1.1, h: 0.7 },
    update(t, dt, v, reduced) {
      const a = +el.dataset.a || 0, r = +el.dataset.r || 0, c = +el.dataset.c || 0, sum = Math.max(1, a + r + c);
      const k = reduced ? 1 : Math.min(1, dt * 4);
      let y = 0.02, busy = false;
      // chicory at the bottom, then robusta, then arabica
      for (const L of [LAYERS[2], LAYERS[1], LAYERS[0]]) {
        const tgtH = (({ a, r, c })[L.k] / sum) * (JH - 0.06);
        L.h += (tgtH - L.h) * k;
        if (Math.abs(tgtH - L.h) > 0.001) busy = true;
        L.m.visible = L.h > 0.003;
        L.m.scale.y = Math.max(0.001, L.h);
        L.m.position.y = y + L.h / 2;
        L.mat.map.repeat.set(3, Math.max(0.05, L.h * 6));
        y += L.h;
      }
      // darker, stronger cup with more robusta and chicory
      const strength = (r * 1.0 + c * 1.3) / sum;
      foamT.set('#d6b08a').lerp(new Color('#7a4a2a'), MathUtils.clamp(strength, 0, 1));
      foamC.copy(coffee.material.color); foamC.lerp(foamT, k);
      coffee.material = coffee.material === M.foam ? M.foam.clone() : coffee.material;
      coffee.material.color.copy(foamC);
      steam.forEach((s, i) => {
        const f = ((reduced ? 0.4 : t * 0.4) + i / steam.length) % 1;
        s.position.set(Math.sin(f * 6 + i) * 0.03, 0.4 + f * 0.25, 0);
        s.scale.setScalar(0.6 + f * 1.5);
        s.material.opacity = reduced ? 0.1 : 0.3 * (1 - f);
      });
      return busy;
    },
  };
}

/* ---------- products ---------- */

function pWhole(M) {
  return { group: pouchMesh(M, std('#2f1a12', 0.55), labelTex('WHOLE BEAN', 'Estate Arabica', '#f4e9d8', ESPRESSO, COPPER)), fov: 24, margin: 1.2, elev: 0.15, spin: 0.4, shadow: true };
}
function pGround(M) {
  const g = pouchMesh(M, M.kraft, labelTex('FILTER GROUND', 'Medium grind', '#fff7ea', ESPRESSO, CHERRY));
  const beans = beanHeap(14, { r: 0.12, size: 0.022, h: 0.01, seed: 31 }, std(ROASTS.medium.c, 0.5)); beans.position.set(0.24, 0, 0.16); g.add(beans);
  return { group: g, fov: 24, margin: 1.2, elev: 0.15, spin: 0.4, shadow: true };
}
function pTin(M) {
  const g = new Group();
  const lab = tex(1024, 200, (c, w, h) => {
    c.fillStyle = CHERRY; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f4e1c4'; c.textBaseline = 'middle'; c.font = `400 58px ${DISPLAY}`; spaced(c, BRAND, w / 2, 74, 4);
    c.font = `700 24px ${SANS}`; spaced(c, 'FILTER COFFEE · WITH CHICORY', w / 2, 138, 3);
    c.fillStyle = '#e0b25c'; c.fillRect(0, 10, w, 6); c.fillRect(0, h - 16, w, 6);
  });
  g.add(new Mesh(new CylinderGeometry(0.16, 0.16, 0.34, 48, 1, true), new MeshStandardMaterial({ map: lab, roughness: 0.35, metalness: 0.3 })).translateY(0.18).rotateY(Math.PI));
  g.add(cyl(0.162, 0.162, 0.03, M.steel, 0, 0.015, 0, 48));
  g.add(cyl(0.168, 0.168, 0.05, M.steel, 0, 0.37, 0, 48));
  g.add(new Mesh(new TorusGeometry(0.168, 0.008, 8, 48), M.brass).rotateX(Math.PI / 2).translateZ(-0.395));
  return { group: g, fov: 24, margin: 1.4, elev: 0.18, spin: 0.4, shadow: true };
}
function pInstant(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.13, 0], [0.14, 0.02], [0.14, 0.3], [0.11, 0.34], [0.11, 0.36], [0, 0.36]], 40), M.glass));
  const fill = cyl(0.13, 0.13, 0.26, M.granule, 0, 0.14, 0, 40); g.add(fill);
  g.add(cyl(0.12, 0.12, 0.06, M.enamel, 0, 0.39, 0, 40));
  const lab = tex(1024, 160, (c, w, h) => {
    c.fillStyle = '#f4e9d8'; c.fillRect(0, 0, w, h);
    c.fillStyle = ESPRESSO; c.textBaseline = 'middle'; c.font = `400 52px ${DISPLAY}`; spaced(c, BRAND, w / 2, 64, 4);
    c.fillStyle = CHERRY; c.font = `700 24px ${SANS}`; spaced(c, 'INSTANT COFFEE', w / 2, 118, 4);
  });
  g.add(new Mesh(new CylinderGeometry(0.143, 0.143, 0.14, 48, 1, true), new MeshStandardMaterial({ map: lab, roughness: 0.6 })).translateY(0.16).rotateY(Math.PI));
  return { group: g, fov: 24, margin: 1.4, elev: 0.18, spin: 0.4, shadow: true };
}
function pDrip(M) {
  const g = new Group();
  const lab = labelTex('DRIP BAGS', '10 single cups', '#fff7ea', ESPRESSO, LEAF);
  const cartM = [M.cream, M.cream, new MeshStandardMaterial({ map: lab, roughness: 0.6 }), M.cream, M.cream, M.cream];
  const cart = new Mesh(new BoxGeometry(0.3, 0.36, 0.12), cartM); cart.position.set(-0.06, 0.18, -0.04); g.add(cart);
  for (let i = 0; i < 3; i++) {
    const bag = box(0.13, 0.15, 0.008, M.paperW, 0.14 + i * 0.03, 0.075, 0.08 + i * 0.03);
    bag.rotation.set(-0.15, -0.4 + i * 0.2, 0.05 * i); g.add(bag);
    const tag = box(0.06, 0.02, 0.009, M.enamel, 0.14 + i * 0.03, 0.14, 0.085 + i * 0.03); tag.rotation.copy(bag.rotation); g.add(tag);
  }
  return { group: g, fov: 24, margin: 1.2, elev: 0.2, spin: 0.4, shadow: true };
}
function pKit(M) {
  const g = new Group();
  // two-part South Indian filter
  g.add(cyl(0.11, 0.1, 0.2, M.steel, -0.1, 0.1, 0, 40));
  g.add(cyl(0.1, 0.1, 0.16, M.steel, -0.1, 0.28, 0, 40));
  g.add(cyl(0.105, 0.105, 0.02, M.steel, -0.1, 0.37, 0, 40));
  g.add(ball(0.025, M.steel, -0.1, 0.39, 0, 14));
  // tumbler and dabara
  const C = new Group(); C.position.set(0.15, 0, 0.06); g.add(C);
  C.add(new Mesh(lathe([[0, 0], [0.12, 0], [0.125, 0.01], [0.1, 0.05], [0.13, 0.1], [0.12, 0.105], [0.09, 0.055], [0, 0.04]], 36), M.brass));
  C.add(new Mesh(lathe([[0, 0], [0.05, 0], [0.07, 0.22], [0.075, 0.23], [0.068, 0.23], [0.046, 0.015], [0, 0.015]], 36), M.brass).translateY(0.04));
  C.add(cyl(0.066, 0.066, 0.01, M.foam, 0, 0.26, 0, 28));
  return { group: g, fov: 24, margin: 1.2, elev: 0.22, spin: 0.4, shadow: true };
}

/* ---------- cupping table ---------- */

function cupping(M) {
  const g = new Group();
  g.add(box(1.3, 0.05, 0.5, M.wood, 0, 0.025, 0));
  const bowls = [];
  for (let i = 0; i < 5; i++) {
    const b = new Group(); b.position.set(-0.5 + i * 0.25, 0.05, 0); g.add(b);
    b.add(new Mesh(lathe([[0, 0], [0.05, 0], [0.07, 0.03], [0.085, 0.1], [0.088, 0.105], [0.08, 0.1], [0.064, 0.032], [0, 0.015]], 36), M.ceramic));
    const crust = cyl(0.079, 0.079, 0.01, i === 2 ? M.foam : M.liquid, 0, 0.09, 0, 28); b.add(crust);
    const card = box(0.08, 0.002, 0.05, M.paperW, 0, 0.001, 0.13); b.add(card);
    bowls.push(b);
  }
  const spoon = new Group(); g.add(spoon);
  spoon.add(new Mesh(new SphereGeometry(0.03, 18, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), M.chrome));
  const sh = cyl(0.006, 0.006, 0.26, M.chrome, 0, 0.13, -0.02, 8); sh.rotation.x = -0.15; spoon.add(sh);
  const steam = [];
  for (let i = 0; i < 5; i++) { const s = ball(0.025, M.smoke.clone(), -0.5 + i * 0.25, 0.2, 0, 10); steam.push(s); g.add(s); }
  return {
    group: g, fov: 24, margin: 1.06, elev: 0.45, look: 0.6, spin: 0, clamp: 0.4, rot: 0, size: { w: 1.3, h: 0.45 },
    update(t, dt, v, reduced) {
      const ph = reduced ? 0.3 : (t * 0.18) % 1;
      const idx = Math.floor(ph * 5) % 5, f = (ph * 5) % 1;
      const dip = Math.sin(Math.min(1, f * 2) * Math.PI);
      spoon.position.set(-0.5 + idx * 0.25 + 0.02, 0.24 - dip * 0.11, 0.02);
      spoon.rotation.z = -0.4 + dip * 0.3;
      steam.forEach((s, i) => {
        const q = ((reduced ? 0.4 : t * 0.35) + i * 0.21) % 1;
        s.position.y = 0.17 + q * 0.25; s.position.x = -0.5 + i * 0.25 + Math.sin(q * 5 + i) * 0.02;
        s.scale.setScalar(0.6 + q * 1.4); s.material.opacity = reduced ? 0.08 : 0.25 * (1 - q);
      });
      return false;
    },
  };
}

/* ---------- registry ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    cherry: () => cherryBranch(M),
    cure: () => curingYard(M),
    roast: () => roastBean(M),
    grind: () => grinder(M),
    pack: () => packLine(M),
    grade: (el) => gradeView(M, el),
    blend: (el) => blendView(M, el),
    p1: () => pWhole(M),
    p2: () => pGround(M),
    p3: () => pTin(M),
    p4: () => pInstant(M),
    p5: () => pDrip(M),
    p6: () => pKit(M),
    cup: () => cupping(M),
  };
}
