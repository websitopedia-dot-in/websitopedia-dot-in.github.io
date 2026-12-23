/*
 * Teeravana Beach Resort (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The beach resort with its sea, cottages,
 * pool, dining deck and bonfire, the cottage with the lifting roof, the
 * banana leaf meal, the handloom, the fishing boat, the beach games and the
 * message in a bottle are all built in code; leaf veins, saree borders and
 * the note are drawn on 2D canvases. There are no image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-zone (hero), data-stay /
 * data-roof (cottage), data-meal (leaf) or data-done (bottle).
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

const DISPLAY = '"Instrument Serif", Georgia, serif';
const SANS = '"Nunito Sans", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`italic 400 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A bright coastal sky over warm sand, for water, glass, steel and lime walls.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xa9c9d6, side: BackSide }));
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
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x9a8a68 }));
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
// Thatch: bands of straw running down the roof.
function thatchTex() {
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#b8894c'; g.fillRect(0, 0, w, h);
    const R = rng(11);
    for (let i = 0; i < 1400; i++) {
      const x = R() * w, y = R() * h;
      g.strokeStyle = ['#d6ad6c', '#9c7038', '#c99b5a', '#e2bf82', '#8a6130'][(R() * 5) | 0];
      g.lineWidth = 1 + R();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y + 10 + R() * 16); g.stroke();
    }
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(80,52,22,0.35)'; g.fillRect(0, y, w, 3); }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(4, 2);
  return t;
}
function stripesTex(cols, n = 12) {
  return tex(256, 32, (g, w, h) => {
    for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(Math.floor(i * w / n), 0, Math.ceil(w / n), h); }
  });
}
function ringsTex() {
  const t = tex(64, 256, (g, w, h) => {
    g.fillStyle = '#8f6c48'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) { g.fillStyle = 'rgba(60,40,22,0.55)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(200,170,130,0.25)'; g.fillRect(0, y + 4, w, 2); }
  });
  t.wrapT = RepeatWrapping; t.repeat.set(1, 3);
  return t;
}
// Banana leaf: green with a pale midrib and fine side veins; transparent
// outside the leaf outline.
function leafTex() {
  return tex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.beginPath();
    g.moveTo(4, h * 0.45);
    g.bezierCurveTo(10, 2, w * 0.3, 2, w * 0.6, 3);
    g.bezierCurveTo(w * 0.85, 4, w - 4, h * 0.2, w - 4, h * 0.5);
    g.bezierCurveTo(w - 4, h * 0.8, w * 0.85, h - 4, w * 0.6, h - 3);
    g.bezierCurveTo(w * 0.3, h - 2, 10, h - 2, 4, h * 0.55);
    g.closePath();
    g.clip();
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2f7d33'); grd.addColorStop(0.5, '#4fa046'); grd.addColorStop(1, '#2c7531');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(190,230,150,0.35)'; g.lineWidth = 1;
    for (let x = -h; x < w; x += 7) {
      g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + h * 0.6, 0); g.stroke();
      g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + h * 0.6, h); g.stroke();
    }
    g.fillStyle = '#c9e2a0'; g.fillRect(0, h / 2 - 4, w, 8);
    g.restore();
  });
}
// Chirala-style cotton: checks in the body and a broad border with motifs.
function sareeTex() {
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#c2324a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,214,120,0.22)';
    for (let x = 0; x < w; x += 32) g.fillRect(x + 40, 0, 4, h);
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 4);
    for (const x0 of [0, w - 44]) {
      g.fillStyle = '#123f4a'; g.fillRect(x0, 0, 44, h);
      g.fillStyle = '#e6b84a'; g.fillRect(x0 + (x0 ? 0 : 38), 0, 6, h);
      for (let y = 6; y < h; y += 24) {
        g.beginPath(); g.moveTo(x0 + 22, y); g.lineTo(x0 + 31, y + 9); g.lineTo(x0 + 22, y + 18); g.lineTo(x0 + 13, y + 9); g.closePath();
        g.fillStyle = '#e6b84a'; g.fill();
      }
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
function linesTex(color, cols = 64, rows = 0) {
  const t = tex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 1.4;
    for (let i = 0; i <= cols; i++) { const x = i * w / cols; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let i = 0; i <= rows; i++) { const y = i * h / rows; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  return t;
}
function noteTex() {
  return tex(512, 320, (g, w, h) => {
    g.fillStyle = '#f4e6c6'; g.fillRect(0, 0, w, h);
    const R = rng(5);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(150,110,60,${R() * 0.08})`; g.fillRect(R() * w, R() * h, 3 + R() * 9, 2 + R() * 6); }
    g.strokeStyle = 'rgba(150,110,60,0.35)'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#0b3d4a'; g.textAlign = 'center';
    g.font = `italic 400 64px ${DISPLAY}`;
    g.fillText('See you', w / 2, 112);
    g.fillText('on the shore', w / 2, 178);
    g.fillStyle = '#e8613c';
    g.font = `800 24px ${SANS}`;
    spaced(g, 'TEERAVANA', w / 2, 240, 7);
    g.fillStyle = '#5b6b6e';
    g.font = `600 18px ${SANS}`;
    g.fillText('Booking request noted (demo)', w / 2, 274);
  });
}
function signTex() {
  return tex(512, 128, (g, w, h) => {
    g.fillStyle = '#0b3d4a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6e6'; g.textAlign = 'center';
    g.font = `italic 400 70px ${DISPLAY}`;
    g.fillText('Teeravana', w / 2, 84);
  });
}

function materials() {
  const wood = grainTex('#9a6a3e', ['#7d532d', '#b07c4b', '#86592f'], 500, 4);
  return {
    sand: std('#ecd5a4', 0.95, 0, { map: grainTex('#ecd5a4', ['#e0c58e', '#f6e4bd', '#d9bd86'], 900, 2) }),
    sandSide: std('#c9a771', 0.95),
    lawn: std('#83b25d', 0.92, 0, { map: grainTex('#86b45f', ['#7dab57', '#8fbc68', '#80ae5a'], 700, 6, true) }),
    sea: new MeshPhysicalMaterial({ color: '#1fa4b3', roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1 }),
    seaSide: std('#11707d', 0.4),
    foam: new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
    pool: new MeshPhysicalMaterial({ color: '#49d3dc', roughness: 0.04, clearcoat: 1, emissive: new Color('#0e7c86'), emissiveIntensity: 0.25 }),
    tile: std('#f3efe6', 0.45),
    lime: std('#f7f1e3', 0.85),
    limeDk: std('#e6dcc6', 0.85),
    thatch: std('#b8894c', 0.95, 0, { map: thatchTex(), side: DoubleSide }),
    teak: std('#9a6a3e', 0.7, 0, { map: wood }),
    teakDk: std('#5e3a22', 0.75),
    teakLt: std('#c99a66', 0.7),
    trunk: std('#8f6c48', 0.9, 0, { map: ringsTex() }),
    frond: std('#3e8f45', 0.7, 0, { side: DoubleSide }),
    frondLt: std('#5aa851', 0.7, 0, { side: DoubleSide }),
    coconut: std('#6b4a24', 0.7),
    coral: std('#ff7b54', 0.55),
    coralDk: std('#d4502e', 0.6),
    cream: std('#fff4e2', 0.65),
    navy: std('#0b3d4a', 0.55),
    seafoam: std('#7fd1c1', 0.6),
    yellow: std('#f5c04a', 0.55),
    linen: std('#fbf8f1', 0.8),
    cushion: std('#ff9b74', 0.8),
    cushionTeal: std('#2f9aa0', 0.8),
    steel: metal('#d4d8dc', 0.22),
    brass: metal('#c9a04a', 0.25),
    glass: new MeshPhysicalMaterial({ color: '#cfeef2', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }),
    bottle: new MeshPhysicalMaterial({ color: '#7cc7a8', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false, side: DoubleSide }),
    winDk: std('#24434b', 0.3, 0.1),
    stone: std('#9a948a', 0.9),
    stoneDk: std('#77716a', 0.9),
    log: std('#6b4528', 0.92),
    char: std('#2a211b', 0.95),
    fire: new MeshBasicMaterial({ color: new Color('#ff7a1f').multiplyScalar(2), toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false }),
    fireCore: new MeshBasicMaterial({ color: new Color('#ffd36b').multiplyScalar(2.2), toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false }),
    spark: glow('#ffb347', 2.2),
    rope: std('#d9c39a', 0.9),
    black: std('#1d1f21', 0.6),
    white: std('#ffffff', 0.5),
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

function umbrella(M, mat, r = 0.32) {
  const g = new Group();
  g.add(cyl(0.012, 0.012, 0.6, M.teakLt, 0, 0.3, 0, 8));
  const top = new Mesh(new ConeGeometry(r, 0.14, 16, 1, true), mat);
  top.position.y = 0.6;
  g.add(top);
  g.add(ball(0.02, M.teakDk, 0, 0.68, 0, 8));
  g.userData.top = top;
  return g;
}
function lounger(M, cush = M.cushion) {
  const g = new Group();
  g.add(block(0.18, 0.04, 0.46, M.teak, 0, 0.06, 0.04));
  const back = block(0.18, 0.04, 0.2, M.teak, 0, 0, 0);
  back.position.set(0, 0.12, -0.2); back.rotation.x = 0.7; g.add(back);
  g.add(soft(0.16, 0.025, 0.42, cush, 0, 0.1, 0.05, 0.4));
  for (const x of [-0.07, 0.07]) for (const z of [-0.14, 0.24]) g.add(block(0.02, 0.06, 0.02, M.teakDk, x, 0, z));
  return g;
}
// A lime-washed cottage with a four-sided thatch roof; front faces +z.
function hut(M, w = 0.62, d = 0.56, wallH = 0.36) {
  const g = new Group();
  g.add(block(w + 0.12, 0.06, d + 0.2, M.stone, 0, 0, 0.04));
  g.add(block(w, wallH, d, M.lime, 0, 0.06, 0));
  g.add(block(0.14, 0.24, 0.01, M.teakDk, 0, 0.06, d / 2 + 0.004));
  const winMat = M.winDk;
  const wl = block(0.12, 0.1, 0.01, winMat, -w * 0.3, 0.2, d / 2 + 0.004); g.add(wl);
  const wr = block(0.12, 0.1, 0.01, winMat, w * 0.3, 0.2, d / 2 + 0.004); g.add(wr);
  const rg = new ConeGeometry(Math.max(w, d) * 0.95, 0.36, 4, 1);
  rg.rotateY(Math.PI / 4);
  const roof = new Mesh(rg, M.thatch);
  roof.scale.set(1, 1, d / w);
  roof.position.y = 0.06 + wallH + 0.17;
  g.add(roof);
  g.userData.wins = [wl, wr];
  return g;
}
function chair(M, mat = M.teak) {
  const g = new Group();
  g.add(block(0.14, 0.02, 0.14, mat, 0, 0.12, 0));
  g.add(block(0.14, 0.14, 0.02, mat, 0, 0.13, -0.06));
  for (const x of [-0.06, 0.06]) for (const z of [-0.06, 0.06]) g.add(block(0.016, 0.12, 0.016, M.teakDk, x, 0, z));
  return g;
}
function roundTable(M, r = 0.14, h = 0.2, top = M.teakLt) {
  const g = new Group();
  g.add(cyl(r, r, 0.02, top, 0, h, 0, 24));
  g.add(cyl(0.015, 0.015, h, M.teakDk, 0, h / 2, 0, 8));
  g.add(cyl(0.06, 0.07, 0.015, M.teakDk, 0, 0.008, 0, 16));
  return g;
}

// Hides and shows a set of objects as the chosen key changes. Each item has a
// place per key, or none; it shrinks away, moves, then grows back in.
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

/* ---------- hero: the resort on the beach ---------- */

// Zone centres (x, z) and the light for each: beach and pool by day, dining
// at sunset, bonfire at night.
const ZONES = {
  beach: { p: [-1.1, -1.35], hemi: 0.8, key: 1.6, kc: 0xfffaf2, env: 0.95, lamps: 0, fire: 0 },
  pool: { p: [0, 0.95], hemi: 0.8, key: 1.6, kc: 0xfffaf2, env: 0.95, lamps: 0, fire: 0 },
  dine: { p: [2.25, 0.95], hemi: 0.55, key: 1.05, kc: 0xffbf8a, env: 0.6, lamps: 1, fire: 0 },
  bonfire: { p: [-2.25, 1.0], hemi: 0.32, key: 0.5, kc: 0x8fa6ff, env: 0.32, lamps: 1, fire: 1 },
};

function heroView(M, el) {
  const g = new Group();
  const X = 3.6, ZF = 2.1, ZB = -1.75, ZS = -4.3; // half width, front, beach edge, far sea edge

  // the land: a slab of sand with a lawn on top
  g.add(block(X * 2, 0.16, ZF - ZB, M.sandSide, 0, -0.04, (ZF + ZB) / 2));
  const top = box(X * 2, 0.01, ZF - ZB, M.sand, 0, 0.125, (ZF + ZB) / 2); g.add(top);
  g.add(box(X * 2 - 0.2, 0.012, 2.35, M.lawn, 0, 0.132, 0.85));
  // the beach slopes down into the sea
  const slope = box(X * 2, 0.01, 0.75, M.sand, 0, 0.07, ZB - 0.35); slope.rotation.x = 0.17; g.add(slope);

  // the sea, with a wave-moving surface over a solid block
  g.add(block(X * 2, 0.1, ZB - ZS, M.seaSide, 0, -0.1, (ZB + ZS) / 2 - 0.15));
  const seaGeo = new PlaneGeometry(X * 2, ZB - ZS + 0.3, 48, 16);
  seaGeo.rotateX(-Math.PI / 2);
  const sea = new Mesh(seaGeo, M.sea);
  sea.position.set(0, 0.045, (ZB + ZS) / 2 - 0.15);
  g.add(sea);
  const seaBase = Float32Array.from(seaGeo.attributes.position.array);
  // two lines of foam that run up the sand and back
  const foams = [0, 1].map((i) => {
    const f = new Mesh(new PlaneGeometry(X * 2, 0.08, 40, 1), M.foam.clone());
    f.rotation.x = -Math.PI / 2;
    f.position.set(0, 0.06, ZB - 0.45 - i * 0.35);
    g.add(f);
    return f;
  });

  // a sandy path from the lawn to the beach, with stepping stones
  g.add(box(0.36, 0.012, 1.0, M.sand, 0, 0.14, -0.75));
  for (let i = 0; i < 5; i++) g.add(cyl(0.07, 0.07, 0.02, M.stone, (i % 2 ? 0.05 : -0.05), 0.145, 0.25 - i * 0.22, 14));

  // cottages in a row behind the lawn
  const huts = [];
  for (const [x, z, r] of [[-2.75, -0.4, 0.12], [-1.55, -0.5, 0.05], [1.55, -0.5, -0.05], [2.75, -0.4, -0.12]]) {
    const h = hut(M); h.position.set(x, 0.12, z); h.rotation.y = r; g.add(h); huts.push(h);
  }
  // reception sign by the path
  const sign = new Group();
  sign.add(block(0.03, 0.22, 0.03, M.teakDk, -0.2, 0, 0)); sign.add(block(0.03, 0.22, 0.03, M.teakDk, 0.2, 0, 0));
  const board = new Mesh(new PlaneGeometry(0.46, 0.115), new MeshBasicMaterial({ map: signTex() }));
  board.position.set(0, 0.25, 0.02); sign.add(board);
  sign.add(box(0.48, 0.13, 0.02, M.teakDk, 0, 0.25, 0));
  sign.position.set(0.45, 0.13, 1.85); sign.rotation.y = -0.25; g.add(sign);

  // palms
  const palms = [];
  [[-0.55, -0.85, 1.05, 0.2, 2.5, 3], [0.62, -0.95, 1.2, 0.25, 0.6, 5], [-3.25, 0.5, 1.0, 0.15, 3.4, 7], [3.3, 0.55, 1.1, 0.2, -0.3, 9],
    [-2.15, -0.95, 0.9, 0.22, 1.8, 11], [2.15, -1.0, 1.0, 0.2, 1.2, 13], [-0.95, 1.85, 0.8, 0.15, 2.0, 15], [3.25, 1.75, 0.85, 0.1, -1.0, 17]]
    .forEach(([x, z, h, l, d, s]) => { const p = palm(M, h, l, d, s); p.position.set(x, 0.12, z); g.add(p); palms.push(p); });

  // beach zone: umbrellas, loungers, a catamaran and a beach ball
  const beach = new Group(); beach.position.set(0, 0.12, 0); g.add(beach);
  const umbs = [];
  const stripeA = std('#ffffff', 0.7, 0, { map: stripesTex(['#ff7b54', '#fff4e2']), side: DoubleSide });
  const stripeB = std('#ffffff', 0.7, 0, { map: stripesTex(['#1fa4b3', '#fff4e2']), side: DoubleSide });
  [[-2.4, -1.35, stripeA], [-1.2, -1.42, stripeB], [0.05, -1.4, stripeA]].forEach(([x, z, m]) => {
    const u = umbrella(M, m); u.position.set(x, 0, z); beach.add(u); umbs.push(u);
    const l1 = lounger(M); l1.position.set(x - 0.16, 0, z + 0.12); l1.rotation.y = Math.PI; beach.add(l1);
    const l2 = lounger(M, M.cushionTeal); l2.position.set(x + 0.16, 0, z + 0.12); l2.rotation.y = Math.PI; beach.add(l2);
  });
  const cat = new Group();
  for (const z of [-0.12, 0.12]) { const hull = new Mesh(pillowGeo(0.9, 0.08, 0.1, 0.8), M.white); hull.position.set(0, 0.05, z); cat.add(hull); }
  cat.add(box(0.5, 0.02, 0.3, M.rope, 0, 0.1, 0));
  cat.add(cyl(0.01, 0.01, 0.8, M.steel, 0.05, 0.5, 0, 6));
  const sailShape = new Shape(); sailShape.moveTo(0, 0); sailShape.lineTo(0, 0.72); sailShape.lineTo(0.4, 0.02); sailShape.closePath();
  const sail = new Mesh(new ShapeGeometry(sailShape), std('#ff7b54', 0.7, 0, { side: DoubleSide }));
  sail.position.set(0.06, 0.13, 0); cat.add(sail);
  cat.position.set(1.75, 0, -1.55); cat.rotation.y = 0.35; beach.add(cat);
  const beachBall = ball(0.06, std('#ffffff', 0.4, 0, { map: stripesTex(['#ff7b54', '#ffffff', '#1fa4b3', '#f5c04a'], 8) }), 0.8, 0.06, -1.1, 16);
  beach.add(beachBall);

  // pool zone
  const pool = new Group(); pool.position.set(0, 0.12, 0.95); g.add(pool);
  pool.add(block(1.75, 0.03, 0.95, M.tile, 0, 0.01, 0));
  pool.add(block(1.5, 0.01, 0.7, std('#2aa6b8', 0.3), 0, 0.012, 0));
  const water = box(1.5, 0.01, 0.7, M.pool, 0, 0.038, 0); pool.add(water);
  const ring = new Mesh(new TorusGeometry(0.07, 0.025, 10, 24), std('#ff7b54', 0.5)); ring.rotation.x = -Math.PI / 2; ring.position.set(0.3, 0.05, 0.05); pool.add(ring);
  for (const x of [-0.55, -0.25, 0.25, 0.55]) { const l = lounger(M, x < 0 ? M.cushion : M.cushionTeal); l.position.set(x, 0.04, 0.62); l.rotation.y = Math.PI; pool.add(l); }

  // dining deck with string lights
  const dine = new Group(); dine.position.set(2.25, 0.12, 0.95); g.add(dine);
  dine.add(block(1.25, 0.06, 1.0, M.teak, 0, 0.01, 0));
  for (const [x, z] of [[-0.3, -0.18], [0.3, -0.18], [0, 0.22]]) {
    const t = roundTable(M, 0.12, 0.2, M.cream); t.position.set(x, 0.07, z); dine.add(t);
    for (const a of [0, Math.PI]) { const c = chair(M); c.position.set(x + Math.sin(a) * 0.01 + (a ? -0.17 : 0.17), 0.07, z); c.rotation.y = a ? Math.PI / 2 : -Math.PI / 2; c.scale.setScalar(0.8); dine.add(c); }
  }
  const lampOff = new Color('#e9dcc0'), lampOn = new Color('#ffcf7a').multiplyScalar(1.8);
  const lampMat = new MeshBasicMaterial({ color: lampOff.clone(), toneMapped: false });
  const posts = [[-0.58, -0.46], [0.58, -0.46], [0.58, 0.46], [-0.58, 0.46]];
  posts.forEach(([x, z]) => dine.add(block(0.025, 0.52, 0.025, M.teakDk, x, 0.06, z)));
  for (let i = 0; i < 4; i++) {
    const [ax, az] = posts[i], [bx, bz] = posts[(i + 1) % 4];
    for (let k = 1; k < 7; k++) {
      const f = k / 7, sag = Math.sin(f * Math.PI) * 0.08;
      dine.add(ball(0.016, lampMat, lerp(ax, bx, f), 0.56 - sag, lerp(az, bz, f), 8));
    }
    dine.add(beam(V(ax, 0.58, az), V(bx, 0.58, bz), 0.004, M.black, 4));
  }

  // bonfire with log benches
  const fire = new Group(); fire.position.set(-2.25, 0.12, 1.0); g.add(fire);
  fire.add(cyl(0.42, 0.44, 0.02, M.sand, 0, 0.01, 0, 32));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; fire.add(ball(0.045, i % 2 ? M.stone : M.stoneDk, Math.cos(a) * 0.16, 0.035, Math.sin(a) * 0.16, 8)); }
  for (let i = 0; i < 4; i++) { const l = cyl(0.02, 0.025, 0.22, M.log, 0, 0.06, 0, 8); l.rotation.z = 1.0; l.rotation.y = i * Math.PI / 2; fire.add(l); }
  for (let i = 0; i < 3; i++) {
    const a = -0.6 + i * 1.2 - Math.PI / 2 + Math.PI;
    const b = cyl(0.045, 0.045, 0.34, M.log, Math.cos(a) * 0.34, 0.05, Math.sin(a) * 0.34, 10);
    b.rotation.z = Math.PI / 2; b.rotation.y = -a + Math.PI / 2; fire.add(b);
  }
  const flames = new Group(); fire.add(flames); flames.position.y = 0.05;
  const fl = [[0.05, 0.22, M.fire, 0, 0], [0.035, 0.16, M.fireCore, 0.02, 0.01], [0.03, 0.15, M.fire, -0.03, 0.02], [0.03, 0.13, M.fire, 0.01, -0.035]]
    .map(([r, h, m, x, z]) => { const c = new Mesh(new ConeGeometry(r, h, 10), m); c.position.set(x, h / 2, z); flames.add(c); return c; });
  const sparks = [];
  for (let i = 0; i < 10; i++) { const s = ball(0.008, M.spark, 0, 0, 0, 6); s.userData.o = Math.random() * 3; fire.add(s); sparks.push(s); }

  // the pin that marks the chosen zone
  const pin = new Group();
  const pinMat = std('#ff7b54', 0.4);
  const cone = new Mesh(new ConeGeometry(0.07, 0.18, 16), pinMat); cone.rotation.x = Math.PI; cone.position.y = 0.09; pin.add(cone);
  pin.add(ball(0.08, pinMat, 0, 0.22, 0, 20));
  pin.add(ball(0.035, M.white, 0, 0.22, 0.055, 10));
  const halo = new Mesh(new RingGeometry(0.16, 0.2, 40), new MeshBasicMaterial({ color: '#ff7b54', transparent: true, opacity: 0.7, side: DoubleSide, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = -0.62;
  pin.add(halo);
  pin.position.set(-1.1, 0.8, -1.35);
  g.add(pin);
  const groups = { beach, pool, dine, bonfire: fire };

  const winOff = new Color('#24434b'), winOn = new Color('#ffcf7a').multiplyScalar(1.5);
  const winMat = new MeshBasicMaterial({ color: winOff.clone(), toneMapped: false });
  huts.forEach((h) => h.userData.wins.forEach((w) => { w.material = winMat; }));

  const kc = new Color(), tmpC = new Color();
  let lamps = 0, fireK = 0, first = true;
  return {
    group: g, spin: 0, still: true, shadow: false, rot: 0.16, clamp: 0.55, elev: 0.5, look: 0.45, back: 0.0, margin: 1.1, fov: 30,
    size: { w: 7.4, h: 1.4 }, center: { x: 0.2, z: -0.75 },
    update(t, dt, v, reduce) {
      const zk = el.dataset.zone || 'beach';
      const z = ZONES[zk] || ZONES.beach;
      const k = first || reduce ? 1 : dt * 2.5; first = false;
      v.hemi.intensity = lerp(v.hemi.intensity, z.hemi, Math.min(1, k));
      v.key.intensity = lerp(v.key.intensity, z.key, Math.min(1, k));
      v.key.color.lerp(kc.set(z.kc), Math.min(1, k));
      v.scene.environmentIntensity = lerp(v.scene.environmentIntensity, z.env, Math.min(1, k));
      lamps = lerp(lamps, z.lamps, Math.min(1, k));
      fireK = lerp(fireK, z.fire, Math.min(1, k));
      lampMat.color.copy(lampOff).lerp(lampOn, lamps);
      winMat.color.copy(winOff).lerp(winOn, fireK);

      // waves
      const pa = seaGeo.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = seaBase[i * 3], zz = seaBase[i * 3 + 2];
        pa.setY(i, Math.sin(x * 2.2 + t * 1.3) * 0.012 + Math.sin(zz * 3.4 - t * 1.8) * 0.016);
      }
      pa.needsUpdate = true;
      seaGeo.computeVertexNormals();
      foams.forEach((f, i) => {
        const ph = t * 0.6 + i * 1.6;
        f.position.z = ZB - 0.35 - i * 0.4 + Math.sin(ph) * 0.18;
        f.material.opacity = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(ph + 1.2));
      });

      // zone moments
      const on = (n) => (zk === n ? 1 : 0);
      umbs.forEach((u, i) => { u.userData.top.rotation.y += dt * (0.3 + on('beach') * 1.6) * (i % 2 ? -1 : 1); });
      const bt = (t * 1.4) % 2;
      beachBall.position.y = 0.06 + on('beach') * Math.abs(Math.sin(bt * Math.PI)) * 0.35;
      beachBall.position.x = 0.8 + (on('beach') ? Math.sin(t * 0.7) * 0.25 : 0);
      beachBall.rotation.z -= dt * (1 + on('beach') * 4);
      ring.position.x = 0.3 + Math.sin(t * 0.5) * (0.1 + on('pool') * 0.25);
      ring.position.z = 0.05 + Math.cos(t * 0.37) * (0.05 + on('pool') * 0.12);
      ring.rotation.z += dt * 0.4;
      M.pool.emissiveIntensity = 0.25 + on('pool') * (0.25 + Math.sin(t * 3) * 0.08) + fireK * 0.5;
      cat.position.y = Math.sin(t * 1.2) * 0.005;
      palms.forEach((p, i) => { p.userData.crown.rotation.y = Math.sin(t * 0.8 + i) * 0.05; p.userData.crown.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.03; });

      const fs = Math.max(0.0001, fireK);
      flames.scale.set(fs, fs * (1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06), fs);
      fl.forEach((c, i) => { c.rotation.y = t * (1 + i * 0.4); c.scale.x = 1 + Math.sin(t * 9 + i) * 0.12; });
      sparks.forEach((s) => {
        const life = ((t * 0.7 + s.userData.o) % 1.5) / 1.5;
        s.visible = fireK > 0.4;
        s.position.set(Math.sin(s.userData.o * 7 + t) * 0.06 * life, 0.1 + life * 0.6, Math.cos(s.userData.o * 5 + t) * 0.06 * life);
        s.scale.setScalar(Math.max(0.0001, (1 - life) * fireK));
      });

      // pin and a small lift on the chosen zone
      const px = z.p[0], pz = z.p[1];
      const pk = reduce ? 1 : Math.min(1, dt * 3);
      pin.position.x = lerp(pin.position.x, px, pk);
      pin.position.z = lerp(pin.position.z, pz, pk);
      pin.position.y = 0.78 + (reduce ? 0 : Math.sin(t * 2.4) * 0.05);
      halo.position.y = 0.13 - pin.position.y;
      halo.scale.setScalar(1 + (reduce ? 0 : (Math.sin(t * 2.4) * 0.1)));
      for (const [n, grp] of Object.entries(groups)) {
        const target = n === zk ? 1.0 : 0;
        grp.userData.k = lerp(grp.userData.k || 0, target, pk);
        grp.position.y = 0.12 + grp.userData.k * 0.04;
      }
      return !reduce;
    },
  };
}

/* ---------- stays: the cottage with a lifting roof ---------- */

const STAY_W = { sea: 2.0, family: 2.6, suite: 2.1 };

function bed(M, w, d, posts = false, sheet = M.linen) {
  const g = new Group();
  g.add(block(w, 0.12, d, M.teakDk, 0, 0, 0));
  g.add(soft(w - 0.04, 0.1, d - 0.06, sheet, 0, 0.11, 0.02, 0.35));
  g.add(block(w, 0.36, 0.05, M.teak, 0, 0, -d / 2));
  for (const x of [-w * 0.24, w * 0.24]) g.add(soft(w * 0.38, 0.06, 0.16, M.white, x, 0.2, -d / 2 + 0.14, 0.7));
  g.add(soft(w - 0.02, 0.025, d * 0.32, M.cushion, 0, 0.2, d * 0.3, 0.3));
  if (posts) for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) g.add(block(0.035, 0.75, 0.035, M.teak, x, 0, z));
  if (posts) { g.add(box(w + 0.04, 0.03, 0.03, M.teak, 0, 0.75, -d / 2)); g.add(box(w + 0.04, 0.03, 0.03, M.teak, 0, 0.75, d / 2)); g.add(box(0.03, 0.03, d, M.teak, -w / 2, 0.75, 0)); g.add(box(0.03, 0.03, d, M.teak, w / 2, 0.75, 0)); }
  return g;
}
function bunk(M) {
  const g = new Group();
  for (const y of [0, 0.42]) {
    g.add(block(0.5, 0.06, 0.95, M.teakLt, 0, 0.1 + y, 0));
    g.add(soft(0.46, 0.07, 0.9, M.cushionTeal, 0, 0.16 + y, 0, 0.3));
    g.add(soft(0.3, 0.05, 0.14, M.white, 0, 0.23 + y, -0.34, 0.7));
  }
  for (const x of [-0.24, 0.24]) for (const z of [-0.46, 0.46]) g.add(block(0.04, 0.8, 0.04, M.teak, x, 0, z));
  for (let i = 0; i < 4; i++) g.add(box(0.02, 0.02, 0.2, M.teak, 0.26, 0.15 + i * 0.12, 0.36).rotateY(Math.PI / 2));
  g.add(box(0.5, 0.04, 0.03, M.teak, 0, 0.66, 0.46));
  return g;
}
function sofa(M, w = 0.7) {
  const g = new Group();
  g.add(block(w, 0.14, 0.32, M.teak, 0, 0, 0));
  g.add(soft(w - 0.04, 0.08, 0.28, M.cushionTeal, 0, 0.13, 0.02, 0.4));
  g.add(soft(w - 0.04, 0.2, 0.08, M.cushionTeal, 0, 0.14, -0.13, 0.4));
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) g.add(block(0.06, 0.24, 0.32, M.teak, x, 0, 0));
  g.add(soft(0.14, 0.12, 0.05, M.cushion, -w * 0.25, 0.2, -0.07, 0.7));
  return g;
}
function tub(M) {
  const g = new Group();
  const shell = new Mesh(lathe([[0, 0], [0.18, 0], [0.24, 0.05], [0.26, 0.2], [0.24, 0.21], [0.22, 0.06], [0, 0.06]], 32), M.white);
  shell.scale.set(1.5, 1, 0.9);
  g.add(shell);
  const wat = new Mesh(new CircleGeometry(0.22, 32), M.pool); wat.rotation.x = -Math.PI / 2; wat.position.y = 0.17; wat.scale.set(1.5, 0.9, 1); g.add(wat);
  g.add(beam(V(0.33, 0.2, 0), V(0.4, 0.34, 0), 0.012, M.brass));
  for (let i = 0; i < 5; i++) g.add(ball(0.018, glow('#ffd38a', 1.2), -0.25 + i * 0.12, 0.215, 0.24, 8));
  return g;
}
function plunge(M) {
  const g = new Group();
  g.add(block(0.9, 0.06, 0.9, M.tile, 0, 0, 0));
  g.add(box(0.72, 0.01, 0.72, M.pool, 0, 0.065, 0));
  const lu = lounger(M, M.cushion); lu.position.set(0, 0.06, 0.62); lu.rotation.y = Math.PI; g.add(lu);
  const p = palm(M, 0.7, 0.2, -0.5, 21); p.position.set(0.38, 0.06, -0.36); p.scale.setScalar(0.9); g.add(p);
  return g;
}
function swing(M) {
  const g = new Group();
  g.add(block(0.04, 0.75, 0.04, M.teakDk, -0.42, 0, 0)); g.add(block(0.04, 0.75, 0.04, M.teakDk, 0.42, 0, 0));
  g.add(box(0.9, 0.04, 0.04, M.teakDk, 0, 0.75, 0));
  const seat = new Group(); seat.position.y = 0.75;
  seat.add(block(0.6, 0.04, 0.22, M.teak, 0, -0.5, 0));
  seat.add(soft(0.56, 0.04, 0.2, M.cushion, 0, -0.46, 0, 0.4));
  for (const x of [-0.27, 0.27]) seat.add(beam(V(x, 0, 0), V(x, -0.48, 0), 0.006, M.rope, 4));
  g.add(seat);
  g.userData.seat = seat;
  return g;
}

function cottageView(M, el) {
  const g = new Group();
  const D = 1.8, H = 1.0, T = 0.06;
  // the ground: a sand pad with a lawn edge
  g.add(block(4.2, 0.06, 3.4, M.sandSide, 0, -0.06, 0.3));
  g.add(box(4.2, 0.008, 3.4, M.lawn, 0, 0.004, 0.3));
  // plinth and veranda (scaled with the cottage width)
  const sx = new Group(); g.add(sx);
  sx.add(block(2.0 + 0.24, 0.16, D + 0.2, M.stone, 0, 0, 0));
  sx.add(block(2.0, 0.01, D - T, M.teakLt, 0, 0.16, 0));
  sx.add(block(2.0 + 0.24, 0.12, 0.7, M.teak, 0, 0.04, D / 2 + 0.45));
  const walls = new Group(); walls.position.y = 0.17; sx.add(walls);
  walls.add(block(2.0, H, T, M.lime, 0, 0, -D / 2 + T / 2));
  const win = box(0.7, 0.36, 0.012, M.winDk, 0, 0.55, -D / 2 + T + 0.002); walls.add(win);
  walls.add(box(0.76, 0.04, 0.03, M.teak, 0, 0.75, -D / 2 + T + 0.01));
  walls.add(box(0.76, 0.04, 0.03, M.teak, 0, 0.35, -D / 2 + T + 0.01));
  for (const x of [-1 + T / 2, 1 - T / 2]) walls.add(block(T, H, D, M.lime, x, 0, 0));
  walls.add(block(2.0, 0.08, T, M.lime, 0, H - 0.08, D / 2 - T / 2));
  const front = box(1.88, H - 0.1, 0.02, M.glass, 0, (H - 0.1) / 2, D / 2 - T / 2); walls.add(front);
  for (const x of [-0.97, -0.33, 0.33, 0.97]) walls.add(block(0.03, H - 0.08, 0.04, M.teakDk, x, 0, D / 2 - T / 2));
  walls.add(block(2.0, 0.03, 0.04, M.teakDk, 0, 0, D / 2 - T / 2));
  // rug
  const rug = new Mesh(new PlaneGeometry(1, 0.7), std('#ffffff', 0.9, 0, { map: stripesTex(['#2f9aa0', '#fff4e2', '#ff7b54', '#fff4e2'], 16) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.172, 0.35); sx.add(rug);

  // roof
  const roof = new Group(); g.add(roof);
  const rgeo = new ConeGeometry(1.0, 0.85, 4, 1, true);
  rgeo.rotateY(Math.PI / 4);
  const rcone = new Mesh(rgeo, M.thatch);
  rcone.scale.set(1.62, 1, (D + 0.5) / 1.42 * 1.0);
  rcone.position.y = 0.42;
  roof.add(rcone);
  roof.add(cyl(0.03, 0.05, 0.16, M.teakDk, 0, 0.9, 0, 8));
  roof.add(ball(0.05, M.brass, 0, 1.0, 0, 12));
  const ROOF_Y = 0.17 + H;

  // furniture per stay: [x, z, rotY] or none
  const items = [
    { obj: bed(M, 0.9, 1.1), place: { sea: [-0.35, -0.25], family: [-0.7, -0.25] } },
    { obj: bed(M, 1.05, 1.15, true), place: { suite: [-0.3, -0.25] } },
    { obj: bunk(M), place: { family: [0.95, -0.35] } },
    { obj: sofa(M), place: { family: [0.15, 0.5], suite: [0.55, 0.45] } },
    { obj: chair(M), place: { sea: [0.55, 0.25, -0.6] }, k: 1.6 },
    { obj: chair(M), place: { sea: [0.75, -0.25, -1.2] }, k: 1.6 },
    { obj: roundTable(M, 0.12, 0.3), place: { sea: [0.75, 0.2] } },
    { obj: tub(M), place: { suite: [0.55, -0.45] } },
    { obj: chair(M, M.teakLt), place: { sea: [-0.4, 1.12], suite: [-0.5, 1.12] }, k: 1.6, y: 0.16 },
    { obj: chair(M, M.teakLt), place: { sea: [0.4, 1.12] }, k: 1.6, y: 0.16 },
    { obj: swing(M), place: { family: [0.0, 1.12] }, y: 0.16 },
    { obj: plunge(M), place: { suite: [1.75, 0.2] } },
  ];
  items.forEach((it) => { it.y = (it.y ?? 0.17); sx.parent.add(it.obj); });
  const pop = popper(items);
  let wNow = STAY_W[el.dataset.stay] || 2.0, roofP = 0, first = true, lastStay = '';
  const swings = items.filter((i) => i.obj.userData.seat);

  return {
    group: g, spin: 0.18, shadow: true, rot: -0.5, clamp: 0.75, elev: 0.7, look: 0.7, back: 0.1, margin: 1.08,
    size: { w: 4.0, h: 3.1 }, center: { x: 0, z: 0.3 },
    update(t, dt, v, reduce) {
      const stay = el.dataset.stay || 'sea';
      if (stay !== lastStay) { pop.set(stay); lastStay = stay; }
      let busy = pop.update(dt, reduce || first);
      const w = STAY_W[stay] || 2.0;
      wNow = reduce || first ? w : lerpTo(wNow, w, dt, 4);
      if (Math.abs(wNow - w) > 0.002) busy = true;
      sx.scale.x = wNow / 2.0;
      // keep furniture inside: x scales with the room for the indoor items
      const up = el.dataset.roof !== '0';
      const target = up ? 1 : 0;
      if (reduce) roofP = target;
      else { roofP = lerpTo(roofP, target, dt, first ? 0 : 2.2); if (Math.abs(roofP - target) > 0.002) busy = true; }
      const e = ease(roofP);
      roof.position.y = ROOF_Y + e * 1.1 + (reduce ? 0 : Math.sin(t * 1.6) * 0.03 * e);
      roof.position.z = -e * 0.3;
      roof.rotation.y = e * 0.3 + (reduce ? 0 : Math.sin(t * 0.7) * 0.05 * e);
      roof.rotation.x = -e * 0.12;
      roof.scale.setScalar(1 - e * 0.25); roof.scale.x *= wNow / 2.0;
      swings.forEach((s) => { s.obj.userData.seat.rotation.x = reduce ? 0 : Math.sin(t * 1.5) * 0.18; });
      first = false;
      return busy;
    },
  };
}

/* ---------- dining: a meal on a banana leaf ---------- */

function katori(M, fill, r = 0.11) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [r * 0.7, 0], [r * 0.95, r * 0.35], [r, r * 0.62], [r * 0.93, r * 0.62], [r * 0.86, r * 0.38], [r * 0.64, r * 0.08], [0, r * 0.08]], 32), M.steel));
  const f = new Mesh(new CircleGeometry(r * 0.9, 28), fill); f.rotation.x = -Math.PI / 2; f.position.y = r * 0.5; g.add(f);
  return g;
}
function mound(mat, r, h) {
  const m = new Mesh(new SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  m.scale.y = h / r;
  return m;
}
function grains(mat, n, r, size, seed) {
  const R = rng(seed);
  const im = new InstancedMesh(new SphereGeometry(size, 6, 4), mat, n);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r;
    tmp.position.set(Math.cos(a) * d, size * 0.8 + R() * size * (1 - d / r) * 2, Math.sin(a) * d);
    tmp.rotation.set(R() * 3, R() * 3, R() * 3);
    tmp.scale.set(1.8, 0.8, 0.8);
    tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix);
  }
  return im;
}

function leafView(M, el) {
  const g = new Group();
  // round wooden table top
  g.add(cyl(1.35, 1.35, 0.08, M.teak, 0, 0.04, 0, 48));
  // the banana leaf, curling up a little at the edges
  const lg = new PlaneGeometry(2.3, 1.15, 30, 10);
  lg.rotateX(-Math.PI / 2);
  const p = lg.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.085 + Math.pow(Math.abs(z) / 0.575, 2) * 0.05 + Math.pow(x / 1.15, 4) * 0.03); }
  lg.computeVertexNormals();
  const leaf = new Mesh(lg, std('#ffffff', 0.55, 0, { map: leafTex(), transparent: true, alphaTest: 0.4, side: DoubleSide }));
  leaf.rotation.y = 0.12;
  g.add(leaf);

  const Y = 0.09;
  const fill = (c, r = 0.5) => std(c, r);
  const rice = new Group(); rice.add(mound(M.linen, 0.2, 0.12)); rice.add(grains(M.white, 120, 0.18, 0.012, 3));
  const dal = katori(M, fill('#e8b23a', 0.4));
  const sambar = katori(M, fill('#c9622a', 0.35));
  const rasam = katori(M, fill('#a8361f', 0.2));
  const curd = katori(M, fill('#fbf7ef', 0.6));
  const gongura = new Group(); gongura.add(mound(fill('#3d4a22', 0.6), 0.06, 0.03));
  const pickle = new Group(); pickle.add(mound(fill('#b3261e', 0.5), 0.055, 0.03)); pickle.add(grains(fill('#e0a01e'), 10, 0.04, 0.008, 9));
  const beans = new Group(); beans.add(grains(fill('#5a9e3a'), 60, 0.11, 0.014, 4));
  const papad = new Group();
  const pd = cyl(0.13, 0.13, 0.008, fill('#e9c98a', 0.7), 0, 0.02, 0, 28); pd.rotation.x = 0.25; papad.add(pd);
  const pdots = grains(fill('#8a5a2a'), 20, 0.11, 0.005, 12); pdots.position.y = 0.02; pdots.rotation.x = 0.25; papad.add(pdots);
  const laddu = new Group(); laddu.add(ball(0.055, fill('#f0a92c', 0.65), 0, 0.055, 0, 18)); laddu.add(ball(0.055, fill('#f0a92c', 0.65), 0.1, 0.055, 0.02, 18));
  // coastal catch
  const fishMat = fill('#b5532a', 0.55);
  const fish = () => { const f = new Group(); const b = new Mesh(pillowGeo(0.3, 0.05, 0.12, 0.9), fishMat); b.position.y = 0.03; f.add(b); const tail = new Mesh(new ConeGeometry(0.05, 0.08, 3), fishMat); tail.rotation.z = Math.PI / 2; tail.position.set(0.18, 0.03, 0); tail.scale.z = 0.4; f.add(tail); return f; };
  const fish1 = fish(), fish2 = fish();
  const prawns = katori(M, fill('#d9622e', 0.35), 0.13);
  for (let i = 0; i < 4; i++) { const s = new Mesh(new TorusGeometry(0.03, 0.012, 8, 14, Math.PI * 1.3), fill('#ff8a5c', 0.4)); s.rotation.x = -Math.PI / 2; s.rotation.z = i * 1.6; s.position.set(Math.cos(i * 1.6) * 0.05, 0.075, Math.sin(i * 1.6) * 0.05); prawns.add(s); }
  const lemon = new Group(); const lm = new Mesh(new SphereGeometry(0.05, 16, 8, 0, Math.PI), fill('#f2d64b', 0.45)); lm.rotation.x = -Math.PI / 2; lm.position.y = 0.01; lemon.add(lm);
  const onion = new Group(); for (let i = 0; i < 3; i++) { const o = new Mesh(new TorusGeometry(0.04 - i * 0.008, 0.006, 6, 20), fill('#c97aa0', 0.5)); o.rotation.x = -Math.PI / 2 + 0.2; o.position.set(i * 0.03, 0.01 + i * 0.005, 0); onion.add(o); }
  // morning tiffin
  const idliMat = fill('#fbf6ea', 0.85);
  const idli = new Group(); for (const x of [-0.07, 0.07]) { const i = new Mesh(pillowGeo(0.14, 0.05, 0.14, 0.95), idliMat); i.position.set(x, 0.03, 0); idli.add(i); }
  const vada = new Group(); for (const x of [-0.07, 0.07]) { const v = new Mesh(new TorusGeometry(0.045, 0.025, 10, 20), fill('#b86d2a', 0.6)); v.rotation.x = -Math.PI / 2; v.position.set(x, 0.025, 0); vada.add(v); }
  const dosa = new Group(); const ds = new Mesh(new CylinderGeometry(0.045, 0.045, 0.6, 20, 1, true), std('#d99a45', 0.6, 0, { side: DoubleSide })); ds.rotation.z = Math.PI / 2; ds.position.y = 0.045; dosa.add(ds);
  const coconut = katori(M, fill('#f4f1e4', 0.7), 0.09);
  const tomato = katori(M, fill('#c8352a', 0.5), 0.09);
  const coffee = new Group();
  coffee.add(new Mesh(lathe([[0, 0], [0.11, 0], [0.12, 0.04], [0.12, 0.05], [0.1, 0.05], [0.09, 0.02], [0, 0.02]], 32), M.steel));
  coffee.add(new Mesh(lathe([[0, 0.02], [0.045, 0.02], [0.055, 0.17], [0.05, 0.17], [0.04, 0.03], [0, 0.03]], 24), M.steel));
  const cf = new Mesh(new CircleGeometry(0.048, 20), fill('#7a4a2a', 0.3)); cf.rotation.x = -Math.PI / 2; cf.position.y = 0.16; coffee.add(cf);

  const items = [
    { obj: rice, place: { andhra: [-0.15, 0.1], seafood: [-0.25, 0.1] } },
    { obj: dal, place: { andhra: [0.45, -0.32] } },
    { obj: sambar, place: { andhra: [0.7, -0.15], tiffin: [0.35, -0.3] } },
    { obj: rasam, place: { andhra: [0.85, 0.1], seafood: [0.75, -0.25] } },
    { obj: curd, place: { andhra: [0.6, 0.3], seafood: [0.8, 0.2] } },
    { obj: gongura, place: { andhra: [-0.6, -0.3] } },
    { obj: pickle, place: { andhra: [-0.8, -0.15], seafood: [-0.75, -0.3] } },
    { obj: beans, place: { andhra: [0.2, -0.35] } },
    { obj: papad, place: { andhra: [-0.6, 0.28] } },
    { obj: laddu, place: { andhra: [-0.9, 0.18] } },
    { obj: fish1, place: { seafood: [0.25, -0.1, 0.3] } },
    { obj: fish2, place: { seafood: [0.35, 0.22, -0.2] } },
    { obj: prawns, place: { seafood: [-0.7, 0.2] } },
    { obj: lemon, place: { seafood: [0.0, -0.38] } },
    { obj: onion, place: { seafood: [-0.95, -0.05] } },
    { obj: idli, place: { tiffin: [-0.2, 0.05] } },
    { obj: vada, place: { tiffin: [-0.55, -0.25] } },
    { obj: dosa, place: { tiffin: [0.15, 0.32, 0.15] } },
    { obj: coconut, place: { tiffin: [0.6, -0.05] } },
    { obj: tomato, place: { tiffin: [0.8, 0.25] } },
    { obj: coffee, place: { tiffin: [-0.85, 0.25] } },
  ];
  items.forEach((it) => { it.y = Y; it.k = 1.45; leaf.add(it.obj); });
  // items sit in the leaf's frame, so undo the leaf's tilt for them
  const pop = popper(items);
  let last = '', first = true;
  return {
    group: g, spin: 0.12, shadow: true, rot: 0, clamp: 0.5, elev: 0.95, look: 0.2, back: 0.0, margin: 0.92, fov: 26,
    size: { w: 2.6, h: 0.5 },
    update(t, dt, v, reduce) {
      const k = el.dataset.meal || 'andhra';
      if (k !== last) { pop.set(k); last = k; }
      const b = pop.update(dt, reduce || first);
      first = false;
      return b;
    },
  };
}

/* ---------- experiences ---------- */

// A pit loom: warp threads run to the reed, the shuttle flies across, the
// beater swings, and the woven cloth rolls forward.
function loomView(M) {
  const g = new Group();
  g.add(block(2.0, 0.04, 1.8, M.stone, 0, 0, 0));
  const wood = M.teak;
  for (const x of [-0.75, 0.75]) for (const z of [-0.7, 0.55]) g.add(block(0.06, 1.15, 0.06, wood, x, 0.04, z));
  for (const z of [-0.7, 0.55]) g.add(box(1.56, 0.06, 0.06, wood, 0, 1.19, z));
  for (const x of [-0.75, 0.75]) g.add(box(0.06, 0.06, 1.31, wood, x, 1.19, -0.075));
  // warp beam at the back, cloth beam at the front
  const backBeam = cyl(0.06, 0.06, 1.4, M.teakDk, 0, 0.72, -0.62, 16); backBeam.rotation.z = Math.PI / 2; g.add(backBeam);
  const sareeT = sareeTex();
  const roll = new Mesh(new CylinderGeometry(0.075, 0.075, 1.32, 24), std('#ffffff', 0.85, 0, { map: sareeT.clone() }));
  roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.58, 0.48); g.add(roll);
  roll.material.map.repeat.set(1, 3);
  // warp: fine threads from the back beam to the fell
  const FELL = V(0, 0.68, 0.02);
  const warpTex = linesTex('rgba(250,240,220,0.95)', 90);
  const warpMat = new MeshBasicMaterial({ map: warpTex, transparent: true, side: DoubleSide, depthWrite: false });
  const warpLen = FELL.distanceTo(V(0, 0.78, -0.62));
  const warpTop = new Mesh(new PlaneGeometry(1.3, warpLen), warpMat);
  warpTop.position.set(0, (0.78 + 0.68) / 2 + 0.03, (-0.62 + 0.02) / 2);
  warpTop.rotation.x = -Math.PI / 2 - Math.atan2(0.1, 0.64) + 0.06;
  g.add(warpTop);
  const warpBot = warpTop.clone(); warpBot.position.y -= 0.06; warpBot.rotation.x = -Math.PI / 2 - Math.atan2(0.1, 0.64) - 0.06; g.add(warpBot);
  // the woven cloth from the fell to the roll
  const clothT = sareeT; clothT.repeat.set(1, 1);
  const cloth = new Mesh(new PlaneGeometry(1.3, 0.5), std('#ffffff', 0.85, 0, { map: clothT, side: DoubleSide }));
  cloth.position.set(0, 0.64, 0.27); cloth.rotation.x = -Math.PI / 2 - 0.16; g.add(cloth);
  // heddles go up and down; the beater (reed) swings to beat the weft
  const heddles = [0, 1].map((i) => { const h = new Group(); h.add(box(1.34, 0.025, 0.025, M.teakLt, 0, 0.2, 0)); h.add(box(1.34, 0.025, 0.025, M.teakLt, 0, -0.2, 0)); h.add(new Mesh(new PlaneGeometry(1.3, 0.4), new MeshBasicMaterial({ map: linesTex('rgba(60,40,20,0.8)', 45), transparent: true, side: DoubleSide, depthWrite: false }))); h.position.set(0, 0.73, -0.25 - i * 0.08); g.add(h); for (const x of [-0.66, 0.66]) g.add(beam(V(x, 1.19, h.position.z), V(x, 0.93, h.position.z), 0.006, M.rope, 4)); return h; });
  const beater = new Group(); beater.position.set(0, 1.19, -0.05); g.add(beater);
  beater.add(box(1.4, 0.05, 0.05, M.teakDk, 0, -0.32, 0));
  beater.add(box(1.4, 0.05, 0.05, M.teakDk, 0, -0.6, 0));
  beater.add(new Mesh(new PlaneGeometry(1.36, 0.26), new MeshBasicMaterial({ map: linesTex('rgba(30,30,30,0.7)', 120), transparent: true, side: DoubleSide, depthWrite: false })).translateY(-0.46));
  for (const x of [-0.7, 0.7]) beater.add(beam(V(x, 0, 0), V(x, -0.62, 0), 0.015, M.teakDk, 6));
  // shuttle
  const shuttle = new Mesh(pillowGeo(0.16, 0.03, 0.04, 0.95), M.teakLt);
  g.add(shuttle);
  const bobbin = cyl(0.012, 0.012, 0.08, M.coral, 0, 0, 0, 8); bobbin.rotation.z = Math.PI / 2; shuttle.add(bobbin);
  // a stool for the weaver
  g.add(block(0.4, 0.3, 0.26, M.teakLt, 0, 0.04, 0.78));
  return {
    group: g, spin: 0.25, shadow: true, rot: -0.65, clamp: 0.9, elev: 0.42, look: 0.7, margin: 1.12,
    update(t) {
      const cyc = (t * 0.55) % 1;           // one pick: shed, throw, beat
      const dir = Math.floor(t * 0.55) % 2 ? 1 : -1;
      const throwP = ease(seg01(cyc, 0.15, 0.6));
      shuttle.position.set(dir * (-0.85 + throwP * 1.7), 0.7, -0.12);
      heddles[0].position.y = 0.73 + dir * 0.04; heddles[1].position.y = 0.73 - dir * 0.04;
      const beat = Math.sin(seg01(cyc, 0.62, 0.95) * Math.PI);
      beater.rotation.x = -0.2 + beat * 0.32;
      clothT.offset.y = -t * 0.02;
      roll.material.map.offset.y = -t * 0.06;
      roll.rotation.x = 0;
      return false;
    },
  };
}

function hullGeo() {
  const geo = new BoxGeometry(1.6, 0.26, 0.46, 20, 2, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = Math.abs(x) / 0.8;
    const narrow = 1 - Math.pow(f, 2.2) * 0.96;
    const bottom = y < 0 ? 0.55 : 1;
    z *= narrow * bottom;
    y += Math.pow(f, 3) * 0.16 + (y < 0 ? 0.03 * f : 0);
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}
// A fishing boat bobbing off the harbour at sunrise.
function boatView(M) {
  const g = new Group();
  const water = new Mesh(new CylinderGeometry(1.3, 1.3, 0.12, 48, 1), M.sea);
  water.position.y = 0.06; g.add(water);
  const ring = new Mesh(new RingGeometry(1.05, 1.12, 48), M.foam.clone()); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.125; g.add(ring);
  const boat = new Group(); boat.position.y = 0.16; g.add(boat);
  const hull = new Mesh(hullGeo(), std('#2c7fb8', 0.5)); boat.add(hull);
  const rim = new Mesh(hullGeo(), M.coral); rim.scale.set(1.01, 0.18, 1.04); rim.position.y = 0.12; boat.add(rim);
  boat.add(box(1.1, 0.02, 0.3, M.teakLt, 0, 0.11, 0));
  for (const x of [-0.3, 0.2]) boat.add(box(0.06, 0.03, 0.4, M.teak, x, 0.13, 0));
  boat.add(cyl(0.015, 0.02, 1.0, M.teakDk, -0.05, 0.6, 0, 8));
  const sh = new Shape(); sh.moveTo(0, 0); sh.lineTo(0, 0.82); sh.quadraticCurveTo(0.35, 0.4, 0.55, 0.04); sh.closePath();
  const sail = new Mesh(new ShapeGeometry(sh), std('#fff1d6', 0.8, 0, { side: DoubleSide }));
  sail.position.set(-0.03, 0.16, 0); boat.add(sail);
  boat.add(ball(0.06, M.rope, 0.35, 0.16, 0.05, 10));
  const net = new Mesh(pillowGeo(0.24, 0.07, 0.2, 0.8), std('#e8a33a', 0.9)); net.position.set(0.42, 0.15, -0.02); boat.add(net);
  const flag = new Mesh(new PlaneGeometry(0.12, 0.07), std('#ff7b54', 0.7, 0, { side: DoubleSide })); flag.position.set(0.01, 1.07, 0); boat.add(flag);
  // sunrise disc behind
  const sun = new Mesh(new CircleGeometry(0.32, 40), glow('#ffb27a', 1.1)); sun.position.set(0.55, 0.42, -1.25); g.add(sun);
  // a fish that jumps now and then, and two gulls
  const fish = new Mesh(pillowGeo(0.12, 0.04, 0.035, 0.95), M.steel); g.add(fish);
  const gulls = [0, 1].map((i) => {
    const b = new Group();
    for (const s of [-1, 1]) { const w = new Mesh(new PlaneGeometry(0.14, 0.035), std('#ffffff', 0.6, 0, { side: DoubleSide })); w.position.x = s * 0.065; w.rotation.z = s * 0.35; b.add(w); }
    g.add(b); b.userData.o = i * 3; return b;
  });
  return {
    group: g, spin: 0.2, shadow: false, rot: -0.4, clamp: 1.2, elev: 0.38, look: 0.6, margin: 1.05, size: { w: 2.6, h: 1.3 },
    update(t) {
      boat.rotation.z = Math.sin(t * 1.1) * 0.06;
      boat.rotation.x = Math.sin(t * 0.8 + 1) * 0.05;
      boat.position.y = 0.16 + Math.sin(t * 1.4) * 0.015;
      flag.rotation.y = Math.sin(t * 5) * 0.4;
      ring.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.25;
      const ft = (t % 4.5) / 1.1;
      fish.visible = ft < 1;
      if (fish.visible) { fish.position.set(-0.6 + ft * 0.4, 0.12 + Math.sin(ft * Math.PI) * 0.3, 0.55); fish.rotation.z = (0.5 - ft) * 2.2; }
      gulls.forEach((b, i) => {
        const a = t * 0.5 + b.userData.o;
        b.position.set(Math.cos(a) * (0.6 + i * 0.2), 1.25 + i * 0.12 + Math.sin(t * 2 + i) * 0.03, Math.sin(a) * 0.4 - 0.3);
        b.rotation.y = -a;
        b.children.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * (0.35 + Math.sin(t * 8 + i) * 0.3); });
      });
      return false;
    },
  };
}

// Beach games: a volleyball over the net, and a sandcastle with a flag.
function gamesView(M) {
  const g = new Group();
  g.add(cyl(1.2, 1.25, 0.1, M.sand, 0, 0.05, 0, 48));
  for (const x of [-0.7, 0.7]) g.add(cyl(0.02, 0.02, 0.85, M.teak, x, 0.52, -0.1, 8));
  const net = new Mesh(new PlaneGeometry(1.4, 0.3), new MeshBasicMaterial({ map: linesTex('rgba(20,40,50,0.9)', 28, 6), transparent: true, side: DoubleSide, depthWrite: false }));
  net.position.set(0, 0.78, -0.1); g.add(net);
  g.add(box(1.42, 0.02, 0.01, M.white, 0, 0.94, -0.1));
  const ballM = new Mesh(new SphereGeometry(0.07, 20, 14), std('#ffffff', 0.4, 0, { map: stripesTex(['#f5c04a', '#ffffff', '#1fa4b3'], 6) }));
  g.add(ballM);
  // sandcastle
  const castle = new Group(); castle.position.set(0.55, 0.1, 0.55); g.add(castle);
  castle.add(cyl(0.18, 0.2, 0.12, M.sand, 0, 0.06, 0, 6));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; castle.add(cyl(0.05, 0.055, 0.2, M.sand, Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14, 10)); const c = new Mesh(new ConeGeometry(0.06, 0.08, 10), M.sand); c.position.set(Math.cos(a) * 0.14, 0.24, Math.sin(a) * 0.14); castle.add(c); }
  castle.add(cyl(0.07, 0.08, 0.26, M.sand, 0, 0.25, 0, 10));
  castle.add(cyl(0.004, 0.004, 0.18, M.teakDk, 0, 0.47, 0, 4));
  const flag = new Mesh(new PlaneGeometry(0.08, 0.05), std('#ff7b54', 0.6, 0, { side: DoubleSide })); flag.position.set(0.04, 0.53, 0); castle.add(flag);
  // bucket and spade
  const bucket = new Mesh(lathe([[0, 0], [0.06, 0], [0.08, 0.12], [0.075, 0.12], [0.055, 0.01], [0, 0.01]], 20), std('#1fa4b3', 0.5)); bucket.position.set(0.15, 0.1, 0.85); g.add(bucket);
  const spade = block(0.05, 0.005, 0.07, M.coral, 0, 0, 0); spade.position.set(0.3, 0.12, 0.85); spade.rotation.y = 0.5; g.add(spade);
  g.add(beam(V(0.3, 0.13, 0.85), V(0.38, 0.14, 0.73), 0.008, M.coral, 6));
  // two towels
  g.add(box(0.3, 0.008, 0.6, std('#ffffff', 0.9, 0, { map: stripesTex(['#ff7b54', '#fff4e2'], 6) }), -0.55, 0.105, 0.5).rotateY(0.2));
  return {
    group: g, spin: 0.22, shadow: true, rot: -0.35, clamp: 1.0, elev: 0.4, look: 0.65, margin: 1.1,
    update(t) {
      const ph = (t * 0.55) % 2;
      const f = ph < 1 ? ph : 2 - ph;
      const x = lerp(-0.6, 0.6, ease(f));
      ballM.position.set(x, 0.3 + Math.sin(f * Math.PI) * 0.85, -0.1 + Math.sin(f * Math.PI) * 0.05);
      ballM.rotation.z -= 0.05;
      flag.rotation.y = Math.sin(t * 6) * 0.35;
      return false;
    },
  };
}

/* ---------- booking: the message in a bottle ---------- */

function bottleView(M, el) {
  const g = new Group();
  g.add(block(2.4, 0.08, 1.0, M.sandSide, 0, -0.08, 0.55));
  g.add(box(2.4, 0.01, 1.0, M.sand, 0, 0.005, 0.55));
  const sl = box(2.4, 0.01, 0.4, M.sand, 0, -0.03, -0.1); sl.rotation.x = 0.18; g.add(sl);
  g.add(block(2.4, 0.04, 1.0, M.seaSide, 0, -0.12, -0.65));
  const wgeo = new PlaneGeometry(2.4, 1.2, 30, 12); wgeo.rotateX(-Math.PI / 2);
  const water = new Mesh(wgeo, M.sea); water.position.set(0, -0.03, -0.7); g.add(water);
  const base = Float32Array.from(wgeo.attributes.position.array);
  const foam = new Mesh(new PlaneGeometry(2.4, 0.06, 30, 1), M.foam.clone()); foam.rotation.x = -Math.PI / 2; foam.position.set(0, -0.01, -0.2); g.add(foam);
  // shells on the sand
  [[0.8, 0.8, '#f7d7c8'], [-0.9, 0.6, '#fff4e2'], [-0.4, 0.9, '#f3b7a0']].forEach(([x, z, c]) => {
    const s = new Mesh(new SphereGeometry(0.04, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(c, 0.5)); s.scale.y = 0.5; s.position.set(x, 0.01, z); g.add(s);
  });
  const starfish = new Group(); for (let i = 0; i < 5; i++) { const a = new Mesh(new ConeGeometry(0.02, 0.09, 6), M.coral); a.rotation.z = -Math.PI / 2; a.position.x = 0.045; const arm = new Group(); arm.add(a); arm.rotation.y = i * Math.PI * 2 / 5; starfish.add(arm); }
  starfish.position.set(0.95, 0.02, 0.35); starfish.scale.y = 0.4; g.add(starfish);
  const bp = palm(M, 0.95, 0.22, -2.6, 31); bp.position.set(-0.95, 0.01, 0.7); g.add(bp);
  const bu = umbrella(M, std('#ffffff', 0.7, 0, { map: stripesTex(['#ff7b54', '#fff4e2']), side: DoubleSide })); bu.position.set(0.85, 0.01, 0.75); bu.scale.setScalar(0.8); g.add(bu);
  const bl = lounger(M); bl.position.set(0.6, 0.01, 0.78); bl.rotation.y = Math.PI * 0.9; g.add(bl);
  // the bottle
  const bottle = new Group(); g.add(bottle);
  const glass = new Mesh(lathe([[0, -0.2], [0.085, -0.2], [0.09, -0.18], [0.09, 0.07], [0.04, 0.14], [0.03, 0.2], [0.032, 0.22], [0, 0.22]], 32), M.bottle);
  bottle.add(glass);
  const cork = cyl(0.026, 0.024, 0.06, std('#b08455', 0.9), 0, 0.235, 0, 12); bottle.add(cork);
  const scroll = cyl(0.03, 0.03, 0.22, std('#f4e6c6', 0.8), 0, -0.05, 0, 14); bottle.add(scroll);
  scroll.add(beam(V(0.031, -0.02, 0), V(0.031, 0.02, 0), 0.004, M.coral, 4));
  bottle.rotation.z = Math.PI / 2;
  // the note, once it comes out
  const note = new Mesh(new PlaneGeometry(0.85, 0.53), new MeshStandardMaterial({ map: noteTex(), roughness: 0.8, side: DoubleSide }));
  note.position.set(0.05, 0.4, 0.45); note.rotation.x = -0.35; g.add(note);
  const SEA = V(-0.25, 0.0, -0.75), SHORE = V(0.1, 0.09, 0.3);
  let p = 0, last = '0';
  return {
    group: g, spin: 0.15, shadow: false, rot: 0, clamp: 0.45, elev: 0.5, look: 0.5, margin: 1.1, back: 0.1, size: { w: 2.9, h: 1.1 },
    update(t, dt, v, reduce) {
      const done = el.dataset.done === '1';
      if (el.dataset.done !== last) { last = el.dataset.done; p = 0; }
      p = done ? (reduce ? 1 : Math.min(1, p + dt / 3)) : 0;
      const pa = wgeo.attributes.position;
      for (let i = 0; i < pa.count; i++) pa.setY(i, Math.sin(base[i * 3] * 3 + t * 1.4) * 0.008 + Math.sin(base[i * 3 + 2] * 5 - t * 2) * 0.01);
      pa.needsUpdate = true; wgeo.computeVertexNormals();
      foam.position.z = -0.2 + Math.sin(t * 0.8) * 0.06;
      foam.material.opacity = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.8 + 1));
      // 0-.55 drift ashore, .55-.7 cork pops, .7-1 note rises and opens
      const d = ease(seg01(p, 0, 0.55));
      bottle.position.lerpVectors(SEA, SHORE, d);
      bottle.position.y += (1 - d) * Math.sin(t * 1.6) * 0.02;
      bottle.rotation.y = 0.4 + Math.sin(t * 0.5) * 0.2 * (1 - d) + d * 0.3;
      bottle.rotation.x = (1 - d) * Math.sin(t * 1.2) * 0.25;
      const c = seg01(p, 0.55, 0.7);
      cork.position.set(c * 0.1, 0.235 + c * 0.25 - c * c * 0.2, c * 0.15);
      cork.rotation.x = c * 3;
      const n = ease(seg01(p, 0.7, 1));
      scroll.visible = n < 0.2;
      note.visible = n > 0;
      note.scale.set(Math.max(0.0001, n), Math.max(0.0001, 0.15 + n * 0.85), 1);
      note.position.y = 0.15 + n * 0.3;
      return done && p < 1;
    },
  };
}

function BUILD(M) {
  return {
    resort: (el) => heroView(M, el),
    cottage: (el) => cottageView(M, el),
    leaf: (el) => leafView(M, el),
    loom: () => loomView(M),
    boat: () => boatView(M),
    games: () => gamesView(M),
    bottle: (el) => bottleView(M, el),
  };
}
