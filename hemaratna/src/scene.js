/*
 * Hemaratna Gold & Diamonds (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The solitaire ring, the loose diamond,
 * the jhumkas, bangles, pendant, studs, mangalsutra, coins and gold bars are
 * all built in code; stamps and lettering are drawn on 2D canvases. There
 * are no image or model files. Gold and diamonds reflect a small "studio"
 * of bright panels made in code (studioEnv), which gives the sharp
 * jeweller's highlights.
 *
 * Events from ui.js: 'metalchange' (hero ring metal, read from data-metal),
 * 'diamondchange' (4 Cs, read from data-carat/-color/-clarity/-cut) and
 * 'stepchange' (craft steps, read from data-step).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the turning, swinging and twinkling; the scene
 * then redraws only on scroll, resize, drag or a button press. Low-power
 * devices get pixel ratio 1, no antialiasing and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry,
  TubeGeometry, CatmullRomCurve3, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  Sprite, SpriteMaterial, AdditiveBlending, Vector2, Vector3, Box3, Color, MathUtils, Quaternion,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight, NeutralToneMapping,
  LineSegments, LineBasicMaterial,
} from 'three';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const DISPLAY = '"Bodoni Moda", Didot, Georgia, serif';
const SANS = '"Urbanist", system-ui, sans-serif';
const BRAND = 'HEMARATNA';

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
const V = (x, y, z) => new Vector3(x, y, z);
const tmp = new Object3D();
const UP = V(0, 1, 0);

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
// Letter-spaced text drawn one character at a time (works in every browser).
function spaced(g, text, x, y, spacing) {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = x - total / 2;
  g.textAlign = 'left';
  [...text].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + spacing; });
}
// Text around a circle (for coin rims).
function arcText(g, text, cx, cy, r, start, spacing) {
  g.textAlign = 'center';
  let a = start;
  for (const ch of text) {
    const w = g.measureText(ch).width + spacing;
    a += w / 2 / r;
    g.save(); g.translate(cx + Math.cos(a - Math.PI / 2) * r, cy + Math.sin(a - Math.PI / 2) * r); g.rotate(a);
    g.fillText(ch, 0, 0); g.restore();
    a += w / 2 / r;
  }
}

/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`500 64px ${DISPLAY}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A dark room with bright soft boxes and a few warm and cool cards, used as
// the reflection map for every view. Colours above 1 stay bright in the
// half-float map, so metal and facets get crisp highlights.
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
  const senv = stoneEnv(renderer);
  for (const k of ['diamond', 'ruby', 'emerald']) { M[k].envMap = senv; }
  const views = [];
  const build = BUILD(M);
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = build[el.dataset.view];
    if (b) views.push(makeView(el, b(el), env));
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
      v.rect = r; v.H = H;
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
  ['metalchange', 'diamondchange', 'stepchange'].forEach((n) => document.addEventListener(n, request));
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
  scene.environmentIntensity = model.envI ?? 1.0;
  scene.add(new HemisphereLight(0xfff6e8, 0x1a2420, 0.35));
  const key = new DirectionalLight(0xfff1d6, 1.2);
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
  if (model.shadow) scene.add(contactShadow(wide * 1.1));

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.05, 60);
  const v = {
    el, scene, camera, pivot, model, rect: null, H: 1,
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
    camera.lookAt(0, cy * (model.look ?? 0.92), 0);
    camera.updateProjectionMatrix();
  }

  v.update = (t, dt, pointer) => {
    const aspect = v.rect.width / v.rect.height;
    if (model.full) {
      fit(aspect, reduce ? 0 : pointer.x, reduce ? 0 : pointer.y);
      return model.update(t, dt, v, reduce, pointer) || false;
    }
    if (aspect !== v.aspect) { v.aspect = aspect; fit(aspect); }
    v.hover += (v.hoverT - v.hover) * Math.min(1, dt * 5);
    if (!v.drag) {
      v.rot += v.vel * dt;
      v.vel *= Math.pow(0.04, dt);
      if (!reduce) v.rot += (model.spin ?? 0.35) * (1 + v.hover * 2.2) * dt;
    }
    if (model.clamp) {
      const lim = model.clamp;
      if (Math.abs(v.rot) > lim) { v.rot = MathUtils.clamp(v.rot, -lim, lim); v.vel = 0; }
      if (!v.drag) v.rot += ((model.rot || 0) - v.rot) * Math.min(1, dt * 0.8);
    }
    const sway = model.sway && !reduce ? Math.sin(t * 0.45 + v.phase) * model.sway : 0;
    pivot.rotation.y = v.rot + sway;
    pivot.position.y = (reduce || model.still ? 0 : Math.sin(t * 1.3 + v.phase) * 0.02) + v.hover * 0.04;
    const busy = model.update ? model.update(t, dt, v, reduce) : false;
    return busy || Math.abs(v.vel) > 0.01 || !!v.drag;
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
    const card = el.closest('article') || el;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
    card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  }
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(0.45, 'rgba(0,0,0,0.2)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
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

const METALS = {
  yellow: { color: '#f1c46c', rough: 0.14 },
  rose: { color: '#eeac92', rough: 0.15 },
  white: { color: '#e8e7e2', rough: 0.12 },
  platinum: { color: '#cfd5dc', rough: 0.1 },
};
const gold = (hex = METALS.yellow.color, rough = 0.14) =>
  new MeshPhysicalMaterial({ color: hex, metalness: 1, roughness: rough });

function materials() {
  return {
    gold: gold(),
    gold22: gold('#ecbc5c', 0.16),
    goldSoft: gold('#e8bf6e', 0.28),
    white: gold(METALS.white.color, 0.12),
    diamond: new MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.0, vertexColors: true, envMapIntensity: 1.6, iridescence: 0.35, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 700] }),
    ruby: new MeshPhysicalMaterial({ color: '#c0122f', metalness: 0.55, roughness: 0.04, vertexColors: true, clearcoat: 1, emissive: '#3a0410', emissiveIntensity: 0.6 }),
    emerald: new MeshPhysicalMaterial({ color: '#0f8a55', metalness: 0.55, roughness: 0.04, vertexColors: true, clearcoat: 1, emissive: '#022314', emissiveIntensity: 0.6 }),
    pearl: new MeshPhysicalMaterial({ color: '#f3eee4', roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.45, iridescenceIOR: 1.35, sheen: 0.6, sheenColor: '#ffe3ef' }),
    bead: new MeshPhysicalMaterial({ color: '#070707', roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 }),
    velvet: new MeshPhysicalMaterial({ color: '#0f3a2f', roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 0.35, sheenColor: '#4fae92' }),
    onyx: new MeshPhysicalMaterial({ color: '#0a0b0b', roughness: 0.12, metalness: 0, clearcoat: 1 }),
  };
}

/* ---------- a round brilliant cut diamond ---------- */

// 57 facets, built from rings of points (table, star points, girdle, lower
// girdle points, culet). Each facet gets a faint tint, which shows as
// "fire" when it reflects a bright panel.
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

/* ---------- the solitaire ring (hero and craft) ---------- */

function ringModel(M, o) {
  const { metal, R = 0.5, tube = 0.045, wz = 1.9, rs = 0.19, pave = true } = o;
  const g = new Group(), solid = new Group();
  g.add(solid);
  const band = new Mesh(new TorusGeometry(R, tube, 28, 140), metal);
  band.scale.z = wz;
  solid.add(band);

  const dg = diamondGeo(rs, 11);
  const pd = dg.userData.pav;
  const yc = R + tube + pd * 0.92;
  const stone = new Mesh(dg, o.stoneMat || M.diamond);
  stone.position.y = yc;
  g.add(stone);

  // Basket ring under the stone, and a short post to the band.
  const basket = new Mesh(new TorusGeometry(rs * 0.56, rs * 0.05, 10, 40), metal);
  basket.rotation.x = Math.PI / 2; basket.position.y = yc - pd * 0.5;
  solid.add(basket);
  const post = new Mesh(new CylinderGeometry(rs * 0.12, rs * 0.3, pd * 0.7, 16), metal);
  post.position.y = R + tube * 0.6 + pd * 0.2;
  solid.add(post);

  // Six claws; b = 0 open (straight up), b = 1 bent over the stone.
  const prongs = new Group();
  solid.add(prongs);
  const tipGeo = new SphereGeometry(rs * 0.075, 12, 8);
  const claws = [];
  for (let k = 0; k < 6; k++) {
    const holder = new Group();
    holder.rotation.y = k * Math.PI / 3 + Math.PI / 6;
    const m = new Mesh(undefined, metal), tip = new Mesh(tipGeo, metal);
    holder.add(m, tip); prongs.add(holder); claws.push({ m, tip });
  }
  let lastB = -1;
  const setProng = (b) => {
    const q = Math.round(b * 24) / 24;
    if (q === lastB) return;
    lastB = q;
    const tipP = V(MathUtils.lerp(1.1, 0.86, q) * rs, yc + MathUtils.lerp(0.34, 0.2, q) * rs, 0);
    const curve = new CatmullRomCurve3([V(0.3 * rs, R + tube * 0.4, 0), V(0.56 * rs, yc - pd * 0.55, 0), V(1.03 * rs, yc - 0.03 * rs, 0), tipP]);
    const geo = new TubeGeometry(curve, 20, rs * 0.062, 7, false);
    for (const c of claws) { c.m.geometry?.dispose(); c.m.geometry = geo; c.tip.position.copy(tipP); }
  };
  setProng(o.bend ?? 1);

  // Small diamonds set along the shoulders.
  if (pave) {
    const ps = 0.026, list = [];
    for (let a = 34; a <= 72; a += 6.2) { list.push(a); list.push(180 - a); }
    const inst = new InstancedMesh(diamondGeo(ps, 4), M.diamond, list.length);
    list.forEach((deg, i) => {
      const a = MathUtils.degToRad(deg), dir = V(Math.cos(a), Math.sin(a), 0);
      setAt(inst, i, dir.clone().multiplyScalar(R + tube * 0.92), qFrom(dir), 1);
    });
    solid.add(inst);
    // little gold beads either side of the pavé
    const bd = new InstancedMesh(new SphereGeometry(0.009, 8, 6), metal, list.length * 2);
    list.forEach((deg, i) => {
      const a = MathUtils.degToRad(deg), d = V(Math.cos(a), Math.sin(a), 0).multiplyScalar(R + tube * 0.9);
      setAt(bd, i * 2, V(d.x, d.y, 0.03), null, 1); setAt(bd, i * 2 + 1, V(d.x, d.y, -0.03), null, 1);
    });
    solid.add(bd);
  }
  return { group: g, solid, stone, yc, rs, setProng, band };
}

/* ---------- hero: solitaire on a velvet cushion ---------- */

function hero(M, el) {
  const g = new Group();
  const metal = gold(METALS.yellow.color, METALS.yellow.rough);
  const ring = ringModel(M, { metal, rs: 0.2 });
  // Cushion: soft velvet dome on a black lacquer base with a gold rim.
  const cushion = new Mesh(lathe([[0, 0], [0.6, 0], [0.65, 0.01], [0.665, 0.07], [0.62, 0.15], [0.5, 0.22], [0.3, 0.255], [0.001, 0.26]], 96), M.velvet);
  const base = new Mesh(new CylinderGeometry(0.74, 0.78, 0.09, 96), M.onyx);
  base.position.y = -0.045;
  const rim = new Mesh(new TorusGeometry(0.76, 0.012, 10, 120), M.gold);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.0;
  const rim2 = rim.clone(); rim2.position.y = -0.09; rim2.scale.setScalar(1.03);
  g.add(cushion, base, rim, rim2);
  const holder = new Group();
  holder.add(ring.group);
  holder.position.y = 0.26 - 0.16 + 0.5 + 0.045;
  g.add(holder);

  const spark = makeSparkles(crownPoints(0.2, 10, 0, 8), 0.24, 9);
  spark.group.position.y = ring.yc;
  ring.group.add(spark.group);

  // Gold dust drifting round the ring.
  const N = low ? 60 : 140, r = rng(4);
  const pos = new Float32Array(N * 3), base0 = [];
  for (let i = 0; i < N; i++) {
    const a = r() * 6.28, d = 0.5 + r() * 0.9, y = 0.25 + r() * 1.5;
    base0.push({ a, d, y, sp: 0.05 + r() * 0.12 });
    pos.set([Math.cos(a) * d, y, Math.sin(a) * d], i * 3);
  }
  const dg = new BufferGeometry(); dg.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const dot = tex(32, 32, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const dust = new Points(dg, new PointsMaterial({ size: 0.028, map: dot, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0.85 }));
  g.add(dust);

  const target = new Color(), cur = { rough: METALS.yellow.rough };
  return {
    group: g, full: true, fov: 28, margin: 1.02, elev: 0.16, look: 0.95, size: { w: 1.7, h: 1.62 }, envI: 1.1,
    update(t, dt, v, reduced, pointer) {
      const m = METALS[el.dataset.metal] || METALS.yellow;
      target.set(m.color);
      const k = reduced ? 1 : Math.min(1, dt * 5);
      metal.color.lerp(target, k);
      cur.rough += (m.rough - cur.rough) * k; metal.roughness = cur.rough;
      const scroll = MathUtils.clamp(-v.rect.top / Math.max(1, v.rect.height), 0, 1);
      v.pivot.rotation.y = (reduced ? 0.6 : t * 0.32) + (reduced ? 0 : pointer.x * 0.25);
      v.pivot.rotation.x = scroll * 0.25;
      spark.update(reduced ? 1.1 : t, reduced ? 0.8 : 1);
      if (!reduced) {
        for (let i = 0; i < N; i++) {
          const b = base0[i], a = b.a + t * b.sp;
          pos[i * 3] = Math.cos(a) * b.d; pos[i * 3 + 1] = b.y + Math.sin(t * 0.6 + i) * 0.04; pos[i * 3 + 2] = Math.sin(a) * b.d;
        }
        dg.attributes.position.needsUpdate = true;
      }
      return Math.abs(metal.color.r - target.r) + Math.abs(metal.color.g - target.g) > 0.002;
    },
  };
}

/* ---------- the 4 Cs: one large loose diamond ---------- */

const CARAT_MM = { '0.5': 5.1, '1': 6.4, '1.5': 7.4, '2': 8.1 };
const TINTS = ['#ffffff', '#fff9ec', '#fff1cc'];
function diamondView(M, el) {
  const g = new Group();
  const mat = M.diamond.clone();
  const R = 0.5;
  const holder = new Group(); holder.position.y = 0.55; g.add(holder);
  const tilt = new Group(); tilt.rotation.x = 0.42; holder.add(tilt);
  const stone = new Mesh(diamondGeo(R, 21), mat);
  tilt.add(stone);
  // Inclusions: dark specks that show for lower clarity grades.
  const inc = new InstancedMesh(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: 0x1a1a1a }), 8);
  const ir = rng(12), incP = [];
  for (let i = 0; i < 8; i++) {
    const a = ir() * 6.28, d = R * (0.1 + ir() * 0.5);
    incP.push(V(Math.cos(a) * d, R * 0.345 - 0.12 * d, Math.sin(a) * d));
  }
  for (let i = 0; i < 8; i++) setAt(inc, i, incP[i], null, 0.00001);
  tilt.add(inc);
  const spark = makeSparkles(crownPoints(R, 14, 0, 31), 0.3, 13);
  tilt.add(spark.group);
  // A pale light pool under the stone (also sets the floor at y = 0).
  const pool = new Mesh(new PlaneGeometry(1.6, 1.6), new MeshBasicMaterial({
    map: tex(128, 128, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(190,220,255,.55)'); gr.addColorStop(.4, 'rgba(255,220,240,.18)'); gr.addColorStop(1, 'rgba(190,220,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); }),
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  pool.rotation.x = -Math.PI / 2; g.add(pool);

  const cur = { s: 0, tint: new Color('#ffffff'), cut: 1, clar: 0 };
  const tgtTint = new Color();
  return {
    group: g, fov: 26, margin: 1.05, elev: 0.12, look: 0.85, size: { w: 1.4, h: 1.2 }, spin: 0.3, envI: 1.15,
    update(t, dt, v, reduced) {
      const d = el.dataset;
      const s = (CARAT_MM[d.carat] || 6.4) / 8.1;
      const k = reduced ? 1 : Math.min(1, dt * 4);
      cur.s += (s - cur.s) * k;
      holder.scale.setScalar(cur.s);
      tgtTint.set(TINTS[+d.color || 0]); cur.tint.lerp(tgtTint, k); mat.color.copy(cur.tint);
      const cut = [1, 0.72, 0.5][+d.cut || 0];
      cur.cut += (cut - cur.cut) * k;
      mat.envMapIntensity = 0.8 + cur.cut * 0.9;
      mat.iridescence = 0.15 + cur.cut * 0.3;
      const clar = +d.clarity || 0;
      cur.clar += (clar - cur.clar) * k;
      const n = [0, 2, 4, 8][clar], size = [0, 0.008, 0.014, 0.026][clar];
      for (let i = 0; i < 8; i++) setAt(inc, i, incP[i], null, i < n ? size * (0.6 + (i % 3) * 0.3) : 0.00001);
      inc.instanceMatrix.needsUpdate = true;
      spark.update(reduced ? 1.3 : t, cur.cut * 1.1);
      return Math.abs(cur.s - s) > 0.002 || Math.abs(cur.cut - cut) > 0.005;
    },
  };
}

/* ---------- collection pieces ---------- */

function jhumkaOne(M, seed) {
  const g = new Group();
  // Stud: ruby flower with gold petals.
  const stud = new Group();
  const ruby = new Mesh(diamondGeo(0.045, seed), M.ruby);
  ruby.rotation.x = Math.PI / 2; ruby.position.z = 0.03;
  stud.add(ruby);
  const pet = new InstancedMesh(new SphereGeometry(0.028, 12, 8), M.gold22, 8);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; setAt(pet, i, V(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.012), null, V(1, 1, 0.7)); }
  stud.add(pet);
  const back = new Mesh(new CylinderGeometry(0.095, 0.095, 0.02, 32), M.gold22); back.rotation.x = Math.PI / 2; stud.add(back);
  g.add(stud);
  // Swing joint with two links, then the bell.
  const swing = new Group(); swing.position.y = -0.1; g.add(swing);
  const l1 = new Mesh(new TorusGeometry(0.022, 0.006, 8, 20), M.gold22); l1.position.y = -0.005; swing.add(l1);
  const l2 = l1.clone(); l2.rotation.y = Math.PI / 2; l2.position.y = -0.04; swing.add(l2);
  const bell = new Group(); bell.position.y = -0.07; swing.add(bell);
  const dome = new Mesh(lathe([[0.232, -0.3], [0.222, -0.28], [0.19, -0.22], [0.15, -0.14], [0.1, -0.06], [0.06, -0.01], [0.03, 0.015], [0.001, 0.02]], 72), M.gold22.clone());
  dome.material.side = DoubleSide; bell.add(dome);
  const fin = new Mesh(new SphereGeometry(0.03, 16, 10), M.gold22); fin.position.y = 0.025; bell.add(fin);
  [[0.105, -0.07, 0.008], [0.165, -0.16, 0.009], [0.233, -0.3, 0.013]].forEach(([rr, y, tb]) => {
    const t = new Mesh(new TorusGeometry(rr, tb, 8, 64), M.gold22); t.rotation.x = Math.PI / 2; t.position.y = y; bell.add(t);
  });
  // Row of tiny rubies round the middle band.
  const gems = new InstancedMesh(diamondGeo(0.014, seed + 2), M.ruby, 14);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, dir = V(Math.cos(a), 0.55, Math.sin(a)).normalize(); setAt(gems, i, V(Math.cos(a) * 0.145, -0.115, Math.sin(a) * 0.145), qFrom(dir), 1); }
  bell.add(gems);
  // Gold beads on the rim, pearls hanging below.
  const nP = 16;
  const rimB = new InstancedMesh(new SphereGeometry(0.014, 10, 8), M.gold22, nP);
  const pearls = new InstancedMesh(new SphereGeometry(0.024, 16, 12), M.pearl, nP);
  const links = new InstancedMesh(new CylinderGeometry(0.003, 0.003, 0.04, 5), M.gold22, nP);
  for (let i = 0; i < nP; i++) {
    const a = i / nP * 6.28, x = Math.cos(a) * 0.235, z = Math.sin(a) * 0.235;
    setAt(rimB, i, V(x, -0.31, z), null, 1);
    setAt(links, i, V(x, -0.335, z), null, 1);
    setAt(pearls, i, V(x, -0.375, z), null, V(1, 1.2, 1));
  }
  bell.add(rimB, pearls, links);
  const big = new Mesh(new SphereGeometry(0.04, 18, 14), M.pearl); big.scale.y = 1.25; big.position.y = -0.24; bell.add(big);
  const bigL = new Mesh(new CylinderGeometry(0.003, 0.003, 0.22, 5), M.gold22); bigL.position.y = -0.11; bell.add(bigL);
  return { group: g, swing };
}
function jhumkaView(M) {
  const g = new Group();
  const a = jhumkaOne(M, 2), b = jhumkaOne(M, 5);
  a.group.position.x = -0.27; b.group.position.x = 0.27; b.group.position.z = -0.05;
  g.add(a.group, b.group);
  const spark = makeSparkles([V(-0.27, 0, 0.06), V(0.27, 0, 0.02), V(-0.4, -0.35, 0.1), V(0.14, -0.4, 0.1), V(-0.12, -0.42, 0.05)], 0.14, 21);
  g.add(spark.group);
  return {
    group: g, fov: 26, margin: 1.12, elev: 0.08, spin: 0.3, sway: 0.15, envI: 1.1,
    update(t, dt, v, reduced) {
      const s = reduced ? 0 : 1;
      a.swing.rotation.z = Math.sin(t * 1.6) * 0.12 * s; a.swing.rotation.x = Math.sin(t * 1.1) * 0.06 * s;
      b.swing.rotation.z = Math.sin(t * 1.6 + 1.3) * 0.12 * s; b.swing.rotation.x = Math.sin(t * 1.2 + 0.6) * 0.06 * s;
      spark.update(reduced ? 2 : t, 0.8);
    },
  };
}

function kada(M, gemMat, seed) {
  const g = new Group();
  const prof = [[0.415, -0.085], [0.44, -0.09], [0.466, -0.082], [0.481, -0.05], [0.486, 0], [0.481, 0.05], [0.466, 0.082], [0.44, 0.09], [0.415, 0.085], [0.41, 0], [0.415, -0.085]];
  g.add(new Mesh(lathe(prof, 120), M.gold22));
  const n = low ? 48 : 72;
  const bd = new InstancedMesh(new SphereGeometry(0.011, 8, 6), M.gold22, n * 2);
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28;
    setAt(bd, i * 2, V(Math.cos(a) * 0.472, 0.068, Math.sin(a) * 0.472), null, 1);
    setAt(bd, i * 2 + 1, V(Math.cos(a) * 0.472, -0.068, Math.sin(a) * 0.472), null, 1);
  }
  g.add(bd);
  const k = 18;
  const gems = new InstancedMesh(diamondGeo(0.026, seed), gemMat, k);
  const sm = new InstancedMesh(diamondGeo(0.012, seed + 1), M.diamond, k * 2);
  const cups = new InstancedMesh(new CylinderGeometry(0.032, 0.026, 0.02, 16), M.gold22, k);
  for (let i = 0; i < k; i++) {
    const a = i / k * 6.28, dir = V(Math.cos(a), 0, Math.sin(a));
    setAt(gems, i, dir.clone().multiplyScalar(0.496), qFrom(dir), 1);
    setAt(cups, i, dir.clone().multiplyScalar(0.484), qFrom(dir), 1);
    const a2 = a + Math.PI / k, d2 = V(Math.cos(a2), 0, Math.sin(a2));
    setAt(sm, i * 2, d2.clone().multiplyScalar(0.49).add(V(0, 0.028, 0)), qFrom(d2), 1);
    setAt(sm, i * 2 + 1, d2.clone().multiplyScalar(0.49).add(V(0, -0.028, 0)), qFrom(d2), 1);
  }
  g.add(gems, sm, cups);
  return g;
}
function banglesView(M) {
  const g = new Group();
  const a = kada(M, M.ruby, 3), b = kada(M, M.emerald, 6);
  a.rotation.set(0.12, 0, 0.05);
  b.rotation.set(-0.9, 0.2, 0.18); b.position.set(0.12, 0.42, -0.12);
  g.add(a, b);
  const spark = makeSparkles([V(0.3, 0.05, 0.4), V(-0.45, 0, 0.2), V(0.1, 0.65, 0.2), V(-0.2, 0.5, 0.3)], 0.15, 41);
  g.add(spark.group);
  return { group: g, fov: 26, margin: 1.05, elev: 0.3, spin: 0.28, envI: 1.05, update(t, dt, v, r) { spark.update(r ? 3 : t, 0.8); } };
}

function pendantView(M) {
  const g = new Group();
  const face = new Group(); g.add(face);
  const c = new Mesh(diamondGeo(0.12, 17), M.diamond); c.rotation.x = Math.PI / 2; c.position.z = 0.02; face.add(c);
  const coll = new Mesh(new TorusGeometry(0.124, 0.012, 10, 48), M.white); face.add(coll);
  const n = 14, halo = new InstancedMesh(diamondGeo(0.032, 9), M.diamond, n);
  const q = new Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
  for (let i = 0; i < n; i++) { const a = i / n * 6.28; setAt(halo, i, V(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.012), q, 1); }
  face.add(halo);
  const frame = new Mesh(new TorusGeometry(0.18, 0.03, 12, 64), M.white); frame.position.z = -0.012; face.add(frame);
  const outer = new Mesh(new TorusGeometry(0.218, 0.011, 10, 72), M.gold); face.add(outer);
  const pr = new InstancedMesh(new SphereGeometry(0.014, 10, 8), M.white, 4);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; setAt(pr, i, V(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.04), null, 1); }
  face.add(pr);
  const bail = new Mesh(new TorusGeometry(0.035, 0.01, 10, 24), M.gold); bail.rotation.y = Math.PI / 2; bail.position.y = 0.26; face.add(bail);
  // Chain up both sides.
  const L = new CatmullRomCurve3([V(0, 0.29, 0), V(-0.12, 0.42, 0.02), V(-0.26, 0.7, 0.04), V(-0.36, 1.05, 0.05)]);
  const Rr = new CatmullRomCurve3([V(0, 0.29, 0), V(0.12, 0.42, 0.02), V(0.26, 0.7, 0.04), V(0.36, 1.05, 0.05)]);
  g.add(chain(M.gold, L, 46), chain(M.gold, Rr, 46));
  const spark = makeSparkles([V(0, 0, 0.1), V(0.04, 0.03, 0.1), V(0.17, 0.06, 0.06), V(-0.15, -0.1, 0.06), V(0.05, -0.18, 0.06), V(-0.08, 0.16, 0.06)], 0.17, 51);
  face.add(spark.group);
  return {
    group: g, fov: 26, margin: 1.02, elev: 0.02, look: 0.82, spin: 0.0, sway: 0.65, still: true, clamp: 1.2, envI: 1.15,
    update(t, dt, v, reduced) { face.rotation.z = reduced ? 0 : Math.sin(t * 1.2) * 0.05; spark.update(reduced ? 1 : t, 1); },
  };
}

function stud(M, seed) {
  const g = new Group();
  const rs = 0.13;
  const dg = diamondGeo(rs, seed);
  const s = new Mesh(dg, M.diamond); g.add(s);
  const pd = dg.userData.pav;
  const bask = new Mesh(new TorusGeometry(rs * 0.55, rs * 0.06, 8, 32), M.white); bask.rotation.x = Math.PI / 2; bask.position.y = -pd * 0.5; g.add(bask);
  for (let k = 0; k < 4; k++) {
    const h = new Group(); h.rotation.y = k * Math.PI / 2 + Math.PI / 4;
    const tipP = V(rs * 0.88, rs * 0.2, 0);
    const curve = new CatmullRomCurve3([V(rs * 0.18, -pd * 1.05, 0), V(rs * 0.6, -pd * 0.5, 0), V(rs * 1.03, -rs * 0.02, 0), tipP]);
    h.add(new Mesh(new TubeGeometry(curve, 16, rs * 0.07, 6), M.white));
    const tp = new Mesh(new SphereGeometry(rs * 0.085, 10, 8), M.white); tp.position.copy(tipP); h.add(tp);
    g.add(h);
  }
  const postM = new Mesh(new CylinderGeometry(0.008, 0.008, 0.22, 8), M.white); postM.position.y = -pd - 0.11; g.add(postM);
  const fly = new Mesh(lathe([[0, 0], [0.05, 0.004], [0.065, 0.02], [0.06, 0.03], [0.012, 0.012], [0, 0.012]], 24), M.white);
  fly.position.y = -pd - 0.17; fly.scale.set(1, 1, 0.7); g.add(fly);
  return g;
}
function studsView(M) {
  const g = new Group();
  const a = stud(M, 3), b = stud(M, 8);
  // Face the camera: table forward, post going back.
  a.rotation.x = b.rotation.x = Math.PI / 2 - 0.25;
  a.position.set(-0.19, 0, 0); b.position.set(0.19, 0, -0.04);
  a.rotation.z = 0.15; b.rotation.z = -0.1;
  g.add(a, b);
  const spark = makeSparkles([V(-0.19, 0.03, 0.1), V(-0.15, -0.02, 0.08), V(0.19, 0.02, 0.07), V(0.23, 0.05, 0.06), V(0.16, -0.05, 0.08)], 0.2, 61);
  g.add(spark.group);
  return { group: g, fov: 26, margin: 1.15, elev: 0.06, spin: 0, sway: 0.6, still: false, clamp: 1.0, envI: 1.2, update(t, dt, v, r) { spark.update(r ? 1.5 : t, 1); } };
}

function mangalsutraView(M) {
  const g = new Group();
  const n = low ? 70 : 110;
  const mk = (dx, dz) => new CatmullRomCurve3([V(-0.42 + dx, 1.0, dz), V(-0.34 + dx, 0.55, dz), V(-0.18 + dx * 0.5, 0.28, dz), V(-0.07, 0.18, 0)]);
  const mk2 = (dx, dz) => new CatmullRomCurve3([V(0.42 - dx, 1.0, dz), V(0.34 - dx, 0.55, dz), V(0.18 - dx * 0.5, 0.28, dz), V(0.07, 0.18, 0)]);
  for (const [dx, dz] of [[0, 0], [0.04, -0.03]]) {
    for (const c of [mk(dx, dz), mk2(dx, dz)]) beads(c, n / 2, M.bead, 0.0125, 9, M.gold22, 0.016).forEach((m) => g.add(m));
  }
  // Pendant: two gold vatis (cups) and a small diamond between them.
  const vati = lathe([[0.001, -0.004], [0.07, -0.004], [0.078, 0], [0.072, 0.012], [0.055, 0.03], [0.03, 0.042], [0.001, 0.045]], 48);
  [-0.085, 0.085].forEach((x) => {
    const m = new Mesh(vati, M.gold22); m.rotation.x = Math.PI / 2; m.position.set(x, 0.06, 0); g.add(m);
    const tr = new Mesh(new TorusGeometry(0.079, 0.007, 8, 48), M.gold22); tr.position.set(x, 0.06, 0); g.add(tr);
    const lk = new Mesh(new TorusGeometry(0.016, 0.005, 8, 16), M.gold22); lk.position.set(x * 0.6, 0.15, 0); g.add(lk);
  });
  const top = new Mesh(diamondGeo(0.028, 3), M.diamond); top.rotation.x = Math.PI / 2; top.position.set(0, 0.17, 0.01); g.add(top);
  const topR = new Mesh(new TorusGeometry(0.03, 0.006, 8, 24), M.gold22); topR.position.set(0, 0.17, 0); g.add(topR);
  const spark = makeSparkles([V(0, 0.17, 0.05), V(-0.1, 0.09, 0.07), V(0.07, 0.05, 0.07)], 0.15, 71);
  g.add(spark.group);
  return { group: g, fov: 26, margin: 1.02, elev: 0.02, look: 0.85, spin: 0, sway: 0.6, clamp: 1.1, envI: 1.1, update(t, dt, v, r) { spark.update(r ? 1 : t, 0.9); } };
}

function coinFaceTex(bump) {
  return tex(512, 512, (g, w) => {
    const cx = w / 2;
    g.fillStyle = bump ? '#000' : '#fff'; g.fillRect(0, 0, w, w);
    const ink = bump ? '#fff' : '#d8ccb4';
    g.strokeStyle = ink; g.fillStyle = ink;
    g.lineWidth = 14; g.beginPath(); g.arc(cx, cx, 236, 0, 6.29); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(cx, cx, 196, 0, 6.29); g.stroke();
    // beaded inner rim
    for (let i = 0; i < 72; i++) { const a = i / 72 * 6.28; g.beginPath(); g.arc(cx + Math.cos(a) * 214, cx + Math.sin(a) * 214, 4.5, 0, 6.29); g.fill(); }
    // diamond mark
    g.lineWidth = 8; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - 70, 205); g.lineTo(cx - 40, 160); g.lineTo(cx + 40, 160); g.lineTo(cx + 70, 205); g.lineTo(cx, 300); g.closePath(); g.stroke();
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx - 70, 205); g.lineTo(cx + 70, 205); g.moveTo(cx - 40, 160); g.lineTo(cx - 18, 205); g.lineTo(cx, 300); g.moveTo(cx + 40, 160); g.lineTo(cx + 18, 205); g.lineTo(cx, 300); g.moveTo(cx - 18, 205); g.lineTo(cx, 160); g.lineTo(cx + 18, 205); g.stroke();
    g.font = `600 46px ${DISPLAY}`; g.textBaseline = 'middle';
    spaced(g, '24K', cx, 348, 6);
    g.font = `700 26px ${SANS}`;
    spaced(g, '999.9 FINE GOLD', cx, 392, 5);
    g.font = `600 30px ${DISPLAY}`;
    arcText(g, BRAND + '  ·  10 GRAMS  ·  ', cx, cx, 170, -1.95, 9);
  }, !bump);
}
function coinGeo() { return new CylinderGeometry(0.32, 0.32, 0.034, 96, 1); }
function coin(M, faceMat, sideMat) { return new Mesh(coinGeo(), [sideMat, faceMat, faceMat]); }
function coinView(M) {
  const g = new Group();
  const face = new MeshPhysicalMaterial({ color: '#f3c766', metalness: 1, roughness: 0.18, map: coinFaceTex(false), bumpMap: coinFaceTex(true), bumpScale: 3 });
  const side = new MeshPhysicalMaterial({ color: '#e7b95a', metalness: 1, roughness: 0.3 });
  const stand = coin(M, face, side);
  stand.rotation.x = Math.PI / 2;
  const standG = new Group(); standG.position.set(0.12, 0.34, 0); standG.add(stand);
  g.add(standG);
  for (let i = 0; i < 4; i++) {
    const c = coin(M, face, side); c.scale.setScalar(0.7);
    c.position.set(-0.34 + i * 0.01, 0.012 + i * 0.025, 0.24 - i * 0.012); c.rotation.y = i * 0.7;
    g.add(c);
  }
  const spark = makeSparkles([V(0.3, 0.55, 0.03), V(-0.05, 0.2, 0.03), V(-0.32, 0.12, 0.3)], 0.17, 81);
  g.add(spark.group);
  return {
    group: g, fov: 26, margin: 1.1, elev: 0.2, spin: 0.25, envI: 1.1, shadow: false,
    update(t, dt, v, r) { standG.rotation.y = r ? -0.3 : Math.sin(t * 0.8) * 0.9; spark.update(r ? 1 : t, 0.9); },
  };
}

/* ---------- gold bars beside the rate board ---------- */

function barTopTex(bump) {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = bump ? '#000' : '#fff'; g.fillRect(0, 0, w, h);
    const ink = bump ? '#fff' : '#cdbf9f';
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 6;
    g.strokeRect(70, 40, w - 140, h - 80);
    g.textBaseline = 'middle';
    g.font = `600 40px ${DISPLAY}`; spaced(g, BRAND, w / 2, 86, 10);
    g.font = `700 22px ${SANS}`; spaced(g, 'FINE GOLD  999.9', w / 2, 134, 6);
    g.font = `600 34px ${DISPLAY}`; spaced(g, '100 g', w / 2, 176, 4);
  }, !bump);
}
function barGeo(w, h, d, k = 0.84) {
  const geo = new BoxGeometry(w, h, d, 1, 1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (k - 0.04)); }
  geo.computeVertexNormals();
  return geo;
}
function barsView(M) {
  const g = new Group();
  const top = new MeshPhysicalMaterial({ color: '#f2c86e', metalness: 1, roughness: 0.16, map: barTopTex(false), bumpMap: barTopTex(true), bumpScale: 3 });
  const side = gold('#eabd5f', 0.2);
  const geo = barGeo(0.8, 0.19, 0.36, 0.86);
  const mats = [side, side, top, side, side, side];
  const b1 = new Mesh(geo, mats); b1.position.set(0, 0.095, 0.2);
  const b2 = new Mesh(geo, mats); b2.position.set(0.02, 0.095, -0.2);
  const b3 = new Mesh(geo, mats); b3.position.set(0.01, 0.285, 0); b3.rotation.y = 0.04;
  g.add(b1, b2, b3);
  const spark = makeSparkles([V(0.3, 0.31, 0.1), V(-0.32, 0.31, -0.05), V(0.38, 0.16, 0.35)], 0.15, 91);
  g.add(spark.group);
  return { group: g, fov: 24, margin: 1.25, elev: 0.3, spin: 0, sway: 0.5, rot: -0.35, clamp: 0.9, envI: 1.05, update(t, dt, v, r) { spark.update(r ? 2 : t, 0.8); } };
}

/* ---------- our craft: one ring through design, cast, set, polish ---------- */

function craftView(M, el) {
  const g = new Group();
  const metal = gold('#c9a35a', 0.55);
  metal.transparent = true;
  const stoneMat = M.diamond.clone(); stoneMat.transparent = true;
  const ring = ringModel(M, { metal, rs: 0.19, stoneMat, bend: 0, pave: false });
  ring.group.position.y = 0.545;
  g.add(ring.group);
  // Wireframe copy for the design step (made while the claws are open).
  const wireMat = new MeshBasicMaterial({ color: '#7fe0cf', wireframe: true, transparent: true, opacity: 0.8, toneMapped: false });
  const wire = new Group();
  ring.solid.traverse((o) => {
    if (o.isMesh && o.geometry) {
      const w = new Mesh(o === ring.band ? new TorusGeometry(0.5, 0.045, 8, 48) : o.geometry.clone(), wireMat);
      o.updateWorldMatrix(true, false);
      ring.group.updateWorldMatrix(true, false);
      w.applyMatrix4(o.matrixWorld.clone().premultiply(ring.group.matrixWorld.clone().invert()));
      wire.add(w);
    }
  });
  const wStone = new Mesh(ring.stone.geometry, wireMat); wStone.position.y = ring.yc; wire.add(wStone);
  ring.group.add(wire);
  // CAD grid on the floor.
  const pts = [];
  for (let i = -6; i <= 6; i++) { const u = i * 0.12; pts.push(-0.72, 0, u, 0.72, 0, u, u, 0, -0.72, u, 0, 0.72); }
  const gg = new BufferGeometry(); gg.setAttribute('position', new Float32BufferAttribute(pts, 3));
  const gridMat = new LineBasicMaterial({ color: '#7fe0cf', transparent: true, opacity: 0.35, toneMapped: false });
  g.add(new LineSegments(gg, gridMat));
  const spark = makeSparkles(crownPoints(0.19, 7, 0, 3).concat([V(0.4, 0.3, 0.05), V(-0.38, 0.1, 0.05)]), 0.2, 101);
  spark.group.position.y = ring.yc; ring.group.add(spark.group);

  const cYellow = new Color('#f1c46c'), cCast = new Color('#b8935a');
  let cur = Number(el.dataset.step) || 0;
  const apply = (s) => {
    const w = 1 - smooth(0.15, 0.85, s);
    wireMat.opacity = 0.8 * w; wire.visible = w > 0.01;
    gridMat.opacity = 0.35 * w + 0.06;
    metal.opacity = 1 - w; metal.transparent = w > 0.01; ring.solid.visible = w < 0.99;
    metal.depthWrite = w < 0.5;
    const set = smooth(1.15, 2.0, s);
    ring.stone.visible = s > 1.05;
    stoneMat.opacity = smooth(1.05, 1.5, s); stoneMat.transparent = stoneMat.opacity < 1;
    ring.stone.position.y = ring.yc + (1 - set) * 0.55;
    ring.setProng(smooth(1.6, 2.3, s));
    const p = smooth(2.15, 3, s);
    metal.roughness = MathUtils.lerp(0.55, 0.1, p);
    metal.color.copy(cCast).lerp(cYellow, p);
    return p;
  };
  return {
    group: g, fov: 26, margin: 1.0, elev: 0.2, size: { w: 1.5, h: 1.45 }, spin: 0.3, envI: 1.1,
    update(t, dt, v, reduced) {
      const target = Number(el.dataset.step) || 0;
      if (reduced) cur = target; else cur += MathUtils.clamp(target - cur, -dt * 1.6, dt * 1.6);
      const p = apply(cur);
      spark.update(reduced ? 1.2 : t, p);
      return Math.abs(target - cur) > 0.001;
    },
  };
}

/* ---------- registry ---------- */

function BUILD(M) {
  return {
    hero: (el) => hero(M, el),
    diamond: (el) => diamondView(M, el),
    jhumka: () => jhumkaView(M),
    bangles: () => banglesView(M),
    pendant: () => pendantView(M),
    studs: () => studsView(M),
    mangalsutra: () => mangalsutraView(M),
    coin: () => coinView(M),
    bars: () => barsView(M),
    craft: (el) => craftView(M, el),
  };
}
