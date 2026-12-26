/*
 * Bonakhet (sample brand) 4D scenes: 3D plus time (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the text.
 * Each element with a data-view attribute is a "slot": every frame the renderer
 * draws that slot's own scene into the slot's rectangle with a scissor viewport.
 * Everything is built in code. No image or model files.
 *
 * Time is a direction here, not a film:
 *   year  : one field 52 weeks long. Going forwards is going later.
 *           data-day (days since 1 August, may run past 364), data-up (0 walk, 1 from above)
 *   store : seven bamboo golas. data-day sets how full each one is, data-sel the chosen crop
 *   mat   : a cane mat that weaves itself. data-week 0 to 52, data-m the chosen member
 * The crop plan (window.BONA) is in ui.js, so the page and the scenes share one calendar.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer plants and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, MeshDepthMaterial, RGBADepthPacking, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial, QuadraticBezierCurve3, InstancedBufferGeometry,
  DataTexture, RGBAFormat, LinearFilter, Quaternion, Matrix4,
} from 'three';
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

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
    ? Promise.all([document.fonts.load('800 64px "Anek Bangla"', 'Aস'), document.fonts.load('600 40px "Anek Bangla"', 'Aস')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Open sky for the reflections.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xe6d6a8, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(14, 6, [0, 9, 0], [0, 0, 0], 0xf4f8ff, 2.4);          // sky dome
  panel(3, 3, [-7, 5, 5], [0, 0, 0], 0xfff1d6, 6.0);           // sun
  panel(8, 2, [0, 1.5, -10], [0, 0, 0], 0xdfe9f2, 1.6);        // far horizon
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xffc98a, 2.2);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xdcefd8, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x9a8f7c }));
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
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = PCFShadowMap;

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
    renderer.setClearColor(0x000000, 0);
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
  const hemi = new HemisphereLight(0xfff6df, 0x8a5a3a, 0.8);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, 1.55);
  key.position.set(...(model.sun || [2.5, 4, 3]));
  scene.add(key, key.target);
  if (model.cast && !low) {
    // the shadow is redrawn only when time moves (model.dirty)
    const c = model.cast;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -c, right: c, top: c * 0.8, bottom: -c * 0.8, near: 0.1, far: 90 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
    key.shadow.autoUpdate = false; key.shadow.needsUpdate = true;
  }
  if (model.bg) scene.background = model.bg;
  if (model.fog) scene.fog = new Fog(model.fog[0], model.fog[1], model.fog[2]);

  const pivot = new Group();
  scene.add(pivot);
  const obj = model.group;
  pivot.add(obj);

  const box = new Box3().setFromObject(obj);
  const c = box.getCenter(new Vector3());
  if (model.raw) { /* the scene is already placed */ }
  else if (model.center) { obj.position.x -= model.center.x; obj.position.z -= model.center.z; }
  else { obj.position.x -= c.x; obj.position.z -= c.z; }
  if (!model.raw) obj.position.y -= box.min.y;
  const size = box.getSize(new Vector3());
  const wide = model.size ? model.size.w : Math.max(size.x, size.z);
  if (model.size) size.y = model.size.h;
  if (model.shadow) scene.add(contactShadow(wide * 1.1));

  const camera = new PerspectiveCamera(model.fov || 28, 1, model.near || 0.1, model.far || 80);
  const base = model.rot || 0;
  const v = {
    el, scene, camera, pivot, model, hemi, key, rect: null,
    size: { w: wide, h: size.y }, aspect: 0,
    rot: base, vel: 0, hover: 0, hoverT: 0,
    phase: Math.random() * 6.28, drag: null, request: () => {},
  };

  function fit(aspect) {
    camera.aspect = aspect;
    if (model.fit) { model.fit(camera, aspect, v); return; }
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
    if (aspect !== v.aspect || model.refit) { v.aspect = aspect; model.refit = false; fit(aspect); }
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
    if (model.dirty) { model.dirty = false; key.shadow.needsUpdate = true; }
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

/* ---------- small helpers and shared materials ---------- */

const BODY = '"Anek Bangla", system-ui, sans-serif';
const std = (color, rough = 0.7, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const lerp = MathUtils.lerp, clamp = MathUtils.clamp;
const seg01 = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const tiny = (s) => Math.max(0.0001, s);
const col = (c) => new Color(c);
const ease = (a, b, dt, k) => a + (b - a) * Math.min(1, dt * k);

function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + noise2(x * 4.3 + 3, y * 4.3 + 8) * 0.15;

const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, s = 24) => { const o = new Mesh(new CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new Mesh(new BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const ball = (r, m, x = 0, y = 0, z = 0, s = 16) => { const o = new Mesh(new SphereGeometry(r, s, Math.max(6, s >> 1)), m); o.position.set(x, y, z); return o; };
function beam(a, b, r, m, s = 8) {
  const d = b.clone().sub(a), o = new Mesh(new CylinderGeometry(r, r, d.length(), s), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o;
}
// list items: { p:[x,y,z], s:number|[x,y,z], r:[x,y,z], c:colour }
function inst(geo, mat, list, cast = true) {
  const m = new InstancedMesh(geo, mat, Math.max(1, list.length));
  list.forEach((it, i) => {
    tmp.position.set(...it.p);
    tmp.rotation.set(...(it.r || [0, 0, 0]));
    if (Array.isArray(it.s)) tmp.scale.set(...it.s); else tmp.scale.setScalar(it.s ?? 1);
    tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix);
    if (it.c) m.setColorAt(i, it.c.isColor ? it.c : col(it.c));
  });
  tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
  m.count = list.length;
  m.castShadow = cast; m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
const shade = (g) => { g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const tint = (base, k, R) => { const c = col(base); c.offsetHSL((R() - 0.5) * 0.03, (R() - 0.5) * 0.12, (R() - 0.5) * k); return c; };

// A lumpy ball: leaves (dark underneath) or a weathered granite boulder.
function blobGeo(detail = 2, lump = 0.28, seed = 1, floor = 0.42, streak = 0) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise2(x * 2.2 + seed * 7 + z * 1.7, y * 2.2 + seed * 3 - z * 1.3), n2 = detail > 2 ? noise2(x * 7 + z * 5 + seed, y * 7 - z * 6) - 0.5 : 0;
    const k = 1 - lump / 2 + lump * n + n2 * (streak ? 0.05 : 0.16);
    p.setXYZ(i, x * k, y * k, z * k);
    let s = (floor + (1 - floor) * smooth(-0.9, 0.6, y)) * (0.85 + 0.25 * n + n2 * (streak ? 0.25 : 0.7));
    // rain leaves dark streaks down old granite
    if (streak) s *= 1 - streak * smooth(0.52, 0.78, noise2(Math.atan2(z, x) * 3.2 + seed, y * 0.7)) * smooth(1, 0.2, y);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = s;
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

function canvasNoise(size, lo, hi, scale, seed) {
  const t = tex(size, size, (g) => {
    const im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      // blend two copies so the edges meet
      const u = x / size, v = y / size, f = (a, b) => fbm(a * scale + seed, b * scale + seed) * 0.7 + hash2(a * 977 + seed, b * 613) * 0.3;
      const n = lerp(lerp(f(u, v), f(u - 1, v), u), lerp(f(u, v - 1), f(u - 1, v - 1), u), v), q = lo + (hi - lo) * n, i = (y * size + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = q; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
function materials() {
  return {
    vc: std('#ffffff', 0.8, 0, { vertexColors: true, side: DoubleSide }),
    steel: std('#cfd4d4', 0.35, 0.8), dark: std('#2a1512', 0.7), wood: std('#8f6a45', 0.85), bamboo: std('#c9a24e', 0.7),
    cane: std('#e2c77e', 0.6), maroon: std('#6b1022', 0.65), yellow: std('#f2bd1d', 0.55), sack: std('#c79f63', 0.95), mud: std('#a9744c', 0.95), white: std('#f7f1de', 0.7),
  };
}
/* ---------- people, from the saree to the kurta ---------- */

// Faces +z. o: { h, skin, top, bot, trim, kind, hair, hairC, legs }
function person(o) {
  const g = new Group(), sk = std(o.skin || '#a06a48', 0.65), top = std(o.top, 0.75), bot = std(o.bot || o.top, 0.8), trim = std(o.trim || '#f3b61f', 0.4, 0.3), hc = std(o.hairC || '#1c1416', 0.45);
  const body = new Group(); g.add(body);
  const flat = (geo, m, z = 0.72) => { const x = new Mesh(geo, m); x.scale.z = z; body.add(x); return x; };
  const legs = [];
  if (o.kind === 'saree') {
    const sg = lathe([[0.31, 0.02], [0.3, 0.12], [0.265, 0.45], [0.235, 0.75], [0.225, 0.92], [0.185, 1.03]], 72), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.05 * Math.sin(a * 13 + y * 2.4) * smooth(1.05, 0.1, y); p.setX(i, x * k); p.setZ(i, z * k); } sg.computeVertexNormals();
    flat(sg, bot, 0.82); flat(lathe([[0.314, 0.0], [0.322, 0.03], [0.316, 0.09], [0.305, 0.1]], 48), trim, 0.82);
    flat(lathe([[0.18, 1.0], [0.186, 1.12], [0.215, 1.27], [0.2, 1.38], [0.11, 1.44], [0.06, 1.47]], 32), top);
    // the pallu goes over the left shoulder and hangs down the back
    const cloth = tex(256, 512, (c) => { c.fillStyle = o.bot; c.fillRect(0, 0, 256, 512); c.fillStyle = o.trim; c.fillRect(0, 0, 30, 512); c.fillRect(226, 0, 30, 512); c.fillRect(0, 430, 256, 82); c.fillStyle = o.bot; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(16 + i * 32, 452 + j * 36, 9, 0, 7); c.fill(); } c.fillStyle = o.trim; for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) { c.beginPath(); c.arc(56 + i * 36, 24 + j * 46 + (i % 2) * 22, 5, 0, 7); c.fill(); } });
    const path = new CatmullRomCurve3([V(-0.1, 1.02, 0.2), V(0.02, 1.22, 0.2), V(0.13, 1.4, 0.1), V(0.14, 1.47, -0.02), V(0.12, 1.36, -0.16), V(0.09, 1.0, -0.21), V(0.08, 0.6, -0.27), V(0.08, 0.34, -0.29)]);
    const N = 40, W = 8, pos = [], uv = [], ix = [], q = new Vector3();
    for (let i = 0; i <= N; i++) { path.getPoint(i / N, q); for (let j = 0; j <= W; j++) { const e = j / W - 0.5, wide = lerp(0.2, 0.36, smooth(0.5, 1, i / N)); pos.push(q.x + e * wide, q.y - Math.abs(e) * 0.05 * smooth(0.6, 0.2, Math.abs(i / N - 0.5)), q.z + 0.018 * Math.sin(j * 1.9 + i * 0.12)); uv.push(j / W, 1 - i / N); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j; ix.push(a, a + 1, a + W + 1, a + 1, a + W + 2, a + W + 1); }
    const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); pg.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); pg.setIndex(ix); pg.computeVertexNormals();
    body.add(new Mesh(pg, std('#ffffff', 0.6, 0, { map: cloth, side: DoubleSide })));
  } else {
    if (o.kind === 'kurta') flat(lathe([[0.27, 0.52], [0.25, 0.7], [0.205, 0.92], [0.185, 1.05], [0.21, 1.25], [0.2, 1.37], [0.11, 1.44], [0.06, 1.47]], 36), top); else flat(lathe([[0.0, 0.84], [0.185, 0.85], [0.2, 0.95], [0.21, 1.1], [0.235, 1.28], [0.22, 1.38], [0.12, 1.45], [0.07, 1.48]], 32), top);
    if (o.kind === 'kurta') { flat(lathe([[0.272, 0.5], [0.28, 0.53], [0.268, 0.57]], 36), trim); if (o.dup) { const d = new Mesh(new TorusGeometry(0.16, 0.035, 8, 30, 4.4), std(o.dup, 0.7)); d.rotation.set(1.25, 0, -0.6); d.position.set(0, 1.4, -0.02); body.add(d); for (const s of [-1, 1]) body.add(beam(V(s * 0.13, 1.38, -0.12), V(s * 0.15, 0.7, -0.2), 0.035, std(o.dup, 0.7), 8)); } }
    for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(s * 0.1, 0.88, 0); const th = cyl(0.095, 0.075, 0.44, bot, 0, -0.22, 0, 14); hip.add(th, ball(0.077, bot, 0, -0.44, 0, 12));
      const kn = new Group(); kn.position.y = -0.44; kn.add(cyl(0.076, 0.062, 0.4, bot, 0, -0.2, 0, 14)); const sh = ball(0.07, std(o.shoe || '#2a2124', 0.5), 0, -0.41, 0.05, 12); sh.scale.set(0.85, 0.6, 1.7); kn.add(sh); hip.add(kn); body.add(hip); legs.push([hip, kn]);
    }
  }
  body.add(cyl(0.052, 0.06, 0.12, sk, 0, 1.49, 0, 14));
  const head = new Group(); head.position.y = 1.62; body.add(head);
  const H = ball(0.135, sk, 0, 0, 0, 24); H.scale.set(0.92, 1.1, 0.98); head.add(H); for (const s of [-1, 1]) head.add(ball(0.03, sk, s * 0.125, -0.01, 0, 8)); head.add(ball(0.018, sk, 0, -0.02, 0.135, 8));
  const cap = new Mesh(new SphereGeometry(0.146, 24, 16, 0, 6.3, 0, 1.75), hc); cap.scale.set(0.95, 1.1, 1.0); cap.rotation.x = -0.55; cap.position.set(0, 0.008, -0.012); head.add(cap);
  if (o.hair === 'bun') {
    const b = ball(0.082, hc, 0, -0.03, -0.17, 18); b.scale.set(1.15, 0.95, 0.8); head.add(b); const fl = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; for (const k of [0, 1]) fl.push({ p: [Math.cos(a + k * 0.12) * (0.092 - k * 0.012), -0.03 + Math.sin(a + k * 0.12) * (0.082 - k * 0.01), -0.165 - k * 0.022], s: 0.0145 + (i % 3) * 0.002 }); } head.add(inst(new SphereGeometry(1, 8, 6), std('#fffdf6', 0.7, 0, { emissive: '#fff6e8', emissiveIntensity: 0.12 }), fl));
  }
  if (o.hair === 'plait') { for (let i = 0; i < 9; i++) { const b = ball(0.052 - i * 0.0028, hc, Math.sin(i * 1.5) * 0.008, -0.1 - i * 0.068, -0.135 - Math.min(i, 3) * 0.012, 12); b.scale.set(1.1, 0.95, 0.8); head.add(b); } head.add(ball(0.03, trim, 0, -0.72, -0.165, 10)); }
  if (o.hair === 'long') { const l = new Mesh(new CapsuleGeometry(0.115, 0.26, 6, 18), hc); l.scale.z = 0.5; l.position.set(0, -0.15, -0.085); head.add(l); }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new Group(); sh.position.set(s * 0.215, 1.35, 0); const sl = o.sleeve ?? 0.6; sh.add(ball(0.066, top, 0, 0, 0, 14)); sh.add(cyl(0.062, 0.052, 0.27, sl >= 0.5 ? top : sk, 0, -0.135, 0, 14)); if (sl < 0.5) sh.add(cyl(0.069, 0.066, 0.13, top, 0, -0.06, 0, 14));
    const el = new Group(); el.position.y = -0.27; el.add(ball(0.05, sl >= 1 ? top : sk, 0, 0, 0, 12), cyl(0.047, 0.036, 0.24, sl >= 1 ? top : sk, 0, -0.12, 0, 12)); const hd = ball(0.047, sk, 0, -0.275, 0, 12); hd.scale.set(0.75, 1.25, 0.95); el.add(hd);
    if (o.bangles) for (let i = 0; i < 5; i++) { const b = new Mesh(new TorusGeometry(0.043, 0.0085, 8, 20), [std('#d9005f', 0.3), std('#f3b61f', 0.25, 0.7), std('#0a7a63', 0.3)][i % 3]); b.rotation.x = Math.PI / 2; b.position.y = -0.165 - i * 0.018; el.add(b); }
    sh.add(el); body.add(sh); arms.push([sh, el]);
  }
  g.scale.setScalar((o.h || 1.65) / 1.77); if (o.big) head.scale.setScalar(o.big);
  // pose: [left shoulder x, z, elbow x, right shoulder x, z, elbow x, head x, body y]
  const set = (p) => { arms[0][0].rotation.set(p[0], 0, -p[1]); arms[0][1].rotation.set(p[2], 0, p[8] || 0); arms[1][0].rotation.set(p[3], 0, p[4]); arms[1][1].rotation.set(p[5], 0, -(p[9] || 0)); head.rotation.x = p[6]; body.position.y = p[7]; };
  return { g, body, head, arms, legs, set };
}
const mixPose = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
/* ---------- plants ---------- */

/* Builds one soft plant out of leaves and thin stalks. Vertex colours are grey
   (light and dark only); the green, gold or yellow comes from the instance. */
class Plant {
  constructor(seed = 1) { this.R = rng(seed); this.p = []; this.n = []; this.c = []; this.i = []; }
  v(x, y, z, k, up = 0.6) {
    this.p.push(x, y, z);
    const l = Math.hypot(x, z) || 1, a = x / l * 0.7, b = z / l * 0.7, m = Math.hypot(a, up, b);
    this.n.push(a / m, up / m, b / m); this.c.push(k, k, k); return this.p.length / 3 - 1;
  }
  // a blade that leaves (x,y,z) along angle a, rises then droops
  leaf(x, y, z, a, L, W, rise, droop, k0, k1, S = 3) {
    const dx = Math.cos(a), dz = Math.sin(a); let q = -1;
    for (let s = 0; s <= S; s++) {
      const t = s / S, w = W * (s === S ? 0.08 : Math.sin(Math.PI * (0.22 + t * 0.7))), h = y + L * (rise * t - droop * t * t), r = L * t * (1 - 0.25 * rise * t), k = lerp(k0, k1, t);
      const A = this.v(x + dx * r - dz * w / 2, h, z + dz * r + dx * w / 2, k), B = this.v(x + dx * r + dz * w / 2, h, z + dz * r - dx * w / 2, k * 0.9);
      if (q >= 0) this.i.push(q, q + 1, A, q + 1, B, A); q = A;
    }
    return this;
  }
  stalk(a, b, w, k0 = 0.5, k1 = 0.8) {
    for (const [ox, oz] of [[1, 0], [0, 1]]) {
      const A = this.v(a[0] - ox * w, a[1], a[2] - oz * w, k0), B = this.v(a[0] + ox * w, a[1], a[2] + oz * w, k0), C = this.v(b[0] - ox * w * 0.6, b[1], b[2] - oz * w * 0.6, k1), D = this.v(b[0] + ox * w * 0.6, b[1], b[2] + oz * w * 0.6, k1);
      this.i.push(A, B, C, B, D, C);
    }
    return this;
  }
  // a small faceted grain, bud, pod or cob
  bead(x, y, z, r, h, k = 0.9, tilt = 0) {
    const T = this.v(x + tilt, y + h, z, k * 1.08, 1), S = []; for (let i = 0; i < 4; i++) S.push(this.v(x + Math.cos(i * 1.571) * r + tilt * 0.4, y + h * 0.35, z + Math.sin(i * 1.571) * r, k * (i % 2 ? 0.88 : 1))); const B = this.v(x, y, z, k * 0.7);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; this.i.push(S[i], T, S[n], B, S[i], S[n]); } return this;
  }
  done() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setIndex(this.i); return g;
  }
}
// where the side shoots of a branching plant end
function shoots(R, n, r, h0, h1) { return Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + R() * 0.7, k = 0.45 + R() * 0.55; return [Math.cos(a) * r * k, lerp(h0, h1, R()), Math.sin(a) * r * k, a]; }); }

/* Every crop: gap across and along the row, a near and a far plant, and the part
   that flowers and ripens (head). body and head colours, sizes: [share of life, value]. */
const CROPS = {
  mustard: {
    gap: [0.42, 0.4], h: [[0, 0.06], [0.2, 0.22], [0.45, 0.85], [0.6, 1.05], [1, 1.08]], hh: [[0.4, 0], [0.5, 0.8], [0.6, 1], [0.8, 1], [0.95, 0.85], [1, 0.8]],
    body: [[0, '#7db04a'], [0.35, '#4f8f3a'], [0.75, '#6a9a3f'], [0.92, '#b5a24d'], [1, '#c9ad5e']], head: [[0, '#ffd400'], [0.8, '#ffd400'], [0.88, '#b9b23a'], [1, '#c2a254']],
    make(far) {
      const p = new Plant(3), h = new Plant(4), S = shoots(p.R, far ? 5 : 8, 0.26, 0.78, 1.06);
      p.stalk([0, 0, 0], [0, 0.8, 0], 0.014);
      for (let i = 0; i < (far ? 4 : 9); i++) p.leaf(0, 0.06 + i * (far ? 0.14 : 0.07), 0, i * 2.4, 0.34 - i * 0.02, 0.13, 0.75, 0.75, 0.42 + i * 0.03, 0.95, far ? 2 : 3);
      S.forEach((s) => { p.stalk([0, 0.42, 0], [s[0], s[1], s[2]], 0.009, 0.6, 0.95); for (let k = 0; k < (far ? 2 : 7); k++) { const a = p.R() * 6.283, r = far ? 0.035 : 0.05 * p.R(); h.bead(s[0] + Math.cos(a) * r, s[1] - 0.05 + p.R() * 0.12, s[2] + Math.sin(a) * r, far ? 0.055 : 0.03, far ? 0.07 : 0.034, 0.82 + p.R() * 0.3); } });
      return [p.done(), h.done()];
    },
  },
  wheat: {
    gap: [0.3, 0.24], h: [[0, 0.06], [0.25, 0.28], [0.5, 0.6], [0.7, 0.92], [1, 0.9]], hh: [[0.6, 0], [0.72, 1], [1, 1]],
    body: [[0, '#86bb52'], [0.5, '#4f9440'], [0.75, '#86a34a'], [0.9, '#d3ab4e'], [1, '#dcb35a']], head: [[0, '#9ab25a'], [0.78, '#a9b558'], [0.92, '#e0b24a'], [1, '#e3b453']],
    make(far) {
      const p = new Plant(5), h = new Plant(6), N = far ? 5 : 11;
      for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.03 + p.R() * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, H = 0.76 + p.R() * 0.2; p.leaf(x, 0, z, a, H * 0.72, 0.03 * (far ? 1.7 : 1), 1.25, 0.6, 0.45, 1, far ? 2 : 3); if (i % 2 === 0 || !far) { p.stalk([x, 0, z], [x * 1.7, H, z * 1.7], 0.006 * (far ? 1.6 : 1), 0.55, 0.9); for (let k = 0; k < (far ? 1 : 3); k++) h.bead(x * 1.7, H - 0.02 + k * 0.045, z * 1.7, far ? 0.024 : 0.018, far ? 0.15 : 0.065, 0.85 + k * 0.06); } }
      return [p.done(), h.done()];
    },
  },
  paddy: {
    gap: [0.34, 0.3], h: [[0, 0.2], [0.2, 0.42], [0.55, 0.85], [1, 0.95]], hh: [[0.62, 0], [0.74, 1], [1, 1]],
    body: [[0, '#8fc850'], [0.35, '#5fa63c'], [0.7, '#77a83f'], [0.9, '#c3ab45'], [1, '#d6b255']], head: [[0, '#a8bc58'], [0.8, '#cdb548'], [1, '#e2ad3a']],
    make(far) {
      const p = new Plant(7), h = new Plant(8), N = far ? 6 : 13;
      for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.02 + p.R() * 0.05; p.leaf(Math.cos(a) * r, 0, Math.sin(a) * r, a, 0.95 + p.R() * 0.2, 0.024 * (far ? 1.8 : 1), 1.15, 0.45, 0.42, 1.02, far ? 2 : 4); if (i % (far ? 3 : 2) === 0) { const e = a + 0.4; for (let k = 0; k < (far ? 2 : 4); k++) { const t = k / 4; h.bead(Math.cos(e) * (0.2 + t * 0.2), 0.86 - t * t * 0.42, Math.sin(e) * (0.2 + t * 0.2), far ? 0.03 : 0.02, far ? 0.09 : 0.05, 0.85 + t * 0.2); } } }
      return [p.done(), h.done()];
    },
  },
  maize: {
    gap: [0.62, 0.42], h: [[0, 0.05], [0.25, 0.32], [0.45, 0.85], [0.62, 1.95], [1, 2.05]], hh: [[0.55, 0], [0.68, 1], [1, 1]],
    body: [[0, '#83bd4c'], [0.4, '#3f8f38'], [0.75, '#5c963a'], [0.92, '#c2a452'], [1, '#d0b06a']], head: [[0, '#c7c25a'], [0.75, '#d9b354'], [1, '#d59a35']],
    make(far) {
      const p = new Plant(9), h = new Plant(10);
      p.stalk([0, 0, 0], [0, 0.94, 0], 0.011, 0.6, 0.9);
      for (let i = 0; i < (far ? 6 : 10); i++) { const a = (i % 2) * 3.14 + p.R() * 0.8 - 0.4, y = 0.1 + i * (far ? 0.13 : 0.078); p.leaf(0, y, 0, a, 0.42 - Math.abs(i - 4) * 0.02, 0.052, 0.95, 1.05, 0.5, 1, far ? 2 : 4); }
      for (let i = 0; i < 5; i++) { const a = i * 1.26; h.stalk([0, 0.93, 0], [Math.cos(a) * 0.05, 1.08, Math.sin(a) * 0.05], 0.007, 0.8, 1); }
      h.bead(0.035, 0.42, 0.01, 0.026, 0.15, 0.95, 0.03); if (!far) h.bead(-0.035, 0.5, -0.01, 0.024, 0.13, 0.9, -0.03);
      return [p.done(), h.done()];
    },
  },
  lentil: {
    gap: [0.3, 0.27], h: [[0, 0.05], [0.3, 0.16], [0.6, 0.34], [1, 0.36]], hh: [[0.5, 0], [0.6, 1], [1, 1]],
    body: [[0, '#8fbf66'], [0.5, '#62a05a'], [0.8, '#8c9c55'], [1, '#c4a261']], head: [[0, '#d9d3f2'], [0.75, '#cfc6ea'], [0.85, '#b89a55'], [1, '#b58c4a']],
    make(far) { return bushy(11, far, { n: 34, r: 0.5, leaf: 0.2, wide: 0.24, head: 12, hr: 0.045 }); },
  },
  gram: {
    gap: [0.42, 0.36], h: [[0, 0.06], [0.35, 0.28], [0.65, 0.48], [1, 0.48]], hh: [[0.45, 0], [0.55, 1], [1, 1]],
    body: [[0, '#7db554'], [0.5, '#3f7f39'], [0.85, '#7c8a3c'], [1, '#b2974f']], head: [[0, '#ffe04a'], [0.65, '#f4d63f'], [0.8, '#4a3a26'], [1, '#2b211a']],
    make(far) { return bushy(13, far, { n: 26, r: 0.62, leaf: 0.38, wide: 0.6, head: 11, hr: 0.05 }); },
  },
  moong: {
    gap: [0.42, 0.36], h: [[0, 0.06], [0.35, 0.3], [0.65, 0.52], [1, 0.54]], hh: [[0.45, 0], [0.55, 1], [1, 1]],
    body: [[0, '#8cc255'], [0.5, '#569a3c'], [0.85, '#8ea142'], [1, '#c0a553']], head: [[0, '#ffe766'], [0.65, '#f1dd55'], [0.8, '#5d4a25'], [1, '#3a2c1a']],
    make(far) { return bushy(17, far, { n: 24, r: 0.55, leaf: 0.36, wide: 0.55, head: 12, hr: 0.045 }); },
  },
  til: {
    gap: [0.36, 0.34], h: [[0, 0.05], [0.3, 0.35], [0.6, 1.0], [1, 1.12]], hh: [[0.4, 0], [0.52, 1], [1, 1]],
    body: [[0, '#8cc060'], [0.5, '#4f9345'], [0.85, '#94a04a'], [1, '#c5a45a']], head: [[0, '#ffffff'], [0.72, '#f6e3ee'], [0.86, '#a4934a'], [1, '#b7924a']],
    make(far) {
      const p = new Plant(19), h = new Plant(20); p.stalk([0, 0, 0], [0, 1, 0], 0.013, 0.55, 0.95);
      for (let i = 0; i < (far ? 6 : 13); i++) p.leaf(0, 0.08 + i * (far ? 0.15 : 0.07), 0, i * 1.571 + (i % 2) * 0.6, 0.27 - i * 0.012, 0.07, 0.7, 0.8, 0.5, 1, 2);
      for (let i = 0; i < (far ? 6 : 14); i++) { const a = i * 2.1, y = 0.34 + i * (far ? 0.1 : 0.045); h.bead(Math.cos(a) * 0.055, y, Math.sin(a) * 0.055, far ? 0.036 : 0.024, 0.055, 0.95); }
      return [p.done(), h.done()];
    },
  },
  jute: {
    gap: [0.34, 0.32], h: [[0, 0.05], [0.25, 0.5], [0.6, 2.0], [1, 2.9]], hh: [[0, 0], [1, 0]],
    body: [[0, '#86c057'], [0.5, '#3d8a38'], [1, '#5f9a3a']], head: [[0, '#ffffff'], [1, '#ffffff']],
    make(far) { const p = new Plant(21); p.stalk([0, 0, 0], [0, 0.96, 0], 0.012, 0.6, 0.85); for (let i = 0; i < (far ? 6 : 14); i++) p.leaf(0, 0.36 + i * (far ? 0.1 : 0.044), 0, i * 2.4, 0.17, 0.05, 0.6, 0.9, 0.55, 1, 2); return [p.done(), null]; },
  },
};
function bushy(seed, far, o) {
  const p = new Plant(seed), h = new Plant(seed + 1), n = far ? Math.round(o.n * 0.4) : o.n;
  for (let i = 0; i < n; i++) { const a = i * 2.4, v = i / n, y = 0.12 + v * 0.78, r = o.r * (0.25 + 0.5 * Math.sin(Math.PI * (0.25 + v * 0.65)) * p.R()); p.leaf(Math.cos(a) * r, y, Math.sin(a) * r, a + p.R() - 0.5, o.leaf * (far ? 1.35 : 1), o.leaf * o.wide * (far ? 1.35 : 1), 0.55, 0.7, 0.5 + v * 0.25, 0.8 + v * 0.3, 2); }
  for (let i = 0; i < 4; i++) p.stalk([0, 0, 0], [Math.cos(i * 1.6) * o.r * 0.5, 0.75, Math.sin(i * 1.6) * o.r * 0.5], 0.012);
  for (let i = 0; i < (far ? 5 : o.head); i++) { const a = i * 2.1 + 1, r = o.r * (0.45 + p.R() * 0.4); h.bead(Math.cos(a) * r, 0.62 + p.R() * 0.36, Math.sin(a) * r, o.hr * (far ? 1.4 : 1), o.hr * 2.2, 0.95); }
  return [p.done(), h.done()];
}

const uTime = { value: 0 };
// grey plants that take the instance colour and lean in the wind
function swayMat(k = 1) {
  const m = std('#ffffff', 0.75, 0, { vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position;
      { float hh = position.y, ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.55;
        transformed.xz += vec2(sin(uTime * 1.5 + ph), cos(uTime * 1.2 + ph * 1.3)) * ${(0.035 * k).toFixed(3)} * hh * hh; }`);
  };
  m.customProgramCacheKey = () => `sway${k}`;
  return m;
}
const plants = {};
const plantOf = (c, far) => (plants[c + (far ? 1 : 0)] ||= CROPS[c].make(far));

// value or colour of a list of [x, value] points
function track(pts, d) {
  if (d <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return lerp(x, y, (d - a) / (b - a || 1)); }
  return pts[pts.length - 1][1];
}
const parsed = new Map();
function trackC(pts, d, out) {
  let q = parsed.get(pts); if (!q) parsed.set(pts, q = pts.map(([x, c]) => [x, col(c)]));
  if (d <= q[0][0]) return out.copy(q[0][1]);
  for (let i = 1; i < q.length; i++) if (d <= q[i][0]) return out.copy(q[i - 1][1]).lerp(q[i][1], (d - q[i - 1][0]) / (q[i][0] - q[i - 1][0] || 1));
  return out.copy(q[q.length - 1][1]);
}

/* Melts a group of small meshes into one mesh with vertex colours. */
function bake(group, mat) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), list = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color, vc = g.attributes.color; for (let i = 0; i < n; i++) { c[i * 3] = k.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = k.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = k.b * (vc ? vc.getZ(i) : 1); }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new BufferAttribute(c, 3)); list.push(g);
  });
  const m = new Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; return m;
}
/* ---------- one field, 52 weeks long ---------- */

const BUILD = (M) => ({ year: (el) => yearView(M, el), store: (el) => storeView(M, el), mat: (el) => matView(M, el) });
const B = window.BONA, YEAR = 365, WK = 2.4, DAY = WK / 7;       // metres of field for a week, a day
const PLOT = { x: [-8.4, -3.5, 3.5, 8.4], w: 4.6 }, EDGE = 14.6, BACK = 24, AHEAD = YEAR - BACK;
const FOG = '#f2c11f', lite = low || coarse, SEE = lite ? 74 : 112;   // the haze, and how far the field is drawn

/* The ground is a cane mat: strips along the field are land, strips across it are
   days. Its colour is what stands on that land on that day (cloth). */
function clothTexture() {
  const N = 1460, data = new Uint8Array(N * 8 * 4), c = new Color(), h = new Color();
  const cane = col('#d9b566'), path = col('#e8cd8a'), edge = col('#cda24f');
  for (let j = 0; j < N; j++) {
    const d = (j + 0.5) / N * YEAR;
    for (let i = 0; i < 8; i++) {
      c.copy(i === 0 || i === 7 ? edge : i === 3 || i === 4 ? path : cane);
      const plot = { 1: 0, 2: 1, 5: 2, 6: 3 }[i];
      if (plot !== undefined) for (const b of B.blocks) {
        if (b.plot !== plot) continue; const t = ((d - b.a + YEAR) % YEAR) / (b.b - b.a); if (t > 1) { if (t < 1 + 12 / (b.b - b.a)) c.lerp(col('#c79a45'), 0.8); continue; }
        const K = CROPS[b.c]; trackC(K.body, t, h); const hh = track(K.hh, t); if (hh > 0) h.lerp(trackC(K.head, t, mixC), hh * (b.c === 'mustard' ? 0.75 : 0.42));
        c.lerp(h, 0.82 * smooth(0.03, 0.45, t));
      }
      const q = (j * 8 + i) * 4; c.convertLinearToSRGB(); data[q] = c.r * 255; data[q + 1] = c.g * 255; data[q + 2] = c.b * 255; data[q + 3] = 255;
    }
  }
  const t = new DataTexture(data, 8, N, RGBAFormat); t.colorSpace = SRGBColorSpace; t.wrapT = RepeatWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}
const mixC = new Color();

// colour and light for a 2 over 2 weave of cane, in metres
const WEAVE = `
  vec4 weave(vec2 p, float s, out vec3 nn) {
    vec2 q = p / s, id = floor(q), f = fract(q) - 0.5;
    float over = step(mod(id.x + id.y, 4.0), 1.5), run = mod(id.x + id.y, 4.0);
    float a = mix(f.y, f.x, over), l = mix(p.x, p.y, over);           // across and along the strip on top
    float e = 1.0 - smoothstep(0.36, 0.5, abs(a));
    float fib = 0.93 + 0.07 * sin(a * 40.0 + sin(l * 3.0) * 2.0);
    float who = fract(sin(dot(vec2(over > 0.5 ? id.x : -id.y, over * 7.0 + 1.0), vec2(127.1, 311.7))) * 43758.5);
    nn = over > 0.5 ? vec3(a * 0.9, 0.0, 0.0) : vec3(0.0, a * 0.9, 0.0);
    return vec4(vec3(fib * (0.86 + 0.24 * who) * (0.35 + 0.65 * e)), over);
  }`;
function weaveMat(cloth, uZ) {
  const m = std('#ffffff', 0.72);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uCloth: { value: cloth }, uZ });
    s.vertexShader = `varying vec3 vP;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;');
    s.fragmentShader = `uniform sampler2D uCloth; uniform float uZ; varying vec3 vP; ${WEAVE}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `
        float day = (vP.y + uZ) / ${DAY.toFixed(6)}; vec2 wp = vec2(vP.x, vP.y + uZ); float ax = abs(vP.x);
        float ci = ax < 1.2 ? (vP.x < 0.0 ? 3.0 : 4.0) : ax < 5.95 ? (vP.x < 0.0 ? 2.0 : 5.0) : ax < 10.8 ? (vP.x < 0.0 ? 1.0 : 6.0) : (vP.x < 0.0 ? 0.0 : 7.0);
        vec3 nn; vec4 w = weave(wp, 0.17, nn); float far = clamp(length(fwidth(wp)) * 7.0, 0.0, 1.0);
        vec3 base = texture2D(uCloth, vec2((ci + 0.5) / 8.0, day / ${YEAR}.0)).rgb;
        // dyed strips: the borders of the path and the edge pattern
        float dy = step(1.2, ax) * step(ax, 1.5) + step(10.8, ax) * step(ax, 11.1) + step(${(EDGE - 0.6).toFixed(2)}, ax);
        vec2 dq = vec2(ax - 12.55, mod(wp.y, 2.4) - 1.2); float dia = abs(dq.x) + abs(dq.y); if (ax > 11.1) dy += step(0.75, dia) * step(dia, 1.05) + step(dia, 0.35);
        base = mix(base, vec3(0.17, 0.008, 0.02), clamp(dy, 0.0, 1.0) * (0.55 + 0.45 * w.a));
        diffuseColor.rgb = base * mix(w.rgb * 1.16, vec3(0.86), far);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (1.0 - far) * (nn.x * vec3(1.0, 0.0, 0.0) + nn.y * vec3(0.0, 0.35, -0.9)));`);
  };
  return m;
}

function clothBoard(lines, w, h, bg, fg) {
  const t = tex(768, Math.round(768 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.fillRect(0, 0, W, H * 0.045); g.fillRect(0, H * 0.955, W, H * 0.045);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([s, y, size, wt]) => { let z = size * H; g.font = `${wt} ${z}px ${BODY}`; while (g.measureText(s).width > W * 0.9) { z *= 0.94; g.font = `${wt} ${z}px ${BODY}`; } g.fillText(s, W / 2, y * H); });
  });
  return new Mesh(new PlaneGeometry(w, h), std('#ffffff', 0.85, 0, { map: t, side: DoubleSide }));
}

const FOLK = [
  { kind: 'saree', top: '#7a1626', bot: '#f0c22a', trim: '#7a1626', hair: 'bun', h: 1.55, skin: '#8f5b3c' },
  { kind: 'saree', top: '#1f5b3a', bot: '#c23a22', trim: '#f3d98a', hair: 'bun', h: 1.53, skin: '#9a6444' },
  { kind: 'man', top: '#f1efe6', bot: '#2f5f7a', hair: 'short', sleeve: 0.6, h: 1.66, skin: '#7c4c31', shoe: '#4b3626' },
  { kind: 'man', top: '#b9452b', bot: '#dcd3bb', hair: 'short', sleeve: 0.6, h: 1.68, skin: '#8a5636', shoe: '#4b3626' },
];
const POSE = { stand: [0.05, 0.12, -0.15, 0.05, 0.12, -0.15, 0, 0], cut: [-0.95, 0.05, -0.6, -0.8, 0.1, -0.9, 0.45, -0.04], carry: [-0.75, 0, -0.75, -0.75, 0, -0.75, 0.05, 0], sow: [-0.4, 0.05, -1.3, -0.9, 0.35, -0.3, 0.3, 0] };
function folk(i, pose, bend = 0) { const p = person(FOLK[i]); p.set(POSE[pose]); if (bend) { const G = p.body; G.rotation.x = bend; G.position.z = -0.35 * bend; } return p.g; }
function sackGeo() { const g = lathe([[0, 0], [0.2, 0.01], [0.25, 0.08], [0.265, 0.35], [0.24, 0.6], [0.13, 0.72], [0.06, 0.76], [0.1, 0.84], [0, 0.85]], 14); return g; }
function sacks(M, n, R) { const g = new Group(); for (let i = 0; i < n; i++) { const s = new Mesh(sackGeo(), M.sack); s.position.set((i % 3) * 0.56 + R() * 0.06, i >= 3 ? 0.62 : 0, (i % 2) * 0.12); if (i >= 3) { s.position.x += 0.28; s.scale.y = 0.95; } s.scale.z = 0.8; s.rotation.y = R(); g.add(s, cyl(0.075, 0.075, 0.04, M.maroon, s.position.x, s.position.y + 0.74 * s.scale.y, s.position.z, 8)); } return g; }

// a betel-nut palm: a thin ringed trunk, a green crownshaft and a small crown
function areca(R, h) {
  const g = new Group(), tm = std('#a89880', 0.9); g.add(cyl(0.07, 0.1, h, tm, 0, h / 2, 0, 7), cyl(0.06, 0.085, 0.75, std('#7f9a4a', 0.6), 0, h + 0.35, 0, 7));
  for (let y = 0.6; y < h; y += 0.55) g.add(cyl(0.088, 0.088, 0.03, std('#7d705d', 0.9), 0, y, 0, 7));
  const p = new Plant(31); for (let i = 0; i < 8; i++) { const a = i * 0.785 + R() * 0.3, L = 1.7 + R() * 0.4; p.leaf(0, 0, 0, a, L, 0.42, 0.7 - (i % 2) * 0.35, 1.0, 0.5, 1, 5); }
  const l = new Mesh(p.done(), std('#4d8a34', 0.7, 0, { vertexColors: true, side: DoubleSide })); l.position.y = h + 0.7; g.add(l);
  for (let i = 0; i < 6; i++) g.add(ball(0.055, std('#d98a2b', 0.5), Math.cos(i) * 0.14, h - 0.05 - (i % 2) * 0.1, Math.sin(i) * 0.14, 6)); return g;
}
// a homestead: mud plinth, woven walls and a tin roof
function house(M, tint) {
  const g = new Group(), W = 3.4, D2 = 2.3; g.add(box(W + 0.5, 0.35, D2 + 0.5, M.mud, 0, 0.17, 0), box(W, 1.7, D2, std('#d2ab62', 0.85), 0, 1.2, 0));
  for (let i = 0; i <= 6; i++) for (const z of [-1, 1]) g.add(box(0.07, 1.72, 0.05, M.bamboo, lerp(-W / 2, W / 2, i / 6), 1.2, z * (D2 / 2 + 0.01))); for (const y of [0.75, 1.25, 1.75]) for (const z of [-1, 1]) g.add(box(W, 0.05, 0.06, M.bamboo, 0, y, z * (D2 / 2 + 0.02)));
  for (const s of [-1, 1]) g.add(box(0.62, 1.35, 0.05, std(tint, 0.7), 0, 1.02, s * (D2 / 2 + 0.05)));
  for (const s of [-1, 1]) { const r = box(W + 0.9, 0.05, 1.75, std('#aeb9b8', 0.4, 0.3), 0, 2.48, s * 0.74); r.rotation.x = s * 0.5; g.add(r); for (let i = 0; i < 15; i++) { const k = box(0.05, 0.05, 1.75, std('#8f9c9b', 0.4, 0.3), lerp(-W / 2 - 0.4, W / 2 + 0.4, i / 14), 2.52, s * 0.74); k.rotation.x = s * 0.5; g.add(k); } }
  const gb = new Shape(); gb.moveTo(-D2 / 2, 0); gb.lineTo(D2 / 2, 0); gb.lineTo(0, 0.68); for (const s of [-1, 1]) { const m = new Mesh(new ShapeGeometry(gb), std('#c79c52', 0.85, 0, { side: DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(s * W / 2, 2.05, 0); g.add(m); }
  return g;
}

function yearView(M, el) {
  const g = new Group(), field = new Group(), R = rng(8); g.add(field);
  const things = [];   // { d, o, near } placed by their day; shown in the year that lies ahead
  const put = (o, d, x, y = 0, reach = YEAR) => { const p = new Group(); p.add(o); o.position.set(x, y, 0); field.add(p); things.push({ d, o: p, reach }); return p; };

  const edge = () => { things[things.length - 1].edge = true; };

  /* ground */
  const uZ = { value: 0 }, L = YEAR * DAY, ground = new Mesh(new PlaneGeometry(EDGE * 2, L), weaveMat(clothTexture(), uZ)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const fringe = new Group(); g.add(fringe); { const l = []; for (let i = 0; i < 96; i++) for (const e of [0, 1]) l.push({ p: [lerp(-EDGE + 0.15, EDGE - 0.15, i / 95), 0.01, e ? -L - 0.45 : 0.45], s: [0.24, 0.03, 0.9 + R() * 0.5], r: [0, (R() - 0.5) * 0.3, 0], c: i % 8 ? '#dcb765' : '#6b1022' }); fringe.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.7), l, false)); }

  /* crops, in pieces of ten days */
  const mats = [swayMat(1), swayMat(1)], chunks = [], cc = new Color(); const thin = low ? 1.45 : lite ? 1.2 : 1;
  for (const b of B.blocks) {
    const K = CROPS[b.c], life = b.b - b.a, x0 = PLOT.x[b.plot] - PLOT.w / 2 + 0.2, wide = PLOT.w - 0.4, gx = K.gap[0] * thin, gz = K.gap[1] * thin, nx = Math.floor(wide / gx), S = 10;
    for (let s = 0; s < life; s += S) {
      const span = Math.min(S, life - s), nz = Math.max(1, Math.round(span * DAY / gz)), body = [], head = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const dd = s + (j + 0.5) / nz * span, t = dd / life, r = R(), H = track(K.h, t) * (0.88 + 0.24 * r), hh = track(K.hh, t), wd = b.c === 'maize' || b.c === 'jute' || b.c === 'til' || b.c === 'mustard' ? Math.pow(H, 0.75) * 0.95 + 0.06 : H, X = x0 + (i + 0.5) * gx + (R() - 0.5) * gx * 0.5 + (wide - nx * gx) / 2, Z = -(dd - s) * DAY + (R() - 0.5) * gz * 0.4, rot = [0, R() * 6.28, 0];
        const k = 0.86 + R() * 0.24; body.push({ p: [X, 0, Z], s: [wd, H, wd], r: rot, c: trackC(K.body, t, cc).clone().multiplyScalar(k) });
        if (hh > 0.02 && plantOf(b.c)[1]) head.push({ p: [X, 0, Z], s: [wd, H, wd].map((q) => q * (0.55 + 0.45 * hh)), r: rot, c: trackC(K.head, t, cc).clone().multiplyScalar(k + 0.05) });
      }
      const G = new Group(), mk = (list, w) => { if (!list.length) return null; const m = inst(plantOf(b.c)[w], mats[w], list, false); m.userData.w = w; G.add(m); return m; };
      chunks.push({ c: b.c, parts: [mk(body, 0), mk(head, 1)].filter(Boolean), far: false }); field.add(G); things.push({ d: b.a + s, o: G, reach: YEAR, chunk: chunks[chunks.length - 1] });
    }
    // straw stubble in the days after the cut
    if (b.c !== 'jute') { const l = []; for (let i = 0; i < (low ? 60 : 150); i++) l.push({ p: [x0 + R() * wide, 0.05, -R() * 11 * DAY - 0.1], s: [0.03, 0.1 + R() * 0.08, 0.03], r: [(R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5], c: tint('#cda656', 0.12, R) }); const st = new Group(); st.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), l, false)); field.add(st); things.push({ d: b.b, o: st, reach: 160 }); }
  }

  /* the path carries the months */
  B.months.forEach((m) => { const t = tex(512, 256, (c, W, H) => { c.fillStyle = '#6b1022'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 128px ${BODY}`; c.fillText(m.en, W / 2, H * 0.34); c.font = `700 84px ${BODY}`; c.fillText(m.bn, W / 2, H * 0.78); }); const p = new Mesh(new PlaneGeometry(2.1, 3.3), std('#ffffff', 0.8, 0, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; put(p, m.d + 5, 0, 0.012, 200); things[things.length - 1].sky = false; things[things.length - 1].low = true; });

  /* boards where a crop is cut, with people and sacks */
  const bk = (o) => bake(o, M.vc);
  B.blocks.forEach((b, i) => {
    const K = B.crops[b.c], sx = Math.sign(PLOT.x[b.plot]), inner = Math.abs(PLOT.x[b.plot]) < 5, tall = b.c === 'maize' || b.c === 'jute';
    if (K && K.t) { // only what the company sells gets a board
      const bd = new Group(), w = 2.3, h = 1.15, y = tall ? 1.7 : 1.55; const c = clothBoard([[K.en, 0.3, 0.34, 800], [K.bn, 0.63, 0.25, 700], [`${b.cutEn}`, 0.85, 0.13, 600]], w, h, '#fbf3d9', '#6b1022'); c.position.y = y; bd.add(c); const ps = new Group(); for (const s of [-1, 1]) ps.add(cyl(0.035, 0.045, y + h / 2 + 0.15, M.bamboo, s * (w / 2 + 0.03), (y + h / 2 + 0.15) / 2, 0, 7)); bd.add(bk(ps)); bd.rotation.y = -sx * 0.32; put(bd, b.b + 2, sx * (inner ? 2.85 : 7.3), 0, 170);
      const q = new Group(), a = folk(i % 4, 'cut', 0.55); a.position.set(-0.2, 0, 0); a.rotation.y = sx * 0.6; q.add(a); const s = sacks(M, 5, R); s.position.set(0.9, 0, 0.6); q.add(s); put(bk(q), b.b + 8, PLOT.x[b.plot] + sx * 0.7, 0, 150);
    }
    if (i % 2 === 0) { const a = folk((i + 1) % 4, 'sow', 0.25); a.rotation.y = 0.4 * -sx; put(bk(a), b.a + 2, PLOT.x[b.plot] - sx * 0.6, 0, 130); }
  });
  // somebody on the path, walking with you
  { const a = folk(1, 'carry'); const sh = new Group(); sh.add(cyl(0.34, 0.22, 0.2, M.bamboo, 0, 1.18, 0.42, 16)); const q = new Group(); q.add(a, sh); q.rotation.y = Math.PI; for (const d of [178, 330, 60]) put(bk(q.clone()), d, 0.5, 0, 150); }

  /* homesteads and betel-nut palms along the edge */
  const pal = Array.from({ length: 4 }, (_, i) => bake(areca(R, 3.5 + i * 0.45), M.vc)); for (let i = 0; i < 34; i++) { const p = pal[i % 4].clone(); p.rotation.y = R() * 6; put(p, (i * 10.7 + R() * 4) % YEAR, 12 + R() * 2, 0, 330); edge(); }
  // banana clumps on the left, low enough to leave the sky to the words
  const ban = Array.from({ length: 3 }, (_, i) => { const q = new Group(); for (let k = 0; k < 3; k++) { const h = 0.9 + R() * 0.5, x = (k - 1) * 0.7 + R() * 0.2, z = R() * 0.7; q.add(cyl(0.09, 0.13, h, std('#8aa04e', 0.7), x, h / 2, z, 8)); const b = new Plant(60 + i * 3 + k); for (let j = 0; j < 7; j++) b.leaf(0, 0, 0, j * 0.9 + R() * 0.4, 1.05 + R() * 0.35, 0.36, 0.95 - (j % 3) * 0.25, 1.15, 0.6, 1.05, 5); const l = new Mesh(b.done(), std('#5f9a35', 0.6, 0, { vertexColors: true, side: DoubleSide })); l.position.set(x, h, z); q.add(l); } return bake(q, M.vc); });
  for (let i = 0; i < 26; i++) { const p = ban[i % 3].clone(); p.rotation.y = R() * 6; put(p, (i * 14 + 4 + R() * 5) % YEAR, -12 - R() * 1.8, 0, 330); edge(); }
  const hs = ['#2f5f7a', '#7a1626', '#1f5b3a'].map((c) => bake(house(M, c), M.vc)); for (let i = 0; i < 9; i++) { const h = hs[i % 3].clone(); const s = i % 2 ? 1 : -1; h.rotation.y = -s * (1.571 - 0.35); h.scale.setScalar(0.82); put(h, 18 + i * 40, s * 12.75, 0, 330); edge(); }

  /* rain and cloud hang over their own weeks. Streaks follow the rain of each month. */
  const uRain = { value: 0 }, rainM = new LineBasicMaterial({ color: '#5f2a2c', transparent: true, opacity: 0.4, depthWrite: false }); rainM.onBeforeCompile = (s) => { s.uniforms.uRain = uRain; s.vertexShader = `uniform float uRain; attribute float aPh; attribute float aTop;\n${s.vertexShader}`.replace('#include <begin_vertex>', 'float ry = mod(aPh - uRain, 1.0) * 13.0; vec3 transformed = vec3(position.x + ry * 0.12, ry + aTop * 0.62, position.z);'); };
  const cloudM = std('#fff4d6', 1, 0, { vertexColors: true, emissive: '#fff0c8', emissiveIntensity: 0.42 }), blob = blobGeo(3, 0.35, 5, 0.72);
  const rains = []; B.months.forEach((m, i) => {
    const next = B.months[(i + 1) % 12].d || YEAR, days = (next - m.d + YEAR) % YEAR, mm = m.mm; if (mm < 60) return; const G = new Group(), N = Math.round(mm * (lite ? 0.9 : 2.0)), p = new Float32Array(N * 6), ph = new Float32Array(N * 2), tp = new Float32Array(N * 2);
    for (let k = 0; k < N; k++) { const x = (R() - 0.5) * 30, z = -R() * days * DAY, a = R(); p.set([x, 0, z, x, 0, z], k * 6); ph[k * 2] = ph[k * 2 + 1] = a; tp[k * 2 + 1] = 1; }
    const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(p, 3)); lg.setAttribute('aPh', new BufferAttribute(ph, 1)); lg.setAttribute('aTop', new BufferAttribute(tp, 1)); const ls = new LineSegments(lg, rainM); ls.frustumCulled = false; G.add(ls);
    const cl = [], n = Math.round(mm / 26); for (let k = 0; k < n; k++) { const s = 1.6 + R() * 1.9; cl.push({ p: [(R() - 0.5) * 30, 13.6 + R() * 2.4, -R() * days * DAY], s: [s * 1.7, s * 0.72, s * 1.4], r: [0, R() * 6, 0], c: tint(mm > 400 ? '#e6d9bd' : '#fff6df', 0.05, R) }); } G.add(inst(blob, cloudM, cl, false)); field.add(G); things.push({ d: m.d, o: G, reach: YEAR, sky: true }); rains.push(G);
  });

  /* today, as a dyed strip across the mat (seen from above) */
  const mark = box(EDGE * 2 + 2.4, 0.12, 0.42, M.maroon, 0, 0.35, 0); mark.visible = false; g.add(mark);

  /* placing: everything sits at its own day, in the year that starts just behind you */
  let land = true, pos = +el.dataset.day || 0, up = 0, lastP = null, lastU = null; const cam = { p: V(), q: null };
  const labels = el.querySelector('.tags'), hero = el.parentElement;
  function place(force) {
    if (!force && lastP === pos && lastU === up) return false; const from = pos - BACK; lastP = pos; lastU = up;
    field.position.z = pos * DAY; uZ.value = from * DAY + L / 2; ground.position.z = BACK * DAY - L / 2; fringe.position.z = BACK * DAY;
    for (const t of things) {
      const d = t.d + Math.ceil((from - t.d - (t.sky ? 31 : t.chunk ? 9 : 0)) / YEAR) * YEAR, a = d - pos; t.o.position.z = -d * DAY; const show = (a < t.reach || up > 0.02) && !((t.sky || t.low || (t.edge && !land)) && up > 0.6) && !(up < 0.02 && a * DAY > SEE - 8); t.o.visible = show;
      if (t.chunk && show) { const far = a > (low ? 22 : lite ? 30 : 40) || up > 0.3; if (far !== t.chunk.far) { t.chunk.far = far; t.chunk.parts.forEach((m) => { m.geometry = plantOf(t.chunk.c, far)[m.userData.w]; }); } t.chunk.parts.forEach((m) => { m.castShadow = a < 45 && up < 0.3; }); }
    }
    mark.visible = up > 0.4; mark.position.z = 0; return true;
  }
  place(true);

  const P0 = V(), P1 = V(), T0 = V(), T1 = V(), U1 = V(), qa = new Quaternion(), qb = new Quaternion(), mm = new Matrix4(), vv = V();
  let goal = 0, want = pos, wideX = 2.5;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.42, still: true, fov: 44, near: 0.3, far: 420, cast: 26, sun: [9, 13, 7], envI: 0.75, fog: [FOG, lite ? 28 : 40, SEE], refit: false,
    fit(camera, aspect, v) {
      land = aspect > 1.4; model.view = v; camera.fov = aspect < 0.8 ? 52 : 40; camera.aspect = aspect;
      // walking: the horizon sits a set share down the slot, so the words keep the sky
      P0.set(0, aspect < 0.8 ? 3.5 : 2.9, 3.2); const hz = +(el.dataset.horizon || 0.44), tan = Math.tan(MathUtils.degToRad(camera.fov / 2)); T0.set(0, P0.y - 10 * (1 - 2 * hz) * tan, P0.z - 10);
      const mid = BACK * DAY - L / 2; T1.set(0, 0, mid);
      if (land) { const dist = Math.max(L * 0.56 / (tan * aspect), 34 / tan * 0.72); P1.set(dist * 0.16, dist * 0.98, mid); T1.x = 1; U1.set(-1, 0, 0); } else { const dist = Math.max(L / (1.4 * tan), 2 * 42 / (1.7 * tan * aspect)), sh = 0.2 * tan * dist; P1.set(0, dist, mid - sh + 1); T1.set(0, 0, mid - sh); wideX = clamp(0.6 * 2 * tan * aspect * dist / (EDGE * 2), 1.5, 4); U1.set(0, 0, -1); }
      model.pose(camera);
    },
    pose(camera) {
      const k = up * up * (3 - 2 * up); mm.lookAt(P0, T0, UP); qa.setFromRotationMatrix(mm); mm.lookAt(P1, T1, U1); qb.setFromRotationMatrix(mm); camera.position.lerpVectors(P0, P1, k); camera.position.y += Math.sin(k * Math.PI) * 6; camera.quaternion.slerpQuaternions(qa, qb, k); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
    update(t, dt, v, still) {
      uTime.value = t; uRain.value = t * 1.25; rainM.opacity = still ? (hero.classList.contains('gone') ? 0.42 : 0.12) : ease(rainM.opacity, hero.classList.contains('gone') ? 0.42 : 0.12, dt, 2); want = +el.dataset.day; goal = +el.dataset.up || 0; const nu = still ? goal : ease(up, goal, dt, 2.6), moving = Math.abs(nu - goal) > 0.002; up = moving ? nu : goal; pos = want;
      if (place()) { model.dirty = up < 0.3; }
      if (model.clamp) v.rot *= 1 - up; v.scene.fog.near = lerp(lite ? 28 : 40, 260, up); v.scene.fog.far = lerp(SEE, 520, up); g.scale.x = land ? 1 : 1 + (wideX - 1) * up; model.pose(v.camera);
      if (labels) tags(v); return moving;
    },
  };
  // words for the view from above
  function tags(v) {
    const on = up > 0.75; labels.classList.toggle('on', on); if (!on) return; const from = pos - BACK, w = v.rect.width, h = v.rect.height;
    for (const n of labels.children) { const d0 = +n.dataset.d, a = +n.dataset.b - d0 || 0; let d = d0 + Math.ceil((from - d0) / YEAR) * YEAR; if (a && d - YEAR + a > from + 34) d -= YEAR; let e = d + a; d = Math.max(d, from); e = Math.min(e, from + YEAR); vv.set(land ? (n.className === 't' ? 17.4 : +n.dataset.x)   : wideX * (n.className === 't' ? 17.6 : n.className === 'm' ? -17 : +n.dataset.x), 0.4, -((d + e) / 2 - pos) * DAY).project(v.camera); const px = (vv.x * 0.5 + 0.5) * w, py = (-vv.y * 0.5 + 0.5) * h; n.style.transform = `translate(-50%,-50%) translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; n.hidden = a && (e - d) < (land ? 26 : 34); }
  }
  return model;
}
/* ---------- seven golas in a yard: how full each one is on a day ---------- */

const GRAIN = { mustard: ['#4a1f14', '#7a3216', '#2f1510'], til: ['#efe2c2', '#d9c08c', '#fff6df'], maize: ['#f2a818', '#f7c545', '#d9820f'], wheat: ['#d9a35a', '#e8bd78', '#b97f3a'], gram: ['#2a2626', '#453d38', '#161313'], lentil: ['#b3603a', '#d8835a', '#8f4527'], moong: ['#6d8f35', '#93b352', '#4c6b22'] };
const seen = {};
function grainTex(k) {
  return (seen[k] ||= (() => { const t = tex(256, 256, (g) => { const R = rng(k.length * 7 + 3), c = GRAIN[k]; g.fillStyle = c[2]; g.fillRect(0, 0, 256, 256); const s = { maize: 8, gram: 5, moong: 4.6, lentil: 5, wheat: 5, til: 3.4, mustard: 3 }[k]; for (let i = 0; i < 5200 / (s / 4); i++) { const x = R() * 256, y = R() * 256; g.fillStyle = c[Math.floor(R() * 2.4) % 3]; g.beginPath(); g.ellipse(x, y, s, s * (k === 'wheat' || k === 'til' ? 0.5 : 0.8), R() * 3, 0, 7); g.fill(); } }); t.wrapS = t.wrapT = RepeatWrapping; return t; })());
}
// woven bamboo, over and under
function matTex(a, b, line) {
  const t = tex(256, 256, (g) => { const n = 8, s = 32; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const over = (i + j) % 4 < 2, k = 0.88 + hash2(over ? i : j + 20, 3) * 0.2; const c = col(over ? a : b).multiplyScalar(k); g.fillStyle = `#${c.getHexString()}`; g.fillRect(i * s, j * s, s, s); const gr = over ? g.createLinearGradient(i * s, 0, i * s + s, 0) : g.createLinearGradient(0, j * s, 0, j * s + s); gr.addColorStop(0, line); gr.addColorStop(0.18, 'rgba(255,240,200,.12)'); gr.addColorStop(0.8, 'rgba(255,240,200,0)'); gr.addColorStop(1, line); g.fillStyle = gr; g.fillRect(i * s, j * s, s, s); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
// lines of rice paste on the ground round each gola
function alpona(r) {
  const t = tex(512, 512, (g) => { g.translate(256, 256); g.strokeStyle = g.fillStyle = 'rgba(255,248,226,.92)'; g.lineWidth = 5; for (const q of [178, 236]) { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); } for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * 0.2618); g.beginPath(); g.moveTo(0, 184); g.quadraticCurveTo(22, 206, 0, 230); g.quadraticCurveTo(-22, 206, 0, 184); g.stroke(); g.beginPath(); g.arc(0, 206, 5, 0, 7); g.fill(); g.rotate(0.1309); g.beginPath(); g.arc(0, 246, 5, 0, 7); g.fill(); g.restore(); } });
  const m = new Mesh(new PlaneGeometry(r * 2, r * 2), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; return m;
}

function storeView(M, el) {
  const g = new Group(), R = rng(5), keys = Object.keys(B.crops), OPEN = 1.5, bins = {}, weave = matTex('#dcb866', '#c39a45', 'rgba(70,32,8,.55)'); weave.repeat.set(9, 3.5);
  const wall = std('#ffffff', 0.75, 0, { map: weave, side: DoubleSide }), roofT = canvasNoise(128, 120, 255, 22, 6); roofT.repeat.set(10, 1); const thatch = std('#c98f3a', 1, 0, { map: roofT, side: DoubleSide });
  const yard = new Mesh(CircleGeo(1), std('#8f4a34', 1, 0, { map: canvasNoise(128, 200, 255, 9, 2) })); yard.rotation.x = -Math.PI / 2; yard.receiveShadow = true; g.add(yard);
  keys.forEach((k) => {
    const C = B.crops[k], q = Math.pow(C.t / 60, 0.27), r = 1.12 * q, h = 2.05 * q, base = 0.42, o = new Group(), a0 = OPEN / 2, len = Math.PI * 2 - OPEN; g.add(o);
    const prof = [[r * 0.93, 0], [r * 1.02, h * 0.3], [r * 1.05, h * 0.62], [r, h]].map(([x, y]) => new Vector2(x, y)); const body = new Mesh(new LatheGeometry(prof, 48, a0, len), wall); body.position.y = base; o.add(body);
    const st = new Group(); for (let i = 0; i < 7; i++) { const a = i * 0.898; st.add(cyl(0.05, 0.06, base, M.wood, Math.cos(a) * r * 0.82, base / 2, Math.sin(a) * r * 0.82, 7)); } st.add(cyl(r * 1.12, r * 1.12, 0.08, M.bamboo, 0, base - 0.03, 0, 36)); o.add(bake(st, M.vc));
    for (const y of [0.05, 0.36, 0.7, 0.97]) { const x = track([[0, r * 0.95], [0.3, r * 1.03], [0.62, r * 1.06], [1, r * 1.01]], y), t = new Mesh(new TorusGeometry(x, 0.035, 6, 48, len), y === 0.36 || y === 0.7 ? M.maroon : M.bamboo); t.rotation.set(Math.PI / 2, 0, 0); t.rotation.z = Math.PI / 2 + a0; t.position.y = base + h * y; t.scale.z = 1; o.add(t); }
    for (const s of [-1, 1]) o.add(beam(V(Math.sin(a0) * r * 0.95 * s, base, Math.cos(a0) * r * 0.95), V(Math.sin(a0) * r * 1.02 * s, base + h, Math.cos(a0) * r * 1.02), 0.04, M.bamboo, 7));
    const roof = new Group(), rp = []; for (let i = 0; i <= 14; i++) { const t = i / 14, w = r * 1.42 * (1 - t) + 0.05; rp.push([w * (1 + (i % 2) * 0.035), Math.pow(t, 0.92) * r * 1.12 + (i % 2) * 0.012]); } const cone = new Mesh(new LatheGeometry(rp.map(([x, y]) => new Vector2(x, y)), 40), thatch); roof.add(cone, cyl(0.03, 0.11, 0.24, M.maroon, 0, r * 1.2, 0, 10)); roof.position.y = base + h * 0.98; o.add(roof);
    // the grain, with a heap on top
    const gt = grainTex(k).clone(); gt.needsUpdate = true; gt.repeat.set(7 * r, 3 * h / 2); const gm = std('#ffffff', 0.7, 0, { map: gt }), pile = new Mesh(new CylinderGeometry(r * 0.93, r * 0.9, 1, 40, 1, true), gm); o.add(pile);
    const ct = grainTex(k).clone(); ct.needsUpdate = true; ct.repeat.set(3 * r, 3 * r); const hp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; hp.push(new Vector2(r * 0.93 * (1 - t), 0.2 * r * smooth(0, 1, t))); } const cg = new LatheGeometry(hp, 40), cp = cg.attributes.position, cu = cg.attributes.uv; for (let i = 0; i < cp.count; i++) cu.setXY(i, cp.getX(i) / r / 2, cp.getZ(i) / r / 2); const cap = new Mesh(cg, std('#ffffff', 0.7, 0, { map: ct })); o.add(cap);
    // grain falling in while the crop comes home
    const fall = inst(new SphereGeometry(0.026, 6, 4), std(GRAIN[k][1], 0.6), Array.from({ length: 60 }, () => ({ p: [0, 0, 0] })), false), fr = Array.from({ length: 60 }, () => [R(), (R() - 0.5) * 0.16, (R() - 0.5) * 0.16]); o.add(fall);
    const tag = clothBoard([[C.bn, 0.33, 0.42, 700], [C.en, 0.73, 0.3, 700]], 1.15 * Math.max(q, 0.72), 0.52 * Math.max(q, 0.72), '#fbf3d9', '#6b1022'); tag.position.set(0, 0.32 * Math.max(q, 0.8), r * 1.16 + 0.12); tag.rotation.x = -0.18; o.add(tag); const al = alpona(r * 1.75); g.add(al);
    // on phones a yellow ring marks the chosen gola, since an empty one looks the same as its neighbours
    const ring = new Mesh(new CircleGeometry(r * 1.62, 56), new MeshBasicMaterial({ color: '#f2c11f', toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; g.add(ring);
    shade(o); tag.castShadow = false; bins[k] = { o, r, h, base, roof, pile, cap, fall, fr, gm, al, tag, ring, lv: -1, pick: 0, q };
  });
  const a = bake(folk(0, 'carry'), M.vc), b = bake(folk(2, 'stand'), M.vc), sk = bake(sacks(M, 6, R), M.vc); g.add(a, b, sk);
  const PLACE = { wide: [[-6.5, -0.8], [-4.5, 0.7], [-2.25, -0.9], [0, 0.45], [2.35, -0.9], [4.5, 0.7], [6.45, -0.8]], phone: [[-2.5, -2.3], [0, -2.6], [2.5, -2.3], [-3.05, 2.0], [-1.02, 2.35], [1.02, 2.35], [3.05, 2.0]] };
  const ORDER = { wide: ['til', 'wheat', 'gram', 'maize', 'moong', 'mustard', 'lentil'], phone: ['wheat', 'maize', 'mustard', 'gram', 'lentil', 'moong', 'til'] };
  let phone = null, day = +el.dataset.day, last = null;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.4, still: true, fov: 30, far: 90, cast: 11, sun: [-5, 9, 7], envI: 0.8,
    fit(camera, aspect) {
      const n = el.clientWidth <= 640; if (n !== phone) { phone = n; const P = PLACE[n ? 'phone' : 'wide']; ORDER[n ? 'phone' : 'wide'].forEach((k, i) => { const v = bins[k]; v.x = P[i][0]; v.z = P[i][1]; v.al.position.x = v.x; v.al.position.z = v.z; v.tag.scale.setScalar(n ? 1.55 : 1); v.tag.position.z = v.r * 1.16 + (n ? 0.2 : 0.12); }); yard.scale.set(n ? 5.3 : 8.6, n ? 4.5 : 3.9, 1); a.visible = b.visible = sk.visible = !n; a.position.set(-2.6, 0, 2.15); a.rotation.y = 0.7; b.position.set(3.0, 0, 2.0); b.rotation.y = -0.6; sk.position.set(1.35, 0, 2.3); model.dirty = true; }
      camera.aspect = aspect; const tan = Math.tan(MathUtils.degToRad(camera.fov / 2)), d = Math.max((n ? 4.45 : 8.2) / (tan * aspect), (n ? 3.55 : 2.75) / tan) + 1; camera.position.set(0, d * (n ? 0.68 : 0.33), d * (n ? 0.74 : 0.95)); camera.lookAt(0, n ? 0.75 : 1.3, n ? 0.1 : 0); camera.updateProjectionMatrix();
    },
    update(t, dt, v, still) {
      const want = +el.dataset.day, sel = el.dataset.sel; day = still ? want : ease(day, want, dt, 7); if (Math.abs(day - want) < 0.05) day = want; let busy = day !== want;
      for (const k of keys) {
        const q = bins[k], lv = clamp(B.stock(k, day) / B.crops[k].t, 0, 1), p = still ? +(sel === k) : ease(q.pick, +(sel === k), dt, 6); if (Math.abs(p - (sel === k)) > 0.004) busy = true; q.pick = p; q.o.position.set(q.x, 0, q.z + p * 0.35); q.o.scale.setScalar(1 + p * (phone ? 0.16 : 0.07)); q.roof.position.y = q.base + q.h * 0.98 + p * 0.42; q.ring.visible = phone && p > 0.02; q.ring.position.set(q.x, 0.02, q.z + p * 0.35); q.ring.scale.setScalar(tiny(p)); q.roof.rotation.z = p * 0.12;
        if (lv !== q.lv || busy) { const H = Math.max(0.001, lv * q.h * 0.86); q.pile.visible = q.cap.visible = lv > 0.004; q.pile.scale.y = H; q.pile.position.y = q.base + H / 2 + 0.02; q.cap.position.y = q.base + H + 0.02; q.gm.map.repeat.y = 3 * H / 2; q.lv = lv; model.dirty = true; }
        const inn = B.filling(k, day) && !still; q.fall.visible = inn; if (inn) { const top = q.base + q.h * 1.02, bot = q.base + lv * q.h * 0.86 + 0.15; q.fr.forEach(([f, x, z], i) => { const s = (f + t * 1.4) % 1, y = lerp(top, bot, s * s); tmp.position.set(x * (1 + s), y, z * (1 + s)); tmp.updateMatrix(); q.fall.setMatrixAt(i, tmp.matrix); }); q.fall.instanceMatrix.needsUpdate = true; }
      }
      return busy;
    },
  };
  return model;
}
/* ---------- a cane mat that weaves itself, week by week ---------- */

function matView(M, el) {
  const NF = 156, NW = 54, FX = 0.052, WZ = 0.056, X0 = -NF * FX / 2, Z0 = -NW * WZ / 2, A = 0.012, g = new Group(), R = rng(3);
  // which strip shows on top: the picture is drawn small and read as over or under
  const cv = document.createElement('canvas'); cv.width = NF; cv.height = NW; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, NF, NW); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 31px ${BODY}`; c.fillText('বোনাখেত', NF / 2, NW / 2 + 2);
  const pic = c.getImageData(0, 0, NF, NW).data, dye = (i, j) => { const e = Math.min(j, NW - 1 - j), x = Math.min(i, NF - 1 - i); if (e === 1 || e === 9 || x === 1) return true; if (e > 1 && e < 9) { const d = Math.abs(((i + 6) % 12) - 6) + Math.abs(e - 5); return d === 4 || d <= 1; } if (x > 3 && x < 16 && e > 10) { const d = Math.abs(((j + 1) % 14) - 7) + Math.abs(x - 10); return d === 5 || d === 2; } return pic[(j * NF + i) * 4] > 110; };
  const over = new Uint8Array(NF * NW); for (let i = 0; i < NF; i++) for (let j = 0; j < NW; j++) { const tie = (i * 3 + j) % 8 === 0; over[i * NW + j] = dye(i, j) ? +!tie : +tie; }
  const at = (i, j) => (over[clamp(i, 0, NF - 1) * NW + clamp(j, 0, NW - 1)] ? 1 : -1);
  // strips are three points wide, so they catch light like split cane
  function strips(n, len, seg) { const p = new Float32Array(n * (seg + 1) * 9), nn = new Float32Array(p.length), cl = new Float32Array(p.length), ix = []; for (let s = 0; s < n; s++) for (let k = 0; k < seg; k++) { const a = (s * (seg + 1) + k) * 3; for (const q of [0, 1]) ix.push(a + q, a + q + 1, a + q + 3, a + q + 1, a + q + 4, a + q + 3); } const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(p, 3)); o.setAttribute('normal', new BufferAttribute(nn, 3)); o.setAttribute('color', new BufferAttribute(cl, 3)); o.setIndex(ix); return { o, p, nn, cl }; }
  const cane = std('#ffffff', 0.42, 0, { vertexColors: true, side: DoubleSide });
  const SF = NW * 2, SW = NF * 2, F = strips(NF, NW, SF), W = strips(NW, NF, SW), cc = new Color();
  for (let i = 0; i < NF; i++) { cc.set('#8c0e24').multiplyScalar(0.85 + R() * 0.3); for (let k = 0; k <= SF; k++) { const j = k / 2 - 0.5, y = (k % 2 ? at(i, Math.floor(j) + 0) : (at(i, Math.floor(j)) + at(i, Math.floor(j) + 1)) / 2) * A, sl = k % 2 ? 0 : (at(i, Math.floor(j) + 1) - at(i, Math.floor(j))) * A / WZ; for (const e of [-1, 0, 1]) { const q = ((i * (SF + 1) + k) * 3 + e + 1) * 3; F.p[q] = X0 + (i + 0.5 + e * 0.46) * FX; F.p[q + 1] = y - Math.abs(e) * 0.004; F.p[q + 2] = Z0 + k / 2 * WZ; const m = Math.hypot(e * 0.55, 1, sl); F.nn[q] = e * 0.55 / m; F.nn[q + 1] = 1 / m; F.nn[q + 2] = -sl / m; F.cl[q] = cc.r; F.cl[q + 1] = cc.g; F.cl[q + 2] = cc.b; } } }
  const weft = new Mesh(F.o, cane), warp = new Mesh(W.o, cane); weft.frustumCulled = warp.frustumCulled = false; weft.castShadow = warp.castShadow = weft.receiveShadow = warp.receiveShadow = true; g.add(weft, warp);
  const LAND = [9, 21, 33, 45], shade0 = Array.from({ length: NW }, () => 0.9 + R() * 0.18), loose = Array.from({ length: NW }, () => [R() * 0.5 + 0.5, (R() - 0.5) * 0.5]);
  const COL = { join: '#f7f1de', seed: '#2f7ba0', weigh: '#6b1022', pay: '#f2b80f' }, lift = [0, 0, 0, 0], pins = new Group(); g.add(pins);
  const pinG = new SphereGeometry(0.075, 20, 14), pinM = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, std(v, 0.35)]));
  const arc = (x, m) => { const u = clamp((x - X0) / (NF * FX), 0, 1); return lift[m] * 0.62 * Math.pow(Math.sin(Math.PI * u), 0.8); };
  function redraw(wk) {
    const f = wk / 52 * NF; W.o.attributes.position.needsUpdate = W.o.attributes.normal.needsUpdate = W.o.attributes.color.needsUpdate = true;
    const natural = col('#e9cd8b'), pickC = col('#ffe08a'), leaf = col('#6fa436');
    for (let j = 0; j < NW; j++) {
      const m = LAND.indexOf(j), l = m >= 0 ? lift[m] : 0; cc.copy(natural).multiplyScalar(shade0[j]); if (m >= 0) cc.lerp(leaf, 0.35 + 0.65 * l);
      for (let k = 0; k <= SW; k++) {
        const i = k / 2 - 0.5, i0 = Math.floor(i), wov = smooth(f + 5, f - 1, i), b = k % 2 ? -at(i0, j) : -(at(i0, j) + at(i0 + 1, j)) / 2, sl = k % 2 ? 0 : -(at(i0 + 1, j) - at(i0, j)) * A / FX, x = X0 + k / 2 * FX, away = Math.max(0, i - f) * FX, z = Z0 + (j + 0.5) * WZ + loose[j][1] * 0.09 * away, y = b * A * wov * (1 - l) + (1 - wov) * (0.02 + loose[j][0] * 0.07 * away) + (m >= 0 ? arc(x, m) : 0);
        for (const e of [-1, 0, 1]) { const q = ((j * (SW + 1) + k) * 3 + e + 1) * 3; W.p[q] = x; W.p[q + 1] = y - Math.abs(e) * 0.004; W.p[q + 2] = z + e * 0.46 * WZ * (1 + l * 0.55); const s2 = sl * wov * (1 - l), mm = Math.hypot(s2, 1, e * 0.55); W.nn[q] = -s2 / mm; W.nn[q + 1] = 1 / mm; W.nn[q + 2] = e * 0.55 / mm; W.cl[q] = cc.r; W.cl[q + 1] = cc.g; W.cl[q + 2] = cc.b; }
      }
    }
    F.o.setDrawRange(0, Math.floor(clamp(f, 0, NF) * SF) * 12); weft.visible = f > 0.02;
    pins.children.forEach((p) => { const { w, m, dy } = p.userData, x = X0 + w / 52 * NF * FX; p.visible = w <= wk + 0.01 && lift[m] > 0.02; const s = lift[m] * backOut(clamp((wk - w) / 0.8, 0.02, 1)); p.scale.setScalar(tiny(s)); p.position.set(x, arc(x, m) + 0.09 + dy, Z0 + (LAND[m] + 0.5) * WZ); });
  }
  B.members.forEach((p, m) => { const seenW = {}; p.ev.forEach((e) => { const n = (seenW[e.w] = (seenW[e.w] || 0) + 1); const s = new Mesh(pinG, pinM[e.k]); s.castShadow = true; s.userData = { w: e.w, m, dy: (n - 1) * 0.15 }; pins.add(s); }); });
  const low2 = new Mesh(new PlaneGeometry(9.6, 4.6), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: tex(256, 128, (q) => { q.filter = 'blur(12px)'; q.fillStyle = 'rgba(16,34,20,.55)'; q.fillRect(28, 26, 200, 76); }) })); low2.rotation.x = -Math.PI / 2; low2.position.y = -0.05; low2.renderOrder = -1; g.add(low2);
  let wk = +el.dataset.week, lastW = -1, lastL = '';
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.5, still: true, fov: 26, far: 60, cast: 5.5, sun: [-4, 7, 3.5], envI: 0.85,
    fit(camera, aspect) { const tan = Math.tan(MathUtils.degToRad(camera.fov / 2)), n = aspect < 1.1, d = Math.max(4.25 / (tan * aspect), 1.6 / tan) + 0.9; camera.aspect = aspect; camera.position.set(0, d * (n ? 0.8 : 0.66), d * (n ? 0.62 : 0.76)); camera.lookAt(0, 0.12, 0); camera.updateProjectionMatrix(); },
    update(t, dt, v, still) {
      const want = +el.dataset.week, me = +el.dataset.m; wk = still ? want : ease(wk, want, dt, 9); if (Math.abs(wk - want) < 0.02) wk = want; let busy = wk !== want; for (let i = 0; i < 4; i++) { const k = +(i === me); lift[i] = still ? k : ease(lift[i], k, dt, 5); if (Math.abs(lift[i] - k) < 0.004) lift[i] = k; else busy = true; }
      const L = lift.join(); if (wk !== lastW || L !== lastL) { redraw(wk); lastW = wk; lastL = L; model.dirty = true; } return busy;
    },
  };
  return model;
}
