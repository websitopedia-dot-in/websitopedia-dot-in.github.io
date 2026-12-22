/*
 * Tarangika Exim (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The port with its container ship and
 * quay crane, the six product scenes, the trade route globe, the cutaway
 * container that fills from the load calculator and the export crate are all
 * built in code; the map, prints, labels and stamps are drawn on 2D canvases.
 * There are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-stage (hero), data-route
 * (globe), data-box / data-fill (container) or data-done (enquiry crate).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning and the loops; the scene then
 * redraws only on scroll, resize, drag or a button press.
 * Low-power devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-body.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry,
  Shape, Path, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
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

const DISPLAY = '"Big Shoulders Display", "Arial Narrow", sans-serif';
const SANS = '"Red Hat Text", system-ui, sans-serif';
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
  if (model.center) { obj.position.x -= model.center.x; obj.position.z -= model.center.z; }
  else { obj.position.x -= c.x; obj.position.z -= c.z; }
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

// Container colours: rust, navy blue, green, teal, mustard, grey, white, maroon.
const PALETTE = ['#c4522b', '#2c5d8a', '#3f7d4e', '#1f7a8c', '#d9a636', '#8d9399', '#e4e1da', '#7b2e3b'];

function corrugation(rep = 1) {
  const t = tex(256, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      const grd = g.createLinearGradient(x, 0, x + 8, 0);
      grd.addColorStop(0, '#d6d6d6'); grd.addColorStop(0.45, '#ffffff'); grd.addColorStop(1, '#a4a4a4');
      g.fillStyle = grd; g.fillRect(x, 4, 8, h - 8);
    }
    g.fillStyle = '#8a8a8a';
    g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4); g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h);
  });
  if (rep !== 1) { t.wrapS = RepeatWrapping; t.repeat.set(rep, 1); }
  return t;
}

function materials() {
  const corr = corrugation();
  return {
    boxes: PALETTE.map((c) => std(c, 0.62, 0.25, { map: corr })),
    concrete: std('#cbc7bd', 0.92),
    concreteDk: std('#9f9a8f', 0.95),
    asphalt: std('#4c5157', 0.9),
    lineY: std('#f2c230', 0.55),
    lineW: std('#efece4', 0.6),
    water: new MeshPhysicalMaterial({ color: '#2a6f8f', roughness: 0.14, metalness: 0.05, clearcoat: 1, map: waterTex(), alphaMap: waterFade(), transparent: true }),
    hullRed: std('#8f2d24', 0.6),
    hullNavy: std('#17324a', 0.45, 0.2),
    white: std('#f3f1ec', 0.5),
    offwhite: std('#dcd8cf', 0.6),
    crane: std('#d24e2a', 0.45, 0.25),
    craneDk: std('#9c3519', 0.5, 0.25),
    yellow: std('#f2b705', 0.45, 0.1),
    slate: std('#26313a', 0.55, 0.2),
    black: std('#1d1f21', 0.6),
    tyre: std('#18191b', 0.85),
    glass: new MeshPhysicalMaterial({ color: '#7fa9bd', roughness: 0.06, metalness: 0.2, clearcoat: 1 }),
    glassDk: new MeshPhysicalMaterial({ color: '#23404f', roughness: 0.05, metalness: 0.3, clearcoat: 1 }),
    steel: metal('#c4c9ce', 0.3),
    steelDk: metal('#7f868d', 0.35),
    brass: metal('#c9a04a', 0.22),
    wood: std('#b3804d', 0.75),
    woodDk: std('#86593a', 0.8),
    woodLt: std('#d8b385', 0.7),
    kraft: std('#c49a6c', 0.85),
    rubber: std('#b8352b', 0.7),
    green: glow('#4fe08a', 1.4),
    greenSolid: std('#2f9e5a', 0.5),
    amberGlow: glow('#ffb04a', 1.5),
    lampGlow: glow('#ffd48a', 1.3),
    teal: std('#1f7a8c', 0.5),
    navy: std('#0e2433', 0.5),
    ice: new MeshPhysicalMaterial({ color: '#e8f4f8', roughness: 0.15, transmission: 0, clearcoat: 1, transparent: true, opacity: 0.85 }),
    shrimp: std('#f0855a', 0.45),
    shrimpDk: std('#d9643c', 0.5),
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
// A round bar between two points.
function beam(a, b, r, mat, seg = 8) {
  const d = b.clone().sub(a);
  const m = new Mesh(new CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
const ease = (x) => x * x * (3 - 2 * x);
const lerp = MathUtils.lerp;
const approach = (cur, target, step) => (Math.abs(target - cur) <= step ? target : cur + Math.sign(target - cur) * step);
const seg01 = (f, a, b) => MathUtils.clamp((f - a) / (b - a), 0, 1);

// A wooden pallet, its top at y = 0.13.
function pallet(M, w, d) {
  const g = new Group();
  const n = 5;
  for (let i = 0; i < n; i++) g.add(block(w, 0.025, d / (n + 2), M.wood, 0, 0.105, -d / 2 + d / (n + 2) / 2 + i * (d - d / (n + 2)) / (n - 1)));
  for (const x of [-w / 2 + 0.06, 0, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, 0, d / 2 - 0.06]) g.add(block(0.1, 0.06, 0.1, M.woodDk, x, 0.045, z));
  for (const x of [-w / 2 + 0.06, 0, w / 2 - 0.06]) g.add(block(0.1, 0.022, d, M.wood, x, 0.022, 0));
  return g;
}

// A soft box (a filled sack or a pillow), scaled to w x h x d.
function pillowGeo(w, h, d, round = 0.55) {
  const geo = new BoxGeometry(1, 1, 1, 10, 6, 10);
  const p = geo.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize().multiplyScalar(0.62);
    v.lerp(n, round);
    p.setXYZ(i, v.x * w, v.y * h, v.z * d);
  }
  geo.computeVertexNormals();
  return geo;
}

/* ---------- canvas textures ---------- */

function waterTex() {
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    const R = rng(7);
    for (let i = 0; i < 70; i++) {
      const x = R() * w, y = R() * h, l = 10 + R() * 26;
      g.strokeStyle = `rgba(150,190,210,${0.25 + R() * 0.35})`;
      g.lineWidth = 1.5 + R() * 1.5;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(5, 3);
  return t;
}
function textTex(w, h, draw) { return tex(w, h, draw); }
// Opaque along the quay, fading out to the far side and both ends.
function waterFade() {
  return tex(128, 128, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = Math.min(1, Math.min(x, w - 1 - x) / (w * 0.34));
      const fy = Math.min(1, (y / h) / 0.75);
      const a = Math.round(255 * smooth(0, 1, fx) * smooth(0, 1, fy));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = a; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
}

function shipNameTex() {
  return textTex(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#f3f1ec';
    g.font = `800 44px ${DISPLAY}`;
    g.textBaseline = 'middle';
    spaced(g, 'TARANGIKA STAR', w / 2, h / 2 + 2, 6);
  });
}
function bridgeWinTex() {
  return textTex(256, 64, (g, w, h) => {
    g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#23404f';
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) g.fillRect(8 + i * 27, 8 + row * 19, 20, 11);
  });
}
function jutePrint(top, mid, bot, ink = '#7a2e1c') {
  return textTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c9a46e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(110,80,40,.25)'; g.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 34px ${DISPLAY}`; g.fillText(top, w / 2, h / 2 - 46);
    g.font = `800 50px ${DISPLAY}`; g.fillText(mid, w / 2, h / 2 + 4);
    g.font = `700 22px ${SANS}`; g.fillText(bot, w / 2, h / 2 + 50);
    g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(28, 70, w - 56, h - 140);
  });
}
function cartonTex(kind) {
  return textTex(256, 192, (g, w, h) => {
    g.fillStyle = kind === 'frozen' ? '#eef4f7' : '#c79c6c'; g.fillRect(0, 0, w, h);
    g.fillStyle = kind === 'frozen' ? '#2c5d8a' : 'rgba(120,80,40,.35)';
    g.fillRect(w / 2 - 14, 0, 28, h);
    g.fillStyle = kind === 'frozen' ? '#2c5d8a' : '#5e3b1d';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 30px ${DISPLAY}`;
    g.fillText(kind === 'frozen' ? 'FROZEN · IQF' : 'TARANGIKA', w / 2, h / 2 - 22);
    g.font = `700 18px ${SANS}`;
    g.fillText(kind === 'frozen' ? 'KEEP AT −18 °C' : 'MADE IN INDIA', w / 2, h / 2 + 16);
    g.strokeStyle = g.fillStyle; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
  });
}
function speckleTex(base, dots, n = 900, seed = 3, size = 2.2) {
  return textTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      g.fillStyle = dots[(R() * dots.length) | 0];
      g.beginPath(); g.arc(R() * w, R() * h, 0.4 + R() * size, 0, 7); g.fill();
    }
  });
}
function stripeTex(a, b, kind) {
  return textTex(128, 128, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    if (kind === 0) for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h);
    else if (kind === 1) for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 16; x < w; x += 32) g.fillRect(x, y, 16, 16);
    else { for (let y = 8; y < h; y += 24) { g.fillRect(0, y, w, 3); } for (let x = 8; x < w; x += 24) g.fillRect(x, 0, 3, h); }
  });
}
function labelTex(done) {
  return textTex(512, 384, (g, w, h) => {
    g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e2433'; g.fillRect(0, 0, w, 70);
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `800 40px ${DISPLAY}`; g.fillText('TARANGIKA EXIM', 22, 37);
    g.font = `700 18px ${SANS}`; g.textAlign = 'right'; g.fillText('EXPORT CARGO', w - 22, 37);
    g.fillStyle = '#0e2433'; g.textAlign = 'left';
    const rows = [['FROM', 'Nellore, Andhra Pradesh, India'], ['VIA', 'Krishnapatnam port'], ['TO', 'Your port, your country'], ['GOODS', 'As per your enquiry']];
    rows.forEach(([k, v], i) => {
      g.font = `700 16px ${SANS}`; g.fillStyle = '#5b6b75'; g.fillText(k, 22, 104 + i * 52);
      g.font = `600 24px ${SANS}`; g.fillStyle = '#0e2433'; g.fillText(v, 120, 104 + i * 52);
    });
    // barcode
    const R = rng(11);
    for (let x = 22; x < w - 22;) { const bw = 2 + (R() * 4 | 0); g.fillRect(x, h - 62, bw, 42); x += bw + 2 + (R() * 4 | 0); }
    g.strokeStyle = '#0e2433'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
  });
}
function stampTex() {
  return textTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.translate(w / 2, h / 2); g.rotate(-0.12);
    g.strokeStyle = '#c0302a'; g.fillStyle = '#c0302a';
    g.lineWidth = 9; g.strokeRect(-210, -82, 420, 164);
    g.lineWidth = 3; g.strokeRect(-196, -68, 392, 136);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 64px ${DISPLAY}`; g.fillText('ENQUIRY', 0, -18);
    g.font = `800 40px ${DISPLAY}`; g.fillText('RECEIVED', 0, 36);
  });
}
function sideTex() {
  return textTex(256, 192, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#2a1d12'; g.textAlign = 'center'; g.textBaseline = 'middle';
    // this way up arrows
    for (const x of [86, 170]) { g.fillRect(x - 6, 50, 12, 46); g.beginPath(); g.moveTo(x - 22, 56); g.lineTo(x, 26); g.lineTo(x + 22, 56); g.fill(); }
    g.fillRect(56, 104, 144, 6);
    g.font = `800 26px ${DISPLAY}`; g.fillText('THIS WAY UP', w / 2, 136);
    g.font = `700 18px ${SANS}`; g.fillText('MADE IN INDIA', w / 2, 166);
  });
}
function badgeTex() {
  return textTex(512, 160, (g, w, h) => {
    g.fillStyle = '#1f8a4c';
    g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 70); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(60, 82); g.lineTo(92, 112); g.lineTo(148, 50); g.stroke();
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `800 56px ${DISPLAY}`; g.fillText('QUALITY CHECKED', 172, 84, w - 196);
  });
}
function pinLabelTex(text, home) {
  return textTex(512, 128, (g, w, h) => {
    g.font = `800 64px ${DISPLAY}`;
    const tw = g.measureText(text).width + 48;
    g.fillStyle = home ? '#d4572a' : 'rgba(14,36,51,.88)';
    g.beginPath(); g.roundRect((w - tw) / 2, 18, tw, 92, 46); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, 66);
  });
}

/* ---------- the world map (rough coastlines, lat/lon) ---------- */

const LAND = [
  // Africa
  [[37, -10], [35, 10], [33, 11], [32, 20], [31, 32], [22, 37], [12, 43], [11, 51], [2, 46], [-4, 40], [-10, 40], [-16, 41], [-26, 33], [-34, 26], [-34, 18], [-29, 16], [-17, 12], [-6, 12], [4, 9], [5, -5], [5, -8], [8, -13], [11, -16], [15, -17], [21, -17], [28, -13], [33, -8]],
  // Eurasia
  [[36, -6], [43, -9], [48, -4], [51, 2], [54, 8], [57, 8], [58, 6], [62, 5], [70, 20], [71, 28], [69, 40], [67, 60], [73, 70], [73, 80], [76, 100], [73, 113], [71, 130], [70, 160], [66, 180], [60, 163], [59, 155], [53, 141], [46, 138], [40, 129], [35, 127], [38, 121], [31, 122], [23, 117], [21, 108], [16, 108], [10, 106], [9, 104], [13, 100], [7, 100], [1, 104], [5, 100], [16, 98], [22, 91], [19, 85], [15, 80], [10, 80], [8, 77], [15, 74], [22, 69], [25, 61], [26, 57], [24, 57], [22, 60], [17, 55], [13, 45], [17, 42], [28, 34], [30, 33], [31, 32], [36, 36], [37, 27], [41, 29], [40, 26], [38, 24], [40, 20], [45, 13], [40, 18], [38, 16], [44, 8], [43, 3], [38, 0]],
  // Arabian gulf coast back to Kuwait (fills Arabia)
  [[30, 48], [27, 50], [24, 51], [24, 56], [22, 60], [17, 55], [13, 45], [17, 42], [28, 34], [30, 35], [33, 44]],
  // North America
  [[70, -165], [71, -156], [70, -140], [69, -120], [72, -95], [64, -88], [59, -94], [55, -82], [52, -79], [60, -77], [62, -75], [58, -62], [52, -56], [47, -53], [45, -66], [41, -70], [37, -76], [32, -81], [27, -80], [25, -81], [30, -84], [29, -90], [29, -95], [22, -98], [19, -96], [21, -87], [16, -88], [11, -84], [8, -77], [9, -80], [15, -93], [20, -105], [23, -110], [31, -113], [29, -116], [34, -119], [40, -124], [48, -125], [55, -131], [59, -140], [60, -147], [58, -153], [55, -163], [60, -165], [65, -168]],
  // Greenland
  [[60, -44], [66, -37], [70, -22], [77, -18], [82, -30], [83, -45], [78, -72], [76, -68], [70, -54], [65, -52]],
  // South America
  [[12, -72], [11, -63], [8, -60], [5, -52], [0, -50], [-5, -35], [-13, -39], [-23, -41], [-25, -48], [-34, -53], [-39, -57], [-42, -64], [-52, -68], [-55, -67], [-53, -74], [-42, -73], [-30, -71], [-18, -70], [-14, -76], [-5, -81], [1, -80], [7, -78], [9, -77]],
  // Australia
  [[-11, 132], [-12, 137], [-17, 140], [-11, 142], [-19, 147], [-25, 153], [-33, 152], [-38, 148], [-38, 141], [-35, 136], [-32, 133], [-35, 118], [-32, 115], [-22, 114], [-20, 119], [-15, 125], [-14, 129]],
  [[5, 95], [-6, 106], [-3, 104], [2, 100]],          // Sumatra
  [[-6, 106], [-8, 114], [-7, 106]],                  // Java
  [[7, 117], [1, 119], [-4, 114], [1, 109]],          // Borneo
  [[31, 130], [35, 135], [41, 141], [45, 142], [38, 138], [34, 132]], // Japan
  [[50, -5], [51, 1], [53, 0], [56, -2], [58, -4], [57, -6], [54, -3], [52, -5]], // Britain
  [[-12, 49], [-25, 47], [-25, 44], [-16, 44]],       // Madagascar
  [[9.8, 80], [7, 82], [6, 80.2]],                    // Sri Lanka
  [[-1, 131], [-8, 141], [-10, 148], [-6, 147], [-2, 140]], // New Guinea
  [[18, 120], [14, 124], [7, 126], [10, 122], [14, 120]], // Philippines
];

function globeTex() {
  return tex(2048, 1024, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#0f2b3e'); grd.addColorStop(0.5, '#17425a'); grd.addColorStop(1, '#0f2b3e');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // grid lines every 30 degrees
    g.strokeStyle = 'rgba(160,200,220,.13)'; g.lineWidth = 2;
    for (let lon = -180; lon <= 180; lon += 30) { const x = (lon + 180) / 360 * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let lat = -60; lat <= 60; lat += 30) { const y = (90 - lat) / 180 * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // land mask at low resolution
    const mw = 512, mh = 256;
    const m = document.createElement('canvas'); m.width = mw; m.height = mh;
    const mg = m.getContext('2d');
    mg.fillStyle = '#000';
    for (const poly of LAND) {
      mg.beginPath();
      poly.forEach(([lat, lon], i) => { const x = (lon + 180) / 360 * mw, y = (90 - lat) / 180 * mh; i ? mg.lineTo(x, y) : mg.moveTo(x, y); });
      mg.closePath(); mg.fill();
    }
    mg.fillRect(0, (90 + 68) / 180 * mh, mw, mh);
    const data = mg.getImageData(0, 0, mw, mh).data;
    const sx = w / mw, sy = h / mh;
    for (let y = 1; y < mh; y += 2) for (let x = 1; x < mw; x += 2) {
      if (data[(y * mw + x) * 4 + 3] < 128) continue;
      const lat = 90 - y / mh * 180, lon = x / mw * 360 - 180;
      const india = lat > 6 && lat < 31 && lon > 68 && lon < 89;
      g.fillStyle = india ? '#f08a4b' : '#e8dcc2';
      g.beginPath(); g.arc(x * sx, y * sy, india ? 3.6 : 3, 0, 7); g.fill();
    }
  });
}
function latLon(lat, lon, r = 1) {
  const phi = MathUtils.degToRad(lon + 180), th = MathUtils.degToRad(90 - lat);
  return new Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
}

/* ---------- shipping containers ---------- */

const C20 = { l: 1.21, h: 0.52, w: 0.49 };
let G20;
function container(M, ci, len = 1) {
  G20 ||= new BoxGeometry(C20.l, C20.h, C20.w);
  const m = new Mesh(len === 1 ? G20 : new BoxGeometry(C20.l * len, C20.h, C20.w), M.boxes[ci % M.boxes.length]);
  return m;
}

/* ---------- hero: the port ---------- */

function hull(L, B, d) {
  const s = new Shape();
  s.moveTo(-L / 2 + 0.12, -B / 2);
  s.lineTo(L / 2 - 1.0, -B / 2);
  s.quadraticCurveTo(L / 2 - 0.25, -B / 2, L / 2, 0);
  s.quadraticCurveTo(L / 2 - 0.25, B / 2, L / 2 - 1.0, B / 2);
  s.lineTo(-L / 2 + 0.12, B / 2);
  s.quadraticCurveTo(-L / 2, B / 2, -L / 2, B / 2 - 0.12);
  s.lineTo(-L / 2, -B / 2 + 0.12);
  s.quadraticCurveTo(-L / 2, -B / 2, -L / 2 + 0.12, -B / 2);
  const geo = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function ship(M) {
  const g = new Group();
  const L = 6.4, B = 1.04;
  const red = new Mesh(hull(L, B, 0.26), M.hullRed); red.position.y = -0.14; g.add(red);
  const navy = new Mesh(hull(L, B, 0.5), M.hullNavy); navy.position.y = 0.12; g.add(navy);
  const deck = new Mesh(hull(L - 0.06, B - 0.06, 0.02), M.offwhite); deck.position.y = 0.6; deck.scale.set(0.99, 1, 0.96); g.add(deck);
  // white line at the waterline
  const wl = new Mesh(hull(L + 0.01, B + 0.01, 0.025), M.white); wl.position.y = 0.11; g.add(wl);
  // name on the near side, near the bow
  const name = new Mesh(new PlaneGeometry(1.5, 0.19), new MeshBasicMaterial({ map: shipNameTex(), transparent: true }));
  name.position.set(1.55, 0.44, B / 2 + 0.004); g.add(name);
  const name2 = name.clone(); name2.rotation.y = Math.PI; name2.position.set(1.55, 0.44, -B / 2 - 0.004); g.add(name2);
  // bridge and funnel at the stern
  g.add(block(0.62, 0.82, 0.96, M.white, -2.62, 0.62, 0));
  g.add(block(0.7, 0.04, 1.36, M.white, -2.5, 1.36, 0));            // bridge wings
  const win = new Mesh(new PlaneGeometry(0.94, 0.22), new MeshStandardMaterial({ map: bridgeWinTex(), roughness: 0.4 }));
  win.rotation.y = Math.PI / 2; win.position.set(-2.305, 1.18, 0); g.add(win);
  g.add(block(0.26, 0.36, 0.3, M.crane, -2.84, 1.4, 0));
  g.add(block(0.27, 0.06, 0.31, M.navy, -2.84, 1.66, 0));
  g.add(beam(V(-2.5, 1.4, 0), V(-2.5, 1.85, 0), 0.012, M.white));
  // bow mast and lashing posts
  g.add(beam(V(2.75, 0.62, 0), V(2.75, 1.05, 0), 0.014, M.white));
  g.add(ball(0.025, M.lampGlow, 2.75, 1.07, 0, 8));
  for (const x of [-2.25, -1.0, 0.25, 1.5, 2.55]) g.add(block(0.04, 0.32, B - 0.1, M.offwhite, x - 0.02, 0.62, 0));
  return g;
}

function stsCrane(M) {
  const g = new Group();
  const base = 0.25, top = 2.0, gy = 2.1;
  for (const lx of [-0.42, 0.42]) for (const lz of [0.15, 0.95]) {
    g.add(block(0.075, top - base, 0.075, M.crane, lx, base, lz));
    g.add(block(0.2, 0.08, 0.13, M.slate, lx, base, lz));
  }
  for (const lz of [0.15, 0.95]) { g.add(box(0.92, 0.07, 0.09, M.crane, 0, top, lz)); g.add(box(0.92, 0.05, 0.07, M.craneDk, 0, 0.95, lz)); }
  for (const lx of [-0.42, 0.42]) { g.add(box(0.075, 0.07, 0.88, M.crane, lx, top, 0.55)); g.add(box(0.06, 0.05, 0.86, M.craneDk, lx, 0.95, 0.55)); }
  // A-frame on top
  const apex = V(0, gy + 0.95, 0.7);
  for (const lx of [-0.24, 0.24]) {
    g.add(beam(V(lx, gy, 0.15), apex.clone().setX(lx * 0.4), 0.025, M.crane));
    g.add(beam(V(lx, gy, 1.15), apex.clone().setX(lx * 0.4), 0.025, M.crane));
  }
  // back-reach girders and machinery house
  for (const lx of [-0.2, 0.2]) g.add(box(0.06, 0.09, 1.6, M.crane, lx, gy, 0.95));
  for (const lx of [-0.42, 0.42]) g.add(beam(V(lx, top, 0.55), V(lx * 0.5, gy, 0.55), 0.03, M.crane));
  g.add(block(0.56, 0.26, 0.42, M.white, 0, gy + 0.045, 1.5));
  g.add(block(0.57, 0.05, 0.43, M.crane, 0, gy + 0.3, 1.5));
  // boom over the water, hinged at the front legs so it can lift
  const boom = new Group();
  boom.position.set(0, gy, 0.15);
  for (const lx of [-0.2, 0.2]) boom.add(box(0.06, 0.09, 2.05, M.crane, lx, 0, -1.02));
  for (let i = 0; i < 6; i++) boom.add(box(0.42, 0.03, 0.03, M.craneDk, 0, -0.03, -0.15 - i * 0.36));
  boom.add(ball(0.022, M.amberGlow, 0, 0.06, -2.04, 8));
  g.add(boom);
  // stays from the apex to the boom tip (inside the boom so they lift with it)
  const stays = [];
  for (const lx of [-0.09, 0.09]) {
    const st = beam(V(0, 0, 0), V(0, 1, 0), 0.008, M.steelDk, 6);
    g.add(st); stays.push({ m: st, lx });
  }
  // trolley with the driver's cab
  const trolley = new Group();
  trolley.add(block(0.5, 0.07, 0.26, M.white, 0, gy + 0.045, 0));
  trolley.add(box(0.16, 0.13, 0.16, M.white, 0.31, gy - 0.07, 0));
  trolley.add(box(0.162, 0.06, 0.162, M.glassDk, 0.31, gy - 0.09, 0));
  g.add(trolley);
  // spreader and its four ropes
  const spreader = new Group();
  spreader.add(box(C20.l + 0.04, 0.05, C20.w + 0.02, M.yellow, 0, 0.025, 0));
  spreader.add(box(0.2, 0.05, 0.2, M.yellow, 0, 0.075, 0));
  g.add(spreader);
  const ropes = [];
  for (const [rx, rz] of [[-0.12, -0.06], [0.12, -0.06], [-0.12, 0.06], [0.12, 0.06]]) {
    const r = cyl(0.006, 0.006, 1, M.steelDk, 0, 0, 0, 5);
    g.add(r); ropes.push({ m: r, rx, rz });
  }
  return { g, boom, trolley, spreader, ropes, stays, apex, gy };
}

function truck(M, ci) {
  const g = new Group();
  g.add(block(1.5, 0.05, 0.4, M.slate, 0, 0.1, 0));
  for (const x of [-0.6, -0.45, 0.38, 0.62]) for (const z of [-0.17, 0.17]) {
    const w = cyl(0.06, 0.06, 0.05, M.tyre, x, 0.07, z, 14); w.rotation.x = Math.PI / 2; g.add(w);
  }
  g.add(block(0.32, 0.3, 0.42, M.boxes[(ci + 3) % 8], 0.6, 0.1, 0));
  g.add(box(0.01, 0.12, 0.36, M.glassDk, 0.765, 0.32, 0));
  const c = container(M, ci); c.position.set(-0.17, 0.15 + C20.h / 2, 0); g.add(c);
  return g;
}

function hero(M, el) {
  const g = new Group();
  const Y0 = 0.25;
  // water and quay
  const water = new Mesh(new PlaneGeometry(11.4, 5.6), M.water);
  water.rotation.x = -Math.PI / 2; water.position.set(0.2, 0.04, -2.8); g.add(water);
  g.add(block(9.4, Y0 + 0.2, 2.7, M.concrete, 0, -0.2, 1.35));
  g.add(block(9.4, 0.012, 0.06, M.lineY, 0, Y0, 0.05));
  for (const lz of [0.15, 0.95]) g.add(block(9.2, 0.02, 0.05, M.steelDk, 0, Y0, lz));
  g.add(block(9.4, 0.006, 0.42, M.asphalt, 0, Y0, 0.55));
  for (let x = -4.3; x < 4.4; x += 0.6) g.add(block(0.3, 0.008, 0.025, M.lineW, x, Y0, 0.55));
  for (let x = -4.4; x <= 4.4; x += 1.1) { g.add(cyl(0.04, 0.05, 0.09, M.black, x, Y0 + 0.045, 0.06, 10)); }
  for (const x of [-4.5, 4.5]) for (const z of [1.15, 2.55]) {
    g.add(beam(V(x, Y0, z), V(x, Y0 + 0.9, z), 0.015, M.slate));
    g.add(ball(0.04, M.lampGlow, x, Y0 + 0.92, z, 8));
  }
  // yard stacks
  const R = rng(21);
  const stackX = [-3.6, -2.35, -1.1, 0.15, 1.4, 2.65];
  for (const z of [1.42, 1.98]) for (const x of stackX) {
    const n = 1 + (R() * 2.4 | 0);
    for (let k = 0; k < n; k++) { const c = container(M, (R() * 8) | 0); c.position.set(x, Y0 + C20.h / 2 + k * C20.h, z); g.add(c); }
  }
  // inspection bay at the left end of the yard
  const insp = new Group(); insp.position.set(3.95, Y0, 1.75); insp.rotation.y = Math.PI / 2; g.add(insp);
  const ic = container(M, 3); ic.position.y = C20.h / 2; insp.add(ic);
  const doors = [];
  for (const s of [-1, 1]) {
    const hinge = new Group(); hinge.position.set(C20.l / 2 + 0.005, C20.h / 2, s * C20.w / 2);
    const leaf = box(0.012, C20.h * 0.96, C20.w / 2, M.boxes[3], 0, 0, -s * C20.w / 4);
    hinge.add(leaf); insp.add(hinge); doors.push({ hinge, s });
  }
  const kraft = new MeshStandardMaterial({ map: cartonTex('dry'), roughness: 0.85 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) insp.add(block(0.2, 0.16, 0.19, kraft, C20.l / 2 - 0.14, 0.01 + i * 0.12 * 0 + j * 0.17, -0.11 + (i % 2) * 0.22));
  const arch = new Group();
  for (const z of [-0.42, 0.42]) arch.add(block(0.06, 0.95, 0.06, M.white, 0, 0, z));
  arch.add(box(0.1, 0.08, 0.92, M.white, 0, 0.95, 0));
  const scanBar = box(0.03, 0.02, 0.8, M.green, 0, 0.9, 0); arch.add(scanBar);
  const scanBeam = new Mesh(new PlaneGeometry(0.8, 0.85), new MeshBasicMaterial({ color: '#4fe08a', transparent: true, opacity: 0.22, side: DoubleSide, depthWrite: false, toneMapped: false }));
  scanBeam.rotation.y = Math.PI / 2; scanBeam.position.y = 0.46; arch.add(scanBeam);
  insp.add(arch);
  const badge = new Sprite(new SpriteMaterial({ map: badgeTex(), transparent: true, depthTest: false }));
  badge.scale.set(1.6, 0.5, 1); badge.position.set(0, 1.35, 0); badge.renderOrder = 5; insp.add(badge);

  // the ship at its berth
  const S = ship(M);
  const BERTH = V(0.25, 0, -0.78), AWAY = V(-1.2, 0, -3.3);
  S.position.copy(BERTH); g.add(S);
  const BAYS = [-1.62, -0.37, 0.88, 2.0];
  const slots = [];
  for (let tier = 0; tier < 2; tier++) for (const bx of BAYS) for (const bz of [0.26, -0.26]) {
    const c = container(M, (R() * 8) | 0);
    c.position.set(bx, 0.62 + C20.h / 2 + tier * C20.h, bz);
    S.add(c); slots.push(c);
  }
  const N = slots.length, PRE = 4;
  // the crane, the box it carries and the trucks
  const K = stsCrane(M); g.add(K.g);
  const carried = container(M, 0); g.add(carried);
  const trucks = [truck(M, 1), truck(M, 4)];
  trucks.forEach((t, i) => { t.position.set(-4.2 + i * 4.2, Y0, 0.55); g.add(t); });

  const st = { p: PRE, ship: 0, cx: BAYS[0] + BERTH.x, scan: 0, scanT: 0, boom: 0, doors: 0, badge: 0 };
  const LANE_Z = 0.55, SAFE = 1.78;
  const slotWorld = (i) => {
    const c = slots[i];
    return V(BERTH.x + c.position.x, c.position.y + 0, BERTH.z + c.position.z);
  };

  function place(sx, sz, sy, holding) {
    // sx, sz: trolley position; sy: bottom of the spreader
    K.g.position.x = sx;
    K.trolley.position.z = sz;
    K.spreader.position.set(0, sy, sz);
    const ty = K.gy - 0.02;
    for (const r of K.ropes) { const h = Math.max(0.02, ty - (sy + 0.1)); r.m.scale.y = h; r.m.position.set(r.rx, sy + 0.1 + h / 2, sz + r.rz); }
    carried.visible = !!holding;
    if (holding) carried.position.set(sx, sy - C20.h / 2 - 0.002, sz);
  }
  function setStays() {
    const a = K.boom.rotation.x;
    const tip = V(0, K.gy + Math.sin(a) * 1.9, 0.15 - Math.cos(a) * 1.9);
    for (const s of K.stays) {
      const from = K.apex.clone().setX(s.lx), to = tip.clone().setX(s.lx * 2);
      const d = to.clone().sub(from);
      s.m.scale.y = d.length();
      s.m.position.copy(from).addScaledVector(d, 0.5);
      s.m.quaternion.setFromUnitVectors(UP, d.normalize());
    }
  }

  let prevStage = 1;
  return {
    group: g, size: { w: 9.6, h: 3.1 }, center: { x: 0.1, z: -0.4 }, rot: Math.PI + 0.32, clamp: 0.85, spin: 0, sway: 0.06, fov: 26,
    elev: 0.48, look: 0.55, back: 0.05, margin: 1.02, still: true,
    update(t, dt, v, reduce) {
      const stage = +el.dataset.stage || 1;
      if (stage !== prevStage) {
        if (stage === 1 && prevStage === 4) { st.p = PRE; }
        if (stage === 2) st.scanT = 0;
        if (stage === 4) st.p = N;
        prevStage = stage;
      }
      let busy = false;
      const k = reduce ? 1 : Math.min(1, dt * 1.6);
      // water drifts
      if (!reduce) { M.water.map.offset.x += dt * 0.012; M.water.map.offset.y += dt * 0.006; }
      // ship leaves at Sail, comes back otherwise
      const shipT = stage === 4 ? 1 : 0;
      const ns = reduce ? shipT : approach(st.ship, shipT, dt * 0.35);
      if (ns !== st.ship) busy = true;
      st.ship = ns;
      const e = ease(st.ship);
      S.position.lerpVectors(BERTH, AWAY, e);
      S.rotation.y = Math.sin(e * Math.PI) * 0.18 - e * 0.06;
      S.position.y = reduce ? 0 : Math.sin(t * 1.1) * 0.012;
      S.rotation.z = reduce ? 0 : Math.sin(t * 0.8) * 0.006;
      // boom up while the ship sails out
      const bt = stage === 4 ? 1.2 : 0;
      K.boom.rotation.x += (bt - K.boom.rotation.x) * k;
      if (Math.abs(bt - K.boom.rotation.x) > 0.002) busy = true;
      setStays();
      // loading
      const loaded = Math.floor(st.p);
      slots.forEach((c, i) => { c.visible = i < loaded; });
      if (stage === 3 && st.ship < 0.02 && st.p < N) {
        if (reduce) st.p = N; else st.p = Math.min(N, st.p + dt / 2.1);
        busy = true;
      }
      const i = Math.floor(st.p), f = st.p - i;
      if (stage === 3 && i < N && st.ship < 0.02) {
        const to = slotWorld(i);
        const fromX = i > PRE ? slotWorld(i - 1).x : st.cx;
        const cx = lerp(fromX, to.x, ease(seg01(f, 0, 0.14)));
        const laneTop = Y0 + C20.h;
        carried.material = slots[i].material;
        let sz, sy, hold = false;
        if (f < 0.14) { sz = LANE_Z; sy = SAFE; }
        else if (f < 0.28) { sz = LANE_Z; sy = lerp(SAFE, laneTop, ease(seg01(f, 0.14, 0.28))); }
        else if (f < 0.42) { sz = LANE_Z; sy = lerp(laneTop, SAFE, ease(seg01(f, 0.28, 0.42))); hold = true; }
        else if (f < 0.64) { sz = lerp(LANE_Z, to.z, ease(seg01(f, 0.42, 0.64))); sy = SAFE; hold = true; }
        else if (f < 0.8) { sz = to.z; sy = lerp(SAFE, to.y + C20.h / 2, ease(seg01(f, 0.64, 0.8))); hold = true; }
        else { sz = to.z; sy = lerp(to.y + C20.h / 2, SAFE, ease(seg01(f, 0.8, 1))); }
        // a box waits on the lane until it is picked up
        stage3Box.visible = f < 0.28;
        stage3Box.material = slots[i].material;
        stage3Box.position.set(cx, Y0 + C20.h / 2, LANE_Z);
        st.cx = cx;
        place(cx, sz, sy, hold);
      } else {
        stage3Box.visible = false;
        const restX = stage === 4 ? 0.6 : st.cx;
        st.cx += (restX - st.cx) * k;
        place(st.cx, stage === 4 ? 1.05 : LANE_Z, SAFE, false);
      }
      // trucks run in Source, then drive off
      trucks.forEach((tr) => {
        if (!reduce) {
          if (tr.position.x < 4.4 || stage === 1) tr.position.x += dt * 1.1;
          if (tr.position.x > 4.4 && stage === 1) tr.position.x = -4.4;
          if (stage === 1 || tr.position.x < 4.4) busy = true;
        }
        const x = tr.position.x;
        const s = MathUtils.clamp(Math.min(x + 4.4, 4.4 - x) / 0.5, 0, 1);
        tr.scale.setScalar(Math.max(0.0001, s));
        tr.visible = s > 0.001;
      });
      // inspection
      const dT = stage === 2 ? 1 : 0;
      st.doors += (dT - st.doors) * k;
      doors.forEach((d) => { d.hinge.rotation.y = d.s * st.doors * 1.9; });
      const ax = Math.abs(dT - st.doors) > 0.003; if (ax) busy = true;
      if (stage === 2) {
        st.scanT += dt;
        arch.visible = true;
        const sp = reduce ? 1 : Math.min(1, st.scanT / 2.4);
        arch.position.x = lerp(-0.95, 0.95, ease(sp));
        arch.scale.y = 1;
        scanBeam.material.opacity = 0.18 + (reduce ? 0 : Math.sin(t * 9) * 0.06);
        const bt2 = sp >= 1 ? 1 : 0;
        st.badge += (bt2 - st.badge) * (reduce ? 1 : Math.min(1, dt * 4));
        if (sp < 1 || Math.abs(bt2 - st.badge) > 0.003) busy = true;
        busy = true;
      } else {
        st.badge += (0 - st.badge) * (reduce ? 1 : Math.min(1, dt * 4));
        arch.position.x = -0.95;
        arch.visible = false;
      }
      badge.material.opacity = st.badge;
      badge.position.y = 1.25 + st.badge * 0.1;
      badge.visible = st.badge > 0.01;
      return busy;
    },
  };
}
let stage3Box;
const _hero = hero;
// stage3Box needs the materials; it is made inside a small wrapper
function heroView(M, el) {
  stage3Box = container(M, 0);
  const h = _hero(M, el);
  h.group.add(stage3Box);
  stage3Box.visible = false;
  return h;
}

/* ---------- product scenes ---------- */

function prRice(M) {
  const g = new Group();
  g.add(pallet(M, 1.32, 0.96));
  const mat = new MeshStandardMaterial({ map: jutePrint('TARANGIKA', 'SONA MASOORI', 'NELLORE RICE · 25 KG'), roughness: 0.95 });
  const geo = pillowGeo(0.62, 0.22, 0.44);
  const at = (x, y, z, ry = 0) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  for (const x of [-0.32, 0.32]) for (const z of [-0.23, 0.23]) at(x, 0.24, z);
  for (const x of [-0.32, 0.32]) at(x, 0.44, 0, Math.PI / 2 * 0 + 0.04 * x);
  at(0, 0.64, 0, 0.1);
  // a heap of grain on a tray in front
  g.add(cyl(0.3, 0.27, 0.035, M.woodDk, 0.15, 0.018, 0.78, 28));
  const heap = new Mesh(new ConeGeometry(0.25, 0.16, 32), new MeshStandardMaterial({ map: speckleTex('#f4efe2', ['#ffffff', '#e2d9c3', '#fffaf0'], 1800, 5, 1.6), roughness: 0.8 }));
  heap.position.set(0.15, 0.115, 0.78); g.add(heap);
  return { group: g, spin: 0.3, shadow: true, rot: -0.4, elev: 0.3 };
}

function shrimpMesh(M) {
  const g = new Group();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI * 1.15;
    const r = 0.11;
    const s = 0.048 * (1 - i / n * 0.68);
    const b = new Mesh(new SphereGeometry(1, 12, 8), i % 2 ? M.shrimp : M.shrimpDk);
    b.scale.set(s * 1.25, s, s);
    b.position.set(Math.cos(a) * r, s * 0.9, Math.sin(a) * r);
    b.rotation.y = -a;
    g.add(b);
  }
  const tail = new Mesh(new ConeGeometry(0.03, 0.06, 8), M.shrimpDk);
  const a = Math.PI * 1.22; tail.position.set(Math.cos(a) * 0.11, 0.02, Math.sin(a) * 0.11); tail.rotation.z = Math.PI / 2; tail.rotation.y = -a;
  g.add(tail);
  return g;
}
function prSea(M) {
  const g = new Group();
  g.add(pallet(M, 1.1, 0.82));
  const mat = new MeshStandardMaterial({ map: cartonTex('frozen'), roughness: 0.6 });
  for (let y = 0; y < 3; y++) for (const x of [-0.27, 0.27]) for (const z of [-0.19, 0.19]) {
    if (y === 2 && x > 0 && z > 0) continue;
    g.add(block(0.5, 0.2, 0.36, mat, x, 0.13 + y * 0.205, z));
  }
  // steel tray of shrimp on ice
  const tray = new Group(); tray.position.set(0.55, 0, 0.72);
  tray.add(block(0.78, 0.03, 0.5, M.steel, 0, 0, 0));
  for (const [x, w] of [[-0.39, 0.02], [0.39, 0.02]]) tray.add(block(w, 0.07, 0.5, M.steel, x, 0, 0));
  for (const z of [-0.25, 0.25]) tray.add(block(0.78, 0.07, 0.02, M.steel, 0, 0, z));
  const R = rng(9);
  const iceGeo = new BoxGeometry(0.05, 0.035, 0.05);
  const ice = new InstancedMesh(iceGeo, M.ice, 90);
  for (let i = 0; i < 90; i++) {
    tmp.position.set((R() - 0.5) * 0.72, 0.045 + R() * 0.02, (R() - 0.5) * 0.44);
    tmp.rotation.set(R() * 3, R() * 3, R() * 3); tmp.scale.setScalar(0.7 + R() * 0.6); tmp.updateMatrix();
    ice.setMatrixAt(i, tmp.matrix);
  }
  tray.add(ice);
  [[-0.22, -0.08, 0.3], [0.05, 0.1, 2.0], [0.24, -0.1, 4.1], [-0.05, -0.12, 1.1], [-0.24, 0.12, 5.0]].forEach(([x, z, r]) => {
    const s = shrimpMesh(M); s.position.set(x, 0.07, z); s.rotation.y = r; tray.add(s);
  });
  g.add(tray);
  return { group: g, spin: 0.3, shadow: true, rot: -0.3, elev: 0.32 };
}

function prSpice(M) {
  const g = new Group();
  const jute = new MeshStandardMaterial({ map: jutePrint('', 'GUNTUR', 'S17 TEJA CHILLI'), roughness: 0.95, side: DoubleSide });
  const juteP = new MeshStandardMaterial({ map: speckleTex('#c9a46e', ['#a8834f', '#dcbc87'], 600, 4, 1.4), roughness: 0.95, side: DoubleSide });
  const fills = [
    ['#b8261c', ['#8f1710', '#d6402f', '#6e120c'], -0.42, 0, jute],
    ['#e2a11b', ['#c8860f', '#f2bd3c'], 0.2, -0.3, juteP],
    ['#3a2e26', ['#1f1812', '#5a4636', '#2b221b'], 0.36, 0.34, juteP],
  ];
  fills.forEach(([base, dots, x, z, jm], i) => {
    const s = new Group(); s.position.set(x, 0, z);
    s.add(cyl(0.27, 0.25, 0.42, jm, 0, 0.21, 0, 28));
    const rim = new Mesh(new TorusGeometry(0.275, 0.035, 8, 28), juteP); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; s.add(rim);
    const mound = new Mesh(new SphereGeometry(0.26, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ map: speckleTex(base, dots, 1400, 6 + i, 2.4), roughness: 0.85 }));
    mound.scale.y = 0.42; mound.position.y = 0.4; s.add(mound);
    s.rotation.y = i * 0.8;
    g.add(s);
  });
  // a few dried chillies on the floor
  const R = rng(4);
  const red = std('#a8201a', 0.5), stem = std('#5c7a2e', 0.8);
  for (let i = 0; i < 9; i++) {
    const c = new Group();
    const body = new Mesh(new ConeGeometry(0.028, 0.2, 10), red); body.rotation.z = Math.PI / 2; c.add(body);
    const st = cyl(0.008, 0.008, 0.04, stem, 0.115, 0, 0, 6); st.rotation.z = Math.PI / 2; c.add(st);
    c.position.set(-0.5 + R() * 1.1, 0.028, 0.4 + R() * 0.32); c.rotation.y = R() * 6.28;
    g.add(c);
  }
  return { group: g, spin: 0.3, shadow: true, rot: -0.2, elev: 0.38 };
}

function prCloth(M) {
  const g = new Group();
  const T = [
    stripeTex('#1f4e79', '#e7d7b0', 0), stripeTex('#b3342b', '#f0c24a', 1), stripeTex('#e9e2d0', '#2f6e5b', 2),
    stripeTex('#6b2d5c', '#f2a65a', 0), stripeTex('#2f6e5b', '#e9e2d0', 1), stripeTex('#d9a636', '#7b2e3b', 2),
    stripeTex('#3d3d6b', '#c8c3e8', 2), stripeTex('#c4522b', '#f3e7cf', 0), stripeTex('#f0ece2', '#1f7a8c', 1),
  ];
  const core = M.kraft;
  const r = 0.11, len = 1.0;
  const rows = [4, 3, 2];
  let k = 0;
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * r * 2.02;
      const y = r + row * r * 1.75;
      const b = cyl(r, r, len, new MeshStandardMaterial({ map: T[k++ % T.length], roughness: 0.9 }), x, y, 0, 28);
      b.rotation.x = Math.PI / 2; g.add(b);
      const c = cyl(0.028, 0.028, len + 0.06, core, x, y, 0, 10); c.rotation.x = Math.PI / 2; g.add(c);
    }
  });
  // folded stack beside the bolts
  const cols = ['#b3342b', '#e9e2d0', '#1f4e79', '#d9a636', '#2f6e5b', '#6b2d5c'];
  cols.forEach((c, i) => g.add(new Mesh(pillowGeo(0.46, 0.07, 0.34, 0.3), std(c, 0.95)).translateX(0.82).translateY(0.04 + i * 0.07).translateZ(0.2).rotateY(i * 0.05)));
  return { group: g, spin: 0.3, shadow: true, rot: -0.5, elev: 0.3 };
}

function prStone(M) {
  const g = new Group();
  // A-frame rack
  g.add(block(1.5, 0.06, 0.5, M.slate, 0, 0, 0));
  for (const x of [-0.62, 0.62]) {
    g.add(beam(V(x, 0.06, 0.22), V(x, 1.0, 0.02), 0.025, M.slate));
    g.add(beam(V(x, 0.06, -0.22), V(x, 1.0, -0.02), 0.025, M.slate));
  }
  g.add(box(1.4, 0.04, 0.06, M.slate, 0, 1.0, 0));
  const slab = (base, dots, seed, side, off) => {
    const mat = new MeshPhysicalMaterial({ map: speckleTex(base, dots, 2200, seed, 2), roughness: 0.12, clearcoat: 1 });
    const s = box(1.3, 0.9, 0.03, mat, 0, 0.51, 0);
    const p = new Group(); p.add(s);
    p.position.set(0, 0.04, side * (0.2 + off)); p.rotation.x = side * -0.2;
    g.add(p);
  };
  slab('#16161a', ['#c9a04a', '#e8d39a', '#3a3a44', '#0a0a0c'], 12, 1, 0);       // black galaxy
  slab('#7a2c26', ['#2b1512', '#b9574a', '#d8b0a0'], 13, 1, 0.05);              // ruby red
  slab('#c8b48f', ['#6a5338', '#efe3c8', '#8c7552'], 14, -1, 0);                // tan brown
  // tiles in front
  const tile = new MeshPhysicalMaterial({ map: speckleTex('#e8e2d6', ['#b6ab98', '#fbf8f2'], 900, 15, 1.4), roughness: 0.2, clearcoat: 0.6 });
  for (let i = 0; i < 6; i++) g.add(block(0.4, 0.025, 0.4, tile, 0.55, 0.06 + i * 0.027, 0.7).rotateY(i * 0.04));
  return { group: g, spin: 0.3, shadow: true, rot: -0.95, elev: 0.25 };
}

function gearGeo(teeth, R, r, hole, depth) {
  const s = new Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = (i % 4 === 0 || i % 4 === 1) ? R : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const h = new Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h);
  const geo = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 24 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}
function prParts(M) {
  const g = new Group();
  const gear = new Mesh(gearGeo(18, 0.42, 0.37, 0.11, 0.1), metal('#e3e6ea', 0.38));
  gear.position.set(-0.3, 0.5, 0); gear.rotation.y = 0.3; g.add(gear);
  const hub = cyl(0.16, 0.16, 0.16, M.steelDk, 0, 0, 0, 28); hub.rotation.x = Math.PI / 2; gear.add(hub);
  g.add(block(0.5, 0.08, 0.3, M.slate, -0.3, 0, 0));
  g.add(block(0.08, 0.1, 0.1, M.slate, -0.3, 0.06, 0));
  // a small gear meshing with it
  const small = new Mesh(gearGeo(10, 0.2, 0.16, 0.05, 0.1), M.brass);
  small.position.set(0.2, 0.26, 0.05); small.rotation.y = 0.3; g.add(small);
  // bearing
  const bear = new Group(); bear.position.set(0.55, 0.065, 0.42); bear.rotation.x = Math.PI / 2;
  bear.add(new Mesh(new TorusGeometry(0.16, 0.035, 12, 40), M.steel));
  bear.add(new Mesh(new TorusGeometry(0.09, 0.03, 12, 32), M.steel));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; bear.add(ball(0.03, M.steelDk, Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0, 10)); }
  g.add(bear);
  // pipes
  for (let i = 0; i < 3; i++) {
    const p = cyl(0.055, 0.055, 1.1, M.steelDk, -0.1 + i * 0.115, 0.055, 0.62, 18); p.rotation.z = Math.PI / 2; p.rotation.y = 0.15; p.position.x = -0.05;
    p.position.z = 0.55 + i * 0.0; p.position.y = 0.055 + (i === 2 ? 0.095 : 0); p.position.x = -0.15 + (i === 1 ? 0 : 0) ; p.position.z = 0.5 + (i === 1 ? 0.115 : i === 2 ? 0.057 : 0);
    g.add(p);
  }
  // crate
  const kraft = new MeshStandardMaterial({ map: cartonTex('dry'), roughness: 0.85 });
  g.add(block(0.42, 0.34, 0.36, kraft, 0.55, 0, -0.3));
  return { group: g, spin: 0.3, shadow: true, rot: -0.35, elev: 0.3,
    update(t, dt, v, reduce) {
      if (reduce) return false;
      gear.rotation.z += dt * 0.5;
      small.rotation.z -= dt * 0.5 * 1.8;
      return true;
    } };
}

/* ---------- trade route globe ---------- */

const PORTS = {
  home: { n: 'Krishnapatnam', lat: 14.25, lon: 80.12 },
  gulf: { n: 'Jebel Ali', lat: 25.0, lon: 55.06 },
  sea: { n: 'Singapore', lat: 1.26, lon: 103.8 },
  east: { n: 'Shanghai', lat: 31.2, lon: 121.5 },
  africa: { n: 'Mombasa', lat: -4.05, lon: 39.67 },
  europe: { n: 'Rotterdam', lat: 51.95, lon: 4.14 },
  americas: { n: 'New York', lat: 40.67, lon: -74.04 },
};

function globe(M, el) {
  const g = new Group();
  const earth = new Group(); earth.position.y = 1.15; g.add(earth);
  const R0 = 1;
  earth.add(new Mesh(new SphereGeometry(R0, 64, 40), new MeshStandardMaterial({ map: globeTex(), roughness: 0.55, metalness: 0.05 })));
  const halo = new Mesh(new SphereGeometry(R0 * 1.035, 48, 24), new MeshBasicMaterial({ color: '#57b6d6', transparent: true, opacity: 0.16, side: BackSide, depthWrite: false }));
  halo.position.y = 1.15; g.add(halo);
  const home = latLon(PORTS.home.lat, PORTS.home.lon).normalize();
  const routes = {};
  const dimMat = new MeshBasicMaterial({ color: '#f3c28c', transparent: true, opacity: 0.5, toneMapped: false });
  const hotMat = glow('#ff8a3d', 1.5);
  const pinMat = std('#f3f1ec', 0.5), homePin = std('#d4572a', 0.5);
  const pin = (p, mat, h = 0.09) => {
    const n = p.clone().normalize();
    const m = cyl(0.012, 0.012, h, mat, 0, 0, 0, 8);
    m.position.copy(n).multiplyScalar(R0 + h / 2); m.quaternion.setFromUnitVectors(UP, n); earth.add(m);
    const head = ball(0.028, mat, 0, 0, 0, 10); head.position.copy(n).multiplyScalar(R0 + h); earth.add(head);
    return head;
  };
  pin(home, homePin, 0.12);
  const label = (text, p, isHome) => {
    const s = new Sprite(new SpriteMaterial({ map: pinLabelTex(text, isHome), transparent: true, depthWrite: false }));
    s.scale.set(0.62, 0.155, 1); s.position.copy(p.clone().normalize().multiplyScalar(R0 + 0.26));
    s.center.set(0.5, 0.2);
    earth.add(s); return s;
  };
  const homeLabel = label('Krishnapatnam', home, true);
  for (const [k, P] of Object.entries(PORTS)) {
    if (k === 'home') continue;
    const b = latLon(P.lat, P.lon).normalize();
    const ang = home.angleTo(b);
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const v = home.clone().multiplyScalar(Math.sin((1 - t) * ang)).addScaledVector(b, Math.sin(t * ang)).divideScalar(Math.sin(ang));
      v.normalize().multiplyScalar(R0 + 0.012 + Math.sin(Math.PI * t) * (0.04 + ang * 0.075));
      pts.push(v);
    }
    const curve = new CatmullRomCurve3(pts);
    const thin = new Mesh(new TubeGeometry(curve, 80, 0.006, 6), dimMat);
    const fat = new Mesh(new TubeGeometry(curve, 80, 0.014, 8), hotMat);
    fat.visible = false;
    earth.add(thin, fat);
    pin(b, pinMat);
    const lb = label(P.n, b, false);
    const mid = home.clone().add(b).normalize();
    routes[k] = { curve, thin, fat, lb, mid };
  }
  const dot = ball(0.035, glow('#ffffff', 1.6), 0, 0, 0, 12); earth.add(dot);
  const dot2 = ball(0.022, hotMat, 0, 0, 0, 10); earth.add(dot2);
  let yaw = -Math.atan2(home.x, home.z), pitch = 0.15;
  const aim = (p) => {
    const y = -Math.atan2(p.x, p.z);
    const x = Math.atan2(p.y, Math.hypot(p.x, p.z)) * 0.75;
    return [y, x];
  };
  let tl = 0, lastRoute = null;
  earth.rotation.set(pitch, yaw, 0);
  return {
    group: g, size: { w: 2.5, h: 2.5 }, spin: 0, sway: 0, rot: 0, fov: 26, elev: 0.08, look: 1.0, back: 0.1, margin: 1.12, still: true, clamp: 1.2,
    update(t, dt, v, reduce) {
      const r = el.dataset.route || '';
      if (r !== lastRoute) { tl = 0; lastRoute = r; }
      tl += dt;
      let ty, tx;
      if (routes[r]) [ty, tx] = aim(routes[r].mid);
      else { [ty, tx] = aim(home); ty += reduce ? 0 : Math.sin(t * 0.25) * 0.9; tx += 0.05; }
      // shortest way round
      let d = ty - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = reduce ? 1 : Math.min(1, dt * 2.2);
      yaw += d * k; pitch += (tx - pitch) * k;
      earth.rotation.set(pitch, yaw, 0);
      for (const [key, R] of Object.entries(routes)) {
        const on = key === r;
        R.fat.visible = on; R.thin.visible = !on;
        R.lb.visible = on || !r;
        R.lb.material.opacity = on || !r ? 1 : 0;
        R.lb.scale.set(on ? 0.62 : 0.46, on ? 0.155 : 0.115, 1);
      }
      homeLabel.scale.set(0.62, 0.155, 1);
      if (routes[r]) {
        const u = reduce ? 0.55 : (tl * 0.28) % 1;
        dot.visible = dot2.visible = true;
        dot.position.copy(routes[r].curve.getPointAt(u));
        dot2.position.copy(routes[r].curve.getPointAt(Math.max(0, u - 0.04)));
      } else dot.visible = dot2.visible = false;
      return !reduce || Math.abs(d) > 0.002;
    },
  };
}

/* ---------- the container you load ---------- */

const BOXES = {
  '20': { L: 5.9, W: 2.35, H: 2.39, col: 0, name: "20 FT" },
  '40': { L: 12.03, W: 2.35, H: 2.39, col: 1, name: "40 FT" },
  hc: { L: 12.03, W: 2.35, H: 2.69, col: 2, name: "40 FT HIGH CUBE" },
  reefer: { L: 11.58, W: 2.29, H: 2.55, col: 6, name: "40 FT REEFER" },
};
function sideSignTex(text, dark) {
  return textTex(512, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = dark ? '#17324a' : '#f3f1ec';
    g.font = `800 64px ${DISPLAY}`; g.textBaseline = 'middle';
    spaced(g, text, w / 2, h / 2 + 4, 6);
  });
}
function shell(M, spec) {
  const g = new Group();
  const { L, W, H } = spec, T = 0.07;
  const mat = std(PALETTE[spec.col], 0.6, 0.25, { map: corrugation(L / 0.9) });
  const matEnd = std(PALETTE[spec.col], 0.6, 0.25, { map: corrugation(W / 0.9) });
  const frame = std(new Color(PALETTE[spec.col]).multiplyScalar(0.72), 0.6, 0.25);
  g.add(block(L + 2 * T, 0.1, W + 2 * T, M.slate, 0, 0, 0));                 // base frame
  g.add(block(L, 0.04, W, M.woodLt, 0, 0.1, 0));                             // floor boards
  for (let x = -L / 2 + 0.3; x < L / 2; x += 0.6) g.add(block(0.01, 0.005, W, M.woodDk, x, 0.14, 0));
  g.add(block(L + 2 * T, H, T, mat, 0, 0.1, -W / 2 - T / 2));                // far wall
  g.add(block(T, H, W + 2 * T, matEnd, -L / 2 - T / 2, 0.1, 0));             // closed end
  g.add(block(L + 2 * T, 0.1, T, frame, 0, H + 0.03, -W / 2 - T / 2));        // top rail on the far side
  for (let x = -L / 2; x <= L / 2 + 0.01; x += L / Math.max(2, Math.round(L / 3))) g.add(box(0.06, 0.06, W + 2 * T, frame, x, H + 0.1, 0)); // roof bows
  g.add(block(L + 2 * T, 0.1, T, frame, 0, H + 0.03, W / 2 + T / 2));        // top rail on the open side
  for (const x of [-L / 2 - T / 2, L / 2 + T / 2]) for (const z of [-W / 2 - T / 2, W / 2 + T / 2]) g.add(block(T * 1.6, H + 0.1, T * 1.6, frame, x, 0.05, z));
  // doors at the open end, swung wide
  for (const s of [-1, 1]) {
    const hinge = new Group(); hinge.position.set(L / 2 + T, 0.1, s * (W / 2 + T / 2));
    const leaf = block(0.05, H, W / 2, matEnd, 0, 0, -s * W / 4); hinge.add(leaf);
    for (const z of [-W / 8, -W * 3 / 8]) hinge.add(beam(V(0.04, 0.2, s * z), V(0.04, H - 0.1, s * z), 0.025, M.steelDk));
    hinge.rotation.y = s * 1.85;
    g.add(hinge);
  }
  // name on the far wall's outside is hidden, so print it inside high up
  const sign = new Mesh(new PlaneGeometry(Math.min(L * 0.6, 4.5), 0.5), new MeshBasicMaterial({ map: sideSignTex(spec.name, spec.col === 6), transparent: true }));
  sign.position.set(0, H - 0.25, W / 2 + T + 0.01);
  sign.position.z = -W / 2 + 0.003; sign.position.y = H - 0.25;
  g.add(sign);
  if (spec.col === 6) {
    // fridge unit on the closed end
    g.add(block(0.18, H * 0.92, W * 0.9, M.offwhite, -L / 2 - T - 0.09, 0.14, 0));
    const grill = stripeTex('#cfcac0', '#5d6670', 2);
    const gp = new Mesh(new PlaneGeometry(W * 0.5, H * 0.35), new MeshStandardMaterial({ map: grill }));
    gp.rotation.y = -Math.PI / 2; gp.position.set(-L / 2 - T - 0.181, H * 0.62, 0); g.add(gp);
  }
  if (spec.name.includes('HIGH')) {
    const hz = stripeTex('#f2c230', '#1d1f21', 0);
    const band = new Mesh(new PlaneGeometry(L * 0.98, 0.12), new MeshBasicMaterial({ map: hz }));
    band.position.set(0, H + 0.02, -W / 2 + 0.004); g.add(band);
  }
  return g;
}
function loader(M, el) {
  const g = new Group();
  const shells = {};
  for (const [k, spec] of Object.entries(BOXES)) { shells[k] = shell(M, spec); shells[k].visible = false; g.add(shells[k]); }
  // a strip of ground under it
  g.add(block(13.6, 0.02, 3.4, M.concreteDk, 0.4, -0.02, 0));
  const PX = 0.6, PY = 0.44, PZ = 0.39;
  const dry = new MeshStandardMaterial({ map: cartonTex('dry'), roughness: 0.85 });
  const frozen = new MeshStandardMaterial({ map: cartonTex('frozen'), roughness: 0.55 });
  const cartons = new InstancedMesh(new BoxGeometry(PX * 0.95, PY * 0.95, PZ * 0.95), dry, 640);
  cartons.count = 0; g.add(cartons);
  let kind = '', shown = 0, layout = null;
  // lay the shell out so the whole 40 ft always fits
  return {
    group: g, size: { w: 12.8, h: 3.4 }, spin: 0, sway: 0.05, rot: -0.42, clamp: 0.7, fov: 24, elev: 0.55, look: 0.55, back: 0.05, margin: 1.02, still: true,
    update(t, dt, v, reduce) {
      const k = BOXES[el.dataset.box] ? el.dataset.box : '40';
      if (k !== kind) {
        kind = k;
        for (const [n, s] of Object.entries(shells)) s.visible = n === k;
        const S = BOXES[k];
        const nx = Math.floor(S.L / PX), ny = Math.floor(S.H / PY), nz = Math.floor(S.W / PZ);
        layout = { nx, ny, nz, total: nx * ny * nz, S };
        cartons.material = k === 'reefer' ? frozen : dry;
        shown = 0;
        // shift the shorter box so its closed end lines up with the 40 ft one
        const off = -(12.03 - S.L) / 2;
        for (const s of Object.values(shells)) s.position.x = off;
        cartons.position.x = off;
      }
      const fill = MathUtils.clamp(+el.dataset.fill || 0, 0, 100) / 100;
      const target = Math.round(fill * layout.total);
      const prev = shown;
      shown = reduce ? target : approach(shown, target, dt * 160);
      if (shown !== prev || cartons.count !== Math.ceil(shown)) {
        const { nx, ny, nz, S } = layout;
        const n = Math.ceil(shown);
        cartons.count = n;
        const x0 = -S.L / 2 + PX / 2 + 0.02, y0 = 0.14 + PY / 2, z0 = -S.W / 2 + PZ / 2 + 0.02;
        for (let i = 0; i < n; i++) {
          const col = Math.floor(i / (ny * nz)), r = i % (ny * nz);
          const yy = Math.floor(r / nz), zz = r % nz;
          const pop = MathUtils.clamp(shown - i, 0, 1);
          tmp.position.set(x0 + col * PX, y0 + yy * PY + (1 - pop) * 0.6, z0 + zz * PZ);
          tmp.rotation.set(0, 0, 0);
          tmp.scale.setScalar(Math.max(0.001, pop));
          tmp.updateMatrix();
          cartons.setMatrixAt(i, tmp.matrix);
        }
        cartons.instanceMatrix.needsUpdate = true;
        return true;
      }
      return false;
    },
  };
}

/* ---------- the export crate (enquiry form) ---------- */

function crate(M, el) {
  const g = new Group();
  g.add(pallet(M, 1.3, 1.0));
  const W = 1.16, H = 0.86, D = 0.9, Y = 0.13;
  const ply = new MeshStandardMaterial({ map: speckleTex('#d2a875', ['#c0915e', '#e0bb8c', '#b98a58'], 500, 8, 3), roughness: 0.8 });
  g.add(block(W, H, D, ply, 0, Y, 0));
  // battens on every edge
  const b = M.woodDk, t = 0.06;
  for (const y of [Y + t / 2, Y + H - t / 2]) { g.add(box(W + 0.02, t, t, b, 0, y, D / 2)); g.add(box(W + 0.02, t, t, b, 0, y, -D / 2)); g.add(box(t, t, D + 0.02, b, W / 2, y, 0)); g.add(box(t, t, D + 0.02, b, -W / 2, y, 0)); }
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) g.add(block(t, H, t, b, x, Y, z));
  g.add(box(t, H - 0.1, 0.012, b, -0.36, Y + H / 2, D / 2 + 0.006).rotateZ(0.0));
  // label and stamp mark on the front
  const label = new Mesh(new PlaneGeometry(0.56, 0.42), new MeshStandardMaterial({ map: labelTex(), roughness: 0.6 }));
  label.position.set(0.16, Y + H * 0.52, D / 2 + 0.008); g.add(label);
  const mark = new Mesh(new PlaneGeometry(0.5, 0.25), new MeshBasicMaterial({ map: stampTex(), transparent: true, opacity: 0, depthWrite: false }));
  mark.position.set(0.16, Y + H * 0.47, D / 2 + 0.012); g.add(mark);
  const side = new Mesh(new PlaneGeometry(0.6, 0.45), new MeshBasicMaterial({ map: sideTex(), transparent: true }));
  side.rotation.y = Math.PI / 2; side.position.set(W / 2 + 0.006, Y + H * 0.5, 0); g.add(side);
  // rubber stamp that presses onto the label
  const stamp = new Group();
  stamp.add(box(0.26, 0.14, 0.04, M.rubber, 0, 0, 0.02));
  stamp.add(box(0.28, 0.16, 0.05, M.woodDk, 0, 0, 0.065));
  const handle = cyl(0.025, 0.035, 0.2, M.wood, 0, 0, 0.19, 12); handle.rotation.x = Math.PI / 2; stamp.add(handle);
  stamp.add(ball(0.06, M.wood, 0, 0, 0.31, 14));
  g.add(stamp);
  const REST = V(0.86, 0.02, 0.82), PRESS = V(0.16, Y + H * 0.47, D / 2 + 0.012);
  let p = 0, lastDone = '0';
  return {
    group: g, spin: 0.25, shadow: true, rot: -0.55, clamp: 0.9, elev: 0.25, look: 0.9,
    update(tt, dt, v, reduce) {
      const done = el.dataset.done === '1';
      if (el.dataset.done !== lastDone) { lastDone = el.dataset.done; p = done ? 0 : 0; }
      if (done) p = reduce ? 1 : Math.min(1, p + dt / 1.6);
      else p = 0;
      // 0-.35 lift and move, .35-.5 press, .5-1 back to rest
      let pos, rx = 0;
      if (p === 0) { pos = REST; rx = -Math.PI / 2; }
      else if (p < 0.35) { const e = ease(p / 0.35); pos = V(lerp(REST.x, PRESS.x, e), lerp(REST.y, PRESS.y, e) + Math.sin(e * Math.PI) * 0.35, lerp(REST.z, PRESS.z + 0.3, e)); rx = -Math.PI / 2 * (1 - e); }
      else if (p < 0.5) { const e = Math.sin(seg01(p, 0.35, 0.5) * Math.PI); pos = V(PRESS.x, PRESS.y, PRESS.z + 0.3 - e * 0.3); }
      else { const e = ease(seg01(p, 0.5, 1)); pos = V(lerp(PRESS.x, REST.x, e), lerp(PRESS.y, REST.y, e) + Math.sin(e * Math.PI) * 0.3, lerp(PRESS.z + 0.3, REST.z, e)); rx = -Math.PI / 2 * e; }
      stamp.position.copy(pos);
      stamp.rotation.set(rx, 0, 0);
      mark.material.opacity = done ? MathUtils.clamp((p - 0.4) / 0.08, 0, 1) : 0;
      return done && p < 1;
    },
  };
}

function BUILD(M) {
  return {
    hero: (el) => heroView(M, el),
    rice: () => prRice(M),
    sea: () => prSea(M),
    spice: () => prSpice(M),
    cloth: () => prCloth(M),
    stone: () => prStone(M),
    parts: () => prParts(M),
    globe: (el) => globe(M, el),
    box: (el) => loader(M, el),
    crate: (el) => crate(M, el),
  };
}
