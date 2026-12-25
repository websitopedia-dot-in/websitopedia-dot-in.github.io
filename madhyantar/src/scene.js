/*
 * Madhyantar (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Everything is made in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-pick / data-out (room),
 * data-bad (chair), data-hold (heart) or data-at (film).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the loops; the scene then redraws only on
 * scroll, resize, drag or a control. Low-power devices get pixel ratio 1,
 * no antialiasing, no shadows and ~30 fps.
 *
 * Build: see README.md.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, RingGeometry, TubeGeometry, CatmullRomCurve3, Shape, Path, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  AdditiveBlending, NeutralToneMapping, PointLight, MeshPhysicalMaterial,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const FACE = '"Yatra One", Georgia, serif';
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
    ? Promise.all([document.fonts.load('400 64px "Yatra One"', 'Aम'), document.fonts.load('600 40px "Anek Devanagari"', 'Aम'), document.fonts.load('700 60px "Anek Devanagari"', 'Aम')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A basement room: daylight from the stairs on the left, tube lights overhead.
function studioEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x86978c, side: BackSide })));
  const panel = (w, h, pos, c, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 5, [-7, 7, 4], 0xffffff, 5.5);
  panel(9, 6, [2, 10, -1], 0xffffff, 2.2);
  panel(1.6, 8, [9, 3, 3], 0xfff0e4, 4.2);
  panel(8, 2.4, [0, 3, -10], 0xe6fff2, 2.6);
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x7d8f84 }));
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
  const hemi = new HemisphereLight(0xffffff, 0x6f8f80, model.hemi ?? 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, model.keyI ?? 2.1);
  const rim = new DirectionalLight(0xe8fff4, model.rimI ?? 1.5); rim.position.set(-3.5, 2.4, -4); scene.add(rim);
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
    grd.addColorStop(0, 'rgba(8,38,32,0.38)');
    grd.addColorStop(0.45, 'rgba(8,38,32,0.13)');
    grd.addColorStop(1, 'rgba(8,38,32,0)');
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

const BODY = '"Anek Devanagari", system-ui, sans-serif';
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

const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0) => { const o = new Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m); o.position.set(x, y, z); return o; };
function woodTex() { // beech: pale, with fine grain along the limb
  const t = tex(128, 256, (g) => { g.fillStyle = '#e3b98a'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(140,84,40,${0.03 + hash2(i, 3) * 0.1})`; g.fillRect(hash2(i, 7) * 128, 0, 0.8 + hash2(i, 1) * 1.8, 256); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function materials() {
  const velvet = new MeshPhysicalMaterial({ color: '#c2301f', roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new Color('#ff9a7a') });
  return {
    white: std('#f5f7f2', 0.45), steel: std('#d3d9d6', 0.26, 0.9), steelDk: std('#66736e', 0.4, 0.8), dark: std('#1c2b28', 0.55),
    iron: std('#24443d', 0.5, 0.35), velvet, wood: std('#ffffff', 0.5, 0, { map: woodTex() }), joint: std('#c98f5c', 0.5), pink: std('#f0b3ba', 0.7), red: std('#d23c25', 0.45),
    leaf: std('#5f9a4c', 0.65, 0, { side: DoubleSide }), glass: new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1 }),
  };
}
/* ---------- an old cinema seat: cast sides, velvet back, a pan that folds up ---------- */

const PAN = 0.92, STEP = 1.24; // height of the pan, distance between seats

function seatSide(M) { // cast iron stand with an armrest
  const g = new Group(), s = new Shape();
  s.moveTo(-0.34, 0); s.lineTo(0.36, 0); s.lineTo(0.3, 0.07); s.quadraticCurveTo(0.1, 0.12, 0.1, 0.4); s.quadraticCurveTo(0.12, 0.9, 0.4, 1.24); s.lineTo(0.4, 1.34); s.lineTo(-0.42, 1.34); s.quadraticCurveTo(-0.2, 0.8, -0.14, 0.4); s.quadraticCurveTo(-0.14, 0.12, -0.34, 0.07); s.closePath();
  const h = new Path(); h.moveTo(-0.12, 1.2); h.quadraticCurveTo(0.0, 0.95, -0.01, 0.72); h.quadraticCurveTo(0.08, 1.02, 0.2, 1.2); h.closePath(); s.holes.push(h);
  const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 14 }), M.iron); m.rotation.y = -Math.PI / 2; m.position.x = 0.025; g.add(m);
  g.add(rbox(0.15, 0.08, 0.86, 0.04, M.wood, 0, 1.38, 0.0));
  return g;
}
function seatBack(M, label) {
  const g = new Group(), s = new Shape(), w = 0.52;
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 1.12); s.quadraticCurveTo(w, 1.34, w - 0.2, 1.36); s.quadraticCurveTo(0, 1.46, -w + 0.2, 1.36); s.quadraticCurveTo(-w, 1.34, -w, 1.12); s.closePath();
  const shell = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 16 }), M.wood); shell.position.z = -0.1; g.add(shell);
  const c = new Mesh(new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 16 }), M.velvet); c.scale.set(0.86, 0.86, 1); c.position.set(0, 0.09, 0.05); g.add(c);
  for (const x of [-0.17, 0.17]) { const r = rbox(0.016, 0.96, 0.02, 0.008, std('#8f1f14', 0.9), x, 0.66, 0.2); g.add(r); } // stitched channels
  if (label) {
    const t = tex(128, 128, (k) => { k.fillStyle = '#f6efe0'; k.fillRect(0, 0, 128, 128); k.fillStyle = '#12362f'; k.font = '700 86px ' + BODY; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(label, 64, 71); });
    const d = new Mesh(CircleGeo(0.105), std('#ffffff', 0.5, 0, { map: t })); d.position.set(0, 1.17, 0.213); g.add(d); const ring = new Mesh(new TorusGeometry(0.107, 0.012, 8, 40), std('#caa25a', 0.3, 0.9)); ring.position.copy(d.position); g.add(ring);
  }
  g.rotation.x = -0.16; g.position.set(0, PAN + 0.02, -0.4); return g;
}
function seatPan(M) { // hinge at the back edge; rotation.x = 0 is down
  const h = new Group(); h.add(rbox(1.04, 0.1, 0.92, 0.05, M.wood, 0, -0.07, 0.46), rbox(0.98, 0.2, 0.9, 0.1, M.velvet, 0, 0.05, 0.47)); h.position.set(0, PAN, -0.36); return h;
}

/* ---------- a jointed wooden figure, the kind artists keep on a desk ---------- */

function limb(M, len, a, b, c) { // hangs down from its joint: a, b, c are the radii at the top, belly and end
  const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, r = t < 0.36 ? lerp(a, b, smooth(0, 0.36, t)) : lerp(b, c, smooth(0.36, 1, t)); p.push([r * Math.sqrt(Math.max(0, Math.min(1, t * 9, (1 - t) * 9))), -0.06 - t * (len - 0.12)]); }
  p[0][0] = 0; p[14][0] = 0; const g = lathe(p.reverse(), 28); return new Mesh(g, M.wood);
}
function figure(M) {
  const J = {}, node = (par, x, y, z, order = 'YXZ') => { const o = new Group(); o.position.set(x, y, z); o.rotation.order = order; par.add(o); return o; }, root = new Group(), jb = (par, r) => par.add(ball(r, M.joint, 0, 0, 0, 20));
  J.pelvis = node(root, 0, 0, 0); const pv = ball(0.27, M.wood, 0, 0.02, 0, 28); pv.scale.set(1.05, 0.72, 0.8); J.pelvis.add(pv);
  J.torso = node(J.pelvis, 0, 0.16, 0); jb(J.torso, 0.13);
  const belly = ball(0.25, M.wood, 0, 0.18, 0, 28); belly.scale.set(1, 0.8, 0.78); const chest = new Mesh(lathe([[0, -0.36], [0.16, -0.34], [0.26, -0.2], [0.34, 0.04], [0.33, 0.22], [0.22, 0.33], [0.1, 0.36], [0, 0.36]], 36), M.wood); chest.scale.set(1.08, 1, 0.7); chest.position.y = 0.67; J.torso.add(belly, chest);
  J.neck = node(J.torso, 0, 1.02, 0.01); J.neck.add(cyl(0.075, 0.085, 0.2, M.joint, 0, 0.06, 0, 20)); J.head = node(J.neck, 0, 0.17, 0.02);
  const hd = new Mesh(lathe([[0, 0], [0.09, 0.01], [0.15, 0.07], [0.195, 0.2], [0.21, 0.32], [0.18, 0.45], [0.1, 0.53], [0, 0.55]], 36), M.wood); hd.scale.z = 1.08; const nose = ball(0.036, M.wood, 0, 0.23, 0.205, 14); nose.scale.set(0.8, 1.5, 1); J.head.add(hd, nose);
  for (const [k, s] of [['L', 1], ['R', -1]]) { // the figure faces +z, so its left is +x
    const sh = J['arm' + k] = node(J.torso, s * 0.42, 0.86, 0); jb(sh, 0.115); sh.add(limb(M, 0.62, 0.09, 0.115, 0.07));
    const el = J['elb' + k] = node(sh, 0, -0.62, 0); jb(el, 0.078); el.add(limb(M, 0.56, 0.07, 0.088, 0.05)); const wr = J['hand' + k] = node(el, 0, -0.56, 0); jb(wr, 0.052);
    const pm = ball(0.085, M.wood, 0, -0.12, 0, 18); pm.scale.set(0.95, 1.25, 0.48); const fg = rbox(0.13, 0.17, 0.05, 0.025, M.wood, 0, -0.26, 0.012), th = rbox(0.04, 0.13, 0.042, 0.02, M.wood, -s * 0.085, -0.13, 0.03); th.rotation.z = -s * 0.5; wr.add(pm, fg, th);
    const hp = J['leg' + k] = node(J.pelvis, s * 0.19, -0.04, 0.02); jb(hp, 0.145); hp.add(limb(M, 0.92, 0.12, 0.165, 0.095));
    const kn = J['knee' + k] = node(hp, 0, -0.92, 0); jb(kn, 0.108); kn.add(limb(M, 0.86, 0.09, 0.122, 0.055)); const an = J['foot' + k] = node(kn, 0, -0.86, 0); jb(an, 0.066);
    const ft = ball(0.11, M.wood, 0, -0.06, 0.12, 24); ft.scale.set(0.9, 0.55, 2); an.add(ft);
  }
  return { root, J };
}
// Move every joint a little towards a pose: { joint: [x, y, z] } in radians.
function pose(F, P, k) { for (const n in P) { const r = F.J[n].rotation, p = P[n]; r.x += (p[0] - r.x) * k; r.y += ((p[1] || 0) - r.y) * k; r.z += ((p[2] || 0) - r.z) * k; } }
/* ---------- the basement room: street light on the stairs, a letter board, four seats ---------- */

const ITEMS = { blood: ['BLOOD TEST', 'खून की जाँच', 6], ecg: ['ECG', 'ईसीजी', 8], bp: ['BP CHECK', 'बीपी जाँच', 7], drop: ['SAMPLE DROP', 'सैंपल जमा', 2] };

function terrazzo() {
  const t = tex(512, 512, (g) => { g.fillStyle = '#d9e2d6'; g.fillRect(0, 0, 512, 512); const R = rng(8); for (let i = 0; i < 520; i++) { g.fillStyle = ['#8fb39b', '#e9a7ab', '#2f5a4f', '#f7f6ee', '#c9684f'][(R() * 5) | 0]; const x = R() * 512, y = R() * 512, r = 2 + R() * 7; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.047 + R() * 0.5, q = r * (0.6 + R() * 0.7); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.fillStyle = '#b9a25e'; g.fillRect(0, 0, 512, 3); g.fillRect(0, 0, 3, 512); });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function tiles(a, b) {
  const t = tex(256, 256, (g) => { g.fillStyle = b; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const c = col(a); c.offsetHSL(0, 0, (hash2(i, j) - 0.5) * 0.035); g.fillStyle = '#' + c.getHexString(); g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function palm(M, seed = 3, n = 11, h = 2.3) { // an areca palm in a white pot
  const g = new Group(), R = rng(seed); g.add(new Mesh(lathe([[0, 0], [0.26, 0], [0.38, 0.66], [0.41, 0.68], [0.41, 0.74], [0.35, 0.74], [0.34, 0.64], [0, 0.64]], 40), M.white), cyl(0.34, 0.34, 0.02, M.dark, 0, 0.66, 0, 24));
  const lf = []; for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), L = h * (0.75 + R() * 0.4), out = 0.5 + R() * 0.6, pts = []; for (let k = 0; k <= 5; k++) { const q = k / 5; pts.push(V(Math.cos(a) * out * q * q * 1.4, 0.66 + L * (q - 0.3 * q * q * q), Math.sin(a) * out * q * q * 1.4)); }
    const cv = new CatmullRomCurve3(pts); g.add(new Mesh(new TubeGeometry(cv, 14, 0.016, 6), std('#a8b45a', 0.7)));
    for (let k = 0; k < 13; k++) { const q = 0.36 + k / 13 * 0.63, p = cv.getPoint(q), d = cv.getTangent(q); for (const s of [-1, 1]) { const side = V(-d.z, 0, d.x).normalize().multiplyScalar(s), dir = d.clone().multiplyScalar(0.75).add(side).add(V(0, -0.22, 0)).normalize(), len = 0.5 * (1 - Math.abs(q - 0.62) * 1.3); lf.push([p, dir, len]); } }
  }
  const s = new Shape(); s.moveTo(0, -0.0); s.quadraticCurveTo(0.055, 0.35, 0, 1); s.quadraticCurveTo(-0.055, 0.35, 0, 0); const geo = new ExtrudeGeometry(s, { depth: 0.002, bevelEnabled: false, curveSegments: 5 }), m = new InstancedMesh(geo, M.leaf, lf.length), o = new Object3D();
  lf.forEach(([p, d, l], i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(UP, d); o.scale.set(1, l, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; g.add(m); return g;
}
// what sits on each seat once it is chosen
const PROP = {
  blood(M) { const g = new Group(); g.add(rbox(0.56, 0.08, 0.24, 0.03, M.white, 0, 0.05, 0), rbox(0.56, 0.05, 0.24, 0.02, M.white, 0, 0.24, 0)); for (const x of [-0.24, 0.24]) g.add(box(0.03, 0.2, 0.2, M.white, x, 0.15, 0)); ['#d23c25', '#8a63c9', '#8d979a'].forEach((c, i) => { const x = (i - 1) * 0.16; g.add(cyl(0.05, 0.05, 0.3, std('#7a1420', 0.2), x, 0.22, 0, 20), cyl(0.05, 0.05, 0.16, M.white, x, 0.4, 0, 20), cyl(0.064, 0.064, 0.13, std(c, 0.45), x, 0.51, 0, 20)); }); return g; },
  ecg(M) { const g = new Group(), t = tex(512, 128, (k) => paper(k, 512, 128, 26, 0, () => 0)), r = cyl(0.17, 0.17, 0.4, std('#fbdcdc', 0.8), 0, 0.17, 0, 36); r.rotation.z = Math.PI / 2; g.add(r); const c = cyl(0.05, 0.05, 0.41, M.dark, 0, 0.17, 0, 20); c.rotation.z = Math.PI / 2; g.add(c); const s = new Mesh(new PlaneGeometry(0.4, 0.62, 1, 12), std('#ffffff', 0.8, 0, { map: t, side: DoubleSide })), p = s.geometry.attributes.position, u = s.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { const q = 0.5 - p.getY(i) / 0.62; p.setXYZ(i, p.getX(i), 0.02 + 0.05 * Math.pow(q, 3), q * 0.52 + 0.02); u.setXY(i, q * 0.9, u.getX(i)); } s.geometry.computeVertexNormals(); g.add(s); return g; },
  bp(M) { const g = new Group(), cu = rbox(0.5, 0.3, 0.2, 0.1, std('#27566b', 0.85), -0.05, 0.16, 0); g.add(cu, rbox(0.1, 0.31, 0.21, 0.03, std('#1d4152', 0.9), 0.1, 0.16, 0)); const d = cyl(0.15, 0.15, 0.06, M.steel, 0.12, 0.42, 0.06, 36); d.rotation.x = Math.PI / 2 - 0.25; const f = new Mesh(CircleGeo(0.128), std('#fdfcf6', 0.5)); f.position.set(0.12, 0.428, 0.096); f.rotation.x = -0.25; const nd = box(0.012, 0.1, 0.006, M.red, 0.14, 0.46, 0.1); nd.rotation.z = -0.6; g.add(d, f, nd); g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0.1, 0.28, 0.08), V(0.32, 0.2, 0.16), V(0.36, 0.08, 0.22), V(0.24, 0.07, 0.3)]), 20, 0.016, 8), M.dark)); const b = ball(0.075, M.dark, 0.18, 0.075, 0.32, 20); b.scale.set(1.35, 1, 1); g.add(b); return g; },
  drop(M) { const g = new Group(); g.add(cyl(0.15, 0.13, 0.3, std('#f6f3e4', 0.35), 0, 0.15, 0, 36), cyl(0.165, 0.165, 0.09, M.red, 0, 0.345, 0, 36)); const l = new Mesh(new CylinderGeometry(0.147, 0.139, 0.16, 36, 1, true, -0.9, 1.8), std('#ffffff', 0.7)); l.position.y = 0.16; g.add(l); for (let i = 0; i < 3; i++) g.add(box(0.12, 0.008, 0.004, M.dark, 0, 0.11 + i * 0.045, 0.146)); return g; },
};

function roomView(M, el) {
  const g = new Group(), FZ = -1.55, wallM = std('#b9d8c1', 0.95), dado = tiles('#1f5a4e', '#123c34'); dado.repeat.set(14, 1.5);
  const fl = terrazzo(); fl.repeat.set(9, 5); const floor = new Mesh(new PlaneGeometry(26, 14), std('#ffffff', 0.32, 0, { map: fl })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 4); g.add(floor);
  g.add(box(26, 9, 0.2, wallM, 0, 4.5, FZ - 0.1), box(26, 1.62, 0.06, std('#ffffff', 0.22, 0, { map: dado }), 0, 0.81, FZ), box(26, 0.09, 0.12, M.red, 0, 1.66, FZ + 0.02));
  // the stairs run up along the wall to the street
  const st = new Group(), step = std('#cfd6cb', 0.7), nose = std('#d23c25', 0.6), n = 12, x0 = -2.95, tr = 0.42, rs = 0.33;
  for (let i = 0; i < n; i++) { const h = (i + 1) * rs, x = x0 - (i + 0.5) * tr; st.add(box(tr, h, 1.5, step, x, h / 2, FZ + 0.78), box(0.05, 0.05, 1.5, nose, x + tr / 2 - 0.02, h - 0.022, FZ + 0.785)); }
  const slope = Math.atan2(rs, tr), rail = (z) => { const a = V(x0 + 0.05, 1.1, z), b = V(x0 - n * tr, 1.1 + n * rs, z); st.add(beam(a, b, 0.045, M.steel, 14), beam(V(a.x, 0, z), a, 0.035, M.steel, 12)); for (let i = 2; i < n; i += 3) st.add(beam(V(x0 - (i + 0.5) * tr, (i + 1) * rs, z), V(x0 - (i + 0.5) * tr, 1.1 + (i + 0.5) * rs, z), 0.028, M.steel, 10)); }; rail(FZ + 1.46); void slope;
  g.add(st);
  // the board
  const bw = 5.3, bh = 2.62, bd = new Group(); bd.position.set(0.05, 4.15, FZ + 0.2); g.add(bd); bd.add(rbox(bw + 0.24, bh + 0.24, 0.3, 0.07, M.red)); const c = document.createElement('canvas'); c.width = 1590; c.height = 786; const k = c.getContext('2d'), map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const face = new Mesh(new PlaneGeometry(bw, bh), new MeshBasicMaterial({ map, toneMapped: false })); face.position.z = 0.16; bd.add(face); for (const s of [-1, 1]) bd.add(beam(V(s * 2, bh / 2, 0), V(s * 2, 4, 0), 0.03, M.steelDk));
  const draw = (keys, out) => {
    const gr = k.createLinearGradient(0, 0, 0, 786); gr.addColorStop(0, '#fffdf2'); gr.addColorStop(1, '#fbf1d8'); k.fillStyle = gr; k.fillRect(0, 0, 1590, 786); k.textBaseline = 'middle';
    k.fillStyle = '#d23c25'; k.textAlign = 'left'; k.font = '400 158px ' + FACE; k.fillText('मध्यांतर', 56, 112); k.textAlign = 'right'; k.fillStyle = '#12362f'; k.font = '700 84px ' + BODY; k.fillText(keys.length ? out : 'PICK A SEAT', 1534, 114);
    const on = ['blood', 'ecg', 'bp', 'drop'].filter((q) => keys.includes(q)), RH = Math.min(194, 582 / Math.max(1, on.length)), z = Math.min(1.12, RH / 142); k.fillStyle = 'rgba(18,54,47,0.28)'; for (let y = 204; y < 786; y += RH) k.fillRect(0, y, 1590, 5);
    on.forEach((q, i) => { const y = 204 + RH * (i + 0.55), I = ITEMS[q]; k.fillStyle = '#182420'; k.textAlign = 'left'; k.font = `700 ${112 * z}px ${BODY}`; k.fillText(I[0], 56, y); const w = k.measureText(I[0]).width; k.fillStyle = '#58716a'; k.font = `600 ${66 * z}px ${BODY}`; k.fillText(I[1], 56 + w + 36, y); k.fillStyle = '#d23c25'; k.textAlign = 'right'; k.font = `700 ${112 * z}px ${BODY}`; k.fillText(I[2] + ' MIN', 1534, y); });
    map.needsUpdate = true;
  };
  // the seats
  const X = (i) => (i - 1.5) * STEP + 0.05, seats = Object.keys(ITEMS).map((q, i) => { const s = new Group(); s.position.set(X(i), 0, 0.1); s.add(seatBack(M, String(i + 1))); const pan = seatPan(M); s.add(pan); const pr = PROP[q](M); pr.position.set(0, PAN + 0.15, 0.1); s.add(pr); g.add(s); return { q, pan, pr, a: -1.32, v: 0, up: 1 }; });
  for (let i = 0; i <= 4; i++) { const s = seatSide(M); s.position.set(X(i) - STEP / 2, 0, 0.1); g.add(s); }
  const pl = palm(M, 5, 12, 2.5); pl.position.set(3.75, 0, -0.35); g.add(pl);
  shade(g); face.castShadow = false;
  // daylight falling down the stairs, seen in the dusty air like a projector beam
  const beamT = tex(512, 512, (k) => { for (let i = 0; i < 34; i++) { const q = i / 33, a = lerp(0, 74, q), b = lerp(0, 150, q), sh = k.createLinearGradient(0, 0, 420, 512); sh.addColorStop(0, 'rgba(255,240,205,0.05)'); sh.addColorStop(0.55, 'rgba(255,240,205,0.032)'); sh.addColorStop(1, 'rgba(255,240,205,0.006)'); k.fillStyle = sh; k.beginPath(); k.moveTo(0, a * 0.6); k.lineTo(512, 300 + b); k.lineTo(512, 512); k.lineTo(140 + b * 0.8, 512); k.lineTo(0, 250 - a); k.fill(); } k.globalCompositeOperation = 'destination-in'; for (const [x0, y0, x1, y1] of [[200, 0, 505, 0], [0, 380, 0, 508]]) { const f = k.createLinearGradient(x0, y0, x1, y1); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = f; k.fillRect(0, 0, 512, 512); } });
  const beamM = new MeshBasicMaterial({ map: beamT, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), bm = new Mesh(new PlaneGeometry(9.2, 5.1), beamM); bm.position.set(-2.4, 2.5, 0.75); bm.renderOrder = 5; g.add(bm);
  const glow = new PointLight('#fff1cf', 9, 7, 1.6); glow.position.set(0, 4.1, 0.9); g.add(glow);
  let shown = null;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, clamp: 0.12, sun: [-6.6, 7.4, 4.2], cast: 7, live: true, envI: 0.5, keyI: 2.7, hemi: 0.5, rimI: 0.3,
    fit(cam, a, v) { const t = Math.tan(MathUtils.degToRad(12)), small = v.rect && v.rect.width < 700, wide = a > 1.25 && !small, w = a < 1 || small ? 5.8 : wide ? 8.4 : 6.6, h = small ? 5.55 : 6.5, d = Math.max(w / 2 / (t * a), h / 2 / t), cx = wide ? -0.55 : 0.05, cy = small ? Math.max(3.05, d * t - 0.5) : Math.max(2.72, d * t - 0.6); cam.position.set(cx + d * 0.045, cy + d * 0.045, d); cam.lookAt(cx, cy, 0); },
    update(t, dt, v, still) {
      const keys = (el.dataset.pick || '').split(',').filter(Boolean), sig = keys + el.dataset.out; if (sig !== shown) { shown = sig; draw(keys, el.dataset.out || ''); } let busy = false;
      seats.forEach((s) => { const on = keys.includes(s.q), goal = on ? 0 : -1.32; if (still) { s.a = goal; s.up = on ? 0 : 1; } else { s.v += ((goal - s.a) * 70 - s.v * 8.5) * dt; s.a += s.v * dt; if (s.a > 0) { s.a = 0; s.v *= -0.3; } if (s.a < -1.4) { s.a = -1.4; s.v *= -0.3; } s.up = ease(s.up, on && s.a > -0.25 ? 0 : 1, dt, on ? 7 : 14); } s.pan.rotation.x = s.a; s.pr.scale.setScalar(tiny(1 - s.up)); s.pr.visible = s.up < 0.98; s.pr.position.y = PAN + 0.15 + s.up * 0.5; if (Math.abs(goal - s.a) > 0.002) busy = true; });
      beamM.opacity = still ? 0.6 : 0.57 + Math.sin(t * 0.7) * 0.05; return busy;
    },
  };
}
/* ---------- how to sit for a BP reading ---------- */

const SAT = { // sitting properly
  torso: [-0.12, 0, 0], neck: [0.08, 0, 0], head: [0.03, 0, 0], legL: [-1.52, 0.1, 0], kneeL: [1.52, 0, 0], footL: [0, 0, 0], legR: [-1.52, -0.1, 0], kneeR: [1.52, 0, 0], footR: [0, 0, 0],
  armL: [-0.55, 0.1, 0.34], elbL: [-0.98, 0, 0], handL: [0, 0, 0], armR: [-0.3, 0, -0.16], elbR: [-0.95, 0.35, 0], handR: [0, 0, 0],
};
function chairView(M, el) {
  const g = new Group(), stage = new Group(); g.add(stage);
  const seat = new Group(); seat.add(seatBack(M, '')); const pan = seatPan(M); seat.add(pan); for (const s of [-1, 1]) { const q = seatSide(M); q.position.x = s * STEP / 2; seat.add(q); } stage.add(seat);
  const F = figure(M); F.root.position.set(0, PAN + 0.33, 0.02); stage.add(F.root); pose(F, SAT, 1);
  // the cuff on the left arm, and its hose to the column
  const cuffM = std('#27566b', 0.85), cuff = new Mesh(lathe([[0.12, -0.17], [0.155, -0.16], [0.165, 0], [0.155, 0.16], [0.12, 0.17]], 36), cuffM); cuff.position.y = -0.32; F.J.armL.add(cuff); F.J.armL.add(rbox(0.09, 0.3, 0.05, 0.02, std('#1b3e4d', 0.9), 0.06, -0.32, 0.145));
  // table
  const tb = new Group(); tb.position.set(1.32, 0, 0.62); tb.add(rbox(1.35, 0.07, 1.3, 0.035, M.white, 0, 1.55, 0)); for (const [x, z] of [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]]) tb.add(cyl(0.03, 0.03, 1.52, M.steel, x, 0.76, z, 12)); stage.add(tb);
  // the column: a tall scale from 100 to 170
  const cg = new Group(); cg.position.set(1.62, 1.58, 0.3); stage.add(cg); const H = 2.5, LO = 100, HI = 170, yv = (v) => 0.32 + (v - LO) / (HI - LO) * (H - 0.55);
  const scT = tex(384, 1024, (k) => { k.fillStyle = '#fdfbf2'; k.fillRect(0, 0, 384, 1024); k.fillStyle = '#cfe6d3'; k.fillRect(0, 1024 - yv(120) / H * 1024, 384, 1024); k.fillStyle = '#12362f'; k.textBaseline = 'middle'; for (let v = LO; v <= HI; v += 2) { const y = 1024 - yv(v) / H * 1024, L = v % 10 ? 26 : 56; k.fillRect(232, y - 2, L, v % 10 ? 3 : 6); if (v % 10 === 0) { k.font = '700 58px ' + BODY; k.textAlign = 'right'; k.fillText(v, 128, y + 5); k.fillRect(142, y - 3, 20, 6); } } });
  const face = new Mesh(new PlaneGeometry(0.94, H), std('#ffffff', 0.6, 0, { map: scT })); face.position.set(0, H / 2, 0.071); cg.add(rbox(1.04, H + 0.12, 0.12, 0.05, M.iron, 0, H / 2, 0), face, cyl(0.06, 0.06, H - 0.3, M.glass, 0.02, H / 2 + 0.08, 0.13, 24)); const merc = cyl(0.042, 0.042, 1, new MeshPhysicalMaterial({ color: '#d23c25', roughness: 0.25, clearcoat: 1 }), 0.02, 0, 0.13, 20), bulb = ball(0.12, merc.material, 0.02, 0.17, 0.13, 24); cg.add(merc, bulb); cg.rotation.y = -0.16;
  const mark = new Mesh(new ExtrudeGeometry((() => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(0.17, 0.09); s.lineTo(0.17, -0.09); s.closePath(); return s; })(), { depth: 0.03, bevelEnabled: false }), M.dark); mark.position.set(0.25, yv(118), 0.085); cg.add(mark);
  const hoseM = M.dark, hose = new Mesh(new BufferGeometry(), hoseM); g.add(hose);
  // props for the mistakes
  const phone = rbox(0.17, 0.36, 0.035, 0.016, M.dark, 0, -0.2, 0.06); F.J.handR.add(phone); const say = new Group(), dotsM = std('#ffffff', 0.5), bub = (() => { const s = new Shape(); s.absarc(0.2, 0, 0.21, -1.571, 1.571); s.absarc(-0.2, 0, 0.21, 1.571, 4.712); s.closePath(); const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 20 }), M.red); m.position.z = -0.025; return m; })(); { const s = new Shape(); s.moveTo(-0.02, 0); s.lineTo(0.2, 0); s.lineTo(0.27, -0.2); s.closePath(); const q = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), M.red); q.position.set(0, -0.17, -0.025); say.add(bub, q); } const sd = [-0.2, 0, 0.2].map((x) => { const b = ball(0.055, dotsM, x, 0, 0.035, 16); say.add(b); return b; }); say.position.set(-1.42, 3.25, 0.4); g.add(say);
  const btl = new Group(); btl.add(new Mesh(lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.55], [0.07, 0.72], [0.065, 0.8], [0, 0.8]], 32), new MeshPhysicalMaterial({ color: '#d8f0ee', roughness: 0.08, transparent: true, opacity: 0.45, clearcoat: 1 })), cyl(0.08, 0.08, 0.1, M.red, 0, 0.84, 0, 24), cyl(0.165, 0.165, 0.09, std('#8fd0d6', 0.1), 0, 0.06, 0, 28)); btl.position.set(-1.05, 0, 0.55); stage.add(btl);
  const fl = new Mesh(CircleGeo(2.05), std('#7fb394', 0.9)); fl.rotation.x = -Math.PI / 2; fl.position.set(0.2, 0.001, 0.3); g.add(fl);
  shade(g); fl.castShadow = false; stage.rotation.y = -0.42; stage.position.set(-0.45, 0, 0);
  const W = { legs: 0, talk: 0, bladder: 0, arm: 0, back: 0 }, a3 = new Vector3(), b3 = new Vector3(); let val = 151, frame = 0;
  const mix = (n, P, w) => { const o = cur[n]; for (let i = 0; i < 3; i++) o[i] = lerp(o[i], P[i] || 0, w); }; let cur = {};
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, clamp: 0.6, sun: [-3.5, 6, 5], cast: 4.4, live: true, envI: 0.75, keyI: 2.2,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(11)), w = 4.75, h = 5.0, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0.25, 2.0 + d * 0.15, d); cam.lookAt(0.25, 1.8, 0); },
    update(t, dt, v, still) {
      const bad = (el.dataset.bad || '').split(',').filter(Boolean); let busy = false; for (const n in W) { const goal = bad.includes(n) ? 1 : 0; W[n] = still ? goal : ease(W[n], goal, dt, 6); if (Math.abs(W[n] - goal) > 0.003) busy = true; }
      cur = {}; for (const n in SAT) cur[n] = [SAT[n][0], SAT[n][1] || 0, SAT[n][2] || 0]; const wob = still ? 0 : Math.sin(t * 13) * W.bladder, breathe = still ? 0 : Math.sin(t * 1.5) * 0.012;
      mix('legL', [-1.52, -0.13, 0], W.bladder); mix('legR', [-1.52, 0.13, 0], W.bladder); mix('kneeL', [1.42, 0, 0.2], W.bladder); mix('kneeR', [1.42, 0, -0.2], W.bladder);
      mix('legR', [-1.86, 0.42, 0], W.legs); mix('kneeR', [1.5, 0, 0.12], W.legs); mix('footR', [0.35, 0, 0], W.legs);
      mix('armL', [0.05, 0, 0.3], W.arm); mix('elbL', [-0.22, 0, 0], W.arm);
      mix('armR', [-1.4, 0, -0.4], W.talk); mix('elbR', [-0.071, 1.713, -2.414], W.talk); mix('head', [0, 0.1, 0.16], W.talk);
      mix('torso', [0.36, 0, 0], W.back); mix('neck', [-0.2, 0, 0], W.back); if (W.back > 0.01 && W.arm < 0.99) mix('armL', [-0.92, 0.1, 0.34], W.back * (1 - W.arm)), mix('elbL', [-0.98, 0, 0], W.back * (1 - W.arm)), mix('armR', [-0.62, 0, -0.16], W.back * (1 - W.talk));
      cur.legL[1] += wob * 0.05; cur.legR[1] += wob * 0.05; cur.kneeL[0] += wob * 0.03; cur.torso[0] += breathe; cur.head[0] += still ? 0 : W.talk * Math.sin(t * 5) * 0.05; pose(F, cur, 1);
      phone.scale.setScalar(tiny(W.talk)); phone.visible = W.talk > 0.02; say.visible = W.talk > 0.02; say.scale.setScalar(tiny(W.talk)); sd.forEach((c, i) => c.position.y = still ? 0 : Math.max(0, Math.sin(t * 6 - i * 0.9)) * 0.06); btl.scale.setScalar(tiny(W.bladder)); btl.visible = W.bladder > 0.02;
      const goal = +el.dataset.val || 118; val = still ? goal : ease(val, goal, dt, 3.2); if (Math.abs(val - goal) > 0.1) busy = true; const y = yv(val + (still ? 0 : Math.sin(t * 7) * 0.35)); merc.scale.y = y - 0.17; merc.position.y = (y + 0.17) / 2;
      if (frame++ % 2 === 0 || still) { cuff.getWorldPosition(a3); bulb.getWorldPosition(b3); g.worldToLocal(a3); g.worldToLocal(b3); const m = a3.clone().lerp(b3, 0.5); m.y = Math.min(a3.y, b3.y) - 0.12; m.z += 0.3; hose.geometry.dispose(); hose.geometry = new TubeGeometry(new CatmullRomCurve3([a3.clone().add(V(0.12, -0.08, 0.1)), m, b3.clone().add(V(-0.08, -0.02, 0))]), 20, 0.02, 8); }
      return busy;
    },
  };
}
/* ---------- the ECG: a wooden patient, ten wires, and a strip that prints ---------- */

const beat = (p) => { const G = (m, w, a) => a * Math.exp(-((p - m) ** 2) / (2 * w * w)); return G(0.17, 0.024, 0.13) - G(0.268, 0.008, 0.12) + G(0.288, 0.0095, 1) - G(0.312, 0.01, 0.26) + G(0.52, 0.042, 0.27); };
const RATE = 0.833; // seconds between beats: 72 a minute

// ECG paper with film perforations. sq = one 5 mm square in pixels; f(x) gives the trace in millivolts.
function paper(k, w, h, sq, shift, f, from = 0) {
  k.fillStyle = '#fff3f1'; k.fillRect(0, 0, w, h); const s = sq / 5, o = ((shift % sq) + sq) % sq; k.fillStyle = 'rgba(226,110,104,0.22)'; if (s > 4) { for (let x = -o; x < w; x += s) k.fillRect(x, 0, 1, h); for (let y = h / 2 % s; y < h; y += s) k.fillRect(0, y, w, 1); }
  k.fillStyle = 'rgba(214,82,74,0.55)'; for (let x = -o; x < w; x += sq) k.fillRect(x, 0, 2, h); for (let y = (h / 2) % sq; y < h; y += sq) k.fillRect(0, y, w, 2);
  const b = h * 0.115; k.fillStyle = '#1c2b28'; k.fillRect(0, 0, w, b); k.fillRect(0, h - b, w, b); k.fillStyle = '#fff3f1'; const o2 = ((shift % (sq * 0.6)) + sq * 0.6) % (sq * 0.6); for (let x = -o2; x < w; x += sq * 0.6) { k.fillRect(x, b * 0.24, sq * 0.3, b * 0.52); k.fillRect(x, h - b * 0.76, sq * 0.3, b * 0.52); }
  k.strokeStyle = '#17211f'; k.lineWidth = Math.max(2, h / 72); k.lineJoin = 'round'; k.beginPath(); for (let x = from; x <= w; x += 1.5) { const y = h * 0.66 - f(x) * sq * 2; if (x === from) k.moveTo(x, y); else k.lineTo(x, y); } k.stroke();
}
function heartView(M, el) {
  const g = new Group(), back = new Group(); g.add(back);
  // couch, raised at the head end
  const sheet = std('#f2b9bf', 0.85), fr = M.steel; back.add(rbox(3.1, 0.26, 1.5, 0.1, sheet, 0.95, 1.12, 0)); const hd = rbox(2.0, 0.26, 1.5, 0.1, sheet, -0.92, 0, 0), hp = new Group(); hp.position.set(-0.55, 1.12, 0); hd.position.set(-0.9, 0, 0); hp.add(hd); const pil = rbox(0.6, 0.2, 1.1, 0.1, M.white, -1.5, 0.2, 0); hp.add(pil); hp.rotation.z = -0.72; back.add(hp);
  for (const x of [-0.3, 2.3]) for (const z of [-0.6, 0.6]) back.add(cyl(0.04, 0.04, 1.0, fr, x, 0.5, z, 12)); back.add(box(2.8, 0.05, 0.05, fr, 1, 0.35, 0.6), box(2.8, 0.05, 0.05, fr, 1, 0.35, -0.6));
  const F = figure(M), hold = new Group(); hold.position.set(-0.35, 1.45, 0.0); hold.rotation.y = Math.PI / 2; hold.add(F.root); back.add(hold);
  const LIE = { pelvis: [-0.42, 0, 0], torso: [-0.42, 0, 0], neck: [-0.02, 0, 0], head: [0.05, 0, 0], legL: [-1.1, 0.06, 0], kneeL: [0.03, 0, 0], footL: [-0.9, 0, 0], legR: [-1.1, -0.06, 0], kneeR: [0.03, 0, 0], footR: [-0.9, 0, 0], armL: [-0.02, 0, 0.14], elbL: [-0.2, 0, 0], armR: [-0.02, 0, -0.14], elbR: [-0.2, 0, 0] }; pose(F, LIE, 1);
  // ten stickers: six across the chest, four on the arms and legs
  const dots = [], cols = ['#d23c25', '#e8b32c', '#3f8f5c', '#7a4a2c', '#1c2b28', '#7d59cf'], put = (par, x, y, z, c) => { const o = new Group(); o.position.set(x, y, z); o.add(ball(0.045, M.white, 0, 0, 0, 14), ball(0.026, std(c, 0.4), 0, 0, 0.034, 10)); par.add(o); dots.push([o, c]); };
  [[-0.07, 0.75, 0.25], [0.07, 0.75, 0.25], [0.14, 0.68, 0.25], [0.21, 0.62, 0.23], [0.29, 0.61, 0.17], [0.34, 0.6, 0.08]].forEach((p, i) => put(F.J.torso, ...p, cols[i])); put(F.J.elbR, 0, -0.44, 0.075, '#d23c25'); put(F.J.elbL, 0, -0.44, 0.075, '#e8b32c'); put(F.J.kneeR, 0, -0.7, 0.085, '#1c2b28'); put(F.J.kneeL, 0, -0.7, 0.085, '#3f8f5c');
  // the machine, at the right end of the strip
  const mc = new Group(); mc.position.set(3.15, 0, 1.75); g.add(mc); mc.add(rbox(1.25, 0.95, 1.3, 0.12, M.white, 0, 1.02, 0), rbox(1.05, 0.05, 1.0, 0.02, M.iron, 0, 1.5, 0)); const scr = document.createElement('canvas'); scr.width = 256; scr.height = 160; const sk = scr.getContext('2d'), sMap = new CanvasTexture(scr); sMap.colorSpace = SRGBColorSpace; const sf = new Mesh(new PlaneGeometry(0.82, 0.5), new MeshBasicMaterial({ map: sMap, toneMapped: false })); sf.rotation.x = -0.62; sf.position.set(0, 1.78, 0.02); const sb = rbox(0.95, 0.62, 0.07, 0.03, M.dark, 0, 1.76, -0.02); sb.rotation.x = -0.62; mc.add(sb, sf); for (const [x, z] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45]]) mc.add(cyl(0.035, 0.035, 0.6, M.steel, x, 0.3, z, 10));
  mc.add(rbox(0.05, 1.12, 0.2, 0.02, M.dark, -0.63, 0.98, 0.35));
  // the strip: a ribbon of paper that waves, then rolls up at the left end
  const PH = 1.04, L = 10.6, N = 170, pt = (s) => { if (s < 8.2) { const w = smooth(0, 1, s); return [2.52 - s * 0.955, Math.sin(s * 1.15) * 0.17 * w, s]; } const e = s - 8.2, th = e / 0.46, r = 0.46 * (1 - e * 0.13); const cx = 2.52 - 8.2 * 0.955, z0 = Math.sin(8.2 * 1.15) * 0.17; return [cx - Math.sin(th) * r, z0 - 0.46 + Math.cos(th) * r, s]; };
  const pos = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const s = i / N * L, [x, z] = pt(s); for (let j = 0; j < 2; j++) { pos.push(x, j * PH, z - j * 0.1); uv.push(1 - s / L, j); } if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(ix); geo.computeVertexNormals();
  const CW = low ? 2048 : 3072, CH = Math.round(CW * PH / L), pc = document.createElement('canvas'); pc.width = CW; pc.height = CH; const pk = pc.getContext('2d'), pm = new CanvasTexture(pc); pm.colorSpace = SRGBColorSpace; pm.anisotropy = 8; const strip = new Mesh(geo, std('#ffffff', 0.75, 0, { map: pm, side: DoubleSide })); strip.position.set(0, 0.5, 2.1); g.add(strip);
  const fl = new Mesh(new PlaneGeometry(30, 14), std('#f3c5c8', 0.95)); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.001; fl.visible = false; g.add(fl);
  back.position.set(-0.55, 0, -0.5); shade(g);
  // wires hang from the machine to each sticker
  const a3 = new Vector3(), wires = new Group(); g.add(wires); const wire = () => { wires.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); wires.clear(); g.updateMatrixWorld(true); dots.forEach(([o, c], i) => { g.worldToLocal(o.getWorldPosition(a3)); const e = V(2.75 + (i % 5) * 0.12, 1.55, 1.35 - (i > 4 ? 0.12 : 0)), m = a3.clone().lerp(e, 0.55); m.y = Math.min(a3.y, e.y) + 0.12 - Math.abs(i - 4.5) * 0.02; const m0 = a3.clone().lerp(e, 0.12); m0.y += 0.16; m0.z += 0.12; wires.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a3.clone(), m0, m, e]), 30, 0.013, 6), std(c, 0.5))); }); };
  // the trace is kept as millivolts, one sample per pixel and a half
  const sq = CW / L * 0.26, pps = sq * 5, S = new Float32Array(CW + 4); let T = 0; for (let i = 0; i < S.length; i++) S[i] = beat(((i / pps) % RATE) / RATE); T = S.length / pps; let shift = 0, noise = 0, dirty = true, nx = 0, wall = 0, was = false; const moves = [];
  el.addEventListener('fidget', (e) => moves.push([performance.now(), e.detail])); const jolt = (w) => { let s = 0; for (const [m, k] of moves) if (w > m) s += k * Math.exp((m - w) / 330); return Math.min(1, s); };
  const show = (x) => S[Math.min(S.length - 1, Math.round(x))];
  const screen = (on) => { sk.fillStyle = '#0d2a25'; sk.fillRect(0, 0, 256, 160); sk.strokeStyle = on && noise > 0.2 ? '#ff8a72' : '#8ff0b4'; sk.lineWidth = 4; sk.beginPath(); for (let x = 0; x < 256; x += 2) { const i = S.length - 1 - (256 - x) * 2.2, y = 104 - S[Math.max(0, i | 0)] * 62; if (x) sk.lineTo(x, y); else sk.moveTo(x, y); } sk.stroke(); sk.fillStyle = '#eafff2'; sk.font = '700 30px ' + BODY; sk.fillText(on ? (noise > 0.2 ? 'MOVING' : 'RECORDING') : 'READY', 14, 34); sMap.needsUpdate = true; };
  return {
    group: g, raw: true, fov: 20, rot: 0, spin: 0, still: true, clamp: 0.16, sun: [-4, 7, 6], cast: 6, live: true, envI: 0.78, keyI: 2,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(10)), tall = a < 1.6, w = tall ? 5.7 : 9.6, h = tall ? 3.9 : 4.15, d = Math.max(w / 2 / (t * a), h / 2 / t) + 1.6, cx = tall ? 1.0 : -0.65; back.position.x = tall ? 0.42 : -0.55; wire(); cam.position.set(cx, 1.6 + d * 0.2, d); cam.lookAt(cx, 1.42, 0.4); },
    update(t, dt, v, still) {
      const on = el.dataset.hold === '1', now = performance.now(); if (on && !was) { wall = now; moves.length = 0; } noise = on ? jolt(now) : ease(noise, 0, dt, 5);
      // the strip runs by the clock, so a slow phone prints the same length
      if (on || was) { const n = Math.min(S.length, Math.floor((now - wall) / 1000 * pps)), w0 = wall; wall += n / pps * 1000; if (n > 0) { S.copyWithin(0, n); for (let i = S.length - n; i < S.length; i++) { T += 1 / pps; const q = jolt(w0 + (i - S.length + n) / pps * 1000); nx = nx * 0.93 + (Math.random() - 0.5) * 0.36; S[i] = beat((T % RATE) / RATE) + q * (nx + Math.sin(T * 9) * 0.25 + (Math.random() - 0.5) * 0.22); } shift += n; dirty = true; } }
      was = on; if (dirty) { paper(pk, CW, CH, sq, shift, show); pm.needsUpdate = true; screen(on); dirty = on; }
      const f = still ? 0 : noise; F.J.armL.rotation.x = LIE.armL[0] - f * (0.22 + Math.sin(t * 11) * 0.12); F.J.head.rotation.y = f * Math.sin(t * 6) * 0.35; F.J.legR.rotation.x = LIE.legR[0] - f * (0.12 + Math.sin(t * 9) * 0.08); F.J.kneeR.rotation.x = 0.03 + f * 0.3; F.J.torso.rotation.x = LIE.torso[0] + (still ? 0 : Math.sin(t * 1.4) * 0.01);
      return on || noise > 0.01;
    },
  };
}
/* ---------- your sample's day, as a strip of film on an editing table ---------- */

const FW = 768, FH = 560, FB = 70; // picture size and the height of each perforated edge

// Seven small pictures, drawn flat like a painted poster. Each has a paper, a dark and a bright colour.
const ART = [
  ['#f4b8bd', '#12362f', '#d23c25', (k, P) => { // sealed at the counter: a tube in a bag with a barcode
    k.fillStyle = P[1]; k.fillRect(0, 430, FW, 130); k.save(); k.translate(384, 270); k.rotate(-0.09); k.fillStyle = 'rgba(255,255,255,0.72)'; rr(k, -170, -210, 340, 440, 22); k.fillStyle = P[2]; k.fillRect(-170, -176, 340, 26); k.fillStyle = '#fff'; rr(k, -38, -110, 76, 290, 38); k.fillStyle = '#7a1420'; rr(k, -38, 10, 76, 170, 38); k.fillRect(-38, 10, 76, 60); k.fillStyle = P[2]; rr(k, -48, -138, 96, 76, 12); k.fillStyle = '#fff'; k.fillRect(-38, -40, 76, 88); k.fillStyle = P[1]; for (let i = 0; i < 9; i++) k.fillRect(-26 + i * 6, -26, 2 + (i * 7) % 4, 58); k.restore();
    hand(k, 640, 380, P[1], -1);
  }],
  ['#a9d4d6', '#0f3a45', '#f3f7f0', (k, P) => { // the cold box
    k.fillStyle = P[1]; k.fillRect(0, 440, FW, 120); k.fillStyle = P[2]; rr(k, 190, 210, 390, 250, 24); k.fillStyle = '#d23c25'; k.fillRect(190, 268, 390, 26); k.save(); k.translate(196, 212); k.rotate(-0.42); k.fillStyle = P[2]; rr(k, 0, -58, 396, 60, 16); k.restore(); k.fillStyle = P[1]; rr(k, 214, 196, 342, 30, 8);
    for (let i = 0; i < 6; i++) { k.fillStyle = ['#d23c25', '#7d59cf', '#e8b32c', '#d23c25', '#8d979a', '#7d59cf'][i]; rr(k, 240 + i * 50, 158, 34, 50, 6); } k.fillStyle = P[1]; k.font = '700 74px ' + BODY; k.textAlign = 'center'; k.fillText('KEEP COLD', 385, 384); snow(k, 652, 130, 52, P[2]); snow(k, 100, 230, 34, P[2]);
  }],
  ['#f2a27f', '#4a1c1c', '#ffe3b8', (k, P) => { // the rider under the flyover
    k.fillStyle = P[2]; k.beginPath(); k.arc(560, 170, 84, 0, 7); k.fill(); k.fillStyle = '#d97a5c'; for (let i = 0; i < 9; i++) k.fillRect(i * 92 - 10, 250 - (i * 53) % 90, 74, 260); k.fillStyle = P[1]; k.fillRect(0, 150, FW, 46); k.fillRect(0, 128, FW, 8); for (let i = 0; i < 20; i++) k.fillRect(i * 42, 128, 5, 24); for (const x of [120, 620]) { k.beginPath(); k.moveTo(x - 60, 196); k.lineTo(x + 60, 196); k.lineTo(x + 26, 250); k.lineTo(x + 26, 470); k.lineTo(x - 26, 470); k.lineTo(x - 26, 250); k.fill(); } k.fillRect(0, 462, FW, 98); k.fillStyle = P[2]; for (let i = 0; i < 6; i++) k.fillRect(i * 150 + 20, 508, 80, 9);
    k.save(); k.translate(376, 0); k.fillStyle = '#1b1012'; for (const x of [-98, 104]) { k.beginPath(); k.arc(x, 446, 44, 0, 7); k.fill(); } k.fillStyle = P[2]; for (const x of [-98, 104]) { k.beginPath(); k.arc(x, 446, 17, 0, 7); k.fill(); } k.fillStyle = '#d23c25'; k.beginPath(); k.moveTo(-140, 420); k.quadraticCurveTo(-120, 356, -20, 372); k.lineTo(20, 420); k.lineTo(62, 420); k.lineTo(78, 318); k.lineTo(100, 318); k.lineTo(116, 420); k.lineTo(80, 440); k.lineTo(-60, 440); k.closePath(); k.fill(); k.fillStyle = '#1b1012'; rr(k, -128, 348, 116, 20, 9); k.fillStyle = '#fff'; rr(k, -160, 252, 104, 96, 10); k.fillStyle = '#12362f'; k.fillRect(-160, 276, 104, 16); k.fillStyle = '#12362f'; k.beginPath(); k.moveTo(-46, 356); k.lineTo(-30, 246); k.quadraticCurveTo(0, 226, 22, 250); k.lineTo(24, 340); k.lineTo(56, 352); k.lineTo(46, 424); k.lineTo(20, 424); k.lineTo(16, 374); k.lineTo(-40, 374); k.fill(); k.lineWidth = 20; k.strokeStyle = '#12362f'; k.lineCap = 'round'; k.beginPath(); k.moveTo(2, 266); k.lineTo(42, 312); k.lineTo(84, 314); k.stroke(); k.fillStyle = '#ffe3b8'; k.beginPath(); k.arc(6, 206, 34, 0, 7); k.fill(); k.fillStyle = '#d23c25'; k.beginPath(); k.arc(2, 202, 40, 2.7, 6.5); k.fill(); k.restore();
  }],
  ['#cfe0a8', '#23401f', '#ffffff', (k, P) => { // scanned in at the main lab
    k.fillStyle = P[1]; k.fillRect(0, 416, FW, 144); k.fillStyle = '#a7c17a'; for (let i = 0; i < 4; i++) rr(k, 40 + i * 180, 50, 150, 110, 6); k.fillStyle = P[2]; for (let i = 0; i < 7; i++) { const x = 60 + i * 98; k.fillStyle = P[2]; rr(k, x, 296, 52, 150, 26); k.fillStyle = '#7a1420'; rr(k, x, 372, 52, 74, 24); k.fillStyle = ['#7d59cf', '#d23c25', '#e8b32c', '#7d59cf', '#d23c25', '#8d979a', '#7d59cf'][i]; rr(k, x - 7, 262, 66, 56, 8); } k.fillStyle = P[1]; rr(k, 30, 426, 708, 40, 10);
    k.save(); k.translate(400, 150); k.fillStyle = '#12362f'; rr(k, -70, -66, 170, 76, 18); k.beginPath(); k.moveTo(40, 0); k.lineTo(96, 0); k.lineTo(130, 110); k.lineTo(80, 118); k.fill(); k.fillStyle = 'rgba(230,50,36,0.8)'; k.beginPath(); k.moveTo(-52, 10); k.lineTo(-20, 10); k.lineTo(10, 236); k.lineTo(-84, 236); k.fill(); k.restore();
  }],
  ['#c5b6e6', '#2b2058', '#ffffff', (k, P) => { // the analyser at work
    k.fillStyle = P[1]; k.fillRect(0, 470, FW, 90); k.fillStyle = P[2]; rr(k, 100, 130, 568, 350, 34); k.fillStyle = P[1]; rr(k, 142, 172, 300, 190, 16); k.strokeStyle = '#8ff0b4'; k.lineWidth = 9; k.lineJoin = 'round'; k.beginPath(); [[160, 320], [196, 300], [226, 318], [262, 226], [300, 292], [336, 206], [374, 262], [420, 196]].forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.stroke(); k.fillStyle = '#d23c25'; k.beginPath(); k.arc(560, 262, 78, 0, 7); k.fill(); k.fillStyle = P[2]; for (let i = 0; i < 10; i++) { const a = i * 0.628; k.beginPath(); k.arc(560 + Math.cos(a) * 55, 262 + Math.sin(a) * 55, 11, 0, 7); k.fill(); } k.fillStyle = '#8a78c4'; k.fillRect(142, 400, 484, 14); k.fillRect(142, 430, 300, 14);
  }],
  ['#f3d9a4', '#4a2f12', '#ffffff', (k, P) => { // a doctor checks and signs
    k.fillStyle = P[1]; k.fillRect(0, 470, FW, 90); k.save(); k.translate(360, 280); k.rotate(-0.07); k.fillStyle = P[2]; k.fillRect(-190, -230, 380, 470); k.fillStyle = '#12362f'; k.fillRect(-150, -192, 170, 22); k.fillStyle = '#cbb894'; for (let i = 0; i < 6; i++) { k.fillRect(-150, -136 + i * 42, 150, 12); k.fillStyle = i === 2 ? '#d23c25' : '#3f8f5c'; k.fillRect(30, -136 + i * 42, 60 + (i * 37) % 70, 12); k.fillStyle = '#cbb894'; } k.strokeStyle = '#26348f'; k.lineWidth = 7; k.lineCap = 'round'; k.beginPath(); k.moveTo(-10, 184); k.bezierCurveTo(30, 110, 40, 230, 66, 170); k.bezierCurveTo(80, 140, 90, 214, 116, 176); k.lineTo(160, 172); k.stroke(); k.restore(); k.save(); k.translate(548, 436); k.rotate(0.62); k.fillStyle = '#12362f'; rr(k, -14, -250, 28, 236, 12); k.fillStyle = '#caa25a'; k.beginPath(); k.moveTo(-14, -20); k.lineTo(14, -20); k.lineTo(0, 18); k.fill(); k.restore(); hand(k, 690, 380, '#8a5a34', -1);
  }],
  ['#9ed0ae', '#12362f', '#ffffff', (k, P) => { // the report on your phone
    k.fillStyle = '#f0b3ba'; k.beginPath(); k.arc(384, 300, 232, 0, 7); k.fill(); k.save(); k.translate(384, 286); k.rotate(0.07); k.fillStyle = P[1]; rr(k, -132, -244, 264, 520, 36); k.fillStyle = '#e8efe2'; rr(k, -114, -206, 228, 440, 14); k.fillStyle = P[2]; rr(k, -98, -170, 190, 176, 14); k.fillStyle = '#d23c25'; rr(k, -82, -154, 56, 70, 8); k.fillStyle = P[2]; k.font = '700 24px ' + BODY; k.textAlign = 'center'; k.fillText('PDF', -54, -108); k.fillStyle = P[1]; k.fillRect(-14, -142, 90, 12); k.fillRect(-14, -116, 60, 10); k.fillStyle = '#cbd6c6'; for (let i = 0; i < 4; i++) k.fillRect(-82, -62 + i * 16, 158 - i * 22, 8); k.fillStyle = '#bfe8c8'; rr(k, -30, 40, 128, 52, 14); k.fillStyle = P[1]; k.font = '600 32px ' + BODY; k.fillText('शुक्रिया', 34, 78); k.restore();
  }],
];
function rr(k, x, y, w, h, r) { k.beginPath(); k.roundRect(x, y, w, h, r); k.fill(); }
function hand(k, x, y, sleeve, s) { k.save(); k.translate(x, y); k.scale(s, 1); k.fillStyle = sleeve; k.beginPath(); k.moveTo(-160, 60); k.lineTo(-40, -6); k.lineTo(-4, 74); k.lineTo(-160, 190); k.fill(); k.fillStyle = '#c98f5c'; k.beginPath(); k.moveTo(-40, -2); k.quadraticCurveTo(20, -50, 78, -34); k.quadraticCurveTo(110, -26, 84, -4); k.lineTo(44, 2); k.quadraticCurveTo(98, 6, 86, 30); k.quadraticCurveTo(40, 74, -8, 66); k.fill(); k.restore(); }
function snow(k, x, y, r, c) { k.strokeStyle = c; k.lineWidth = r * 0.16; k.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = i * 1.047, X = Math.cos(a) * r, Y = Math.sin(a) * r; k.beginPath(); k.moveTo(x - X, y - Y); k.lineTo(x + X, y + Y); k.stroke(); } }

function frameTex(i) {
  return tex(FW, FH + FB * 2, (k, w, h) => {
    k.fillStyle = '#0b1412'; k.fillRect(0, 0, w, h); const A = ART[i]; k.save(); k.beginPath(); k.roundRect(26, FB, w - 52, FH, 26); k.clip(); k.translate(0, FB); k.fillStyle = A[0]; k.fillRect(0, 0, FW, FH); A[3](k, A);
    const R = rng(i + 3); for (let q = 0; q < 900; q++) { k.fillStyle = q % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'; k.fillRect(R() * FW, R() * FH, 2.4, 2.4); } k.restore();
    k.clearRect(0, 0, 0, 0); k.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 8; q++) for (const y of [16, h - 54]) { k.beginPath(); k.roundRect(q * 96 + 28, y, 40, 38, 9); k.fill(); } k.globalCompositeOperation = 'source-over';
  });
}
function filmView(M, el) {
  const g = new Group(), PW = 2.3, HH = PW * (FH + FB * 2) / FW, RR = 1.12, N = ART.length, SEG = 26; let hx = 3.0, at = +el.dataset.at || 0, dirty = true;
  // where a point of the strip is, s along it from the lamp
  const pt = (s) => { const q = Math.abs(s), d = Math.sign(s) || 1; if (q <= hx) return [s, 0, 0, 0]; const th = Math.min(2.7, (q - hx) / RR); return [d * (hx + Math.sin(th) * RR), 0, -RR + Math.cos(th) * RR, th * d]; };
  const frames = ART.map((_, i) => { const pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), ix = []; for (let k = 0; k <= SEG; k++) { uv.set([k / SEG, 0, k / SEG, 1], k * 4); if (k < SEG) { const a = k * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('uv', new BufferAttribute(uv, 2)); geo.setIndex(ix); const m = new MeshBasicMaterial({ map: null, transparent: true, side: DoubleSide, toneMapped: false }); m.map = frameTex(i); const o = new Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 3; g.add(o); return { o, geo, m }; });
  // blank leader at both ends, so the strip never stops in the air
  const leader = (word, sub) => tex(FW, FH + FB * 2, (k, w, h) => { k.fillStyle = '#1a2a26'; k.fillRect(0, 0, w, h); k.fillStyle = '#233833'; k.beginPath(); k.roundRect(26, FB, w - 52, FH, 26); k.fill(); if (word) { k.fillStyle = '#d23c25'; k.beginPath(); k.roundRect(26, FB, w - 52, FH, 26); k.fill(); k.fillStyle = '#fffaea'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '400 168px ' + FACE; k.fillText(word, w / 2, h / 2 - 30); k.font = '600 58px ' + BODY; k.fillText(sub, w / 2, h / 2 + 118); } k.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 8; q++) for (const y of [16, h - 54]) { k.beginPath(); k.roundRect(q * 96 + 28, y, 40, 38, 9); k.fill(); } }), plain = leader(''), first = leader('मध्यांतर', 'You go back to your day'), last = leader('समाप्त', 'The end');
  for (const i of [-3, -2, -1, N, N + 1, N + 2]) { const f = frames[0], geo = f.geo.clone(), m = new MeshBasicMaterial({ map: i === -1 ? first : i === N ? last : plain, transparent: true, side: DoubleSide, toneMapped: false }), o = new Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 3; g.add(o); frames.push({ o, geo, m, i }); }
  // the light box
  const lampM = new MeshBasicMaterial({ color: '#fff6e0', toneMapped: false }), gate = new Group(); g.add(gate);
  gate.add(rbox(PW + 0.34, HH + 0.34, 0.24, 0.1, M.red, 0, 0, -0.3)); const lamp = new Mesh(new PlaneGeometry(PW + 0.04, HH + 0.04), lampM); lamp.position.z = -0.17; gate.add(lamp);
  const halo = new Mesh(new PlaneGeometry(9, 3.7), new MeshBasicMaterial({ map: tex(256, 256, (k) => { const q = k.createRadialGradient(128, 128, 20, 128, 128, 128); q.addColorStop(0, 'rgba(255,226,170,0.42)'); q.addColorStop(1, 'rgba(255,226,170,0)'); k.fillStyle = q; k.fillRect(0, 0, 256, 256); }), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })); halo.position.z = -0.62; g.add(halo);
  const spools = [-1, 1].map((s) => { const o = new Group(); o.position.z = -RR; for (const y of [-1, 1]) { const d = cyl(1.32, 1.32, 0.05, M.pink, 0, y * (HH / 2 + 0.07), 0, 72); if (y > 0) for (let i = 0; i < 5; i++) { const a = i * 1.2566; o.add(cyl(0.27, 0.27, 0.052, M.iron, Math.cos(a) * 0.78, y * (HH / 2 + 0.071), Math.sin(a) * 0.78, 32)); } o.add(d); } const core = cyl(RR - 0.03, RR - 0.03, HH - 0.05, std('#14211e', 0.6), 0, 0, 0, 48); o.add(core, cyl(0.12, 0.12, HH + 0.7, M.red, 0, 0, 0, 24), rbox(0.5, 0.09, 0.14, 0.04, M.red, 0.18, HH / 2 + 0.3, 0)); g.add(o); return { o, s }; });
  shade(g); frames.forEach((f) => { f.o.castShadow = f.o.receiveShadow = false; }); lamp.castShadow = halo.castShadow = false;
  let drag = null, wide = 0; el.dataset.drag = '';
  el.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, at: +el.dataset.at }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!drag) return; const k = clamp(drag.at - (e.clientX - drag.x) / (el.clientWidth * (wide > 1.7 ? 0.27 : 0.62)), 0, N - 1); el.dataset.at = k; el.dispatchEvent(new CustomEvent('wind', { detail: k })); });
  ['pointerup', 'pointercancel'].forEach((n) => el.addEventListener(n, () => { if (!drag) return; drag = null; el.dispatchEvent(new CustomEvent('wound', { detail: +el.dataset.at })); }));
  const lay = () => { frames.forEach((f, j) => { const i = f.i ?? j, c = (i - at) * PW, p = f.geo.attributes.position.array; f.o.visible = Math.abs(c) < hx + RR * 3.6; if (!f.o.visible) return; for (let k = 0; k <= SEG; k++) { const [x, , z] = pt(c + (k / SEG - 0.5) * PW); p.set([x, -HH / 2, z, x, HH / 2, z], k * 6); } f.geo.attributes.position.needsUpdate = true; const near = 1 - smooth(0.15, 1.0, Math.abs(i - at)); f.m.color.setScalar(lerp(f.i === undefined || i === -1 || i === N ? 0.42 : 0.9, 1, near)); }); spools.forEach(({ o, s }) => { o.position.x = s * hx; o.rotation.y = -at * PW / RR; }); };
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 7, 5], cast: 7, live: true, envI: 0.6, keyI: 1.6, hemi: 0.3, rimI: 0.7,
    fit(cam, a) { wide = a; hx = a < 1.7 ? 1.42 : 2.75; const t = Math.tan(MathUtils.degToRad(11)), w = a < 1.7 ? 3.5 : 8.7, h = 3.5, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, d * 0.22, d); cam.lookAt(0, -0.02, 0); dirty = true; },
    update(t, dt, v, still) { const goal = +el.dataset.at || 0, was = at; at = still || drag ? goal : ease(at, goal, dt, 5.5); if (Math.abs(at - goal) < 0.0005) at = goal; if (at !== was || dirty) { lay(); dirty = false; } lampM.color.setScalar(still ? 1 : 0.985 + 0.015 * Math.sin(t * 31)); return at !== goal; },
  };
}

const BUILD = (M) => ({ room: (el) => roomView(M, el), chair: (el) => chairView(M, el), heart: (el) => heartView(M, el), film: (el) => filmView(M, el) });
