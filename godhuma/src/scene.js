/*
 * Godhuma Wheat Growers (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The field, the combine harvester, the
 * cut-open grain, the wheat ears, the growing plant, the tractor and seed
 * drill, the sacks on the scale and the silos are all built in code; labels
 * and soil are drawn on 2D canvases. There are no image or model files.
 *
 * The growth-stage view reads data-stage on its slot ('stagechange' event,
 * sent by ui.js).
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion stops the harvester (it is shown half way round the
 * field), the swaying and the machines; the scene then redraws only on
 * scroll, resize, drag or a stage change. Low-power devices get pixel ratio 1,
 * no antialiasing, fewer wheat stalks and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, CircleGeometry, SphereGeometry, PlaneGeometry, ConeGeometry,
  TubeGeometry, TorusGeometry, BoxGeometry, ShapeGeometry, Shape, OctahedronGeometry,
  IcosahedronGeometry, CatmullRomCurve3, BufferAttribute, Matrix4, Quaternion, Euler,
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

const DISPLAY = '"Rozha One", Georgia, serif';
const SANS = '"Hanken Grotesk", system-ui, sans-serif';
const INK = '#1c1a4a';
const BRAND = 'GODHUMA';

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
/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`400 64px ${DISPLAY}`), document.fonts.load(`800 32px ${SANS}`)]).catch(() => {})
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
    if (b) views.push(makeView(el, b(el), env));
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
  document.addEventListener('stagechange', request);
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
  scene.environmentIntensity = 0.75;
  scene.add(new HemisphereLight(0xfffaf0, 0x3a5070, 0.8));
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
    grd.addColorStop(0, 'rgba(15,37,64,0.42)');
    grd.addColorStop(0.45, 'rgba(15,37,64,0.16)');
    grd.addColorStop(1, 'rgba(15,37,64,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(size, size * 0.8),
    new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}


const mat4 = (p, r, s = 1) => new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(s, s, s));
const V = (x, y, z) => new Vector3(x, y, z);

function paint(geo, hex) {
  const c = new Color(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new BufferAttribute(a, 3));
  return geo;
}
// A tube along points whose radius goes from r0 to r1.
function tube(points, r0, r1, hex, TS = 24, RS = 8) {
  const curve = new CatmullRomCurve3(points);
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


const merge = (parts) => {
  const g = mergeGeometries(parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    if (q.attributes.uv) q.deleteAttribute('uv');
    return q;
  }));
  g.computeBoundingSphere();
  return g;
};
const sm = (a, b, x) => smooth(a, b, x);

/* ---------- 2D drawings ---------- */

// A small wheat-ear mark used on labels.
function earMark(g, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.fillStyle = color; g.strokeStyle = color;
  g.lineWidth = s * 0.07; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, s * 0.55); g.lineTo(0, -s * 0.5); g.stroke();
  for (let i = 0; i < 5; i++) {
    const yy = -s * 0.42 + i * s * 0.17;
    [-1, 1].forEach((side) => {
      g.save();
      g.translate(side * s * 0.09, yy);
      g.rotate(side * 0.5);
      g.beginPath(); g.ellipse(0, 0, s * 0.07, s * 0.13, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    });
  }
  g.restore();
}
function jute(g, w, h, base = '#c49a5e') {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(90,60,25,${0.08 + ((y / 4) % 2) * 0.08})`; g.fillRect(0, y, w, 2); }
  for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(255,235,190,${0.05 + ((x / 4) % 3) * 0.04})`; g.fillRect(x, 0, 2, h); }
  const r = rng(13);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(70,45,20,${r() * 0.18})`; g.fillRect(r() * w, r() * h, 1 + r() * 6, 1); }
}

/* ---------- materials ---------- */

function materials() {
  const phys = (o) => new MeshPhysicalMaterial(o);
  const std = (o) => new MeshStandardMaterial(o);
  const strata = tex(512, 128, (g, w, h) => {
    [['#4f3220', 0, 0.36], ['#71492c', 0.36, 0.7], ['#9b6f45', 0.7, 1]].forEach(([c, a, b]) => {
      g.fillStyle = c; g.fillRect(0, a * h, w, (b - a) * h + 1);
    });
    const r = rng(11);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '30,18,8' : '230,200,160'},${r() * 0.28})`;
      const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
    }
    for (let i = 0; i < 36; i++) {
      g.fillStyle = `rgba(205,192,172,${0.5 + r() * 0.4})`;
      g.beginPath(); g.ellipse(r() * w, h * (0.45 + r() * 0.52), 2 + r() * 5, 1.5 + r() * 3, 0, 0, 6.3); g.fill();
    }
    g.strokeStyle = 'rgba(238,220,180,.5)'; g.lineWidth = 1.2;
    for (let i = 0; i < 60; i++) {
      let x = r() * w, y = 4; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 10; y += 3 + r() * 5; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = '#5f8f2f'; g.fillRect(0, 0, w, 5);
  });
  strata.wrapS = RepeatWrapping;
  const soil = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(40,25,12,${r() * 0.35})` : `rgba(170,130,90,${r() * 0.25})`;
      const s = 1 + r() * 3; g.fillRect(r() * w, r() * h, s, s);
    }
  });
  soil.wrapS = soil.wrapT = RepeatWrapping;
  const corr = tex(64, 8, (g, w, h) => {
    for (let x = 0; x < w; x++) { const k = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2); g.fillStyle = `rgb(${170 + k * 70},${176 + k * 66},${184 + k * 60})`; g.fillRect(x, 0, 1, h); }
  });
  corr.wrapS = corr.wrapT = RepeatWrapping;
  corr.repeat.set(36, 1);
  const juteT = tex(256, 256, (g, w, h) => jute(g, w, h));
  return {
    vc: std({ vertexColors: true, roughness: 0.62, side: DoubleSide }),
    vcGloss: phys({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, side: DoubleSide }),
    side: (rx) => { const t = strata.clone(); t.repeat.set(rx, 1); t.needsUpdate = true; return std({ map: t, roughness: 1 }); },
    top: (map) => std({ map, roughness: 0.95 }),
    soil: std({ map: soil, roughness: 1 }),
    soilDark: std({ color: 0x3e2818, roughness: 1 }),
    red: phys({ color: 0xd8323c, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    saffron: phys({ color: 0xff8f1f, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    yellow: phys({ color: 0xffc83d, roughness: 0.36, clearcoat: 0.7 }),
    teal: phys({ color: 0x14a394, roughness: 0.36, clearcoat: 0.7 }),
    indigo: phys({ color: 0x3a3896, roughness: 0.4, clearcoat: 0.6 }),
    dark: phys({ color: 0x2a2735, roughness: 0.5, clearcoat: 0.3 }),
    tyre: std({ color: 0x1f1d24, roughness: 0.85 }),
    steel: phys({ color: 0xc9ced4, metalness: 0.9, roughness: 0.3 }),
    corr: phys({ map: corr, metalness: 0.75, roughness: 0.32 }),
    concrete: std({ color: 0xc8c0b2, roughness: 0.95 }),
    glass: phys({ color: 0xbfe6ff, transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1, depthWrite: false }),
    white: phys({ color: 0xfdfbf7, roughness: 0.5, clearcoat: 0.4 }),
    jute: std({ map: juteT, roughness: 0.95 }),
    straw: std({ color: 0xe3c36a, roughness: 0.8 }),
    grain: phys({ color: 0xdea63e, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    leafDark: std({ color: 0x3f6d2c, roughness: 0.7, flatShading: true }),
    leafLight: std({ color: 0x67943a, roughness: 0.7, flatShading: true }),
    bark: std({ color: 0x6a4a30, roughness: 0.9 }),
    root: std({ color: 0xf0e2bf, roughness: 0.7 }),
    paper: (map) => phys({ map, roughness: 0.6, clearcoat: 0.3 }),
    decal: (map) => new MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false }),
  };
}

/* ---------- wheat ---------- */

// Paired grains up an ear axis that starts at base. o.r is the grain size.
function earParts(parts, o, base, detail = true) {
  const L = o.levels, st = o.step || o.r * 1.5;
  const sg = detail ? [8, 6] : [5, 3];
  for (let i = 0; i < L; i++) {
    const y = base.y + i * st;
    const s = 1 - (i / L) * 0.35;
    [-1, 1].forEach((side) => {
      const gr = new SphereGeometry(o.r, sg[0], sg[1]);
      gr.scale(0.95 * s * (o.fat || 1), 1.65 * s, 0.85 * s * (o.flat || 1));
      gr.rotateZ(-side * 0.38);
      gr.rotateY((i % 2) * Math.PI / 2);
      const off = o.r * 0.8 * s;
      const ox = (i % 2) ? 0 : side * off, oz = (i % 2) ? side * off : 0;
      gr.translate(base.x + ox, y, base.z + oz);
      parts.push(paint(gr, o.grain));
      if (o.awn > 0) {
        const len = o.awn * (0.75 + 0.25 * (i / L));
        const a = new CylinderGeometry(o.r * 0.05, o.r * 0.13, len, 3);
        a.translate(0, len / 2, 0);
        a.rotateZ(-side * (0.16 + (o.spread || 0)));
        a.rotateY((i % 2) * Math.PI / 2);
        a.translate(base.x + ox * 1.5, y + o.r * 1.1, base.z + oz * 1.5);
        parts.push(paint(a, o.awnHex));
      }
    });
  }
  const tip = new SphereGeometry(o.r * 0.8, sg[0], sg[1]);
  tip.scale(0.9, 1.7, 0.85);
  tip.translate(base.x, base.y + L * st, base.z);
  parts.push(paint(tip, o.grain));
}

function leafGeo(len, wid, bend, hex) {
  const l = new ConeGeometry(wid, len, 4, 5);
  const p = l.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + len / 2) / len;
    p.setZ(i, p.getZ(i) * 0.15);
    p.setX(i, p.getX(i) + bend * t * t);
  }
  l.computeVertexNormals();
  l.translate(0, len / 2, 0);
  return paint(l, hex);
}

// A whole ripe stalk with an ear, as one geometry with vertex colours.
function wheatGeo(o) {
  const parts = [];
  const H = o.h, bend = o.bend ?? 0.06;
  const curve = new CatmullRomCurve3([V(0, 0, 0), V(bend * 0.12, H * 0.4, 0), V(bend * 0.5, H * 0.8, 0), V(bend, H, 0)]);
  parts.push(paint(new TubeGeometry(curve, 10, o.stemR || 0.012, 6, false), o.stem));
  [[0.2, 0.6], [0.42, -2.4]].forEach(([y, ry]) => {
    const l = leafGeo(H * 0.42, 0.03, 0.12, o.leaf);
    l.rotateZ(-0.5); l.rotateY(ry); l.translate(0.01, H * y, 0);
    parts.push(l);
  });
  earParts(parts, o, V(bend, H, 0), true);
  return merge(parts);
}
function earGeo(o) {
  const parts = [];
  earParts(parts, o, V(0, 0, 0), true);
  return merge(parts);
}

// Low-detail stalk for the big field.
function fieldStalkGeo(H) {
  const parts = [];
  parts.push(paint(new CylinderGeometry(0.0035, 0.005, H, 3, 1).translate(0, H / 2, 0), 0xc9a24a));
  const l = leafGeo(H * 0.5, 0.011, 0.04, 0xb39a45);
  l.rotateZ(-0.6); l.translate(0, H * 0.25, 0);
  parts.push(l);
  for (let i = 0; i < 5; i++) {
    const y = H + i * 0.017, s = 1 - i * 0.08;
    [-1, 1].forEach((side) => {
      const gr = new OctahedronGeometry(0.0105 * s, 0);
      gr.scale(0.9, 1.6, 0.8);
      gr.rotateZ(-side * 0.35);
      const ox = (i % 2) ? 0 : side * 0.008, oz = (i % 2) ? side * 0.008 : 0;
      gr.translate(ox, y, oz);
      parts.push(paint(gr, i % 2 ? 0xe2b04c : 0xd9a23f));
      if (i > 0) {
        const a = new CylinderGeometry(0.0006, 0.0016, 0.07, 3, 1);
        a.translate(0, 0.035, 0); a.rotateZ(-side * 0.25);
        a.translate(ox * 1.6, y + 0.012, oz * 1.6);
        parts.push(paint(a, 0xf1d68e));
      }
    });
  }
  return merge(parts);
}
function stubbleGeo() {
  const parts = [];
  [[0, 0], [0.012, 0.008], [-0.01, 0.01]].forEach(([x, z], i) => {
    parts.push(paint(new CylinderGeometry(0.004, 0.005, 0.035 + i * 0.006, 3, 1).translate(x, 0.02, z), 0xc7a25a));
  });
  return merge(parts);
}

/* ---------- small props ---------- */

function tree(M, seed = 3, s = 1) {
  const g = new Group();
  const r = rng(seed);
  const trunk = new Mesh(new CylinderGeometry(0.035 * s, 0.05 * s, 0.4 * s, 7), M.bark);
  trunk.position.y = 0.2 * s;
  g.add(trunk);
  for (let i = 0; i < 5; i++) {
    const b = new Mesh(new IcosahedronGeometry((0.15 + r() * 0.08) * s, 0), r() > 0.5 ? M.leafDark : M.leafLight);
    b.position.set((r() - 0.5) * 0.24 * s, (0.45 + r() * 0.2) * s, (r() - 0.5) * 0.24 * s);
    b.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(b);
  }
  return g;
}
function wheel(M, r, w, hubMat) {
  const g = new Group();
  const t = new Mesh(new CylinderGeometry(r, r, w, 22), M.tyre);
  t.rotation.x = Math.PI / 2;
  const h = new Mesh(new CylinderGeometry(r * 0.55, r * 0.55, w * 1.05, 16), hubMat);
  h.rotation.x = Math.PI / 2;
  g.add(t, h);
  // Tread blocks, so the turning shows.
  for (let i = 0; i < 10; i++) {
    const b = new Mesh(new BoxGeometry(r * 0.22, r * 0.12, w * 1.02), M.tyre);
    const a = (i / 10) * Math.PI * 2;
    b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    b.rotation.z = a;
    g.add(b);
  }
  return g;
}

/* ---------- combine harvester (faces +x, unit size; header 2.0 wide) ---------- */

function harvester(M) {
  const g = new Group();
  const body = new Mesh(new RoundedBoxGeometry(1.25, 0.6, 0.78, 3, 0.08), M.red);
  body.position.set(-0.05, 0.64, 0);
  const stripe = new Mesh(new BoxGeometry(1.1, 0.06, 0.8), M.yellow);
  stripe.position.set(-0.05, 0.56, 0);
  const tank = new Mesh(new RoundedBoxGeometry(0.62, 0.32, 0.74, 2, 0.05), M.red);
  tank.position.set(-0.22, 1.08, 0);
  const mound = new Mesh(new SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.grain);
  mound.scale.set(0.95, 0.01, 1.1);
  mound.position.set(-0.22, 1.235, 0);
  const cab = new Mesh(new BoxGeometry(0.42, 0.42, 0.56), M.glass);
  cab.position.set(0.42, 1.15, 0);
  cab.renderOrder = 2;
  const cabFrame = new Mesh(new BoxGeometry(0.44, 0.06, 0.58), M.dark);
  cabFrame.position.set(0.42, 0.95, 0);
  const roof = new Mesh(new RoundedBoxGeometry(0.54, 0.07, 0.66, 2, 0.03), M.white);
  roof.position.set(0.42, 1.39, 0);
  const beacon = new Mesh(new SphereGeometry(0.05, 12, 8), M.saffron);
  beacon.position.set(0.3, 1.45, 0);
  const engine = new Mesh(new BoxGeometry(0.38, 0.3, 0.62), M.dark);
  engine.position.set(-0.6, 1.0, 0);
  const exhaust = new Mesh(new CylinderGeometry(0.03, 0.03, 0.32, 10), M.dark);
  exhaust.position.set(-0.55, 1.3, 0.2);
  const feeder = new Mesh(new BoxGeometry(0.6, 0.24, 0.46), M.red);
  feeder.position.set(0.74, 0.42, 0);
  feeder.rotation.z = -0.38;
  const auger = new Mesh(new CylinderGeometry(0.045, 0.045, 1.0, 10), M.yellow);
  auger.rotation.z = Math.PI / 2;
  auger.position.set(-0.4, 1.02, 0.43);
  g.add(body, stripe, tank, mound, cabFrame, cab, roof, beacon, engine, exhaust, feeder, auger);

  const wheels = [];
  [[0.25, 0.34, 0.46, 0.2], [-0.5, 0.22, 0.38, 0.15]].forEach(([x, r, z, w]) => {
    [-1, 1].forEach((s) => {
      const wh = wheel(M, r, w, M.yellow);
      wh.position.set(x, r, z * s);
      wh.userData.r = r;
      wheels.push(wh); g.add(wh);
    });
  });

  // Header: the wide cutting table at the front.
  const head = new Group();
  head.position.set(1.08, 0, 0);
  const floor = new Mesh(new BoxGeometry(0.42, 0.05, 2.0), M.yellow);
  floor.position.y = 0.1;
  const back = new Mesh(new BoxGeometry(0.05, 0.32, 2.0), M.red);
  back.position.set(-0.19, 0.26, 0);
  const cutter = new Mesh(new BoxGeometry(0.04, 0.035, 2.02), M.steel);
  cutter.position.set(0.21, 0.1, 0);
  const spiral = new Mesh(new CylinderGeometry(0.07, 0.07, 1.92, 12), M.steel);
  spiral.rotation.x = Math.PI / 2;
  spiral.position.set(-0.06, 0.2, 0);
  head.add(floor, back, cutter, spiral);
  [-1, 1].forEach((s) => {
    const end = new Mesh(new BoxGeometry(0.44, 0.3, 0.04), M.red);
    end.position.set(0, 0.24, s * 1.0);
    const tipC = new Mesh(new ConeGeometry(0.06, 0.2, 8), M.yellow);
    tipC.rotation.z = -Math.PI / 2;
    tipC.position.set(0.28, 0.12, s * 1.0);
    head.add(end, tipC);
  });
  const reel = new Group();
  reel.position.set(0.06, 0.5, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bat = new Mesh(new CylinderGeometry(0.022, 0.022, 1.9, 6), M.yellow);
    bat.rotation.x = Math.PI / 2;
    bat.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
    reel.add(bat);
  }
  [-1, 1].forEach((s) => {
    const hub = new Mesh(new TorusGeometry(0.2, 0.016, 6, 24), M.red);
    hub.position.z = s * 0.95;
    reel.add(hub);
    const arm = new Mesh(new BoxGeometry(0.75, 0.04, 0.04), M.dark);
    arm.position.set(-0.3, 0.25, s * 0.95);
    arm.rotation.z = -0.6;
    head.add(arm);
  });
  head.add(reel);
  g.add(head);
  return { group: g, wheels, reel, spiral, mound };
}

/* ---------- hero: a wheat field diorama, harvested in a spiral ---------- */

function fieldTopTex(BW, BD, FX, FZ) {
  const W = 1024, H = Math.round(1024 * BD / BW);
  return tex(W, H, (g) => {
    g.fillStyle = '#6f9e36'; g.fillRect(0, 0, W, H);
    const r = rng(7);
    for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '40,80,20' : '170,210,90'},${r() * 0.25})`; g.fillRect(r() * W, r() * H, 2, 2); }
    // Dirt track round the field.
    const px = (x) => (x / BW + 0.5) * W, pz = (z) => (z / BD + 0.5) * H;
    g.fillStyle = '#b48a55';
    g.fillRect(px(-FX - 0.22), pz(-FZ - 0.22), px(FX + 0.22) - px(-FX - 0.22), pz(FZ + 0.22) - pz(-FZ - 0.22));
    g.fillStyle = '#7a5232';
    g.fillRect(px(-FX), pz(-FZ), px(FX) - px(-FX), pz(FZ) - pz(-FZ));
    for (let z = -FZ; z < FZ; z += 0.065) {
      g.fillStyle = 'rgba(40,24,12,.35)';
      g.fillRect(px(-FX), pz(z), px(FX) - px(-FX), 2);
    }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '35,20,8' : '200,160,110'},${r() * 0.25})`; g.fillRect(px(-FX) + r() * (px(FX) - px(-FX)), pz(-FZ) + r() * (pz(FZ) - pz(-FZ)), 2, 2); }
  });
}

function hut(M) {
  const g = new Group();
  const walls = new Mesh(new BoxGeometry(0.42, 0.26, 0.32), M.white);
  walls.position.y = 0.13;
  const roofG = new CylinderGeometry(0.0, 0.3, 0.2, 4, 1);
  roofG.rotateY(Math.PI / 4);
  roofG.scale(1.05, 1, 0.8);
  const roof = new Mesh(roofG, M.red);
  roof.position.y = 0.36;
  const door = new Mesh(new BoxGeometry(0.09, 0.15, 0.01), M.indigo);
  door.position.set(0, 0.075, 0.165);
  g.add(walls, roof, door);
  return g;
}
function sackMini(M) {
  const s = new Mesh(new RoundedBoxGeometry(0.16, 0.09, 0.11, 2, 0.035), M.jute);
  return s;
}

function hero(M) {
  const g = new Group();
  const BW = 5.8, BD = 3.8, BH = 0.34, FX = 2.4, FZ = 1.5;
  const block = new Mesh(new BoxGeometry(BW, BH, BD),
    [M.side(3), M.side(3), M.top(fieldTopTex(BW, BD, FX, FZ)), M.soilDark, M.side(4.5), M.side(4.5)]);
  block.position.y = -BH / 2;
  g.add(block);

  // The field: one instanced mesh of ripe stalks, one of stubble.
  const sp = low ? 0.09 : 0.066;
  const r = rng(21);
  const P = [];
  for (let x = -FX + sp / 2; x < FX; x += sp) {
    for (let z = -FZ + sp / 2; z < FZ; z += sp) {
      P.push({ x: x + (r() - 0.5) * sp * 0.7, z: z + (r() - 0.5) * sp * 0.6, s: 0.85 + r() * 0.35, yaw: r() * 6.28, ph: r() * 6.28, cut: 0, keep: 0 });
    }
  }
  const tall = new InstancedMesh(fieldStalkGeo(0.2), M.vc, P.length);
  const stub = new InstancedMesh(stubbleGeo(), M.vc, P.length);
  tall.frustumCulled = stub.frustumCulled = false;
  const white = new Color(1, 1, 1), green = new Color(0.5, 1.08, 0.4), col = new Color();
  P.forEach((p, i) => tall.setColorAt(i, white));
  g.add(tall, stub);

  // Combine harvester, scaled so its header is 0.75 wide.
  const HS = 0.375;
  const hv = harvester(M);
  hv.group.scale.setScalar(HS);
  g.add(hv.group);

  // Path: two laps of a spiral, then back to the start corner.
  const WP = [[-2.025, -1.125], [2.025, -1.125], [2.025, 1.125], [-2.025, 1.125], [-2.025, -0.375], [2.025, -0.375], [2.025, 0.375], [-2.025, 0.375], [-2.025, -1.125]];
  const SPEED = 1.35, TURN = 0.55;
  const segs = [];
  let T = 0, th = 0;
  const angTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  for (let i = 0; i < WP.length - 1; i++) {
    const [x0, z0] = WP[i], [x1, z1] = WP[i + 1];
    const h = Math.atan2(-(z1 - z0), x1 - x0);
    const d = angTo(th, h);
    if (Math.abs(d) > 0.01) { segs.push({ t0: T, t1: T + TURN, x0, z0, x1: x0, z1: z0, a0: th, a1: th + d }); T += TURN; th += d; }
    const len = Math.hypot(x1 - x0, z1 - z0);
    segs.push({ t0: T, t1: T + len / SPEED, x0, z0, x1, z1, a0: th, a1: th, harvest: i < WP.length - 2 });
    T += len / SPEED;
  }
  {
    const d = angTo(th, 0);
    segs.push({ t0: T, t1: T + TURN, x0: WP[0][0], z0: WP[0][1], x1: WP[0][0], z1: WP[0][1], a0: th, a1: th + d });
    T += TURN;
  }
  const T_DONE = T, T_GROW = T + 0.3, T_GROWN = T + 3.8, CYCLE = T + 5;
  const pose = (tau, out) => {
    const s = segs.find((q) => tau < q.t1) || segs[segs.length - 1];
    const k = MathUtils.clamp((tau - s.t0) / (s.t1 - s.t0), 0, 1);
    const e = s.harvest === undefined ? k * k * (3 - 2 * k) : k;
    out.x = MathUtils.lerp(s.x0, s.x1, e); out.z = MathUtils.lerp(s.z0, s.z1, e);
    out.a = MathUtils.lerp(s.a0, s.a1, e); out.moving = tau < T_DONE; out.harvest = !!s.harvest || s.harvest === undefined && tau < T_DONE - TURN * 2;
    return out;
  };
  const HP = { x: 0, z: 0, a: 0 };
  const cutAt = (x, z, a) => {
    const fx = Math.cos(a), fz = -Math.sin(a), sx = Math.sin(a), sz = Math.cos(a);
    let n = 0;
    for (const p of P) {
      if (p.cut) continue;
      const dx = p.x - x, dz = p.z - z;
      const al = dx * fx + dz * fz, sd = dx * sx + dz * sz;
      if (al > -0.32 && al < 0.5 && Math.abs(sd) < 0.385) { p.cut = 1; n++; }
    }
    return n;
  };
  // The corner where the harvester waits is cut by hand.
  cutAt(WP[0][0], WP[0][1], 0);
  P.forEach((p) => { if (p.cut) p.keep = 1; });
  const keepN = P.filter((p) => p.keep).length;
  let cutN = keepN, simT = 0, cyc = -1;
  const reset = () => { P.forEach((p) => { p.cut = p.keep; }); cutN = keepN; simT = 0; };
  const simulate = (tau) => {
    if (tau < simT) reset();
    while (simT < tau) {
      simT = Math.min(tau, simT + 0.04);
      if (simT < T_DONE) { pose(simT, HP); cutN += cutAt(HP.x, HP.z, HP.a); }
    }
  };

  // Chaff blowing out of the back while harvesting.
  const CH = 28;
  const chaff = new InstancedMesh(new PlaneGeometry(0.03, 0.012), new MeshStandardMaterial({ color: 0xf0d58c, side: DoubleSide, roughness: 0.8 }), CH);
  chaff.frustumCulled = false;
  const cr = rng(3);
  const ch = Array.from({ length: CH }, () => ({ q: cr(), sp: 0.6 + cr() * 0.6, sd: (cr() - 0.5) * 0.3, rz: cr() * 6 }));
  g.add(chaff);

  // Trees, a hut, sacks on the track, birds.
  const t1 = tree(M, 3, 1.1); t1.position.set(-2.62, 0, -1.6);
  const t2 = tree(M, 8, 0.85); t2.position.set(-2.66, 0, 1.55);
  const t3 = tree(M, 5, 0.95); t3.position.set(2.66, 0, 1.6);
  const hh = hut(M); hh.position.set(2.6, 0, -1.6); hh.rotation.y = -0.4;
  g.add(t1, t2, t3, hh);
  [[-2.62, 0.045, -0.3, 0], [-2.66, 0.045, -0.12, 0.2], [-2.64, 0.13, -0.21, 0.1]].forEach(([x, y, z, ry]) => {
    const s = sackMini(M); s.position.set(x, y, z); s.rotation.y = ry; g.add(s);
  });
  const birds = [];
  for (let i = 0; i < 3; i++) {
    const b = new Group();
    [-1, 1].forEach((s) => {
      const w = new Mesh(new BoxGeometry(0.1, 0.008, 0.035), M.dark);
      w.position.x = s * 0.045; w.rotation.z = s * 0.35;
      b.add(w);
    });
    b.userData = { r: 0.9 + i * 0.35, y: 1.05 + i * 0.12, ph: i * 2.1 };
    b.position.set(b.userData.r, b.userData.y, 0);
    birds.push(b); g.add(b);
  }

  const tick = (t, dt, reduced) => {
    const tau = reduced ? 9.5 : t % CYCLE;
    const c = reduced ? 0 : Math.floor(t / CYCLE);
    if (c !== cyc) { cyc = c; reset(); }
    simulate(Math.min(tau, T_DONE));
    pose(Math.min(tau, T_DONE), HP);
    hv.group.position.set(HP.x, 0, HP.z);
    hv.group.rotation.y = HP.a;
    const moving = !reduced && HP.moving;
    const harvesting = moving && HP.harvest;
    if (moving) {
      hv.wheels.forEach((w) => { w.rotation.z -= dt * SPEED / (w.userData.r * HS) * 0.5; });
    }
    if (harvesting) { hv.reel.rotation.z -= dt * 3.5; hv.spiral.rotation.y += dt * 6; }
    const grow = reduced ? 0 : sm(T_GROW, T_GROWN, tau);
    const unload = reduced ? 0 : sm(T_DONE - 1.5, T_DONE + 0.5, tau);
    const fill = ((cutN - keepN) / (P.length - keepN)) * (1 - unload);
    hv.mound.scale.y = 0.01 + fill * 0.9;

    // Stalks: sway; cut ones become stubble and later grow back green, then gold.
    const gust = reduced ? 0 : 0.6 + 0.4 * Math.sin(t * 0.37);
    const colDirty = grow > 0 && grow < 1.001;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const k = p.cut ? (p.keep ? 0 : grow) : 1;
      const w = reduced ? 0.02 : gust * (0.07 + 0.05 * Math.sin(t * 1.6 + p.x * 1.8 + p.z * 0.7)) + 0.025 * Math.sin(t * 2.8 + p.ph);
      tmp.position.set(p.x, 0, p.z);
      tmp.rotation.set(w * 0.4, p.yaw, w, 'YXZ');
      tmp.scale.setScalar(p.s * Math.max(0.0001, k >= 1 ? 1 : sm(0, 0.75, k)));
      tmp.updateMatrix();
      tall.setMatrixAt(i, tmp.matrix);
      if (colDirty || (p.cut && !p.keep)) { col.copy(green).lerp(white, k >= 1 ? 1 : sm(0.5, 1, k)); tall.setColorAt(i, col); }
      tmp.rotation.set(0, p.yaw, 0);
      tmp.scale.setScalar(p.cut ? p.s * Math.max(0.0001, 1 - sm(0, 0.35, k)) : 0.0001);
      tmp.updateMatrix();
      stub.setMatrixAt(i, tmp.matrix);
    }
    tall.instanceMatrix.needsUpdate = true;
    if (tall.instanceColor) tall.instanceColor.needsUpdate = true;
    stub.instanceMatrix.needsUpdate = true;

    // Chaff behind the machine.
    const fx = Math.cos(HP.a), fz = -Math.sin(HP.a);
    ch.forEach((q, i) => {
      const f = (q.q + t * q.sp * 0.8) % 1;
      if (harvesting) {
        tmp.position.set(HP.x - fx * (0.3 + f * 0.45) + fz * q.sd * f, 0.34 + f * 0.25 - f * f * 0.3, HP.z - fz * (0.3 + f * 0.45) - fx * q.sd * f);
        tmp.rotation.set(t * 3 + q.rz, q.rz, t * 2);
        tmp.scale.setScalar((1 - f) * 1.4);
      } else tmp.scale.setScalar(0.0001);
      tmp.updateMatrix();
      chaff.setMatrixAt(i, tmp.matrix);
    });
    chaff.instanceMatrix.needsUpdate = true;

    birds.forEach((b) => {
      const u = b.userData, a = u.ph + (reduced ? 0 : t * 0.25);
      b.position.set(Math.cos(a) * u.r * 2, u.y + (reduced ? 0 : Math.sin(t * 1.3 + u.ph) * 0.05), Math.sin(a) * u.r - 0.4);
      b.rotation.y = -a;
      const flap = reduced ? 0.2 : Math.sin(t * 9 + u.ph) * 0.45;
      b.children[0].rotation.z = -0.35 - flap; b.children[1].rotation.z = 0.35 + flap;
    });
  };
  tick(0, 0, reduce);

  return {
    group: g, full: true, fov: 30, margin: 1.0, elev: 0.56, size: { w: 4.7, h: 1.3 }, noShadow: false,
    update(t, dt, v, reduced) {
      v.pivot.rotation.y = -0.3 + (reduced ? 0 : Math.sin(t * 0.12) * 0.12);
      tick(t, dt, reduced);
      return false;
    },
  };
}

/* ---------- a wheat grain that opens to show bran, endosperm and germ ---------- */

const KL = 1.7;
const kr = (t) => 0.47 * Math.pow(Math.sin(Math.PI * MathUtils.clamp(t, 0, 1)), 0.55) * (1 + 0.06 * (0.5 - t));
function kernelCapTex() {
  return tex(256, 512, (g, w, h) => {
    const X = (z) => (z + 0.5) * w, Y = (y) => h - (y / 1.8) * h;
    const outline = (inset) => {
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const t = i / 40; g.lineTo(X(kr(t) * (1 - inset)), Y(t * KL * (1 - inset * 0.6) + KL * inset * 0.3)); }
      for (let i = 40; i >= 0; i--) { const t = i / 40; g.lineTo(X(-kr(t) * (1 - inset)), Y(t * KL * (1 - inset * 0.6) + KL * inset * 0.3)); }
      g.closePath();
    };
    g.fillStyle = '#8f5226'; g.fillRect(0, 0, w, h);
    outline(0); g.fillStyle = '#a35f2c'; g.fill();
    outline(0.06); g.fillStyle = '#c99a4a'; g.fill();
    outline(0.1); g.fillStyle = '#fbf1d8'; g.fill();
    // Starch flecks in the endosperm.
    g.save(); outline(0.1); g.clip();
    const r = rng(9);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '230,210,170' : '255,255,255'},${0.4 + r() * 0.5})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 6.3); g.fill(); }
    g.restore();
    // Germ at the bottom, on the back.
    g.fillStyle = '#f2b632';
    g.beginPath(); g.ellipse(X(-0.17), Y(0.2), 30, 46, 0.35, 0, 6.3); g.fill();
    g.strokeStyle = '#c9851c'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(X(-0.12), Y(0.22), 34, 52, 0.35, -1.2, 1.6); g.stroke();
    // Crease line down the front.
    g.strokeStyle = 'rgba(120,70,30,.7)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(X(0.36), Y(0.3)); g.quadraticCurveTo(X(0.3), Y(0.85), X(0.36), Y(1.45)); g.stroke();
  });
}
function kernelHalf(M, capMat) {
  const g = new Group();
  const pts = [];
  for (let i = 0; i <= 36; i++) { const t = i / 36; pts.push(new Vector2(Math.max(0.001, kr(t)), t * KL)); }
  const geo = new LatheGeometry(pts, 40, 0, Math.PI);
  // Bran colour, lighter over the germ end on the back.
  const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
  const bran = new Color('#b8743a'), germ = new Color('#dcae5c'), c = new Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i);
    const k = sm(0.38, 0.12, y) * sm(0.05, -0.2, z);
    c.copy(bran).lerp(germ, k);
    const n = 0.94 + 0.06 * Math.sin(y * 40 + z * 13);
    cols.set([c.r * n, c.g * n, c.b * n], i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(cols, 3));
  g.add(new Mesh(geo, M.vcGloss));
  const sh = new Shape();
  for (let i = 0; i <= 40; i++) { const t = i / 40; const q = [kr(t), t * KL]; if (i === 0) sh.moveTo(q[0], q[1]); else sh.lineTo(q[0], q[1]); }
  for (let i = 40; i >= 0; i--) { const t = i / 40; sh.lineTo(-kr(t), t * KL); }
  const cg = new ShapeGeometry(sh, 2);
  const uv = cg.attributes.uv, cp = cg.attributes.position;
  for (let i = 0; i < cp.count; i++) uv.setXY(i, cp.getX(i) + 0.5, cp.getY(i) / 1.8);
  cg.rotateY(-Math.PI / 2);
  g.add(new Mesh(cg, capMat));
  // Fine hairs (the brush) at the top.
  for (let i = 0; i < 7; i++) {
    const h = new Mesh(new CylinderGeometry(0.003, 0.006, 0.12, 4), M.straw);
    const a = (i / 6) * Math.PI;
    h.position.set(Math.sin(a) * 0.05, KL + 0.03, Math.cos(a) * 0.05);
    h.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    g.add(h);
  }
  return g;
}
function kernelView(M) {
  const g = new Group();
  const inner = new Group();
  g.add(inner);
  const capMat = new MeshStandardMaterial({ map: kernelCapTex(), roughness: 0.75, side: DoubleSide });
  const A = kernelHalf(M, capMat);
  const B = kernelHalf(M, capMat);
  B.rotation.y = Math.PI;
  const a = new Group(), b = new Group();
  a.add(A); b.add(B);
  inner.add(a, b);
  inner.rotation.z = -0.18;
  let k = 0;
  return {
    group: g, spin: 0, clamp: 0.7, rot: 0, fov: 26, margin: 1.25, elev: 0.08, still: true,
    update(t, dt, v, reduced) {
      const r = v.rect;
      const p = 1 - (r.top + r.height * 0.5) / window.innerHeight;
      const target = sm(0.18, 0.5, p);
      k += (target - k) * (reduced ? 1 : Math.min(1, dt * 4));
      a.rotation.y = k * 1.3; a.position.x = k * 0.5;
      b.rotation.y = -k * 1.3; b.position.x = -k * 0.5;
      inner.position.y = 0.12 + (reduced ? 0 : Math.sin(t * 1.1) * 0.04);
      return Math.abs(target - k) > 0.002;
    },
  };
}

/* ---------- wheat types ---------- */

const TYPES = {
  sharbati: { levels: 10, r: 0.034, fat: 1.18, grain: '#e2a443', awn: 0.1, awnHex: '#efd08a', stem: '#d9ba62', leaf: '#c8ad58', heap: 0xdc9c3c },
  lokwan: { levels: 11, r: 0.033, grain: '#e9bb5e', awn: 0.34, awnHex: '#f0d999', stem: '#dcc070', leaf: '#cdb262', heap: 0xd29b48 },
  kathia: { levels: 12, r: 0.03, flat: 1.1, grain: '#dcae55', awn: 0.78, awnHex: '#3b2a1e', spread: 0.05, stem: '#d2b25e', leaf: '#c4a656', heap: 0xe8b24a },
  khapli: { levels: 13, r: 0.026, flat: 0.55, fat: 0.9, grain: '#a15f37', awn: 0.55, awnHex: '#7a4a2c', stem: '#c29a58', leaf: '#b8925a', heap: 0x8c4b2a },
};
function typeView(M, id) {
  const o = TYPES[id];
  const g = new Group();
  const heapMat = new MeshPhysicalMaterial({ color: o.heap, roughness: 0.35, clearcoat: id === 'kathia' ? 0.9 : 0.5, clearcoatRoughness: 0.25 });
  const N = 70;
  const grains = new InstancedMesh(new SphereGeometry(0.05, 10, 6), heapMat, N);
  const r = rng(id.length * 31);
  for (let i = 0; i < N; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.5;
    const hgt = Math.max(0, 0.22 * (1 - d / 0.5));
    tmp.position.set(Math.cos(a) * d, 0.03 + r() * hgt, Math.sin(a) * d);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(o.fat ? 0.75 * o.fat : 0.7, id === 'khapli' ? 0.5 : 0.6, 1.3);
    tmp.updateMatrix();
    grains.setMatrixAt(i, tmp.matrix);
  }
  g.add(grains);
  [[0, 1.05, 0.04], [2.1, 0.9, 0.26], [4.2, 0.96, -0.24]].forEach(([ry, h, tilt], i) => {
    const s = new Mesh(wheatGeo({ ...o, h, bend: 0.05 + i * 0.02 }), M.vcGloss);
    s.rotation.set(0, ry, tilt);
    s.position.y = 0.08;
    g.add(s);
  });
  return { group: g, spin: 0.35, fov: 26, margin: 1.0, elev: 0.1 };
}

/* ---------- growth stages: one plant in a cut-away block of soil ---------- */

// Stage values: tillers shown, stem height, leaf size, ear size, ripeness, root length.
const STAGES = [
  { n: 1, h: 0.05, leaf: 0.0, ear: 0, ripe: 0, root: 0.3 },
  { n: 1, h: 0.2, leaf: 0.55, ear: 0, ripe: 0, root: 0.6 },
  { n: 4, h: 0.3, leaf: 0.85, ear: 0, ripe: 0, root: 0.85 },
  { n: 5, h: 0.85, leaf: 1, ear: 1, ripe: 0.05, root: 1 },
  { n: 5, h: 0.92, leaf: 1, ear: 1, ripe: 0.5, root: 1 },
  { n: 5, h: 0.92, leaf: 0.95, ear: 1, ripe: 1, root: 1 },
];
function stageView(M, el) {
  const g = new Group();
  const BW = 1.7, BH = 0.62, BD = 0.9;
  const soilTop = M.soil;
  const block = new Mesh(new BoxGeometry(BW, BH, BD), [M.side(1), M.side(0.6), soilTop, M.soilDark, M.side(1), M.side(1)]);
  block.position.y = -BH / 2;
  g.add(block);
  const FZ = BD / 2 + 0.004;
  // Seed and roots, drawn on the cut face.
  const seed = new Mesh(new SphereGeometry(0.035, 12, 8), M.grain);
  seed.scale.set(0.7, 1, 1.4);
  seed.position.set(0, -0.12, FZ);
  const roots = new Group();
  roots.position.set(0, -0.12, FZ);
  const rr = rng(17);
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.32;
    const pts = [V(0, 0, 0)];
    let x = 0, y = 0;
    for (let k = 0; k < 5; k++) { x += Math.cos(a) * 0.08 + (rr() - 0.5) * 0.04; y += Math.sin(a) * 0.08 - 0.01; pts.push(V(x, y, 0)); }
    roots.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.006, 4, false), M.root));
  }
  const shoot = new Mesh(new CylinderGeometry(0.008, 0.01, 0.12, 6), M.root);
  shoot.position.set(0, -0.06, FZ);
  g.add(seed, roots, shoot);

  const leafMat = new MeshStandardMaterial({ color: 0x5c9e34, roughness: 0.6, side: DoubleSide });
  const earMat = new MeshStandardMaterial({ vertexColors: true, color: 0x88ee66, roughness: 0.55, side: DoubleSide });
  const ear = earGeo({ levels: 11, r: 0.03, grain: '#e4b24e', awn: 0.32, awnHex: '#f0d58e' });
  const leafG = leafGeo(0.42, 0.028, 0.16, 0xffffff);
  leafG.deleteAttribute('color');
  const PZ = 0.3;
  const tillers = [];
  for (let i = 0; i < 5; i++) {
    const t = new Group();
    t.position.set(0, 0, PZ);
    t.rotation.set(0, i * 1.35 + 0.3, i ? 0.14 + i * 0.03 : 0.02);
    const stem = new Mesh(new CylinderGeometry(0.009, 0.013, 1, 6).translate(0, 0.5, 0), leafMat);
    const leaves = [0.12, 0.38, 0.62].map((y, j) => {
      const l = new Mesh(leafG, leafMat);
      l.userData.y = y;
      l.rotation.set(0, j * 2.3, -0.55);
      t.add(l);
      return l;
    });
    const e = new Mesh(ear, earMat);
    t.add(stem, e);
    tillers.push({ t, stem, leaves, e });
    g.add(t);
  }
  const GREEN = new Color(0x5c9e34), YG = new Color(0xb3b84a), GOLDC = new Color(0xd8b25c);
  const EG = new Color(0.55, 1.05, 0.42), EW = new Color(1, 1, 1);
  let cur = Number(el.dataset.stage || 0);
  const apply = (s, t, reduced) => {
    const i0 = Math.floor(s), i1 = Math.min(5, i0 + 1), f = s - i0;
    const A = STAGES[i0], B = STAGES[i1];
    const L = (k) => MathUtils.lerp(A[k], B[k], f);
    const n = L('n'), h = L('h'), leaf = L('leaf'), ek = L('ear'), ripe = L('ripe'), root = L('root');
    roots.scale.setScalar(Math.max(0.001, root));
    shoot.scale.y = Math.max(0.01, 1 - sm(0.6, 1.2, s));
    shoot.position.y = -0.06;
    leafMat.color.copy(GREEN).lerp(YG, sm(0, 0.5, ripe)).lerp(GOLDC, sm(0.5, 1, ripe));
    earMat.color.copy(EG).lerp(EW, sm(0.2, 1, ripe));
    tillers.forEach((q, i) => {
      const vis = MathUtils.clamp(n - i, 0, 1);
      const hh = h * (i ? 0.88 - i * 0.03 : 1);
      const sway = reduced ? 0 : Math.sin(t * 1.2 + i) * 0.03;
      q.t.scale.setScalar(Math.max(0.0001, vis));
      q.t.rotation.x = sway;
      q.stem.scale.y = Math.max(0.01, hh);
      q.leaves.forEach((l) => {
        l.position.y = l.userData.y * hh;
        l.scale.setScalar(Math.max(0.0001, leaf * (l.userData.y > 0.5 ? 0.8 : 1)));
      });
      q.e.position.y = hh;
      q.e.scale.setScalar(Math.max(0.0001, ek));
      q.e.rotation.z = -ripe * 0.35;
    });
  };
  apply(cur, 0, true);
  return {
    group: g, spin: 0.12, clamp: 0.9, rot: -0.25, sway: 0.15, fov: 26, margin: 1.12, elev: 0.2, size: { w: 1.8, h: 2.2 }, still: true,
    update(t, dt, v, reduced) {
      const target = Number(el.dataset.stage || 0);
      cur += (target - cur) * (reduced ? 1 : Math.min(1, dt * 2.2));
      if (Math.abs(target - cur) < 0.002) cur = target;
      apply(cur, t, reduced);
      return cur !== target;
    },
  };
}

/* ---------- services: tractor and seed drill, sacks on a scale, silos ---------- */

function tractorView(M) {
  const g = new Group();
  const t = new Group();
  g.add(t);
  const hood = new Mesh(new RoundedBoxGeometry(1.05, 0.4, 0.5, 3, 0.07), M.saffron);
  hood.position.set(0.38, 0.66, 0);
  const grille = new Mesh(new BoxGeometry(0.04, 0.3, 0.42), M.dark);
  grille.position.set(0.91, 0.64, 0);
  const lamp = new Mesh(new CylinderGeometry(0.045, 0.045, 0.03, 12), M.white);
  lamp.rotation.z = Math.PI / 2;
  [-0.14, 0.14].forEach((z) => { const l = lamp.clone(); l.position.set(0.93, 0.74, z); t.add(l); });
  const base = new Mesh(new BoxGeometry(1.2, 0.18, 0.4), M.dark);
  base.position.set(0.1, 0.44, 0);
  const seat = new Mesh(new RoundedBoxGeometry(0.22, 0.08, 0.26, 2, 0.03), M.dark);
  seat.position.set(-0.32, 0.86, 0);
  const back = new Mesh(new RoundedBoxGeometry(0.06, 0.22, 0.26, 2, 0.03), M.dark);
  back.position.set(-0.43, 0.96, 0);
  const col = new Mesh(new CylinderGeometry(0.02, 0.02, 0.3, 8), M.dark);
  col.position.set(-0.08, 0.95, 0); col.rotation.z = 0.5;
  const steer = new Mesh(new TorusGeometry(0.1, 0.014, 8, 20), M.dark);
  steer.position.set(-0.14, 1.07, 0); steer.rotation.set(Math.PI / 2, 0.5, 0);
  const exhaust = new Mesh(new CylinderGeometry(0.025, 0.03, 0.42, 10), M.dark);
  exhaust.position.set(0.62, 1.04, 0.16);
  t.add(hood, grille, base, seat, back, col, steer, exhaust);
  // Canopy on four posts.
  [[-0.5, -0.27], [-0.5, 0.27], [0.02, -0.27], [0.02, 0.27]].forEach(([x, z]) => {
    const p = new Mesh(new CylinderGeometry(0.018, 0.018, 0.75, 8), M.dark);
    p.position.set(x, 1.12, z); t.add(p);
  });
  const roof = new Mesh(new RoundedBoxGeometry(0.66, 0.06, 0.7, 2, 0.025), M.white);
  roof.position.set(-0.24, 1.5, 0);
  t.add(roof);
  const wheels = [];
  [-1, 1].forEach((s) => {
    const rw = wheel(M, 0.38, 0.22, M.yellow); rw.position.set(-0.36, 0.38, s * 0.4); rw.userData.r = 0.38;
    const fw = wheel(M, 0.2, 0.13, M.yellow); fw.position.set(0.68, 0.2, s * 0.3); fw.userData.r = 0.2;
    const fender = new Mesh(new CylinderGeometry(0.43, 0.43, 0.26, 24, 1, true, Math.PI * 0.05, Math.PI * 0.9), M.saffron);
    fender.material = M.saffron;
    fender.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    fender.position.set(-0.36, 0.38, s * 0.4);
    wheels.push(rw, fw); t.add(rw, fw, fender);
  });
  // Seed drill behind.
  const drill = new Group();
  drill.position.set(-1.15, 0, 0);
  const hopper = new Mesh(new RoundedBoxGeometry(0.42, 0.34, 1.3, 2, 0.05), M.teal);
  hopper.position.y = 0.72;
  const lid = new Mesh(new BoxGeometry(0.44, 0.04, 1.32), M.yellow);
  lid.position.y = 0.9;
  const bar = new Mesh(new BoxGeometry(0.08, 0.08, 1.3), M.dark);
  bar.position.set(0, 0.48, 0);
  drill.add(hopper, lid, bar);
  for (let i = 0; i < 7; i++) {
    const z = -0.57 + i * 0.19;
    const tube2 = new Mesh(new CylinderGeometry(0.018, 0.018, 0.42, 6), M.dark);
    tube2.position.set(-0.05, 0.3, z); tube2.rotation.z = 0.25;
    const tine = new Mesh(new ConeGeometry(0.025, 0.1, 6), M.steel);
    tine.position.set(-0.1, 0.07, z); tine.rotation.z = Math.PI;
    drill.add(tube2, tine);
  }
  [-1, 1].forEach((s) => {
    const dw = wheel(M, 0.16, 0.08, M.teal); dw.position.set(0.05, 0.16, s * 0.72); dw.userData.r = 0.16;
    wheels.push(dw); drill.add(dw);
  });
  const hitch = new Mesh(new BoxGeometry(0.6, 0.05, 0.05), M.dark);
  hitch.position.set(0.42, 0.45, 0);
  drill.add(hitch);
  t.add(drill);
  t.position.x = 0.12;
  return {
    group: g, spin: 0.3, fov: 26, margin: 1.12, elev: 0.18, rot: -0.7,
    update(time, dt, v, reduced) {
      if (!reduced) wheels.forEach((w) => { w.rotation.z -= dt * 0.35 / w.userData.r; });
    },
  };
}

function sackTex() {
  return tex(1024, 512, (g, w, h) => {
    jute(g, w, h, '#caa167');
    g.fillStyle = 'rgba(216,50,60,.9)';
    g.fillRect(0, h * 0.12, w, h * 0.1);
    g.fillRect(0, h * 0.78, w, h * 0.1);
    earMark(g, w * 0.2, h * 0.5, 170, '#3a3896');
    g.fillStyle = '#3a3896'; g.textAlign = 'center';
    fitText(g, BRAND, `400 #px ${DISPLAY}`, w * 0.62, 170);
    g.fillText(BRAND, w * 0.58, h * 0.6);
    g.font = `800 54px ${SANS}`;
    g.fillText('50 KG WHEAT', w * 0.58, h * 0.74);
  });
}
function scaleDialTex() {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = '#fdfbf7'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, 6.3); g.fill();
    g.strokeStyle = '#1c1a4a'; g.lineWidth = 8; g.stroke();
    for (let i = 0; i <= 20; i++) {
      const a = -Math.PI * 0.75 + (i / 20) * Math.PI * 1.5;
      g.lineWidth = i % 5 ? 3 : 6;
      g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * 96, h / 2 - Math.cos(a) * 96); g.lineTo(w / 2 + Math.sin(a) * (i % 5 ? 84 : 76), h / 2 - Math.cos(a) * (i % 5 ? 84 : 76)); g.stroke();
    }
    g.fillStyle = '#1c1a4a'; g.textAlign = 'center'; g.font = `800 28px ${SANS}`;
    g.fillText('kg', w / 2, h * 0.75);
  });
}
function sacksView(M) {
  const g = new Group();
  const plat = new Mesh(new RoundedBoxGeometry(1.5, 0.12, 1.05, 2, 0.03), M.steel);
  plat.position.y = 0.06;
  const deck = new Mesh(new BoxGeometry(1.4, 0.02, 0.95), M.dark);
  deck.position.y = 0.125;
  const post = new Mesh(new BoxGeometry(0.1, 1.15, 0.1), M.indigo);
  post.position.set(-0.6, 0.65, -0.5);
  const head = new Mesh(new CylinderGeometry(0.22, 0.22, 0.08, 32), M.indigo);
  head.rotation.x = Math.PI / 2; head.position.set(-0.6, 1.3, -0.47);
  const dial = new Mesh(new CircleGeometry(0.19, 32), M.paper(scaleDialTex()));
  dial.position.set(-0.6, 1.3, -0.425);
  const needle = new Mesh(new BoxGeometry(0.014, 0.15, 0.01), M.red);
  needle.geometry.translate(0, 0.06, 0);
  needle.position.set(-0.6, 1.3, -0.415);
  g.add(plat, deck, post, head, dial, needle);
  const sm2 = M.paper(sackTex());
  sm2.roughness = 0.95; sm2.clearcoat = 0;
  const sackGeo = new RoundedBoxGeometry(0.62, 0.3, 0.42, 3, 0.12);
  [[-0.32, 0.29, 0.12, 0.05], [0.33, 0.29, 0.1, -0.06], [0.0, 0.29, -0.3, 0.02], [-0.02, 0.59, 0.05, 0.08], [0.22, 0.88, -0.02, -0.12]].forEach(([x, y, z, ry]) => {
    const s = new Mesh(sackGeo, sm2);
    s.position.set(x, y, z); s.rotation.y = ry;
    g.add(s);
  });
  return {
    group: g, spin: 0.25, fov: 26, margin: 1.12, elev: 0.2, rot: -0.3,
    update(t, dt, v, reduced) { needle.rotation.z = -0.9 - (reduced ? 0 : Math.sin(t * 2) * 0.05); },
  };
}

function siloLabelTex() {
  return tex(512, 96, (g, w, h) => {
    g.fillStyle = '#3a3896'; g.fillRect(0, 0, w, h);
    earMark(g, 60, h / 2, 60, '#ffc83d');
    g.fillStyle = '#ffffff'; g.textAlign = 'center';
    fitText(g, BRAND, `400 #px ${DISPLAY}`, 340, 60);
    g.fillText(BRAND, w / 2 + 30, h * 0.72);
  });
}
function silosView(M) {
  const g = new Group();
  const pad = new Mesh(new BoxGeometry(2.3, 0.08, 1.2), M.concrete);
  pad.position.y = 0.04;
  g.add(pad);
  const lab = M.decal(siloLabelTex());
  const vents = [];
  [[-0.6, 1.3], [0.6, 1.1]].forEach(([x, h]) => {
    const R = 0.42;
    const body = new Mesh(new CylinderGeometry(R, R, h, 48, 1), M.corr);
    body.position.set(x, 0.08 + h / 2, 0);
    const roofC = new Mesh(new ConeGeometry(R + 0.04, 0.34, 48), M.steel);
    roofC.position.set(x, 0.08 + h + 0.17, 0);
    const ring = new Mesh(new TorusGeometry(R + 0.005, 0.015, 6, 48), M.steel);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.08 + h, 0);
    const band = new Mesh(new CylinderGeometry(R + 0.006, R + 0.006, 0.2, 48, 1, true, -0.75, 1.5), lab);
    band.position.set(x, 0.08 + h * 0.62, 0);
    const vent = new Mesh(new CylinderGeometry(0.05, 0.07, 0.08, 8), M.saffron);
    vent.position.set(x, 0.08 + h + 0.37, 0);
    vents.push(vent);
    g.add(body, roofC, ring, band, vent);
    // Ladder up the side.
    [-0.06, 0.06].forEach((dz) => {
      const rail = new Mesh(new CylinderGeometry(0.008, 0.008, h, 4), M.dark);
      rail.position.set(x + (x < 0 ? -R - 0.03 : R + 0.03), 0.08 + h / 2, dz);
      g.add(rail);
    });
    for (let y = 0.2; y < h; y += 0.1) {
      const rung = new Mesh(new BoxGeometry(0.01, 0.01, 0.12), M.dark);
      rung.position.set(x + (x < 0 ? -R - 0.03 : R + 0.03), 0.08 + y, 0);
      g.add(rung);
    }
  });
  // Bucket elevator between them, with chutes to each roof.
  const tower = new Mesh(new BoxGeometry(0.12, 1.85, 0.12), M.red);
  tower.position.set(0, 0.08 + 0.925, -0.2);
  const topBox = new Mesh(new BoxGeometry(0.2, 0.14, 0.18), M.red);
  topBox.position.set(0, 1.98, -0.2);
  g.add(tower, topBox);
  [[-0.6, 1.3 + 0.38], [0.6, 1.1 + 0.38]].forEach(([x, y]) => {
    const pts = [V(0, 1.95, -0.2), V(x * 0.5, (1.95 + y) / 2 + 0.05, -0.12), V(x * 0.92, y + 0.02, -0.02)];
    g.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 16, 0.025, 8, false), M.steel));
  });
  const hopper = new Mesh(new ConeGeometry(0.16, 0.18, 4, 1, true), M.yellow);
  hopper.rotation.set(Math.PI, Math.PI / 4, 0);
  hopper.position.set(0, 0.2, 0.05);
  g.add(hopper);
  return {
    group: g, spin: 0.22, fov: 26, margin: 1.1, elev: 0.16, rot: 0.2,
    update(t, dt, v, reduced) { if (!reduced) vents.forEach((w, i) => { w.rotation.y += dt * (2 + i); }); },
  };
}

/* ---------- registry ---------- */

function BUILD(M) {
  return {
    hero: () => hero(M),
    kernel: () => kernelView(M),
    sharbati: () => typeView(M, 'sharbati'),
    lokwan: () => typeView(M, 'lokwan'),
    kathia: () => typeView(M, 'kathia'),
    khapli: () => typeView(M, 'khapli'),
    stage: (el) => stageView(M, el),
    tractor: () => tractorView(M),
    sacks: () => sacksView(M),
    silos: () => silosView(M),
  };
}
// fitText is shared by the labels above.
function fitText(g, text, font, max, px) {
  let s = px;
  g.font = font.replace('#', s);
  while (g.measureText(text).width > max && s > 10) { s -= 2; g.font = font.replace('#', s); }
  return s;
}
