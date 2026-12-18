/*
 * Shimbi Beans & Peas (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The glass seed jar, pods, beans, vines,
 * trellis, basket, sorting belt and field wheel are all built in code; there
 * are no image or model files. Labels are drawn on a 2D canvas.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off idle spin, orbiting beans, the growing vine,
 * falling pods, the sorting belt and parallax; the scene then redraws only on
 * scroll, resize or drag. Low-power devices get pixel ratio 1, no
 * antialiasing, fewer beans and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  TubeGeometry, TorusGeometry, BoxGeometry,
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

const BRAND = 'SHIMBI';
const SERIF = '"Bricolage Grotesque", system-ui, sans-serif';
const SANS = '"Instrument Sans", system-ui, sans-serif';
const INK = '#24152b';
const CORAL = '#d9573f';
const PEA = '#7fb93a';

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
  scene.add(new HemisphereLight(0xfff1ea, 0x3a2446, 0.7));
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
    // Views that only make sense from the front (the field wheel) swing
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
    grd.addColorStop(0, 'rgba(12,6,16,0.55)');
    grd.addColorStop(0.45, 'rgba(12,6,16,0.22)');
    grd.addColorStop(1, 'rgba(12,6,16,0)');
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

/* ---------- materials ---------- */

const mat4 = (p, r, s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));
const V = (x, y, z) => new Vector3(x, y, z);

function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  return geo;
}
function stemTube(points, r0, r1, hex, TS = 24) {
  const curve = new CatmullRomCurve3(points);
  const RS = 6;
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
// An oval leaflet, flattened, pointing along a in the xz plane and tipped up.
function leaflet(x, y, z, size, a, tilt, hex) {
  const g = new SphereGeometry(1, 10, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i);
    // pointed tip, rounded base
    const k = X > 0 ? 1 - 0.35 * X * X : 1;
    p.setXYZ(i, (X + 1) * size * 0.5, p.getY(i) * size * 0.06, p.getZ(i) * size * 0.32 * k);
  }
  g.applyMatrix4(mat4([x, y, z], [0, -a, tilt]));
  g.computeVertexNormals();
  return paint(g, hex);
}
// A three-part legume leaf at the end of a short stalk.
function trifoliate(x, y, z, size, a, hex, tilt = 0.35) {
  const o = V(Math.cos(a), 0, Math.sin(a));
  const parts = [stemTube([V(x, y, z), V(x + o.x * size * 0.5, y + size * 0.1, z + o.z * size * 0.5)], size * 0.03, size * 0.02, 0x5d8a2c, 4)];
  const ex = x + o.x * size * 0.5, ez = z + o.z * size * 0.5, ey = y + size * 0.1;
  parts.push(leaflet(ex, ey, ez, size, a, tilt, hex));
  parts.push(leaflet(ex, ey, ez, size * 0.85, a + 0.9, tilt * 0.6, hex));
  parts.push(leaflet(ex, ey, ez, size * 0.85, a - 0.9, tilt * 0.6, hex));
  return mergeGeometries(parts);
}

/* ---------- 2D marks and textures ---------- */

// The brand mark: an open pod with three seeds.
function podMark(g, x, y, s) {
  g.save();
  g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#5f9a2e';
  g.beginPath(); g.moveTo(-46, 8); g.bezierCurveTo(-20, -30, 26, -30, 48, -6); g.bezierCurveTo(26, 22, -22, 30, -46, 8); g.fill();
  g.fillStyle = '#9ccf4a';
  g.beginPath(); g.moveTo(-40, 6); g.bezierCurveTo(-18, -18, 22, -18, 42, -4); g.bezierCurveTo(22, 12, -18, 18, -40, 6); g.fill();
  g.fillStyle = '#4e8a22';
  [[-18, 2], [0, -2], [18, -4]].forEach(([px, py]) => { g.beginPath(); g.arc(px, py, 8.5, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = 'rgba(255,255,255,.35)';
  [[-20, 0], [-2, -4], [16, -6]].forEach(([px, py]) => { g.beginPath(); g.arc(px, py, 3, 0, Math.PI * 2); g.fill(); });
  g.restore();
}

function materials() {
  const std = (o) => new MeshStandardMaterial(o);
  const phys = (o) => new MeshPhysicalMaterial(o);
  const woodMap = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#5a3524'; g.fillRect(0, 0, w, h);
    const r = rng(71);
    for (let i = 0; i < 110; i++) {
      const y = r() * h;
      g.strokeStyle = `rgba(${r() > 0.5 ? '30,15,8' : '150,95,60'},${0.15 + r() * 0.25})`;
      g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 7);
      g.stroke();
    }
  });
  woodMap.wrapS = woodMap.wrapT = RepeatWrapping;
  const lightWood = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(110,70,30,${0.1 + r() * 0.2})`; g.fillRect(0, r() * h, w, 1 + r() * 3); }
  });
  lightWood.wrapS = lightWood.wrapT = RepeatWrapping;
  const soilMap = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#6b4128'; g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(40,22,12,${r() * 0.5})` : `rgba(170,120,80,${r() * 0.35})`;
      const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
    }
  });
  soilMap.wrapS = soilMap.wrapT = RepeatWrapping;
  const basketMap = tex(256, 256, (g, w, h) => weave(g, w, h, '#b88a48'));
  basketMap.wrapS = basketMap.wrapT = RepeatWrapping; basketMap.repeat.set(5, 1.4);
  // Black-eyed bean: cream skin with a dark ring round a pale hilum.
  const lobiaMap = tex(256, 128, (g, w, h) => {
    g.fillStyle = '#efe4c8'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(160,130,80,${r() * 0.12})`; g.fillRect(r() * w, r() * h, 3, 2); }
    g.fillStyle = '#1b1416'; g.beginPath(); g.ellipse(w * 0.25, h * 0.5, 26, 15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8dcc0'; g.beginPath(); g.ellipse(w * 0.25, h * 0.5, 12, 3.5, 0, 0, Math.PI * 2); g.fill();
  });
  const kulthiMap = tex(256, 128, (g, w, h) => {
    g.fillStyle = '#9a6a3e'; g.fillRect(0, 0, w, h);
    const r = rng(12);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '60,35,18' : '200,160,110'},${0.2 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 5, 1 + r() * 3, r() * 3, 0, Math.PI * 2); g.fill(); }
  });
  return {
    vc: phys({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.45 }),
    vcSide: phys({ vertexColors: true, roughness: 0.55, clearcoat: 0.25, side: DoubleSide }),
    freshPea: phys({ color: 0x7cc23e, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    dryPea: phys({ color: 0xa3b54c, roughness: 0.55, clearcoat: 0.2 }),
    kabuli: phys({ color: 0xe2c28c, roughness: 0.6, clearcoat: 0.15 }),
    urad: phys({ color: 0x1c191d, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }),
    lobia: phys({ map: lobiaMap, roughness: 0.4, clearcoat: 0.5 }),
    kulthi: phys({ map: kulthiMap, roughness: 0.45, clearcoat: 0.4 }),
    layer: (hex) => std({ color: hex, roughness: 0.85 }),
    glass: phys({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false, envMapIntensity: 1.6, clearcoat: 1 }),
    glassRim: phys({ color: 0xe8f2ff, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }),
    wood: phys({ map: woodMap, roughness: 0.5, clearcoat: 0.35 }),
    lightWood: phys({ map: lightWood, roughness: 0.6, clearcoat: 0.2 }),
    brass: phys({ color: 0xd6a548, metalness: 1, roughness: 0.28 }),
    plinth: phys({ color: 0x3a2746, roughness: 0.55, clearcoat: 0.4 }),
    clay: phys({ color: 0xb8582f, roughness: 0.8, side: DoubleSide }),
    clayDark: std({ color: 0x86402a, roughness: 0.9 }),
    soil: std({ map: soilMap, roughness: 1 }),
    soilDark: std({ color: 0x3a2214, roughness: 1 }),
    basket: std({ map: basketMap, roughness: 0.85, side: DoubleSide }),
    bamboo: phys({ color: 0xc9a764, roughness: 0.5, clearcoat: 0.3 }),
    twine: std({ color: 0xa8875a, roughness: 0.9 }),
    belt: phys({ color: 0x2a2a2e, roughness: 0.7 }),
    steel: phys({ color: 0xc4c9ce, metalness: 0.85, roughness: 0.3 }),
    paint: phys({ color: 0xd9573f, roughness: 0.4, clearcoat: 0.6 }),
    glow: new MeshBasicMaterial({ color: 0xc8ff7a, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }),
    flower: std({ color: 0xfbf6ff, roughness: 0.6 }),
  };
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

/* ---------- seeds ---------- */

// A bean: a stretched sphere bent into a kidney. The concave side faces +z,
// which is where the eye of the lobia texture sits (u = 0.25).
function beanGeo(len, r, bend = 0.2, flat = 0.82) {
  const g = new SphereGeometry(1, 18, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const X = x * len / 2;
    p.setXYZ(i, X, y * r * flat, z * r + bend * r * 2.2 * x * x);
  }
  g.computeVertexNormals();
  return g;
}
const G = {};
const SEED = {
  freshPea: (M) => [G.fp ||= new SphereGeometry(0.03, 14, 10), M.freshPea, 0.028],
  pea: (M) => [G.dp ||= (() => { const s = new SphereGeometry(0.028, 12, 9); s.scale(1, 0.94, 1); return s; })(), M.dryPea, 0.026],
  kabuli: (M) => [G.kb ||= (() => {
    const s = new SphereGeometry(0.036, 14, 10);
    const p = s.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.02) p.setX(i, p.getX(i) + (y - 0.02) * 0.9); }
    s.scale(1, 0.92, 1.05); s.computeVertexNormals(); return s;
  })(), M.kabuli, 0.032],
  urad: (M) => [G.ur ||= beanGeo(0.05, 0.019, 0.05), M.urad, 0.016],
  lobia: (M) => [G.lb ||= beanGeo(0.068, 0.024, 0.18), M.lobia, 0.02],
  kulthi: (M) => [G.kt ||= beanGeo(0.05, 0.022, 0.08, 0.5), M.kulthi, 0.012],
};
const LAYER = { urad: 0x221d22, kabuli: 0xcfae7a, kulthi: 0x80532f, lobia: 0xe2d6b8, pea: 0x91a443 };

// Scatter one kind of seed over a dome (or flat ground when height is 0).
function heap(kind, M, n, R, height, baseY, seed, { offset = [0, 0], flatten = 1, scale = 1 } = {}) {
  const [geo, mat, lie] = SEED[kind](M);
  const mesh = new InstancedMesh(geo, mat, n);
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * R;
    const y = baseY + height * (1 - (d / R) * (d / R)) + lie * scale * (height ? 0.45 : 1);
    tmp.position.set(Math.cos(a) * d + offset[0], y, Math.sin(a) * d + offset[1]);
    tmp.rotation.set((r() - 0.5) * 3 * flatten, r() * 6.28, (r() - 0.5) * 3 * flatten);
    tmp.scale.setScalar(scale * (0.85 + r() * 0.3));
    tmp.updateMatrix();
    mesh.setMatrixAt(i, tmp.matrix);
  }
  return mesh;
}
function pile(kind, M, R, h, baseY, seed, n, scale = 1) {
  const g = new Group();
  const pts = [];
  for (let i = 0; i <= 10; i++) { const d = R * (1 - i / 10); pts.push([d, baseY + h * (1 - Math.pow(d / R, 1.6))]); }
  const dome = new Mesh(lathe(pts, 40), M.layer(LAYER[kind] ?? 0x7cc23e));
  dome.scale.set(0.96, 0.93, 0.96);
  g.add(dome, heap(kind, M, n, R, h, baseY, seed, { scale }));
  return g;
}

/* ---------- pods ---------- */

// A pod as a parametric tube along x. Width is the vertical (suture to
// suture) size, thickness the side-to-side size. n bumps show the seeds.
// v0..v1 picks part of the cross-section, for an open half-pod.
function podGeo({ len, w, t, curve = 0.1, n = 0, bulge = 0, hex, v0 = 0, v1 = Math.PI * 2, seam = false, segU = 44, segV = 14 }) {
  const pos = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = i / segU;
    const s = Math.sin(Math.PI * u);
    const taper = Math.pow(s, 0.5) * (u > 0.85 ? 1 - (u - 0.85) * 1.6 : 1);
    const bump = n ? 1 + bulge * (Math.pow(Math.abs(Math.sin(n * Math.PI * u)), 0.7) - 0.5) : 1;
    const hw = w * taper, ht = t * taper * bump;
    const cx = (u - 0.5) * len;
    const cy = curve * len * (0.25 - (u - 0.5) * (u - 0.5)) + (seam ? hw : 0);
    for (let j = 0; j <= segV; j++) {
      const v = v0 + (v1 - v0) * j / segV;
      pos.push(cx, cy + Math.sin(v) * hw * (1 + 0.15 * (bump - 1)), Math.cos(v) * ht);
    }
  }
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j, b = a + segV + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return paint(geo, hex);
}
// The calyx and stalk at the base (left end) of a pod.
function podStalk(len, hex = 0x5d8a2c, stalk = 0.08) {
  const x = -len / 2;
  return mergeGeometries([
    stemTube([V(x + 0.01, 0, 0), V(x - stalk * 0.5, stalk * 0.25, 0), V(x - stalk, stalk * 0.2, 0)], 0.008, 0.006, hex, 6),
    paint(new SphereGeometry(0.018, 8, 6).scale(1.3, 1, 1).translate(x, 0, 0), hex),
  ]);
}
function closedPod(M, o) {
  const g = new Group();
  g.add(new Mesh(podGeo(o), M.vc));
  if (o.stalk !== false) g.add(new Mesh(podStalk(o.len, o.stalkHex, o.stalkLen), M.vc));
  return g;
}
// An opened pod: two half-shells hinged along the lower seam, seeds in a row.
function openPod(M, { len = 0.9, w = 0.075, t = 0.06, curve = 0.08, open = 0.95, n = 6, hex = 0x76b33a, seed = 'freshPea' } = {}) {
  const g = new Group();
  const o = { len, w, t, curve, hex, seam: true, segV: 10 };
  const a = new Mesh(podGeo({ ...o, v0: -Math.PI / 2, v1: Math.PI / 2 }), M.vcSide);
  const b = new Mesh(podGeo({ ...o, v0: Math.PI / 2, v1: Math.PI * 1.5 }), M.vcSide);
  a.rotation.x = open; b.rotation.x = -open;
  g.add(a, b, new Mesh(podStalk(len), M.vc));
  const [geo, mat] = SEED[seed](M);
  const peas = new InstancedMesh(geo, mat, n);
  for (let i = 0; i < n; i++) {
    const u = 0.18 + 0.64 * (i / (n - 1));
    const s = 0.85 + 0.25 * Math.sin(Math.PI * u);
    tmp.position.set((u - 0.5) * len, curve * len * (0.25 - (u - 0.5) * (u - 0.5)) + 0.024 * s, 0);
    tmp.rotation.set(i, i * 2, 0);
    tmp.scale.setScalar(s);
    tmp.updateMatrix(); peas.setMatrixAt(i, tmp.matrix);
  }
  g.add(peas);
  return g;
}
const POD = {
  pea: { len: 0.82, w: 0.07, t: 0.055, curve: 0.07, n: 7, bulge: 0.28, hex: 0x76b33a },
  bean: { len: 0.95, w: 0.032, t: 0.028, curve: 0.05, n: 6, bulge: 0.15, hex: 0x5f9a2e, stalkLen: 0.05 },
  lobiaDry: { len: 1.15, w: 0.03, t: 0.024, curve: 0.04, n: 12, bulge: 0.3, hex: 0xc8ad66, stalkHex: 0x9c8648 },
  urad: { len: 0.3, w: 0.03, t: 0.026, curve: 0.08, n: 6, bulge: 0.25, hex: 0x2e2a24, stalkHex: 0x4a5a2a, stalkLen: 0.05 },
  chana: { len: 0.2, w: 0.075, t: 0.07, curve: 0.08, n: 1, bulge: 0.1, hex: 0x9cb35a, stalkLen: 0.06 },
  kulthi: { len: 0.3, w: 0.04, t: 0.014, curve: 0.22, n: 5, bulge: 0.2, hex: 0x8b6a3c, stalkHex: 0x6b5a2c },
};

/* ---------- vessels and props ---------- */

function plinth(M, R = 0.56) {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(R, R * 1.04, 0.09, 72), M.plinth);
  base.position.y = 0.045;
  const ring = new Mesh(new TorusGeometry(R + 0.005, 0.012, 8, 96), M.brass);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.088;
  g.add(base, ring);
  return g;
}
function katori(M, R = 0.3, mat = M.brass) {
  const s = R / 0.3;
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.12, 0], [0.16, 0.015], [0.26, 0.08], [0.3, 0.15], [0.305, 0.16], [0.29, 0.158], [0.25, 0.09], [0.15, 0.035], [0, 0.03]].map(([x, y]) => [x * s, y * s]), 56), mat);
  g.add(body);
  return g;
}
function dish(M, R = 0.32) {
  const s = R / 0.3;
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.18, 0], [0.24, 0.02], [0.3, 0.07], [0.31, 0.085], [0.29, 0.08], [0.22, 0.035], [0, 0.03]].map(([x, y]) => [x * s, y * s]), 48), M.clay);
  const rim = new Mesh(new TorusGeometry(0.302 * s, 0.012 * s, 8, 48), M.clayDark);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.084 * s;
  g.add(body, rim);
  return g;
}
function scoop(M) {
  const g = new Group();
  const cup = new Mesh(lathe([[0, 0], [0.16, 0], [0.2, 0.03], [0.24, 0.16], [0.245, 0.17], [0.225, 0.165], [0.19, 0.04], [0, 0.035]], 48), M.lightWood);
  const handle = new Mesh(new CylinderGeometry(0.03, 0.036, 0.42, 14), M.lightWood);
  handle.rotation.z = Math.PI / 2 - 0.25; handle.position.set(0.42, 0.13, 0);
  g.add(cup, handle);
  return g;
}

function tagTex() {
  return tex(512, 640, (g, w, h) => {
    g.fillStyle = '#f5ead6'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,90,60,.08)';
    const r = rng(3);
    for (let i = 0; i < 400; i++) g.fillRect(r() * w, r() * h, 2, 2);
    g.strokeStyle = '#2a1b33'; g.lineWidth = 6; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#2a1b33'; g.beginPath(); g.arc(w / 2, 64, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f5ead6'; g.beginPath(); g.arc(w / 2, 64, 9, 0, Math.PI * 2); g.fill();
    podMark(g, w / 2, 190, 2.2);
    g.fillStyle = INK; g.textBaseline = 'middle';
    g.font = `800 92px ${SERIF}`;
    spaced(g, BRAND, w / 2, 330, 8);
    g.font = `600 34px ${SANS}`; g.textAlign = 'center';
    g.fillText('beans · peas · pulses', w / 2, 400);
    g.fillStyle = CORAL; g.font = `700 36px ${SANS}`;
    g.fillText('5 crops, one jar', w / 2, 480);
    g.fillStyle = '#6b5a70'; g.font = `600 28px ${SANS}`;
    g.fillText('LOT 24 · SAMPLE', w / 2, 560);
  });
}
function sackTex() {
  return tex(1024, 1024, (g, w, h) => {
    jute(g, w, h, '#cfac72');
    const cx = w / 2;
    g.fillStyle = 'rgba(42,27,51,0.88)';
    g.fillRect(cx - 170, 330, 340, 400);
    podMark(g, cx, 430, 1.4);
    g.fillStyle = '#f5ead6'; g.textBaseline = 'middle';
    g.font = `800 74px ${SERIF}`;
    spaced(g, BRAND, cx, 560, 6);
    g.font = `600 36px ${SANS}`; g.textAlign = 'center';
    g.fillText('KABULI CHANA', cx, 630);
    g.fillStyle = '#f2b544'; g.font = `700 40px ${SANS}`;
    g.fillText('30 kg', cx, 690);
  });
}

function sack(M) {
  const g = new Group();
  const pts = [[0, 0], [0.42, 0], [0.55, 0.05], [0.6, 0.2], [0.61, 0.45], [0.6, 0.7], [0.55, 0.92], [0.42, 1.06], [0.32, 1.12], [0.3, 1.14]];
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
  const body = new Mesh(geo, new MeshStandardMaterial({ map: sackTex(), roughness: 0.95 }));
  body.rotation.y = Math.PI;
  const mouthMap = tex(256, 256, (c, w, h) => jute(c, w, h, '#c29a5e'));
  const mouth = new Mesh(lathe([[0.3, 1.14], [0.33, 1.2], [0.36, 1.24]], 40), new MeshStandardMaterial({ map: mouthMap, roughness: 0.95, side: DoubleSide }));
  mouth.scale.z = 0.75;
  g.add(body, mouth);
  const top = pile('kabuli', M, 0.31, 0.07, 1.08, 8, low ? 40 : 70, 1.6);
  top.scale.z = 0.72;
  g.add(top);
  return g;
}

/* ---------- crop cards ---------- */

function peasCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const op = openPod(M, { len: 0.86, open: 1.0 });
  op.rotation.set(0, 0.3, 0.04); op.position.set(-0.02, 0.1, 0.06);
  const cp = closedPod(M, { ...POD.pea });
  cp.rotation.set(-1.35, -0.5, 0, 'YXZ'); cp.position.set(0.08, 0.13, -0.24);
  g.add(op, cp);
  const loose = heap('freshPea', M, 6, 0.16, 0, 0.09, 12, { offset: [0.36, 0.26], flatten: 0.2 });
  g.add(loose);
  return { group: g, rot: -0.3, spin: 0.3, elev: 0.26, margin: 0.92, card: 1 };
}
function beansCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const bundle = new Group();
  const r = rng(7);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const p = closedPod(M, { ...POD.bean, len: 0.9 + r() * 0.12, curve: 0.04 + r() * 0.05 });
    p.position.set((r() - 0.5) * 0.06, Math.sin(a) * 0.035, Math.cos(a) * 0.035);
    p.rotation.x = r() * 6.28;
    bundle.add(p);
  }
  const tie = new Mesh(new TorusGeometry(0.06, 0.012, 8, 28), M.twine);
  tie.rotation.y = Math.PI / 2; tie.position.x = 0.02;
  const tie2 = tie.clone(); tie2.position.x = 0.07; tie2.scale.setScalar(0.95);
  bundle.add(tie, tie2);
  bundle.rotation.set(0, 0.4, 0.12);
  bundle.position.y = 0.17;
  g.add(bundle);
  const one = closedPod(M, { ...POD.bean, len: 0.82, curve: 0.12 });
  one.rotation.set(Math.PI / 2, -0.9, 0, 'YXZ'); one.position.set(0.05, 0.115, 0.3);
  g.add(one);
  return { group: g, rot: 0.2, spin: 0.3, elev: 0.26, margin: 0.92, card: 1 };
}
function lobiaCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const k = katori(M, 0.26); k.position.set(0.12, 0.09, 0.06);
  g.add(k, pile('lobia', M, 0.24, 0.06, 0.13, 22, low ? 40 : 70).translateX(0.12).translateZ(0.06));
  [[-0.28, 0.6, 0.05], [-0.2, -0.4, 0.09]].forEach(([z, ry, c], i) => {
    const p = closedPod(M, { ...POD.lobiaDry, curve: c });
    p.rotation.set(Math.PI / 2, ry, 0, 'YXZ'); p.position.set(-0.08, 0.115 + i * 0.03, z + 0.18);
    g.add(p);
  });
  return { group: g, rot: 0.5, spin: 0.3, elev: 0.26, margin: 0.92, card: 1 };
}
function sprig(M, kind, { pods = 4, height = 0.55, leafHex = 0x4f8a2a, seed = 3 } = {}) {
  const r = rng(seed);
  const parts = [stemTube([V(0, 0, 0), V(0.02, height * 0.4, 0.01), V(-0.03, height * 0.75, 0), V(0, height, 0.02)], 0.014, 0.007, 0x5b7a2c)];
  for (let i = 0; i < 4; i++) parts.push(trifoliate(0, height * (0.35 + i * 0.18), 0, 0.2 - i * 0.02, i * 2.4, leafHex));
  const g = new Group();
  g.add(new Mesh(mergeGeometries(parts), M.vcSide));
  for (let i = 0; i < pods; i++) {
    const p = closedPod(M, { ...POD[kind], stalkLen: 0.04 });
    const a = i * 1.9 + r();
    const hold = new Group();
    p.position.x = POD[kind].len / 2 + 0.03;
    p.rotation.z = -1.2 - r() * 0.4;
    hold.add(p);
    hold.rotation.y = a;
    hold.position.y = height * (0.45 + (i % 3) * 0.16);
    g.add(hold);
  }
  return g;
}
function uradCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const s = sprig(M, 'urad', { pods: 5, height: 0.62, seed: 4 });
  s.position.set(-0.16, 0.09, -0.08);
  g.add(s, pile('urad', M, 0.26, 0.07, 0.09, 31, low ? 70 : 130).translateX(0.2).translateZ(0.16));
  return { group: g, rot: 0, spin: 0.35, elev: 0.2, margin: 0.95, card: 1 };
}
function kabuliCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const sc = scoop(M); sc.position.set(-0.12, 0.09, 0.05); sc.rotation.y = -0.4;
  const inSc = pile('kabuli', M, 0.21, 0.07, 0.25, 41, low ? 30 : 50);
  inSc.position.set(-0.12, 0, 0.05);
  g.add(sc, inSc);
  const r = rng(9);
  for (let i = 0; i < 3; i++) {
    const p = closedPod(M, { ...POD.chana });
    p.rotation.set(r() * 0.6, i * 2, 0.2); p.position.set(0.2 + i * 0.1, 0.16, -0.24 + i * 0.16);
    g.add(p);
  }
  g.add(heap('kabuli', M, 5, 0.14, 0, 0.09, 43, { offset: [0.3, 0.3], flatten: 0.3 }));
  return { group: g, rot: 0.6, spin: 0.3, elev: 0.26, margin: 0.92, card: 1 };
}
function kulthiCard(M) {
  const g = new Group();
  g.add(plinth(M));
  const d = dish(M, 0.3); d.position.set(0.06, 0.09, -0.12);
  g.add(d, pile('kulthi', M, 0.26, 0.05, 0.12, 51, low ? 60 : 110).translateX(0.06).translateZ(-0.12));
  const r = rng(13);
  for (let i = 0; i < 4; i++) {
    const p = closedPod(M, { ...POD.kulthi });
    p.rotation.set(Math.PI / 2, -0.3 + i * 0.35 + r() * 0.2, 0, 'YXZ');
    p.position.set(-0.22 + i * 0.13, 0.105 + i * 0.006, 0.26 + (i % 2) * 0.06);
    g.add(p);
  }
  return { group: g, rot: -0.2, spin: 0.3, elev: 0.26, margin: 0.92, card: 1 };
}

/* ---------- process views ---------- */

function soilBed(M, w, d, h = 0.2) {
  const m = M.soil.clone(); m.map = M.soil.map.clone(); m.map.repeat.set(w * 1.5, d * 1.5); m.map.needsUpdate = true;
  return new Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.04), m).translateY(h / 2);
}
function sprout() {
  if (G.sp) return G.sp;
  return (G.sp = mergeGeometries([
    stemTube([V(0, 0, 0), V(0.005, 0.07, 0), V(0, 0.13, 0)], 0.007, 0.005, 0x86b84a),
    leaflet(0, 0.13, 0, 0.09, 0, 0.5, 0x7fbf44),
    leaflet(0, 0.13, 0, 0.09, Math.PI, 0.5, 0x72b03c),
    leaflet(0, 0.14, 0, 0.06, Math.PI / 2, 0.9, 0x8fcb52),
  ]));
}
function sowView(M) {
  const g = new Group();
  g.add(soilBed(M, 1.4, 0.7));
  const holes = [-0.45, -0.15, 0.15, 0.45];
  holes.forEach((x) => {
    const h = new Mesh(new CylinderGeometry(0.06, 0.05, 0.01, 20), M.soilDark);
    h.position.set(x, 0.201, 0); g.add(h);
  });
  const [pg, pm] = SEED.kabuli(M);
  const seeds = new InstancedMesh(pg, pm, holes.length);
  const sprouts = new InstancedMesh(sprout(), M.vcSide, holes.length);
  g.add(seeds, sprouts);
  // A little seed bag tipped at one end.
  const bag = new Mesh(lathe([[0, 0], [0.12, 0], [0.15, 0.08], [0.14, 0.22], [0.1, 0.27], [0.12, 0.3]], 32), new MeshStandardMaterial({ map: tex(128, 128, (c, w, h) => jute(c, w, h, '#cfac72')), roughness: 0.95, side: DoubleSide }));
  bag.position.set(0.82, 0, 0.12);
  g.add(bag, heap('kabuli', M, 8, 0.1, 0, 0, 3, { offset: [0.66, 0.24], flatten: 0.3 }));
  const P = 6;
  const place = (t, reduced) => {
    holes.forEach((x, i) => {
      const ph = reduced ? 0.99 : ((t / P - i * 0.12) % 1 + 1) % 1;
      // 0-0.25 drop, 0.25-0.4 sit, 0.4-0.85 sprout grows, then fades for the next loop
      const drop = smooth(0, 0.25, ph);
      const y = MathUtils.lerp(0.75, 0.205, drop);
      const seedVis = ph < 0.5 ? 1 : 1 - smooth(0.5, 0.6, ph);
      tmp.position.set(x, y, 0); tmp.rotation.set(ph * 8, i, 0);
      tmp.scale.setScalar(seedVis * 1.1);
      tmp.updateMatrix(); seeds.setMatrixAt(i, tmp.matrix);
      const grow = reduced ? 1 : smooth(0.38, 0.8, ph) * (1 - smooth(0.95, 1, ph));
      tmp.position.set(x, 0.2, 0); tmp.rotation.set(0, i * 1.3, 0);
      tmp.scale.set(1.6 * Math.max(0.001, grow), 1.6 * Math.max(0.001, grow), 1.6 * Math.max(0.001, grow));
      tmp.updateMatrix(); sprouts.setMatrixAt(i, tmp.matrix);
    });
    seeds.instanceMatrix.needsUpdate = true; sprouts.instanceMatrix.needsUpdate = true;
  };
  place(0, true);
  return { group: g, rot: 0.35, spin: 0.12, elev: 0.55, update: (t, dt, v, reduced) => place(t, reduced) };
}

function climbView(M) {
  const g = new Group();
  const W = 0.62, H = 1.5;
  g.add(soilBed(M, 1.6, 0.5, 0.12));
  [-W, W].forEach((x) => {
    const post = new Mesh(new CylinderGeometry(0.03, 0.035, H + 0.1, 12), M.bamboo);
    post.position.set(x, 0.12 + H / 2, 0); g.add(post);
    for (let k = 1; k < 4; k++) { const n = new Mesh(new TorusGeometry(0.034, 0.006, 6, 16), M.bamboo); n.rotation.x = Math.PI / 2; n.position.set(x, 0.12 + k * H / 4, 0); g.add(n); }
  });
  // Jute net between the posts.
  const net = [];
  for (let i = 0; i <= 6; i++) net.push(new CylinderGeometry(0.0045, 0.0045, H - 0.05, 4).translate(-W + (2 * W * i) / 6, 0.12 + H / 2, 0));
  for (let j = 0; j <= 7; j++) net.push(new CylinderGeometry(0.0045, 0.0045, 2 * W, 4).rotateZ(Math.PI / 2).translate(0, 0.17 + (j * (H - 0.1)) / 7, 0));
  g.add(new Mesh(mergeGeometries(net), M.twine));
  // The vine winds up the net; it grows by revealing more of the tube.
  const pts = [];
  for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(V(Math.sin(k * 7.5) * 0.32 - 0.05, 0.12 + k * (H - 0.05), 0.025 + Math.cos(k * 7.5) * 0.02)); }
  const curve = new CatmullRomCurve3(pts);
  const TS = 90;
  const vineGeo = stemTube(pts, 0.014, 0.006, 0x5b8f2c, TS);
  const vine = new Mesh(vineGeo, M.vc);
  g.add(vine);
  const total = vineGeo.index.count;
  const bits = [];
  const r = rng(17);
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    const p = curve.getPointAt(k);
    const side = i % 2 ? 1 : -1;
    const isPod = i > 4 && i % 3 === 0;
    let m;
    if (isPod) {
      const pod = closedPod(M, { ...POD.pea, len: 0.36, w: 0.045, t: 0.035, n: 5 });
      pod.rotation.z = -1.35; pod.position.set(side * 0.02, -0.2, 0.04);
      m = new Group(); m.add(pod);
    } else {
      m = new Mesh(trifoliate(0, 0, 0, 0.2, side > 0 ? 0.3 : Math.PI - 0.3, 0x4e8a28, 0.2), M.vcSide);
    }
    m.position.copy(p).add(V(0, 0, 0.02));
    m.rotation.x = 0.9 + r() * 0.3;
    if (isPod) m.rotation.x = 0;
    bits.push({ m, k });
    g.add(m);
    if (i % 4 === 2) { const f = new Mesh(new SphereGeometry(0.03, 8, 6).scale(1, 0.6, 1), M.flower); f.position.copy(p).add(V(-side * 0.06, 0.02, 0.05)); bits.push({ m: f, k }); g.add(f); }
  }
  const P = 9;
  const place = (t, reduced) => {
    const ph = reduced ? 1 : (t % P) / P;
    const grow = reduced ? 1 : smooth(0, 0.7, ph) * (1 - smooth(0.94, 1, ph));
    vineGeo.setDrawRange(0, Math.max(6, Math.floor((total / 6) * grow) * 6));
    bits.forEach((b) => b.m.scale.setScalar(Math.max(0.001, smooth(b.k, b.k + 0.08, grow))));
  };
  place(0, true);
  return { group: g, rot: 0, clamp: 0.9, spin: 0, sway: 0.18, elev: 0.15, update: (t, dt, v, reduced) => place(t, reduced) };
}

function basket(M, R = 0.5, H = 0.42) {
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [R * 0.7, 0], [R * 0.85, H * 0.15], [R * 0.97, H * 0.7], [R, H]], 48), M.basket);
  const rim = new Mesh(new TorusGeometry(R, 0.03, 10, 64), M.twine);
  rim.rotation.x = Math.PI / 2; rim.position.y = H;
  g.add(body, rim);
  return g;
}
function pickView(M) {
  const g = new Group();
  const b = basket(M, 0.52, 0.4);
  g.add(b);
  const r = rng(23);
  const fill = new Mesh(lathe([[0, 0.34], [0.46, 0.34], [0.5, 0.38]], 32), M.layer(0x4f8a2a));
  g.add(fill);
  for (let i = 0; i < 16; i++) {
    const p = closedPod(M, { ...POD.pea, len: 0.4 + r() * 0.1, w: 0.05, t: 0.04, n: 5, hex: r() > 0.5 ? 0x76b33a : 0x6aa832 });
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.33;
    p.position.set(Math.cos(a) * d, 0.4 + r() * 0.08 + (0.33 - d) * 0.2, Math.sin(a) * d);
    p.rotation.set(r() * 0.8 - 0.4, r() * 6.28, r() * 0.6 - 0.3);
    g.add(p);
  }
  const falling = closedPod(M, { ...POD.pea, len: 0.44, w: 0.05, t: 0.04, n: 5 });
  g.add(falling);
  const vineBit = new Mesh(trifoliate(0, 0, 0, 0.22, 0.5, 0x4e8a28, 0.1), M.vcSide);
  vineBit.position.set(0.55, 0.02, 0.3);
  g.add(vineBit);
  const P = 3.2;
  const place = (t, reduced) => {
    const ph = reduced ? 1 : (t % P) / P;
    const k = smooth(0, 0.6, ph);
    falling.position.set(0.1, MathUtils.lerp(1.25, 0.5, k), 0.05);
    falling.rotation.set(ph * 3, 0.4, 0.4 + ph * 2);
    falling.scale.setScalar(reduced ? 0.001 : 1 - smooth(0.75, 1, ph) * 0.999);
  };
  place(0, true);
  return { group: g, rot: 0.3, spin: 0.25, elev: 0.75, update: (t, dt, v, reduced) => place(t, reduced) };
}

function sortView(M) {
  const g = new Group();
  const L = 1.5, Y = 0.5;
  const frame = new Mesh(new RoundedBoxGeometry(L, 0.07, 0.36, 2, 0.03), M.belt);
  frame.position.set(-0.25, Y, 0);
  g.add(frame);
  [-1, 1].forEach((s) => {
    const roll = new Mesh(new CylinderGeometry(0.05, 0.05, 0.38, 20), M.steel);
    roll.rotation.x = Math.PI / 2; roll.position.set(-0.25 + s * L / 2, Y, 0); g.add(roll);
  });
  [[-0.9, -0.15], [-0.9, 0.15], [0.4, -0.15], [0.4, 0.15]].forEach(([x, z]) => {
    const leg = new Mesh(new CylinderGeometry(0.018, 0.018, Y, 8), M.paint);
    leg.position.set(x, Y / 2, z); g.add(leg);
  });
  // The "eye" gantry that spots a bad seed and the reject tray beside the belt.
  const gant = new Mesh(new RoundedBoxGeometry(0.12, 0.1, 0.46, 2, 0.02), M.paint);
  gant.position.set(0.05, Y + 0.26, 0); g.add(gant);
  [-0.21, 0.21].forEach((z) => { const p = new Mesh(new CylinderGeometry(0.012, 0.012, 0.24, 8), M.steel); p.position.set(0.05, Y + 0.13, z); g.add(p); });
  const eye = new Mesh(new SphereGeometry(0.025, 12, 8), M.glow); eye.position.set(0.05, Y + 0.2, 0); g.add(eye);
  const tray = new Mesh(new RoundedBoxGeometry(0.3, 0.08, 0.22, 2, 0.02), M.steel);
  tray.position.set(0.12, 0.04, 0.38); g.add(tray);
  const sk = sack(M); sk.scale.setScalar(0.45); sk.position.set(0.72, 0, 0.02); sk.rotation.y = -0.35;
  g.add(sk);
  const N = 14;
  const [kg, km] = SEED.kabuli(M);
  const good = new InstancedMesh(kg, km, N);
  const bad = new InstancedMesh(kg, M.layer(0x4a3424), 3);
  g.add(good, bad);
  const P = 5;
  const x0 = -0.95, x1 = 0.5;
  const place = (t, reduced) => {
    let gi = 0, bi = 0;
    for (let i = 0; i < N + 3; i++) {
      const isBad = i % 6 === 3;
      const ph = (((reduced ? 0.3 : t / P) + i / (N + 3)) % 1 + 1) % 1;
      let x, y, z = ((i * 37) % 7 - 3) * 0.03;
      const xs = MathUtils.lerp(x0, x1 + 0.35, ph);
      if (isBad && xs > 0.05) {
        // pushed sideways off the belt into the tray
        const k = MathUtils.clamp((xs - 0.05) / 0.4, 0, 1);
        x = 0.05 + k * 0.08; z = MathUtils.lerp(z, 0.38, smooth(0, 0.5, k));
        y = Y + 0.065 + Math.sin(Math.min(1, k * 2) * Math.PI) * 0.12 - smooth(0.4, 1, k) * (Y - 0.02);
      } else if (xs > x1) {
        const k = (xs - x1) / 0.35;
        x = xs; y = Y + 0.065 - k * k * 0.15;
      } else { x = xs; y = Y + 0.065; }
      const vis = 1 - smooth(0.92, 1, ph);
      tmp.position.set(x, y, z); tmp.rotation.set(i, i * 1.7, ph * 4);
      tmp.scale.setScalar(1.25 * Math.max(0.001, vis * smooth(0, 0.05, ph)));
      tmp.updateMatrix();
      if (isBad) { if (bi < 3) bad.setMatrixAt(bi++, tmp.matrix); } else if (gi < N) good.setMatrixAt(gi++, tmp.matrix);
    }
    good.count = gi; bad.count = bi;
    good.instanceMatrix.needsUpdate = true; bad.instanceMatrix.needsUpdate = true;
    eye.material.opacity = reduced ? 0.85 : 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(t * 5));
  };
  place(0, true);
  return { group: g, rot: -0.5, spin: 0.12, elev: 0.45, update: (t, dt, v, reduced) => place(t, reduced) };
}

/* ---------- field wheel: crops take turns ---------- */

function fieldWheel(M) {
  const g = new Group();
  const R = 1.4;
  const disc = new Mesh(new CylinderGeometry(R, R * 0.96, 0.22, 96), M.soil);
  M.soil.map.repeat.set(3, 3);
  disc.position.y = 0.11;
  const edge = new Mesh(new TorusGeometry(R, 0.03, 8, 120), M.brass);
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.22;
  g.add(disc, edge);
  // Bunds (raised earth lines) between the four plots.
  for (let i = 0; i < 4; i++) {
    const b = new Mesh(new CylinderGeometry(0.04, 0.04, R * 2, 8), M.soilDark);
    b.rotation.z = Math.PI / 2; b.rotation.y = (i * Math.PI) / 4 + Math.PI / 4;
    b.position.y = 0.225; b.scale.set(1, 1, 0.6);
    if (i % 2 === 0) g.add(b);
  }
  const top = 0.22;
  const plant = {
    wheat: () => mergeGeometries([
      stemTube([V(0, 0, 0), V(0, 0.3, 0)], 0.006, 0.004, 0xc9a14a, 4),
      paint(new SphereGeometry(0.022, 6, 5).scale(1, 3, 1).translate(0, 0.33, 0), 0xe2b64e),
    ]),
    paddy: () => mergeGeometries([0, 1, 2, 3, 4].map((k) => stemTube([V(0, 0, 0), V(Math.cos(k * 1.3) * 0.04, 0.14, Math.sin(k * 1.3) * 0.04), V(Math.cos(k * 1.3) * 0.1, 0.22, Math.sin(k * 1.3) * 0.1)], 0.008, 0.002, k % 2 ? 0x7fcf3c : 0x6cbb33, 6))),
    peas: () => mergeGeometries([
      paint(new SphereGeometry(0.07, 8, 6).scale(1, 0.75, 1).translate(0, 0.07, 0), 0x5aa032),
      paint(new SphereGeometry(0.05, 8, 6).translate(0.04, 0.1, 0.02), 0x6db53a),
      paint(new SphereGeometry(0.014, 6, 4).translate(0.05, 0.15, 0.03), 0xfaf5ff),
      paint(new SphereGeometry(0.012, 6, 4).translate(-0.04, 0.12, -0.03), 0xf0e2ff),
    ]),
    lobia: () => mergeGeometries([
      paint(new SphereGeometry(0.08, 8, 6).scale(1, 0.6, 1).translate(0, 0.06, 0), 0x2f6e2a),
      paint(new SphereGeometry(0.055, 8, 6).translate(-0.03, 0.09, 0.02), 0x3d7f30),
      paint(new SphereGeometry(0.012, 6, 4).translate(0.02, 0.13, 0.03), 0xd9b8ff),
    ]),
  };
  const plots = ['peas', 'wheat', 'lobia', 'paddy'];
  const legume = { peas: 1, lobia: 1 };
  const motes = [];
  plots.forEach((kind, q) => {
    const a0 = (q * Math.PI) / 2 + Math.PI / 4;
    const pts = [];
    const r = rng(40 + q);
    for (let d = 0.22; d < R - 0.12; d += kind === 'wheat' ? 0.075 : 0.13) {
      const span = Math.PI / 2 - 0.12;
      const n = Math.floor((span * d) / (kind === 'wheat' ? 0.06 : 0.13));
      for (let k = 0; k < n; k++) {
        const a = a0 + 0.06 + (k + 0.5) * (span / n) + (r() - 0.5) * 0.03;
        pts.push([Math.cos(a) * d, Math.sin(a) * d, r()]);
      }
    }
    const m = new InstancedMesh(plant[kind](), M.vc, pts.length);
    pts.forEach(([x, z, s], i) => {
      tmp.position.set(x, top, z); tmp.rotation.set(0, s * 6.28, 0);
      tmp.scale.setScalar((kind === 'wheat' ? 1 : 1.25) * (0.85 + s * 0.3));
      tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix);
    });
    g.add(m);
    if (legume[kind]) {
      const n = low ? 14 : 30;
      for (let i = 0; i < n; i++) {
        const a = a0 + 0.1 + r() * (Math.PI / 2 - 0.2), d = 0.3 + r() * (R - 0.5);
        motes.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, ph: r(), sp: 0.25 + r() * 0.2 });
      }
    }
  });
  const moteMesh = new InstancedMesh(new SphereGeometry(0.03, 8, 6), M.glow, motes.length);
  g.add(moteMesh);
  const place = (t, reduced) => {
    motes.forEach((m, i) => {
      const ph = reduced ? m.ph : (m.ph + t * m.sp * 0.3) % 1;
      tmp.position.set(m.x, top + 0.1 + ph * 0.7, m.z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(Math.sin(Math.PI * ph) * 1.1 + 0.001);
      tmp.updateMatrix(); moteMesh.setMatrixAt(i, tmp.matrix);
    });
    moteMesh.instanceMatrix.needsUpdate = true;
  };
  place(0, true);
  return { group: g, rot: 0.4, spin: 0.18, elev: 0.55, margin: 0.82, still: true, update: (t, dt, v, reduced) => place(t, reduced) };
}

/* ---------- hero: the five-layer glass jar ---------- */

function slab(R, bottom, top, mat, closed = false) {
  const geo = new CylinderGeometry(R, R, 1, 72, 1, !closed);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    p.setY(i, p.getY(i) > 0 ? top(a) : bottom(a));
  }
  geo.computeVertexNormals();
  return new Mesh(geo, mat);
}
function hero(M) {
  const g = new Group();
  // Round walnut board.
  const BR = 2.05;
  const board = new Mesh(new CylinderGeometry(BR, BR * 0.98, 0.12, 96), M.wood);
  board.position.y = 0.06;
  M.wood.map.repeat.set(2, 2);
  g.add(board);
  const y0 = 0.12;

  // Glass jar.
  const JR = 0.9, JH = 2.05;
  const prof = [[0, 0], [JR - 0.08, 0], [JR, 0.06], [JR, JH], [JR - 0.08, JH + 0.14], [0.66, JH + 0.24], [0.64, JH + 0.34], [0.68, JH + 0.36], [0.68, JH + 0.42], [0.62, JH + 0.42]];
  const jar = new Mesh(lathe(prof.map(([x, y]) => [x, y + y0]), 96), M.glass);
  jar.renderOrder = 3;
  const lip = new Mesh(new TorusGeometry(0.66, 0.025, 10, 80), M.glassRim);
  lip.rotation.x = Math.PI / 2; lip.position.y = y0 + JH + 0.42; lip.renderOrder = 3;
  const base = new Mesh(new TorusGeometry(JR - 0.04, 0.035, 10, 96), M.glassRim);
  base.rotation.x = Math.PI / 2; base.position.y = y0 + 0.04; base.renderOrder = 3;
  g.add(jar, lip, base);

  // Five wavy layers of seed inside, each a solid core with seeds on the outside.
  const ri = JR - 0.05;
  const order = ['urad', 'kabuli', 'kulthi', 'lobia', 'pea'];
  const thick = 0.36;
  const bound = (k) => (a) => y0 + 0.07 + k * thick + (k === 0 ? 0 : 0.06 * Math.sin(2 * a + k * 1.7) + 0.03 * Math.sin(3 * a + k));
  const r = rng(77);
  const per = low ? 160 : 330;
  order.forEach((kind, k) => {
    const lo = bound(k), hi = bound(k + 1);
    g.add(slab(ri - 0.02, lo, hi, M.layer(LAYER[kind]), k === order.length - 1));
    const [geo, mat] = SEED[kind](M);
    const shell = new InstancedMesh(geo, mat, per);
    const s = kind === 'pea' || kind === 'kabuli' ? 1.7 : 2.0;
    for (let i = 0; i < per; i++) {
      const a = r() * 6.28;
      const yA = lo(a) + 0.03, yB = hi(a) - 0.02;
      const d = ri - 0.035 - r() * 0.02;
      tmp.position.set(Math.cos(a) * d, MathUtils.lerp(yA, yB, r()), Math.sin(a) * d);
      tmp.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28);
      tmp.scale.setScalar(s * (0.9 + r() * 0.2));
      tmp.updateMatrix(); shell.setMatrixAt(i, tmp.matrix);
    }
    g.add(shell);
  });
  const topY = y0 + 0.07 + order.length * thick;
  g.add(pile('pea', M, ri - 0.04, 0.12, topY - 0.02, 81, low ? 120 : 240, 1.7));

  // Wooden lid with a brass band and knob; it lifts as you scroll.
  const lid = new Group();
  const lidBody = new Mesh(new CylinderGeometry(0.7, 0.7, 0.16, 64), M.wood);
  const band = new Mesh(new CylinderGeometry(0.705, 0.705, 0.05, 64, 1, true), M.brass);
  const knob = new Mesh(new SphereGeometry(0.13, 24, 16), M.brass);
  knob.position.y = 0.16; knob.scale.y = 0.8;
  const plug = new Mesh(new CylinderGeometry(0.61, 0.6, 0.12, 48), M.wood);
  plug.position.y = -0.12;
  lid.add(lidBody, band, knob, plug);
  const lidY = y0 + JH + 0.5;
  lid.position.y = lidY;
  g.add(lid);

  // Paper tag tied round the neck.
  const tieRing = new Mesh(new TorusGeometry(0.665, 0.012, 6, 64), M.twine);
  tieRing.rotation.x = Math.PI / 2; tieRing.position.y = y0 + JH + 0.3;
  const tagMat = new MeshStandardMaterial({ map: tagTex(), roughness: 0.85, side: DoubleSide });
  const tag = new Mesh(new PlaneGeometry(0.5, 0.625), tagMat);
  const tagHold = new Group();
  const string = new Mesh(stemTube([V(0, 0, 0), V(0.18, -0.1, 0), V(0.4, -0.28, 0)], 0.006, 0.006, 0xa8875a, 8), M.vc);
  tag.position.set(0.42, -0.28 - 0.29, 0);
  tag.rotation.set(0, Math.PI / 2, 0.06);
  tagHold.add(string, tag);
  tagHold.position.set(0.47, y0 + JH + 0.3, 0.47);
  tagHold.rotation.set(0, -Math.PI / 4, 0);
  g.add(tieRing, tagHold);

  // Props on the board round the jar.
  const op = openPod(M, { len: 0.95, open: 1.05 });
  op.scale.setScalar(1.25); op.position.set(-1.0, y0 + 0.01, 1.05); op.rotation.y = 0.55;
  g.add(op);
  const bundle = new Group();
  for (let i = 0; i < 6; i++) {
    const p = closedPod(M, { ...POD.bean, len: 1.0 + (i % 3) * 0.06, curve: 0.04 + (i % 2) * 0.05 });
    p.position.set(0, Math.sin(i) * 0.035 + 0.04, Math.cos(i) * 0.035);
    bundle.add(p);
  }
  const tie = new Mesh(new TorusGeometry(0.065, 0.013, 8, 24), M.twine); tie.rotation.y = Math.PI / 2; bundle.add(tie);
  bundle.scale.setScalar(1.25); bundle.position.set(1.15, y0 + 0.04, -0.85); bundle.rotation.y = 0.75;
  g.add(bundle);
  g.add(pile('kabuli', M, 0.34, 0.14, y0, 91, low ? 60 : 120, 1.4).translateX(1.35).translateZ(0.75));
  g.add(pile('urad', M, 0.3, 0.1, y0, 92, low ? 80 : 160, 1.5).translateX(-1.4).translateZ(-0.55));
  const k = katori(M, 0.32); k.position.set(0.25, y0, 1.55);
  g.add(k, pile('lobia', M, 0.29, 0.06, y0 + 0.05, 93, low ? 40 : 80, 1.3).translateX(0.25).translateZ(1.55));
  [0.25, -0.35].forEach((rz, i) => {
    const p = closedPod(M, { ...POD.lobiaDry, curve: 0.1 + i * 0.05 });
    p.scale.setScalar(1.2);
    p.rotation.set(Math.PI / 2, -2.3 + rz, 0, 'YXZ'); p.position.set(-0.55 + i * 0.25, y0 + 0.03, -1.45 + i * 0.12);
    g.add(p);
  });

  // A ring of beans orbits the jar; on scroll the ring rises out of the jar
  // as a spiral.
  const kinds = ['lobia', 'kabuli', 'urad', 'pea', 'kulthi', 'freshPea'];
  const nB = low ? 30 : 60;
  const fly = kinds.map((kd) => { const [geo, mat] = SEED[kd](M); return new InstancedMesh(geo, mat, Math.ceil(nB / kinds.length)); });
  const B = Array.from({ length: nB }, (_, i) => ({ s: i / nB, ph: r() * 6.28, off: (r() - 0.5) * 0.25, sc: 2.2 + r() * 0.8 }));
  const ringY = y0 + 1.25, tilt = 0.32;
  const pos = new Vector3();
  const placeFly = (t, open) => {
    B.forEach((b, i) => {
      const a = b.s * Math.PI * 2 + t * 0.35;
      // ring
      const rr = 1.55 + b.off;
      const rx = Math.cos(a) * rr, rz = Math.sin(a) * rr;
      const ry = ringY + Math.sin(a) * rr * Math.sin(tilt) * 0.6 + Math.sin(t * 1.2 + b.ph) * 0.04;
      // spiral up out of the mouth
      const ha = b.s * Math.PI * 5 + t * 0.6;
      const hr = 0.3 + b.s * 1.15;
      const hx = Math.cos(ha) * hr, hz = Math.sin(ha) * hr, hy = y0 + JH + 0.55 + b.s * 1.05;
      pos.set(MathUtils.lerp(rx, hx, open), MathUtils.lerp(ry, hy, open), MathUtils.lerp(rz, hz, open));
      tmp.position.copy(pos);
      tmp.rotation.set(t * 0.7 + b.ph, t * 0.5 + i, b.ph);
      tmp.scale.setScalar(b.sc * (1 - open * 0.15 * b.s));
      tmp.updateMatrix();
      fly[i % kinds.length].setMatrixAt(Math.floor(i / kinds.length), tmp.matrix);
    });
    fly.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  fly.forEach((m, j) => { m.count = B.filter((_, i) => i % kinds.length === j).length; });
  placeFly(0, 0);
  g.add(...fly);

  let spin = 0, open = 0;
  return {
    group: g, full: true, fov: 30, margin: 0.86, elev: 0.3, size: { w: 4.3, h: 3.75 },
    update(t, dt, v, reduced) {
      const rect = v.rect;
      const pr = MathUtils.clamp(window.scrollY / Math.max(200, rect.height * 0.42), 0, 1);
      // The jar also opens and closes by itself every 14 seconds.
      const ph = (t / 14) % 1;
      const cycle = reduced ? 0 : smooth(0.3, 0.45, ph) * (1 - smooth(0.82, 0.97, ph));
      const target = (reduced ? 0 : Math.sin(t * 0.16) * 0.18) - 0.35 + pr * 0.8;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      const oT = Math.max(smooth(0.05, 0.95, pr), cycle);
      open += (oT - open) * (reduced ? 1 : Math.min(1, dt * 4));
      lid.position.set(-open * 0.35, lidY + open * 0.75, open * 0.1);
      lid.rotation.set(open * 0.15, 0, open * 0.55);
      placeFly(t, open);
      return Math.abs(target - spin) > 0.001 || Math.abs(oT - open) > 0.001;
    },
  };
}

/* ---------- which model goes in which slot ---------- */

// Card scenes: grow everything except the plinth so the crop fills the card.
function card(m) {
  m.group.children.slice(1).forEach((c) => { c.scale.multiplyScalar(1.22); c.position.x *= 1.1; c.position.z *= 1.1; c.position.y = 0.09 + (c.position.y - 0.09) * 1.22; });
  return m;
}
function BUILD(M) {
  return {
    hero: () => hero(M),
    peas: () => card(peasCard(M)),
    beans: () => card(beansCard(M)),
    lobia: () => card(lobiaCard(M)),
    urad: () => card(uradCard(M)),
    kabuli: () => card(kabuliCard(M)),
    kulthi: () => card(kulthiCard(M)),
    sow: () => sowView(M),
    climb: () => climbView(M),
    pick: () => pickView(M),
    sort: () => sortView(M),
    field: () => fieldWheel(M),
  };
}
