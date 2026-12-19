/*
 * Bulbula Fizz (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. Cans, PET and glass bottles, the glass
 * of soda, ice, fruit slices, crates, tanks, the filling line and the shop
 * cooler are all built in code; labels are drawn on 2D canvases. There are no
 * image or model files.
 *
 * The hero flavour comes from ui.js ('heroflavour' event); the flavour bar
 * reads data-flavour on its slot ('flavourchange' event).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off the floating, bubbles, the pour loop and the
 * machines; the scene then redraws only on scroll, resize, drag or a flavour
 * change. Low-power devices get pixel ratio 1, no antialiasing, fewer bubbles
 * and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, CircleGeometry, SphereGeometry, PlaneGeometry, ConeGeometry,
  TubeGeometry, TorusGeometry, BoxGeometry, ExtrudeGeometry, ShapeGeometry, Shape,
  CatmullRomCurve3, BufferAttribute, BufferGeometry, Matrix4, Quaternion, Euler,
  Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, PMREMGenerator, DirectionalLight, HemisphereLight,
  DoubleSide, FrontSide, NeutralToneMapping,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const DISPLAY = '"Shrikhand", Georgia, serif';
const SANS = '"Sora", system-ui, sans-serif';
const INK = '#1a1631';
let HERO = 'cola';
document.addEventListener('heroflavour', (e) => { if (FLV[e.detail]) HERO = e.detail; });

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
const lathe = (pts, segs = 64) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), segs);
const tmp = new Object3D();

/* ---------- 2D canvas textures ---------- */

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Letter-spaced text drawn one character at a time (works in every browser).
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
    ? Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`800 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

function start() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !low, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const M = materials();
  const views = [];
  const build = BUILD(M);
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = build[el.dataset.view];
    if (b) views.push(makeView(el, b(), env));
  });
  if (!views.length) return;

  // Pointer position for the hero parallax (desktop only).
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!coarse) {
    window.addEventListener('pointermove', (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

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
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);

    resize();
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    let moving = false;
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W || r.width < 2 || r.height < 2) continue;
      v.rect = r;
      if (v.update(t, dt, pointer)) moving = true;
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
  document.addEventListener('flavourchange', request);
  document.addEventListener('heroflavour', request);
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
  scene.environmentIntensity = 0.75;
  scene.add(new HemisphereLight(0xfffaf0, 0x3a5070, 0.8));
  const key = new DirectionalLight(0xfff1d6, 1.5);
  key.position.set(2.5, 4, 3);
  scene.add(key);

  const pivot = new Group();
  scene.add(pivot);
  const obj = model.group;
  pivot.add(obj);

  // Centre the model and stand it on y = 0.
  const box = new Box3().setFromObject(obj);
  const c = box.getCenter(new Vector3());
  if (!model.size) { obj.position.x -= c.x; obj.position.z -= c.z; }
  obj.position.y -= box.min.y;
  const size = box.getSize(new Vector3());
  const wide = model.size ? model.size.w : Math.max(size.x, size.z);
  if (model.size) size.y = model.size.h;
  if (!model.noShadow) scene.add(contactShadow(wide * 1.15));

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.1, 60);
  const v = {
    el, scene, camera, pivot, model, rect: null,
    size: { w: wide, h: size.y }, aspect: 0,
    rot: model.rot || 0, vel: 0, hover: 0, hoverT: 0,
    phase: Math.random() * 6.28, drag: null, request: () => {},
  };

  function fit(aspect, ox = 0, oy = 0) {
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const m = model.margin || 1.18;
    const d = Math.max((v.size.h / 2) * m / tan, (v.size.w / 2) * m / (tan * aspect)) + v.size.w * 0.45;
    const cy = v.size.h * 0.5;
    camera.aspect = aspect;
    camera.position.set(ox * d * 0.12, cy + d * (model.elev ?? 0.22) + oy * d * 0.05, d);
    camera.lookAt(0, cy * 0.92, 0);
    camera.updateProjectionMatrix();
  }

  v.update = (t, dt, pointer) => {
    const aspect = v.rect.width / v.rect.height;
    if (model.update && model.full) {
      fit(aspect, reduce ? 0 : pointer.x, reduce ? 0 : pointer.y);
      return model.update(t, dt, v, reduce, pointer);
    }
    if (aspect !== v.aspect) { v.aspect = aspect; fit(aspect); }
    v.hover += (v.hoverT - v.hover) * Math.min(1, dt * 5);
    if (!v.drag) {
      v.rot += v.vel * dt;
      v.vel *= Math.pow(0.04, dt);
      if (!reduce) v.rot += (model.spin ?? 0.35) * (1 + v.hover * 2.2) * dt;
    }
    // Views that only make sense from the front (the field wheel) swing
    // gently and spring back instead of turning all the way round.
    if (model.clamp) {
      const lim = model.clamp;
      if (Math.abs(v.rot) > lim) { v.rot = MathUtils.clamp(v.rot, -lim, lim); v.vel = 0; }
      if (!v.drag) v.rot += ((model.rot || 0) - v.rot) * Math.min(1, dt * 0.8);
    }
    const sway = model.sway && !reduce ? Math.sin(t * 0.45 + v.phase) * model.sway : 0;
    pivot.rotation.y = v.rot + sway;
    pivot.position.y = (reduce || model.still ? 0 : Math.sin(t * 1.3 + v.phase) * 0.03) + v.hover * 0.06;
    if (model.update) model.update(t, dt, v, reduce);
    return Math.abs(v.vel) > 0.01 || !!v.drag;
  };

  // Drag to turn (horizontal); vertical swipes still scroll the page.
  if (!model.full) {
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
      const dx = e.clientX - v.drag.x;
      const step = dx * 0.012;
      v.rot += step;
      v.drag.speed = step / Math.max(0.008, (now - v.drag.t) / 1000);
      v.drag.x = e.clientX; v.drag.t = now;
      v.request();
    });
    const end = () => {
      if (!v.drag) return;
      v.vel = MathUtils.clamp(v.drag.speed, -8, 8);
      v.drag = null;
      v.request();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    const card = el.closest('.card') || el.closest('article') || el.closest('li') || el;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
    card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  }
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(15,37,64,0.42)');
    grd.addColorStop(0.45, 'rgba(15,37,64,0.16)');
    grd.addColorStop(1, 'rgba(15,37,64,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(size, size * 0.8),
    new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}


const mat4 = (p, r, s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));
const V = (x, y, z) => new Vector3(x, y, z);

function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  return geo;
}
// A tube along points whose radius goes from r0 to r1.
function tube(points, r0, r1, hex, TS = 24, RS = 8) {
  const curve = new CatmullRomCurve3(points);
  const geo = new TubeGeometry(curve, TS, 1, RS, false);
  const p = geo.attributes.position; const c = new Vector3(), v = new Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS; curve.getPointAt(t, c);
    const r = MathUtils.lerp(r0, r1, t);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r);
      p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  geo.computeVertexNormals();
  return paint(geo, hex);
}

// A flat ribbon of n segments. shapeStrip() moves it each frame.
function strip(n) {
  const g = new BufferGeometry();
  const pos = new Float32Array((n + 1) * 6), uv = new Float32Array((n + 1) * 4), idx = [];
  for (let i = 0; i <= n; i++) {
    uv.set([i / n, 0, i / n, 1], i * 4);
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.n = n;
  return g;
}
const _c = new Vector3(), _s = new Vector3(), _t = new Vector3(), _r = new Vector3();
function shapeStrip(g, fn) {
  const p = g.attributes.position, n = g.userData.n;
  for (let i = 0; i <= n; i++) {
    fn(i / n, _c, _s);
    p.setXYZ(i * 2, _c.x - _s.x, _c.y - _s.y, _c.z - _s.z);
    p.setXYZ(i * 2 + 1, _c.x + _s.x, _c.y + _s.y, _c.z + _s.z);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

/* ---------- flavours ---------- */

// c = label colour, a = accent, l = liquid colour, op = liquid opacity.
const FLV = {
  cola: { c: '#d7263d', a: '#ffd166', l: '#4a1a0c', op: 0.94, name: 'COLA', sub: 'Classic' },
  nimbu: { c: '#5fb83a', a: '#f4ff9a', l: '#dff2a0', op: 0.6, name: 'NIMBU', sub: 'Lemon-Lime' },
  orange: { c: '#ff6b00', a: '#fff0a8', l: '#ff8a1f', op: 0.88, name: 'ORANGE', sub: 'Burst' },
  jeera: { c: '#7a4bb0', a: '#ffcf56', l: '#a87b3d', op: 0.86, name: 'JEERA', sub: 'Masala Soda' },
  kalakhatta: { c: '#8e2a8c', a: '#ff5ca8', l: '#5a1048', op: 0.92, name: 'KALA KHATTA', sub: 'Sweet & Sour' },
  mango: { c: '#f5a400', a: '#2bb673', l: '#ffc21a', op: 0.92, name: 'MANGO', sub: 'Fizz' },
  lychee: { c: '#ff5c93', a: '#ffffff', l: '#fde7ef', op: 0.55, name: 'LYCHEE', sub: 'Pop' },
  soda: { c: '#1f9be0', a: '#ffffff', l: '#e6f6ff', op: 0.32, name: 'CLUB SODA', sub: 'Plain fizz' },
};
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// Swap a flavour with a full spin, changing the label when it faces away.
function swapper(apply, id0) {
  let cur = id0, next = null, k = 1;
  apply(id0);
  return {
    want(id) { if (id !== cur && id !== next && FLV[id]) { next = id; k = 0; } },
    step(dt, reduced) {
      if (next === null) return 0;
      if (reduced) { apply(next); cur = next; next = null; return 0; }
      const b = k; k = Math.min(1, k + dt / 0.75);
      if (b < 0.5 && k >= 0.5) { apply(next); cur = next; }
      if (k >= 1) { next = null; return 0; }
      return ease(k) * Math.PI * 2;
    },
    busy() { return next !== null; },
  };
}

/* ---------- labels ---------- */

const LT = {};
function fitText(g, text, font, max, px) {
  let s = px;
  g.font = font.replace('#', s);
  while (g.measureText(text).width > max && s > 10) { s -= 2; g.font = font.replace('#', s); }
  return s;
}
// Wraps round a cylinder: the middle of the image faces the front.
function labelTex(id, kind = 'can') {
  const key = id + kind;
  if (LT[key]) return LT[key];
  const f = FLV[id];
  const W = 1024, H = kind === 'can' ? 512 : 180;
  LT[key] = tex(W, H, (g) => {
    g.fillStyle = f.c; g.fillRect(0, 0, W, H);
    // Wavy accent band.
    g.fillStyle = f.a;
    g.beginPath();
    const y0 = kind === 'can' ? H * 0.6 : H * 0.62, amp = kind === 'can' ? 26 : 12;
    g.moveTo(0, y0);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 + Math.sin((x / W) * Math.PI * 6) * amp);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.beginPath();
    g.moveTo(0, y0 + amp * 1.6);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, y0 + amp * 1.6 + Math.sin((x / W) * Math.PI * 6 + 1) * amp * 0.7);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    // Bubbles.
    const r = rng(id.length * 7 + (kind === 'can' ? 1 : 2));
    for (let i = 0; i < (kind === 'can' ? 46 : 26); i++) {
      const bx = r() * W, by = r() * H * 0.55, br = 4 + r() * (kind === 'can' ? 18 : 9);
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 3;
      g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.stroke();
    }
    const dark = lum(f.a) > 0.8 && lum(f.c) > 0.6;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const drawSet = (cx) => {
      if (kind === 'can') {
        const s = fitText(g, 'Bulbula', `400 #px ${DISPLAY}`, 380, 120);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillText('Bulbula', cx + 5, 205 + 6);
        g.fillStyle = '#ffffff'; g.fillText('Bulbula', cx, 205);
        fitText(g, f.name, `800 #px ${SANS}`, 400, 66);
        g.fillStyle = dark ? INK : '#ffffff';
        g.fillText(f.name, cx, 282);
        g.font = `700 30px ${SANS}`;
        g.fillStyle = lum(f.a) > 0.6 ? INK : '#ffffff';
        g.fillText(f.sub.toUpperCase(), cx, y0 + 70);
        void s;
      } else {
        fitText(g, 'Bulbula', `400 #px ${DISPLAY}`, 200, 72);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillText('Bulbula', cx - 118 + 3, 102 + 4);
        g.fillStyle = '#ffffff'; g.fillText('Bulbula', cx - 118, 102);
        fitText(g, f.name, `800 #px ${SANS}`, 210, 44);
        g.fillStyle = dark ? INK : '#ffffff';
        g.fillText(f.name, cx + 125, 96);
      }
    };
    drawSet(W / 2);
    drawSet(0); drawSet(W);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(0, 0, W, kind === 'can' ? 10 : 6);
    g.fillRect(0, H - (kind === 'can' ? 10 : 6), W, kind === 'can' ? 10 : 6);
  });
  return LT[key];
}
const lum = (hex) => { const c = new Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

/* ---------- materials ---------- */

function materials() {
  const phys = (o) => new MeshPhysicalMaterial(o);
  const std = (o) => new MeshStandardMaterial(o);
  const kraft = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#c98a4b'; g.fillRect(0, 0, w, h);
    const r = rng(4);
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '90,50,15' : '240,200,150'},${r() * 0.18})`; g.fillRect(r() * w, r() * h, 2 + r() * 4, 1); }
  });
  const stripe = tex(64, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) { g.fillStyle = (y / 32) % 2 ? '#ffffff' : '#ff5a36'; g.fillRect(0, y, w, 32); }
  });
  stripe.wrapS = stripe.wrapT = RepeatWrapping;
  const belt = tex(64, 64, (g, w, h) => {
    g.fillStyle = '#2b3542'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b4756'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h);
  });
  belt.wrapS = belt.wrapT = RepeatWrapping;
  return {
    vc: phys({ vertexColors: true, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    alu: phys({ color: 0xdfe4ea, metalness: 1, roughness: 0.22 }),
    steel: phys({ color: 0xc9ced4, metalness: 0.9, roughness: 0.28 }),
    dark: phys({ color: 0x2b3542, roughness: 0.5, clearcoat: 0.4 }),
    kraft: std({ map: kraft, roughness: 0.9, side: DoubleSide }),
    white: phys({ color: 0xfdfbf7, roughness: 0.5, clearcoat: 0.4 }),
    black: new MeshBasicMaterial({ color: 0x15100c }),
    straw: phys({ map: stripe, roughness: 0.4, clearcoat: 0.6 }),
    belt: std({ map: belt, roughness: 0.7 }),
    // Clear plastic and glass: drawn after the liquid, without depth writes.
    pet: phys({ color: 0xeaf7ff, transparent: true, opacity: 0.22, roughness: 0.04, clearcoat: 1, metalness: 0, depthWrite: false }),
    glass: phys({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.03, clearcoat: 1, depthWrite: false, side: DoubleSide }),
    greenGlass: phys({ color: 0xa9e3c0, transparent: true, opacity: 0.38, roughness: 0.05, clearcoat: 1, depthWrite: false }),
    ice: phys({ color: 0xe8fbff, transparent: true, opacity: 0.55, roughness: 0.12, clearcoat: 1, depthWrite: false }),
    bubble: phys({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1, clearcoat: 1, depthWrite: false }),
    gloss: (hex) => phys({ color: hex, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15 }),
    liquid: (hex, op) => phys({ color: hex, transparent: true, opacity: op, roughness: 0.12, clearcoat: 0.6, depthWrite: false }),
    label: (map) => phys({ map, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }),
    paper: (map) => phys({ map, roughness: 0.5, clearcoat: 0.5, side: DoubleSide }),
  };
}
const BODY = {};
function labelMat(M, id, kind = 'can') { const k = id + kind; return (BODY[k] ||= M.label(labelTex(id, kind))); }

/* ---------- drinks ---------- */

// A 250 ml can standing on y = 0, about 1.23 tall. open(k) lifts the tab.
function can(M, id, own = false) {
  const g = new Group();
  const R = 0.33;
  const bot = new Mesh(lathe([[0, 0.03], [0.2, 0.0], [0.27, 0.005], [0.31, 0.03], [R, 0.08]], 48), M.alu);
  const mat = own ? M.label(labelTex(id)) : labelMat(M, id);
  const body = new Mesh(new CylinderGeometry(R, R, 1.0, 64, 1, true, -Math.PI, Math.PI * 2), mat);
  body.position.y = 0.58;
  const top = new Mesh(lathe([[R, 1.08], [0.315, 1.15], [0.275, 1.2], [0.28, 1.225], [0.27, 1.235], [0.255, 1.22], [0, 1.21]], 48), M.alu);
  g.add(bot, body, top);
  const hole = new Mesh(new CircleGeometry(0.075, 24), M.black);
  hole.rotation.x = -Math.PI / 2; hole.scale.set(1, 0.7, 1);
  hole.position.set(0, 1.213, 0.13);
  hole.visible = false;
  const tab = new Group();
  tab.position.set(0, 1.218, 0.02);
  const plate = new Mesh(new BoxGeometry(0.09, 0.012, 0.2), M.alu);
  plate.position.z = 0.03;
  const ring = new Mesh(new TorusGeometry(0.045, 0.012, 8, 20), M.alu);
  ring.rotation.x = Math.PI / 2; ring.position.z = -0.06;
  tab.add(plate, ring);
  g.add(hole, tab);
  return {
    group: g, body, mat,
    open(k) { tab.rotation.x = -k * 1.2; hole.visible = k > 0.25; },
    set(fid) { if (own) { mat.map = labelTex(fid); mat.needsUpdate = true; } },
    mouth: new Vector3(0, 1.22, 0.13),
  };
}

// The liquid shape inside a lathe profile, cut at height h.
function liquidProfile(prof, h, inset = 0.93) {
  const out = [];
  for (let i = 0; i < prof.length; i++) {
    const [x, y] = prof[i];
    if (y >= h) {
      const [x0, y0] = prof[i - 1];
      out.push([MathUtils.lerp(x0, x, (h - y0) / (y - y0)) * inset, h]);
      break;
    }
    out.push([x * inset, Math.max(0.015, y)]);
  }
  out.push([0, h]);
  return out;
}

const PET_P = [[0, 0.02], [0.22, 0.0], [0.3, 0.03], [0.33, 0.12], [0.33, 0.55], [0.305, 0.6], [0.305, 0.66], [0.33, 0.72], [0.33, 1.06], [0.3, 1.2], [0.22, 1.37], [0.145, 1.5], [0.125, 1.56], [0.125, 1.64]];
// A 600 ml PET bottle, about 1.77 tall at scale 1.
function pet(M, id, opts = {}) {
  const g = new Group();
  const fill = opts.fill ?? 1.3;
  const f = FLV[id];
  const liqMat = M.liquid(f.l, f.op);
  const liq = new Mesh(lathe(liquidProfile(PET_P, fill), 40), liqMat);
  liq.renderOrder = 1;
  const shell = new Mesh(lathe(PET_P, 48), M.pet);
  shell.renderOrder = 3;
  const lmat = opts.own ? M.label(labelTex(id, 'band')) : labelMat(M, id, 'band');
  const band = new Mesh(new CylinderGeometry(0.336, 0.336, 0.3, 64, 1, true, -Math.PI, Math.PI * 2), lmat);
  band.position.y = 0.89;
  const capMat = M.gloss(f.c);
  const cap = new Mesh(new CylinderGeometry(0.14, 0.14, 0.13, 28), capMat);
  cap.position.y = 1.7;
  const neckRing = new Mesh(new TorusGeometry(0.15, 0.018, 8, 28), M.pet);
  neckRing.rotation.x = Math.PI / 2; neckRing.position.y = 1.6;
  g.add(liq, band, cap, neckRing, shell);
  // Bubbles rising inside.
  let bub = null, seeds = [];
  if (opts.bubbles) {
    const n = low ? 10 : 22;
    bub = new InstancedMesh(new SphereGeometry(1, 10, 8), M.bubble, n);
    bub.renderOrder = 2;
    const r = rng(opts.seed || 3);
    for (let i = 0; i < n; i++) seeds.push({ a: r() * 6.28, rr: r() * 0.22, s: r(), sp: 0.15 + r() * 0.25, sz: 0.012 + r() * 0.02 });
    g.add(bub);
  }
  const api = {
    group: g, liq, cap,
    set(fid) {
      const q = FLV[fid];
      liqMat.color.set(q.l); liqMat.opacity = q.op;
      capMat.color.set(q.c);
      if (opts.own) { lmat.map = labelTex(fid, 'band'); lmat.needsUpdate = true; }
    },
    tick(t) {
      if (!bub) return;
      seeds.forEach((b, i) => {
        const y = 0.08 + ((b.s + t * b.sp) % 1) * (fill - 0.12);
        const rad = Math.min(b.rr, 0.29);
        tmp.position.set(Math.cos(b.a + t * 0.3) * rad, y, Math.sin(b.a + t * 0.3) * rad);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(b.sz);
        tmp.updateMatrix();
        bub.setMatrixAt(i, tmp.matrix);
      });
      bub.instanceMatrix.needsUpdate = true;
    },
  };
  api.tick(0);
  return api;
}

const GB_P = [[0, 0.02], [0.19, 0.0], [0.225, 0.03], [0.235, 0.1], [0.235, 0.6], [0.22, 0.7], [0.16, 0.86], [0.11, 1.0], [0.095, 1.14], [0.105, 1.2], [0.1, 1.24]];
// A 300 ml returnable glass bottle with a crown cap, about 1.28 tall.
function glassBottle(M, id) {
  const g = new Group();
  const f = FLV[id];
  const liq = new Mesh(lathe(liquidProfile(GB_P, 1.0, 0.9), 32), M.liquid(f.l, Math.min(0.95, f.op + 0.08)));
  liq.renderOrder = 1;
  const shell = new Mesh(lathe(GB_P, 40), M.greenGlass);
  shell.renderOrder = 3;
  const lab = new Mesh(new CylinderGeometry(0.239, 0.239, 0.24, 48, 1, true, -Math.PI * 0.6, Math.PI * 1.2), M.paper(labelTex(id, 'band')));
  lab.position.y = 0.36;
  const crown = new Mesh(new CylinderGeometry(0.112, 0.118, 0.05, 18), M.gloss(f.c));
  crown.position.y = 1.265;
  g.add(liq, lab, crown, shell);
  return { group: g };
}

// A round slice of citrus.
const SL = {};
function slice(M, kind, r = 0.26) {
  const col = { lemon: ['#ffe14d', '#f2c500', '#fff6b8'], lime: ['#a7e35a', '#3f9e22', '#e8ffc4'], orange: ['#ff9a2e', '#ff7300', '#ffd9a6'] }[kind];
  SL[kind] ||= {
    face: phys2(tex(256, 256, (g, w) => {
      const c = w / 2;
      g.fillStyle = col[1]; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
      g.fillStyle = col[2]; g.beginPath(); g.arc(c, c, c * 0.9, 0, 7); g.fill();
      for (let i = 0; i < 10; i++) {
        const a0 = (i / 10) * Math.PI * 2 + 0.04, a1 = ((i + 1) / 10) * Math.PI * 2 - 0.04;
        g.fillStyle = col[0];
        g.beginPath(); g.moveTo(c + Math.cos((a0 + a1) / 2) * 8, c + Math.sin((a0 + a1) / 2) * 8);
        g.arc(c, c, c * 0.82, a0, a1); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 30; i++) { const a = i * 2.3, rr = 30 + (i * 37) % 70; g.beginPath(); g.ellipse(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 5, 2, a, 0, 7); g.fill(); }
    })),
    rind: new MeshPhysicalMaterial({ color: col[1], roughness: 0.5, clearcoat: 0.5 }),
  };
  const m = new Mesh(new CylinderGeometry(r, r, 0.05, 40), [SL[kind].rind, SL[kind].face, SL[kind].face]);
  return m;
}
function phys2(map) { return new MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.8, transparent: true, opacity: 0.95 }); }

function iceCube(M, s = 0.17) {
  return new Mesh(new RoundedBoxGeometry(s, s, s, 3, s * 0.18), M.ice);
}

// Bubbles that rise through a box and start again at the bottom.
function riser(M, n, box, seed, size = [0.02, 0.06]) {
  const mesh = new InstancedMesh(new SphereGeometry(1, 12, 8), M.bubble, n);
  mesh.renderOrder = 4;
  const r = rng(seed);
  const b = Array.from({ length: n }, () => ({ x: r(), z: r(), s: r(), sp: 0.08 + r() * 0.14, sz: MathUtils.lerp(size[0], size[1], r()), w: r() * 6.28 }));
  const tick = (t) => {
    b.forEach((q, i) => {
      const k = (q.s + t * q.sp) % 1;
      tmp.position.set(
        MathUtils.lerp(box[0], box[1], q.x) + Math.sin(t * 1.5 + q.w) * 0.05,
        MathUtils.lerp(box[2], box[3], k),
        MathUtils.lerp(box[4], box[5], q.z));
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(q.sz * Math.min(1, k * 8) * Math.min(1, (1 - k) * 8));
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  tick(0);
  return { mesh, tick };
}

/* ---------- hero: a can that tips and pours into a glass ---------- */

function hero(M) {
  const g = new Group();
  // Coaster.
  const coaster = new Mesh(new CylinderGeometry(1.2, 1.24, 0.12, 96), M.white);
  coaster.position.y = 0.06;
  const rimMat = M.gloss(FLV.cola.c);
  const rim = new Mesh(new TorusGeometry(1.22, 0.05, 12, 96), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.12;
  g.add(coaster, rim, contactShadow(3.1));

  // The glass.
  const GX = 0.7, GY = 0.12;
  const glassG = new Group();
  glassG.position.set(GX, GY, 0.1);
  g.add(glassG);
  const glassProf = [[0, 0], [0.3, 0], [0.32, 0.02], [0.41, 0.98], [0.39, 0.98], [0.3, 0.06], [0, 0.06]];
  const glass = new Mesh(lathe(glassProf, 64), M.glass);
  glass.renderOrder = 3;
  const liqMat = M.liquid(FLV.cola.l, FLV.cola.op);
  const liq = new Mesh(new BufferGeometry(), liqMat);
  liq.renderOrder = 1;
  glassG.add(liq, glass);
  const inner = (y) => 0.298 + 0.09 * (y - 0.06) / 0.92;
  let lvl = -1;
  const setLevel = (h) => {
    if (Math.abs(h - lvl) < 0.004) return;
    lvl = h;
    liq.geometry.dispose();
    liq.geometry = new CylinderGeometry(inner(h) - 0.004, inner(0.06) - 0.004, h - 0.06, 48);
    liq.geometry.translate(0, 0.06 + (h - 0.06) / 2, 0);
  };
  const ices = [0, 1, 2].map((i) => { const c = iceCube(M, 0.19); c.renderOrder = 2; glassG.add(c); return c; });
  const straw = new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0.05, 0.1, 0), V(0.12, 0.9, -0.05), V(0.18, 1.25, -0.08), V(0.32, 1.38, -0.1)]), 24, 0.028, 10), M.straw);
  M.straw.map.repeat.set(1, 6);
  glassG.add(straw);
  const glassFizz = riser(M, low ? 12 : 26, [-0.24, 0.24, 0.1, 0.8, -0.22, 0.22], 11, [0.012, 0.03]);
  glassG.add(glassFizz.mesh);

  // The can floats, tips and pours.
  const c = can(M, 'cola', true);
  const canOuter = new Group();
  const canInner = new Group();
  c.group.position.y = -0.615;
  canInner.add(c.group);
  canInner.scale.setScalar(1.3);
  canOuter.add(canInner);
  g.add(canOuter);
  const sw = swapper((id) => {
    c.set(id);
    rimMat.color.set(FLV[id].c);
  }, 'cola');
  const liqTarget = new Color(FLV.cola.l);
  let opT = FLV.cola.op;

  // Pour stream and its splash.
  const streamMat = M.liquid(FLV.cola.l, 0.9);
  const stream = new Mesh(new CylinderGeometry(0.035, 0.03, 1, 12, 1, true), streamMat);
  stream.renderOrder = 2;
  const splash = new Mesh(new TorusGeometry(0.09, 0.025, 8, 24), streamMat);
  splash.rotation.x = Math.PI / 2;
  glassG.add(splash);
  g.add(stream);

  // Burst of fizz from the can mouth.
  const N = low ? 14 : 30;
  const burst = new InstancedMesh(new SphereGeometry(1, 10, 8), M.bubble, N);
  burst.renderOrder = 4;
  const br = rng(21);
  const bs = Array.from({ length: N }, () => ({ s: br(), a: br() * 6.28, sp: 0.5 + br() * 0.7, sz: 0.015 + br() * 0.035 }));
  g.add(burst);

  // Floating slices and ice around the scene.
  const floats = [];
  const fr = rng(5);
  const kinds = ['lemon', 'orange', 'lime', 'orange', 'lemon', 'lime'];
  kinds.forEach((k, i) => {
    const m = slice(M, k, 0.2 + fr() * 0.08);
    g.add(m);
    floats.push({ m, a: (i / kinds.length) * Math.PI * 2 + 0.3, r: 1.45 + fr() * 0.25, y: 0.8 + fr() * 1.7, ph: fr() * 6.28, rs: fr() });
  });
  for (let i = 0; i < 4; i++) {
    const m = iceCube(M, 0.17 + fr() * 0.06);
    m.renderOrder = 2;
    g.add(m);
    floats.push({ m, a: i * 1.6 + 1, r: 1.3 + fr() * 0.3, y: 1.0 + fr() * 1.5, ph: fr() * 6.28, rs: fr(), ice: true });
  }
  const back = riser(M, low ? 14 : 34, [-2.2, 2.2, 0.2, 3.9, -1.6, -0.9], 31, [0.03, 0.09]);
  g.add(back.mesh);

  const C0 = V(-0.62, 1.85, 0.25), C1 = V(0.03, 1.82, 0.25);
  const TH0 = 0.22, TH1 = -2.1;
  const mouth = new Vector3();
  let pour = 0, openK = 0, fillAmt = 0, auto = 0;

  const place = (t, dt, reduced, pr) => {
    const want = Math.max(smooth(0.2, 0.85, pr), auto);
    pour += (want - pour) * (reduced ? 1 : Math.min(1, dt * 4));
    const k = ease(pour);
    const bob = reduced ? 0 : Math.sin(t * 1.4) * 0.06 * (1 - k);
    canOuter.position.lerpVectors(C0, C1, k).y += bob;
    canOuter.rotation.z = MathUtils.lerp(TH0, TH1, k) + (reduced ? 0 : Math.sin(t * 0.9) * 0.05 * (1 - k));
    canOuter.rotation.x = MathUtils.lerp(-0.12, 0.05, k);
    openK += (Math.max(smooth(0.04, 0.22, pr), smooth(0.2, 0.5, pour)) - openK) * (reduced ? 1 : Math.min(1, dt * 6));
    c.open(openK);
    // Mouth position in the scene.
    g.updateMatrixWorld(true);
    mouth.copy(c.mouth); c.group.localToWorld(mouth); g.worldToLocal(mouth);
    const pouring = k > 0.82 && openK > 0.5;
    if (reduced) fillAmt = smooth(0.45, 1, pr);
    else fillAmt = MathUtils.clamp(fillAmt + (pouring ? dt * 0.45 : -dt * 0.1), smooth(0.45, 1, pr), 1);
    const lv = 0.4 + 0.46 * fillAmt;
    setLevel(lv);
    const surf = GY + lv;
    stream.visible = pouring;
    splash.visible = pouring;
    if (pouring) {
      const top = mouth.y - 0.02, len = Math.max(0.05, top - surf);
      stream.position.set(mouth.x, surf + len / 2, mouth.z);
      stream.scale.set(1 + (reduced ? 0 : Math.sin(t * 20) * 0.12), len, 1);
      splash.position.set(mouth.x - GX, lv + 0.01, mouth.z - 0.1);
      const s = 1 + (reduced ? 0 : Math.sin(t * 9) * 0.25);
      splash.scale.set(s, s, 1);
    }
    ices.forEach((m, i) => {
      const a = i * 2.1 + (reduced ? 0 : t * 0.2);
      m.position.set(Math.cos(a) * 0.13, lv - 0.05 + (reduced ? 0 : Math.sin(t * 1.7 + i) * 0.015), Math.sin(a) * 0.13);
      m.rotation.set(0.3 + i, a, 0.2 * i);
    });
    // Burst: bubbles leave the open can and rise.
    bs.forEach((b, i) => {
      const q = (b.s + t * b.sp * 0.5) % 1;
      const on = openK > 0.3 && !reduced;
      tmp.position.set(mouth.x + Math.cos(b.a) * q * 0.35, mouth.y + q * 1.2 * (1 - k * 0.6), mouth.z + Math.sin(b.a) * q * 0.25);
      tmp.scale.setScalar(on ? b.sz * (1 - q) * 1.6 : 0.0001);
      tmp.updateMatrix();
      burst.setMatrixAt(i, tmp.matrix);
    });
    burst.instanceMatrix.needsUpdate = true;
    floats.forEach((f) => {
      const a = f.a + (reduced ? 0 : t * 0.12);
      f.m.position.set(Math.cos(a) * f.r, f.y + (reduced ? 0 : Math.sin(t * 0.8 + f.ph) * 0.12), Math.sin(a) * f.r * 0.55 - 0.2);
      f.m.rotation.set(1.2 + (reduced ? 0 : Math.sin(t * 0.6 + f.ph) * 0.4), f.ph + (reduced ? 0 : t * 0.3 * f.rs), 0.4);
    });
  };

  let spinBase = 0, since = 0, last = 'cola';
  return {
    group: g, full: true, fov: 30, margin: 1.0, elev: 0.16, size: { w: 3.6, h: 3.7 }, noShadow: true,
    update(t, dt, v, reduced) {
      const pr = MathUtils.clamp(window.scrollY / Math.max(220, v.rect.height * 0.5), 0, 1);
      if (HERO !== last) { last = HERO; since = t; }
      // Each flavour: spin in, tip and pour, then float back.
      const e = t - since;
      auto = reduced ? 0 : smooth(1.2, 2.1, e) * (1 - smooth(3.4, 4.3, e));
      sw.want(HERO);
      const extra = sw.step(dt, reduced);
      if (!reduced) spinBase += dt * 0.4 * (1 - pour);
      canInner.rotation.y = -0.5 + Math.sin(spinBase) * 0.5 * (1 - pour) + extra;
      const f = FLV[HERO];
      liqTarget.set(f.l); opT = f.op;
      const kk = reduced ? 1 : Math.min(1, dt * 2.5);
      liqMat.color.lerp(liqTarget, kk); liqMat.opacity += (opT - liqMat.opacity) * kk;
      streamMat.color.copy(liqMat.color); streamMat.opacity = Math.max(0.55, liqMat.opacity);
      v.pivot.rotation.y = reduced ? -0.15 : -0.15 + Math.sin(t * 0.2) * 0.08;
      place(t, dt, reduced, pr);
      if (!reduced) { glassFizz.tick(t); back.tick(t); }
      return sw.busy() || Math.abs(smooth(0.2, 0.85, pr) - pour) > 0.002;
    },
  };
}

/* ---------- flavour bar: a bottle and a can that change flavour ---------- */

function stage(M, R, hex) {
  const g = new Group();
  const top = M.gloss(hex);
  const d = new Mesh(new CylinderGeometry(R, R * 1.02, 0.12, 96), top);
  d.position.y = 0.06;
  const rim = new Mesh(new TorusGeometry(R + 0.005, 0.03, 10, 96), M.white);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.12;
  g.add(d, rim);
  return { group: g, mat: top };
}

function barView(M) {
  const g = new Group();
  const st = stage(M, 1.25, FLV.cola.c);
  g.add(st.group);
  const b = pet(M, 'cola', { own: true, bubbles: true, seed: 7 });
  b.group.scale.setScalar(1.18);
  const bWrap = new Group(); bWrap.position.set(-0.38, 0.12, 0); bWrap.add(b.group);
  const c = can(M, 'cola', true);
  const cWrap = new Group(); cWrap.position.set(0.52, 0.12, 0.25); cWrap.rotation.y = -0.4; cWrap.add(c.group);
  g.add(bWrap, cWrap);
  const icePieces = [];
  for (let i = 0; i < 3; i++) {
    const m = iceCube(M, 0.18);
    m.position.set(0.2 + i * 0.28, 0.21, 0.82 - (i % 2) * 0.12);
    m.rotation.set(0.1, i * 0.7, 0.05);
    g.add(m); icePieces.push(m);
  }
  const garnish = { lemon: slice(M, 'lemon', 0.22), orange: slice(M, 'orange', 0.22), lime: slice(M, 'lime', 0.22) };
  Object.values(garnish).forEach((m) => { m.position.set(-0.85, 0.16, 0.7); m.rotation.set(0.12, 0, 0.1); m.visible = false; g.add(m); });
  const GARN = { nimbu: 'lime', orange: 'orange', soda: 'lemon', jeera: 'lime', lychee: 'lemon' };
  const fizz = riser(M, low ? 10 : 20, [-1.0, 1.0, 0.3, 2.6, -0.6, 0.2], 17, [0.02, 0.05]);
  g.add(fizz.mesh);
  const target = new Color(FLV.cola.c);
  const sw = swapper((id) => {
    b.set(id); c.set(id);
    Object.entries(garnish).forEach(([k, m]) => { m.visible = GARN[id] === k; });
  }, 'cola');
  let el = null;
  return {
    group: g, fov: 30, margin: 1.08, elev: 0.16, spin: 0.25, sway: 0.25,
    update(t, dt, v, reduced) {
      el ||= v.el;
      const id = el.dataset.flavour || 'cola';
      sw.want(id);
      const e = sw.step(dt, reduced);
      bWrap.rotation.y = e;
      cWrap.rotation.y = -0.4 - e;
      target.set(FLV[id].c);
      st.mat.color.lerp(target, reduced ? 1 : Math.min(1, dt * 4));
      if (!reduced) { b.tick(t); fizz.tick(t); }
    },
  };
}

/* ---------- pack sizes ---------- */

function packCan(M) {
  const g = new Group();
  const tray = new Mesh(new RoundedBoxGeometry(2.25, 0.16, 0.9, 2, 0.03), M.kraft);
  tray.position.y = 0.08;
  g.add(tray);
  [['cola', -0.72, 0], ['orange', 0, 0.05], ['nimbu', 0.72, 0]].forEach(([id, x, z], i) => {
    const c = can(M, id);
    c.group.position.set(x, 0.16, z);
    c.group.rotation.y = -0.3 + i * 0.3;
    g.add(c.group);
  });
  return { group: g, fov: 28, margin: 1.12, elev: 0.18 };
}

function crate(M) {
  const g = new Group();
  const red = M.gloss(0xe0372d);
  const W = 1.5, D = 1.0, H = 0.62, T = 0.06;
  const bottom = new Mesh(new BoxGeometry(W, T, D), red); bottom.position.y = T / 2;
  g.add(bottom);
  [[0, D / 2, W, T], [0, -D / 2, W, T]].forEach(([x, z, w, d]) => {
    const m = new Mesh(new RoundedBoxGeometry(w, H, d, 2, 0.02), red); m.position.set(x, H / 2, z); g.add(m);
  });
  [[W / 2, 0], [-W / 2, 0]].forEach(([x, z]) => {
    const m = new Mesh(new RoundedBoxGeometry(T, H, D, 2, 0.02), red); m.position.set(x, H / 2, z); g.add(m);
    const hole = new Mesh(new RoundedBoxGeometry(T + 0.01, 0.1, 0.36, 2, 0.04), M.dark); hole.position.set(x, H - 0.14, z); g.add(hole);
  });
  // Dividers.
  for (let i = 1; i < 3; i++) { const m = new Mesh(new BoxGeometry(0.025, H * 0.7, D), red); m.position.set(-W / 2 + (W / 3) * i, H * 0.35, 0); g.add(m); }
  const m = new Mesh(new BoxGeometry(W, H * 0.7, 0.025), red); m.position.set(0, H * 0.35, 0); g.add(m);
  return g;
}
function packGlass(M) {
  const g = new Group();
  g.add(crate(M));
  const ids = ['cola', 'soda', 'orange', 'nimbu', 'jeera', 'kalakhatta'];
  ids.forEach((id, i) => {
    const b = glassBottle(M, id);
    b.group.position.set(-0.5 + (i % 3) * 0.5, 0.06, i < 3 ? -0.25 : 0.25);
    b.group.rotation.y = i * 0.5;
    g.add(b.group);
  });
  return { group: g, fov: 28, margin: 1.12, elev: 0.3 };
}
function packPet(M) {
  const g = new Group();
  [['orange', -0.62, 0], ['mango', 0, 0.12], ['lychee', 0.62, 0]].forEach(([id, x, z], i) => {
    const b = pet(M, id);
    b.group.position.set(x, 0, z);
    b.group.rotation.y = -0.3 + i * 0.3;
    g.add(b.group);
  });
  return { group: g, fov: 28, margin: 1.12, elev: 0.16 };
}
function packBig(M) {
  const g = new Group();
  const a = pet(M, 'cola', { fill: 1.32 });
  a.group.scale.set(1.25, 1.35, 1.25);
  a.group.position.set(-0.45, 0, 0);
  const b = pet(M, 'nimbu', { fill: 1.3 });
  b.group.scale.set(1.05, 1.12, 1.05);
  b.group.position.set(0.45, 0, 0.1);
  b.group.rotation.y = 0.4;
  g.add(a.group, b.group);
  return { group: g, fov: 28, margin: 1.12, elev: 0.16 };
}

/* ---------- how it's made ---------- */

function pipe(M, pts, r = 0.035) { return new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 32, r, 10), M.steel); }

function purifyView(M) {
  const g = new Group();
  const tankMat = M.gloss(0x19c2c9);
  const tank = new Mesh(new CylinderGeometry(0.42, 0.42, 1.4, 48), tankMat); tank.position.set(-0.55, 0.8, 0);
  const dome = new Mesh(new SphereGeometry(0.42, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), tankMat); dome.position.set(-0.55, 1.5, 0);
  const band1 = new Mesh(new TorusGeometry(0.425, 0.02, 8, 48), M.white); band1.rotation.x = Math.PI / 2; band1.position.set(-0.55, 0.5, 0);
  const band2 = band1.clone(); band2.position.y = 1.1;
  const base = new Mesh(new CylinderGeometry(0.46, 0.5, 0.1, 48), M.dark); base.position.set(-0.55, 0.05, 0);
  g.add(tank, dome, band1, band2, base);
  // Three filter cartridges.
  for (let i = 0; i < 3; i++) {
    const x = 0.12 + i * 0.3;
    const body = new Mesh(new CylinderGeometry(0.1, 0.1, 0.62, 24), M.white); body.position.set(x, 0.55, 0.15);
    const cap = new Mesh(new CylinderGeometry(0.12, 0.12, 0.08, 24), M.gloss(0x1f9be0)); cap.position.set(x, 0.9, 0.15);
    g.add(body, cap);
  }
  g.add(pipe(M, [V(-0.13, 1.2, 0), V(0.12, 1.05, 0.15), V(0.12, 0.94, 0.15)]));
  g.add(pipe(M, [V(0.12, 0.94, 0.15), V(0.27, 1.06, 0.15), V(0.42, 0.94, 0.15)]));
  g.add(pipe(M, [V(0.42, 0.94, 0.15), V(0.57, 1.06, 0.15), V(0.72, 0.94, 0.15)]));
  g.add(pipe(M, [V(0.72, 0.94, 0.15), V(0.95, 1.05, 0.15), V(1.05, 0.95, 0.3), V(1.05, 0.85, 0.4)]));
  // A glass catching clean water.
  const gl = new Mesh(lathe([[0, 0], [0.13, 0], [0.14, 0.01], [0.17, 0.36], [0.16, 0.36], [0.125, 0.03], [0, 0.03]], 32), M.glass);
  gl.position.set(1.05, 0, 0.4); gl.renderOrder = 3;
  const water = new Mesh(new CylinderGeometry(0.15, 0.125, 0.22, 32), M.liquid(0xbdefff, 0.5));
  water.position.set(1.05, 0.14, 0.4); water.renderOrder = 1;
  g.add(gl, water);
  const drops = [0, 1, 2].map(() => { const d = new Mesh(new SphereGeometry(0.03, 12, 8), M.liquid(0x9fe6ff, 0.85)); d.scale.y = 1.5; d.renderOrder = 2; g.add(d); return d; });
  const place = (t) => drops.forEach((d, i) => { const k = (t * 1.1 + i / 3) % 1; d.position.set(1.05, 0.82 - k * 0.55, 0.4); });
  place(0);
  return { group: g, fov: 28, margin: 1.15, elev: 0.2, update(t, dt, v, reduced) { if (!reduced) place(t); } };
}

function swirlTex() {
  return tex(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#ff8a1f'; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,240,180,0.55)'; g.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      for (let a = 0; a < 9; a += 0.1) { const r = a * 13; const x = c + Math.cos(a + i * 1.57) * r, y = c + Math.sin(a + i * 1.57) * r; a ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  });
}
function mixView(M) {
  const g = new Group();
  const R = 0.62, H = 1.1;
  // Tank with a quarter cut away so the syrup shows.
  const wall = new Mesh(new CylinderGeometry(R, R, H, 64, 1, true, Math.PI * 0.25, Math.PI * 1.5), new MeshPhysicalMaterial({ color: 0xd3d8dd, metalness: 0.85, roughness: 0.3, side: DoubleSide }));
  wall.position.y = 0.3 + H / 2;
  const bottom = new Mesh(new SphereGeometry(R, 48, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.steel);
  bottom.scale.y = 0.35; bottom.position.y = 0.3;
  const syrup = new Mesh(new CylinderGeometry(R - 0.02, R - 0.02, 0.7, 64, 1, false), M.gloss(0xff8a1f));
  syrup.position.y = 0.3 + 0.35;
  const swirl = swirlTex();
  swirl.center.set(0.5, 0.5);
  const surf = new Mesh(new CircleGeometry(R - 0.02, 64), new MeshPhysicalMaterial({ map: swirl, roughness: 0.15, clearcoat: 1 }));
  surf.rotation.x = -Math.PI / 2; surf.position.y = 1.005;
  g.add(wall, bottom, syrup, surf);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + 0.3;
    const leg = new Mesh(new CylinderGeometry(0.035, 0.035, 0.45, 12), M.steel);
    leg.position.set(Math.cos(a) * R * 0.8, 0.22, Math.sin(a) * R * 0.8);
    g.add(leg);
  }
  const lid = new Mesh(new CylinderGeometry(R + 0.03, R + 0.03, 0.05, 64, 1, false, Math.PI * 0.25, Math.PI * 1.5), M.steel);
  lid.position.y = 0.3 + H + 0.02;
  const motor = new Mesh(new CylinderGeometry(0.14, 0.14, 0.26, 24), M.gloss(0x1f9be0));
  motor.position.set(0, 0.3 + H + 0.18, 0);
  g.add(lid, motor);
  const stir = new Group();
  const shaft = new Mesh(new CylinderGeometry(0.025, 0.025, 1.05, 12), M.steel);
  shaft.position.y = 0.5 + 0.52;
  stir.add(shaft);
  for (let i = 0; i < 3; i++) {
    const bl = new Mesh(new BoxGeometry(0.34, 0.02, 0.08), M.steel);
    bl.position.set(Math.cos(i * 2.1) * 0.17, 0.55, Math.sin(i * 2.1) * 0.17);
    bl.rotation.set(0.4, -i * 2.1, 0);
    stir.add(bl);
  }
  g.add(stir);
  // A sugar sack beside the tank.
  const sack = new Mesh(lathe([[0, 0], [0.22, 0.01], [0.27, 0.12], [0.26, 0.45], [0.2, 0.56], [0.1, 0.6], [0, 0.6]], 24), M.kraft);
  sack.position.set(0.95, 0, 0.3); sack.scale.z = 0.7;
  g.add(sack);
  return {
    group: g, fov: 28, margin: 1.12, elev: 0.38, rot: -0.3, clamp: 0.7, spin: 0,
    update(t, dt, v, reduced) { if (!reduced) { stir.rotation.y = t * 3; swirl.rotation = -t * 0.8; } },
  };
}

function gaugeTex() {
  return tex(128, 128, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill();
    g.strokeStyle = '#1a1631'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.stroke();
    g.strokeStyle = '#ff5a36'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, c - 20, Math.PI * 1.65, Math.PI * 2.15); g.stroke();
    g.strokeStyle = '#1a1631'; g.lineWidth = 5; g.beginPath(); g.moveTo(c, c); g.lineTo(c + 34, c - 26); g.stroke();
  });
}
function fizzView(M) {
  const g = new Group();
  // CO2 cylinder.
  const cyl = new Mesh(lathe([[0, 0], [0.24, 0], [0.26, 0.05], [0.26, 1.25], [0.2, 1.42], [0.08, 1.5], [0.06, 1.56], [0, 1.56]], 40), M.gloss(0x3d4a57));
  cyl.position.x = -0.62;
  const band = new Mesh(new CylinderGeometry(0.262, 0.262, 0.16, 40, 1, true), M.gloss(0xffffff));
  band.position.set(-0.62, 1.05, 0);
  const valve = new Mesh(new CylinderGeometry(0.06, 0.06, 0.14, 16), M.steel); valve.position.set(-0.62, 1.62, 0);
  const gauge = new Mesh(new CylinderGeometry(0.1, 0.1, 0.04, 28), [M.steel, new MeshPhysicalMaterial({ map: gaugeTex(), roughness: 0.3, clearcoat: 1 }), M.steel]);
  gauge.rotation.x = Math.PI / 2; gauge.position.set(-0.5, 1.68, 0.1);
  g.add(cyl, band, valve, gauge);
  g.add(pipe(M, [V(-0.58, 1.66, 0), V(-0.2, 1.85, 0), V(0.3, 1.7, 0), V(0.42, 1.45, 0)], 0.03));
  // Carbonator: a clear vessel full of rising bubbles.
  const vx = 0.42;
  const vessel = new Mesh(lathe([[0, 0.12], [0.34, 0.12], [0.38, 0.2], [0.38, 1.25], [0.3, 1.4], [0, 1.42]], 48), M.glass);
  vessel.position.x = vx; vessel.renderOrder = 3;
  const drink = new Mesh(new CylinderGeometry(0.36, 0.36, 0.95, 48), M.liquid(0xff8a1f, 0.6));
  drink.position.set(vx, 0.18 + 0.475, 0); drink.renderOrder = 1;
  const base = new Mesh(new CylinderGeometry(0.42, 0.44, 0.12, 48), M.steel); base.position.set(vx, 0.06, 0);
  const capTop = new Mesh(new CylinderGeometry(0.12, 0.16, 0.08, 32), M.steel); capTop.position.set(vx, 1.45, 0);
  g.add(vessel, drink, base, capTop);
  const bub = riser(M, low ? 18 : 40, [vx - 0.28, vx + 0.28, 0.22, 1.1, -0.28, 0.28], 41, [0.015, 0.045]);
  g.add(bub.mesh);
  return { group: g, fov: 28, margin: 1.12, elev: 0.18, rot: -0.3, clamp: 0.7, spin: 0, update(t, dt, v, reduced) { if (!reduced) bub.tick(t); } };
}

function fillView(M) {
  const g = new Group();
  const L = 2.8;
  const frame = new Mesh(new BoxGeometry(L, 0.18, 0.56), M.dark); frame.position.y = 0.4;
  const belt = new Mesh(new PlaneGeometry(L, 0.46), M.belt);
  belt.rotation.x = -Math.PI / 2; belt.position.y = 0.492;
  M.belt.map.repeat.set(18, 1);
  g.add(frame, belt);
  [-1.2, 1.2].forEach((x) => { const l = new Mesh(new BoxGeometry(0.08, 0.32, 0.5), M.steel); l.position.set(x, 0.16, 0); g.add(l); });
  // Filler head.
  const post = new Mesh(new BoxGeometry(0.14, 1.8, 0.14), M.steel); post.position.set(0, 1.2, -0.42);
  const arm = new Mesh(new BoxGeometry(0.14, 0.12, 0.5), M.steel); arm.position.set(0, 2.04, -0.2);
  const head = new Group();
  const block = new Mesh(new RoundedBoxGeometry(0.34, 0.26, 0.3, 2, 0.04), M.gloss(0xff5a36));
  const nozzle = new Mesh(new CylinderGeometry(0.04, 0.03, 0.18, 16), M.steel); nozzle.position.y = -0.21;
  head.add(block, nozzle);
  head.position.set(0, 1.85, 0);
  g.add(post, arm, head);
  const ids = ['cola', 'orange', 'nimbu', 'mango', 'kalakhatta'];
  const bottles = ids.map((id, i) => {
    const b = pet(M, id);
    b.group.scale.setScalar(0.55);
    g.add(b.group);
    return { b, ph: i / ids.length };
  });
  const place = (t) => {
    bottles.forEach(({ b, ph }) => {
      const k = (ph + t * 0.08) % 1;
      const x = -1.3 + k * 2.6;
      b.group.position.set(x, 0.495, 0);
      b.liq.visible = x > -0.05;
      b.cap.visible = x > 0.25;
    });
    const near = Math.min(...bottles.map(({ b }) => Math.abs(b.group.position.x)));
    head.position.y = 1.85 - smooth(0.25, 0.02, near) * 0.12;
    M.belt.map.offset.x = -t * 0.08 * 18 / 1;
  };
  place(0.6);
  return {
    group: g, fov: 26, margin: 0.98, elev: 0.24, rot: -0.3, clamp: 0.6, spin: 0,
    update(t, dt, v, reduced) { if (!reduced) place(t + 0.6); },
  };
}

/* ---------- shop cooler ---------- */

function coolerHeadTex() {
  return tex(512, 128, (g, w, h) => {
    g.fillStyle = '#ffc21a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff5a36';
    for (let x = -40; x < w; x += 46) { g.beginPath(); g.arc(x + 20, h + 8, 26, 0, 7); g.fill(); }
    g.textAlign = 'center';
    g.font = `400 70px ${DISPLAY}`;
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillText('Bulbula', w / 2 + 4, 84);
    g.fillStyle = '#d7263d'; g.fillText('Bulbula', w / 2, 80);
    g.font = `800 18px ${SANS}`; g.fillStyle = INK; g.fillText('ICE COLD FIZZ', w / 2, 112);
  });
}
function coolerView(M) {
  const g = new Group();
  const W = 1.3, H = 2.6, D = 0.9;
  const red = M.gloss(0xe0372d);
  const sideL = new Mesh(new RoundedBoxGeometry(0.1, H, D, 2, 0.04), red); sideL.position.set(-W / 2, H / 2 + 0.1, 0);
  const sideR = sideL.clone(); sideR.position.x = W / 2;
  const topB = new Mesh(new RoundedBoxGeometry(W + 0.1, 0.5, D, 2, 0.05), red); topB.position.set(0, H + 0.1 - 0.25, 0);
  const bot = new Mesh(new RoundedBoxGeometry(W + 0.1, 0.3, D, 2, 0.04), red); bot.position.set(0, 0.25, 0);
  const backP = new Mesh(new PlaneGeometry(W - 0.1, H - 0.8), new MeshBasicMaterial({ color: 0xe8fbff }));
  backP.position.set(0, 0.4 + (H - 0.8) / 2, -D / 2 + 0.06);
  const head = new Mesh(new PlaneGeometry(W - 0.04, 0.42), new MeshBasicMaterial({ map: coolerHeadTex() }));
  head.position.set(0, H + 0.1 - 0.25, D / 2 + 0.002);
  g.add(sideL, sideR, topB, bot, backP, head);
  [0, 1, 2, 3].forEach((i) => { const f = new Mesh(new CylinderGeometry(0.04, 0.05, 0.1, 12), M.dark); f.position.set(i < 2 ? -0.5 : 0.5, 0.05, i % 2 ? -0.3 : 0.3); g.add(f); });
  // Shelves with drinks.
  const inner = new Group(); g.add(inner);
  const shelfY = [0.42, 0.88, 1.33, 1.77];
  shelfY.forEach((y) => { const s = new Mesh(new BoxGeometry(W - 0.12, 0.025, D - 0.15), M.steel); s.position.set(0, y, 0); inner.add(s); });
  const row = (ids, y, make, sc, n = 4) => {
    for (let i = 0; i < n; i++) {
      const it = make(ids[i % ids.length]);
      it.group.scale.setScalar(sc);
      it.group.position.set(-0.42 + i * (0.84 / (n - 1)), y + 0.013, 0.05);
      it.group.rotation.y = 0.2;
      inner.add(it.group);
    }
  };
  row(['soda', 'cola', 'nimbu', 'jeera'], shelfY[0], (id) => glassBottle(M, id), 0.33);
  row(['orange', 'mango', 'lychee', 'cola'], shelfY[1], (id) => pet(M, id), 0.24);
  row(['cola', 'nimbu', 'orange', 'kalakhatta'], shelfY[2], (id) => can(M, id), 0.31);
  row(['mango', 'jeera', 'lychee', 'soda'], shelfY[3], (id) => can(M, id), 0.31);
  // Glass door, hinged on the left.
  const door = new Group(); door.position.set(-W / 2 + 0.05, 0.4, D / 2 - 0.02);
  const pane = new Mesh(new PlaneGeometry(W - 0.12, H - 0.82), M.glass); pane.position.set((W - 0.12) / 2 + 0.01, (H - 0.82) / 2, 0); pane.renderOrder = 3;
  const fr = M.gloss(0x2b3542);
  [[0.0, (H - 0.82) / 2, 0.04, H - 0.82], [W - 0.1, (H - 0.82) / 2, 0.04, H - 0.82], [(W - 0.1) / 2, 0, W - 0.08, 0.04], [(W - 0.1) / 2, H - 0.82, W - 0.08, 0.04]].forEach(([x, y, w, h]) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.04), fr); m.position.set(x, y, 0); door.add(m);
  });
  const handle = new Mesh(new CylinderGeometry(0.02, 0.02, 0.5, 10), M.steel); handle.position.set(W - 0.18, (H - 0.82) / 2, 0.05);
  door.add(pane, handle);
  g.add(door);
  return {
    group: g, fov: 28, margin: 1.08, elev: 0.12, rot: -0.35, clamp: 0.55, spin: 0, still: true,
    update(t, dt, v, reduced) {
      const target = reduced ? 0.25 : 0.2 + (0.5 + 0.5 * Math.sin(t * 0.5)) * 0.55 + v.hover * 0.4;
      door.rotation.y = -target;
    },
  };
}

/* ---------- which model goes in which slot ---------- */

function BUILD(M) {
  return {
    hero: () => hero(M),
    bar: () => barView(M),
    pcan: () => packCan(M),
    pglass: () => packGlass(M),
    ppet: () => packPet(M),
    pbig: () => packBig(M),
    purify: () => purifyView(M),
    mix: () => mixView(M),
    fizz: () => fizzView(M),
    fill: () => fillView(M),
    cooler: () => coolerView(M),
  };
}
