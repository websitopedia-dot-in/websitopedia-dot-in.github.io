/*
 * Vastrika Apparel (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The dress form, garments, hangers,
 * sewing machine, carton, fabric rolls, spools and buttons are all built in
 * code; prints and labels are drawn on 2D canvases. There are no image or
 * model files.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off the twirl, the orbiting spools and buttons,
 * the ribbon, swinging hangers, the sewing machine and the packing loop; the
 * scene then redraws only on scroll, resize, drag or a colour lab change.
 * Low-power devices get pixel ratio 1, no antialiasing, fewer buttons and
 * ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, ConeGeometry,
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

const DISPLAY = '"Unbounded", system-ui, sans-serif';
const SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
const INK = '#1d1442';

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
    ? Promise.all([document.fonts.load(`700 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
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
  document.addEventListener('labchange', request);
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
  scene.environmentIntensity = 0.62;
  scene.add(new HemisphereLight(0xfff4ee, 0x2a1d5c, 0.75));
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
    grd.addColorStop(0, 'rgba(16,8,40,0.55)');
    grd.addColorStop(0.45, 'rgba(16,8,40,0.22)');
    grd.addColorStop(1, 'rgba(16,8,40,0)');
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
const RAINBOW = ['#ff2e88', '#ff8c1a', '#ffd23f', '#7ccf2a', '#18c3b0', '#3ab6ff', '#7b3ff2'];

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

/* ---------- fabric prints (drawn on 2D canvases) ---------- */

const PT = {};
function pattern(kind, base, ink = '#ffffff', extra = '#ffd23f') {
  const key = [kind, base, ink, extra].join();
  if (PT[key]) return PT[key];
  const t = tex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(kind.length * 31 + 7);
    const dot = (x, y, rad) => { g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
    if (kind === 'jersey') {
      for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(0,0,0,${x % 8 ? 0.03 : 0.08})`; g.fillRect(x, 0, 2, h); }
    } else if (kind === 'stripes') {
      g.fillStyle = ink; for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 22);
      g.fillStyle = extra; for (let y = 40; y < h; y += 64) g.fillRect(0, y, w, 6);
    } else if (kind === 'checks') {
      g.globalAlpha = 0.5; g.fillStyle = ink;
      for (let x = 0; x < w; x += 128) { g.fillRect(x, 0, 44, h); g.fillRect(0, x, w, 44); }
      g.globalAlpha = 0.8; g.fillStyle = extra;
      for (let x = 80; x < w; x += 128) { g.fillRect(x, 0, 8, h); g.fillRect(0, x, w, 8); }
      g.globalAlpha = 1;
    } else if (kind === 'dots') {
      g.fillStyle = ink;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) dot(x * 64 + (y % 2 ? 48 : 16), y * 64 + 32, 11);
    } else if (kind === 'oxford') {
      for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.1})`; g.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,40,${0.05 + r() * 0.06})`; g.fillRect(x, 0, 1, h); }
    } else if (kind === 'denim') {
      for (let i = -h; i < w; i += 5) { g.strokeStyle = `rgba(255,255,255,${0.06 + r() * 0.08})`; g.lineWidth = 2; g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(220,230,255,${r() * 0.2})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    } else if (kind === 'block') {
      // Block print: little flowers on a half-drop grid.
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        const cx = x * 128 + 64, cy = y * 128 + (x ? 0 : 64);
        for (const oy of [0, 256, -256]) {
          g.fillStyle = ink;
          for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.ellipse(cx + Math.cos(a) * 14, cy + oy + Math.sin(a) * 14, 12, 6, a, 0, Math.PI * 2); g.fill(); }
          g.fillStyle = extra; dot(cx, cy + oy, 7);
          g.fillStyle = ink; g.globalAlpha = 0.6;
          dot(cx + 52, cy + oy + 40, 4); dot(cx - 50, cy + oy + 36, 4);
          g.globalAlpha = 1;
        }
      }
    } else if (kind === 'ikat') {
      // Rainbow chevron bands with soft, feathered edges, like ikat weaving.
      const band = h / RAINBOW.length;
      RAINBOW.forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        const y0 = i * band;
        g.moveTo(0, y0);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + ((x / 32) % 2 ? 14 : -14));
        for (let x = w; x >= 0; x -= 32) g.lineTo(x, y0 + band + 2 + ((x / 32) % 2 ? 14 : -14));
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)';
        for (let x = 0; x < w; x += 8) g.fillRect(x + r() * 4, y0 + band * 0.5 + (r() - 0.5) * 8, 3, 2 + r() * 3);
      });
    } else if (kind === 'bandhani') {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const cx = x * 32 + (y % 2 ? 16 : 0), cy = y * 32 + 16;
        g.fillStyle = (x + y) % 3 ? ink : extra;
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; dot(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 2.4); }
        dot(cx, cy, 2);
      }
    } else if (kind === 'slub') {
      for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.25})`; g.fillRect(0, r() * h, w, 1 + r() * 2); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(120,80,0,${r() * 0.15})`; g.fillRect(r() * w, 0, 1, h); }
    } else if (kind === 'handloom') {
      [[0, ink, 18], [40, extra, 6], [70, ink, 6], [128, ink, 18], [168, extra, 6], [198, ink, 6]].forEach(([y, c, hh]) => { g.fillStyle = c; g.fillRect(0, y, w, hh); });
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 6, 1); }
    } else if (kind === 'fleece') {
      for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'; dot(r() * w, r() * h, 1 + r() * 2); }
    } else if (kind === 'twill') {
      for (let i = -h; i < w; i += 7) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 3; g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    } else if (kind === 'stitch') {
      // A row of running stitches across the middle, for the sewing machine.
      g.fillStyle = ink; for (let x = 0; x < w; x += 32) g.fillRect(x + 4, h / 2 - 3, 20, 6);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  PT[key] = t;
  return t;
}
function rep(t, x, y = x) { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; }
function cloth(map, color = 0xffffff, side = DoubleSide) {
  return new MeshPhysicalMaterial({ map, color, roughness: 0.78, sheen: 0.22, sheenRoughness: 0.6, sheenColor: 0xffffff, side });
}
const lum = (hex) => { const c = new Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

/* ---------- materials ---------- */

function materials() {
  const phys = (o) => new MeshPhysicalMaterial(o);
  const std = (o) => new MeshStandardMaterial(o);
  const woodTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#c99a62'; g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(110,65,25,${0.08 + r() * 0.2})`; g.fillRect(0, r() * h, w, 1 + r() * 3); }
  });
  woodTex.wrapS = woodTex.wrapT = RepeatWrapping;
  const kraft = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#c98a4b'; g.fillRect(0, 0, w, h);
    const r = rng(4);
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '90,50,15' : '240,200,150'},${r() * 0.18})`; g.fillRect(r() * w, r() * h, 2 + r() * 4, 1); }
  });
  const thread = tex(64, 128, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1); }
  });
  thread.wrapS = thread.wrapT = RepeatWrapping; thread.repeat.set(1, 3);
  const button = tex(128, 128, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.55)';
    [[50, 50], [78, 50], [50, 78], [78, 78]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); });
  });
  return {
    vc: phys({ vertexColors: true, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    wood: phys({ map: woodTex, roughness: 0.55, clearcoat: 0.35 }),
    darkWood: phys({ color: 0x6b3f22, roughness: 0.5, clearcoat: 0.4 }),
    chrome: phys({ color: 0xdfe3ea, metalness: 1, roughness: 0.18 }),
    gold: phys({ color: 0xe8b04a, metalness: 1, roughness: 0.25 }),
    steel: phys({ color: 0xc4c9ce, metalness: 0.9, roughness: 0.25 }),
    kraft: std({ map: kraft, roughness: 0.9, side: DoubleSide }),
    paper: std({ color: 0xfdfbf6, roughness: 0.9, side: DoubleSide }),
    linen: phys({ color: 0xf1e6d2, roughness: 0.85, sheen: 0.5, sheenColor: 0xffffff }),
    white: phys({ color: 0xfdfbf7, roughness: 0.6, clearcoat: 0.2 }),
    ink: phys({ color: 0x1d1442, roughness: 0.45, clearcoat: 0.5 }),
    gloss: (hex) => phys({ color: hex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    matte: (hex) => phys({ color: hex, roughness: 0.8, sheen: 0.4, sheenColor: 0xffffff, side: DoubleSide }),
    thread: (hex) => phys({ map: thread, color: hex, roughness: 0.5, sheen: 0.8, sheenColor: 0xffffff }),
    buttonTop: phys({ map: button, roughness: 0.3, clearcoat: 1 }),
    buttonSide: phys({ color: 0xffffff, roughness: 0.3, clearcoat: 1 }),
  };
}

/* ---------- small shared props ---------- */

// A round stage in a bright colour with a white rim.
function stage(M, hex, R = 0.62) {
  const g = new Group();
  const top = new Mesh(new CylinderGeometry(R, R * 0.97, 0.08, 72), M.gloss(hex));
  top.position.y = 0.04;
  const rim = new Mesh(new TorusGeometry(R - 0.005, 0.012, 8, 96), M.white);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.08;
  g.add(top, rim);
  return g;
}

// Silhouette from its right half: from top centre, down the right side, to
// bottom centre. The left half is mirrored.
function sil(right) {
  const s = new Shape();
  s.moveTo(right[0][0], right[0][1]);
  for (let i = 1; i < right.length; i++) s.lineTo(right[i][0], right[i][1]);
  for (let i = right.length - 2; i >= 1; i--) s.lineTo(-right[i][0], right[i][1]);
  s.closePath();
  return s;
}
// An extruded garment with soft, rounded edges so it reads as cloth with body.
function garment(shape, mat, depth = 0.05, bevel = 0.03) {
  const geo = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 16 });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return new Mesh(geo, mat);
}
const SH = {
  tee: [[0, -0.08], [0.06, -0.06], [0.11, -0.03], [0.16, 0], [0.34, -0.05], [0.62, -0.24], [0.52, -0.44], [0.38, -0.36], [0.38, -0.7], [0.39, -1.0], [0, -1.0]],
  shirt: [[0, -0.07], [0.08, -0.03], [0.15, 0], [0.33, -0.05], [0.44, -0.22], [0.54, -0.52], [0.63, -0.8], [0.52, -0.86], [0.42, -0.56], [0.36, -0.3], [0.36, -0.7], [0.37, -1.0], [0.3, -1.07], [0.15, -1.06], [0, -1.02]],
  kurta: [[0, -0.14], [0.06, -0.06], [0.1, -0.01], [0.14, 0.01], [0.32, -0.04], [0.45, -0.26], [0.58, -0.58], [0.48, -0.64], [0.36, -0.4], [0.33, -0.32], [0.34, -0.9], [0.37, -1.2], [0.41, -1.56], [0.2, -1.58], [0, -1.57]],
  frock: [[0, -0.07], [0.08, -0.02], [0.13, 0], [0.2, -0.02], [0.32, -0.05], [0.37, -0.15], [0.31, -0.23], [0.22, -0.2], [0.2, -0.38], [0.3, -0.6], [0.42, -0.82], [0.5, -0.93], [0.42, -0.97], [0.34, -0.93], [0.26, -0.97], [0.18, -0.93], [0.09, -0.97], [0, -0.94]],
  jeans: [[0, 0], [0.36, 0], [0.39, -0.25], [0.37, -0.8], [0.35, -1.45], [0.07, -1.45], [0.04, -0.6], [0, -0.42]],
};

function hanger(M, w = 0.44) {
  const g = new Group();
  g.add(new Mesh(tube([V(-w, -0.07, 0), V(-w * 0.5, -0.01, 0), V(0, 0.05, 0), V(w * 0.5, -0.01, 0), V(w, -0.07, 0)], 0.026, 0.026, 0xd9a35c, 28), M.vc));
  const stem = new Mesh(new CylinderGeometry(0.008, 0.008, 0.09, 8), M.chrome);
  stem.position.y = 0.09;
  const hook = new Mesh(new TorusGeometry(0.05, 0.008, 8, 28, Math.PI * 1.3), M.chrome);
  hook.position.set(-0.03, 0.18, 0); hook.rotation.z = -0.9;
  g.add(stem, hook);
  return g;
}
// An upside-down L stand that a hanger hangs from.
function rail(M, H) {
  const g = new Group();
  const pole = new Mesh(new CylinderGeometry(0.018, 0.018, H, 12), M.chrome);
  pole.position.set(0, 0.08 + H / 2, -0.24);
  const arm = new Mesh(new CylinderGeometry(0.016, 0.016, 0.28, 12), M.chrome);
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 0.08 + H, -0.11);
  const knob = new Mesh(new SphereGeometry(0.028, 16, 10), M.chrome);
  knob.position.set(0, 0.08 + H, 0.03);
  g.add(pole, arm, knob);
  return g;
}
// Garment on a hanger on a stand. Returns the group and a swing function.
function onRail(M, hex, piece, drop, H = 1.5) {
  const g = stage(M, hex);
  g.add(rail(M, H));
  const swing = new Group();
  swing.position.set(0, 0.08 + H - 0.01, 0);
  const hang = new Group();
  hang.position.y = -0.2;
  const h = hanger(M);
  hang.add(h);
  piece.position.y = -drop;
  hang.add(piece);
  swing.add(hang);
  g.add(swing);
  return { g, swing };
}

function buttonGeo(r = 0.05) { return new CylinderGeometry(r, r, r * 0.32, 24); }
function spool(M, hex) {
  const g = new Group();
  const core = new Mesh(new CylinderGeometry(0.035, 0.035, 0.24, 16), M.wood);
  const f1 = new Mesh(new CylinderGeometry(0.088, 0.088, 0.024, 28), M.wood);
  const f2 = f1.clone();
  f1.position.y = 0.11; f2.position.y = -0.11;
  const th = new Mesh(new CylinderGeometry(0.074, 0.074, 0.198, 28, 1, true), M.thread(hex));
  g.add(core, f1, f2, th);
  return g;
}

/* ---------- range cards ---------- */

function teesCard(M) {
  const g = stage(M, 0xff2e88);
  const cols = [['#7b3ff2', 'jersey'], ['#18c3b0', 'stripes'], ['#ffd23f', 'jersey'], ['#ff8c1a', 'dots'], ['#3ab6ff', 'jersey']];
  cols.forEach(([c, p], i) => {
    const t = new Group();
    const ink = lum(c) > 0.6 ? '#1d1442' : '#ffffff';
    const mat = cloth(rep(pattern(p, c, ink, '#ff2e88'), 2.2), 0xffffff, FrontSide);
    const body = new Mesh(new RoundedBoxGeometry(0.78, 0.1, 0.56, 3, 0.045), mat);
    const collar = new Mesh(new TorusGeometry(0.1, 0.022, 8, 28, Math.PI), cloth(null, new Color(c).multiplyScalar(0.8), FrontSide));
    collar.rotation.x = -Math.PI / 2; collar.position.set(0, 0.052, -0.13);
    t.add(body, collar);
    t.position.y = 0.13 + i * 0.105;
    t.rotation.y = (i % 2 ? 0.08 : -0.06) + i * 0.02;
    g.add(t);
  });
  // The top tee carries a rainbow V logo, like a brand print.
  const logo = new Mesh(new ExtrudeGeometry(vMark(), { depth: 0.006, bevelEnabled: false }), M.vc);
  paint(logo.geometry, 0xff2e88);
  logo.rotation.x = -Math.PI / 2; logo.scale.setScalar(0.11); logo.position.set(-0.02, 0.13 + 4 * 0.105 + 0.052, 0.09);
  g.add(logo);
  const tag = hangTag(M, '#ff2e88');
  tag.position.set(0.33, 0.13 + 4 * 0.105, 0.22); tag.rotation.set(0, -0.5, 0);
  g.add(tag);
  return { group: g, spin: 0.4, rot: -0.4, elev: 0.55, margin: 1.08 };
}
function vMark() {
  const s = new Shape();
  s.moveTo(-1, 1); s.lineTo(-0.55, 1); s.lineTo(0, -0.1); s.lineTo(0.55, 1); s.lineTo(1, 1); s.lineTo(0, -1); s.closePath();
  return s;
}
function hangTag(M, hex) {
  const g = new Group();
  const card = new Mesh(new BoxGeometry(0.11, 0.17, 0.006), M.gloss(hex));
  const hole = new Mesh(new TorusGeometry(0.012, 0.004, 6, 16), M.gold);
  hole.position.y = 0.065;
  const label = new Mesh(new PlaneGeometry(0.08, 0.06), new MeshBasicMaterial({ map: tagLabel(), toneMapped: false }));
  label.position.set(0, -0.01, 0.004);
  g.add(card, hole, label);
  return g;
}
let TL;
function tagLabel() {
  return TL ||= tex(128, 96, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = INK; g.font = `800 20px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    spaced(g, 'VASTRIKA', w / 2, 34, 1);
    g.font = `700 16px ${SANS}`; g.fillStyle = '#ff2e88'; g.fillText('M · 100% cotton', w / 2, 66);
  });
}

function shirtCard(M) {
  const map = rep(pattern('checks', '#3ab6ff', '#1d4fb5', '#ffffff'), 2.6);
  const body = garment(sil(SH.shirt), cloth(map));
  const piece = new Group();
  piece.add(body);
  const fz = 0.058;
  const placket = new Mesh(new BoxGeometry(0.05, 0.96, 0.008), cloth(map, 0xe6f2ff));
  placket.position.set(0, -0.55, fz);
  piece.add(placket);
  for (let i = 0; i < 6; i++) {
    const b = new Mesh(buttonGeo(0.016), [M.buttonSide, M.buttonTop, M.buttonTop]);
    b.rotation.x = Math.PI / 2; b.position.set(0, -0.14 - i * 0.16, fz + 0.008);
    piece.add(b);
  }
  // Collar points.
  [-1, 1].forEach((s) => {
    const c = new Shape();
    c.moveTo(0, 0); c.lineTo(s * 0.16, 0.02); c.lineTo(s * 0.03, -0.14); c.closePath();
    const m = new Mesh(new ExtrudeGeometry(c, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }), M.matte(0xffffff));
    m.position.set(0, -0.01, fz); m.rotation.x = -0.12;
    piece.add(m);
  });
  const pocket = new Mesh(new RoundedBoxGeometry(0.14, 0.16, 0.012, 2, 0.006), cloth(map, 0xdcecff));
  pocket.position.set(-0.17, -0.36, fz);
  piece.add(pocket);
  const { g, swing } = onRail(M, 0xff8c1a, piece, 0.02);
  return { group: g, spin: 0.35, rot: 0.2, elev: 0.12, margin: 0.98, update: (t, dt, v, reduced) => { swing.rotation.z = reduced ? 0 : Math.sin(t * 1.3 + 1) * 0.045; } };
}

function kurtaCard(M) {
  const map = rep(pattern('block', '#18c3b0', '#ffffff', '#ff2e88'), 3);
  const piece = new Group();
  piece.add(garment(sil(SH.kurta), cloth(map)));
  const fz = 0.058;
  const goldM = M.gold;
  // Neck trim and hem border in gold.
  [[-1, 0.11], [1, -0.11]].forEach(([s]) => {
    const tr = new Mesh(new BoxGeometry(0.022, 0.19, 0.01), goldM);
    tr.position.set(s * 0.06, -0.05, fz); tr.rotation.z = s * 0.62;
    piece.add(tr);
  });
  const hem = new Mesh(new BoxGeometry(0.8, 0.05, 0.01), M.gloss(0xff2e88));
  hem.position.set(0, -1.5, fz + 0.002);
  const hem2 = new Mesh(new BoxGeometry(0.8, 0.014, 0.012), goldM);
  hem2.position.set(0, -1.47, fz + 0.004);
  piece.add(hem, hem2);
  for (let i = 0; i < 3; i++) {
    const b = new Mesh(new SphereGeometry(0.014, 12, 8), goldM);
    b.position.set(0, -0.2 - i * 0.08, fz + 0.004);
    piece.add(b);
  }
  const { g, swing } = onRail(M, 0xf2b200, piece, 0.03, 2.0);
  return { group: g, spin: 0.35, rot: -0.2, elev: 0.12, margin: 1.02, update: (t, dt, v, reduced) => { swing.rotation.z = reduced ? 0 : Math.sin(t * 1.2 + 2) * 0.04; } };
}

function kidsCard(M) {
  const map = rep(pattern('dots', '#ff8c1a', '#ffffff'), 3.4);
  const piece = new Group();
  piece.add(garment(sil(SH.frock), cloth(map)));
  const fz = 0.058;
  const sash = new Mesh(new BoxGeometry(0.42, 0.07, 0.014), M.gloss(0x7ccf2a));
  sash.position.set(0, -0.38, fz);
  piece.add(sash);
  [-1, 1].forEach((s) => {
    const loop = new Mesh(new SphereGeometry(0.06, 16, 10), M.gloss(0x7ccf2a));
    loop.scale.set(1.1, 0.6, 0.35); loop.position.set(s * 0.065, -0.37, fz + 0.03); loop.rotation.z = s * 0.3;
    piece.add(loop);
  });
  const knot = new Mesh(new SphereGeometry(0.03, 12, 8), M.gloss(0x5fb51e));
  knot.position.set(0, -0.37, fz + 0.04);
  piece.add(knot);
  // Puff sleeve trims and a white collar.
  const collar = new Mesh(new TorusGeometry(0.12, 0.018, 8, 28, Math.PI), M.matte(0xffffff));
  collar.rotation.z = Math.PI; collar.position.set(0, 0.04, fz);
  piece.add(collar);
  piece.scale.setScalar(1.05);
  const { g, swing } = onRail(M, 0x34b233, piece, 0.02, 1.4);
  return { group: g, spin: 0.35, rot: 0.3, elev: 0.12, margin: 0.98, update: (t, dt, v, reduced) => { swing.rotation.z = reduced ? 0 : Math.sin(t * 1.5 + 3) * 0.05; } };
}

function denimCard(M) {
  const map = rep(pattern('denim', '#2c4f9e'), 2.4);
  const piece = new Group();
  piece.add(garment(sil(SH.jeans), cloth(map)));
  const fz = 0.058;
  const band = new Mesh(new BoxGeometry(0.76, 0.08, 0.012), cloth(map, 0xc8d6ff));
  band.position.set(0, -0.04, fz);
  piece.add(band);
  const btn = new Mesh(new CylinderGeometry(0.022, 0.022, 0.012, 16), M.gold);
  btn.rotation.x = Math.PI / 2; btn.position.set(0, -0.04, fz + 0.01);
  piece.add(btn);
  [-0.28, -0.12, 0.12, 0.28].forEach((x) => {
    const loop = new Mesh(new BoxGeometry(0.02, 0.1, 0.01), cloth(map, 0xc8d6ff));
    loop.position.set(x, -0.04, fz + 0.008);
    piece.add(loop);
  });
  [-0.3, 0.3].forEach((x) => {
    const rv = new Mesh(new SphereGeometry(0.012, 10, 8), M.gold);
    rv.position.set(x, -0.16, fz + 0.004);
    piece.add(rv);
  });
  // Orange top-stitching on the fly and the side seams.
  piece.add(new Mesh(tube([V(0.07, -0.08, fz + 0.002), V(0.07, -0.3, fz + 0.002), V(0.0, -0.4, fz + 0.002)], 0.004, 0.004, 0xff8c1a, 12, 4), M.vc));
  [-1, 1].forEach((s) => piece.add(new Mesh(tube([V(s * 0.37, -0.1, fz), V(s * 0.375, -0.7, fz), V(s * 0.34, -1.4, fz)], 0.004, 0.004, 0xff8c1a, 16, 4), M.vc)));
  // Clip hanger.
  const H = 1.62;
  const g = stage(M, 0x1f5fc2);
  g.add(rail(M, H));
  const swing = new Group(); swing.position.set(0, 0.08 + H - 0.01, 0);
  const hang = new Group(); hang.position.y = -0.2;
  const bar = new Mesh(new CylinderGeometry(0.014, 0.014, 0.82, 12), M.chrome);
  bar.rotation.z = Math.PI / 2;
  const hook = new Mesh(new TorusGeometry(0.05, 0.008, 8, 28, Math.PI * 1.3), M.chrome);
  hook.position.set(-0.03, 0.13, 0); hook.rotation.z = -0.9;
  const stem = new Mesh(new CylinderGeometry(0.008, 0.008, 0.08, 8), M.chrome); stem.position.y = 0.05;
  hang.add(bar, hook, stem);
  [-0.3, 0.3].forEach((x) => {
    const clip = new Mesh(new RoundedBoxGeometry(0.06, 0.1, 0.11, 2, 0.015), M.gloss(0xff2e88));
    clip.position.set(x, -0.04, 0);
    hang.add(clip);
  });
  piece.position.y = -0.05;
  hang.add(piece);
  swing.add(hang);
  g.add(swing);
  return { group: g, spin: 0.35, rot: -0.25, elev: 0.12, margin: 1.02, update: (t, dt, v, reduced) => { swing.rotation.z = reduced ? 0 : Math.sin(t * 1.1 + 4) * 0.035; } };
}

function accCard(M) {
  const g = stage(M, 0x7b3ff2);
  // Cap: six panels in two colours, a brim and a button on top.
  const panels = tex(256, 64, (c, w, h) => {
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ff2e88' : '#ffd23f'; c.fillRect(i * w / 6, 0, w / 6, h); }
    c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 6; i++) c.fillRect(i * w / 6 - 1, 0, 2, h);
  });
  const cap = new Group();
  const crown = new Mesh(new SphereGeometry(0.28, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), cloth(panels));
  crown.scale.y = 0.85;
  const brim = new Mesh(new CylinderGeometry(0.3, 0.3, 0.02, 40, 1, false, -Math.PI / 2, Math.PI), cloth(null, 0xff2e88));
  brim.scale.z = 1.55; brim.rotation.x = 0.1; brim.position.set(0, 0.01, 0.0);
  const top = new Mesh(new SphereGeometry(0.03, 14, 10), cloth(null, 0x7b3ff2));
  top.position.y = 0.24;
  cap.add(crown, brim, top);
  cap.position.set(-0.12, 0.09, -0.05); cap.rotation.y = 0.5;
  g.add(cap);
  // A coiled striped fabric belt with a gold buckle.
  const belt = new Mesh(strip(160), cloth(rep(pattern('stripes', '#18c3b0', '#ffffff', '#ff8c1a'), 8, 0.3)));
  shapeStrip(belt.geometry, (s, c, side) => {
    const a = s * Math.PI * 2 * 2.2;
    const rr = 0.07 + s * 0.1;
    c.set(Math.cos(a) * rr, 0.035, Math.sin(a) * rr);
    side.set(0, 0.03, 0);
  });
  belt.position.set(0.3, 0.09, 0.26);
  const buckle = new Mesh(new TorusGeometry(0.035, 0.008, 8, 4), M.gold);
  buckle.rotation.set(0, Math.PI / 4 + 0.4, Math.PI / 4); buckle.scale.set(1, 1.3, 1);
  buckle.position.set(0.3 + 0.17 * Math.cos(Math.PI * 4.4), 0.125, 0.26 + 0.17 * Math.sin(Math.PI * 4.4));
  g.add(belt, buckle);
  // A rolled scarf.
  const scarf = new Mesh(new CylinderGeometry(0.07, 0.07, 0.42, 32), cloth(rep(pattern('ikat', '#ffffff'), 2, 1)));
  scarf.rotation.set(0, 0.6, Math.PI / 2); scarf.position.set(0.28, 0.16, -0.25);
  g.add(scarf);
  // Loose buttons.
  const bm = new InstancedMesh(buttonGeo(0.04), [M.buttonSide, M.buttonTop, M.buttonTop], 5);
  [[-0.38, 0.2, '#ffd23f'], [-0.3, 0.38, '#18c3b0'], [-0.12, 0.44, '#ff8c1a'], [0.05, 0.4, '#ff2e88'], [-0.46, 0.0, '#3ab6ff']].forEach(([x, z, c], i) => {
    tmp.position.set(x, 0.088, z); tmp.rotation.set(0, i, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
    bm.setMatrixAt(i, tmp.matrix); bm.setColorAt(i, new Color(c));
  });
  g.add(bm);
  return { group: g, spin: 0.4, rot: 0.3, elev: 0.5, margin: 1.05 };
}

/* ---------- colour lab ---------- */

function labTee(M) {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(0.55, 0.6, 0.08, 64), M.ink);
  base.position.y = 0.04;
  const rim = new Mesh(new TorusGeometry(0.57, 0.014, 8, 96), M.gold);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.075;
  const pole = new Mesh(new CylinderGeometry(0.02, 0.02, 0.4, 12), M.chrome);
  pole.position.y = 0.28;
  g.add(base, rim, pole);

  const tee = new Group();
  tee.position.y = 1.52;
  g.add(tee);
  const mat = cloth(null);
  const geo = new ExtrudeGeometry(sil(SH.tee), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.07, bevelSegments: 6, curveSegments: 16 });
  geo.translate(0, 0, -0.08);
  geo.computeVertexNormals();
  const body = new Mesh(geo, mat);
  tee.add(body);
  const zf = 0.2;
  const neck = (z) => [V(-0.17, 0.005, z), V(-0.11, -0.035, z), V(0, -0.085, z), V(0.11, -0.035, z), V(0.17, 0.005, z)];
  const rib = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.7, sheen: 0.6, sheenColor: 0xffffff });
  tee.add(new Mesh(tube(neck(zf), 0.03, 0.03, 0xffffff, 24, 8), rib));
  const back = new Mesh(tube(neck(-zf).map((p) => p.setY(p.y * 0.3 + 0.01)), 0.03, 0.03, 0xffffff, 24, 8), rib);
  tee.add(back);
  // Sleeve hems and the bottom hem in a contrast rib.
  const logo = new Mesh(new ExtrudeGeometry(vMark(), { depth: 0.01, bevelEnabled: false }), M.gloss(0xffd23f));
  logo.scale.setScalar(0.06); logo.position.set(-0.17, -0.3, zf + 0.004);
  tee.add(logo);
  const tag = hangTag(M, '#ffd23f');
  tag.position.set(0.47, -0.55, 0.2); tag.rotation.y = -0.3;
  const string = new Mesh(tube([V(0.44, -0.4, 0.2), V(0.46, -0.44, 0.2), V(0.47, -0.48, 0.2)], 0.003, 0.003, 0xffffff, 6, 4), M.vc);
  tee.add(tag, string);

  let key = '', pop = 0;
  function setLook(color, print) {
    const k = color + print;
    if (k === key) return false;
    key = k;
    const ink = lum(color) > 0.55 ? '#1d1442' : '#ffffff';
    const accent = color === '#ffd23f' ? '#ff2e88' : '#ffd23f';
    const kind = print === 'plain' ? 'jersey' : print;
    mat.map = rep(pattern(kind, color, ink, accent), 2.4);
    mat.needsUpdate = true;
    rib.color.set(print === 'plain' ? new Color(color).lerp(new Color(0xffffff), 0.55) : ink);
    logo.material.color.set(accent);
    return true;
  }
  return {
    group: g, spin: 0.3, rot: -0.3, margin: 1.12, elev: 0.18,
    update(t, dt, v, reduced) {
      if (setLook(v.el.dataset.color || '#ff2e88', v.el.dataset.print || 'plain') && t > 0.5) { v.vel = reduced ? 0 : 7; pop = 1; }
      pop = Math.max(0, pop - dt * 2.5);
      const s = 1 + Math.sin(pop * Math.PI) * 0.06;
      tee.scale.set(s, s, s);
      tee.position.y = 1.52 + (reduced ? 0 : Math.sin(t * 1.4) * 0.03);
      tag.rotation.z = reduced ? 0 : Math.sin(t * 2) * 0.12;
    },
  };
}

/* ---------- how it's made ---------- */

function sketchTex() {
  return tex(512, 384, (g, w, h) => {
    g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,120,220,.12)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // Fashion figure in a pink dress.
    g.lineWidth = 4; g.strokeStyle = '#1d1442'; g.lineCap = 'round';
    g.beginPath(); g.arc(150, 70, 20, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(150, 90); g.lineTo(150, 108); g.stroke();
    g.fillStyle = '#ff2e88';
    g.beginPath(); g.moveTo(126, 112); g.lineTo(174, 112); g.lineTo(166, 180); g.lineTo(220, 310); g.lineTo(80, 310); g.lineTo(134, 180); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffd23f'; g.fillRect(132, 176, 36, 10);
    g.beginPath(); g.moveTo(126, 116); g.lineTo(100, 200); g.moveTo(174, 116); g.lineTo(202, 196); g.stroke();
    g.beginPath(); g.moveTo(130, 310); g.lineTo(126, 360); g.moveTo(170, 310); g.lineTo(174, 360); g.stroke();
    // Swatches and notes.
    RAINBOW.forEach((c, i) => { g.fillStyle = c; g.fillRect(300 + (i % 4) * 46, 60 + Math.floor(i / 4) * 52, 38, 40); });
    g.strokeStyle = '#7a6fa8'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(300, 200 + i * 28); for (let x = 300; x < 470 - i * 14; x += 12) g.lineTo(x, 200 + i * 28 + Math.sin(x * 0.4) * 3); g.stroke(); }
  });
}
function designView(M) {
  const g = stage(M, 0xff2e88, 0.7);
  const board = new Group();
  const panel = new Mesh(new BoxGeometry(0.92, 0.7, 0.03), [M.darkWood, M.darkWood, M.darkWood, M.darkWood, new MeshStandardMaterial({ map: sketchTex(), roughness: 0.9 }), M.darkWood]);
  panel.position.y = 0.45;
  const ledge = new Mesh(new BoxGeometry(0.94, 0.03, 0.07), M.darkWood);
  ledge.position.set(0, 0.09, 0.03);
  board.add(panel, ledge);
  [-0.36, 0.36].forEach((x) => { const leg = new Mesh(new CylinderGeometry(0.014, 0.014, 0.85, 8), M.darkWood); leg.position.set(x, 0.42, -0.1); leg.rotation.x = -0.28; board.add(leg); });
  board.position.set(0, 0.08, -0.12); board.rotation.x = -0.22;
  g.add(board);
  const pencil = new Group();
  const body = new Mesh(new CylinderGeometry(0.014, 0.014, 0.3, 6), M.gloss(0xffd23f));
  const tip = new Mesh(new ConeGeometry(0.014, 0.05, 6), M.wood);
  tip.position.y = 0.175;
  pencil.add(body, tip);
  pencil.rotation.set(0, 0, Math.PI / 2); pencil.position.set(0.12, 0.2, -0.06);
  board.add(pencil);
  // A fan of colour swatch cards that opens and closes.
  const fan = new Group();
  fan.position.set(0.2, 0.1, 0.34);
  const blades = RAINBOW.map((c, i) => {
    const b = new Group();
    const card = new Mesh(new RoundedBoxGeometry(0.42, 0.012, 0.09, 2, 0.005), M.gloss(c));
    card.position.x = -0.18;
    b.add(card);
    b.position.y = i * 0.013;
    fan.add(b);
    return b;
  });
  const pin = new Mesh(new CylinderGeometry(0.014, 0.014, 0.11, 12), M.gold);
  pin.position.y = 0.045;
  fan.add(pin);
  g.add(fan);
  return {
    group: g, spin: 0.25, rot: 0.35, sway: 0.15, elev: 0.3,
    update(t, dt, v, reduced) {
      const open = reduced ? 1 : 0.5 + 0.5 * Math.sin(t * 0.9);
      blades.forEach((b, i) => { b.rotation.y = -0.2 + (i / (blades.length - 1)) * 1.4 * open; });
    },
  };
}

function scissors(M, hex = 0xff2e88) {
  const halves = [1, -1].map((s) => {
    const h = new Group();
    const bl = new Shape();
    bl.moveTo(0, 0.02); bl.lineTo(0.42, 0.004); bl.lineTo(0.42, -0.002); bl.lineTo(0, -0.03); bl.closePath();
    const blade = new Mesh(new ExtrudeGeometry(bl, { depth: 0.008, bevelEnabled: false }), M.steel);
    blade.rotation.x = -Math.PI / 2;
    blade.position.y = s > 0 ? 0.008 : 0;
    const ring = new Mesh(new TorusGeometry(0.06, 0.017, 10, 28), M.gloss(hex));
    ring.rotation.x = Math.PI / 2; ring.position.set(-0.11, 0.008, 0);
    const neck = new Mesh(new BoxGeometry(0.06, 0.016, 0.03), M.gloss(hex));
    neck.position.set(-0.04, 0.008, 0);
    h.add(blade, ring, neck);
    return h;
  });
  const g = new Group();
  g.add(...halves);
  const screw = new Mesh(new CylinderGeometry(0.016, 0.016, 0.03, 12), M.gold);
  screw.position.y = 0.01;
  g.add(screw);
  g.userData.open = (a) => { halves[0].rotation.y = a; halves[1].rotation.y = -a; };
  return g;
}
function cutView(M) {
  const g = stage(M, 0xff8c1a, 0.7);
  const cols = ['#7b3ff2', '#3ab6ff', '#18c3b0', '#7ccf2a', '#ffd23f', '#ff2e88'];
  cols.forEach((c, i) => {
    const l = new Mesh(new BoxGeometry(0.92, 0.024, 0.66), cloth(null, c, FrontSide));
    l.position.set((i % 2) * 0.012 - 0.006, 0.1 + i * 0.024, (i % 3) * 0.01 - 0.01);
    g.add(l);
  });
  const top = 0.1 + cols.length * 0.024 - 0.012;
  // Paper pattern of a T-shirt laid on top, with a dashed cutting line.
  const pat = new Mesh(new ShapeGeometry(sil(SH.tee)), M.paper);
  pat.rotation.x = -Math.PI / 2; pat.scale.setScalar(0.5); pat.position.set(-0.08, top + 0.003, -0.26);
  g.add(pat);
  const dashM = new MeshBasicMaterial({ color: 0x1d1442 });
  const pts = SH.tee.concat(SH.tee.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    const L = Math.hypot(x1 - x0, y1 - y0);
    for (let d = 0.02; d < L; d += 0.06) {
      const k = d / L;
      const dash = new Mesh(new BoxGeometry(0.014, 0.002, 0.004), dashM);
      dash.position.set(-0.08 + (x0 + (x1 - x0) * k) * 0.5, top + 0.005, -0.26 - (y0 + (y1 - y0) * k) * 0.5);
      dash.rotation.y = -Math.atan2(y1 - y0, x1 - x0) * -1;
      g.add(dash);
    }
  }
  const sc = scissors(M);
  sc.position.set(0.3, top + 0.02, 0.18); sc.rotation.y = 2.4;
  g.add(sc);
  return {
    group: g, spin: 0.25, rot: -0.3, sway: 0.12, elev: 0.6, margin: 1.05,
    update(t, dt, v, reduced) { sc.userData.open(reduced ? 0.25 : 0.06 + 0.22 * Math.abs(Math.sin(t * 2.6))); },
  };
}

function stitchView(M) {
  const g = stage(M, 0x18c3b0, 0.72);
  const body = M.gloss(0xff2e88);
  const cream = M.gloss(0xfff4e0);
  const m = new Group();
  const base = new Mesh(new RoundedBoxGeometry(1.0, 0.08, 0.5, 3, 0.025), cream);
  base.position.y = 0.04;
  const pillar = new Mesh(new RoundedBoxGeometry(0.2, 0.5, 0.24, 3, 0.04), body);
  pillar.position.set(0.32, 0.33, 0);
  const arm = new Mesh(new RoundedBoxGeometry(0.82, 0.17, 0.22, 3, 0.05), body);
  arm.position.set(0.0, 0.6, 0);
  const head = new Mesh(new RoundedBoxGeometry(0.18, 0.28, 0.24, 3, 0.04), body);
  head.position.set(-0.33, 0.5, 0);
  const stripeM = M.gloss(0xffd23f);
  const stripe = new Mesh(new BoxGeometry(0.62, 0.03, 0.01), stripeM);
  stripe.position.set(0.0, 0.6, 0.112);
  const wheel = new Mesh(new CylinderGeometry(0.12, 0.12, 0.05, 32), cream);
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0.44, 0.56, 0);
  const spoke = new Mesh(new BoxGeometry(0.052, 0.2, 0.03), stripeM);
  spoke.position.set(0.44, 0.56, 0);
  const needleBar = new Group();
  const bar = new Mesh(new CylinderGeometry(0.012, 0.012, 0.16, 10), M.chrome);
  const needle = new Mesh(new CylinderGeometry(0.004, 0.002, 0.08, 6), M.chrome);
  needle.position.y = -0.12;
  needleBar.add(bar, needle);
  needleBar.position.set(-0.36, 0.33, 0.05);
  const foot = new Mesh(new BoxGeometry(0.06, 0.012, 0.05), M.chrome);
  foot.position.set(-0.36, 0.165, 0.05);
  const plate = new Mesh(new BoxGeometry(0.22, 0.006, 0.18), M.chrome);
  plate.position.set(-0.32, 0.083, 0.05);
  const sp = spool(M, 0xffd23f);
  sp.scale.setScalar(0.8); sp.position.set(0.12, 0.78, 0);
  const threadLine = new Mesh(tube([V(0.12, 0.84, 0.05), V(-0.1, 0.8, 0.12), V(-0.3, 0.7, 0.13), V(-0.36, 0.42, 0.06)], 0.003, 0.003, 0xffd23f, 16, 4), M.vc);
  m.add(base, pillar, arm, head, stripe, wheel, spoke, needleBar, foot, plate, sp, threadLine);
  // Fabric feeding under the needle, with a line of stitches moving along.
  const fm = rep(pattern('stitch', '#7b3ff2', '#ffd23f'), 3, 1);
  const fabric = new Mesh(new BoxGeometry(0.9, 0.008, 0.26), cloth(fm, 0xffffff, FrontSide));
  fabric.position.set(-0.32, 0.092, 0.05);
  m.add(fabric);
  m.position.y = 0.08;
  g.add(m);
  return {
    group: g, spin: 0.2, rot: -0.45, sway: 0.2, elev: 0.3, margin: 1.05,
    update(t, dt, v, reduced) {
      if (reduced) return;
      needleBar.position.y = 0.31 + Math.sin(t * 14) * 0.035;
      wheel.rotation.x = -t * 4; spoke.rotation.x = -t * 4;
      fm.offset.x = (t * 0.25) % 1;
      sp.rotation.y = t * 3;
    },
  };
}

function packView(M) {
  const g = stage(M, 0x7b3ff2, 0.72);
  const box = new Group();
  const W = 0.86, D = 0.62, H = 0.36, th = 0.012;
  const add = (w, h, d, x, y, z) => { const m = new Mesh(new BoxGeometry(w, h, d), M.kraft); m.position.set(x, y, z); box.add(m); };
  add(W, th, D, 0, th / 2, 0);
  add(W, H, th, 0, H / 2, D / 2); add(W, H, th, 0, H / 2, -D / 2);
  add(th, H, D, W / 2, H / 2, 0); add(th, H, D, -W / 2, H / 2, 0);
  // Open flaps.
  [[W, 0.24, 0, D / 2, 1], [W, 0.24, 0, -D / 2, -1]].forEach(([w, f, x, z, s]) => {
    const fl = new Mesh(new BoxGeometry(w, th, f), M.kraft);
    fl.geometry.translate(0, 0, s * f / 2);
    fl.position.set(x, H, z); fl.rotation.x = s * 0.55;
    box.add(fl);
  });
  [[1], [-1]].forEach(([s]) => {
    const fl = new Mesh(new BoxGeometry(0.2, th, D), M.kraft);
    fl.geometry.translate(s * 0.1, 0, 0);
    fl.position.set(s * W / 2, H, 0); fl.rotation.z = -s * 0.5;
    box.add(fl);
  });
  // Printed label on the front.
  const lbl = new Mesh(new PlaneGeometry(0.34, 0.16), new MeshStandardMaterial({ map: cartonLabel(), roughness: 0.8 }));
  lbl.position.set(0, 0.18, D / 2 + th / 2 + 0.002);
  box.add(lbl);
  box.position.y = 0.08;
  g.add(box);
  const cols = ['#ff2e88', '#ffd23f', '#18c3b0', '#ff8c1a'];
  const tees = cols.map((c, i) => {
    const t = new Mesh(new RoundedBoxGeometry(0.7, 0.08, 0.48, 3, 0.035), cloth(rep(pattern('jersey', c), 2), 0xffffff, FrontSide));
    t.position.set(0, 0.08 + 0.05 + i * 0.085, 0);
    t.userData.rest = t.position.y;
    box.parent.add(t);
    return t;
  });
  return {
    group: g, spin: 0.25, rot: 0.4, sway: 0.1, elev: 0.55, margin: 1.05,
    update(t, dt, v, reduced) {
      const p = reduced ? 0.8 : (t / 6) % 1;
      tees.forEach((m, i) => {
        const a = 0.08 + i * 0.16;
        const k = smooth(a, a + 0.12, p);
        const bounce = Math.sin(smooth(a + 0.12, a + 0.2, p) * Math.PI) * 0.02;
        const gone = smooth(0.9, 0.98, p);
        m.position.y = m.userData.rest + (1 - k) * 0.9 + bounce;
        m.rotation.y = (1 - k) * 0.8 * (i % 2 ? 1 : -1);
        m.scale.setScalar(Math.max(0.001, 1 - gone));
        m.visible = k > 0.001;
      });
    },
  };
}
let CL;
function cartonLabel() {
  return CL ||= tex(256, 120, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = INK; g.font = `800 30px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    spaced(g, 'VASTRIKA', w / 2, 36, 2);
    g.font = `700 20px ${SANS}`; g.fillStyle = '#ff2e88';
    g.fillText('POLO · M · 24 PCS', w / 2, 74);
    for (let x = 30; x < 226; x += 5) { g.fillStyle = INK; g.fillRect(x, 94, (x * 7) % 3 + 1, 18); }
  });
}

/* ---------- fabric wheel ---------- */

function fabricWheel(M) {
  const g = new Group();
  const R = 1.0;
  const disc = new Mesh(new CylinderGeometry(R, R * 0.97, 0.08, 96), M.white);
  disc.position.y = 0.04;
  g.add(disc);
  for (let i = 0; i < 14; i++) {
    const seg = new Mesh(new TorusGeometry(R - 0.004, 0.022, 8, 12, Math.PI * 2 / 14), M.gloss(RAINBOW[i % 7]));
    seg.rotation.set(Math.PI / 2, 0, (i / 14) * Math.PI * 2); seg.position.y = 0.06;
    g.add(seg);
  }
  const rolls = [
    ['jersey', '#ff2e88'], ['oxford', '#3ab6ff'], ['denim', '#2c4f9e'], ['block', '#18c3b0', '#ffffff', '#ff2e88'],
    ['slub', '#ffd23f'], ['handloom', '#ff8c1a', '#ffffff', '#7b3ff2'], ['fleece', '#7b3ff2'], ['twill', '#7ccf2a'],
  ];
  const flaps = [];
  rolls.forEach(([k, c, ink, ex], i) => {
    const a = (i / rolls.length) * Math.PI * 2;
    const r = 0.7;
    const bolt = new Group();
    const map = rep(pattern(k, c, ink, ex), 1.5, 2.4);
    const body = new Mesh(new CylinderGeometry(0.115, 0.115, 0.72, 40), cloth(map, 0xffffff, FrontSide));
    body.position.y = 0.08 + 0.36;
    const core = new Mesh(new CylinderGeometry(0.045, 0.045, 0.77, 16), M.kraft);
    core.position.y = 0.08 + 0.385;
    bolt.add(body, core);
    // A length of cloth hanging from the roll, moving a little.
    const flap = new Mesh(new PlaneGeometry(0.22, 0.56, 1, 12), cloth(map));
    flap.geometry.translate(0, -0.28, 0);
    flap.userData.base = flap.geometry.attributes.position.array.slice();
    flap.position.set(0, 0.08 + 0.68, 0.12);
    bolt.add(flap);
    flaps.push(flap);
    bolt.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    bolt.rotation.y = a;
    g.add(bolt);
  });
  // A rainbow cone of thread in the middle.
  const coneTex = tex(32, 256, (c, w, h) => { RAINBOW.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * h / 7, w, h / 7 + 1); }); for (let y = 0; y < h; y += 2) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, y, w, 1); } });
  const cone = new Mesh(new LatheGeometry([[0.2, 0], [0.19, 0.05], [0.1, 0.62], [0.06, 0.66]].map(([x, y]) => new Vector2(x, y)), 48), new MeshPhysicalMaterial({ map: coneTex, roughness: 0.5, sheen: 0.8, sheenColor: 0xffffff }));
  cone.position.y = 0.08;
  const coneCore = new Mesh(new CylinderGeometry(0.03, 0.05, 0.76, 16), M.kraft);
  coneCore.position.y = 0.08 + 0.38;
  g.add(cone, coneCore);
  return {
    group: g, spin: 0.22, rot: 0.2, elev: 0.62, margin: 0.86, noShadow: true,
    update(t, dt, v, reduced) {
      cone.rotation.y = -t * 0.6;
      if (reduced) return;
      flaps.forEach((f, i) => {
        const p = f.geometry.attributes.position, b = f.userData.base;
        for (let k = 0; k < p.count; k++) {
          const y = b[k * 3 + 1];
          const d = -y / 0.56;
          p.setZ(k, b[k * 3 + 2] + d * d * 0.08 + Math.sin(t * 2 + i + d * 4) * 0.025 * d);
        }
        p.needsUpdate = true;
        f.geometry.computeVertexNormals();
      });
    },
  };
}

/* ---------- hero: a dress form wearing a twirling printed dress ---------- */

function pinCushion(M) {
  const g = new Group();
  const geo = new SphereGeometry(0.22, 40, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 - 0.07 * Math.abs(Math.sin(Math.atan2(z, x) * 4));
    p.setXYZ(i, x * k, y * 0.72, z * k);
  }
  geo.computeVertexNormals();
  const ball = new Mesh(geo, cloth(null, 0xe8323c, FrontSide));
  ball.position.y = 0.16;
  const leaf = new Mesh(new ConeGeometry(0.1, 0.05, 5), cloth(null, 0x3fae3a, FrontSide));
  leaf.position.y = 0.33;
  g.add(ball, leaf);
  const heads = ['#ffd23f', '#3ab6ff', '#ffffff', '#7b3ff2', '#18c3b0', '#ff8c1a'];
  heads.forEach((c, i) => {
    const a = i * 1.05 + 0.3;
    const pin = new Group();
    const shaft = new Mesh(new CylinderGeometry(0.004, 0.004, 0.16, 6), M.chrome);
    shaft.position.y = 0.08;
    const head = new Mesh(new SphereGeometry(0.022, 12, 8), M.gloss(c));
    head.position.y = 0.16;
    pin.add(shaft, head);
    pin.position.set(Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12);
    pin.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(pin);
  });
  return g;
}

function hero(M) {
  const g = new Group();
  const y0 = 0.14;
  // Round stage with a rainbow edge.
  const SR = 2.05;
  const st = new Mesh(new CylinderGeometry(SR, SR * 0.98, y0, 120), M.gloss(0x2a1a6b));
  st.position.y = y0 / 2;
  g.add(st);
  for (let i = 0; i < 21; i++) {
    const seg = new Mesh(new TorusGeometry(SR - 0.01, 0.04, 10, 12, Math.PI * 2 / 21), M.gloss(RAINBOW[i % 7]));
    seg.rotation.set(Math.PI / 2, 0, (i / 21) * Math.PI * 2); seg.position.y = y0;
    g.add(seg);
  }

  const form = new Group();
  g.add(form);
  // Tripod legs, pole and the dress form.
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + 0.5;
    form.add(new Mesh(tube([V(0, 0.62, 0), V(Math.cos(a) * 0.28, 0.32, Math.sin(a) * 0.28), V(Math.cos(a) * 0.5, y0 + 0.02, Math.sin(a) * 0.5)], 0.028, 0.022, 0x8a5a34, 12, 8), M.vc));
    const foot = new Mesh(new SphereGeometry(0.035, 12, 8), M.gold);
    foot.position.set(Math.cos(a) * 0.5, y0 + 0.02, Math.sin(a) * 0.5);
    form.add(foot);
  }
  const hub = new Mesh(new CylinderGeometry(0.06, 0.07, 0.1, 20), M.gold);
  hub.position.y = 0.63;
  const pole = new Mesh(new CylinderGeometry(0.024, 0.024, 1.15, 14), M.gold);
  pole.position.y = 0.63 + 0.575;
  form.add(hub, pole);
  const torsoProf = [[0, 1.72], [0.42, 1.74], [0.5, 1.86], [0.49, 2.0], [0.42, 2.18], [0.4, 2.26], [0.44, 2.45], [0.5, 2.62], [0.49, 2.78], [0.52, 2.9], [0.5, 2.96], [0.4, 3.03], [0.2, 3.07], [0.15, 3.11], [0.14, 3.24], [0.16, 3.26], [0, 3.27]];
  const torso = new Mesh(new LatheGeometry(torsoProf.map(([x, y]) => new Vector2(x, y)), 64), M.linen);
  torso.scale.z = 0.74;
  const cap = new Mesh(new SphereGeometry(0.11, 24, 14), M.darkWood);
  cap.position.y = 3.3; cap.scale.y = 0.8;
  form.add(torso, cap);

  // The dress: a lathe whose skirt flares out when it twirls.
  const dressProf = [[0.27, 3.03], [0.46, 2.985], [0.535, 2.9], [0.525, 2.78], [0.535, 2.62], [0.48, 2.45], [0.44, 2.26], [0.46, 2.15], [0.52, 2.0], [0.58, 1.85], [0.66, 1.65], [0.75, 1.45], [0.84, 1.25], [0.92, 1.08], [0.97, 0.98]];
  const SEG = low ? 64 : 96, P = dressProf.length;
  const dGeo = new LatheGeometry(dressProf.map(([x, y]) => new Vector2(x, y)), SEG);
  const base = dGeo.attributes.position.array.slice();
  const ang = new Float32Array(SEG + 1).map((_, i) => (i / SEG) * Math.PI * 2);
  const prints = [
    rep(pattern('ikat', '#ffffff'), 6, 3),
    rep(pattern('bandhani', '#d4176a', '#ffffff', '#ffd23f'), 7, 5),
    rep(pattern('block', '#18c3b0', '#ffffff', '#ff2e88'), 7, 5),
  ];
  const dMat = cloth(prints[0]);
  const dress = new Mesh(dGeo, dMat);
  dress.scale.z = 0.76;
  form.add(dress);
  const belt = new Mesh(new TorusGeometry(0.445, 0.03, 10, 64), M.gloss(0xffd23f));
  belt.rotation.x = Math.PI / 2; belt.scale.y = 0.76; belt.position.y = 2.26;
  form.add(belt);
  const shapeDress = (t, twirl, reduced) => {
    const p = dGeo.attributes.position;
    for (let i = 0; i <= SEG; i++) {
      const a = ang[i];
      for (let j = 0; j < P; j++) {
        const k = (i * P + j) * 3;
        const y = base[k + 1];
        const w = smooth(2.2, 0.98, y);
        if (w <= 0) continue;
        const wave = reduced ? 0 : Math.sin(a * 7 + t * 2.4) * 0.03 * (1 + twirl * 1.5);
        const s = 1 + w * (twirl * 0.42 + wave / Math.max(0.3, Math.hypot(base[k], base[k + 2])));
        p.array[k] = base[k] * s;
        p.array[k + 2] = base[k + 2] * s;
        p.array[k + 1] = y + w * twirl * 0.16;
      }
    }
    p.needsUpdate = true;
    dGeo.computeVertexNormals();
  };
  shapeDress(0, 0, true);

  // Measuring tape draped round the neck.
  const tapeTex = tex(1024, 32, (c, w, h) => {
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d1442';
    for (let i = 0; i < 160; i++) { const x = i * w / 160; c.fillRect(x, 0, 1.5, i % 10 ? (i % 5 ? 7 : 11) : 15); }
    c.font = `700 11px ${SANS}`; c.textAlign = 'center';
    for (let i = 10; i < 160; i += 10) c.fillText(String(i / 10 * 10), i * w / 160, h - 5);
  });
  const tapePts = [V(-0.2, 1.95, 0.39), V(-0.22, 2.3, 0.4), V(-0.25, 2.62, 0.42), V(-0.27, 2.9, 0.41), V(-0.29, 3.07, 0.16), V(-0.26, 3.11, -0.06), V(-0.14, 3.14, -0.16), V(0, 3.15, -0.18),
    V(0.14, 3.14, -0.16), V(0.26, 3.11, -0.06), V(0.29, 3.07, 0.16), V(0.27, 2.9, 0.41), V(0.26, 2.62, 0.43), V(0.25, 2.3, 0.41), V(0.24, 2.08, 0.39)];
  const tapeCurve = new CatmullRomCurve3(tapePts);
  const tape = new Mesh(strip(140), new MeshStandardMaterial({ map: tapeTex, roughness: 0.6, side: DoubleSide }));
  shapeStrip(tape.geometry, (s, c, side) => {
    tapeCurve.getPointAt(s, c);
    tapeCurve.getTangentAt(s, _t);
    _r.set(c.x, 0, c.z / 0.76).normalize();
    side.crossVectors(_t, _r).normalize().multiplyScalar(0.034);
    c.addScaledVector(_r, 0.01);
  });
  form.add(tape);

  // Props on the stage.
  const pc = pinCushion(M);
  pc.position.set(1.3, y0, 0.75);
  g.add(pc);
  const boltMap = rep(pattern('bandhani', '#7b3ff2', '#ffffff', '#ffd23f'), 3, 1.2);
  const bolt = new Mesh(new CylinderGeometry(0.16, 0.16, 0.95, 40), cloth(boltMap, 0xffffff, FrontSide));
  bolt.rotation.set(0, 0.5, Math.PI / 2); bolt.position.set(-1.25, y0 + 0.16, -0.55);
  const unrolled = new Mesh(new PlaneGeometry(0.95, 0.75), cloth(rep(pattern('bandhani', '#7b3ff2', '#ffffff', '#ffd23f'), 3, 2.4)));
  unrolled.rotation.set(-Math.PI / 2, 0, -0.5); unrolled.position.set(-1.25 + Math.sin(0.5) * 0.42, y0 + 0.004, -0.55 + Math.cos(0.5) * 0.42);
  g.add(bolt, unrolled);
  const sc = scissors(M, 0xff8c1a);
  sc.scale.setScalar(1.3); sc.position.set(0.55, y0 + 0.01, 1.4); sc.rotation.y = 0.9;
  sc.userData.open(0.22);
  g.add(sc);

  // A rainbow ribbon swirling round the form.
  const ribTex = tex(512, 8, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); RAINBOW.concat(RAINBOW[0]).forEach((col, i) => gr.addColorStop(i / 7, col)); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  ribTex.wrapS = RepeatWrapping; ribTex.repeat.set(2, 1);
  const ribbon = new Mesh(strip(low ? 120 : 200), new MeshPhysicalMaterial({ map: ribTex, roughness: 0.35, sheen: 1, sheenColor: 0xffffff, side: DoubleSide }));
  ribbon.frustumCulled = false;
  const shapeRibbon = (t, open) => shapeStrip(ribbon.geometry, (s, c, side) => {
    const a = s * Math.PI * 4.2 + t * 0.7;
    const R = 1.22 + 0.1 * Math.sin(s * 9 + t) + open * 0.3;
    c.set(Math.cos(a) * R, 0.55 + s * (2.55 + open * 0.5) + Math.sin(s * 6 - t * 1.5) * 0.08, Math.sin(a) * R);
    const tw = Math.sin(s * 10 - t * 2) * 0.7;
    side.set(Math.cos(a) * Math.sin(tw), Math.cos(tw), Math.sin(a) * Math.sin(tw)).multiplyScalar(0.06 * smooth(0, 0.08, s) * smooth(1, 0.92, s) + 0.004);
  });
  shapeRibbon(0, 0);
  g.add(ribbon);

  // Spools and buttons orbit the form; on scroll they spiral up.
  const r = rng(5);
  const spools = RAINBOW.map((c) => { const s = spool(M, c); g.add(s); return s; });
  const nB = low ? 18 : 30;
  const btns = new InstancedMesh(buttonGeo(0.055), [M.buttonSide, M.buttonTop, M.buttonTop], nB);
  for (let i = 0; i < nB; i++) btns.setColorAt(i, new Color(RAINBOW[i % 7]));
  g.add(btns);
  const items = Array.from({ length: spools.length + nB }, (_, i) => ({ s: i / (spools.length + nB), ph: r() * 6.28, off: (r() - 0.5) * 0.3 }));
  // Interleave so spools spread evenly round the ring.
  const order = items.map((_, i) => i).sort((a, b) => ((a * 7) % items.length) - ((b * 7) % items.length));
  const pos = new Vector3();
  const place = (t, open) => {
    let bi = 0;
    order.forEach((idx, n) => {
      const b = items[idx];
      const a = b.s * Math.PI * 2 + t * 0.3;
      const rr = 1.72 + b.off;
      const rx = Math.cos(a) * rr, rz = Math.sin(a) * rr;
      const ry = 1.7 + Math.sin(a * 2 + 1) * 0.22 + Math.sin(t * 1.3 + b.ph) * 0.05;
      const ha = b.s * Math.PI * 4 + t * 0.5;
      const hr = 1.1 + b.s * 0.7;
      pos.set(MathUtils.lerp(rx, Math.cos(ha) * hr, open), MathUtils.lerp(ry, 0.6 + b.s * 3.1, open), MathUtils.lerp(rz, Math.sin(ha) * hr, open));
      if (n < spools.length) {
        const sp = spools[n];
        sp.position.copy(pos);
        sp.rotation.set(0.4 + Math.sin(t + b.ph) * 0.3, t * 0.8 + b.ph, 0.3);
        sp.scale.setScalar(1.25);
      } else {
        tmp.position.copy(pos);
        tmp.rotation.set(t * 0.9 + b.ph, t * 0.6 + b.ph, b.ph);
        tmp.scale.setScalar(1);
        tmp.updateMatrix();
        btns.setMatrixAt(bi++, tmp.matrix);
      }
    });
    btns.instanceMatrix.needsUpdate = true;
  };
  place(0, 0);

  let spin = 0, twirl = 0, open = 0, twist = 0, printIdx = 0;
  return {
    group: g, full: true, fov: 30, margin: 0.88, elev: 0.26, size: { w: 4.4, h: 3.55 },
    update(t, dt, v, reduced) {
      const pr = MathUtils.clamp(window.scrollY / Math.max(200, v.rect.height * 0.45), 0, 1);
      // A twirl also happens by itself every 12 seconds.
      const ph = (t / 12) % 1;
      const cycle = reduced ? 0 : smooth(0.35, 0.5, ph) * (1 - smooth(0.62, 0.85, ph));
      const target = (reduced ? 0 : Math.sin(t * 0.15) * 0.15) - 0.3 + pr * 0.5;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      const tw = reduced ? 0 : Math.max(smooth(0.05, 0.9, pr), cycle);
      twirl += (tw - twirl) * Math.min(1, dt * 3);
      if (!reduced) twist += dt * (0.35 + twirl * 4.5);
      form.rotation.y = twist;
      const idx = reduced ? 0 : Math.floor(t / 12 + 0.5) % prints.length;
      if (idx !== printIdx) { printIdx = idx; dMat.map = prints[idx]; dMat.needsUpdate = true; }
      if (!reduced) dMat.map.offset.x = (t * 0.01) % 1;
      shapeDress(t, twirl, reduced);
      const oT = smooth(0.05, 0.95, pr);
      open += (oT - open) * (reduced ? 1 : Math.min(1, dt * 4));
      shapeRibbon(reduced ? 0 : t, open);
      place(reduced ? 0 : t, open);
      return Math.abs(target - spin) > 0.001 || Math.abs(oT - open) > 0.001;
    },
  };
}

/* ---------- which model goes in which slot ---------- */

function BUILD(M) {
  return {
    hero: () => hero(M),
    tees: () => teesCard(M),
    shirts: () => shirtCard(M),
    kurtas: () => kurtaCard(M),
    kids: () => kidsCard(M),
    denim: () => denimCard(M),
    acc: () => accCard(M),
    lab: () => labTee(M),
    design: () => designView(M),
    cut: () => cutView(M),
    stitch: () => stitchView(M),
    pack: () => packView(M),
    fabrics: () => fabricWheel(M),
  };
}
