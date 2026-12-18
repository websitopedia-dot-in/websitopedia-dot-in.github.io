/*
 * Anajika Millets & Maize (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The maize cobs, millet heads, plants,
 * bowls, sheller, sacks and grain bin are all built in code; there are no
 * image or model files. Labels are drawn on a 2D canvas.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off idle spin, drifting grains, swaying plants,
 * the growing, shelling and fan animations and parallax; the scene then
 * redraws only on scroll, resize or drag. Low-power devices get pixel ratio
 * 1, no antialiasing, fewer particles and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry,
  TubeGeometry, ConeGeometry, TorusGeometry, IcosahedronGeometry, BoxGeometry,
  CatmullRomCurve3, BufferAttribute, BufferGeometry, Matrix4, Quaternion, Euler,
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

const BRAND = 'ANAJIKA';
const SERIF = '"Gabarito", system-ui, sans-serif';
const SANS = '"Figtree", system-ui, sans-serif';
const INK = '#33261a';
const MAIZE = '#f0b429';
const RAGI = '#8c3b23';
const LEAF = '#4f7d2f';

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
  const build = BUILD(M);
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

/* ---------- helpers ---------- */

const mat4 = (p, r, s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));
const UP = new Vector3(0, 1, 0);

function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}

// A leaf: a strip along a curve, with a raised midrib, tapering to a point.
function ribbon(points, width, hex, segs = 14) {
  const curve = new CatmullRomCurve3(points);
  const pos = [], col = [], idx = [];
  const c = new Color(hex);
  const p = new Vector3(), tg = new Vector3(), side = new Vector3(), nrm = new Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPointAt(t, p); curve.getTangentAt(t, tg);
    side.crossVectors(tg, UP);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    nrm.crossVectors(side, tg).normalize();
    const w = width * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.55) * (1 - 0.35 * t);
    const shade = 0.88 + 0.12 * t;
    for (let j = -1; j <= 1; j++) {
      const lift = j === 0 ? w * 0.18 : 0;
      pos.push(p.x + side.x * w * j + nrm.x * lift, p.y + side.y * w * j + nrm.y * lift, p.z + side.z * w * j + nrm.z * lift);
      const k = j === 0 ? shade * 1.08 : shade;
      col.push(c.r * k, c.g * k, c.b * k);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// A leaf springing from a stem at height y, pointing out at angle a.
function leaf(y, a, len, droop, width, hex, r0 = 0.02) {
  const o = new Vector3(Math.cos(a), 0, Math.sin(a));
  const P = (d, h) => new Vector3(o.x * (r0 + d), y + h, o.z * (r0 + d));
  return ribbon([P(0, 0), P(len * 0.25, len * 0.3), P(len * 0.55, len * (0.42 - droop * 0.3)), P(len * 0.8, len * (0.36 - droop * 0.7)), P(len, len * (0.2 - droop))], width, hex);
}
function stemTube(points, r0, r1, hex) {
  const curve = new CatmullRomCurve3(points);
  const TS = 24, RS = 6;
  const geo = new TubeGeometry(curve, TS, 1, RS, false);
  const p = geo.attributes.position; const c = new Vector3(), v = new Vector3();
  for (let i = 0; i <= TS; i++) {
    const t = i / TS; curve.getPointAt(t, c);
    const r = MathUtils.lerp(r0, r1, t);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r);
      p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  geo.computeVertexNormals();
  return paint(geo, hex);
}
function ball(r, hex, x, y, z, sx = 1, sy = 1, sz = 1, ws = 6, hs = 4) {
  const g = new SphereGeometry(r, ws, hs);
  g.scale(sx, sy, sz); g.translate(x, y, z);
  return paint(g, hex);
}

/* ---------- 2D marks and textures ---------- */

// The brand mark: a maize cob in its husk with a millet head beside it.
function cobMark(g, x, y, s) {
  g.save();
  g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#7a9a3a';
  g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-40, 20, -34, -20, -8, -40); g.bezierCurveTo(-18, -8, -16, 22, 0, 46); g.fill();
  g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(40, 20, 34, -20, 8, -40); g.bezierCurveTo(18, -8, 16, 22, 0, 46); g.fill();
  g.fillStyle = MAIZE;
  g.beginPath(); g.ellipse(0, -2, 15, 42, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(160,90,10,0.45)';
  for (let r = -34; r <= 30; r += 9) for (let c = -8; c <= 8; c += 8) { g.beginPath(); g.arc(c + ((r / 9) % 2 ? 4 : 0), r, 2.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
}
function weave(g, w, h, base) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const s = 16;
  for (let y = 0; y < h; y += s) {
    for (let x = 0; x < w; x += s) {
      const odd = ((x + y) / s) % 2;
      const grd = odd ? g.createLinearGradient(x, y, x + s, y) : g.createLinearGradient(x, y, x, y + s);
      grd.addColorStop(0, 'rgba(90,60,20,0.35)'); grd.addColorStop(0.5, 'rgba(255,235,180,0.25)'); grd.addColorStop(1, 'rgba(90,60,20,0.35)');
      g.fillStyle = grd; g.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  }
}

/* ---------- materials ---------- */

function materials() {
  const std = (o) => new MeshStandardMaterial(o);
  const phys = (o) => new MeshPhysicalMaterial(o);
  const soilMap = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a5a34'; g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(60,35,18,${r() * 0.5})` : `rgba(190,140,90,${r() * 0.35})`;
      const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
    }
  });
  soilMap.wrapS = soilMap.wrapT = RepeatWrapping;
  const huskMap = tex(128, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, h, 0, 0);
    grd.addColorStop(0, '#a9bb62'); grd.addColorStop(0.6, '#d3d99a'); grd.addColorStop(1, '#e6dfa6');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let x = 2; x < w; x += 5 + r() * 4) { g.fillStyle = `rgba(110,130,50,${0.15 + r() * 0.2})`; g.fillRect(x, 0, 1.4, h); }
  });
  const trayMap = tex(512, 512, (g, w, h) => weave(g, w, h, '#c9a15e'));
  trayMap.wrapS = trayMap.wrapT = RepeatWrapping;
  const basketMap = tex(256, 256, (g, w, h) => weave(g, w, h, '#b88a48'));
  basketMap.wrapS = basketMap.wrapT = RepeatWrapping; basketMap.repeat.set(4, 1);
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
    vc: phys({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
    vcSide: std({ vertexColors: true, roughness: 0.7, side: DoubleSide }),
    kernel: phys({ color: 0xffffff, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
    kernelPlain: phys({ color: 0xf0b02a, roughness: 0.3, clearcoat: 0.7 }),
    core: std({ color: 0xe8d6a2, roughness: 0.8 }),
    coreBare: std({ color: 0xd9b98a, roughness: 0.9 }),
    husk: std({ map: huskMap, roughness: 0.75, side: DoubleSide }),
    silk: std({ color: 0x9b6a3c, roughness: 0.8 }),
    jowar: phys({ color: 0xead9aa, roughness: 0.45, clearcoat: 0.3 }),
    bajra: phys({ color: 0x9c9a7a, roughness: 0.5, clearcoat: 0.25 }),
    ragi: phys({ color: 0x8a3a22, roughness: 0.45, clearcoat: 0.3 }),
    foxtail: phys({ color: 0xe0bd5e, roughness: 0.45, clearcoat: 0.3 }),
    barley: phys({ color: 0xd8bf80, roughness: 0.5, clearcoat: 0.2 }),
    soil: std({ map: soilMap, roughness: 1 }),
    soilDark: std({ color: 0x5a3a22, roughness: 1 }),
    tray: phys({ map: trayMap, roughness: 0.8, clearcoat: 0.15 }),
    trayRim: std({ color: 0x9a7038, roughness: 0.8 }),
    basket: std({ map: basketMap, roughness: 0.85, side: DoubleSide }),
    clay: phys({ color: 0xb35d36, roughness: 0.82, side: DoubleSide }),
    clayDark: std({ color: 0x86412a, roughness: 0.9 }),
    wood: phys({ map: woodMap, roughness: 0.6, clearcoat: 0.2 }),
    paint: phys({ color: 0x3e7a4a, roughness: 0.4, clearcoat: 0.5 }),
    paintRed: phys({ color: 0xb8432a, roughness: 0.4, clearcoat: 0.5 }),
    iron: phys({ color: 0x3b3735, metalness: 0.75, roughness: 0.45 }),
    galv: phys({ color: 0xc9ced1, metalness: 0.9, roughness: 0.32, side: DoubleSide }),
    concrete: std({ color: 0x8f877a, roughness: 0.95 }),
    twine: std({ color: 0x8a6a3a, roughness: 0.9 }),
    sun: new MeshBasicMaterial({ color: 0xffd36b, toneMapped: false }),
    halo: new MeshBasicMaterial({ color: 0xffe6a6, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }),
  };
}

/* ---------- grains ---------- */

const G = {};
const GRAIN = {
  maize: (M) => [G.k ||= new RoundedBoxGeometry(0.046, 0.04, 0.034, 2, 0.012), M.kernelPlain, 0.017],
  jowar: (M) => [G.j ||= new SphereGeometry(0.019, 10, 8), M.jowar, 0.018],
  bajra: (M) => [G.b ||= (() => { const s = new SphereGeometry(0.016, 10, 8); s.scale(1, 1.2, 1); return s; })(), M.bajra, 0.017],
  ragi: (M) => [G.r ||= new SphereGeometry(0.012, 8, 6), M.ragi, 0.011],
  foxtail: (M) => [G.f ||= (() => { const s = new SphereGeometry(0.012, 8, 6); s.scale(1, 0.8, 1.2); return s; })(), M.foxtail, 0.01],
  barley: (M) => [G.y ||= (() => { const s = new SphereGeometry(0.014, 10, 8); s.scale(1, 1, 2.3); return s; })(), M.barley, 0.013],
};

// Scatter one kind of grain over a dome (or flat ground when height is 0).
function heap(kind, M, n, R, height, baseY, seed, { offset = [0, 0], flatten = 1, scale = 1 } = {}) {
  const [geo, mat, lie] = GRAIN[kind](M);
  const mesh = new InstancedMesh(geo, mat, n);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * R;
    const y = baseY + height * (1 - (d / R) * (d / R)) + lie * scale * (height ? 0.4 : 1);
    tmp.position.set(Math.cos(a) * d + offset[0], y, Math.sin(a) * d + offset[1]);
    tmp.rotation.set((r() - 0.5) * 3 * flatten, r() * 6.28, (r() - 0.5) * 3 * flatten);
    tmp.scale.setScalar(scale * (0.85 + r() * 0.3));
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  }
  return mesh;
}
// A heap of grain: a coloured dome under a layer of loose grains.
function grainPile(kind, M, R, h, baseY, seed, n) {
  const g = new Group();
  const [, mat] = GRAIN[kind](M);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const d = R * (1 - i / 10); pts.push([d, baseY + h * (1 - Math.pow(d / R, 1.6))]); }
  const dome = new Mesh(lathe(pts, 40), mat);
  dome.scale.set(0.97, 0.94, 0.97);
  g.add(dome, heap(kind, M, n, R, h, baseY, seed));
  return g;
}

/* ---------- vessels and props ---------- */

function bowl(M, R = 0.3) {
  const s = R / 0.3;
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.13, 0], [0.17, 0.02], [0.26, 0.1], [0.3, 0.19], [0.31, 0.21], [0.28, 0.2], [0.24, 0.12], [0.15, 0.05], [0, 0.045]].map(([x, y]) => [x * s, y * s]), 48), M.clay);
  const rim = new Mesh(new TorusGeometry(0.297 * s, 0.014 * s, 8, 48), M.clayDark);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.205 * s;
  g.add(body, rim);
  return g;
}

/* ---------- the maize cob ---------- */

const cobR = (R, t) => R * (0.9 + 0.1 * smooth(0, 0.12, t)) * (1 - 0.55 * Math.pow(t, 2.4));

// A cob of maize: rows of glossy kernels on a core, silk at the tip, and
// husk leaves hinged at the base that open like petals (setOpen 0..1).
function cob(M, { L = 1, R = 0.17, husk = true, seed = 3, rows = 16, silk = true } = {}) {
  const g = new Group();
  const per = Math.round(26 * L);
  const kernels = new InstancedMesh(G.k2 ||= new RoundedBoxGeometry(1, 1, 1, 2, 0.28), M.kernel, rows * per);
  const r = rng(seed);
  const cols = [new Color(0xf3b62e), new Color(0xf6c445), new Color(0xe9a321), new Color(0xf0ae2a)];
  let n = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < per; i++) {
      const t = (i + 0.5) / per;
      const y = 0.04 + t * L * 0.94;
      const rr = cobR(R, t);
      const a = (j + (i % 2) * 0.5) / rows * Math.PI * 2;
      const w = (2 * Math.PI * rr / rows) * 0.9;
      tmp.position.set(Math.sin(a) * (rr - 0.012), y, Math.cos(a) * (rr - 0.012));
      tmp.rotation.set(0, a, 0);
      tmp.scale.set(w, (L * 0.94 / per) * 0.92, 0.045);
      tmp.updateMatrix();
      kernels.setMatrixAt(n, tmp.matrix);
      kernels.setColorAt(n, cols[Math.floor(r() * cols.length)]);
      n++;
    }
  }
  const core = new Mesh(lathe(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [Math.max(0.005, cobR(R, t) - 0.03), 0.02 + t * L * 0.98]; }), 24), M.core);
  const stub = new Mesh(new CylinderGeometry(R * 0.45, R * 0.5, 0.1, 16), M.husk);
  stub.position.y = 0.0;
  g.add(kernels, core, stub);

  if (silk) {
    const tip = 0.02 + L * 0.98;
    for (let k = 0; k < 9; k++) {
      const a = r() * 6.28, d = 0.1 + r() * 0.1;
      g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([
        new Vector3(0, tip - 0.04, 0), new Vector3(Math.cos(a) * d * 0.4, tip + 0.06, Math.sin(a) * d * 0.4),
        new Vector3(Math.cos(a) * d, tip + 0.1 + r() * 0.04, Math.sin(a) * d), new Vector3(Math.cos(a) * d * 1.5, tip + 0.04, Math.sin(a) * d * 1.5)]),
      12, 0.004, 4, false), M.silk));
    }
  }

  const leaves = [];
  if (husk) {
    const K = 7;
    for (let k = 0; k < K; k++) {
      const geo = huskLeaf(L, R, 0.03 + k * 0.006, 0.55 + (k % 3) * 0.08);
      const hinge = new Group();
      hinge.add(new Mesh(geo, M.husk));
      const holder = new Group();
      const a = (k / K) * Math.PI * 2 + (k % 2) * 0.2;
      const r0 = R * 0.5 + 0.01;
      holder.rotation.y = a;
      holder.position.set(Math.sin(a) * r0, 0.02, Math.cos(a) * r0);
      holder.add(hinge);
      g.add(holder);
      leaves.push({ hinge, max: 1.15 + (k % 3) * 0.12 });
    }
  }
  const setOpen = (o) => { leaves.forEach((l) => { l.hinge.rotation.x = 0.04 + o * l.max; }); };
  setOpen(0);
  return { group: g, setOpen };
}

function huskLeaf(L, R, gap, spread) {
  const U = 6, V = 18;
  const pos = [], uv = [], idx = [];
  const r0 = R * 0.5 + 0.01;
  for (let iv = 0; iv <= V; iv++) {
    const v = iv / V;
    const t = Math.min(1, v * 0.98);
    const rr = Math.max(0.03, cobR(R, t) + gap) * (v < 0.08 ? MathUtils.lerp(0.55, 1, v / 0.08) : 1);
    const half = spread * (1 - Math.pow(v, 2.6)) + 0.02;
    const y = v * L * 1.1;
    for (let iu = 0; iu <= U; iu++) {
      const u = iu / U * 2 - 1;
      const ph = u * half;
      pos.push(rr * Math.sin(ph), y, rr * Math.cos(ph) - r0);
      uv.push(iu / U, v);
    }
  }
  for (let iv = 0; iv < V; iv++) for (let iu = 0; iu < U; iu++) {
    const a = iv * (U + 1) + iu, b = a + U + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- millet heads (one geometry each, stem and leaves included) ---------- */

function jowarHead() {
  if (G.jh) return G.jh;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0.01, 0.35, 0), new Vector3(0.0, 0.72, 0)], 0.016, 0.011, 0x8a9a4a)];
  parts.push(leaf(0.22, 0.4, 0.42, 0.35, 0.045, 0x6a9238), leaf(0.42, 3.6, 0.38, 0.3, 0.04, 0x75a040));
  const r = rng(51);
  const cy = 0.86, rx = 0.12, ry = 0.19;
  parts.push(ball(1, 0xb89a5a, 0, cy, 0, rx * 0.85, ry * 0.9, rx * 0.85, 12, 8));
  const cs = [0xead6a6, 0xdcc28a, 0xe6cf98, 0xc98b4a];
  for (let i = 0; i < (low ? 150 : 230); i++) {
    const u = r() * 2 - 1, a = r() * 6.28, s = Math.sqrt(1 - u * u);
    const f = 0.82 + r() * 0.22;
    const top = smooth(-0.2, 1, u);
    parts.push(ball(0.021, cs[i % 7 === 0 ? 3 : i % 3], Math.cos(a) * s * rx * f * (1 - top * 0.25), cy + u * ry * f, Math.sin(a) * s * rx * f * (1 - top * 0.25), 1, 1, 1, 6, 4));
  }
  return (G.jh = mergeGeometries(parts));
}

function bajraSpike() {
  if (G.bh) return G.bh;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(-0.01, 0.3, 0), new Vector3(0, 0.6, 0)], 0.016, 0.012, 0x8a9a4a)];
  parts.push(leaf(0.2, 0.9, 0.42, 0.35, 0.04, 0x6a9238), leaf(0.38, 4.0, 0.38, 0.3, 0.038, 0x75a040));
  const y0 = 0.58, len = 0.62;
  const prof = (t) => 0.035 + 0.032 * Math.sin(Math.PI * Math.pow(t, 0.8)) - 0.012 * t;
  const pts = [[0, y0]];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([prof(t), y0 + t * len]); }
  pts.push([0, y0 + len + 0.01]);
  parts.push(paint(lathe(pts, 16), 0x6e6c4c));
  const N = low ? 180 : 300;
  for (let i = 0; i < N; i++) {
    const t = i / N, a = i * 2.39996;
    const rr = prof(t) + 0.004;
    parts.push(ball(0.016, i % 4 ? 0xa9a684 : 0x8a876a, Math.cos(a) * rr, y0 + t * len, Math.sin(a) * rr, 1, 0.8, 1, 6, 4));
  }
  return (G.bh = mergeGeometries(parts));
}

function ragiHead() {
  if (G.rh) return G.rh;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0.015, 0.35, 0), new Vector3(0, 0.68, 0)], 0.015, 0.011, 0x8a9a4a)];
  parts.push(leaf(0.2, 0.2, 0.4, 0.35, 0.04, 0x6a9238), leaf(0.4, 3.4, 0.36, 0.3, 0.036, 0x75a040));
  const top = 0.68;
  const F = 6;
  for (let k = 0; k < F; k++) {
    const a = (k / F) * Math.PI * 2 + 0.3;
    const o = new Vector3(Math.cos(a), 0, Math.sin(a));
    const reach = k === 0 ? 0.6 : 1;
    const P = (d, h) => new Vector3(o.x * d * reach, top + h, o.z * d * reach);
    const curve = new CatmullRomCurve3([P(0, 0), P(0.08, 0.04), P(0.17, 0.1), P(0.24, 0.18), P(0.25, 0.27), P(0.21, 0.32)]);
    parts.push(stemTube(curve.points, 0.02, 0.012, 0x6b2d1a));
    for (let i = 2; i <= 16; i++) {
      const t = i / 16;
      const c = curve.getPointAt(t);
      const tg = curve.getTangentAt(t);
      const s1 = new Vector3().crossVectors(tg, UP).normalize();
      const s2 = new Vector3().crossVectors(s1, tg).normalize();
      for (let q = 0; q < 4; q++) {
        const b = q * Math.PI / 2 + i * 0.6;
        const rr = 0.02 * (1 - t * 0.35);
        parts.push(ball(0.014 * (1 - t * 0.3), (i + q) % 3 ? 0x8e3c22 : 0xa54d2b,
          c.x + (s1.x * Math.cos(b) + s2.x * Math.sin(b)) * rr, c.y + (s1.y * Math.cos(b) + s2.y * Math.sin(b)) * rr, c.z + (s1.z * Math.cos(b) + s2.z * Math.sin(b)) * rr, 1, 1, 1, 6, 4));
      }
    }
  }
  return (G.rh = mergeGeometries(parts));
}

function foxtailHead() {
  if (G.fh) return G.fh;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0.02, 0.4, 0), new Vector3(0.06, 0.72, 0), new Vector3(0.13, 0.84, 0)], 0.015, 0.01, 0x8a9a4a)];
  parts.push(leaf(0.22, 2.8, 0.42, 0.35, 0.04, 0x6a9238), leaf(0.42, 5.8, 0.36, 0.3, 0.036, 0x75a040));
  const curve = new CatmullRomCurve3([new Vector3(0.12, 0.83, 0), new Vector3(0.22, 0.88, 0), new Vector3(0.34, 0.86, 0), new Vector3(0.43, 0.76, 0), new Vector3(0.48, 0.6, 0)]);
  const TS = 30, RS = 12;
  const geo = new TubeGeometry(curve, TS, 1, RS, false);
  const p = geo.attributes.position; const c = new Vector3(), v = new Vector3();
  const prof = (t) => 0.016 + 0.032 * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * t)), 0.6);
  for (let i = 0; i <= TS; i++) {
    const t = i / TS; curve.getPointAt(t, c);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      const a = (j / RS) * Math.PI * 2;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(prof(t) * (1 + 0.12 * Math.sin(a * 5 + t * 30)));
      p.setXYZ(k, c.x + v.x, c.y + v.y, c.z + v.z);
    }
  }
  geo.computeVertexNormals();
  parts.push(paint(geo, 0xcfa64a));
  // Fine bristles all over the head.
  const fr = curve.computeFrenetFrames(40, false);
  const r = rng(61);
  for (let i = 0; i < (low ? 120 : 240); i++) {
    const t = 0.05 + r() * 0.92;
    const k = Math.round(t * 40);
    const b = r() * 6.28;
    const n = new Vector3().addScaledVector(fr.normals[k], Math.cos(b)).addScaledVector(fr.binormals[k], Math.sin(b)).normalize();
    curve.getPointAt(t, c);
    const base = c.clone().addScaledVector(n, prof(t) * 0.9);
    const bristle = new CylinderGeometry(0.001, 0.0022, 0.045, 3);
    bristle.translate(0, 0.022, 0);
    bristle.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(UP, n)));
    bristle.translate(base.x, base.y, base.z);
    parts.push(paint(bristle, 0xc29a48));
  }
  return (G.fh = mergeGeometries(parts));
}

function barleyEar() {
  if (G.yh) return G.yh;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0.01, 0.35, 0), new Vector3(0, 0.7, 0)], 0.014, 0.009, 0x9aa64e)];
  parts.push(leaf(0.22, 1.4, 0.4, 0.4, 0.03, 0x7fa040), leaf(0.4, 4.6, 0.34, 0.35, 0.028, 0x88a848));
  parts.push(paint(new CylinderGeometry(0.006, 0.008, 0.36, 5).translate(0, 0.88, 0), 0xb8a060));
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 0.72 + i * 0.03;
    const g = new SphereGeometry(0.026, 8, 6);
    g.scale(0.75, 1.8, 0.8); g.rotateZ(side * -0.35); g.translate(side * 0.026, y, (i % 4 < 2 ? 1 : -1) * 0.01);
    parts.push(paint(g, i % 3 ? 0xd9c27e : 0xcdb26a));
    const awn = new CylinderGeometry(0.0016, 0.0035, 0.5, 3);
    awn.translate(0, 0.25, 0); awn.rotateZ(side * -0.16); awn.translate(side * 0.036, y + 0.04, 0);
    parts.push(paint(awn, 0xe5d291));
  }
  return (G.yh = mergeGeometries(parts));
}

const HEADS = { jowar: jowarHead, bajra: bajraSpike, ragi: ragiHead, foxtail: foxtailHead, barley: barleyEar };

/* ---------- maize plants ---------- */

// One maize plant at a growth stage (0.3 = young, 1 = full height with
// tassel and a cob), as one vertex-coloured geometry.
function maizePlant(stage = 1) {
  const key = 'mp' + stage;
  if (G[key]) return G[key];
  const H = 1.9 * stage;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0.01, H * 0.5, 0), new Vector3(0, H, 0)], 0.035 * Math.max(0.5, stage), 0.018, 0x7d9a3c)];
  const nL = Math.round(4 + 6 * stage);
  for (let k = 0; k < nL; k++) {
    const f = k / nL;
    const len = (0.45 + 0.5 * Math.sin(Math.PI * (0.25 + 0.65 * f))) * (0.5 + 0.5 * stage);
    parts.push(leaf(0.08 + f * H * 0.86, k * Math.PI + (k % 3) * 0.35, len, 0.32 + 0.1 * (1 - f), 0.05 + 0.02 * stage, k % 2 ? 0x5f8f34 : 0x6fa03c, 0.02));
  }
  if (stage >= 0.95) {
    parts.push(paint(new CylinderGeometry(0.004, 0.008, 0.3, 4).translate(0, H + 0.14, 0), 0xc9a95e));
    for (let b = 0; b < 7; b++) {
      const a = b * 0.9;
      const o = new Vector3(Math.cos(a), 0, Math.sin(a));
      parts.push(stemTube([new Vector3(0, H + 0.02, 0), new Vector3(o.x * 0.08, H + 0.1, o.z * 0.08), new Vector3(o.x * 0.16, H + 0.08, o.z * 0.16), new Vector3(o.x * 0.2, H - 0.02, o.z * 0.2)], 0.005, 0.003, 0xc9a95e));
    }
    const ear = new SphereGeometry(0.055, 10, 8); ear.scale(1, 3, 1); ear.translate(0, 0.14, 0); ear.rotateZ(-0.35); ear.translate(0.045, H * 0.48, 0);
    parts.push(paint(ear, 0x9fb35a));
    parts.push(ball(0.03, 0x9b6a3c, 0.14, H * 0.48 + 0.28, 0, 1, 1.4, 1));
  }
  const geo = mergeGeometries(parts);
  geo.computeBoundingSphere();
  return (G[key] = geo);
}

/* ---------- labels ---------- */

function sackLabel(name, size) {
  return tex(1024, 1024, (g, w, h) => {
    jute(g, w, h, '#cfac72');
    const cx = w / 2;
    g.strokeStyle = 'rgba(51,38,26,0.85)'; g.lineWidth = 6;
    g.strokeRect(cx - 150, 320, 300, 440);
    cobMark(g, cx, 410, 1.15);
    g.fillStyle = INK; g.textBaseline = 'middle';
    g.font = `800 70px ${SERIF}`;
    spaced(g, BRAND, cx, 540, 6);
    g.font = `700 38px ${SANS}`; g.textAlign = 'center';
    name.toUpperCase().split(' ').forEach((wd, i) => g.fillText(wd, cx, 612 + i * 44));
    g.fillStyle = RAGI; g.font = `800 42px ${SANS}`;
    g.fillText(size, cx, 722);
  });
}

function sack(M, name, size, { spill = 'maize', seed = 4 } = {}) {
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
  if (spill) {
    const [kgeo, kmat, lie] = GRAIN[spill](M);
    const r = rng(seed);
    const n = 34;
    const s = new InstancedMesh(kgeo, kmat, n);
    for (let i = 0; i < n; i++) {
      const a = -0.9 + r() * 1.8, d = 0.5 + r() * 0.4;
      tmp.position.set(Math.sin(a) * d, lie * 1.2, Math.cos(a) * d * 0.8);
      tmp.rotation.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4);
      tmp.scale.setScalar(1.2 + r() * 0.4);
      tmp.updateMatrix();
      s.setMatrixAt(i, tmp.matrix);
    }
    g.add(s);
  }
  return g;
}

/* ---------- product views ---------- */

function maizeCard(M) {
  const g = new Group();
  const c = cob(M, { L: 0.95, R: 0.16, seed: 11 });
  c.setOpen(0.62);
  c.group.position.set(-0.2, 0.05, 0);
  g.add(c.group);
  const b = bowl(M, 0.28); b.position.set(0.48, 0, 0.32);
  g.add(b, grainPile('maize', M, 0.24, 0.1, 0.17, 12, 60).translateX(0.48).translateZ(0.32));
  g.add(heap('maize', M, 9, 0.35, 0, 0, 13, { offset: [0.2, 0.55], flatten: 0.15, scale: 1.1 }));
  return { group: g, rot: -0.3, spin: 0.25, elev: 0.3 };
}

function headCard(M, kind, { seed = 21, lean = 0.05 } = {}) {
  const g = new Group();
  const mound = new Mesh(lathe([[0.25, 0], [0.22, 0.03], [0.16, 0.07], [0.08, 0.095], [0, 0.1]], 32), M.soil);
  mound.position.set(-0.25, 0, -0.05);
  const head = new Mesh(HEADS[kind](), M.vc);
  head.position.set(-0.25, 0.06, -0.05); head.rotation.z = lean;
  const b = bowl(M, 0.26); b.position.set(0.32, 0, 0.22);
  const pile = grainPile(kind, M, 0.225, 0.09, 0.16, seed, low ? 120 : 220);
  pile.position.set(0.32, 0, 0.22);
  g.add(mound, head, b, pile);
  g.add(heap(kind, M, 14, 0.3, 0, 0, seed + 1, { offset: [0.1, 0.5], flatten: 0.2, scale: 1.2 }));
  return { group: g, rot: -0.2, spin: 0.25, elev: 0.18, sway: 0.08 };
}

/* ---------- process views ---------- */

function soilBed(M, w, d, h = 0.2) {
  const m = M.soil.clone(); m.map = M.soil.map.clone(); m.map.repeat.set(w * 1.5, d * 1.5); m.map.needsUpdate = true;
  return new Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.04), m).translateY(h / 2);
}

function seedling() {
  if (G.sd) return G.sd;
  const parts = [stemTube([new Vector3(0, 0, 0), new Vector3(0, 0.08, 0)], 0.006, 0.005, 0x7ea844)];
  for (let k = 0; k < 3; k++) parts.push(leaf(0.05 + k * 0.02, k * 2.2, 0.2 - k * 0.03, 0.15, 0.025, k % 2 ? 0x73a83e : 0x86bb4c, 0.004));
  return (G.sd = mergeGeometries(parts));
}

function sowView(M) {
  const g = new Group();
  g.add(soilBed(M, 1.3, 0.9));
  const ridgeM = M.soil;
  const S = [];
  [-0.25, 0, 0.25].forEach((z, row) => {
    const ridge = new Mesh(new CylinderGeometry(0.07, 0.07, 1.16, 12, 1), ridgeM);
    ridge.rotation.z = Math.PI / 2; ridge.scale.set(1, 1, 0.55); ridge.position.set(0, 0.2, z);
    g.add(ridge);
    for (let i = 0; i < 4; i++) S.push({ x: -0.42 + i * 0.28 + row * 0.04, z, ph: i * 0.7 + row * 1.3 });
  });
  const plants = new InstancedMesh(seedling(), M.vcSide, S.length);
  const place = (t, reduced) => {
    S.forEach((s, i) => {
      const k = reduced ? 1 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.9 - s.ph));
      tmp.position.set(s.x, 0.235, s.z);
      tmp.rotation.set(0, s.ph * 2, 0);
      tmp.scale.setScalar(1.3 * k);
      tmp.updateMatrix(); plants.setMatrixAt(i, tmp.matrix);
    });
    plants.instanceMatrix.needsUpdate = true;
  };
  place(0, true);
  g.add(plants);
  g.add(heap('jowar', M, 12, 0.5, 0, 0.2, 71, { offset: [0, 0.38], flatten: 0.2, scale: 1 }));
  return { group: g, rot: 0.5, spin: 0.2, elev: 0.5, update: (t, dt, v, reduced) => place(t, reduced) };
}

function growView(M) {
  const g = new Group();
  g.add(soilBed(M, 1.5, 0.6, 0.2));
  const P = [];
  [[0.35, -0.5], [0.65, 0], [1, 0.52]].forEach(([s, x], i) => {
    const m = new Mesh(maizePlant(s), M.vcSide);
    m.position.set(x, 0.2, 0); m.rotation.y = i * 1.3;
    g.add(m); P.push(m);
  });
  return {
    group: g, rot: 0.2, spin: 0, sway: 0.25, elev: 0.08, margin: 1.08, still: true,
    update(t, dt, v, reduced) {
      P.forEach((m, i) => { m.rotation.z = reduced ? 0 : Math.sin(t * 1.1 + i) * 0.025; });
    },
  };
}

function shellView(M) {
  const g = new Group();
  // Wooden stand with four legs.
  [[-0.2, -0.13], [0.2, -0.13], [-0.2, 0.13], [0.2, 0.13]].forEach(([x, z]) => {
    const leg = new Mesh(new BoxGeometry(0.05, 0.5, 0.05), M.wood); leg.position.set(x, 0.25, z); g.add(leg);
  });
  const body = new Mesh(new RoundedBoxGeometry(0.5, 0.36, 0.34, 3, 0.03), M.paint); body.position.y = 0.66;
  const hopper = new Mesh(lathe([[0.06, 0], [0.07, 0.04], [0.16, 0.2], [0.17, 0.21]], 24), M.galv);
  hopper.position.set(-0.06, 0.82, 0); hopper.rotation.z = 0.25;
  const chute = new Mesh(new BoxGeometry(0.14, 0.04, 0.2), M.galv); chute.position.set(0.3, 0.5, 0); chute.rotation.z = -0.5;
  g.add(body, hopper, chute);
  // Crank wheel.
  const wheel = new Group();
  wheel.add(new Mesh(new TorusGeometry(0.2, 0.018, 8, 48), M.iron));
  for (let k = 0; k < 4; k++) { const s = new Mesh(new BoxGeometry(0.4, 0.02, 0.02), M.iron); s.rotation.z = k * Math.PI / 4; wheel.add(s); }
  const handle = new Mesh(new CylinderGeometry(0.014, 0.014, 0.12, 8), M.paintRed); handle.rotation.x = Math.PI / 2; handle.position.set(0.19, 0, 0.06);
  wheel.add(handle);
  wheel.position.set(0, 0.68, 0.2);
  g.add(wheel);
  // Basket catching kernels.
  const basket = new Mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.04], [0.24, 0.16], [0.245, 0.17]], 32), M.basket);
  basket.position.set(0.52, 0, 0.05);
  g.add(basket, grainPile('maize', M, 0.2, 0.08, 0.1, 81, 40).translateX(0.52).translateZ(0.05));
  // A cob going in, and two bare cores on the ground.
  const c = cob(M, { L: 0.42, R: 0.075, husk: false, silk: false, rows: 12, seed: 82 });
  c.group.rotation.z = 0.25;
  const cobH = new Group(); cobH.add(c.group);
  g.add(cobH);
  [[-0.45, 0.25, 0.5], [-0.32, 0.36, 2.2]].forEach(([x, z, a]) => {
    const core = new Mesh(new CylinderGeometry(0.035, 0.05, 0.38, 12), M.coreBare);
    core.rotation.set(Math.PI / 2, 0, a); core.position.set(x, 0.045, z); g.add(core);
  });
  // Falling kernels.
  const nK = 14;
  const fall = new InstancedMesh(GRAIN.maize(M)[0], M.kernelPlain, nK);
  g.add(fall);
  const r = rng(83);
  const K = Array.from({ length: nK }, (_, i) => ({ ph: i / nK, dx: (r() - 0.5) * 0.08, dz: (r() - 0.5) * 0.1, sp: r() * 6 }));
  const place = (t, reduced) => {
    wheel.rotation.z = -t * 2.2;
    const k = reduced ? 0.4 : (t * 0.22) % 1;
    const d = smooth(0, 0.85, k);
    cobH.position.set(-0.07 - 0.07 * (1 - d), 0.98 - 0.32 * d, 0);
    cobH.scale.setScalar(k > 0.92 ? 1 - smooth(0.92, 1, k) : 1);
    c.group.rotation.y = t * 3;
    K.forEach((q, i) => {
      const f = reduced ? q.ph : (t * 0.9 + q.ph) % 1;
      tmp.position.set(0.4 + f * 0.12 + q.dx, 0.42 - f * f * 0.26, q.dz);
      tmp.rotation.set(q.sp + f * 6, q.sp, f * 4);
      tmp.scale.setScalar(f > 0.92 ? 0 : 1);
      tmp.updateMatrix(); fall.setMatrixAt(i, tmp.matrix);
    });
    fall.instanceMatrix.needsUpdate = true;
  };
  place(0, true);
  return { group: g, rot: -0.35, spin: 0, sway: 0.3, elev: 0.25, update: (t, dt, v, reduced) => place(t, reduced) };
}

function bagView(M) {
  const g = new Group();
  const a = sack(M, 'Maize', '50 KG', { spill: 'maize', seed: 91 });
  const b = sack(M, 'Bajra', '50 KG', { spill: null });
  b.position.set(-0.78, 0, -0.5); b.rotation.y = 0.5;
  const c = sack(M, 'Ragi', '25 KG', { spill: null });
  c.scale.setScalar(0.8); c.position.set(0.82, 0, -0.42); c.rotation.y = -0.6;
  g.add(b, c, a);
  return { group: g, rot: 0.15, spin: 0, sway: 0.35, elev: 0.2 };
}

function binView(M) {
  const g = new Group();
  const slab = new Mesh(new CylinderGeometry(0.95, 0.98, 0.08, 48), M.concrete); slab.position.y = 0.04;
  g.add(slab);
  // Corrugated steel bin.
  const R = 0.62, H = 1.05;
  const wall = new CylinderGeometry(R, R, H, 120, 10, true);
  const p = wall.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 + 0.012 * Math.sin((y + H / 2) * 70);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  wall.computeVertexNormals();
  const bin = new Mesh(wall, M.galv); bin.position.y = 0.08 + H / 2;
  const roof = new Mesh(lathe([[R + 0.06, 0], [R + 0.05, 0.02], [0.08, 0.42], [0, 0.44]], 64), M.galv);
  roof.position.y = 0.08 + H;
  [0.3, 0.75].forEach((y) => { const band = new Mesh(new TorusGeometry(R * 1.015, 0.01, 6, 96), M.iron); band.rotation.x = Math.PI / 2; band.position.y = 0.08 + y; g.add(band); });
  g.add(bin, roof);
  // Spinning roof ventilator.
  const fan = new Group();
  for (let k = 0; k < 12; k++) {
    const vane = new Mesh(new BoxGeometry(0.008, 0.14, 0.07), M.galv);
    const a = k / 12 * Math.PI * 2;
    vane.position.set(Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09); vane.rotation.y = -a + 0.5;
    fan.add(vane);
  }
  const cap = new Mesh(new SphereGeometry(0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.galv); cap.position.y = 0.07;
  fan.add(cap);
  fan.position.y = 0.08 + H + 0.5;
  g.add(fan);
  // Ladder up the side and a small door.
  const ladder = new Group();
  [-0.09, 0.09].forEach((x) => { const rail = new Mesh(new CylinderGeometry(0.012, 0.012, 1.4, 6), M.iron); rail.position.set(x, 0.7, 0); ladder.add(rail); });
  for (let k = 0; k < 9; k++) { const rung = new Mesh(new CylinderGeometry(0.008, 0.008, 0.18, 6), M.iron); rung.rotation.z = Math.PI / 2; rung.position.y = 0.18 + k * 0.14; ladder.add(rung); }
  ladder.position.set(0, 0.08, R + 0.06);
  ladder.rotation.y = 0;
  const lh = new Group(); lh.add(ladder); lh.rotation.y = 0.9;
  const door = new Mesh(new BoxGeometry(0.24, 0.3, 0.02), M.paint);
  door.position.set(0, 0.32, R + 0.012);
  const dh = new Group(); dh.add(door); dh.rotation.y = -0.35;
  g.add(lh, dh);
  // A sack waiting beside the bin.
  const s = sack(M, 'Jowar', '50 KG', { spill: 'jowar', seed: 95 });
  s.scale.setScalar(0.55); s.position.set(-0.75, 0.0, 0.62); s.rotation.y = 0.6;
  g.add(s);
  return {
    group: g, rot: -0.25, spin: 0, sway: 0.25, elev: 0.25,
    update(t, dt, v, reduced) { if (!reduced) fan.rotation.y = t * 1.6; },
  };
}

/* ---------- hero ---------- */

function hero(M) {
  const g = new Group();
  const TR = 2.15;
  const tray = new Mesh(new CylinderGeometry(TR, TR * 0.97, 0.08, 96), M.tray);
  tray.position.y = 0.04;
  M.tray.map.repeat.set(4, 4);
  const rim = new Mesh(new TorusGeometry(TR, 0.06, 10, 140), M.trayRim);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.09;
  g.add(tray, rim);
  const y = 0.08;

  const c = cob(M, { L: 1.45, R: 0.25, seed: 5 });
  c.group.position.y = y + 0.05;
  g.add(c.group);

  // Millet heads lying round the cob, and small heaps of grain between them.
  const ring = [
    ['head', 'jowar', 0.2], ['pile', 'ragi', 0.95], ['head', 'bajra', 1.6], ['pile', 'maize', 2.4],
    ['head', 'ragi', 3.1], ['pile', 'jowar', 3.85], ['head', 'foxtail', 4.5], ['head', 'barley', 5.45],
  ];
  ring.forEach(([type, kind, a], i) => {
    if (type === 'head') {
      const m = new Mesh(HEADS[kind](), M.vc);
      m.scale.setScalar(1.35);
      const hold = new Group();
      m.rotation.set(0, 0, -Math.PI / 2 + 0.06);
      m.position.set(-0.62, 0.13, 0);
      hold.add(m);
      hold.rotation.y = -a + Math.PI / 2;
      hold.position.set(Math.cos(a) * 1.62, y, Math.sin(a) * 1.62);
      g.add(hold);
    } else {
      const p = grainPile(kind, M, 0.32, 0.13, y, 100 + i, low ? 140 : 260);
      p.position.set(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6);
      g.add(p);
    }
  });

  // Grains drifting in the air above.
  const kinds = ['maize', 'jowar', 'bajra', 'ragi', 'barley'];
  const nC = low ? 14 : 30;
  const r = rng(155);
  const drift = kinds.map((k) => { const [geo, mat] = GRAIN[k](M); return new InstancedMesh(geo, mat, Math.ceil(nC / kinds.length)); });
  const C = Array.from({ length: nC }, () => ({ x: r() * 4.4 - 2.2, y: 1.3 + r() * 1.3, z: r() * 2.6 - 1.4, sp: 0.1 + r() * 0.15, ph: r() * 6.28, s: 1.8 + r() * 0.8 }));
  const placeDrift = (t) => {
    C.forEach((q, i) => {
      const x = ((q.x + t * q.sp + 2.2) % 4.4) - 2.2;
      tmp.position.set(x, q.y + Math.sin(t * 0.9 + q.ph) * 0.12, q.z + Math.cos(t * 0.6 + q.ph) * 0.1);
      tmp.rotation.set(t * 0.8 + q.ph, t * 0.6, q.ph);
      const edge = 1 - smooth(1.6, 2.2, Math.abs(x));
      tmp.scale.setScalar(q.s * edge * (i % kinds.length === 0 ? 0.8 : 1.3));
      tmp.updateMatrix();
      drift[i % kinds.length].setMatrixAt(Math.floor(i / kinds.length), tmp.matrix);
    });
    drift.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  drift.forEach((m, j) => { m.count = C.filter((_, i) => i % kinds.length === j).length; });
  placeDrift(0);
  g.add(...drift);

  let spin = 0, open = 0.3;
  return {
    group: g, noShadow: false, full: true, fov: 30, margin: 0.86, elev: 0.36, size: { w: 4.5, h: 1.95 },
    update(t, dt, v, reduced) {
      const rect = v.rect;
      const pr = MathUtils.clamp(-rect.top / rect.height, 0, 1);
      const target = (reduced ? 0 : Math.sin(t * 0.18) * 0.15) + 0.1 + pr * 0.9;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      const oT = MathUtils.clamp(0.32 + pr * 0.5 + (reduced ? 0 : Math.sin(t * 0.7) * 0.04), 0, 0.8);
      open += (oT - open) * (reduced ? 1 : Math.min(1, dt * 4));
      c.setOpen(open);
      if (!reduced) placeDrift(t);
      return Math.abs(target - spin) > 0.001 || Math.abs(oT - open) > 0.001;
    },
  };
}

/* ---------- which model goes in which slot ---------- */

function BUILD(M) {
  return {
    hero: () => hero(M),
    maize: () => maizeCard(M),
    jowar: () => headCard(M, 'jowar', { seed: 21 }),
    bajra: () => headCard(M, 'bajra', { seed: 31 }),
    ragi: () => headCard(M, 'ragi', { seed: 41 }),
    foxtail: () => headCard(M, 'foxtail', { seed: 51, lean: 0.02 }),
    barley: () => headCard(M, 'barley', { seed: 61 }),
    sow: () => sowView(M),
    grow: () => growView(M),
    shell: () => shellView(M),
    bag: () => bagView(M),
    store: () => binView(M),
  };
}
