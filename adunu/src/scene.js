/*
 * Adunu (sample brand) 4D scenes: 3D plus time (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the text
 * and the calendar. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own scene into the slot's rectangle
 * with a scissor viewport. Everything is built in code. No image or model files.
 *
 * Every scene is a pure function of time, so it can run forwards or backwards.
 * ui.js owns the clocks and sends 'viewchange' after it changes one:
 *   data-day   farm, soil : days since 1 June, 0 to 364 (the calendar dock)
 *   data-hour  soil       : hour of the day, 5 to 20
 *   data-d, data-visit  spot : day 0 to 14, and the day someone looks (or 99)
 *   data-h     trip       : hours since midnight on picking day, 5.5 to 59
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows and ~30 fps.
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

const FACE = '"Rowdies", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('400 64px "Paytone One"', 'A₹'), document.fonts.load('600 40px "Commissioner"', 'A')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Open sky for the reflections.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xcfd2c4, side: BackSide }));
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
  const hemi = new HemisphereLight(0xf2f6ff, 0x8a6a4a, 0.75);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, 1.55);
  key.position.set(...(model.sun || [2.5, 4, 3]));
  scene.add(key, key.target);
  if (model.cast && !low) {
    // the shadow is redrawn only when time moves (model.dirty)
    const c = model.cast;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -c, right: c, top: c * 0.8, bottom: -c * 0.8, near: 0.1, far: 140 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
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

const BODY = '"Commissioner", system-ui, sans-serif';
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
    vc: std('#ffffff', 0.8, 0, { vertexColors: true }),
    white: std('#f4f2ea', 0.6), steel: std('#cfd4d4', 0.3, 0.85), dark: std('#23201c', 0.65), black: std('#17181a', 0.45),
    red: std('#d8310f', 0.42), wood: std('#8f6a45', 0.85), bamboo: std('#c9a463', 0.75), wall: std('#f0dcb4', 0.9), blue: std('#2f6fa8', 0.6),
    roof: std('#b0522d', 0.85), net: std('#0c6b4f', 0.7), concrete: std('#b9b3a6', 0.9), tyre: std('#1d1c1b', 0.85), yellow: std('#f3b61f', 0.45),
    glass: std('#27383f', 0.1, 0.2), panel: std('#1c2f57', 0.18, 0.5), tarp: std('#2b7fb8', 0.65),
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

/* ---------- the calendar ---------- */

// Days are counted from 1 June (0) to 31 May (364).
const MON = [214, 245, 273, 304, 334, 0, 30, 61, 92, 122, 153, 183]; // Jan .. Dec
const D = (m, d) => MON[m - 1] + d - 1;
const ADUNU = window.ADUNU || (window.ADUNU = {});
// value of a list of [day, value] points (numbers or colours) at day d
function track(pts, d) {
  if (d <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return lerp(x, y, (d - a) / (b - a || 1)); }
  return pts[pts.length - 1][1];
}
const mixC = new Color();
function trackC(pts, d, out = mixC) {
  if (d <= pts[0][0]) return out.copy(pts[0][1]);
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return out.copy(x).lerp(y, (d - a) / (b - a || 1)); }
  return out.copy(pts[pts.length - 1][1]);
}
const cpts = (l) => l.map(([d, c]) => [d, col(c)]);

/* ---------- things that grow ---------- */

const uTime = { value: 0 };
/* A material for instanced plants and fruit. Each instance carries
   aOff (where a fruit hangs on its plant), aR.x (a random number) and
   aR.y (its turn, 0 to 1, when the rows are planted or cleared).
   Uniforms: uG plant size, uF fruit size, uP planted, uC cleared,
   uRipe ripeness, uKeep share of fruit still hanging, uW wind. */
function growMat(base, o = {}) {
  const U = { uG: { value: 1 }, uF: { value: 0 }, uP: { value: 1 }, uC: { value: 0 }, uRipe: { value: 0 }, uKeep: { value: 1 }, uTime, uW: { value: o.wind ?? 1 }, uDroop: { value: 0 }, uA: { value: col(o.a || '#ffffff') }, uB: { value: col(o.b || o.a || '#ffffff') }, uM: { value: col(o.m || o.a || '#ffffff') } };
  const vs = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec3 aOff; attribute vec2 aR; uniform float uG, uF, uP, uC, uTime, uW, uKeep, uDroop; varying float vR;\n${s.vertexShader}`.replace('#include <begin_vertex>', `
      float on = smoothstep(aR.y, aR.y + 0.03, uP * 1.03) * (1.0 - smoothstep(aR.y, aR.y + 0.03, uC * 1.03));
      vR = aR.x;
      ${o.fruit ? 'vec3 transformed = position * (uF * on * step(aR.x, uKeep) * (0.8 + 0.4 * fract(aR.x * 7.3))) + aOff * uG * on;' : 'vec3 transformed = position * uG * on * (0.88 + 0.24 * aR.x);'}
      float hh = transformed.y, ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5;
      transformed.xz += vec2(sin(uTime * 1.6 + ph), cos(uTime * 1.3 + ph * 1.3)) * 0.022 * hh * hh * uW;`);
  };
  base.onBeforeCompile = (s) => {
    vs(s);
    s.fragmentShader = `uniform vec3 uA, uB, uM; uniform float uRipe; varying float vR;\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      { float k = clamp(uRipe * 1.7 - vR * 0.7, 0.0, 1.0); diffuseColor.rgb *= k < 0.5 ? mix(uA, uM, k * 2.0) : mix(uM, uB, k * 2.0 - 1.0); }`);
  };
  const key = `grow${o.fruit ? 'f' : 'p'}`;
  base.customProgramCacheKey = () => key;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.onBeforeCompile = vs; depth.customProgramCacheKey = () => key + 'd';
  return { mat: base, U, depth };
}
// list: { p:[x,y,z], ry, s, off:[x,y,z], r, ord, rot:[x,y,z] }
function growInst(geo, G, list) {
  const m = inst(geo, G.mat, list.map((o) => ({ p: o.p, s: o.s ?? 1, r: [0, o.ry || 0, 0] })));
  const off = new Float32Array(list.length * 3), r = new Float32Array(list.length * 2);
  list.forEach((o, i) => { off.set(o.off || [0, 0, 0], i * 3); r[i * 2] = o.r ?? 0.5; r[i * 2 + 1] = (o.ord ?? 0) * 0.999; });
  const g = m.geometry = geo.clone();
  g.setAttribute('aOff', new InstancedBufferAttribute(off, 3)); g.setAttribute('aR', new InstancedBufferAttribute(r, 2));
  m.customDepthMaterial = G.depth;
  return m;
}

/* A bushy plant: folded leaves around a few stems. Normals point outwards from
   the middle of the plant, so the whole bush is lit like one soft shape. */
function plantGeo(o) {
  const R = rng(o.seed || 1), pos = [], nor = [], colr = [], ix = [], dark = col(o.dark), light = col(o.light), c = new Color(), n = new Vector3(), q = new Vector3();
  const push = (x, y, z, cc, k = 1) => {
    pos.push(x, y, z); n.set(x, (y - o.h * 0.45) * 0.8, z).normalize().multiplyScalar(0.8); n.y += 0.55; n.normalize(); nor.push(n.x, n.y, n.z); colr.push(cc.r * k, cc.g * k, cc.b * k);
  };
  const stem = (a, b, w) => { const i = pos.length / 3, s = col(o.stem || '#5c7a34'); for (const [px, pz] of [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]) { push(a[0] + px * w, a[1], a[2] + pz * w, s, 0.7); push(b[0] + px * w * 0.5, b[1], b[2] + pz * w * 0.5, s, 0.9); } for (let k = 0; k < 3; k++) { const A = i + k * 2, B = i + ((k + 1) % 3) * 2; ix.push(A, B, A + 1, B, B + 1, A + 1); } };
  const tips = [];
  for (let s = 0; s < (o.stems ?? 5); s++) { const a = s / (o.stems ?? 5) * 6.283 + R(), r = o.r * (0.35 + R() * 0.4), h = o.h * (0.6 + R() * 0.35); const mid = [Math.cos(a) * r * 0.35, h * 0.5, Math.sin(a) * r * 0.35], end = [Math.cos(a) * r, h, Math.sin(a) * r]; stem([0, 0, 0], mid, o.w || 0.018); stem(mid, end, (o.w || 0.018) * 0.7); tips.push(mid, end); }
  if (o.stake) { stem([0.03, 0, 0], [0.03, o.stake, 0], 0.02); }
  for (let i = 0; i < o.n; i++) {
    const v = Math.pow(R(), 0.8), y = o.h * (o.low + (1 - o.low) * v), a = i * 2.4 + R(), sh = Math.sin(Math.PI * clamp(0.16 + v * 0.8, 0, 1)), r = o.r * (0.35 + 0.65 * Math.sqrt(R())) * (0.45 + 0.6 * sh);
    const L = o.leaf * (0.75 + R() * 0.5), W = L * (o.wide || 0.42), cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a + R() - 0.5), dz = Math.sin(a + R() - 0.5), dip = (o.dip ?? 0.35) * (0.5 + R());
    const k = (0.55 + 0.5 * v) * (0.86 + R() * 0.28); c.copy(dark).lerp(light, clamp(v * 0.75 + R() * 0.35, 0, 1));
    const b = pos.length / 3; push(cx, y, cz, c, k * 0.8); push(cx + dx * L * 0.5 - dz * W * 0.5, y + 0.07 * L, cz + dz * L * 0.5 + dx * W * 0.5, c, k * 1.06); push(cx + dx * L * 0.5 + dz * W * 0.5, y + 0.07 * L, cz + dz * L * 0.5 - dx * W * 0.5, c, k); push(cx + dx * L, y - dip * L, cz + dz * L, c, k * 1.12); push(cx + dx * L * 0.52, y - 0.05 * L, cz + dz * L * 0.52, c, k * 0.86);
    ix.push(b, b + 1, b + 4, b, b + 4, b + 2, b + 1, b + 3, b + 4, b + 4, b + 3, b + 2);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(colr), 3)); g.setIndex(ix);
  return g;
}
const leafMat = () => std('#ffffff', 0.62, 0, { vertexColors: true, side: DoubleSide });
const GEO = {};
const plantOf = (k) => (GEO[k] ||= plantGeo({
  tomato: { seed: 3, h: 1.65, r: 0.42, n: low ? 90 : 170, leaf: 0.25, wide: 0.5, low: 0.1, dark: '#2c5a1f', light: '#6f9f3a', stake: 1.9, dip: 0.5 },
  capsicum: { seed: 8, h: 0.95, r: 0.36, n: low ? 60 : 110, leaf: 0.23, wide: 0.55, low: 0.2, dark: '#1f5527', light: '#5ca03c', dip: 0.35 },
  chilli: { seed: 5, h: 0.92, r: 0.46, n: low ? 80 : 170, leaf: 0.15, wide: 0.36, low: 0.22, dark: '#1f5a2a', light: '#66a544', dip: 0.25 },
  sick: { seed: 5, h: 0.92, r: 0.48, n: low ? 120 : 230, leaf: 0.17, wide: 0.42, low: 0.16, dark: '#d8d8d8', light: '#ffffff', dip: 0.25, stem: '#c9c9c9' },
}[k]));
const chilliGeo = () => (GEO.pod ||= (() => { const g = lathe([[0, -0.115], [0.006, -0.1], [0.0125, -0.05], [0.0145, -0.01], [0.009, 0.0], [0.003, 0.004], [0.0025, 0.022], [0, 0.023]], 6); return g; })());

// where fruit hangs on a bush
function hang(R, n, r, y0, y1) { const l = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, y = lerp(y0, y1, R()), q = r * (0.75 + R() * 0.35); l.push([Math.cos(a) * q, y, Math.sin(a) * q]); } return l; }

/* A crop: rows of plants with their flowers and fruit. at: [{x,z,ord}] */
function crop(kind, at, o) {
  const R = rng(o.seed || 9), g = new Group();
  const P = growMat(leafMat(), { a: '#ffffff', b: o.old || '#d9c27a' });
  const plants = at.map((q) => ({ p: [q.x + (R() - 0.5) * 0.08, q.y || 0, q.z + (R() - 0.5) * 0.08], ry: R() * 6.28, r: R(), ord: q.ord, s: 0.92 + R() * 0.16 }));
  g.add(growInst(plantOf(kind), P, plants));
  const mk = (geo, mat, opt, n, r, y0, y1) => { const G = growMat(mat, { fruit: true, ...opt }), l = []; plants.forEach((p) => hang(R, n, r, y0, y1).forEach((off) => l.push({ ...p, off, r: R(), s: p.s }))); const m = growInst(geo, G, l); m.castShadow = false; g.add(m); return G; };
  const F = mk(new CircleGeometry(o.fl || 0.03, 5), std('#ffffff', 0.7, 0, { side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), { a: o.flower }, low ? 5 : 9, o.r * 1.02, o.y0, o.y1);
  const X = mk(o.fruit, std('#ffffff', o.gloss || 0.3), { a: o.green, m: o.mid, b: o.ripe }, low ? Math.ceil(o.n / 2) : o.n, o.r, o.y0, o.y1);
  return { g, set(s) { P.U.uG.value = s.size; P.U.uP.value = F.U.uP.value = X.U.uP.value = s.planted; P.U.uC.value = F.U.uC.value = X.U.uC.value = s.cleared; P.U.uRipe.value = s.age || 0; F.U.uG.value = X.U.uG.value = s.size; F.U.uF.value = s.flower; X.U.uF.value = s.fruit; X.U.uRipe.value = s.ripe; X.U.uKeep.value = s.keep ?? 1; g.visible = s.planted > 0 && s.cleared < 1; } };
}
const tomatoGeo = () => (GEO.tom ||= (() => { const g = new SphereGeometry(0.052, low ? 8 : 12, low ? 6 : 9); g.scale(1, 0.86, 1); return g; })());
const capsGeo = () => (GEO.cap ||= (() => { const g = lathe([[0, -0.075], [0.022, -0.078], [0.036, -0.06], [0.043, -0.02], [0.04, 0.02], [0.026, 0.034], [0.008, 0.028], [0.006, 0.055], [0, 0.056]], 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.1 * Math.cos(a * 4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; })());
const CROPS = {
  tomato: { seed: 9, fruit: tomatoGeo, n: 9, r: 0.42, y0: 0.35, y1: 1.35, flower: '#ffd92e', green: '#8fae4a', mid: '#f0902a', ripe: '#dc2413', gloss: 0.22 },
  capsicum: { seed: 19, fruit: capsGeo, n: 5, r: 0.33, y0: 0.38, y1: 0.74, flower: '#ffffff', green: '#2f7d2c', mid: '#8a9a26', ripe: '#f2b705', gloss: 0.18 },
  chilli: { seed: 29, fruit: chilliGeo, n: 16, r: 0.46, y0: 0.42, y1: 0.86, flower: '#ffffff', fl: 0.022, green: '#3f8a2a', mid: '#a5501a', ripe: '#cf1a0c', gloss: 0.24 },
};
const makeCrop = (k, at) => crop(k, at, { ...CROPS[k], fruit: CROPS[k].fruit() });

/* ---------- people, trees and things of the farm ---------- */

const FOLK = [
  { kind: 'saree', top: '#0c6b4f', bot: '#e8851c', trim: '#7a1626', hair: 'bun', bangles: 1, h: 1.56, skin: '#8f5b3c' },
  { kind: 'saree', top: '#f3b61f', bot: '#b3215a', trim: '#f3b61f', hair: 'plait', h: 1.58, skin: '#7c4c31' },
  { kind: 'saree', top: '#c0392b', bot: '#2a6fa3', trim: '#f0d9a0', hair: 'bun', bangles: 1, h: 1.54, skin: '#9a6444' },
  { kind: 'man', top: '#f1efe6', bot: '#d8d2c0', hair: 'short', sleeve: 0.6, h: 1.68, skin: '#7c4c31', shoe: '#4b3626' },
];
const ADVISER = { kind: 'kurta', top: '#d8310f', bot: '#2b3440', trim: '#f4f2ea', hair: 'plait', sleeve: 0.7, h: 1.62, skin: '#8f5b3c' };
function strawHat(p) { const m = std('#e0c176', 0.9), h = new Group(); h.add(cyl(0.24, 0.25, 0.015, m, 0, 0.1, 0, 28), cyl(0.1, 0.135, 0.11, m, 0, 0.155, 0, 20)); p.head.add(h); return p; }
// reach forward to pick / carry a crate / write on a pad
const POSE = { stand: [0.05, 0.12, -0.15, 0.05, 0.12, -0.15, 0, 0], pick: [-0.95, 0.05, -0.75, -0.6, 0.1, -1.1, 0.35, 0], carry: [-0.75, 0.0, -0.75, -0.75, 0.0, -0.75, 0.05, 0], write: [-0.55, 0.0, -1.35, -0.7, -0.15, -1.25, 0.4, 0], plant: [-0.9, 0.0, -0.1, -0.9, 0.0, -0.1, 0.5, -0.02], phone: [0.05, 0.12, -0.1, -0.5, 0.05, -1.7, 0.3, 0] };

function palmyra(R, h = 9) {
  const g = new Group(), tm = std('#5a4a3b', 0.95), lm = std('#ffffff', 0.7, 0, { vertexColors: true, side: DoubleSide });
  const path = new CatmullRomCurve3([V(0, 0, 0), V(0.1, h * 0.5, 0.05), V(0.05 + R() * 0.3, h, 0)]); g.add(new Mesh(new TubeGeometry(path, 10, 0.21, 9), tm)); const top = path.getPoint(1);
  // stiff round fans
  const fan = (() => { const pos = [0, 0, 0], c = [0.25, 0.36, 0.13], ix = [], N = 18; for (let i = 0; i <= N; i++) { const a = -2.2 + 4.4 * i / N, r = i % 2 ? 0.8 : 1.12; pos.push(Math.sin(a) * r, 0.5 + Math.cos(a) * r, i % 2 ? 0.05 : -0.05); c.push(0.17, 0.3, 0.09); if (i) ix.push(0, i, i + 1); } const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); q.setIndex(ix); q.computeVertexNormals(); return q; })();
  const l = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, e = lerp(1.9, 0.15, i / 26); tmp.position.set(top.x, top.y, top.z); const d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)); l.push({ d, p: top.clone().addScaledVector(d, 0.75) }); }
  const m = new InstancedMesh(fan, lm, l.length), up = V(0, 1, 0), q = tmp.quaternion; l.forEach((o, i) => { tmp.position.copy(o.p); tmp.quaternion.setFromUnitVectors(up, o.d); tmp.rotateY(i * 1.3); tmp.scale.setScalar(0.95); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); m.frustumCulled = false; g.add(m);
  g.add(inst(new SphereGeometry(0.16, 8, 6), std('#2c2019', 0.5), Array.from({ length: 9 }, (_, i) => ({ p: [top.x + Math.cos(i * 0.7) * 0.32, top.y - 0.25 - (i % 3) * 0.14, top.z + Math.sin(i * 0.7) * 0.32] }))));
  return shade(g);
}
// a broad tree: a trunk, boughs and a few thousand folded leaves in rounded masses
const treeGeo = () => (GEO.tree ||= (() => { const l = [], R = rng(41); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i < 7 ? 1.95 : i < 10 ? 0.95 : 0, y = i < 7 ? 2.5 + R() * 0.7 : 3.7 + R() * 0.4; const q = plantGeo({ seed: 50 + i, h: 2.3, r: 1.5, n: low ? 90 : 210, leaf: 0.5, wide: 0.42, low: 0.06, dark: '#1f4219', light: '#5f8a35', stems: 0, dip: 0.5 }); q.translate(Math.cos(a) * r, y - 1.0, Math.sin(a) * r); l.push(q); } return mergeGeometries(l); })());
const bushGeo = () => (GEO.bush ||= plantGeo({ seed: 71, h: 2.0, r: 1.25, n: low ? 120 : 300, leaf: 0.38, wide: 0.5, low: 0.02, dark: '#28501f', light: '#6c9440', stems: 0, dip: 0.4 }));
const treeMat = () => std('#ffffff', 0.8, 0, { vertexColors: true, side: DoubleSide });
function mango(R, s = 1) { const g = new Group(), t = std('#5b4433', 0.95); g.add(cyl(0.2, 0.34, 2.2, t, 0, 1.1, 0, 10)); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.add(beam(V(0, 1.9, 0), V(Math.cos(a) * 1.5, 3.1, Math.sin(a) * 1.5), 0.1, t)); } g.add(new Mesh(treeGeo(), treeMat())); g.rotation.y = R() * 6; g.scale.setScalar(s); return shade(g); }
function crates(M, n, kind) {
  const g = new Group(), R = rng(4), m = std(kind === 'tomato' ? '#2f6fa8' : '#d8310f', 0.6), b = [], f = [];
  for (let i = 0; i < n; i++) { const x = (i % 3) * 0.66, y = Math.floor(i / 6) * 0.33, z = (Math.floor(i / 3) % 2) * 0.46; b.push({ p: [x, y + 0.04, z], s: [0.6, 0.04, 0.4] }); for (const [sx, sz, w, d] of [[0, 0.19, 0.6, 0.025], [0, -0.19, 0.6, 0.025], [0.29, 0, 0.025, 0.4], [-0.29, 0, 0.025, 0.4]]) for (const yy of [0.09, 0.17, 0.26]) b.push({ p: [x + sx, y + yy, z + sz], s: [w, 0.055, d] }); if (i >= n - 6) for (let k = 0; k < 26; k++) f.push({ p: [x + (R() - 0.5) * 0.5, y + 0.25 + R() * 0.07, z + (R() - 0.5) * 0.32], s: 1, r: [R() * 3, R() * 3, R() * 3] }); }
  g.add(inst(new BoxGeometry(1, 1, 1), m, b)); g.add(inst(kind === 'tomato' ? tomatoGeo() : kind === 'capsicum' ? capsGeo() : chilliGeo(), std(kind === 'capsicum' ? '#f2b705' : '#d42a14', 0.3), f)); return g;
}
// a small pickup; the bed is behind the cab (-x), it drives towards +x
function pickup(M) {
  const g = new Group(), body = std('#f4f2ea', 0.35), st = new Shape(); st.moveTo(0, 0); st.lineTo(1.15, 0); st.lineTo(1.15, 0.52); st.lineTo(0.88, 0.62); st.lineTo(0.62, 1.28); st.lineTo(0, 1.3); st.lineTo(0, 0);
  const cab = new Mesh(new ExtrudeGeometry(st, { depth: 1.4, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), body); cab.position.set(0.45, 0.42, -0.7); g.add(cab);
  const ws = new Mesh(new PlaneGeometry(1.24, 0.6), M.glass); ws.position.set(1.262, 1.37, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotation.order = 'YXZ'; ws.rotation.x = -0.37; g.add(ws); for (const s of [-1, 1]) { const w = new Mesh(new PlaneGeometry(0.5, 0.45), M.glass); w.position.set(0.8, 1.38, s * 0.756); if (s < 0) w.rotation.y = Math.PI; g.add(w); }
  g.add(box(2.25, 0.09, 1.5, M.steel, -0.72, 0.62, 0), box(3.0, 0.14, 0.7, M.dark, -0.3, 0.45, 0)); for (const s of [-1, 1]) { g.add(box(2.25, 0.34, 0.05, body, -0.72, 0.84, s * 0.73)); g.add(box(2.25, 0.09, 0.06, M.red, -0.72, 0.78, s * 0.745)); } g.add(box(0.05, 0.34, 1.46, body, -1.83, 0.84, 0), box(0.06, 0.16, 1.5, M.dark, 1.68, 0.42, 0));
  const wh = []; for (const x of [1.0, -1.15]) for (const z of [-0.68, 0.68]) { const w = new Group(); const t = cyl(0.29, 0.29, 0.2, M.tyre, 0, 0, 0, 22); t.rotation.x = Math.PI / 2; const h = cyl(0.15, 0.15, 0.21, M.steel, 0, 0, 0, 8); h.rotation.x = Math.PI / 2; w.add(t, h); w.position.set(x, 0.29, z); g.add(w); wh.push(w); }
  const lamp = std('#fff3cf', 0.2, 0, { emissive: '#ffe6a0', emissiveIntensity: 0 }), tail = std('#c22', 0.3, 0, { emissive: '#ff2a12', emissiveIntensity: 0 }); for (const z of [-0.52, 0.52]) { g.add(ball(0.09, lamp, 1.67, 0.68, z, 12), box(0.03, 0.12, 0.12, tail, -1.86, 0.74, z)); }
  shade(g); return { g, wh, lamp, tail };
}
function tractor(M) {
  const g = new Group(), big = (r, w, x, z) => { const t = new Group(), a = cyl(r, r, w, M.tyre, 0, 0, 0, 26); a.rotation.x = Math.PI / 2; const h = cyl(r * 0.55, r * 0.55, w + 0.02, M.yellow, 0, 0, 0, 14); h.rotation.x = Math.PI / 2; t.add(a, h, inst(new BoxGeometry(1, 1, 1), M.tyre, Array.from({ length: 16 }, (_, i) => ({ p: [Math.cos(i * 0.3927) * r, Math.sin(i * 0.3927) * r, 0], s: [0.1, 0.09, w], r: [0, 0, i * 0.3927] })))); t.position.set(x, r, z); g.add(t); return t; };
  const w = [big(0.68, 0.38, -0.55, 0.72), big(0.68, 0.38, -0.55, -0.72), big(0.38, 0.22, 1.35, 0.6), big(0.38, 0.22, 1.35, -0.6)];
  g.add(box(1.5, 0.5, 0.6, M.red, 0.95, 1.02, 0), box(0.12, 0.44, 0.54, M.dark, 1.72, 1.0, 0), box(1.2, 0.4, 0.62, M.dark, -0.2, 0.78, 0), cyl(0.04, 0.04, 0.75, M.dark, 1.15, 1.6, 0.18, 8), box(0.5, 0.1, 0.5, M.dark, -0.55, 1.2, 0), box(0.1, 0.45, 0.5, M.dark, -0.8, 1.42, 0)); for (const s of [-1, 1]) { const f = new Mesh(new TorusGeometry(0.78, 0.09, 6, 16, 2.0), M.red); f.scale.z = 2.6; f.position.set(-0.55, 0.68, s * 0.72); f.rotation.z = 0.55; g.add(f); } const sw = new Mesh(new TorusGeometry(0.19, 0.025, 6, 18), M.dark); sw.position.set(0.12, 1.45, 0); sw.rotation.y = 1.2; g.add(sw);
  const rot = new Group(), dr = cyl(0.22, 0.22, 2.1, M.steel, 0, 0, 0, 10); dr.rotation.x = Math.PI / 2; rot.add(dr, inst(new BoxGeometry(1, 1, 1), M.dark, Array.from({ length: 30 }, (_, i) => ({ p: [Math.cos(i * 2.1) * 0.3, Math.sin(i * 2.1) * 0.3, -1 + i / 15], s: [0.22, 0.05, 0.05], r: [0, 0, i * 2.1] })))); rot.position.set(-1.75, 0.34, 0); g.add(rot, box(0.75, 0.08, 2.25, M.red, -1.75, 0.72, 0), box(0.8, 0.09, 0.1, M.dark, -1.2, 0.7, 0));
  const dv = person({ kind: 'man', top: '#e8851c', bot: '#54606a', hair: 'short', h: 1.6, skin: '#7c4c31' }); dv.set([-0.9, 0.05, -0.4, -0.9, 0.05, -0.4, 0.05, 0]); dv.legs.forEach(([h, k]) => { h.rotation.x = -1.35; k.rotation.x = 1.2; }); dv.g.rotation.y = Math.PI / 2; dv.g.position.set(-0.55, 0.45, 0); g.add(dv.g);
  return { g: shade(g), w, rot };
}
function haloSprite(c = '#ffffff', a = 1) { const t = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); return new Sprite(new SpriteMaterial({ map: t, color: c, transparent: true, opacity: a, depthWrite: false, fog: false })); }

/* ---------- clock one: the year on one small farm ---------- */

const PLAN = { soil: D(6, 4), plough: [D(6, 9), D(6, 12)], posts: [D(6, 15), D(6, 21)], net: [D(6, 21), D(6, 29)], beds: [D(6, 29), D(7, 4)], drip: [D(7, 3), D(7, 7)], plant1: [D(7, 8), D(7, 11)], clear1: [D(11, 14), D(11, 19)], plant2: [D(11, 24), D(11, 27)], clear2: [D(3, 28), D(4, 3)], sun: [D(4, 12), D(4, 16)], fplant: [D(9, 1), D(9, 4)], fclear: [D(3, 24), D(3, 31)] };
const part = (d, k) => seg01(d, PLAN[k][0], PLAN[k][1]);
// picking days: tomatoes, sweet peppers, red chillies
const PICK1 = [D(9, 17), D(9, 27), D(10, 7), D(10, 17), D(10, 28), D(11, 8)], PICK2 = [D(2, 3), D(2, 14), D(2, 25), D(3, 8), D(3, 20)], PICKF = [D(1, 6), D(2, 4), D(3, 6)];
// ripe share climbs between pickings and drops on the day of each
function ripeAt(d, picks, start, lead) { let prev = start, v = 0; for (const p of picks) { if (d < p + 0.6) { v = seg01(d, Math.max(prev, p - lead), p); return d > p ? lerp(1, 0.22, (d - p) / 0.6) : lerp(prev === start ? 0 : 0.22, 1, v); } prev = p + 0.6; } return 0.3; }
const rainAt = (d) => { const w = track([[D(6, 11), 0], [D(6, 14), 0.75], [D(8, 20), 0.85], [D(9, 25), 0.45], [D(10, 6), 0.12], [D(11, 1), 0.3], [D(11, 12), 0.15], [D(11, 20), 0]], d); const a = hash2(Math.floor(d / 1.5) * 3.1, 7.7), b = hash2(Math.floor(d / 1.5 + 1) * 3.1, 7.7), f = d / 1.5 - Math.floor(d / 1.5); return smooth(1 - w, 1.25 - w, lerp(a, b, smooth(0.3, 0.7, f))); };
const wetAt = (d) => track([[D(6, 1), 0.02], [D(6, 12), 0.1], [D(6, 20), 0.75], [D(9, 25), 0.8], [D(10, 25), 0.5], [D(11, 25), 0.38], [D(1, 15), 0.22], [D(3, 1), 0.1], [D(4, 1), 0.02]], d);
const cropState = (d, a, b, picks, T) => {
  const plant = seg01(d, a[0], a[1]), age = d - a[1];
  return { planted: plant, cleared: seg01(d, b[0], b[1]), size: track([[0, 0.12], [T.full * 0.4, 0.42], [T.full, 1], [T.full + 60, 1.04]], age), flower: smooth(T.fl, T.fl + 9, age) * (1 - 0.8 * smooth(T.fl + 60, T.fl + 100, age)), fruit: smooth(T.fr, T.fr + 26, age), ripe: ripeAt(d, picks, a[1] + T.fr + 14, T.lead), age: smooth(b[0] - 26, b[0] + 4, d) * 0.75 };
};
const tomatoAt = (d) => cropState(d, PLAN.plant1, PLAN.clear1, PICK1, { full: 62, fl: 28, fr: 38, lead: 12 });
const pepperAt = (d) => cropState(d, PLAN.plant2, PLAN.clear2, PICK2, { full: 66, fl: 26, fr: 34, lead: 16 });
const chilliAt = (d) => cropState(d, PLAN.fplant, PLAN.fclear, PICKF, { full: 78, fl: 40, fr: 52, lead: 34 });

function farmView(M, el) {
  const g = new Group(), R = rng(12), narrow = () => el.clientWidth < 760;
  /* the ground and the country around it */
  const grain = canvasNoise(256, 175, 255, 9, 3); grain.repeat.set(60, 60);
  const landM = std('#c9a271', 1, 0, { map: grain }), land = new Mesh(new PlaneGeometry(700, 700), landM); land.rotation.x = -Math.PI / 2; land.position.y = -0.04; land.receiveShadow = true; g.add(land);
  const plotTex = canvasNoise(128, 190, 255, 5, 8); const fields = [];
  for (let r = 0; r < 17; r++) for (let c = -13; c <= 13; c++) {
    const z = -33 - r * 12.5, x = c * 17.5 + (r % 2) * 6 + hash2(c, r) * 2;
    if (Math.abs(x) > 60 - z * 0.75) continue;
    fields.push({ p: [x, -0.02, z], s: [16.3 + hash2(r, c) * 0.6, 0.1, 11.4], o: (hash2(c * 3, r * 7) - 0.5) * 15 });
  }
  for (const s of [-1, 1]) for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = s * (47 + c * 17.5) + (s > 0 ? 4 : 0); fields.push({ p: [x, -0.02, -20 + r * 12.5], s: [16.3, 0.1, 11.4], o: (hash2(c * 5 + s, r * 3) - 0.5) * 15 }); }
  const padM = std('#ffffff', 0.8, 0, { map: plotTex }), pads = inst(new BoxGeometry(1, 1, 1), padM, fields.map((f) => ({ ...f, c: '#ffffff' })), false); g.add(pads);
  const PAD = cpts([[D(6, 1), '#b98f5c'], [D(6, 18), '#8d6a45'], [D(7, 6), '#87938a'], [D(7, 18), '#93a98f'], [D(8, 8), '#74a63c'], [D(9, 10), '#4f9129'], [D(10, 10), '#5f9a2c'], [D(10, 28), '#b3ab3a'], [D(11, 14), '#dcae3d'], [D(11, 24), '#d3b173'], [D(12, 10), '#a9a865'], [D(12, 28), '#6f9c40'], [D(1, 22), '#5f8f36'], [D(2, 10), '#a99a50'], [D(2, 22), '#cba56c'], [D(4, 15), '#c79c67'], [D(5, 31), '#bb915e']]);
  // canal with its bank and palms
  const water = std('#7fa9b3', 0.12, 0.1, { envMapIntensity: 1.6 }), canal = new Mesh(new PlaneGeometry(400, 4.4), water); canal.rotation.x = -Math.PI / 2; canal.position.set(0, -0.01, -26.5); g.add(canal);
  const bankM = std('#a98a55', 1, 0, { map: grain }); for (const z of [-23.8, -29.4]) { const b = new Mesh(new CylinderGeometry(0.55, 1.5, 400, 4, 1), bankM); b.rotation.set(0, 0, Math.PI / 2); b.rotation.order = 'ZXY'; b.scale.set(0.5, 1, 1); b.position.set(0, 0, z); b.receiveShadow = true; g.add(b); }
  // low hills on the skyline
  const hillM = new MeshBasicMaterial({ color: '#9db0ad', fog: false }), hs = new Shape(); hs.moveTo(-300, -4); for (let i = 0; i <= 120; i++) { const x = -300 + i * 5; hs.lineTo(x, 0.5 + 8.5 * Math.pow(fbm(i * 0.075 + 4, 2.2), 1.7) * (0.35 + 0.65 * smooth(-0.2, 0.7, Math.sin(i * 0.052 + 2.6)))); } hs.lineTo(300, -4); const hills = new Mesh(new ShapeGeometry(hs), hillM); hills.position.z = -235; g.add(hills);
  /* trees */
  const palms = new Group(); for (const [x, z, h] of [[17, -31, 9.5], [24, -30, 11], [29.5, -32, 8.6], [38, -31, 10.4], [47, -31, 9], [60, -44, 9.6], [66, -44, 11]]) { const p = palmyra(R, h); p.position.set(x, 0, z); p.rotation.y = R() * 6; palms.add(p); } g.add(palms);
  for (const [x, z, s] of [[37.5, -13, 1.25], [33, 9, 0.9], [-29, -15, 1.05], [-34, -6, 0.85]]) { const m = mango(R, s); m.position.set(x, 0, z); g.add(m); }
const far = []; for (let i = 0; i < 95; i++) { const z = -45 - R() * 170, x = (R() - 0.5) * (130 - z * 1.4), s = 0.9 + R() * 1.3; far.push({ p: [x, -0.1, z], s: [s * 1.35, s, s * 1.2], r: [0, R() * 6, 0], c: tint('#e6e6e6', 0.16, R) }); } g.add(inst(bushGeo(), treeMat(), far, false));
  /* the plot: hard summer ground, ploughed from left to right */
  const uF = { value: -40 }, uWet = { value: 0 }, soilTex = canvasNoise(256, 120, 255, 14, 21); soilTex.repeat.set(9, 5);
  const soilM = std('#ffffff', 1, 0, { map: soilTex });
  soilM.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uFr: uF, uWet }); s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWp = transformed;'); s.fragmentShader = 'uniform float uFr, uWet; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { float t = smoothstep(uFr + 0.35, uFr - 0.35, vWp.x + 0.5 * sin(vWp.y * 1.7)); float n = diffuseColor.r;
      float fur = 0.82 + 0.18 * sin(vWp.x * 7.5);
      vec3 hard = vec3(0.64, 0.41, 0.235) * (0.62 + 0.45 * n), til = vec3(0.40, 0.155, 0.068) * (0.35 + 0.8 * n) * fur;
      diffuseColor.rgb = mix(hard, til, t) * (1.0 - 0.42 * uWet); }`); };
  const plot = new Mesh(new PlaneGeometry(40, 19.6, 1, 1), soilM); plot.rotation.x = -Math.PI / 2; plot.position.set(-0.8, 0.012, -1); plot.receiveShadow = true; g.add(plot);
  const apronM = std('#d9b483', 1, 0, { map: grain }), apron = new Mesh(new PlaneGeometry(120, 6.4), apronM); apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.006, 12.2); apron.receiveShadow = true; g.add(apron);
  // a little green on the bunds in the wet months
  const tuft = plantGeo({ seed: 2, h: 0.32, r: 0.2, n: 22, leaf: 0.24, wide: 0.16, low: 0, dark: '#5f8a34', light: '#9dbd55', stems: 1, dip: -0.4 }), GT = growMat(leafMat(), { b: '#e3c47c' }), tl = []; for (let i = 0; i < (low ? 260 : 620); i++) { const k = R(), x = k < 0.45 ? (R() - 0.5) * 76 : k < 0.7 ? -1.6 + (R() - 0.5) * 1.2 : (R() < 0.5 ? -22.2 - R() * 14 : 20 + R() * 1.6), z = k < 0.45 ? (R() < 0.5 ? 9.1 + R() * 0.5 : -12 - R() * 9) : (R() - 0.5) * 21 - 1; tl.push({ p: [x, 0, z], ry: R() * 6, r: R(), s: 0.7 + R() * 0.8 }); } for (let i = 0; i < (low ? 120 : 330); i++) tl.push({ p: [(R() - 0.5) * 84, 0, 15.6 + R() * R() * 9], ry: R() * 6, r: R(), s: 0.7 + R() * 0.9 }); g.add(growInst(tuft, GT, tl));

  /* the net house */
  const X0 = -20, X1 = -3, Z0 = -10, Z1 = 8, Hh = 3.7, house = new Group(); g.add(house);
  const posts = []; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 5; j++) posts.push([lerp(X0, X1, i / 4), lerp(Z0, Z1, j / 5), (i + j * 5) / 34]);
  const postMesh = inst(new CylinderGeometry(0.055, 0.065, 1, 8), M.steel, posts.map(([x, z]) => ({ p: [x, Hh / 2, z], s: [1, Hh, 1] }))); house.add(postMesh);
  const rails = new Group(); house.add(rails); for (let i = 0; i <= 4; i++) rails.add(beam(V(lerp(X0, X1, i / 4), Hh, Z0), V(lerp(X0, X1, i / 4), Hh, Z1), 0.03, M.steel, 6)); for (let j = 0; j <= 5; j++) rails.add(beam(V(X0, Hh, lerp(Z0, Z1, j / 5)), V(X1, Hh, lerp(Z0, Z1, j / 5)), 0.03, M.steel, 6));
  const weave = tex(64, 64, (c) => { c.fillStyle = '#7d7d7d'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#fff'; c.lineWidth = 5; for (let i = 0; i <= 64; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.moveTo(0, i); c.lineTo(64, i); c.stroke(); } }, false); weave.wrapS = weave.wrapT = RepeatWrapping; weave.repeat.set(44, 44);
  const netM = (op) => std('#1f8a62', 0.8, 0, { transparent: true, opacity: op, alphaMap: weave, side: DoubleSide, depthWrite: false }), roofM = netM(0.42), sideM = netM(0.62), bays = [];
  for (let i = 0; i < 4; i++) { const w = (X1 - X0) / 4, pg = new PlaneGeometry(w, Z1 - Z0, 10, 12); pg.rotateX(-Math.PI / 2); const p = pg.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) / w, v = (p.getZ(k) - Z0 / 2 - Z1 / 2 + (Z0 + Z1) / 2) / (Z1 - Z0); p.setY(k, 0.55 * Math.cos(u * Math.PI) - 0.05 * Math.sin((v + 0.5) * Math.PI * 5) ** 2); } pg.translate(0, 0, (Z1 - Z0) / 2); pg.computeVertexNormals(); const m = new Mesh(pg, roofM); m.position.set(X0 + w * (i + 0.5), Hh + 0.03, Z0); m.renderOrder = 4; bays.push(m); house.add(m); const h = new Mesh(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => V((k / 8 - 0.5) * w, 0.55 * Math.sin(k / 8 * Math.PI), 0))), 12, 0.026, 6), M.steel); for (let j = 0; j <= 5; j++) { const q = h.clone(); q.position.set(X0 + w * (i + 0.5), Hh, lerp(Z0, Z1, j / 5)); rails.add(q); } }
  const sides = []; const wall = (w, x, z, ry, h = Hh) => { const pg = new PlaneGeometry(w, h); pg.translate(0, -h / 2, 0); const m = new Mesh(pg, sideM); m.position.set(x, Hh, z); m.rotation.y = ry; m.renderOrder = 3; sides.push(m); house.add(m); }; wall(X1 - X0, (X0 + X1) / 2, Z0, 0); wall(Z1 - Z0, X0, (Z0 + Z1) / 2, Math.PI / 2); wall(Z1 - Z0, X1, (Z0 + Z1) / 2, Math.PI / 2);
  // the front is rolled up under the eave
  const roll = cyl(0.13, 0.13, X1 - X0, M.net, (X0 + X1) / 2, Hh - 0.18, Z1 + 0.05, 12); roll.rotation.z = Math.PI / 2; house.add(roll);
  /* beds, silver mulch and drip lines */
  const NB = 8, bx = (i) => X0 + 1.35 + i * 2.05, bedG = new Group(); g.add(bedG); const beds = [], films = [], lines = [];
  const bedS = new Shape(); bedS.moveTo(-0.62, 0); bedS.lineTo(-0.48, 0.24); bedS.quadraticCurveTo(0, 0.31, 0.48, 0.24); bedS.lineTo(0.62, 0); const bedGeo = new ExtrudeGeometry(bedS, { depth: 1, bevelEnabled: false }); const bedTex = canvasNoise(128, 120, 255, 6, 4); bedTex.repeat.set(0.8, 6); const bedM = std('#8b4a2b', 1, 0, { map: bedTex }), filmS = new Shape(); filmS.moveTo(-0.6, 0.03); filmS.lineTo(-0.49, 0.255); filmS.quadraticCurveTo(0, 0.325, 0.49, 0.255); filmS.lineTo(0.6, 0.03); const filmM = std('#c4cacb', 0.34, 0.45), tubeM = M.black;
  const Lz = Z1 - Z0 - 1.6; for (let i = 0; i < NB; i++) { const b = new Mesh(bedGeo, bedM); b.position.set(bx(i), 0, Z0 + 0.8); b.receiveShadow = b.castShadow = true; const f = new Mesh(new ExtrudeGeometry(filmS, { depth: 1, bevelEnabled: false }), filmM); f.position.copy(b.position); f.receiveShadow = true; const l = new Mesh(new CylinderGeometry(0.035, 0.035, 1, 6), tubeM); l.geometry.rotateX(Math.PI / 2); l.geometry.translate(0, 0, 0.5); l.position.set(bx(i), 0.33, Z0 + 0.6); bedG.add(b, f, l); beds.push(b); films.push(f); lines.push(l); }
  const clearM = std('#dfeef2', 0.12, 0, { transparent: true, opacity: 0.5 }), sheet = new Mesh(new PlaneGeometry(1, 1), clearM); sheet.geometry.rotateX(-Math.PI / 2); sheet.position.set((X0 + X1) / 2, 0.35, (Z0 + Z1) / 2); sheet.scale.set(X1 - X0 - 0.6, 1, Lz); g.add(sheet);
  /* the open field */
  const NF = 13, fx = (i) => 1.2 + i * 1.4, ridges = []; const ridS = new Shape(); ridS.moveTo(-0.5, 0); ridS.quadraticCurveTo(-0.18, 0.2, 0, 0.21); ridS.quadraticCurveTo(0.18, 0.2, 0.5, 0); const ridG = new ExtrudeGeometry(ridS, { depth: 1, bevelEnabled: false }); for (let i = 0; i < NF; i++) { const b = new Mesh(ridG, bedM); b.position.set(fx(i), 0, Z0 + 0.4); b.receiveShadow = b.castShadow = true; g.add(b); ridges.push(b); const l = new Mesh(lines[0].geometry, tubeM); l.position.set(fx(i) + 0.13, 0.2, Z0 + 0.4); g.add(l); lines.push(l); }
  // green manure on the open field in the rains
  const gm = plantGeo({ seed: 6, h: 1.0, r: 0.22, n: 46, leaf: 0.2, wide: 0.3, low: 0.12, dark: '#3f7a26', light: '#8cc047', dip: 0 }), GG = growMat(leafMat(), {}), gl = []; for (let i = 0; i < (low ? 500 : 1100); i++) { const x = 0.4 + R() * 18.2, z = Z0 + 0.4 + R() * 17.4; gl.push({ p: [x, 0, z], ry: R() * 6, r: R(), s: 0.85 + R() * 0.4, ord: clamp(x / 19 + (R() - 0.5) * 0.05, 0, 0.95) }); } const green = growInst(gm, GG, gl); g.add(green);
  const seat = (n, lane, two, z0, dz, m) => { const l = []; for (let i = 0; i < n; i++) for (const s of two) for (let k = 0; k < m; k++) l.push({ x: lane(i) + s, y: two.length > 1 ? 0.27 : 0.18, z: z0 + k * dz, ord: (i + (i % 2 ? 1 - k / m : k / m)) / n * 0.95 }); return l; };
  const inside = seat(NB, bx, [-0.32, 0.32], Z0 + 1.3, 0.74, 22), rows = seat(NF, fx, [0], Z0 + 0.8, 0.66, 26);
  const T = makeCrop('tomato', inside), P = makeCrop('capsicum', inside), C = makeCrop('chilli', rows); g.add(T.g, P.g, C.g);

  /* yard: house, water tank with solar pump, nursery */
  const hut = new Group(); hut.add(box(6, 2.9, 4.4, M.wall, 0, 1.45, 0), box(6.05, 0.55, 4.45, M.red, 0, 0.27, 0), box(0.95, 2, 0.08, M.blue, -1.6, 1.0, 2.22), box(1.0, 0.95, 0.08, M.blue, 1.1, 1.6, 2.22), box(0.82, 0.78, 0.1, M.dark, 1.1, 1.6, 2.22)); for (const s of [-1, 1]) { const r = box(7, 0.16, 3.3, M.roof, 0, 3.55, s * 1.35); r.rotation.x = s * 0.5; hut.add(r); } const gab = new Shape(); gab.moveTo(-2.2, 0); gab.lineTo(2.2, 0); gab.lineTo(0, 1.2); const gb = new Mesh(new ExtrudeGeometry(gab, { depth: 5.9, bevelEnabled: false }), M.wall); gb.rotation.y = Math.PI / 2; gb.position.set(-2.95, 2.9, 0); hut.add(gb, box(6.4, 0.1, 1.7, M.roof, 0, 2.5, 3.0)); for (const x of [-3, 0.1, 3]) hut.add(cyl(0.06, 0.06, 2.45, M.wood, x, 1.23, 3.7, 8)); hut.position.set(28.6, 0, -12); hut.rotation.y = -0.22; g.add(shade(hut));
  const pump = new Group(); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) pump.add(cyl(0.09, 0.09, 3.0, M.concrete, x, 1.5, z, 8)); pump.add(box(2.1, 0.14, 2.1, M.concrete, 0, 3.05, 0), cyl(0.82, 0.86, 1.5, M.black, 0, 3.9, 0, 28), cyl(0.3, 0.62, 0.22, M.black, 0, 4.74, 0, 22)); for (let i = 0; i < 4; i++) pump.add(new Mesh(new TorusGeometry(0.85, 0.03, 6, 30), M.black).translateY(3.35 + i * 0.36).rotateX(Math.PI / 2)); pump.position.set(22.3, 0, -8.2); g.add(shade(pump));
  const sol = new Group(); for (const x of [-1.05, 1.05]) { const p = box(2.0, 0.07, 1.25, M.panel, x, 1.7, 0); p.add(box(2.06, 0.04, 1.31, M.steel, 0, -0.03, 0)); for (let i = -2; i <= 2; i++) p.add(box(0.015, 0.075, 1.24, M.steel, i * 0.36, 0, 0)); p.rotation.x = 0.42; sol.add(p); } for (const x of [-1.6, 1.6]) sol.add(cyl(0.05, 0.05, 1.7, M.steel, x, 0.85, 0, 8)); sol.position.set(25.2, 0, -5.4); g.add(shade(sol));
  const nur = new Group(), trayM = std('#26282b', 0.8), trays = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) trays.push({ p: [i * 1.12, 0.42, j * 0.62], s: [1.02, 0.09, 0.54] }); nur.add(inst(new BoxGeometry(1, 1, 1), trayM, trays), inst(new BoxGeometry(1, 1, 1), M.bamboo, [0, 1, 2, 3].flatMap((j) => [{ p: [2.24, 0.33, j * 0.62], s: [5.8, 0.06, 0.1] }, { p: [-0.4, 0.17, j * 0.62], s: [0.07, 0.34, 0.07] }, { p: [4.9, 0.17, j * 0.62], s: [0.07, 0.34, 0.07] }])));
  const sg = plantGeo({ seed: 4, h: 0.2, r: 0.07, n: 9, leaf: 0.09, wide: 0.6, low: 0.35, dark: '#4d9a35', light: '#94cf55', stems: 1, w: 0.006 }), GS = growMat(leafMat(), { wind: 0.3 }), sl = []; trays.forEach((q) => { for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) sl.push({ p: [q.p[0] + (i - 4) * 0.108, 0.46, q.p[2] + (k - 1.5) * 0.12], ry: i + k, r: R() }); }); nur.add(growInst(sg, GS, sl)); const hoopM = std('#1f8a62', 0.8, 0, { transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false }), hoopG = new CylinderGeometry(1.35, 1.35, 5.9, 20, 1, true, -Math.PI / 2, Math.PI); hoopG.rotateX(-Math.PI / 2); hoopG.rotateY(Math.PI / 2); const hoop = new Mesh(hoopG, hoopM); hoop.position.set(2.24, 0.25, 0.9); nur.add(hoop); nur.position.set(22.6, 0, 1.6); g.add(nur);
  /* soil sensors with a small panel and a lamp */
  const lampM = new MeshBasicMaterial({ color: '#ff3a1c' }), probe = (x, z) => { const q = new Group(); q.add(cyl(0.035, 0.035, 1.9, M.white, 0, 0.95, 0, 8), box(0.24, 0.3, 0.12, M.white, 0, 1.45, 0.06), ball(0.05, lampM, 0, 1.52, 0.14, 8)); const s = box(0.5, 0.03, 0.36, M.panel, 0, 1.98, 0); s.rotation.x = 0.5; q.add(s); q.position.set(x, 0.1, z); return shade(q); }, pr1 = probe(bx(4) + 1.02, 6.4), pr2 = probe(fx(7) + 0.7, 6.8); g.add(pr1, pr2);
  /* machines, people, crates, drying chillies */
  const tr = tractor(M); g.add(tr.g); const van = pickup(M); van.g.scale.setScalar(1.25); g.add(van.g);
  const folk = FOLK.map((o, i) => { const p = person(o); if (i === 3) strawHat(p); g.add(shade(p.g)); return p; }), adv = person(ADVISER); g.add(shade(adv.g)); const pad = box(0.2, 0.28, 0.02, M.white, 0.02, 1.13, 0.33); pad.rotation.x = -0.9; adv.g.add(pad);
  const cT = crates(M, 18, 'tomato'), cP = crates(M, 12, 'capsicum'); cT.position.set(-13.5, 0, 10.6); cP.position.set(-13.5, 0, 10.6); cT.scale.setScalar(1.2); cP.scale.setScalar(1.2); const idle = crates(M, 6, 'tomato'); idle.children[1].visible = false; idle.position.set(-1.6, 0, 9.9); idle.scale.setScalar(1.2); idle.rotation.y = 0.12; g.add(cT, cP, idle);
  // a bicycle left against the corner post
  const bike = new Group(), bm = M.dark; for (const x of [-0.52, 0.52]) { const w = new Mesh(new TorusGeometry(0.33, 0.025, 6, 26), bm); w.position.set(x, 0.34, 0); bike.add(w, inst(new CylinderGeometry(0.004, 0.004, 0.64, 4), M.steel, [0, 1, 2, 3, 4, 5].map((i) => ({ p: [x, 0.34, 0], r: [0, 0, i * 0.524], s: 1 })))); } for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [-0.22, 0.86]], [[-0.22, 0.8], [0.38, 0.84]], [[-0.05, 0.36], [0.4, 0.8]], [[-0.52, 0.34], [-0.2, 0.78]], [[0.52, 0.34], [0.36, 0.98]]]) bike.add(beam(V(a[0], a[1], 0), V(b[0], b[1], 0), 0.022, M.blue, 6)); bike.add(box(0.26, 0.06, 0.13, bm, -0.24, 0.92, 0), beam(V(0.36, 0.98, -0.25), V(0.36, 0.98, 0.25), 0.018, M.steel, 6)); bike.position.set(-2.2, 0, 8.7); bike.rotation.set(0.16, 0.05, 0); bike.scale.setScalar(1.25); g.add(shade(bike));
  const dryT = tex(512, 256, (c, w, h) => { const q = rng(6); c.fillStyle = '#a81408'; c.fillRect(0, 0, w, h); const cl = ['#d8230f', '#c41a0a', '#e2391d', '#9c1006', '#b3170a']; for (let i = 0; i < 5200; i++) { c.save(); c.translate(q() * w, q() * h); c.rotate(q() * 6.3); c.fillStyle = cl[(q() * 5) | 0]; c.beginPath(); c.ellipse(0, 0, 8, 1.9, 0, 0, 7); c.fill(); if (i % 3 === 0) { c.fillStyle = '#8a7a35'; c.fillRect(7, -0.6, 4, 1.2); } c.restore(); } });
  const dryM = std('#ffffff', 0.55, 0, { map: dryT, bumpMap: dryT, bumpScale: 1.5 }), dry = []; for (let i = 0; i < 3; i++) { const s = new Shape(); const N = 40; for (let k = 0; k < N; k++) { const a = k / N * 6.283, e = 4, c = Math.cos(a), q = Math.sin(a), rr = 1 / Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(q), e), 1 / e) * (0.95 + 0.06 * hash2(k, i)); s[k ? 'lineTo' : 'moveTo'](c * rr, q * rr); } const pg = new ShapeGeometry(s), p = pg.attributes.position, uv = pg.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) * 0.5 + 0.5, p.getY(k) * 0.5 + 0.5); const m = new Mesh(pg, dryM), t = box(5.9, 0.03, 3.7, i % 2 ? M.tarp : M.yellow, 0, 0, 0); m.rotation.x = -Math.PI / 2; m.position.y = 0.07; m.receiveShadow = true; const q = new Group(); q.add(t, m); q.position.set(3.2 + i * 6.2, 0.02, 12.1); q.rotation.y = (i - 1) * 0.02; g.add(q); dry.push([q, m]); }
  const rake = person({ ...FOLK[0], bot: '#1f8a86', top: '#7a1626', trim: '#f3b61f' }); g.add(shade(rake.g)); rake.g.position.set(9.5, 0, 14.1); rake.g.rotation.y = Math.PI; rake.g.add(beam(V(0.15, 1.05, 0.35), V(0.3, 0.06, 1.7), 0.02, M.bamboo), box(0.7, 0.05, 0.06, M.bamboo, 0.3, 0.09, 1.72));
  /* egrets behind the tractor, clouds, sun and rain */
  const egg = inst(new SphereGeometry(1, 10, 8), std('#ffffff', 0.7), [0, 1, 2, 3, 4, 5].flatMap((i) => [{ p: [i * 0.9 + R(), 0.42, R() * 4], s: [0.2, 0.13, 0.11] }, { p: [0, 0, 0], s: 0.001 }])); g.add(egg); const egNeck = inst(new CylinderGeometry(0.02, 0.03, 0.4, 6), std('#ffffff', 0.7), [0, 1, 2, 3, 4, 5].map((i) => ({ p: [i * 0.9 + 0.2, 0.6, i % 3], s: 1 }))); egNeck.visible = false; g.add(egNeck);
  const sun = haloSprite('#fff1b8', 0.95), clouds = []; sun.scale.setScalar(46); g.add(sun);
  const cloudT = tex(256, 128, (c) => { const q = rng(8); for (let i = 0; i < 26; i++) { const x = 40 + q() * 176, y = 84 - Math.sin((x - 40) / 176 * Math.PI) * 38 * q(), r = 16 + q() * 20, r0 = c.createRadialGradient(x, y, 0, x, y, r); r0.addColorStop(0, 'rgba(255,255,255,.75)'); r0.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r0; c.fillRect(0, 0, 256, 128); } });
  for (let i = 0; i < 9; i++) { const s = new Sprite(new SpriteMaterial({ map: cloudT, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); s.position.set(-10 + i * 28 + R() * 14, 22 + R() * 26, -215 + i); s.scale.set(62 + R() * 40, 22 + R() * 12, 1); s.userData.x = s.position.x; g.add(s); clouds.push(s); }
  const RN = low ? 260 : 900, rp = new Float32Array(RN * 6), rs = []; for (let i = 0; i < RN; i++) rs.push([(R() - 0.5) * 90, R() * 22, 26 - R() * 70]); const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(rp, 3)); const rainM = new LineBasicMaterial({ color: '#f3f8fb', transparent: true, opacity: 0.5 }), rain = new LineSegments(rg, rainM); rain.frustumCulled = false; g.add(rain);

  const LAND = cpts([[D(6, 1), '#dcb27c'], [D(6, 20), '#b89a68'], [D(7, 15), '#a7ad6a'], [D(9, 20), '#a3b066'], [D(11, 5), '#bfae6c'], [D(12, 25), '#cbb079'], [D(2, 10), '#d8b480'], [D(4, 1), '#e0b67f']]);
  const SUNC = cpts([[D(6, 1), '#fff0cf'], [D(6, 16), '#e9f0f6'], [D(9, 15), '#f3f6f4'], [D(10, 10), '#fff3da'], [D(12, 20), '#ffe6bd'], [D(2, 10), '#fff0d2'], [D(5, 31), '#fff0cf']]);
  const SUNK = [[D(6, 1), 2.5], [D(6, 16), 1.25], [D(9, 10), 1.5], [D(10, 10), 2.2], [D(12, 20), 2.15], [D(3, 1), 2.4], [D(5, 31), 2.6]], FAR = [[D(6, 1), 190], [D(6, 20), 150], [D(9, 20), 210], [D(10, 15), 260], [D(12, 1), 170], [D(12, 24), 135], [D(1, 20), 150], [D(2, 20), 230], [D(5, 1), 185]];
  const sky = new Color(), c1 = new Color(), c2 = new Color(), ps = new Vector3(); let seen = -1, V0 = null, lastRain = 0, dNow = 0, lastPose = '';
  const setFields = (d) => { fields.forEach((f, i) => { trackC(PAD, clamp(d + f.o, 0, 364), c1); c2.copy(c1).offsetHSL((hash2(i, 1) - 0.5) * 0.02, 0, (hash2(i, 2) - 0.5) * 0.05); pads.setColorAt(i, c2); }); pads.instanceColor.needsUpdate = true; };
  const near = (d, list, a, b) => list.find((p) => d >= p - a && d <= p + b);

  function setDay(d) {
    const wet = Math.max(wetAt(d), rainAt(d) * 0.8);
    landM.color.copy(trackC(LAND, d)).multiplyScalar(1 - wet * 0.12); apronM.color.set('#d9b483').multiplyScalar(1 - wet * 0.3); setFields(d);
    canal.position.y = track([[D(6, 1), -0.5], [D(6, 26), -0.45], [D(7, 6), 0.12], [D(3, 25), 0.1], [D(4, 12), -0.5]], d); water.opacity = 1;
    padM.roughness = lerp(0.85, 0.3, smooth(D(6, 26), D(7, 6), d) * (1 - smooth(D(7, 22), D(8, 6), d)));
    // ploughing
    const pl = part(d, 'plough'), lanes = 9, u = pl * lanes, k = Math.min(lanes - 1, Math.floor(u)), f = u - k; uF.value = pl <= 0 ? -40 : pl >= 1 ? 40 : lerp(-20, 20, pl); uWet.value = wet;
    const show = pl > 0 && pl < 1; tr.g.visible = show; egg.visible = show; if (show) { const zz = k % 2 ? lerp(-9.5, 7.5, f) : lerp(7.5, -9.5, f), x = lerp(-20, 20, pl) + 0.8; tr.g.position.set(x, 0, zz); tr.g.rotation.y = k % 2 ? -Math.PI / 2 : Math.PI / 2; const s = zz * 1.4; tr.w.forEach((w, i) => { w.rotation.z = -(k % 2 ? s : -s) / (i < 2 ? 0.68 : 0.38); }); tr.rot.rotation.z = -s * 2; egg.position.set(x - 5, 0, k % 2 ? zz - 5 : zz + 2); }
    // the net house goes up
    const pp = part(d, 'posts'); house.visible = pp > 0; posts.forEach(([x, z, o], i) => { const s = tiny(smooth(o, o + 0.14, pp)); tmp.position.set(x, Hh / 2 * s, z); tmp.scale.set(1, Hh * s, 1); tmp.updateMatrix(); postMesh.setMatrixAt(i, tmp.matrix); }); tmp.scale.setScalar(1); postMesh.instanceMatrix.needsUpdate = true; rails.visible = pp >= 1; const nn = part(d, 'net'); bays.forEach((b, i) => { const s = seg01(nn, i * 0.17, i * 0.17 + 0.22); b.visible = s > 0; b.scale.z = tiny(s); }); sides.forEach((b, i) => { const s = seg01(nn, 0.66 + i * 0.09, 0.8 + i * 0.09); b.visible = s > 0; b.scale.y = tiny(s); }); roll.visible = nn > 0.9;
    // beds, film, drip
    const bd = part(d, 'beds'), dr = part(d, 'drip'); beds.forEach((b, i) => { const s = seg01(bd, i / 10, i / 10 + 0.3); b.visible = s > 0; b.scale.set(1, 0.4 + 0.6 * s, tiny(s * Lz)); }); films.forEach((b, i) => { const s = seg01(dr, 0.3 + i * 0.05, 0.6 + i * 0.05) * (1 - seg01(d, PLAN.clear2[1] - 2 + i * 0.4, PLAN.clear2[1] + 2 + i * 0.4)); b.visible = s > 0; b.scale.set(1, 1, tiny(s * Lz)); }); lines.forEach((b, i) => { const s = i < NB ? seg01(dr, i * 0.05, 0.3 + i * 0.05) : seg01(d, D(8, 24) + (i - NB) * 0.3, D(8, 27) + (i - NB) * 0.3) * (1 - seg01(d, D(4, 2), D(4, 5))); b.visible = s > 0; b.scale.set(1, 1, tiny(s * (Lz + 0.3))); });
    ridges.forEach((b, i) => { const s = seg01(d, D(8, 17) + i * 0.35, D(8, 20) + i * 0.35) * (1 - 0.65 * seg01(d, D(4, 4), D(5, 10))); b.visible = s > 0; b.scale.set(1, tiny(s), Lz + 0.8); });
    const dk = 1 - wet * 0.35; bedM.color.set('#9a5230').multiplyScalar(dk); const sn = part(d, 'sun') * (1 - seg01(d, D(5, 24), D(5, 28))); sheet.visible = sn > 0; sheet.scale.z = tiny(sn * Lz);
    GT.U.uG.value = track([[D(6, 1), 0.35], [D(6, 14), 0.4], [D(7, 20), 1.1], [D(10, 1), 1.35], [D(12, 1), 0.95], [D(3, 1), 0.5], [D(5, 31), 0.35]], d); GT.U.uRipe.value = track([[D(6, 1), 1], [D(6, 20), 0.5], [D(7, 10), 0], [D(10, 15), 0], [D(11, 25), 0.45], [D(2, 1), 0.9], [D(5, 31), 1]], d);
    // crops
    GG.U.uP.value = seg01(d, D(6, 16), D(6, 18)); GG.U.uG.value = track([[D(6, 18), 0.08], [D(7, 5), 0.4], [D(8, 5), 1.15]], d); GG.U.uC.value = seg01(d, D(8, 9), D(8, 13)); green.visible = d > D(6, 16) && d < D(8, 13);
    T.set(tomatoAt(d)); P.set(pepperAt(d)); C.set(chilliAt(d));
    // nursery: three batches of saplings
    const bt = [[D(6, 8), PLAN.plant1[0]], [D(7, 28), PLAN.fplant[0]], [D(10, 22), PLAN.plant2[0]]].find(([a, b]) => d >= a && d <= b + 1.5); GS.U.uG.value = bt ? 0.12 + 1.0 * seg01(d, bt[0] + 4, bt[1]) : 0.001; hoop.visible = d >= D(6, 8);
    pr1.visible = d >= PLAN.drip[1]; pr2.visible = d >= D(8, 27) && d < D(4, 4);
    // picking days
    const p1 = near(d, PICK1, 0.6, 1.2), p2 = near(d, PICK2, 0.6, 1.2), pk = p1 ?? p2, q = pk == null ? -1 : (d - pk + 0.6) / 1.8; cT.visible = p1 != null && q < 0.72; cP.visible = p2 != null && q < 0.72;
    idle.visible = !cT.visible && !cP.visible && d > PLAN.plant1[1]; van.g.visible = pk != null; if (pk != null) { const x = q < 0.35 ? lerp(-60, -8.6, smooth(0, 0.35, q)) : q < 0.72 ? -8.6 : lerp(-8.6, 80, Math.pow((q - 0.72) / 0.28, 1.6)); van.g.position.set(x, 0, 12.6); van.wh.forEach((w) => { w.rotation.z = -x / 0.36; }); }
    // red chillies spread out to dry
    const dv = [D(1, 7), D(2, 5), D(3, 7)]; dry.forEach(([q0, m], i) => { const s = Math.max(seg01(d, dv[0] + i * 0.8, dv[0] + 1.2 + i * 0.8) * (1 - seg01(d, D(1, 26) + i, D(1, 28) + i)), seg01(d, dv[1] + i * 0.8, dv[1] + 1.2 + i * 0.8) * (1 - seg01(d, D(2, 25) + i, D(2, 27) + i)), seg01(d, dv[2] + i * 0.8, dv[2] + 1.2 + i * 0.8) * (1 - seg01(d, D(3, 24) + i, D(3, 26) + i))); q0.visible = s > 0; m.scale.set(2.75 * (0.4 + 0.6 * s), 1.65 * (0.4 + 0.6 * s), 1); }); rake.g.visible = dry[0][0].visible;
    // people
    const row = (i, r) => { const l = i % 2 ? 1 - (r % 1) : r % 1; return lerp(6.6, -7, l); }; let mode = 'none', prog = 0; const visit = d >= PLAN.soil - 1.5 && d <= PLAN.soil + 1.5 ? 'soil' : (d > PLAN.drip[1] && Math.abs(((d + 4) % 10) - 5) < 1.6 && d < D(3, 28)) ? 'visit' : '';
    if (pp > 0 && pp < 1) { mode = 'build'; prog = pp; } else if (bd > 0 && dr < 1) { mode = 'bed'; prog = (bd + dr) / 2; } else for (const k2 of ['plant1', 'plant2', 'fplant']) { const v = part(d, k2); if (v > 0 && v < 1) { mode = k2; prog = v; } } const pf = near(d, PICKF, 1.2, 1.8); if (mode === 'none' && pk != null) { mode = 'pick'; prog = clamp(q, 0, 1); } if (mode === 'none' && pf != null) { mode = 'pickf'; prog = (d - pf + 1.2) / 3; } if (mode === 'none' && visit) mode = visit;
    folk.forEach((p, i) => { let x = 0, z = 0, ry = Math.PI, pose = POSE.stand, on = true; if (mode === 'build') { x = lerp(X0, X1, ((i * 0.27 + prog) % 1)); z = lerp(Z0, Z1, (i * 0.35 + 0.1) % 1); pose = POSE.carry; ry = i * 1.7; } else if (mode === 'bed') { x = bx((i * 2 + Math.floor(prog * 3)) % NB) + 1; z = lerp(6, -6, (prog * 2 + i * 0.3) % 1); pose = POSE.plant; ry = -Math.PI / 2; } else if (mode === 'plant1' || mode === 'plant2') { x = bx(Math.min(NB - 1, Math.floor(prog * NB) + (i % 2))) + (i < 2 ? 1.02 : -1.02); z = row(Math.floor(prog * NB), prog * NB) + i * 1.3; pose = POSE.plant; ry = i < 2 ? -Math.PI / 2 : Math.PI / 2; } else if (mode === 'fplant') { x = fx(Math.min(NF - 1, Math.floor(prog * NF))) + 0.68 + (i % 2) * 1.4; z = row(Math.floor(prog * NF), prog * NF) + i * 1.3; pose = POSE.plant; ry = -Math.PI / 2; } else if (mode === 'pick') { x = bx(1 + i * 2) + 1.02; z = lerp(5.5, 1, prog) - i * 0.8; pose = POSE.pick; ry = -Math.PI / 2; } else if (mode === 'pickf') { x = fx(2 + i * 3) + 0.7; z = lerp(6.5, 0, clamp(prog, 0, 1)) - i * 0.7; pose = POSE.pick; ry = -Math.PI / 2; } else if (mode === 'visit' && i === 0) { x = d > D(9, 4) && Math.floor(d / 10) % 2 ? fx(6) + 0.7 : bx(5) + 1.0; z = 8.4; ry = Math.PI * 0.9; } else if (mode === 'soil' && i < 2) { x = -9 + i * 1.3; z = 4 - i * 0.6; ry = i ? -1.9 : 1.2; pose = i ? POSE.stand : POSE.plant; } else on = false; p.g.visible = on; if (on) { p.g.position.set(x, 0, z); p.g.rotation.y = ry; p.set(pose); } });
    adv.g.visible = !!visit && (mode === 'visit' || mode === 'soil'); if (adv.g.visible) { adv.set(POSE.write); if (visit === 'soil') { adv.g.position.set(-7.4, 0, 5.4); adv.g.rotation.y = -2.3; } else { const f2 = d > D(9, 4) && Math.floor(d / 10) % 2; adv.g.position.set((f2 ? fx(6) : bx(5)) + (f2 ? 0.7 : 1.0) - 0.9, 0, 8.9); adv.g.rotation.y = Math.PI * 0.75; } }
  }

  const model = {
    group: g, raw: true, spin: 0, clamp: 0.3, still: true, cast: 38, near: 1, far: 420, envI: 0.55, fog: ['#f3d9a4', 40, 200], sun: [-26, 34, 20],
    // The skyline goes under the last line of text, the farm between it and the calendar.
    fit(cam, aspect, v) {
      const W = v.rect.width, H = v.rect.height, copy = document.querySelector('.hero-copy'), dock = document.querySelector('.dock');
      const tb = copy ? copy.getBoundingClientRect().bottom - v.rect.top : H * 0.4, db = dock ? dock.offsetHeight : 90, room = H - db - tb, nar = W < 760 || W / room < 1.7;
      const land = Math.min(room - H * (nar ? 0.055 : 0.045), nar ? W * 0.92 : 1e4), tall = clamp((land / W - 0.6) / 0.35, 0, 1), th = MathUtils.degToRad(nar ? lerp(23, 32, tall) : 13.5);
      palms.scale.setScalar(nar ? 0.55 : 1); palms.position.set(nar ? 8 : 0, 0, nar ? -6 : 0);
      const by = -1 + 2 * (db + 6) / H, hy = -1 + 2 * (db + land) / H, G = Math.max(0.22, hy - by), t = Math.tan(th) / (G * (nar ? 0.6 : 0.54)), s = hy - Math.tan(th) / t, zf = nar ? 13.2 : 14;
      const cx = nar ? -1.4 : 5.4, hw = nar ? 17 : 28.5; let Dd = 20; const hit = (D0) => (zf * Math.sin(th)) / ((D0 - zf * Math.cos(th)) * t) <= s - by && hw / ((D0 - 2 * Math.cos(th)) * t * aspect) <= 0.985; while (!hit(Dd) && Dd < 160) Dd += 0.5;
      cam.fov = MathUtils.radToDeg(Math.atan(t) * 2); cam.aspect = aspect; cam.position.set(cx, Dd * Math.sin(th), Dd * Math.cos(th)); cam.lookAt(cx, 0, 0); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = -s; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); V0 = { Dd }; seen = -1;
    },
    update(t, dt, v, reduce) {
      const d = +el.dataset.day || 0; dNow = d; uTime.value = reduce ? 0 : t;
      if (d !== seen) { seen = d; setDay(d); model.dirty = true; sky.set(ADUNU.sky || '#f3d9a4'); v.scene.fog.color.copy(sky); v.scene.fog.near = V0.Dd + 6; v.scene.fog.far = track(FAR, d) + V0.Dd * 0.6; const rn = rainAt(d); v.key.color.copy(trackC(SUNC, d)); v.key.intensity = track(SUNK, d) * (1 - rn * 0.55); v.hemi.intensity = lerp(0.95, 1.25, rn); v.key.position.set(-26, track([[D(6, 1), 40], [D(12, 22), 25], [D(5, 31), 40]], d), 22); hillM.color.copy(sky).lerp(c1.set('#5f7f86'), 0.34); sun.material.opacity = clamp(track([[D(6, 1), 0.95], [D(6, 14), 0.15], [D(9, 10), 0.3], [D(10, 10), 0.8], [D(5, 31), 0.95]], d) - rn, 0, 1); sun.position.set(130, track([[D(6, 1), 60], [D(12, 22), 34], [D(5, 31), 60]], d), -225); const cc = track([[D(6, 1), 0.15], [D(6, 14), 0.95], [D(9, 25), 0.95], [D(10, 20), 0.6], [D(12, 10), 0.25], [D(3, 1), 0.12], [D(5, 31), 0.2]], d); lastRain = rn; clouds.forEach((s, i) => { s.material.opacity = cc * 0.9; s.material.color.set('#ffffff').lerp(c1.set('#7f929c'), rn * 0.75 + 0.1); s.visible = !(v.rect.width < 760); }); }
      if (!reduce) clouds.forEach((s, i) => { s.position.x = ((s.userData.x + t * 0.6 + 60) % 300) - 60; });
      rain.visible = lastRain > 0.05; if (rain.visible) { const n = Math.floor(RN * clamp(lastRain * 1.2, 0, 1)); for (let i = 0; i < n; i++) { const [x, y, z] = rs[i], yy = ((y - (reduce ? 0 : t * 19)) % 22 + 22) % 22, o = i * 6; rp[o] = x; rp[o + 1] = yy; rp[o + 2] = z; rp[o + 3] = x + 0.09; rp[o + 4] = yy + 0.75; rp[o + 5] = z; } rg.setDrawRange(0, n * 2); rg.attributes.position.needsUpdate = true; rainM.opacity = 0.28 + lastRain * 0.3; }
      lampM.color.set(Math.sin(t * 3) > 0.2 ? '#ff4a26' : '#7a1c10');
      if (!reduce) { adv.head.rotation.y = Math.sin(t * 0.6) * 0.3; rake.g.position.x = 9.5 + Math.sin(t * 0.35) * 3.4; folk.forEach((p, i) => { p.body.rotation.y = Math.sin(t * 0.9 + i * 2) * 0.07; }); }
      return false;
    },
  };
  new ResizeObserver(() => { model.refit = true; dispatchEvent(new Event('resize')); }).observe(document.querySelector('.hero-copy')); document.fonts?.ready.then(() => { model.refit = true; dispatchEvent(new Event('resize')); });
  return model;
}

/* ---------- clock two: one day in the soil ---------- */

/* Moisture near the roots, in per cent, at hour h. The drip runs from 6:00 to
   6:40 and again at 16:30 for 20 minutes. Between them the plant drinks. */
const MOIST = [[0, 21.5], [6, 19], [6.7, 31], [8, 30], [10, 27.5], [12, 24], [14, 20.5], [16.5, 18], [16.9, 25], [18, 24.4], [20, 23.8], [24, 23]];
ADUNU.moist = (h) => track(MOIST, h);
function soilView(M, el) {
  const g = new Group(), R = rng(5), W = 9, Dp = 4.2, H = 4.6;
  const uW = { value: 0.5 }, uR = { value: 1.2 }, uH = { value: 0 };
  const grit = canvasNoise(256, 95, 255, 11, 13); grit.repeat.set(1, 1);
  // the cut face: layers of soil, with the wet bulb under the dripper
  const face = std('#ffffff', 0.98, 0, { map: grit });
  face.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uWt: uW, uRd: uR }); s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = (modelMatrix * vec4(position, 1.0)).xyz;').replace('vL = (modelMatrix', 'vL = (mat4(1.0)'); s.fragmentShader = `uniform float uWt, uRd; varying vec3 vL;
    float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n` + s.fragmentShader.replace('#include <map_fragment>', `
    { vec2 p = vec2(vL.x + vL.z * 0.8, vL.y); float n = ns(p * 5.0) * 0.5 + ns(p * 13.0) * 0.3 + ns(p * 31.0) * 0.2, e = (ns(vec2(p.x * 1.1, 3.0)) - 0.5) * 0.45;
      vec3 top = vec3(0.44, 0.19, 0.085), mid = vec3(0.62, 0.27, 0.11), low = vec3(0.60, 0.36, 0.17);
      vec3 c = mix(top, mid, smoothstep(-0.95 + e, -1.35 + e, p.y)); c = mix(c, low, smoothstep(-2.75 + e, -3.3 + e, p.y));
      float peb = smoothstep(0.76, 0.84, ns(p * vec2(6.5, 9.0) + 11.0)) * smoothstep(-2.4, -3.4, p.y); c = mix(c, vec3(0.70, 0.50, 0.30), peb * 0.6);
      c *= 0.55 + 0.75 * n;
      vec2 q = vec2(vL.x + 0.12, (vL.y + 0.12) * 0.78); float d = length(q) + (ns(p * 2.6) - 0.5) * 0.42 + (ns(p * 9.0) - 0.5) * 0.12;
      float wet = smoothstep(uRd + 0.16, uRd - 0.2, d) * smoothstep(4.3, 3.0, abs(vL.x));
      float rim = smoothstep(0.16, 0.0, abs(d - uRd)) * 0.5;
      c *= mix(vec3(1.0), vec3(0.17, 0.19, 0.27), wet * (0.35 + 0.65 * uWt)); c *= 1.0 - rim * uWt * 0.2;
      diffuseColor.rgb *= c; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.95;'); };
  const blk = new Mesh(new BoxGeometry(W, H, Dp, 1, 1, 1), face); blk.geometry.translate(0, -H / 2 - 0.02, 0); g.add(blk);
  const topM = std('#a65a35', 1, 0, { map: canvasNoise(256, 150, 255, 12, 7) }), bed = (() => { const p = new PlaneGeometry(W, Dp, 60, 24); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, 0.26 * smooth(2.6, 1.7, Math.abs(x)) + (fbm(x * 3, z * 3) - 0.5) * 0.06 - (Math.abs(z) > Dp / 2 - 0.01 || Math.abs(x) > W / 2 - 0.01 ? 0 : 0)); } p.computeVertexNormals(); return new Mesh(p, topM); })(); bed.receiveShadow = true; g.add(bed);
  const lip = new Shape(); lip.moveTo(-W / 2, -0.05); for (let i = 0; i <= 60; i++) { const x = -W / 2 + W * i / 60; lip.lineTo(x, 0.26 * smooth(2.6, 1.7, Math.abs(x)) + (fbm(x * 3, Dp / 2 * 3) - 0.5) * 0.06); } lip.lineTo(W / 2, -0.05); const lm = new Mesh(new ShapeGeometry(lip), face); lm.position.z = Dp / 2; g.add(lm);
  // mulch film turned back at the front so the dripper shows
  const film = (() => { const p = new PlaneGeometry(4.5, 2.7, 40, 14); p.rotateX(-Math.PI / 2); const a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), f = smooth(0.75, 1.35, z); a.setY(i, 0.305 * smooth(2.65, 1.7, Math.abs(x)) + 0.02 + f * f * 0.32 + (fbm(x * 4, z * 4) - 0.5) * 0.035); a.setZ(i, z - f * f * 0.35); } p.computeVertexNormals(); return new Mesh(p, std('#cdd3d4', 0.28, 0.5, { side: DoubleSide })); })(); film.position.z = -0.72; film.castShadow = film.receiveShadow = true; g.add(film);
  // the drip line and its dripper
  const line = cyl(0.075, 0.075, W + 0.6, M.black, 0, 0.37, 1.45, 14); line.rotation.z = Math.PI / 2; g.add(line); g.add(cyl(0.11, 0.11, 0.3, M.net, -0.12, 0.37, 1.45, 16).rotateZ(Math.PI / 2)); for (const x of [-3.4, 3.2]) g.add(cyl(0.11, 0.11, 0.3, M.net, x, 0.37, 1.45, 16).rotateZ(Math.PI / 2));
  const dropM = std('#bfe6f4', 0.05, 0, { transparent: true, opacity: 0.9, emissive: '#7fc4de', emissiveIntensity: 0.25 }), drops = [0, 1, 2].map(() => { const b = ball(0.05, dropM, -0.12, 0, 1.62, 12); b.scale.y = 1.4; g.add(b); return b; });
  const pool = new Mesh(CircleGeo(0.34), std('#5b2f1c', 0.12, 0, { transparent: true, opacity: 0.85 })); pool.rotation.x = -Math.PI / 2; pool.position.set(-0.12, 0.262, 1.68); pool.scale.y = 0.6; g.add(pool);
  // the plant: two crops, chosen by the calendar
  const mkP = (kind, x, z, s) => { const c = CROPS[kind], q = crop(kind, [{ x: 0, z: 0, ord: 0 }], { ...c, fruit: c.fruit(), n: c.n + (kind === 'tomato' ? 7 : 3) }); q.g.position.set(x, 0.28, z); q.g.scale.setScalar(s); g.add(q.g); return q; };
  const tom = [mkP('tomato', 0.1, 0.5, 2.0), mkP('tomato', -3.1, -0.2, 1.9), mkP('tomato', 3.2, -0.1, 1.9)], cap = [mkP('capsicum', 0.1, 0.5, 2.7), mkP('capsicum', -2.6, -0.1, 2.5), mkP('capsicum', 2.8, 0.0, 2.5)];
  // roots on the cut face, drawn as they grow
  const rootM = std('#efdcb8', 0.8), tw = [], grow = (p, a, len, r, depth, t0) => { const pts = [p.clone()]; let q = p.clone(), an = a; const n = 7; for (let i = 0; i < n; i++) { an += (R() - 0.5) * 0.55; an = lerp(an, 0, 0.06); q = q.clone().add(V(Math.sin(an) * len / n, -Math.cos(an) * len / n, (R() - 0.35) * 0.02)); pts.push(q); } const G = new TubeGeometry(new CatmullRomCurve3(pts), n * 3, r, 5); const ps = G.attributes.position; for (let i = 0; i < ps.count; i++) { const ring = Math.floor(i / 6) / (n * 3), c = pts[Math.min(n, Math.round(ring * n))]; ps.setXYZ(i, lerp(ps.getX(i), c.x, ring * 0.0), ps.getY(i), Math.max(ps.getZ(i), Dp / 2 + 0.005)); } const m = new Mesh(G, rootM); g.add(m); const dur = 0.16 + 0.1 * (3 - depth); tw.push({ m, t0, t1: Math.min(1, t0 + dur), n: G.index.count }); if (depth > 0) for (let i = 2; i <= n; i += depth > 1 ? 1 : 2) { const s = R() < 0.5 ? -1 : 1; grow(pts[i], an + s * (0.6 + R() * 0.6), len * (0.34 + R() * 0.24), r * 0.6, depth - 1, lerp(t0, t0 + dur, i / n)); } };
  const zf = Dp / 2 + 0.02; grow(V(0.1, 0.24, zf), 0.05, 2.9, 0.036, 2, 0); for (const [a, l] of [[-0.75, 2.2], [0.7, 2.3], [-1.15, 1.8], [1.2, 1.9], [-0.35, 2.4], [0.38, 2.3]]) grow(V(0.1 + a * 0.05, 0.2, zf), a, l, 0.026, 2, 0.02 + R() * 0.12);
  // the sensor: a white probe pushed into the root zone
  const sen = new Group(); sen.add(cyl(0.1, 0.1, 2.6, M.white, 0, 0.35, 0, 18), cyl(0.1, 0.01, 0.24, M.steel, 0, -1.07, 0, 18), box(0.62, 0.82, 0.3, M.white, 0, 1.9, 0)); for (const y of [-0.2, -0.75]) sen.add(cyl(0.106, 0.106, 0.16, M.net, 0, y, 0, 18)); const pn = box(1.05, 0.05, 0.75, M.panel, 0, 2.5, 0); pn.rotation.x = 0.45; sen.add(pn); const scr = document.createElement('canvas'); scr.width = 256; scr.height = 256; const sct = new CanvasTexture(scr); sct.colorSpace = SRGBColorSpace; const sm = new Mesh(new PlaneGeometry(0.5, 0.5), new MeshBasicMaterial({ map: sct, toneMapped: false })); sm.position.set(0, 1.98, 0.156); sen.add(sm); sen.position.set(1.52, 0.1, Dp / 2 - 0.02); shade(sen); g.add(sen);
  let shownV = ''; const write = (m) => { const s = String(Math.round(m)); if (s === shownV) return; shownV = s; const c = scr.getContext('2d'); c.fillStyle = m < 20 ? '#d8310f' : '#0b3b2d'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `150px ${FACE}`; c.fillText(s, 128, 128); c.font = `600 34px ${BODY}`; c.fillText('% water', 128, 218); sct.needsUpdate = true; };
  // an earthworm, because good soil has one
  const wm = new Mesh(new TubeGeometry(new CatmullRomCurve3([V(-2.6, -1.05, zf), V(-2.42, -0.95, zf), V(-2.2, -1.08, zf), V(-1.98, -0.98, zf), V(-1.8, -1.1, zf)]), 24, 0.05, 8), std('#d98a78', 0.4)); g.add(wm);
  shade(blk); const sun = haloSprite('#ffe9a8', 1); sun.scale.setScalar(3.4); g.add(sun); let seen = '';
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.4, still: true, cast: 9, fov: 24, far: 90, envI: 0.6,
    fit(cam, aspect, v) { const nar = v.rect.width < 760 && aspect > 1.1, t = Math.tan(MathUtils.degToRad(12)), d = Math.max((nar ? 4.35 : 5.25) / t, 4.9 / (t * aspect)); cam.fov = 24; cam.aspect = aspect; cam.position.set(0, 0.1 + d * 0.2, d * 0.98); cam.lookAt(0, nar ? 0.45 : -0.1, 0); cam.updateProjectionMatrix(); },
    update(t, dt, v, reduce) {
      const d = +el.dataset.day || 0, h = +el.dataset.hour || 6, k = d + '|' + h; uTime.value = reduce ? 0 : t;
      if (k !== seen) {
        seen = k; model.dirty = true; const a = tomatoAt(d), b = pepperAt(d), useT = d < PLAN.clear1[1], s = useT ? a : b, live = s.planted > 0 && s.cleared < 1; tom.forEach((q) => { q.set(a); q.g.visible = useT && live; }); cap.forEach((q) => { q.set(b); q.g.visible = !useT && live; });
        const rg = live ? clamp((s.size - 0.1) / 0.9, 0.04, 1) : 0; tw.forEach((o) => { const f = seg01(rg, o.t0, o.t1); o.m.visible = f > 0; o.m.geometry.setDrawRange(0, Math.floor(o.n * f / 30) * 30); });
        const m = ADUNU.moist(h), since = h < 6 ? 13 : h < 16.5 ? h - 6 : h - 16.5, sp = h >= 16.5 ? 1.35 : 1; uR.value = h < 6 ? 1.55 : 0.2 + 2.1 * Math.min(1, Math.pow(Math.min(since, 6) / 3.4, 0.45)) * (h >= 16.5 ? 1 : 1) + (sp - 1) * 0.6; uW.value = clamp((m - 15) / 15, 0.12, 1); write(m); topM.color.set('#a65a35');
        const on = (h >= 6 && h <= 6.7) || (h >= 16.5 && h <= 16.9); model.on = on; pool.visible = on || (since < 1.2 && h > 6);
        const u = (h - 5.5) / 13, up = Math.sin(clamp(u, 0, 1) * Math.PI); v.key.position.set(lerp(-13, 13, clamp(u, 0, 1)), 1.6 + up * 11, 7); v.key.intensity = 0.25 + 2.3 * smooth(0, 0.5, up); v.key.color.set('#ffb877').lerp(new Color('#fff4e2'), smooth(0.1, 0.65, up)); v.hemi.intensity = 0.5 + 0.55 * up; v.scene.environmentIntensity = 0.3 + 0.4 * up; sun.visible = u > 0 && u < 1; sun.position.set(lerp(-3.9, 3.9, u), 1.6 + up * 2.6, -3);
      }
      drops.forEach((b, i) => { b.visible = !!model.on; const f = reduce ? 0.3 + i * 0.3 : (t * 1.5 + i / 3) % 1; b.position.y = 0.5 - f * f * 0.26; b.position.z = 1.56 + f * 0.1; b.scale.setScalar(0.5 + 0.5 * f); });
      if (!reduce) wm.position.x = Math.sin(t * 0.5) * 0.06;
      return false;
    },
  };
  return model;
}

/* ---------- clock three: two weeks of a leaf disease, three futures ---------- */

const NX = 10, NZ = 6, SICK = (() => { const R = rng(77), l = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const dx = i - 2.2, dz = j - 3.1, wind = 1 - 0.32 * Math.max(0, dx / (Math.hypot(dx, dz) + 0.01)); l.push({ i, j, t: Math.max(0, Math.hypot(dx, dz * 1.15) * 2.5 * wind + (R() - 0.35) * 1.9) }); } l[3 * NX + 2].t = 0; return l; })();
// what one plant looks like on day d when somebody looks on day `visit`
const sickOf = (p, d, visit) => { if (p.t > visit + 0.5) return { s: 0, gone: 0 }; const cut = Math.min(d, visit + 0.6), s = clamp((cut - p.t) / 4.2, 0, 1); return { s, gone: d >= visit ? smooth(visit, visit + 1.2, d) : 0 }; };
ADUNU.lost = (d, visit) => SICK.reduce((n, p) => { const q = sickOf(p, d, visit); return n + (q.gone > 0.5 || q.s > 0.12 ? 1 : 0); }, 0);
ADUNU.plants = NX * NZ;
function spotView(M, el) {
  const g = new Group(), R = rng(3), sx = 1.02, sz = 1.32; const soil = new Mesh(new PlaneGeometry(40, 30), std('#a65f3c', 1, 0, { map: (() => { const t = canvasNoise(256, 130, 255, 12, 17); t.repeat.set(7, 5); return t; })() })); soil.rotation.x = -Math.PI / 2; soil.receiveShadow = true; g.add(soil);
  const rs = new Shape(); rs.moveTo(-0.5, 0); rs.quadraticCurveTo(-0.2, 0.2, 0, 0.21); rs.quadraticCurveTo(0.2, 0.2, 0.5, 0); const rm = std('#b06a44', 1, 0, { map: canvasNoise(128, 140, 255, 6, 4) }); for (let j = -6; j <= NZ + 1; j++) { const b = new Mesh(new ExtrudeGeometry(rs, { depth: 40, bevelEnabled: false }), rm); b.rotation.y = Math.PI / 2; b.position.set(-20, 0, (j - (NZ - 1) / 2) * sz); b.receiveShadow = true; g.add(b); const l = cyl(0.025, 0.025, 40, M.black, 0, 0.21, (j - (NZ - 1) / 2) * sz + 0.14, 6); l.rotation.z = Math.PI / 2; g.add(l); }
  const mat = std('#ffffff', 0.62, 0, { vertexColors: true, side: DoubleSide }), at = SICK.map((p) => ({ p: [(p.i - (NX - 1) / 2) * sx + (R() - 0.5) * 0.08, 0.17, (p.j - (NZ - 1) / 2) * sz + (R() - 0.5) * 0.08], ry: R() * 6.28, s: 0.95 + R() * 0.18 }));
  // leaves turn from green to yellow to brown, the lowest first
  const geo = plantOf('sick').clone(), sick = new Float32Array(at.length); geo.setAttribute('aS', new InstancedBufferAttribute(sick, 1)); const wind = uTime, vert = (s) => { s.uniforms.uTime = wind; s.vertexShader = 'attribute float aS; uniform float uTime; varying float vS; varying float vH; varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; vS = aS; vH = position.y / 0.95; vP = position; float dr = smoothstep(0.35, 1.0, aS); transformed.y *= 1.0 - dr * 0.4; transformed.xz *= 1.0 - dr * 0.18; transformed.y -= dr * 0.22 * dot(position.xz, position.xz) * 2.0; transformed.xz += sin(uTime * 1.5 + instanceMatrix[3].x + instanceMatrix[3].z) * 0.018 * position.y;`); };
  mat.onBeforeCompile = (s) => { vert(s); s.fragmentShader = 'varying float vS; varying float vH; varying vec3 vP;\nfloat hh3(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float lum = diffuseColor.r; vec3 ok = mix(vec3(0.035, 0.13, 0.025), vec3(0.17, 0.42, 0.06), clamp(vH * 0.8 + 0.1, 0.0, 1.0));
      float k = clamp(vS * 1.9 - vH * 0.9, 0.0, 1.0); vec3 c = mix(ok, vec3(0.80, 0.62, 0.05), smoothstep(0.0, 0.5, k)); c = mix(c, vec3(0.26, 0.12, 0.04), smoothstep(0.55, 1.0, k));
      float sp = step(1.0 - 0.34 * smoothstep(0.02, 0.4, vS), hh3(floor(vP * 26.0))); c = mix(c, vec3(0.17, 0.07, 0.03), sp * 0.8); diffuseColor.rgb = c * lum; }`); };
  mat.customProgramCacheKey = () => 'sick'; const pl = inst(geo, mat, at.map((o) => ({ p: o.p, s: o.s, r: [0, o.ry, 0] }))); const dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }); dm.onBeforeCompile = vert; dm.customProgramCacheKey = () => 'sickd'; pl.customDepthMaterial = dm; g.add(pl);
  const pods = [], rp = rng(12); at.forEach((o) => hang(rp, low ? 4 : 8, 0.43, 0.4, 0.8).forEach((q) => pods.push({ b: o, q, r: rp() }))); const podM = inst(chilliGeo(), std('#ffffff', 0.28), pods.map((o) => ({ p: [0, 0, 0], s: 1, c: '#ffffff' })), false); g.add(podM);
  const edge = growInst(plantOf('chilli'), growMat(leafMat(), {}), (() => { const l = [], q = rng(8); for (let j = -6; j <= NZ + 1; j++) for (let i = -8; i < NX + 8; i++) if (i < 0 || i >= NX || j < 0 || j >= NZ) l.push({ p: [(i - (NX - 1) / 2) * sx, 0.17, (j - (NZ - 1) / 2) * sz], ry: q() * 6, r: q(), s: 0.95 + q() * 0.15 }); return l; })()); g.add(edge);
  // where a sick plant was pulled out, a small flag
  const holes = inst(new CircleGeometry(0.34, 20), std('#4d2616', 1), at.map((o) => ({ p: o.p, s: 1 })), false), flagP = inst(new CylinderGeometry(0.014, 0.014, 0.62, 5), M.bamboo, at.map((o) => ({ p: o.p, s: 1 }))), fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.27, -0.09, 0, 0, -0.19, 0]), 3)); fg.computeVertexNormals(); const flags = inst(fg, std('#d8310f', 0.7, 0, { side: DoubleSide }), at.map((o) => ({ p: o.p, s: 1 }))); g.add(holes, flagP, flags);
  const adv = person(ADVISER), pad = box(0.2, 0.28, 0.02, M.white, 0.02, 1.13, 0.33); pad.rotation.x = -0.9; adv.g.add(pad); adv.set(POSE.write); g.add(shade(adv.g)); const fm = person(FOLK[1]); fm.set(POSE.phone); g.add(shade(fm.g));
  let seen = ''; const m4 = tmp;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.35, still: true, cast: 9, sun: [-6, 9, 4], fov: 26, far: 90, envI: 0.55,
    fit(cam, aspect, v) { const t = Math.tan(MathUtils.degToRad(13)), d = Math.max(4.0 / t, 5.35 / (t * aspect)); cam.fov = 26; cam.aspect = aspect; const e = MathUtils.degToRad(aspect < 1 ? 48 : 38); cam.position.set(0, d * Math.sin(e), d * Math.cos(e)); cam.lookAt(0, 0.25, 0.1); cam.updateProjectionMatrix(); const c = new Color(getComputedStyle(el).getPropertyValue('--soil').trim() || '#c98a5f'); v.scene.fog = null; v.scene.background = c; },
    update(t, dt, v, reduce) {
      const d = +el.dataset.d || 0, vis = +(el.dataset.visit ?? 99), k = d + '|' + vis; uTime.value = reduce ? 0 : t;
      if (k !== seen) {
        seen = k; model.dirty = true; SICK.forEach((p, i) => { const q = sickOf(p, d, vis), o = at[i], up = 1 - q.gone; sick[i] = q.s; m4.position.set(o.p[0], o.p[1] + q.gone * 0.5, o.p[2]); m4.rotation.set(q.gone * 0.9, o.ry, 0); m4.scale.setScalar(tiny(o.s * up)); m4.updateMatrix(); pl.setMatrixAt(i, m4.matrix); const f = q.gone; m4.rotation.set(-Math.PI / 2, 0, 0); m4.position.set(o.p[0], 0.225, o.p[2]); m4.scale.setScalar(tiny(f)); m4.updateMatrix(); holes.setMatrixAt(i, m4.matrix); m4.rotation.set(0, 0, 0); m4.position.set(o.p[0], 0.2 + 0.3 * f, o.p[2]); m4.scale.setScalar(tiny(f)); m4.updateMatrix(); flagP.setMatrixAt(i, m4.matrix); m4.position.y = 0.2 + 0.6 * f; m4.updateMatrix(); flags.setMatrixAt(i, m4.matrix); });
        const c = new Color(); pods.forEach((o, i) => { const idx = at.indexOf(o.b), q = sickOf(SICK[idx], d, vis), dr = smooth(0.35, 1, q.s), s = (1 - q.gone) * (1 - 0.8 * smooth(0.55, 0.95, q.s) * (o.r < 0.8 ? 1 : 0)); m4.rotation.set(0, i, 0); m4.position.set(o.b.p[0] + o.q[0], o.b.p[1] + o.q[1] * (1 - dr * 0.45), o.b.p[2] + o.q[2]); m4.scale.setScalar(tiny(s * 1.15)); m4.updateMatrix(); podM.setMatrixAt(i, m4.matrix); podM.setColorAt(i, c.set(o.r < 0.45 ? '#c9190b' : o.r < 0.6 ? '#b85a1c' : '#3f8a2a')); });
        m4.rotation.set(0, 0, 0); m4.scale.setScalar(1); geo.attributes.aS.needsUpdate = true; [pl, holes, flagP, flags, podM].forEach((q) => { q.instanceMatrix.needsUpdate = true; }); podM.instanceColor.needsUpdate = true; pl.geometry.attributes.aS.needsUpdate = true;
        const on = vis < 20 && d >= vis - 0.6 && d <= vis + 2.4; adv.g.visible = fm.g.visible = on; if (on) { const x = (2.2 - (NX - 1) / 2) * sx, z = (3 - (NZ - 1) / 2) * sz; adv.g.position.set(x + 0.62 + clamp(d - vis, 0, 2) * 0.7, 0, z + 0.62); adv.g.rotation.y = -2.2; fm.g.position.set(x - 0.75 + clamp(d - vis, 0, 2) * 0.7, 0, z + 0.7); fm.g.rotation.y = 1.9; }
      }
      return false;
    },
  };
  return model;
}

/* ---------- clock four: from the plant to the bank, in two days ---------- */

/* One long strip. The camera follows the crates: the field edge, the grading
   table, the scale, the road at night, the buyer's floor, the phone. */
const STOPS = [[5.5, 0], [8.4, 0], [8.8, 9], [10.4, 9], [10.8, 17], [12.6, 17], [13.2, 24], [17.2, 24], [18.6, 34], [28, 62], [29.4, 70], [33, 70], [35, 82], [59, 82]];
const SKYH = cpts([[5.5, '#f3b98a'], [7, '#bfdcea'], [12, '#a9d4ea'], [16.5, '#c4dbe2'], [18, '#f0a06a'], [18.9, '#6a5a80'], [20, '#1b2440'], [27.5, '#1b2440'], [29.2, '#d98a6c'], [31, '#bfdcea'], [36, '#a9d4ea'], [41, '#c4dbe2'], [42, '#f0a06a'], [43, '#6a5a80'], [44, '#1b2440'], [51.5, '#1b2440'], [53.2, '#e7a583'], [55, '#bfdcea'], [59, '#a9d4ea']]);
const GNDH = (h) => { const k = h % 24, u = smooth(5.2, 7.5, k) * (1 - smooth(17, 19.2, k)); return u; };
function tripView(M, el) {
  const g = new Group(), R = rng(21), grain = canvasNoise(256, 170, 255, 9, 3); grain.repeat.set(50, 8);
  const gm = std('#d2a873', 1, 0, { map: grain }), gr = new Mesh(new PlaneGeometry(260, 60), gm); gr.rotation.x = -Math.PI / 2; gr.position.set(42, 0, -16); gr.receiveShadow = true; g.add(gr);
  const road = new Mesh(new PlaneGeometry(260, 3.4), std('#6d6a66', 0.95, 0, { map: grain })); road.rotation.x = -Math.PI / 2; road.position.set(42, 0.015, 1.9); road.receiveShadow = true; g.add(road); const dashes = []; for (let i = 0; i < 60; i++) dashes.push({ p: [26 + i * 2, 0.03, 1.9], s: [1, 0.01, 0.1] }); g.add(inst(new BoxGeometry(1, 1, 1), M.white, dashes, false));
  // paddies, trees and low hills behind
  const back = []; for (let i = 0; i < 42; i++) for (let j = 0; j < 3; j++) back.push({ p: [-40 + i * 5.2 + (j % 2) * 2, 0.02, -13 - j * 7.5], s: [4.8, 0.05, 6.9], c: tint(j ? '#7ea04a' : '#8fae55', 0.07, R) }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), back, false)); const bsh = []; for (let i = 0; i < 46; i++) { const x = -34 + i * 3.7 + R() * 2, s = 0.9 + R() * 0.9; if (x < 50) bsh.push({ p: [x, 0, -15 - R() * 17], s: [s * 1.3, s, s], r: [0, R() * 6, 0] }); } g.add(inst(bushGeo(), treeMat(), bsh, false)); for (const [x, z, s] of [[-9.5, -9, 1], [3.8, -8.5, 0.85], [24.5, -8, 1], [63, -10, 0.9], [89, -7, 1.1]]) { const m = mango(R, s); m.position.set(x, 0, z); g.add(m); }
  /* field edge */
  const rows = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 15; i++) rows.push({ x: -8 + i * 0.75, z: -1.6 - j * 1.35, ord: 0 }); const C = makeCrop('tomato', rows); g.add(C.g); C.set({ planted: 1, cleared: 0, size: 1, flower: 0.4, fruit: 1, ripe: 0.8 }); for (let j = 0; j < 4; j++) { const f = box(12, 0.24, 1.0, std('#a55a35', 1), -2.6, 0.08, -1.6 - j * 1.35); f.receiveShadow = true; g.add(f); }
  const mk = (n, kind) => { const c = crates(M, n, kind); c.scale.setScalar(1.05); return c; };
  /* grading shed */
  const shed = new Group(); for (const x of [6.4, 11.8, 19.6]) for (const z of [-3.6, 0]) shed.add(cyl(0.07, 0.07, 3.4, M.steel, x, 1.7, z, 10)); const rf = box(14.4, 0.1, 5.2, M.roof, 13, 3.5, -1.8); rf.rotation.x = 0.07; shed.add(rf, box(14, 2.7, 0.12, M.wall, 13, 1.35, -3.9), box(14, 0.5, 0.14, M.net, 13, 0.25, -3.88)); const bulbM = std('#fff6d8', 0.4, 0, { emissive: '#ffe2a0', emissiveIntensity: 0 }); for (const x of [9, 17]) shed.add(cyl(0.012, 0.012, 0.6, M.dark, x, 3.1, -1.2, 6), ball(0.12, bulbM, x, 2.75, -1.2)); g.add(shade(shed));
  const table = new Group(); table.add(box(3.6, 0.1, 1.3, M.steel, 9, 0.92, -1.1)); for (const x of [7.4, 10.6]) for (const z of [-1.6, -0.6]) table.add(box(0.07, 0.9, 0.07, M.steel, x, 0.45, z)); g.add(shade(table));
  const tl = []; for (let i = 0; i < 95; i++) tl.push({ p: [7.4 + R() * 2.0, 1.02 + (R() < 0.3 ? 0.07 : 0), -1.6 + R()], s: 1.05, r: [R() * 3, R() * 3, 0] }); const loose = inst(tomatoGeo(), std('#dc2413', 0.22), tl); g.add(loose);
  const binT = (s, c) => tex(256, 128, (q) => { q.fillStyle = c; q.fillRect(0, 0, 256, 128); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `84px ${FACE}`; q.fillText(s, 128, 70); }); [['A', '#0c6b4f'], ['B', '#c4780a'], ['C', '#5b6570']].forEach(([s, c], i) => { const b = mk(1, 'tomato'); b.position.set(9.85 + i * 0.0, 0.97, -1.5 + i * 0.45); b.scale.set(0.8, 0.8, 0.8); g.add(b); const t = new Mesh(new PlaneGeometry(0.36, 0.17), new MeshBasicMaterial({ map: binT(s, c), toneMapped: false })); t.position.set(10.35, 1.12, -1.5 + i * 0.45 + 0.22); t.rotation.y = 0.5; g.add(t); });
  /* the scale */
  const sc = new Group(); sc.add(box(1.7, 0.14, 1.3, M.steel, 0, 0.12, 0), cyl(0.05, 0.05, 1.5, M.steel, -0.75, 0.85, -0.6, 10)); const disp = document.createElement('canvas'); disp.width = 512; disp.height = 256; const dt = new CanvasTexture(disp); dt.colorSpace = SRGBColorSpace; const face = new Mesh(new PlaneGeometry(1.1, 0.55), new MeshBasicMaterial({ map: dt, toneMapped: false })); face.position.set(-0.75, 1.82, -0.5); sc.add(box(1.2, 0.65, 0.16, M.dark, -0.75, 1.82, -0.6), face); sc.position.set(17, 0, -0.9); g.add(shade(sc)); const onScale = mk(12, 'tomato'); onScale.position.set(16.35, 0.2, -1.15); g.add(onScale); let kgS = -1; const kg = (v) => { v = Math.round(v); if (v === kgS) return; kgS = v; const c = disp.getContext('2d'); c.fillStyle = '#161b17'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#ff5a33'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = `170px ${FACE}`; c.fillText(String(v), 390, 134); c.font = `600 64px ${BODY}`; c.fillText('kg', 490, 176); dt.needsUpdate = true; };
  /* pickup */
  const van = pickup(M); van.g.scale.setScalar(1.15); g.add(van.g); const load = mk(12, 'tomato'); load.position.set(-1.62, 0.68, -0.26); load.scale.setScalar(0.92); van.g.add(load); const beamM = new MeshBasicMaterial({ color: '#ffe9ac', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }), cone = new Mesh(new ConeGeometry(1.5, 6, 24, 1, true), beamM); cone.rotation.z = Math.PI / 2; cone.position.set(4.7, 0.55, 0); van.g.add(cone);
  /* the road: palms, milestones, lamps, a town skyline */
  for (let i = 0; i < 9; i++) { const p = palmyra(R, 7 + R() * 2.4); p.position.set(28 + i * 4.7, 0, -5.5 - R() * 5); g.add(p); } const winM = std('#ffdf94', 0.5, 0, { emissive: '#ffcf6b', emissiveIntensity: 0 }), towerM = std('#cbbfae', 0.9), tw = [], wn = []; for (let i = 0; i < 26; i++) { const x = 52 + i * 1.7 + R(), z = -15 - R() * 9, h = 2 + R() * 6, w = 1.5 + R() * 1.3; tw.push({ p: [x, h / 2, z], s: [w, h, 1.6], c: tint('#cbbfae', 0.16, R) }); for (let y = 0.8; y < h - 0.5; y += 0.8) for (let k = -1; k <= 1; k++) if (R() < 0.6) wn.push({ p: [x + k * w * 0.28, y, z + 0.82], s: [0.26, 0.36, 0.03] }); } g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), tw), inst(new BoxGeometry(1, 1, 1), winM, wn, false)); const lampG = []; for (let i = 0; i < 6; i++) { const x = 44 + i * 5.2; g.add(shade(cyl(0.05, 0.07, 4.4, M.steel, x, 2.2, -0.5, 8)), box(0.9, 0.06, 0.12, M.steel, x, 4.4, -0.1)); const b = box(0.4, 0.06, 0.2, bulbM, x, 4.34, 0.35); g.add(b); const hl = haloSprite('#ffdf9a', 0); hl.position.set(x, 4.25, 0.4); hl.scale.setScalar(2.6); g.add(hl); lampG.push(hl); }
  /* the buyer's floor */
  const mkT = new Group(); mkT.add(box(11, 0.5, 6, M.concrete, 70.4, 0.1, -3.6), box(11, 4, 0.2, std('#e8d3a6', 0.9), 70.4, 2.3, -6.4)); for (const x of [65.2, 70.4, 75.6]) mkT.add(box(0.28, 3.6, 0.28, M.net, x, 2.1, -1)); mkT.add(box(11.6, 0.22, 6.6, M.roof, 70.4, 4.2, -3.5)); g.add(shade(mkT)); for (const [x, z, k, n] of [[66.4, -4.8, 'capsicum', 12], [72.6, -5, 'tomato', 18], [74.4, -2.8, 'chilli', 12]]) { const c = mk(n, k); c.position.set(x, 0.36, z); g.add(c); } const got = mk(12, 'tomato'); got.position.set(69.2, 0.36, -2.4); g.add(got);
  /* the farm's verandah and the phone */
  const ver = new Group(); ver.add(box(7.5, 0.35, 4.4, M.concrete, 82, 0.17, -3.2), box(7.5, 3.4, 0.2, M.wall, 82, 2.0, -5), box(1.1, 2.1, 0.1, M.blue, 80.2, 1.4, -4.86), box(1.4, 1.1, 0.1, M.dark, 83.6, 1.95, -4.86), box(8.3, 0.14, 5.4, M.roof, 82, 3.75, -3)); for (const x of [78.7, 85.3]) ver.add(cyl(0.09, 0.09, 3.4, M.wood, x, 2, -1.2, 10)); g.add(shade(ver)); const ph = new Group(), pc = document.createElement('canvas'); pc.width = 360; pc.height = 640; const pt = new CanvasTexture(pc); pt.colorSpace = SRGBColorSpace; ph.add(box(1.5, 2.7, 0.12, M.dark, 0, 0, 0)); const ps = new Mesh(new PlaneGeometry(1.38, 2.5), new MeshBasicMaterial({ map: pt, toneMapped: false })); ps.position.z = 0.064; ph.add(ps); ph.position.set(83.5, 1.95, 0.4); ph.rotation.set(-0.08, -0.22, 0); g.add(ph); let phS = ''; const phone = (s) => { if (s === phS) return; phS = s; const c = pc.getContext('2d'), ok = s === 'paid'; c.fillStyle = ok ? '#0c6b4f' : '#e9e6dc'; c.fillRect(0, 0, 360, 640); c.fillStyle = ok ? '#fff' : '#17202b'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (ok) { c.beginPath(); c.arc(180, 190, 82, 0, 7); c.fill(); c.strokeStyle = '#0c6b4f'; c.lineWidth = 20; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(143, 194); c.lineTo(171, 222); c.lineTo(221, 162); c.stroke(); c.font = `88px ${FACE}`; c.fillText('Paid', 180, 356); c.font = `600 33px ${BODY}`; c.fillText('186 kg tomatoes', 180, 440); c.fillText('Grade A and B', 180, 486); } else { c.font = `64px ${FACE}`; c.fillText('Sold', 180, 230); c.font = `600 33px ${BODY}`; c.fillText('Payment on', 180, 320); c.fillText('its way', 180, 364); } pt.needsUpdate = true; };
  /* people */
  const A = FOLK.slice(0, 3).map((o) => { const p = person(o); g.add(shade(p.g)); return p; }), hand = mk(1, 'tomato'); g.add(hand); const grd = person({ ...FOLK[3], top: '#0c6b4f' }), wei = person(ADVISER), buy = person({ kind: 'man', top: '#e9c46a', bot: '#3a4654', hair: 'short', h: 1.7, skin: '#8f5b3c' }), own = person({ ...FOLK[0] }); [grd, wei, buy, own].forEach((p) => g.add(shade(p.g))); grd.g.position.set(8.4, 0, -2.1); wei.g.position.set(18.5, 0, -0.9); wei.g.rotation.y = -1.2; wei.set(POSE.write); const pad = box(0.2, 0.28, 0.02, M.white, 0.02, 1.13, 0.33); pad.rotation.x = -0.9; wei.g.add(pad); buy.g.position.set(71.6, 0.36, -1.9); buy.g.rotation.y = -1.3; buy.set(POSE.write); own.g.position.set(81.4, 0.35, -1.9); own.g.rotation.y = 0.35; own.set(POSE.phone); const mini = box(0.09, 0.17, 0.02, M.dark, 0.17, 1.4, 0.3); mini.rotation.x = -0.4; own.g.add(mini);
  const stars = []; for (let i = 0; i < 120; i++) stars.push({ p: [20 + R() * 80, 9 + R() * 18, -34], s: 0.03 + R() * 0.05 }); const starM = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, fog: false }), sky = inst(new CircleGeometry(1, 6), starM, stars, false); g.add(sky);
  const bg = new Color('#bfdcea'); let seen = -1, cx = 0, stopX = 0;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.12, still: true, cast: 13, fov: 26, far: 160, near: 0.5, envI: 0.6, bg, fog: ['#bfdcea', 26, 78],
    fit(cam, aspect) { const t = Math.tan(MathUtils.degToRad(13)); model.d = Math.max(2.9 / t, 4.4 / (t * aspect)); cam.fov = 26; cam.aspect = aspect; cam.position.set(0, 1.9 + model.d * 0.17, model.d); cam.lookAt(0, 1.55, -0.6); cam.updateProjectionMatrix(); },
    update(t, dt, v, reduce) {
      const h = +el.dataset.h || 5.5; uTime.value = reduce ? 0 : t;
      if (h !== seen) {
        seen = h; model.dirty = true; stopX = track(STOPS, h); trackC(SKYH, h, bg); v.scene.fog.color.copy(bg); const u = GNDH(h), k = h % 24, day = smooth(5.6, 7.4, k) * (1 - smooth(17, 18.8, k)); v.key.intensity = 0.6 + 1.6 * day; v.hemi.intensity = 0.95 + 0.1 * day; v.hemi.color.set(day > 0.1 ? '#f2f6ff' : '#93a6dc'); v.scene.environmentIntensity = 0.16 + 0.49 * day; const a = clamp((k - 6) / 12, 0, 1); v.key.position.set(lerp(-14, 14, a), 3 + 11 * Math.sin(a * Math.PI), 9); v.key.color.set(day < 0.05 ? '#8fa8ea' : '#ffb27a').lerp(new Color('#fff4e0'), smooth(0.2, 0.9, day)); const n = 1 - u; bulbM.emissiveIntensity = n * 2.2; winM.emissiveIntensity = n * 1.6; van.lamp.emissiveIntensity = n * 3; van.tail.emissiveIntensity = n * 2; beamM.opacity = n * 0.06; starM.opacity = n * 0.8; lampG.forEach((s) => { s.material.opacity = n * 0.8; });
        // the crates move on
        const vx = h < 12.9 ? 24 : h < 17.2 ? 24 : h < 28.6 ? track([[17.2, 24], [18.6, 34], [28, 62], [28.6, 66.4]], h) : 66.4; van.g.position.set(vx, 0, 1.9); van.wh.forEach((w) => { w.rotation.z = -vx / 0.33; }); van.g.visible = h > 11.5; load.visible = h >= 13.4 && h < 29.6; onScale.visible = h > 10.6 && h < 13.2; kg(h < 10.7 ? 0 : h < 11.2 ? lerp(0, 186, (h - 10.7) / 0.5) : 186); got.visible = h >= 29.8; loose.visible = h > 8.2 && h < 10.6; phone(h >= 57.8 ? 'paid' : 'wait'); ph.visible = h > 34;
        A.forEach((p, i) => { const f = seg01(h, 5.5, 8.2); if (i < 2) { p.g.position.set(-3.2 + f * 2.8 + i * 1.7, 0, -0.92); p.g.rotation.y = Math.PI; p.set(POSE.pick); } else { const w = (f * 3) % 1; p.g.position.set(lerp(-1.6, 2.2, w), 0, 0.2); p.g.rotation.y = Math.PI / 2; p.set(POSE.carry); hand.position.set(lerp(-1.6, 2.2, w) + 0.52, 0.98, 0.2); } p.g.visible = h < 9; }); hand.visible = h < 9; grd.set(POSE.pick); grd.g.rotation.y = 0.15;
      }
      if (v.key.target) { v.key.target.position.set(stopX, 0, 0); const kx = v.key.position.x; v.key.position.x = lerp(-14, 14, clamp(((h % 24) - 6) / 12, 0, 1)) + stopX; if (Math.abs(kx - v.key.position.x) > 0.01) model.dirty = true; }
      const go = reduce ? 1 : Math.min(1, dt * 6); cx += (stopX - cx) * go; g.position.x = 0; v.camera.position.x = cx + (v.rect.width < 760 ? 0 : 0.3); if (!reduce) { grd.arms[0][0].rotation.x = -0.95 + Math.sin(t * 2.2) * 0.18; A[0].arms[0][0].rotation.x = -0.95 + Math.sin(t * 1.8) * 0.2; }
      return Math.abs(stopX - cx) > 0.01;
    },
  };
  return model;
}

const BUILD = (M) => ({ farm: (el) => farmView(M, el), soil: (el) => soilView(M, el), spot: (el) => spotView(M, el), trip: (el) => tripView(M, el) });
