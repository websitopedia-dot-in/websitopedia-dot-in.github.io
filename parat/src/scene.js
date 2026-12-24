/*
 * Parat Bakers (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own small scene into the slot's rectangle
 * with a scissor viewport. The colony market, the oven, the dough, the box and
 * the cake are all built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-mood (market), data-batch
 * (oven), data-folds / data-bake (fold), data-items / data-shut (box) or
 * data-cake (cake, a small JSON string).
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
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight,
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

const FACE = '"Modak", "Palanquin", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('400 64px "Modak"', 'Pप'), document.fonts.load('700 40px "Palanquin"', 'Pप'), document.fonts.load('400 40px "Bagel Fat One"')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A bakery at night: tube lights overhead, a warm oven to one side.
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

/* ---------- small helpers and shared materials ---------- */

const BODY = '"Palanquin", system-ui, sans-serif';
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
    food: std('#ffffff', 0.62, 0, { vertexColors: true }),
    cream: std('#ffffff', 0.42, 0, { vertexColors: true }),
    leaves: std('#ffffff', 0.85, 0, { vertexColors: true }),
    bark: std('#6b5648', 0.95),
    white: std('#f6f7f0', 0.6),
    steel: std('#cdd2d0', 0.28, 0.9),
    steelDk: std('#767c7b', 0.4, 0.85),
    iron: std('#2b2a29', 0.55, 0.5),
    brass: std('#d9a23c', 0.28, 0.95),
    wood: std('#94643d', 0.8),
    pista: std('#b9d8b0', 0.8),
    red: std('#c4281a', 0.55),
    butter: std('#ffdf86', 0.5),
    board: std('#fbfaf2', 0.75),
    dark: std('#24201d', 0.7),
    glass: std('#e8f6f0', 0.06, 0, { transparent: true, opacity: 0.16, depthWrite: false }),
  };
}

/* ---------- things that come out of the oven (merged, vertex-coloured shapes) ---------- */

// A surface from a function (u, v) => [x, y, z] with an optional colour (u, v) => Color.
function grid(nu, nv, f, c) {
  const p = [], cs = [], ix = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    p.push(...f(i / nu, j / nv));
    if (c) { const k = c(i / nu, j / nv); cs.push(k.r, k.g, k.b); }
    if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  if (c) g.setAttribute('color', new BufferAttribute(new Float32Array(cs), 3));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}
// Colour a shape by position; f gets (x, y, z) and gives a Color, or pass one colour.
function paint(g, f) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), one = typeof f === 'function' ? null : col(f);
  for (let i = 0; i < p.count; i++) { const k = one || f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); Array.isArray(s) ? tmp.scale.set(...s) : tmp.scale.setScalar(s); tmp.updateMatrix(); g.applyMatrix4(tmp.matrix);
  tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); return g;
};
function join(list) {
  return mergeGeometries(list.map((g) => { const o = g.index ? g.toNonIndexed() : g.clone(); o.deleteAttribute('uv'); if (!o.attributes.color) paint(o, '#ffffff'); return o; }));
}
const mix = (a, b, t) => col(a).lerp(col(b), clamp(t, 0, 1));

const PALE = '#f3d79a', GOLD = '#dd9a3c', DEEP = '#a85a1d', CREAM = '#fff8ea', CHOC = '#3a2016';

// One leaf of puff pastry: wavy edge, slightly domed, browner towards the top.
function leafGeo(w, d, th, k, seed, raw = 0, sg = 14) {
  const g = new BoxGeometry(w, th, d, sg, 1, sg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(x) / (w / 2), ez = Math.abs(z) / (d / 2), e = Math.max(ex, ez);
    const n = noise2(x * 5 + seed * 3.1, z * 5 + seed * 1.7) - 0.5, corner = Math.pow(Math.min(ex, ez), 6) * 0.1;
    const out = 1 + (n * 0.09 * (1 - raw) + k * (1 - k) * 0.12) * smooth(0.75, 1, e) - corner;
    p.setXYZ(i, x * out, y + (1 - ex * ex * 0.8) * (1 - ez * ez * 0.8) * k * w * 0.2 * (1 - raw) + n * 0.05 * w * (1 - raw), z * out);
  }
  g.computeVertexNormals();
  return paint(g, (x, y, z) => {
    const e = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)), n = noise2(x * 9 + seed, z * 9 - seed);
    if (raw) return mix('#f6e7c2', '#fff3d6', n);
    return e > 0.93 ? mix(PALE, GOLD, k * 0.75 + n * 0.3) : mix(GOLD, DEEP, k * 0.55 * smooth(0.15, 0.9, n) + (k > 0.95 ? 0.12 : 0));
  });
}
function puffGeo(w = 1, d = 0.8, h = 0.5, n = 9, seed = 1, sg = 9) {
  const list = [];
  for (let i = 0; i < n; i++) { const k = i / (n - 1), s = 1 - 0.05 * Math.abs(k - 0.45) - 0.03 * hash2(i, seed); list.push(at(leafGeo(w * s, d * s, h / n * 0.86, k, seed + i, 0, sg), (hash2(i, 3) - 0.5) * 0.03 * w, h * (0.04 + 0.86 * k), 0, 0, (hash2(i, 5) - 0.5) * 0.05, 0)); }
  return join(list);
}
// piped cream star
function rosetteGeo(r = 0.12, h = 0.14, color = CREAM, arms = 7, seg = 5, nu = 9) {
  const c = col(color), dk = c.clone().multiplyScalar(0.86);
  return grid(nu, arms * seg, (u, v) => { const a = v * Math.PI * 2, R = r * Math.pow(1 - u, 0.62) * (1 + 0.2 * Math.cos(arms * (a + u * 1.9))); return [Math.sin(a) * R, u * h, Math.cos(a) * R]; }, (u, v) => { const k = 0.5 + 0.5 * Math.cos(arms * (v * Math.PI * 2 + u * 1.9)); return dk.clone().lerp(c, k); });
}
const cherryGeo = (r = 0.07, s = 14) => join([paint(new SphereGeometry(r, s, s - 4), (x, y) => mix('#8f0f16', '#e0212b', y / r * 0.5 + 0.6)), paint(at(new CylinderGeometry(r * 0.07, r * 0.09, r * 1.9, 5), r * 0.25, r * 1.6, 0, 0, 0, -0.3), '#5d6b25')]);
const shaveGeo = (seed = 1, n = 16, R = 0.3, y = 0) => join(Array.from({ length: n }, (_, i) => { const a = hash2(i, seed) * 6.28, q = Math.sqrt(hash2(i, seed + 1)) * R; return paint(at(new BoxGeometry(0.1 + hash2(i, 7) * 0.08, 0.008, 0.024), Math.cos(a) * q, y + 0.015 + hash2(i, 4) * 0.035, Math.sin(a) * q, hash2(i, 5) - 0.5, hash2(i, 6) * 6, hash2(i, 8) - 0.5), i % 3 ? '#3a2016' : '#5b3420'); }));

function creamRollGeo(nu = 70, nv = 22) {
  const turns = 7, body = grid(nu, nv, (u, v) => {
    const a = v * Math.PI * 2, q = (u * turns - v + turns) % 1, r = (0.15 + 0.085 * u) * (0.9 + 0.16 * Math.sqrt(1 - Math.pow(2 * q - 1, 2) * 0.96));
    return [(u - 0.5) * 0.92, Math.cos(a) * r, Math.sin(a) * r];
  }, (u, v) => { const q = (u * turns - v + turns) % 1; return mix(DEEP, '#e7a94c', Math.sin(q * Math.PI) * 0.9 + (0.5 - 0.5 * Math.cos(v * 6.28)) * 0.1); });
  return at(join([body, at(rosetteGeo(0.2, 0.14), 0.42, 0, 0, 0, 0, -Math.PI / 2), at(rosetteGeo(0.13, 0.09), -0.42, 0, 0, 0, 0, Math.PI / 2)]), 0, 0.23, 0);
}
const bunGeo = (r = 0.25) => paint(at(new SphereGeometry(r, 20, 14), 0, r * 0.62, 0, 0, 0, 0, [1.06, 0.78, 1.06]), (x, y) => mix('#f5dfae', '#b4661f', smooth(r * 0.45, r * 1.2, y)));
const pavGeo = (nx = 3, nz = 2) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push(at(bunGeo(0.27), (i - (nx - 1) / 2) * 0.46, 0, (j - (nz - 1) / 2) * 0.46)); return join(l); };
function loafGeo(L = 1.05) {
  const g = grid(24, 28, (u, v) => {
    const a = v * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), end = 1 - Math.pow(Math.abs(2 * u - 1), 9) * 0.25;
    const hump = 0.06 * Math.abs(Math.sin(u * Math.PI * 3)); let x = Math.sign(sx) * Math.pow(Math.abs(sx), 0.45) * 0.23, y = Math.sign(cy) * Math.pow(Math.abs(cy), 0.5) * 0.22 + 0.24;
    if (y > 0.3) { x *= 1.1; y += hump * (y - 0.3) * 6; }
    return [(u - 0.5) * L, (y - 0.24) * end + 0.24, x * end];
  });
  const caps = [-1, 1].map((s) => at(grid(1, 28, (u, v) => { const a = v * Math.PI * 2, sx = Math.sin(a), cy = Math.cos(a), k = u * 0.75; return [0, Math.sign(cy) * Math.pow(Math.abs(cy), 0.5) * 0.22 * k, Math.sign(sx) * Math.pow(Math.abs(sx), 0.45) * 0.23 * k * -s]; }), s * L * 0.5, 0.24, 0));
  return paint(join([g, ...caps]), (x, y, z) => mix('#e8b968', '#a5581b', smooth(0.24, 0.5, y) + 0.12 * noise2(x * 8, z * 8)));
}
const biscuitGeo = (r = 0.16, a = '#d9a055', b = '#b4732c') => { const g = new CylinderGeometry(r, r * 1.03, 0.055, 26, 1); at(g, 0, 0.03, 0); const l = [paint(g, (x, y, z) => mix(a, b, Math.hypot(x, z) / r * 0.7 + 0.3 * noise2(x * 30, z * 30)))]; for (let i = 0; i < 3; i++) for (let j = -1; j < 2; j++) l.push(paint(at(new CylinderGeometry(0.009, 0.009, 0.01, 6), (i - 1) * 0.07, 0.057, j * 0.06), '#8a5320')); return join(l); };
const nanGeo = (r = 0.15) => join([paint(at(new SphereGeometry(r, 20, 10, 0, 6.3, 0, 1.75), 0, r * 0.18, 0, 0, 0, 0, [1, 0.62, 1]), (x, y, z) => mix('#f2d08a', '#c98a3d', smooth(0.5, 1, Math.hypot(x, z) / r) + 0.25 * noise2(x * 24, z * 24))), ...[0, 1, 2, 3].map((i) => paint(at(new BoxGeometry(0.035, 0.014, 0.018), Math.cos(i * 2) * 0.03, r * 0.79, Math.sin(i * 2.4) * 0.03, 0, i, 0.2), i % 2 ? '#7fa642' : '#5d8430'))]);
const rusk = () => { const g = new BoxGeometry(0.34, 0.075, 0.17, 6, 1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z + (z < 0 ? -0.03 * (1 - Math.pow(x / 0.17, 2)) : 0)); } g.computeVertexNormals(); return paint(at(g, 0, 0.04, 0), (x, y, z) => mix('#e9b45f', '#b56f28', 0.8 * noise2(x * 26, z * 26) + (Math.abs(x) > 0.16 || Math.abs(z) > 0.08 ? 0.4 : 0))); };

// The square pastry every Delhi counter has: sponge, cream, sponge, cream, a swirl and a cherry.
const FLAV = {
  pine: { sponge: '#f7dd8f', cream: '#fff8ea', top: '#ffcf33', swirl: '#fff8ea', glossy: 1 },
  butter: { sponge: '#f3d79a', cream: '#f8dcae', top: '#eeb765', swirl: '#fbe6bf', nuts: 1 },
  forest: { sponge: '#4b2a1b', cream: '#fff8ea', top: '#fff8ea', swirl: '#fff8ea', shave: 1 },
  truffle: { sponge: '#4b2a1b', cream: '#5b331f', top: '#3a2016', swirl: '#6b3d25', glossy: 1 },
  rasmalai: { sponge: '#fbe9b4', cream: '#ffeab0', top: '#ffe28a', swirl: '#fff3cf', petals: 1 },
};
function pastryGeo(f, w = 0.42, d = 0.42) {
  const F = FLAV[f], l = [], hs = [[0.085, F.sponge], [0.035, F.cream], [0.075, F.sponge], [0.035, F.cream], [0.075, F.sponge], [0.04, F.top]]; let y = 0;
  hs.forEach(([h, c], i) => { l.push(paint(at(new BoxGeometry(w - (i % 2 ? 0 : 0.012), h, d - (i % 2 ? 0 : 0.012)), 0, y + h / 2, 0), (x, yy, z) => mix(c, i % 2 ? c : '#b98a4a', i % 2 ? 0 : 0.16 * noise2(x * 40, z * 40 + yy * 60)))); y += h; });
  if (F.shave) l.push(shaveGeo(3, 14, 0.19, y));
  if (F.nuts) for (let i = 0; i < 22; i++) l.push(paint(at(new IcosahedronGeometry(0.016, 0), (hash2(i, 1) - 0.5) * w * 0.85, y + 0.01, (hash2(i, 2) - 0.5) * d * 0.85), i % 2 ? '#c27a2a' : '#e2a94e'));
  if (F.petals) for (let i = 0; i < 9; i++) l.push(paint(at(new SphereGeometry(0.026, 6, 4), (hash2(i, 1) - 0.5) * w * 0.8, y + 0.006, (hash2(i, 2) - 0.5) * d * 0.8, 0, i, 0, [1, 0.2, 0.7]), i % 2 ? '#7fa642' : '#d95577'));
  l.push(at(rosetteGeo(0.1, 0.1, F.swirl, 7, 4, 5), 0, y - 0.005, 0));
  if (f !== 'butter' && f !== 'rasmalai') l.push(at(cherryGeo(0.052, 10), 0, y + 0.1, 0));
  return join(l);
}
function brownieGeo() {
  const g = new BoxGeometry(0.44, 0.17, 0.4, 10, 1, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (noise2(p.getX(i) * 14, p.getZ(i) * 14) - 0.5) * 0.04); g.computeVertexNormals();
  const l = [paint(at(g, 0, 0.085, 0), (x, y, z) => y > 0.14 ? mix('#5d3520', '#7d4c2d', noise2(x * 22, z * 22)) : mix('#2c170f', '#432417', noise2(x * 30, y * 40 + z * 30)))];
  for (let i = 0; i < 9; i++) l.push(paint(at(new IcosahedronGeometry(0.034, 0), (hash2(i, 11) - 0.5) * 0.34, 0.18, (hash2(i, 12) - 0.5) * 0.3, i, i * 2, 0, [1.3, 0.6, 0.9]), i % 2 ? '#c9975a' : '#a8723a'));
  return join(l);
}
function muffinGeo() {
  const cup = grid(4, 72, (u, v) => { const a = v * Math.PI * 2, r = (0.14 + 0.06 * u) * (1 + 0.045 * Math.sign(Math.cos(a * 18))); return [Math.sin(a) * r, u * 0.2, Math.cos(a) * r]; }, (u, v) => mix('#c4281a', '#e2584a', 0.5 + 0.5 * Math.cos(v * Math.PI * 36)));
  const dome = paint(at(new SphereGeometry(0.235, 20, 12, 0, 6.3, 0, 1.7), 0, 0.19, 0, 0, 0, 0, [1, 0.78, 1]), (x, y, z) => mix('#e8b25c', '#a9642a', smooth(0.2, 0.36, y) * 0.8 + 0.3 * noise2(x * 18, z * 18)));
  const chips = Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, q = 0.05 + 0.13 * hash2(i, 2); return paint(at(new SphereGeometry(0.018, 6, 5), Math.cos(a) * q, 0.19 + Math.sqrt(Math.max(0, 0.055 - q * q)) * 0.8, Math.sin(a) * q), CHOC); });
  return join([cup, dome, ...chips]);
}
// A whole cake for the glass counter.
function miniCakeGeo(f, r = 0.3, h = 0.26) {
  const F = FLAV[f], c = f === 'truffle' ? '#4a2817' : f === 'butter' ? '#f8dcae' : f === 'rasmalai' ? '#ffeab0' : '#fff8ea', l = [];
  l.push(paint(at(new CylinderGeometry(r * 1.22, r * 1.22, 0.015, 32), 0, 0.008, 0), '#d9a23c'), paint(at(new CylinderGeometry(r, r, h, 36), 0, h / 2 + 0.015, 0), (x, y) => mix(c, '#c8a67c', 0.12 * (0.5 + 0.5 * Math.sin(y * 160)))), paint(at(new CylinderGeometry(r * 0.72, r * 0.72, 0.012, 32), 0, h + 0.02, 0), F.top));
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; l.push(at(rosetteGeo(0.055, 0.06, F.swirl, 5, 3, 4), Math.cos(a) * r * 0.8, h + 0.012, Math.sin(a) * r * 0.8)); if (i % 3 === 0 && f !== 'butter') l.push(at(cherryGeo(0.03, 8), Math.cos(a) * r * 0.8, h + 0.08, Math.sin(a) * r * 0.8)); }
  if (F.shave) l.push(shaveGeo(5, 14, r * 0.55, h + 0.02));
  return join(l);
}

/* ---------- the market at half past four, and after dark ---------- */

function shopSign() {
  return tex(2048, 420, (g, w, h) => {
    g.fillStyle = '#c4281a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a81f13'; for (let i = 0; i < 40; i++) g.fillRect(0, i * 11, w, 1);
    g.strokeStyle = '#ffdf86'; g.lineWidth = 12; g.strokeRect(24, 24, w - 48, h - 48); g.lineWidth = 4; g.strokeRect(44, 44, w - 88, h - 88);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let fs = 250; do { fs -= 6; g.font = `400 ${fs}px ${FACE}`; } while (g.measureText('परत').width + g.measureText('Parat Bakers').width + 80 > w - 210); const x0 = (w - g.measureText('परत').width - g.measureText('Parat Bakers').width - 80) / 2;
    const lay = (s, x, y) => { ['#5e0d06', '#8d4313', '#dd9a3c', '#ffcf6b'].forEach((c, i) => { g.fillStyle = c; g.fillText(s, x, y + 18 - i * 6); }); g.fillStyle = '#fff6da'; g.fillText(s, x, y - 6); };
    lay('परत', x0, 268); lay('Parat Bakers', x0 + g.measureText('परत').width + 80, 268);
    g.fillStyle = '#ffdf86'; g.font = `700 50px ${BODY}`; g.textAlign = 'center'; g.fillText('PATTIES   ·   PASTRIES   ·   CAKES   ·   BISCUITS', w / 2, 366);
  });
}
function wallTex(base, streak) {
  const t = tex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '60,50,40'},${0.02 + hash2(i, 1) * 0.04})`; g.fillRect(hash2(i, 2) * 256, hash2(i, 3) * 256, 4 + hash2(i, 4) * 40, 2 + hash2(i, 5) * (streak ? 70 : 12)); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 2); return t;
}
function brickTex() {
  return tex(512, 512, (g) => { g.fillStyle = '#b39a84'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = ['#a24a33', '#96412c', '#ae553b', '#8c3b28'][(hash2(r, c) * 4) | 0]; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28); } });
}

function auto(M) {
  const g = new Group(), green = std('#1f7a45', 0.4, 0.15), yel = std('#f7c62f', 0.5), blk = M.dark;
  const s = new Shape(); s.moveTo(-1.25, 0.32); s.lineTo(0.55, 0.32); s.lineTo(0.95, 0.42); s.quadraticCurveTo(1.18, 0.62, 1.02, 0.98); s.lineTo(0.62, 1.02); s.lineTo(0.5, 0.52); s.lineTo(-0.25, 0.5); s.lineTo(-0.32, 0.98); s.lineTo(-1.25, 0.98); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 1.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), green); b.position.z = -0.58; g.add(b);
  const h = new Shape(); h.moveTo(-1.3, 0.98); h.lineTo(-0.36, 0.98); h.lineTo(-0.34, 1.62); h.lineTo(0.66, 1.64); h.lineTo(0.72, 1.72); h.quadraticCurveTo(0.2, 1.98, -0.7, 1.9); h.quadraticCurveTo(-1.32, 1.82, -1.3, 0.98);
  const hood = new Mesh(new ExtrudeGeometry(h, { depth: 1.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), yel); hood.position.z = -0.59; g.add(hood);
  for (const z of [-0.58, 0.58]) g.add(beam(V(1.0, 0.98, z), V(0.66, 1.68, z), 0.028, blk));
  const ws = box(0.02, 0.62, 1.1, std('#cfe4dc', 0.1, 0.1, { transparent: true, opacity: 0.35 }), 0.84, 1.32, 0); ws.rotation.z = 0.45; g.add(ws);
  g.add(box(0.5, 0.14, 1.0, blk, -0.1, 0.62, 0), box(0.12, 0.4, 1.0, blk, -0.3, 0.8, 0));
  for (const [x, z] of [[0.88, 0], [-0.85, 0.52], [-0.85, -0.52]]) { const w = new Mesh(new TorusGeometry(0.2, 0.07, 10, 24), blk); w.position.set(x, 0.27, z); g.add(w); const c = cyl(0.13, 0.13, 0.08, M.steel, x, 0.27, z, 16); c.rotation.x = Math.PI / 2; g.add(c); }
  const lamp = ball(0.09, std('#fff6d8', 0.3, 0, { emissive: '#ffe9a8', emissiveIntensity: 0.2 }), 1.12, 0.8, 0, 12); g.add(lamp);
  g.add(box(0.03, 0.12, 0.4, yel, -1.31, 0.6, 0), box(1.6, 0.05, 0.02, yel, -0.5, 0.78, 0.64));
  return { g, lamp };
}
function scooter(M) {
  const g = new Group(), c = std('#e8e3d4', 0.35, 0.1), blk = M.dark;
  const s = new Shape(); s.moveTo(-0.75, 0.42); s.lineTo(-0.7, 0.75); s.quadraticCurveTo(-0.4, 0.84, -0.05, 0.72); s.lineTo(0, 0.34); s.lineTo(0.42, 0.32); s.lineTo(0.62, 0.95); s.lineTo(0.72, 0.95); s.lineTo(0.58, 0.22); s.lineTo(-0.1, 0.2); s.lineTo(-0.35, 0.28); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), c); b.position.z = -0.11; g.add(b);
  for (const x of [-0.55, 0.72]) { const w = new Mesh(new TorusGeometry(0.2, 0.06, 10, 24), blk); w.position.set(x, 0.26, 0); g.add(w); const hub = cyl(0.1, 0.1, 0.1, M.steel, x, 0.26, 0, 14); hub.rotation.x = Math.PI / 2; g.add(hub); }
  g.add(box(0.62, 0.09, 0.26, blk, -0.4, 0.86, 0), beam(V(0.7, 0.9, 0), V(0.62, 1.12, 0), 0.03, blk), beam(V(0.6, 1.14, -0.3), V(0.6, 1.14, 0.3), 0.022, blk), beam(V(0.72, 0.3, 0), V(0.68, 0.9, 0), 0.03, M.steelDk));
  const bx = box(0.46, 0.4, 0.46, M.red, -0.72, 1.12, 0); g.add(bx, box(0.47, 0.06, 0.47, M.butter, -0.72, 1.24, 0));
  g.rotation.y = 0;
  return g;
}
function tree(M, R, x, z, h, spread, tone) {
  const g = new Group(), pts = [V(0, 0, 0), V(0.12, h * 0.3, 0.05), V(-0.08, h * 0.62, 0), V(0.1, h * 0.8, 0)];
  const tg = new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.2, 10), p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1.35 - p.getY(i) / h * 0.75; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.add(new Mesh(tg, M.bark));
  // Delhi's street trees wear a band of white and a band of red earth
  g.add(cyl(0.285, 0.31, 0.7, std('#f3efe4', 0.95), 0.03, 0.35, 0.01, 14), cyl(0.262, 0.286, 0.34, std('#a4402a', 0.95), 0.08, 0.87, 0.03, 14));
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; g.add(beam(V(0, h * 0.66, 0), V(Math.cos(a) * spread * 0.6, h * (0.86 + 0.06 * (i % 2)), Math.sin(a) * spread * 0.45), 0.055, M.bark, 6)); }
  const bl = [], lf = []; for (let i = 0; i < 30; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * spread, y = h * 0.9 + (R() - 0.25) * h * 0.3 * (1 - q / spread * 0.55); bl.push({ p: [Math.cos(a) * q, y, Math.sin(a) * q * 0.7], s: 0.42 + R() * 0.42, r: [R() * 3, R() * 3, 0], c: tint(tone, 0.1, R) }); }
  for (let i = 0; i < (low ? 260 : 620); i++) { const b = bl[(R() * bl.length) | 0], a = R() * 6.28, e = Math.acos(2 * R() - 1), q = b.s * 1.1; lf.push({ p: [b.p[0] + Math.sin(e) * Math.cos(a) * q, b.p[1] + Math.cos(e) * q, b.p[2] + Math.sin(e) * Math.sin(a) * q], s: [0.12, 0.03, 0.05], r: [R() * 3, R() * 3, R() * 3], c: tint(tone, 0.22, R) }); }
  g.add(inst(blobGeo(2, 0.5, 2, 0.4), M.leaves, bl), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), lf));
  g.position.set(x, 0, z); return g;
}

function marketView(M, el) {
  const g = new Group(), R = rng(7);
  const brick = brickTex(); brick.wrapS = brick.wrapT = RepeatWrapping;
  const bmat = (rx, ry) => { const t = brick.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std('#ffffff', 0.92, 0, { map: t }); };
  const pista = std('#ffffff', 0.9, 0, { map: wallTex('#b5d6ab', true) }), cream = std('#ffffff', 0.92, 0, { map: wallTex('#ead9b4', true) }), grey = std('#ffffff', 0.92, 0, { map: wallTex('#c7c5b8', true) });

  // pavement of kota stone, a kerb and the road
  const kota = tex(512, 512, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = hash2(i, j); c.fillStyle = `rgb(${138 + k * 26},${150 + k * 24},${134 + k * 22})`; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(60,70,60,.55)'; c.lineWidth = 3; c.strokeRect(i * 128, j * 128, 128, 128); } }); kota.wrapS = kota.wrapT = RepeatWrapping; kota.repeat.set(17, 2);
  const pave = box(60, 0.18, 4, std('#ffffff', 0.62, 0, { map: kota }), 0, -0.09, 1.5); g.add(pave);
  const kerb = []; for (let i = 0; i < 60; i++) kerb.push({ p: [-29.5 + i, -0.1, 3.6], s: [0.98, 0.24, 0.24], c: i % 2 ? '#e9e4d2' : '#2f2c2a' }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.85), kerb));
  const road = box(60, 0.1, 9, std('#6d6b69', 0.95), 0, -0.24, 8.2); g.add(road);

  // the row of shops
  const D = -4.2; const H = 4.2;
  for (const [x, w, m] of [[-13.5, 6.6, cream], [-6.9, 6, grey], [7, 6.2, cream], [13.4, 6.4, grey]]) {
    g.add(box(w, H, 4, m, x, H / 2, D / 2 - 0.1));
    const sh = tex(128, 256, (c) => { const col0 = x === -6.9 ? '#5f8aa0' : x === 7 ? '#8a9aa0' : '#7a8f76'; c.fillStyle = col0; c.fillRect(0, 0, 128, 256); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, i * 10, 128, 3); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, i * 10 + 4, 128, 2); } });
    g.add(box(w - 1.5, 2.55, 0.1, std('#ffffff', 0.55, 0.3, { map: sh }), x, 1.3, -0.12));
    g.add(box(w - 0.9, 0.75, 0.14, std(x === -6.9 ? '#2d6a8a' : x === 7 ? '#e9c04a' : '#5c8f54', 0.7), x, 3.12, 0.02), box(w - 0.5, 0.12, 1.0, grey, x, 2.68, 0.35));
  }
  // piers of brick between the shops
  for (const x of [-3.62, 3.62, -10.2, 10.2]) g.add(box(0.7, H + 0.2, 0.5, bmat(1, 5), x, H / 2 + 0.1, 0));
  g.add(box(40, 0.22, 4.6, grey, 0, H + 0.1, -2.1), box(40, 0.3, 0.14, pista, 0, H + 0.33, 0.06), box(40, 0.08, 0.24, grey, 0, H + 0.5, 0.06));
  // tanks, a dish and wires on the roof
  for (const [x, s] of [[-9.3, 1], [-8.0, 0.85], [9.2, 1]]) { const y = H + 0.2; const t = new Mesh(lathe([[0, 0], [0.55, 0], [0.57, 0.1], [0.55, 0.3], [0.58, 0.36], [0.55, 0.42], [0.55, 0.72], [0.58, 0.78], [0.55, 0.84], [0.55, 1.05], [0.36, 1.24], [0.2, 1.28], [0.2, 1.36], [0, 1.36]].map(([a, b]) => [a * s, b * s]), 28), std('#26282a', 0.55)); t.position.set(x, y + 0.45, -1.3); g.add(t); for (const d of [-0.35, 0.35]) g.add(box(0.12, 0.5, 0.9, bmat(1, 1), x + d, y + 0.25, -1.3)); }
  const dish = new Mesh(new SphereGeometry(0.42, 20, 8, 0, 6.3, 0, 0.9), std('#d8d8d2', 0.5, 0.2, { side: DoubleSide })); dish.rotation.set(2.1, 0, 0.5); dish.position.set(-10.6, H + 1.4, -0.8); g.add(dish, beam(V(-10.6, H + 0.3, -0.8), V(-10.6, H + 1.2, -0.8), 0.035, M.steelDk));

  // our shop: an open front with shelves and a tube light
  const shopIn = std('#dcebd2', 0.85, 0, { emissive: '#ffe3b0', emissiveIntensity: 0.04 });
  g.add(box(6.6, 0.1, 3.4, std('#cfc8b4', 0.5), 0, 0.03, -1.8), box(6.6, 3, 0.1, shopIn, 0, 1.5, -2.6), box(0.1, 3, 2.6, shopIn, -3.25, 1.5, -1.3), box(0.1, 3, 2.6, shopIn, 3.25, 1.5, -1.3), box(6.6, 0.1, 2.7, shopIn, 0, 2.92, -1.3), box(6.6, H - 2.9, 0.3, pista, 0, 2.9 + (H - 2.9) / 2, -0.1));
  const sign = new Mesh(new BoxGeometry(6.3, 1.292, 0.16), [M.red, M.red, M.red, M.red, new MeshStandardMaterial({ map: shopSign(), roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 }), M.red]); sign.material[4].emissiveMap = sign.material[4].map; sign.position.set(0, 3.72, 0.16); g.add(sign);
  const tubes = std('#ffffff', 0.4, 0, { emissive: '#f5fff0', emissiveIntensity: 0.7 }); for (const x of [-1.6, 1.6]) { const t = cyl(0.035, 0.035, 1.9, tubes, x, 2.78, -1.2, 10); t.rotation.z = Math.PI / 2; g.add(t); }
  // wall shelves with loaves, rusks and jars of biscuits
  const loaf = [], jars = [], jarLid = [], jarIn = [];
  for (const y of [1.45, 2.0, 2.5]) g.add(box(5.6, 0.05, 0.42, M.wood, 0, y, -2.34));
  for (let i = 0; i < 9; i++) loaf.push({ p: [-2.5 + i * 0.32, 1.48, -2.3], s: 0.62, r: [0, 1.57, 0] }, { p: [0.2 + i * 0.3, 2.03, -2.3], s: 0.58, r: [0, 1.57, 0] });
  for (let i = 0; i < 6; i++) { const x = 0.72 + i * 0.36; jars.push({ p: [x, 1.64, -2.3], s: [1, 1, 1] }); jarLid.push({ p: [x, 1.84, -2.3], c: '#c4281a' }); jarIn.push({ p: [x, 1.61, -2.3], c: ['#d9a055', '#b4732c', '#f2d08a'][i % 3] }); }
  g.add(inst(loafGeo(), M.food, loaf), inst(new CylinderGeometry(0.135, 0.135, 0.26, 16), jarMatOf(), jarIn), inst(new CylinderGeometry(0.15, 0.15, 0.36, 16), M.glass, jars, false), inst(new CylinderGeometry(0.12, 0.12, 0.06, 16), std('#ffffff', 0.5), jarLid));
  g.add(inst(pavGeo(3, 2), M.food, [-2.1, -1.2, -0.45].map((x) => ({ p: [x, 2.03, -2.3], s: 0.5 }))), inst(miniCakeGeo('forest'), M.cream, [{ p: [-2.2, 2.53, -2.3] }, { p: [2.2, 2.53, -2.3] }]), inst(miniCakeGeo('pine'), M.cream, [{ p: [-1.3, 2.53, -2.3] }, { p: [1.2, 2.53, -2.3] }]));

  // the glass counter
  const cz = 0.28, cw = 5.1; g.add(box(cw, 0.34, 0.86, M.steel, 0, 0.17, cz), box(cw + 0.06, 0.06, 0.92, M.steel, 0, 1.42, cz)); for (const x of [-cw / 2, -cw / 6, cw / 6, cw / 2]) for (const z of [-0.4, 0.4]) g.add(box(0.04, 1.08, 0.04, M.steel, x, 0.88, cz + z));
  for (const y of [0.38, 0.72, 1.06]) g.add(box(cw - 0.06, 0.02, 0.78, std('#dff0e6', 0.1, 0.1, { transparent: true, opacity: 0.4 }), 0, y, cz));
  const pane = box(cw, 1.06, 0.015, M.glass, 0, 0.88, cz + 0.42); g.add(pane);
  const kinds = ['pine', 'forest', 'butter', 'truffle', 'rasmalai']; kinds.forEach((f, k) => { const a = [], b = []; for (let i = 0; i < 7; i++) if ((i + k) % 5 === 0 || (i * 2 + 1) % 5 === k) a.push({ p: [-2.2 + i * 0.73, 0.4, cz], s: 1 }); for (let i = 0; i < 24; i++) if (((i / 5) | 0) === k) for (const z of [-0.18, 0.18]) b.push({ p: [-2.36 + i * 0.205, 0.74, cz + z], s: 0.42 }); g.add(inst(miniCakeGeo(f), M.cream, a), inst(pastryGeo(f), M.cream, b)); });
  const pt = [], cr = [], mu = []; for (let i = 0; i < 12; i++) for (const z of [-0.2, 0.18]) pt.push({ p: [-2.36 + i * 0.235, 1.08, cz + z], s: 0.21, r: [0, 0.1 * (i % 3), 0] }); for (let i = 0; i < 5; i++) for (const z of [-0.2, 0.18]) cr.push({ p: [0.72 + i * 0.2, 1.08, cz + z], s: 0.33, r: [0, 1.57, 0] }); for (let i = 0; i < 4; i++) for (const z of [-0.2, 0.18]) mu.push({ p: [1.78 + i * 0.2, 1.08, cz + z], s: 0.42 });
  g.add(inst(puffGeo(1, 0.8, 0.45, 6, 1, 4), M.food, pt), inst(creamRollGeo(42, 9), M.food, cr), inst(muffinGeo(), M.food, mu));
  // on top: a bell jar, a till and a tray that has just come out
  g.add(box(1.2, 0.05, 0.7, M.steelDk, -1.5, 1.48, cz)); const hot = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) hot.push({ p: [-1.92 + i * 0.28, 1.5, cz - 0.15 + j * 0.3], s: 0.25 }); g.add(inst(puffGeo(1, 0.8, 0.45, 7, 4, 5), M.food, hot));
  g.add(box(0.34, 0.16, 0.3, M.dark, 1.95, 1.53, cz), box(0.36, 0.22, 0.03, std('#3c5a4c', 0.4, 0, { emissive: '#7dffb0', emissiveIntensity: 0.25 }), 1.95, 1.71, cz - 0.1));
  // the baker, at work behind the counter
  const bk = new Group(), sk = std('#9a6544', 0.7), ap = std('#f4f1e6', 0.8), sh1 = std('#5d7f95', 0.8);
  bk.add(new Mesh(new CapsuleGeometry(0.24, 0.55, 6, 16), sh1)); bk.children[0].position.y = 1.25; bk.add(box(0.36, 0.7, 0.08, ap, 0, 1.18, 0.21), ball(0.155, sk, 0, 1.86, 0, 18), ball(0.16, M.dark, 0, 1.89, -0.03, 16), cyl(0.165, 0.155, 0.13, ap, 0, 2.02, 0, 18)); const cap2 = ball(0.18, ap, 0, 2.1, 0, 16); cap2.scale.y = 0.55; bk.add(cap2);
  for (const s of [-1, 1]) { bk.add(beam(V(s * 0.27, 1.55, 0.02), V(s * 0.36, 1.3, 0.24), 0.07, sh1, 10), beam(V(s * 0.36, 1.3, 0.24), V(s * 0.16, 1.32, 0.46), 0.05, sk, 10)); } bk.position.set(0.25, 0.06, -0.62); g.add(bk);

  // awning in red and butter stripes
  const aw = tex(512, 64, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff3cf' : '#c4281a'; c.fillRect(i * 32, 0, 32, 64); } });
  const awm = std('#ffffff', 0.85, 0, { map: aw, side: DoubleSide }); const ag = grid(1, 64, (u, v) => [(v - 0.5) * 6.5, 3.04 - u * 0.34, 0.12 + u * 1.05]); { const uv = []; for (let i = 0; i <= 1; i++) for (let j = 0; j <= 64; j++) uv.push(j / 64, i); ag.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); } const am = new Mesh(ag, awm); g.add(am);
  const fr = grid(1, 128, (u, v) => [(v - 0.5) * 6.5, 2.7 - u * (0.13 + 0.09 * Math.abs(Math.sin(v * Math.PI * 16))), 1.17]); { const uv = []; for (let i = 0; i <= 1; i++) for (let j = 0; j <= 128; j++) uv.push(j / 128, i); fr.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); } g.add(new Mesh(fr, awm));

  // bougainvillea coming over the parapet
  const br = [], gl = []; for (let i = 0; i < (low ? 500 : 1100); i++) { const u = R(), a = R(), dr = Math.pow(a, 1.6), x = 5.9 + u * 3.4 + (R() - 0.5) * 0.5, y = H + 0.62 - dr * (1.2 + 1.35 * Math.sin(u * 3.1)) + (R() - 0.5) * 0.25; const it = { p: [x, y, 0.22 + 0.35 * Math.sin(dr * 2.6) + (R() - 0.5) * 0.28], s: [0.075, 0.018, 0.06], r: [R() * 3, R() * 3, R() * 3] }; if (R() < 0.7) br.push({ ...it, c: tint('#d61f74', 0.18, R) }); else gl.push({ ...it, c: tint('#3f7a3a', 0.16, R) }); }
  g.add(inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.75), br), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), gl));

  // trees, an auto, the delivery scooter, a sleeping dog and two stools
  g.add(tree(M, R, -9.4, 2.2, 6.4, 2.5, '#4f7d3a'), tree(M, R, 11.2, 1.6, 7.4, 2.9, '#5a8440'));
  const at1 = auto(M); at1.g.position.set(7.4, -0.18, 5.0); at1.g.rotation.y = Math.PI + 0.12; g.add(at1.g);
  const sc = scooter(M); sc.position.set(-4.7, 0, 2.7); sc.rotation.y = 0.5; g.add(sc);
  const dog = new Group(), dm = std('#c08a50', 0.95), d1 = new Mesh(new TorusGeometry(0.24, 0.12, 10, 24, 5.2), dm); d1.rotation.x = -Math.PI / 2; d1.scale.z = 0.95; d1.position.y = 0.11; dog.add(d1, ball(0.12, dm, 0.12, 0.13, 0.2, 14)); const mz = ball(0.06, dm, 0.01, 0.1, 0.26, 10); dog.add(mz, ball(0.02, M.dark, -0.05, 0.1, 0.28, 8)); for (const s of [-0.05, 0.06]) { const e = new Mesh(new ConeGeometry(0.045, 0.09, 6), std('#8f6135', 0.95)); e.position.set(0.16 + s, 0.25, 0.17); dog.add(e); } dog.position.set(4.3, 0, 2.2); dog.scale.setScalar(1.25); g.add(dog);
  g.add(cyl(0.36, 0.36, 0.04, M.steel, -2.2, 0.72, 2.5, 28), cyl(0.03, 0.03, 0.7, M.steelDk, -2.2, 0.36, 2.5, 10), cyl(0.2, 0.24, 0.03, M.steelDk, -2.2, 0.02, 2.5, 20)); for (const x of [-2.95, -1.45]) g.add(cyl(0.18, 0.18, 0.05, M.red, x, 0.46, 2.6, 20), cyl(0.12, 0.16, 0.44, M.steelDk, x, 0.22, 2.6, 12));
  g.add(cyl(0.12, 0.12, 0.015, M.white, -2.3, 0.75, 2.5, 20)); const p1 = new Mesh(puffGeo(1, 0.8, 0.45, 7, 3, 5), M.food); p1.scale.setScalar(0.17); p1.position.set(-2.3, 0.76, 2.5); g.add(p1); g.add(cyl(0.045, 0.035, 0.1, std('#b5713a', 0.2), -2.02, 0.79, 2.6, 14));
  // chalkboard on the pavement
  const cb = tex(256, 360, (c) => { c.fillStyle = '#26302b'; c.fillRect(0, 0, 256, 360); c.fillStyle = '#ffdf86'; c.textAlign = 'center'; c.font = `400 70px ${FACE}`; c.fillText('गरम', 128, 92); c.fillText('पैटीज़', 128, 170); c.fillStyle = '#fff'; c.font = `700 60px ${BODY}`; c.fillText('4:30', 128, 262); c.font = `700 30px ${BODY}`; c.fillText('PM', 128, 306); });
  const cbm = box(0.62, 0.9, 0.04, M.wood, 2.55, 0.5, 2.0); cbm.rotation.set(-0.16, -0.22, 0); const cbf = new Mesh(new PlaneGeometry(0.54, 0.8), std('#ffffff', 0.9, 0, { map: cb })); cbf.position.z = 0.025; cbm.add(cbf); g.add(cbm);

  // strings of bulbs
  const bulbs = [], wire = [], str = (a, b, sag, n) => { const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push(V(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag, lerp(a[2], b[2], u))); } pts.forEach((p, i) => { if (i && i < n) bulbs.push({ p: [p.x, p.y - 0.09, p.z], s: 1 }); }); wire.push(new TubeGeometry(new CatmullRomCurve3(pts), n * 2, 0.012, 4)); };
  str([-9.3, 4.6, 2.3], [-3.3, 4.4, 0.4], 0.5, 12); str([-9.3, 4.1, 2.3], [-3.3, 3.1, 1.2], 0.45, 12); str([3.3, 4.4, 0.4], [11.1, 4.9, 1.7], 0.6, 15); str([3.3, 3.1, 1.2], [11.1, 4.3, 1.7], 0.55, 15);
  const bm = std('#fff2cc', 0.4, 0, { emissive: '#ffb648', emissiveIntensity: 0.3 }); wire.forEach((w) => g.add(new Mesh(w, M.dark))); g.add(inst(new SphereGeometry(0.06, 10, 8), bm, bulbs, false));

  // flats behind, soft in the haze
  const lit = std('#8b8a7c', 0.6, 0, { emissive: '#ffc56a', emissiveIntensity: 0 }), dim = std('#77786e', 0.6), wl = [], wd = [], bal = [];
  const flats = [[-22, 13, 7], [-15, 10.5, 6.5], [16, 11, 7], [23.6, 14, 7]]; flats.forEach(([x, h, w], k) => { const z = -13 - (k % 2) * 3; g.add(box(w, h, 5, k % 2 ? std('#d9c9a4', 0.95) : std('#c9826a', 0.95), x, h / 2, z)); for (let f = 1; f < h / 2.9 - 0.4; f++) { bal.push({ p: [x, f * 2.9 + 0.55, z + 2.9], s: [w * 0.9, 0.8, 0.08], c: k % 2 ? '#b9d8b0' : '#ead9b4' }, { p: [x, f * 2.9 + 0.12, z + 2.75], s: [w * 0.94, 0.1, 0.6], c: '#d8d3c4' }); for (let i = 0; i < 4; i++) (hash2(k * 9 + f, i) > 0.42 ? wl : wd).push({ p: [x + (i - 1.5) * w * 0.22, f * 2.9 + 1.55, z + 2.52], s: [0.95, 1.2, 0.05] }); } });
  g.add(inst(new BoxGeometry(1, 1, 1), lit, wl, false), inst(new BoxGeometry(1, 1, 1), dim, wd, false), inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.9), bal));

  const glow = new PointLight('#ffdca0', 0, 9, 1.6); glow.position.set(0, 2.3, 0.9); g.add(glow);
  const spill = new PointLight('#ffb65c', 0, 13, 1.7); spill.position.set(0, 1.9, 4.6); g.add(spill);
  shade(g); [pane, road].forEach((o) => { o.castShadow = false; });

  // steam from the tray on the counter
  const puffs = steam(7, 0.5); puffs.g.position.set(-1.5, 1.7, cz); g.add(puffs.g);
  // H1 is the top of the parapet. Refit when the text wraps differently or a font arrives.
  const H1 = 4.85, hero = el.closest('.hero'), copy = hero?.querySelector('.hero-copy p'), bar = hero?.querySelector('.live');
  let view = null;
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (view) { view.aspect = 0; view.request(); } }); [el, copy, copy?.previousElementSibling, bar].forEach((x) => x && ro.observe(x)); }
  let m = el.dataset.mood === 'night' ? 1 : 0;
  const fogD = col('#dfe3cf'), fogN = col('#4a3550');
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.12, sun: [-7, 11, 13], cast: 15, fog: ['#dfe3cf', 24, 52], envI: 0.7,
    fit(camera, aspect, v) {
      // the street fits between the end of the headline text and the top of the clock bar,
      // both measured on the page, so the shop sign can never sit under the text
      view = v; const r = el.getBoundingClientRect(), H = r.height, W = r.width, wide = aspect > 1.15;
      const from = (copy ? copy.getBoundingClientRect().bottom - r.top : H * 0.35) + 14, to = bar ? bar.getBoundingClientRect().top - r.top : H;
      const foot = wide ? 1.2 : 0.75, s = Math.max(W / 33, Math.min((to - from) / (H1 + foot), W / (wide ? 15.5 : 7))), tall = H / s, d = tall / 2 / Math.tan(MathUtils.degToRad(13));
      camera.fov = 26; camera.position.set(0, 2.35, d); camera.lookAt(0, 2.35, 0);
      // a lens shift keeps the row of shops upright
      const base = (H - to + foot * s) / H; const fh = 1000, fw = 1000 * aspect; camera.setViewOffset(fw, fh, 0, -(0.5 - base) * fh + (2.35 / tall) * fh, fw, fh);
    },
    update(t, dt, v, still) {
      const goal = el.dataset.mood === 'night' ? 1 : 0; m = still ? goal : ease(m, goal, dt, 2.2); if (Math.abs(m - goal) < 0.004) m = goal;
      v.key.color.set('#fff0d2').lerp(col('#8fa0e8'), m); v.key.intensity = lerp(2.1, 0.42, m);
      v.hemi.color.set('#eef4ea').lerp(col('#76689e'), m); v.hemi.groundColor.set('#8a7a5c').lerp(col('#3a2d3a'), m); v.hemi.intensity = lerp(0.85, 0.62, m);
      v.scene.environmentIntensity = lerp(0.62, 0.2, m); v.scene.fog.color.copy(fogD).lerp(fogN, m);
      glow.intensity = lerp(2, 26, m); spill.intensity = lerp(0, 15, m); shopIn.emissiveIntensity = lerp(0.1, 0.42, m); tubes.emissiveIntensity = lerp(0.8, 3, m); sign.material[4].emissiveIntensity = lerp(0, 0.5, m);
      bm.emissiveIntensity = lerp(0.35, 3.2, m) * (still ? 1 : 0.94 + 0.06 * Math.sin(t * 5)); lit.emissiveIntensity = lerp(0, 0.95, m); at1.lamp.material.emissiveIntensity = lerp(0.1, 1.6, m);
      if (!still) { bk.rotation.y = Math.sin(t * 0.7) * 0.22; bk.position.x = 0.25 + Math.sin(t * 0.31) * 0.35; dog.scale.y = 1.25 * (1 + 0.035 * Math.sin(t * 1.6)); }
      puffs.tick(t, still);
      return m !== goal;
    },
  };
}
const jarMatOf = () => std('#ffffff', 0.7);

let steamTex;
function steam(n, w, op = 0.28) {
  steamTex ||= tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const g = new Group(), sp = Array.from({ length: n }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); return s; });
  return { g, tick(t, still, k = 1) { sp.forEach((s, i) => { const u = still ? 0.45 : (t * 0.28 + i / n) % 1; s.position.set((hash2(i, 1) - 0.5) * w * 2 + Math.sin(t + i) * 0.06, u * w * 1.7, (hash2(i, 2) - 0.5) * w * 0.5); s.scale.setScalar(w * (0.35 + u * 0.8)); s.material.opacity = Math.sin(u * Math.PI) * op * k; }); } };
}

/* ---------- the deck oven: six batches a day ---------- */

function ovenView(M, el) {
  const g = new Group(), body = std('#a9b4b0', 0.42, 0.35), trim = std('#c9cfcc', 0.25, 0.9);
  const inside = new MeshBasicMaterial({ color: '#ff8a2b' });
  const W = 3.5, H = 2.1, D = 1.9, oy = 0.95, oh = 0.86, ow = 2.9;            // opening
  // the body, built round the opening
  g.add(box(W, oy - oh / 2 - 0.1, D, body, 0, (oy - oh / 2 - 0.1) / 2 + 0.1, -D / 2), box(W, H - oy - oh / 2, D, body, 0, (H + oy + oh / 2) / 2, -D / 2), box((W - ow) / 2, oh, D, body, -(W + ow) / 4, oy, -D / 2), box((W - ow) / 2, oh, D, body, (W + ow) / 4, oy, -D / 2));
  const back = new Mesh(new PlaneGeometry(ow, oh), inside); back.position.set(0, oy, -D + 0.05); g.add(back);
  const wallM = std('#5b2c12', 0.8, 0, { emissive: '#ff6a12', emissiveIntensity: 0.55 }); g.add(box(ow, 0.03, D, wallM, 0, oy - oh / 2 + 0.015, -D / 2), box(ow, 0.03, D, wallM, 0, oy + oh / 2 - 0.015, -D / 2), box(0.03, oh, D, wallM, -ow / 2, oy, -D / 2), box(0.03, oh, D, wallM, ow / 2, oy, -D / 2));
  const rods = std('#ff9a3c', 0.4, 0, { emissive: '#ff7a1a', emissiveIntensity: 2.2 }); for (let i = 0; i < 3; i++) { const r = cyl(0.03, 0.03, ow - 0.1, rods, 0, oy + oh / 2 - 0.09, -0.35 - i * 0.55, 10); r.rotation.z = Math.PI / 2; g.add(r); }
  g.add(box(W + 0.1, 0.09, D + 0.08, trim, 0, H + 0.04, -D / 2), box(W + 0.04, 0.1, 0.05, trim, 0, 0.36, 0.02)); for (const x of [-1.55, 1.55]) for (const z of [-0.15, -1.7]) g.add(cyl(0.06, 0.05, 0.14, M.iron, x, 0.06, z, 12));
  // the panel: a dial, three knobs and a name plate
  const dial = tex(256, 256, (c) => { c.fillStyle = '#fbfaf2'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#24201d'; c.lineWidth = 5; for (let i = 0; i <= 10; i++) { const a = 2.36 + i * 0.471; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); c.stroke(); } c.strokeStyle = '#c4281a'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 104, 5.4, 6.7); c.stroke(); c.fillStyle = '#24201d'; c.font = `700 40px ${BODY}`; c.textAlign = 'center'; c.fillText('°C', 128, 205); });
  const dm = new Mesh(CircleGeo(0.17), std('#ffffff', 0.4, 0, { map: dial })); dm.position.set(-1.35, 1.75, 0.021); const rim = new Mesh(new TorusGeometry(0.175, 0.022, 10, 36), trim); rim.position.set(-1.35, 1.75, 0.02); const needle = box(0.012, 0.13, 0.01, M.red, 0, 0.05, 0); const np = new Group(); np.add(needle); np.position.set(-1.35, 1.75, 0.035); g.add(dm, rim, np);
  const knobs = [0.75, 1.1, 1.45].map((x) => { const k = new Group(), c = cyl(0.085, 0.1, 0.08, M.dark, 0, 0, 0, 24); c.rotation.x = Math.PI / 2; k.add(c, box(0.018, 0.09, 0.02, M.butter, 0, 0.03, 0.05)); k.position.set(x, 1.75, 0.05); g.add(k); return k; });
  const plate = tex(512, 128, (c) => { c.fillStyle = '#c4281a'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#ffdf86'; c.lineWidth = 5; c.strokeRect(9, 9, 494, 110); c.fillStyle = '#ffdf86'; c.textAlign = 'center'; c.font = `400 84px ${FACE}`; c.fillText('Parat  परत', 256, 95); }); const pl = new Mesh(new PlaneGeometry(1.0, 0.25), std('#ffffff', 0.4, 0, { map: plate })); pl.position.set(-0.32, 1.75, 0.022); g.add(pl);
  // the door drops down on its hinge
  const door = new Group(), dw = ow + 0.12, dh = oh + 0.06; door.add(box(dw, 0.16, 0.08, body, 0, 0.08, 0), box(dw, 0.16, 0.08, body, 0, dh - 0.08, 0), box(0.22, dh, 0.08, body, -dw / 2 + 0.11, dh / 2, 0), box(0.22, dh, 0.08, body, dw / 2 - 0.11, dh / 2, 0), box(dw - 0.4, dh - 0.3, 0.02, std('#ffb46a', 0.08, 0.1, { transparent: true, opacity: 0.25 }), 0, dh / 2, 0)); const hd = cyl(0.03, 0.03, dw * 0.7, trim, 0, dh - 0.08, 0.12, 12); hd.rotation.z = Math.PI / 2; door.add(hd); for (const x of [-0.95, 0.95]) door.add(box(0.05, 0.05, 0.1, trim, x, dh - 0.08, 0.07)); door.position.set(0, oy - oh / 2 - 0.03, 0.05); g.add(door);
  // bench under the open door
  g.add(box(4.6, 0.12, 2.6, std('#3a3f3b', 0.35, 0.05), 0, -0.06, -0.1));

  const tray = new Group(); tray.add(box(2.5, 0.03, 1.36, M.iron, 0, 0, 0), box(2.5, 0.07, 0.03, M.iron, 0, 0.03, 0.68), box(2.5, 0.07, 0.03, M.iron, 0, 0.03, -0.68), box(0.03, 0.07, 1.36, M.iron, -1.25, 0.03, 0), box(0.03, 0.07, 1.36, M.iron, 1.25, 0.03, 0)); g.add(tray);
  const rows = (geo, nx, nz, s, dx, dz, ry = 0, mat = M.food) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push({ p: [(i - (nx - 1) / 2) * dx, 0.02, (j - (nz - 1) / 2) * dz], s: s * (0.96 + 0.08 * hash2(i, j)), r: [0, ry + (hash2(i, j + 5) - 0.5) * 0.12, 0] }); return inst(geo, mat, l); };
  const grp = (...o) => { const q = new Group(); q.add(...o); return q; }, shift = (o, x, z = 0) => { o.position.set(x, 0, z); return o; };
  const LOADS = {
    bread: () => grp(shift(rows(loafGeo(1.05), 1, 3, 0.92, 1, 0.42), -0.66), shift(rows(pavGeo(3, 3), 1, 1, 0.82, 1, 1), 0.62)),
    rusk: () => grp(shift(rows(rusk(), 3, 6, 0.95, 0.37, 0.205), -0.62), shift(rows(biscuitGeo(0.135), 4, 4, 1, 0.3, 0.31), 0.6)),
    patty: () => rows(puffGeo(1, 0.8, 0.4, 9, 2), 5, 3, 0.41, 0.475, 0.42),
    roll: () => grp(shift(rows(puffGeo(1, 0.8, 0.4, 9, 6), 3, 3, 0.41, 0.46, 0.42), -0.68), shift(rows(creamRollGeo(), 4, 2, 0.5, 0.29, 0.62, 1.57), 0.62)),
    nan: () => grp(shift(rows(nanGeo(0.14), 4, 4, 1, 0.3, 0.31), -0.62), shift(rows(biscuitGeo(0.13, '#6b3d25', '#3a2016'), 4, 4, 1, 0.3, 0.31), 0.6)),
    tin: () => { const q = new Group(), names = ['Nani', 'Block C-12', 'D’Souza', 'Mrs Gill', 'Rehan', 'Flat 204']; names.forEach((n, i) => { const o = new Group(), r = 0.26; const t = new Mesh(lathe([[0, 0], [r, 0], [r + 0.03, 0.24], [r + 0.05, 0.25], [r + 0.02, 0.25], [r, 0.02]], 32), M.steel); const ck = new Mesh(paint(at(new SphereGeometry(r + 0.01, 28, 12, 0, 6.3, 0, 1.6), 0, 0.2, 0, 0, 0, 0, [1, 0.42, 1]), (x, y, z) => mix('#7a3d16', '#3f1f0c', noise2(x * 12 + i, z * 12))), M.food); const bits = []; for (let k = 0; k < 16; k++) { const a = hash2(k, i) * 6.28, u = Math.sqrt(hash2(k, i + 4)) * 0.2; bits.push({ p: [Math.cos(a) * u, 0.2 + 0.42 * Math.sqrt(0.0725 - u * u), Math.sin(a) * u], s: [0.03, 0.016, 0.022], r: [0, k, 0], c: ['#c4281a', '#f0c050', '#e9cfa0', '#5d8430'][k % 4] }); } const lb = tex(256, 128, (c) => { c.fillStyle = '#fffdf2'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#24201d'; c.textAlign = 'center'; c.font = `700 ${n.length > 7 ? 46 : 58}px ${BODY}`; c.fillText(n, 128, 82); }); const f = new Mesh(new CylinderGeometry(r + 0.032, r + 0.012, 0.17, 24, 1, true, -0.62, 1.24), std('#ffffff', 0.8, 0, { map: lb })); f.position.y = 0.125; o.add(t, ck, inst(new SphereGeometry(1, 7, 5), std('#ffffff', 0.4), bits), f); o.position.set((i % 3 - 1) * 0.76, 0.02, i < 3 ? 0.32 : -0.34); q.add(o); }); return q; },
  };
  const made = {}, load = (k) => (made[k] ||= shade(LOADS[k]()));
  // the time card that travels with the tray
  const card = document.createElement('canvas'); card.width = 512; card.height = 256; const cg = card.getContext('2d'), ct = new CanvasTexture(card); ct.colorSpace = SRGBColorSpace; ct.anisotropy = 4;
  const drawCard = () => { cg.fillStyle = '#ffdf86'; cg.fillRect(0, 0, 512, 256); cg.strokeStyle = '#c4281a'; cg.lineWidth = 10; cg.strokeRect(14, 14, 484, 228); cg.fillStyle = '#24201d'; cg.textAlign = 'center'; cg.font = `700 40px ${BODY}`; cg.fillText('OUT OF THE OVEN', 256, 74); cg.fillStyle = '#b3200f'; cg.font = '400 112px "Bagel Fat One", "Palanquin", sans-serif'; cg.fillText(el.dataset.time || '', 256, 196); ct.needsUpdate = true; };
  const tag = new Mesh(new PlaneGeometry(0.72, 0.36), std('#ffffff', 0.8, 0, { map: ct, side: DoubleSide })); tag.position.set(0, -0.17, 0.73); tag.rotation.x = -0.08; tray.add(tag);

  const heat = new PointLight('#ff8a30', 9, 5, 1.6); heat.position.set(0, oy + 0.1, -0.3); g.add(heat);
  shade(g); const st = steam(9, 0.85, 0.22); g.add(st.g);

  let cur = null, now = el.dataset.batch, p = 1, dir = 1;
  const put = (k) => { if (cur) tray.remove(cur); cur = load(k); tray.add(cur); drawCard(); };
  put(now);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.55, sun: [-3, 6, 5], cast: 4, envI: 0.55,
    fit(camera, aspect) { camera.fov = 28; const d = Math.max(8.3, 7.9 / Math.min(aspect, 1.35)); camera.position.set(0, 1.25 + d * 0.34, d); camera.lookAt(0, 0.86, 0.2); },
    update(t, dt, v, still) {
      v.key.intensity = 1.5; v.hemi.intensity = 0.45;
      const want = el.dataset.batch;
      if (want !== now && dir > 0) dir = -1;
      if (still) { if (want !== now) { now = want; put(now); } p = 1; dir = 1; }
      else p = clamp(p + dir * dt * (dir > 0 ? 0.75 : 1.5), 0, 1);
      if (p === 0 && dir < 0) { now = want; put(now); dir = 1; }
      const o = smooth(0, 0.42, p), s = smooth(0.3, 1, p);
      door.rotation.x = o * 1.5; tray.position.set(0, oy - 0.24 + 0, lerp(-0.95, 0.78, s)); tray.rotation.x = 0;
      inside.color.set('#ff8a2b').multiplyScalar(still ? 1 : 0.95 + 0.05 * Math.sin(t * 7)); heat.intensity = lerp(4, 10, o); np.rotation.z = -0.5 + 0.35 * (1 - o); knobs[0].rotation.z = -0.6 + (1 - o);
      st.g.position.set(0, tray.position.y + 0.3, tray.position.z); st.tick(t, still, s);
      if (dt && p < 1) v.key.shadow.needsUpdate = true;
      return p < 1 || want !== now;
    },
  };
}

/* ---------- three-fold dough: 1, 3, 9, 27 ... layers of butter ---------- */

function foldView(M, el) {
  const g = new Group(), TW = 3.9, TD = 2.1, TH = 0.3, P = TW / 3;
  // the slab's side: dough, butter, dough, repeated
  const side = (n) => tex(1024, 128, (c, w, h) => {
    const L = Math.min(Math.pow(3, n), 34), lh = h / L; c.fillStyle = '#e6cf9d'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < L; i++) { c.beginPath(); const y = (i + 0.5) * lh, a = L > 3 ? lh * 0.18 : 2; for (let x = 0; x <= w; x += 16) { const yy = y + (noise2(x * 0.012, i * 3.3 + n) - 0.5) * a * 2; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.strokeStyle = n > 6 ? 'rgba(255,213,92,.55)' : '#ffd24a'; c.lineWidth = Math.max(1.6, lh * 0.42); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, w, 3);
  });
  const sides = {}, sideOf = (n) => (sides[n] ||= std('#ffffff', 0.6, 0, { map: side(n) }));
  const top = std('#ffffff', 0.75, 0, { map: tex(512, 512, (c) => { c.fillStyle = '#f7e8c4'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 500; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,255,.35)' : 'rgba(255,214,110,.22)'; c.beginPath(); c.ellipse(hash2(i, 1) * 512, hash2(i, 2) * 512, 2 + hash2(i, 3) * 16, 2 + hash2(i, 4) * 6, 0, 0, 7); c.fill(); } }) });
  // three panels, two of them on hinges; the hinge sits on the slab's top edge
  const mats = (n) => [sideOf(n), sideOf(n), top, top, sideOf(n), sideOf(n)];
  const slab = () => new Mesh(new BoxGeometry(P, TH, TD, 1, 1, 1), mats(0));
  const mid = slab(); mid.position.y = TH / 2; const L = new Group(), R = new Group(), lp = slab(), rp = slab();
  lp.position.set(-P / 2, -TH / 2, 0); rp.position.set(P / 2, -TH / 2, 0); L.add(lp); R.add(rp); L.position.set(-P / 2, TH, 0); R.position.set(P / 2, TH, 0);
  const dough = new Group(); dough.add(mid, L, R); g.add(dough);
  const whole = new Mesh(new BoxGeometry(1, 1, 1), mats(0)); g.add(whole);
  const setN = (n) => { const m = mats(n); [mid, lp, rp, whole].forEach((o) => { o.material = m; }); };
  // the paraat, a rolling pin, butter and a drift of flour
  const wood = std('#ffffff', 0.7, 0, { map: tex(512, 512, (c) => { c.fillStyle = '#b98a55'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(90,54,22,${0.05 + hash2(i, 1) * 0.12})`; c.fillRect(0, hash2(i, 2) * 512, 512, 1 + hash2(i, 3) * 5); } }) });
  const board = box(6.4, 0.16, 3.7, wood, 0, -0.08, 0); g.add(board);
  const pin = new Group(), pm = std('#a56a35', 0.5); const pr = cyl(0.21, 0.21, 2.7, pm, 0, 0, 0, 28); pin.add(pr); for (const s of [-1, 1]) { pin.add(cyl(0.085, 0.085, 0.5, std('#c4281a', 0.5), 0, s * 1.62, 0, 16)); } pin.rotation.x = Math.PI / 2; const pinG = new Group(); pinG.add(pin); g.add(pinG);
  const par = new Mesh(lathe([[0, 0.03], [0.62, 0.03], [0.82, 0.24], [0.88, 0.25], [0.88, 0.28], [0.8, 0.27], [0.61, 0.06], [0, 0.06]], 48), M.brass); par.position.set(-2.45, 0, -1.25); par.visible = true; g.add(par); const fl = ball(0.55, std('#fffaf0', 1), -2.45, 0.06, -1.25, 24); fl.scale.y = 0.42; g.add(fl);
  const bt = new Group(); bt.add(box(0.75, 0.3, 0.46, std('#ffd95e', 0.45), 0, 0.17, 0), box(0.95, 0.03, 0.62, std('#f3f0e2', 0.8), 0, 0.02, 0)); bt.position.set(2.5, 0, -1.3); bt.rotation.y = -0.35; g.add(bt);
  const fd = []; for (let i = 0; i < 160; i++) { const a = hash2(i, 1) * 6.28, q = 1.3 + hash2(i, 2) * 1.6; fd.push({ p: [Math.cos(a) * q * 1.25, 0.004, Math.sin(a) * q * 0.75], s: [0.012 + hash2(i, 3) * 0.05, 0.004, 0.01 + hash2(i, 4) * 0.03] }); } g.add(inst(new SphereGeometry(1, 6, 4), std('#fffaf0', 1), fd, false));
  // the baked patty: 18 leaves that lift apart
  const N = 18, bake = new Group(), leaves = []; for (let i = 0; i < N; i++) { const k = i / (N - 1), m = new Mesh(leafGeo(2.7 * (1 - 0.05 * Math.abs(k - 0.4) - 0.02 * hash2(i, 9)), 1.95 * (1 - 0.05 * Math.abs(k - 0.4)), 0.055, k, i + 2), std('#ffffff', 0.55, 0, { vertexColors: true })); m.rotation.y = (hash2(i, 6) - 0.5) * 0.03; bake.add(m); leaves.push(m); } bake.visible = false; g.add(bake);
  const fill = new Mesh(new SphereGeometry(1, 28, 16), std('#e9c06a', 0.8)); fill.scale.set(0.95, 0.12, 0.66); bake.add(fill);
  shade(g); const st = steam(8, 0.9, 0.3); g.add(st.g); [board].forEach((o) => { o.castShadow = false; });

  // how high it rises: too few folds is a biscuit, too many and the butter melts into the dough
  const RISE = [0.1, 0.2, 0.36, 0.58, 0.82, 1, 0.94, 0.5, 0.26];
  let n = +el.dataset.folds, q = 0, busy = 0, b = 0, pinX = 2.75;
  setN(n);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.5, sun: [-3.5, 6, 3.5], cast: 4.5, envI: 0.75,
    fit(camera, aspect) { camera.fov = 27; const d = Math.max(9.2, 11.2 / Math.min(aspect, 1.5)); camera.position.set(d * 0.16, d * 0.47, d * 0.9); camera.lookAt(0, 0.38, 0); },
    update(t, dt, v, still) {
      const want = +el.dataset.folds, bk = el.dataset.bake === '1';
      if (want < n) { n = want; busy = 0; q = 0; setN(n); }
      if (want > n && !busy) { if (still) { n = want; setN(n); } else { busy = 1; q = 0; } }
      const goal = bk ? 1 : 0; b = still ? goal : clamp(b + Math.sign(goal - b) * dt * (goal ? 0.55 : 2), 0, 1); if (Math.abs(b - goal) < 0.01) b = goal;
      let roll = 0;
      if (busy) {
        q += dt / 1.9 * (want - n > 1 ? 2.2 : 1);
        if (q >= 1) { busy = 0; q = 0; n += 1; setN(n); }
      }
      const f1 = smooth(0, 0.27, q), f2 = smooth(0.24, 0.52, q); roll = seg01(q, 0.56, 1);
      const folded = q > 0.54;
      dough.visible = !folded && b < 0.5; whole.visible = folded && b < 0.5;
      L.rotation.z = -f1 * Math.PI; L.position.y = TH; R.rotation.z = f2 * Math.PI; R.position.y = TH + f2 * TH; 
      // while the panel swings over, its hinge rises so it lands on top
      L.position.y = TH + 0.0; if (f1 > 0) L.position.y = lerp(TH, TH * 1.0, f1);
      const e = roll * roll * (3 - 2 * roll), sx = lerp(P, TW, e), sy = lerp(TH * 3, TH, e); whole.scale.set(sx, sy, TD); whole.position.y = sy / 2;
      if (folded && roll > 0.5 && whole.userData.n !== n + 1) { whole.userData.n = n + 1; whole.material = mats(n + 1); }
      const px = folded ? Math.sin(roll * Math.PI * 3) * sx * 0.48 : 2.75, on = folded ? 1 : 0; pinX = still ? 2.95 : ease(pinX, on ? px : 2.95, dt, 9); const near = Math.abs(pinX) < sx / 2 + 0.1 && folded; pinG.position.set(pinX, (near ? sy : 0) + 0.21, 0); pin.rotation.y = 0; pinG.rotation.z = -pinX * 3; pinG.visible = b < 0.4;
      // bake
      bake.visible = b >= 0.5;
      if (bake.visible) {
        const u = smooth(0.5, 1, b), rise = RISE[n], gap = 0.045 * (0.3 + rise * 1.15), h = lerp(0.02, gap, backOut(u) * 0.98);
        const seen = Math.min(N, Math.max(3, n === 0 ? 3 : n === 1 ? 5 : n === 2 ? 9 : N));
        leaves.forEach((m, i) => { m.visible = i < seen; const k = i / (seen - 1), wob = n > 0 && n < 3 ? Math.sin(i * 2.3) * 0.025 * u : 0; m.position.set(0, 0.06 + i * h * (N / seen) * (n < 3 ? 0.55 : 1) + (i > seen / 2 && n < 7 ? 0.1 * rise * u : 0), 0); m.rotation.x = wob; m.scale.y = lerp(0.8, n > 7 ? 0.85 : 1, u); m.material.color.set('#fff2c8').lerp(col('#ffffff'), u); });
        fill.position.y = 0.06 + seen * 0.5 * h * (N / seen) * (n < 3 ? 0.55 : 1) + 0.04; fill.visible = n > 2;
      }
      st.g.position.set(0, 0.5 + RISE[n] * 1.1, 0); st.tick(t, still, b > 0.7 ? 1 : 0);
      if (busy || b !== goal || b > 0) v.key.shadow.needsUpdate = true;
      return busy || b !== goal || want !== n;
    },
  };
}

/* ---------- a box of twelve, tied with string ---------- */

const ITEM = {
  pp: () => [puffGeo(1, 0.8, 0.42, 9, 2), 'food', 0.5], vp: () => [puffGeo(0.9, 0.9, 0.36, 8, 8), 'food', 0.48], cp: () => [puffGeo(1, 0.74, 0.46, 10, 5), 'food', 0.5],
  cr: () => [creamRollGeo(), 'food', 0.56, 0.7], pine: () => [pastryGeo('pine'), 'cream', 1.02], forest: () => [pastryGeo('forest'), 'cream', 1.02], ras: () => [pastryGeo('rasmalai'), 'cream', 1.02],
  bro: () => [brownieGeo(), 'food', 1.05], muf: () => [muffinGeo(), 'food', 1],
};
function boxView(M, el) {
  const g = new Group(), NX = 4, NZ = 3, S = 0.6, W = NX * S + 0.12, D = NZ * S + 0.12, Hh = 0.66;
  const print = tex(1024, 768, (c, w, h) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4281a'; c.lineWidth = 14; c.strokeRect(36, 36, w - 72, h - 72); c.lineWidth = 4; c.strokeRect(60, 60, w - 120, h - 120); c.textAlign = 'center'; c.font = `400 210px ${FACE}`; ['#8fbf86', '#b9d8b0', '#ffdf86'].forEach((k, i) => { c.fillStyle = k; c.fillText('Parat', w / 2, 356 + 24 - i * 8); }); c.fillStyle = '#c4281a'; c.fillText('Parat', w / 2, 350); c.font = `400 120px ${FACE}`; c.fillText('परत', w / 2, 500); c.fillStyle = '#24201d'; c.font = `700 40px ${BODY}`; c.fillText('Best eaten before you reach home', w / 2, 610); });
  const card = std('#fdfcf5', 0.85), inner = std('#efe9d8', 0.95), T = 0.03;
  g.add(box(W, T, D, card, 0, T / 2, 0), box(W, Hh, T, card, 0, Hh / 2, D / 2), box(W, Hh, T, card, 0, Hh / 2, -D / 2), box(T, Hh, D, card, -W / 2, Hh / 2, 0), box(T, Hh, D, card, W / 2, Hh / 2, 0));
  const strip = tex(1024, 200, (c, w, h) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4281a'; c.fillRect(0, h - 46, w, 46); c.fillStyle = '#b9d8b0'; c.fillRect(0, h - 62, w, 12); c.font = `400 96px ${FACE}`; c.textAlign = 'center'; c.fillStyle = '#c4281a'; c.fillText('Parat Bakers', w / 2, 108); }); const sf = new Mesh(new PlaneGeometry(W, Hh), std('#ffffff', 0.85, 0, { map: strip })); sf.position.set(0, Hh / 2, D / 2 + T / 2 + 0.002); g.add(sf);
  for (let i = 1; i < NX; i++) g.add(box(0.012, 0.16, D - 0.05, inner, -W / 2 + 0.06 + i * S, 0.11, 0)); for (let j = 1; j < NZ; j++) g.add(box(W - 0.05, 0.16, 0.012, inner, 0, 0.11, -D / 2 + 0.06 + j * S)); g.add(box(W - 0.05, 0.005, D - 0.05, std('#cfe6c8', 0.9), 0, T + 0.004, 0));
  const lid = new Group(), lt = box(W + 0.06, 0.03, D + 0.06, card, 0, 0, (D + 0.06) / 2), face = new Mesh(new PlaneGeometry(W + 0.04, D + 0.04), std('#ffffff', 0.8, 0, { map: print })); face.rotation.x = -Math.PI / 2; face.position.set(0, 0.017, (D + 0.06) / 2); lid.add(lt, face, box(W + 0.06, 0.16, 0.025, card, 0, -0.08, D + 0.05), box(0.025, 0.16, D + 0.06, card, -W / 2 - 0.02, -0.08, D / 2 + 0.03), box(0.025, 0.16, D + 0.06, card, W / 2 + 0.02, -0.08, D / 2 + 0.03)); const inn = new Mesh(new PlaneGeometry(W, D), std('#ffffff', 0.9, 0, { map: tex(512, 384, (c, w, h) => { c.fillStyle = '#ffe9a6'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(196,40,26,.9)'; c.textAlign = 'center'; c.translate(w / 2, h / 2); c.font = `400 84px ${FACE}`; c.fillText('Still warm?', 0, 4); c.font = `700 32px ${BODY}`; c.fillText('Eat the patty first.', 0, 62); }) })); inn.rotation.x = Math.PI / 2; inn.position.set(0, -0.018, D / 2 + 0.03); lid.add(inn); lid.position.set(0, Hh + 0.02, -D / 2 - 0.03); g.add(lid);
  // twine in red and white
  const tw = tex(64, 64, (c) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#c4281a'; c.lineWidth = 16; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 32, 64); c.lineTo(i * 32 + 32, 0); c.stroke(); } }); tw.wrapS = tw.wrapT = RepeatWrapping; tw.repeat.set(46, 1);
  const tm = std('#ffffff', 0.8, 0, { map: tw }), twine = new Group(), Y = Hh + 0.055, hw = W / 2 + 0.06, hd = D / 2 + 0.07;
  const loop = (pts) => new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, false, 'catmullrom', 0.02), 80, 0.022, 7), tm);
  twine.add(loop([V(-hw, 0, 0), V(-hw, Y - 0.02, 0), V(-hw + 0.03, Y, 0), V(0, Y + 0.01, 0), V(hw - 0.03, Y, 0), V(hw, Y - 0.02, 0), V(hw, 0, 0)]), loop([V(0, 0, hd), V(0, Y - 0.02, hd), V(0, Y, hd - 0.03), V(0, Y + 0.01, 0), V(0, Y, -hd + 0.03), V(0, 0, -hd)]), ball(0.055, tm, 0, Y + 0.03, 0, 10));
  for (const s of [-1, 1]) twine.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, Y + 0.03, 0), V(s * 0.2, Y + 0.2, 0.05), V(s * 0.36, Y + 0.12, 0.08), V(s * 0.2, Y + 0.03, 0.06), V(0, Y + 0.03, 0)]), 40, 0.02, 7), tm), new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, Y + 0.03, 0), V(s * 0.14, Y + 0.05, 0.18), V(s * 0.24, Y + 0.02, 0.34)]), 20, 0.018, 7), tm)); g.add(twine);
  shade(g); twine.visible = false;
  const geo = {}, items = new Group(); g.add(items); const slots = Array(12).fill(null);
  const make = (k) => { const [ge, mt, s, ry] = (geo[k] ||= ITEM[k]()); const m = new Mesh(ge, M[mt]); m.scale.setScalar(s); m.userData = { k, y: 2.4, v: 0, s }; m.rotation.y = ry || 0; m.castShadow = m.receiveShadow = true; return m; };
  let c = 0, first = true;
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.7, sun: [-2.5, 6, 3.5], cast: 3, envI: 1.05,
    fit(camera, aspect) { camera.fov = 26; const d = Math.max(8.8, 8.2 / Math.min(aspect, 1.1)); camera.position.set(-d * 0.12, d * 0.8, d * 0.64); camera.lookAt(0, 0.72, -0.3); },
    update(t, dt, v, still) {
      const want = (el.dataset.items || '').split(','); let move = false, wait = 0;
      for (let i = 0; i < 12; i++) {
        const k = want[i] || null, s = slots[i];
        if (s && s.userData.k !== k) { items.remove(s); slots[i] = null; move = true; }
        if (k && !slots[i]) { const m = make(k); m.position.set((i % NX - (NX - 1) / 2) * S, 0, (((i / NX) | 0) - (NZ - 1) / 2) * S); m.userData.y = still || first ? 0.04 : 2.2 + wait++ * 0.45; items.add(m); slots[i] = m; move = true; }
        const m = slots[i]; if (m) { const u = m.userData; if (u.y > 0.04 || Math.abs(u.v) > 0.05) { u.v -= 16 * dt; u.y += u.v * dt; if (u.y <= 0.04) { u.y = 0.04; u.v = Math.abs(u.v) > 1.2 ? -u.v * 0.24 : 0; } move = true; } m.position.y = u.y; m.scale.set(u.s, u.s * (u.v > 0.2 ? 0.94 : 1), u.s); }
      }
      first = false;
      const goal = el.dataset.shut === '1' ? 1 : 0; c = still ? goal : clamp(c + Math.sign(goal - c) * dt * 0.95, 0, 1); if (Math.abs(c - goal) < 0.012) c = goal;
      const l = smooth(0, 0.6, c); lid.rotation.x = lerp(-1.92, 0, l); twine.visible = c > 0.62; const w = backOut(smooth(0.62, 1, c)); twine.scale.set(lerp(1.12, 1, w), lerp(1.25, 1, w), lerp(1.12, 1, w));
      if (move || c !== goal) v.key.shadow.needsUpdate = true;
      return move || c !== goal;
    },
  };
}

/* ---------- the cake you order: size, shape, flavour, a name, candles, and a cut ---------- */

const SHAPES = {
  round: () => 1,
  square: (a) => 0.94 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 9) + Math.pow(Math.abs(Math.sin(a)), 9), 1 / 9),
  heart: (a) => { // a = 0 is the front point; measured from a centre inside the heart
    const N = SHAPES.tab ||= (() => { const pts = []; for (let i = 0; i <= 720; i++) { const s = i / 720 * Math.PI * 2, x = 16 * Math.pow(Math.sin(s), 3), y = 13 * Math.cos(s) - 5 * Math.cos(2 * s) - 2 * Math.cos(3 * s) - Math.cos(4 * s); pts.push([Math.atan2(x, -(y - 1.5)), Math.hypot(x, y - 1.5) / 14.6]); } const tab = new Float32Array(361); for (let i = 0; i <= 360; i++) { const A = -Math.PI + i / 360 * Math.PI * 2; let best = 9, r = 1; for (const [b, q] of pts) { const d = Math.abs(b - A); if (d < best) { best = d; r = q; } } tab[i] = r; } for (let k = 0; k < 3; k++) for (let i = 1; i < 360; i++) if (Math.abs(i - 180) > 3) tab[i] = (tab[i - 1] + tab[i] * 2 + tab[i + 1]) / 4; return tab; })();
    let b = a % (Math.PI * 2); if (b > Math.PI) b -= Math.PI * 2; if (b < -Math.PI) b += Math.PI * 2; const f = (b + Math.PI) / (Math.PI * 2) * 360, i = Math.min(359, f | 0); return lerp(N[i], N[i + 1], f - i);
  },
};
const CAKES = {
  pine: { ice: '#fff8ea', sponge: '#f5d88a', cream: '#fffaf0', pipe: '#fffaf0', text: '#c4281a', glaze: '#ffcb2e', extra: 'pine', cherry: 1 },
  butter: { ice: '#f7d49a', sponge: '#f1d08d', cream: '#fbe3b6', pipe: '#fff0d2', text: '#7a3d16', extra: 'nuts' },
  forest: { ice: '#fff8ea', sponge: '#43241a', cream: '#fffaf0', pipe: '#fffaf0', text: '#5a2413', extra: 'shave', cherry: 1 },
  truffle: { ice: '#4b2716', sponge: '#3a1e13', cream: '#6b3b22', pipe: '#7a4629', text: '#ffe9b8', drip: '#2a140b', extra: 'none' },
  ras: { ice: '#ffe59a', sponge: '#f7e2a0', cream: '#fff3cd', pipe: '#fff6da', text: '#a51e52', extra: 'petals' },
};

// Part of the cake between two angles; angle 0 faces the camera.
function wedge(R, a0, a1, H, C, cutFaces) {
  const n = Math.max(8, Math.round((a1 - a0) * 26)), prof = [[1, 0], [1, 0.3], [1, 0.6], [1, 0.9], [0.985, 0.965], [0.94, 1], [0.7, 1], [0.35, 1], [0, 1]];
  const skin = grid(prof.length - 1, n, (u, v) => { const i = Math.round(u * (prof.length - 1)), a = lerp(a0, a1, v), r = R(a) * prof[i][0]; return [Math.sin(a) * r, prof[i][1] * H, Math.cos(a) * r]; }, (u, v) => { const y = prof[Math.round(u * (prof.length - 1))][1]; return mix(C.ice, '#c79b62', y < 0.99 ? 0.1 * (0.5 + 0.5 * Math.sin(v * 90)) * 0.3 : 0.02); });
  // the piping comb leaves fine ridges on the side
  const list = [skin]; if (!cutFaces) return list;
  const bands = [[0, 0.24, C.sponge], [0.24, 0.31, C.cream], [0.31, 0.55, C.sponge], [0.55, 0.62, C.cream], [0.62, 0.9, C.sponge], [0.9, 1, C.ice]];
  [a0, a1].forEach((a, s) => { const r = R(a); bands.forEach(([y0, y1, c], bi) => list.push(grid(bi % 2 ? 1 : 3, 14, (u, v) => { const q = v * r * (y1 > 0.95 ? 0.97 : 1), y = lerp(y0, y1, s ? 1 - u : u) * H; return [Math.sin(a) * q, y, Math.cos(a) * q]; }, (u, v) => v > 0.93 ? col(C.ice) : mix(c, '#8a5a2a', bi % 2 || bi > 4 ? 0 : 0.28 * hash2(Math.round(v * 14) + bi, Math.round(u * 3) + s))))); });
  return list;
}

function cakeView(M, el) {
  const g = new Group(), table = new Group(), cake = new Group(); g.add(table, cake);
  // a steel turntable with a gold board
  table.add(cyl(1.75, 1.75, 0.07, M.steel, 0, 0.32, 0, 64), cyl(0.28, 0.75, 0.28, M.steelDk, 0, 0.14, 0, 40), new Mesh(new TorusGeometry(1.75, 0.035, 8, 72), M.steel)); table.children[2].rotation.x = Math.PI / 2; table.children[2].position.y = 0.32;
  const goldB = cyl(1, 1, 0.03, std('#e2b04a', 0.32, 0.7), 0, 0.37, 0, 64); table.add(goldB); shade(table);
  const CUT = 0.36, off = -0.42;                                              // half-angle of the slice, and where it is taken from
  const ca = new Plane(), cb = new Plane(), txMat = [];
  let slice = null, flames = [], sig = '', open = 0, pop = 1, lit = 1, HH = 0.8, glow = null, smoke = null;
  const T4 = new Vector3(), Q = new Vector3();

  function build(o) {
    cake.traverse((x) => { if (x.isMesh) { if (x.userData.own) x.geometry.dispose(); } }); cake.clear(); flames = []; txMat.length = 0;
    const C = CAKES[o.flav], k = { half: 0.98, one: 1.2, two: 1.42 }[o.size], H = HH = { half: 0.68, one: 0.86, two: 1.06 }[o.size], shape = SHAPES[o.shape], R = (a) => shape(a) * k;
    const a0 = off - CUT, a1 = off + CUT, main = [], sl = [];
    main.push(...wedge(R, a1, a0 + Math.PI * 2, H, C, true)); sl.push(...wedge(R, a0, a1, H, C, true));
    const inCut = (a) => { let d = a - off; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return Math.abs(d) < CUT; };
    const add = (geo, a) => (inCut(a) ? sl : main).push(geo);
    // piping round the rim and beads at the foot, spaced evenly along the edge
    const pts = [], m = 720; let L = 0; for (let i = 0; i <= m; i++) { const a = off - CUT + i / m * Math.PI * 2, r = R(a); const p = [Math.sin(a) * r, Math.cos(a) * r, a]; if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p.push(L); pts.push(p); }
    const along = (cnt, f) => { let j = 0; for (let i = 0; i < cnt; i++) { const s = (i + 0.5) / cnt * L; while (pts[j][3] < s) j++; f(pts[j][2], i); } };
    const ros = rosetteGeo(0.125, 0.15, C.pipe, 7, 4), bead = rosetteGeo(0.075, 0.085, C.pipe, 6, 3), nR = Math.round(L / 0.29), inn = (a, d) => Math.max(0.1, R(a) - d);
    along(nR, (a, i) => { const r = inn(a, 0.16); add(at(ros.clone(), Math.sin(a) * r, H - 0.005, Math.cos(a) * r, 0, i, 0), a); if (C.cherry && i % 3 === 1) add(at(cherryGeo(0.07), Math.sin(a) * r, H + 0.17, Math.cos(a) * r, 0, i * 2, 0), a); });
    along(Math.round(L / 0.15), (a, i) => { const r = R(a) + 0.02; add(at(bead.clone(), Math.sin(a) * r, 0, Math.cos(a) * r, 0, i, 0), a); });
    if (C.glaze) { const gl = (b0, b1) => paint(grid(1, 80, (u, v) => { const a = lerp(b0, b1, v), r = inn(a, 0.3) * u; return [Math.sin(a) * r, H + 0.012, Math.cos(a) * r]; }), (x, y, z) => mix(C.glaze, '#ffe07a', noise2(x * 3, z * 3))); main.push(gl(a1, a0 + 6.2832)); sl.push(gl(a0, a1)); }
    if (C.drip) for (let i = 0; i < 46; i++) { const a = off + (i + 0.5) / 46 * 6.2832, len = 0.14 + hash2(i, 3) * 0.32 * H, r = R(a) + 0.008; add(paint(at(new CapsuleGeometry(0.045, len, 4, 8), Math.sin(a) * r, H - len / 2 - 0.02, Math.cos(a) * r, 0, a, 0, [1.15, 1, 0.55]), C.drip), a); }
    if (C.drip) { const dr = (b0, b1) => paint(grid(3, 80, (u, v) => { const a = lerp(b0, b1, v), r = R(a) * (u > 0.9 ? 1.012 : u), y = u > 0.9 ? H - 0.05 : u > 0.6 ? H + 0.004 : H + 0.012; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), C.drip); main.push(dr(a1, a0 + 6.2832)); sl.push(dr(a0, a1)); }
    for (let i = 0; i < 90; i++) {
      const a = hash2(i, 21) * 6.2832, side = i % 2, r = R(a);
      if (C.extra === 'nuts') add(paint(at(new IcosahedronGeometry(0.02 + 0.018 * hash2(i, 2), 0), Math.sin(a) * (side ? r : r - 0.36), side ? 0.06 + hash2(i, 5) * H * 0.3 : H + 0.01, Math.cos(a) * (side ? r : r - 0.36), i, i, 0), i % 3 ? '#c27a2a' : '#e2a94e'), a);
      if (C.extra === 'shave') add(paint(at(new BoxGeometry(0.13, 0.01, 0.03), Math.sin(a) * (side ? r + 0.01 : r - 0.35 + hash2(i, 9) * 0.08), side ? 0.05 + hash2(i, 5) * H * 0.42 : H + 0.02, Math.cos(a) * (side ? r + 0.01 : r - 0.35), side ? 1.4 : hash2(i, 6), a + hash2(i, 7), hash2(i, 8)), i % 4 ? '#3a2016' : '#6b4028'), a);
      if (C.extra === 'petals' && i < 60) add(paint(at(new SphereGeometry(0.04, 7, 5), Math.sin(a) * (r - 0.34), H + 0.012, Math.cos(a) * (r - 0.34), 0, i, 0, i % 3 ? [1, 0.2, 0.62] : [0.45, 0.3, 0.3]), ['#6f9a3a', '#d95577', '#e88aa2'][i % 3]), a);
      if (C.extra === 'pine' && i < 12) { const b = off + CUT + 0.25 + i / 12 * (6.2832 - 2 * CUT - 0.1), q = R(b) - 0.4; add(paint(at(new CylinderGeometry(0.11, 0.11, 0.035, 10, 1, false, 0, 1.3), Math.sin(b) * q, H + 0.03, Math.cos(b) * q, 0, b + 2.6, 0.12), (x, y, z) => mix('#f3b51d', '#ffd955', noise2(x * 20, z * 20))), b); }
    }
    const body = new Mesh(join(main), M.cream), piece = new Mesh(join(sl), M.cream); body.userData.own = piece.userData.own = true; slice = new Group(); slice.add(piece); cake.add(body, slice);
    // the name, piped: the same lettering stacked a few times so it stands up off the icing
    const text = (o.msg || '').trim();
    if (text) {
      const w = 1024, h = 640, words = text.split(/\s+/); let lines = [text]; if (text.length > 9 && words.length > 1) { let best = 99; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), d = Math.max(a.length, b.length); if (d < best) { best = d; lines = [a, b]; } } }
      const mk = (c, sh) => tex(w, h, (q) => { q.textAlign = 'center'; q.textBaseline = 'middle'; let fs = 230; do { fs -= 8; q.font = `700 ${fs}px ${BODY}`; } while (Math.max(...lines.map((s) => q.measureText(s).width)) > w - 90 || fs * lines.length * 1.24 > h - 20); q.lineJoin = q.lineCap = 'round'; lines.forEach((s, i) => { const y = h / 2 + (i - (lines.length - 1) / 2) * fs * 1.22; q.strokeStyle = q.fillStyle = c; q.lineWidth = fs * (sh ? 0.075 : 0.03); q.strokeText(s, w / 2, y); q.fillText(s, w / 2, y); }); });
      const dark = mk(col(C.text).multiplyScalar(0.55).getStyle(), 1), hi = mk(C.text, 0), pw = k * 1.14, z = o.shape === 'heart' ? k * 0.02 : -k * 0.05;
      for (let i = 0; i < 6; i++) { const mt = new MeshStandardMaterial({ map: i < 4 ? dark : hi, transparent: true, alphaTest: 0.4, roughness: 0.35, clippingPlanes: [ca, cb], clipIntersection: true }); txMat.push(mt); const p = new Mesh(new PlaneGeometry(pw, pw * h / w), mt); p.userData.own = true; p.rotation.x = -Math.PI / 2; p.position.set(0, H + 0.018 + i * 0.0075, z); p.renderOrder = i; cake.add(p); }
    }
    // candles stand in an arc behind the name
    const n = o.cand, wax = ['#c4281a', '#ffdf86', '#7fb573', '#f39ab5']; for (let i = 0; i < n; i++) { const a = Math.PI + (n > 1 ? (i / (n - 1) - 0.5) * Math.min(2.5, n * 0.34) : 0), r = Math.min(R(a) - 0.33, k * 0.74), row = o.shape === 'heart', x = row ? (n > 1 ? i / (n - 1) - 0.5 : 0) * k * Math.min(1.3, n * 0.2) : Math.sin(a) * r, z = row ? -k * 0.43 : Math.cos(a) * r; const c = cyl(0.026, 0.026, 0.42, std(wax[i % 4], 0.45), x, H + 0.2, z, 10); c.castShadow = true; c.userData.own = true; const f = new Mesh(new SphereGeometry(0.035, 10, 10), new MeshBasicMaterial({ color: '#ffd873' })); f.scale.y = 2.1; f.position.set(x, H + 0.5, z); f.userData.own = true; const ha = new Sprite(new SpriteMaterial({ map: steamTex || (steam(0, 1), steamTex), color: '#ffae42', transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })); ha.scale.setScalar(0.42); ha.position.copy(f.position); cake.add(c, f, ha); flames.push([f, ha]); }
    glow = new PointLight('#ffb04a', 0, 4, 1.8); glow.position.set(0, H + 0.75, -0.3); cake.add(glow); smoke = steam(Math.min(8, n * 2), 0.5, 0.35); smoke.g.position.set(0, H + 0.45, -k * 0.55); cake.add(smoke.g);
    body.castShadow = piece.castShadow = body.receiveShadow = piece.receiveShadow = true;
    cake.position.y = 0.385; goldB.scale.set(k * 1.13, 1, k * 1.13);
  }
  let puff = 0;
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 1.1, sun: [-3, 6, 3.4], cast: 3, envI: 0.75,
    fit(camera, aspect) { camera.fov = 25; const d = Math.max(8.0, 8.3 / Math.min(aspect, 1.05)); camera.position.set(0, 0.9 + d * 0.56, d * 0.84); camera.lookAt(0, 0.86, 0.05); },
    update(t, dt, v, still) {
      const o = JSON.parse(el.dataset.cake), s = [o.size, o.shape, o.flav, o.msg, o.cand].join('|');
      if (s !== sig) { const big = sig.split('|').slice(0, 3).join() !== s.split('|').slice(0, 3).join(); build(o); sig = s; pop = still || !big ? 1 : 0; v.key.shadow.needsUpdate = true; }
      if (pop < 1) { pop = Math.min(1, pop + dt * 2.4); const q = backOut(pop); cake.scale.set(lerp(0.86, 1, q), lerp(0.6, 1, q), lerp(0.86, 1, q)); } else cake.scale.setScalar(1);
      const go = o.cut ? 1 : 0; open = still ? go : ease(open, go, dt, 4); if (Math.abs(open - go) < 0.004) open = go;
      slice.position.set(Math.sin(off) * open * 0.72, 0, Math.cos(off) * open * 0.72); slice.rotation.y = -open * 0.32;
      // keep the lettering off the piece that has been cut away
      pivotY(v.pivot.rotation.y);
      const gl = o.lit ? 1 : 0; if (lit && !gl) puff = 1; lit = gl; puff = Math.max(0, puff - dt * 0.45);
      flames.forEach(([f, h], i) => { f.visible = h.visible = !!lit; if (lit && !still) { f.scale.set(1 + 0.12 * Math.sin(t * 11 + i), 2.1 + 0.3 * Math.sin(t * 9 + i * 2), 1); h.material.opacity = 0.5 + 0.12 * Math.sin(t * 13 + i * 3); } });
      glow.intensity = lit && flames.length ? 0.9 + (still ? 0 : 0.15 * Math.sin(t * 10)) : 0; smoke.tick(t, still, still ? 0 : puff);
      if (pop < 1 || open !== go) v.key.shadow.needsUpdate = true;
      return pop < 1 || open !== go || puff > 0;
    },
  };
  function pivotY(r) {
    const e = open > 0.02 ? 0 : 99; // whole cake: push the planes away so nothing is clipped
    Q.set(Math.cos(off - CUT + r), 0, -Math.sin(off - CUT + r)); ca.normal.copy(Q).negate(); ca.constant = e;
    T4.set(-Math.cos(off + CUT + r), 0, Math.sin(off + CUT + r)); cb.normal.copy(T4).negate(); cb.constant = e;
  }
}

const BUILD = (M) => ({
  market: (el) => marketView(M, el), oven: (el) => ovenView(M, el), fold: (el) => foldView(M, el), box: (el) => boxView(M, el), cake: (el) => cakeView(M, el),
});
