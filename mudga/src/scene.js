/*
 * Mudga Pulses (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The pulse field, pea vines, bowls, jar,
 * sack, pods and seeds are all built in code; there are no image or model
 * files. Labels are drawn on a 2D canvas and used as textures.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off wind, idle spin, the pod and seed animations
 * and parallax; the scene then redraws only on scroll, resize or drag.
 * Low-power devices get pixel ratio 1, no antialiasing, fewer plants and
 * particles, and ~30 fps.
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
  DoubleSide, NeutralToneMapping,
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

const BRAND = 'MUDGA';
const SERIF = '"Young Serif", Georgia, serif';
const SANS = '"Outfit", system-ui, sans-serif';
const INK = '#1f3d24';
const DAL = '#d99a1c';
const RED = '#b5432a';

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
// The brand mark: an open pea pod with three peas.
function podMark(g, x, y, s, shell, pea) {
  g.save();
  g.translate(x, y); g.scale(s, s); g.rotate(-0.25);
  g.fillStyle = shell;
  g.beginPath();
  g.moveTo(-56, 4);
  g.quadraticCurveTo(0, -40, 56, -6);
  g.quadraticCurveTo(0, 34, -56, 4);
  g.fill();
  g.fillStyle = pea;
  [-24, 0, 24].forEach((px) => { g.beginPath(); g.arc(px, -3, 11, 0, Math.PI * 2); g.fill(); });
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
// A speckled seed surface, for the inside of the jar and heaps.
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
    toor: () => toorKatori(M),
    chana: () => sack(M, 'Desi Chana', '30 kg'),
    moong: () => moongJar(M),
    masoor: () => masoorBowl(M),
    rajma: () => rajmaScoop(M),
    peas: () => peaPile(M),
    roots: () => roots(M),
    pod: () => podView(M),
    winnow: () => winnow(M),
    split: () => splitSeed(M),
    pack: () => pouch(M),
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
  scene.add(new HemisphereLight(0xfff6e0, 0x4a5a2a, 0.6));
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
    grd.addColorStop(0, 'rgba(30,40,15,0.42)');
    grd.addColorStop(0.45, 'rgba(30,40,15,0.16)');
    grd.addColorStop(1, 'rgba(30,40,15,0)');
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

function materials() {
  const std = (o) => new MeshStandardMaterial(o);
  const phys = (o) => new MeshPhysicalMaterial(o);
  const soilMap = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#6e4b2c'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(40,25,12,${r() * 0.35})` : `rgba(160,120,80,${r() * 0.25})`;
      const s = 1 + r() * 4;
      g.fillRect(r() * w, r() * h, s, s);
    }
  });
  soilMap.wrapS = soilMap.wrapT = RepeatWrapping;
  return {
    toor: phys({ color: 0xe8ad2c, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    chana: phys({ color: 0xbf8a4e, roughness: 0.7, clearcoat: 0.15 }),
    chanaIn: phys({ color: 0xe9be5c, roughness: 0.55 }),
    moong: phys({ color: 0x5a8a28, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    masoor: phys({ color: 0xdc6434, roughness: 0.5, clearcoat: 0.25 }),
    rajma: phys({ color: 0x7c1e24, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.2 }),
    pea: phys({ color: 0x84b93c, roughness: 0.4, clearcoat: 0.4 }),
    pod: phys({ color: 0x74a536, roughness: 0.5, clearcoat: 0.25, side: DoubleSide }),
    podPale: phys({ color: 0xa9c860, roughness: 0.55, side: DoubleSide }),
    plant: std({ vertexColors: true, roughness: 0.65, side: DoubleSide }),
    soil: std({ map: soilMap, roughness: 1 }),
    soilDark: std({ color: 0x4a3220, roughness: 1 }),
    grass: std({ color: 0x55702c, roughness: 0.85 }),
    leafDark: std({ color: 0x35592a, roughness: 0.7, flatShading: true }),
    leafLight: std({ color: 0x5f8636, roughness: 0.7, flatShading: true }),
    stem: std({ color: 0x6f8f3a, roughness: 0.7 }),
    bark: std({ color: 0x6a4a30, roughness: 0.9 }),
    wood: phys({ color: 0xa8743f, roughness: 0.55, clearcoat: 0.25 }),
    bamboo: phys({ color: 0xc9a85c, roughness: 0.5, clearcoat: 0.3 }),
    clay: phys({ color: 0xb8603a, roughness: 0.82, side: DoubleSide }),
    clayDark: std({ color: 0x8a4428, roughness: 0.9 }),
    steel: phys({ color: 0xd8dbde, metalness: 1, roughness: 0.22, side: DoubleSide }),
    twine: std({ color: 0x8a6a3a, roughness: 0.9 }),
    root: std({ color: 0xe8d9b8, roughness: 0.8 }),
    nodule: phys({ color: 0xe28b8f, roughness: 0.45, clearcoat: 0.4 }),
    air: new MeshBasicMaterial({ color: 0xbfe3ff, toneMapped: false, transparent: true, opacity: 0.9 }),
    glass: phys({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, side: DoubleSide }),
    sun: new MeshBasicMaterial({ color: 0xffd37a, toneMapped: false, transparent: true, opacity: 0.95 }),
    halo: new MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false, transparent: true, opacity: 0.28, depthWrite: false }),
  };
}

/* ---------- seed shapes ---------- */

const G = {};
// Split dal: a flat half-lens (dome on one side, flat on the other).
function dalGeo() {
  if (G.dal) return G.dal;
  const dome = new SphereGeometry(0.05, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const flat = new CircleGeometry(0.05, 12); flat.rotateX(Math.PI / 2);
  G.dal = mergeGeometries([dome, flat]);
  G.dal.scale(1, 0.42, 1);
  return G.dal;
}
// Whole lentil: a lens.
function lensGeo() {
  if (G.lens) return G.lens;
  G.lens = new SphereGeometry(0.045, 12, 8);
  G.lens.scale(1, 0.38, 1);
  return G.lens;
}
// Chickpea: a lumpy round seed with a small beak.
function chickpeaGeo() {
  if (G.chana) return G.chana;
  const geo = new IcosahedronGeometry(0.06, 2);
  const p = geo.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let k = 1 + 0.07 * Math.sin(n.x * 9 + n.y * 4) * Math.cos(n.z * 7 - n.y * 3);
    k += 0.28 * Math.pow(Math.max(0, n.x * 0.8 + n.y * 0.6), 8); // the beak
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  G.chana = geo;
  return geo;
}
// Whole moong: a small glossy oval.
function moongGeo() {
  if (G.moong) return G.moong;
  G.moong = new SphereGeometry(0.03, 10, 8);
  G.moong.scale(1.25, 0.82, 0.82);
  return G.moong;
}
// Rajma: a kidney-shaped bean.
function rajmaGeo() {
  if (G.rajma) return G.rajma;
  const geo = new SphereGeometry(0.05, 18, 12);
  geo.scale(1.9, 0.9, 1.05);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.095;
    p.setY(i, p.getY(i) - 0.035 * x * x);
  }
  geo.computeVertexNormals();
  G.rajma = geo;
  return geo;
}
function peaGeo() {
  return (G.pea ||= new SphereGeometry(0.075, 16, 12));
}

// Scatter seeds over a dome-shaped heap (or flat, when height is 0).
function heap(geo, mat, n, R, height, baseY, seed, { jitter = 0.3, flatten = 1, offset = [0, 0] } = {}) {
  const mesh = new InstancedMesh(geo, mat, n);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * R;
    const y = baseY + height * (1 - (d / R) * (d / R));
    tmp.position.set(Math.cos(a) * d + offset[0], y, Math.sin(a) * d + offset[1]);
    tmp.rotation.set((r() - 0.5) * 3 * flatten, r() * 6.28, (r() - 0.5) * 3 * flatten);
    tmp.scale.setScalar(1 - jitter / 2 + r() * jitter);
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  }
  return mesh;
}
// The solid mound under a heap, so it reads as full.
function mound(R, height, baseY, color, seed) {
  const m = new MeshStandardMaterial({ map: seedTex(color[0], color[1], color[2], seed), roughness: 0.75 });
  m.map.repeat.set(2, 2);
  const pts = [];
  for (let i = 0; i <= 8; i++) { const d = R * (1 - i / 8); pts.push([d, baseY + height * (1 - (d / R) * (d / R))]); }
  return new Mesh(lathe(pts, 48), m);
}

/* ---------- plants ---------- */

function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
const mat4 = (p, r, s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));

// One bushy pulse plant (like chana or masoor): branching stems with small
// paired leaflets and a few pods, merged into one vertex-coloured geometry.
let bushGeo;
function bushGeometry() {
  if (bushGeo) return bushGeo;
  const parts = [];
  const main = new CylinderGeometry(0.009, 0.014, 0.46, 5); main.translate(0, 0.23, 0);
  parts.push(paint(main, 0x6f8a36));
  const nB = low ? 4 : 6;
  for (let b = 0; b < nB; b++) {
    const branch = [];
    const st = new CylinderGeometry(0.004, 0.007, 0.3, 4); st.translate(0, 0.15, 0);
    branch.push(paint(st, 0x6f8a36));
    for (let k = 0; k < 4; k++) {
      [-1, 1].forEach((side) => {
        const leaf = new SphereGeometry(0.03, 5, 3);
        leaf.scale(1, 0.22, 0.55);
        leaf.translate(side * 0.032, 0.07 + k * 0.06, 0);
        leaf.rotateY(k * 0.5);
        branch.push(paint(leaf, k % 2 ? 0x5e8a32 : 0x74a03c));
      });
    }
    const tip = new SphereGeometry(0.03, 5, 3); tip.scale(0.55, 1, 0.22); tip.translate(0, 0.32, 0);
    branch.push(paint(tip, 0x74a03c));
    if (b % 2 === 0) {
      const pod = new SphereGeometry(0.024, 7, 5); pod.scale(0.8, 1.6, 0.8); pod.translate(0.03, 0.2, 0.02);
      branch.push(paint(pod, 0xb3c95e));
    }
    const merged = mergeGeometries(branch);
    const lean = b % 2 ? 0.7 : -0.7;
    merged.applyMatrix4(mat4([0, 0.12 + b * 0.055, 0], [0, b * 1.3, lean], 0.9 + (b % 3) * 0.08));
    parts.push(merged);
  }
  const crown = new SphereGeometry(0.04, 6, 4); crown.scale(1, 0.5, 1); crown.translate(0, 0.48, 0);
  parts.push(paint(crown, 0x5e8a32));
  bushGeo = mergeGeometries(parts);
  bushGeo.computeBoundingSphere();
  return bushGeo;
}

// A bamboo stake with a pea vine climbing it: leaves, white flowers and
// hanging pods, all in one geometry.
let vineGeo;
function vineGeometry() {
  if (vineGeo) return vineGeo;
  const parts = [];
  const r = rng(41);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, a = t * Math.PI * 6;
    pts.push(new Vector3(Math.cos(a) * 0.05, 0.04 + t * 1.05, Math.sin(a) * 0.05));
  }
  const curve = new CatmullRomCurve3(pts);
  parts.push(paint(new TubeGeometry(curve, 80, 0.008, 5, false), 0x6f9a36));
  for (let i = 0; i < 18; i++) {
    const t = 0.08 + (i / 18) * 0.9;
    const p = curve.getPointAt(t);
    const out = new Vector3(p.x, 0, p.z).normalize();
    const leaf = new SphereGeometry(0.045, 6, 4);
    leaf.scale(1, 0.2, 0.62);
    leaf.applyMatrix4(mat4([p.x + out.x * 0.05, p.y, p.z + out.z * 0.05], [0.2, Math.atan2(-out.z, out.x), -0.3]));
    parts.push(paint(leaf, i % 2 ? 0x5a8a30 : 0x78a840));
    if (i % 3 === 1) {
      const pod = new SphereGeometry(0.03, 8, 5);
      pod.scale(0.75, 3, 0.85);
      pod.applyMatrix4(mat4([p.x + out.x * 0.08, p.y - 0.07, p.z + out.z * 0.08], [0.15 * (r() - 0.5), r() * 3, 0.25]));
      parts.push(paint(pod, 0x8cbf44));
    } else if (i % 3 === 2 && i > 6) {
      const fl = new SphereGeometry(0.02, 6, 4);
      fl.applyMatrix4(mat4([p.x + out.x * 0.07, p.y + 0.02, p.z + out.z * 0.07], [0, 0, 0]));
      parts.push(paint(fl, 0xf7f3ea));
    }
  }
  vineGeo = mergeGeometries(parts);
  vineGeo.computeBoundingSphere();
  return vineGeo;
}

function tree(M, seed = 3, scale = 1) {
  const g = new Group();
  const trunk = new Mesh(new CylinderGeometry(0.07, 0.12, 0.9, 10), M.bark);
  trunk.position.y = 0.45;
  g.add(trunk);
  const r = rng(seed);
  const geo = new IcosahedronGeometry(0.32, 1);
  for (let i = 0; i < 9; i++) {
    const a = r() * 6.28, d = 0.15 + r() * 0.35;
    const m = new Mesh(geo, r() > 0.5 ? M.leafDark : M.leafLight);
    m.position.set(Math.cos(a) * d, 0.95 + r() * 0.35, Math.sin(a) * d);
    m.scale.setScalar(0.7 + r() * 0.5);
    m.scale.y *= 0.8;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

/* ---------- the pea pod ---------- */

// A pea pod along x, hinged at its lower seam. open 0 = closed, 1 = wide open.
function peaPod(M, { peas = 6, length = 1, mat } = {}) {
  const g = new Group();
  const R = 0.13;
  const half = new SphereGeometry(R, 28, 12, 0, Math.PI, 0, Math.PI);
  half.scale(length / (2 * R), 1, 1);
  const p = half.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (length / 2);
    // Pointy ends and a gentle curve.
    const taper = Math.pow(Math.max(0, 1 - x * x), 0.18);
    p.setY(i, p.getY(i) * taper + 0.07 * (1 - x * x));
    p.setZ(i, p.getZ(i) * taper * 0.85);
  }
  half.computeVertexNormals();
  half.translate(0, R, 0); // hinge line at y = 0
  const shell = mat || M.pod;
  const front = new Group(); front.add(new Mesh(half, shell));
  const back = new Group(); const bm = new Mesh(half, shell); bm.scale.z = -1; back.add(bm);
  g.add(front, back);
  const peaMesh = new InstancedMesh(peaGeo(), M.pea, peas);
  for (let i = 0; i < peas; i++) {
    const x = (i - (peas - 1) / 2) * (length * 0.72 / peas);
    tmp.position.set(x, R + 0.07 * (1 - (2 * x / length) ** 2) - 0.02, 0);
    tmp.rotation.set(0, 0, 0);
    tmp.scale.setScalar(0.92 + 0.08 * Math.sin(i * 2.3));
    tmp.updateMatrix();
    peaMesh.setMatrixAt(i, tmp.matrix);
  }
  g.add(peaMesh);
  const stalk = new Mesh(new CylinderGeometry(0.012, 0.016, 0.22, 8), M.stem);
  stalk.rotation.z = Math.PI / 2 + 0.5; stalk.position.set(-length / 2 - 0.08, R + 0.1, 0);
  const calyx = new Mesh(new ConeGeometry(0.05, 0.08, 5), M.stem);
  calyx.rotation.z = Math.PI / 2; calyx.position.set(-length / 2 + 0.01, R + 0.02, 0);
  g.add(stalk, calyx);
  const set = (open) => { front.rotation.x = 1.05 * open; back.rotation.x = -0.75 * open; };
  set(0);
  return { group: g, set };
}

/* ---------- product views ---------- */

function toorKatori(M) {
  const g = new Group();
  const bowl = new Mesh(lathe([[0, 0], [0.34, 0], [0.38, 0.02], [0.52, 0.12], [0.62, 0.3], [0.64, 0.37], [0.61, 0.37], [0.59, 0.31], [0.49, 0.15], [0.35, 0.06], [0, 0.05]]), M.steel);
  const rim = new Mesh(new TorusGeometry(0.625, 0.016, 8, 64), M.steel);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.37;
  g.add(bowl, rim, mound(0.6, 0.2, 0.3, ['#e3a52a', '#b97f14', '#f6cf62'], 3));
  g.add(heap(dalGeo(), M.toor, low ? 90 : 160, 0.58, 0.2, 0.31, 7, { flatten: 0.35 }));
  // A few pieces spilled at the foot of the bowl.
  const spill = heap(dalGeo(), M.toor, 14, 0.3, 0, 0.012, 9, { flatten: 0.1, offset: [0.55, 0.45] });
  g.add(spill);
  return { group: g, elev: 0.55, rot: 0.3, spin: 0.25 };
}

function sackLabel(name, size) {
  return tex(1024, 1024, (g, w, h) => {
    jute(g, w, h, '#c9a46a');
    const cx = w / 2;
    g.strokeStyle = 'rgba(31,61,36,0.85)'; g.lineWidth = 6;
    g.strokeRect(cx - 150, 330, 300, 420);
    podMark(g, cx, 420, 1.25, '#3f7a2c', '#a6cf55');
    g.fillStyle = INK; g.textBaseline = 'middle';
    g.font = `400 72px ${SERIF}`;
    spaced(g, BRAND, cx, 540, 8);
    g.font = `700 36px ${SANS}`; g.textAlign = 'center';
    name.toUpperCase().split(' ').forEach((wd, i) => g.fillText(wd, cx, 612 + i * 42));
    g.fillStyle = RED; g.font = `800 40px ${SANS}`;
    g.fillText(size, cx, 715);
  });
}

function sack(M, name, size) {
  const g = new Group();
  const pts = [[0, 0], [0.42, 0], [0.55, 0.05], [0.6, 0.2], [0.61, 0.45], [0.6, 0.7], [0.55, 0.92], [0.42, 1.08], [0.24, 1.16], [0.13, 1.2]];
  const geo = lathe(pts, 72);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) * 0.72);
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = 1 + 0.025 * Math.sin(a * 7 + y * 6) * smooth(0.6, 1.1, y);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const body = new Mesh(geo, new MeshStandardMaterial({ map: sackLabel(name, size), roughness: 0.95 }));
  body.rotation.y = Math.PI;
  const tie = new Mesh(new TorusGeometry(0.13, 0.03, 8, 32), M.twine);
  tie.rotation.x = Math.PI / 2; tie.position.y = 1.2;
  const mouthMap = tex(256, 256, (c, w, h) => jute(c, w, h, '#c29a5e'));
  const mouth = new Mesh(lathe([[0.12, 1.2], [0.16, 1.28], [0.24, 1.36], [0.28, 1.4]], 40),
    new MeshStandardMaterial({ map: mouthMap, roughness: 0.95, side: DoubleSide }));
  const p2 = mouth.geometry.attributes.position;
  for (let i = 0; i < p2.count; i++) {
    const a = Math.atan2(p2.getX(i), p2.getZ(i));
    p2.setY(i, p2.getY(i) + 0.03 * Math.sin(a * 6) * smooth(1.25, 1.4, p2.getY(i)));
  }
  mouth.geometry.computeVertexNormals();
  g.add(body, tie, mouth);
  // Chickpeas spilled at the foot.
  const r = rng(4);
  const n = 30;
  const spill = new InstancedMesh(chickpeaGeo(), M.chana, n);
  for (let i = 0; i < n; i++) {
    const a = -0.9 + r() * 1.8, d = 0.5 + r() * 0.38;
    tmp.position.set(Math.sin(a) * d, 0.05, Math.cos(a) * d * 0.8);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.setScalar(0.85 + r() * 0.3);
    tmp.updateMatrix();
    spill.setMatrixAt(i, tmp.matrix);
  }
  g.add(spill);
  return { group: g, rot: 0.25 };
}

function moongJar(M) {
  const g = new Group();
  const H = 0.9;
  const fill = new Mesh(new CylinderGeometry(0.335, 0.335, 0.6, 48),
    new MeshStandardMaterial({ map: seedTex('#4f7d22', '#2f5414', '#86b545', 11), roughness: 0.5 }));
  fill.material.map.repeat.set(3, 1.4);
  fill.position.y = 0.33;
  g.add(fill);
  g.add(heap(moongGeo(), M.moong, low ? 70 : 120, 0.32, 0.06, 0.635, 13, { jitter: 0.2 }));
  const glass = new Mesh(lathe([[0, 0.01], [0.33, 0.01], [0.36, 0.03], [0.37, 0.1], [0.37, H - 0.1], [0.34, H - 0.04], [0.31, H - 0.02], [0.31, H + 0.02]], 56), M.glass);
  glass.renderOrder = 2;
  const lid = new Mesh(new CylinderGeometry(0.33, 0.33, 0.12, 48), M.wood);
  lid.position.y = H + 0.07;
  const knob = new Mesh(new SphereGeometry(0.07, 20, 12), M.wood);
  knob.scale.y = 0.6; knob.position.y = H + 0.14;
  const label = new Mesh(new CylinderGeometry(0.376, 0.376, 0.34, 40, 1, true, -0.85, 1.7),
    new MeshStandardMaterial({
      roughness: 0.7, side: DoubleSide,
      map: tex(640, 360, (c, w, h) => {
        c.fillStyle = '#fbf3df'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#2f5c26'; c.fillRect(0, 0, w, 12); c.fillRect(0, h - 12, w, 12);
        podMark(c, w / 2, 70, 0.75, '#3f7a2c', '#a6cf55');
        c.fillStyle = INK; c.textBaseline = 'middle';
        c.font = `400 50px ${SERIF}`; spaced(c, BRAND, w / 2, 140, 8);
        c.textAlign = 'center';
        c.font = `700 58px ${SANS}`; c.fillText('Whole Moong', w / 2, 215);
        c.fillStyle = '#5d6a45'; c.font = `500 30px ${SANS}`; c.fillText('Green gram', w / 2, 270);
        c.fillStyle = RED; c.font = `800 36px ${SANS}`; c.fillText('1 kg', w / 2, 318);
      }),
    }));
  label.position.y = 0.38;
  g.add(glass, lid, knob, label);
  return { group: g, rot: -0.2, spin: 0.3, elev: 0.25 };
}

function masoorBowl(M) {
  const g = new Group();
  const bowl = new Mesh(lathe([[0, 0], [0.3, 0], [0.36, 0.03], [0.55, 0.22], [0.66, 0.4], [0.68, 0.43], [0.63, 0.42], [0.52, 0.27], [0.34, 0.1], [0, 0.09]]), M.clay);
  const rim = new Mesh(new TorusGeometry(0.655, 0.025, 8, 64), M.clayDark);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.425;
  g.add(bowl, rim, mound(0.62, 0.17, 0.38, ['#d8602e', '#a8401c', '#f0905a'], 5));
  g.add(heap(lensGeo(), M.masoor, low ? 110 : 200, 0.6, 0.17, 0.395, 15, { flatten: 0.3 }));
  const spoon = new Group();
  const handle = new Mesh(new CylinderGeometry(0.025, 0.03, 0.62, 12), M.wood);
  handle.rotation.z = Math.PI / 2; handle.position.x = 0.31;
  const scoop = new Mesh(new SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.wood);
  scoop.scale.set(1.2, 0.5, 1);
  spoon.add(handle, scoop);
  spoon.position.set(0.12, 0.6, 0.18); spoon.rotation.set(0, -0.9, 0.3);
  g.add(spoon);
  return { group: g, elev: 0.5, rot: 0.3 };
}

function rajmaScoop(M) {
  const g = new Group();
  const cup = new Mesh(lathe([[0, 0], [0.4, 0], [0.42, 0.02], [0.44, 0.36], [0.46, 0.4], [0.42, 0.4], [0.4, 0.06], [0, 0.06]]), M.wood);
  const handle = new Mesh(new RoundedBoxGeometry(0.62, 0.1, 0.12, 2, 0.04), M.wood);
  handle.position.set(-0.7, 0.28, 0); handle.rotation.z = 0.18;
  g.add(cup, handle, mound(0.42, 0.14, 0.34, ['#6e1a20', '#4a0f14', '#9c3038'], 7));
  g.add(heap(rajmaGeo(), M.rajma, low ? 40 : 70, 0.4, 0.15, 0.37, 17, { jitter: 0.2 }));
  // Spill a few beans in front.
  g.add(heap(rajmaGeo(), M.rajma, 12, 0.3, 0, 0.04, 19, { flatten: 0.08, offset: [0.25, 0.6] }));
  return { group: g, elev: 0.45, rot: 0.6 };
}

function peaPile(M) {
  const g = new Group();
  const a = peaPod(M); a.set(0.75);
  a.group.position.set(0, 0.02, 0.05); a.group.rotation.set(0.1, 0.2, 0.05);
  const b = peaPod(M, { length: 0.95 }); b.set(0);
  b.group.position.set(0.05, 0.0, -0.32); b.group.rotation.set(Math.PI / 2 - 0.2, -0.3, 0);
  const c = peaPod(M, { length: 0.9 }); c.set(0);
  c.group.position.set(-0.25, 0.0, 0.42); c.group.rotation.set(Math.PI / 2 + 0.1, 0.5, 0);
  g.add(a.group, b.group, c.group);
  g.add(heap(peaGeo(), M.pea, 11, 0.4, 0, 0.075, 23, { offset: [0.6, 0.35], jitter: 0.15 }));
  return { group: g, elev: 0.5, rot: -0.4 };
}

/* ---------- how pulses feed the soil: a cut-away of roots and nodules ---------- */

function roots(M) {
  const g = new Group();
  const W = 1.8, D = 0.7, Hs = 1.0;
  // Back half of a block of soil, cut open at z = 0 so the roots show.
  const block = new Mesh(new BoxGeometry(W, Hs, D / 2), M.soilDark);
  block.position.set(0, Hs / 2, -D / 4);
  const face = new Mesh(new PlaneGeometry(W, Hs), new MeshStandardMaterial({
    roughness: 1,
    map: tex(512, 288, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#7a5434'); grd.addColorStop(1, '#4a3020');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      const r = rng(31);
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = r() > 0.5 ? `rgba(30,18,8,${r() * 0.35})` : `rgba(190,150,100,${r() * 0.25})`;
        const s = 1 + r() * 4; c.fillRect(r() * w, r() * h, s, s);
      }
      for (let i = 0; i < 30; i++) {
        c.fillStyle = `rgba(160,150,130,${0.4 + r() * 0.3})`;
        c.beginPath(); c.ellipse(r() * w, 30 + r() * (h - 30), 4 + r() * 8, 3 + r() * 5, r() * 3, 0, Math.PI * 2); c.fill();
      }
    }),
  }));
  face.position.set(0, Hs / 2, 0.001);
  const topSoil = new Mesh(new PlaneGeometry(W, D / 2), M.grass);
  topSoil.rotation.x = -Math.PI / 2; topSoil.position.set(0, Hs + 0.002, -D / 4);
  g.add(block, face, topSoil);

  // Two plants on the top edge, with roots drawn just in front of the cut face.
  const r = rng(33);
  const nodules = [];
  [-0.42, 0.42].forEach((px, k) => {
    const plant = new Mesh(bushGeometry(), M.plant);
    plant.scale.setScalar(1.6); plant.position.set(px, Hs, -0.06); plant.rotation.y = k * 2;
    g.add(plant);
    const main = new CatmullRomCurve3([new Vector3(px, Hs, 0.02), new Vector3(px + 0.03, Hs - 0.3, 0.025), new Vector3(px - 0.02, Hs - 0.62, 0.02), new Vector3(px + 0.01, Hs - 0.88, 0.02)]);
    g.add(new Mesh(new TubeGeometry(main, 24, 0.016, 6, false), M.root));
    for (let i = 0; i < 6; i++) {
      const t = 0.12 + i * 0.13;
      const s = main.getPointAt(t);
      const side = i % 2 ? 1 : -1;
      const len = 0.18 + r() * 0.2;
      const lat = new CatmullRomCurve3([s, new Vector3(s.x + side * len * 0.5, s.y - 0.05, 0.025), new Vector3(s.x + side * len, s.y - 0.14, 0.02)]);
      g.add(new Mesh(new TubeGeometry(lat, 12, 0.008, 5, false), M.root));
      for (let j = 0; j < 2; j++) {
        const q = lat.getPointAt(0.35 + j * 0.45);
        nodules.push(new Vector3(q.x, q.y, 0.035));
      }
    }
  });
  const nod = new InstancedMesh(new SphereGeometry(0.032, 14, 10), M.nodule, nodules.length);
  nodules.forEach((q, i) => {
    tmp.position.copy(q); tmp.rotation.set(0, 0, i);
    tmp.scale.set(1 + (i % 3) * 0.15, 0.85, 0.85);
    tmp.updateMatrix(); nod.setMatrixAt(i, tmp.matrix);
  });
  g.add(nod);

  // Nitrogen from the air: small bright motes that drift down to the nodules.
  const nA = low ? 14 : 26;
  const air = new InstancedMesh(new SphereGeometry(0.018, 8, 6), M.air, nA);
  const A = Array.from({ length: nA }, (_, i) => ({ to: nodules[i % nodules.length], x: (r() - 0.5) * W * 0.9, ph: r(), sp: 0.12 + r() * 0.1 }));
  const place = (t) => {
    A.forEach((a, i) => {
      const k = (a.ph + t * a.sp) % 1;
      const top = new Vector3(a.x, Hs + 0.9, 0.06);
      const mid = new Vector3(a.to.x, Hs + 0.05, 0.06);
      const p = k < 0.5 ? top.clone().lerp(mid, k * 2) : mid.clone().lerp(new Vector3(a.to.x, a.to.y, 0.06), (k - 0.5) * 2);
      tmp.position.copy(p);
      const s = Math.sin(Math.PI * k);
      tmp.scale.setScalar(0.4 + s);
      tmp.updateMatrix(); air.setMatrixAt(i, tmp.matrix);
    });
    air.instanceMatrix.needsUpdate = true;
  };
  place(0.3);
  g.add(air);
  return {
    group: g, elev: 0.08, rot: 0, spin: 0, clamp: 0.6, sway: 0.25, still: true, margin: 1.06,
    update(t, dt, v, reduced) { if (!reduced) place(t); },
  };
}

/* ---------- from pod to dal ---------- */

function podView(M) {
  const pod = peaPod(M);
  pod.group.rotation.set(0.15, 0, 0.08);
  const g = new Group(); g.add(pod.group);
  pod.set(0.7);
  return {
    group: g, elev: 0.6, rot: -0.25, spin: 0.2,
    update(t, dt, v, reduced) { pod.set(reduced ? 0.8 : 0.45 * (1 - Math.cos(t * 1.1))); },
  };
}

// A winnowing basket (soop) with whole chana hopping on it.
function winnow(M) {
  const g = new Group();
  // The tray: open at the front, curving up at the back and sides.
  const lift = (x, z) => {
    const back = (0.55 - z) / 1.1; // 0 at the open front, 1 at the back
    return 0.26 * back * back + 0.2 * Math.pow(Math.abs(x) / 0.65, 2.5) * (0.35 + 0.65 * back);
  };
  const narrowAt = (z) => 1 - 0.28 * ((0.55 - z) / 1.1);
  const geo = new PlaneGeometry(1.3, 1.1, 24, 20);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, lift(x, z));
    p.setX(i, x * narrowAt(z));
  }
  geo.computeVertexNormals();
  const weave = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#d2ad66'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 32) {
        const o = (y / 16) % 2 ? 16 : 0;
        c.fillStyle = 'rgba(140,96,40,0.45)'; c.fillRect(x + o, y, 16, 14);
        c.fillStyle = 'rgba(255,236,180,0.35)'; c.fillRect(x + o + 16, y + 2, 14, 10);
      }
    }
  });
  weave.wrapS = weave.wrapT = RepeatWrapping; weave.repeat.set(2, 2);
  const basket = new Mesh(geo, new MeshStandardMaterial({ map: weave, roughness: 0.9, side: DoubleSide }));
  basket.position.y = 0.03;
  g.add(basket);
  // A bamboo rim round the back and sides.
  const edge = [];
  for (let i = 0; i <= 10; i++) { const z = 0.55 - i * 0.11; edge.push([-0.65 * narrowAt(z), z]); }
  for (let i = 1; i <= 10; i++) { const x = -0.65 + i * 0.13; edge.push([x * narrowAt(-0.55), -0.55]); }
  for (let i = 1; i <= 10; i++) { const z = -0.55 + i * 0.11; edge.push([0.65 * narrowAt(z), z]); }
  const rimCurve = new CatmullRomCurve3(edge.map(([x, z]) => new Vector3(x, 0.03 + lift(x / narrowAt(z), z), z)));
  g.add(new Mesh(new TubeGeometry(rimCurve, 90, 0.028, 8, false), M.bamboo));
  const n = low ? 26 : 44;
  const r = rng(37);
  const S = Array.from({ length: n }, () => ({ x: (r() - 0.5) * 0.62, z: 0.02 + (r() - 0.5) * 0.6, ph: r() * 6.28, rx: r() * 3, ry: r() * 3, s: 0.9 + r() * 0.25 }));
  const seeds = new InstancedMesh(chickpeaGeo(), M.chana, n);
  const surf = (x, z) => 0.03 + lift(x / narrowAt(z), z) + 0.055;
  const place = (t) => {
    const toss = Math.max(0, Math.sin(t * 2.4));
    S.forEach((q, i) => {
      const hop = toss * (0.12 + 0.1 * Math.sin(q.ph)) * Math.max(0, Math.sin(t * 2.4 + q.ph * 0.15));
      tmp.position.set(q.x, surf(q.x, q.z) + hop, q.z + hop * 0.2);
      tmp.rotation.set(q.rx + hop * 8, q.ry, 0);
      tmp.scale.setScalar(q.s);
      tmp.updateMatrix(); seeds.setMatrixAt(i, tmp.matrix);
    });
    seeds.instanceMatrix.needsUpdate = true;
  };
  place(0);
  g.add(seeds);
  return {
    group: g, elev: 0.55, rot: 0.2, spin: 0.15, sway: 0,
    update(t, dt, v, reduced) { if (!reduced) place(t); },
  };
}

// A chana seed loses its brown husk and splits into two halves of chana dal.
function splitSeed(M) {
  const g = new Group();
  const R = 0.32;
  const halfGeo = new SphereGeometry(R, 32, 16, 0, Math.PI);
  const flat = new CircleGeometry(R, 32); flat.rotateY(Math.PI); // closes the cut face (z = 0, facing -z)
  const halfDal = mergeGeometries([halfGeo, flat]);
  const husk = new SphereGeometry(R * 1.04, 32, 16, 0, Math.PI);
  const mkHalf = (sign) => {
    const h = new Group();
    const inner = new Mesh(halfDal, M.chanaIn);
    const shell = new Mesh(husk, M.chana);
    if (sign < 0) { inner.scale.z = -1; shell.scale.z = -1; }
    h.add(inner, shell);
    return { h, shell };
  };
  const a = mkHalf(1), b = mkHalf(-1);
  const both = new Group(); both.add(a.h, b.h);
  both.position.y = R; both.rotation.y = Math.PI / 2;
  g.add(both);
  // Loose split dal around it, so the result reads clearly.
  g.add(heap(dalGeo(), M.chanaIn, 16, 0.75, 0, 0.012, 43, { flatten: 0.1 }));
  [a.shell, b.shell].forEach((s) => { s.material = M.chana.clone(); s.material.transparent = true; });
  const set = (k) => {
    // k: 0 whole seed, 1 husk gone, 2 halves apart
    const husk = smooth(0.2, 1, k);
    const apart = smooth(1.1, 2, k);
    [a, b].forEach(({ h, shell }, i) => {
      const s = i ? -1 : 1;
      shell.position.set(0, -husk * 0.25, s * husk * 0.22);
      shell.material.opacity = 1 - husk;
      shell.visible = husk < 0.99;
      h.position.z = s * apart * 0.14;
      h.rotation.x = s * apart * 0.5;
    });
  };
  set(2);
  return {
    group: g, elev: 0.4, rot: 0.25, spin: 0.25,
    update(t, dt, v, reduced) {
      if (reduced) { set(2); return; }
      const c = (t * 0.45) % 3; // whole, husk off, split, hold, back
      set(c < 2.4 ? c : 2 * (1 - smooth(2.4, 3, c)));
    },
  };
}

function pouch(M) {
  const g = new Group();
  const geo = new RoundedBoxGeometry(0.78, 1.04, 0.16, 4, 0.06);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = Math.cos((y / 0.52) * Math.PI / 2) * (1 - Math.pow(Math.abs(p.getX(i)) / 0.39, 4));
    p.setZ(i, p.getZ(i) * (0.35 + 0.9 * Math.max(0, k)));
    if (y < -0.4) p.setZ(i, p.getZ(i) * (1 + (-0.4 - y) * 4)); // a gusset, so it stands up
  }
  geo.computeVertexNormals();
  const bag = new Mesh(geo, new MeshPhysicalMaterial({ color: 0x2f5c26, roughness: 0.35, clearcoat: 0.6 }));
  bag.position.y = 0.52;
  const seal = new Mesh(new BoxGeometry(0.78, 0.07, 0.03), new MeshStandardMaterial({ color: 0x24481d, roughness: 0.5 }));
  seal.position.y = 0.98;
  const label = new Mesh(new PlaneGeometry(0.62, 0.74), new MeshStandardMaterial({
    roughness: 0.6,
    map: tex(512, 612, (c, w, h) => {
      c.fillStyle = '#fbf3df'; c.fillRect(0, 0, w, h);
      c.fillStyle = INK; c.textBaseline = 'middle';
      c.font = `400 66px ${SERIF}`; spaced(c, BRAND, w / 2, 66, 12);
      c.textAlign = 'center';
      c.font = `700 28px ${SANS}`; c.fillStyle = '#5d6a45';
      c.fillText('UNPOLISHED', w / 2, 122);
      // A clear window showing the dal inside.
      c.save();
      c.beginPath(); c.ellipse(w / 2, 248, 150, 82, 0, 0, Math.PI * 2); c.clip();
      c.fillStyle = '#e8ad2c'; c.fillRect(0, 160, w, 180);
      const r = rng(51);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = r() > 0.5 ? '#c98a14' : '#f7cf63';
        c.beginPath(); c.ellipse(90 + r() * 330, 160 + r() * 180, 12, 8, r() * 3, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      c.strokeStyle = '#2f5c26'; c.lineWidth = 5;
      c.beginPath(); c.ellipse(w / 2, 248, 150, 82, 0, 0, Math.PI * 2); c.stroke();
      c.fillStyle = INK; c.font = `400 76px ${SERIF}`;
      c.fillText('Toor Dal', w / 2, 400);
      c.font = `600 30px ${SANS}`; c.fillStyle = '#5d6a45';
      c.fillText('Arhar · pigeon pea', w / 2, 460);
      c.fillStyle = RED; c.font = `800 52px ${SANS}`;
      c.fillText('1 kg', w / 2, 540);
    }),
  }));
  label.position.set(0, 0.5, 0.137);
  g.add(bag, seal, label);
  g.add(heap(dalGeo(), M.toor, 16, 0.28, 0, 0.012, 53, { flatten: 0.1, offset: [0.15, 0.48] }));
  return { group: g, rot: 0.3 };
}

/* ---------- hero: a round field of pulses ---------- */

function hero(M) {
  const g = new Group();
  const R = 2.0;
  const base = new Mesh(new CylinderGeometry(R, R * 0.96, 0.34, 96), M.soilDark);
  base.position.y = -0.17;
  const top = new Mesh(new CircleGeometry(R, 96), M.soil.clone());
  top.material.map = M.soil.map.clone();
  top.material.map.repeat.set(3, 3);
  top.material.map.needsUpdate = true;
  top.rotation.x = -Math.PI / 2; top.position.y = 0.001;
  const rim = new Mesh(new TorusGeometry(R, 0.05, 8, 140), M.grass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.01;
  g.add(base, top, rim);

  // Rows of bushy pulse plants over most of the disc, with a clearing in front.
  const r = rng(9);
  const count = low ? 150 : 300;
  const P = [];
  for (let i = 0; i < count; i++) {
    const row = i % 14;
    const x = -1.75 + row * 0.27 + (r() - 0.5) * 0.05;
    const z = -0.95 + r() * 2.75;
    if (x * x + z * z > (R - 0.15) * (R - 0.15)) continue;
    if (z > 0.45 && x > -0.35 && x < 1.55) continue; // clearing for the sack and bowl
    P.push({ x, z, yaw: r() * 6.28, s: 1.1 + r() * 0.5, ph: r() * 6.28 });
  }
  const bushes = new InstancedMesh(bushGeometry(), M.plant, P.length);
  const sway = (t, gust) => {
    P.forEach((p, i) => {
      const w = gust * (0.05 + 0.04 * Math.sin(t * 1.6 + p.x * 1.4 + p.z)) + 0.015 * Math.sin(t * 2.8 + p.ph);
      tmp.position.set(p.x, 0, p.z);
      tmp.rotation.set(w * 0.5, p.yaw, w, 'YXZ');
      tmp.scale.setScalar(p.s);
      tmp.updateMatrix(); bushes.setMatrixAt(i, tmp.matrix);
    });
    bushes.instanceMatrix.needsUpdate = true;
  };
  sway(0, 0.4);
  g.add(bushes);

  // A back row of peas climbing bamboo stakes, tied with twine.
  const stakeX = [-1.2, -0.75, -0.3, 0.15, 0.6, 1.05];
  const vines = new Group();
  stakeX.forEach((x, i) => {
    const z = -1.35 - Math.abs(x) * 0.12;
    const stake = new Mesh(new CylinderGeometry(0.018, 0.022, 1.25, 8), M.bamboo);
    stake.position.set(x, 0.62, z);
    const vine = new Mesh(vineGeometry(), M.plant);
    vine.position.set(x, 0, z); vine.rotation.y = i * 1.1;
    vines.add(stake, vine);
  });
  [0.45, 0.9].forEach((y) => {
    const curve = new CatmullRomCurve3(stakeX.map((x) => new Vector3(x, y, -1.35 - Math.abs(x) * 0.12)));
    vines.add(new Mesh(new TubeGeometry(curve, 40, 0.005, 4, false), M.twine));
  });
  g.add(vines);

  const t2 = tree(M, 8, 0.8); t2.position.set(1.5, 0, -1.05);
  g.add(t2);

  const s = sack(M, 'Desi Chana', '30 kg');
  const sackH = new Group(); s.group.scale.setScalar(0.6); sackH.add(s.group);
  sackH.position.set(0.4, 0, 1.15); sackH.rotation.y = -0.25;
  const k = toorKatori(M);
  const bowlH = new Group(); k.group.scale.setScalar(0.5); bowlH.add(k.group);
  bowlH.position.set(1.12, 0, 0.78); bowlH.rotation.y = 0.6;
  const shA = contactShadow(0.9); shA.position.set(0.4, 0.004, 1.15);
  const shB = contactShadow(0.8); shB.position.set(1.12, 0.004, 0.78);
  g.add(sackH, bowlH, shA, shB);

  // Sun disc behind the field.
  const sun = new Mesh(new CircleGeometry(0.42, 48), M.sun);
  const halo = new Mesh(new CircleGeometry(0.6, 48), M.halo);
  sun.position.set(-1.25, 2.1, -2.6); halo.position.copy(sun.position); halo.position.z -= 0.01;
  const sky = new Group(); // counter-turned so the sun always faces the camera
  sky.add(halo, sun);
  g.add(sky);

  // Drifting peas and split dal, carried by the breeze.
  const nC = low ? 16 : 34;
  const mats = [M.toor, M.pea, M.masoor];
  const drift = mats.map((m, j) => new InstancedMesh(j === 1 ? peaGeo() : dalGeo(), m, Math.ceil(nC / 3)));
  const C = Array.from({ length: nC }, () => ({ x: r() * 4.4 - 2.2, y: 1.0 + r() * 1.5, z: r() * 3 - 1.5, sp: 0.12 + r() * 0.2, ph: r() * 6.28, s: 0.6 + r() * 0.6 }));
  const placeDrift = (t) => {
    C.forEach((c, i) => {
      const x = ((c.x + t * c.sp + 2.2) % 4.4) - 2.2;
      tmp.position.set(x, c.y + Math.sin(t * 0.9 + c.ph) * 0.12, c.z + Math.cos(t * 0.6 + c.ph) * 0.1);
      tmp.rotation.set(t + c.ph, t * 0.7, c.ph);
      const edge = 1 - smooth(1.7, 2.2, Math.abs(x));
      tmp.scale.setScalar(c.s * edge * (i % 3 === 1 ? 0.45 : 1.2));
      tmp.updateMatrix();
      drift[i % 3].setMatrixAt(Math.floor(i / 3), tmp.matrix);
    });
    drift.forEach((d) => { d.instanceMatrix.needsUpdate = true; });
  };
  drift.forEach((d) => { d.count = 0; });
  C.forEach((c, i) => { drift[i % 3].count = Math.max(drift[i % 3].count, Math.floor(i / 3) + 1); });
  placeDrift(0);
  g.add(...drift);

  let spin = 0;
  return {
    group: g, noShadow: true, full: true, fov: 30, margin: 1.02, elev: 0.36, size: { w: 4.3, h: 2.6 },
    update(t, dt, v, reduced) {
      const rect = v.rect;
      const pr = MathUtils.clamp(-rect.top / rect.height, 0, 1);
      const target = (reduced ? 0 : Math.sin(t * 0.18) * 0.18) - 0.2 + pr * 1.0;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      sky.rotation.y = -spin;
      if (!reduced) {
        sway(t, 0.55 + 0.45 * Math.sin(t * 0.5));
        placeDrift(t);
      }
      return Math.abs(target - spin) > 0.001;
    },
  };
}
