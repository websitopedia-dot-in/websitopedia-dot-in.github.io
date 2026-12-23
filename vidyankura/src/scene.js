/*
 * Vidyankura Learning Centre (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The open pop-up book with its four
 * subject pop-ups, the classroom with its blackboard and the seedling in its
 * pot on a stack of books are all built in code; the writing on the pages,
 * the board and the cards is drawn on 2D canvases. There are no image or
 * model files.
 *
 * ui.js sends 'viewchange' after it changes data-mode (hero), data-course
 * (classroom) or data-done (seedling).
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

const DISPLAY = '"Rubik", system-ui, sans-serif';
const SANS = '"Atkinson Hyperlegible", system-ui, sans-serif';
const HAND = '"Kalam", "Comic Sans MS", cursive';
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
    ? Promise.all([document.fonts.load(`700 64px ${DISPLAY}`), document.fonts.load(`600 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`), document.fonts.load(`400 40px ${HAND}`), document.fonts.load(`700 40px ${HAND}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A bright, warm study room with a window, for glass, steel, paper and paint.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xd8d4cc, side: BackSide }));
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
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x8a6a4e }));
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

const INK = '#1d3fa8', RED = '#e4483d', YEL = '#ffd23f', LEAF = '#3aa76d', BOARD = '#24463d', PAPER = '#fbf8f0';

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
// Floor boards for the classroom.
function plankTex() {
  const t = tex(256, 256, (g, w, h) => {
    const R = rng(12);
    for (let y = 0; y < h; y += 32) {
      for (let x = -((y / 32) % 2) * 64; x < w; x += 128) {
        const c = 150 + R() * 30;
        g.fillStyle = `rgb(${c + 30},${c - 5},${c - 50})`;
        g.fillRect(x, y, 128, 32);
        g.fillStyle = 'rgba(80,50,20,.35)'; g.fillRect(x, y, 2, 32);
        for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(90,60,30,.12)'; g.fillRect(x, y + 4 + R() * 24, 128, 1.5); }
      }
      g.fillStyle = 'rgba(70,40,15,.4)'; g.fillRect(0, y, w, 2);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 2.2);
  return t;
}
// Thin stripes for the edges of the page block.
function edgeTex() {
  const t = tex(16, 64, (g, w, h) => {
    g.fillStyle = '#f3ecdc'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(150,130,100,.35)'; g.fillRect(0, y, w, 1); }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(8, 40);
  return t;
}
// A ruled notebook page with a red margin and a few handwritten lines.
function pageTex(right) {
  return tex(512, 700, (g, w, h) => {
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    const grd = right ? g.createLinearGradient(0, 0, 90, 0) : g.createLinearGradient(w, 0, w - 90, 0);
    grd.addColorStop(0, 'rgba(120,100,70,.28)'); grd.addColorStop(1, 'rgba(120,100,70,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,120,200,.32)';
    for (let y = 90; y < h - 20; y += 38) g.fillRect(0, y, w, 2);
    g.fillStyle = 'rgba(228,72,61,.55)';
    g.fillRect(right ? 80 : w - 82, 0, 2.5, h);
    g.fillStyle = INK; g.textBaseline = 'alphabetic';
    g.font = `400 30px ${HAND}`;
    const x = right ? 100 : 40;
    const lines = right
      ? ['Questions I asked today:', '1. Why is the sky blue?', '2. What is a prime number?', '3. How do I say this', '    in English?', '', 'All answered. \u2713']
      : ['Chapter 1: Light', 'Light travels in straight', 'lines. A shadow forms', 'when it is blocked.', '', '7 \u00d7 8 = 56', '(a+b)\u00b2 = a\u00b2 + 2ab + b\u00b2'];
    lines.forEach((l, i) => g.fillText(l, x, 125 + i * 38));
    g.fillStyle = RED; g.font = `700 34px ${HAND}`;
    if (right) { g.fillText('Ask! Ask! Ask!', 120, 600); } else { g.fillText('Good work!', 250, 600); }
    g.strokeStyle = RED; g.lineWidth = 3;
    g.beginPath(); if (right) { g.moveTo(118, 612); g.lineTo(370, 608); } else { g.arc(320, 588, 92, 0.1, 6.0); }
    g.stroke();
    // little star doodle
    g.fillStyle = YEL; g.strokeStyle = '#c79b12'; g.lineWidth = 2;
    const sx = right ? 430 : 70, sy = 70;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 26, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke();
  });
}
// One of the four pop-up cards that stand up behind the objects.
function cardTex(kind) {
  return tex(640, 400, (g, w, h) => {
    const r = 28;
    const round = (x, y, ww, hh, rr) => { g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + ww, y, x + ww, y + hh, rr); g.arcTo(x + ww, y + hh, x, y + hh, rr); g.arcTo(x, y + hh, x, y, rr); g.arcTo(x, y, x + ww, y, rr); g.closePath(); };
    g.clearRect(0, 0, w, h);
    if (kind === 'school') {
      g.fillStyle = '#c7a36b'; round(0, 0, w, h, r); g.fill();
      g.fillStyle = BOARD; round(18, 18, w - 36, h - 36, 18); g.fill();
      g.fillStyle = 'rgba(255,255,255,.92)'; g.textAlign = 'left';
      g.font = `700 50px ${HAND}`; g.fillText('a\u00b2 + b\u00b2 = c\u00b2', 50, 100);
      g.font = `400 40px ${HAND}`; g.fillText('H\u2082O = water', 60, 175); g.fillText('Area = \u03c0r\u00b2', 330, 175);
      g.fillText('India: 28 states', 60, 245); g.fillText('3/4 = 0.75', 380, 245);
      g.fillStyle = YEL; g.font = `700 44px ${HAND}`; g.fillText('Class 6 \u2192 10', 180, 330);
    } else if (kind === 'exams') {
      g.fillStyle = '#ffffff'; round(0, 0, w, h, r); g.fill();
      g.fillStyle = INK; g.fillRect(0, 0, w, 74); g.fillStyle = '#fff';
      g.font = `700 38px ${DISPLAY}`; g.textAlign = 'center'; g.fillText('WEEKLY MOCK TEST', w / 2, 50);
      g.textAlign = 'left'; g.font = `700 24px ${SANS}`;
      const R = rng(5);
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 2; col++) {
          const x0 = 46 + col * 300, y0 = 116 + row * 40;
          g.fillStyle = '#5a6380'; g.fillText(String(row + 1 + col * 7).padStart(2, '0'), x0, y0 + 8);
          const pick = (R() * 4) | 0;
          for (let b = 0; b < 4; b++) {
            g.beginPath(); g.arc(x0 + 70 + b * 46, y0, 14, 0, 6.29);
            g.strokeStyle = '#8a93ad'; g.lineWidth = 2.5; g.stroke();
            if (b === pick) { g.fillStyle = INK; g.fill(); }
          }
        }
      }
      g.fillStyle = RED; g.font = `700 30px ${HAND}`; g.fillText('EAMCET \u00b7 JEE \u00b7 NEET', 170, 395 - 12);
    } else if (kind === 'english') {
      g.fillStyle = '#fff4cc'; round(0, 0, w, h, r); g.fill();
      g.strokeStyle = '#e8c24a'; g.lineWidth = 6; round(12, 12, w - 24, h - 24, 22); g.stroke();
      g.textAlign = 'center'; g.fillStyle = RED; g.font = `800 92px ${DISPLAY}`; g.fillText('Speak up!', w / 2, 140);
      const words = [['Hello', 120, 220, INK], ['Interview', 470, 220, LEAF], ['Thank you', 160, 300, '#7b3fb8'], ['Presentation', 440, 300, INK], ['Confidence', w / 2, 365, RED]];
      words.forEach(([t, x, y, c]) => { g.fillStyle = c; g.font = `700 40px ${HAND}`; g.fillText(t, x, y); });
    } else {
      g.fillStyle = '#e9eefc'; round(0, 0, w, h, r); g.fill();
      g.fillStyle = '#c6d0ee'; g.fillRect(0, 0, w, 56);
      [['#e4483d', 34], ['#ffd23f', 64], ['#3aa76d', 94]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x, 28, 10, 0, 6.29); g.fill(); });
      g.fillStyle = '#fff'; round(130, 14, 380, 30, 14); g.fill();
      g.fillStyle = '#5a6380'; g.font = `400 20px ${SANS}`; g.textAlign = 'left'; g.fillText('my-first-page.html', 150, 36);
      g.fillStyle = INK; g.font = `700 46px ${DISPLAY}`; g.fillText('Hello, world!', 46, 140);
      g.fillStyle = '#9aa6c9'; for (let i = 0; i < 4; i++) g.fillRect(46, 180 + i * 34, 360 - i * 60, 14);
      g.fillStyle = LEAF; round(430, 180, 150, 120, 14); g.fill();
      g.fillStyle = '#fff'; g.font = `700 30px ${SANS}`; g.textAlign = 'center'; g.fillText('Python', 505, 250);
      g.fillStyle = RED; g.font = `700 30px ${HAND}`; g.fillText('Word \u00b7 Excel \u00b7 Typing', w / 2, 360);
    }
  });
}
function cubeTex(ch, bg, fg, font = DISPLAY) {
  return tex(128, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 82px ${font}`; g.fillText(ch, w / 2, h / 2 + 4);
  });
}
// A speech bubble with a tail, on a transparent background.
function bubbleTex(text, bg, fg) {
  return tex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = bg; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 6;
    g.beginPath();
    const x = 14, y = 14, ww = w - 28, hh = 170, rr = 60;
    g.moveTo(x + rr, y); g.arcTo(x + ww, y, x + ww, y + hh, rr); g.arcTo(x + ww, y + hh, x, y + hh, rr);
    g.lineTo(150, y + hh); g.lineTo(96, 244); g.lineTo(110, y + hh);
    g.arcTo(x, y + hh, x, y, rr); g.arcTo(x, y, x + ww, y, rr); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 64; g.font = `700 ${size}px ${DISPLAY}`;
    while (g.measureText(text).width > ww - 60 && size > 30) { size -= 4; g.font = `700 ${size}px ${DISPLAY}`; }
    g.fillText(text, w / 2, y + hh / 2 + 4);
  });
}
function dialTex() {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 126, 0, 6.29); g.fill();
    g.strokeStyle = '#1d2333';
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * 6.283, l = i % 5 ? 10 : 22;
      g.lineWidth = i % 5 ? 2 : 5;
      g.beginPath(); g.moveTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.lineTo(128 + Math.sin(a) * (118 - l), 128 - Math.cos(a) * (118 - l)); g.stroke();
    }
    g.fillStyle = RED; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 96, -Math.PI / 2, -Math.PI / 2 + 1.2); g.closePath(); g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#1d2333'; g.font = `700 30px ${DISPLAY}`; g.textAlign = 'center'; g.fillText('60', 128, 70); g.font = `700 20px ${SANS}`; g.fillText('MIN', 128, 190);
  });
}
function codeTex() {
  return tex(512, 320, (g, w, h) => {
    g.fillStyle = '#14213d'; g.fillRect(0, 0, w, h);
    g.font = `400 24px ui-monospace, Menlo, Consolas, monospace`; g.textAlign = 'left';
    const L = [
      [['#9aa6c9', '# my first program']],
      [['#ff8fab', 'name'], ['#ffffff', ' = '], ['#ffd23f', '"Vidyankura"']],
      [['#ff8fab', 'for'], ['#ffffff', ' i '], ['#ff8fab', 'in'], ['#7fdcff', ' range'], ['#ffffff', '(3):']],
      [['#ffffff', '    '], ['#7fdcff', 'print'], ['#ffffff', '('], ['#ffd23f', '"Hello"'], ['#ffffff', ', name)']],
      [],
      [['#7ee2a8', '>>> Hello Vidyankura']],
      [['#7ee2a8', '>>> Hello Vidyankura']],
      [['#7ee2a8', '>>> Hello Vidyankura']],
    ];
    L.forEach((parts, i) => { let x = 24; parts.forEach(([c, s]) => { g.fillStyle = c; g.fillText(s, x, 46 + i * 34); x += g.measureText(s).width; }); });
    g.fillStyle = '#7ee2a8'; g.fillRect(24, 46 + 8 * 34 - 20, 12, 24);
  });
}
// The classroom blackboard, one per course.
const BOARDS = {
  school: { title: 'Class 9 \u00b7 Maths', lines: ['Factorise: x\u00b2 \u2212 9', '= (x + 3)(x \u2212 3)', 'Check: put x = 4 \u2192 7 = 7 \u2713'], note: 'Homework: Ex 2.4, Q1\u20135' },
  inter: { title: 'Physics \u00b7 Motion', lines: ['v = u + at', 's = ut + \u00bd at\u00b2', 'u = 0, a = 2, t = 5 \u2192 s = 25 m'], note: 'Sunday: Mock test 12' },
  english: { title: 'Spoken English', lines: ['"Could you tell me', ' the way to the bank?"', 'Polite: Could / Would / May'], note: 'Today: Introduce yourself' },
  computers: { title: 'Computer Skills', lines: ['Ctrl + C  \u2192  Copy', 'Ctrl + V  \u2192  Paste', '=SUM(A1:A5) in Excel'], note: 'Typing goal: 30 words a minute' },
};
function boardCanvasTex(kind) {
  const b = BOARDS[kind];
  return tex(768, 336, (g, w, h) => {
    g.fillStyle = BOARD; g.fillRect(0, 0, w, h);
    const R = rng(21);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 60, 8 + R() * 14, R() * 3, 0, 6.29); g.fill(); }
    g.fillStyle = YEL; g.font = `700 46px ${HAND}`; g.textAlign = 'left'; g.fillText(b.title, 36, 62);
    g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(36, 74, g.measureText(b.title).width, 3);
    g.fillStyle = 'rgba(255,255,255,.93)'; g.font = `400 40px ${HAND}`;
    b.lines.forEach((l, i) => g.fillText(l, 50, 130 + i * 54));
    g.fillStyle = '#ffb3a8'; g.font = `700 32px ${HAND}`; g.fillText(b.note, 50, 304);
  });
}
const POSTERS = {
  school: { bg: '#ffe9a8', title: 'Times table', body: ['7 \u00d7 6 = 42', '7 \u00d7 7 = 49', '7 \u00d7 8 = 56'], c: INK },
  inter: { bg: '#d8e6ff', title: 'Exam in', body: ['96 days', 'Plan \u00b7 Practise', '\u00b7 Revise'], c: RED },
  english: { bg: '#ffd9d3', title: 'Word of the day', body: ['Confident', 'sure of yourself'], c: '#7b3fb8' },
  computers: { bg: '#d6f2e2', title: 'Shortcut', body: ['Ctrl + S', '= Save', 'Save often!'], c: '#1f7a4c' },
};
function posterTex(kind) {
  const p = POSTERS[kind];
  return tex(256, 320, (g, w, h) => {
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    g.fillStyle = p.c; g.fillRect(0, 0, w, 64);
    g.fillStyle = '#fff'; g.font = `700 30px ${DISPLAY}`; g.textAlign = 'center'; g.fillText(p.title, w / 2, 43);
    g.fillStyle = '#1d2333';
    p.body.forEach((l, i) => { g.font = i === 0 ? `800 44px ${DISPLAY}` : `400 32px ${HAND}`; g.fillText(l, w / 2, 130 + i * 56); });
    g.fillStyle = RED; g.beginPath(); g.arc(w / 2, 10, 8, 0, 6.29); g.fill();
  });
}
function clockTex() {
  return tex(256, 256, (g) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 124, 0, 6.29); g.fill();
    g.fillStyle = '#1d2333'; g.font = `700 30px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.283; g.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
  });
}
function spineTex(title, bg, fg) {
  return tex(512, 96, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 12, w, 5); g.fillRect(0, h - 17, w, 5);
    g.fillStyle = fg; g.font = `700 48px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, w / 2, h / 2 + 2);
  });
}
function signTex() {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = '#fff8e1'; g.fillRect(0, 0, w, h);
    g.strokeStyle = LEAF; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 62px ${DISPLAY}`; g.fillText('See you', w / 2, 90);
    g.font = `800 62px ${DISPLAY}`; g.fillText('in class!', w / 2, 165);
    g.fillStyle = RED; g.font = `700 28px ${HAND}`; g.fillText('your free demo class', w / 2, 218);
  });
}

function materials() {
  const wood = grainTex('#b88452', ['#9b6b3d', '#c99764', '#a8743f'], 500, 4);
  return {
    paper: std(PAPER, 0.85),
    edge: std('#f3ecdc', 0.9, 0, { map: edgeTex() }),
    cover: std(INK, 0.7),
    coverDk: std('#152f80', 0.7),
    pageL: std('#ffffff', 0.85, 0, { map: (() => { const t = pageTex(false); t.wrapS = RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; })(), side: DoubleSide }),
    pageR: std('#ffffff', 0.85, 0, { map: pageTex(true), side: DoubleSide }),
    flipPage: std(PAPER, 0.85, 0, { side: DoubleSide }),
    ribbon: std(RED, 0.6, 0, { side: DoubleSide }),
    wood: std('#b88452', 0.7, 0, { map: wood }),
    woodDk: std('#7a5230', 0.75),
    floor: std('#ffffff', 0.8, 0, { map: plankTex() }),
    wall: std('#f5efe2', 0.9),
    wallLow: std('#a9c7d8', 0.85),
    skirting: std('#2d4d8a', 0.7),
    board: std('#ffffff', 0.9, 0, { map: boardCanvasTex('school') }),
    red: std(RED, 0.55),
    redDk: std('#b83228', 0.6),
    yellow: std(YEL, 0.5),
    ink: std(INK, 0.55),
    leaf: std(LEAF, 0.6, 0, { side: DoubleSide }),
    leafLt: std('#7ccf8f', 0.6, 0, { side: DoubleSide }),
    stem: std('#4c9a4f', 0.6),
    soil: std('#5a3a24', 0.95),
    clay: std('#c8673e', 0.75),
    clayDk: std('#a4512e', 0.8),
    white: std('#ffffff', 0.5),
    offwhite: std('#f2efe8', 0.6),
    black: std('#1d2333', 0.55),
    grey: std('#8a93ad', 0.5),
    steel: metal('#c8ccd4', 0.25),
    steelDk: metal('#5c6370', 0.35),
    gold: metal('#e2b24a', 0.25),
    glass: new MeshPhysicalMaterial({ color: '#d7eef5', roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false, side: DoubleSide }),
    liquidG: std('#3fd0a0', 0.2, 0, { transparent: true, opacity: 0.85 }),
    liquidB: std('#4f8dff', 0.2, 0, { transparent: true, opacity: 0.85 }),
    liquidR: std('#ff6b7a', 0.2, 0, { transparent: true, opacity: 0.85 }),
    liquidY: std('#ffc53d', 0.2, 0, { transparent: true, opacity: 0.85 }),
    purple: std('#7b3fb8', 0.55),
    teal: std('#14a3a3', 0.55),
    orange: std('#ff8a3d', 0.55),
    rubber: std('#ff8fab', 0.7),
    graphite: std('#2b2b2b', 0.4),
    screen: new MeshBasicMaterial({ map: codeTex(), toneMapped: false }),
    screenOff: std('#1b2440', 0.3),
    glowBlue: glow('#7fc7ff', 1.4),
    glowYel: glow('#ffd23f', 1.5),
    sun: new MeshBasicMaterial({ color: new Color('#fff2c8').multiplyScalar(1.3), toneMapped: false }),
    beam: new MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.14, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }),
    shadowSoft: new MeshBasicMaterial({ color: '#2a2012', transparent: true, opacity: 0.12, depthWrite: false }),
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
function plane(w, h, mat) { return new Mesh(new PlaneGeometry(w, h), mat); }
const ease = (x) => x * x * (3 - 2 * x);
const lerp = MathUtils.lerp;
const seg01 = (f, a, b) => MathUtils.clamp((f - a) / (b - a), 0, 1);
const tiny = (s) => Math.max(0.0001, s);

// A rounded box, scaled to w x h x d.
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
// A cube with the same letter or sign on every face.
function letterCube(s, ch, bg, fg) {
  const mat = new MeshStandardMaterial({ map: cubeTex(ch, bg, fg), roughness: 0.6 });
  return new Mesh(new BoxGeometry(s, s, s), mat);
}
// A pencil lying along +x, tip at x = len.
function pencil(M, len = 0.6, body = M.yellow) {
  const g = new Group();
  const shaft = new Mesh(new CylinderGeometry(0.022, 0.022, len * 0.78, 6), body);
  shaft.rotation.z = -Math.PI / 2; shaft.position.x = len * 0.39; g.add(shaft);
  const wood = new Mesh(new ConeGeometry(0.022, len * 0.16, 6), std('#e7c69a', 0.8));
  wood.rotation.z = -Math.PI / 2; wood.position.x = len * 0.86; g.add(wood);
  const tip = new Mesh(new ConeGeometry(0.008, len * 0.06, 6), M.graphite);
  tip.rotation.z = -Math.PI / 2; tip.position.x = len * 0.97; g.add(tip);
  const band = cyl(0.023, 0.023, 0.03, M.steel, -0.012, 0, 0, 10); band.rotation.z = Math.PI / 2; g.add(band);
  const rub = cyl(0.022, 0.022, 0.04, M.rubber, -0.045, 0, 0, 10); rub.rotation.z = Math.PI / 2; g.add(rub);
  return g;
}
// A closed book lying flat, spine facing +z, with a printed spine.
function closedBook(w, h, d, coverMat, title, bg, fg) {
  const g = new Group();
  g.add(block(w, h, d, coverMat, 0, 0, 0));
  g.add(block(w - 0.03, h - 0.02, d - 0.02, std('#f3ecdc', 0.9), 0.016, 0.01, 0));
  const sp = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: spineTex(title, bg, fg), roughness: 0.7 }));
  sp.position.set(0, h / 2, d / 2 + 0.001); g.add(sp);
  return g;
}

/* ---------- the open book ---------- */

const BW = 1.12, BD = 1.5;         // one page's width (x) and the book's depth (z)
const pageY = (u) => 0.012 + 0.085 * Math.sin(Math.min(u * 2.4, Math.PI / 2)) - 0.012 * u;

// The page block on one side: a solid with a curved top, plus a printed top page.
function pageHalf(M, side) {
  const g = new Group();
  const s = new Shape();
  s.moveTo(0, 0);
  const N = 24;
  s.lineTo(BW, 0);
  for (let i = N; i >= 0; i--) { const u = i / N; s.lineTo(u * BW, pageY(u) - 0.004); }
  const geo = new ExtrudeGeometry(s, { depth: BD - 0.06, bevelEnabled: false });
  geo.translate(0, 0, -(BD - 0.06) / 2);
  const solid = new Mesh(geo, [M.edge, M.paper]);
  g.add(solid);
  const top = new PlaneGeometry(BW, BD - 0.06, N, 1);
  top.rotateX(-Math.PI / 2);
  const p = top.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + BW / 2;
    p.setX(i, x);
    p.setY(i, pageY(x / BW));
  }
  top.computeVertexNormals();
  g.add(new Mesh(top, side > 0 ? M.pageR : M.pageL));
  if (side < 0) g.scale.x = -1;
  return g;
}
// A loose page that flips across the book when the subject changes.
function flipPage(M) {
  const geo = new PlaneGeometry(BW, BD - 0.08, 20, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(BW / 2, 0, 0);
  const base = Float32Array.from(geo.attributes.position.array);
  const m = new Mesh(geo, M.flipPage);
  const pivot = new Group(); pivot.add(m);
  pivot.userData.bend = (a) => {
    // a: 0..PI. The page lifts in a soft curve while it turns.
    const p = geo.attributes.position;
    const lift = Math.sin(a);
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], u = x / BW;
      const y = pageY(u) + 0.002;
      p.setXYZ(i, x - lift * u * u * 0.18, y + lift * Math.sin(u * Math.PI * 0.9) * 0.12, base[i * 3 + 2]);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return pivot;
}
// The card that folds up from the pages at the back of each pop-up.
function popCard(kind, w = 1.5, h = 0.94) {
  const mat = new MeshStandardMaterial({ map: cardTex(kind), roughness: 0.75, transparent: true, alphaTest: 0.5, side: DoubleSide });
  const geo = new PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
  const m = new Mesh(geo, mat);
  const hinge = new Group(); hinge.add(m);
  // a paper tab under the card, as in a real pop-up book
  const tab = new Mesh(new PlaneGeometry(w * 0.5, 0.12), std('#e9e0cd', 0.9, 0, { side: DoubleSide }));
  tab.rotation.x = -Math.PI / 2; tab.position.set(0, 0.002, 0.06); hinge.add(tab);
  return hinge;
}

function atom(M) {
  const g = new Group();
  g.add(ball(0.065, M.red, 0, 0, 0, 20));
  g.add(ball(0.035, M.ink, 0.04, 0.03, 0.02, 12));
  g.add(ball(0.035, M.ink, -0.035, -0.03, 0.03, 12));
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const o = new Group();
    o.rotation.set(Math.PI / 2 + (i - 1) * 0.9, i * 1.05, 0);
    const ring = new Mesh(new TorusGeometry(0.22, 0.006, 8, 64), M.steelDk);
    o.add(ring);
    const e = ball(0.022, i === 1 ? M.yellow : M.teal, 0.22, 0, 0, 12); o.add(e);
    o.userData.e = e; o.userData.off = i * 2.1;
    g.add(o); orbits.push(o);
  }
  g.userData.orbits = orbits;
  return g;
}
function beaker(M, liq = M.liquidG, r = 0.1, h = 0.24) {
  const g = new Group();
  const glass = new Mesh(new CylinderGeometry(r, r * 0.96, h, 28, 1, true), M.glass);
  glass.position.y = h / 2; g.add(glass);
  g.add(cyl(r * 0.96, r * 0.96, 0.006, M.glass, 0, 0.003, 0, 28));
  const lip = new Mesh(new TorusGeometry(r, 0.006, 6, 28), M.glass); lip.rotation.x = Math.PI / 2; lip.position.y = h; g.add(lip);
  const l = cyl(r * 0.9, r * 0.88, h * 0.55, liq, 0, h * 0.28, 0, 24); g.add(l);
  // marks
  for (let i = 1; i < 4; i++) { const mk = box(0.03, 0.004, 0.002, M.white, -r * 0.5, h * i * 0.2, r * 0.98); g.add(mk); }
  const bubbles = [];
  for (let i = 0; i < 6; i++) { const b = ball(0.012, M.white, 0, 0, 0, 8); b.userData.o = i / 6; g.add(b); bubbles.push(b); }
  g.userData.bubbles = bubbles; g.userData.h = h; g.userData.r = r;
  return g;
}
function testTube(M, liq, h = 0.26) {
  const g = new Group();
  const tube = new Mesh(new CylinderGeometry(0.028, 0.028, h, 16, 1, true), M.glass); tube.position.y = h / 2; g.add(tube);
  const bot = new Mesh(new SphereGeometry(0.028, 16, 8, 0, 6.29, Math.PI / 2, Math.PI / 2), M.glass); g.add(bot);
  g.add(cyl(0.024, 0.024, h * 0.45, liq, 0, h * 0.2, 0, 14));
  g.add(new Mesh(new SphereGeometry(0.024, 14, 7, 0, 6.29, Math.PI / 2, Math.PI / 2), liq));
  return g;
}
function dna(M, n = 14, h = 0.7) {
  const g = new Group();
  const a = std('#ff6b7a', 0.4), b = std('#4f8dff', 0.4), rung = std('#e8e2d4', 0.5);
  for (let i = 0; i < n; i++) {
    const y = (i / (n - 1)) * h, ang = i * 0.55, r = 0.13;
    const p1 = V(Math.cos(ang) * r, y, Math.sin(ang) * r), p2 = V(-Math.cos(ang) * r, y, -Math.sin(ang) * r);
    g.add(ball(0.03, a, p1.x, p1.y, p1.z, 12));
    g.add(ball(0.03, b, p2.x, p2.y, p2.z, 12));
    g.add(beam(p1, p2, 0.008, i % 2 ? M.yellow : rung, 6));
  }
  return g;
}
function stopwatch(M) {
  const g = new Group();
  const body = new Mesh(new CylinderGeometry(0.16, 0.16, 0.06, 40), M.steel); body.rotation.x = Math.PI / 2; g.add(body);
  const ring = new Mesh(new TorusGeometry(0.16, 0.014, 10, 40), M.red); g.add(ring);
  const face = new Mesh(new CircleGeometry(0.145, 40), new MeshStandardMaterial({ map: dialTex(), roughness: 0.4 }));
  face.position.z = 0.031; g.add(face);
  const hand = new Group(); hand.position.z = 0.034; g.add(hand);
  hand.add(box(0.008, 0.12, 0.004, M.red, 0, 0.05, 0));
  const hub = cyl(0.012, 0.012, 0.006, M.black, 0, 0, 0, 12); hub.rotation.x = Math.PI / 2; hand.add(hub);
  g.add(cyl(0.02, 0.02, 0.05, M.steelDk, 0, 0.19, 0, 12));
  g.add(cyl(0.03, 0.03, 0.02, M.red, 0, 0.22, 0, 14));
  g.userData.hand = hand;
  return g;
}
function microphone(M) {
  const g = new Group();
  g.add(cyl(0.08, 0.09, 0.02, M.black, 0, 0.01, 0, 24));
  g.add(cyl(0.008, 0.008, 0.34, M.steelDk, 0, 0.18, 0, 8));
  const mic = new Group(); mic.position.y = 0.36; mic.rotation.x = -0.35; g.add(mic);
  mic.add(cyl(0.022, 0.016, 0.12, M.black, 0, 0, 0, 14));
  const head = ball(0.042, std('#9aa3b5', 0.35, 0.8), 0, 0.09, 0, 18); mic.add(head);
  mic.add(cyl(0.024, 0.024, 0.012, M.red, 0, 0.055, 0, 14));
  return g;
}
function laptop(M, w = 0.44, d = 0.3, glowing = true) {
  const g = new Group();
  g.add(soft(w, 0.025, d, std('#c9ced8', 0.35, 0.6), 0, 0, 0, 0.2));
  g.add(box(w * 0.84, 0.002, d * 0.5, M.black, 0, 0.026, -d * 0.08));
  g.add(box(w * 0.3, 0.002, d * 0.2, std('#aab1bf', 0.4, 0.5), 0, 0.026, d * 0.32));
  const lid = new Group(); lid.position.set(0, 0.02, -d / 2); g.add(lid);
  lid.add(box(w, d * 0.92, 0.016, std('#c9ced8', 0.35, 0.6), 0, d * 0.46, -0.008));
  const scr = plane(w * 0.9, d * 0.8, glowing ? M.screen : M.screenOff); scr.position.set(0, d * 0.46, 0.002); lid.add(scr);
  lid.rotation.x = -0.28;
  g.userData.lid = lid;
  return g;
}
function robot(M) {
  const g = new Group();
  const legs = [-0.05, 0.05].map((x) => block(0.04, 0.1, 0.05, M.steelDk, x, 0, 0)); legs.forEach((l) => g.add(l));
  g.add(soft(0.22, 0.2, 0.15, M.ink, 0, 0.1, 0, 0.35));
  g.add(box(0.1, 0.06, 0.005, M.glowYel, 0, 0.2, 0.076));
  const head = new Group(); head.position.y = 0.33; g.add(head);
  head.add(soft(0.2, 0.15, 0.15, M.white, 0, 0, 0, 0.45));
  const eyes = [-0.045, 0.045].map((x) => { const e = ball(0.022, M.glowBlue, x, 0.08, 0.075, 12); e.scale.z = 0.4; head.add(e); return e; });
  head.add(box(0.06, 0.012, 0.004, M.black, 0, 0.035, 0.077));
  head.add(cyl(0.005, 0.005, 0.08, M.steelDk, 0, 0.19, 0, 6));
  const tip = ball(0.02, glow('#ff6b7a', 1.5), 0, 0.235, 0, 10); head.add(tip);
  const arms = [-1, 1].map((s) => {
    const a = new Group(); a.position.set(s * 0.125, 0.27, 0); g.add(a);
    a.add(cyl(0.018, 0.018, 0.14, M.steelDk, 0, -0.07, 0, 8));
    a.add(ball(0.03, M.red, 0, -0.15, 0, 10));
    return a;
  });
  g.userData = { head, eyes, arms, tip };
  return g;
}
// A flat speech bubble that always faces the front.
function bubble(text, bg, fg, w = 0.5) {
  const mat = new MeshBasicMaterial({ map: bubbleTex(text, bg, fg), transparent: true, alphaTest: 0.4, side: DoubleSide, toneMapped: false });
  const m = plane(w, w / 2, mat);
  const g = new Group(); g.add(m);
  // thin backing so it reads as card, not light
  const back = plane(w * 0.96, w * 0.32, std('#d9d2c2', 0.9)); back.position.set(0, w * 0.04, -0.006); g.add(back);
  back.visible = false;
  return g;
}

const SUBJECTS = ['school', 'exams', 'english', 'computers'];

function bookView(M, el) {
  const g = new Group();
  // covers, a little wider than the pages
  const coverL = block(BW + 0.06, 0.03, BD + 0.06, M.cover, -(BW + 0.06) / 2, -0.03, 0); g.add(coverL);
  const coverR = block(BW + 0.06, 0.03, BD + 0.06, M.cover, (BW + 0.06) / 2, -0.03, 0); g.add(coverR);
  const spine = new Mesh(new CylinderGeometry(0.05, 0.05, BD + 0.06, 16, 1, false, Math.PI / 2, Math.PI), M.coverDk);
  spine.rotation.x = Math.PI / 2; spine.position.y = -0.075; g.add(spine);
  g.add(pageHalf(M, 1), pageHalf(M, -1));
  // ribbon bookmark down the gutter
  const rib = new Mesh(new PlaneGeometry(0.035, 0.26), M.ribbon); rib.rotation.x = -Math.PI / 2; rib.rotation.z = 0.12; rib.position.set(0.02, -0.044, BD / 2 + 0.13); g.add(rib);
  const page = flipPage(M); page.visible = false; g.add(page);

  // props on the table: a pencil and an eraser
  const pen = pencil(M, 0.62); pen.position.set(0.42, 0.0, BD / 2 + 0.22); pen.rotation.y = 0.18; g.add(pen);
  const eraser = soft(0.12, 0.04, 0.07, M.rubber, -0.7, -0.045, BD / 2 + 0.2, 0.3); eraser.rotation.y = 0.4; g.add(eraser);

  // the four pop-ups
  const pops = {};
  const item = (grp, obj, d, base = obj.position.clone()) => { grp.userData.items.push({ obj, d, base }); grp.add(obj); return obj; };
  for (const s of SUBJECTS) {
    const grp = new Group(); grp.userData.items = []; grp.visible = false; g.add(grp); pops[s] = grp;
    const card = popCard(s); card.position.set(0, pageY(0.3), -0.42); grp.add(card); grp.userData.card = card;
  }
  // Classes 6-10: an atom, a beaker, number cubes and a protractor
  {
    const P = pops.school;
    const at = atom(M); at.position.set(-0.58, 0.48, 0.12); item(P, at, 0.15); P.userData.atom = at;
    const bk = beaker(M); bk.position.set(0.58, pageY(0.5), 0.2); item(P, bk, 0.25); P.userData.beaker = bk;
    const cubes = new Group(); cubes.position.set(0.05, pageY(0.05), 0.32); item(P, cubes, 0.35);
    [['2', YEL, INK, -0.09, 0, 0.1], ['\u03c0', '#ffffff', RED, 0.08, 0, -0.2], ['x', '#d8e6ff', INK, 0, 0.13, -0.05]].forEach(([c, bg, fg, x, y, r]) => {
      const cb = letterCube(0.13, c, bg, fg); cb.position.set(x, y + 0.065, 0); cb.rotation.y = r; cubes.add(cb);
    });
    const prot = new Mesh(new RingGeometry(0.1, 0.16, 32, 1, 0, Math.PI), std('#9fd6ff', 0.3, 0, { transparent: true, opacity: 0.75, side: DoubleSide }));
    prot.position.set(-0.32, pageY(0.3), 0.42); prot.rotation.y = 0.4; item(P, prot, 0.45);
  }
  // Intermediate and entrance exams: DNA, a stopwatch, a rack of test tubes
  {
    const P = pops.exams;
    const d = dna(M); d.position.set(-0.6, pageY(0.5), 0.1); item(P, d, 0.15); P.userData.dna = d;
    const sw = stopwatch(M); sw.position.set(0.56, 0.32, 0.16); sw.rotation.y = -0.25; item(P, sw, 0.25); P.userData.sw = sw;
    const rack = new Group(); rack.position.set(0.02, pageY(0.04), 0.34); item(P, rack, 0.35);
    rack.add(block(0.34, 0.02, 0.1, M.wood, 0, 0, 0));
    rack.add(block(0.34, 0.02, 0.1, M.wood, 0, 0.12, 0));
    [-0.15, 0.15].forEach((x) => rack.add(block(0.02, 0.14, 0.1, M.wood, x, 0, 0)));
    [M.liquidR, M.liquidB, M.liquidY].forEach((l, i) => { const tt = testTube(M, l); tt.position.set(-0.09 + i * 0.09, 0.03, 0); rack.add(tt); });
  }
  // Spoken English: speech bubbles, letter blocks and a microphone
  {
    const P = pops.english;
    const bubbles = [
      bubble('Hello!', '#ffffff', INK, 0.46),
      bubble('How are you?', YEL, '#1d2333', 0.56),
      bubble('I\u2019d like to apply.', '#d8f3e3', '#1f7a4c', 0.62),
    ];
    const bp = [[-0.6, 0.62, 0.1], [0.5, 0.72, 0.05], [-0.1, 0.98, -0.05]];
    bubbles.forEach((b, i) => { b.position.set(...bp[i]); item(P, b, 0.1 + i * 0.15); });
    P.userData.bubbles = bubbles;
    const blocks = new Group(); blocks.position.set(-0.45, pageY(0.4), 0.38); item(P, blocks, 0.4);
    [['A', RED], ['B', INK], ['C', LEAF]].forEach(([c, col], i) => {
      const cb = letterCube(0.12, c, '#f5e6c8', col); cb.position.set(i * 0.13 - 0.13, 0.06, 0); cb.rotation.y = (i - 1) * 0.15; blocks.add(cb);
    });
    const top = letterCube(0.12, '?', YEL, '#1d2333'); top.position.set(-0.065, 0.18, 0); top.rotation.y = 0.3; blocks.add(top);
    const mic = microphone(M); mic.position.set(0.6, pageY(0.55), 0.3); mic.rotation.y = -0.5; item(P, mic, 0.5);
  }
  // Computers: a laptop with code, a robot and floating code tiles
  {
    const P = pops.computers;
    const lp = laptop(M); lp.position.set(0.12, pageY(0.12), 0.24); lp.rotation.y = -0.12; item(P, lp, 0.2); P.userData.lp = lp;
    const rb = robot(M); rb.position.set(-0.62, pageY(0.55), 0.18); rb.rotation.y = 0.35; item(P, rb, 0.35); P.userData.rb = rb;
    const tiles = [['{ }', INK], ['</>', RED], ['01', LEAF]].map(([c, col], i) => {
      const t = letterCube(0.12, c, '#ffffff', col); t.scale.z = 0.35;
      t.position.set(0.62 - i * 0.04, 0.5 + i * 0.2, 0.08 - i * 0.12); return item(P, t, 0.4 + i * 0.1);
    });
    P.userData.tiles = tiles;
    const mouse = soft(0.06, 0.03, 0.09, M.offwhite, 0.5, pageY(0.45), 0.42, 0.6); item(P, mouse, 0.5);
  }

  let cur = el.dataset.mode || 'school', state = 'up', k = 0, flipT = 0, first = true;
  pops[cur].visible = true;
  return {
    group: g, spin: 0, still: false, shadow: true, rot: 0, clamp: 0.6, elev: 0.95, look: 0.3, back: 0.0, margin: 0.98, fov: 30,
    size: { w: 2.45, h: 1.05 }, center: { x: 0, z: 0.15 },
    update(t, dt, v, reduce) {
      const want = SUBJECTS.includes(el.dataset.mode) ? el.dataset.mode : 'school';
      if (first || reduce) {
        if (want !== cur || first) { pops[cur].visible = false; cur = want; }
        state = 'idle'; k = 1; page.visible = false; first = false;
      } else if (want !== cur && (state === 'idle' || state === 'up')) state = 'down';
      if (state === 'down') { k = Math.max(0, k - dt * 3.2); if (k === 0) { state = 'flip'; flipT = 0; pops[cur].visible = false; } }
      else if (state === 'flip') {
        flipT = Math.min(1, flipT + dt / 0.7);
        const a = ease(flipT) * Math.PI;
        page.visible = true; page.rotation.z = a; page.userData.bend(a);
        if (flipT >= 1) { page.visible = false; cur = el.dataset.mode && SUBJECTS.includes(el.dataset.mode) ? el.dataset.mode : 'school'; state = 'up'; }
      } else if (state === 'up') { k = Math.min(1, k + dt * 1.4); if (k === 1) state = 'idle'; }
      const P = pops[cur];
      P.visible = state !== 'flip';
      // the card folds up first, the objects follow one by one
      const ck = state === 'idle' ? 1 : ease(Math.min(1, k * 1.6));
      P.userData.card.rotation.x = (1 - ck) * Math.PI / 2 * 0.98;
      P.userData.items.forEach((it) => {
        const e = state === 'idle' ? 1 : backOut(MathUtils.clamp(k * 1.8 - it.d, 0, 1));
        it.obj.scale.setScalar(tiny(e));
        it.obj.position.y = it.base.y * (0.4 + 0.6 * Math.min(1, e)) + (reduce ? 0 : Math.sin(t * 1.6 + it.d * 9) * 0.012 * (it.base.y > 0.3 ? 1 : 0));
      });
      // little motions
      if (cur === 'school') {
        const at = P.userData.atom;
        at.rotation.y = reduce ? 0.4 : t * 0.6;
        at.userData.orbits.forEach((o) => { const a = reduce ? o.userData.off : t * 2.4 + o.userData.off; o.userData.e.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0); });
        const bk = P.userData.beaker;
        bk.userData.bubbles.forEach((b, i) => {
          const life = reduce ? b.userData.o : (t * 0.6 + b.userData.o) % 1;
          b.position.set(Math.sin(i * 2.3) * bk.userData.r * 0.5, 0.02 + life * bk.userData.h * 0.5, Math.cos(i * 1.7) * bk.userData.r * 0.5);
          b.scale.setScalar(0.5 + life);
        });
      } else if (cur === 'exams') {
        P.userData.dna.rotation.y = reduce ? 0.3 : t * 0.8;
        P.userData.sw.userData.hand.rotation.z = reduce ? -1.2 : -t * 1.2;
      } else if (cur === 'english') {
        P.userData.bubbles.forEach((b, i) => { b.rotation.z = reduce ? 0 : Math.sin(t * 1.2 + i * 2) * 0.05; });
      } else if (cur === 'computers') {
        const r = P.userData.rb.userData;
        r.arms[1].rotation.z = reduce ? 0.6 : 0.9 + Math.sin(t * 6) * 0.4;
        r.arms[0].rotation.z = -0.15;
        r.head.rotation.y = reduce ? 0 : Math.sin(t * 0.9) * 0.3;
        const blink = !reduce && (t % 3.2) < 0.12;
        r.eyes.forEach((e) => { e.scale.y = blink ? 0.15 : 1; });
        P.userData.tiles.forEach((tl, i) => { tl.rotation.y = reduce ? 0 : Math.sin(t + i) * 0.5; });
      }
      return !reduce || state !== 'idle';
    },
  };
}

/* ---------- the classroom ---------- */

const COURSES = ['school', 'inter', 'english', 'computers'];

function desk(M) {
  const g = new Group();
  g.add(block(0.42, 0.025, 0.24, M.wood, 0, 0.3, 0));
  [[-0.19, -0.1], [0.19, -0.1], [-0.19, 0.1], [0.19, 0.1]].forEach(([x, z]) => g.add(block(0.02, 0.3, 0.02, M.steelDk, x, 0, z)));
  g.add(block(0.42, 0.02, 0.12, M.wood, 0, 0.18, 0.22));
  [[-0.19, 0.17], [0.19, 0.17], [-0.19, 0.27], [0.19, 0.27]].forEach(([x, z]) => g.add(block(0.02, 0.18, 0.02, M.steelDk, x, 0, z)));
  return g;
}
function globe(M) {
  const g = new Group();
  g.add(cyl(0.05, 0.06, 0.015, M.woodDk, 0, 0.007, 0, 16));
  g.add(cyl(0.006, 0.006, 0.08, M.gold, 0, 0.05, 0, 6));
  const tilt = new Group(); tilt.position.y = 0.16; tilt.rotation.z = 0.4; g.add(tilt);
  const earth = new Mesh(new SphereGeometry(0.075, 24, 16), new MeshStandardMaterial({
    map: tex(256, 128, (c, w, h) => {
      c.fillStyle = '#3d8fd6'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#5bbf6a';
      const R = rng(9);
      for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(R() * w, 20 + R() * (h - 40), 10 + R() * 26, 6 + R() * 16, R() * 3, 0, 6.29); c.fill(); }
    }), roughness: 0.5,
  }));
  tilt.add(earth);
  const ring = new Mesh(new TorusGeometry(0.085, 0.004, 6, 32, Math.PI), M.gold); ring.rotation.y = Math.PI / 2; tilt.add(ring);
  g.userData.earth = earth;
  return g;
}
function notebook(M, col) {
  const g = new Group();
  g.add(block(0.16, 0.008, 0.11, col, 0, 0, 0));
  g.add(block(0.15, 0.004, 0.1, M.paper, 0, 0.008, 0));
  return g;
}
function calcBox(M) {
  const g = new Group();
  g.add(block(0.06, 0.012, 0.09, M.black, 0, 0, 0));
  g.add(box(0.045, 0.002, 0.02, std('#b9d8b0', 0.4), 0, 0.013, -0.025));
  return g;
}
function headphones(M) {
  const g = new Group();
  const band = new Mesh(new TorusGeometry(0.05, 0.007, 6, 20, Math.PI), M.black); band.position.y = 0.02; g.add(band);
  [-0.05, 0.05].forEach((x) => { const c = cyl(0.022, 0.022, 0.018, M.red, x, 0.015, 0, 14); c.rotation.z = Math.PI / 2; g.add(c); });
  g.rotation.x = -Math.PI / 2;
  g.position.y = 0.012;
  return g;
}

function classroomView(M, el) {
  const g = new Group();
  const W = 3.0, D = 2.1, H = 1.5;
  g.add(block(W, 0.04, D, M.floor, 0, -0.04, 0));
  // back wall with a painted lower band and a skirting
  g.add(block(W, H, 0.06, M.wall, 0, 0, -D / 2 - 0.03));
  g.add(block(W, 0.45, 0.062, M.wallLow, 0, 0, -D / 2 - 0.03));
  g.add(block(W, 0.05, 0.07, M.skirting, 0, 0.45, -D / 2 - 0.03));
  // left wall with a window
  const lw = new Group(); lw.position.set(-W / 2 - 0.03, 0, 0); g.add(lw);
  lw.add(block(0.06, H, D, M.wall, 0, 0, 0));
  lw.add(block(0.062, 0.45, D, M.wallLow, 0, 0, 0));
  const win = new Group(); win.position.set(0.035, 0.95, 0.15); lw.add(win);
  const sky = plane(0.9, 0.55, M.sun); sky.rotation.y = Math.PI / 2; win.add(sky);
  [[0, 0.29, 0.94, 0.04], [0, -0.29, 0.94, 0.04]].forEach(([y, , w, t]) => win.add(box(0.03, t, w, M.ink, 0.005, y === 0 ? 0.29 : -0.29, 0)));
  [-0.46, 0, 0.46].forEach((z) => win.add(box(0.03, 0.6, 0.035, M.ink, 0.005, 0, z)));
  // soft beam of sunlight across the floor
  const beamGeo = new PlaneGeometry(1.4, 0.7); const sunBeam = new Mesh(beamGeo, M.beam);
  sunBeam.rotation.x = -Math.PI / 2; sunBeam.position.set(-0.6, 0.003, 0.35); sunBeam.rotation.z = -0.2; g.add(sunBeam);

  // blackboard
  const bb = new Group(); bb.position.set(-0.15, 0.62, -D / 2 + 0.005); g.add(bb);
  bb.add(block(1.68, 0.78, 0.03, M.woodDk, 0, 0, 0));
  const boardTexs = {}; COURSES.forEach((c) => { boardTexs[c] = boardCanvasTex(c); });
  const board = plane(1.6, 0.7, M.board); board.position.set(0, 0.39, 0.017); bb.add(board);
  bb.add(block(1.7, 0.025, 0.07, M.woodDk, 0, -0.012, 0.03));
  bb.add(box(0.05, 0.012, 0.012, M.white, -0.5, 0.019, 0.04));
  bb.add(box(0.04, 0.012, 0.012, M.yellow, -0.4, 0.019, 0.05));
  const duster = new Group(); bb.add(duster);
  duster.add(block(0.14, 0.04, 0.05, M.woodDk, 0, 0, 0)); duster.add(block(0.14, 0.015, 0.05, std('#e8e2d4', 0.95), 0, -0.012, 0));
  duster.rotation.x = Math.PI / 2; duster.position.set(0.68, 0.0, 0.055);
  // poster and clock
  const posterTexs = {}; COURSES.forEach((c) => { posterTexs[c] = posterTex(c); });
  const posterMat = new MeshStandardMaterial({ map: posterTexs.school, roughness: 0.8 });
  const poster = plane(0.36, 0.45, posterMat); poster.position.set(1.12, 0.98, -D / 2 + 0.003); g.add(poster);
  const clock = new Group(); clock.position.set(1.12, 0.6 - 0.02, -D / 2 + 0.01); g.add(clock);
  const rim = cyl(0.12, 0.12, 0.02, M.ink, 0, 0, 0, 32); rim.rotation.x = Math.PI / 2; clock.add(rim);
  const cf = new Mesh(new CircleGeometry(0.105, 32), new MeshStandardMaterial({ map: clockTex(), roughness: 0.5 })); cf.position.z = 0.011; clock.add(cf);
  const hh = new Group(), mh = new Group(); hh.position.z = mh.position.z = 0.014; clock.add(hh, mh);
  hh.add(box(0.012, 0.06, 0.003, M.black, 0, 0.025, 0)); mh.add(box(0.008, 0.088, 0.003, M.red, 0, 0.038, 0));
  // teacher's table with a globe and books
  const tt = new Group(); tt.position.set(-0.95, 0, -0.5); g.add(tt);
  tt.add(block(0.6, 0.03, 0.32, M.wood, 0, 0.36, 0));
  tt.add(block(0.56, 0.32, 0.28, M.woodDk, 0, 0.04, 0));
  const gl = globe(M); gl.position.set(-0.15, 0.39, 0); tt.add(gl);
  const st = new Group(); st.position.set(0.15, 0.39, 0); tt.add(st);
  [[M.red, 0.03], [M.ink, 0.028], [M.yellow, 0.026]].forEach(([m, h], i) => { const b = block(0.2 - i * 0.02, h, 0.14 - i * 0.01, m, 0, i * 0.03, 0); b.rotation.y = i * 0.15; st.add(b); });
  // a potted plant in the corner
  const plantG = new Group(); plantG.position.set(1.3, 0, -0.85); g.add(plantG);
  plantG.add(new Mesh(lathe([[0, 0], [0.08, 0], [0.1, 0.16], [0.105, 0.17], [0, 0.17]], 24), M.clay));
  for (let i = 0; i < 7; i++) {
    const lf = new Mesh(new SphereGeometry(0.06, 10, 8), i % 2 ? M.leaf : M.leafLt);
    lf.scale.set(0.5, 1.6, 0.25); lf.position.set(Math.cos(i * 0.9) * 0.05, 0.28, Math.sin(i * 0.9) * 0.05); lf.rotation.set(Math.sin(i) * 0.5, i * 0.9, Math.cos(i) * 0.5); plantG.add(lf);
  }
  // desks: three rows of three, each with props for the course
  const deskSpots = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const d = desk(M); d.position.set(-0.45 + c * 0.62, 0, -0.2 + r * 0.55); g.add(d);
    deskSpots.push(d);
  }
  const props = {};
  const nbCols = [M.red, M.ink, M.yellow, M.teal, M.purple, M.orange];
  for (const c of COURSES) {
    const set = new Group(); set.userData.k = c === 'school' ? 1 : 0; g.add(set); props[c] = set;
    deskSpots.forEach((d, i) => {
      const s = new Group(); s.position.copy(d.position); s.position.y = 0.326; set.add(s);
      if (c === 'school') {
        const nb = notebook(M, nbCols[i % 6]); nb.position.set(-0.06, 0, 0.01); nb.rotation.y = (i % 3 - 1) * 0.2; s.add(nb);
        const pc = pencil(M, 0.36); pc.scale.setScalar(0.45); pc.position.set(0.04, 0.01, 0.06); pc.rotation.y = 0.7; s.add(pc);
      } else if (c === 'inter') {
        [0, 1, 2].forEach((j) => { const b = block(0.15 - j * 0.01, 0.025, 0.11, nbCols[(i + j) % 6], -0.07, j * 0.026, 0); b.rotation.y = j * 0.12; s.add(b); });
        const cl = calcBox(M); cl.position.set(0.1, 0, 0.02); cl.rotation.y = -0.3; s.add(cl);
      } else if (c === 'english') {
        const nb = notebook(M, nbCols[(i + 2) % 6]); nb.position.set(-0.07, 0, 0.02); s.add(nb);
        const hp = headphones(M); hp.position.x = 0.1; s.add(hp);
        if (i % 3 === 1) { const card = plane(0.12, 0.05, new MeshStandardMaterial({ map: boardTex2('Hi, I\u2019m Ravi'), roughness: 0.8, side: DoubleSide })); card.position.set(0, 0.04, -0.09); card.rotation.x = -0.2; s.add(card); }
      } else {
        const lp = laptop(M, 0.22, 0.15, true); lp.position.set(0, 0, 0.01); s.add(lp);
        const ms = soft(0.03, 0.015, 0.045, M.offwhite, 0.15, 0, 0.04, 0.6); s.add(ms);
      }
    });
  }
  function boardTex2(text) { return tex(256, 96, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = INK; c.font = `700 34px ${HAND}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 2); }); }

  let shown = el.dataset.course || 'school', wipe = 1, first = true;
  board.material.map = boardTexs[shown]; posterMat.map = posterTexs[shown];
  return {
    group: g, spin: 0.08, still: true, shadow: false, rot: -0.38, clamp: 0.55, elev: 0.45, look: 0.42, back: 0.02, margin: 1.02, fov: 32,
    size: { w: 3.0, h: 1.5 }, center: { x: 0, z: 0.1 },
    update(t, dt, v, reduce) {
      const want = COURSES.includes(el.dataset.course) ? el.dataset.course : 'school';
      if (want !== shown) {
        if (first || reduce) { shown = want; wipe = 1; board.material.map = boardTexs[shown]; posterMat.map = posterTexs[shown]; board.material.needsUpdate = true; posterMat.needsUpdate = true; }
        else if (wipe >= 1) wipe = 0;
      }
      first = false;
      // the duster sweeps across the board; the board and poster change half way
      if (wipe < 1) {
        const before = wipe;
        wipe = Math.min(1, wipe + dt / 0.9);
        if (before < 0.5 && wipe >= 0.5) { shown = want; board.material.map = boardTexs[shown]; posterMat.map = posterTexs[shown]; board.material.needsUpdate = true; posterMat.needsUpdate = true; }
        const x = lerp(-0.7, 0.7, ease(wipe < 0.5 ? wipe * 2 : 1 - (wipe - 0.5) * 2));
        duster.position.set(x, 0.39 + Math.sin(wipe * 26) * 0.12, 0.05); duster.rotation.x = 0;
      } else { duster.position.set(0.68, 0.0, 0.055); duster.rotation.x = Math.PI / 2; }
      // props pop in and out
      let busy = wipe < 1;
      for (const [c, set] of Object.entries(props)) {
        const target = c === shown ? 1 : 0;
        set.userData.k = reduce ? target : (target > set.userData.k ? Math.min(1, set.userData.k + dt * 2.2) : Math.max(0, set.userData.k - dt * 4));
        if (set.userData.k !== target) busy = true;
        set.visible = set.userData.k > 0.001;
        set.children.forEach((s, i) => { s.scale.setScalar(tiny(backOut(MathUtils.clamp(set.userData.k * 1.6 - i * 0.06, 0, 1)))); });
      }
      gl.userData.earth.rotation.y = reduce ? 0 : t * 0.4;
      const now = new Date();
      mh.rotation.z = -(now.getMinutes() + now.getSeconds() / 60) / 60 * 6.283;
      hh.rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) / 12 * 6.283;
      M.beam.opacity = 0.12 + (reduce ? 0 : Math.sin(t * 0.5) * 0.02);
      return !reduce || busy;
    },
  };
}

/* ---------- demo class: the seedling ---------- */

function leafGeo() {
  const s = new Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.05, 0.03, 0.12, 0.06, 0.2, 0);
  s.bezierCurveTo(0.12, -0.06, 0.05, -0.03, 0, 0);
  const g = new ShapeGeometry(s, 12);
  // a little curl so it isn't flat
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x / 0.2 * Math.PI) * 0.015 + Math.abs(p.getY(i)) * 0.25); }
  g.computeVertexNormals();
  return g;
}
function wateringCan(M) {
  const g = new Group();
  const body = new Mesh(new CylinderGeometry(0.1, 0.11, 0.18, 24), std('#2fa6a0', 0.45, 0.3)); body.position.y = 0.09; g.add(body);
  g.add(cyl(0.101, 0.101, 0.01, std('#24857f', 0.45, 0.3), 0, 0.18, 0, 24));
  const spout = beam(V(0.08, 0.06, 0), V(0.26, 0.2, 0), 0.016, std('#2fa6a0', 0.45, 0.3), 10); g.add(spout);
  const rose = cyl(0.03, 0.018, 0.03, std('#24857f', 0.45, 0.3), 0.27, 0.21, 0, 12); rose.rotation.z = -0.9; g.add(rose);
  const handle = new Mesh(new TorusGeometry(0.07, 0.012, 8, 20, Math.PI), std('#24857f', 0.45, 0.3)); handle.position.set(-0.04, 0.18, 0); g.add(handle);
  g.userData.rose = V(0.29, 0.22, 0);
  return g;
}

function seedView(M, el) {
  const g = new Group();
  // a stack of three books
  const books = [
    closedBook(0.9, 0.11, 0.62, std(INK, 0.6), 'MATHS', INK, '#ffffff'),
    closedBook(0.82, 0.1, 0.58, std(RED, 0.6), 'SCIENCE', RED, '#ffffff'),
    closedBook(0.76, 0.1, 0.55, std(YEL, 0.6), 'ENGLISH', YEL, '#1d2333'),
  ];
  let y = 0;
  books.forEach((b, i) => { b.position.set((i - 1) * 0.03, y, 0); b.rotation.y = [0.04, -0.07, 0.05][i]; g.add(b); y += [0.11, 0.1, 0.1][i]; });
  // clay pot with soil
  const potY = y;
  const pot = new Group(); pot.position.set(0.05, potY, 0); g.add(pot);
  pot.add(new Mesh(lathe([[0, 0], [0.13, 0], [0.17, 0.24], [0.2, 0.25], [0.2, 0.3], [0.17, 0.3], [0, 0.3]], 32), M.clay));
  const potRim = new Mesh(new TorusGeometry(0.19, 0.012, 8, 32), M.clayDk); potRim.rotation.x = Math.PI / 2; potRim.position.y = 0.3; pot.add(potRim);
  const soil = cyl(0.165, 0.165, 0.02, M.soil, 0, 0.28, 0, 28); pot.add(soil);
  const seed = ball(0.022, std('#8a5a2b', 0.6), 0, 0.3, 0, 12); seed.scale.set(1, 0.7, 0.8); pot.add(seed);
  // the stem grows as a tube; leaves open along it
  const curve = new CatmullRomCurve3([V(0, 0.29, 0), V(0.01, 0.42, 0.005), V(-0.02, 0.56, 0), V(0.01, 0.72, 0.01), V(0, 0.82, 0)]);
  const stemGeo = new TubeGeometry(curve, 40, 0.012, 8, false);
  const stem = new Mesh(stemGeo, M.stem); pot.add(stem);
  const total = stemGeo.index.count;
  const lg = leafGeo();
  const leaves = [
    { at: 0.32, rot: 0.2, s: 0.9, d: 0.45 }, { at: 0.38, rot: Math.PI + 0.3, s: 0.85, d: 0.52 },
    { at: 0.62, rot: 1.4, s: 1.05, d: 0.62 }, { at: 0.7, rot: Math.PI + 1.6, s: 1.0, d: 0.68 },
    { at: 0.94, rot: 0.8, s: 0.7, d: 0.8 }, { at: 0.96, rot: Math.PI + 0.9, s: 0.65, d: 0.84 },
  ].map((L, i) => {
    const holder = new Group(); holder.position.copy(curve.getPoint(L.at)); holder.rotation.y = L.rot; pot.add(holder);
    const m = new Mesh(lg, i % 2 ? M.leafLt : M.leaf); m.rotation.z = 0.5; holder.add(m); L.s *= 1.5;
    return { ...L, holder, m };
  });
  // sign on a stick
  const sign = new Group(); sign.position.set(0.15, 0.28, 0.1); sign.rotation.y = -0.35; pot.add(sign);
  sign.add(cyl(0.006, 0.006, 0.3, M.woodDk, 0, 0.15, 0, 6));
  const card = plane(0.34, 0.17, new MeshStandardMaterial({ map: signTex(), roughness: 0.7, side: DoubleSide })); card.position.set(0.1, 0.33, 0.01); sign.add(card);
  // watering can and its drops
  const can = wateringCan(M); can.position.set(-0.5, potY - 0.0, 0.08); g.add(can);
  const drops = [];
  for (let i = 0; i < 10; i++) { const d = ball(0.01, std('#7fc8ff', 0.1, 0, { transparent: true, opacity: 0.8 }), 0, 0, 0, 8); d.scale.y = 1.6; d.userData.o = i / 10; g.add(d); drops.push(d); }
  // sparkles when it is done
  const sparks = [];
  for (let i = 0; i < 12; i++) { const s = ball(0.012, M.glowYel, 0, 0, 0, 6); s.userData.o = i / 12; pot.add(s); sparks.push(s); }
  // pencil on the books
  const pen = pencil(M, 0.42, M.red); pen.position.set(-0.32, y, 0.2); pen.rotation.y = 0.5; g.add(pen);

  let p = 0, last = '0';
  return {
    group: g, spin: 0.15, shadow: true, rot: -0.25, clamp: 0.6, elev: 0.3, look: 0.62, margin: 1.06, back: 0.15, size: { w: 1.3, h: 1.6 },
    update(t, dt, v, reduce) {
      const done = el.dataset.done === '1';
      if (el.dataset.done !== last) { last = el.dataset.done; p = 0; }
      p = done ? (reduce ? 1 : Math.min(1, p + dt / 4.2)) : 0;
      // 0-.25 the can pours, .2-.75 the stem grows, .4-.9 leaves open, .85-1 the sign pops up
      const pour = done ? Math.sin(seg01(p, 0, 0.3) * Math.PI) : 0;
      can.rotation.z = -pour * 0.75;
      can.position.set(lerp(-0.5, -0.36, pour), potY + pour * 0.32, 0.08);
      const rose = can.localToWorld(can.userData.rose.clone()); g.worldToLocal(rose);
      drops.forEach((d) => {
        const life = (t * 1.8 + d.userData.o) % 1;
        d.visible = pour > 0.4 && !reduce;
        d.position.set(rose.x + life * 0.12, rose.y - life * 0.3, rose.z + Math.sin(d.userData.o * 20) * 0.02);
      });
      const grow = done ? ease(seg01(p, 0.2, 0.75)) : 0;
      const n = Math.floor(grow * 40) * 8 * 6;
      stem.geometry.setDrawRange(0, Math.min(total, n));
      stem.visible = n > 0;
      seed.visible = grow < 0.1;
      leaves.forEach((L) => {
        const k = done ? seg01(p, L.d - 0.05, L.d + 0.12) : 0;
        L.holder.visible = k > 0 && grow >= L.at * 0.95;
        L.m.scale.setScalar(tiny(backOut(k) * L.s));
        L.m.rotation.z = lerp(1.3, 0.35, ease(k)) + (reduce ? 0 : Math.sin(t * 1.5 + L.rot) * 0.05);
      });
      const sk = done ? backOut(seg01(p, 0.85, 1)) : 0;
      sign.scale.setScalar(tiny(sk)); sign.visible = sk > 0.001;
      sparks.forEach((s) => {
        const life = (t * 0.5 + s.userData.o) % 1, a = s.userData.o * 6.28;
        s.visible = done && p > 0.8 && !reduce;
        s.position.set(Math.cos(a) * (0.12 + life * 0.1), 0.5 + life * 0.45, Math.sin(a) * (0.12 + life * 0.1));
        s.scale.setScalar(1 - life);
      });
      return !reduce || (done && p < 1);
    },
  };
}

function BUILD(M) {
  return {
    book: (el) => bookView(M, el),
    classroom: (el) => classroomView(M, el),
    seed: (el) => seedView(M, el),
  };
}
