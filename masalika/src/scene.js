/*
 * Masalika Spices (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The masala dabba, whole spices, bowls,
 * jar, pouches, box, kadhai, grinder and mortar are all built in code; there
 * are no image or model files. Labels are drawn on a 2D canvas.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off idle spin, drifting spices, the roasting,
 * grinding and pounding animations and parallax; the scene then redraws only
 * on scroll, resize or drag. Low-power devices get pixel ratio 1, no
 * antialiasing, fewer particles and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry,
  TubeGeometry, ConeGeometry, TorusGeometry, IcosahedronGeometry, BoxGeometry,
  CatmullRomCurve3, BufferAttribute, Matrix4, Quaternion, Euler,
  Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, PMREMGenerator, DirectionalLight, HemisphereLight,
  DoubleSide, NeutralToneMapping, CapsuleGeometry,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const BRAND = 'MASALIKA';
const SERIF = '"Fraunces", Georgia, serif';
const SANS = '"DM Sans", system-ui, sans-serif';
const INK = '#3a1a10';
const RED = '#b3261e';
const GOLD = '#e0a01e';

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
const tmp = new Object3D();

/* ---------- 2D canvas textures ---------- */

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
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
// The brand mark: a dried red chilli with a green cap.
function chiliMark(g, x, y, s, body = RED, cap = '#4d6b2a') {
  g.save();
  g.translate(x, y); g.scale(s, s); g.rotate(-0.35);
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(-40, -8);
  g.bezierCurveTo(-10, -20, 30, -12, 56, 18);
  g.bezierCurveTo(22, 4, -12, 10, -40, 10);
  g.closePath(); g.fill();
  g.fillStyle = cap;
  g.beginPath(); g.ellipse(-42, 1, 9, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-62, -2, 18, 5);
  g.restore();
}
// Fine weave for jute: a warm base with crossed threads and speckles.
function jute(g, w, h, base) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let y = 0; y < h; y += 6) { g.fillStyle = `rgba(90,60,25,${0.08 + r() * 0.1})`; g.fillRect(0, y, w, 2); }
  for (let x = 0; x < w; x += 6) { g.fillStyle = `rgba(255,240,200,${0.06 + r() * 0.08})`; g.fillRect(x, 0, 2, h); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(70,45,15,${r() * 0.18})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1.5); }
}
// A speckled surface, for powder heaps and the inside of the jar.
function seedTex(base, dark, light, seed) {
  const t = tex(256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = r() > 0.5 ? dark : light;
      c.globalAlpha = 0.25 + r() * 0.45;
      c.beginPath(); c.ellipse(r() * w, r() * h, 3 + r() * 3, 2 + r() * 2, r() * 3, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`400 64px ${SERIF}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

function start() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !low, powerPreference: 'high-performance' });
  } catch (e) { return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const M = materials();
  const views = [];
  const build = {
    hero: () => hero(M),
    haldi: () => haldiBowl(M),
    mirch: () => mirchBowl(M),
    dhaniya: () => dhaniyaJar(M),
    jeera: () => pouch(M, { color: 0x5a3418, title: 'Jeera', sub: 'Cumin powder', size: '100 g', fill: '#8a6a3e', spill: 'cumin' }),
    garam: () => garamBox(M),
    whole: () => wholeBoard(M),
    clean: () => chiliSack(M),
    roast: () => kadhai(M),
    grind: () => grinder(M),
    pack: () => pouch(M, { color: 0x9e1f16, title: 'Mirchi', sub: 'Red chilli powder', size: '200 g', fill: '#b8281a', spill: 'chili' }),
    pound: () => mortar(M),
  };
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = build[el.dataset.view];
    if (b) views.push(makeView(el, b(), env));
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
      v.rect = r;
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
  scene.add(new HemisphereLight(0xfff4e2, 0x5a3420, 0.6));
  const key = new DirectionalLight(0xfff1d6, 1.5);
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
  if (!model.noShadow) scene.add(contactShadow(wide * 1.15));

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.1, 60);
  const v = {
    el, scene, camera, pivot, model, rect: null,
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
    camera.lookAt(0, cy * 0.92, 0);
    camera.updateProjectionMatrix();
  }

  v.update = (t, dt, pointer) => {
    const aspect = v.rect.width / v.rect.height;
    if (model.update && model.full) {
      fit(aspect, reduce ? 0 : pointer.x, reduce ? 0 : pointer.y);
      return model.update(t, dt, v, reduce, pointer);
    }
    if (aspect !== v.aspect) { v.aspect = aspect; fit(aspect); }
    v.hover += (v.hoverT - v.hover) * Math.min(1, dt * 5);
    if (!v.drag) {
      v.rot += v.vel * dt;
      v.vel *= Math.pow(0.04, dt);
      if (!reduce) v.rot += (model.spin ?? 0.35) * (1 + v.hover * 2.2) * dt;
    }
    // Views that only make sense from the front (the soil cut-away) swing
    // gently and spring back instead of turning all the way round.
    if (model.clamp) {
      const lim = model.clamp;
      if (Math.abs(v.rot) > lim) { v.rot = MathUtils.clamp(v.rot, -lim, lim); v.vel = 0; }
      if (!v.drag) v.rot += ((model.rot || 0) - v.rot) * Math.min(1, dt * 0.8);
    }
    const sway = model.sway && !reduce ? Math.sin(t * 0.45 + v.phase) * model.sway : 0;
    pivot.rotation.y = v.rot + sway;
    pivot.position.y = (reduce || model.still ? 0 : Math.sin(t * 1.3 + v.phase) * 0.03) + v.hover * 0.06;
    if (model.update) model.update(t, dt, v, reduce);
    return Math.abs(v.vel) > 0.01 || !!v.drag;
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
    const card = el.closest('.card') || el.closest('article') || el.closest('li') || el;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
    card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  }
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(50,25,10,0.42)');
    grd.addColorStop(0.45, 'rgba(50,25,10,0.16)');
    grd.addColorStop(1, 'rgba(50,25,10,0)');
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

function powderTex(base, dark, light, seed) {
  const t = tex(256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = r() > 0.5 ? dark : light;
      c.globalAlpha = 0.2 + r() * 0.4;
      const s = 0.8 + r() * 2.2;
      c.fillRect(r() * w, r() * h, s, s);
    }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

function materials() {
  const std = (o) => new MeshStandardMaterial(o);
  const phys = (o) => new MeshPhysicalMaterial(o);
  const stoneMap = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#6f6a64'; g.fillRect(0, 0, w, h);
    const r = rng(61);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(35,30,28,${r() * 0.4})` : `rgba(200,195,185,${r() * 0.3})`;
      const s = 0.6 + r() * 1.4; g.fillRect(r() * w, r() * h, s, s);
    }
  });
  stoneMap.wrapS = stoneMap.wrapT = RepeatWrapping;
  const woodMap = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#a7703e'; g.fillRect(0, 0, w, h);
    const r = rng(71);
    for (let i = 0; i < 90; i++) {
      const y = r() * h;
      g.strokeStyle = `rgba(${r() > 0.5 ? '90,50,20' : '210,160,100'},${0.15 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6);
      g.stroke();
    }
  });
  woodMap.wrapS = woodMap.wrapT = RepeatWrapping;
  return {
    vc: phys({ vertexColors: true, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.4 }),
    vcSide: std({ vertexColors: true, roughness: 0.75, side: DoubleSide }),
    pepper: phys({ color: 0x2b1c14, roughness: 0.6, clearcoat: 0.3 }),
    cardamom: phys({ color: 0x74894a, roughness: 0.55, clearcoat: 0.2 }),
    coriander: std({ color: 0xb79c5e, roughness: 0.75 }),
    cumin: std({ color: 0x8b6c40, roughness: 0.7 }),
    mustard: phys({ color: 0x3e2618, roughness: 0.35, clearcoat: 0.6 }),
    methi: phys({ color: 0xd09c3a, roughness: 0.5, clearcoat: 0.2 }),
    root: std({ color: 0xa8712f, roughness: 0.85 }),
    rootCut: std({ color: 0xf0a020, roughness: 0.6 }),
    cinnamon: std({ color: 0x6e3a1e, roughness: 0.8, side: DoubleSide }),
    chiliDust: new MeshBasicMaterial({ color: 0xb8281a, toneMapped: false }),
    dust: std({ color: 0x7a4a26, roughness: 1 }),
    steel: phys({ color: 0xdadde0, metalness: 1, roughness: 0.2, side: DoubleSide }),
    iron: phys({ color: 0x3b3735, metalness: 0.75, roughness: 0.45, side: DoubleSide }),
    brass: phys({ color: 0xd4a24a, metalness: 1, roughness: 0.28 }),
    wood: phys({ map: woodMap, roughness: 0.55, clearcoat: 0.25 }),
    woodDark: phys({ color: 0x6a3f22, roughness: 0.6, clearcoat: 0.2 }),
    clay: phys({ color: 0xb35d36, roughness: 0.82, side: DoubleSide }),
    clayDark: std({ color: 0x86412a, roughness: 0.9 }),
    stone: std({ map: stoneMap, roughness: 0.95, side: DoubleSide }),
    paint: phys({ color: 0x2e6a63, roughness: 0.4, clearcoat: 0.5 }),
    paintDark: phys({ color: 0x24323a, roughness: 0.45, clearcoat: 0.3 }),
    rubber: std({ color: 0x1d1d1d, roughness: 0.8 }),
    twine: std({ color: 0x8a6a3a, roughness: 0.9 }),
    glass: phys({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, side: DoubleSide }),
  };
}
const POW = {
  haldi: ['#e3a51b', '#c4820c', '#f6cc4e'],
  mirch: ['#b8281a', '#80150c', '#d9502e'],
  dhaniya: ['#c2a067', '#957444', '#dcc394'],
  jeera: ['#8a6a3e', '#5f4524', '#b08f5c'],
  garam: ['#7a4a26', '#4f2c14', '#a26c3c'],
};

/* ---------- whole spices ---------- */

const G = {};
function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
// A dried red chilli: a wrinkled, tapering, slightly curved pod with a green cap.
function chiliGeo() {
  if (G.chili) return G.chili;
  const curve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.12, 0.025, 0), new Vector3(0.26, 0.03, 0.015), new Vector3(0.4, 0.0, 0.01), new Vector3(0.5, -0.06, 0)]);
  const TS = 40, RS = 12;
  const body = new TubeGeometry(curve, TS, 1, RS, false);
  const p = body.attributes.position;
  const c = new Vector3(), v = new Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS;
    curve.getPointAt(t, c);
    const r = t < 0.15 ? MathUtils.lerp(0.036, 0.05, t / 0.15) : 0.05 * Math.pow(1 - (t - 0.15) / 0.85, 0.75) + 0.003;
    for (let j = 0; j <= RS; j++) {
      const idx = i * (RS + 1) + j;
      v.fromBufferAttribute(p, idx).sub(c);
      const a = (j / RS) * Math.PI * 2;
      const k = 1 + 0.1 * Math.sin(a * 4 + t * 9) + 0.05 * Math.sin(a * 7 - t * 15);
      v.multiplyScalar(r * k);
      v.y *= 0.8;
      p.setXYZ(idx, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  body.computeVertexNormals();
  paint(body, 0x9a1d12);
  const cap = new SphereGeometry(0.043, 12, 8); cap.scale(0.55, 1, 1); paint(cap, 0x5b6a2a);
  const stem = new CylinderGeometry(0.007, 0.009, 0.11, 6); stem.rotateZ(Math.PI / 2 - 0.3); stem.translate(-0.06, 0.015, 0); paint(stem, 0x6f7a34);
  G.chili = mergeGeometries([body, cap, stem]);
  G.chili.translate(-0.18, 0, 0);
  G.chili.computeBoundingSphere();
  return G.chili;
}
// Star anise: eight boat-shaped arms with a shiny seed in each.
function aniseGeo() {
  if (G.anise) return G.anise;
  const parts = [];
  for (let k = 0; k < 8; k++) {
    const arm = new SphereGeometry(0.05, 10, 6);
    arm.scale(1, 0.42, 0.42);
    const p = arm.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x > 0.02) p.setY(i, p.getY(i) * (1 - (x - 0.02) * 12) + (x - 0.02) * 0.4); }
    arm.computeVertexNormals();
    arm.translate(0.062, 0, 0); arm.rotateY((k * Math.PI) / 4);
    parts.push(paint(arm, 0x5e3118));
    const seed = new SphereGeometry(0.015, 8, 6); seed.scale(1.4, 0.7, 0.9);
    seed.translate(0.055, 0.017, 0); seed.rotateY((k * Math.PI) / 4);
    parts.push(paint(seed, 0xbf8a48));
  }
  const mid = new CylinderGeometry(0.018, 0.02, 0.034, 8); parts.push(paint(mid, 0x4a2412));
  G.anise = mergeGeometries(parts);
  return G.anise;
}
// Cinnamon: a bark sheet rolled into a quill (two open, nested tubes).
function cinnamonGeo() {
  if (G.cinn) return G.cinn;
  const a = new CylinderGeometry(0.045, 0.045, 0.6, 22, 1, true, 0, 5.3);
  const b = new CylinderGeometry(0.031, 0.031, 0.6, 18, 1, true, 2.6, 5.0);
  const p = a.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.03 * Math.sin(p.getY(i) * 40); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  G.cinn = mergeGeometries([a, b]);
  G.cinn.computeVertexNormals();
  G.cinn.rotateZ(Math.PI / 2);
  return G.cinn;
}
function cardamomGeo() {
  if (G.card) return G.card;
  const geo = new SphereGeometry(0.032, 14, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const k = 1 + 0.08 * Math.cos(3 * Math.atan2(z, x));
    p.setX(i, x * 0.72 * k); p.setZ(i, z * 0.72 * k); p.setY(i, p.getY(i) * 1.3);
  }
  geo.computeVertexNormals();
  geo.rotateZ(Math.PI / 2);
  return (G.card = geo);
}
function pepperGeo() {
  if (G.pep) return G.pep;
  const geo = new SphereGeometry(0.024, 12, 9);
  const p = geo.attributes.position; const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.08 * Math.sin(v.x * 260) * Math.sin(v.y * 230) * Math.sin(v.z * 250);
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return (G.pep = geo);
}
function cloveGeo() {
  if (G.clove) return G.clove;
  const stem = new CylinderGeometry(0.009, 0.005, 0.085, 6); stem.translate(0, -0.042, 0);
  const head = new SphereGeometry(0.015, 8, 6); head.translate(0, 0.01, 0);
  const parts = [paint(stem, 0x4a2414), paint(head, 0x6e3c20)];
  for (let k = 0; k < 4; k++) {
    const s = new ConeGeometry(0.007, 0.022, 4); s.translate(0.012, 0.002, 0); s.rotateY((k * Math.PI) / 2);
    parts.push(paint(s, 0x3e1d10));
  }
  G.clove = mergeGeometries(parts);
  G.clove.rotateZ(Math.PI / 2);
  return G.clove;
}
// A turmeric root: a ringed, knobbly rhizome with two short fingers.
function rootGeo() {
  if (G.root) return G.root;
  const a = new CapsuleGeometry(0.045, 0.24, 6, 12, 8); a.rotateZ(Math.PI / 2);
  const b = new CapsuleGeometry(0.032, 0.11, 6, 10, 4); b.rotateZ(0.7); b.translate(0.06, 0.06, 0.01);
  const c = new CapsuleGeometry(0.028, 0.09, 6, 10, 4); c.rotateZ(-0.9); c.rotateY(0.6); c.translate(-0.07, 0.05, -0.02);
  const geo = mergeGeometries([a, b, c]);
  const p = geo.attributes.position; const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.06 * Math.sin(v.x * 70) + 0.04 * Math.sin(v.y * 50 + v.z * 30);
    p.setXYZ(i, v.x, v.y * k, v.z * k);
  }
  geo.computeVertexNormals();
  return (G.root = geo);
}
function corianderGeo() {
  if (G.cor) return G.cor;
  const geo = new SphereGeometry(0.022, 14, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const k = 1 + 0.05 * Math.cos(10 * Math.atan2(z, x));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return (G.cor = geo);
}
function cuminGeo() {
  if (G.cum) return G.cum;
  const geo = new SphereGeometry(0.011, 10, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.12 * Math.cos(5 * Math.atan2(z, y));
    p.setX(i, p.getX(i) * 3.2); p.setY(i, y * k); p.setZ(i, z * k);
  }
  const q = geo.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i) / 0.035; q.setY(i, q.getY(i) - 0.006 * x * x); }
  geo.computeVertexNormals();
  return (G.cum = geo);
}
const mustardGeo = () => (G.mus ||= new SphereGeometry(0.011, 8, 6));
const methiGeo = () => (G.methi ||= new RoundedBoxGeometry(0.022, 0.012, 0.016, 1, 0.004));

const SPICE = {
  chili: (M) => [chiliGeo(), M.vc, 1],
  anise: (M) => [aniseGeo(), M.vc, 1],
  cinnamon: (M) => [cinnamonGeo(), M.cinnamon, 1],
  cardamom: (M) => [cardamomGeo(), M.cardamom, 1],
  pepper: (M) => [pepperGeo(), M.pepper, 1],
  clove: (M) => [cloveGeo(), M.vc, 1],
  root: (M) => [rootGeo(), M.root, 1],
  coriander: (M) => [corianderGeo(), M.coriander, 1],
  cumin: (M) => [cuminGeo(), M.cumin, 1],
  mustard: (M) => [mustardGeo(), M.mustard, 1],
  methi: (M) => [methiGeo(), M.methi, 1],
};

// Scatter one kind of spice over a dome (or flat ground when height is 0).
function heap(geo, mat, n, R, height, baseY, seed, { jitter = 0.3, flatten = 1, offset = [0, 0], lie = 0, scale = 1 } = {}) {
  const mesh = new InstancedMesh(geo, mat, n);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * R;
    const y = baseY + height * (1 - (d / R) * (d / R));
    tmp.position.set(Math.cos(a) * d + offset[0], y + lie, Math.sin(a) * d + offset[1]);
    tmp.rotation.set((r() - 0.5) * 3 * flatten, r() * 6.28, (r() - 0.5) * 3 * flatten);
    tmp.scale.setScalar(scale * (1 - jitter / 2 + r() * jitter));
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  }
  return mesh;
}
// Lay whole spices of one kind on the ground at given spots.
function scatter(M, kind, spots, seed, { y = 0, scale = 1 } = {}) {
  const [geo, mat] = SPICE[kind](M);
  const mesh = new InstancedMesh(geo, mat, spots.length);
  const r = rng(seed);
  spots.forEach(([x, z, yaw], i) => {
    tmp.position.set(x, y, z);
    tmp.rotation.set((r() - 0.5) * 0.3, yaw ?? r() * 6.28, (r() - 0.5) * 0.3);
    tmp.scale.setScalar(scale * (0.9 + r() * 0.2));
    tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix);
  });
  return mesh;
}
// The lift each kind needs so it sits on the ground, not in it.
const LIE = { chili: 0.04, anise: 0.017, cinnamon: 0.045, cardamom: 0.024, pepper: 0.022, clove: 0.012, root: 0.045, coriander: 0.02, cumin: 0.01, mustard: 0.01, methi: 0.006 };
function spill(M, kind, n, R, seed, offset = [0, 0], scale = 1) {
  const [geo, mat] = SPICE[kind](M);
  return heap(geo, mat, n, R, 0, LIE[kind] * scale, seed, { flatten: 0.12, offset, scale, jitter: 0.2 });
}

// A soft cone of ground spice.
function powder(R, h, baseY, cols, seed, rep = 2) {
  const m = new MeshStandardMaterial({ map: powderTex(cols[0], cols[1], cols[2], seed), roughness: 1 });
  m.map.repeat.set(rep, rep);
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const d = R * (1 - i / 12);
    const k = d / R;
    pts.push([d, baseY + h * (1 - Math.pow(k, 1.35)) * (1 - 0.18 * Math.pow(1 - k, 6))]);
  }
  return new Mesh(lathe(pts, 56), m);
}

/* ---------- vessels ---------- */

function katori(M, R = 0.27) {
  const s = R / 0.27;
  return new Mesh(lathe([[0, 0.06], [0.16, 0.06], [0.2, 0.075], [0.25, 0.17], [0.268, 0.27], [0.275, 0.29], [0.262, 0.29], [0.252, 0.2], [0.19, 0.11], [0, 0.1]].map(([x, y]) => [x * s, y * s]), 48), M.steel);
}
function spoon(M, len = 0.5) {
  const g = new Group();
  const handle = new Mesh(new CylinderGeometry(0.012, 0.016, len, 10), M.steel);
  handle.rotation.z = Math.PI / 2; handle.position.x = len / 2 + 0.06;
  const bowl = new Mesh(new SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.steel);
  bowl.scale.set(1.3, 0.45, 1);
  g.add(handle, bowl);
  return g;
}

/* ---------- labels ---------- */

function labelTex(w, h, { bg = '#fbf1df', band = RED, title, sub, size, dark = false, big = 1 }) {
  return tex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = band; c.fillRect(0, 0, w, h * 0.04); c.fillRect(0, h * 0.96, w, h * 0.04);
    chiliMark(c, w / 2, h * 0.13, w / 520, RED);
    c.fillStyle = dark ? '#fbf1df' : INK; c.textBaseline = 'middle';
    c.font = `600 ${Math.round(w * 0.1)}px ${SERIF}`; spaced(c, BRAND, w / 2, h * 0.27, w * 0.012);
    c.textAlign = 'center';
    c.font = `600 ${Math.round(w * 0.16 * big)}px ${SERIF}`; c.fillText(title, w / 2, h * 0.5);
    c.fillStyle = dark ? '#f1d9a8' : '#6a4a34'; c.font = `500 ${Math.round(w * 0.06)}px ${SANS}`; c.fillText(sub, w / 2, h * 0.65);
    c.fillStyle = dark ? GOLD : RED; c.font = `700 ${Math.round(w * 0.085)}px ${SANS}`; c.fillText(size, w / 2, h * 0.82);
  });
}

/* ---------- product views ---------- */

function haldiBowl(M) {
  const g = new Group();
  const bowl = new Mesh(lathe([[0, 0], [0.3, 0], [0.36, 0.03], [0.55, 0.22], [0.66, 0.38], [0.68, 0.41], [0.63, 0.4], [0.52, 0.26], [0.34, 0.1], [0, 0.09]]), M.clay);
  const rim = new Mesh(new TorusGeometry(0.655, 0.025, 8, 64), M.clayDark);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.405;
  g.add(bowl, rim, powder(0.62, 0.34, 0.32, POW.haldi, 3));
  g.add(scatter(M, 'root', [[0.55, 0.65, 0.4], [0.85, 0.3, 1.6], [-0.35, 0.78, -0.3]], 5, { y: 0.045, scale: 1.6 }));
  // A cut slice shows the orange inside.
  const slice = new Mesh(new CylinderGeometry(0.065, 0.065, 0.03, 20), [M.root, M.rootCut, M.rootCut]);
  slice.position.set(0.15, 0.015, 0.85);
  g.add(slice);
  return { group: g, elev: 0.45, rot: 0.3, spin: 0.25 };
}

function mirchBowl(M) {
  const g = new Group();
  const bowl = new Mesh(lathe([[0, 0], [0.34, 0], [0.38, 0.02], [0.52, 0.12], [0.62, 0.3], [0.64, 0.37], [0.61, 0.37], [0.59, 0.31], [0.49, 0.15], [0.35, 0.06], [0, 0.05]]), M.woodDark);
  g.add(bowl, powder(0.6, 0.3, 0.3, POW.mirch, 7));
  g.add(scatter(M, 'chili', [[0.55, 0.62, -0.5], [0.8, 0.25, 1.0], [-0.2, 0.82, 0.2], [0.25, 0.85, -1.3]], 9, { y: 0.04, scale: 1.7 }));
    return { group: g, elev: 0.45, rot: 0.3 };
}

function dhaniyaJar(M) {
  const g = new Group();
  const H = 0.9;
  const fill = new Mesh(new CylinderGeometry(0.335, 0.335, 0.62, 48),
    new MeshStandardMaterial({ map: powderTex(...POW.dhaniya, 11), roughness: 1 }));
  fill.material.map.repeat.set(3, 1.4);
  fill.position.y = 0.33;
  g.add(fill, powder(0.33, 0.06, 0.64, POW.dhaniya, 12));
  const glass = new Mesh(lathe([[0, 0.01], [0.33, 0.01], [0.36, 0.03], [0.37, 0.1], [0.37, H - 0.1], [0.34, H - 0.04], [0.31, H - 0.02], [0.31, H + 0.02]], 56), M.glass);
  glass.renderOrder = 2;
  const lid = new Mesh(new CylinderGeometry(0.33, 0.33, 0.12, 48), M.wood);
  lid.position.y = H + 0.07;
  const label = new Mesh(new CylinderGeometry(0.376, 0.376, 0.4, 40, 1, true, -0.85, 1.7),
    new MeshStandardMaterial({ roughness: 0.7, side: DoubleSide, map: labelTex(640, 400, { title: 'Dhaniya', sub: 'Coriander powder', size: '200 g', band: '#5b6a2a' }) }));
  label.position.y = 0.4;
  g.add(glass, lid, label);
  g.add(spill(M, 'coriander', 26, 0.32, 13, [0.42, 0.42], 1.3));
  return { group: g, rot: -0.2, spin: 0.3, elev: 0.25 };
}

function pouch(M, { color, title, sub, size, fill, spill: kind }) {
  const g = new Group();
  const geo = new RoundedBoxGeometry(0.78, 1.04, 0.16, 4, 0.06);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = Math.cos((y / 0.52) * Math.PI / 2) * (1 - Math.pow(Math.abs(p.getX(i)) / 0.39, 4));
    p.setZ(i, p.getZ(i) * (0.35 + 0.9 * Math.max(0, k)));
    if (y < -0.4) p.setZ(i, p.getZ(i) * (1 + (-0.4 - y) * 4));
  }
  geo.computeVertexNormals();
  const bag = new Mesh(geo, new MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6 }));
  bag.position.y = 0.52;
  const seal = new Mesh(new BoxGeometry(0.78, 0.07, 0.03), new MeshStandardMaterial({ color: new Color(color).multiplyScalar(0.7), roughness: 0.5 }));
  seal.position.y = 0.98;
  const label = new Mesh(new PlaneGeometry(0.62, 0.74), new MeshStandardMaterial({
    roughness: 0.6,
    map: tex(512, 612, (c, w, h) => {
      c.fillStyle = '#fbf1df'; c.fillRect(0, 0, w, h);
      chiliMark(c, w / 2, 50, 0.85);
      c.fillStyle = INK; c.textBaseline = 'middle';
      c.font = `600 60px ${SERIF}`; spaced(c, BRAND, w / 2, 112, 8);
      c.textAlign = 'center';
      // A clear window showing the powder inside.
      c.save();
      c.beginPath(); c.ellipse(w / 2, 240, 150, 76, 0, 0, Math.PI * 2); c.clip();
      c.fillStyle = fill; c.fillRect(0, 160, w, 170);
      const r = rng(51);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.18)';
        c.fillRect(90 + r() * 330, 160 + r() * 170, 2, 2);
      }
      c.restore();
      c.strokeStyle = '#' + new Color(color).getHexString(); c.lineWidth = 5;
      c.beginPath(); c.ellipse(w / 2, 240, 150, 76, 0, 0, Math.PI * 2); c.stroke();
      c.fillStyle = INK; c.font = `600 80px ${SERIF}`;
      c.fillText(title, w / 2, 395);
      c.font = `500 32px ${SANS}`; c.fillStyle = '#6a4a34';
      c.fillText(sub, w / 2, 455);
      c.fillStyle = RED; c.font = `700 52px ${SANS}`;
      c.fillText(size, w / 2, 535);
    }),
  }));
  label.position.set(0, 0.5, 0.137);
  g.add(bag, seal, label);
  g.add(powder(0.26, 0.1, 0, POW[kind === 'chili' ? 'mirch' : 'jeera'], 52));
  g.children[g.children.length - 1].position.set(0.42, 0, 0.42);
  if (kind === 'chili') g.add(scatter(M, 'chili', [[-0.45, 0.45, 0.9], [-0.2, 0.62, -0.4]], 54, { y: 0.04, scale: 1.4 }));
  else g.add(spill(M, 'cumin', 40, 0.28, 54, [-0.32, 0.45], 1.6));
  return { group: g, rot: 0.3 };
}

function garamBox(M) {
  const g = new Group();
  const box = new Mesh(new RoundedBoxGeometry(0.62, 0.9, 0.3, 3, 0.025), new MeshPhysicalMaterial({ color: 0x5a1a12, roughness: 0.45, clearcoat: 0.4 }));
  box.position.y = 0.45;
  const front = new Mesh(new PlaneGeometry(0.58, 0.86), new MeshStandardMaterial({
    roughness: 0.55,
    map: labelTex(512, 760, { bg: '#5a1a12', band: GOLD, title: 'Garam', sub: 'masala · whole spice blend', size: '100 g', dark: true, big: 1.05 }),
  }));
  front.position.set(0, 0.45, 0.152);
  g.add(box, front);
  g.add(scatter(M, 'anise', [[0.5, 0.35], [-0.42, 0.5], [0.15, 0.6]], 61, { y: 0.017, scale: 1.4 }));
  g.add(scatter(M, 'cinnamon', [[0.55, 0.0, 0.5], [-0.15, 0.48, 1.4]], 62, { y: 0.06, scale: 1.3 }));
  g.add(spill(M, 'cardamom', 7, 0.25, 63, [0.32, 0.62], 1.4));
  g.add(spill(M, 'clove', 9, 0.25, 64, [-0.2, 0.7], 1.4));
  g.add(spill(M, 'pepper', 12, 0.2, 65, [0.68, 0.48], 1.4));
  return { group: g, rot: 0.25 };
}

function board(M, R, H = 0.07) {
  return new Mesh(lathe([[0, 0], [R - 0.03, 0], [R, 0.02], [R, H - 0.02], [R - 0.03, H], [0, H]], 80), M.wood);
}

function wholeBoard(M) {
  const g = new Group();
  const H = 0.07;
  g.add(board(M, 0.85, H));
  const y = H;
  const add = (kind, n, R, seed, off, scale = 1.25) => {
    const [geo, mat] = SPICE[kind](M);
    g.add(heap(geo, mat, n, R, 0.05 * scale, y + LIE[kind] * scale, seed, { offset: off, scale, flatten: 0.6, jitter: 0.25 }));
  };
  add('pepper', low ? 30 : 50, 0.2, 71, [-0.35, -0.3]);
  add('cardamom', 22, 0.2, 72, [0.35, -0.32]);
  add('clove', 26, 0.18, 73, [-0.42, 0.25]);
  add('cumin', low ? 70 : 120, 0.18, 74, [0.4, 0.3], 1.4);
  g.add(scatter(M, 'anise', [[0, 0.05], [0.1, -0.12], [-0.12, -0.05]], 75, { y: y + 0.02, scale: 1.3 }));
  const sticks = scatter(M, 'cinnamon', [[0.0, 0.5, 0.1], [0.04, 0.58, 0.05]], 76, { y: y + 0.055, scale: 1.1 });
  g.add(sticks);
  g.add(scatter(M, 'chili', [[-0.05, -0.55, 0.2]], 77, { y: y + 0.05, scale: 1.4 }));
  return { group: g, elev: 0.75, rot: 0.2, spin: 0.25 };
}

/* ---------- how we make it ---------- */

function sackLabel(name, size) {
  return tex(1024, 1024, (g, w, h) => {
    jute(g, w, h, '#c9a46a');
    const cx = w / 2;
    g.strokeStyle = 'rgba(58,26,16,0.85)'; g.lineWidth = 6;
    g.strokeRect(cx - 160, 330, 320, 420);
    chiliMark(g, cx, 415, 1.3);
    g.fillStyle = INK; g.textBaseline = 'middle';
    g.font = `600 62px ${SERIF}`;
    spaced(g, BRAND, cx, 525, 6);
    g.font = `700 36px ${SANS}`; g.textAlign = 'center';
    name.toUpperCase().split(' ').forEach((wd, i) => g.fillText(wd, cx, 595 + i * 42));
    g.fillStyle = RED; g.font = `800 40px ${SANS}`;
    g.fillText(size, cx, 715);
  });
}

function chiliSack(M) {
  const g = new Group();
  const pts = [[0, 0], [0.42, 0], [0.55, 0.05], [0.6, 0.2], [0.61, 0.45], [0.6, 0.72], [0.58, 0.92], [0.56, 1.0]];
  const geo = lathe(pts, 72);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) * 0.8);
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = 1 + 0.02 * Math.sin(a * 7 + y * 6) * smooth(0.5, 1, y);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const body = new Mesh(geo, new MeshStandardMaterial({ map: sackLabel('Dry red chilli', '25 kg'), roughness: 0.95, side: DoubleSide }));
  body.rotation.y = Math.PI;
  // Rolled-down mouth.
  const roll = new Mesh(new TorusGeometry(0.56, 0.05, 10, 64), new MeshStandardMaterial({ map: tex(256, 256, (c, w, h) => jute(c, w, h, '#bf955a')), roughness: 0.95 }));
  roll.rotation.x = Math.PI / 2; roll.position.y = 1.0; roll.scale.y = 0.8;
  g.add(body, roll);
  // Chillies heaped in the open mouth.
  const [cg, cm] = SPICE.chili(M);
  const n = low ? 40 : 70;
  const chil = new InstancedMesh(cg, cm, n);
  const r = rng(81);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.5;
    tmp.position.set(Math.cos(a) * d, 0.98 + 0.16 * (1 - (d / 0.5) ** 2) + r() * 0.04, Math.sin(a) * d * 0.8);
    tmp.rotation.set((r() - 0.5) * 1.2, r() * 6.28, (r() - 0.5) * 1.2);
    tmp.scale.setScalar(1.3 + r() * 0.3);
    tmp.updateMatrix(); chil.setMatrixAt(i, tmp.matrix);
  }
  g.add(chil);
  g.add(scatter(M, 'chili', [[0.55, 0.55, 0.3], [0.75, 0.2, 1.4], [-0.5, 0.6, -0.6]], 82, { y: 0.04, scale: 1.5 }));
  return { group: g, rot: 0.25, elev: 0.3 };
}

// An iron kadhai with coriander and cumin being dry-roasted and stirred.
function kadhai(M) {
  const g = new Group();
  const pts = [[0, 0.0], [0.2, 0.0], [0.4, 0.04], [0.56, 0.14], [0.66, 0.26], [0.7, 0.34], [0.72, 0.36], [0.69, 0.36], [0.64, 0.27], [0.54, 0.17], [0.38, 0.08], [0.2, 0.045], [0, 0.04]];
  g.add(new Mesh(lathe(pts, 72), M.iron));
  [-1, 1].forEach((s) => {
    const h = new Mesh(new TorusGeometry(0.08, 0.02, 8, 24, Math.PI), M.iron);
    h.rotation.set(Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    h.position.set(s * 0.72, 0.34, 0);
    g.add(h);
  });
  const surf = (d) => 0.045 + 0.29 * Math.pow(Math.min(d, 0.64) / 0.64, 2);
  const n = low ? 60 : 110;
  const r = rng(91);
  const S = Array.from({ length: n }, (_, i) => {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.45;
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, d, ph: r() * 6.28, rx: r() * 3, ry: r() * 3, cumin: i % 3 === 0 };
  });
  const nCor = S.filter((q) => !q.cumin).length;
  const cor = new InstancedMesh(corianderGeo(), M.coriander, nCor);
  const cum = new InstancedMesh(cuminGeo(), M.cumin, n - nCor);
  const sc = 1.6;
  const place = (t) => {
    let a = 0, b = 0;
    const toss = Math.max(0, Math.sin(t * 2.2));
    S.forEach((q) => {
      const hop = toss * (0.05 + 0.05 * Math.sin(q.ph)) * Math.max(0, Math.sin(t * 2.2 + q.ph * 0.2));
      const sh = Math.sin(t * 1.1) * 0.05;
      tmp.position.set(q.x + sh * (1 - q.d), surf(q.d) + 0.03 + hop, q.z);
      tmp.rotation.set(q.rx + hop * 10, q.ry, 0);
      tmp.scale.setScalar(sc);
      tmp.updateMatrix();
      if (q.cumin) cum.setMatrixAt(b++, tmp.matrix); else cor.setMatrixAt(a++, tmp.matrix);
    });
    cor.instanceMatrix.needsUpdate = true; cum.instanceMatrix.needsUpdate = true;
  };
  place(0);
  g.add(cor, cum);
  // Wooden spatula.
  const spat = new Group();
  const handle = new Mesh(new CylinderGeometry(0.02, 0.025, 0.8, 10), M.woodDark);
  handle.position.y = 0.4;
  const blade = new Mesh(new RoundedBoxGeometry(0.18, 0.14, 0.025, 2, 0.01), M.woodDark);
  blade.position.y = 0.04;
  spat.add(handle, blade);
  const setSpat = (t) => {
    spat.position.set(0.1 + Math.sin(t * 1.4) * 0.22, 0.1, 0.05 + Math.cos(t * 1.4) * 0.08);
    spat.rotation.set(0.15, Math.sin(t * 1.4) * 0.3, -0.55 + Math.sin(t * 1.4) * 0.1);
  };
  setSpat(0.6);
  g.add(spat);
  return {
    group: g, elev: 0.6, rot: 0.2, spin: 0.12,
    update(t, dt, v, reduced) { if (!reduced) { place(t); setSpat(t); } },
  };
}

// A small pulveriser: chillies go in the hopper, the belt turns the mill and
// red chilli powder pours from the chute into a tray.
function grinder(M) {
  const g = new Group();
  const plinth = new Mesh(new RoundedBoxGeometry(1.2, 0.1, 0.7, 2, 0.02), M.paintDark);
  plinth.position.set(-0.15, 0.05, 0);
  const body = new Mesh(new RoundedBoxGeometry(0.62, 0.6, 0.56, 3, 0.05), M.paint);
  body.position.set(0, 0.4, 0);
  const drum = new Mesh(new CylinderGeometry(0.24, 0.24, 0.1, 40), M.steel);
  drum.rotation.x = Math.PI / 2; drum.position.set(0, 0.42, 0.31);
  const bolts = new Group();
  for (let k = 0; k < 8; k++) {
    const b = new Mesh(new CylinderGeometry(0.018, 0.018, 0.03, 8), M.paintDark);
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos((k * Math.PI) / 4) * 0.19, 0.42 + Math.sin((k * Math.PI) / 4) * 0.19, 0.37);
    bolts.add(b);
  }
  const hopper = new Mesh(new CylinderGeometry(0.34, 0.1, 0.34, 4, 1, true), M.steel);
  hopper.rotation.y = Math.PI / 4; hopper.position.y = 0.87;
  const neck = new Mesh(new BoxGeometry(0.15, 0.06, 0.15), M.steel);
  neck.position.y = 0.72;
  g.add(plinth, body, drum, bolts, hopper, neck);
  g.add(heap(chiliGeo(), M.vc, low ? 14 : 22, 0.2, 0.06, 0.98, 93, { scale: 1.1, jitter: 0.2 }));
  // Motor, pulleys and belt on the left side.
  const motor = new Mesh(new CylinderGeometry(0.13, 0.13, 0.32, 28), M.paintDark);
  motor.rotation.z = Math.PI / 2; motor.position.set(-0.54, 0.24, 0);
  const shaft = new Mesh(new CylinderGeometry(0.02, 0.02, 0.45, 8), M.steel);
  shaft.rotation.z = Math.PI / 2; shaft.position.set(-0.53, 0.56, 0);
  g.add(motor, shaft);
  const wheel = (R) => {
    const w = new Group();
    const rim = new Mesh(new TorusGeometry(R, 0.018, 8, 32), M.steel);
    rim.rotation.y = Math.PI / 2;
    w.add(rim);
    for (let k = 0; k < 3; k++) {
      const s = new Mesh(new BoxGeometry(0.02, R * 2, 0.025), M.steel);
      s.rotation.x = (k * Math.PI) / 3; w.add(s);
    }
    return w;
  };
  const wA = wheel(0.07); wA.position.set(-0.74, 0.24, 0);
  const wB = wheel(0.15); wB.position.set(-0.74, 0.56, 0);
  g.add(wA, wB);
  const belt = (y1, y2, z1, z2) => {
    const len = Math.hypot(y2 - y1, z2 - z1);
    const m = new Mesh(new BoxGeometry(0.03, len, 0.012), M.rubber);
    m.position.set(-0.74, (y1 + y2) / 2, (z1 + z2) / 2);
    m.rotation.x = -Math.atan2(z2 - z1, y2 - y1);
    return m;
  };
  g.add(belt(0.24, 0.56, 0.07, 0.15), belt(0.24, 0.56, -0.07, -0.15));
  // Chute and tray.
  const chute = new Mesh(new BoxGeometry(0.14, 0.04, 0.3), M.steel);
  chute.position.set(0, 0.22, 0.48); chute.rotation.x = 0.45;
  const tray = new Mesh(lathe([[0, 0], [0.26, 0], [0.29, 0.02], [0.3, 0.08], [0.28, 0.08], [0.27, 0.03], [0, 0.02]], 48), M.steel);
  tray.position.set(0, 0, 0.84);
  const heapP = powder(0.25, 0.1, 0.02, POW.mirch, 94);
  heapP.position.copy(tray.position);
  g.add(chute, tray, heapP);
  const nP = low ? 24 : 44;
  const stream = new InstancedMesh(new SphereGeometry(0.01, 6, 4), M.chiliDust, nP);
  const r = rng(95);
  const D = Array.from({ length: nP }, () => ({ ph: r(), x: (r() - 0.5) * 0.05, z: (r() - 0.5) * 0.04 }));
  const place = (t) => {
    D.forEach((d, i) => {
      const k = (d.ph + t * 1.6) % 1;
      tmp.position.set(d.x * (1 + k), 0.16 - k * 0.12, 0.64 + d.z + k * 0.12);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(1.4 - k * 0.6);
      tmp.updateMatrix(); stream.setMatrixAt(i, tmp.matrix);
    });
    stream.instanceMatrix.needsUpdate = true;
  };
  place(0.3);
  g.add(stream);
  return {
    group: g, elev: 0.35, rot: 0.55, spin: 0.15, sway: 0,
    update(t, dt, v, reduced) {
      if (reduced) return;
      place(t);
      wA.rotation.x = -t * 9; wB.rotation.x = -t * 4.2;
      body.position.x = Math.sin(t * 60) * 0.002;
      heapP.scale.y = 1 + 0.06 * Math.sin(t * 0.7);
    },
  };
}

// A stone mortar and pestle crushing whole spices.
function mortar(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.36, 0], [0.4, 0.04], [0.45, 0.3], [0.47, 0.5], [0.48, 0.54], [0.41, 0.54], [0.37, 0.36], [0.27, 0.2], [0, 0.18]], 56), M.stone));
  g.add(powder(0.3, 0.07, 0.19, POW.garam, 101));
  g.add(heap(pepperGeo(), M.pepper, 14, 0.22, 0.05, 0.24, 102, { scale: 1.2 }));
  g.add(heap(cardamomGeo(), M.cardamom, 6, 0.2, 0.05, 0.25, 103, { scale: 1.2 }));
  const pestle = new Group();
  pestle.add(new Mesh(lathe([[0, 0], [0.11, 0.01], [0.125, 0.07], [0.1, 0.25], [0.08, 0.5], [0.085, 0.6], [0.06, 0.66], [0, 0.68]], 32), M.stone));
  g.add(pestle);
  g.add(scatter(M, 'pepper', [[0.6, 0.3], [0.68, 0.18], [0.55, 0.42], [-0.6, 0.35], [-0.5, 0.48]], 104, { y: 0.026, scale: 1.2 }));
  g.add(scatter(M, 'cardamom', [[0.4, 0.62, 0.4], [-0.66, 0.08, 1.2]], 105, { y: 0.03, scale: 1.3 }));
  g.add(scatter(M, 'cinnamon', [[0.0, 0.7, 0.2]], 106, { y: 0.05, scale: 1.2 }));
  g.add(scatter(M, 'anise', [[-0.35, 0.68]], 107, { y: 0.02, scale: 1.4 }));
  const nB = low ? 10 : 18;
  const bits = new InstancedMesh(new IcosahedronGeometry(0.012, 0), M.dust, nB);
  const r = rng(108);
  const B = Array.from({ length: nB }, () => ({ a: r() * 6.28, sp: 0.2 + r() * 0.25, up: 0.35 + r() * 0.3 }));
  const set = (t) => {
    const c = (t * 0.9) % 1;
    // Lift slowly, drop fast.
    const lift = c < 0.75 ? smooth(0, 0.75, c) : 1 - smooth(0.75, 0.86, c);
    pestle.position.set(0.04, 0.2 + lift * 0.32, 0);
    pestle.rotation.set(0, 0, -0.22 - lift * 0.08);
    const since = c >= 0.86 ? c - 0.86 : c + 0.14; // time since the last strike
    B.forEach((b, i) => {
      const k = since / 0.5;
      const on = k < 1;
      tmp.position.set(Math.cos(b.a) * b.sp * k * 0.6, 0.26 + b.up * k - 1.1 * k * k * 0.6, Math.sin(b.a) * b.sp * k * 0.6);
      tmp.rotation.set(k * 6, b.a, 0);
      tmp.scale.setScalar(on ? 1.4 * (1 - k * 0.6) : 0);
      tmp.updateMatrix(); bits.setMatrixAt(i, tmp.matrix);
    });
    bits.instanceMatrix.needsUpdate = true;
  };
  set(0.3);
  g.add(bits);
  return {
    group: g, elev: 0.45, rot: 0.2, spin: 0.15, sway: 0,
    update(t, dt, v, reduced) { set(reduced ? 0.3 : t); },
  };
}

/* ---------- hero: an open masala dabba on a wooden board ---------- */

function dabba(M) {
  const g = new Group();
  const R = 1.0, H = 0.3;
  g.add(new Mesh(lathe([[0, 0], [R - 0.04, 0], [R, 0.02], [R, H], [R + 0.02, H + 0.015], [R - 0.015, H + 0.015], [R - 0.02, 0.06], [0, 0.05]], 96), M.steel));
  const fills = [
    ['powder', 'garam'],
    ['powder', 'haldi'], ['powder', 'mirch'], ['seed', 'mustard'], ['powder', 'dhaniya'], ['seed', 'cumin'], ['seed', 'methi'],
  ];
  fills.forEach(([type, kind], i) => {
    const a = (i - 1) * (Math.PI / 3) + Math.PI / 2;
    const x = i ? Math.cos(a) * 0.6 : 0, z = i ? Math.sin(a) * 0.6 : 0;
    const k = new Group();
    k.add(katori(M));
    if (type === 'powder') k.add(powder(0.25, 0.09, 0.23, POW[kind], 110 + i, 1));
    else {
      const [geo, mat] = SPICE[kind](M);
      k.add(powder(0.25, 0.05, 0.22, kind === 'cumin' ? POW.jeera : kind === 'methi' ? ['#c9973a', '#9a6f22', '#e2b65a'] : ['#3e2618', '#25150c', '#5a3a26'], 120 + i, 1));
      k.add(heap(geo, mat, low ? 40 : 80, 0.23, 0.05, 0.24, 130 + i, { scale: kind === 'cumin' ? 1 : 1.1 }));
    }
    k.position.set(x, 0.04, z);
    g.add(k);
  });
  const sp = spoon(M, 0.42);
  sp.position.set(0.02, 0.33, 0.02); sp.rotation.set(0.05, 0.5, 0.12);
  g.add(sp);
  // The lid, which lifts away as the page scrolls.
  const lid = new Group();
  const lidMat = M.steel.clone(); lidMat.roughness = 0.38; lidMat.color.set(0xc4c8cc);
  lid.add(new Mesh(new CylinderGeometry(R + 0.03, R + 0.03, 0.025, 96), lidMat));
  const lr = new Mesh(new TorusGeometry(R + 0.03, 0.02, 8, 120), lidMat);
  lr.rotation.x = Math.PI / 2; lr.position.y = -0.02;
  lid.add(lr);
  const knob = new Mesh(new TorusGeometry(0.1, 0.022, 10, 32), lidMat);
  knob.position.y = 0.05;
  lid.add(knob);
  g.add(lid);
  const setLid = (o) => {
    lid.position.set(0.95 * o, H + 0.03 + o * 0.7, -0.85 * o);
    lid.rotation.set(0.55 * o, 0, -0.75 * o);
  };
  setLid(1);
  return { group: g, setLid };
}

function hero(M) {
  const g = new Group();
  g.add(board(M, 1.75, 0.09));
  const d = dabba(M);
  d.group.position.y = 0.09;
  g.add(d.group);
  // Whole spices round the dabba.
  const y = 0.09;
  const ring = (n, r0, r1, seed, off = 0) => {
    const r = rng(seed); const out = [];
    for (let i = 0; i < n; i++) { const a = off + (i / n) * 6.28 + (r() - 0.5) * 0.4; const rr = r0 + r() * (r1 - r0); out.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    return out;
  };
  g.add(scatter(M, 'chili', ring(7, 1.25, 1.5, 141, 0.3), 142, { y: y + 0.06, scale: 1.4 }));
  g.add(scatter(M, 'anise', ring(4, 1.18, 1.5, 143, 1.0), 144, { y: y + 0.024, scale: 1.4 }));
  g.add(scatter(M, 'cinnamon', ring(3, 1.3, 1.45, 145, 2.0), 146, { y: y + 0.06, scale: 1.3 }));
  g.add(scatter(M, 'root', ring(3, 1.25, 1.45, 147, 3.2), 148, { y: y + 0.065, scale: 1.4 }));
  g.add(scatter(M, 'cardamom', ring(9, 1.12, 1.6, 149, 0.6), 150, { y: y + 0.03, scale: 1.3 }));
  g.add(scatter(M, 'pepper', ring(low ? 16 : 28, 1.1, 1.62, 151), 152, { y: y + 0.028, scale: 1.2 }));
  g.add(scatter(M, 'clove', ring(10, 1.1, 1.6, 153, 2.4), 154, { y: y + 0.016, scale: 1.3 }));

  // Spices drifting in the air above.
  const kinds = ['chili', 'anise', 'cardamom', 'pepper', 'clove', 'cinnamon'];
  const nC = low ? 12 : 24;
  const r = rng(155);
  const drift = kinds.map((k) => { const [geo, mat] = SPICE[k](M); return new InstancedMesh(geo, mat, Math.ceil(nC / kinds.length)); });
  const C = Array.from({ length: nC }, () => ({ x: r() * 4.4 - 2.2, y: 1.2 + r() * 1.4, z: r() * 2.6 - 1.6, sp: 0.1 + r() * 0.15, ph: r() * 6.28, s: 1.2 + r() * 0.6 }));
  const placeDrift = (t) => {
    C.forEach((c, i) => {
      const x = ((c.x + t * c.sp + 2.2) % 4.4) - 2.2;
      tmp.position.set(x, c.y + Math.sin(t * 0.9 + c.ph) * 0.12, c.z + Math.cos(t * 0.6 + c.ph) * 0.1);
      tmp.rotation.set(t * 0.8 + c.ph, t * 0.6, c.ph);
      const edge = 1 - smooth(1.6, 2.2, Math.abs(x));
      tmp.scale.setScalar(c.s * edge);
      tmp.updateMatrix();
      drift[i % kinds.length].setMatrixAt(Math.floor(i / kinds.length), tmp.matrix);
    });
    drift.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  drift.forEach((m, j) => { m.count = C.filter((_, i) => i % kinds.length === j).length; });
  placeDrift(0);
  g.add(...drift);

  let spin = 0, open = 0.8;
  return {
    group: g, noShadow: false, full: true, fov: 30, margin: 1.0, elev: 0.62, size: { w: 3.7, h: 1.5 },
    update(t, dt, v, reduced) {
      const rect = v.rect;
      const pr = MathUtils.clamp(-rect.top / rect.height, 0, 1);
      const target = (reduced ? 0 : Math.sin(t * 0.18) * 0.15) + 0.15 + pr * 0.9;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      const oT = MathUtils.clamp(0.8 + pr * 0.8 + (reduced ? 0 : Math.sin(t * 0.7) * 0.05), 0, 1);
      open += (oT - open) * (reduced ? 1 : Math.min(1, dt * 4));
      d.setLid(open);
      if (!reduced) placeDrift(t);
      return Math.abs(target - spin) > 0.001 || Math.abs(oT - open) > 0.001;
    },
  };
}
