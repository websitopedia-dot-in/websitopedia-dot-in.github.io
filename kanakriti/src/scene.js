/*
 * Kanakriti Jewel Works (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The casting tree, the crucible, the
 * resin printer, the stone setting, the polishing wheel, the laser marker,
 * the jewellery ranges, the purity ingot, the gem tray and the trade case are
 * all built in code; the ingot stamp is drawn on a 2D canvas. There are no
 * image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-metal (hero), data-mix /
 * data-stamp / data-col (purity lab) or data-gem (gem room).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning and the machine loops; the scene then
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
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, ExtrudeGeometry, Shape,
  BufferGeometry, Float32BufferAttribute,
  Vector2, Vector3, Box3, Color, MathUtils, Quaternion,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, Sprite, SpriteMaterial, AdditiveBlending,
} from 'three';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const DISPLAY = '"Marcellus", Georgia, serif';
const SANS = '"Manrope", system-ui, sans-serif';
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

// A dark studio with bright soft boxes for the metals, and a grey room hung
// with many small lights for the stones (diamonds look dark in a dark room).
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

// A brighter studio for the stones: a grey room hung with many small lights,
// so every facet catches something (diamonds look dark in a dark room).
function stoneEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: 0x5a6068, side: BackSide })));
  const r = rng(99);
  const cols = [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xcfe3ff, 0xffe0bd, 0xffc8ee, 0xc8ffe6];
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, el = (r() - 0.35) * 1.6, d = 7;
    const m = new Mesh(new PlaneGeometry(0.5 + r() * 1.6, 0.5 + r() * 1.6),
      new MeshBasicMaterial({ color: new Color(cols[i % cols.length]).multiplyScalar(2.5 + r() * 4), side: DoubleSide }));
    m.position.set(Math.cos(a) * d * Math.cos(el), Math.sin(el) * d, Math.sin(a) * d * Math.cos(el));
    m.lookAt(0, 0, 0); s.add(m);
  }
  const top = new Mesh(new PlaneGeometry(9, 9), new MeshBasicMaterial({ color: new Color(0xffffff).multiplyScalar(4), side: DoubleSide }));
  top.position.y = 5.9; top.rotation.x = Math.PI / 2; s.add(top);
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(s, 0.004).texture;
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
  const gemEnv = stoneEnv(renderer);
  for (const k of GEMS) M[k].envMap = gemEnv;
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
    grd.addColorStop(0, 'rgba(14,22,40,0.45)');
    grd.addColorStop(0.45, 'rgba(14,22,40,0.16)');
    grd.addColorStop(1, 'rgba(14,22,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(size, size * 0.8),
    new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

/* ---------- stones, sparkles and chains ---------- */

const FIRE = ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#d4e4ff', '#ffe2c2', '#f4d8ff', '#d6fff0', '#fff5cf'];
const diaCache = new Map();
function diamondGeo(R = 0.5, seed = 7) {
  const key = R + ':' + seed;
  if (diaCache.has(key)) return diaCache.get(key);
  const gT = 0.025 * R, crownH = 0.32 * R, rt = 0.57 * R, yt = gT + crownH, pav = 0.86 * R;
  const rs = 0.8 * R, ys = gT + crownH * (R - rs) / (R - rt), rl = 0.24 * R;
  const P = (r, a, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);
  const A = (k) => k * Math.PI / 4, E = Math.PI / 8;
  const T = [], S = [], L = [], G = [], Gb = [];
  for (let k = 0; k < 8; k++) {
    T.push(P(rt, A(k), yt)); S.push(P(rs, A(k) + E, ys));
    L.push(P(rl, A(k) + E, -gT - pav * (1 - rl / R)));
  }
  for (let j = 0; j < 16; j++) { G.push(P(R, j * E, gT)); Gb.push(P(R, j * E, -gT)); }
  const C = V(0, -gT - pav, 0), Tc = V(0, yt, 0);
  const tris = [];
  const add = (a, b, c) => tris.push([a, b, c]);
  const quad = (a, b, c, d) => { add(a, b, c); add(a, c, d); };
  for (let k = 0; k < 8; k++) {
    const k1 = (k + 1) % 8, k7 = (k + 7) % 8, j = 2 * k;
    add(Tc, T[k], T[k1]);
    add(T[k], T[k1], S[k]);
    quad(T[k], S[k], G[j], S[k7]);
    add(S[k], G[j], G[j + 1]); add(S[k], G[j + 1], G[(j + 2) % 16]);
    add(L[k], Gb[j], Gb[j + 1]); add(L[k], Gb[j + 1], Gb[(j + 2) % 16]);
    quad(C, L[k7], Gb[j], L[k]);
  }
  for (let j = 0; j < 16; j++) quad(G[j], G[(j + 1) % 16], Gb[(j + 1) % 16], Gb[j]);
  const mid = V(0, (yt + C.y) / 2, 0);
  const pos = [], col = [], r = rng(seed), cc = new Color();
  const ab = new Vector3(), ac = new Vector3(), n = new Vector3(), m = new Vector3();
  for (let [a, b, c] of tris) {
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    m.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(mid);
    if (n.dot(m) < 0) [b, c] = [c, b];
    cc.set(FIRE[Math.floor(r() * FIRE.length)]);
    for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(cc.r, cc.g, cc.b); }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.userData = { top: yt, bottom: C.y, R, pav };
  diaCache.set(key, geo);
  return geo;
}

/* ---------- sparkles: little stars that wink on the stones ---------- */

let starTex;
function makeSparkles(points, size = 0.12, seed = 3) {
  starTex ||= tex(128, 128, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, w / 2);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.12, 'rgba(255,250,235,.85)');
    glow.addColorStop(0.35, 'rgba(255,240,210,.12)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    const ray = (ang, len, wid) => {
      g.save(); g.translate(cx, cy); g.rotate(ang);
      const lg = g.createLinearGradient(-len, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.fill(); g.restore();
    };
    ray(0, 64, 2.4); ray(Math.PI / 2, 64, 2.4); ray(Math.PI / 4, 30, 1.6); ray(-Math.PI / 4, 30, 1.6);
  });
  const g = new Group();
  const r = rng(seed);
  const list = points.map((p) => {
    const s = new Sprite(new SpriteMaterial({ map: starTex, color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    s.position.copy(p); s.scale.setScalar(0.0001);
    s.userData = { ph: r() * 20, sp: 0.6 + r() * 1.1, s: size * (0.6 + r() * 0.7) };
    g.add(s); return s;
  });
  return {
    group: g,
    update(t, amount = 1) {
      for (const s of list) {
        const u = s.userData;
        const k = Math.pow(Math.max(0, Math.sin(t * u.sp + u.ph)), 10) * amount;
        s.material.opacity = k;
        s.scale.setScalar(Math.max(0.0001, u.s * (0.35 + k)));
        s.material.rotation = t * 0.3 + u.ph;
      }
    },
  };
}
// Points on a stone's crown for its sparkles.
function crownPoints(R, n, y0 = 0, seed = 5) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = R * (0.15 + r() * 0.8);
    out.push(V(Math.cos(a) * d, y0 + R * (0.36 - 0.3 * d / R), Math.sin(a) * d));
  }
  return out;
}

/* ---------- small helpers ---------- */

function setAt(inst, i, pos, quat, s) {
  tmp.position.copy(pos);
  if (quat) tmp.quaternion.copy(quat); else tmp.quaternion.identity();
  if (typeof s === 'number') tmp.scale.setScalar(s); else tmp.scale.copy(s || V(1, 1, 1));
  tmp.updateMatrix();
  inst.setMatrixAt(i, tmp.matrix);
}
const qFrom = (dir) => new Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
// Gold chain links along a curve (alternating flat and upright).
function chain(mat, curve, n, r = 0.014, tube = 0.0045) {
  const inst = new InstancedMesh(new TorusGeometry(r, tube, 6, 14), mat, n);
  const z = V(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const q = new Quaternion().setFromUnitVectors(V(1, 0, 0), tg);
    if (i % 2) q.multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
    tmp.position.copy(p); tmp.quaternion.copy(q); tmp.scale.set(1.35, 1, 1); tmp.updateMatrix();
    inst.setMatrixAt(i, tmp.matrix);
  }
  void z;
  return inst;
}
// Beads (instanced spheres) along a curve.
function beads(curve, n, mat, r, every = 0, mat2 = null, r2 = 0) {
  const geo = new SphereGeometry(1, 14, 10);
  const nb = every ? n - Math.floor(n / every) : n;
  const a = new InstancedMesh(geo, mat, nb);
  const b = every ? new InstancedMesh(geo, mat2, Math.floor(n / every)) : null;
  let ia = 0, ib = 0;
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / (n - 1));
    if (every && i % every === every - 1 && ib < b.count) setAt(b, ib++, p, null, r2);
    else if (ia < nb) setAt(a, ia++, p, null, r);
  }
  a.count = ia; if (b) b.count = ib;
  return b ? [a, b] : [a];
}


/* ---------- materials ---------- */

const std = (color, rough = 0.6, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const metal = (color, rough = 0.15) => new MeshPhysicalMaterial({ color, metalness: 1, roughness: rough });
const gemMat = (color, emissive) => new MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.04, vertexColors: true, clearcoat: 1, emissive, emissiveIntensity: 0.6 });
const GEMS = ['diamond', 'cz', 'ruby', 'emerald', 'sapphire', 'amethyst', 'garnet'];

function materials() {
  return {
    g24: metal('#f2b33a', 0.15),
    g22: metal('#efbf5a', 0.16),
    g18: metal('#efc97e', 0.15),
    rose: metal('#e9a98e', 0.16),
    silver: metal('#e5e7ea', 0.11),
    plated: metal('#f3cf78', 0.22),
    brass: metal('#cf9f48', 0.3),
    copper: metal('#c8794a', 0.28),
    zinc: metal('#b8bfc6', 0.35),
    steel: metal('#cfd3d8', 0.25),
    steelDk: metal('#6b7178', 0.35),
    chrome: metal('#eef0f2', 0.06),
    graphite: std('#2b2d31', 0.75, 0.2, { side: DoubleSide }),
    rubber: std('#17191d', 0.8),
    navy: std('#1d2b4a', 0.45, 0.1),
    body: std('#e9ebee', 0.42, 0.1),
    dark: std('#22262e', 0.5, 0.2),
    wood: std('#9b6a3e', 0.6),
    woodDk: std('#6a4526', 0.7),
    plaster: std('#e8e2d6', 1),
    cotton: std('#f4efe4', 1),
    stitch: std('#c9bfae', 1),
    fileM: std('#3a3f47', 0.55, 0.6),
    leather: std('#253047', 0.5),
    satin: new MeshPhysicalMaterial({ color: '#f2ece2', roughness: 0.45, sheen: 0.6, sheenColor: '#ffffff' }),
    velvet: new MeshPhysicalMaterial({ color: '#1b2a4c', roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenColor: '#7c97d6' }),
    velvetR: new MeshPhysicalMaterial({ color: '#5a1426', roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenColor: '#e07a92' }),
    resin: new MeshPhysicalMaterial({ color: '#ff8a2a', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.85, clearcoat: 0.5 }),
    resinVat: new MeshPhysicalMaterial({ color: '#ff7a1a', roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }),
    lid: new MeshPhysicalMaterial({ color: '#ff8f2e', roughness: 0.15, transparent: true, opacity: 0.3, depthWrite: false }),
    molten: new MeshStandardMaterial({ color: '#ffc061', emissive: '#ff6a00', emissiveIntensity: 2.2, roughness: 0.4 }),
    spark: new MeshBasicMaterial({ color: new Color('#ffb347').multiplyScalar(2), toneMapped: false }),
    laser: new MeshBasicMaterial({ color: new Color('#ff2a3a').multiplyScalar(2), transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, blending: AdditiveBlending }),
    glass: new MeshPhysicalMaterial({ color: '#f2f6f8', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
    diamond: new MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.0, vertexColors: true, envMapIntensity: 1.6, iridescence: 0.35, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 700] }),
    cz: new MeshPhysicalMaterial({ color: 0xfbfbff, metalness: 1, roughness: 0.02, vertexColors: true, envMapIntensity: 1.4, iridescence: 0.6, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 800] }),
    ruby: gemMat('#c0122f', '#3a0410'),
    emerald: gemMat('#0f8a55', '#022314'),
    sapphire: gemMat('#1d48b5', '#04102e'),
    amethyst: gemMat('#8a3fc0', '#1d0630'),
    garnet: gemMat('#8a1020', '#200307'),
    pearl: new MeshPhysicalMaterial({ color: '#f3eee4', roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.45, iridescenceIOR: 1.35, sheen: 0.6, sheenColor: '#ffe3ef' }),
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
// A cut stone (or a pearl) of radius R, table facing +y.
function gem(M, key, R, seed = 7) {
  if (key === 'pearl') return new Mesh(new SphereGeometry(R * 0.85, 32, 24), M.pearl);
  const m = new Mesh(diamondGeo(R, seed), M[key]);
  if (key === 'ruby' || key === 'sapphire') m.scale.set(1.22, 1, 0.95);
  if (key === 'emerald') m.scale.set(1.32, 0.95, 0.9);
  if (key === 'amethyst') m.scale.set(1.1, 1.05, 1.1);
  return m;
}
const loop = (t, period) => ((t % period) + period) % period;

/* ---------- hero: a casting tree on a turntable, with a flask and crucible ---------- */

const METALS = {
  wax: { c: '#2f9e74', m: 0, r: 0.38 },
  g22: { c: '#efbf5a', m: 1, r: 0.16 },
  rose: { c: '#e9a98e', m: 1, r: 0.16 },
  silver: { c: '#e5e7ea', m: 1, r: 0.11 },
  plated: { c: '#f2d184', m: 1, r: 0.26 },
};

function castTree(mat, height = 1.55, tiers = 6, per = 6) {
  const g = new Group();
  const y0 = 0;
  g.add(cyl(0.032, 0.05, height, mat, 0, y0 + height / 2, 0, 20));
  g.add(ball(0.045, mat, 0, y0 + height, 0));
  const n = tiers * per, third = Math.ceil(n / 3);
  const branch = new InstancedMesh(new CylinderGeometry(0.011, 0.015, 1, 8), mat, n);
  const rings = new InstancedMesh(new TorusGeometry(0.07, 0.017, 10, 28), mat, third);
  const hex = new InstancedMesh(new CylinderGeometry(0.058, 0.058, 0.018, 6), mat, third);
  const petals = new InstancedMesh(new TorusGeometry(0.036, 0.013, 8, 18), mat, third);
  const dots = new InstancedMesh(new SphereGeometry(0.026, 12, 10), mat, third);
  const Z = V(0, 0, 1);
  let ir = 0, ih = 0, ip = 0;
  for (let t = 0; t < tiers; t++) {
    for (let k = 0; k < per; k++) {
      const i = t * per + k;
      const a = (k / per) * Math.PI * 2 + t * 0.52, e = 0.55;
      const d = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const L = 0.27 - t * 0.014;
      const s = V(0, y0 + 0.2 + t * (height - 0.35) / tiers, 0).addScaledVector(d, 0.03);
      setAt(branch, i, s.clone().addScaledVector(d, L / 2), qFrom(d), V(1, L, 1));
      const tan = V(-Math.sin(a), 0, Math.cos(a));
      const p = s.clone().addScaledVector(d, L + 0.06);
      const type = i % 3;
      if (type === 0 && ir < third) setAt(rings, ir++, p, new Quaternion().setFromUnitVectors(Z, tan), 1);
      else if (type === 1 && ih < third) setAt(hex, ih++, p.clone().addScaledVector(d, -0.005), new Quaternion().setFromUnitVectors(UP, tan), 1);
      else if (ip < third) {
        setAt(petals, ip, p, new Quaternion().setFromUnitVectors(Z, d), 1);
        setAt(dots, ip++, p, null, 1);
      }
    }
  }
  rings.count = ir; hex.count = ih; petals.count = ip; dots.count = ip;
  g.add(branch, rings, hex, petals, dots);
  return g;
}

function crucible(M) {
  const g = new Group();
  const pts = [[0, 0], [0.13, 0], [0.16, 0.04], [0.18, 0.28], [0.17, 0.3], [0.155, 0.3], [0.14, 0.06], [0, 0.06]];
  g.add(new Mesh(lathe(pts, 40), M.graphite));
  const top = new Mesh(CircleGeo(0.152), M.molten);
  top.rotation.x = -Math.PI / 2; top.position.y = 0.24;
  g.add(top);
  g.userData.top = top;
  return g;
}

function sparks(M, n, seed) {
  const im = new InstancedMesh(new SphereGeometry(0.012, 6, 5), M.spark, n);
  const r = rng(seed);
  im.userData.p = Array.from({ length: n }, () => ({ ph: r(), a: r() * 6.28, sp: 0.5 + r() * 0.8, d: 0.05 + r() * 0.15 }));
  for (let i = 0; i < n; i++) setAt(im, i, V(0, 0, 0), null, 0.001);
  im.userData.run = (t, k, origin, rise = 0.45) => {
    im.userData.p.forEach((q, i) => {
      const u = (t * q.sp + q.ph) % 1;
      const pos = origin.clone().add(V(Math.cos(q.a) * q.d * u, u * rise - u * u * rise * 0.6, Math.sin(q.a) * q.d * u));
      setAt(im, i, pos, null, Math.max(0.001, (1 - u) * k));
    });
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

function hero(M, el) {
  const g = new Group();
  const mat = new MeshPhysicalMaterial({ color: METALS.wax.c, metalness: 0, roughness: 0.38, clearcoat: 0.3 });
  g.add(cyl(1.25, 1.3, 0.08, M.steelDk, 0, 0.04, 0, 64));
  const plate = new Mesh(CircleGeo(1.2), M.navy);
  plate.rotation.x = -Math.PI / 2; plate.position.y = 0.081;
  g.add(plate);
  const top = 0.082;
  // rubber base with the sprue cone, and the tree
  g.add(cyl(0.34, 0.36, 0.05, M.rubber, 0, top + 0.025, 0, 40));
  g.add(cyl(0.06, 0.24, 0.16, mat, 0, top + 0.13, 0, 32));
  const tree = castTree(mat);
  tree.position.y = top + 0.2;
  g.add(tree);
  // steel flask with plaster inside
  const flask = new Group();
  flask.add(new Mesh(new CylinderGeometry(0.28, 0.28, 0.7, 40, 1, true), new MeshPhysicalMaterial({ color: '#cfd3d8', metalness: 1, roughness: 0.3, side: DoubleSide })));
  const pl = new Mesh(CircleGeo(0.27), M.plaster); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.32; flask.add(pl);
  const rim = new Mesh(new TorusGeometry(0.28, 0.012, 8, 48), M.steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.35; flask.add(rim);
  const hole = new Mesh(CircleGeo(0.05), M.dark); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.322; flask.add(hole);
  flask.position.set(-0.78, top + 0.35, -0.42);
  g.add(flask);
  // crucible on a little stand
  const cr = crucible(M);
  cr.position.set(0.8, top + 0.06, 0.38);
  g.add(cyl(0.2, 0.22, 0.06, M.steelDk, 0.8, top + 0.03, 0.38, 32));
  g.add(cr);
  const sp = sparks(M, 16, 11);
  g.add(sp);
  const glowAt = V(0.8, top + 0.06 + 0.26, 0.38);
  const ingots = [[-0.55, 0.62, 0.3], [-0.72, 0.5, -0.1]];
  ingots.forEach(([x, z, ry], i) => {
    const b = new Mesh(barGeo(), i ? M.silver : M.g24); b.scale.setScalar(0.3); b.position.set(x, top, z); b.rotation.y = ry; g.add(b);
  });

  const target = new Color(), cur = { m: 0, r: 0.38 };
  let glow = 0.3;
  return {
    group: g, rot: 0.5, spin: 0.2, fov: 26, margin: 1.05, elev: 0.3, look: 0.85, back: 0.3, shadow: true,
    update(t, dt) {
      const m = METALS[el.dataset.metal] || METALS.wax;
      target.set(m.c);
      const k = Math.min(1, dt * 4);
      mat.color.lerp(target, k);
      cur.m += (m.m - cur.m) * k; cur.r += (m.r - cur.r) * k;
      mat.metalness = cur.m; mat.roughness = cur.r; mat.clearcoat = 0.3 * (1 - cur.m);
      const gt = el.dataset.metal === 'wax' ? 0.5 : 2.6;
      glow += (gt - glow) * k;
      M.molten.emissiveIntensity = glow;
      sp.userData.run(t, reduce ? 0 : MathUtils.clamp((glow - 0.6) / 2, 0, 1), glowAt);
      return Math.abs(cur.m - m.m) > 0.01 || mat.color.getHex() !== target.getHex();
    },
  };
}

/* ---------- the ranges ---------- */

function pChain(M) {
  const g = new Group();
  g.add(cyl(0.64, 0.68, 0.12, M.velvet, 0, 0.06, 0, 56));
  const pts = [];
  for (let i = 0; i <= 140; i++) {
    const u = i / 140, a = u * Math.PI * 2 * 2.4, r = 0.13 + u * 0.4;
    pts.push(V(Math.cos(a) * r, 0.137, Math.sin(a) * r));
  }
  const curve = new CatmullRomCurve3(pts);
  g.add(chain(M.g22, curve, Math.floor(curve.getLength() / 0.025), 0.016, 0.0055));
  const end = curve.getPointAt(1);
  const cl = new Mesh(new TorusGeometry(0.032, 0.01, 8, 20), M.g22);
  cl.position.copy(end).add(V(0.04, 0, 0)); cl.rotation.x = Math.PI / 2;
  g.add(cl);
  // a second, rope chain hanging from a small stand
  g.add(cyl(0.012, 0.012, 0.75, M.steel, 0, 0.12 + 0.375, 0, 10));
  const hang = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, a = u * Math.PI * 2; hang.push(V(Math.sin(a) * 0.17, 0.86 - (1 - Math.cos(a)) * 0.2, Math.cos(a) * 0.05 - 0.05)); }
  g.add(chain(M.g18, new CatmullRomCurve3(hang, true), 70, 0.014, 0.005));
  return { group: g, rot: 0.3, spin: 0.3, elev: 0.5, look: 0.7, shadow: true };
}

function bustProfile() {
  return [[0, 0], [0.5, 0], [0.52, 0.03], [0.46, 0.12], [0.36, 0.3], [0.27, 0.44], [0.2, 0.56], [0.17, 0.68], [0.17, 0.95], [0.15, 0.97], [0, 0.97]];
}
function profR(prof, y) {
  for (let i = 1; i < prof.length; i++) {
    const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
    if (y >= y0 && y <= y1) return r0 + (r1 - r0) * ((y - y0) / Math.max(1e-6, y1 - y0));
  }
  return 0.17;
}
function pChoker(M) {
  const g = new Group();
  const prof = bustProfile();
  g.add(new Mesh(lathe(prof, 56), M.velvetR));
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const th = -1.75 + (i / 40) * 3.5;
    const y = 0.5 + 0.17 * (1 - Math.cos(th / 1.1)) * 0.75;
    const r = profR(prof, y) + 0.022;
    pts.push(V(Math.sin(th) * r, y, Math.cos(th) * r));
  }
  const curve = new CatmullRomCurve3(pts);
  g.add(new Mesh(new TubeGeometry(curve, 80, 0.011, 8, false), M.g22));
  beads(curve, 70, M.g22, 0.011).forEach((b) => g.add(b));
  const keys = ['ruby', 'emerald', 'ruby', 'emerald', 'diamond', 'emerald', 'ruby', 'emerald', 'ruby'];
  keys.forEach((k, i) => {
    const u = 0.22 + (i / (keys.length - 1)) * 0.56;
    const p = curve.getPointAt(u);
    const out = V(p.x, 0, p.z).normalize();
    const big = i === 4 ? 1.7 : 1.25;
    const cup = cyl(0.04 * big, 0.034 * big, 0.022, M.g22, 0, 0, 0, 20);
    cup.quaternion.copy(qFrom(out)); cup.position.copy(p).addScaledVector(out, 0.01);
    g.add(cup);
    const s = gem(M, k, 0.036 * big, i + 3);
    s.quaternion.copy(qFrom(out)); s.position.copy(p).addScaledVector(out, 0.022);
    g.add(s);
    const drop = p.clone().add(V(0, -0.055 * big, 0)).addScaledVector(out, 0.03);
    g.add(tube([[p.x, p.y - 0.03, p.z], [drop.x, drop.y + 0.02, drop.z]].map((q) => q), 0.003, M.g22, 4));
    const pe = ball(0.018 * big, M.pearl, drop.x, drop.y, drop.z, 18);
    g.add(pe);
  });
  return { group: g, rot: 0, spin: 0.25, clamp: 0.9, sway: 0.25, elev: 0.15, look: 0.95, shadow: true };
}

function pPayal(M) {
  const g = new Group();
  g.add(cyl(0.62, 0.66, 0.1, M.velvet, 0, 0.05, 0, 56));
  const pts = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push(V(Math.cos(a) * 0.42, 0.115, Math.sin(a) * 0.34)); }
  const curve = new CatmullRomCurve3(pts, true);
  g.add(chain(M.silver, curve, 120, 0.015, 0.005));
  const bellG = new SphereGeometry(0.026, 16, 12);
  const n = 16;
  const bells = new InstancedMesh(bellG, M.silver, n);
  const tops = new InstancedMesh(new TorusGeometry(0.01, 0.003, 6, 12), M.silver, n);
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt(i / n);
    const out = V(p.x, 0, p.z).normalize();
    setAt(tops, i, p.clone().addScaledVector(out, 0.022), new Quaternion().setFromUnitVectors(V(0, 0, 1), V(-out.z, 0, out.x)), 1);
    setAt(bells, i, p.clone().addScaledVector(out, 0.05).add(V(0, -0.005, 0)), null, V(1, 0.9, 1));
  }
  g.add(bells, tops);
  // the screw clasp
  const c = curve.getPointAt(0.5);
  g.add(cyl(0.02, 0.02, 0.06, M.silver, c.x, c.y, c.z, 12)).rotation;
  // a toe ring pair beside the payal
  for (let i = 0; i < 2; i++) {
    const tr = new Mesh(new TorusGeometry(0.06, 0.012, 10, 32), M.silver);
    tr.rotation.x = Math.PI / 2; tr.position.set(-0.06 + i * 0.15, 0.112, 0.02 + i * 0.03);
    g.add(tr);
    g.add(ball(0.02, M.silver, tr.position.x, 0.13, tr.position.z + 0.06, 14));
  }
  return { group: g, rot: 0.4, spin: 0.3, elev: 0.75, look: 0.6, shadow: true };
}

function pRing(M) {
  const g = new Group();
  g.add(cyl(0.16, 0.24, 0.3, M.navy, 0, 0.15, 0, 40));
  const ring = new Group();
  const band = new Mesh(new TorusGeometry(0.28, 0.035, 20, 80), M.g18);
  band.scale.z = 1.5;
  ring.add(band);
  const head = 0.28 + 0.03;
  ring.add(cyl(0.07, 0.04, 0.07, M.g18, 0, head + 0.02, 0, 24));
  const st = gem(M, 'sapphire', 0.13, 21);
  st.position.y = head + 0.07;
  ring.add(st);
  const halo = new InstancedMesh(diamondGeo(0.024, 4), M.diamond, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    setAt(halo, i, V(Math.cos(a) * 0.185, head + 0.055, Math.sin(a) * 0.15), null, 1);
  }
  ring.add(halo);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const pr = cyl(0.008, 0.01, 0.08, M.g18, Math.cos(a) * 0.13, head + 0.08, Math.sin(a) * 0.105, 8);
    pr.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    ring.add(pr);
  }
  const sk = makeSparkles(crownPoints(0.13, 6, head + 0.07, 2), 0.14, 5);
  ring.add(sk.group);
  ring.position.y = 0.3 + 0.28 - 0.04;
  g.add(ring);
  return { group: g, rot: 0.2, spin: 0.35, elev: 0.25, shadow: true, update(t) { sk.update(t, reduce ? 0.5 : 1); return false; } };
}

function pBangles(M) {
  const g = new Group();
  const stack = new Group();
  const mats = [M.plated, M.rose, M.plated];
  for (let i = 0; i < 3; i++) {
    const b = new Mesh(new TorusGeometry(0.4, 0.045, 18, 90), mats[i]);
    b.rotation.x = Math.PI / 2; b.rotation.y = (i - 1) * 0.06; b.position.y = 0.045 + i * 0.095;
    stack.add(b);
  }
  const cz = new InstancedMesh(diamondGeo(0.02, 9), M.cz, 44);
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const out = V(Math.cos(a), 0, Math.sin(a));
    setAt(cz, i, out.clone().multiplyScalar(0.44).add(V(0, 0.14, 0)), qFrom(out), 1);
  }
  stack.add(cz);
  stack.position.x = -0.3;
  g.add(stack);
  // a bangle cut open: brass core inside, gold layer outside
  const cut = new Group();
  const R = 0.36, T = 0.05, arc = Math.PI * 1.7;
  cut.add(new Mesh(new TorusGeometry(R, T, 20, 72, arc), M.plated));
  [0, arc].forEach((a) => {
    const p = V(Math.cos(a) * R, Math.sin(a) * R, 0);
    const tg = V(-Math.sin(a), Math.cos(a), 0);
    const q = new Quaternion().setFromUnitVectors(V(0, 0, 1), tg);
    const core = new Mesh(new CircleGeometry(T * 0.84, 28), M.brass);
    const skin = new Mesh(new RingGeometry(T * 0.84, T, 28), M.plated);
    for (const m of [core, skin]) { m.material = m.material.clone(); m.material.side = DoubleSide; m.position.copy(p); m.quaternion.copy(q); cut.add(m); }
  });
  cut.rotation.z = 0.483 * Math.PI;
  const holder = new Group();
  holder.add(cut);
  holder.position.set(0.5, R + T, 0.05);
  holder.rotation.y = -0.4;
  g.add(holder);
  return { group: g, rot: -0.2, spin: 0.25, clamp: 1.0, sway: 0.2, elev: 0.35, shadow: true };
}

function chandbali(M, seed) {
  const g = new Group();
  const d2r = Math.PI / 180;
  const s = new Shape();
  s.absarc(0, 0, 0.2, 142.2 * d2r, 397.8 * d2r, false);
  s.absarc(0, 0.06, 0.17, 21.6 * d2r, -201.6 * d2r, true);
  const geo = new ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 40 });
  geo.translate(0, 0, -0.011);
  g.add(new Mesh(geo, M.g22));
  const n = 7;
  const st = new InstancedMesh(diamondGeo(0.017, seed), M.ruby, n);
  const qz = new Quaternion().setFromUnitVectors(UP, V(0, 0, 1));
  for (let i = 0; i < n; i++) {
    const a = (205 + (i / (n - 1)) * 130) * d2r;
    setAt(st, i, V(Math.cos(a) * 0.178, Math.sin(a) * 0.178 + 0.02, 0.019), qz, 1);
  }
  g.add(st);
  const pn = 9;
  const pearls = new InstancedMesh(new SphereGeometry(0.019, 16, 12), M.pearl, pn);
  for (let i = 0; i < pn; i++) {
    const a = (200 + (i / (pn - 1)) * 140) * d2r;
    setAt(pearls, i, V(Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0), null, 1);
  }
  g.add(pearls);
  const cap = cyl(0.035, 0.035, 0.03, M.g22, 0, 0.17, 0, 24); cap.rotation.x = Math.PI / 2; g.add(cap);
  const em = gem(M, 'emerald', 0.026, seed + 1); em.quaternion.copy(qz); em.position.set(0, 0.17, 0.016); g.add(em);
  const lk = new Mesh(new TorusGeometry(0.018, 0.005, 6, 14), M.g22); lk.position.set(0, 0.215, 0); g.add(lk);
  const stud = cyl(0.04, 0.04, 0.02, M.g22, 0, 0.27, 0, 24); stud.rotation.x = Math.PI / 2; g.add(stud);
  const dm = gem(M, 'diamond', 0.03, seed + 2); dm.quaternion.copy(qz); dm.position.set(0, 0.27, 0.012); g.add(dm);
  return g;
}
function pEarrings(M) {
  const g = new Group();
  g.add(cyl(0.3, 0.34, 0.05, M.navy, 0, 0.025, 0, 40));
  g.add(cyl(0.018, 0.018, 0.86, M.navy, 0, 0.05 + 0.43, 0, 12));
  const bar = cyl(0.016, 0.016, 0.8, M.navy, 0, 0.9, 0, 12); bar.rotation.z = Math.PI / 2; g.add(bar);
  [-0.24, 0.24].forEach((x, i) => {
    const e = chandbali(M, 30 + i * 5);
    e.position.set(x, 0.9 - 0.3, 0.02);
    e.rotation.y = i ? -0.25 : 0.25;
    g.add(e);
    g.add(tube([[x, 0.9, 0], [x, 0.87, 0.02], [x, 0.84, 0.012]], 0.004, M.g22, 8));
  });
  return { group: g, rot: 0, spin: 0.25, clamp: 0.8, sway: 0.3, elev: 0.1, look: 1.0, shadow: true };
}

/* ---------- the making ---------- */

function sPrint(M) {
  const g = new Group();
  g.add(box(0.9, 0.28, 0.7, M.body, 0, 0.14, 0));
  g.add(box(0.5, 0.02, 0.06, M.dark, 0, 0.18, 0.352));
  g.add(box(0.62, 0.06, 0.46, M.steelDk, 0, 0.31, 0.05));
  g.add(box(0.56, 0.05, 0.4, M.resinVat, 0, 0.32, 0.05));
  g.add(box(0.08, 1.1, 0.08, M.steelDk, 0, 0.28 + 0.55, -0.3));
  const car = new Group();
  car.add(box(0.12, 0.08, 0.32, M.steelDk, 0, 0.04, -0.17));
  car.add(box(0.42, 0.03, 0.34, M.steel, 0, -0.01, 0.05));
  const tree = new Group();
  const ringM = new Mesh(new TorusGeometry(0.09, 0.022, 12, 40), M.resin);
  ringM.position.set(0, -0.17, 0.05);
  tree.add(ringM);
  for (const x of [-0.06, 0, 0.06]) tree.add(cyl(0.004, 0.004, 0.06, M.resin, x, -0.05, 0.05, 6));
  const pend = new Mesh(new CylinderGeometry(0.05, 0.05, 0.016, 6), M.resin); pend.rotation.x = Math.PI / 2; pend.position.set(0.15, -0.12, 0.05); tree.add(pend);
  tree.add(cyl(0.004, 0.004, 0.05, M.resin, 0.15, -0.05, 0.05, 6));
  const pend2 = pend.clone(); pend2.position.x = -0.15; tree.add(pend2);
  tree.add(cyl(0.004, 0.004, 0.05, M.resin, -0.15, -0.05, 0.05, 6));
  car.add(tree);
  car.position.y = 1.05;
  g.add(car);
  const lid = box(0.7, 0.55, 0.55, M.lid, 0, 0.28 + 0.6, 0.05); lid.visible = false; g.add(lid);
  return {
    group: g, rot: 0.6, spin: 0, clamp: 0.8, sway: 0.25, elev: 0.2, size: { w: 0.95, h: 1.4 }, shadow: true,
    update(t) {
      const u = reduce ? 0.7 : 0.5 + 0.5 * Math.sin(t * 0.8);
      car.position.y = 0.62 + u * 0.45;
      return false;
    },
  };
}

function sCast(M) {
  const g = new Group();
  g.add(box(1.0, 0.06, 0.6, M.steelDk, 0, 0.03, 0));
  const flask = new Group();
  flask.add(new Mesh(new CylinderGeometry(0.2, 0.2, 0.45, 40, 1, true), new MeshPhysicalMaterial({ color: '#cfd3d8', metalness: 1, roughness: 0.3, side: DoubleSide })));
  const pl = new Mesh(CircleGeo(0.195), M.plaster); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.2; flask.add(pl);
  const pool = new Mesh(CircleGeo(0.06), M.molten); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.205; flask.add(pool);
  flask.position.set(0.08, 0.06 + 0.225, 0);
  g.add(flask);
  const piv = new Group();
  piv.position.set(-0.1, 0.95, 0);
  const cr = crucible(M);
  cr.position.y = -0.13;
  piv.add(cr);
  const rod = cyl(0.014, 0.014, 0.55, M.steel, -0.42, 0.0, 0, 10); rod.rotation.z = Math.PI / 2; piv.add(rod);
  const ringT = new Mesh(new TorusGeometry(0.19, 0.014, 8, 40), M.steel); ringT.rotation.x = Math.PI / 2; ringT.position.y = 0.02; piv.add(ringT);
  piv.add(cyl(0.03, 0.03, 0.14, M.woodDk, -0.72, 0, 0, 12)).rotation;
  const hdl = piv.children[piv.children.length - 1]; hdl.rotation.z = Math.PI / 2;
  g.add(piv);
  const stream = new Mesh(new CylinderGeometry(0.02, 0.026, 1, 12), M.molten);
  stream.scale.set(1, 0.01, 1); stream.position.set(0.08, 0.5, 0);
  g.add(stream);
  const sp = sparks(M, 14, 4);
  g.add(sp);
  const land = V(0.08, 0.5, 0);
  return {
    group: g, rot: 0.25, spin: 0, clamp: 0.7, sway: 0.2, elev: 0.18, size: { w: 1.3, h: 1.4 }, shadow: true,
    update(t) {
      const c = loop(t, 5.2);
      let tilt = c < 1.2 ? smooth(0, 1.2, c) : c < 3.0 ? 1 : c < 4.2 ? 1 - smooth(3.0, 4.2, c) : 0;
      if (reduce) tilt = 1;
      const th = -1.1 * tilt;
      piv.rotation.z = th;
      const lx = -0.1 + 0.16 * Math.cos(th) - 0.13 * Math.sin(th);
      const ly = 0.95 - 0.13 + 0.16 * Math.sin(th) + 0.13 * Math.cos(th);
      const on = tilt > 0.85;
      stream.visible = on;
      if (on) {
        const h = Math.max(0.02, ly - land.y);
        stream.scale.set(1, h, 1);
        stream.position.set((lx + land.x) / 2, land.y + h / 2, 0);
        stream.rotation.z = Math.atan2(lx - land.x, h) * -1;
      }
      M.molten.emissiveIntensity = 2.4;
      sp.userData.run(t, on && !reduce ? 1 : 0, land, 0.3);
      return false;
    },
  };
}

function sFile(M) {
  const g = new Group();
  g.add(box(0.9, 0.08, 0.5, M.wood, 0, 0.04, 0));
  g.add(box(0.12, 0.3, 0.12, M.steelDk, -0.36, 0.08 + 0.15, 0));
  const man = cyl(0.045, 0.11, 0.85, M.steel, 0.06, 0.4, 0, 40);
  man.rotation.z = Math.PI / 2;
  g.add(man);
  // ring sits where the mandrel radius is 0.085
  const rx = 0.158;
  const ring = new Mesh(new TorusGeometry(0.11, 0.022, 14, 48), M.g22);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(rx, 0.4, 0);
  g.add(ring);
  const file = new Group();
  const blade = box(0.42, 0.016, 0.06, M.fileM, 0, 0, 0);
  file.add(blade);
  for (let i = 0; i < 18; i++) file.add(box(0.004, 0.018, 0.062, M.dark, -0.19 + i * 0.022, 0, 0));
  const h = cyl(0.025, 0.02, 0.16, M.woodDk, 0.28, 0, 0, 12); h.rotation.z = Math.PI / 2; file.add(h);
  file.rotation.z = 0.12;
  g.add(file);
  const dust = sparks({ spark: M.g22 }, 12, 8);
  g.add(dust);
  return {
    group: g, rot: 0.5, spin: 0, clamp: 0.7, sway: 0.25, elev: 0.3, size: { w: 1.0, h: 0.75 }, shadow: true,
    update(t) {
      const s = reduce ? 0 : Math.sin(t * 3.2);
      file.position.set(rx + 0.06 + s * 0.12, 0.4 + 0.11 + 0.03, 0);
      ring.rotation.x = reduce ? 0 : t * 0.5;
      dust.userData.run(t * 0.6, reduce ? 0 : 0.7, V(rx, 0.36, 0), -0.3);
      return false;
    },
  };
}

function sSet(M) {
  const g = new Group();
  // a wooden ring clamp holding the ring
  g.add(box(0.16, 0.5, 0.22, M.wood, 0, 0.25, 0));
  const ring = new Group();
  const band = new Mesh(new TorusGeometry(0.24, 0.032, 16, 64), M.g22);
  band.scale.z = 1.4;
  ring.add(band);
  ring.add(cyl(0.06, 0.035, 0.06, M.g22, 0, 0.26 + 0.01, 0, 24));
  const prongs = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const p = new Group();
    p.position.set(Math.cos(a) * 0.055, 0.29, Math.sin(a) * 0.055);
    const c = cyl(0.008, 0.01, 0.1, M.g22, 0, 0.05, 0, 8);
    p.add(c);
    p.userData.a = a;
    ring.add(p); prongs.push(p);
  }
  ring.position.y = 0.5 + 0.18;
  g.add(ring);
  const stone = gem(M, 'diamond', 0.07, 13);
  g.add(stone);
  const sk = makeSparkles(crownPoints(0.07, 4, 0, 6), 0.1, 2);
  stone.add(sk.group);
  const tw = new Group();
  const armA = box(0.012, 0.32, 0.02, M.steel, 0, 0.16, 0);
  const armB = armA.clone();
  tw.add(armA, armB);
  g.add(tw);
  const seatY = 0.68 + 0.29 + 0.05;
  return {
    group: g, rot: 0.4, spin: 0, clamp: 0.8, sway: 0.25, elev: 0.25, look: 0.9, margin: 1.1, size: { w: 0.7, h: 1.55 }, shadow: true,
    update(t) {
      const c = reduce ? 3.5 : loop(t, 6);
      const down = smooth(0.2, 1.8, c) * (1 - smooth(5.0, 5.8, c));
      const away = smooth(1.9, 2.6, c) * (1 - smooth(4.6, 5.2, c));
      const close = smooth(2.6, 3.4, c) * (1 - smooth(4.4, 4.9, c));
      stone.position.set(0, seatY + 0.35 * (1 - down), 0);
      prongs.forEach((p) => { p.rotation.set(Math.sin(p.userData.a) * 0.45 * close, 0, -Math.cos(p.userData.a) * 0.45 * close); });
      const open = 0.03 + away * 0.04;
      tw.position.set(0.02 + away * 0.25, stone.position.y + away * 0.25, 0);
      tw.rotation.z = -0.5;
      armA.position.x = -open; armB.position.x = open;
      armA.rotation.z = 0.08; armB.rotation.z = -0.08;
      sk.update(t, close);
      return false;
    },
  };
}

function sPolish(M) {
  const g = new Group();
  g.add(box(0.9, 0.06, 0.45, M.dark, 0, 0.03, 0));
  const motor = cyl(0.16, 0.16, 0.42, M.navy, -0.15, 0.06 + 0.2, 0, 32); motor.rotation.z = Math.PI / 2; g.add(motor);
  g.add(box(0.3, 0.1, 0.24, M.navy, -0.15, 0.06 + 0.05, 0));
  const shaft = cyl(0.018, 0.018, 0.4, M.chrome, 0.2, 0.26, 0, 10); shaft.rotation.z = Math.PI / 2; g.add(shaft);
  const wheel = new Group();
  const w = cyl(0.25, 0.25, 0.1, M.cotton, 0, 0, 0, 40); w.rotation.z = Math.PI / 2; wheel.add(w);
  for (let i = 1; i < 5; i++) { const s = new Mesh(new TorusGeometry(i * 0.05, 0.003, 4, 48), M.stitch); s.rotation.y = Math.PI / 2; s.position.x = 0.051; wheel.add(s); const s2 = s.clone(); s2.position.x = -0.051; wheel.add(s2); }
  for (let i = 0; i < 6; i++) { const b = box(0.1, 0.006, 0.05, M.stitch, 0, 0, 0); b.position.set(0, Math.cos(i) * 0.251, Math.sin(i) * 0.251); b.rotation.x = -i; wheel.add(b); }
  wheel.position.set(0.32, 0.26, 0);
  g.add(wheel);
  const ring = new Mesh(new TorusGeometry(0.08, 0.02, 14, 40), M.g22);
  ring.position.set(0.32, 0.17, 0.25);
  ring.rotation.set(0.5, 0.3, 0);
  g.add(ring);
  const fly = sparks({ spark: M.stitch }, 14, 3);
  g.add(fly);
  const sk = makeSparkles([V(0.32, 0.22, 0.3), V(0.29, 0.18, 0.3), V(0.36, 0.2, 0.27)], 0.12, 4);
  g.add(sk.group);
  return {
    group: g, rot: 0.55, spin: 0, clamp: 0.8, sway: 0.25, elev: 0.25, shadow: true,
    update(t) {
      wheel.rotation.x = reduce ? 0 : -t * 9;
      ring.rotation.z = reduce ? 0 : Math.sin(t * 1.4) * 0.3;
      fly.userData.run(t * 1.5, reduce ? 0 : 0.6, V(0.32, 0.2, 0.24), -0.15);
      sk.update(t * 1.3, reduce ? 0.5 : 1);
      return false;
    },
  };
}

function sMark(M) {
  const g = new Group();
  g.add(box(0.8, 0.1, 0.6, M.body, 0, 0.05, 0));
  g.add(box(0.12, 0.95, 0.12, M.navy, 0, 0.1 + 0.475, -0.24));
  g.add(box(0.26, 0.16, 0.36, M.navy, 0, 0.92, -0.08));
  g.add(cyl(0.04, 0.05, 0.08, M.dark, 0, 0.8, 0.04, 20));
  g.add(cyl(0.16, 0.16, 0.04, M.steelDk, 0, 0.12, 0.04, 40));
  const ring = new Group();
  const band = new Mesh(new TorusGeometry(0.11, 0.024, 14, 48), M.g22);
  band.rotation.x = Math.PI / 2;
  band.scale.z = 1.6;
  ring.add(band);
  ring.position.set(0, 0.14 + 0.024 * 1.6, 0.04);
  g.add(ring);
  const beam = new Mesh(new CylinderGeometry(0.004, 0.004, 1, 8), M.laser);
  beam.scale.set(1, 0.01, 1); beam.position.set(0, 0.5, 0.04);
  g.add(beam);
  const dot = ball(0.014, M.laser, 0, 0.3, 0.04, 10);
  g.add(dot);
  const top = 0.76, hit = V(0, 0.14 + 0.024 * 3.2, 0.04 + 0.11);
  return {
    group: g, rot: 0.4, spin: 0, clamp: 0.8, sway: 0.25, elev: 0.2, size: { w: 0.85, h: 1.02 }, shadow: true,
    update(t) {
      const on = reduce ? 1 : (Math.sin(t * 5) > -0.3 ? 1 : 0);
      ring.rotation.y = reduce ? 0 : Math.sin(t * 0.7) * 0.08;
      const x = reduce ? 0 : Math.sin(t * 2.3) * 0.02;
      const from = V(0, top, 0.04);
      const to = V(x, hit.y, hit.z);
      const d = to.clone().sub(from);
      beam.visible = dot.visible = !!on;
      beam.position.copy(from).addScaledVector(d, 0.5);
      beam.scale.set(1, d.length(), 1);
      beam.quaternion.copy(qFrom(d));
      dot.position.copy(to);
      dot.scale.setScalar(0.8 + Math.random() * 0.5);
      return false;
    },
  };
}

/* ---------- purity lab ---------- */

function barGeo() {
  const g = new CylinderGeometry(0.42, 0.5, 0.22, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(1.5, 1, 0.75);
  g.translate(0, 0.11, 0);
  g.computeVertexNormals();
  return g;
}
const stampCache = new Map();
function stampTex(text) {
  if (stampCache.has(text)) return stampCache.get(text);
  const t = tex(512, 230, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(70,44,8,0.72)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `400 96px ${DISPLAY}`;
    g.fillText(text, w / 2, h * 0.42);
    g.font = `700 30px ${SANS}`;
    spaced(g, 'KANAKRITI', w / 2, h * 0.82, 10);
    g.strokeStyle = 'rgba(70,44,8,0.5)'; g.lineWidth = 4; g.strokeRect(18, 14, w - 36, h - 28);
  });
  stampCache.set(text, t);
  return t;
}
function purity(M, el) {
  const g = new Group();
  g.add(cyl(0.95, 1.0, 0.06, M.body, 0.25, 0.03, 0, 64));
  const ingotM = new MeshPhysicalMaterial({ color: '#efbf5a', metalness: 1, roughness: 0.18 });
  const ingot = new Mesh(barGeo(), ingotM);
  ingot.position.set(-0.15, 0.06, 0.1);
  ingot.rotation.y = 0.25;
  g.add(ingot);
  const stampM = new MeshBasicMaterial({ map: stampTex('916'), transparent: true, depthWrite: false });
  const stamp = new Mesh(new PlaneGeometry(0.78, 0.35), stampM);
  stamp.rotation.x = -Math.PI / 2; stamp.position.y = 0.222;
  ingot.add(stamp);
  // the composition column
  const col = new Group();
  col.position.set(0.72, 0.06, -0.15);
  const H = 1.2;
  col.add(new Mesh(new CylinderGeometry(0.2, 0.2, H + 0.04, 40, 1, true), M.glass));
  col.children[0].position.y = (H + 0.04) / 2;
  col.add(cyl(0.22, 0.22, 0.03, M.steelDk, 0, 0.015, 0, 40));
  const cap = cyl(0.21, 0.21, 0.03, M.steelDk, 0, H + 0.055, 0, 40); col.add(cap);
  const segM = ['#f2b33a', '#dfe3e8', '#c8794a', '#9aa4ae'].map((c) => std(c, 0.35, 0.25));
  const segs = segM.map((m) => { const s = cyl(0.17, 0.17, 1, m, 0, 0, 0, 40); s.scale.y = 0.001; col.add(s); return s; });
  g.add(col);
  const cur = [91.6, 3.2, 5.2, 0];
  const target = new Color();
  let lastStamp = '';
  return {
    group: g, rot: 0.35, spin: 0, clamp: 0.7, sway: 0.2, elev: 0.35, size: { w: 1.95, h: 1.3 }, shadow: true,
    update(t, dt) {
      const mix = (el.dataset.mix || '91.6,3.2,5.2,0').split(',').map(Number);
      const st = el.dataset.stamp || '916';
      if (st !== lastStamp) { stampM.map = stampTex(st); stampM.needsUpdate = true; lastStamp = st; }
      target.set(el.dataset.col || '#efbf5a');
      const k = reduce ? 1 : Math.min(1, dt * 4);
      ingotM.color.lerp(target, k);
      let y = 0.03, busy = false;
      for (let i = 0; i < 4; i++) {
        cur[i] += (mix[i] - cur[i]) * k;
        if (Math.abs(cur[i] - mix[i]) > 0.05) busy = true;
        const h = Math.max(0.001, (cur[i] / 100) * H);
        segs[i].scale.y = h; segs[i].position.y = y + h / 2; segs[i].visible = cur[i] > 0.05;
        y += h;
      }
      return busy || ingotM.color.getHex() !== target.getHex();
    },
  };
}

/* ---------- gem room ---------- */

const GEM_KEYS = ['diamond', 'ruby', 'emerald', 'sapphire', 'pearl', 'amethyst', 'garnet', 'cz'];
function gemTray(M, el) {
  const g = new Group();
  g.add(box(1.9, 0.1, 0.98, M.leather, 0, 0.05, 0));
  g.add(box(1.82, 0.02, 0.9, M.velvet, 0, 0.11, 0));
  const stones = [];
  GEM_KEYS.forEach((k, i) => {
    const cx = -0.69 + (i % 4) * 0.46, cz = i < 4 ? -0.2 : 0.22;
    const cup = new Mesh(new TorusGeometry(0.13, 0.014, 8, 40), M.steel);
    cup.rotation.x = Math.PI / 2; cup.position.set(cx, 0.122, cz); g.add(cup);
    const holder = new Group();
    holder.position.set(cx, 0.2, cz);
    const s = gem(M, k, 0.1, 40 + i);
    if (k !== 'pearl') s.rotation.x = 0.25;
    holder.add(s);
    const sk = makeSparkles(k === 'pearl' ? [V(0.03, 0.06, 0.04)] : crownPoints(0.1, 5, 0, i), 0.13, i + 1);
    holder.add(sk.group);
    g.add(holder);
    stones.push({ k, holder, s, sk, lift: 0 });
  });
  return {
    group: g, rot: 0, spin: 0, clamp: 0.6, sway: 0.15, elev: 0.5, look: 0.2, back: 0.1, margin: 1.08, size: { w: 1.95, h: 1.05 }, envI: 1.0, shadow: true,
    update(t, dt) {
      const sel = el.dataset.gem || 'diamond';
      let busy = false;
      for (const o of stones) {
        const target = o.k === sel ? 1 : 0;
        o.lift += (target - o.lift) * Math.min(1, reduce ? 1 : dt * 4);
        if (Math.abs(target - o.lift) > 0.01) busy = true;
        o.holder.position.y = 0.2 + o.lift * 0.22;
        o.holder.scale.setScalar(1 + o.lift * 0.35);
        o.s.rotation.y = reduce ? 0.4 : t * (0.3 + o.lift * 1.2) + o.k.length;
        o.sk.update(t, 0.25 + o.lift * 0.9);
      }
      return busy;
    },
  };
}

/* ---------- trade case ---------- */

function tradeCase(M) {
  const g = new Group();
  g.add(box(1.3, 0.04, 0.84, M.leather, 0, 0.02, 0));
  g.add(box(1.3, 0.2, 0.04, M.leather, 0, 0.1, -0.4), box(1.3, 0.2, 0.04, M.leather, 0, 0.1, 0.4));
  g.add(box(0.04, 0.2, 0.84, M.leather, -0.63, 0.1, 0), box(0.04, 0.2, 0.84, M.leather, 0.63, 0.1, 0));
  g.add(box(1.22, 0.02, 0.76, M.velvet, 0, 0.05, 0));
  const rowsM = [M.g22, M.silver, M.rose];
  const torus = new TorusGeometry(0.06, 0.016, 10, 28);
  rowsM.forEach((m, r) => {
    const z = -0.24 + r * 0.24;
    const ridge = cyl(0.045, 0.045, 1.2, M.velvet, 0, 0.08, z, 20); ridge.rotation.z = Math.PI / 2; g.add(ridge);
    const im = new InstancedMesh(torus, m, 6);
    for (let i = 0; i < 6; i++) setAt(im, i, V(-0.5 + i * 0.2, 0.125, z), null, 1);
    g.add(im);
  });
  const hinge = new Group();
  hinge.position.set(0, 0.2, -0.42);
  const lid = new Group();
  lid.add(box(1.3, 0.1, 0.84, M.leather, 0, 0.05, 0.42));
  lid.add(box(1.22, 0.01, 0.76, M.satin, 0, -0.002, 0.42));
  lid.add(box(0.24, 0.03, 0.03, M.brass, 0, 0.05, 0.855));
  hinge.add(lid);
  g.add(hinge);
  g.add(box(0.16, 0.05, 0.03, M.brass, 0, 0.17, 0.43));
  return {
    group: g, rot: -0.35, spin: 0, clamp: 0.8, sway: 0.25, elev: 0.55, look: 0.6, size: { w: 1.35, h: 1.15 }, shadow: true,
    update(t) {
      const c = reduce ? 3 : loop(t, 9);
      const open = smooth(0.4, 2.0, c) * (1 - smooth(7.0, 8.4, c));
      hinge.rotation.x = -1.95 * open;
      return false;
    },
  };
}

/* ---------- build table ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    p1: () => pChain(M),
    p2: () => pChoker(M),
    p3: () => pPayal(M),
    p4: () => pRing(M),
    p5: () => pBangles(M),
    p6: () => pEarrings(M),
    s1: () => sPrint(M),
    s2: () => sCast(M),
    s3: () => sFile(M),
    s4: () => sSet(M),
    s5: () => sPolish(M),
    s6: () => sMark(M),
    purity: (el) => purity(M, el),
    gems: (el) => gemTray(M, el),
    trade: () => tradeCase(M),
  };
}
