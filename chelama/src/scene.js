/*
 * Chelama Drinking Water (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own small scene into the slot's rectangle
 * with a scissor viewport. The dry river under the granite hills, the cut
 * through the ground, the cleaning column, the turntable of places and the
 * 20 litre jar are all built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-rain (river), data-p
 * (ground), data-off (clean), data-place / data-jars (places) or
 * data-look / data-pour (jar).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, fewer stones and ~30 fps.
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
  NeutralToneMapping, CapsuleGeometry,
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

const FACE = '"Baloo Tammudu 2", "Hind Guntur", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('800 64px "Baloo Tammudu 2"', 'Cచ'), document.fonts.load('600 40px "Hind Guntur"')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Bright open sky over pale stone, for water, steel and clear plastic.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xd6d6da, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(14, 6, [0, 9, 0], [0, 0, 0], 0xf4f8ff, 2.4);          // sky dome
  panel(3, 3, [-7, 5, 5], [0, 0, 0], 0xfff1d6, 6.0);           // sun
  panel(8, 2, [0, 1.5, -10], [0, 0, 0], 0xdfe9f2, 1.6);        // far horizon
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xffe2c4, 1.5);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xcfe4ff, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x8d8078 }));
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

const BODY = '"Hind Guntur", system-ui, sans-serif';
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
// Small waves, as a normal map that tiles.
function waveNormals() {
  const n = 128, hs = new Float32Array(n * n), T = Math.PI * 2 / n;
  const w = [[1, 2, 0.9], [3, -1, 0.6], [-2, 4, 0.5], [5, 3, 0.3], [-6, 2, 0.24], [4, -7, 0.18], [9, 5, 0.1]];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let h = 0; w.forEach(([a, b, k], i) => { h += Math.sin((a * x + b * y) * T + i * 1.7) * k; }); hs[y * n + x] = h; }
  const t = tex(n, n, (g) => {
    const im = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = hs[y * n + (x + 1) % n] - hs[y * n + (x + n - 1) % n], dy = hs[((y + 1) % n) * n + x] - hs[((y + n - 1) % n) * n + x], i = (y * n + x) * 4;
      im.data[i] = 128 - dx * 90; im.data[i + 1] = 128 + dy * 90; im.data[i + 2] = 235; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, false);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

const WATER = '#46b9a6', JARC = '#7cc7d8';
function materials() {
  return {
    leaves: std('#ffffff', 0.85, 0, { vertexColors: true }),
    rock: std('#ffffff', 0.92, 0, { vertexColors: true }),
    bark: std('#6b5648', 0.95),
    white: std('#f5f3f0', 0.7),
    concrete: std('#cfcac8', 0.9),
    steel: std('#cdd2d5', 0.26, 0.9),
    steelDk: std('#7b8289', 0.38, 0.85),
    brass: std('#d9a23c', 0.28, 0.95),
    wood: std('#8f6545', 0.8),
    woodDk: std('#5f4231', 0.88),
    tile: std('#b4533a', 0.85),
    dark: std('#2a2430', 0.7),
    mango: std('#ffb51f', 0.6),
    wave: waveNormals(),
  };
}

// The 20 litre jar, 1.5 units tall to the shoulder. y = 0 is its base.
const JAR = [[0, 0.03], [0.4, 0.03], [0.5, 0], [0.55, 0.06], [0.55, 0.3], [0.515, 0.36], [0.55, 0.42], [0.55, 0.62], [0.55, 0.98], [0.515, 1.04], [0.55, 1.1], [0.55, 1.2], [0.52, 1.33], [0.42, 1.46], [0.28, 1.55], [0.185, 1.6], [0.17, 1.64], [0.17, 1.8]];

/* ---------- the dry river, the hollow in the sand and the rain ---------- */

const PIT = { x: 1.7, z: 0.5 };
const riverX = (z) => 0.9 + 2.6 * Math.sin((z - 7) * 0.17) - 0.04 * (z - 6);
const dome = (x, z, cx, cz, rx, rz, h) => { const a = (x - cx) / rx, b = (z - cz) / rz, r = a * a + b * b; return r < 1 ? h * Math.pow(1 - r, 0.72) : 0; };
function rockH(x, z) {
  const w = fbm(x * 0.4 + 7, z * 0.4 + 3) - 0.5, X = x + w * 2.2, Z = z + w * 2;
  let y = Math.max(dome(X, Z, -13, -15, 6.5, 5.5, 3.1), dome(X, Z, -20, -17, 8, 6, 4.6), dome(X, Z, 11.5, -11, 6.2, 5.5, 4.3), dome(X, Z, 6.0, -17, 4.8, 4.5, 3.6), dome(X, Z, 18, -15, 7, 6, 6.0));
  y += Math.max(0, y > 0 ? (fbm(x * 1.1, z * 1.1) - 0.4) * 1.1 * Math.min(1, y) : 0);
  const far = smooth(-18, -23, z);
  if (far > 0) {
    // the ranges behind, soft with distance
    y = Math.max(y, far * Math.exp(-Math.pow((z + 28 + Math.sin(x * 0.2)) / 4, 2)) * (0.8 + 5.4 * Math.pow(fbm(x * 0.13 + 31, 2), 1.3)), far * Math.exp(-Math.pow((z + 38) / 6, 2)) * (2.0 + 9 * Math.pow(fbm(x * 0.09 + 60, 7), 1.3)));
  }
  return y;
}
function bankH(x, z) {
  const d = Math.abs(x - riverX(z)), w = 4.1 + 0.8 * noise2(z * 0.35, 4) - 0.03 * (6 - z);
  return smooth(w - 0.3, w + 1.7, d);
}
function riverLand(x, z) {
  const b = bankH(x, z);
  let y = b * (0.85 + 0.5 * fbm(x * 0.4, z * 0.4 + 9)) + (1 - b) * (fbm(x * 0.7, z * 0.5) * 0.16 - 0.06 + Math.sin(z * 5 + Math.sin(x * 1.6) * 1.4 + fbm(x, z) * 5) * 0.011);
  y += rockH(x, z);
  const r = Math.hypot(x - PIT.x, (z - PIT.z) * 1.12), rough = (noise2(x * 5, z * 5) - 0.5);
  y += 0.13 * Math.exp(-Math.pow((r - 1.42 - rough * 0.2) / 0.22, 2)) + 0.3 * Math.exp(-(Math.pow((x - PIT.x - 2.1) / 0.55, 2) + Math.pow((z - PIT.z + 0.55) / 0.42, 2)));
  y -= 0.52 * smooth(1.26 + rough * 0.1, 0.45, r);
  return y;
}

// A material whose vertex colours move from "color" (dry) to "wetc" (after rain).
function wetMat(uni, extra) {
  const m = std('#ffffff', 0.96, 0, { vertexColors: true, ...extra });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWet = uni;
    s.vertexShader = 'attribute vec3 wetc;\nuniform float uWet;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = mix(color.rgb, wetc, uWet);');
  };
  return m;
}

function riverGround(uni) {
  const nx = low ? 170 : 300, nz = low ? 140 : 250, N = (nx + 1) * (nz + 1);
  const pos = new Float32Array(N * 3), cc = new Float32Array(N * 3), cw = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [];
  const C = (h) => col(h);
  const sand = C('#dcc6a8'), sand2 = C('#c9ae8c'), sandW = C('#a88f73'), soil = C('#b0563a'), soilW = C('#8f3f2a'), dry = C('#b39a5c'), green = C('#5e8f3c'), green2 = C('#7fae48'), gr = C('#bba79f'), gr2 = C('#998b88'), grW = C('#8d7f80'), scrub = C('#8f8652'), scrubW = C('#4f7a3e'), haze = C('#c9bfc6');
  const a = new Color(), b = new Color(); let k = 0;
  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = 12 - 52 * Math.pow(v, 1.75);
    for (let i = 0; i <= nx; i++, k++) {
      const u = i / nx * 2 - 1, x = 1.4 * (1 - v) + Math.sign(u) * Math.pow(Math.abs(u), 1.7) * (20 + v * 26);
      const y = riverLand(x, z), bk = bankH(x, z), rk = rockH(x, z), n = fbm(x * 1.4 + 30, z * 1.4), n2 = noise2(x * 6, z * 6);
      pos.set([x, y, z], k * 3); uv.set([x * 0.45, z * 0.45], k * 2);
      a.lerpColors(sand, sand2, clamp(n * 1.3 - 0.1 + n2 * 0.25, 0, 1)); b.copy(sandW).multiplyScalar(0.9 + n * 0.25);
      const r = Math.hypot(x - PIT.x, (z - PIT.z) * 1.12), damp = smooth(1.6, 1.0, r);
      a.lerp(sandW, damp * 0.85);
      // red soil shows on the cut bank, grass on top
      const top = smooth(0.7, 1, bk);
      a.lerp(soil, smooth(0.05, 0.3, bk)); b.lerp(soilW, smooth(0.05, 0.3, bk));
      a.lerp(dry, top * clamp(0.35 + n, 0, 1)); b.lerp(n2 > 0.5 ? green : green2, top * clamp(0.6 + n * 0.6, 0, 1));
      if (rk > 0.05) {
        const s = smooth(0.05, 0.5, rk), g2 = smooth(0.42, 0.66, fbm(x * 0.9 + 4, z * 0.9)) * 0.75;
        a.lerp(gr, s); b.lerp(grW, s); a.lerp(gr2, s * n2 * 0.7);
        a.lerp(scrub, s * g2); b.lerp(scrubW, s * g2);
      }
      const h = smooth(-16, -36, z) * 0.55; a.lerp(haze, h); b.lerp(haze, h);
      cc.set([a.r, a.g, a.b], k * 3); cw.set([b.r, b.g, b.b], k * 3);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, d = p + nx + 1; idx.push(p, p + 1, d, p + 1, d + 1, d); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('color', new BufferAttribute(cc, 3)); g.setAttribute('wetc', new BufferAttribute(cw, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const m = new Mesh(g, wetMat(uni, { map: canvasNoise(256, 176, 262, 5, 3) }));
  m.receiveShadow = true; m.castShadow = !low;
  return m;
}

// Toddy palm: a bare trunk with a round head of stiff fan leaves.
function palms(M, list, R) {
  const trunks = [], fans = [], g = new Group();
  const f = new Shape(), n = 11; f.moveTo(0, 0);
  for (let i = 0; i <= n * 2; i++) { const a = lerp(0.35, Math.PI - 0.35, i / (n * 2)), r = i % 2 ? 0.78 : 1; f.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  f.closePath();
  const fanG = new ShapeGeometry(f), fp = fanG.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, -Math.pow(Math.hypot(fp.getX(i), fp.getY(i)), 2) * 0.28);
  fanG.computeVertexNormals();
  list.forEach(([x, z, h]) => {
    const y = riverLand(x, z), lean = (R() - 0.5) * 0.12;
    trunks.push({ p: [x + lean * h * 0.5, y + h / 2, z], s: [1, h, 1], r: [0, 0, -lean] });
    for (let i = 0; i < 24; i++) { const a = i * 2.4, e = lerp(1.35, -0.75, i / 23), s = 0.62 + R() * 0.12; fans.push({ p: [x + lean * h + Math.cos(a) * Math.cos(e) * 0.2, y + h + 0.05 + Math.sin(e) * 0.24, z + Math.sin(a) * Math.cos(e) * 0.2], r: [0, -a - Math.PI / 2, 0], s, e, c: tint(i > 19 ? '#a08a4a' : '#5d8a43', 0.1, R) }); }
  });
  const m = new InstancedMesh(fanG, std('#ffffff', 0.8, 0, { side: DoubleSide }), fans.length);
  fans.forEach((q, i) => { tmp.position.set(...q.p); tmp.rotation.order = 'YXZ'; tmp.rotation.set(-(Math.PI / 2 - q.e), q.r[1], 0); tmp.scale.setScalar(q.s); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, q.c); });
  tmp.rotation.order = 'XYZ'; tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
  m.castShadow = true; m.frustumCulled = false;
  g.add(m, inst(new CylinderGeometry(0.07, 0.11, 1, 8), M.bark, trunks));
  g.userData.fans = m;
  return g;
}

function brassPot(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.13, 0], [0.16, 0.02], [0.15, 0.04], [0.27, 0.16], [0.31, 0.28], [0.27, 0.4], [0.15, 0.49], [0.125, 0.54], [0.14, 0.6], [0.2, 0.64], [0.19, 0.655], [0.125, 0.61], [0.11, 0.54], [0.13, 0.48]]), M.brass));
  const ring = new Mesh(new TorusGeometry(0.31, 0.009, 6, 48), M.brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.28; g.add(ring);
  return g;
}
function egret(M) {
  const g = new Group(), w = std('#fbfaf7', 0.8), k = std('#26222a', 0.7);
  const body = ball(0.12, w, 0, 0.36, 0, 14); body.scale.set(1.75, 0.85, 0.8); body.rotation.z = 0.28; g.add(body);
  const c = new CatmullRomCurve3([V(0.14, 0.4, 0), V(0.25, 0.47, 0), V(0.2, 0.58, 0), V(0.25, 0.68, 0)]);
  g.add(new Mesh(new TubeGeometry(c, 16, 0.026, 7), w), ball(0.04, w, 0.265, 0.69, 0, 10));
  const beak = new Mesh(new ConeGeometry(0.013, 0.13, 6), M.mango); beak.rotation.z = -Math.PI / 2 - 0.1; beak.position.set(0.36, 0.68, 0); g.add(beak);
  g.add(cyl(0.008, 0.008, 0.28, k, 0.01, 0.14, 0.03, 5), cyl(0.008, 0.008, 0.28, k, -0.03, 0.14, -0.03, 5));
  return g;
}
function cloudTex(seed) {
  return tex(256, 128, (g) => {
    const R = rng(seed);
    for (let i = 0; i < 46; i++) {
      const x = 128 + (R() - 0.5) * 170 * (0.4 + R() * 0.6), y = 72 + (R() - 0.6) * 46, r = 14 + R() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    }
  });
}

function riverView(M, el) {
  const g = new Group(), R = rng(41), uWet = { value: 0 };
  g.add(riverGround(uWet));

  // granite boulders over the hills, and stacks of them on the tops
  const rocks = [[], [], []], big = [[], [], []], G = ['#c9b0a5', '#b3a19b', '#a5989a', '#c2a698'];
  const put = (x, y, z, s, sq = 0.8) => (s > 0.42 ? big : rocks)[(R() * 3) | 0].push({ p: [x, y, z], s: [s * (0.9 + R() * 0.4), s * sq, s * (0.85 + R() * 0.35)], r: [(R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5], c: tint(G[(R() * 4) | 0], 0.07, R).lerp(col('#c9bfc6'), smooth(-14, -34, z) * 0.5) });
  for (let i = 0; i < (low ? 700 : 1500); i++) {
    const x = -24 + R() * 50, z = -4 - R() * 20, k = rockH(x, z);
    if (k < 0.25) continue;
    const s = 0.16 + Math.pow(R(), 3.2) * 1.05; put(x, riverLand(x, z) + s * 0.28, z, s);
  }
  for (let i = 0; i < 46; i++) { const z = 9 - R() * 20, sd = R() < 0.5 ? -1 : 1, x = riverX(z) + sd * (3.2 + R() * 4.5), s = 0.1 + Math.pow(R(), 2) * 0.42; if (Math.hypot(x - PIT.x, z - PIT.z) > 2.6 && z < 7.6) put(x, riverLand(x, z) + s * 0.25, z, s); }
  const tor = (x, z, sc, n) => { let y = riverLand(x, z) - 0.2 * sc; for (let i = 0; i < n; i++) { const s = sc * [1.25, 0.95, 1.08, 0.6][i]; put(x + (R() - 0.5) * 0.35 * sc, y + s * 0.62, z + (R() - 0.5) * 0.3 * sc, s, 0.74); y += s * 1.18; } };
  tor(10.2, -9.0, 0.95, 4); tor(12.6, -10, 1.15, 3); tor(8.4, -8.2, 0.65, 2); tor(6.0, -15.4, 0.95, 3); tor(17.4, -13.6, 1.2, 3);
  big.forEach((l, i) => g.add(inst(blobGeo(low ? 4 : 9, 0.34, i * 3 + 2, 0.5, 0.42), M.rock, l)));
  rocks.forEach((l, i) => g.add(inst(blobGeo(low ? 2 : 3, 0.34, i * 3 + 2, 0.5, 0.42), M.rock, l)));

  // scrub on the rocks, a mango orchard on the right bank, toddy palms on the left
  const leafDry = col('#d9bf86'), leafWet = col('#f2fff0'), lm = std('#ffffff', 0.88, 0, { vertexColors: true }), mm = std('#ffffff', 0.85, 0, { vertexColors: true });
  const scrub = [], crowns = [], trunks = [], fruit = [], tuft = [];
  for (let i = 0; i < (low ? 500 : 1300); i++) {
    const x = -24 + R() * 50, z = 3 - R() * 24, k = rockH(x, z), b = bankH(x, z); if (b < 0.95 || (k < 0.1 && R() < 0.6)) continue;
    const s = 0.1 + R() * 0.2; scrub.push({ p: [x, riverLand(x, z) + s * 0.4, z], s: [s * 1.2, s * 0.8, s * 1.2], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#77914a' : '#5d8045', 0.12, R).lerp(col('#c9bfc6'), smooth(-12, -30, z) * 0.5) });
  }
  for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) {
    const x = riverX(-1 - r * 1.75) + 6.1 + q * 1.8 + (R() - 0.5) * 0.3, z = -0.6 - r * 1.75 + (R() - 0.5) * 0.3; if (rockH(x, z) > 0.4) continue;
    const y = riverLand(x, z), s = 0.85 + R() * 0.3;
    trunks.push({ p: [x, y + 0.3, z], s: [1, 0.7, 1] });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.42 * s : 0; crowns.push({ p: [x + Math.cos(a) * d, y + 0.85 * s + (i ? 0 : 0.2) + R() * 0.12, z + Math.sin(a) * d], s: [0.4 * s, 0.33 * s, 0.4 * s], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f7a3c' : '#2f6636', 0.08, R) }); }
    if (r < 3) for (let i = 0; i < 12; i++) { const a = R() * 6.28, e = R() * 0.7 - 0.25; fruit.push({ p: [x + Math.cos(a) * 0.76 * s, y + 0.8 * s + e * 0.4, z + Math.sin(a) * 0.76 * s], s: [0.05, 0.075, 0.05], c: R() < 0.6 ? '#ffbf2b' : '#b9c23e' }); }
  }
  for (let i = 0; i < (low ? 200 : 620); i++) { const z = 9.5 - R() * 12, sd = R() < 0.5 ? -1 : 1, x = riverX(z) + sd * (4.6 + R() * 7); if (bankH(x, z) < 0.7) continue; const s = 0.1 + R() * 0.13; tuft.push({ p: [x, riverLand(x, z) + s * 0.55, z], s: [s * 0.55, s * 1.5, s * 0.55], r: [(R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5], c: tint('#9aa652', 0.14, R) }); }
  g.add(inst(blobGeo(1, 0.45, 5, 0.6), lm, scrub, false), inst(blobGeo(low ? 1 : 3, 0.42, 9), mm, crowns), inst(new CylinderGeometry(0.06, 0.09, 1, 7), M.bark, trunks), inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.5), fruit, false), inst(new ConeGeometry(1, 1, 5), std('#ffffff', 0.9), tuft, false));
  const pl = palms(M, [[4.7, -7.4, 2.7], [5.5, -8.2, 3.3], [6.4, -7.2, 2.4], [7.4, -8.4, 2.9]], R); g.add(pl);

  // the hollow: clear water with the sky in it
  const deep = tex(256, 256, (c) => { const q = c.createRadialGradient(128, 128, 10, 128, 128, 128); q.addColorStop(0, '#2f8478'); q.addColorStop(0.6, '#57aa9a'); q.addColorStop(0.92, '#a9c9ac'); q.addColorStop(1, '#cdbf9c'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); });
  const sky = std('#ffffff', 0.06, 0, { map: deep, transparent: true, opacity: 0.88, envMapIntensity: 0.7, normalMap: M.wave, normalScale: new Vector2(0.12, 0.12) });
  const pool = new Mesh(new CircleGeometry(1.3, 56), sky); pool.rotation.x = -Math.PI / 2; pool.position.set(PIT.x, -0.2, PIT.z); g.add(pool);
  const pot = brassPot(M); pot.position.set(PIT.x - 1.75, riverLand(PIT.x - 1.75, PIT.z + 0.25) - 0.02, PIT.z + 0.25); pot.rotation.z = 0.05; shade(pot); g.add(pot);
  const ladle = new Group(); const shell = new Mesh(new SphereGeometry(0.13, 20, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), std('#6b4630', 0.6, 0, { side: DoubleSide })); ladle.add(shell, beam(V(0.1, 0, 0), V(0.62, 0.2, 0.05), 0.014, M.wood));
  ladle.position.set(PIT.x - 0.95, 0.17, PIT.z + 1.12); ladle.rotation.set(0.1, 0.5, 0.1); shade(ladle); g.add(ladle);
  [[-1.5, -1.2, 0.4, 1], [-2.2, -2.2, 2.7, 0.92], [3.6, -2.6, -2.6, 1.0]].forEach(([x, z, r, s]) => { const e = egret(M); e.position.set(x, riverLand(x, z), z); e.rotation.y = r; e.scale.setScalar(s); shade(e); g.add(e); });

  // the river itself, waiting under the sand
  const flow = M.wave.clone(); flow.repeat.set(16, 22); flow.needsUpdate = true;
  const wm = std('#4f9a8d', 0.12, 0, { transparent: true, opacity: 0.86, normalMap: flow, normalScale: new Vector2(0.35, 0.35) });
  const river = new Mesh(new PlaneGeometry(56, 56), wm); river.rotation.x = -Math.PI / 2; river.position.set(0, -0.4, -16); g.add(river);

  // rain, rings and clouds
  const NR = low ? 380 : 1100, rp = new Float32Array(NR * 6), seed = [];
  for (let i = 0; i < NR; i++) seed.push([-9 + R() * 19, R() * 9, -6 + R() * 16, 8 + R() * 4]);
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(rp, 3));
  const rm = new LineBasicMaterial({ color: '#e6eef6', transparent: true, opacity: 0, fog: false }), rain = new LineSegments(rg, rm); rain.frustumCulled = false; g.add(rain);
  const ringM = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), rings = [];
  for (let i = 0; i < 26; i++) { const r = new Mesh(new TorusGeometry(1, 0.045, 3, 24), ringM); r.rotation.x = Math.PI / 2; r.userData = { o: R(), v: 0.8 + R() * 0.6, i }; rings.push(r); g.add(r); }
  const ct = [cloudTex(3), cloudTex(9)], cmat = ct.map((map) => new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0, fog: false, color: '#5b6078' })), clouds = [];
  for (let i = 0; i < 15; i++) { const s = new Sprite(cmat[i % 2]); s.userData = { x: -21 + i * 3.1, y: 9.6 + R() * 5.5, z: -20 - R() * 10, w: 11 + R() * 7 }; s.scale.set(s.userData.w, s.userData.w * 0.42, 1); clouds.push(s); g.add(s); }
  const fair = new SpriteMaterial({ map: ct[0], transparent: true, depthWrite: false, opacity: 0.85, fog: false }), fairs = [];
  for (let i = 0; i < 4; i++) { const s = new Sprite(fair); s.userData = { x: -16 + i * 11, y: 14 + (i % 2) * 2.6, z: -36, w: 8 + i * 1.5 }; s.scale.set(s.userData.w, s.userData.w * 0.36, 1); fairs.push(s); g.add(s); }

  const hz = [col('#f4ddd0'), col('#8d8fa6'), col('#cfe6e4')], sunC = [col('#fff0d8'), col('#c9d0ea'), col('#fff6e6')], fogC = new Color();
  let wet = -1, storm = 0, first = true, wasRaining = false;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.1, rot: 0, sun: [-7, 9, 6], cast: 13, fog: ['#f4ddd0', 13, 50], envI: 0.6,
    fit(camera, aspect) {
      const w = smooth(0.55, 1.6, aspect);
      camera.fov = lerp(50, 36, w);
      camera.position.set(lerp(1.7, 0.2, w), lerp(4.2, 3.9, w), lerp(11.6, 10.6, w));
      camera.lookAt(lerp(1.5, 0.1, w), lerp(2.7, 1.75, w), 0);
    },
    update(t, dt, v, reduce) {
      const want = el.dataset.rain === '1' ? 1 : 0;
      if (first || reduce) { wet = want; storm = 0; first = false; }
      else {
        const raining = want && wet < 0.985; if (wasRaining && !raining && want) document.dispatchEvent(new Event('raindone')); wasRaining = raining;
        storm = ease(storm, raining ? 1 : 0, dt, raining ? 1.6 : 0.9);
        if (want) wet = Math.min(1, wet + dt / 8.5 * smooth(0.25, 0.8, storm)); else wet = Math.max(0, wet - dt / 5);
      }
      const w = smooth(0, 1, wet);
      uWet.value = smooth(0, 0.6, wet);
      river.position.y = lerp(-0.4, 0.3, smooth(0.22, 1, wet));
      pool.position.y = lerp(-0.2, 0.02, smooth(0, 0.4, wet)); pool.visible = wet < 0.62;
      lm.color.lerpColors(leafDry, leafWet, w); mm.color.lerpColors(col('#f0e2c0'), leafWet, w); pl.userData.fans.material.color.copy(mm.color);
      M.rock.color.setScalar(lerp(1, 0.86, w));
      if (!reduce) { flow.offset.y = t * 0.09; flow.offset.x = Math.sin(t * 0.2) * 0.02; M.wave.offset.set(t * 0.012, t * 0.016); }
      const A = (list, k) => { fogC.lerpColors(list[0], list[2], w).lerp(list[1], k); return fogC; };
      v.scene.fog.color.copy(A(hz, storm)); v.key.color.copy(A(sunC, storm)); v.key.intensity = lerp(lerp(3.0, 2.5, w), 0.7, storm); v.hemi.intensity = lerp(0.8, 1.05, storm); v.scene.environmentIntensity = lerp(0.6, 0.5, storm);
      rm.opacity = storm * 0.5; rain.visible = storm > 0.02;
      if (rain.visible) for (let i = 0; i < NR; i++) { const s = seed[i], y = ((s[1] - t * s[3]) % 9 + 9) % 9, o = i * 6; rp[o] = s[0] + y * 0.09; rp[o + 1] = y; rp[o + 2] = s[2]; rp[o + 3] = s[0] + y * 0.09 + 0.03; rp[o + 4] = y + 0.34; rp[o + 5] = s[2]; }
      rg.attributes.position.needsUpdate = rain.visible;
      const surf = pool.visible ? pool.position.y : river.position.y;
      rings.forEach((r) => {
        const d = r.userData, k = (t * d.v + d.o) % 1, n = Math.floor(t * d.v + d.o), inPool = wet < 0.45;
        const a = hash2(d.i, n) * 6.28, q = Math.sqrt(hash2(n, d.i));
        r.visible = storm > 0.1 && !reduce; r.position.set(inPool ? PIT.x + Math.cos(a) * q * 0.9 : riverX(5) + (hash2(d.i, n) - 0.5) * 7, surf + 0.012, inPool ? PIT.z + Math.sin(a) * q * 0.8 : 9.5 - q * 9);
        r.scale.setScalar(tiny(k * (inPool ? 0.2 : 0.3))); 
      });
      cmat.forEach((m) => { m.opacity = clamp(storm * 1.25, 0, 0.96); });
      clouds.forEach((s, i) => { const d = s.userData; s.position.set(d.x + (1 - smooth(0, 1, storm)) * 14 + Math.sin(t * 0.07 + i) * 0.8, d.y, d.z); });
      fair.opacity = 0.85 * (1 - storm); fairs.forEach((s) => { const d = s.userData; s.position.set((((d.x + t * 0.12) + 30) % 60) - 30, d.y, d.z); });
      return !reduce;
    },
  };
}

/* ---------- a cut through the ground: one unit is five metres ---------- */

const BORE = { x: 2.2, r: 0.17, bottom: -23.6, enter: -17.8, level: -13.2 };
const MAIN = [[-2.5, 0.05], [-2.42, -0.5], [-2.12, -1.35], [-2.3, -2.5], [-1.3, -3.9], [-0.35, -5.1], [-0.85, -7.3], [0.15, -9.1], [1.0, -10.6], [0.35, -12.7], [-0.75, -14.5], [0.35, -16.3], [1.45, -17.25], [2.2, -17.8]];
const CRACKS = [
  [[-2.3, -2.5], [-3.6, -3.7], [-5.2, -4.4], [-8.8, -5.0]], [[-0.35, -5.1], [1.2, -5.7], [3.3, -5.5], [6.2, -6.6], [9, -6.7]],
  [[-0.85, -7.3], [-2.6, -8.5], [-4.6, -8.7], [-9, -10.4]], [[1.0, -10.6], [2.9, -10.1], [5.4, -11.2], [9, -11.0]],
  [[-0.75, -14.5], [-2.5, -14.9], [-4.4, -16.4], [-9, -16.6]], [[2.2, -17.8], [4.1, -18.5], [6.4, -18.1], [9, -19.4]], [[-3.6, -3.7], [-4.0, -5.8], [-5.9, -7.2], [-6.4, -9.4]], [[5.4, -11.2], [5.0, -13.2], [6.3, -15.0], [6.0, -18.1]],
];
const crackCurve = (pts, z = 0) => new CatmullRomCurve3(pts.map(([x, y]) => V(x, y, z)), false, 'centripetal');

function rockFace() {
  const W = 10, D = 27, nx = low ? 170 : 300, ny = low ? 400 : 720, N = (nx + 1) * (ny + 1);
  // how far each spot is from a crack, drawn once on a grid
  const lines = [MAIN.slice(3), ...CRACKS].map((l, i) => ({ pts: crackCurve(l).getPoints(70), w: i ? 0.1 : 0.17 }));
  const near = new Float32Array(N).fill(9), dx = W * 2 / nx, dy = D / ny;
  lines.forEach(({ pts, w }) => pts.forEach((p, q) => {
    const b = pts[Math.min(q + 1, pts.length - 1)];
    for (let s = 0; s < 3; s++) {
      const px = lerp(p.x, b.x, s / 3), py = lerp(p.y, b.y, s / 3), ci = Math.round((px + W) / dx), cj = Math.round(-py / dy), ri = Math.ceil(0.5 / dx), rj = Math.ceil(0.5 / dy);
      for (let j = Math.max(0, cj - rj); j <= Math.min(ny, cj + rj); j++) for (let i = Math.max(0, ci - ri); i <= Math.min(nx, ci + ri); i++) {
        const d = Math.hypot(i * dx - W - px, -j * dy - py) / (w * (0.7 + 0.6 * noise2(px * 2, py * 2))); const k = j * (nx + 1) + i; if (d < near[k]) near[k] = d;
      }
    }
  }));
  const pos = new Float32Array(N * 3), cc = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [], c = new Color();
  const top = col('#6d3524'), red = col('#b4532f'), gravel = col('#c08a5e'), pale = col('#c9b7ad'), pink = col('#b8928a'), grey = col('#8d8589'), dark = col('#4c4650'), wet = col('#24474c');
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = -W + i * dx, y = -j * dy, n = fbm(x * 1.2 + 11, y * 1.2 + 5), n2 = noise2(x * 7, y * 7), e = near[k];
    const s1 = -0.42 + (n - 0.5) * 0.35, s2 = -2.6 + (fbm(x * 0.7, 3) - 0.5) * 2.2;     // foot of the soil, foot of the weathered rock
    const inSoil = smooth(s1 - 0.08, s1 + 0.08, y), solid = smooth(s2 + 0.3, s2 - 0.3, y);
    // gneiss: thin light and dark bands that bend
    const band = Math.sin((y * 3.4 + x * 0.9 + fbm(x * 0.55, y * 0.5) * 9) * 2.1), b2 = Math.sin((y * 9 + x * 2.1 + fbm(x * 0.6, y * 0.5) * 22) * 1.7);
    c.lerpColors(gravel, red, clamp(n * 1.4 - 0.1, 0, 1)); c.lerp(pale, 0.5 * smooth(0.6, 0.72, noise2(x * 15, y * 15)) * (1 - inSoil));
    const r = col('#a99a98').lerp(pink, smooth(0.1, 0.9, band)).lerp(grey, smooth(0.2, 1, -band) * 0.8).lerp(dark, smooth(0.75, 1, b2) * 0.4);
    c.lerp(r, solid); c.lerp(red, inSoil * 0.8); c.lerp(top, smooth(-0.2, -0.02, y) * 0.9);
    c.lerp(wet, solid * smooth(2.1, 0.8, e) * 0.85);
    c.multiplyScalar((0.82 + n2 * 0.3) * lerp(1, 0.74, smooth(-3, -24, y)));
    let z = (n - 0.5) * 0.5 * lerp(0.6, 1, solid) + (n2 - 0.5) * 0.06 + band * 0.02 * solid - (1 - solid) * (1 - inSoil) * 0.05;
    z -= 0.55 * smooth(1.35, 0.35, e) * solid + 0.12 * smooth(1.35, 0.35, e) * (1 - solid);
    z -= 0.55 * smooth(BORE.r + 0.14, BORE.r + 0.02, Math.abs(x - BORE.x)) * (y > BORE.bottom ? 1 : 0);
    pos.set([x, y, z], k * 3); uv.set([x * 0.5, y * 0.5], k * 2); cc.set([c.r, c.g, c.b], k * 3);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, d = a + nx + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cc, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new Mesh(g, std('#ffffff', 0.9, 0, { vertexColors: true, map: canvasNoise(256, 170, 265, 7, 11) }));
}

// Water lying in a crack: a flat ribbon with moving light.
function ribbon(curve, w, mat, seg = 90) {
  const pts = curve.getPoints(seg), pos = [], uv = [], idx = []; let len = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(seg, i + 1)], t = b.clone().sub(a).normalize(), k = w * (0.55 + 0.7 * noise2(p.x * 2, p.y * 2)); if (i) len += p.distanceTo(pts[i - 1]);
    pos.push(p.x - t.y * k, p.y + t.x * k, -0.24, p.x + t.y * k, p.y - t.x * k, -0.24); uv.push(0, len, 1, len);
    if (i < seg) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
  return new Mesh(g, mat);
}

function groundView(M, el) {
  const g = new Group(), R = rng(9), out = document.getElementById('depth-out');
  g.add(rockFace());

  // the land on top
  const lawn = new PlaneGeometry(24, 14, 90, 50); lawn.rotateX(-Math.PI / 2); const lp = lawn.attributes.position, lc = new Float32Array(lp.count * 3), ca = new Color();
  const tankAt = (x, z) => Math.hypot((x + 4.6) / 3.4, (z + 4.2) / 2.6);
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = lp.getZ(i) - 7.0, q = tankAt(x, z), n = fbm(x * 1.2, z * 1.2);
    lp.setZ(i, z); lp.setY(i, (z > -0.06 ? 0 : (n - 0.4) * 0.16) - 0.5 * smooth(1.05, 0.7, q) + 0.32 * Math.exp(-Math.pow((q - 1.22) / 0.14, 2)));
    ca.set('#7da04a').lerp(col('#a65a36'), smooth(0.5, 0.72, n) * 0.8 + 0.5 * Math.exp(-Math.pow((q - 1.2) / 0.16, 2))); lc.set([ca.r, ca.g, ca.b], i * 3);
  }
  lawn.setAttribute('color', new BufferAttribute(lc, 3)); lawn.computeVertexNormals(); g.add(new Mesh(lawn, M.rock));
  const pond = new Mesh(new CircleGeometry(1, 48), std('#3f8f86', 0.08, 0, { normalMap: M.wave, normalScale: new Vector2(0.2, 0.2) })); pond.rotation.x = -Math.PI / 2; pond.scale.set(3.4, 2.6, 1); pond.position.set(-4.6, -0.1, -4.2); g.add(pond);
  const stones = []; for (let i = 0; i < 60; i++) { const x = -9 + R() * 18, z = -0.6 - R() * 11, s = 0.08 + Math.pow(R(), 3) * 0.75; if (tankAt(x, z) < 1.25 || Math.hypot(x - 3.2, z + 1) < 1.9) continue; stones.push({ p: [x, s * 0.3, z], s: [s * 1.2, s * 0.8, s], r: [0, R() * 6, 0], c: tint('#bfa9a2', 0.1, R) }); }
  g.add(inst(blobGeo(3, 0.32, 5, 0.5, 0.4), M.rock, stones));
  const cr = [], tr = []; [[-0.6, -2.6, 1.0], [0.9, -5.2, 1.2], [6.6, -3.4, 1.1], [-8.4, -1.8, 1.0], [5.2, -7, 1.2]].forEach(([x, z, s]) => { tr.push({ p: [x, 0.45 * s, z], s: [s, s, s] }); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = i ? 0.55 * s : 0; cr.push({ p: [x + Math.cos(a) * d, 1.25 * s + R() * 0.2 + (i ? 0 : 0.2), z + Math.sin(a) * d], s: [0.5 * s, 0.4 * s, 0.5 * s], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f7a3c' : '#2f6636', 0.08, R) }); } });
  g.add(inst(blobGeo(3, 0.42, 4), M.leaves, cr), inst(new CylinderGeometry(0.07, 0.1, 1, 8), M.bark, tr));
  const gr = []; for (let i = 0; i < 260; i++) { const x = -9.5 + R() * 19; if (Math.abs(x - BORE.x) < 0.45) continue; gr.push({ p: [x, 0.05, -0.03 - R() * 0.5], s: [0.022, 0.12 + R() * 0.16, 0.022], r: [(R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5], c: tint('#86ab4c', 0.16, R) }); }
  g.add(inst(new ConeGeometry(1, 1, 4), std('#ffffff', 0.85), gr, false));
  // pump room and the raised tank
  const ph = new Group(); ph.add(box(1.5, 1.0, 1.1, std('#e9e4e2', 0.9), 0, 0.5, 0), box(1.75, 0.08, 1.35, M.concrete, 0, 1.03, 0), box(0.34, 0.66, 0.03, std('#2f7f78', 0.6), -0.36, 0.34, 0.56), box(0.36, 0.26, 0.03, M.dark, 0.34, 0.58, 0.56));
  [-0.55, 0.55].forEach((x) => [-0.4, 0.4].forEach((z) => ph.add(cyl(0.035, 0.035, 0.5, M.steelDk, x * 0.6, 1.3, z * 0.7, 8))));
  ph.add(cyl(0.46, 0.46, 0.75, std('#2b2a33', 0.6), 0, 1.93, 0, 32), cyl(0.2, 0.46, 0.14, std('#2b2a33', 0.6), 0, 2.37, 0, 32)); ph.position.set(4.0, 0, -1.5); g.add(ph);
  // the bore: casing in the loose ground, a rising pipe and the pump
  const half = (r, h, m, y, z = 0) => { const o = new Mesh(new CylinderGeometry(r, r, h, 28, 1, true, Math.PI / 2, Math.PI), m); o.position.set(BORE.x, y, z); return o; };
  g.add(half(BORE.r, 3.6, std('#a9b1b5', 0.35, 0.7, { side: DoubleSide }), -1.6, -0.12), half(BORE.r - 0.01, 20.4, std('#57505a', 0.9, 0, { side: DoubleSide }), -13.4, -0.14));
  const bw = std('#5fd0c0', 0.1, 0, { transparent: true, opacity: 0.45 }); const bh = BORE.level - BORE.bottom; g.add(cyl(BORE.r * 0.9, BORE.r * 0.9, bh, bw, BORE.x, BORE.bottom + bh / 2, -0.16));
  const pipe = std('#3f7fb8', 0.35, 0, { transparent: true, opacity: 0.55 });
  g.add(cyl(0.062, 0.062, 21.9, pipe, BORE.x, -10.4, -0.06, 16));
  g.add(cyl(0.1, 0.1, 1.3, M.steel, BORE.x, -21.9, -0.06), cyl(0.085, 0.085, 0.35, M.steelDk, BORE.x, -21.1, -0.06), cyl(0.02, 0.1, 0.12, M.steelDk, BORE.x, -22.6, -0.06));
  g.add(cyl(0.2, 0.2, 0.1, M.steelDk, BORE.x, 0.05, -0.05), beam(V(BORE.x, 0.5, -0.05), V(3.1, 0.5, -0.05), 0.062, pipe), ball(0.075, M.steelDk, BORE.x, 0.5, -0.05), beam(V(3.1, 0.5, -0.05), V(3.1, 0.5, -1.0), 0.062, pipe), ball(0.075, M.steelDk, 3.1, 0.5, -0.05));

  // water in the cracks
  const ft = tex(64, 256, (c, w, h) => { const q = rng(4); c.fillStyle = '#2f9f92'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(190,255,240,${0.08 + q() * 0.3})`; const y = q() * h, l = 20 + q() * 60, x = q() * w; [0, h, -h].forEach((o) => c.fillRect(x, y + o, 1 + q() * 3, l)); } });
  ft.wrapS = ft.wrapT = RepeatWrapping; ft.repeat.set(1, 0.35);
  const wm = new MeshStandardMaterial({ color: '#ffffff', map: ft, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.5, roughness: 0.15, side: DoubleSide });
  [MAIN.slice(3), ...CRACKS].forEach((l, i) => g.add(ribbon(crackCurve(l), i ? 0.055 : 0.1, wm)));

  // the drop we follow, and the ones behind it
  const down = new CatmullRomCurve3([V(-2.5, 3.0, 0.2), ...MAIN.map(([x, y], i) => V(x, y, i < 4 ? 0.16 : 0.02))], false, 'centripetal');
  const up = new CatmullRomCurve3([V(2.2, -17.8, 0.05), V(2.2, -19, 0.08), V(2.2, -21, 0.1), V(2.2, -12, 0.1), V(2.2, 0.5, 0.1), V(3.1, 0.5, 0.1)], false, 'catmullrom', 0.1);
  const at = (p, o) => (p < 0.76 ? down.getPointAt(clamp(p / 0.76, 0, 1), o) : up.getPointAt(clamp((p - 0.76) / 0.24, 0, 1), o));
  const dm = std('#8fdccf', 0.05, 0.1, { emissive: '#3fae9c', emissiveIntensity: 0.4 });
  const drop = new Mesh(lathe([[0, -0.15], [0.07, -0.135], [0.125, -0.085], [0.145, -0.015], [0.125, 0.06], [0.08, 0.13], [0.035, 0.2], [0, 0.27]], 28), dm); g.add(drop);
  const halo = new Sprite(new SpriteMaterial({ map: tex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(150,255,232,.42)'); q.addColorStop(1, 'rgba(110,235,210,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })); halo.scale.setScalar(1.15); g.add(halo);
  const NB = 70, beads = new InstancedMesh(new SphereGeometry(0.045, 10, 8), dm, NB); beads.frustumCulled = false; g.add(beads);
  const lamp = new Mesh(); const P = new Vector3(), Q = new Vector3(), look = new Vector3(), T = new Vector3();
  let pp = -1, last = '';
  const camTo = (p, v) => {
    const wide = smooth(0.7, 1.4, v.aspect || 1.6), dist = lerp(8.4, 6.6, wide), air = smooth(-1.2, 1.2, P.y);
    T.set(P.x * 0.65 - lerp(0.0, 1.5, wide), P.y + lerp(-1.35, 0.1, wide) + air * 0.35, 0);
    look.copy(T); v.camera.position.set(T.x + 0.35, T.y + 0.5 + air * 0.7, dist); v.camera.lookAt(look);
  };
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.08, rot: 0, sun: [-3, 5, 7], envI: 0.55, fov: 42,
    fit(camera) { camera.fov = 42; },
    update(t, dt, v, reduce) {
      const want = clamp(parseFloat(el.dataset.p || '0'), 0, 1);
      if (pp < 0 || reduce) pp = want; else pp = ease(pp, want, dt, 7);
      at(pp, P); drop.position.copy(P); halo.position.copy(P).setZ(P.z + 0.1);
      const falling = smooth(0.2, 0.9, P.y); drop.scale.set(1, lerp(0.86, 1.1, falling), 1); drop.visible = halo.visible = pp < 0.995;
      const tt = reduce ? 0 : t * 0.016;
      for (let i = 0; i < NB; i++) { at((i / NB + tt) % 1, Q); tmp.position.copy(Q); tmp.scale.setScalar(Q.y > 0.6 && Q.x < 0 ? 0.6 : 0.8 + 0.4 * hash2(i, 2)); tmp.updateMatrix(); beads.setMatrixAt(i, tmp.matrix); }
      beads.instanceMatrix.needsUpdate = true; tmp.scale.setScalar(1);
      if (!reduce) ft.offset.y = t * 0.12;
      camTo(pp, v);
      const deep = smooth(0.5, -6, P.y); v.key.intensity = lerp(2.8, 1.7, deep); v.hemi.intensity = lerp(1.0, 0.7, deep);
      const m = P.y > 0.02 ? 0 : Math.round(-P.y * 5), s = m ? `${m} m` : 'Ground level';
      if (out && s !== last) { out.textContent = last = s; document.documentElement.style.setProperty('--depth', clamp(m / 105, 0, 1).toFixed(3)); }
      return Math.abs(pp - want) > 0.0005;
    },
  };
}

/* ---------- the cleaning column: five steps, one glass ---------- */

const ROW = 1.7, chY = (i) => ROW * (2.5 - i);   // six rows, the glass is row 5
function cleanView(M, el) {
  const g = new Group(), R = rng(23), CR = 0.62, CH = 1.24;
  const glass = std('#dff1f1', 0.06, 0, { transparent: true, opacity: 0.16, envMapIntensity: 0.5, depthWrite: false, side: DoubleSide });
  const water = std('#8edccd', 0.1, 0, { transparent: true, opacity: 0.2, depthWrite: false });
  const beds = [];
  for (let i = 0; i < 5; i++) {
    const y = chY(i), c = new Group(); c.position.y = y; g.add(c);
    const tube = cyl(CR, CR, CH, glass, 0, 0, 0, 48); tube.renderOrder = 5; c.add(tube);
    const w = cyl(CR * 0.95, CR * 0.95, CH - 0.06, water.clone(), 0, 0, 0, 40); w.renderOrder = 3; c.add(w);
    [CH / 2, -CH / 2].forEach((q) => { c.add(cyl(CR + 0.05, CR + 0.05, 0.075, M.steel, 0, q, 0, 48)); });
    [0.5, 2.6, 4.7].forEach((a) => c.add(cyl(0.018, 0.018, CH, M.steelDk, Math.cos(a) * (CR + 0.035), 0, Math.sin(a) * (CR + 0.035), 8)));
    c.add(cyl(0.15, 0.15, ROW - CH + 0.02, M.steelDk, 0, -ROW / 2, 0, 20));
    const bed = new Group(); c.add(bed); beds.push(bed);
  }
  g.add(cyl(0.15, 0.15, 0.9, M.steelDk, 0, chY(0) + CH / 2 + 0.45, 0, 20));
  const mats = [];
  // 1 sand
  { const l = []; for (let i = 0; i < 900; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * CR * 0.9, y = -0.58 + R() * 0.72, big = y < -0.36; l.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], s: big ? 0.055 + R() * 0.03 : 0.026 + R() * 0.018, c: tint(big ? '#a58f86' : '#d9b27a', 0.2, R) }); }
    const m = std('#ffffff', 0.9, 0, { transparent: true }); mats[0] = [m]; beds[0].add(inst(new IcosahedronGeometry(1, 1), m, l)); }
  // 2 carbon
  { const l = []; for (let i = 0; i < 420; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * CR * 0.88, y = -0.56 + R() * 0.72; l.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [0.05 + R() * 0.03, 0.035 + R() * 0.03, 0.05 + R() * 0.03], r: [R() * 6, R() * 6, R() * 6], c: tint('#35303a', 0.14, R) }); }
    const m = std('#ffffff', 0.55, 0.1, { transparent: true }); mats[1] = [m]; beds[1].add(inst(new IcosahedronGeometry(1, 0), m, l)); }
  // 3 membrane: tight sheets, wound round and stacked
  { const mt = tex(256, 256, (c) => { c.fillStyle = '#f4f7f6'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(40,110,110,.6)'; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { c.beginPath(); c.arc(x * 8 + (y % 2) * 4, y * 8 + 4, 1.5, 0, 7); c.fill(); } });
    const m = std('#ffffff', 0.5, 0, { map: mt, transparent: true, side: DoubleSide }); mats[2] = [m];
    [-0.42, -0.24, -0.06, 0.12].forEach((y) => { const d = cyl(CR * 0.92, CR * 0.92, 0.035, m, 0, y, 0, 48); beds[2].add(d); }); const e = std('#2f8f88', 0.5, 0, { transparent: true }); mats[2].push(e); [-0.42, -0.24, -0.06, 0.12].forEach((y) => { const o = new Mesh(new TorusGeometry(CR * 0.92, 0.024, 8, 48), e); o.rotation.x = Math.PI / 2; o.position.y = y; beds[2].add(o); }); }
  // 4 UV lamp
  const uv = new MeshStandardMaterial({ color: '#e6d9ff', emissive: '#8a5cff', emissiveIntensity: 2.2, transparent: true }); mats[3] = [uv];
  { beds[3].add(cyl(0.085, 0.085, 0.95, uv, 0, 0, 0, 20)); const cap = M.steel; [0.5, -0.5].forEach((y) => beds[3].add(cyl(0.11, 0.11, 0.08, cap, 0, y, 0))); }
  const glow = new Sprite(new SpriteMaterial({ map: tex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(150,110,255,.85)'); q.addColorStop(0.5, 'rgba(130,90,255,.32)'); q.addColorStop(1, 'rgba(120,80,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false })); glow.scale.set(1.5, 1.7, 1); glow.position.set(0, chY(3), 0); glow.renderOrder = 4; g.add(glow);
  // 5 ozone: fine bubbles from a small stone
  const bub = new InstancedMesh(new SphereGeometry(1, 10, 8), std('#ffffff', 0.1, 0, { transparent: true, opacity: 0.85, emissive: '#9fdcff', emissiveIntensity: 0.35 }), 90); bub.frustumCulled = false; g.add(bub); beds[4].add(cyl(0.2, 0.24, 0.09, M.steelDk, 0, -0.53, 0));

  // the glass at the end
  const gy = chY(5) - 0.02, gl = new Group(); gl.position.y = gy; g.add(gl);
  const tumbler = new Mesh(lathe([[0, -0.66], [0.4, -0.66], [0.43, -0.63], [0.53, 0.5], [0.5, 0.5], [0.405, -0.58], [0, -0.58]], 48), std('#e6f4f4', 0.05, 0, { transparent: true, opacity: 0.17, envMapIntensity: 0.45, depthWrite: false, side: DoubleSide })); tumbler.renderOrder = 6; gl.add(tumbler);
  const gw = std('#8fe0d2', 0.3, 0, { transparent: true, opacity: 0.42, envMapIntensity: 0.25, depthWrite: false }), gwm = new Mesh(lathe([[0, -0.57], [0.402, -0.57], [0.482, 0.28], [0, 0.28]], 40), gw); gwm.renderOrder = 3; gl.add(gwm);
  const stream = cyl(0.045, 0.035, 0.62, std('#a9e8dc', 0.05, 0, { transparent: true, opacity: 0.65 }), 0, 0.55, 0, 14); gl.add(stream);

  // what travels with the water: mud, smell, salt, germs, and germs that arrive at the end
  const T = [
    { geo: blobGeo(1, 0.5, 3, 0.7), mat: std('#8a5230', 0.95), n: 34, s: 0.052 },
    { geo: new SphereGeometry(1, 10, 8), mat: std('#c7c23a', 0.5, 0, { transparent: true, opacity: 0.75 }), n: 30, s: 0.048 },
    { geo: new BoxGeometry(1.5, 1.5, 1.5), mat: std('#ffffff', 0.35), n: 40, s: 0.03 },
    { geo: new CapsuleGeometry(0.55, 1.5, 4, 10), mat: std('#e0357f', 0.45), n: 24, s: 0.042 },
    { geo: new CapsuleGeometry(0.55, 1.1, 4, 10), mat: std('#6c9a1f', 0.5), n: 12, s: 0.04 },
  ];
  const top = chY(0) + 0.9, stopY = (k) => chY(k) + 0.12, bottom = gy - 0.4;
  T.forEach((k, i) => {
    k.mesh = new InstancedMesh(k.geo, k.mat, k.n + 16); k.mesh.frustumCulled = false; g.add(k.mesh); k.on = 0; k.am = 0;
    k.p = Array.from({ length: k.n }, () => ({ y: lerp(bottom, top, R()), a: R() * 6.28, q: Math.sqrt(R()), v: 0.55 + R() * 0.3, o: R() * 6 }));
    k.g = Array.from({ length: 16 }, () => ({ a: R() * 6.28, q: Math.sqrt(R()) * 0.36, y: -0.48 + R() * 0.7, o: R() * 6 }));
    k.pass = false;
  });
  const open = [1, 1, 1, 1, 1], clear = col('#5fcbb8'), c2 = new Color();
  const radius = (y) => { const f = (chY(0) + ROW / 2 - y) / ROW, k = Math.abs((f - Math.floor(f)) - 0.5); return y > chY(0) + ROW / 2 || k > 0.36 ? 0.09 : lerp(0.52, 0.09, smooth(0.27, 0.37, k)); };
  let started = false;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.6, sway: 0.12, rot: 0.2, sun: [3, 5, 6], envI: 0.95, fov: 11,
    fit(camera, aspect) {
      camera.fov = 11; const h = ROW * 6, d = (h / 2) / Math.tan(MathUtils.degToRad(5.5)); camera.far = 90;
      camera.position.set(0, 1.2, d); camera.lookAt(0, 0, 0);
      const k = Math.min(1, h * aspect / 1.52); g.scale.set(k, 1, k);   // a narrow slot gets a slimmer column
    },
    update(t, dt, v, reduce) {
      const off = (el.dataset.off || '').split(',').filter(Boolean).map(Number);
      for (let i = 0; i < 5; i++) { const w = off.includes(i) ? 0 : 1; open[i] = reduce || !started ? w : ease(open[i], w, dt, 4); }
      [0, 1, 2].forEach((i) => mats[i].forEach((m) => { m.opacity = lerp(0.07, 1, open[i]); m.depthWrite = open[i] > 0.9; }));
      uv.emissiveIntensity = lerp(0.0, 2.2, open[3]) * (reduce ? 1 : 0.94 + 0.06 * Math.sin(t * 9)); glow.material.opacity = open[3];
      for (let i = 0; i < 90; i++) { const k = (hash2(i, 1) + t * (0.35 + hash2(i, 2) * 0.3)) % 1, a = hash2(i, 3) * 6.28 + t * 0.4, r = (0.12 + hash2(i, 4) * 0.36 * k ** 0.5); tmp.position.set(Math.cos(a) * r, chY(4) - 0.46 + k * 1.0, Math.sin(a) * r); tmp.scale.setScalar(tiny((0.014 + hash2(i, 5) * 0.016) * open[4])); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); }
      bub.instanceMatrix.needsUpdate = true;
      const D = reduce ? 0 : dt;
      T.forEach((k, i) => {
        const passes = i === 4 ? off.includes(4) : off.includes(i), end = passes ? bottom : stopY(i);
        k.am = reduce || !started ? (passes ? 1 : 0) : ease(k.am, passes ? 1 : 0, dt, passes ? 0.55 : 1.6);
        k.p.forEach((p, n) => {
          p.y -= p.v * D * (radius(p.y) < 0.2 ? 1.8 : 1);
          if (p.y < end || (!started && p.y < end)) { if (!passes && p.y < end - 0.5 && started) p.y -= 0; else p.y = started ? top + R() * 0.8 : lerp(end, top, R()); }
          if (!passes && p.y < end - 0.5) p.y = top + R() * 2;
          const r = radius(p.y) * p.q, a = p.a + Math.sin(t * 0.6 + p.o) * 0.25, fade = passes ? 1 : smooth(end - 0.02, end + 0.3, p.y);
          tmp.position.set(Math.cos(a) * r, p.y, Math.sin(a) * r); tmp.rotation.set(t * 0.5 + p.o, p.o, t * 0.3 + p.o);
          tmp.scale.setScalar(tiny(k.s * fade * (i === 4 ? 0 : 1) * (p.y > top ? 0 : 1))); tmp.updateMatrix(); k.mesh.setMatrixAt(n, tmp.matrix);
        });
        k.g.forEach((p, n) => { const a = p.a + t * 0.12; tmp.position.set(Math.cos(a) * p.q, gy + p.y + Math.sin(t * 0.7 + p.o) * 0.04, Math.sin(a) * p.q); tmp.rotation.set(p.o + t * 0.2, p.o, 0); tmp.scale.setScalar(tiny(k.s * 1.15 * smooth(n / 16 * 0.8, n / 16 * 0.8 + 0.2, k.am))); tmp.updateMatrix(); k.mesh.setMatrixAt(k.n + n, tmp.matrix); });
        k.mesh.instanceMatrix.needsUpdate = true;
      });
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); started = true;
      c2.copy(clear).lerp(col('#7a4d2c'), T[0].am * 0.85).lerp(col('#b9a92e'), T[1].am * 0.4); gw.color.copy(c2); gw.opacity = 0.42 + T[0].am * 0.32 + T[1].am * 0.14;
      return open.some((o, i) => Math.abs(o - (off.includes(i) ? 0 : 1)) > 0.01);
    },
  };
}

/* ---------- a turntable with four corners: home, office, tiffin centre, function ---------- */

const jarLathe = (segs) => lathe(JAR, segs);
function labelTex(big) {
  const w = big ? 1024 : 256, h = big ? 700 : 160, k = w / 1024;
  return tex(w, h, (g) => {
    g.fillStyle = '#fbfaf8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb51f'; g.fillRect(0, 0, w, h * (big ? 0.09 : 0.16)); g.fillStyle = '#2d3148'; g.fillRect(0, h * (big ? 0.88 : 0.8), w, h);
    g.fillStyle = '#2d3148'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (!big) { g.font = `800 62px ${FACE}`; g.fillText('Chelama', w / 2, h * 0.63); return; }
    // the mark: a hollow with water in it
    g.fillStyle = '#c9ae8c'; g.beginPath(); g.ellipse(w / 2, 150, 92, 34, 0, 0, 7); g.fill(); g.fillStyle = WATER; g.beginPath(); g.ellipse(w / 2, 156, 66, 21, 0, 0, 7); g.fill();
    g.fillStyle = '#2d3148'; g.font = `800 150px ${FACE}`; g.fillText('Chelama', w / 2, 330); g.font = `800 62px ${FACE}`; g.fillText('చెలమ', w / 2, 416);
    g.font = `600 40px ${BODY}`; g.fillText('Packaged drinking water', w / 2, 486); g.fillText('20 litres', w / 2, 534);
    g.strokeStyle = '#b9434a'; g.lineWidth = 3; g.setLineDash([12, 9]); g.strokeRect(w / 2 - 330, 552, 660, 54); g.setLineDash([]); g.fillStyle = '#b9434a'; g.font = `600 32px ${BODY}`; g.fillText('FSSAI licence number: yours goes here', w / 2, 590);
    g.fillStyle = '#fff'; g.font = `500 32px ${BODY}`; g.fillText('Bottled in Chittoor, Andhra Pradesh', w / 2, 668 * k);
  });
}

function smallJar(M, lab) {
  const g = new Group();
  g.add(new Mesh(jarLathe(28), M.jar), cyl(0.2, 0.2, 0.16, M.cap, 0, 1.78, 0, 20));
  const l = new Mesh(new CylinderGeometry(0.556, 0.556, 0.44, 28, 1, true), M.jlabel); l.position.y = 0.72; g.add(l);
  return g;
}

const FR = 4.25;
function room(floor, wallA, wallB, extra = {}) {
  const g = new Group(), S = 3.55, H = extra.h || 2.35;
  const q = new Shape(); q.moveTo(0, 0); q.lineTo(FR, 0); q.absarc(0, 0, FR, 0, Math.PI / 2); q.closePath();
  const fg = new ExtrudeGeometry(q, { depth: 0.08, bevelEnabled: false, curveSegments: 40 }), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / S, uv.getY(i) / S);
  if (floor.map) floor.map.wrapS = floor.map.wrapT = RepeatWrapping;
  const f = new Mesh(fg, floor); f.rotation.x = Math.PI / 2; f.position.y = 0.08; g.add(f);
  if (wallA) g.add(box(0.05, H, S, wallA, 0.045, H / 2, S / 2));
  if (wallB) g.add(box(S, H, 0.05, wallB, S / 2, H / 2, 0.045));
  return g;
}
const plank = (g, w, h, d, m, x, y, z, ry = 0) => { const b = box(w, h, d, m, x, y, z); b.rotation.y = ry; g.add(b); return b; };

function homeCorner(M) {
  const muggu = tex(512, 512, (g) => {
    g.fillStyle = '#9c3d2c'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(60,18,12,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(-1, i * 128, 514, 0.1); g.strokeRect(i * 128, -1, 0.1, 514); }
    g.translate(140, 372); g.strokeStyle = g.fillStyle = '#fbf6ee'; g.lineWidth = 4;
    for (let k = 0; k < 8; k++) { g.save(); g.rotate(k * Math.PI / 4); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, -44, 0, -84); g.quadraticCurveTo(-26, -44, 0, 0); g.stroke(); g.beginPath(); g.arc(0, -98, 5, 0, 7); g.fill(); g.rotate(Math.PI / 8); g.beginPath(); g.arc(0, -56, 4, 0, 7); g.fill(); g.restore(); }
  });
  const wall = std('#a9cbb4', 0.95), g = room(std('#ffffff', 0.55, 0, { map: muggu }), wall, wall);
  const band = std('#f4f1ea', 0.9); g.add(box(0.03, 0.34, 3.5, std('#8f3a2a', 0.9), 0.085, 0.25, 1.78), box(3.5, 0.34, 0.03, std('#8f3a2a', 0.9), 1.78, 0.25, 0.085), box(0.032, 0.03, 3.5, band, 0.086, 0.43, 1.78), box(3.5, 0.03, 0.032, band, 1.78, 0.43, 0.086));
  // the front door with a string of mango leaves over it
  g.add(box(0.08, 1.86, 1.02, M.woodDk, 0.09, 1.0, 2.25), box(0.05, 1.72, 0.42, M.wood, 0.125, 0.95, 2.02), box(0.05, 1.72, 0.42, M.wood, 0.125, 0.95, 2.48)); for (const z of [2.02, 2.48]) for (const y of [0.5, 0.95, 1.4]) g.add(box(0.02, 0.3, 0.28, M.woodDk, 0.155, y, z)); g.add(ball(0.03, M.brass, 0.17, 0.95, 2.27));
  const leaf = []; for (let i = 0; i < 17; i++) { const z = 1.72 + i * 0.066; leaf.push({ p: [0.19, 1.8 - Math.sin(i / 16 * Math.PI) * 0.07, z], s: [0.03, 0.11, 0.012], c: i % 2 ? '#3f8a3c' : '#5a9e3f' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.7), leaf));
  g.add(box(0.5, 0.09, 1.2, M.concrete, 0.33, 0.12, 2.25));
  // steel vessels on a wall shelf
  g.add(box(1.7, 0.05, 0.34, M.wood, 2.2, 1.45, 0.24)); [[1.55, 0.16], [1.95, 0.13], [2.3, 0.15], [2.62, 0.11], [2.9, 0.09]].forEach(([x, r]) => { g.add(cyl(r, r * 0.9, r * 1.7, M.steel, x, 1.48 + r * 0.85, 0.26, 28), cyl(r * 1.08, r * 1.08, 0.02, M.steel, x, 1.48 + r * 1.72, 0.26, 28), ball(r * 0.14, M.steel, x, 1.5 + r * 1.8, 0.26, 8)); });
  // clay pot on a ring stand, and a stool
  const pot = new Mesh(lathe([[0, 0], [0.16, 0.02], [0.3, 0.16], [0.34, 0.32], [0.28, 0.48], [0.15, 0.57], [0.14, 0.62], [0.2, 0.67], [0.18, 0.68], [0.12, 0.62]], 36), std('#a5502f', 0.85)); pot.position.set(0.62, 0.36, 0.95); g.add(pot); [0, 2.1, 4.2].forEach((a) => g.add(beam(V(0.62 + Math.cos(a) * 0.2, 0.38, 0.95 + Math.sin(a) * 0.2), V(0.62 + Math.cos(a) * 0.28, 0.08, 0.95 + Math.sin(a) * 0.28), 0.018, M.dark))); g.add(cyl(0.075, 0.06, 0.13, M.brass, 0.62, 1.1, 0.95, 20));
  return g;
}
function officeCorner(M) {
  const tile = tex(256, 256, (g) => { g.fillStyle = '#d8d7de'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b9b8c4'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); } });
  const g = room(std('#ffffff', 0.35, 0, { map: tile }), std('#f1f0f4', 0.95), std('#5a6288', 0.95));
  g.add(box(0.05, 0.95, 1.5, std('#bfe3ea', 0.15, 0, { emissive: '#bfe3ea', emissiveIntensity: 0.35 }), 0.08, 1.45, 1.9)); for (let i = 0; i < 9; i++) g.add(box(0.05, 0.03, 1.56, M.white, 0.12, 1.92 - i * 0.075, 1.9)); [[0.94, 1.6], [1.96, 1.6]].forEach(([y]) => g.add(box(0.07, 0.05, 1.62, M.white, 0.1, y, 1.9)));
  // desk, screen, chair
  g.add(box(0.8, 0.05, 1.5, M.wood, 0.6, 0.78, 1.9)); [[0.26, 1.2], [0.94, 1.2], [0.26, 2.6], [0.94, 2.6]].forEach(([x, z]) => g.add(box(0.05, 0.7, 0.05, M.dark, x, 0.43, z)));
  g.add(box(0.03, 0.42, 0.7, M.dark, 0.36, 1.1, 1.9), box(0.01, 0.37, 0.65, std('#7fd3c4', 0.4, 0, { emissive: '#3aa794', emissiveIntensity: 0.5 }), 0.378, 1.1, 1.9), box(0.05, 0.12, 0.08, M.dark, 0.36, 0.85, 1.9), box(0.2, 0.015, 0.5, M.white, 0.72, 0.815, 1.9), cyl(0.04, 0.032, 0.11, M.steel, 0.75, 0.86, 1.4));
  const ch = new Group(); ch.add(box(0.46, 0.07, 0.46, std('#d8443c', 0.8), 0, 0.5, 0), box(0.06, 0.5, 0.42, std('#d8443c', 0.8), 0.22, 0.82, 0), cyl(0.03, 0.03, 0.35, M.steelDk, 0, 0.3, 0)); for (let i = 0; i < 5; i++) { const a = i * 1.257; ch.add(beam(V(0, 0.14, 0), V(Math.cos(a) * 0.26, 0.1, Math.sin(a) * 0.26), 0.02, M.dark)); } ch.position.set(1.42, 0.02, 2.25); ch.rotation.y = -0.4; g.add(ch);
  // dispenser with a jar on top
  g.add(box(0.42, 0.95, 0.42, M.white, 0.5, 0.56, 0.5), box(0.3, 0.3, 0.03, M.dark, 0.5, 0.76, 0.715), cyl(0.02, 0.02, 0.08, std('#2d7fc4', 0.4), 0.43, 0.86, 0.75), cyl(0.02, 0.02, 0.08, std('#d8443c', 0.4), 0.57, 0.86, 0.75)); const j = smallJar(M); j.scale.setScalar(0.36); j.rotation.x = Math.PI; j.position.set(0.5, 1.68, 0.5); g.add(j);
  // clock and a plant
  const clk = cyl(0.2, 0.2, 0.03, M.white, 2.2, 1.85, 0.09, 36); clk.rotation.x = Math.PI / 2; g.add(clk, box(0.014, 0.12, 0.01, M.dark, 2.2, 1.9, 0.112), box(0.09, 0.014, 0.01, M.dark, 2.24, 1.85, 0.112));
  g.add(cyl(0.16, 0.12, 0.28, M.white, 0.42, 0.22, 3.15)); const lv = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, e = 0.5 + (i % 3) * 0.3; lv.push({ p: [0.42 + Math.cos(a) * 0.13, 0.55 + e * 0.22, 3.15 + Math.sin(a) * 0.13], s: [0.045, 0.28, 0.014], r: [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5], c: i % 2 ? '#3d7f45' : '#5a9c4c' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.6), lv));
  return g;
}
function tiffinCorner(M) {
  const chk = tex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f6f1ea' : '#3a3346'; g.fillRect(x * 32, y * 32, 32, 32); } });
  const wt = tex(256, 256, (g) => { g.fillStyle = '#f7c344'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e0a51f'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); } });
  const w = std('#ffffff', 0.5, 0, { map: wt }), g = room(std('#ffffff', 0.45, 0, { map: chk }), w, w);
  const sign = tex(1024, 200, (c) => { c.fillStyle = '#c4312c'; c.fillRect(0, 0, 1024, 200); c.strokeStyle = '#ffe9b8'; c.lineWidth = 8; c.strokeRect(14, 14, 996, 172); c.fillStyle = '#fff6de'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 96px ${FACE}`; c.fillText('Tiffin Centre', 512, 108); });
  g.add(box(3.0, 0.58, 0.08, [M.dark, M.dark, M.dark, M.dark, new MeshStandardMaterial({ map: sign, roughness: 0.6 }), M.dark], 1.85, 1.92, 0.14));
  const menu = tex(256, 340, (c) => { c.fillStyle = '#26322e'; c.fillRect(0, 0, 256, 340); c.fillStyle = '#fdf6e4'; c.textAlign = 'center'; c.font = `800 36px ${FACE}`; c.fillText('Today', 128, 52); c.font = `500 30px ${BODY}`; ['Idli', 'Dosa', 'Pesarattu', 'Vada', 'Pongal'].forEach((s, i) => c.fillText(s, 128, 108 + i * 48)); });
  g.add(box(0.05, 1.0, 0.76, M.wood, 0.09, 1.55, 2.6)); const mb = new Mesh(new PlaneGeometry(0.68, 0.92), new MeshStandardMaterial({ map: menu, roughness: 0.8 })); mb.rotation.y = Math.PI / 2; mb.position.set(0.12, 1.55, 2.6); g.add(mb);
  // counter with a hot plate, a dosa and an idli steamer
  g.add(box(0.8, 0.85, 2.3, std('#8d2f2a', 0.7), 0.72, 0.5, 1.55), box(0.94, 0.06, 2.44, M.steel, 0.72, 0.95, 1.55));
  g.add(box(0.66, 0.05, 0.86, M.dark, 0.72, 1.0, 1.35)); const dosa = cyl(0.27, 0.27, 0.012, std('#d8953f', 0.8), 0.72, 1.035, 1.35, 40); g.add(dosa); const roll = cyl(0.06, 0.06, 0.46, std('#c9832f', 0.75), 0.72, 1.09, 1.35, 20); roll.rotation.z = 1.45; roll.rotation.y = 0.5; g.add(roll);
  g.add(cyl(0.2, 0.2, 0.36, M.steel, 0.72, 1.16, 2.3, 32), new Mesh(new SphereGeometry(0.2, 28, 10, 0, 6.3, 0, 1.57), M.steel)); g.children[g.children.length - 1].position.set(0.72, 1.34, 2.3); g.children[g.children.length - 1].scale.y = 0.45; g.add(ball(0.03, M.dark, 0.72, 1.45, 2.3, 8));
  for (let i = 0; i < 6; i++) g.add(cyl(0.055, 0.045, 0.1, M.steel, 0.92, 1.03 + (i % 3) * 0.055, 0.68 + (i / 3 | 0) * 0.16, 18));
  [[1.85, 2.5], [2.5, 2.9]].forEach(([x, z]) => { g.add(cyl(0.2, 0.2, 0.05, std('#2f7f78', 0.6), x, 0.6, z, 28)); [0.4, 2.0, 3.5, 5.1].forEach((a) => g.add(beam(V(x + Math.cos(a) * 0.13, 0.58, z + Math.sin(a) * 0.13), V(x + Math.cos(a) * 0.2, 0.08, z + Math.sin(a) * 0.2), 0.014, M.steelDk))); });
  return g;
}
function functionCorner(M) {
  const g = room(std('#4d7a45', 0.95), null, null), S = 3.5;
  // cloth walls in deep folds
  const cloth = (rot) => {
    const p = new PlaneGeometry(S, 2.5, 140, 8), a = p.attributes.position, c = new Float32Array(a.count * 3), A = col('#d02a6b'), B = col('#ffb51f'), W = col('#fff2df'), q = new Color();
    for (let i = 0; i < a.count; i++) { const x = a.getX(i) + S / 2, f = Math.sin(x * 21) * 0.05; a.setZ(i, f); a.setX(i, x); a.setY(i, a.getY(i) + 1.3); const n = Math.floor(x / 0.584) % 3; q.copy([A, W, B][n]).multiplyScalar(0.8 + f * 4); c.set([q.r, q.g, q.b], i * 3); }
    p.setAttribute('color', new BufferAttribute(c, 3)); p.computeVertexNormals(); const m = new Mesh(p, std('#ffffff', 0.85, 0, { vertexColors: true, side: DoubleSide })); if (rot) { m.rotation.y = -Math.PI / 2; m.position.x = 0.12; } else m.position.z = 0.12; return m;
  };
  g.add(cloth(false), cloth(true));
  [[0.12, 0.12], [3.42, 0.12], [0.12, 3.42]].forEach(([x, z]) => g.add(cyl(0.04, 0.04, 2.6, M.brass, x, 1.35, z)));
  const mar = []; const swag = (f, n) => { for (let k = 0; k < n; k++) for (let i = 0; i < 26; i++) { const u = (k + i / 26) / n; const d = Math.sin(i / 26 * Math.PI); mar.push({ p: f(u, 2.45 - d * 0.32), s: 0.05, c: (i >> 2) % 2 ? '#ff9a1f' : '#ffd23c' }); } }; swag((u, y) => [0.15 + u * 3.25, y, 0.24], 4); swag((u, y) => [0.24, y, 0.15 + u * 3.25], 4);
  for (let k = 0; k <= 4; k++) for (let i = 0; i < 9; i++) { mar.push({ p: [0.15 + k * 0.81, 2.4 - i * 0.085, 0.25], s: 0.045, c: i > 6 ? '#d8443c' : '#ff9a1f' }, { p: [0.25, 2.4 - i * 0.085, 0.15 + k * 0.81], s: 0.045, c: i > 6 ? '#d8443c' : '#ff9a1f' }); }
  g.add(inst(new IcosahedronGeometry(1, 1), std('#ffffff', 0.8), mar));
  // a table laid with steel tumblers, and chairs in covers
  const tx = 1.05, tz = 2.35; g.add(new Mesh(lathe([[0.72, 0.1], [0.66, 0.5], [0.64, 0.78], [0.62, 0.8], [0, 0.8]], 48), std('#fffaf2', 0.9))); g.children[g.children.length - 1].position.set(tx, 0, tz);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; g.add(cyl(0.05, 0.04, 0.13, M.steel, tx + Math.cos(a) * 0.44, 0.87, tz + Math.sin(a) * 0.44, 16)); } g.add(new Mesh(new SphereGeometry(0.13, 16, 12), std('#ff9a1f', 0.9))); g.children[g.children.length - 1].position.set(tx, 0.88, tz);
  [[2.1, 2.55, 0.1], [1.75, 3.15, -0.7], [0.75, 1.35, 3.6]].forEach(([x, z, r]) => { const c = new Group(), m = std('#fffaf2', 0.9), s = std('#d02a6b', 0.6); c.add(box(0.42, 0.46, 0.42, m, 0, 0.31, 0), box(0.08, 0.62, 0.42, m, 0.18, 0.82, 0), box(0.1, 0.12, 0.44, s, 0.18, 0.74, 0)); c.position.set(x, 0, z); c.rotation.y = r; g.add(c); });
  return g;
}

const PLACE = { home: 0, office: 1, tiffin: 2, function: 3 };
function placesView(M, el) {
  const g = new Group(), wheel = new Group(); g.add(wheel);
  M.jar = std('#8fd0de', 0.16, 0, { transparent: true, opacity: 0.88 }); M.cap = std('#2d3148', 0.5); M.jlabel = new MeshStandardMaterial({ map: labelTex(false), roughness: 0.6 }); M.jlabel.map.wrapS = RepeatWrapping; M.jlabel.map.repeat.set(3, 1);
  wheel.add(cyl(4.42, 4.55, 0.3, std('#a89c9e', 0.9), 0, -0.13, 0, 128));
  [homeCorner, officeCorner, tiffinCorner, functionCorner].forEach((f, q) => { const r = shade(f(M)); r.position.y = 0.02; const h = new Group(); h.rotation.y = q * Math.PI / 2; h.add(r); wheel.add(h); });
  // the jars of the order: five along, four deep, two high
  const J = 0.36, spots = []; for (let n = 0; n < 40; n++) { const l = n / 20 | 0, k = n % 20; spots.push([3.2 - (k % 5) * 0.42, 0.06 + l * 0.655, 0.42 + (k / 5 | 0) * 0.42]); }
  const hold = new Group(), parts = [[jarLathe(24), M.jar, 0], [new CylinderGeometry(0.2, 0.2, 0.16, 18), M.cap, 1.78], [new CylinderGeometry(0.556, 0.556, 0.44, 24, 1, true), M.jlabel, 0.72]].map(([geo, mat, y]) => { const m = new InstancedMesh(geo, mat, 40); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.y = y; hold.add(m); return m; }); wheel.add(hold);
  const drop = new Float32Array(40); let rot = null, home = 0, first = true;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.45, rot: 0, sun: [-3.5, 8, 6.5], cast: 6.5, envI: 0.7, fov: 26,
    fit(camera, aspect) { camera.fov = 26; const bleed = innerWidth > 860, d = bleed ? Math.max(13.2, 3.95 / Math.tan(MathUtils.degToRad(13)) / aspect) : 13.4 / Math.min(1, aspect), x = bleed ? 0.62 : 0; camera.position.set(x, d * 0.44, d); camera.lookAt(x, 0.95, 0.9); },
    update(t, dt, v, reduce) {
      const q = PLACE[el.dataset.place] ?? 0, want = -Math.PI / 4 - q * Math.PI / 2, n = clamp(parseInt(el.dataset.jars || '5', 10), 0, 40);
      if (rot === null || reduce) rot = want; let d = want - rot; d = Math.atan2(Math.sin(d), Math.cos(d)); rot += d * Math.min(1, dt * 3.4); if (Math.abs(d) < 0.001) rot = want;
      wheel.rotation.y = rot; if (Math.abs(d) < 0.9) home = q; hold.rotation.y = home * Math.PI / 2;
      let busy = Math.abs(d) > 0.002;
      for (let i = 0; i < 40; i++) {
        const w = i < n && (Math.abs(d) < 0.9 || home === q) ? 1 : 0; drop[i] = first || reduce ? w : clamp(drop[i] + (w ? dt * 2.6 : -dt * 4) , 0, 1); if (drop[i] !== w) busy = true;
        const k = drop[i], y = w ? (1 - backOut(k) * 1) * 1.1 : 0, s = tiny(J * (w ? Math.min(1, k * 3) : k));
        parts.forEach((m) => { tmp.position.set(spots[i][0], spots[i][1] + Math.max(-0.02, y) + m.userData.y * s, spots[i][2]); tmp.rotation.set(0, hash2(i, 5) * 0.8 - 0.4, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
      }
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); parts.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
      if (busy || first) v.key.shadow.needsUpdate = true; first = false;
      return busy;
    },
  };
}

/* ---------- the 20 litre jar: what to check, and a glass poured from it ---------- */

function jarView(M, el) {
  const g = new Group(), PY = 1.0, C = 0.2;       // pivot height, and how far it sits above the jar's base
  // floor stand: two A-frames and a cradle
  const st = M.steelDk; [-0.7, 0.7].forEach((z) => { g.add(beam(V(0, PY, z), V(-0.62, 0.04, z), 0.032, st), beam(V(0, PY, z), V(0.62, 0.04, z), 0.032, st), beam(V(-0.3, 0.52, z), V(0.3, 0.52, z), 0.022, st), ball(0.055, M.steel, 0, PY, z)); });
  [-0.62, 0.62].forEach((x) => g.add(beam(V(x, 0.05, -0.7), V(x, 0.05, 0.7), 0.026, st)));
  const tilt = new Group(); tilt.position.y = PY; g.add(tilt); const jar = new Group(); jar.position.y = -C; tilt.add(jar);
  [0.1, 0.36].forEach((y) => { const r = new Mesh(new TorusGeometry(0.575, 0.022, 8, 64), M.steel); r.rotation.x = Math.PI / 2; r.position.y = y; jar.add(r); }); [0, Math.PI].forEach((a) => jar.add(beam(V(0, 0.1, Math.cos(a) * 0.58), V(0, 0.36, Math.cos(a) * 0.58), 0.022, M.steel), beam(V(0, C, Math.cos(a) * 0.58), V(0, C, Math.cos(a) * 0.7), 0.026, M.steel)));
  jar.add(cyl(0.42, 0.42, 0.02, M.steelDk, 0, -0.02, 0, 40));
  const plastic = std(JARC, 0.08, 0, { transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
  const shell = new Mesh(jarLathe(72), plastic); shell.renderOrder = 6; jar.add(shell);
  // the water, cut level by a plane that stays flat while the jar tips
  const level = new Plane(V(0, -1, 0), 0), inner = JAR.map(([x, y], i) => [Math.max(0, x - 0.02), i < 3 ? y + 0.02 : y]); inner.push([0, 1.8]);
  const wf = std('#79d3c9', 0.12, 0, { transparent: true, opacity: 0.5, clippingPlanes: [level], depthWrite: false }), wb = new MeshBasicMaterial({ color: '#b9ece2', side: BackSide, transparent: true, opacity: 0.62, clippingPlanes: [level], depthWrite: false });
  const w1 = new Mesh(lathe(inner, 64), wb), w2 = new Mesh(w1.geometry, wf); w1.renderOrder = 3; w2.renderOrder = 4; jar.add(w1, w2);
  // label, batch print, cap, seal
  const lm = new MeshStandardMaterial({ map: labelTex(true), roughness: 0.55, side: DoubleSide }), lab = new Mesh(new CylinderGeometry(0.557, 0.557, 0.55, 64, 1, true, -1.0, 2.0), lm); lab.position.y = 0.7; lab.renderOrder = 7; lab.scale.y = 1.02; jar.add(lab);
  const bt = tex(1024, 150, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#20243a'; c.textAlign = 'center'; c.font = `600 58px "Courier New", monospace`; c.fillText('BATCH 0000   FILLED DD/MM/YY', w / 2, 62); c.fillText('USE BEFORE DD/MM/YY', w / 2, 124); });
  const batch = new Mesh(new CylinderGeometry(0.556, 0.558, 0.115, 64, 1, true, -0.72, 1.44), new MeshStandardMaterial({ map: bt, transparent: true, roughness: 0.6 })); batch.position.y = 1.152; batch.renderOrder = 8; jar.add(batch);
  const cap = new Group(); jar.add(cap); const cm = std('#2d3148', 0.45); cap.add(new Mesh(lathe([[0.2, 1.685], [0.225, 1.69], [0.225, 1.72], [0.21, 1.73], [0.21, 1.82], [0.2, 1.855], [0.15, 1.87], [0, 1.87]], 56), cm));
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; const r = box(0.012, 0.09, 0.012, cm, Math.cos(a) * 0.212, 1.775, Math.sin(a) * 0.212); r.rotation.y = -a; cap.add(r); }
  const ct = tex(256, 256, (c) => { c.fillStyle = '#ffb51f'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#2d3148'; c.textAlign = 'center'; c.font = `800 54px ${FACE}`; c.fillText('Chelama', 128, 146); }); const disc = new Mesh(new CircleGeometry(0.14, 40), new MeshStandardMaterial({ map: ct, roughness: 0.5, transparent: true })); disc.rotation.x = -Math.PI / 2; disc.position.y = 1.873; cap.add(disc);
  const st2 = tex(1024, 100, (c, w, h) => { c.fillStyle = 'rgba(255,255,255,.93)'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9434a'; c.font = `800 46px ${FACE}`; c.textAlign = 'center'; for (let i = 0; i < 2; i++) c.fillText('SEALED · CHELAMA ·', 256 + i * 512, 68); }); const seal = new Mesh(new CylinderGeometry(0.226, 0.205, 0.15, 48, 1, true, Math.PI / 2), new MeshStandardMaterial({ map: st2, roughness: 0.4, side: DoubleSide })); seal.position.y = 1.618; seal.renderOrder = 8; jar.add(seal);

  // small table and a glass
  const gx = -1.98, ty = 0.5; g.add(cyl(0.46, 0.46, 0.05, M.wood, gx, ty - 0.025, 0, 48)); [0.6, 2.7, 4.8].forEach((a) => g.add(beam(V(gx + Math.cos(a) * 0.3, ty - 0.04, Math.sin(a) * 0.3), V(gx + Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42), 0.026, M.woodDk)));
  const gl = new Group(); gl.position.set(gx, ty, 0); g.add(gl);
  const glm = new Mesh(lathe([[0, 0], [0.19, 0], [0.205, 0.015], [0.25, 0.62], [0.235, 0.62], [0.19, 0.05], [0, 0.05]], 48), std('#cfe6e6', 0.05, 0, { transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false })); glm.renderOrder = 6; gl.add(glm);
  const gwm = new Mesh(new CylinderGeometry(0.228, 0.188, 1, 40), std('#4fbfae', 0.1, 0, { transparent: true, opacity: 0.62, envMapIntensity: 0.5, depthWrite: false })); gwm.renderOrder = 4; gl.add(gwm);
  const sm = std('#6fd0c0', 0.08, 0, { transparent: true, opacity: 0.8, normalMap: M.wave, normalScale: new Vector2(0.4, 0.4) }); let stream = new Mesh(new BufferGeometry(), sm); stream.renderOrder = 5; stream.frustumCulled = false; g.add(stream);
  const bub = new InstancedMesh(new SphereGeometry(1, 12, 9), std('#ffffff', 0.08, 0, { transparent: true, opacity: 0.6 }), 26); bub.frustumCulled = false; bub.renderOrder = 5; jar.add(bub);
  shade(g); const sh = contactShadow(3.4); sh.position.set(0, 0.003, 0); const sh2 = contactShadow(1.5); sh2.position.set(gx, 0.002, 0); g.add(sh, sh2);

  const LOOK = {
    all: { p: [-0.95, 1.32, 0], d: 7.0, y: 0.5, a: 0 }, seal: { p: [0, 2.46, 0], d: 2.2, y: 0.42, a: 0.1 }, batch: { p: [0, 1.95, 0.4], d: 2.5, y: 0.3, a: 0 }, label: { p: [0, 1.5, 0.4], d: 2.75, y: 0.1, a: 0 },
  };
  const MAX = 1.32, T = 7.2; let start = -1, fill = 0, seen = '', now = { p: V(-0.95, 1.32, 0), d: 7.0, y: 0.5, a: 0 }, lastTh = -1, mouth = new Vector3(), narrow = 0, first = true;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.5, rot: 0, sun: [3.5, 6, 5], cast: 4, envI: 1.0, fov: 30,
    fit(camera, aspect) { camera.fov = 30; narrow = aspect; },
    update(t, dt, v, reduce) {
      if ((el.dataset.pour || '') !== seen) { seen = el.dataset.pour || ''; if (seen) { start = 0; fill = 0; } }
      const c = LOOK[el.dataset.look] || LOOK.all, k = first || reduce ? 1 : Math.min(1, dt * 3.6); first = false;
      const f = narrow < 1 ? 1 + (1 - narrow) * (c === LOOK.all ? 0.95 : 0.75) : 1;
      T3.set(...c.p); now.p.lerp(T3, k); now.d = lerp(now.d, c.d * f, k); now.y = lerp(now.y, c.y, k); now.a = lerp(now.a, c.a, k);
      v.camera.position.set(now.p.x + Math.sin(now.a) * now.d, now.p.y + now.y * now.d * 0.45, now.p.z + Math.cos(now.a) * now.d); v.camera.lookAt(now.p);
      let th = 0, run = 0;
      if (start >= 0) { start = reduce ? T : start + dt; const s = start; th = MAX * (smooth(0.7, 2.3, s) - smooth(5.3, 6.8, s)); run = smooth(2.0, 2.3, s) * (1 - smooth(5.35, 5.6, s)); fill = Math.max(fill, reduce ? 1 : seg01(s, 2.4, 5.5)); if (s >= T) { start = -1; th = 0; run = 0; } }
      const lift = start >= 0 ? smooth(0, 0.6, start) * (1 - smooth(6.7, 7.2, start)) : 0;
      cap.position.set(lift * 0.5, lift * 0.55, 0); cap.rotation.z = -lift * 0.9; cap.visible = !(start > 0.55 && start < 6.75); seal.visible = !(start > 0.1 && start < 7.1);
      tilt.rotation.z = th;
      const q = smooth(0, 1.05, th); level.constant = PY + lerp(1.01, 0.3, q);
      // where the lip is, and the arc of water from it to the glass
      mouth.set(-Math.sin(th) * (1.8 - C) - Math.cos(th) * 0.13, PY + Math.cos(th) * (1.8 - C) - Math.sin(th) * 0.13, 0);
      stream.visible = run > 0.02;
      if (stream.visible) {
        const endY = ty + 0.06 + fill * 0.5, pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(V(mouth.x + (gx - mouth.x) * Math.pow(u, 0.62), mouth.y + 0.04 + (endY - mouth.y) * (u * u * 0.85 + u * 0.15), 0)); }
        const tg = new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.058, 12), a = tg.attributes.position; for (let i = 0; i <= 24; i++) { const s = run * (1.15 - i / 24 * 0.5) * (0.92 + 0.08 * Math.sin(i * 1.3 - t * 16)); const cp = new CatmullRomCurve3(pts).getPointAt(i / 24); for (let j = 0; j <= 12; j++) { const o = i * 13 + j; a.setXYZ(o, cp.x + (a.getX(o) - cp.x) * s, cp.y + (a.getY(o) - cp.y) * s, a.getZ(o) * s * 1.2); } }
        stream.geometry.dispose(); stream.geometry = tg;
      }
      gwm.visible = fill > 0.01; gwm.scale.y = tiny(fill * 0.5); gwm.position.y = 0.055 + fill * 0.25;
      for (let i = 0; i < 26; i++) { const u = (t * (0.7 + hash2(i, 1) * 0.5) + hash2(i, 2)) % 1, on = run > 0.3 ? 1 : 0, a = hash2(i, 3) * 6.28, r = 0.16 + u * 0.24; tmp.position.set(Math.cos(a) * r * 0.6 + u * 0.32, 1.55 - u * 0.95, Math.sin(a) * r * 0.7); tmp.scale.setScalar(tiny(on * (0.02 + hash2(i, 4) * 0.05) * Math.sin(u * 3.14))); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); } bub.instanceMatrix.needsUpdate = true; tmp.scale.setScalar(1);
      if (Math.abs(th - lastTh) > 0.002) { v.key.shadow.needsUpdate = true; lastTh = th; }
      return start >= 0 || Math.abs(now.d - c.d * f) > 0.01;
    },
  };
}
const T3 = new Vector3();

const BUILD = (M) => ({
  river: (el) => riverView(M, el), ground: (el) => groundView(M, el), clean: (el) => cleanView(M, el), places: (el) => placesView(M, el), jar: (el) => jarView(M, el),
});
