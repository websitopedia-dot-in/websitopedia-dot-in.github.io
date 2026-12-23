/*
 * Mrudika Estates (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The gated plot layout by the canal with
 * its homes, lease block and park, the row of plots on a 40 ft road, the
 * warehouse, showroom and office for lease and the survey peg are all built
 * in code; plot numbers, boards and the flag are drawn on 2D canvases. There
 * are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-mode (hero), data-plot /
 * data-face (plots), data-space (lease) or data-done (peg).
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
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, EdgesGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, Path, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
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

const DISPLAY = '"Zilla Slab", Georgia, serif';
const SANS = '"Karla", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load(`700 64px ${DISPLAY}`), document.fonts.load(`600 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A wide, bright sky over red soil, for glass, steel, water and painted walls.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xb3cbd8, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(14, 6, [0, 9, 0], [0, 0, 0], 0xf4f8ff, 2.4);          // sky dome
  panel(3, 3, [-7, 5, 5], [0, 0, 0], 0xfff1d6, 6.0);           // sun
  panel(8, 2, [0, 1.5, -10], [0, 0, 0], 0xdfe9f2, 1.6);        // far horizon
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xf0c49a, 1.8);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xcfe4ff, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x8f6a4c }));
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

/* ---------- canvas textures ---------- */

function grainTex(base, strokes, n = 600, seed = 3, vertical = false) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      g.strokeStyle = strokes[(R() * strokes.length) | 0];
      g.lineWidth = 1 + R() * 1.6;
      const x = R() * w, y = R() * h, l = 8 + R() * 22;
      g.beginPath();
      if (vertical) { g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 4, y + l); }
      else { g.moveTo(x, y); g.lineTo(x + l, y + (R() - 0.5) * 4); }
      g.stroke();
    }
  });
}
// Speckled red soil (laterite) for the plots.
function soilTex(base = '#b5643c', seed = 8) {
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = ['rgba(120,60,30,.35)', 'rgba(230,170,120,.3)', 'rgba(90,50,30,.25)', 'rgba(250,220,180,.18)'][(R() * 4) | 0];
      const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
// Paddy rows: stripes of green with a little water showing between.
function paddyTex() {
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f9a3e'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(40,80,30,.35)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(190,230,120,.25)'; g.fillRect(x + 4, 0, 2, h); }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(4, 1);
  return t;
}
function asphaltTex(dash = true) {
  const t = tex(256, 64, (g, w, h) => {
    g.fillStyle = '#5d6062'; g.fillRect(0, 0, w, h);
    const R = rng(4);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.06})`; g.fillRect(R() * w, R() * h, 2, 2); }
    if (dash) { g.fillStyle = '#f2efe6'; for (let x = 8; x < w; x += 64) g.fillRect(x, h / 2 - 2, 34, 4); }
  });
  t.wrapS = RepeatWrapping;
  return t;
}
// Corrugated metal sheet for the warehouse roof and walls.
function ribTex(base = '#c9cdd0') {
  const t = tex(128, 32, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 4, 0, 2, h); }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
function shutterTex() {
  const t = tex(64, 128, (g, w, h) => {
    g.fillStyle = '#d7dadc'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y, w, 1.5); }
  });
  t.wrapT = RepeatWrapping;
  return t;
}
// A small text board: a label on a coloured plate.
function boardTex(text, bg, fg, w = 256, h = 96, size = 52, font = DISPLAY, weight = 700) {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${weight} ${size}px ${font}`;
    g.fillText(text, w / 2, h / 2 + 3);
  });
}
// Number painted on the soil of a plot, with a chalk border.
function plotTex(n, sold) {
  return tex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,250,235,.9)'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = sold ? 'rgba(255,250,235,.5)' : 'rgba(255,250,235,.92)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 120px ${DISPLAY}`;
    g.fillText(String(n), w / 2, h / 2 + 6);
  });
}
// A floating label above the chosen plot.
function tagTex(title, sub) {
  return tex(512, 168, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = 34;
    g.fillStyle = '#1f3d2b';
    g.beginPath(); g.moveTo(r, 0); g.lineTo(w - r, 0); g.quadraticCurveTo(w, 0, w, r); g.lineTo(w, 128 - r); g.quadraticCurveTo(w, 128, w - r, 128);
    g.lineTo(w / 2 + 22, 128); g.lineTo(w / 2, 166); g.lineTo(w / 2 - 22, 128); g.lineTo(r, 128); g.quadraticCurveTo(0, 128, 0, 128 - r); g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fff7e6';
    g.font = `700 52px ${DISPLAY}`; g.fillText(title, w / 2, 58);
    g.fillStyle = '#f0c36a'; g.font = `700 30px ${SANS}`; g.fillText(sub, w / 2, 102);
  });
}
function flagTex() {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = '#d99a2b'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 40) g.fillRect(x, 0, 18, h);
    g.fillStyle = '#1f3d2b'; g.textAlign = 'center';
    g.font = `700 62px ${DISPLAY}`;
    g.fillText('See you', w / 2, 98);
    g.fillText('at the site', w / 2, 162);
    g.font = `700 24px ${SANS}`; g.fillStyle = '#5a2a14';
    spaced(g, 'VISIT REQUEST NOTED (DEMO)', w / 2, 214, 3);
  });
}

function materials() {
  const wood = grainTex('#9a6a3e', ['#7d532d', '#b07c4b', '#86592f'], 500, 4);
  const soil = soilTex();
  const rib = ribTex(), rib2 = ribTex('#a9462c');
  return {
    soil: std('#b5643c', 0.95, 0, { map: soil }),
    soilDk: std('#8a4528', 0.95),
    soilSold: std('#9b6a52', 0.95, 0, { map: soilTex('#a07058', 9) }),
    earth: std('#7a4a2e', 0.95),
    grass: std('#7ea24a', 0.92, 0, { map: grainTex('#7ea24a', ['#729642', '#8bb055', '#6f9140'], 700, 6, true) }),
    grassDk: std('#5d8237', 0.92),
    paddy: std('#6f9a3e', 0.85, 0, { map: paddyTex() }),
    bund: std('#8c6a44', 0.95),
    water: new MeshPhysicalMaterial({ color: '#5aa3b0', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 }),
    road: std('#ffffff', 0.85, 0, { map: asphaltTex(false) }),
    hwy: std('#e8e8e8', 0.85, 0, { map: asphaltTex(true) }),
    kerb: std('#d8d3c6', 0.8),
    kerbY: std('#e7c34a', 0.7),
    paver: std('#c9b59a', 0.85),
    wall: std('#efe8da', 0.85),
    wallDk: std('#ded4c1', 0.85),
    paint1: std('#f3e3c3', 0.8), paint2: std('#e9d0c4', 0.8), paint3: std('#dfe6d8', 0.8), paint4: std('#f6efe4', 0.8),
    tileRoof: std('#a9462c', 0.75),
    slab: std('#cfc9bf', 0.85),
    green: std('#1f3d2b', 0.6),
    ochre: std('#d99a2b', 0.5),
    laterite: std('#a8462b', 0.65),
    cream: std('#fff7e6', 0.7),
    teak: std('#9a6a3e', 0.7, 0, { map: wood }),
    teakDk: std('#5e3a22', 0.75),
    bark: std('#6e4f36', 0.9),
    leaf: std('#3f7a34', 0.75),
    leafLt: std('#5f9a3f', 0.75),
    leafYl: std('#8db24a', 0.75),
    trunk: std('#8f6c48', 0.9),
    frond: std('#3e8f45', 0.7, 0, { side: DoubleSide }),
    frondLt: std('#5aa851', 0.7, 0, { side: DoubleSide }),
    coconut: std('#6b4a24', 0.7),
    stone: std('#e8e2d4', 0.8),
    stoneDk: std('#9a948a', 0.9),
    red: std('#c0392b', 0.6),
    redLt: std('#e2553f', 0.55),
    flagGreen: std('#2f8f4e', 0.6, 0, { side: DoubleSide }),
    sheet: std('#c9cdd0', 0.45, 0.4, { map: rib }),
    sheetRed: std('#a9462c', 0.55, 0.2, { map: rib2 }),
    shutter: std('#d7dadc', 0.45, 0.3, { map: shutterTex() }),
    steel: metal('#c8ccd0', 0.25),
    steelDk: metal('#6d7378', 0.35),
    glass: new MeshPhysicalMaterial({ color: '#bfe0e6', roughness: 0.05, transparent: true, opacity: 0.32, clearcoat: 1, depthWrite: false }),
    glassDk: std('#2c4650', 0.2, 0.3),
    pallet: std('#c79a5e', 0.85),
    carton: std('#c69a63', 0.8),
    cartonDk: std('#a87d4a', 0.8),
    fork: std('#f2b632', 0.5),
    black: std('#1d1f21', 0.6),
    tyre: std('#202224', 0.9),
    white: std('#ffffff', 0.5),
    blue: std('#2f6fa8', 0.55),
    seat: std('#3d5a6c', 0.7),
    desk: std('#e7dccb', 0.6),
    screen: glow('#7fc7e6', 0.9),
    cloth1: std('#c2324a', 0.8), cloth2: std('#2f6fa8', 0.8), cloth3: std('#e8b23a', 0.8),
    lampOff: std('#d9d4c4', 0.4),
    pole: std('#55595c', 0.5, 0.4),
    rope: std('#d9c39a', 0.9),
    chalk: new MeshBasicMaterial({ color: '#fbf6ea' }),
  };
}

/* ---------- small builders ---------- */

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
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
function beam(a, b, r, mat, seg = 8) {
  const d = b.clone().sub(a);
  const m = new Mesh(new CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
const ease = (x) => x * x * (3 - 2 * x);
const lerp = MathUtils.lerp;
const seg01 = (f, a, b) => MathUtils.clamp((f - a) / (b - a), 0, 1);
const lerpTo = (cur, target, dt, k = 4) => cur + (target - cur) * Math.min(1, dt * k);

// A soft box (a mattress, cushion or pillow), scaled to w x h x d.
function pillowGeo(w, h, d, round = 0.5) {
  const geo = new BoxGeometry(1, 1, 1, 8, 4, 8);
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
function soft(w, h, d, mat, x = 0, y = 0, z = 0, round = 0.5) {
  const m = new Mesh(pillowGeo(w, h, d, round), mat);
  m.position.set(x, y + h / 2, z);
  return m;
}

// One palm frond: a long, tapering, drooping blade lying along +x.
let frondGeo;

function getFrond() {
  if (frondGeo) return frondGeo;
  const geo = new PlaneGeometry(1, 0.26, 10, 2);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0.5, 0, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const wdt = Math.sin(Math.PI * (0.08 + x * 0.9)) * (1 - x * 0.35);
    p.setXYZ(i, x, -0.55 * x * x + Math.abs(z) * 0.5, z * wdt);
  }
  geo.computeVertexNormals();
  frondGeo = geo;
  return geo;
}
// A coconut palm of height h, leaning by lean radians toward dir.
function palm(M, h = 1.2, lean = 0.18, dir = 0, seed = 1) {
  const g = new Group();
  const R = rng(seed);
  const top = V(Math.cos(dir) * Math.sin(lean) * h, h, Math.sin(dir) * Math.sin(lean) * h);
  const curve = new CatmullRomCurve3([V(0, 0, 0), V(top.x * 0.2, h * 0.4, top.z * 0.2), V(top.x * 0.65, h * 0.78, top.z * 0.65), top]);
  g.add(new Mesh(new TubeGeometry(curve, 16, 0.035 * h, 8, false), M.trunk));
  const crown = new Group();
  crown.position.copy(top);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const f = new Mesh(getFrond(), i % 2 ? M.frond : M.frondLt);
    const s = h * (0.55 + R() * 0.2);
    f.scale.set(s, s, s);
    f.rotation.y = (i / n) * Math.PI * 2 + R() * 0.3;
    f.rotation.z = 0.25 + R() * 0.25;
    crown.add(f);
  }
  for (let i = 0; i < 3; i++) crown.add(ball(0.05 * h, M.coconut, Math.cos(i * 2.1) * 0.05 * h, -0.05 * h, Math.sin(i * 2.1) * 0.05 * h, 10));
  g.add(crown);
  g.userData.crown = crown;
  return g;
}


function popper(items) {
  let key = null;
  for (const it of items) { it.s = 0; it.at = null; it.obj.scale.setScalar(0.0001); it.obj.visible = false; }
  return {
    set(k) { key = k; },
    update(dt, instant) {
      let busy = false;
      for (const it of items) {
        const want = it.place[key] || null;
        const same = it.at && want && it.at[0] === want[0] && it.at[1] === want[1] && (it.at[2] || 0) === (want[2] || 0);
        let target = want && (same || !it.at) ? 1 : 0;
        if (instant) {
          it.s = want ? 1 : 0;
          if (want) { it.at = want; place(it, want); }
        } else {
          if (it.s <= 0.001 && want && !same) { it.at = want; place(it, want); target = 1; }
          if (!want && it.s <= 0.001) it.at = null;
          const step = dt * 3.2;
          it.s = target > it.s ? Math.min(target, it.s + step) : Math.max(target, it.s - step);
        }
        const e = it.s >= 1 ? 1 : (it.s > 0 ? backOut(it.s) : 0);
        it.obj.visible = it.s > 0.001;
        it.obj.scale.setScalar(Math.max(0.0001, e * (it.k || 1)));
        if (it.s !== target) busy = true;
      }
      return busy;
    },
  };
  function place(it, p) {
    it.obj.position.set(p[0], it.y || 0, p[1]);
    it.obj.rotation.y = p[2] || 0;
  }
}


/* ---------- shared props ---------- */

// A shade tree: a trunk and a few overlapping leaf balls.
function tree(M, h = 0.32, seed = 1, mat) {
  const g = new Group();
  const R = rng(seed);
  g.add(cyl(h * 0.05, h * 0.07, h * 0.5, M.bark, 0, h * 0.25, 0, 7));
  const lm = mat || [M.leaf, M.leafLt, M.leafYl][(R() * 3) | 0];
  const crown = new Group(); crown.position.y = h * 0.62; g.add(crown);
  for (let i = 0; i < 4; i++) {
    const a = R() * 6.28, r = h * (0.08 + R() * 0.1);
    crown.add(ball(h * (0.2 + R() * 0.1), lm, Math.cos(a) * r, R() * h * 0.18, Math.sin(a) * r, 9));
  }
  g.userData.crown = crown;
  return g;
}
// A two-storey home with a tiled roof or a flat roof and parapet.
function house(M, w = 0.26, d = 0.28, kind = 0, paint) {
  const g = new Group();
  const pm = paint || [M.paint1, M.paint2, M.paint3, M.paint4][kind % 4];
  const h1 = 0.11, h2 = 0.1;
  g.add(block(w, h1, d, pm, 0, 0, 0));
  g.add(block(w * 0.86, h2, d * 0.8, pm, -w * 0.07, h1, -d * 0.08));
  g.add(block(w * 1.04, 0.012, d * 1.02, M.slab, 0, h1, 0));
  // windows and door on the road side (+z)
  const win = M.glassDk;
  g.add(box(w * 0.22, 0.05, 0.004, win, -w * 0.22, 0.06, d / 2 + 0.002));
  g.add(box(w * 0.16, 0.08, 0.004, M.teakDk, w * 0.2, 0.04, d / 2 + 0.002));
  g.add(box(w * 0.3, 0.045, 0.004, win, -w * 0.12, h1 + 0.055, d * 0.32 + 0.002));
  // balcony on the first floor
  g.add(box(w * 0.36, 0.008, d * 0.14, M.slab, w * 0.28, h1 + 0.004, d * 0.38));
  g.add(box(w * 0.36, 0.03, 0.006, M.ochre, w * 0.28, h1 + 0.02, d * 0.45));
  if (kind % 2) {
    // sloped Mangalore tile roof
    const rw = w * 0.96, rd = d * 0.88;
    const shape = new Shape(); shape.moveTo(-rw / 2, 0); shape.lineTo(rw / 2, 0); shape.lineTo(0, 0.08); shape.closePath();
    const rg = new ExtrudeGeometry(shape, { depth: rd, bevelEnabled: false }); rg.translate(0, 0, -rd / 2);
    const roof = new Mesh(rg, M.tileRoof); roof.position.set(-w * 0.07, h1 + h2, -d * 0.08); g.add(roof);
  } else {
    g.add(block(w * 0.86, 0.025, 0.01, pm, -w * 0.07, h1 + h2, -d * 0.08 + d * 0.4));
    g.add(block(w * 0.86, 0.025, 0.01, pm, -w * 0.07, h1 + h2, -d * 0.08 - d * 0.4));
    g.add(block(0.1, 0.03, 0.08, M.blue, -w * 0.2, h1 + h2, -d * 0.2)); // water tank
  }
  // gate and compound wall in front
  g.add(block(w, 0.025, 0.01, M.wallDk, 0, 0, d / 2 + 0.04));
  return g;
}
function streetLight(M, h = 0.34) {
  const g = new Group();
  g.add(cyl(0.006, 0.009, h, M.pole, 0, h / 2, 0, 6));
  g.add(box(0.07, 0.008, 0.012, M.pole, 0.03, h, 0));
  const lamp = box(0.04, 0.008, 0.02, M.lampOff, 0.055, h - 0.006, 0);
  g.add(lamp); g.userData.lamp = lamp;
  return g;
}
function wheel(M, r, w, x, y, z) {
  const m = cyl(r, r, w, M.tyre, x, y, z, 14); m.rotation.x = Math.PI / 2; return m;
}
function truck(M, cargo = M.laterite) {
  const g = new Group();
  g.add(block(0.14, 0.13, 0.15, M.blue, 0.2, 0.03, 0));
  g.add(box(0.005, 0.05, 0.12, M.glassDk, 0.272, 0.13, 0));
  g.add(block(0.36, 0.16, 0.16, cargo, -0.08, 0.03, 0));
  g.add(block(0.5, 0.02, 0.16, M.black, 0, 0.02, 0));
  [-0.18, 0.02, 0.2].forEach((x) => { g.add(wheel(M, 0.032, 0.17, x, 0.032, 0)); });
  return g;
}
function autoRickshaw(M) {
  const g = new Group();
  const yl = std('#f2c230', 0.5);
  g.add(soft(0.16, 0.09, 0.1, yl, 0, 0.03, 0, 0.35));
  g.add(soft(0.17, 0.035, 0.11, M.black, -0.01, 0.12, 0, 0.6));
  g.add(box(0.004, 0.05, 0.08, M.glassDk, 0.08, 0.1, 0));
  g.add(wheel(M, 0.022, 0.02, 0.07, 0.022, 0)); g.add(wheel(M, 0.022, 0.13, -0.05, 0.022, 0));
  return g;
}
// The map pin that marks the chosen part, with a soft ring on the ground.
function mapPin(M) {
  const g = new Group();
  const head = new Group(); g.add(head);
  head.add(ball(0.09, M.laterite, 0, 0.2, 0, 20));
  head.add(ball(0.04, M.cream, 0, 0.2, 0.075, 12));
  const tip = new Mesh(new ConeGeometry(0.075, 0.18, 20), M.laterite); tip.rotation.x = Math.PI; tip.position.y = 0.1; head.add(tip);
  const halo = new Mesh(new RingGeometry(0.06, 0.12, 32), new MeshBasicMaterial({ color: '#d99a2b', transparent: true, opacity: 0.7, depthWrite: false, side: DoubleSide }));
  halo.rotation.x = -Math.PI / 2; g.add(halo);
  g.userData = { head, halo };
  return g;
}
function flag(M, mat = M.flagGreen, h = 0.12) {
  const g = new Group();
  g.add(cyl(0.004, 0.004, h, M.white, 0, h / 2, 0, 5));
  const f = new Mesh(new PlaneGeometry(0.06, 0.035, 4, 1), mat); f.position.set(0.03, h - 0.02, 0); g.add(f);
  g.userData.cloth = f;
  return g;
}

/* ---------- hero: the gated layout by the canal ---------- */

// Mode centres (x, z) and the light for each. Park is shown at dusk.
const MODES = {
  plots: { p: [-1.54, 0.31], hemi: 0.85, key: 1.6, kc: 0xfff6ea, env: 0.95, lamps: 0 },
  homes: { p: [-1.54, -0.67], hemi: 0.85, key: 1.6, kc: 0xfff6ea, env: 0.95, lamps: 0 },
  lease: { p: [-1.6, 1.32], hemi: 0.85, key: 1.6, kc: 0xfff6ea, env: 0.95, lamps: 0 },
  park: { p: [1.54, -0.67], hemi: 0.5, key: 0.95, kc: 0xffbf86, env: 0.55, lamps: 1 },
};

function heroView(M, el) {
  const g = new Group();
  const X0 = -3.4, X1 = 3.4, Z0 = -2.3, Z1 = 2.3;
  // ground slab
  g.add(block(X1 - X0, 0.1, Z1 - Z0, M.earth, 0, -0.1, 0));
  g.add(box(X1 - X0, 0.01, Z1 - Z0, M.grass, 0, -0.004, 0));
  // paddy fields and bunds beyond the canal
  const pf = box(X1 - X0, 0.01, 0.55, M.paddy, 0, 0.002, -2.02); g.add(pf);
  for (let x = -3.0; x <= 3.0; x += 1.2) g.add(box(0.03, 0.02, 0.55, M.bund, x, 0.008, -2.02));
  g.add(box(X1 - X0, 0.02, 0.03, M.bund, 0, 0.008, -1.76));
  // canal
  g.add(block(X1 - X0, 0.02, 0.32, M.earth, 0, -0.05, -1.6));
  const canal = box(X1 - X0, 0.01, 0.26, M.water, 0, -0.02, -1.6); g.add(canal);
  const palms = [];
  [[-3.0, -2.15, 1], [-2.2, -2.2, 2], [-0.9, -2.12, 3], [0.6, -2.18, 4], [1.7, -2.1, 5], [2.9, -2.16, 6]].forEach(([x, z, s]) => {
    const p = palm(M, 0.45 + (s % 3) * 0.05, 0.15, s, s); p.position.set(x, 0, z); g.add(p); palms.push(p);
  });

  // compound wall with a gap for the gate
  const WZ0 = -1.32, WZ1 = 0.98, WX = 3.18, wallH = 0.07;
  g.add(block(WX * 2, wallH, 0.03, M.wall, 0, 0, WZ0));
  g.add(block(0.03, wallH, WZ1 - WZ0, M.wall, -WX, 0, (WZ0 + WZ1) / 2));
  g.add(block(0.03, wallH, WZ1 - WZ0, M.wall, WX, 0, (WZ0 + WZ1) / 2));
  g.add(block(WX - 0.28, wallH, 0.03, M.wall, -(WX + 0.28) / 2, 0, WZ1));
  g.add(block(WX - 0.28, wallH, 0.03, M.wall, (WX + 0.28) / 2, 0, WZ1));
  for (let x = -WX; x <= WX + 0.01; x += 0.53) { g.add(block(0.045, wallH + 0.015, 0.045, M.laterite, x, 0, WZ0)); }

  // roads: inner ring, avenue, cross road
  const RY = 0.006;
  const road = (w, d, x, z, mat = M.road) => g.add(box(w, 0.012, d, mat, x, RY, z));
  road(6.3, 0.22, 0, 0.84); road(6.3, 0.22, 0, -1.18);
  road(0.22, 2.24, -3.03, -0.17); road(0.22, 2.24, 3.03, -0.17);
  road(0.36, 2.3, 0, -0.17); road(6.3, 0.22, 0, -0.18);
  road(0.36, 0.72, 0, 1.33);
  // gate arch with the name board
  const gate = new Group(); gate.position.set(0, 0, WZ1); g.add(gate);
  gate.add(block(0.07, 0.3, 0.07, M.laterite, -0.24, 0, 0)); gate.add(block(0.07, 0.3, 0.07, M.laterite, 0.24, 0, 0));
  gate.add(block(0.6, 0.06, 0.06, M.green, 0, 0.29, 0));
  const nb = new Mesh(new PlaneGeometry(0.5, 0.05), new MeshBasicMaterial({ map: boardTex('MRUDIKA ESTATES', '#1f3d2b', '#f0c36a', 512, 52, 34, SANS, 800) }));
  nb.position.set(0, 0.32, 0.031); gate.add(nb);
  gate.add(block(0.09, 0.02, 0.09, M.ochre, -0.24, 0.3, 0)); gate.add(block(0.09, 0.02, 0.09, M.ochre, 0.24, 0.3, 0));

  // plots: four blocks, two rows each, 8 plots a row
  const plotTop = new MeshStandardMaterial({ map: plotTex(''), transparent: true, depthWrite: false, roughness: 1 });
  const stoneGeo = new BoxGeometry(0.018, 0.03, 0.018);
  const stones = new InstancedMesh(stoneGeo, M.stone, 4 * 48);
  let si = 0;
  const plots = [];
  const R = rng(21);
  const BLOCKS = { FL: [-2.92, -0.18, -0.07, 0.73], FR: [0.18, 2.92, -0.07, 0.73], BL: [-2.92, -0.18, -1.07, -0.29] };
  for (const [name, [x0, x1, z0, z1]] of Object.entries(BLOCKS)) {
    const n = 8, pw = (x1 - x0) / n, pd = (z1 - z0) / 2;
    for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
      const cx = x0 + pw * (i + 0.5), cz = z0 + pd * (r + 0.5);
      const sold = R() < 0.3;
      const mat = sold ? M.soilSold : M.soil.clone();
      const p = box(pw - 0.03, 0.016, pd - 0.03, mat, cx, 0.008, cz); g.add(p);
      const top = new Mesh(new PlaneGeometry(pw - 0.04, pd - 0.04), plotTop); top.rotation.x = -Math.PI / 2; top.position.set(cx, 0.0175, cz); g.add(top);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        tmp.position.set(cx + sx * (pw / 2 - 0.02), 0.03, cz + sz * (pd / 2 - 0.02)); tmp.rotation.set(0, 0, 0); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
        stones.setMatrixAt(si++, tmp.matrix);
      }
      plots.push({ mesh: p, mat, sold, block: name, cx, cz, row: r, i, pw, pd });
    }
  }
  stones.instanceMatrix.needsUpdate = true; g.add(stones);

  // survey flags on the open plots (shown with "plots")
  const flags = [];
  plots.filter((p) => !p.sold && p.block !== 'BL').forEach((p, k) => {
    if (k % 2) return;
    const f = flag(M); f.position.set(p.cx - p.pw / 2 + 0.04, 0.016, p.cz + p.pd / 2 - 0.04); g.add(f); flags.push(f);
  });
  // homes: a few already built, the rest rise with "homes"
  const homes = [];
  let hk = 0;
  plots.filter((p) => p.block === 'BL' || (p.sold && p.block !== 'BL')).forEach((p) => {
    if (p.block !== 'BL' && hk++ % 2) return;
    const h = house(M, p.pw - 0.09, p.pd - 0.11, (p.i + p.row) % 4);
    h.position.set(p.cx, 0.016, p.cz);
    h.rotation.y = p.row === 0 ? Math.PI : 0;
    if (p.block === 'BL') h.rotation.y = p.row === 0 ? Math.PI : 0;
    g.add(h); homes.push({ obj: h, always: p.block !== 'BL', k: 0, d: R() * 0.5 });
  });

  // avenue trees and street lights
  const trees = [], lights = [];
  for (let z = 0.62; z > -1.1; z -= 0.34) {
    if (Math.abs(z + 0.18) < 0.12) continue;
    for (const s of [-1, 1]) { const t = tree(M, 0.26, 40 + z * 10 + s); t.position.set(s * 0.235, 0, z); g.add(t); trees.push(t); }
    const l = streetLight(M); l.position.set(0.2, 0, z - 0.17); l.rotation.y = Math.PI; g.add(l); lights.push(l);
  }
  for (let x = -2.8; x < 2.9; x += 0.7) { const l = streetLight(M, 0.28); l.position.set(x, 0, -0.04); l.rotation.y = Math.PI / 2; g.add(l); lights.push(l); }

  // park and clubhouse (back right)
  const park = new Group(); g.add(park);
  park.add(box(2.72, 0.014, 0.76, M.grass, 1.55, 0.007, -0.68));
  const path = new Mesh(new TorusGeometry(0.28, 0.025, 6, 40), M.paver); path.rotation.x = -Math.PI / 2; path.scale.set(1.6, 1, 1); path.position.set(1.15, 0.016, -0.68); park.add(path);
  const pond = new Mesh(new CircleGeometry(0.12, 32), M.water); pond.rotation.x = -Math.PI / 2; pond.position.set(1.15, 0.018, -0.68); park.add(pond);
  park.add(cyl(0.13, 0.13, 0.02, M.stone, 1.15, 0.01, -0.68, 32));
  const spray = new Group(); spray.position.set(1.15, 0.02, -0.68); park.add(spray);
  const sprayMat = new MeshBasicMaterial({ color: '#dff3f6', transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 6; i++) { const d = ball(0.012, sprayMat, 0, 0, 0, 6); d.userData.o = i / 6; spray.add(d); }
  // clubhouse
  const club = new Group(); club.position.set(2.42, 0.014, -0.7); park.add(club);
  club.add(block(0.62, 0.13, 0.46, M.wall, 0, 0, 0));
  club.add(block(0.68, 0.025, 0.52, M.ochre, 0, 0.13, 0));
  club.add(box(0.4, 0.07, 0.004, M.glass, -0.05, 0.06, -0.232));
  club.add(box(0.004, 0.07, 0.3, M.glass, -0.312, 0.06, 0));
  const clubWin = box(0.4, 0.07, 0.004, new MeshBasicMaterial({ color: '#2c4650', toneMapped: false }), -0.05, 0.06, 0.232); club.add(clubWin);
  // overhead water tank
  const tank = new Group(); tank.position.set(2.75, 0, -1.0); park.add(tank);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tank.add(beam(V(sx * 0.06, 0, sz * 0.06), V(sx * 0.04, 0.4, sz * 0.04), 0.008, M.slab, 5));
  tank.add(cyl(0.1, 0.09, 0.12, M.slab, 0, 0.46, 0, 20));
  tank.add(cyl(0.11, 0.11, 0.01, M.laterite, 0, 0.525, 0, 20));
  // swing set
  const swing = new Group(); swing.position.set(1.72, 0.014, -0.95); park.add(swing);
  swing.add(beam(V(-0.12, 0, -0.04), V(-0.12, 0.16, 0), 0.006, M.ochre)); swing.add(beam(V(-0.12, 0, 0.04), V(-0.12, 0.16, 0), 0.006, M.ochre));
  swing.add(beam(V(0.12, 0, -0.04), V(0.12, 0.16, 0), 0.006, M.ochre)); swing.add(beam(V(0.12, 0, 0.04), V(0.12, 0.16, 0), 0.006, M.ochre));
  swing.add(beam(V(-0.12, 0.16, 0), V(0.12, 0.16, 0), 0.006, M.ochre));
  const seats = [];
  for (const x of [-0.05, 0.05]) {
    const s = new Group(); s.position.set(x, 0.16, 0); swing.add(s);
    s.add(beam(V(-0.015, 0, 0), V(-0.015, -0.12, 0), 0.002, M.steelDk, 3)); s.add(beam(V(0.015, 0, 0), V(0.015, -0.12, 0), 0.002, M.steelDk, 3));
    s.add(box(0.04, 0.006, 0.025, M.laterite, 0, -0.12, 0)); seats.push(s);
  }
  [[0.4, -0.52, 1], [0.48, -0.9, 2], [0.75, -0.42, 3], [1.6, -0.45, 4], [1.95, -0.98, 5], [2.05, -0.43, 6], [2.82, -0.43, 7]].forEach(([x, z, s]) => { const t = tree(M, 0.3, 70 + s); t.position.set(x, 0.014, z); park.add(t); trees.push(t); });
  // park lamps
  [[0.7, -0.68], [1.6, -0.68], [1.15, -0.4], [1.15, -0.96]].forEach(([x, z]) => {
    const l = new Group(); l.position.set(x, 0.014, z); park.add(l);
    l.add(cyl(0.004, 0.005, 0.12, M.pole, 0, 0.06, 0, 5));
    const b = ball(0.016, M.lampOff, 0, 0.125, 0, 8); l.add(b); l.userData.lamp = b; lights.push(l);
  });

  // lease block along the highway
  const lease = new Group(); g.add(lease);
  lease.add(box(6.6, 0.012, 0.62, M.paver, 0, 0.006, 1.33));
  // warehouse
  const wh = new Group(); wh.position.set(-2.55, 0.012, 1.3); lease.add(wh);
  wh.add(block(1.0, 0.24, 0.5, M.sheet, 0, 0, 0));
  // gable roof with the ridge running along the length
  const rs = new Shape(); rs.moveTo(-0.27, 0); rs.lineTo(0.27, 0); rs.lineTo(0, 0.08); rs.closePath();
  const rgeo = new ExtrudeGeometry(rs, { depth: 1.04, bevelEnabled: false }); rgeo.translate(0, 0, -0.52);
  const whRoof = new Mesh(rgeo, M.sheetRed); whRoof.rotation.y = Math.PI / 2; whRoof.position.y = 0.24; wh.add(whRoof);
  const shutters = [];
  for (const x of [-0.25, 0.25]) {
    wh.add(box(0.3, 0.2, 0.006, M.black, x, 0.1, 0.252));
    const s = box(0.3, 0.2, 0.01, M.shutter, x, 0.1, 0.256); s.geometry.translate(0, 0.1, 0); s.position.y = 0; wh.add(s); shutters.push(s);
  }
  const crates = new Group(); wh.add(crates);
  for (let i = 0; i < 6; i++) crates.add(block(0.07, 0.07, 0.07, i % 2 ? M.carton : M.cartonDk, -0.38 + (i % 3) * 0.08 + (i > 2 ? 0.42 : 0), 0, 0.17));
  // showroom row
  const shops = new Group(); shops.position.set(-1.05, 0.012, 1.28); lease.add(shops);
  const shopGlow = new MeshBasicMaterial({ color: '#2c4650', toneMapped: false });
  for (let i = 0; i < 3; i++) {
    const x = -0.3 + i * 0.3;
    shops.add(block(0.28, 0.22, 0.42, M.wall, x, 0, 0));
    shops.add(box(0.24, 0.12, 0.004, shopGlow, x, 0.07, 0.212));
    shops.add(box(0.26, 0.035, 0.012, [M.laterite, M.green, M.ochre][i], x, 0.17, 0.215));
  }
  shops.add(block(0.92, 0.015, 0.46, M.slab, 0, 0.22, 0));
  // office block on the right
  const off = new Group(); off.position.set(2.2, 0.012, 1.3); lease.add(off);
  off.add(block(1.1, 0.4, 0.46, M.wallDk, 0, 0, 0));
  const offGlass = new MeshBasicMaterial({ color: '#2c4650', toneMapped: false });
  for (let f = 0; f < 3; f++) off.add(box(1.0, 0.07, 0.004, offGlass, 0, 0.07 + f * 0.12, 0.232));
  for (let f = 0; f < 4; f++) off.add(box(1.12, 0.012, 0.48, M.slab, 0, f * 0.125 + 0.006, 0));
  // parking in front of the office
  for (let i = 0; i < 5; i++) lease.add(box(0.008, 0.002, 0.14, M.chalk, 0.9 + i * 0.14, 0.014, 1.06 + 0.0));
  const car = new Group(); car.position.set(0.97, 0.012, 1.09); lease.add(car);
  car.add(soft(0.11, 0.05, 0.18, M.redLt, 0, 0.01, 0, 0.45)); car.add(soft(0.09, 0.035, 0.1, M.glassDk, 0, 0.045, -0.01, 0.5));
  // to-let boards (shown with "lease")
  const tolet = new MeshBasicMaterial({ map: boardTex('TO LET', '#d99a2b', '#1f3d2b', 256, 96, 56, DISPLAY) });
  const boards = [[-2.55, 0.42, 1.56], [-1.05, 0.35, 1.51], [2.2, 0.54, 1.54]].map(([x, y, z]) => {
    const b = new Group(); b.position.set(x, y, z); g.add(b);
    b.add(cyl(0.004, 0.004, 0.12, M.pole, 0, -0.06, 0, 4));
    const p = new Mesh(new PlaneGeometry(0.2, 0.075), tolet); p.position.y = 0.01; b.add(p);
    return b;
  });

  // highway and its traffic
  g.add(box(X1 - X0, 0.012, 0.5, M.hwy, 0, 0.006, 1.95));
  g.add(box(X1 - X0, 0.014, 0.02, M.kerbY, 0, 0.007, 1.69));
  const lorry = truck(M); lorry.scale.setScalar(0.9); g.add(lorry);
  const auto = autoRickshaw(M); g.add(auto);
  const car2 = new Group(); car2.add(soft(0.18, 0.05, 0.1, M.white, 0, 0.012, 0, 0.45)); car2.add(soft(0.1, 0.035, 0.085, M.glassDk, -0.01, 0.05, 0, 0.5)); g.add(car2);

  // pin
  const pin = mapPin(M); pin.scale.setScalar(1.5); g.add(pin);
  pin.position.set(MODES.plots.p[0], 0, MODES.plots.p[1]);

  const lampOn = new Color('#ffd889').multiplyScalar(1.6);
  const lampMat = new MeshBasicMaterial({ color: new Color('#d9d4c4'), toneMapped: false });
  lights.forEach((l) => { l.userData.lamp.material = lampMat; });
  const winOff = new Color('#2c4650'), winOn = new Color('#ffcf7a').multiplyScalar(1.4);
  const kc = new Color(), green = new Color('#2f8f4e');
  let lamps = 0, first = true, leaseK = 0, plotsK = 0, homesK = 0, truckT = 0;
  return {
    group: g, spin: 0, still: true, shadow: false, rot: 0.12, clamp: 0.5, elev: 0.82, look: 0.2, back: -0.05, margin: 1.02, fov: 30,
    size: { w: 6.2, h: 1.0 }, center: { x: 0, z: 0.05 },
    update(t, dt, v, reduce) {
      const mk = el.dataset.mode || 'plots';
      const m = MODES[mk] || MODES.plots;
      const k = Math.min(1, first || reduce ? 1 : dt * 2.5);
      const inst = first || reduce; first = false;
      v.hemi.intensity = lerp(v.hemi.intensity, m.hemi, k);
      v.key.intensity = lerp(v.key.intensity, m.key, k);
      v.key.color.lerp(kc.set(m.kc), k);
      v.scene.environmentIntensity = lerp(v.scene.environmentIntensity, m.env, k);
      lamps = lerp(lamps, m.lamps, k);
      lampMat.color.set('#d9d4c4').lerp(lampOn, lamps);
      clubWin.material.color.copy(winOff).lerp(winOn, lamps);
      offGlass.color.copy(winOff).lerp(winOn, Math.max(lamps, leaseK * 0.6));
      shopGlow.color.copy(winOff).lerp(winOn, Math.max(lamps, leaseK));

      const on = (n) => (mk === n ? 1 : 0);
      const ks = inst ? 1 : Math.min(1, dt * 3);
      plotsK = lerp(plotsK, on('plots'), ks); homesK = lerp(homesK, on('homes'), ks); leaseK = lerp(leaseK, on('lease'), ks);

      // open plots glow green with "plots"
      const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 3);
      plots.forEach((p) => { if (!p.sold) p.mat.emissive.copy(green).multiplyScalar(plotsK * (0.25 + pulse * 0.25)); });
      flags.forEach((f, i) => {
        const s = Math.max(0.0001, plotsK);
        f.scale.setScalar(s);
        f.userData.cloth.rotation.y = reduce ? 0 : Math.sin(t * 4 + i) * 0.35;
      });
      // homes rise one after another
      homes.forEach((h) => {
        const want = h.always ? 1 : homesK;
        h.k = inst ? want : lerp(h.k, want, Math.min(1, dt * (2.2 - h.d * 2)));
        h.obj.scale.set(1, Math.max(0.0001, h.always ? 1 : ease(MathUtils.clamp(h.k * 1.15 - h.d * 0.15, 0, 1))), 1);
        h.obj.visible = h.obj.scale.y > 0.002;
      });
      // lease: the block lifts a little, boards pop up, shutters roll up, a lorry pulls in
      lease.position.y = leaseK * 0.04;
      boards.forEach((b, i) => { b.scale.setScalar(Math.max(0.0001, backOut(MathUtils.clamp(leaseK * 1.3 - i * 0.12, 0, 1)))); b.position.y = [0.42, 0.35, 0.54][i] + lease.position.y + (reduce ? 0 : Math.sin(t * 2 + i) * 0.008); });
      shutters.forEach((s, i) => { s.scale.y = Math.max(0.05, 1 - leaseK * (i ? 0.85 : 0.7)); s.position.y = 0.2 * (1 - s.scale.y) + 0.0; });
      crates.visible = leaseK > 0.3;
      // traffic on the highway
      if (!reduce) truckT += dt;
      const span = X1 - X0 + 0.8;
      if (leaseK > 0.5) {
        lorry.position.x = lerp(lorry.position.x, -2.55, Math.min(1, dt * 1.2));
        lorry.position.z = lerp(lorry.position.z, 1.86, Math.min(1, dt * 1.2));
      } else {
        lorry.position.x = X0 - 0.4 + ((truckT * 0.35) % span);
        lorry.position.z = 1.86;
      }
      lorry.rotation.y = 0;
      auto.position.set(X1 + 0.4 - ((truckT * 0.5 + 2) % span), 0.012, 2.05); auto.rotation.y = Math.PI;
      car2.position.set(X1 + 0.4 - ((truckT * 0.7 + 5) % span), 0.012, 2.06); car2.rotation.y = 0;
      // park: fountain and swing
      spray.children.forEach((d) => {
        const life = ((t * 0.9 + d.userData.o) % 1);
        const a = d.userData.o * 6.28;
        d.position.set(Math.cos(a) * life * 0.07, 0.02 + Math.sin(life * Math.PI) * 0.1, Math.sin(a) * life * 0.07);
        d.visible = !reduce;
      });
      seats.forEach((s, i) => { s.rotation.z = reduce ? 0 : Math.sin(t * 2.2 + i * 1.4) * (0.15 + on('park') * 0.35); });
      palms.forEach((p, i) => { p.userData.crown.rotation.z = reduce ? 0 : Math.sin(t * 1.1 + i * 2) * 0.03; });
      canal.position.y = -0.02 + (reduce ? 0 : Math.sin(t * 0.8) * 0.002);

      // the pin moves to the chosen part
      const pk = reduce ? 1 : Math.min(1, dt * 3);
      pin.position.x = lerp(pin.position.x, m.p[0], pk);
      pin.position.z = lerp(pin.position.z, m.p[1], pk);
      pin.userData.head.position.y = 0.2 + (mk === 'lease' ? 0.12 : 0) + (reduce ? 0 : Math.sin(t * 2.4) * 0.04);
      pin.userData.halo.position.y = 0.025 + (mk === 'lease' ? 0.05 : 0);
      pin.userData.halo.scale.setScalar(1 + (reduce ? 0 : Math.sin(t * 2.4) * 0.12));
      return !reduce;
    },
  };
}

/* ---------- plots: twelve plots on a 40 ft road ---------- */

// 1 unit = 50 ft. The road runs north-south; plots 1-6 sit on its west side
// and face east, plots 7-12 on its east side and face west. Plots 1 and 7
// are corners on the north road.
const PLOTS = [
  [45, 60], [40, 60], [36, 50], [40, 50], [30, 50], [45, 50],
];
const SOLD = new Set([3, 8, 11]);

function compass(M) {
  const g = new Group();
  g.add(cyl(0.2, 0.2, 0.02, M.cream, 0, 0.01, 0, 40));
  g.add(cyl(0.21, 0.21, 0.012, M.green, 0, 0.006, 0, 40));
  const n = new Mesh(new ConeGeometry(0.05, 0.3, 4), M.laterite); n.rotation.x = -Math.PI / 2; n.position.set(0, 0.03, -0.08); n.scale.y = 1; g.add(n);
  const s = new Mesh(new ConeGeometry(0.05, 0.3, 4), M.stoneDk); s.rotation.x = Math.PI / 2; s.position.set(0, 0.03, 0.08); g.add(s);
  const lbl = new Mesh(new PlaneGeometry(0.16, 0.16), new MeshBasicMaterial({ map: boardTex('N', '#fff7e6', '#a8462b', 128, 128, 96), transparent: true }));
  lbl.rotation.x = -Math.PI / 2; lbl.position.set(0, 0.021, -0.32); g.add(lbl);
  return g;
}
function faceArrow(M) {
  const g = new Group();
  const a = new Mesh(new ConeGeometry(0.08, 0.16, 3), M.ochre); a.rotation.z = -Math.PI / 2; a.position.x = 0.2; a.scale.z = 0.25; g.add(a);
  g.add(box(0.24, 0.02, 0.05, M.ochre, 0.04, 0, 0));
  return g;
}

function plotsView(M, el) {
  const g = new Group();
  const RW = 0.8, NZ = -2.36; // road width, north edge of the first plots
  const total = PLOTS.reduce((a, p) => a + p[0], 0) / 50;
  const SZ = NZ + total;
  // ground
  g.add(block(4.4, 0.08, 6.0, M.earth, 0, -0.08, -0.33));
  g.add(box(4.4, 0.01, 6.0, M.grass, 0, -0.004, -0.33));
  // the 40 ft road and the north road
  g.add(box(RW, 0.014, SZ - NZ + 0.95, M.road, 0, 0.007, (NZ - 0.95 + SZ) / 2));
  g.add(box(4.4, 0.014, 0.8, M.road, 0, 0.007, NZ - 0.55));
  for (const s of [-1, 1]) g.add(box(0.035, 0.03, SZ - NZ, M.kerb, s * (RW / 2 + 0.017), 0.015, (NZ + SZ) / 2));
  g.add(box(4.4, 0.03, 0.035, M.kerb, 0, 0.015, NZ - 0.135));
  for (let z = NZ + 0.2; z < SZ; z += 0.5) g.add(box(0.025, 0.002, 0.25, M.chalk, 0, 0.0145, z));
  const roadTag = new Mesh(new PlaneGeometry(0.62, 0.16), new MeshBasicMaterial({ map: boardTex('40 FT ROAD', '#3b3d3f', '#f2efe6', 512, 128, 64, SANS, 800), transparent: true }));
  roadTag.rotation.set(-Math.PI / 2, 0, Math.PI / 2); roadTag.position.set(0, 0.016, SZ - 0.7); g.add(roadTag);
  // plots
  const plots = [];
  const stoneGeo = new BoxGeometry(0.04, 0.07, 0.04);
  const soldTex = boardTex('SOLD', '#c0392b', '#ffffff', 256, 96, 60, SANS, 800);
  for (let side = 0; side < 2; side++) {
    let z = NZ;
    PLOTS.forEach(([fw, fd], i) => {
      const n = side * 6 + i + 1;
      const w = fw / 50, d = fd / 50;
      const sx = side ? 1 : -1;
      const cx = sx * (RW / 2 + 0.06 + d / 2), cz = z + w / 2;
      z += w;
      const sold = SOLD.has(n);
      const grp = new Group(); grp.position.set(cx, 0, cz); g.add(grp);
      const mat = (sold ? M.soilSold : M.soil).clone();
      grp.add(block(d - 0.04, 0.05, w - 0.04, mat, 0, 0, 0));
      const top = new Mesh(new PlaneGeometry(w - 0.06, d - 0.06), new MeshStandardMaterial({ map: plotTex(n, sold), transparent: true, depthWrite: false, roughness: 1 }));
      top.rotation.x = -Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.y = 0.0515; grp.add(top);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) grp.add(block(0.04, 0.07, 0.04, M.stone, a * (d / 2 - 0.05), 0.03, b * (w / 2 - 0.05)));
      const edge = new LineSegments(new EdgesGeometry(new BoxGeometry(d - 0.02, 0.06, w - 0.02)), new LineBasicMaterial({ color: '#f0b23a', transparent: true, opacity: 0 }));
      edge.position.y = 0.03; grp.add(edge);
      // board: sold sign, or a flag for open plots
      let marker;
      if (sold) {
        marker = new Group(); marker.add(cyl(0.01, 0.01, 0.3, M.pole, 0, 0.15, 0, 5));
        const bp = new Mesh(new PlaneGeometry(0.34, 0.13), new MeshBasicMaterial({ map: soldTex, side: DoubleSide })); bp.position.y = 0.3; bp.rotation.y = Math.PI / 2; marker.add(bp);
      } else { marker = flag(M, M.flagGreen, 0.24); marker.scale.setScalar(1.2); marker.rotation.y = side ? Math.PI : 0; }
      marker.position.set(-sx * (d / 2 - 0.12), 0.05, -w / 2 + 0.12); grp.add(marker);
      // facing arrows (shown when chosen)
      const arrows = new Group(); grp.add(arrows); arrows.position.y = 0.07;
      const ar = faceArrow(M); ar.rotation.y = side ? Math.PI : 0; arrows.add(ar);
      if (i === 0) { const an = faceArrow(M); an.rotation.y = Math.PI / 2; an.position.z = -0.05; arrows.add(an); }
      arrows.scale.setScalar(0.0001);
      plots.push({ n, grp, mat, edge, arrows, marker, sold, k: 0, dim: 0, side, corner: i === 0, w, d });
    });
  }
  // trees on the verge and a light
  const trees = [];
  for (let z = NZ + 0.55; z < SZ; z += 1.25) for (const s of [-1, 1]) {
    const t = tree(M, 0.5, 90 + z * 3 + s); t.position.set(s * 2.0, 0, z); g.add(t); trees.push(t);
  }
  [[-0.5, NZ + 1.2], [0.5, NZ + 3.2]].forEach(([x, z]) => { const l = streetLight(M, 0.55); l.position.set(x, 0, z); l.rotation.y = x < 0 ? 0 : Math.PI; g.add(l); });
  const cp = compass(M); cp.scale.setScalar(1.3); cp.position.set(-1.75, 0, SZ + 0.05); g.add(cp);

  // label over the chosen plot
  const tagMat = new SpriteMaterial({ map: tagTex('Plot 4', '222 sq yd · East'), depthTest: false, transparent: true });
  const tag = new Sprite(tagMat); tag.scale.set(1.7, 0.56, 1); tag.renderOrder = 10; g.add(tag);
  const cache = {};
  let shown = '', first = true;
  const dimCol = new Color('#6e5a4e');
  return {
    group: g, spin: 0, still: true, shadow: false, rot: -Math.PI / 2 + 0.38, clamp: 0.6, elev: 0.95, look: 0.25, back: -0.12, margin: 1.0, fov: 30,
    size: { w: 5.6, h: 0.8 }, center: { x: 0, z: -0.33 },
    update(t, dt, v, reduce) {
      const sel = +(el.dataset.plot || 4);
      const face = el.dataset.face || 'all';
      const inst = first || reduce; first = false;
      let busy = false;
      for (const p of plots) {
        const want = p.n === sel ? 1 : 0;
        const match = face === 'all' || (face === 'corner' ? p.corner : (face === 'east' ? p.side === 0 : p.side === 1));
        const dimT = match ? 0 : 1;
        const k = inst ? 1 : Math.min(1, dt * 4);
        p.k = lerp(p.k, want, k); p.dim = lerp(p.dim, dimT, k);
        if (Math.abs(p.k - want) > 0.002 || Math.abs(p.dim - dimT) > 0.002) busy = true;
        p.grp.position.y = p.k * 0.12;
        p.edge.material.opacity = p.k;
        p.arrows.scale.setScalar(Math.max(0.0001, backOut(MathUtils.clamp(p.k, 0, 1))));
        p.arrows.position.y = 0.07 + (reduce ? 0 : Math.sin(t * 3) * 0.015 * p.k);
        const base = p.sold ? M.soilSold.color : M.soil.color;
        p.mat.color.copy(base).lerp(dimCol, p.dim * 0.75);
        p.mat.emissive.set('#d99a2b').multiplyScalar(p.k * 0.18);
        if (p.marker.userData.cloth) p.marker.userData.cloth.rotation.y = reduce ? 0 : Math.sin(t * 4 + p.n) * 0.35;
      }
      const cur = plots.find((p) => p.n === sel) || plots[3];
      const key = `${sel}`;
      if (shown !== key) {
        shown = key;
        const [fw, fd] = PLOTS[(sel - 1) % 6];
        const sy = Math.round(fw * fd / 9);
        const dir = cur.side ? 'West' : 'East';
        const sub = cur.sold ? `${sy} sq yd · sold` : `${sy} sq yd · ${cur.corner ? dir + ' + North' : dir}`;
        cache[key] ||= tagTex(`Plot ${sel}`, sub);
        tagMat.map = cache[key]; tagMat.needsUpdate = true;
      }
      const tk = inst ? 1 : Math.min(1, dt * 5);
      tag.position.x = lerp(tag.position.x, cur.grp.position.x, tk);
      tag.position.z = lerp(tag.position.z, cur.grp.position.z, tk);
      tag.position.y = 0.75 + (reduce ? 0 : Math.sin(t * 2) * 0.02);
      return busy || !reduce;
    },
  };
}

/* ---------- lease: warehouse, showroom, office ---------- */

function rack(M, w = 0.9, h = 0.6, d = 0.22) {
  const g = new Group();
  const up = M.blue, bm = std('#e8742c', 0.5);
  for (const x of [-w / 2, 0, w / 2]) for (const z of [-d / 2, d / 2]) g.add(block(0.02, h, 0.02, up, x, 0, z));
  for (let y = 0.02; y < h; y += h / 3) for (const z of [-d / 2, d / 2]) g.add(box(w, 0.025, 0.025, bm, 0, y + 0.01, z));
  const R = rng(Math.round(w * 100 + h * 10));
  for (let y = 0.035; y < h - 0.05; y += h / 3) for (let x = -w / 2 + 0.12; x < w / 2 - 0.05; x += 0.22) {
    if (R() < 0.2) continue;
    g.add(block(0.18, 0.02, d - 0.02, M.pallet, x, y, 0));
    g.add(block(0.16, 0.1 + R() * 0.05, d - 0.05, R() < 0.5 ? M.carton : M.cartonDk, x, y + 0.02, 0));
  }
  return g;
}
function forklift(M) {
  const g = new Group();
  g.add(block(0.22, 0.09, 0.15, M.fork, 0, 0.03, 0));
  g.add(block(0.08, 0.06, 0.14, M.black, -0.08, 0.12, 0));
  for (const z of [-0.06, 0.06]) { g.add(beam(V(-0.06, 0.12, z), V(-0.06, 0.32, z), 0.006, M.black, 4)); g.add(beam(V(0.06, 0.12, z), V(0.04, 0.32, z), 0.006, M.black, 4)); }
  g.add(box(0.14, 0.01, 0.15, M.black, -0.01, 0.325, 0));
  for (const z of [-0.06, 0.06]) g.add(block(0.02, 0.24, 0.02, M.steelDk, 0.12, 0.01, z));
  const lift = new Group(); lift.position.x = 0.12; g.add(lift);
  for (const z of [-0.045, 0.045]) lift.add(box(0.16, 0.008, 0.02, M.steelDk, 0.09, 0.004, z));
  lift.add(block(0.15, 0.02, 0.13, M.pallet, 0.09, 0.008, 0));
  lift.add(block(0.13, 0.1, 0.11, M.carton, 0.09, 0.028, 0));
  [[-0.07, 0.028], [0.07, 0.028]].forEach(([x, r]) => { for (const z of [-0.08, 0.08]) g.add(wheel(M, r, 0.02, x, r, z)); });
  g.userData.lift = lift;
  return g;
}
function deskRow(M, n = 3) {
  const g = new Group();
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.22;
    g.add(block(0.2, 0.01, 0.24, M.desk, x, 0.1, 0));
    g.add(block(0.01, 0.1, 0.01, M.steelDk, x - 0.09, 0, -0.1)); g.add(block(0.01, 0.1, 0.01, M.steelDk, x + 0.09, 0, 0.1));
    g.add(box(0.19, 0.04, 0.006, M.green, x, 0.13, 0));
    for (const s of [-1, 1]) {
      g.add(box(0.07, 0.045, 0.006, M.black, x, 0.14, s * 0.06)); g.add(box(0.064, 0.038, 0.002, M.screen, x, 0.14, s * 0.064));
      const ch = new Group(); ch.position.set(x, 0, s * 0.17); g.add(ch);
      ch.add(cyl(0.004, 0.004, 0.06, M.steelDk, 0, 0.03, 0, 5));
      ch.add(soft(0.06, 0.015, 0.06, M.seat, 0, 0.06, 0, 0.5)); ch.add(soft(0.06, 0.06, 0.012, M.seat, 0, 0.075, s * 0.03, 0.5));
    }
  }
  return g;
}
function potPlant(M, h = 0.16) {
  const g = new Group();
  g.add(cyl(0.03, 0.022, 0.05, M.laterite, 0, 0.025, 0, 12));
  for (let i = 0; i < 5; i++) { const l = new Mesh(new ConeGeometry(0.018, h, 5), M.leaf); l.position.y = 0.05 + h / 2; l.rotation.set(Math.cos(i * 1.3) * 0.4, 0, Math.sin(i * 1.3) * 0.4); g.add(l); }
  return g;
}
function clothRack(M, cols) {
  const g = new Group();
  g.add(beam(V(-0.14, 0.2, 0), V(0.14, 0.2, 0), 0.004, M.steel, 5));
  for (const x of [-0.14, 0.14]) g.add(beam(V(x, 0, 0), V(x, 0.2, 0), 0.004, M.steel, 5));
  for (let i = 0; i < 7; i++) g.add(block(0.02, 0.12, 0.09, cols[i % cols.length], -0.12 + i * 0.04, 0.07, 0));
  return g;
}

function warehouse(M) {
  const g = new Group();
  const W = 2.2, D = 1.3, H = 0.72;
  g.add(block(W + 0.3, 0.06, D + 0.5, M.slab, 0, -0.06, 0.15));
  g.add(box(W, 0.004, D, M.paver, 0, 0.002, 0));
  // back and side walls, half a roof so we can look in
  g.add(block(W, H, 0.03, M.sheet, 0, 0, -D / 2));
  g.add(block(0.03, H, D, M.sheet, -W / 2, 0, 0));
  g.add(block(0.03, H, D, M.sheet, W / 2, 0, 0));
  const gs = new Shape(); gs.moveTo(-D / 2, 0); gs.lineTo(D / 2, 0); gs.lineTo(0, 0.18); gs.closePath();
  for (const x of [-W / 2, W / 2]) { const gm = new Mesh(new ExtrudeGeometry(gs, { depth: 0.03, bevelEnabled: false }), M.sheet); gm.rotation.y = Math.PI / 2; gm.position.set(x - 0.015, H, 0); g.add(gm); }
  const slope = Math.hypot(D / 2, 0.18), ang = Math.atan2(0.18, D / 2);
  const roof = box(W + 0.08, 0.02, slope + 0.05, M.sheetRed, 0, H + 0.09, -D / 4); roof.rotation.x = ang; g.add(roof);
  for (let x = -W / 2 + 0.25; x < W / 2; x += 0.5) { const tr = beam(V(x, H + 0.18, 0), V(x, H, D / 2), 0.012, M.steelDk, 5); g.add(tr); }
  // front wall frame with a rolled-up shutter
  g.add(block(0.4, H, 0.03, M.sheet, -W / 2 + 0.2, 0, D / 2)); g.add(block(0.4, H, 0.03, M.sheet, W / 2 - 0.2, 0, D / 2));
  g.add(block(W - 0.8, 0.14, 0.03, M.sheet, 0, H - 0.14, D / 2));
  const roll = cyl(0.05, 0.05, W - 0.8, M.shutter, 0, H - 0.17, D / 2 + 0.02, 16); roll.rotation.z = Math.PI / 2; g.add(roll);
  const shutter = box(W - 0.82, 0.55, 0.008, M.shutter, 0, 0, D / 2 + 0.01); shutter.geometry.translate(0, -0.275, 0); shutter.position.y = H - 0.15; g.add(shutter);
  // racks inside
  g.add(rack(M, 0.9, 0.55, 0.22).translateX(-0.5).translateZ(-0.42));
  g.add(rack(M, 0.9, 0.55, 0.22).translateX(0.5).translateZ(-0.42));
  const r3 = rack(M, 0.7, 0.42, 0.22); r3.position.set(-0.72, 0, 0.05); r3.rotation.y = Math.PI / 2; g.add(r3);
  // dock and a yellow line
  g.add(box(W - 0.9, 0.003, 0.02, M.kerbY, 0, 0.006, 0.25));
  const fl = forklift(M); fl.position.set(0.3, 0, 0.1); g.add(fl);
  const tr = truck(M, M.white); tr.scale.setScalar(1.15); tr.rotation.y = Math.PI / 2; tr.position.set(0.55, 0, 1.05); g.add(tr);
  const sign = new Mesh(new PlaneGeometry(0.7, 0.12), new MeshBasicMaterial({ map: boardTex('WAREHOUSE A', '#1f3d2b', '#f0c36a', 512, 88, 50, SANS, 800) }));
  sign.position.set(0, H - 0.07, D / 2 + 0.018); g.add(sign);
  return { g, update(t, k, reduce) {
    const ph = reduce ? 0.3 : (t * 0.35) % 2;
    const f = ph < 1 ? ease(ph) : ease(2 - ph);
    fl.position.set(0.3 + f * 0.05, 0, 0.12 - f * 0.25);
    fl.rotation.y = Math.PI / 2 + 0.02;
    fl.userData.lift.position.y = 0.02 + ease(seg01(f, 0.5, 1)) * 0.18;
    shutter.scale.y = Math.max(0.04, 1 - k);
  } };
}

function showroom(M) {
  const g = new Group();
  const W = 2.0, D = 1.2, H = 0.62;
  g.add(block(W + 0.4, 0.06, D + 0.6, M.slab, 0, -0.06, 0.2));
  g.add(box(W, 0.004, D, std('#efe9de', 0.35), 0, 0.002, 0));
  g.add(block(W, H, 0.03, M.wall, 0, 0, -D / 2));
  g.add(block(0.03, H, D, M.wall, -W / 2, 0, 0));
  g.add(block(0.03, H, D, M.wall, W / 2, 0, 0));
  // no roof, so the shop can be seen from above
  // fascia with a sign board, and a glass front
  const fascia = block(W + 0.06, 0.13, 0.04, M.green, 0, H - 0.13, D / 2); g.add(fascia);
  const sign = new Mesh(new PlaneGeometry(1.2, 0.1), new MeshBasicMaterial({ map: boardTex('YOUR BRAND HERE', '#1f3d2b', '#f0c36a', 512, 44, 30, SANS, 800) }));
  sign.position.set(0, H - 0.065, D / 2 + 0.022); g.add(sign);
  g.add(box(W - 0.06, H - 0.14, 0.01, M.glass, 0, (H - 0.14) / 2, D / 2));
  for (let x = -W / 2 + 0.03; x <= W / 2; x += W / 4) g.add(block(0.02, H - 0.14, 0.02, M.steelDk, x, 0, D / 2));
  // inside: clothing racks, a counter, shelves, lights
  const racks = [[-0.6, 0.05], [-0.2, 0.2], [0.25, 0.05]].map(([x, z], i) => { const r = clothRack(M, [[M.cloth1, M.cloth2, M.cloth3, M.white][i], M.cloth3, M.cloth2]); r.position.set(x, 0, z); g.add(r); return r; });
  g.add(block(0.42, 0.13, 0.16, M.teak, 0.65, 0, 0.1)); g.add(box(0.44, 0.01, 0.18, M.desk, 0.65, 0.135, 0.1));
  for (let i = 0; i < 4; i++) g.add(box(W - 0.3, 0.012, 0.1, M.teak, 0, 0.12 + i * 0.12, -D / 2 + 0.07));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) g.add(block(0.06, 0.06, 0.06, [M.cloth1, M.cloth2, M.cloth3][(i + j) % 3], -0.75 + j * 0.25, 0.126 + i * 0.12, -D / 2 + 0.07));
  const lamps = [];
  const lampMat = new MeshBasicMaterial({ color: '#d9d4c4', toneMapped: false });
  for (let x = -0.7; x <= 0.71; x += 0.35) { const l = cyl(0.03, 0.03, 0.008, lampMat, x, H - 0.01, 0, 12); g.add(l); lamps.push(l); }
  g.add(potPlant(M).translateX(-0.85).translateZ(0.45)); g.add(potPlant(M).translateX(0.85).translateZ(0.45));
  // footpath and a scooter
  g.add(box(W + 0.4, 0.01, 0.35, M.paver, 0, 0.003, D / 2 + 0.2));
  const sc = new Group(); sc.position.set(-0.6, 0, 0.95); g.add(sc);
  sc.add(soft(0.2, 0.06, 0.07, M.redLt, 0, 0.04, 0, 0.4)); sc.add(wheel(M, 0.035, 0.02, -0.08, 0.035, 0)); sc.add(wheel(M, 0.035, 0.02, 0.09, 0.035, 0));
  sc.add(beam(V(0.09, 0.05, 0), V(0.11, 0.18, 0), 0.006, M.black, 4)); sc.add(box(0.008, 0.008, 0.12, M.black, 0.11, 0.18, 0));
  const on = new Color('#ffe2a8').multiplyScalar(1.6), off = new Color('#d9d4c4');
  return { g, update(t, k, reduce) {
    lampMat.color.copy(off).lerp(on, k);
    racks.forEach((r, i) => { r.rotation.y = reduce ? 0 : Math.sin(t * 0.6 + i) * 0.08; });
  } };
}

function officeFloor(M) {
  const g = new Group();
  const W = 2.2, D = 1.3;
  // ground floor in a lighter shell, then the office floor on top, cut open
  g.add(block(W + 0.3, 0.06, D + 0.4, M.slab, 0, -0.06, 0.1));
  g.add(block(W, 0.36, D, M.wallDk, 0, 0, 0));
  for (let x = -W / 2 + 0.2; x < W / 2; x += 0.45) g.add(box(0.32, 0.2, 0.005, M.glassDk, x, 0.16, D / 2 + 0.002));
  g.add(block(W + 0.04, 0.03, D + 0.04, M.slab, 0, 0.36, 0));
  const F = 0.39;
  g.add(box(W, 0.004, D, std('#d9cfbf', 0.5), 0, F + 0.002, 0));
  g.add(block(W, 0.36, 0.03, M.wall, 0, F, -D / 2));
  g.add(block(0.03, 0.36, D, M.wall, -W / 2, F, 0));
  for (let x = -W / 2 + 0.25; x < W / 2; x += 0.5) g.add(box(0.3, 0.2, 0.005, M.glass, x, F + 0.18, -D / 2 + 0.018));
  // meeting room with glass walls
  const mr = new Group(); mr.position.set(-0.68, F, -0.32); g.add(mr);
  mr.add(box(0.7, 0.3, 0.01, M.glass, 0, 0.15, 0.3)); mr.add(box(0.01, 0.3, 0.6, M.glass, 0.35, 0.15, 0));
  mr.add(block(0.4, 0.01, 0.22, M.teak, 0, 0.1, 0)); mr.add(block(0.02, 0.1, 0.02, M.steelDk, 0, 0, 0));
  for (const [x, z] of [[-0.15, -0.16], [0, -0.16], [0.15, -0.16], [-0.15, 0.16], [0, 0.16], [0.15, 0.16]]) { mr.add(soft(0.06, 0.015, 0.06, M.seat, x, 0.06, z, 0.5)); }
  mr.add(box(0.3, 0.16, 0.008, M.black, 0, 0.18, -0.29)); mr.add(box(0.28, 0.14, 0.002, M.screen, 0, 0.18, -0.285));
  const r1 = deskRow(M, 3); r1.position.set(0.45, F, -0.3); g.add(r1);
  const r2 = deskRow(M, 3); r2.position.set(0.45, F, 0.25); g.add(r2);
  const r3 = deskRow(M, 2); r3.position.set(-0.65, F, 0.38); g.add(r3);
  g.add(potPlant(M, 0.2).translateX(-0.98).translateY(F).translateZ(-0.55));
  g.add(potPlant(M, 0.2).translateX(0.98).translateY(F).translateZ(0.55));
  // AC units on the back wall
  for (const x of [-0.2, 0.6]) g.add(soft(0.2, 0.06, 0.05, M.white, x, F + 0.26, -D / 2 + 0.04, 0.4));
  const sign = new Mesh(new PlaneGeometry(0.9, 0.09), new MeshBasicMaterial({ map: boardTex('FIRST FLOOR · OFFICE', '#1f3d2b', '#f0c36a', 512, 52, 30, SANS, 800) }));
  sign.position.set(0, 0.32, D / 2 + 0.004); g.add(sign);
  const screens = M.screen;
  return { g, update(t, k, reduce) {
    screens.color.set('#7fc7e6').multiplyScalar(0.8 + (reduce ? 0 : Math.sin(t * 1.5) * 0.08) + k * 0.3);
  } };
}

function leaseView(M, el) {
  const g = new Group();
  const parts = { warehouse: warehouse(M), showroom: showroom(M), office: officeFloor(M) };
  for (const p of Object.values(parts)) { p.k = 0; g.add(p.g); }
  let first = true;
  return {
    group: g, spin: 0.12, shadow: true, rot: -0.35, clamp: 0.7, elev: 0.62, look: 0.55, back: 0.15, margin: 1.12, fov: 30,
    size: { w: 2.6, h: 0.95 }, center: { x: 0, z: 0.1 },
    update(t, dt, v, reduce) {
      const cur = el.dataset.space || 'warehouse';
      const inst = first || reduce; first = false;
      let busy = false;
      for (const [n, p] of Object.entries(parts)) {
        const want = n === cur ? 1 : 0;
        // the old one shrinks away first, then the new one grows in
        const other = Object.entries(parts).some(([m, q]) => m !== n && q.k > 0.02 && m !== cur);
        const target = want && other ? 0 : want;
        p.k = inst ? want : (target > p.k ? Math.min(1, p.k + dt * 2) : Math.max(0, p.k - dt * 3));
        if (p.k !== target) busy = true;
        const e = p.k >= 1 ? 1 : backOut(p.k);
        p.g.visible = p.k > 0.001;
        p.g.scale.set(Math.max(0.0001, 0.6 + 0.4 * e), Math.max(0.0001, e), Math.max(0.0001, 0.6 + 0.4 * e));
        if (p.g.visible) p.update(t, p.k, reduce);
      }
      return busy || !reduce;
    },
  };
}

/* ---------- site visit: the survey peg and the flag ---------- */

function pegView(M, el) {
  const g = new Group();
  g.add(block(2.2, 0.16, 1.5, M.earth, 0, -0.16, 0));
  g.add(box(2.2, 0.012, 1.5, M.soil, 0, 0.0, 0));
  // grass tufts round the edge
  const R = rng(33);
  const tuft = new ConeGeometry(0.02, 0.09, 4);
  for (let i = 0; i < 70; i++) {
    const a = R() * 6.28, rx = 0.95 + R() * 0.1, rz = 0.62 + R() * 0.1;
    const m = new Mesh(tuft, R() < 0.5 ? M.leafLt : M.leafYl);
    m.position.set(Math.cos(a) * rx, 0.04, Math.sin(a) * rz); m.rotation.set((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6); g.add(m);
  }
  // chalk lines of a plot corner meeting at the stone
  g.add(box(0.9, 0.003, 0.03, M.chalk, 0.15, 0.008, 0.25));
  g.add(box(0.03, 0.003, 0.7, M.chalk, -0.3, 0.008, -0.1));
  // survey stone with the M mark
  const stone = new Group(); stone.position.set(-0.3, 0, 0.25); g.add(stone);
  stone.add(block(0.14, 0.2, 0.14, M.stone, 0, 0, 0));
  const cap = new Mesh(new PlaneGeometry(0.13, 0.13), new MeshStandardMaterial({ map: boardTex('M', '#e8e2d4', '#a8462b', 128, 128, 92), roughness: 0.8 }));
  cap.rotation.x = -Math.PI / 2; cap.position.y = 0.201; stone.add(cap);
  stone.add(block(0.142, 0.05, 0.142, M.laterite, 0, 0.12, 0));
  // wooden peg and mallet
  const peg = new Group(); peg.position.set(0.35, 0, 0.1); g.add(peg);
  const stake = new Mesh(new CylinderGeometry(0.022, 0.006, 0.5, 6), M.teak); stake.position.y = 0.25; peg.add(stake);
  peg.add(cyl(0.024, 0.024, 0.03, M.laterite, 0, 0.4, 0, 6));
  const pole = cyl(0.006, 0.006, 0.6, M.steel, 0, 0.75, 0, 6); peg.add(pole);
  const cloth = new Mesh(new PlaneGeometry(0.62, 0.31, 12, 2), new MeshStandardMaterial({ map: flagTex(), roughness: 0.8, side: DoubleSide }));
  cloth.geometry.translate(0.31, 0, 0); cloth.position.set(0.006, 0.88, 0); peg.add(cloth);
  const cbase = Float32Array.from(cloth.geometry.attributes.position.array);
  const mallet = new Group(); mallet.position.set(0.62, 0.02, 0.1); g.add(mallet);
  const arm = new Group(); mallet.add(arm);
  arm.add(beam(V(0, 0, 0), V(-0.22, 0.32, 0), 0.012, M.teak, 6));
  const head = cyl(0.045, 0.045, 0.14, M.teakDk, -0.24, 0.34, 0, 12); head.rotation.x = Math.PI / 2; arm.add(head);
  // a measuring tape lying on the soil
  const tape = new Group(); tape.position.set(-0.6, 0.02, -0.35); g.add(tape);
  const tc = cyl(0.07, 0.07, 0.04, M.ochre, 0, 0, 0, 20); tape.add(tc);
  tape.add(box(0.5, 0.002, 0.025, std('#f2d36a', 0.5), 0.3, -0.018, 0.02));
  let p = 0, last = '0';
  return {
    group: g, spin: 0.15, shadow: false, rot: -0.3, clamp: 0.5, elev: 0.45, look: 0.6, margin: 1.0, back: 0.05, size: { w: 2.1, h: 1.2 },
    update(t, dt, v, reduce) {
      const done = el.dataset.done === '1';
      if (el.dataset.done !== last) { last = el.dataset.done; p = 0; }
      p = done ? (reduce ? 1 : Math.min(1, p + dt / 3.2)) : 0;
      // 0-.6 three strikes drive the peg down, .6-1 the flag rises and opens
      const hits = seg01(p, 0, 0.6) * 3;
      const ph = hits % 1;
            const swing = p >= 0.6 ? 0 : (ph < 0.6 ? ease(ph / 0.6) : 1 - ease((ph - 0.6) / 0.4));
      arm.rotation.z = done ? -0.9 + swing * 1.0 : 0.15;
      mallet.position.y = done ? 0.18 : 0.02;
      mallet.position.x = done ? 0.62 : 0.68;
      peg.position.y = -Math.min(0.18, (Math.floor(hits + 0.4)) * 0.06) * (done ? 1 : 0);
      mallet.visible = !(done && p >= 0.98);
      const f = ease(seg01(p, 0.6, 1));
      pole.scale.y = done ? Math.max(0.0001, f) : 0.0001; pole.position.y = 0.4 + 0.3 * pole.scale.y;
      cloth.visible = done && f > 0.05;
      cloth.scale.set(Math.max(0.0001, ease(seg01(p, 0.75, 1))), 1, 1);
      cloth.position.y = 0.4 + 0.6 * f - 0.17;
      const pa = cloth.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) pa.setZ(i, reduce ? 0 : Math.sin(cbase[i * 3] * 9 - t * 4) * 0.025 * cbase[i * 3] * 2);
      pa.needsUpdate = true;
      return !reduce || (done && p < 1);
    },
  };
}

function BUILD(M) {
  return {
    layout: (el) => heroView(M, el),
    plots: (el) => plotsView(M, el),
    lease: (el) => leaseView(M, el),
    peg: (el) => pegView(M, el),
  };
}
