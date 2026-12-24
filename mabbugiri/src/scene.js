/*
 * Mabbugiri Coffee Growers' Cluster (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation (the hero words sit above it). Each element with a data-view
 * attribute is a "slot": every frame the renderer draws that slot's own small
 * scene into the slot's rectangle with a scissor viewport. The valley with
 * its sea of clouds, the shade garden, the coffee branch, the shared centre
 * and the lot of sacks are all built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-hour / data-hz (valley),
 * data-layer (garden), data-month (branch), data-step (centre) or
 * data-growers (lot).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer clouds and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/a-head.js src/parts/b-engine.js src/parts/c-land.js src/parts/d-coffee.js src/parts/e-centre.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const FACE = '"Anek Telugu", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load(`800 64px ${FACE}`), document.fonts.load(`600 40px ${FACE}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Open hill sky with a low warm sun, for leaves, tiles and steel.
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
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xffcf9e, 1.6);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xcfe4ff, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x4d5a44 }));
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
  key.position.set(...(model.sun || [2.5, 4, 3]));
  scene.add(key, key.target);
  if (model.cast && !low) {
    // the scenery stands still, so the shadow is drawn once and kept
    const c = model.cast;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 0.1, far: 60 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    key.shadow.autoUpdate = false; key.shadow.needsUpdate = true;
  }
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

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.05, 80);
  const base = model.rot || 0;
  const v = {
    el, scene, camera, pivot, model, hemi, key, rect: null,
    size: { w: wide, h: size.y }, aspect: 0,
    rot: base, vel: 0, hover: 0, hoverT: 0,
    phase: Math.random() * 6.28, drag: null, request: () => {},
  };

  function fit(aspect) {
    camera.aspect = aspect;
    if (model.fit) { model.fit(camera, aspect, v); camera.updateProjectionMatrix(); return; }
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

/* ---------- small helpers ---------- */

const std = (color, rough = 0.7, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const lerp = MathUtils.lerp, clamp = MathUtils.clamp;
const seg01 = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const tiny = (s) => Math.max(0.0001, s);
const col = (c) => new Color(c);
const LEAF = '#2f7a45', LEAFDK = '#1c5231', CHERRY = '#c61f35', NIGER = '#f3b800', LATERITE = '#a8432c', JUTE = '#c79a5e';

function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + noise2(x * 4.3 + 3, y * 4.3 + 8) * 0.15;

const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, s = 20) => { const o = new Mesh(new CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); return o; };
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

// A lumpy ball of leaves, darker underneath.
function blobGeo(detail = 2, lump = 0.28, seed = 1, floor = 0.42) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise2(x * 2.6 + seed * 7 + z * 1.7, y * 2.6 + seed * 3 - z * 1.3), n2 = detail > 2 ? noise2(x * 8 + z * 5 + seed, y * 8 - z * 6) - 0.5 : 0;
    const k = 1 - lump / 2 + lump * n + n2 * 0.16;
    p.setXYZ(i, x * k, y * k, z * k);
    const s = (floor + (1 - floor) * smooth(-0.9, 0.7, y)) * (0.8 + 0.3 * n + n2 * 0.7);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = s;
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

function materials() {
  return {
    leaves: std('#ffffff', 0.85, 0, { vertexColors: true }),
    bark: std('#6b5140', 0.95),
    barkDk: std('#4d3a2e', 0.95),
    cherry: std(CHERRY, 0.35),
    white: std('#f4f2ec', 0.7),
    concrete: std('#d9d6cd', 0.9),
    concreteDk: std('#b9b5aa', 0.9),
    tile: std('#b4533a', 0.85),
    tileDk: std('#8f3d2a', 0.9),
    steel: std('#c3c9cc', 0.32, 0.85),
    steelDk: std('#79828a', 0.4, 0.8),
    wood: std('#9a7048', 0.85),
    woodDk: std('#6d4c30', 0.9),
    jute: std('#ffffff', 0.95, 0, { map: juteTex() }),
    dark: std('#22302f', 0.7),
    rail: std('#5b5f63', 0.5, 0.6),
    water: std('#7cc4d4', 0.12, 0, { transparent: true, opacity: 0.82 }),
  };
}
function juteTex() {
  const t = tex(128, 128, (g, w, h) => {
    g.fillStyle = JUTE; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      g.fillStyle = ((x + y) / 4) % 2 ? 'rgba(90,58,24,.22)' : 'rgba(255,232,190,.2)';
      g.fillRect(x, y, 4, 4);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 3);
  return t;
}

/* ---------- the valley: hills, a sea of clouds, coffee rows, a hill train ---------- */

const bump = (x, z, cx, cz, rx, rz, h) => { const a = (x - cx) / rx, b = (z - cz) / rz; return h * Math.exp(-(a * a + b * b)); };
const HILL = { x: 6.6, z: 2.6 };
function landH(x, z) {
  let y = 0.1 + fbm(x * 0.35 + 5, z * 0.35 + 2) * 0.35;
  y += bump(x, z, HILL.x, HILL.z, 4.3, 5.2, 4.3) * (0.86 + 0.28 * fbm(x * 0.5, z * 0.5));
  y += bump(x, z, -10.5, 4.5, 4.2, 4.5, 2.7);
  y += bump(x, z, -14, -8.5, 5.2, 4.5, 4.6) * (0.8 + 0.4 * fbm(x * 0.45 + 3, z * 0.45));
  y += bump(x, z, 11.5, -9.5, 5.4, 4.5, 4.6) * (0.8 + 0.4 * fbm(x * 0.45 + 8, z * 0.45));
  // the ranges behind, one after another
  const far = smooth(-10, -15, z);
  if (far > 0) {
    const r1 = Math.exp(-Math.pow((z + 17 + Math.sin(x * 0.2) * 1.5) / 2.6, 2)) * (2.0 + 3.2 * fbm(x * 0.2 + 20, 3));
    const r2 = Math.exp(-Math.pow((z + 26 + Math.sin(x * 0.15 + 2) * 2) / 3.6, 2)) * (3.2 + 5.2 * fbm(x * 0.13 + 41, 9));
    const r3 = Math.exp(-Math.pow((z + 38) / 4.5, 2)) * (5.0 + 7.5 * fbm(x * 0.09 + 77, 5));
    y += far * (r1 + r2 + r3) * (0.9 + 0.2 * fbm(x * 0.8, z * 0.8));
  }
  return y;
}
const TRACK_Y = 2.35;
const trackZ = (x) => -7.2 - 0.012 * (x + 1) * (x + 1);

// hour of the day -> light. ui.js holds the matching sky colours.
const DAY = [
  { h: 5.0, sun: '#9fb2e8', k: 0.35, hemi: 0.85, dir: [0, 3, -8], cloud: '#98a0c0', amt: 1.0, lift: 0.0, env: 0.35, sy: 3, glow: 0.4, lamp: 1 },
  { h: 6.2, sun: '#ffb273', k: 2.6, hemi: 0.95, dir: [0.5, 3.6, -7], cloud: '#ffdcc4', amt: 1.0, lift: 0.05, env: 0.5, sy: 11.4, glow: 1, lamp: 0.5 },
  { h: 8.0, sun: '#fff0d2', k: 2.7, hemi: 1.0, dir: [-8, 7, 1], cloud: '#ffffff', amt: 0.72, lift: 0.35, env: 0.7, sy: 31, glow: 0.7, lamp: 0 },
  { h: 10.5, sun: '#fffaf0', k: 2.6, hemi: 1.05, dir: [-4, 9, 5], cloud: '#ffffff', amt: 0.16, lift: 1.5, env: 0.8, sy: 30, glow: 0, lamp: 0 },
  { h: 15.0, sun: '#fff6e2', k: 2.6, hemi: 1.0, dir: [4, 8, 6], cloud: '#ffffff', amt: 0.08, lift: 1.7, env: 0.8, sy: 30, glow: 0, lamp: 0 },
  { h: 17.6, sun: '#ff9f62', k: 2.5, hemi: 0.85, dir: [-2, 2.6, 9], cloud: '#ffc7a8', amt: 0.22, lift: 0.7, env: 0.5, sy: 30, glow: 0, lamp: 0.6 },
  { h: 18.5, sun: '#b99ad8', k: 0.6, hemi: 0.8, dir: [-3, 3, 8], cloud: '#a193bd', amt: 0.45, lift: 0.2, env: 0.32, sy: 30, glow: 0, lamp: 1 },
].map((d) => ({ ...d, sunC: col(d.sun), cloudC: col(d.cloud) }));
function daylight(h, out) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1].h) i++;
  const a = DAY[i], b = DAY[i + 1], t = seg01(h, a.h, b.h);
  for (const k of ['k', 'hemi', 'amt', 'lift', 'env', 'sy', 'glow', 'lamp']) out[k] = lerp(a[k], b[k], t);
  out.dir.set(lerp(a.dir[0], b.dir[0], t), lerp(a.dir[1], b.dir[1], t), lerp(a.dir[2], b.dir[2], t));
  out.sunC.lerpColors(a.sunC, b.sunC, t); out.cloudC.lerpColors(a.cloudC, b.cloudC, t);
  return out;
}

function puffTex(seed) {
  return tex(256, 256, (g, w) => {
    const R = rng(seed);
    for (let i = 0; i < 34; i++) {
      const a = R() * 6.28, d = R() * 62, x = 128 + Math.cos(a) * d * 1.05, y = 134 + Math.sin(a) * d * 0.7, r = 26 + R() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.3)'); gr.addColorStop(0.5, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }
  });
}
function glowTex() {
  return tex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,248,225,1)'); gr.addColorStop(0.1, 'rgba(255,240,205,1)'); gr.addColorStop(0.125, 'rgba(255,205,140,.5)');
    gr.addColorStop(0.4, 'rgba(255,170,100,.17)'); gr.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}

function landMesh() {
  const nx = low ? 150 : 270, nz = low ? 130 : 240;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), cc = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  const forest = col('#24573a'), forest2 = col('#3b7a45'), soil = col('#a4553a'), grass = col('#6f9a4e'), blue = col('#3b6670');
  const fields = [NIGER, NIGER, '#f7cf3a', '#8fb04d', '#c9b06a', '#5d9148', NIGER].map(col), edge = col('#5c6b3a'), c = new Color();
  let k = 0;
  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = 13 - 58 * Math.pow(v, 1.7);
    for (let i = 0; i <= nx; i++, k++) {
      const u = i / nx * 2 - 1, x = Math.sign(u) * Math.pow(Math.abs(u), 1.35) * (24 + v * 22);
      const y = landH(x, z);
      pos.set([x, y, z], k * 3);
      const n = fbm(x * 1.3 + 30, z * 1.3), n2 = noise2(x * 5, z * 5);
      c.lerpColors(forest, forest2, clamp(n * 1.5 - 0.2 + n2 * 0.3, 0, 1));
      if (y < 0.75 && z > -14) {
        // the valley floor: small fields, many of them yellow with niger flowers
        const a = x * 0.92 + z * 0.39, b = -x * 0.39 + z * 0.92;
        const ga = a / 1.5 + noise2(b * 0.5, 3) * 0.8, gb = b / 1.05, ia = Math.floor(ga), ib = Math.floor(gb);
        const f = fields[(hash2(ia, ib) * fields.length) | 0], ea = Math.min(ga - ia, 1 - ga + ia) * 1.5, eb = Math.min(gb - ib, 1 - gb + ib) * 1.05;
        const w = smooth(0.75, 0.5, y);
        c.lerp(f, w * 0.95); if (Math.min(ea, eb) < 0.07) c.lerp(edge, w * 0.8);
      } else if (z > -5) {
        c.lerp(grass, 0.35 * n2);
        // red soil shows between the coffee rows
        const dx = x - HILL.x, dz = z - HILL.z;
        if (dx * dx + dz * dz < 30 && x > -1) c.lerp(soil, 0.55 * (0.5 + 0.5 * Math.sin(y * 28.5)) * smooth(0.8, 1.2, y));
      }
      c.lerp(blue, smooth(-14, -34, z) * 0.75);
      cc.set([c.r, c.g, c.b], k * 3);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cc, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const m = new Mesh(g, std('#ffffff', 0.95, 0, { vertexColors: true, side: DoubleSide }));
  m.receiveShadow = true; m.castShadow = !low;
  return m;
}

// A small hill house: a deep tiled roof over a coloured mud wall.
function house(M, wall, band, w = 0.42, d = 0.3) {
  const g = new Group(), h = 0.2;
  g.add(box(w, h, d, std(wall, 0.9), 0, h / 2, 0));
  g.add(box(w * 1.01, 0.05, d * 1.01, std(band, 0.9), 0, 0.025, 0));
  const s = new Shape(); const rw = d / 2 + 0.07; s.moveTo(-rw, 0); s.lineTo(0, 0.17); s.lineTo(rw, 0); s.lineTo(rw - 0.02, -0.012); s.lineTo(0, 0.145); s.lineTo(-rw + 0.02, -0.012); s.closePath();
  const roof = new Mesh(new ExtrudeGeometry(s, { depth: w + 0.12, bevelEnabled: false }), M.tile); roof.rotation.y = Math.PI / 2; roof.position.set(-(w + 0.12) / 2, h - 0.02, 0); g.add(roof);
  const gable = new Shape(); gable.moveTo(-d / 2, 0); gable.lineTo(0, 0.14); gable.lineTo(d / 2, 0); gable.closePath();
  const gb = new Mesh(new ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }), std(wall, 0.9)); gb.rotation.y = Math.PI / 2; gb.position.set(-w / 2, h, 0); g.add(gb);
  g.add(box(0.08, 0.13, 0.012, M.woodDk, -0.05, 0.065, d / 2));
  const lamp = new MeshStandardMaterial({ color: '#4a3a28', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.6 });
  g.add(box(0.06, 0.06, 0.012, lamp, 0.09, 0.12, d / 2)); g.userData.lamp = lamp;
  return g;
}

function trainCars(M) {
  const cars = [], blue = std('#2c62ad', 0.45), stripe = std('#d9e4ee', 0.5), glass = new MeshStandardMaterial({ color: '#1a2733', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const g = new Group(), eng = i === 0;
    g.add(box(0.86, 0.22, 0.17, eng ? std('#b3322b', 0.45) : blue, 0, 0.16, 0));
    g.add(box(0.862, 0.025, 0.172, eng ? std('#f0c64a', 0.5) : stripe, 0, 0.1, 0));
    g.add(box(0.8, 0.03, 0.14, M.steelDk, 0, 0.285, 0));
    if (!eng) for (let w = 0; w < 7; w++) g.add(box(0.07, 0.065, 0.174, glass, -0.33 + w * 0.11, 0.19, 0));
    else g.add(box(0.1, 0.07, 0.174, glass, 0.32, 0.2, 0));
    g.add(box(0.7, 0.04, 0.12, M.dark, 0, 0.03, 0));
    cars.push(g);
  }
  cars.glass = glass;
  return cars;
}

function valleyView(M, el) {
  const g = new Group(), R = rng(77);
  const land = landMesh(); g.add(land);

  // coffee in rows along the contours of the near hill
  const bushes = [], cherries = [], trunks = [], crowns = [], oaks = [];
  const onHill = (a, lvl) => { for (let r = 0.4; r < 8; r += 0.05) { const x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r * 1.15; if (landH(x, z) < lvl) return [x, z]; } return null; };
  const homes = [[3.55, 5.0], [2.95, 4.15], [4.25, 5.75], [3.35, 3.2], [2.2, 4.9]];
  const nearHome = (x, z, d = 0.5) => homes.some(([a, b]) => Math.hypot(a - x, b - z) < d);
  for (let lvl = 1.15; lvl < 4.2; lvl += 0.22) {
    for (let a = 1.0; a < 4.9;) {
      const q = onHill(a, lvl); if (!q) { a += 0.1; continue; }
      const rad = Math.hypot(q[0] - HILL.x, q[1] - HILL.z);
      a += 0.21 / Math.max(0.6, rad);
      if (nearHome(q[0], q[1]) || R() < 0.06) continue;
      const s = 0.105 + R() * 0.045, x = q[0] + (R() - 0.5) * 0.05, z = q[1] + (R() - 0.5) * 0.05, y = landH(x, z);
      bushes.push({ p: [x, y + s * 0.75, z], s: [s, s * 1.05, s], r: [0, R() * 6, 0], c: tint('#2f7d46', 0.08, R) });
      if (z > 0.5 && !low) for (let c = 0; c < 4; c++) { const t = R() * 6.28, h = R() * 0.9; cherries.push({ p: [x + Math.cos(t) * s * 0.93, y + s * (0.5 + h), z + Math.sin(t) * s * 0.93], s: 0.013 + R() * 0.006 }); }
    }
  }
  const addTree = (x, z, s, oak) => {
    const y = landH(x, z), h = (oak ? 1.05 : 0.62) * s;
    trunks.push({ p: [x, y + h / 2, z], s: [s, h, s] });
    if (oak) for (let i = 0; i < 4; i++) oaks.push({ p: [x + (R() - 0.5) * 0.06, y + h * (0.42 + i * 0.22), z], s: [s * (0.24 - i * 0.045), s * 0.2, s * (0.24 - i * 0.045)], r: [0, R() * 6, 0], c: tint('#6d9a6a', 0.07, R) });
    else { const n = 7 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), d = i ? 0.27 : 0; crowns.push({ p: [x + Math.cos(a) * d * s, y + h + ((i ? 0 : 0.12) + R() * 0.12) * s, z + Math.sin(a) * d * s], s: [s * (0.17 + R() * 0.07), s * (0.12 + R() * 0.05), s * (0.17 + R() * 0.07)], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f8a4a' : '#2f6f3f', 0.08, R) }); } }
  };
  for (let i = 0; i < 54; i++) {
    const q = onHill(1.0 + R() * 3.9, 1.25 + R() * 3.0); if (!q || nearHome(q[0], q[1], 0.6) || q[1] > 6.2) continue;
    addTree(q[0], q[1], 0.62 + R() * 0.38, R() < 0.4);
  }
  // wild forest on the other slopes
  const wild = [];
  for (let i = 0; i < (low ? 900 : coarse ? 1900 : 3400); i++) {
    const x = -24 + R() * 48, z = 6 - Math.pow(R(), 0.8) * 26, y = landH(x, z);
    if (y < 1.0 || Math.hypot((x - HILL.x) / 4.6, (z - HILL.z) / 5.4) < 1 || Math.abs(z - trackZ(x)) < 0.5 && y < TRACK_Y + 0.4) continue;
    const s = 0.1 + R() * 0.15, c = tint(R() < 0.6 ? '#2d6a42' : '#46804a', 0.08, R); c.lerp(col('#3b6670'), smooth(-8, -22, z) * 0.6);
    wild.push({ p: [x, y + s * 0.6, z], s: [s * 1.15, s * (0.75 + R() * 0.4), s * 1.15], r: [0, R() * 6, 0], c });
  }
  const b1 = blobGeo(2, 0.34, 2), b0 = blobGeo(low || coarse ? 1 : 2, 0.4, 5);
  g.add(inst(b0, M.leaves, bushes), inst(b1, M.leaves, crowns), inst(b1, M.leaves, oaks), inst(blobGeo(1, 0.4, 7, 0.78), M.leaves, wild, false));
  g.add(inst(new CylinderGeometry(0.022, 0.034, 1, 6), M.bark, trunks), inst(new SphereGeometry(1, 6, 5), M.cherry, cherries, false));

  // a hamlet on the shoulder of the hill
  const lamps = [];
  [['#e9dcc0', '#3c6f9c'], ['#7fa7b8', '#f0ece0'], ['#efe7d6', '#a8432c'], ['#d98f5c', '#f0ece0'], ['#e9dcc0', '#2f6b4a']].forEach(([w, b], i) => {
    const [x, z] = homes[i], H = house(M, w, b); H.scale.setScalar(1.15);
    H.position.set(x, landH(x, z) - 0.03, z); H.rotation.y = [0.5, -0.4, 0.15, 0.8, -0.2][i];
    shade(H); g.add(H); lamps.push(H.userData.lamp);
  });
  // raised drying beds beside the houses
  for (let i = 0; i < 3; i++) {
    const x = 2.55 + i * 0.12, z = 5.9 + i * 0.32, y = landH(x, z) + 0.12, bed = new Group();
    bed.add(box(0.75, 0.012, 0.2, std(i === 1 ? '#c98a4b' : '#b3283a', 0.8), 0, 0, 0));
    [-0.33, 0, 0.33].forEach((k) => [-0.08, 0.08].forEach((q) => bed.add(cyl(0.008, 0.008, 0.2, M.woodDk, k, -0.1, q, 5))));
    bed.position.set(x, y, z); bed.rotation.y = 0.3; shade(bed); g.add(bed);
  }

  // the hill railway: tunnel, viaduct over the clouds, tunnel
  const sleepers = [], piers = [];
  for (let x = -17; x < 14; x += 0.16) { const z = trackZ(x); if (landH(x, z) < TRACK_Y + 0.1) sleepers.push({ p: [x, TRACK_Y - 0.02, z], s: 1, r: [0, 0.024 * (x + 1), 0] }); }
  g.add(inst(new BoxGeometry(0.17, 0.05, 0.3), M.concreteDk, sleepers));
  for (let x = -16.4; x < 14; x += 0.95) { const z = trackZ(x), y = landH(x, z); if (y < TRACK_Y - 0.25) { const h = TRACK_Y - y; piers.push({ p: [x, y + h / 2 - 0.05, z], s: [1, h, 1] }); } }
  g.add(inst(new BoxGeometry(0.13, 1, 0.2), M.concrete, piers));
  const cars = trainCars(M); cars.forEach((c) => g.add(c));

  // clouds that lie in the valley
  const pt = [puffTex(3), puffTex(8), puffTex(21)];
  const mats = pt.map((map) => new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 1, fog: true }));
  const puffs = [], N = low ? 100 : 270;
  for (let i = 0; i < N; i++) {
    const s = new Sprite(mats[i % 3]), k = i / N;
    const z = 7.5 - Math.pow(k, 0.85) * 21, x = -16 + ((i * 0.618034) % 1) * 29 + (R() - 0.5), big = 2.4 + R() * 2.6 + (6 - z) * 0.09;
    s.userData = { x, z, y: 0.75 + R() * 0.75 + (z < -6 ? 0.25 : 0), w: big, h: big * (0.34 + R() * 0.14), o: R() * 6.28, v: 0.04 + R() * 0.08, rank: R() };
    puffs.push(s); g.add(s);
  }
  const wispMat = new SpriteMaterial({ map: pt[1], transparent: true, depthWrite: false, opacity: 0.35, fog: false });
  const wisps = [];
  for (let i = 0; i < 7; i++) { const s = new Sprite(wispMat); s.userData = { x: -22 + i * 7.5, y: 8 + R() * 6, z: -34, w: 9 + R() * 8 }; s.scale.set(s.userData.w, 1.5 + R(), 1); wisps.push(s); g.add(s); }

  const sunMat = new SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false });
  const sun = new Sprite(sunMat); sun.scale.setScalar(22); sun.renderOrder = -2; g.add(sun);

  // a few birds
  const birdG = new BufferGeometry(); birdG.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.03, 0, 0, 0.05, 0.2, 0, 0]), 3));
  const birdM = new MeshBasicMaterial({ color: '#23303c', side: DoubleSide }), birds = [];
  for (let i = 0; i < 6; i++) { const b = new Group(), l = new Mesh(birdG, birdM), r = new Mesh(birdG, birdM); r.scale.x = -1; b.add(l, r); b.userData = { l, r, o: R() * 6, dx: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, dz: Math.ceil(i / 2) * 0.3 }; g.add(b); birds.push(b); }

  const L = { dir: V(0, 1, 0), sunC: new Color(), cloudC: new Color() };
  let hourNow = -1, stale = false, drawn = -9;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.12, rot: 0, sun: [-8, 3, -7], cast: 11, fog: ['#ffb27a', 9, 58], envI: 0.5,
    fit(camera, aspect) {
      const wide = smooth(0.6, 1.5, aspect);
      camera.fov = lerp(48, 34, wide);
      camera.position.set(lerp(2.0, 0, wide), 3.5, lerp(12.6, 12.2, wide));
      camera.aspect = aspect;
      camera.lookAt(lerp(2.35, 0, wide), lerp(4.5, 3.95, wide), 0);
    },
    update(t, dt, v, reduce) {
      const hour = parseFloat(el.dataset.hour || '6.2');
      if (hour !== hourNow) {
        hourNow = hour; daylight(hour, L);
        v.key.color.copy(L.sunC); v.key.intensity = L.k; v.key.position.copy(L.dir).multiplyScalar(2.2).add(V(3, 1, 0)); v.key.target.position.set(3, 1, 0);
        stale = true;
        v.hemi.intensity = L.hemi; v.scene.environmentIntensity = L.env;
        v.hemi.color.set(el.dataset.mid || '#cfe0ea').lerp(col('#ffffff'), 0.35);
        v.scene.fog.color.set(el.dataset.hz || '#ffb27a');
        v.scene.fog.near = lerp(13, 16, 1 - L.amt); v.scene.fog.far = lerp(74, 110, 1 - L.amt);
        mats.forEach((m) => { m.color.copy(L.cloudC); });
        wispMat.color.copy(L.cloudC); 
        sun.position.set(10.5, L.sy, -46); sunMat.opacity = L.glow; sun.visible = L.glow > 0.01 && L.sy < 27;
        lamps.forEach((m) => { m.emissiveIntensity = L.lamp * 2.2; }); cars.glass.emissiveIntensity = L.lamp * 1.6;
      }
      // while the sun moves, redraw its shadow only a few times a second
      if (stale && v.key.castShadow && (reduce || t - drawn > 0.14)) { v.key.shadow.needsUpdate = true; stale = false; drawn = t; }
      const T = reduce ? 0 : t;
      puffs.forEach((s) => {
        const u = s.userData, on = smooth(u.rank - 0.12, u.rank + 0.1, L.amt * 1.1);
        s.visible = on > 0.02; if (!s.visible) return;
        s.position.set(u.x + Math.sin(T * u.v + u.o) * 0.7, u.y + L.lift * (0.6 + u.rank) + Math.sin(T * 0.3 + u.o) * 0.04, u.z);
        s.scale.set(u.w * (0.6 + 0.4 * on), u.h * (0.4 + 0.6 * on), 1);
      });
      wisps.forEach((s) => { const u = s.userData; s.position.set(((u.x + 30 + T * 0.12) % 60) - 30, u.y, u.z); });
      const run = reduce ? 9 : (T * 0.75 + 9) % 46;
      cars.forEach((c, i) => { const x = -17 + run - i * 0.92; c.visible = x > -16 && x < 13; c.position.set(x, TRACK_Y, trackZ(x)); c.rotation.y = 0.024 * (x + 1); });
      const bx = reduce ? 14 : (T * 0.5 + 10) % 40;
      birds.forEach((b) => { const u = b.userData, f = Math.sin(T * 7 + u.o) * 0.5; b.position.set(-4 + bx * 0.6 - Math.abs(u.dx), 6.3 + Math.sin(T * 0.6) * 0.2 + u.dx * 0.12, -6 + u.dz); u.l.rotation.z = f; u.r.rotation.z = -f; });
      return !reduce;
    },
  };
}

/* ---------- leaves ---------- */

// A pointed leaf along +x, folded a little at the midrib and curved down.
function leafGeo(len = 1, wid = 0.36, fold = 0.25, droop = 0.25, nx = 10) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, w = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.85) * 0.5;
    for (let j = -2; j <= 2; j++) {
      const k = j / 2, wav = Math.sin(u * 22) * 0.012 * Math.abs(k) * len;
      pos.push(u * len, Math.abs(k) * w * fold * len * 2 - droop * u * u * len + wav, k * w * len);
      uv.push(u, k * 0.5 + 0.5);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function leafTex(base, vein, dark) {
  return tex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, dark); gr.addColorStop(0.5, base); gr.addColorStop(1, dark);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = vein; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.lineWidth = 1.6;
    for (let x = 14; x < w; x += 22) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 14, h / 2 + s * 34, x + 30, h / 2 + s * 58); g.stroke(); }
  });
}
const leafMat = (base, vein, dark, rough = 0.45) => std('#ffffff', rough, 0, { map: leafTex(base, vein, dark), side: DoubleSide });

/* ---------- the shade garden: a cut block of hillside, four layers ---------- */

const gardenTop = (x, z) => 0.16 * x + 0.05 * Math.sin(x * 2.3 + z) + 0.04 * Math.sin(z * 3.1 + 1);
function soilTex() {
  return tex(1024, 256, (g, w, h) => {
    const R = rng(9);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#4a2c1e'); gr.addColorStop(0.14, '#5d3323'); gr.addColorStop(0.24, '#a2452b'); gr.addColorStop(0.62, '#bb5a35'); gr.addColorStop(0.8, '#c98457'); gr.addColorStop(1, '#a98d74');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = R() * h; g.fillStyle = `rgba(${R() < 0.5 ? '60,25,12' : '240,180,140'},${0.05 + R() * 0.14})`; g.beginPath(); g.ellipse(R() * w, y, 1 + R() * 6, 1 + R() * 3, 0, 0, 6.29); g.fill(); }
    for (let i = 0; i < 46; i++) { const y = h * (0.7 + R() * 0.3), r = 5 + R() * 15; g.fillStyle = ['#b7a08a', '#9b8570', '#c9b6a2'][(R() * 3) | 0]; g.beginPath(); g.ellipse(R() * w, y, r * 1.4, r, R(), 0, 6.29); g.fill(); }
    // fine roots
    g.strokeStyle = 'rgba(235,205,170,.55)';
    for (let i = 0; i < 60; i++) { let x = R() * w, y = 14; g.lineWidth = 0.7 + R() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 34; y += 8 + R() * 16; g.lineTo(x, y); } g.stroke(); }
  });
}
function gardenBlock(W, D, H) {
  const g = new Group(), n = 48, m = 24;
  const top = new PlaneGeometry(W, D, n, m); top.rotateX(-Math.PI / 2);
  const p = top.attributes.position, cc = new Float32Array(p.count * 3), a = col('#5f3b26'), b = col('#4f7a3c'), c = new Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, gardenTop(x, z)); c.lerpColors(a, b, smooth(0.42, 0.68, fbm(x * 2.4 + 4, z * 2.4))); cc.set([c.r, c.g, c.b], i * 3); }
  top.setAttribute('color', new BufferAttribute(cc, 3)); top.computeVertexNormals();
  const tm = new Mesh(top, std('#ffffff', 0.95, 0, { vertexColors: true })); tm.receiveShadow = true; g.add(tm);
  const mat = std('#ffffff', 0.95, 0, { map: soilTex() });
  const side = (x0, z0, x1, z1) => {
    const pos = [], uv = [], idx = [], N = 40, len = Math.hypot(x1 - x0, z1 - z0);
    for (let i = 0; i <= N; i++) { const t = i / N, x = lerp(x0, x1, t), z = lerp(z0, z1, t); pos.push(x, gardenTop(x, z), z, x, -H, z); uv.push(t * len / W, 1, t * len / W, 0); if (i < N) { const a0 = i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3); } }
    const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); q.setIndex(idx); q.computeVertexNormals();
    const o = new Mesh(q, mat); o.receiveShadow = true; g.add(o);
  };
  const w = W / 2, d = D / 2;
  side(-w, d, w, d); side(w, d, w, -d); side(w, -d, -w, -d); side(-w, -d, -w, d);
  return g;
}

// Fades a layer towards the section's dark green, so the chosen layer stands out.
function ghostable(mats) {
  const u = { value: 0 }, c = { value: col('#1d4a42') };
  mats.forEach((m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGhost = u; s.uniforms.uGhostC = c;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGhost; uniform vec3 uGhostC;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uGhostC * (0.45 + 0.9 * dot(outgoingLight, vec3(0.33))), uGhost);\n#include <opaque_fragment>');
    };
  });
  return u;
}

function gardenView(M, el) {
  const g = new Group(), R = rng(31), W = 4.2, D = 2.1, H = 0.75;
  g.add(gardenBlock(W, D, H));
  const layers = { canopy: new Group(), pepper: new Group(), coffee: new Group(), ground: new Group() };
  Object.values(layers).forEach((l) => g.add(l));
  const lm = () => std('#ffffff', 0.85, 0, { vertexColors: true });
  const m = {
    crown: lm(), bark: std('#7a604c', 0.95), oakBark: std('#8d8576', 0.95), fruit: std('#a9b04a', 0.8),
    pepLeaf: leafMat('#3f9a4c', 'rgba(210,240,180,.8)', '#2a7a3c'), pepVine: std('#5d7a3a', 0.8), corn: std('#ffffff', 0.5),
    cofLeaf: leafMat('#25663a', 'rgba(170,215,150,.7)', '#174c2a', 0.35), cofWood: std('#7a6550', 0.9), cherry: std('#ffffff', 0.32),
    turLeaf: leafMat('#7dbb4e', 'rgba(230,250,190,.8)', '#5ea23f'), rhizome: std('#e08a24', 0.7), litter: std('#ffffff', 0.95, 0, { side: DoubleSide }),
  };
  const ghosts = {
    canopy: ghostable([m.crown, m.bark, m.oakBark, m.fruit]), pepper: ghostable([m.pepLeaf, m.pepVine, m.corn]),
    coffee: ghostable([m.cofLeaf, m.cofWood, m.cherry]), ground: ghostable([m.turLeaf, m.rhizome, m.litter]),
  };

  // 1. shade trees: a jackfruit, a mango and two silver oaks behind
  const crowns = [], blob = blobGeo(2, 0.42, 4);
  const trunk = (pts, r0, r1, mat) => { const c = new CatmullRomCurve3(pts.map((p) => V(...p))), geo = new TubeGeometry(c, 24, 1, 10, false), p = geo.attributes.position; const cen = new Vector3(); for (let i = 0; i <= 24; i++) { c.getPoint(i / 24, cen); const r = lerp(r0, r1, i / 24) * (i === 0 ? 1.5 : 1); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; p.setXYZ(k, cen.x + (p.getX(k) - cen.x) * r, cen.y + (p.getY(k) - cen.y) * r, cen.z + (p.getZ(k) - cen.z) * r); } } geo.computeVertexNormals(); layers.canopy.add(new Mesh(geo, mat)); return c; };
  const T1 = [-1.15, -0.35], T2 = [1.25, -0.45];
  const y1 = gardenTop(...T1), y2 = gardenTop(...T2);
  const c1 = trunk([[T1[0], y1 - 0.05, T1[1]], [T1[0] + 0.03, y1 + 0.8, T1[1]], [T1[0] - 0.02, y1 + 1.6, T1[1]], [T1[0] + 0.05, y1 + 2.3, T1[1]]], 0.1, 0.05, m.bark);
  const c2 = trunk([[T2[0], y2 - 0.05, T2[1]], [T2[0] - 0.04, y2 + 0.8, T2[1] + 0.02], [T2[0] + 0.02, y2 + 1.6, T2[1]], [T2[0] - 0.05, y2 + 2.4, T2[1]]], 0.09, 0.045, m.bark);
  const crown = (x, y, z, r, n, base) => { for (let i = 0; i < n * 5; i++) { const a = i * 2.4, d = r * 0.92 * Math.sqrt((i + 0.5) / (n * 5)); crowns.push({ p: [x + Math.cos(a) * d, y + (0.34 * (1 - d * d / r / r) + (R() - 0.55) * 0.42) * r, z + Math.sin(a) * d * 0.8], s: [r * (0.24 + R() * 0.12), r * (0.17 + R() * 0.08), r * (0.24 + R() * 0.12)], r: [0, R() * 6, 0], c: tint(base, 0.07, R) }); } };
  crown(T1[0] + 0.05, y1 + 2.45, T1[1], 0.72, 9, '#3f8f4b'); crown(T2[0] - 0.05, y2 + 2.5, T2[1], 0.66, 8, '#2f7a45');
  [[-0.1, -0.85, 2.9], [0.45, -0.75, 2.6]].forEach(([x, z, h]) => { const y = gardenTop(x, z); trunk([[x, y - 0.05, z], [x, y + h * 0.5, z], [x, y + h, z]], 0.05, 0.02, m.oakBark); for (let i = 0; i < 26; i++) { const u = i / 26, a = i * 2.4, w = 0.27 * (1 - u * 0.75); crowns.push({ p: [x + Math.cos(a) * w * 0.7, y + h * (0.42 + u * 0.6), z + Math.sin(a) * w * 0.6], s: [0.15 - u * 0.06, 0.085, 0.15 - u * 0.06], r: [0, R() * 6, 0], c: tint('#7fa87c', 0.09, R) }); } });
  layers.canopy.add(inst(blob, m.crown, crowns));
  // branches into the crowns, and jackfruit on the trunk
  for (let i = 0; i < 5; i++) { const a = i * 1.3; layers.canopy.add(beam(V(T1[0] + 0.02, y1 + 1.9, T1[1]), V(T1[0] + Math.cos(a) * 0.42, y1 + 2.35, T1[1] + Math.sin(a) * 0.35), 0.022, m.bark), beam(V(T2[0], y2 + 1.95, T2[1]), V(T2[0] + Math.cos(a) * 0.4, y2 + 2.4, T2[1] + Math.sin(a) * 0.32), 0.02, m.bark)); }
  const jack = blobGeo(3, 0.12, 9);
  layers.canopy.add(inst(jack, m.fruit, [{ p: [T1[0] + 0.16, y1 + 1.5, T1[1] + 0.05], s: [0.085, 0.14, 0.085] }, { p: [T1[0] - 0.15, y1 + 1.72, T1[1] + 0.06], s: [0.075, 0.12, 0.075] }, { p: [T1[0] + 0.05, y1 + 1.8, T1[1] + 0.15], s: [0.065, 0.1, 0.065] }]));

  // 2. pepper vines up both trunks
  const pl = leafGeo(0.17, 0.75, 0.2, 0.3, 6), pLeaves = [], corns = [];
  [[c1, 0.1, 0.05], [c2, 0.09, 0.045]].forEach(([c, r0, r1], q) => {
    for (let s = 0; s < 2; s++) {
      const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * 0.8, a = i * 0.33 + s * 3.1 + q, p = c.getPoint(t), r = lerp(r0, r1, t) + 0.016; pts.push(V(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r)); }
      layers.pepper.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 120, 0.009, 5, false), m.pepVine));
      for (let i = 3; i < 60; i++) {
        const p = pts[i], t = i / 60 * 0.8, o = c.getPoint(t), a = Math.atan2(p.z - o.z, p.x - o.x) + (R() - 0.5) * 1.1;
        pLeaves.push({ p: [p.x, p.y, p.z], s: 0.75 + R() * 0.45, r: [(R() - 0.5) * 0.7, -a, 0.35 - R() * 0.5], c: tint('#ffffff', 0.12, R) });
        if (i % 4 === 1) { const rr = lerp(r0, r1, t) + 0.09; for (let k = 0; k < 9; k++) corns.push({ p: [o.x + Math.cos(a + 0.4) * rr + (k % 2 ? 0.007 : -0.007), p.y - 0.02 - k * 0.0135, o.z + Math.sin(a + 0.4) * rr + (k % 3 - 1) * 0.006], s: 0.0105, c: R() < 0.2 ? '#c8432d' : '#5d8f3a' }); }
      }
    }
  });
  layers.pepper.add(inst(pl, m.pepLeaf, pLeaves), inst(new SphereGeometry(1, 8, 6), m.corn, corns, false));

  // 3. coffee bushes under the trees
  const cl = leafGeo(0.2, 0.42, 0.22, 0.35, 7), cLeaves = [], cher = [];
  const bushes = [[-1.7, 0.45, 0.95], [-0.72, 0.55, 1.1], [-0.35, -0.2, 0.95], [0.35, 0.5, 1.15], [0.75, -0.2, 0.95], [1.65, 0.35, 1.0], [-1.75, -0.6, 0.85]];
  bushes.forEach(([x, z, s]) => {
    const y = gardenTop(x, z);
    layers.coffee.add(cyl(0.012, 0.022, 0.72 * s, m.cofWood, x, y + 0.36 * s, z, 7));
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4 + R(), h = y + (0.12 + k * 0.058) * s, len = (0.36 - k * 0.022) * s;
      const tipX = x + Math.cos(a) * len, tipZ = z + Math.sin(a) * len, tipY = h - 0.06 * s + k * 0.004;
      layers.coffee.add(beam(V(x, h, z), V(tipX, tipY, tipZ), 0.005, m.cofWood, 5));
      for (let i = 1; i <= 4; i++) {
        const t = i / 4, px = lerp(x, tipX, t), py = lerp(h, tipY, t), pz = lerp(z, tipZ, t);
        for (const sd of [-1, 1]) cLeaves.push({ p: [px, py, pz], s: (0.8 + R() * 0.35) * s, r: [sd * -0.25, -(a + sd * (0.95 + R() * 0.3)), 0.12 + (R() - 0.5) * 0.3], c: tint('#ffffff', 0.16, R) });
        if (i < 4) for (let b = 0; b < 5; b++) { const q = b * 1.256 + R(); cher.push({ p: [px + Math.cos(q) * 0.021, py - 0.008 + Math.sin(q) * 0.012, pz + Math.sin(q) * 0.021], s: 0.0165, c: ['#c61f35', '#d6303a', '#a3152c', '#e07a2a', '#c61f35', '#7f9a3a'][(R() * 6) | 0] }); }
      }
    }
    for (let q = 0; q < 6; q++) cLeaves.push({ p: [x, y + 0.72 * s, z], s: 0.85 * s, r: [0, q * 1.05, 0.55], c: tint('#ffffff', 0.12, R) });
  });
  layers.coffee.add(inst(cl, m.cofLeaf, cLeaves), inst(new SphereGeometry(1, 10, 8), m.cherry, cher));

  // 4. the ground: turmeric and ginger, fallen leaves, roots in the cut face
  const tl = leafGeo(0.4, 0.3, 0.3, 0.3, 8), tLeaves = [], rhi = [], lit = [];
  [[-1.25, 0.82], [-0.98, 0.88], [-0.15, 0.86], [0.12, 0.9], [0.85, 0.86], [1.12, 0.84], [1.38, 0.88], [1.9, 0.8], [-1.95, 0.86]].forEach(([x, z]) => {
    const y = gardenTop(x, z);
    for (let k = 0; k < 6; k++) tLeaves.push({ p: [x, y, z], s: 0.75 + R() * 0.4, r: [0, k * 1.05 + R() * 0.5, 1.05 + R() * 0.3], c: tint('#ffffff', 0.1, R) });
    for (let k = 0; k < 6; k++) rhi.push({ p: [x + (k - 2.5) * 0.035, y - 0.09 - (k % 3) * 0.03, D / 2 + 0.002], s: [0.032, 0.021, 0.02], r: [0, 0, (R() - 0.5) * 1.6] });
  });
  const litG = leafGeo(0.11, 0.42, 0.3, 0.15, 5);
  for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * W * 0.98, z = (R() - 0.5) * D * 0.97; lit.push({ p: [x, gardenTop(x, z) + 0.008 + R() * 0.012, z], s: 0.6 + R() * 0.7, r: [(R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.4], c: tint(['#8d5a34', '#a8743f', '#6e4227', '#b98a4a'][(R() * 4) | 0], 0.08, R) }); }
  layers.ground.add(inst(tl, m.turLeaf, tLeaves), inst(new SphereGeometry(1, 10, 8), m.rhizome, rhi), inst(litG, m.litter, lit));

  // sun flecks through the leaves
  const beamMat = new MeshBasicMaterial({ color: '#ffe3a1', transparent: true, opacity: 0.05, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  const rays = []; for (let i = 0; i < 5; i++) { const q = new Mesh(new CylinderGeometry(0.05, 0.16, 2.9, 12, 1, true), beamMat); q.position.set(-1.3 + i * 0.62, 1.35, 0.25 + (i % 2) * 0.25); q.rotation.z = -0.42; g.add(q); rays.push(q); }

  shade(g);
  const cur = { canopy: 0, pepper: 0, coffee: 0, ground: 0 };
  return {
    group: g, spin: 0.08, still: true, rot: -0.32, clamp: 0.55, sway: 0.1, elev: 0.2, look: 0.98, back: 0.08, margin: 1.0, fov: 27,
    size: { w: 4.7, h: 4.3 }, center: { x: 0, z: 0 }, sun: [-3, 6, 3.4], cast: 4, envI: 0.7,
    update(t, dt, v, reduce) {
      const want = el.dataset.layer || 'all'; let busy = false;
      for (const k in cur) {
        const to = want === 'all' || want === k ? 0 : 0.9;
        cur[k] = reduce ? to : cur[k] + (to - cur[k]) * Math.min(1, dt * 5);
        if (Math.abs(cur[k] - to) > 0.004) busy = true;
        ghosts[k].value = cur[k];
      }
      beamMat.opacity = (want === 'all' || want === 'canopy' ? 0.055 : 0.015) + (reduce ? 0 : Math.sin(t * 0.7) * 0.01);
      if (!reduce) layers.canopy.rotation.z = Math.sin(t * 0.6) * 0.003;
      return !reduce || busy;
    },
  };
}

/* ---------- one branch through the year ---------- */

function flowerGeo() {
  const s = new Shape();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283, p = (r, b) => [Math.cos(a + b) * r, Math.sin(a + b) * r];
    if (i === 0) s.moveTo(...p(0.16, -0.6));
    s.bezierCurveTo(...p(0.5, -0.34), ...p(0.85, -0.24), ...p(1, 0)); s.bezierCurveTo(...p(0.85, 0.24), ...p(0.5, 0.34), ...p(0.16, 0.6));
  }
  const g = new ShapeGeometry(s, 6), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const r = Math.hypot(q.getX(i), q.getY(i)); q.setZ(i, r * r * 0.28); }
  g.computeVertexNormals(); return g;
}
// per month: flower 0-1, fruit size 0-1, ripeness 0-1 (green, yellow, red), share picked 0-1, rain 0-1
const YEAR = [
  null,
  { fl: 0, fr: 1, ripe: 1, pick: 0.86, rain: 0 }, { fl: 0.0, fr: 0, ripe: 0, pick: 1, rain: 0 },
  { fl: 0.75, fr: 0, ripe: 0, pick: 0, rain: 0.25 }, { fl: 1, fr: 0, ripe: 0, pick: 0, rain: 0.2 },
  { fl: 0.12, fr: 0.3, ripe: 0, pick: 0, rain: 0.1 }, { fl: 0, fr: 0.45, ripe: 0, pick: 0, rain: 0.7 },
  { fl: 0, fr: 0.62, ripe: 0, pick: 0, rain: 1 }, { fl: 0, fr: 0.76, ripe: 0.04, pick: 0, rain: 1 },
  { fl: 0, fr: 0.88, ripe: 0.16, pick: 0, rain: 0.8 }, { fl: 0, fr: 0.96, ripe: 0.52, pick: 0, rain: 0.3 },
  { fl: 0, fr: 1, ripe: 0.86, pick: 0.2, rain: 0 }, { fl: 0, fr: 1, ripe: 1, pick: 0.55, rain: 0 },
];
function basketGeo(M) {
  const g = new Group(), weave = tex(256, 128, (c, w, h) => {
    c.fillStyle = '#b98a4a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 16) { const o = (y / 12) % 2 ? 8 : 0; c.fillStyle = '#d8ae6a'; c.fillRect(x + o + 1, y + 1, 13, 9); c.fillStyle = 'rgba(80,45,15,.35)'; c.fillRect(x + o + 1, y + 9, 13, 2); }
  });
  weave.wrapS = weave.wrapT = RepeatWrapping; weave.repeat.set(4, 1);
  const wall = std('#ffffff', 0.85, 0, { map: weave, side: DoubleSide });
  g.add(new Mesh(lathe([[0.0, 0], [0.42, 0], [0.5, 0.1], [0.62, 0.46]], 48), wall));
  const rim = new Mesh(new TorusGeometry(0.62, 0.032, 10, 48), std('#8d6230', 0.8)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.46; g.add(rim);
  const rim2 = rim.clone(); rim2.scale.setScalar(0.86); rim2.position.y = 0.2; rim2.material = rim.material; g.add(rim2);
  return g;
}
function branchView(M, el) {
  const g = new Group(), R = rng(14);
  const curve = new CatmullRomCurve3([V(-2.7, 1.3, -0.25), V(-1.6, 1.62, 0), V(-0.4, 1.74, 0.08), V(0.9, 1.6, 0.05), V(2.0, 1.2, 0), V(2.6, 0.86, 0)]);
  const wood = new TubeGeometry(curve, 90, 0.05, 10, false); { const p = wood.attributes.position, c = new Vector3(); for (let i = 0; i <= 90; i++) { curve.getPointAt(i / 90, c); const r = lerp(1.15, 0.35, i / 90) * (1 + 0.22 * Math.pow(Math.max(0, Math.cos(i / 90 * 6.283 * 7)), 12)); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); } } wood.computeVertexNormals(); }
  g.add(new Mesh(wood, std('#7d6a50', 0.9)));

  const lm = leafMat('#2c7a43', 'rgba(185,225,160,.75)', '#1a5a30', 0.3), lg = leafGeo(1.05, 0.4, 0.2, 0.38, 14), leaves = [], NODES = 7;
  const fruits = [], flowers = [];
  for (let n = 0; n < NODES; n++) {
    const t = (n + 0.55) / NODES * 0.97, p = curve.getPointAt(t), s = lerp(1, 0.62, n / NODES);
    for (const sd of [-1, 1]) leaves.push({ p: [p.x, p.y + 0.03, p.z + sd * 0.03], s: s * (0.92 + R() * 0.16), r: [sd * 0.35, -sd * (1.0 + R() * 0.25), 0.28 + R() * 0.12] });
    const count = 11 - (n >> 1);
    for (let i = 0; i < count; i++) {
      const a = i / count * 6.283 + n, ring = i % 2, off = 0.07 + ring * 0.03;
      const pos = V(p.x + (ring ? 0.075 : -0.055) + (R() - 0.5) * 0.05, p.y + Math.cos(a) * (off + 0.05) - 0.01, p.z + Math.sin(a) * (off + 0.06));
      fruits.push({ pos, s: 0.088 * (0.9 + R() * 0.2) * lerp(1, 0.82, n / NODES), a, rank: R(), ripe: (R() - 0.5) * 0.34 });
    }
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * 6.283 + R() * 0.3, el2 = (R() - 0.5) * 1.5, d = V(Math.sin(el2), Math.cos(a) * Math.cos(el2), Math.sin(a) * Math.cos(el2));
      flowers.push({ pos: p.clone().addScaledVector(d, 0.14 + R() * 0.05), d, s: 0.13 * (0.8 + R() * 0.4), rank: R(), spin: R() * 6 });
    }
  }
  const leafI = inst(lg, lm, leaves); g.add(leafI);
  const top = new Group(); for (let i = 0; i < 2; i++) { const l = new Mesh(lg, lm); l.scale.setScalar(0.5); l.rotation.set(0, i ? 0.5 : -0.5, 0.1); top.add(l); } top.position.copy(curve.getPointAt(1)); g.add(top);

  const fMat = std('#ffffff', 0.28), fI = new InstancedMesh(new SphereGeometry(1, 20, 14), fMat, fruits.length);
  fI.instanceColor = new InstancedBufferAttribute(new Float32Array(fruits.length * 3), 3); fI.frustumCulled = false; fI.castShadow = true; g.add(fI);
  const tipI = new InstancedMesh(new SphereGeometry(1, 8, 6), std('#5a4a2c', 0.8), fruits.length); tipI.frustumCulled = false; g.add(tipI);
  const flI = new InstancedMesh(flowerGeo(), std('#ffffff', 0.55, 0, { side: DoubleSide, emissive: '#fff6ea', emissiveIntensity: 0.12 }), flowers.length); flI.frustumCulled = false; g.add(flI);
  const stI = new InstancedMesh(new SphereGeometry(1, 6, 5), std('#e3c25a', 0.6), flowers.length); stI.frustumCulled = false; g.add(stI);

  // the picking basket and its heap of cherries
  const basket = basketGeo(M); basket.position.set(0.25, 0, 0.55); g.add(basket);
  const heap = [], cr = [col(CHERRY), col('#a3152c'), col('#d6343c')];
  for (let i = 0; i < 190; i++) { const lay = i / 190, r = Math.sqrt(R()) * (0.34 + lay * 0.17), a = R() * 6.283; heap.push({ p: [Math.cos(a) * r, 0.1 + lay * 0.36 + (0.5 - r) * 0.22 * lay, Math.sin(a) * r], s: [0.062, 0.068, 0.062], c: cr[(R() * 3) | 0] }); }
  const heapI = inst(new SphereGeometry(1, 12, 9), std('#ffffff', 0.3), heap); basket.add(heapI);
  const core = new Mesh(new CylinderGeometry(0.5, 0.42, 0.02, 32), std('#8d1226', 0.6)); basket.add(core);

  // rain
  const NR = 90, rp = new Float32Array(NR * 6), rain = []; for (let i = 0; i < NR; i++) rain.push([-3.4 + R() * 6.8, R() * 3, -1 + R() * 2.2, 0.8 + R() * 0.5]);
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(rp, 3));
  const rm = new LineBasicMaterial({ color: '#4f8fae', transparent: true, opacity: 0 }), rl = new LineSegments(rg, rm); rl.frustumCulled = false; g.add(rl);
  shade(g);

  const st = { ...YEAR[parseInt(el.dataset.month || '12', 10)] }, c = new Color(), G1 = col('#4f9a45'), G2 = col('#8db544'), YE = col('#f0a52a'), RE = col(CHERRY), RD = col('#96112a'), z = V(0, 0, 1);
  function paint() {
    fruits.forEach((f, i) => {
      const gone = f.rank < st.pick ? 1 : 0, s = gone ? 0 : f.s * smooth(0, 1, 0.12 + st.fr * 0.88) * (st.fr > 0.02 ? 1 : 0);
      const drop = f.pos;
      tmp.position.copy(drop); tmp.rotation.set(f.a, 0, 0); tmp.scale.set(tiny(s * 0.94), tiny(s * 1.12), tiny(s * 0.94)); tmp.updateMatrix(); fI.setMatrixAt(i, tmp.matrix);
      const d = V(0, Math.cos(f.a), Math.sin(f.a)).multiplyScalar(s * 1.08);
      tmp.position.copy(drop).add(d); tmp.scale.setScalar(tiny(s * 0.17)); tmp.updateMatrix(); tipI.setMatrixAt(i, tmp.matrix);
      const r = clamp(st.ripe + f.ripe * (1 - Math.abs(st.ripe * 2 - 1) * 0.6) * (st.ripe > 0.03 ? 1 : 0.2), 0, 1);
      if (r < 0.35) c.lerpColors(G1, G2, r / 0.35); else if (r < 0.6) c.lerpColors(G2, YE, (r - 0.35) / 0.25); else if (r < 0.82) c.lerpColors(YE, RE, (r - 0.6) / 0.22); else c.lerpColors(RE, RD, (r - 0.82) / 0.18 * 0.7);
      fI.setColorAt(i, c);
    });
    flowers.forEach((f, i) => {
      const s = f.s * smooth(f.rank * 0.6, f.rank * 0.6 + 0.35, st.fl);
      tmp.position.copy(f.pos); tmp.quaternion.setFromUnitVectors(z, f.d); tmp.rotateZ(f.spin); tmp.scale.setScalar(tiny(s)); tmp.updateMatrix(); flI.setMatrixAt(i, tmp.matrix);
      tmp.position.addScaledVector(f.d, 0.03); tmp.scale.setScalar(tiny(s * 0.17)); tmp.updateMatrix(); stI.setMatrixAt(i, tmp.matrix);
    });
    tmp.rotation.set(0, 0, 0);
    [fI, tipI, flI, stI].forEach((m) => { m.instanceMatrix.needsUpdate = true; }); fI.instanceColor.needsUpdate = true;
    const fill = st.fr > 0.98 ? st.pick : 0; heapI.count = Math.floor(fill / 0.86 * heap.length); heapI.visible = heapI.count > 0;
    core.visible = fill > 0.05; core.position.y = 0.05 + fill * 0.33; core.scale.set(1 + fill * 0.12, 1, 1 + fill * 0.12);
  }
  paint();
  return {
    group: g, spin: 0, still: true, sway: 0.09, rot: 0.05, clamp: 0.6, elev: 0.1, look: 0.82, back: 0.05, margin: 1.06, fov: 28,
    size: { w: 5.6, h: 2.4 }, center: { x: 0, z: 0 }, sun: [2.5, 5, 4], envI: 0.95, shadow: true,
    update(t, dt, v, reduce) {
      const to = YEAR[clamp(parseInt(el.dataset.month || '12', 10), 1, 12)]; let d = 0;
      for (const k in to) { const e = to[k] - st[k]; d = Math.max(d, Math.abs(e)); st[k] = reduce || Math.abs(e) < 0.003 ? to[k] : st[k] + e * Math.min(1, dt * 4.5); }
      if (d > 0.0001) paint();
      const wet = st.rain; rm.opacity = wet * 0.55; rl.visible = wet > 0.05;
      if (rl.visible) { rain.forEach(([x, y, zz, s], i) => { const yy = 3 - ((3 - y + (reduce ? 0 : t * 3.4 * s)) % 3); const on = i / NR < wet; rp.set(on ? [x + yy * 0.08, yy, zz, x + yy * 0.08 + 0.012, yy + 0.16, zz] : [0, -9, 0, 0, -9, 0], i * 6); }); rg.attributes.position.needsUpdate = true; }
      return !reduce || d > 0.003;
    },
  };
}

/* ---------- the shared centre: six stations stepping down a slope ---------- */

const STN = [
  { x: -3.3, y: 1.15 }, { x: -2.0, y: 0.92 }, { x: -0.72, y: 0.69 }, { x: 0.62, y: 0.46 }, { x: 2.1, y: 0.23 }, { x: 3.62, y: 0.08 },
];
const PARCH = '#e6cf9c';
function plinth(w, d, h, topCol) {
  const g = new Group();
  const wall = tex(256, 128, (c, W, H) => {
    c.fillStyle = '#8f8a80'; c.fillRect(0, 0, W, H); const R = rng(5);
    for (let y = 0; y < H; y += 21) for (let x = -(y % 2) * 14; x < W; x += 34) { const k = 120 + R() * 60; c.fillStyle = `rgb(${k + 14},${k + 4},${k - 10})`; c.beginPath(); c.roundRect(x + 1.5, y + 1.5, 31, 18, 6); c.fill(); }
  });
  wall.wrapS = wall.wrapT = RepeatWrapping; wall.repeat.set(w * 1.2, h * 1.4);
  const s = std('#ffffff', 0.95, 0, { map: wall });
  const m = new Mesh(new BoxGeometry(w, h, d), [s, s, std(topCol, 0.95), s, s, s]); m.position.y = -h / 2; g.add(m);
  return g;
}
function gableRoof(w, d, rise, mat) {
  const s = new Shape(), r = d / 2; s.moveTo(-r, 0); s.lineTo(0, rise); s.lineTo(r, 0); s.lineTo(r - 0.03, -0.03); s.lineTo(0, rise - 0.045); s.lineTo(-r + 0.03, -0.03); s.closePath();
  const m = new Mesh(new ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), mat); m.rotation.y = Math.PI / 2; m.position.x = -w / 2;
  const g = new Group(); g.add(m); return g;
}
function tileTex() {
  const t = tex(128, 128, (c, w, h) => { c.fillStyle = '#b4533a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 16) { const g = c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, '#7f3221'); g.addColorStop(0.5, '#cd6a4b'); g.addColorStop(1, '#7f3221'); c.fillStyle = g; c.fillRect(x, y, 16, 30); c.fillStyle = 'rgba(50,15,8,.5)'; c.fillRect(x, y + 28, 16, 4); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 3); return t;
}
function sackGeo() {
  const g = new SphereGeometry(1, 28, 18), p = g.attributes.position, e = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i < p.count; i++) {
    let x = e(p.getX(i), 0.42), y = e(p.getY(i), 0.62), z = e(p.getZ(i), 0.5);
    y *= 1 - 0.18 * x * x; z *= 1 - 0.1 * x * x; x *= 1 + 0.05 * Math.abs(z);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function heapOf(n, rx, rz, h, s, cols, seed) {
  const R = rng(seed), out = [];
  for (let i = 0; i < n; i++) { const r = Math.sqrt(R()), a = R() * 6.283; out.push({ p: [Math.cos(a) * r * rx, h * (1 - r * r) + (R() - 0.5) * s, Math.sin(a) * r * rz], s: [s, s * 0.8, s * 0.8], r: [R(), R() * 6, 0], c: cols[(R() * cols.length) | 0] }); }
  return out;
}
const boxOf = (n, w, d, h, s, cols, seed) => { const R = rng(seed), out = []; for (let i = 0; i < n; i++) out.push({ p: [(R() - 0.5) * w, h + (R() - 0.5) * s * 0.8, (R() - 0.5) * d], s: [s, s * 0.7, s * 0.75], r: [R(), R() * 6, 0], c: cols[(R() * cols.length) | 0] }); return out; };
const REDS = ['#c61f35', '#a3152c', '#d6343c', '#d9542f'], PARS = ['#e6cf9c', '#dcc08a', '#efdcb2'];

function centreView(M, el) {
  const g = new Group(), D = 1.7;
  const pebble = new SphereGeometry(1, 8, 6), pm = std('#ffffff', 0.5), pp = std('#ffffff', 0.85);
  const S = STN.map((q, i) => { const s = new Group(); s.position.set(q.x, q.y, 0); const w = [1.24, 1.24, 1.22, 1.36, 1.5, 1.5][i]; s.add(plinth(w, D, q.y + 0.24, ['#7f9a58', '#b9b5aa', '#b9b5aa', '#b9b5aa', '#7f9a58', '#7f9a58'][i])); g.add(s); return s; });

  // 1. weigh and float
  { const s = S[0];
    s.add(box(0.42, 0.05, 0.36, M.steelDk, -0.3, 0.05, 0.38), cyl(0.018, 0.018, 0.6, M.steel, -0.3, 0.35, 0.18, 10));
    const face = tex(128, 128, (c) => { c.fillStyle = '#f6f3ea'; c.beginPath(); c.arc(64, 64, 62, 0, 6.29); c.fill(); c.strokeStyle = '#22302f'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; c.lineWidth = i % 6 ? 2 : 5; c.beginPath(); c.moveTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.lineTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.stroke(); } c.fillStyle = '#22302f'; c.font = `800 22px ${FACE}`; c.textAlign = 'center'; c.fillText('kg', 64, 100); });
    const dial = cyl(0.14, 0.14, 0.05, M.dark, -0.3, 0.72, 0.18, 32); dial.rotation.x = Math.PI / 2; s.add(dial);
    const f = new Mesh(new CircleGeometry(0.128, 32), std('#ffffff', 0.6, 0, { map: face })); f.position.set(-0.3, 0.72, 0.207); s.add(f);
    const nd = new Group(); nd.position.set(-0.3, 0.72, 0.213); nd.add(box(0.008, 0.1, 0.004, std('#c61f35', 0.5), 0, 0.045, 0)); s.add(nd); g.userData.needle = nd;
    const crate = std('#2f6f9f', 0.6);
    const mk = (x, y, z, sd) => { const c = new Group(); c.add(box(0.36, 0.02, 0.26, crate, 0, 0.01, 0), box(0.36, 0.15, 0.015, crate, 0, 0.085, 0.125), box(0.36, 0.15, 0.015, crate, 0, 0.085, -0.125), box(0.015, 0.15, 0.25, crate, 0.175, 0.085, 0), box(0.015, 0.15, 0.25, crate, -0.175, 0.085, 0)); c.add(inst(pebble, pm, boxOf(120, 0.32, 0.22, 0.135, 0.024, REDS, sd))); c.position.set(x, y, z); return c; };
    s.add(mk(-0.3, 0.075, 0.38, 3), mk(-0.33, 0, -0.5, 4), mk(-0.33, 0.16, -0.5, 6));
    const tank = new Group(); tank.position.set(0.3, 0, -0.1); const cw = 0.045;
    tank.add(box(0.5, 0.3, cw, M.concrete, 0, 0.15, 0.42), box(0.5, 0.3, cw, M.concrete, 0, 0.15, -0.42), box(cw, 0.3, 0.84, M.concrete, 0.25, 0.15, 0), box(cw, 0.3, 0.84, M.concrete, -0.25, 0.15, 0), box(0.46, 0.02, 0.8, M.water, 0, 0.24, 0));
    const fl = inst(pebble, pm, boxOf(110, 0.42, 0.76, 0.25, 0.024, ['#c61f35', '#d9542f', '#8f9a3a', '#a3152c'], 8)); tank.add(fl); g.userData.floaters = fl; s.add(tank); }
  // 2. pulper
  { const s = S[1], grn = std('#2f7a55', 0.45, 0.2);
    [[-0.28, 0.24], [0.28, 0.24], [-0.28, -0.24], [0.28, -0.24]].forEach(([x, z]) => s.add(beam(V(x * 1.15, 0, z * 1.15), V(x, 0.46, z), 0.022, M.steelDk)));
    s.add(box(0.7, 0.05, 0.58, grn, 0, 0.46, 0));
    const body = new Mesh(new CylinderGeometry(0.21, 0.21, 0.5, 32), grn); body.rotation.z = Math.PI / 2; body.position.set(0, 0.62, 0); s.add(body);
    const hop = new Mesh(new CylinderGeometry(0.4, 0.13, 0.3, 4, 1, true), std('#e0b23a', 0.5, 0.1, { side: DoubleSide })); hop.rotation.y = Math.PI / 4; hop.position.set(0, 0.97, 0); s.add(hop);
    const hp = inst(pebble, pm, heapOf(150, 0.24, 0.24, 0.06, 0.024, REDS, 11)); hp.position.set(0, 1.05, 0); s.add(hp);
    const wheel = new Group(); wheel.position.set(0.33, 0.62, 0); const rim = new Mesh(new TorusGeometry(0.2, 0.022, 10, 36), M.dark); rim.rotation.y = Math.PI / 2; wheel.add(rim);
    for (let i = 0; i < 3; i++) { const b = box(0.02, 0.4, 0.03, M.steelDk); b.rotation.x = i * Math.PI / 3; wheel.add(b); } s.add(wheel); g.userData.wheel = wheel;
    const chute = box(0.24, 0.02, 0.36, M.steel, 0, 0.36, 0.38); chute.rotation.x = 0.55; s.add(chute);
    const skins = inst(pebble, pm, heapOf(170, 0.28, 0.2, 0.15, 0.027, ['#8d1f2c', '#a83a3a', '#6e1a22'], 12)); skins.position.set(0, 0.0, 0.62); s.add(skins); }
  // 3. fermenting tanks
  { const s = S[2];
    [-0.38, 0.38].forEach((z, k) => { const t = new Group(); t.position.set(0, 0, z);
      t.add(box(0.9, 0.46, 0.05, M.concrete, 0, 0.23, 0.33), box(0.9, 0.46, 0.05, M.concrete, 0, 0.23, -0.33), box(0.05, 0.46, 0.7, M.concrete, 0.45, 0.23, 0), box(0.05, 0.46, 0.7, M.concrete, -0.45, 0.23, 0));
      t.add(box(0.86, 0.02, 0.62, std('#d9c08a', 0.9), 0, 0.31, 0), inst(pebble, pp, boxOf(420, 0.8, 0.58, 0.33, 0.021, PARS, 20 + k)));
      if (k === 0) t.add(box(0.86, 0.015, 0.62, M.water, 0, 0.37, 0)); s.add(t); });
    s.add(beam(V(0.28, 0.34, 0.5), V(0.5, 1.0, 0.62), 0.016, M.wood)); const pd = box(0.2, 0.02, 0.14, M.wood, 0.27, 0.34, 0.49); s.add(pd); }
  // 4. washing channel, folded back on itself
  { const s = S[3], seg = [[-0.6, 0.6, 0.58, 0.58], [0.55, 0.55, 0.62, 0.0], [0.6, -0.6, 0.0, 0.0], [-0.55, -0.55, 0.05, -0.58], [-0.6, 0.62, -0.58, -0.58]];
    seg.forEach(([x0, x1, z0, z1]) => { const L = Math.abs(x1 - x0), Z = Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (L > Z) { s.add(box(L, 0.2, 0.04, M.concrete, cx, 0.1, cz + 0.14), box(L, 0.2, 0.04, M.concrete, cx, 0.1, cz - 0.14), box(L, 0.02, 0.26, M.water, cx, 0.13, cz)); }
      else s.add(box(0.26, 0.02, Z - 0.2, M.water, cx, 0.13, cz)); });
    s.add(box(0.04, 0.2, 0.86, M.concrete, 0.7, 0.1, 0.29), box(0.04, 0.2, 0.86, M.concrete, -0.7 + 0.02, 0.1, -0.29)); }
  // 5. raised drying beds under a clear roof
  { const s = S[4];
    for (let i = 0; i < 3; i++) { const b = new Group(); b.position.set(0, 0.34, -0.52 + i * 0.52);
      b.add(box(1.32, 0.02, 0.36, std(i === 2 ? '#cbb487' : '#d8c08c', 0.95)), box(1.36, 0.05, 0.02, M.wood, 0, 0.02, 0.185), box(1.36, 0.05, 0.02, M.wood, 0, 0.02, -0.185), box(0.02, 0.05, 0.37, M.wood, 0.67, 0.02, 0), box(0.02, 0.05, 0.37, M.wood, -0.67, 0.02, 0));
      [-0.6, 0, 0.6].forEach((x) => [-0.15, 0.15].forEach((z) => b.add(cyl(0.014, 0.014, 0.34, M.woodDk, x, -0.17, z, 6))));
      b.add(inst(pebble, pp, boxOf(560, 1.28, 0.33, 0.02, 0.018, i === 0 ? ['#c98a4b', '#b3563a', '#a3152c'] : PARS, 30 + i))); s.add(b); }
    const pts = [], film = std('#e9f6f8', 0.15, 0, { transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false });
    const arch = new Mesh(new CylinderGeometry(0.9, 0.9, 1.44, 36, 1, true, 0, Math.PI), film); arch.rotation.z = Math.PI / 2; arch.rotation.y = 0; arch.rotation.x = 0; arch.scale.set(0.62, 1, 1); arch.position.y = 0.62; s.add(arch);
    for (let k = -1; k <= 1; k++) { const hoop = new Mesh(new TorusGeometry(0.9, 0.013, 8, 40, Math.PI), M.steel); hoop.rotation.y = Math.PI / 2; hoop.scale.set(1, 0.62, 1); hoop.position.set(k * 0.7, 0.62, 0); s.add(hoop); [-0.84, 0.84].forEach((z) => s.add(cyl(0.013, 0.013, 0.64, M.steel, k * 0.7, 0.31, z * 1.07, 8))); }
    const rake = new Group(); rake.add(beam(V(0, 0, 0), V(0.1, 0.42, 0.62), 0.011, M.wood), box(0.22, 0.03, 0.02, M.woodDk)); for (let i = 0; i < 6; i++) rake.add(box(0.008, 0.045, 0.008, M.woodDk, -0.095 + i * 0.038, -0.025, 0)); rake.position.set(0, 0.4, 0.42); s.add(rake); g.userData.rake = rake; }
  // 6. the store
  const lampMat = new MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffc561', emissiveIntensity: 1.6 });
  { const s = S[5], wall = std('#f0e6d2', 0.9), band = std('#2f6b4a', 0.9), roofM = std('#ffffff', 0.85, 0, { map: tileTex() });
    s.add(box(1.24, 0.95, 0.05, wall, 0, 0.475, -0.6), box(0.05, 0.95, 1.1, wall, 0.6, 0.475, -0.07), box(0.05, 0.95, 1.1, wall, -0.6, 0.475, -0.07), box(1.25, 0.16, 0.052, band, 0, 0.08, -0.6), box(0.054, 0.16, 1.11, band, 0.6, 0.08, -0.07), box(0.054, 0.16, 1.11, band, -0.6, 0.08, -0.07));
    const r = gableRoof(1.5, 1.6, 0.42, roofM); r.position.set(0, 0.95, -0.06); s.add(r);
    const sg = sackGeo(), list = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) list.push({ p: [-0.36 + x * 0.35, 0.09 + y * 0.135, -0.38 + z * 0.3], s: [0.17, 0.075, 0.125], r: [0, (hash2(x + y, z) - 0.5) * 0.14, 0], c: tint('#ffffff', 0.08, rng(x * 7 + y * 3 + z + 1)) });
    s.add(inst(sg, M.jute, list), box(1.05, 0.03, 0.62, M.wood, 0, 0.012, -0.24));
    s.add(ball(0.035, lampMat, 0, 0.86, 0.1), cyl(0.004, 0.004, 0.1, M.dark, 0, 0.92, 0.1, 5)); }
  // chutes between the stations
  const mid = (i) => V(STN[i].x, STN[i].y, 0);
  [[0, 1, 0.42, 1.12, 0], [1, 2, 0.34, 0.5, -0.38], [2, 3, 0.3, 0.24, 0.58], [3, 4, 0.18, 0.4, -0.52]].forEach(([a, b, ya, yb, z]) => {
    const A = mid(a).add(V(0.5, ya, z)), B = mid(b).add(V(b === 1 ? -0.16 : -0.5, yb, z)); g.add(beam(A, B, 0.036, M.steel, 12));
  });
  // small bushes around the terraces
  const R = rng(4), bl = []; STN.forEach((q, i) => { for (let k = 0; k < 4; k++) bl.push({ p: [q.x - 0.5 + R() * 1.0, q.y + 0.05, k % 2 ? 0.8 : -0.8], s: 0.05 + R() * 0.045, r: [0, R() * 6, 0], c: tint('#3f8a4a', 0.1, R) }); });
  g.add(inst(blobGeo(1, 0.4, 3), M.leaves, bl));
  shade(g);

  const foc = { x: 0.15, y: 0.8, d: 1, k: 0 }, W = 8.7, H = 2.9; let asp = 1;
  return {
    group: g, raw: true, spin: 0, still: true, sway: 0.05, rot: -0.12, clamp: 0.5, sun: [-3, 6, 4.5], cast: 5, envI: 0.75, fov: 26,
    fit(camera, aspect) { asp = aspect; },
    update(t, dt, v, reduce) {
      const n = parseInt(el.dataset.step || '0', 10), q = STN[n - 1];
      const tx = q ? q.x : 0.15, ty = q ? q.y + 0.42 : 0.74, tw = q ? 2.3 : W, th = q ? 1.95 : H, k = reduce ? 1 : Math.min(1, dt * 3.2);
      foc.w ??= tw; foc.h ??= th; if (foc.k === 0) { foc.x = tx; foc.y = ty; foc.k = 1; }
      const ox = foc.x; foc.x += (tx - foc.x) * k; foc.y += (ty - foc.y) * k; foc.w += (tw - foc.w) * k; foc.h += (th - foc.h) * k;
      const tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(foc.h / 2 / tan, foc.w / 2 / (tan * asp)) + 0.8, c = v.camera, a = v.pivot.rotation.y;
      const wx = foc.x * Math.cos(a), wz = -foc.x * Math.sin(a);
      c.aspect = asp; c.fov = 26; c.position.set(wx, foc.y + d * 0.34, wz + d); c.lookAt(wx, foc.y, wz); c.updateProjectionMatrix();
      const T = reduce ? 0 : t; g.userData.wheel.rotation.x = -T * 2.4; g.userData.floaters.position.y = Math.sin(T * 1.6) * 0.006;
      g.userData.needle.rotation.z = -1.9 + Math.sin(T * 0.8) * 0.06; g.userData.rake.position.x = Math.sin(T * 0.9) * 0.42;
      return !reduce || Math.abs(ox - foc.x) > 0.001;
    },
  };
}

/* ---------- one lot: a sack for every grower ---------- */

function vehicle(M, L, load, cab, axles) {
  const g = new Group(), body = std(cab, 0.4), glass = std('#22343d', 0.15, 0.2), bed = std('#e9e1cf', 0.7), dk = M.dark, hh = 0.62;
  g.add(box(L, 0.08, 0.5, dk, 0, 0.24, 0));
  const cx = -L / 2 + 0.27;
  g.add(box(0.5, 0.42, 0.62, body, cx, 0.46, 0), box(0.4, 0.28, 0.58, body, cx + 0.05, 0.8, 0), box(0.02, 0.22, 0.5, glass, cx - 0.155, 0.8, 0), box(0.24, 0.18, 0.585, glass, cx + 0.04, 0.82, 0), box(0.02, 0.07, 0.5, std('#f4f2ec', 0.5), cx - 0.255, 0.36, 0));
  [-0.22, 0.22].forEach((z) => { const l = ball(0.04, std('#fff6da', 0.2, 0, { emissive: '#ffd98a', emissiveIntensity: 0.8 }), cx - 0.255, 0.5, z, 12); g.add(l); });
  const bl = L - 0.6, bx = L / 2 - bl / 2; g.add(box(bl, 0.05, 0.68, bed, bx, 0.3, 0));
  [-0.33, 0.33].forEach((z) => { g.add(box(bl, hh * 0.5, 0.03, bed, bx, 0.45, z)); for (let i = 0; i <= Math.round(bl / 0.3); i++) g.add(box(0.03, hh * 0.5, 0.045, body, bx - bl / 2 + 0.015 + i * (bl - 0.03) / Math.round(bl / 0.3), 0.45, z)); });
  g.add(box(0.03, hh * 0.5, 0.66, bed, L / 2, 0.45, 0));
  const xs = [cx + 0.02]; for (let i = 0; i < axles; i++) xs.push(L / 2 - 0.28 - i * 0.32);
  xs.forEach((x) => [-0.29, 0.29].forEach((z) => { const w = cyl(0.15, 0.15, 0.11, std('#1c2224', 0.9), x, 0.15, z, 24); w.rotation.x = Math.PI / 2; const h = cyl(0.07, 0.07, 0.12, M.steel, x, 0.15, z, 16); h.rotation.x = Math.PI / 2; g.add(w, h); }));
  const s = [], R = rng(6); for (let l = 0; l < load; l++) for (let i = 0; i < Math.floor(bl / 0.37); i++) for (let z = -1; z <= 1; z += 2) s.push({ p: [bx - bl / 2 + 0.2 + i * 0.37, 0.4 + l * 0.14, z * 0.155], s: [0.18, 0.078, 0.145], r: [0, (R() - 0.5) * 0.1, 0], c: tint('#ffffff', 0.08, R) });
  g.add(inst(sackGeo(), M.jute, s));
  return shade(g);
}
function lotView(M, el) {
  const g = new Group(), R = rng(19), NX = 5, NZ = 4, NY = 5, SX = 0.4, SY = 0.165, SZ = 0.31;
  const floor = new Mesh(new CylinderGeometry(3.15, 3.15, 0.08, 72), std('#5c6f8f', 0.95)); floor.position.y = -0.04; floor.scale.z = 0.62; floor.receiveShadow = true; g.add(floor);
  const pal = new Group(); pal.position.set(-1.12, 0, -0.1); g.add(pal);
  for (let i = 0; i < 6; i++) pal.add(box(NX * SX + 0.1, 0.03, 0.17, M.wood, 0, 0.115, -0.56 + i * 0.224)); [-0.9, 0, 0.9].forEach((x) => pal.add(box(0.1, 0.1, 1.3, M.woodDk, x, 0.05, 0)));
  const slots = [];
  for (let y = 0; y < NY; y++) for (let z = NZ - 1; z >= 0; z--) for (let x = 0; x < NX; x++) slots.push({ x: (x - (NX - 1) / 2) * SX + (R() - 0.5) * 0.03, y: 0.13 + SY * (y + 0.5), z: (z - (NZ - 1) / 2) * SZ + (R() - 0.5) * 0.02, r: (R() - 0.5) * 0.12, k: 0 });
  // fill the back rows first, so the pile steps down towards the viewer
  slots.sort((a, b) => (a.y * 1.0 - a.z * -0.32) - (b.y * 1.0 - b.z * -0.32));
  const sacks = new InstancedMesh(sackGeo(), M.jute, slots.length); sacks.frustumCulled = false; pal.add(sacks);
  slots.forEach((s, i) => sacks.setColorAt(i, tint('#ffffff', 0.12, R)));
  const tagG = new BoxGeometry(0.07, 0.1, 0.004), tags = new InstancedMesh(tagG, std('#ffffff', 0.7), slots.length); tags.frustumCulled = false; pal.add(tags);
  const TC = ['#f3b800', '#c61f35', '#3f8a4a', '#f4f2ec', '#2f8fae']; slots.forEach((s, i) => tags.setColorAt(i, col(TC[(R() * 5) | 0])));

  // the weighing board
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const cx = cv.getContext('2d'), bt = new CanvasTexture(cv); bt.colorSpace = SRGBColorSpace; bt.anisotropy = 4;
  const post = new Group(); post.position.set(0.42, 0, -0.55); post.rotation.y = -0.12; g.add(post);
  post.add(cyl(0.025, 0.025, 1.25, M.steel, -0.3, 0.62, 0, 10), cyl(0.025, 0.025, 1.25, M.steel, 0.3, 0.62, 0, 10), box(0.98, 0.6, 0.05, M.dark, 0, 1.32, 0));
  const scr = new Mesh(new PlaneGeometry(0.92, 0.54), new MeshBasicMaterial({ map: bt, toneMapped: false })); scr.position.set(0, 1.32, 0.027); post.add(scr);
  function board(n, kg) {
    cx.fillStyle = '#0f1a26'; cx.fillRect(0, 0, 512, 300); cx.textAlign = 'center';
    cx.fillStyle = '#ffb273'; cx.font = `600 40px ${FACE}`; cx.fillText('Shared lot', 256, 62);
    cx.fillStyle = '#ffe08a'; cx.font = `800 118px ${FACE}`; cx.fillText(kg.toLocaleString('en-IN') + ' kg', 256, 180, 480);
    cx.fillStyle = '#b9c8dc'; cx.font = `600 40px ${FACE}`; cx.fillText(`${n} growers`, 256, 252); bt.needsUpdate = true;
  }
  const V3 = [vehicle(M, 1.5, 1, '#f4f2ec', 1), vehicle(M, 2.0, 2, '#f3b800', 1), vehicle(M, 2.7, 3, '#d8542f', 2)];
  V3.forEach((q) => { q.rotation.y = -0.42; q.userData.k = 0; g.add(q); });
  shade(g); [sacks, tags].forEach((m) => { m.castShadow = true; });
  let shown = 0, last = -1;
  return {
    group: g, spin: 0.1, still: true, sway: 0.08, rot: 0.02, clamp: 0.5, elev: 0.3, look: 0.86, back: 0.02, margin: 1.0, fov: 27,
    size: { w: 6.5, h: 1.95 }, center: { x: 0.12, z: 0 }, sun: [-2.5, 5, 4], cast: 0, envI: 0.75, shadow: false,
    update(t, dt, v, reduce) {
      const n = clamp(parseInt(el.dataset.growers || '40', 10), 1, 100), kg = n * 120;
      if (n !== last) { last = n; board(n, kg); }
      const from = shown; shown = reduce ? n : shown + clamp(n - shown, -dt * 70, dt * 70);
      let busy = Math.abs(shown - from) > 0.001;
      slots.forEach((s, i) => {
        const to = i < shown ? 1 : 0, was = s.k; s.k = reduce ? to : (to > s.k ? Math.min(1, s.k + dt * 3) : Math.max(0, s.k - dt * 5)); if (s.k !== was) busy = true;
        const drop = (1 - s.k) * (1 - s.k) * 1.1;
        tmp.position.set(s.x, s.y + drop, s.z); tmp.rotation.set(0, s.r, 0); tmp.scale.set(...(s.k > 0.02 ? [0.205, 0.092, 0.158] : [0.0001, 0.0001, 0.0001])); tmp.updateMatrix(); sacks.setMatrixAt(i, tmp.matrix);
        tmp.position.set(s.x + 0.1, s.y + drop - 0.012, s.z + 0.162); tmp.rotation.set(0.1, s.r, 0.12); tmp.scale.setScalar(s.k > 0.02 ? 0.85 : 0.0001); tmp.updateMatrix(); tags.setMatrixAt(i, tmp.matrix);
      });
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
      sacks.instanceMatrix.needsUpdate = true; tags.instanceMatrix.needsUpdate = true;
      const pick = kg <= 1500 ? 0 : kg <= 5000 ? 1 : 2;
      V3.forEach((q, i) => {
        const to = i === pick ? 1 : 0; q.userData.k = reduce ? to : q.userData.k + clamp(to - q.userData.k, -dt * 3, dt * 1.6); if (q.userData.k !== to) busy = true;
        const k = q.userData.k, e = 1 - Math.pow(1 - k, 3); q.visible = k > 0.01; q.position.set(1.55 + (1 - e) * 2.2, 0, 0.28 + (1 - e) * 0.9); q.scale.setScalar(tiny(Math.min(1, k * 2.5)));
      });
      return !reduce || busy;
    },
  };
}

function BUILD(M) {
  return {
    valley: (el) => valleyView(M, el),
    garden: (el) => gardenView(M, el),
    branch: (el) => branchView(M, el),
    centre: (el) => centreView(M, el),
    lot: (el) => lotView(M, el),
  };
}
