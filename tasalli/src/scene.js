/*
 * Tasalli (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Every tube, bead, tree and window is made in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-name (hero, rack), data-tubes
 * (rack), data-spin (spin), data-beads / data-on (wires) or data-min /
 * data-floor (home).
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
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, Shape, Path, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, PointLight, MeshPhysicalMaterial,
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

const FACE = '"Laila", Georgia, serif';
const HAND = '"Kalam", cursive';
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
    ? Promise.all([document.fonts.load('700 64px "Laila"', 'Aत'), document.fonts.load('600 40px "Hind"', 'Aत'), document.fonts.load('400 60px "Kalam"', 'Aत')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A lab bench by a north window: one big soft panel, a strip on the other side.
function studioEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x8b8a9c, side: BackSide })));
  const panel = (w, h, pos, c, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 5, [-7, 7, 4], 0xffffff, 5.5);
  panel(9, 6, [2, 10, -1], 0xffffff, 2.2);
  panel(1.6, 8, [9, 3, 3], 0xf3ecff, 4.2);
  panel(8, 2.4, [0, 3, -10], 0xeaf0ff, 2.6);
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x8f8aa0 }));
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
  const hemi = new HemisphereLight(0xffffff, 0x8a80a0, model.hemi ?? 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, model.keyI ?? 2.1);
  const rim = new DirectionalLight(0xf0eaff, model.rimI ?? 1.5); rim.position.set(-3.5, 2.4, -4); scene.add(rim);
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
    grd.addColorStop(0, 'rgba(42,22,80,0.38)');
    grd.addColorStop(0.45, 'rgba(42,22,80,0.13)');
    grd.addColorStop(1, 'rgba(42,22,80,0)');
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

const BODY = '"Hind", system-ui, sans-serif';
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
    white: std('#f7f6fb', 0.42), enamel: new MeshPhysicalMaterial({ color: '#f4f2fa', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    steel: std('#d3d5dc', 0.26, 0.9), steelDk: std('#6d6f7c', 0.4, 0.8), dark: std('#2a2436', 0.6),
    leaf: std('#ffffff', 0.7, 0, { vertexColors: true }), bark: std('#6f5a49', 0.95),
    glass: new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.17, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02 }),
    glassIn: std('#dfe3f2', 0.1, 0, { transparent: true, opacity: 0.22, depthWrite: false, side: BackSide }),
  };
}
/* ---------- a blood tube: glass, cap, liquid that stays level, a label ---------- */

const CAP = { lav: '#7d59cf', gold: '#f0b021', grey: '#878e9d', blue: '#7fc4ee' };
const BLOOD = '#74101f', TOP = '#a52c3f';
const TR = 0.5, TL = 5.4, IR = 0.45; // outer radius, length to the rim, inner radius

// The cap: a ribbed skirt with a recessed top.
function capMesh(c) {
  const g = new Group(), m = new MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const geo = lathe([[0.5, -0.02], [0.61, 0], [0.635, 0.04], [0.65, 0.95], [0.63, 1.04], [0.58, 1.08], [0.4, 1.08], [0.36, 1.03], [0.34, 0.86], [0, 0.84]], 72), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { // ribs down the side
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.6 || y < 0.03 || y > 1) continue;
    const k = 1 + (Math.round(Math.atan2(z, x) / 6.28319 * 72) % 2 ? 0.022 : -0.012); p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals(); geo.rotateY(Math.PI); g.add(new Mesh(geo, m)); return g; // the seam faces away
}
// The label is a sheet wrapped round the glass. Text runs along the tube.
function wrapGeo(y0, y1, half, r = TR + 0.012, up = false) {
  const A = 40, B = 2, pos = [], uv = [], idx = [];
  for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) {
    const s = b / B, th = lerp(-half, half, a / A); pos.push(Math.sin(th) * r, lerp(y0, y1, s), Math.cos(th) * r); if (up) uv.push(a / A, s); else uv.push(s, 1 - a / A);
    if (a < A && b < B) { const i = b * (A + 1) + a; idx.push(i, i + 1, i + A + 2, i, i + A + 2, i + A + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bars(g, x, y, w, h, seed, vertical) {
  const R = rng(seed); let q = 0; g.fillStyle = '#241340'; const len = vertical ? h : w;
  while (q < len) { const t = 2 + ((R() * 3) | 0) * 2.4; if (vertical) g.fillRect(x, y + q, w, t); else g.fillRect(x + q, y, t, h); q += t + 2.5 + ((R() * 3) | 0) * 2.2; }
}
// Points spread evenly through the inside, to work out how high the liquid stands at any tilt.
const PTS = (() => { const R = rng(4), l = []; while (l.length < 1400) { const x = (R() * 2 - 1) * IR, z = (R() * 2 - 1) * IR, y = R() * (TL - 0.38); if (x * x + z * z > IR * IR) continue; if (y < IR && x * x + z * z + (y - IR) ** 2 > IR * IR) continue; l.push(V(x, y, z)); } return l; })();
const hs = new Float32Array(PTS.length);

/* A tube standing on y = 0 with its cap at the top. fill is 0 to 1.
   level(slosh) must run after the tube has moved: the liquid is cut by a flat world plane. */
function tube(M, { cap = 'lav', fill = 0.55, map = null, rim = true } = {}) {
  const g = new Group();
  const inner = lathe([[0, 0], ...Array.from({ length: 9 }, (_, i) => { const a = (i + 1) / 9 * Math.PI / 2; return [Math.sin(a) * IR, IR - Math.cos(a) * IR]; }), [IR, TL]], 48);
  { const p = inner.attributes.position, u = inner.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5, p.getY(i) / TL); }
  const plane = new Plane(V(0, -1, 0), 0);
  const body = new MeshPhysicalMaterial({ color: map ? '#ffffff' : BLOOD, map, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1, clippingPlanes: [plane] });
  const top = new MeshBasicMaterial({ color: TOP, side: BackSide, clippingPlanes: [plane] });
  const liq = new Group(); liq.add(new Mesh(inner, body), new Mesh(inner, top)); g.add(liq);
  const shell = lathe([[0, 0], ...Array.from({ length: 10 }, (_, i) => { const a = (i + 1) / 10 * Math.PI / 2; return [Math.sin(a) * TR, TR - Math.cos(a) * TR]; }), [TR, TL + 0.02]], 56); shell.translate(0, -0.05, 0);
  const s1 = new Mesh(shell, M.glassIn), s2 = new Mesh(shell, M.glass); s1.renderOrder = 1; s2.renderOrder = 3; g.add(s1, s2);
  if (rim) { // two soft window streaks on the glass
    const st = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    const a = new Mesh(wrapGeo(0.5, TL - 0.1, 0.05, TR + 0.02), st); a.rotation.y = -0.98; a.renderOrder = 4; const b = new Mesh(wrapGeo(0.7, TL - 0.3, 0.022, TR + 0.02), st.clone()); b.material.opacity = 0.3; b.rotation.y = 0.98; b.renderOrder = 4; g.add(a, b);
  }
  const c = capMesh(CAP[cap]); c.position.y = TL - 0.14; g.add(c); g.add(cyl(IR - 0.005, IR - 0.03, 0.42, std('#3a3148', 0.7), 0, TL - 0.17, 0, 40)); // the rubber stopper
  const w = new Vector3(), T = { g, liq, plane, fill, body, top, cap: c, h: null };
  T.level = (sx = 0, sz = 0) => {
    if (T.fill < 0.004) { liq.visible = false; return; } liq.visible = true;
    g.updateWorldMatrix(true, false); const e = g.matrixWorld.elements, n = V(sx, 1, sz).normalize();
    for (let i = 0; i < PTS.length; i++) { const p = PTS[i]; w.set(e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]); hs[i] = w.dot(n); }
    hs.sort(); const q = clamp(T.fill, 0, 1) * (hs.length - 1), i = Math.floor(q), h = lerp(hs[i], hs[Math.min(hs.length - 1, i + 1)], q - i);
    plane.normal.copy(n).negate(); plane.constant = h;
  };
  return T;
}
/* ---------- the tube with your name on it ---------- */

function heroView(M, el) {
  const g = new Group(), arm = new Group(); g.add(arm);
  const T = tube(M, { cap: 'lav', fill: 0.56 }); T.g.rotation.z = -Math.PI / 2; T.g.position.x = -3.2; arm.add(T.g);
  const c = document.createElement('canvas'); c.width = 1536; c.height = 640; const x = c.getContext('2d'), map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const lab = new Mesh(wrapGeo(1.42, 4.98, 1.0), std('#ffffff', 0.62, 0, { map })); lab.renderOrder = 2; T.g.add(lab);
  let shown = null;
  const paint = (n) => {
    x.fillStyle = '#fffefb'; x.fillRect(0, 0, 1536, 640); x.fillStyle = CAP.lav; x.fillRect(0, 0, 1536, 74);
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '700 48px ' + FACE; x.fillText('तसल्ली  Tasalli', 44, 42); x.textAlign = 'right'; x.font = '600 38px ' + BODY; x.fillText('Purple cap, whole blood', 1190, 42);
    x.textAlign = 'left'; x.fillStyle = '#6a5a8c'; x.font = '500 40px ' + BODY; x.fillText('Name', 44, 142);
    x.strokeStyle = '#c9bde6'; x.lineWidth = 4; x.beginPath(); x.moveTo(44, 392); x.lineTo(1190, 392); x.stroke();
    let f = 210; do { f -= 6; x.font = `400 ${f}px ${HAND}`; } while (x.measureText(n).width > 1120 && f > 60); x.fillStyle = '#26348f'; x.fillText(n, 50, 290);
    x.fillStyle = '#6a5a8c'; x.font = '500 40px ' + BODY; x.fillText('Written in front of you at', 44, 462); x.fillStyle = '#241340'; x.font = '600 58px ' + BODY; x.fillText(el.dataset.time || '', 520, 462);
    x.fillStyle = '#6a5a8c'; x.font = '500 36px ' + BODY; x.fillText('Sample label', 44, 560);
    bars(x, 1250, 110, 240, 480, 11, true); map.needsUpdate = true;
  };
  let tilt = 0, vt = 0, slosh = 0, vs = 0, want = 0, drag = null, wide = 1;
  el.dataset.drag = '';
  el.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, w: want }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (drag) { want = clamp(drag.w - (e.clientX - drag.x) * 0.0032, -0.26, 0.06); document.dispatchEvent(new Event('viewchange')); } });
  ['pointerup', 'pointercancel'].forEach((k) => el.addEventListener(k, () => { drag = null; }));
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 5, 5], envI: 0.95, keyI: 1.9,
    fit(cam, a) {
      const t = Math.tan(MathUtils.degToRad(11)); wide = a; const nar = a < 1.7;
      // on a phone the round end runs off the left edge, so the name stays big
      const tall = a < 1.2, w = tall ? 5.1 : nar ? 5.5 : 7.6, h = nar ? 2.7 : 2.55, d = Math.max(w / 2 / (t * a), h / 2 / t); const cx = nar ? 0.72 : 0.12;
      cam.position.set(cx, 0.2 * d, d); cam.lookAt(cx, 0, 0);
    },
    update(t, dt, v, still) {
      const n = el.dataset.name || ''; const key = n + el.dataset.time; if (key !== shown) { shown = key; paint(n); }
      if (!drag && !still) want += (0 - want) * Math.min(1, dt * 1.4);
      const goal = (wide < 1.2 ? 0.4 : wide < 1.7 ? 0.14 : 0.07) + want + (still || drag ? 0 : Math.sin(t * 0.85) * 0.085);
      if (still) { tilt = goal; vt = 0; } else { const a = (goal - tilt) * 42 - vt * 10; vt += a * dt; tilt += vt * dt; vs += (-slosh * 60 - vs * 2.6 - a * 0.09) * dt; slosh = clamp(slosh + vs * dt, -0.35, 0.35); }
      arm.rotation.z = tilt; T.level(slosh * 0.6, 0);
      return !!drag || Math.abs(vt) > 0.002;
    },
  };
}
/* ---------- the rack: one hole for each tube, in the order they are drawn ---------- */

function roundRect(w, h, r) { const s = new Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function rackView(M, el) {
  const g = new Group(), N = 5, P = 1.62, W = N * P + 0.7, D = 2.1;
  const plate = (y, holes) => { const s = roundRect(W, D, 0.34); if (holes) for (let i = 0; i < N; i++) { const h = new Path(); h.absarc((i - (N - 1) / 2) * P, 0, 0.57, 0, 6.2832, true); s.holes.push(h); } const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 36 }), M.enamel); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  g.add(plate(0.06, false), plate(1.5, true), plate(3.1, true));
  for (const s of [-1, 1]) for (const z of [-0.72, 0.72]) g.add(cyl(0.09, 0.09, 3.2, M.steel, s * (W / 2 - 0.28), 1.65, z, 20));
  const spots = Array.from({ length: N }, (_, i) => { const o = new Group(); o.position.x = (i - (N - 1) / 2) * P; g.add(o); return { o, key: '', T: null, drop: 1, out: 0, dead: [] }; });
  const floor = contactShadow(W * 1.12); floor.position.y = 0.0; floor.scale.y = 0.62; g.add(floor);
  const lab = (kind, codes, name) => tex(512, 768, (x, w, h) => {
    x.fillStyle = '#fffefb'; x.fillRect(0, 0, w, h); x.fillStyle = CAP[kind]; x.fillRect(0, 0, w, 60); x.fillStyle = '#26348f'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 104; do { f -= 4; x.font = `400 ${f}px ${HAND}`; } while (x.measureText(name).width > w - 200 && f > 30); x.fillText(name, w / 2, 140);
    x.fillStyle = '#241340'; const n = codes.length, fs = n > 4 ? 62 : 82; x.font = `600 ${fs}px ${BODY}`; codes.forEach((c, i) => x.fillText(c, w / 2, 256 + i * fs * 1.12)); bars(x, 70, h - 118, w - 140, 84, codes.join('').length * 7 + 3, false);
  });
  const make = (s, kind, codes, name) => {
    const T = tube(M, { cap: kind, fill: 0, rim: false }), m = new Mesh(wrapGeo(2.0 + 1.45, 5.05, 1.15, TR + 0.012, true), std('#ffffff', 0.62, 0, { map: lab(kind, codes, name) })); m.renderOrder = 2; T.g.add(m); T.lab = m; T.full = kind === 'gold' ? 0.62 : 0.5; T.g.position.y = 0.32; s.o.add(T.g); shade(T.cap); return T;
  };
  let raw = null; shade(g);
  return {
    group: g, raw: true, fov: 24, rot: -0.22, spin: 0, sway: 0.05, still: true, clamp: 0.7, sun: [-3.4, 8, 5], cast: 6, live: true, envI: 0.85,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(12)), w = 10.1, h = 8.4, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, 3.2 + d * 0.27, d * 0.965); cam.lookAt(0, 3.18, 0); },
    update(t, dt, v, still) {
      const key = (el.dataset.tubes || '[]') + el.dataset.name; let busy = false;
      if (key !== raw) {
        raw = key; const list = JSON.parse(el.dataset.tubes || '[]'), nm = el.dataset.name || '';
        spots.forEach((s, i) => {
          const q = list[i], k = q ? q.k + q.c.join() + nm : ''; if (k === s.key) return; s.key = k;
          if (s.T && q && s.T.kind === q.k) { s.T.lab.material.map.dispose(); s.T.lab.material.map = lab(q.k, q.c, nm); s.T.full = q.k === 'gold' ? 0.62 : 0.5; return; }
          if (s.T) s.dead.push(s.T); s.T = null; if (q) { s.T = make(s, q.k, q.c, nm); s.T.kind = q.k; s.drop = still ? 1 : -0.08 * i; }
        });
      }
      spots.forEach((s) => {
        if (s.T) { if (s.drop < 1) { s.drop = Math.min(1, s.drop + dt * 1.7); busy = true; } const k = clamp(s.drop / 0.6, 0, 1); s.T.g.position.y = 0.32 + (1 - backOut(k) * 0.999) * 3.4; const f = s.T.full * smooth(0.5, 1, s.drop); s.T.fill = f; s.T.level(); s.T.g.scale.setScalar(tiny(smooth(-0.05, 0.12, s.drop))); }
        s.dead = s.dead.filter((T) => { T.out = (T.out || 0) + dt * 3; if (T.out >= 1 || still) { s.o.remove(T.g); return false; } T.g.position.y = 0.32 + T.out * 3.2; T.g.scale.setScalar(tiny(1 - T.out)); T.level(); busy = true; return true; });
      });
      return busy;
    },
  };
}
/* ---------- the centrifuge, and what it does to the gold-cap tube ---------- */

function layerTex() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 512; const x = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  const A = [col('#7c1424'), col('#4f0915'), col('#f3efe2'), col('#f2b52c')].map((k) => k.getHexString ? k : k);
  t.paint = (p) => { // y runs from the bottom of the tube; the liquid fills 0 to F
    const F = 0.86, s = smooth(0.12, 0.96, p), gelY = lerp(0.075, 0.44, smooth(0.35, 0.85, p)), gelH = 0.075, soft = lerp(0.3, 0.012, s), out = col('#000');
    for (let i = 0; i < 512; i++) {
      const y = (1 - i / 511) / F; const up = smooth(gelY + gelH / 2 - soft * 0.5, gelY + gelH / 2 + soft, y) * s;
      out.copy(A[0]).lerp(A[1], (1 - smooth(0, gelY + 0.02, y)) * s).lerp(A[3], up); const ge = smooth(gelY - gelH / 2 - 0.008, gelY - gelH / 2 + 0.004, y) * (1 - smooth(gelY + gelH / 2 - 0.004, gelY + gelH / 2 + 0.008, y)); out.lerp(A[2], ge);
      x.fillStyle = '#' + out.getHexString(); x.fillRect(0, i, 8, 1);
    }
    t.needsUpdate = true;
  };
  t.paint(0); return t;
}
function spinView(M, el) {
  const g = new Group(), mac = new Group(), rotor = new Group(); g.add(mac);
  // the drum, open at the top, with its lid tipped back
  const shellM = new MeshPhysicalMaterial({ color: '#efeaf9', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 }), well = std('#4a3f63', 0.5, 0.5, { side: DoubleSide });
  mac.add(new Mesh(lathe([[0, 0], [2.5, 0], [2.66, 0.12], [2.7, 0.4], [2.62, 1.9], [2.5, 2.12], [2.3, 2.2], [2.12, 2.16], [2.08, 2.0]], 80), shellM), new Mesh(lathe([[2.08, 2.05], [2.04, 0.5], [0, 0.4]], 64), well));
  const lid = new Group(); lid.position.set(0, 2.2, -2.35); const ld = new Mesh(lathe([[0, 0.42], [1.4, 0.36], [2.3, 0.1], [2.42, 0], [2.36, -0.04], [2.2, 0.02], [1.3, 0.26], [0, 0.32]], 72), shellM); ld.position.z = 2.35; lid.add(ld); lid.rotation.x = -1.32; mac.add(lid);
  const lampM = std('#6bd08f', 0.4, 0, { emissive: '#4fd07f', emissiveIntensity: 0.4 }); const lamp = ball(0.11, lampM, 0.62, 1.0, 2.64, 16); const dial = new Mesh(new CylinderGeometry(0.34, 0.36, 0.2, 40), std('#7d59cf', 0.4)); dial.rotation.x = Math.PI / 2; dial.position.set(-0.3, 1.02, 2.66); const mark = box(0.05, 0.24, 0.04, M.white, -0.3, 1.14, 2.78); mac.add(lamp, dial, mark);
  rotor.position.y = 1.42; mac.add(rotor); rotor.add(new Mesh(lathe([[0, 0.34], [0.3, 0.34], [0.42, 0.24], [0.5, 0.05], [1.5, -0.16], [1.72, -0.3], [1.6, -0.5], [0, -0.5]], 60), M.steelDk), cyl(0.2, 0.26, 0.26, M.steel, 0, 0.44, 0, 28));
  const caps = [], sl = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28319, o = new Group(); o.rotation.y = a; const T = capMesh(i % 4 === 2 ? CAP.blue : CAP.gold); T.scale.setScalar(0.42); T.position.set(0, 0.12, 1.22); T.rotation.x = 0.62; o.add(T); const s = cyl(0.27, 0.27, 0.5, M.steel, 0, -0.05, 1.12, 24); s.rotation.x = 0.62; o.add(s); rotor.add(o); caps.push(T); }
  const blur = new Mesh(new RingGeometry(0.86, 1.62, 72), new MeshBasicMaterial({ color: '#f0b021', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide })); blur.rotation.x = -Math.PI / 2; blur.position.y = 1.86; mac.add(blur);
  // the tube we watch
  const map = layerTex(), T = tube(M, { cap: 'gold', fill: 0.86, map }); T.body.emissive = col('#ffffff'); T.body.emissiveMap = map; T.body.emissiveIntensity = 0.22; const hold = new Group(); hold.add(T.g); g.add(hold);
  const foot = new Mesh(lathe([[0, 0], [0.95, 0], [1.0, 0.06], [0.96, 0.16], [0.68, 0.24], [0.62, 0.62], [0.53, 0.62], [0.52, 0.2], [0, 0.18]], 64), shellM); hold.add(foot); T.g.position.y = 0.24;
  const glow = new PointLight('#ffc24a', 0, 9, 1.6); glow.position.set(0.4, 4.4, 1.6); hold.add(glow);
  const sh1 = contactShadow(8.4), sh2 = contactShadow(3.4); mac.add(sh1); hold.add(sh2);
  shade(mac); ld.receiveShadow = false; let p = 0, sp = 0, painted = -1, fr = 0;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 7, 5], cast: 6, live: true, envI: 0.55, keyI: 2.0, rimI: 2.2, hemi: 0.35,
    fit(cam, a) {
      const nar = a < 1.15, t = Math.tan(MathUtils.degToRad(12)); if (nar) { hold.position.set(-1.45, 0, 2.6); mac.position.set(1.5, 0, -1.6); } else { hold.position.set(-2.7, 0, 1.6); mac.position.set(1.75, 0, -0.5); }
      const w = nar ? 6.7 : 9.6, h = 8.1, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(nar ? -0.1 : 0, 3.0 + d * 0.26, d * 0.97 + 1); cam.lookAt(nar ? 0 : -0.1, 2.85, 0);
    },
    update(t, dt, v, still) {
      const run = el.dataset.spin === '1', to = +(el.dataset.done || 0); // done: 0 to 1, set by ui.js
      p = still ? to : ease(p, to, dt, 9); sp = still ? 0 : ease(sp, run ? 24 : 0, dt, run ? 1.3 : 1.7); rotor.rotation.y += sp * dt; const f = smooth(7, 20, sp);
      blur.material.opacity = f * 0.55; caps.forEach((c) => { c.visible = f < 0.75 || fr % 2 === 0; }); fr++; mac.position.y = f ? Math.sin(t * 60) * 0.006 * f : 0;
      lampM.emissive.set(run ? '#ffb02e' : '#4fd07f'); lampM.color.set(run ? '#ffb02e' : '#6bd08f'); lampM.emissiveIntensity = 0.7;
      if (Math.abs(p - painted) > 0.002) { painted = p; map.paint(p); T.top.color.set(TOP).lerp(col('#ffd36a'), smooth(0.4, 0.9, p)); } glow.intensity = smooth(0.4, 1, p) * 16; T.level();
      return run || sp > 0.05 || Math.abs(p - to) > 0.003;
    },
  };
}
/* ---------- the report as beads on wires ---------- */

function wiresView(M, el) {
  const S = JSON.parse(el.dataset.scale), N = S.length, g = new Group(), G = 1.34, X0 = -3.5, X1 = 3.5, H = N * G + 0.3, wood = std('#ffffff', 0.55, 0, { map: tex(256, 64, (c) => { c.fillStyle = '#e2ae6c'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(130,74,24,${0.04 + hash2(i, 2) * 0.13})`; c.fillRect(0, hash2(i, 5) * 64, 256, 0.6 + hash2(i, 9) * 1.6); } }) });
  const side = (x) => { const s = roundRect(0.5, H + 0.9, 0.2), m = new Mesh(new ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }), wood); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.12, uv.getX(i) * 0.9); m.position.set(x, 0, -0.3); return m; };
  const bar = (y) => { const m = box(X1 - X0 + 0.2, 0.36, 0.42, wood, 0, y, 0); return m; };
  g.add(side(X0 - 0.42), side(X1 + 0.42), bar(H / 2 + 0.2), bar(-H / 2 - 0.2));
  const okM = std('#5fb58a', 0.42), rows = S.map((s, i) => {
    const y = H / 2 - 0.15 - (i + 0.66) * G, o = new Group(); o.position.y = y; g.add(o); const w = cyl(0.045, 0.045, X1 - X0 + 0.5, M.steel, 0, 0, 0, 12); w.rotation.z = Math.PI / 2; o.add(w);
    const band = cyl(0.115, 0.115, 1, okM, 0, 0, 0, 24); band.rotation.z = Math.PI / 2; o.add(band);
    const strip = new Mesh(new PlaneGeometry(X1 - X0, 0.56), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false })); strip.position.set(0, 0.56, -0.18); o.add(strip);
    const bm = new MeshPhysicalMaterial({ color: '#f0b021', roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12 }), bead = new Mesh(lathe([[0.05, -0.27], [0.2, -0.26], [0.35, -0.14], [0.4, 0], [0.35, 0.14], [0.2, 0.26], [0.05, 0.27]], 44), bm); bead.rotation.z = Math.PI / 2; const bg = new Group(); bg.add(bead); o.add(bg);
    const old = new Mesh(lathe([[0.05, -0.09], [0.16, -0.08], [0.21, 0], [0.16, 0.08], [0.05, 0.09]], 28), std('#cfc7df', 0.5)); old.rotation.z = Math.PI / 2; o.add(old);
    return { s, y, o, band, strip, bg, bead, bm, old, x: null, lang: '' };
  });
  const at = (s, v) => lerp(X0 + 0.45, X1 - 0.45, clamp((v - s.min) / (s.max - s.min), 0, 1));
  shade(g); rows.forEach((r) => { r.strip.castShadow = r.strip.receiveShadow = false; });
  const inC = col('#f0b021'), outC = col('#e0573e'); let key = '';
  // pick the nearest wire and slide its bead
  let cam0 = null, dragR = null; const v3 = new Vector3();
  const where = (e) => { const b = el.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = 1 - (e.clientY - b.top) / b.height * 2; v3.set(nx, ny, 0.5).unproject(cam0).sub(cam0.position).normalize(); const d = -cam0.position.z / v3.z; return [cam0.position.x + v3.x * d, cam0.position.y + v3.y * d]; };
  const send = (i, x) => { const s = S[i], v = s.min + (s.max - s.min) * clamp((x - X0 - 0.45) / (X1 - X0 - 0.9), 0, 1); el.dispatchEvent(new CustomEvent('bead', { detail: { i, v } })); };
  el.addEventListener('pointerdown', (e) => { if (e.button || !cam0) return; const [x, y] = where(e); let b = 0, bd = 9; rows.forEach((r, i) => { const d = Math.abs(r.y + 0.12 - y); if (d < bd) { bd = d; b = i; } }); if (bd > 0.8) return; dragR = { i: b, x0: x, on: Math.abs(rows[b].x - x) < 0.75, far: rows[b].x - x }; el.dispatchEvent(new CustomEvent('wire', { detail: b })); if (dragR.on) el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (dragR && dragR.on) send(dragR.i, where(e)[0] + dragR.far); });
  ['pointerup', 'pointercancel'].forEach((k) => el.addEventListener(k, () => { dragR = null; }));
  el.dataset.drag = '';
  return {
    group: g, raw: true, fov: 16, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 5, 6], cast: 6.4, live: true, envI: 0.8,
    fit(cam, a) { cam0 = cam; const t = Math.tan(MathUtils.degToRad(8)), w = X1 - X0 + 1.75, h = H + 1.35, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, d * 0.1, d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); },
    update(t, dt, v, still) {
      const D = JSON.parse(el.dataset.beads), on = +el.dataset.on; let busy = false; const k = el.dataset.beads + on;
      rows.forEach((r, i) => {
        const d = D[i], id = d.n + d.r + (on === i); if (r.lang !== id) { r.lang = id; r.strip.material.map?.dispose(); r.strip.material.map = tex(1400, 112, (c, w, h) => { c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = on === i ? '#241340' : '#54467a'; c.font = `${on === i ? 700 : 600} 72px ${BODY}`; c.fillText(d.n, 4, 62); c.textAlign = 'right'; c.font = `500 60px ${BODY}`; c.fillStyle = '#1f6b47'; c.fillText(d.r, w - 4, 62); }); r.strip.material.needsUpdate = true; const a = at(r.s, d.lo), b = at(r.s, d.hi); r.band.scale.y = b - a; r.band.position.x = (a + b) / 2; }
        const x = at(r.s, d.v); if (r.x === null || still || (dragR && dragR.i === i)) r.x = x; r.x = ease(r.x, x, dt, 8); if (Math.abs(r.x - x) > 0.004) busy = true; r.bg.position.x = r.x; r.bead.rotation.x = r.x * 1.6; r.old.position.x = at(r.s, d.p); r.old.visible = Math.abs(r.old.position.x - r.x) > 0.5;
        r.bm.color.copy(d.v < d.lo || d.v > d.hi ? outC : inC); const z = on === i ? 1.22 : 1; const q = r.bg.scale.x; r.bg.scale.setScalar(still ? z : ease(q, z, dt, 10)); if (Math.abs(q - z) > 0.01) busy = true;
      });
      const c = k !== key; key = k; return busy || c;
    },
  };
}
/* ---------- the colony block: a home visit, by the hour and the floor ---------- */

function scooter(M) {
  const g = new Group(), c = std('#e8e3d4', 0.35, 0.1), blk = M.dark;
  const s = new Shape(); s.moveTo(-0.75, 0.42); s.lineTo(-0.7, 0.75); s.quadraticCurveTo(-0.4, 0.84, -0.05, 0.72); s.lineTo(0, 0.34); s.lineTo(0.42, 0.32); s.lineTo(0.62, 0.95); s.lineTo(0.72, 0.95); s.lineTo(0.58, 0.22); s.lineTo(-0.1, 0.2); s.lineTo(-0.35, 0.28); s.closePath();
  const b = new Mesh(new ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), c); b.position.z = -0.11; g.add(b);
  for (const x of [-0.55, 0.72]) { const w = new Mesh(new TorusGeometry(0.2, 0.06, 10, 24), blk); w.position.set(x, 0.26, 0); g.add(w); const hub = cyl(0.1, 0.1, 0.1, M.steel, x, 0.26, 0, 14); hub.rotation.x = Math.PI / 2; g.add(hub); }
  g.add(box(0.62, 0.09, 0.26, blk, -0.4, 0.86, 0), beam(V(0.7, 0.9, 0), V(0.62, 1.12, 0), 0.03, blk), beam(V(0.6, 1.14, -0.3), V(0.6, 1.14, 0.3), 0.022, blk), beam(V(0.72, 0.3, 0), V(0.68, 0.9, 0), 0.03, M.steelDk));
  const bx = box(0.46, 0.4, 0.46, M.white, -0.72, 1.12, 0); g.add(bx, box(0.47, 0.06, 0.47, std("#7d59cf", 0.5), -0.72, 1.24, 0));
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
  g.add(inst(blobGeo(2, 0.5, 2, 0.4), M.leaf, bl), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), lf));
  g.position.set(x, 0, z); return g;
}
function brickTex() {
  return tex(512, 512, (g) => { g.fillStyle = '#b39a84'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) { g.fillStyle = ['#a24a33', '#96412c', '#ae553b', '#8c3b28'][(hash2(r, c) * 4) | 0]; g.fillRect(c * 64 + (r % 2 ? 32 : 0) + 2, r * 32 + 2, 60, 28); } });
}

const FL = 1.62; // height of a floor
function jaali() { // a wall of round holes, the way the stairs of old colony blocks are lit
  const mk = (lit) => tex(256, 256, (c) => { c.fillStyle = lit ? '#000' : '#e7dcc6'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = lit ? '#fff' : '#3b2f3e'; c.beginPath(); c.arc(32 + i * 64, 32 + j * 64, 22, 0, 7); c.fill(); } });
  return [mk(false), mk(true)];
}
function homeView(M, el) {
  const g = new Group(), R = rng(21), brick = brickTex(); brick.wrapS = brick.wrapT = RepeatWrapping;
  const bmat = (rx, ry) => { const t = brick.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return std('#ffffff', 0.92, 0, { map: t }); };
  const cream = std('#e6d3a8', 0.9), chaj = std('#cdb98d', 0.9), pane = '#33404f';
  // ground: lawn, path, kerb, lane
  const lawn = std('#ffffff', 1, 0, { map: (() => { const t = canvasNoise(128, 150, 255, 7, 3); t.repeat.set(16, 3); return t; })() }); lawn.color.set('#86a35c');
  g.add(box(70, 0.2, 9, lawn, 0, -0.1, -0.5), box(2.0, 0.06, 4.1, std('#cdbfa6', 0.95), 0, 0.02, 2.2), box(70, 0.4, 5.4, std('#75727c', 0.95), 0, -0.29, 6.6));
  const kb = []; for (let i = 0; i < 70; i++) kb.push({ p: [-34.5 + i, 0.0, 3.98], s: [0.98, 0.26, 0.2], c: i % 2 ? '#f3efe4' : '#e3b62c' }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.85), kb));
  // the block: four floors, two flats on each, stairs in the middle
  const W = 11.6, H = FL * 4; g.add(box(W, H, 3, bmat(9, 5), 0, H / 2, -2.6), box(W + 0.3, 0.22, 3.4, cream, 0, H + 0.1, -2.6), box(W, 0.55, 0.14, cream, 0, H + 0.42, -1.12), box(0.14, 0.55, 3, cream, -W / 2 + 0.07, H + 0.42, -2.6), box(0.14, 0.55, 3, cream, W / 2 - 0.07, H + 0.42, -2.6));
  for (let f = 1; f < 4; f++) g.add(box(W + 0.12, 0.16, 0.2, cream, 0, f * FL, -1.08));
  const [ja, jl] = jaali(), warm = '#ffc56b', stairs = [], flats = [], others = [];
  g.add(box(1.9, H + 1.1, 1.1, cream, 0, (H + 1.1) / 2, -1.3), box(2.2, 0.16, 1.5, chaj, 0, H + 1.16, -1.3));
  for (let f = 0; f < 4; f++) {
    const m = std('#ffffff', 0.8, 0, { map: ja, emissive: warm, emissiveMap: jl, emissiveIntensity: 0 }); stairs.push({ m, k: 0 });
    if (f) { const j = new Mesh(new PlaneGeometry(1.3, 1.3), m); j.position.set(0, f * FL + FL / 2 - 0.02, -0.735); g.add(j); }
    else { m.map = null; m.emissiveMap = null; m.color.set('#4a3b46'); g.add(box(1.1, 1.38, 0.06, m, 0, 0.7, -0.74), box(1.7, 0.12, 0.9, chaj, 0, 1.52, -0.4)); }
    for (const s of [-1, 1]) {
      const y = f * FL, wm = std(pane, 0.25, 0.1, { emissive: warm, emissiveIntensity: 0 }), dm = std('#5a4a52', 0.8, 0, { emissive: warm, emissiveIntensity: 0 });
      // the balcony: a dark recess, a door, a parapet
      g.add(box(1.72, 1.32, 0.05, dm, s * 2.05, y + 0.78, -1.08), box(0.62, 1.12, 0.07, std(['#3f7d74', '#8a5a3c', '#4b6fa5', '#7a7f4a'][(R() * 4) | 0], 0.6), s * 1.62, y + 0.66, -1.04), box(1.92, 0.12, 0.95, cream, s * 2.05, y + 0.06, -0.68), box(1.92, 0.5, 0.09, f ? cream : bmat(1.4, 0.4), s * 2.05, y + 0.36, -0.24), box(0.09, 0.5, 0.86, cream, s * 3.0, y + 0.36, -0.66));
      // the window under its chajja
      g.add(box(1.75, 0.95, 0.08, std('#f4efe2', 0.7), s * 4.3, y + 0.92, -1.08), box(1.55, 0.78, 0.1, wm, s * 4.3, y + 0.92, -1.06), box(1.95, 0.09, 0.62, chaj, s * 4.3, y + 1.48, -0.82));
      for (const d of [-0.39, 0, 0.39]) g.add(box(0.045, 0.78, 0.04, M.white, s * 4.3 + d, y + 0.92, -0.99)); for (let q = 0; q < 5; q++) g.add(box(1.55, 0.02, 0.02, M.steelDk, s * 4.3, y + 0.62 + q * 0.15, -0.96));
      const F = { wm, dm, k: 0, s, f, r: R() }; if (s > 0) flats[f] = F; else others.push(F);
      // washing and pots
      if (R() < 0.75) for (let q = 0; q < 4; q++) g.add(box(0.26, 0.34 + R() * 0.14, 0.02, std(['#d5587a', '#4b79c4', '#f3efe4', '#e9a63a', '#57a08a'][(R() * 5) | 0], 0.9), s * (1.5 + q * 0.33), y + 1.12, -0.32)); else g.add(beam(V(s * 1.3, y + 1.3, -0.3), V(s * 2.8, y + 1.3, -0.3), 0.01, M.dark));
      if (R() < 0.8) for (let q = 0; q < 3; q++) { const px = s * (1.3 + R() * 1.5); g.add(cyl(0.09, 0.07, 0.16, std('#b5643c', 0.9), px, y + 0.69, -0.24, 12)); const b = new Mesh(blobGeo(2, 0.5, q + f, 0.45), M.leaf.clone()); b.material.color.set('#5f9440'); b.scale.setScalar(0.15); b.position.set(px, y + 0.87, -0.24); g.add(b); }
    }
  }
  for (const [x, c] of [[-3.8, '#2b2b32'], [-2.7, '#2b2b32'], [3.4, '#e9e6f2'], [4.5, '#2b2b32']]) { const t = new Mesh(lathe([[0, 0], [0.42, 0], [0.44, 0.1], [0.42, 0.26], [0.45, 0.32], [0.42, 0.38], [0.42, 0.62], [0.28, 0.76], [0.15, 0.8], [0, 0.8]], 28), std(c, 0.6)); t.position.set(x, H + 0.2, -2.4); g.add(t); }
  // hedge and trees
  const hb = []; for (const s of [-1, 1]) for (let i = 0; i < 70; i++) hb.push({ p: [s * (1.45 + i * 0.17), 0.26 + R() * 0.12, 3.35 + (R() - 0.5) * 0.24], s: 0.22 + R() * 0.12, r: [R() * 3, R() * 3, 0], c: tint('#4f8038', 0.1, R) }); g.add(inst(blobGeo(1, 0.5, 5, 0.4), M.leaf, hb));
  g.add(tree(M, R, -6.3, 1.9, 5.6, 1.9, '#5f8d3a'), tree(M, R, 7.0, 1.6, 6.2, 2.1, '#6b9440'), tree(M, R, 11.5, -1, 5.3, 2.2, '#5c8a3e'), tree(M, R, -11.5, -1, 5.4, 2.3, '#668f3c'));
  for (const s of [-1, 1]) g.add(box(7, FL * 4, 3, bmat(6, 5), s * 13.4, FL * 2 - 0.1, -8), box(7.2, 0.22, 3.2, cream, s * 13.4, FL * 4, -8));
  const sc = scooter(M); sc.scale.setScalar(0.92); sc.position.set(0.9, -0.06, 5.0); g.add(sc);
  const lampPost = new Group(); lampPost.add(cyl(0.05, 0.07, 4.6, M.steelDk, 0, 2.3, 0, 10), beam(V(0, 4.55, 0), V(0.7, 4.75, 0.1), 0.035, M.steelDk)); const bulbM = std('#fff6dc', 0.4, 0, { emissive: '#ffd894', emissiveIntensity: 0 }); lampPost.add(box(0.4, 0.07, 0.16, bulbM, 0.8, 4.72, 0.1)); lampPost.position.set(-7.9, 0, 3.7); g.add(lampPost);
  shade(g);
  const street = new PointLight('#ffcf8a', 0, 11, 1.5); street.position.set(-3.6, 4.4, 6.0); g.add(street); const flatL = new PointLight('#ffbf66', 0, 5, 1.6); g.add(flatL);
  const moon = col('#8f9fe6'), dawn = col('#ffb37d'), noon = col('#fff4df'); let went = -1, climb = 0, ride = 1;
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, clamp: 0.32, sun: [-4, 8, 7], cast: 9, live: true, envI: 0.7, fog: [0xdfe3ee, 40, 90],
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(11)), w = a < 1 ? 9.4 : a < 1.7 ? 12.5 : 14, h = 9.7, d = Math.max(w / 2 / (t * a), h / 2 / t), cx = a < 1 ? 1.6 : 0.4, cy = Math.max(3.4, d * t - 1.5); cam.position.set(cx - d * 0.13, 2.2 + d * 0.075, d); cam.lookAt(cx, cy - 0.0, 0); },
    update(t, dt, v, still) {
      const h = +(el.dataset.min || 420) / 60, fl = +el.dataset.floor, day = smooth(5.7, 7.6, h) * (1 - smooth(16.9, 18.4, h)), low2 = clamp(Math.max(1 - Math.abs(h - 6.9) / 1.6, 1 - Math.abs(h - 17.2) / 1.5), 0, 1), dark = 1 - day, sx = Math.cos((h - 6.2) / 11.4 * 3.1416);
      v.key.color.copy(moon).lerp(noon, day).lerp(dawn, low2 * 0.8); v.key.intensity = lerp(0.36, 2.4, Math.max(day, low2 * 0.5)); v.key.position.set(-sx * 7, 6.4, 7); v.hemi.intensity = lerp(0.3, 0.75, day); v.rim.intensity = lerp(0.35, 1.2, day); v.scene.environmentIntensity = lerp(0.22, 0.72, day);
      // winter mist hangs over the lane until about nine
      const mist = (1 - smooth(7.4, 9.6, h)) * smooth(4, 6, h); v.scene.fog.color.set(el.dataset.haze || '#dfe3ee'); const dd = v.camera.position.z; v.scene.fog.near = dd + lerp(6, -1, mist); v.scene.fog.far = dd + lerp(60, 19, mist);
      if (fl !== went) { if (went >= 0 && !still) { climb = 0; ride = 0; } else climb = 9; went = fl; }
      ride = Math.min(1, ride + dt * 0.85); climb = still ? 9 : Math.min(9, climb + dt * (ride > 0.7 ? 2.3 : 0)); sc.position.x = lerp(-9, 0.9, 1 - Math.pow(1 - ride, 3));
      stairs.forEach((s, i) => { const on = i <= fl && climb > i ? 1 : 0; s.k = still ? on : ease(s.k, on, dt, 9); s.m.emissive.set('#ff8f1f').lerp(col(warm), dark); s.m.emissiveIntensity = s.k * lerp(1.25, 2.6, dark) * (i ? 1 : 0.55); });
      flats.forEach((F, i) => { const on = i === fl && climb > fl + 0.8 ? 1 : 0; F.k = still ? on : ease(F.k, on, dt, 6); const n = F.r < 0.55 ? smooth(0.6, 0.95, dark) * 0.45 : 0; F.wm.emissiveIntensity = Math.max(F.k * lerp(1.5, 1.9, dark), n); F.dm.emissiveIntensity = Math.max(F.k * lerp(0.9, 1.1, dark), n * 0.5); if (i === fl) { flatL.position.set(3.0, fl * FL + 0.9, 0.5); flatL.intensity = F.k * lerp(3, 11, dark); } });
      others.forEach((F) => { const n = F.r < 0.6 ? smooth(0.6, 0.95, dark) * 0.5 : 0; F.wm.emissiveIntensity = n; F.dm.emissiveIntensity = n * 0.4; });
      const st = smooth(0.55, 0.95, dark); bulbM.emissiveIntensity = st * 3; street.intensity = st * 20;
      return ride < 1 || climb < 9;
    },
  };
}

const BUILD = (M) => ({
  hero: (el) => heroView(M, el), rack: (el) => rackView(M, el), spin: (el) => spinView(M, el), wires: (el) => wiresView(M, el), home: (el) => homeView(M, el),
});
