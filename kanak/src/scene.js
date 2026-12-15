/*
 * Kanak Natural Farming (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. The wheat field, sacks, bags, pots and
 * the grinding stone are all built in code from lathes, boxes, spheres and
 * tubes; there are no image or model files. Labels are drawn on a 2D canvas
 * and used as textures.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off wind, idle spin and parallax; the scene then
 * redraws only on scroll, resize or drag. Low-power devices get pixel ratio 1,
 * no antialiasing, fewer wheat stalks and particles, and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry,
  TubeGeometry, ConeGeometry, TorusGeometry, IcosahedronGeometry, BoxGeometry,
  CatmullRomCurve3, BufferAttribute,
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

const BRAND = 'KANAK';
const SERIF = '"Fraunces", Georgia, serif';
const SANS = '"Manrope", system-ui, sans-serif';
const INK = '#2b3a1f';
const RUST = '#9a4a22';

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
// A small wheat-ear mark, used on every label.
function earMark(g, x, y, s, color) {
  g.save();
  g.translate(x, y); g.scale(s, s);
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 46); g.lineTo(0, -40); g.stroke();
  for (let i = 0; i < 5; i++) {
    const yy = 22 - i * 14;
    [-1, 1].forEach((side) => {
      g.save(); g.translate(side * 7, yy); g.rotate(side * 0.5);
      g.beginPath(); g.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    });
  }
  g.beginPath(); g.ellipse(0, -44, 4.5, 9, 0, 0, Math.PI * 2); g.fill();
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

/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`600 64px ${SERIF}`), document.fonts.load(`700 32px ${SANS}`)]).catch(() => {})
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
    sack: () => sack(M, 'Whole Wheat', '30 kg'),
    atta: () => attaBag(M),
    dalia: () => dalia(M),
    seed: () => seedPouch(M),
    chakki: () => chakki(M),
    pot: () => pot(M),
    sprouts: () => sprouts(M),
    bale: () => bale(M),
    neem: () => neem(M),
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
  scene.add(new HemisphereLight(0xfff4dc, 0x5a4a2a, 0.6));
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
    pivot.rotation.y = v.rot;
    pivot.position.y = (reduce ? 0 : Math.sin(t * 1.3 + v.phase) * 0.03) + v.hover * 0.06;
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
    const card = el.closest('.card') || el.closest('article') || el;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
    card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  }
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(43,34,15,0.42)');
    grd.addColorStop(0.45, 'rgba(43,34,15,0.16)');
    grd.addColorStop(1, 'rgba(43,34,15,0)');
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
  const soilMap = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#6b4a2e'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(40,25,12,${r() * 0.35})` : `rgba(160,120,80,${r() * 0.25})`;
      const s = 1 + r() * 4;
      g.fillRect(r() * w, r() * h, s, s);
    }
  });
  soilMap.wrapS = soilMap.wrapT = RepeatWrapping;
  return {
    grain: new MeshPhysicalMaterial({ color: 0xd9a441, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    stalk: std({ vertexColors: true, roughness: 0.6, side: DoubleSide }),
    soil: std({ map: soilMap, roughness: 1 }),
    soilDark: std({ color: 0x4a3220, roughness: 1 }),
    grass: std({ color: 0x55702c, roughness: 0.85 }),
    leaf: new MeshPhysicalMaterial({ color: 0x5f8a3a, roughness: 0.55, clearcoat: 0.2, side: DoubleSide }),
    leafDark: std({ color: 0x35592a, roughness: 0.7, flatShading: true }),
    leafLight: std({ color: 0x5f8636, roughness: 0.7, flatShading: true }),
    bark: std({ color: 0x6a4a30, roughness: 0.9 }),
    wood: new MeshPhysicalMaterial({ color: 0xa8743f, roughness: 0.6, clearcoat: 0.2 }),
    clay: new MeshPhysicalMaterial({ color: 0xb8603a, roughness: 0.82, side: DoubleSide }),
    clayDark: std({ color: 0x8a4428, roughness: 0.9 }),
    stone: std({ color: 0x6f6a60, roughness: 0.92 }),
    stoneLight: std({ color: 0x8a8578, roughness: 0.9 }),
    flour: new MeshPhysicalMaterial({ color: 0xf6efdf, roughness: 0.9, sheen: 0.6, sheenColor: new Color(0xffffff) }),
    twine: std({ color: 0x8a6a3a, roughness: 0.9 }),
    froth: new MeshPhysicalMaterial({ color: 0xa88b52, roughness: 0.7 }),
    sun: new MeshBasicMaterial({ color: 0xffd37a, toneMapped: false, transparent: true, opacity: 0.95 }),
    halo: new MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false, transparent: true, opacity: 0.28, depthWrite: false }),
  };
}

/* ---------- wheat ---------- */

// One wheat plant as a single geometry with vertex colours: a curved stem, two
// leaves, an ear of paired grains and the long awns. The base sits at y = 0.
let stalkGeo;
function wheatGeometry() {
  if (stalkGeo) return stalkGeo;
  const parts = [];
  const paint = (geo, hex) => {
    const c = new Color(hex);
    const n = geo.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new BufferAttribute(a, 3));
    return geo;
  };
  const stemCurve = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(0.01, 0.4, 0), new Vector3(0.03, 0.8, 0), new Vector3(0.06, 1.02, 0)]);
  parts.push(paint(new TubeGeometry(stemCurve, 8, 0.011, 5, false), 0xb7a04a));
  [[0.18, 0.7], [0.38, -2.3]].forEach(([y, ry]) => {
    const l = new ConeGeometry(0.028, 0.5, 4, 4);
    const p = l.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 0.25) / 0.5;
      p.setZ(i, p.getZ(i) * 0.15);
      p.setX(i, p.getX(i) + 0.12 * t * t);
    }
    l.translate(0, 0.25, 0);
    l.rotateZ(-0.45);
    l.rotateY(ry);
    l.translate(0.01, y, 0);
    parts.push(paint(l, 0x8c9a42));
  });
  const levels = low ? 7 : 9;
  for (let i = 0; i < levels; i++) {
    const y = 1.0 + i * 0.034;
    const s = 1 - (i / levels) * 0.35;
    [-1, 1].forEach((side) => {
      const grain = new SphereGeometry(0.022, 6, 4);
      grain.scale(0.9 * s, 1.7 * s, 0.85 * s);
      grain.rotateZ(-side * 0.38);
      grain.rotateY((i % 2) * Math.PI / 2);
      const off = 0.017 * s;
      const ox = (i % 2) ? 0 : side * off, oz = (i % 2) ? side * off : 0;
      grain.translate(0.06 + ox, y, oz);
      parts.push(paint(grain, 0xdcae52));
      const awn = new CylinderGeometry(0.0012, 0.0035, 0.2, 3);
      awn.translate(0, 0.1, 0);
      awn.rotateZ(-side * 0.22);
      awn.rotateY((i % 2) * Math.PI / 2);
      awn.translate(0.06 + ox * 1.4, y + 0.03, oz * 1.4);
      parts.push(paint(awn, 0xe7c875));
    });
  }
  const tip = new SphereGeometry(0.02, 6, 4);
  tip.scale(0.8, 1.6, 0.8); tip.translate(0.06, 1.0 + levels * 0.034, 0);
  parts.push(paint(tip, 0xdcae52));
  stalkGeo = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
  stalkGeo.computeBoundingSphere();
  return stalkGeo;
}

// A patch of wheat as one instanced mesh, swaying in the wind.
function wheatField(M, count, place, seed = 9) {
  const mesh = new InstancedMesh(wheatGeometry(), M.stalk, count);
  const r = rng(seed);
  const S = [];
  for (let i = 0; i < count; i++) {
    const p = place(r, i);
    if (p) S.push({ ...p, yaw: r() * 6.28, s: 0.82 + r() * 0.36, ph: r() * 6.28 });
  }
  mesh.count = S.length;
  const tmp = new Object3D();
  const sway = (t, gust) => {
    S.forEach((p, i) => {
      const w = gust * (0.07 + 0.05 * Math.sin(t * 1.7 + p.x * 1.6 + p.z * 0.9)) + 0.02 * Math.sin(t * 3.1 + p.ph);
      tmp.position.set(p.x, p.y || 0, p.z);
      tmp.rotation.set(w * 0.5, p.yaw, w, 'YXZ');
      tmp.scale.setScalar(p.s);
      tmp.updateMatrix();
      mesh.setMatrixAt(i, tmp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  sway(0, 0.4);
  return { mesh, sway };
}

/* ---------- products ---------- */

function sackLabel(name, size) {
  return tex(1024, 1024, (g, w, h) => {
    jute(g, w, h, '#c9a46a');
    const cx = w / 2;
    g.strokeStyle = 'rgba(43,58,31,0.85)'; g.lineWidth = 6;
    g.strokeRect(cx - 150, 330, 300, 420);
    earMark(g, cx, 425, 1.1, INK);
    g.fillStyle = INK; g.textBaseline = 'middle';
    g.font = `700 70px ${SERIF}`;
    spaced(g, BRAND, cx, 548, 8);
    g.font = `800 34px ${SANS}`; g.textAlign = 'center';
    name.toUpperCase().split(' ').forEach((wd, i) => g.fillText(wd, cx, 618 + i * 40));
    g.fillStyle = RUST; g.font = `800 40px ${SANS}`;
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
    // Flatten front to back, and add a few soft wrinkles.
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
  // A few grains spilled at the foot.
  const r = rng(4);
  const spill = new InstancedMesh(new SphereGeometry(0.028, 8, 6), M.grain, 26);
  const tmp = new Object3D();
  for (let i = 0; i < 26; i++) {
    const a = -0.9 + r() * 1.8, d = 0.5 + r() * 0.35;
    tmp.position.set(Math.sin(a) * d, 0.02, Math.cos(a) * d * 0.8);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(1, 1.6, 0.9);
    tmp.updateMatrix();
    spill.setMatrixAt(i, tmp.matrix);
  }
  g.add(spill);
  return { group: g, rot: 0.25 };
}

function frontLabel(w, h, draw) {
  return new MeshStandardMaterial({ map: tex(w, h, draw), roughness: 0.75 });
}

function attaBag(M) {
  const g = new Group();
  const kraft = new MeshPhysicalMaterial({ color: 0xa8784a, roughness: 0.85 });
  const body = new Mesh(new RoundedBoxGeometry(0.72, 1.12, 0.44, 3, 0.04), kraft);
  body.position.y = 0.56;
  const fold = new Mesh(new RoundedBoxGeometry(0.74, 0.12, 0.1, 2, 0.03), kraft);
  fold.position.y = 1.16;
  const strip = new Mesh(new BoxGeometry(0.76, 0.05, 0.11), new MeshStandardMaterial({ color: 0x3f5a2a, roughness: 0.7 }));
  strip.position.y = 1.16;
  const label = new Mesh(new PlaneGeometry(0.62, 0.82), frontLabel(512, 680, (c, w, h) => {
    c.fillStyle = '#f7efdc'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3f5a2a'; c.fillRect(0, 0, w, 90);
    c.fillStyle = '#f7efdc'; c.textBaseline = 'middle';
    c.font = `700 62px ${SERIF}`;
    spaced(c, BRAND, w / 2, 48, 12);
    earMark(c, w / 2, 230, 1.6, '#b98a2e');
    c.fillStyle = INK; c.textAlign = 'center';
    c.font = `700 64px ${SANS}`;
    c.fillText('STONE-GROUND', w / 2, 375);
    c.font = `700 110px ${SERIF}`;
    c.fillText('Atta', w / 2, 465);
    c.font = `700 32px ${SANS}`; c.fillStyle = '#5c6a45';
    c.fillText('Whole wheat flour', w / 2, 540);
    c.fillStyle = RUST; c.font = `800 56px ${SANS}`;
    c.fillText('5 kg', w / 2, 612);
  }));
  label.position.set(0, 0.6, 0.222);
  const back = new Mesh(new PlaneGeometry(0.62, 0.3), frontLabel(512, 248, (c, w, h) => {
    c.fillStyle = '#f7efdc'; c.fillRect(0, 0, w, h);
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 30px ${SANS}`;
    c.fillText('Grown with natural farming', w / 2, 90);
    c.fillText('Milled slowly on stone', w / 2, 150);
  }));
  back.rotation.y = Math.PI; back.position.set(0, 0.6, -0.222);
  g.add(body, fold, strip, label, back);
  return { group: g, rot: -0.35 };
}

function dalia(M) {
  const g = new Group();
  const bowl = new Mesh(lathe([[0, 0], [0.3, 0], [0.36, 0.03], [0.55, 0.22], [0.66, 0.4], [0.68, 0.43], [0.63, 0.42], [0.52, 0.27], [0.34, 0.1], [0, 0.09]]), M.clay);
  const rim = new Mesh(new TorusGeometry(0.655, 0.025, 8, 64), M.clayDark);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.425;
  const heapMap = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#d6b27a'; c.fillRect(0, 0, w, h);
    const r = rng(8);
    for (let i = 0; i < 2200; i++) {
      c.fillStyle = r() > 0.5 ? `rgba(150,100,40,${0.2 + r() * 0.3})` : `rgba(255,240,200,${0.2 + r() * 0.3})`;
      c.fillRect(r() * w, r() * h, 3 + r() * 5, 2 + r() * 4);
    }
  });
  const heap = new Mesh(lathe([[0.6, 0.4], [0.5, 0.48], [0.35, 0.56], [0.18, 0.61], [0, 0.63]]),
    new MeshStandardMaterial({ map: heapMap, roughness: 0.95 }));
  const r = rng(12);
  const n = 70;
  const bits = new InstancedMesh(new IcosahedronGeometry(0.022, 0), new MeshPhysicalMaterial({ color: 0xc9964e, roughness: 0.6, flatShading: true }), n);
  const tmp = new Object3D();
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.55;
    const y = 0.63 - 0.38 * (d / 0.6) * (d / 0.6) + 0.01;
    tmp.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(0.8 + r() * 0.6, 0.6 + r() * 0.4, 0.8 + r() * 0.6);
    tmp.updateMatrix();
    bits.setMatrixAt(i, tmp.matrix);
  }
  const spoon = new Group();
  const handle = new Mesh(new CylinderGeometry(0.025, 0.03, 0.9, 12), M.wood);
  handle.rotation.z = Math.PI / 2; handle.position.x = 0.45;
  const scoop = new Mesh(new SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.wood);
  scoop.scale.set(1.2, 0.5, 1);
  spoon.add(handle, scoop);
  spoon.position.set(0.15, 0.62, 0.2); spoon.rotation.set(0, -0.6, 0.35);
  g.add(bowl, rim, heap, bits, spoon);
  return { group: g, elev: 0.5, rot: 0.3 };
}

function seedPouch(M) {
  const g = new Group();
  const geo = new RoundedBoxGeometry(0.78, 1.04, 0.16, 4, 0.06);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // Pillow the pouch: thicker in the middle, thin at top and bottom seams.
    const k = Math.cos((y / 0.52) * Math.PI / 2) * (1 - Math.pow(Math.abs(p.getX(i)) / 0.39, 4));
    p.setZ(i, p.getZ(i) * (0.35 + 0.9 * Math.max(0, k)));
  }
  geo.computeVertexNormals();
  const pouch = new Mesh(geo, new MeshPhysicalMaterial({ color: 0x4f7a34, roughness: 0.35, clearcoat: 0.6 }));
  pouch.position.y = 0.52;
  const seal = new Mesh(new BoxGeometry(0.78, 0.07, 0.03), new MeshStandardMaterial({ color: 0x3a5a26, roughness: 0.5 }));
  seal.position.y = 0.98;
  const label = new Mesh(new PlaneGeometry(0.6, 0.72), frontLabel(512, 616, (c, w, h) => {
    c.fillStyle = '#f5ecd2'; c.fillRect(0, 0, w, h);
    c.fillStyle = INK; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.font = `700 66px ${SERIF}`;
    spaced(c, BRAND, w / 2, 66, 12);
    c.textAlign = 'center';
    c.font = `800 30px ${SANS}`; c.fillStyle = '#5c6a45';
    c.fillText('FOR SOWING', w / 2, 128);
    earMark(c, w / 2 - 70, 260, 1.3, '#b98a2e');
    earMark(c, w / 2, 245, 1.5, '#b98a2e');
    earMark(c, w / 2 + 70, 260, 1.3, '#b98a2e');
    c.fillStyle = INK; c.font = `700 78px ${SERIF}`;
    c.fillText('Wheat Seed', w / 2, 400);
    c.font = `700 30px ${SANS}`; c.fillStyle = '#5c6a45';
    c.fillText('Saved from our own fields', w / 2, 462);
    c.fillStyle = RUST; c.font = `800 54px ${SANS}`;
    c.fillText('10 kg', w / 2, 540);
  }));
  label.position.set(0, 0.5, 0.135);
  const r = rng(30);
  const spill = new InstancedMesh(new SphereGeometry(0.028, 8, 6), M.grain, 18);
  const tmp = new Object3D();
  for (let i = 0; i < 18; i++) {
    tmp.position.set(-0.4 + r() * 0.8, 0.02, 0.18 + r() * 0.3);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(1, 1.6, 0.9);
    tmp.updateMatrix();
    spill.setMatrixAt(i, tmp.matrix);
  }
  g.add(pouch, seal, label, spill);
  return { group: g, rot: 0.3 };
}

/* ---------- story: the stone mill ---------- */

function chakki(M) {
  const g = new Group();
  const flour = new Mesh(lathe([[0, 0], [0.86, 0], [0.8, 0.035], [0.68, 0.085], [0.6, 0.11], [0, 0.11]]), M.flour);
  const lower = new Mesh(new CylinderGeometry(0.58, 0.6, 0.22, 64), M.stone);
  lower.position.y = 0.21;
  const upper = new Group();
  const top = new Mesh(lathe([[0.1, 0], [0.58, 0], [0.6, 0.03], [0.6, 0.2], [0.57, 0.23], [0.16, 0.25], [0.12, 0.2], [0.1, 0.05]]), M.stoneLight);
  const hole = new Mesh(new CircleGeometry(0.11, 24), M.soilDark);
  hole.rotation.x = -Math.PI / 2; hole.position.y = 0.06;
  const peg = new Mesh(new CylinderGeometry(0.035, 0.04, 0.42, 16), M.wood);
  peg.position.set(0.44, 0.42, 0);
  const knob = new Mesh(new SphereGeometry(0.05, 16, 10), M.wood);
  knob.position.set(0.44, 0.64, 0);
  upper.add(top, hole, peg, knob);
  upper.position.y = 0.32;
  // Grains waiting in the centre hole and a little heap beside the mill.
  const r = rng(2);
  const n = 36;
  const grains = new InstancedMesh(new SphereGeometry(0.03, 8, 6), M.grain, n);
  const tmp = new Object3D();
  for (let i = 0; i < n; i++) {
    const inHole = i < 8;
    const a = r() * 6.28, d = inHole ? r() * 0.07 : Math.sqrt(r()) * 0.22;
    tmp.position.set(Math.cos(a) * d + (inHole ? 0 : -0.78), inHole ? 0.42 : 0.03 + (0.22 - d) * 0.35, Math.sin(a) * d + (inHole ? 0 : 0.42));
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(1, 1.6, 0.9);
    tmp.updateMatrix();
    grains.setMatrixAt(i, tmp.matrix);
  }
  g.add(flour, lower, upper, grains);
  return {
    group: g, elev: 0.55, spin: 0.12, rot: -0.3, margin: 1.0,
    update(t, dt, v, reduced) { if (!reduced) upper.rotation.y = t * 0.9; },
  };
}

/* ---------- natural farming practices ---------- */

function pot(M) {
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.22, 0], [0.42, 0.12], [0.56, 0.34], [0.58, 0.5], [0.5, 0.72], [0.34, 0.86], [0.27, 0.9], [0.28, 0.96], [0.33, 1.0], [0.3, 1.02], [0.24, 0.98]]), M.clay);
  const band = new Mesh(new TorusGeometry(0.565, 0.012, 6, 64), M.clayDark);
  band.rotation.x = Math.PI / 2; band.position.y = 0.46;
  const band2 = band.clone(); band2.position.y = 0.4; band2.scale.setScalar(1.0);
  const froth = new Mesh(new CircleGeometry(0.26, 40), M.froth);
  froth.rotation.x = -Math.PI / 2; froth.position.y = 0.95;
  const r = rng(17);
  const bubbles = new InstancedMesh(new SphereGeometry(0.025, 10, 8), new MeshPhysicalMaterial({ color: 0xd8c08a, roughness: 0.3, clearcoat: 1 }), 14);
  const tmp = new Object3D();
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.28, d = r() * 0.2;
    tmp.position.set(Math.cos(a) * d, 0.955, Math.sin(a) * d);
    tmp.scale.setScalar(0.5 + r());
    tmp.updateMatrix();
    bubbles.setMatrixAt(i, tmp.matrix);
  }
  const stick = new Mesh(new CylinderGeometry(0.025, 0.03, 1.1, 10), M.wood);
  stick.position.set(0.06, 1.25, 0); stick.rotation.z = -0.32;
  g.add(body, band, band2, froth, bubbles, stick);
  return { group: g, rot: 0.2, spin: 0.25 };
}

function sprouts(M) {
  const g = new Group();
  const tray = new Mesh(new RoundedBoxGeometry(1.4, 0.24, 0.9, 2, 0.04), M.wood);
  tray.position.y = 0.12;
  const soil = new Mesh(new PlaneGeometry(1.3, 0.8), M.soil);
  soil.rotation.x = -Math.PI / 2; soil.position.y = 0.245;
  g.add(tray, soil);
  const r = rng(6);
  const tmp = new Object3D();
  const rows = 4, cols = 7;
  const n = rows * cols * 2;
  const blade = new ConeGeometry(0.018, 0.42, 4, 3);
  const p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 0.21) / 0.42;
    p.setZ(i, p.getZ(i) * 0.3);
    p.setX(i, p.getX(i) + 0.08 * t * t);
  }
  blade.translate(0, 0.21, 0);
  const blades = new InstancedMesh(blade, M.leaf, n);
  let k = 0;
  const S = [];
  for (let a = 0; a < rows; a++) {
    for (let b = 0; b < cols; b++) {
      for (let c = 0; c < 2; c++) {
        S.push({ x: -0.54 + b * 0.18 + (r() - 0.5) * 0.04, z: -0.27 + a * 0.18 + (r() - 0.5) * 0.04, yaw: r() * 6.28, s: 0.6 + r() * 0.6 });
        k++;
      }
    }
  }
  const place = (t) => {
    S.forEach((q, i) => {
      tmp.position.set(q.x, 0.245, q.z);
      tmp.rotation.set(0, q.yaw, 0.04 * Math.sin(t * 2 + q.x * 3));
      tmp.scale.setScalar(q.s);
      tmp.updateMatrix();
      blades.setMatrixAt(i, tmp.matrix);
    });
    blades.instanceMatrix.needsUpdate = true;
  };
  place(0);
  const seeds = new InstancedMesh(new SphereGeometry(0.024, 8, 6), M.grain, 20);
  for (let i = 0; i < 20; i++) {
    tmp.position.set(-0.6 + r() * 1.2, 0.255, -0.36 + r() * 0.72);
    tmp.rotation.set(r() * 3, r() * 3, r() * 3);
    tmp.scale.set(1, 1.6, 0.9);
    tmp.updateMatrix();
    seeds.setMatrixAt(i, tmp.matrix);
  }
  g.add(blades, seeds);
  return { group: g, elev: 0.55, rot: 0.4, spin: 0.2, update(t, dt, v, reduced) { if (!reduced) place(t); } };
}

function bale(M) {
  const g = new Group();
  const strawMap = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#d8b25e'; c.fillRect(0, 0, w, h);
    const r = rng(14);
    for (let i = 0; i < 1400; i++) {
      c.strokeStyle = r() > 0.5 ? `rgba(150,105,35,${0.3 + r() * 0.4})` : `rgba(250,225,150,${0.3 + r() * 0.4})`;
      c.lineWidth = 1 + r() * 2;
      const x = r() * w, y = r() * h, l = 20 + r() * 50, a = (r() - 0.5) * 0.5;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
  });
  const straw = new MeshStandardMaterial({ map: strawMap, roughness: 0.95 });
  const block = new Mesh(new RoundedBoxGeometry(1.3, 0.62, 0.72, 3, 0.08), straw);
  block.position.y = 0.31;
  [-0.32, 0.32].forEach((x) => {
    const band = new Mesh(new RoundedBoxGeometry(0.04, 0.65, 0.75, 2, 0.015), M.twine);
    band.position.set(x, 0.31, 0);
    g.add(band);
  });
  g.add(block);
  const r = rng(19);
  const loose = new InstancedMesh(new CylinderGeometry(0.006, 0.006, 0.3, 4), new MeshStandardMaterial({ color: 0xe2bf6e, roughness: 0.8 }), 40);
  const tmp = new Object3D();
  for (let i = 0; i < 40; i++) {
    const onTop = i < 14;
    tmp.position.set(-0.6 + r() * 1.2, onTop ? 0.63 : 0.01, onTop ? -0.3 + r() * 0.6 : (r() > 0.5 ? 1 : -1) * (0.42 + r() * 0.2));
    tmp.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.3, 0, r() * 6.28);
    tmp.updateMatrix();
    loose.setMatrixAt(i, tmp.matrix);
  }
  g.add(loose);
  return { group: g, elev: 0.4, rot: 0.5, spin: 0.22 };
}

function tree(M, seed = 3, scale = 1) {
  const g = new Group();
  const trunk = new Mesh(new CylinderGeometry(0.07, 0.12, 0.9, 10), M.bark);
  trunk.position.y = 0.45;
  g.add(trunk);
  [[0.12, 0.72, 0.5], [-0.14, 0.78, -0.6]].forEach(([x, y, rz]) => {
    const b = new Mesh(new CylinderGeometry(0.03, 0.05, 0.45, 8), M.bark);
    b.position.set(x, y, 0); b.rotation.z = rz;
    g.add(b);
  });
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

function neem(M) {
  const g = new Group();
  const ground = new Mesh(new CylinderGeometry(0.75, 0.78, 0.08, 48), M.grass);
  ground.position.y = 0.04;
  const t = tree(M, 3);
  t.position.y = 0.08;
  // A small spray bottle of neem extract at the foot of the tree.
  const bottle = new Mesh(lathe([[0, 0], [0.1, 0], [0.11, 0.02], [0.11, 0.26], [0.07, 0.32], [0.05, 0.36]], 24),
    new MeshPhysicalMaterial({ color: 0x6f8f3a, roughness: 0.2, transmission: 0, clearcoat: 1 }));
  const head = new Mesh(new RoundedBoxGeometry(0.1, 0.08, 0.14, 2, 0.02), new MeshStandardMaterial({ color: 0xf2ead6, roughness: 0.5 }));
  head.position.set(0, 0.4, 0.02);
  const sp = new Group(); sp.add(bottle, head);
  sp.position.set(0.42, 0.08, 0.38);
  g.add(ground, t, sp);
  return { group: g, elev: 0.3, rot: 0.2, spin: 0.2 };
}

/* ---------- hero: a round field of wheat ---------- */

function hero(M) {
  const g = new Group();
  const R = 2.0;
  const base = new Mesh(new CylinderGeometry(R, R * 0.96, 0.34, 96), M.soilDark);
  base.position.y = -0.17;
  const top = new Mesh(new CircleGeometry(R, 96), M.soil);
  top.material = M.soil.clone();
  top.material.map = M.soil.map.clone();
  top.material.map.repeat.set(3, 3);
  top.material.map.needsUpdate = true;
  top.rotation.x = -Math.PI / 2; top.position.y = 0.001;
  const rim = new Mesh(new TorusGeometry(R, 0.05, 8, 140), M.grass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.01;
  g.add(base, top, rim);

  // Wheat in furrowed rows over most of the disc, leaving a front path.
  const count = low ? 240 : 560;
  const field = wheatField(M, count, (r, i) => {
    const row = i % 22;
    const x = -1.85 + row * 0.175 + (r() - 0.5) * 0.06;
    const z = -1.9 + r() * 3.4;
    if (x * x + z * z > (R - 0.12) * (R - 0.12)) return null;
    if (z > 0.55 && x > -0.2 && x < 1.5) return null; // clearing for the sack and pot
    return { x, z };
  });
  g.add(field.mesh);

  const t1 = tree(M, 5, 0.95); t1.position.set(-1.35, 0, -1.2);
  const t2 = tree(M, 8, 0.7); t2.position.set(1.45, 0, -1.15);
  g.add(t1, t2);

  const s = sack(M, 'Whole Wheat', '30 kg');
  const sackH = new Group(); s.group.scale.setScalar(0.62); sackH.add(s.group);
  sackH.position.set(0.55, 0, 1.15); sackH.rotation.y = -0.25;
  const p = pot(M);
  const potH = new Group(); p.group.scale.setScalar(0.42); potH.add(p.group);
  potH.position.set(1.18, 0, 0.82); potH.rotation.y = 0.6;
  const shA = contactShadow(0.9); shA.position.set(0.55, 0.004, 1.15);
  const shB = contactShadow(0.6); shB.position.set(1.18, 0.004, 0.82);
  g.add(sackH, potH, shA, shB);

  // Sun disc behind the field.
  const sun = new Mesh(new CircleGeometry(0.42, 48), M.sun);
  const halo = new Mesh(new CircleGeometry(0.6, 48), M.halo);
  sun.position.set(1.25, 2.05, -2.6); halo.position.copy(sun.position); halo.position.z -= 0.01;
  const sky = new Group(); // counter-turned so the sun always faces the camera
  sky.add(halo, sun);
  g.add(sky);

  // Drifting chaff and loose grains, carried by the breeze.
  const r = rng(11);
  const nC = low ? 18 : 40;
  const chaff = new InstancedMesh(new SphereGeometry(0.03, 6, 4), M.grain, nC);
  const C = Array.from({ length: nC }, () => ({ x: r() * 4.4 - 2.2, y: 0.9 + r() * 1.6, z: r() * 3 - 1.5, sp: 0.15 + r() * 0.25, ph: r() * 6.28, s: 0.5 + r() * 0.8 }));
  const tmp = new Object3D();
  const placeChaff = (t) => {
    C.forEach((c, i) => {
      const x = ((c.x + t * c.sp + 2.2) % 4.4) - 2.2;
      tmp.position.set(x, c.y + Math.sin(t * 0.9 + c.ph) * 0.12, c.z + Math.cos(t * 0.6 + c.ph) * 0.1);
      tmp.rotation.set(t + c.ph, t * 0.7, c.ph);
      const edge = 1 - smooth(1.7, 2.2, Math.abs(x));
      tmp.scale.set(c.s * edge, c.s * 1.6 * edge, c.s * 0.8 * edge);
      tmp.updateMatrix();
      chaff.setMatrixAt(i, tmp.matrix);
    });
    chaff.instanceMatrix.needsUpdate = true;
  };
  placeChaff(0);
  g.add(chaff);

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
        const gust = 0.55 + 0.45 * Math.sin(t * 0.5);
        field.sway(t, gust);
        placeChaff(t);
      }
      return Math.abs(target - spin) > 0.001;
    },
  };
}
