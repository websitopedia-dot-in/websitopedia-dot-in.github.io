/*
 * Ratjaga (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Every bun, patty, leaf and bubble is made in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-press (hero, build),
 * data-items (build), data-state / data-cook (fry) or data-min (clock).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows, coarser patties and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   cat src/parts/*.js > src/scene.js
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial, MeshPhysicalMaterial, SplineCurve,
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

const FACE = '"Rammetto One", "Gajraj One", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('400 64px "Gajraj One"', "रतजगा"), document.fonts.load('400 64px "Rammetto One"'), document.fonts.load('700 40px "Mukta"', 'Aल')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A food photographer's table: one big soft window, a strip on the other side.
function studioEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x8d8580, side: BackSide })));
  const panel = (w, h, pos, c, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 5, [-7, 7, 4], 0xfff6ea, 5.5);
  panel(9, 6, [2, 10, -1], 0xffffff, 2.2);
  panel(1.6, 8, [9, 3, 3], 0xffe2bd, 4.2);
  panel(8, 2.4, [0, 3, -10], 0xffe9d2, 2.4);
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x8a6a52 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.5; s.add(floor);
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
    if (b) views.push({ el, lazy: () => makeView(el, b(el), env) });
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
    let built = false;
    for (let i = 0; i < views.length; i++) {
      let v = views[i];
      const r = v.el.getBoundingClientRect();
      if (v.lazy) { // build one model per frame, a little before it is seen
        if (built || r.bottom < -H || r.top > H * 1.8) continue;
        built = true; v = views[i] = v.lazy(); v.request = request; moving = true;
      }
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
  const hemi = new HemisphereLight(0xfffaf4, 0x86654f, model.hemi ?? 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfff3e0, model.keyI ?? 2.1);
  const rim = new DirectionalLight(0xffe6cc, model.rimI ?? 1.5); rim.position.set(-3.5, 2.4, -4); scene.add(rim);
  key.position.set(...(model.sun || [2.5, 4, 3]));
  scene.add(key, key.target);
  if (model.cast && !low) {
    // the scenery stands still, so the shadow is drawn once and kept
    const c = model.cast;
    key.castShadow = true;
    key.shadow.mapSize.set(model.live ? 1536 : 2048, model.live ? 1536 : 2048);
    Object.assign(key.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 0.1, far: 60 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    key.shadow.autoUpdate = !!model.live; key.shadow.needsUpdate = true;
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
    el, scene, camera, pivot, model, hemi, key, rim, rect: null,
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

  if (model.noDrag) return v;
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

const BODY = '"Mukta", system-ui, sans-serif';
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
    food: std('#ffffff', 0.5, 0, { vertexColors: true }),
    wet: new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.18 }),
    leaf: std('#ffffff', 0.42, 0, { vertexColors: true, side: DoubleSide }),
    bun: new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.34 }),
    white: std('#f3f6fc', 0.5),
    steel: std('#d3d6d6', 0.26, 0.9),
    iron: std('#2b2422', 0.46, 0.55),
    wood: std('#c98f4e', 0.6),
    beet: std('#4b0f33', 0.55),
    glass: std('#f4f8f8', 0.04, 0, { transparent: true, opacity: 0.2, depthWrite: false }),
  };
}
/* ---------- burger parts. One unit is the radius of a bun, 5.5 cm. ---------- */

const CM = 5.5;
function paint(g, c, f) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, q = new Color(), b = col(c);
  for (let i = 0; i < n; i++) { q.copy(b); if (f) f(q, p.getX(i), p.getY(i), p.getZ(i), i); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new BufferAttribute(a, 3)); return g;
}
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t, f = (c) => L(L(h3(i, j, c), h3(i + 1, j, c), u), L(h3(i, j + 1, c), h3(i + 1, j + 1, c), u), v); return L(f(k), f(k + 1), w);
}
// Distance to the nearest of some scattered points: this gives the craggy lumps of a fried crust.
function cells(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = i + a, q = j + b, r = k + c, dx = p + h3(p, q, r) - x, dy = q + h3(q + 9, r, p) - y, dz = r + h3(r, p + 5, q) - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
  return Math.sqrt(m);
}
const unitG = {};
const unit = (d) => (unitG[d] ||= (() => { const g = new IcosahedronGeometry(1, d); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return mergeVertices(g, 1e-5); })());

// A patty. The vertex colour holds height (r) and patchiness (g); the shader turns them into colour.
function pattyGeo({ R = 1.08, T = 0.4, seed = 1, amp = 0.12, fine = 0.05, f1 = 3.1, f2 = 8, square = 0, wob = 0.07, detail }) {
  const g = unit(detail).clone(), p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), o = seed * 11.3;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const nn = Math.pow(r ** 4 + y ** 4, 0.25); let k = 1 + wob * (noise2(Math.cos(a) * 1.6 + o, Math.sin(a) * 1.6 + o) - 0.5) * 2;
    if (square) k *= lerp(1, 0.86 / Math.pow(Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7, 1 / 7), square);
    const px = x / nn * R * k, py = y / nn * T / 2, pz = z / nn * R * k;
    let nx = x * r * r, ny = y * y * y * (R / T) * 1.2, nz = z * r * r; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const wx = (noise3(px * 2.4 + o, py * 2.4, pz * 2.4) - 0.5) * 0.5, b1 = clamp(1 - cells(px * f1 + o + wx, py * f1 * 1.15 + wx, pz * f1), 0, 1), b2 = clamp(1 - cells(px * f2 + wx * 2, py * f2 + o, pz * f2 + wx * 2), 0, 1), b3 = noise3(px * 21 + o, py * 21, pz * 21);
    const h = b1 * 0.55 + b2 * 0.32 * (0.5 + b1 * 0.7) + b3 * 0.13, d = (b1 - 0.55) * amp + (b2 - 0.5) * fine + (b3 - 0.5) * fine * 0.55;
    p.setXYZ(i, px + nx * d, py + ny * d * 0.8 + T / 2, pz + nz * d);
    c[i * 3] = clamp((h - 0.28) * 1.75, 0, 1) * (0.72 + 0.28 * smooth(-0.2, 0.5, y)); c[i * 3 + 1] = noise3(px * 2.3 + 4 + o, py * 2 + 3, pz * 2.3); c[i * 3 + 2] = 1;
  }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const GOLD = { lo: '#6a2606', mid: '#c5741c', hi: '#fbcb6c', spot: '#a04a0c' }, TIKKI = { lo: '#8d3a07', mid: '#df8317', hi: '#ffc04a', spot: '#b7550c' }, SMASH = { lo: '#1d0a05', mid: '#5b2612', hi: '#9b5530', spot: '#331209' };
// cook: 0 floured and raw, 1 golden, 1.5 dark, 2 burnt
function crustMat(c, rough = 0.62, coat = 0.18) {
  const m = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.45 }), U = { cook: { value: 1 }, grit: { value: low ? 0 : 0.05 }, lo: { value: col(c.lo) }, mid: { value: col(c.mid) }, hi: { value: col(c.hi) }, spot: { value: col(c.spot) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cook,grit;uniform vec3 lo,mid,hi,spot;varying vec3 vO;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\nfloat crumb(vec3 p){float a=vn(p*15.),b=vn(p*31.+5.),c=vn(p*62.+9.);return smoothstep(.18,.82,a*.45+b*.35+c*.2);}')
      .replace('#include <color_fragment>', `{float n=vColor.g,q=crumb(vO),h=clamp(vColor.r+(q-.42)*.62,0.,1.);
      vec3 g=mix(lo,mid,smoothstep(0.,.42,h));g=mix(g,hi,smoothstep(.45,.98,h));g=mix(g,spot,.75*smoothstep(.55,.78,n)*(1.-.55*h));
      vec3 raw=mix(vec3(.72,.42,.24),vec3(.95,.82,.6),smoothstep(0.,.45,h));
      float k=cook+(h-.5)*.22+(n-.5)*.3;
      vec3 c=mix(raw,g*1.12,smoothstep(.08,.86,k));c=mix(c,g*vec3(.42,.3,.24),smoothstep(1.12,1.55,k));c=mix(c,vec3(.018,.013,.011),smoothstep(1.55,2.,k));
      diffuseColor.rgb=c;}`)
      .replace('#include <normal_fragment_maps>', `{float b=crumb(vO)*grit;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(b)*r1+dFdy(b)*r2);normal=normalize(abs(dt)*normal-gr);}`);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
  };
  m.userData.cook = U.cook; return m;
}
function flakes(geo, n, seed, cols, size = 0.045) { // loose bits of batter that stuck to the crust
  const R = rng(seed), p = geo.attributes.position, q = geo.attributes.normal, l = [];
  for (let i = 0; i < n; i++) { const k = (R() * p.count) | 0; if (Math.abs(q.getY(k)) > 0.9 && R() < 0.4) continue; const s = size * (0.5 + R() * 0.9); l.push({ p: [p.getX(k) + q.getX(k) * s * 0.3, p.getY(k) + q.getY(k) * s * 0.3, p.getZ(k) + q.getZ(k) * s * 0.3], r: [R() * 6, R() * 6, R() * 6], s: [s * (0.8 + R()), s * 0.55, s], c: tint(cols[(R() * cols.length) | 0], 0.1, R) }); }
  return inst(flakeGeo(), M0.flake, l);
}
let flakeG; const flakeGeo = () => (flakeG ||= (() => { const g = blobGeo(1, 0.9, 4, 0.75); return g; })());
const M0 = { flake: std('#ffffff', 0.62, 0, { vertexColors: true }) };

/* ---- buns ---- */
const crownPts = new SplineCurve([[0.0, 0.03], [0.55, 0.02], [0.93, 0.0], [1.045, 0.075], [1.075, 0.2], [1.02, 0.38], [0.86, 0.56], [0.6, 0.695], [0.3, 0.765], [0, 0.785]].map(([x, y]) => new Vector2(x, y)));
function turned(curve, n, segs, wob, seed) {
  const pts = curve.getPoints(n); pts[0].x = 0; pts[n].x = 0; const g0 = new LatheGeometry(pts, segs); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + wob * (noise3(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.5) * 2 + 0.006 * (noise3(x * 9, y * 9 + seed, z * 9) - 0.5); p.setXYZ(i, x * k, y * (0.98 + 0.02 * k), z * k); }
  g.computeVertexNormals(); return g;
}
const crumbC = (q, x, y, z) => { const r = Math.hypot(x, z), n = noise2(x * 7 + 3, z * 7 + 5), m = noise2(x * 24, z * 24); q.set('#f6dda6').lerp(col('#c67a2c'), clamp(smooth(0.35, 0.8, n) * 0.75 + smooth(0.78, 1, r) * 0.6, 0, 0.95)); q.multiplyScalar(0.84 + m * 0.2); };
function crownGeo() {
  return paint(turned(crownPts, low ? 34 : 60, low ? 48 : 96, 0.022, 3), '#c96d1d', (q, x, y, z) => {
    const r = Math.hypot(x, z); if (y < 0.05 && r < 0.98) { crumbC(q, x, y, z); return; }
    const n = noise3(x * 2.2 + 7, y * 2.2, z * 2.2), f = noise3(x * 13, y * 13, z * 13); q.set('#f3cf8c').lerp(col('#de9134'), smooth(0.05, 0.22, y + (n - 0.5) * 0.1)); q.lerp(col('#b4570f'), smooth(0.2, 0.66, y + (n - 0.5) * 0.3)); q.lerp(col('#8f3d08'), 0.6 * smooth(0.6, 0.84, y + (n - 0.5) * 0.3)); q.multiplyScalar(0.94 + f * 0.12);
  });
}
function heelGeo() {
  const c = new SplineCurve([[0, 0], [0.6, 0], [0.95, 0.015], [1.05, 0.1], [1.045, 0.2], [0.985, 0.285], [0.6, 0.29], [0, 0.28]].map(([x, y]) => new Vector2(x, y)));
  return paint(turned(c, 40, low ? 48 : 96, 0.018, 8), '#d98a34', (q, x, y, z) => { const r = Math.hypot(x, z); if (y > 0.262 && r < 1.0) { crumbC(q, x, y, z); return; } const n = noise3(x * 2, y * 2, z * 2); q.set('#b8611a').lerp(col('#e6a54d'), smooth(0.03, 0.17, y + (n - 0.5) * 0.08)); q.lerp(col('#f4d190'), smooth(0.17, 0.26, y)); });
}
function seedGeo() { const g = new SphereGeometry(1, 10, 8); g.deleteAttribute('uv'); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - 0.42 * smooth(-0.1, 1, x); p.setXYZ(i, x * 0.052, p.getY(i) * 0.016 * k, p.getZ(i) * 0.031 * k); } g.computeVertexNormals(); return g; }
function onDome(u) { // point and normal at a distance u (0 rim, 1 top) up the crown
  const t = lerp(0.36, 1, u), a = crownPts.getPoint(t), b = crownPts.getTangent(Math.min(t, 0.999)); return { r: a.x, y: a.y, nr: b.y, ny: -b.x };
}
function seeds(n, seed, ring) {
  const R = rng(seed), l = [], q = [], o = new Object3D();
  for (let tries = 0; l.length < n && tries < n * 30; tries++) {
    const u = ring ? 0.42 : 0.12 + Math.sqrt(R()) * 0.86, a = ring ? l.length / n * 6.2832 : R() * 6.283, d = onDome(u); if (!ring && (R() > (0.25 + d.r) || R() > smooth(0.05, 0.45, u) + 0.15)) continue;
    const s = Math.abs(d.nr) < 0 ? 1 : 1, P = V(Math.cos(a) * d.r, d.y, Math.sin(a) * d.r); if (q.some((k) => k.distanceToSquared(P) < 0.0075)) { if (!ring) continue; } q.push(P);
    const N = V(Math.cos(a) * d.nr * s, d.ny, Math.sin(a) * d.nr * s).normalize(); if (N.y < 0) N.negate(); o.quaternion.setFromUnitVectors(UP, N); if (ring) { o.rotation.set(0, 0, 0); const X = V(Math.cos(a), 0, Math.sin(a)); X.addScaledVector(N, -X.dot(N)).normalize(); const Z = X.clone().cross(N); o.matrix.makeBasis(X, N, Z); o.quaternion.setFromRotationMatrix(o.matrix); } else o.rotateY(R() * 6.283);
    const e = o.rotation; l.push({ p: [P.x + N.x * 0.008, P.y + N.y * 0.008, P.z + N.z * 0.008], r: [e.x, e.y, e.z], s: ring ? (l.length % 6 ? 1.35 : 2.2) : 0.85 + R() * 0.35, c: tint(R() < 0.14 ? '#dca45c' : '#fbe8bf', 0.07, R) });
  }
  return inst(seedGeo(), std('#ffffff', 0.42), l);
}

/* ---- the soft things ---- */
function lettuceGeo(seed, R0 = 1.24) {
  const nr = 16, na = low ? 180 : 360, pos = [], cl = [], ix = [], q = new Color();
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const u = i / nr, a = j / na * 6.28319, big = noise2(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + seed), R1 = R0 * (0.9 + big * 0.24), k = smooth(0.62, 1, u);
    const w = Math.sin(a * 11 + seed + big * 5) * 0.6 + Math.sin(a * 19 + seed * 2 + u * 2) * 0.45 + Math.sin(a * 33 + big * 9) * 0.14 * k, r = u * R1 + k * 0.05 * Math.cos(a * 19 + seed * 2);
    pos.push(Math.cos(a) * r, 0.05 + 0.03 * smooth(0.5, 0.85, u) + 0.11 * k * w - 0.13 * smooth(0.8, 1, u) * (0.4 + big) + 0.012 * Math.sin(a * 11), Math.sin(a) * r);
    const v = Math.abs(((a * 7 + seed + Math.sin(u * 6) * 0.3) % 1 + 1) % 1 - 0.5); q.set('#eef3bd').lerp(col('#a5d143'), smooth(0.35, 0.75, u)); q.lerp(col('#4f9f1d'), smooth(0.76, 1, u) * (0.6 + big * 0.5)); q.lerp(col('#f0f6cf'), 0.45 * smooth(0.07, 0, v) * (1 - u)); q.multiplyScalar(0.8 + 0.2 * (w + 1)); cl.push(q.r, q.g, q.b);
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function cheeseGeo(S = 1.94, on = 1.16, seed = 1) {
  const n = low ? 24 : 44, g = new BoxGeometry(S, 0.05, S, n, 2, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-5), p = m.attributes.position, H = S / 2;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const y = p.getY(i), ax = Math.abs(x) / H, az = Math.abs(z) / H, e = Math.max(0, ax + az - 1.86) * 0.5; x *= 1 - e * 0.5; z *= 1 - e * 0.5; const r = Math.hypot(x, z), a = Math.atan2(z, x), o = Math.max(0, r - on * 0.97), dr = 1.9 * o * (0.85 + 0.5 * noise2(a * 1.7 + seed, 3)), k = o > 0 ? 1 - 0.2 * o / r * (1 + o) : 1; p.setXYZ(i, x * k, y + 0.028 - dr + 0.008 * noise2(x * 4, z * 4), z * k); }
  m.computeVertexNormals(); return m;
}
function sauceGeo(seed, drips = 6, len = 1, R0 = 0.9) {
  const nr = 22, na = 170, R = rng(seed), D = [...Array(drips)].map((_, i) => ({ a: (i + R() * 0.7) / drips * 6.283, l: (0.1 + R() * 0.3) * len, w: 0.1 + R() * 0.07 })), pos = [], ix = [];
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const u = i / nr, a = j / na * 6.28319; let e = 0; D.forEach((d) => { let x = Math.abs(a - d.a); x = Math.min(x, 6.28319 - x); e = Math.max(e, d.l * Math.exp(-((x / d.w) ** 4))); });
    const R1 = R0 + 0.1 * noise2(Math.cos(a) * 2 + seed, Math.sin(a) * 2) + 0.05 * Math.sin(a * 7 + seed), arc = u * (R1 + e + 0.12), lip = 1.03, r = arc < lip ? arc : lip + 0.075 * Math.sin(Math.min(1.57, (arc - lip) * 9)), y = arc < lip ? 0 : -(arc - lip) * 0.96, t = 0.05 * Math.pow(Math.max(0, 1 - Math.pow(u, 9)), 0.5) + (e > 0.05 ? 0.045 * Math.exp(-(((u - 0.93) / 0.05) ** 2)) * e * 4 : 0);
    const out = smooth(lip - 0.05, lip + 0.12, arc); pos.push(Math.cos(a) * (r + t * out), y + t * (1 - out) + 0.012 * noise2(Math.cos(a) * r * 6 + seed, Math.sin(a) * r * 6), Math.sin(a) * (r + t * out));
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const gloss = (c, r = 0.16, o = {}) => new MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.8, clearcoatRoughness: 0.12, side: DoubleSide, ...o });
function sliceMat(kind) { // the cut face of a tomato or a pickle
  return gloss('#ffffff', 0.2, { map: tex(256, 256, (g) => {
    const T = kind === 'tomato', c = 128; g.fillStyle = T ? '#c8150c' : '#5d7a1c'; g.fillRect(0, 0, 256, 256); g.fillStyle = T ? '#e8371f' : '#a9b944'; g.beginPath(); g.arc(c, c, 119, 0, 7); g.fill();
    if (T) { g.fillStyle = '#f2694a'; g.beginPath(); g.arc(c, c, 34, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { g.save(); g.translate(c, c); g.rotate(i / 6 * 6.283 + 0.2); g.fillStyle = '#b3140a'; g.beginPath(); g.ellipse(70, 0, 34, 27, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(240,120,40,.65)'; g.beginPath(); g.ellipse(70, 0, 27, 20, 0, 0, 7); g.fill(); g.fillStyle = '#fbe3a0'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(52 + (k % 4) * 12, (k % 2 ? 9 : -9) + hash2(i, k) * 5, 5, 3, hash2(k, i) * 6, 0, 7); g.fill(); } g.restore(); } }
    else { g.fillStyle = '#c6cf6a'; g.beginPath(); g.arc(c, c, 74, 0, 7); g.fill(); g.fillStyle = '#eef0b8'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.save(); g.translate(c + Math.cos(a) * 46, c + Math.sin(a) * 46); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); } }
  }) });
}
function discs(kind, list) {
  const T = kind === 'tomato', h = T ? 0.085 : 0.05, g = new CylinderGeometry(1, 1, 1, 48, 1), p = g.attributes.position; if (!T) for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? 1 + 0.035 * Math.sin(a * 24) : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const face = sliceMat(kind), m = new InstancedMesh(g, [gloss(T ? '#cf1a0d' : '#55731a', 0.18), face, face], list.length); list.forEach(([x, y, z, r, a = 0, b = 0], i) => { tmp.position.set(x, y + h / 2, z); tmp.rotation.set(a, i * 1.3, b); tmp.scale.set(r, h, r); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
function rings(list, out, inn, thick, flat) { // onion or green chilli rings
  const g = new Group(); list.forEach(([x, y, z, r, a = 0, b = 0]) => { const t = new TorusGeometry(r, thick, 10, 44); t.deleteAttribute('uv'); t.rotateX(Math.PI / 2); t.scale(1, flat, 1); paint(t, inn, (q, X, Y, Z) => q.lerp(col(out), smooth(r - thick * 0.1, r + thick * 0.75, Math.hypot(X, Z)))); const m = new Mesh(t, M1.ring); m.position.set(x, y + thick * flat, z); m.rotation.set(a, 0, b); g.add(m); }); return g;
}
const M1 = { ring: new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.15 }) };
function eggGeo() {
  const nr = 18, na = 90, pos = [], ix = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const u = i / nr, a = j / na * 6.28319, r = u * (0.98 + 0.3 * (noise2(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8 + 2) - 0.35)); pos.push(Math.cos(a) * r, 0.075 * Math.pow(1 - Math.pow(u, 7), 0.5) + 0.012 * noise2(Math.cos(a) * r * 5, Math.sin(a) * r * 5) - 0.2 * Math.max(0, r - 0.98), Math.sin(a) * r); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return paint(g, '#fffaf0', (q, x, y, z) => q.lerp(col('#d99a4a'), 0.8 * smooth(0.86, 1.1, Math.hypot(x, z) + 0.12 * noise2(x * 8, z * 8))));
}
function noodleGeo() { // a crisp cake of noodles
  const R = rng(5), gs = []; const n = low ? 60 : 110;
  for (let k = 0; k < n; k++) { let a = R() * 6.283, r = Math.sqrt(R()) * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283; const y = 0.05 + R() * 0.26, pts = []; for (let i = 0; i < 16; i++) { pts.push(V(x, y + 0.03 * Math.sin(i * 1.5 + k), z)); d += (R() - 0.5) * 1.1; let nx = x + Math.cos(d) * 0.12, nz = z + Math.sin(d) * 0.12; if (Math.hypot(nx, nz) > 1.06) { d = Math.atan2(-z, -x) + (R() - 0.5) * 1.6; nx = x + Math.cos(d) * 0.1; nz = z + Math.sin(d) * 0.1; } x = nx; z = nz; } const g = new TubeGeometry(new CatmullRomCurve3(pts), 34, 0.026, 6); g.deleteAttribute('uv'); const c = tint(['#f0bd52', '#e6a53a', '#f7d07a', '#cf7f22'][(R() * 4) | 0], 0.08, R); gs.push(paint(g, c)); }
  return mergeGeometries(gs);
}
function slaw(seed) {
  const R = rng(seed), l = [], g = new BoxGeometry(1, 0.05, 0.12, 6, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.35 * (0.25 - p.getX(i) ** 2)); g.computeVertexNormals();
  for (let i = 0; i < 230; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 1.02; l.push({ p: [Math.cos(a) * r, 0.03 + R() * 0.11 * (1.15 - r), Math.sin(a) * r], r: [(R() - 0.5) * 0.7, R() * 6.3, (R() - 0.5) * 0.7], s: 0.22 + R() * 0.14, c: tint(['#f2f0d2', '#dfeab0', '#b35a94', '#f58a2c', '#eef2cf'][(R() * 5) | 0], 0.06, R) }); }
  return inst(g, std('#ffffff', 0.35), l);
}

/* ---- one layer of a burger: { g, h (thickness), sq (how much it gives when pressed) } ---- */
const LAYER = {}, SAUCE = { mayo: '#fff3d4', chilli: '#d92a08', chutney: '#5f9a1c', smoky: '#e8742a' };
const crustOf = {};
function layer(M, kind, lod = 0) {
  const key = kind + lod, D = low ? [22, 13][lod] : [44, 18][lod]; const hit = LAYER[key]; if (hit) return { ...hit, g: hit.g.clone() };
  const g = new Group(); let h = 0.06, sq = 0.3; const [k, o] = kind.split(':');
  const crisp = (id, opt, pal, rough, coat, cols) => { const ge = pattyGeo({ ...opt, detail: D }), m = crustOf[id] ||= crustMat(pal, rough, coat); g.add(new Mesh(ge, m)); if (cols) g.add(flakes(ge, lod ? 70 : 420, 5, cols, lod ? 0.045 : 0.03)); };
  if (k === 'crown') { g.add(new Mesh(crownGeo(), M.bun), seeds(lod ? 70 : 150, 4)); h = 0.785; sq = 0.36; }
  else if (k === 'heel') { g.add(new Mesh(heelGeo(), M.bun)); h = 0.275; sq = 0.3; }
  else if (k === 'crisp') { crisp('crisp', { R: 1.13, T: 0.42, seed: 2, amp: 0.2, fine: 0.09, f1: 3.0, f2: 7.5, wob: 0.09 }, GOLD, 0.58, 0.22, ['#f2ac42', '#d97f22', '#ffc765', '#b85c14']); h = 0.42; sq = 0.14; }
  else if (k === 'aloo') { crisp('aloo', { R: 1.04, T: 0.36, seed: 5, amp: 0.05, fine: 0.055, f1: 5, f2: 13, wob: 0.03 }, TIKKI, 0.7, 0.05, ['#ffc04a', '#e58c1f', '#f6aa38']); h = 0.35; sq = 0.24; }
  else if (k === 'paneer') { crisp('paneer', { R: 1.12, T: 0.34, seed: 7, amp: 0.1, fine: 0.06, f1: 4, f2: 9, square: 1, wob: 0.03 }, TIKKI, 0.64, 0.12, ['#ffc04a', '#e58c1f', '#ffd27a']); h = 0.34; sq = 0.16; }
  else if (k === 'mutton') { crisp('mutton', { R: 1.13, T: 0.2, seed: 9, amp: 0.09, fine: 0.06, f1: 4.4, f2: 10, wob: 0.1 }, SMASH, 0.42, 0.4); h = 0.2; sq = 0.2; }
  else if (k === 'noodle') { g.add(new Mesh(noodleGeo(), M.wet)); h = 0.33; sq = 0.3; }
  else if (k === 'lettuce') { const a = new Mesh(lettuceGeo(3), M.leaf), b = new Mesh(lettuceGeo(8, 1.18), M.leaf); b.position.y = 0.035; b.rotation.y = 1.1; g.add(a, b); h = 0.085; sq = 0.5; }
  else if (k === 'cheese') { const m = new Mesh(o === 'soft' ? cheeseGeo(1.76, 1.04) : cheeseGeo(), crustOf.cheese ||= new MeshPhysicalMaterial({ color: '#ffad14', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25, emissive: '#c85a00', emissiveIntensity: 0.16 })); m.rotation.y = 0.5; g.add(m); h = 0.052; sq = 0.1; }
  else if (k === 'tomato') { g.add(discs('tomato', [[0.5, 0, 0.12, 0.56, 0.02], [-0.32, 0.03, 0.46, 0.55, -0.05, 0.03], [-0.28, 0.015, -0.46, 0.57, 0.04, 0.04]])); h = 0.1; sq = 0.2; }
  else if (k === 'pickle') { g.add(discs('pickle', [[0.78, 0, 0.1, 0.27], [0.25, 0.01, 0.74, 0.28, 0.04], [-0.52, 0, 0.6, 0.27], [-0.8, 0.01, -0.16, 0.28], [-0.28, 0, -0.76, 0.27], [0.5, 0.01, -0.62, 0.28], [0, 0.01, 0, 0.3]])); h = 0.06; sq = 0.1; }
  else if (k === 'onion') { g.add(rings([[0.36, 0, 0.3, 0.52], [-0.4, 0.01, 0.34, 0.46, 0.05], [-0.1, 0.02, -0.42, 0.56, 0, 0.05], [0.5, 0.05, -0.32, 0.36, 0.08], [-0.38, 0.06, 0.32, 0.3, 0.05], [0.05, 0.03, 0.02, 0.24]], '#a5246f', '#fbe9f2', 0.045, 0.95)); h = 0.1; sq = 0.3; }
  else if (k === 'mirchi') { g.add(rings([[0.8, 0, 0.2, 0.13], [0.45, 0, 0.72, 0.12], [-0.3, 0, 0.82, 0.13], [-0.84, 0, 0.3, 0.12], [-0.7, 0, -0.5, 0.13], [0.1, 0, -0.84, 0.13], [0.68, 0, -0.5, 0.12], [0.1, 0, 0.15, 0.13]], '#3f8a14', '#d9ec9c', 0.035, 0.8)); h = 0.05; sq = 0.1; }
  else if (k === 'egg') { const y = new Mesh(new SphereGeometry(0.33, 32, 16), crustOf.yolk ||= gloss('#ff9a06', 0.12, { emissive: '#b34a00', emissiveIntensity: 0.2 })); y.scale.y = 0.5; y.position.set(0.63, 0.055, 0.6); g.add(new Mesh(eggGeo(), M.wet), y); h = 0.13; sq = 0.45; }
  else if (k === 'slaw') { g.add(slaw(4)); h = 0.13; sq = 0.45; }
  else if (k === 'sauce') { const m = new Mesh(sauceGeo({ mayo: 3, chilli: 11, chutney: 6, smoky: 14 }[o], 6, o === 'smoky' ? 1 : 0.42, o === 'smoky' ? 0.9 : 0.8), gloss(SAUCE[o], o === 'mayo' ? 0.24 : 0.14)); g.add(m); h = 0.035; sq = 0.1; }
  shade(g); LAYER[key] = { g, h, sq }; return { g: g.clone(), h, sq };
}

// Cheese hangs wider over a thick patty than over a bun or an egg.
const drape = (l, i) => l[i] === 'cheese' && !/crisp|paneer|aloo|mutton/.test(l[i - 1]) ? 'cheese:soft' : l[i];

/* ---- a pile of layers that can drop, wobble and be pressed ---- */
function pile(M, root, lod = 0) {
  const it = []; let wob = 0, wv = 0, hNow = 0; const gone = [];
  const api = {
    it, get height() { return hNow; }, tall: 0,
    set(list, still, lift = 1.5) {
      const count = {}, old = new Map(it.map((x) => [x.id, x])), next = [];
      list.forEach((kind, i) => { const n = (count[kind] = (count[kind] || 0) + 1), id = kind + '#' + n; let x = old.get(id); if (x) old.delete(id); else { const L = layer(M, drape(list, i), lod); x = { id, kind, ...L, y: null, v: 0, spin: hash2(i, n * 3.1) * 6.28 }; if (kind !== 'paneer') L.g.rotation.y = x.spin; root.add(L.g); } next.push(x); });
      old.forEach((x) => { gone.push({ x, t: 0, d: hash2(x.y, 3) > 0.5 ? 1 : -1 }); });
      it.length = 0; it.push(...next); let y = 0, k = 0; it.forEach((x) => { if (x.y === null) { x.y = still ? y : Math.max(hNow, y) + lift + k++ * 0.85; } y += x.h; }); api.tall = y;
    },
    kick(f) { wv += f; },
    update(dt, press, still) {
      let y = 0, busy = false; const p = clamp(press + wob, -0.25, 1.25);
      wv += (-wob * 210 - wv * 13) * dt; wob += wv * dt; if (still || (Math.abs(wv) < 0.002 && Math.abs(wob) < 0.0005)) { wob = 0; wv = 0; } else busy = true;
      it.forEach((x) => { const s = 1 - p * x.sq; if (still) x.y = y; else if (x.y > y + 0.002) { x.v -= 15 * dt; x.y += x.v * dt; busy = true; if (x.y <= y) { x.y = y; wv += Math.min(3.4, -x.v * 0.55); x.v = 0; api.land?.(x); } } else { x.y = y; x.v = 0; } x.g.position.y = x.y; x.g.scale.set(1 + p * x.sq * 0.16, s, 1 + p * x.sq * 0.16); y += x.h * s; });
      hNow = y; for (let i = gone.length - 1; i >= 0; i--) { const q = gone[i]; q.t += dt * 3.2; if (q.t >= 1 || still) { root.remove(q.x.g); gone.splice(i, 1); } else { q.x.g.position.x = q.d * q.t * 3.2; q.x.g.position.y = q.x.y + q.t * 0.4; q.x.g.scale.setScalar(tiny(1 - q.t)); } busy = true; }
      return busy;
    },
  };
  return api;
}
// Crumbs that jump out of the crust.
function crumbs(root, n = 110) {
  const m = inst(flakeGeo(), M0.flake, [...Array(n)].map((_, i) => ({ p: [0, -9, 0], s: 0.0001, c: ['#f2ac42', '#d97f22', '#ffc765', '#fbe8bf'][i % 4] }))); m.castShadow = false; root.add(m);
  const P = [...Array(n)].map(() => ({ l: 0 })); let k = 0;
  return {
    burst(c, y, r = 1.05, f = 1) { for (let i = 0; i < c; i++) { const p = P[k++ % n], a = Math.random() * 6.283, s = (1 + Math.random() * 2.6) * f; Object.assign(p, { x: Math.cos(a) * r, y: y + (Math.random() - 0.5) * 0.25, z: Math.sin(a) * r, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.2 + Math.random() * 3 * f, l: 1, s: 0.012 + Math.random() * 0.03, a }); } },
    update(dt) { let busy = false; P.forEach((p, i) => { if (p.l <= 0) return; busy = true; p.vy -= 10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; p.l -= 0.12; } p.l -= dt * 0.55; tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.a + p.l * 9, p.l * 6, 0); tmp.scale.setScalar(tiny(p.s * clamp(p.l * 3, 0, 1))); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); if (busy) m.instanceMatrix.needsUpdate = true; return busy; },
  };
}
// A sheet of greaseproof paper with the name printed over it.
function paper(M, S = 3.4) {
  const g = new PlaneGeometry(S, S, 40, 40), p = g.attributes.position; g.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z)); p.setY(i, 0.004 + smooth(0.95, S / 2, r) * (0.03 + 0.14 * noise2(x * 1.6 + 4, z * 1.6 + 7)) + 0.02 * noise2(x * 6, z * 6) * smooth(0.8, 1.3, r)); } g.computeVertexNormals();
  const t = tex(1024, 1024, (c) => { c.fillStyle = '#fffaf3'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#d5286c'; c.font = '400 104px ' + FACE; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) c.fillText('रतजगा', q * 330 + (r % 2 ? 165 : 0) - 30, r * 165 + 24); });
  const m = new Mesh(g, std('#ffffff', 0.62, 0, { map: t, side: DoubleSide })); m.receiveShadow = true; m.castShadow = true; return m;
}
/* ---------- the burger you can press ---------- */

function heroView(M, el) {
  const g = new Group(), top = new Group(); g.add(top);
  const sh = paper(M, 2.75); sh.rotation.y = 0.5; g.add(sh);
  const P = pile(M, top), C = crumbs(top); let press = 0, last = +(el.dataset.crunch || 0), first = true, tilt = 0;
  P.set(['heel', 'sauce:mayo', 'lettuce', 'tomato', 'crisp', 'cheese', 'pickle', 'onion', 'sauce:smoky', 'crown'], reduce, 1.2);
  P.land = (x) => { if (x.kind === 'crisp') C.burst(26, 0.6, 1.05, 0.55); };
  return {
    group: g, raw: true, fov: 23, rot: 0.3, spin: 0.16, still: true, sun: [-2.8, 5.2, 3.4], cast: 2.6, live: true, envI: 0.72,
    fit(cam, a) { const w = 3.25, h = 2.72, t = Math.tan(MathUtils.degToRad(11.5)), d = Math.max(w / 2 / (t * a), h / 2 / t) + 0.9; cam.position.set(0, 0.98 + d * 0.27, d * 0.97); cam.lookAt(0, 0.88, 0); },
    update(t, dt, v, still) {
      const to = el.dataset.press === '1' ? 1 : 0; press = still ? to : ease(press, to, dt, to ? 22 : 9);
      const n = +(el.dataset.crunch || 0); if (n !== last) { last = n; if (!still) C.burst(38, 0.75); if (!to) P.kick(9); }
      const busy = P.update(dt, press, still); tilt = still ? 0 : Math.sin(t * 0.8) * 0.012; top.rotation.z = tilt; first = false;
      const c = still ? false : C.update(dt); return busy || c || Math.abs(press - to) > 0.004;
    },
  };
}
/* ---------- the kadhai: you fry one ---------- */

function fryView(M, el) {
  const g = new Group(), k = new Group(); g.add(k);
  // an iron kadhai with two loop handles, on a ring of flame
  const bowl = new Mesh(lathe([[0, -1.05], [0.8, -1.0], [1.5, -0.72], [1.95, -0.28], [2.18, 0.12], [2.22, 0.22], [2.34, 0.25], [2.34, 0.3], [2.18, 0.3], [2.1, 0.2], [1.86, -0.24], [1.42, -0.62], [0, -0.92]], 90), M.iron); k.add(bowl);
  [-1, 1].forEach((s) => { const h = new Mesh(new TorusGeometry(0.34, 0.06, 10, 30, 3.5), M.iron); h.position.set(s * 2.36, 0.3, 0); h.rotation.set(-0.45, 0, s > 0 ? -1.75 : 1.4); k.add(h); });
  const oilM = new MeshPhysicalMaterial({ color: '#a85206', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#a84a00', emissiveIntensity: 0.22, transparent: true, opacity: 0.88 });
  const og = new CircleGeometry(2.09, 72, 0, 6.2832), oil = new Mesh(new PlaneGeometry(4.2, 4.2, 70, 70), oilM); og.dispose(); oil.geometry.rotateX(-Math.PI / 2); oil.position.y = 0.14; k.add(oil);
  { // trim the square to a disc
    const p = oil.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(x, z) || 1, s = m / r * (2.08 / 2.1); p.setX(i, x * s); p.setZ(i, z * s); }
  }
  shade(k); oil.castShadow = false;
  // the piece
  const ge = pattyGeo({ R: 1.13, T: 0.46, seed: 2, amp: 0.2, fine: 0.09, f1: 3.0, f2: 7.5, wob: 0.09, detail: low ? 22 : 44 }), mat = crustMat(GOLD, 0.58, 0.22), piece = new Group(), body = new Mesh(ge, mat); body.castShadow = body.receiveShadow = true; piece.add(body); g.add(piece);
  // the jhara that lifts it
  const jh = new Group(), disc = new Mesh(new CylinderGeometry(1.24, 1.16, 0.05, 60), [M.steel, std('#cfd3d3', 0.3, 0.85, { map: tex(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#4a4340'; for (let r = 1; r < 7; r++) for (let i = 0; i < r * 7; i++) { const a = i / (r * 7) * 6.283; c.beginPath(); c.arc(128 + Math.cos(a) * r * 18, 128 + Math.sin(a) * r * 18, 4.4, 0, 7); c.fill(); } }) }), M.steel]); jh.add(disc, beam(V(1.15, 0, -0.1), V(4.6, 1.9, -1.1), 0.055, M.steel)); shade(jh); g.add(jh);
  // bubbles
  const N = low ? 150 : 420, bg = new SphereGeometry(1, 10, 8), bm = new MeshPhysicalMaterial({ color: '#fff0c8', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.62, emissive: '#ffb84a', emissiveIntensity: 0.75 }), bub = new InstancedMesh(bg, bm, N); bub.frustumCulled = false; g.add(bub);
  const B = [...Array(N)].map((_, i) => ({ t: hash2(i, 1), sp: 0.9 + hash2(i, 2) * 1.8, a: hash2(i, 3) * 6.283, r: 1.06 + Math.pow(hash2(i, 4), 2.4) * 0.8, s: 0.02 + Math.pow(hash2(i, 5), 2) * 0.075 }));
  const steam = []; if (!low) { const st = tex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }); for (let i = 0; i < 9; i++) { const s = new Sprite(new SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); s.userData.o = i / 9; steam.push(s); g.add(s); } }
  let lift = 1, act = 0, spin = 0.2, C = crumbs(g, 60), was = 'idle';
  return {
    group: g, raw: true, fov: 25, rot: 0, spin: 0, clamp: 0.5, still: true, sun: [-3, 6, 2.6], cast: 3.4, live: true, envI: 0.7,
    fit(cam, a) { const w = 5.62, h = 4.1, t = Math.tan(MathUtils.degToRad(12.5)), d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, d * 0.62 + 0.4, d * 0.8); cam.lookAt(0, 0.4, 0); },
    update(t, dt, v, still) {
      const st = el.dataset.state || 'idle', cook = +(el.dataset.cook || 0), inn = st === 'in', out = st === 'out'; mat.userData.cook.value = cook;
      if (st !== was) { if (st === 'in') act = 1.4; if (was === 'in' && !still) { v.key.shadow.needsUpdate = true; C.burst(24, 1.5, 0.9, 0.5); } was = st; }
      lift = still ? (inn ? 0 : 1) : ease(lift, inn ? 0 : 1, dt, inn ? 9 : 5);
      const wet = inn ? clamp(1.25 - cook * 0.72, 0.16, 1) : 0; act = still ? wet : ease(act, wet, dt, 2.5);
      const bob = still ? 0 : Math.sin(t * 5) * 0.018 * act; if (!still && !inn) spin += dt * 0.35; else if (!still) spin += dt * 0.12 * act;
      piece.position.y = lerp(-0.12 + bob, 1.05, lift); piece.rotation.set(lerp(Math.sin(t * 3.1) * 0.02 * act, 0.32, lift), spin, 0);
      jh.position.set(lerp(0.4, 0, lift), lerp(-0.5, 0.92, lift), 0); jh.rotation.x = lerp(0, 0.32, lift); jh.visible = lift > 0.05 || out;
      const p = oil.geometry.attributes.position; if (!still) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, (0.009 + 0.02 * act) * (Math.sin(x * 7 + t * 5) + Math.sin(z * 8 - t * 6.1) + Math.sin(r * 11 - t * 9)) * smooth(2.08, 1.7, r)); } p.needsUpdate = true; oil.geometry.computeVertexNormals(); }
      B.forEach((b, i) => { if (!still) { b.t += dt * b.sp; if (b.t > 1) { b.t -= 1; b.a = Math.random() * 6.283; } } const on = i / N < act, s = on ? b.s * Math.sin(Math.min(1, b.t) * 2.6) : 0, r = b.r + b.t * 0.12; tmp.position.set(Math.cos(b.a) * r, 0.16 + s * 0.3, Math.sin(b.a) * r); tmp.scale.set(tiny(s), tiny(s * 0.75), tiny(s)); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); }); tmp.scale.setScalar(1); bub.instanceMatrix.needsUpdate = true;
      const hot = inn ? act * 0.5 : out ? 0.55 : 0; steam.forEach((s, i) => { const u = (t * 0.32 + s.userData.o) % 1; s.position.set(Math.sin(i * 2.4 + t * 0.4) * 0.7, 1.1 + u * 1.9, Math.cos(i * 2.4) * 0.5); s.scale.setScalar(0.7 + u * 1.5); s.material.opacity = still ? 0 : hot * Math.sin(u * 3.14); });
      const c = still ? false : C.update(dt); return !still || c;
    },
  };
}
/* ---------- the pile you build, beside a school ruler ---------- */

function buildView(M, el) {
  const g = new Group(), top = new Group(); g.add(top);
  const pl = new Mesh(lathe([[0, 0], [1.3, 0], [1.34, 0.02], [1.62, 0.1], [1.66, 0.13], [1.62, 0.14], [1.32, 0.05], [0, 0.04]], 80), M.white); pl.receiveShadow = true; top.position.y = 0.045; g.add(pl);
  // school rulers of 15, 20, 25 ... cm: the shortest one that is taller than the burger
  const RU = {}, rg = new Group(); g.add(rg); let rl = 15;
  const ruler = (n) => (RU[n] ||= (() => {
    const t = tex(160, n * 64 + 32, (c, w, h) => { c.fillStyle = '#f2b43f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(150,80,10,.10)'; c.fillRect(hash2(i, 1) * w, 0, 1 + hash2(i, 2) * 5, h); } c.fillStyle = '#3a0c26'; for (let m = 0; m <= n * 10; m++) c.fillRect(0, h - m * 6.4 - (m % 10 ? 1 : 2), m % 10 ? (m % 5 ? 22 : 36) : 56, m % 10 ? 2 : 4); c.font = '800 46px ' + BODY; c.textBaseline = 'middle'; for (let i = 1; i <= n; i++) c.fillText(String(i), 70, h - i * 64 + (i === n ? 4 : 0)); });
    const L = (n + 0.5) / CM, m = new Mesh(new BoxGeometry(0.42, L, 0.05), [M.wood, M.wood, M.wood, M.wood, std('#ffffff', 0.45, 0, { map: t }), M.wood]); m.position.set(1.72, L / 2 + 0.045, 0.25); m.rotation.y = -0.16; m.castShadow = true; rg.add(m); return m;
  })());
  const mk = new Mesh(new BoxGeometry(1.1, 0.018, 0.02), std('#d5286c', 0.5)); mk.position.set(1.28, 1, 0.42); rg.add(mk);
  const P = pile(M, top), C = crumbs(top, 70); let key = null, press = 0, seen = 2.85, last = +(el.dataset.crunch || 0);
  P.land = (x) => { if (/crisp|aloo|paneer/.test(x.kind)) C.burst(16, x.y + 0.2, 1.05, 0.5); };
  const cam0 = { d: 9, a: 1 };
  const place = (cam) => { const h = seen + 0.22, t = Math.tan(MathUtils.degToRad(12)), d = Math.max(4.1 / 2 / (t * cam0.a), h / 2 / t * 1.08) + 1; cam.position.set(0.22, h * 0.5 + d * 0.13, d); cam.lookAt(0.22, h * 0.485, 0); cam.updateProjectionMatrix(); };
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, sun: [-2.8, 6, 3.6], cast: 4.2, live: true, envI: 0.72,
    fit(cam, a) { cam0.a = a; place(cam); },
    update(t, dt, v, still) {
      const s = el.dataset.items || ''; let busy = false; if (s !== key) { const f = key === null; key = s; P.set(s.split(','), still || f, 1.1); busy = true; }
      const to = el.dataset.press === '1' ? 1 : 0; press = still ? to : ease(press, to, dt, to ? 20 : 8); const n = +(el.dataset.crunch || 0); if (n !== last) { last = n; if (!still) C.burst(30, P.height * 0.4); }
      if (P.update(dt, press, still)) busy = true; if (!still && C.update(dt)) busy = true;
      const cm = P.tall * CM; rl = Math.max(15, Math.ceil((cm + 0.4) / 5) * 5); ruler(rl); Object.entries(RU).forEach(([n, m]) => { m.visible = +n === rl; }); const want = (rl + 0.5) / CM, was = seen; seen = still ? want : ease(seen, want, dt, 3.5); if (Math.abs(seen - was) > 1e-5) { place(v.camera); busy = true; }
      top.rotation.y = v.rot; v.pivot.rotation.y = 0; if (!still) v.rot += dt * 0.12; mk.position.y = still ? P.height + 0.045 : ease(mk.position.y, P.height + 0.045, dt, 9);
      return busy || Math.abs(press - to) > 0.004;
    },
  };
}
/* ---------- the clock: a bun for a dial and eight plates around it ---------- */

function fries(M) {
  const g = new Group(), R = rng(6), l = []; const s = new Mesh(new CylinderGeometry(0.4, 0.3, 0.72, 4, 1, true), std('#d5286c', 0.6, 0, { side: DoubleSide })); s.rotation.y = Math.PI / 4; s.scale.z = 0.62; s.position.y = 0.36; const o = new Group(); o.add(s); g.add(o);
  for (let i = 0; i < 34; i++) l.push({ p: [(R() - 0.5) * 0.46, 0.55 + R() * 0.28, (R() - 0.5) * 0.24], r: [(R() - 0.5) * 0.35, R() * 3, (R() - 0.5) * 0.5], s: [0.062, 0.75 + R() * 0.25, 0.062], c: tint(['#ffc94a', '#f4ae2e', '#ffd873'][(R() * 3) | 0], 0.06, R) }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.55), l)); return g;
}
function chai(M, c = '#b9713a', h = 0.6, foam) {
  const g = new Group(), gl = new Mesh(lathe([[0, 0], [0.19, 0], [0.2, 0.06], [0.24, h], [0.225, h], [0.185, 0.07], [0, 0.06]], 12), M.glass), liq = cyl(0.218, 0.18, h * 0.82, std(c, 0.2), 0, 0.05 + h * 0.41, 0, 24); g.add(liq); if (foam) g.add(cyl(0.225, 0.22, 0.1, std('#f7e3c4', 0.7), 0, h * 0.86, 0, 24), beam(V(0.05, h * 0.5, 0), V(0.2, h + 0.35, 0.05), 0.025, std('#d5286c', 0.4))); g.add(gl); return g;
}
const HOURS = [ // one plate for every three hours, from midnight
  ['heel', 'sauce:chilli', 'noodle', 'cheese', 'mirchi', 'crown'], 'fries+chai', ['heel', 'sauce:mayo', 'cheese', 'egg', 'crown', '+chai'], ['heel', 'sauce:chutney', 'lettuce', 'paneer', 'onion', 'crown', '+cold'],
  ['heel', 'sauce:mayo', 'lettuce', 'crisp', 'cheese', 'crisp', 'cheese', 'slaw', 'crown'], ['heel', 'sauce:chutney', 'aloo', 'tomato', 'onion', 'crown', '+chai'], ['heel', 'sauce:mayo', 'lettuce', 'crisp', 'cheese', 'pickle', 'sauce:smoky', 'crown', '+fries'], ['heel', 'mutton', 'cheese', 'mutton', 'cheese', 'onion', 'sauce:smoky', 'crown', '+fries'],
];
function clockView(M, el) {
  const g = new Group(), w = new Group(); g.add(w);
  const top = new Mesh(new CylinderGeometry(3.95, 3.95, 0.16, 120), [std('#7a1d4e', 0.4), std('#ffffff', 0.42, 0, { map: tex(1024, 1024, (c) => { c.fillStyle = '#8f2159'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.strokeStyle = '#ffd6e6'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 500, 0, 7); c.stroke(); c.fillStyle = '#ffd6e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 38px ' + FACE; for (let h = 0; h < 24; h++) { c.save(); c.rotate(-h / 24 * 6.28319); c.translate(0, 192); if (h % 3 === 0) c.fillText(String(h % 12 || 12), 0, 0); else { c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); } c.restore(); } }) }), M.beet]); top.position.y = -0.08; w.add(top); top.rotation.y = -Math.PI / 2;
  // the dial: 24 sesame seeds
  const dial = new Group(); dial.add(new Mesh(crownGeo(), M.bun), seeds(24, 3, true)); dial.scale.set(1.12, 1.0, 1.12); w.add(dial);
  const spots = HOURS.map((h, i) => {
    const o = new Group(), a = -((i * 3 + 1.5) / 24) * 6.28319; o.position.set(Math.sin(-a) * 2.86, 0, Math.cos(a) * 2.86); o.rotation.y = -a;
    const pl = new Mesh(lathe([[0, 0], [0.7, 0], [0.86, 0.05], [0.9, 0.075], [0.86, 0.085], [0.68, 0.03], [0, 0.03]], 60), M.white); o.add(pl); const inner = new Group(); inner.position.y = 0.03; o.add(inner);
    const side = Array.isArray(h) ? h.filter((x) => x[0] === '+') : ['+fries', '+chai'], layers = Array.isArray(h) ? h.filter((x) => x[0] !== '+') : [];
    if (layers.length) { const b = new Group(); let y = 0; layers.forEach((k, j) => { const L = layer(M, drape(layers, j), 1); L.g.position.y = y; if (k !== 'paneer') L.g.rotation.y = j * 1.7 + i; b.add(L.g); y += L.h; }); const s = side.length ? 0.5 : 0.56; b.scale.setScalar(s); b.position.x = side.length ? -0.2 : 0; inner.add(b); }
    side.forEach((x, j) => { const p = x === '+fries' ? fries(M) : x === '+chai' ? chai(M) : chai(M, '#8a5a36', 0.8, true); p.scale.setScalar(x === '+fries' ? 0.86 : 0.85); p.position.set(layers.length ? 0.5 : j ? 0.38 : -0.22, 0, layers.length ? -0.12 : j * 0.15); inner.add(p); });
    w.add(o); return { o, inner };
  });
  shade(g); const lamp = new PointLight('#ffd9ac', 0, 9, 1.4); lamp.position.set(0.6, 2.9, 4.6); g.add(lamp);
  let ang = null; const warm = col('#ff9a52'), noon = col('#fff6e6'), moon = col('#8fa4ff');
  return {
    group: g, raw: true, fov: 25, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 6, 3], cast: 5, live: true, envI: 0.7,
    fit(cam, a) { const sm = a < 1.25, w0 = sm ? 4.7 : 8.6, h = sm ? 4.4 : 4.75, t = Math.tan(MathUtils.degToRad(12.5)), d = Math.max(w0 / 2 / (t * a), h / 2 / t); const z = sm ? 1.35 : 0.8; cam.position.set(0, d * 0.5 + 0.3, d * 0.86 + z); cam.lookAt(0, sm ? 0.3 : 0.36, z); },
    update(t, dt, v, still) {
      const m = +(el.dataset.min || 0), h = m / 60, to = -(m / 1440) * 6.28319; if (ang === null || still) ang = to; let d = to - ang; d -= Math.round(d / 6.28319) * 6.28319; ang += d * Math.min(1, dt * 7); w.rotation.y = ang;
      const day = smooth(5.2, 7.6, h) * (1 - smooth(17.2, 19.4, h)), low2 = Math.max(0, 1 - Math.abs(h - 6.6) / 1.8, 1 - Math.abs(h - 17.9) / 1.9), sx = Math.cos((h - 6) / 12 * 3.1416);
      v.key.color.copy(moon).lerp(noon, day).lerp(warm, clamp(low2, 0, 1) * 0.75); v.key.intensity = lerp(1.1, 2.3, day); v.key.position.set(sx * 5, 5.4, 3.2); v.hemi.intensity = lerp(0.35, 0.65, day); v.scene.environmentIntensity = lerp(0.42, 0.74, day); lamp.intensity = lerp(17, 0, day);
      const f = m / 180 - 0.5; spots.forEach((s, i) => { let q = i - f; q -= Math.round(q / 8) * 8; const k = 1 + 0.34 * smooth(0.75, 0.1, Math.abs(q)); s.inner.scale.setScalar(k); });
      return Math.abs(d) > 0.002;
    },
  };
}

const BUILD = (M) => ({
  hero: (el) => heroView(M, el), fry: (el) => fryView(M, el), build: (el) => buildView(M, el), clock: (el) => clockView(M, el),
});
