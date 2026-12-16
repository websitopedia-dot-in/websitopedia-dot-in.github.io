/*
 * Madhurya (sample brand) 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. All sweets, snacks, jars, bottles and
 * boxes are built in code (lathes, instanced pearls, extruded shapes); there
 * are no image or model files. Labels are drawn on a 2D canvas.
 *
 * The same models are also rendered once into small transparent images for
 * the product cards ("snapshots"), so the shop grid needs no photos either.
 *
 * Talks to the page through window events:
 *   mz:detail   {key}   show a model in the product viewer
 *   mz:snap-request {keys}  render product card images
 *   mz:snap     {key,url}   sent back with each image
 *   mz:modal    {open}      only the product viewer draws while the modal is open
 *   mz:ready                first frame drawn
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off idle spin, floating and parallax; the scene
 * then redraws only on scroll, resize or drag. Low-power devices get pixel
 * ratio 1, no antialiasing, fewer pearls and particles, and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Points, Sprite,
  LatheGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry, BufferGeometry,
  TubeGeometry, ConeGeometry, TorusGeometry, IcosahedronGeometry, BoxGeometry, ExtrudeGeometry, ShapeGeometry,
  CatmullRomCurve3, Float32BufferAttribute, Shape,
  Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, PointsMaterial, SpriteMaterial,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, PMREMGenerator, DirectionalLight, HemisphereLight, PointLight,
  DoubleSide, AdditiveBlending, NeutralToneMapping,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const BRAND = 'MADHURYA';
const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Jost", system-ui, sans-serif';
const WINE = '#5e1424';
const GOLD = '#c99a3b';
const CREAM = '#f7eedd';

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
// Cheap smooth noise in -1..1, good enough for lumpy food surfaces.
const n3 = (x, y, z) => Math.sin(x * 3.1 + Math.sin(y * 2.7 + z * 1.3)) *
  Math.sin(y * 3.7 + Math.sin(z * 2.1 + x * 1.9)) * Math.sin(z * 2.9 + Math.sin(x * 3.3 + y * 1.1));
const lathe = (pts, segs = 64) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), segs);
const fib = (i, n) => {
  const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
};
function lumpy(geo, amp, freq, onlyAbove = -Infinity) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < onlyAbove) continue;
    const d = n3(x * freq, y * freq, z * freq) * amp;
    const r = Math.hypot(x, z) || 1;
    p.setXYZ(i, x + (x / r) * d * 0.6, y + d, z + (z / r) * d * 0.6);
  }
  geo.computeVertexNormals();
  return geo;
}
// Place many copies of one geometry with a callback that fills the dummy.
function scatter(geo, mat, n, place, colors) {
  const m = new InstancedMesh(geo, mat, n);
  const o = new Object3D(), c = new Color();
  for (let i = 0; i < n; i++) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
    place(o, i);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (colors) { colors(c, i); m.setColorAt(i, c); }
  }
  return m;
}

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
function spaced(g, text, x, y, spacing) {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1);
  let cx = x - total / 2;
  g.textAlign = 'left';
  [...text].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + spacing; });
  g.textAlign = 'center';
}
// The brand seal: a scalloped gold circle with a drop of ghee inside.
function seal(g, x, y, r, color) {
  g.save(); g.translate(x, y);
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = r * 0.07;
  g.beginPath();
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2, rr = r * (1 + 0.06 * Math.cos(a * 12));
    i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.stroke();
  g.beginPath();
  g.moveTo(0, -r * 0.55);
  g.bezierCurveTo(r * 0.42, -r * 0.05, r * 0.36, r * 0.5, 0, r * 0.5);
  g.bezierCurveTo(-r * 0.36, r * 0.5, -r * 0.42, -r * 0.05, 0, -r * 0.55);
  g.fill();
  g.restore();
}
// A repeating gold motif on deep wine: used on boxes and sleeves.
function motif(g, w, h, bg = WINE, fg = 'rgba(214,170,84,0.55)', step = 64) {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = 2;
  for (let y = 0; y < h + step; y += step) {
    for (let x = ((y / step) % 2) * step / 2; x < w + step; x += step) {
      g.beginPath();
      g.moveTo(x, y - step * 0.32); g.quadraticCurveTo(x + step * 0.24, y, x, y + step * 0.32);
      g.quadraticCurveTo(x - step * 0.24, y, x, y - step * 0.32);
      g.stroke();
      g.beginPath(); g.arc(x, y, step * 0.06, 0, Math.PI * 2); g.stroke();
    }
  }
}
function label(w, h, opt) {
  return tex(w, h, (g) => {
    if (opt.motif) motif(g, w, h, opt.bg, undefined, 48); else { g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); }
    g.strokeStyle = opt.line || GOLD; g.lineWidth = Math.max(3, h * 0.012);
    g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    const cx = w / 2;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    seal(g, cx, h * 0.27, h * 0.11, opt.accent || GOLD);
    g.fillStyle = opt.fg; g.font = `600 ${Math.round(h * 0.15)}px ${SERIF}`;
    spaced(g, BRAND, cx, h * 0.53, h * 0.02);
    if (opt.sub) {
      g.fillStyle = opt.accent || GOLD; g.font = `500 ${Math.round(h * 0.075)}px ${SANS}`;
      spaced(g, opt.sub.toUpperCase(), cx, h * 0.72, h * 0.012);
    }
    if (opt.small) {
      g.fillStyle = opt.fg; g.font = `400 ${Math.round(h * 0.06)}px ${SANS}`;
      g.fillText(opt.small, cx, h * 0.84);
    }
  });
}
function grain(base, spots, seed, size = 256, count = 1400, big = 3) {
  return tex(size, size, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      g.fillStyle = spots[(r() * spots.length) | 0];
      const s = 1 + r() * big;
      g.beginPath(); g.arc(r() * w, r() * h, s, 0, Math.PI * 2); g.fill();
    }
  });
}

/* ---------- start ---------- */

let api = null;
window.MZ3D = { ready: false };

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`600 64px ${SERIF}`), document.fonts.load(`500 32px ${SANS}`)]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1600))]).then(start);
} else {
  dispatchEvent(new CustomEvent('mz:nogl'));
}

function start() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !low, powerPreference: 'high-performance' });
  } catch (e) { dispatchEvent(new CustomEvent('mz:nogl')); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const M = materials();
  const cache = {};
  const model = (key) => (cache[key] ||= normalized(BUILD[key] ? BUILD[key](M) : BUILD.laddu(M)));

  const views = [];
  let detailView = null, sigView = null;
  const slotBuild = {
    hero: () => hero(M),
    sweets: () => platter(M),
    mixtures: () => mixture(M, false),
    biscuits: () => biscuits(M),
    pickles: () => jar(M, PICKLE.mango),
    beverages: () => bottle(M),
    chocolates: () => chocBar(M),
    frozen: () => frozenBox(M),
    signature: () => switcher(['laddu', 'kalakand', 'katli', 'halwa'], model, 'laddu', { plate: true }),
    detail: () => switcher(Object.keys(BUILD), model, window.MZ_DETAIL_KEY || 'laddu', {}),
    kadhai: () => kadhai(M),
    gift: () => giftScene(M),
  };
  document.querySelectorAll('[data-view]').forEach((el) => {
    const b = slotBuild[el.dataset.view];
    if (!b) return;
    const v = makeView(el, b(), env);
    views.push(v);
    if (el.dataset.view === 'detail') detailView = v;
    if (el.dataset.view === 'signature') sigView = v;
  });
  if (!views.length) return;

  // Signature selector buttons and the product viewer.
  document.querySelectorAll('[data-sig]').forEach((b) => b.addEventListener('click', () => {
    sigView?.model.show(b.dataset.sig); sigView && (sigView.tilt = 0.15); request();
  }));
  let modalOpen = false;
  addEventListener('mz:detail', (e) => { detailView?.model.show(e.detail.key); if (detailView) { detailView.tilt = 0.12; } request(); });
  addEventListener('mz:modal', (e) => { modalOpen = !!e.detail.open; last = 0; request(); });

  // Product card images, rendered one per frame into the corner of the canvas
  // and copied out before the frame is shown.
  const snapQ = [...(window.MZ_SNAP_QUEUE || [])];
  addEventListener('mz:snap-request', (e) => { e.detail.keys.forEach((k) => snapQ.includes(k) || snapQ.push(k)); request(); });
  const snapScene = litScene(env);
  const snapCam = new PerspectiveCamera(26, 1, 0.1, 60);
  function snapOne() {
    const key = snapQ.shift();
    const holder = model(key);
    const S = Math.min(360, canvas.width, canvas.height);
    if (S < 64) { snapQ.unshift(key); return; }
    const parent = holder.parent;
    snapScene.add(holder);
    holder.visible = true; holder.scale.setScalar(1); holder.rotation.set(0, holder.userData.rot || 0, 0);
    fitCam(snapCam, { w: holder.userData.w, h: holder.userData.h }, 1, 0.34, 1.12);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, S, S); renderer.setScissor(0, 0, S, S);
    renderer.clear();
    renderer.render(snapScene, snapCam);
    const c = document.createElement('canvas');
    c.width = c.height = 360;
    c.getContext('2d').drawImage(canvas, 0, canvas.height - S, S, S, 0, 0, 360, 360);
    snapScene.remove(holder);
    holder.rotation.set(0, 0, 0);
    if (parent) parent.add(holder);
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      (window.MZ_SNAPS ||= {})[key] = url;
      dispatchEvent(new CustomEvent('mz:snap', { detail: { key, url } }));
    }, 'image/webp', 0.9);
  }

  // Pointer position for the hero parallax (desktop only).
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!coarse) {
    window.addEventListener('pointermove', (e) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      if (!reduce) request();
    }, { passive: true });
  }

  /* ---------- render loop ---------- */
  let W = 0, H = 0, raf = 0, last = 0, t = 0, stopped = false, shown = false, frames = 0;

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
    frames++;
    if (snapQ.length && frames > 3) snapOne();
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    let moving = snapQ.length > 0;
    for (const v of views) {
      if (modalOpen && v !== detailView) continue;
      if (!modalOpen && v === detailView) continue;
      const r = v.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W || r.width < 2 || r.height < 2) continue;
      v.rect = r;
      if (v.update(t, dt, pointer)) moving = true;
      const y = H - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene, v.camera);
    }
    if (!shown) {
      shown = true; html.classList.add('gl-on');
      window.MZ3D.ready = true;
      dispatchEvent(new CustomEvent('mz:ready'));
    }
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
    dispatchEvent(new CustomEvent('mz:nogl'));
  });
  api = { request };
  request();
}

/* ---------- views ---------- */

function litScene(env) {
  const scene = new Scene();
  scene.environment = env;
  scene.add(new HemisphereLight(0xfff2dc, 0x5a2a1a, 0.7));
  const key = new DirectionalLight(0xffeccc, 1.6);
  key.position.set(2.5, 4, 3);
  const rim = new DirectionalLight(0xffc98a, 0.7);
  rim.position.set(-3, 2, -2.5);
  scene.add(key, rim);
  return scene;
}

function fitCam(camera, size, aspect, elev, margin) {
  const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
  const d = Math.max((size.h / 2) * margin / tan, (size.w / 2) * margin / (tan * aspect)) + size.w * 0.45;
  const cy = size.h * 0.5;
  camera.aspect = aspect;
  camera.position.set(0, cy + d * elev, d);
  camera.lookAt(0, cy * 0.92, 0);
  camera.updateProjectionMatrix();
  return d;
}

// Wrap a built model so it is centred, stands on y = 0 and fits 1.6 x 1.3.
function normalized(m) {
  const holder = new Group();
  const obj = m.group;
  const box = new Box3().setFromObject(obj);
  const s = box.getSize(new Vector3()), c = box.getCenter(new Vector3());
  const k = Math.min(1.6 / Math.max(s.x, s.z, 0.01), 1.3 / Math.max(s.y, 0.01));
  obj.position.set(-c.x, -box.min.y, -c.z);
  const inner = new Group();
  inner.add(obj);
  inner.scale.setScalar(k);
  holder.add(inner);
  holder.userData = { rot: m.rot || 0, w: Math.max(s.x, s.z) * k, h: s.y * k, update: m.update };
  return holder;
}

function makeView(el, model, env) {
  const scene = litScene(env);
  const pivot = new Group();
  scene.add(pivot);
  const obj = model.group;
  pivot.add(obj);

  const box = new Box3().setFromObject(obj);
  const size = new Vector3();
  if (!box.isEmpty()) {
    const c = box.getCenter(new Vector3());
    if (!model.size) { obj.position.x -= c.x; obj.position.z -= c.z; }
    obj.position.y -= box.min.y;
    box.getSize(size);
  }
  const wide = model.size ? model.size.w : Math.max(size.x, size.z);
  const tall = model.size ? model.size.h : size.y;
  if (!model.noShadow) scene.add(contactShadow(wide * 1.15, model.dark));

  const camera = new PerspectiveCamera(model.fov || 28, 1, 0.1, 80);
  const v = {
    el, scene, camera, pivot, model, rect: null,
    size: { w: wide, h: tall }, aspect: 0,
    rot: model.rot || 0, vel: 0, tilt: 0, hover: 0, hoverT: 0,
    phase: Math.random() * 6.28, drag: null, request: () => {},
  };

  function fit(aspect, ox = 0, oy = 0) {
    const d = fitCam(camera, v.size, aspect, model.elev ?? 0.24, model.margin || 1.18);
    if (ox || oy) {
      camera.position.x += ox * d * 0.1;
      camera.position.y += oy * d * 0.05;
      camera.lookAt(0, v.size.h * 0.46, 0);
    }
  }

  v.update = (t, dt, pointer) => {
    const aspect = v.rect.width / v.rect.height;
    if (model.full) {
      fit(aspect, reduce ? 0 : pointer.x, reduce ? 0 : -pointer.y);
      return model.update(t, dt, v, reduce, pointer);
    }
    if (aspect !== v.aspect) { v.aspect = aspect; fit(aspect); }
    v.hover += (v.hoverT - v.hover) * Math.min(1, dt * 5);
    if (!v.drag) {
      v.rot += v.vel * dt;
      v.vel *= Math.pow(0.04, dt);
      v.tilt *= Math.pow(0.3, dt);
      if (!reduce) v.rot += (model.spin ?? 0.32) * (1 + v.hover * 2.2) * dt;
    }
    pivot.rotation.set(v.tilt, v.rot, 0, 'YXZ');
    pivot.position.y = (reduce ? 0 : Math.sin(t * 1.3 + v.phase) * 0.025 * v.size.h) + v.hover * 0.04 * v.size.h;
    let busy = false;
    if (model.update) busy = model.update(t, dt, v, reduce);
    return busy || Math.abs(v.vel) > 0.01 || Math.abs(v.tilt) > 0.005 || !!v.drag;
  };

  // Drag to turn. A mouse can also tilt up and down in the inspect viewers;
  // on touch only sideways drags turn, so vertical swipes still scroll.
  el.dataset.drag = '';
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    v.drag = { x: e.clientX, y: e.clientY, t: performance.now(), speed: 0, mouse: e.pointerType === 'mouse' };
    v.vel = 0;
    el.setPointerCapture?.(e.pointerId);
    v.request();
  });
  el.addEventListener('pointermove', (e) => {
    if (!v.drag) return;
    const now = performance.now();
    const dx = e.clientX - v.drag.x, dy = e.clientY - v.drag.y;
    const step = dx * 0.012;
    v.rot += step;
    if (model.inspect && v.drag.mouse) v.tilt = MathUtils.clamp(v.tilt + dy * 0.008, -0.5, 0.9);
    v.drag.speed = step / Math.max(0.008, (now - v.drag.t) / 1000);
    v.drag.x = e.clientX; v.drag.y = e.clientY; v.drag.t = now;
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
  const card = el.closest('.cat') || el.closest('article') || el;
  card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
  card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  return v;
}

const shadowTex = {};
function contactShadow(size, dark) {
  const k = dark ? 'd' : 'l';
  shadowTex[k] ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    const c = dark ? '10,0,4' : '70,30,15';
    grd.addColorStop(0, `rgba(${c},${dark ? 0.6 : 0.4})`);
    grd.addColorStop(0.45, `rgba(${c},${dark ? 0.25 : 0.15})`);
    grd.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const m = new Mesh(new PlaneGeometry(size, size * 0.8),
    new MeshBasicMaterial({ map: shadowTex[k], transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.renderOrder = -1;
  return m;
}

// Holds many models and shows one at a time, shrinking the old one away.
function switcher(keys, getModel, first, opt) {
  const g = new Group();
  let cur = null, next = keys.includes(first) ? first : keys[0];
  let plate = null;
  if (opt.plate) {
    plate = thali(materialsShared, 1.05);
    plate.position.y = -0.06;
    g.add(plate);
  }
  const m = {
    group: g, size: { w: opt.plate ? 2.25 : 1.7, h: 1.32 }, inspect: true, elev: opt.plate ? 0.38 : 0.3, spin: 0.28, margin: 1.08,
    dark: !!opt.plate,
    show(k) { if (keys.includes(k)) next = k; },
    update(t, dt, v, reduced) {
      let busy = false;
      if (next && next !== cur) {
        const h = cur && getModel(cur);
        if (h && h.scale.x > 0.03 && !reduced) {
          h.scale.setScalar(Math.max(0, h.scale.x - dt * 7));
          return true;
        }
        if (h) h.visible = false;
        cur = next; next = null;
        const n = getModel(cur);
        if (n.parent !== g) g.add(n);
        n.visible = true;
        n.position.y = plate ? 0.02 : 0;
        n.rotation.set(0, 0, 0);
        n.scale.setScalar(reduced ? 1 : 0.02);
        v.rot = n.userData.rot || 0;
        busy = true;
      }
      if (cur) {
        const n = getModel(cur);
        if (n.parent !== g) { g.add(n); n.visible = true; }
        if (n.scale.x < 1) { n.scale.setScalar(Math.min(1, n.scale.x + dt * 4)); busy = true; }
        if (n.userData.update) n.userData.update(t, dt, v, reduced);
      }
      return busy;
    },
  };
  return m;
}

/* ---------- materials ---------- */

let materialsShared;
function materials() {
  const std = (o) => new MeshStandardMaterial(o);
  const phys = (o) => new MeshPhysicalMaterial(o);
  const rings = tex(64, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#e8c36c'); grd.addColorStop(1, '#c79a3e');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let y = 8; y < h; y += 14) { g.fillStyle = `rgba(110,70,20,${0.12 + (y % 3) * 0.05})`; g.fillRect(0, y, w, 2); }
  });
  const varq = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.7)' : 'rgba(120,120,120,0.5)';
      g.beginPath();
      const x = r() * w, y = r() * h;
      g.moveTo(x, y); g.lineTo(x + r() * 14 - 7, y + r() * 14 - 7); g.lineTo(x + r() * 14 - 7, y + r() * 14 - 7);
      g.fill();
    }
  });
  const varqAlpha = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 70; i++) { g.fillStyle = '#000'; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 12, 0, 6.3); g.fill(); }
  });
  varqAlpha.colorSpace = '';
  const milkMap = grain('#efdcb0', ['rgba(255,250,235,0.8)', 'rgba(200,160,90,0.35)', 'rgba(230,200,140,0.6)'], 11, 256, 1800, 3);
  const kovaMap = grain('#c99360', ['rgba(240,210,160,0.5)', 'rgba(140,90,45,0.4)'], 13, 256, 1500, 2.5);
  const halwaMap = grain('#c9481c', ['rgba(240,120,40,0.6)', 'rgba(150,40,10,0.5)', 'rgba(255,170,70,0.4)'], 15, 256, 1600, 3);
  const M = {
    pearl: phys({ color: 0xffffff, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new Color(0xffd890) }),
    gheeCore: std({ color: 0xc8701e, roughness: 0.6 }),
    katli: phys({ color: 0xdcbf8a, roughness: 0.7, sheen: 0.35, sheenColor: new Color(0xfff2d6) }),
    varq: std({ color: 0xd9d9d9, map: varq, alphaMap: varqAlpha, transparent: true, opacity: 0.8, metalness: 1, roughness: 0.35 }),
    milk: phys({ color: 0xefe2c6, map: milkMap, bumpMap: milkMap, bumpScale: 2.5, roughness: 0.85, sheen: 0.4, sheenColor: new Color(0xffffff) }),
    kova: phys({ color: 0xffffff, map: kovaMap, bumpMap: kovaMap, bumpScale: 2, roughness: 0.8 }),
    halwa: phys({ color: 0xffffff, map: halwaMap, bumpMap: halwaMap, bumpScale: 3, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.35 }),
    pistaLayer: phys({ color: 0x9cb04a, roughness: 0.75, sheen: 0.3, sheenColor: new Color(0xe8f0c0) }),
    pista: std({ color: 0x86a63a, roughness: 0.55 }),
    almond: phys({ color: 0xa8683a, roughness: 0.55, clearcoat: 0.2 }),
    almondIn: std({ color: 0xf1dfba, roughness: 0.7 }),
    cashew: phys({ color: 0xefdcb4, roughness: 0.55, clearcoat: 0.15 }),
    saffron: std({ color: 0xc42e1a, roughness: 0.45 }),
    raisin: phys({ color: 0x4e1a22, roughness: 0.35, clearcoat: 0.6 }),
    brass: std({ color: 0xffffff, map: rings, metalness: 1, roughness: 0.26 }),
    brassPlain: std({ color: 0xd6a94c, metalness: 1, roughness: 0.3 }),
    gold: std({ color: 0xe6bb5c, metalness: 1, roughness: 0.2 }),
    glass: phys({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.6, side: DoubleSide, depthWrite: false }),
    clay: phys({ color: 0xb05a2c, roughness: 0.85 }),
    clayDark: std({ color: 0x7e3a1c, roughness: 0.9 }),
    choc: phys({ color: 0x4a2212, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
    chocMilk: phys({ color: 0x7a4426, roughness: 0.4, clearcoat: 0.5 }),
    wine: phys({ color: 0xffffff, map: tex(256, 256, (g, w, h) => motif(g, w, h)), roughness: 0.5, clearcoat: 0.35 }),
    winePlain: phys({ color: 0x5e1424, roughness: 0.45, clearcoat: 0.3 }),
    paper: std({ color: 0xf6ecd8, roughness: 0.9 }),
    leaf: std({ color: 0x2f5a22, roughness: 0.5, side: DoubleSide }),
    twine: std({ color: 0x9a7448, roughness: 0.9 }),
    white: std({ color: 0xffffff, roughness: 0.6 }),
    flame: new MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }),
  };
  materialsShared = M;
  return M;
}

/* ---------- sweets ---------- */

let pearlGeo;
function laddu(M, seed = 1, R = 0.5, few) {
  const g = new Group();
  g.add(new Mesh(new SphereGeometry(R * 0.93, 32, 24), M.gheeCore));
  const n = few ? 140 : (low ? 300 : 560);
  pearlGeo ||= new SphereGeometry(1, 9, 7);
  const r = rng(seed);
  const pearls = scatter(pearlGeo, M.pearl, n, (o, i) => {
    const d = fib(i, n);
    d.x += (r() - 0.5) * 0.06; d.y += (r() - 0.5) * 0.06; d.z += (r() - 0.5) * 0.06; d.normalize();
    o.position.copy(d).multiplyScalar(R * (0.94 + r() * 0.05));
    o.scale.setScalar(R * (few ? 0.13 : 0.082 + r() * 0.022));
  }, (c) => c.setHSL(0.085 + r() * 0.025, 0.82, 0.5 + r() * 0.1));
  g.add(pearls);
  // A few cashew bits, raisins and cardamom on the surface.
  const bits = 14;
  g.add(scatter(new IcosahedronGeometry(1, 0), M.cashew, bits, (o, i) => {
    o.position.copy(fib(i * 7 + 3, bits * 7)).multiplyScalar(R * 1.0);
    o.scale.set(R * 0.09, R * 0.06, R * 0.07); o.rotation.set(r() * 3, r() * 3, r() * 3);
  }));
  g.add(scatter(new SphereGeometry(1, 8, 6), M.raisin, 6, (o, i) => {
    o.position.copy(fib(i * 11 + 5, 66)).multiplyScalar(R * 1.0);
    o.scale.set(R * 0.07, R * 0.05, R * 0.06);
  }));
  return { group: g, rot: 0 };
}

function katliGeo() {
  const s = new Shape();
  s.moveTo(0.5, 0); s.lineTo(0, 0.33); s.lineTo(-0.5, 0); s.lineTo(0, -0.33); s.closePath();
  const geo = new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.022, bevelSegments: 3, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.016, 0);
  const top = new ShapeGeometry(s);
  top.rotateX(-Math.PI / 2); top.scale(0.94, 1, 0.94); top.translate(0, 0.104, 0);
  return { geo, top };
}
let katliG;
function katliPiece(M) {
  katliG ||= katliGeo();
  const g = new Group();
  g.add(new Mesh(katliG.geo, M.katli), new Mesh(katliG.top, M.varq));
  return g;
}
function katli(M) {
  const g = new Group();
  const a = katliPiece(M); a.position.set(-0.12, 0, 0.05);
  const b = katliPiece(M); b.position.set(0.22, 0.105, -0.04); b.rotation.set(0.05, 0.6, 0.04);
  const c = katliPiece(M); c.position.set(0.05, 0, -0.42); c.rotation.y = -0.4;
  g.add(a, b, c);
  return { group: g, rot: 0.4 };
}

function kalakandPiece(M, seed = 2) {
  const g = new Group();
  const geo = lumpy(new RoundedBoxGeometry(0.7, 0.34, 0.7, 6, 0.06), 0.014, 9, 0.1);
  g.add(new Mesh(geo, M.milk));
  g.children[0].position.y = 0.17;
  const r = rng(seed);
  g.add(scatter(new BoxGeometry(1, 1, 1), M.pista, 18, (o) => {
    o.position.set((r() - 0.5) * 0.52, 0.35, (r() - 0.5) * 0.52);
    o.scale.set(0.07, 0.014, 0.022); o.rotation.set(0, r() * 3, (r() - 0.5) * 0.3);
  }));
  g.add(scatter(new CylinderGeometry(1, 1, 1, 4), M.saffron, 5, (o) => {
    o.position.set((r() - 0.5) * 0.4, 0.345, (r() - 0.5) * 0.4);
    o.scale.set(0.004, 0.08, 0.004); o.rotation.set(Math.PI / 2, 0, r() * 3);
  }));
  return g;
}
function kalakand(M) {
  const g = new Group();
  const a = kalakandPiece(M, 2);
  const b = kalakandPiece(M, 5); b.scale.setScalar(0.8); b.position.set(0.62, 0, 0.3); b.rotation.y = 0.5;
  g.add(a, b);
  return { group: g, rot: -0.5 };
}

function barfiPiece(M, seed = 4) {
  const g = new Group();
  const base = new Mesh(new RoundedBoxGeometry(0.62, 0.16, 0.62, 3, 0.03), M.katli);
  base.position.y = 0.08;
  const top = new Mesh(new RoundedBoxGeometry(0.62, 0.1, 0.62, 3, 0.03), M.pistaLayer);
  top.position.y = 0.205;
  const leaf = new Mesh(new PlaneGeometry(0.56, 0.56), M.varq);
  leaf.rotation.x = -Math.PI / 2; leaf.position.y = 0.256;
  const r = rng(seed);
  const nuts = scatter(new IcosahedronGeometry(1, 0), M.pista, 10, (o) => {
    o.position.set((r() - 0.5) * 0.42, 0.262, (r() - 0.5) * 0.42);
    o.scale.set(0.03, 0.012, 0.024); o.rotation.y = r() * 3;
  });
  g.add(base, top, leaf, nuts);
  return g;
}
function barfi(M) {
  const g = new Group();
  const a = barfiPiece(M, 4);
  const b = barfiPiece(M, 8); b.position.set(0.18, 0.26, 0.1); b.rotation.set(0, 0.5, 0);
  const c = barfiPiece(M, 9); c.position.set(0.72, 0, -0.1); c.rotation.y = -0.3;
  g.add(a, b, c);
  return { group: g, rot: 0.6 };
}

function bowl(M, mat, R = 0.62, depth = 0.34) {
  return new Mesh(lathe([[0, 0], [R * 0.48, 0], [R * 0.55, 0.02], [R * 0.8, depth * 0.42], [R * 0.97, depth * 0.88], [R, depth], [R * 0.97, depth * 1.02], [R * 0.92, depth * 0.9], [R * 0.76, depth * 0.48], [R * 0.52, depth * 0.2], [0, depth * 0.18]], 72), mat);
}

function halwa(M) {
  const g = new Group();
  g.add(bowl(M, M.brass, 0.62, 0.34));
  const mound = lumpy(lathe([[0.6, 0.3], [0.52, 0.38], [0.4, 0.45], [0.24, 0.5], [0, 0.52]], 72), 0.02, 7);
  g.add(new Mesh(mound, M.halwa));
  const r = rng(6);
  const top = (d) => 0.52 - 0.22 * (d / 0.6) * (d / 0.6);
  const put = (o, spread = 0.45, lift = 0.01) => {
    const a = r() * 6.28, d = Math.sqrt(r()) * spread;
    o.position.set(Math.cos(a) * d, top(d) + lift, Math.sin(a) * d);
  };
  g.add(scatter(new BoxGeometry(1, 1, 1), M.almondIn, 10, (o) => { put(o); o.scale.set(0.1, 0.014, 0.035); o.rotation.set(r() - 0.5, r() * 3, r() - 0.5); }));
  g.add(scatter(new TorusGeometry(1, 0.55, 8, 14, 3.4), M.cashew, 6, (o) => { put(o, 0.35, 0.02); o.scale.setScalar(0.05); o.rotation.set(Math.PI / 2 + r() * 0.4, 0, r() * 6); }));
  g.add(scatter(new IcosahedronGeometry(1, 0), M.pista, 14, (o) => { put(o, 0.42); o.scale.set(0.025, 0.012, 0.02); o.rotation.y = r() * 3; }));
  return { group: g, rot: 0.2, elev: 0.5 };
}

function pedaGeo() {
  return lathe([[0, 0], [0.18, 0], [0.225, 0.02], [0.245, 0.055], [0.238, 0.088], [0.2, 0.115], [0.12, 0.125], [0.07, 0.108], [0.04, 0.1], [0, 0.1]], 48);
}
function kova(M) {
  const g = new Group();
  const pg = pedaGeo();
  const plate = thali(M, 0.62);
  g.add(plate);
  const spots = [[-0.2, 0.04, 0.12, 0], [0.24, 0.04, 0.1, 0.4], [0.02, 0.04, -0.26, 0.9], [0.03, 0.17, 0.02, 0.2]];
  spots.forEach(([x, y, z, ry], i) => {
    const p = new Mesh(pg, M.kova);
    p.position.set(x, y, z); p.rotation.set(i === 3 ? 0.12 : 0, ry, 0);
    const nut = new Mesh(new BoxGeometry(0.07, 0.016, 0.026), M.pista);
    nut.position.set(0, 0.112, 0); nut.rotation.y = ry * 2;
    p.add(nut);
    g.add(p);
  });
  return { group: g, rot: 0.3, elev: 0.5 };
}

// A brass thali: the profile's v direction carries the engraved rings.
function thali(M, R = 1) {
  return new Mesh(lathe([[0, 0], [R * 0.86, 0], [R * 0.95, 0.02 * R], [R * 1.02, 0.07 * R], [R * 1.04, 0.09 * R], [R * 1.0, 0.085 * R], [R * 0.92, 0.045 * R], [R * 0.6, 0.032 * R], [0, 0.03 * R]], 80), M.brass);
}

function platter(M) {
  const g = new Group();
  g.add(thali(M, 1));
  const l = laddu(M, 3, 0.26); l.group.position.set(-0.4, 0.28, 0.1);
  const l2 = laddu(M, 9, 0.24); l2.group.position.set(-0.05, 0.27, -0.42);
  const k = katliPiece(M); k.scale.setScalar(0.6); k.position.set(0.38, 0.035, 0.32); k.rotation.y = 0.5;
  const k2 = katliPiece(M); k2.scale.setScalar(0.6); k2.position.set(0.46, 0.095, 0.24); k2.rotation.set(0.08, -0.3, 0);
  const b = barfiPiece(M, 3); b.scale.setScalar(0.55); b.position.set(0.32, 0.035, -0.28); b.rotation.y = 0.4;
  const p = new Mesh(pedaGeo(), M.kova); p.position.set(-0.08, 0.035, 0.48);
  g.add(l.group, l2.group, k, k2, b, p);
  return { group: g, rot: 0.4, elev: 0.55, margin: 1.05 };
}

/* ---------- savouries ---------- */

let sevGeo;
function mixture(M, spicy) {
  const g = new Group();
  g.add(bowl(M, M.brass, 0.62, 0.3));
  const base = spicy ? '#c8501e' : '#d8962e';
  const moundMap = grain(base, spicy ? ['rgba(150,30,10,0.6)', 'rgba(240,160,60,0.6)', 'rgba(90,60,20,0.5)'] : ['rgba(255,200,90,0.7)', 'rgba(150,90,30,0.5)', 'rgba(110,70,30,0.5)'], spicy ? 31 : 32, 256, 1600, 3.5);
  const mound = lumpy(lathe([[0.6, 0.27], [0.52, 0.35], [0.38, 0.44], [0.2, 0.5], [0, 0.52]], 64), 0.02, 9);
  g.add(new Mesh(mound, new MeshStandardMaterial({ map: moundMap, roughness: 0.7 })));
  const top = (d) => 0.52 - 0.25 * (d / 0.6) * (d / 0.6);
  const r = rng(spicy ? 22 : 21);
  const at = (o, lift = 0.015) => {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.52;
    o.position.set(Math.cos(a) * d, top(d) + lift, Math.sin(a) * d);
  };
  sevGeo ||= new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.09, 0, 0), new Vector3(-0.03, 0.02, 0.025), new Vector3(0.04, 0.01, -0.02), new Vector3(0.1, 0.02, 0.01)]), 10, 0.011, 5);
  const sevMat = new MeshPhysicalMaterial({ color: spicy ? 0xd2641e : 0xe6ad3a, roughness: 0.55, clearcoat: 0.25 });
  g.add(scatter(sevGeo, sevMat, low ? 90 : 150, (o) => { at(o); o.rotation.set((r() - 0.5) * 0.8, r() * 6.28, (r() - 0.5) * 0.5); }));
  g.add(scatter(new SphereGeometry(1, 8, 6), new MeshPhysicalMaterial({ color: spicy ? 0xc23a14 : 0xe0891e, roughness: 0.5, clearcoat: 0.3 }), 70, (o) => { at(o, 0.02); o.scale.setScalar(0.022); }));
  g.add(scatter(new SphereGeometry(1, 10, 8), M.almond, 28, (o) => { at(o, 0.02); o.scale.set(0.036, 0.026, 0.026); o.rotation.y = r() * 3; }));
  g.add(scatter(new SphereGeometry(1, 8, 6), M.leaf, 12, (o) => { at(o, 0.02); o.scale.set(0.055, 0.006, 0.024); o.rotation.set(r() * 0.4, r() * 6, 0); }));
  if (spicy) g.add(scatter(new ConeGeometry(1, 1, 6), M.saffron, 6, (o) => { at(o, 0.03); o.scale.set(0.025, 0.16, 0.025); o.rotation.set(Math.PI / 2, 0, r() * 6); }));
  return { group: g, rot: 0.2, elev: 0.55 };
}

function chakliGeo() {
  const pts = [];
  const turns = 3.2, n = 80;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = t * turns * Math.PI * 2, rr = 0.05 + 0.3 * t;
    pts.push(new Vector3(Math.cos(a) * rr, 0.04 + 0.01 * Math.sin(t * 9), Math.sin(a) * rr));
  }
  const radial = 12, seg = 240;
  const geo = new TubeGeometry(new CatmullRomCurve3(pts), seg, 0.042, radial, false);
  // Star-shaped cross section: alternate vertices pushed out and pulled in.
  const p = geo.attributes.position;
  for (let i = 0; i <= seg; i++) {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; cx += p.getX(k); cy += p.getY(k); cz += p.getZ(k); }
    cx /= radial + 1; cy /= radial + 1; cz /= radial + 1;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j, s = j % 2 ? 0.8 : 1.2;
      p.setXYZ(k, cx + (p.getX(k) - cx) * s, cy + (p.getY(k) - cy) * s, cz + (p.getZ(k) - cz) * s);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
function chakli(M) {
  const g = new Group();
  const plate = thali(M, 0.85);
  g.add(plate);
  const geo = chakliGeo();
  const mat = new MeshPhysicalMaterial({ color: 0xc47c34, roughness: 0.55, clearcoat: 0.2 });
  const a = new Mesh(geo, mat); a.position.set(-0.22, 0.03, 0.12);
  const b = new Mesh(geo, mat); b.position.set(0.25, 0.03, -0.1); b.rotation.y = 1.4;
  const c = new Mesh(geo, mat); c.position.set(0.02, 0.15, 0.05); c.rotation.set(0.25, 2.4, 0.1);
  g.add(a, b, c);
  return { group: g, rot: 0.3, elev: 0.6 };
}

function biscuitTop() {
  return tex(256, 256, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w / 2);
    grd.addColorStop(0, '#e7b768'); grd.addColorStop(0.85, '#d39a48'); grd.addColorStop(1, '#a86a2a');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const r = rng(41);
    g.strokeStyle = 'rgba(120,70,20,0.45)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += r() * 30 - 15; y += r() * 30 - 15; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,248,230,${0.4 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
  });
}
function biscuits(M) {
  const g = new Group();
  const body = lathe([[0, 0], [0.3, 0], [0.33, 0.012], [0.345, 0.04], [0.34, 0.066], [0.322, 0.08], [0.3, 0.085]], 56);
  const side = new MeshStandardMaterial({ color: 0xc4843a, roughness: 0.75 });
  const topM = new MeshStandardMaterial({ map: biscuitTop(), roughness: 0.75 });
  const one = () => {
    const b = new Group();
    const top = new Mesh(new CircleGeometry(0.302, 48), topM); top.rotation.x = -Math.PI / 2; top.position.y = 0.0851;
    b.add(new Mesh(body, side), top);
    return b;
  };
  for (let i = 0; i < 4; i++) { const b = one(); b.position.set(Math.sin(i * 2) * 0.02, i * 0.086, Math.cos(i * 3) * 0.02); b.rotation.y = i; g.add(b); }
  const lean = one(); lean.position.set(0.52, 0.32, 0.1); lean.rotation.set(0, 0, 1.25); g.add(lean);
  const flat = one(); flat.position.set(-0.32, 0, 0.42); g.add(flat);
  return { group: g, rot: -0.3 };
}

function cookie(M) {
  const g = new Group();
  const s = new Shape();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2, rr = 0.27 + 0.035 * Math.cos(a * 8);
    i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const geo = new ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0.02, 0);
  const mat = new MeshPhysicalMaterial({ color: 0xe4b062, roughness: 0.7, sheen: 0.3, sheenColor: new Color(0xfff0c0) });
  const cherry = new MeshPhysicalMaterial({ color: 0xa3182a, roughness: 0.2, clearcoat: 1 });
  const spots = [[0, 0, 0, 0], [0.5, 0, 0.18, 0.3], [-0.46, 0, 0.25, 0.8], [0.12, 0, -0.5, 1.4], [0.08, 0.08, 0.05, 0.2]];
  spots.forEach(([x, y, z, ry], i) => {
    const c = new Mesh(geo, mat);
    c.position.set(x, y, z); c.rotation.set(i === 4 ? 0.1 : 0, ry, 0);
    const ch = new Mesh(new SphereGeometry(0.05, 16, 12), cherry);
    ch.position.y = 0.08; ch.scale.y = 0.7;
    c.add(ch);
    g.add(c);
  });
  return { group: g, rot: 0.2, elev: 0.6 };
}

function savoury(M) {
  const g = new Group();
  const map = tex(256, 192, (c, w, h) => {
    c.fillStyle = '#e4bb72'; c.fillRect(0, 0, w, h);
    const r = rng(52);
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(160,100,40,${r() * 0.25})`; c.fillRect(r() * w, r() * h, 3, 3); }
    c.fillStyle = 'rgba(120,70,25,0.7)';
    for (let x = 30; x < w; x += 48) for (let y = 30; y < h; y += 44) { c.beginPath(); c.arc(x, y, 4, 0, 6.3); c.fill(); }
    for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(r() * w, r() * h, 3, 3); }
  });
  const geo = new RoundedBoxGeometry(0.56, 0.05, 0.4, 2, 0.02);
  const mat = new MeshStandardMaterial({ map, roughness: 0.8 });
  for (let i = 0; i < 5; i++) {
    const m = new Mesh(geo, mat);
    m.position.set((i % 2) * 0.04 - 0.02, 0.025 + i * 0.052, Math.sin(i) * 0.03);
    m.rotation.y = (i - 2) * 0.12;
    g.add(m);
  }
  const lean = new Mesh(geo, mat); lean.position.set(0.48, 0.18, 0.18); lean.rotation.set(0.1, -0.4, 1.2); g.add(lean);
  return { group: g, rot: -0.4 };
}

/* ---------- pickles, bottles, drinks ---------- */

const PICKLE = {
  mango: { oil: 0x8e2410, piece: 0xd06a1c, cloth: ['#7a1a26', '#f3e5c8'], sub: 'Pickle', shape: 'chunk' },
  lemon: { oil: 0x9a6612, piece: 0xd9b23a, cloth: ['#2f5a3a', '#f3e5c8'], sub: 'Pickle', shape: 'round' },
  chilli: { oil: 0x4f5a18, piece: 0x6f8a22, cloth: ['#a8541a', '#f3e5c8'], sub: 'Pickle', shape: 'long' },
};
function jar(M, k, seedN = 1) {
  const g = new Group();
  const glass = new Mesh(lathe([[0, 0], [0.3, 0], [0.34, 0.02], [0.36, 0.08], [0.36, 0.7], [0.33, 0.78], [0.27, 0.82], [0.27, 0.9], [0.285, 0.92]], 56), M.glass);
  glass.renderOrder = 2;
  const fill = new Mesh(lathe([[0, 0.02], [0.33, 0.02], [0.345, 0.07], [0.345, 0.64], [0.3, 0.66], [0, 0.66]], 48),
    new MeshPhysicalMaterial({ color: k.oil, roughness: 0.25, clearcoat: 0.8 }));
  const r = rng(60 + seedN);
  const geo = k.shape === 'round' ? new SphereGeometry(1, 10, 8) : k.shape === 'long' ? new CylinderGeometry(0.6, 1, 1, 8) : new IcosahedronGeometry(1, 0);
  const pieces = scatter(geo, new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, clearcoat: 0.6 }), 34, (o) => {
    const a = r() * 6.28, y = 0.08 + r() * 0.55;
    o.position.set(Math.cos(a) * 0.33, y, Math.sin(a) * 0.33);
    if (k.shape === 'long') { o.scale.set(0.035, 0.16, 0.035); o.rotation.set(r() * 3, r() * 3, r() * 3); }
    else if (k.shape === 'round') { o.scale.set(0.07, 0.07, 0.035); o.lookAt(0, y, 0); }
    else { o.scale.set(0.07, 0.055, 0.06); o.rotation.set(r() * 3, r() * 3, r() * 3); }
  }, (c) => { c.setHex(k.piece); c.offsetHSL(0, 0, (r() - 0.5) * 0.12); });
  pieces.renderOrder = 1;
  // Cloth cover with a wavy hem, tied with twine.
  const clothMap = tex(256, 256, (c, w, h) => {
    c.fillStyle = k.cloth[1]; c.fillRect(0, 0, w, h);
    c.fillStyle = k.cloth[0];
    for (let i = 0; i < w; i += 32) { c.globalAlpha = 0.85; c.fillRect(i, 0, 16, h); c.globalAlpha = 0.6; c.fillRect(0, i, w, 16); }
    c.globalAlpha = 1;
  });
  clothMap.wrapS = clothMap.wrapT = RepeatWrapping; clothMap.repeat.set(4, 1);
  const cloth = new Mesh(lathe([[0, 1.0], [0.16, 0.985], [0.27, 0.95], [0.3, 0.9], [0.31, 0.85], [0.34, 0.8], [0.37, 0.76]], 56),
    new MeshStandardMaterial({ map: clothMap, roughness: 0.95, side: DoubleSide }));
  const cp = cloth.geometry.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const y = cp.getY(i);
    if (y < 0.86) {
      const a = Math.atan2(cp.getX(i), cp.getZ(i)), f = (0.86 - y) / 0.1;
      const s = 1 + 0.06 * Math.sin(a * 9) * f;
      cp.setXYZ(i, cp.getX(i) * s, y + 0.02 * Math.sin(a * 9 + 1) * f, cp.getZ(i) * s);
    }
  }
  cloth.geometry.computeVertexNormals();
  const tie = new Mesh(new TorusGeometry(0.3, 0.014, 6, 48), M.twine);
  tie.rotation.x = Math.PI / 2; tie.position.y = 0.875;
  const lab = new Mesh(new CylinderGeometry(0.364, 0.364, 0.3, 40, 1, true, -0.8, 1.6),
    new MeshStandardMaterial({ map: label(512, 300, { bg: CREAM, fg: WINE, sub: k.sub, accent: '#a8782c' }), roughness: 0.8 }));
  lab.position.y = 0.4;
  lab.renderOrder = 3;
  g.add(fill, pieces, glass, cloth, tie, lab);
  return { group: g, rot: 0 };
}
function pickleTrio(M) {
  const g = new Group();
  const a = jar(M, PICKLE.mango, 1).group; a.position.set(-0.42, 0, 0.1); a.scale.setScalar(0.8);
  const b = jar(M, PICKLE.lemon, 2).group; b.position.set(0.42, 0, 0.1); b.scale.setScalar(0.8);
  const c = jar(M, PICKLE.chilli, 3).group; c.position.set(0, 0, -0.38); c.scale.setScalar(0.92);
  g.add(a, b, c);
  return { group: g, rot: 0 };
}

function bottle(M, opt = {}) {
  const g = new Group();
  const prof = [[0, 0], [0.22, 0], [0.25, 0.02], [0.26, 0.06], [0.26, 0.7], [0.23, 0.84], [0.13, 0.97], [0.105, 1.04], [0.105, 1.12], [0.115, 1.14]];
  const glass = new Mesh(lathe(prof, 48), M.glass);
  glass.renderOrder = 2;
  const liquid = new Mesh(lathe([[0, 0.02], [0.24, 0.02], [0.25, 0.06], [0.25, 0.7], [0.22, 0.83], [0.12, 0.95], [0, 0.95]], 40),
    new MeshPhysicalMaterial({ color: opt.color || 0xf0c160, roughness: 0.35, sheen: 0.6, sheenColor: new Color(0xfff3d0) }));
  const cap = new Mesh(new CylinderGeometry(0.12, 0.12, 0.1, 32), M.gold);
  cap.position.y = 1.15;
  const lab = new Mesh(new CylinderGeometry(0.264, 0.264, 0.34, 40, 1, true, -0.9, 1.8),
    new MeshStandardMaterial({ map: label(512, 320, { bg: opt.labelBg || WINE, fg: CREAM, sub: opt.sub || 'Traditional', motif: !opt.labelBg }), roughness: 0.6 }));
  lab.position.y = 0.4; lab.renderOrder = 3;
  g.add(liquid, glass, cap, lab);
  // Saffron strands floating in the milk, seen through the glass.
  const r = rng(71);
  g.add(scatter(new CylinderGeometry(1, 1, 1, 4), M.saffron, 10, (o) => {
    const a = r() * 6.28; o.position.set(Math.cos(a) * 0.25, 0.62 + r() * 0.08, Math.sin(a) * 0.25);
    o.scale.set(0.004, 0.06, 0.004); o.rotation.set(r() * 3, r() * 3, r() * 3);
  }));
  return { group: g, rot: 0 };
}

function drink(M) {
  const g = new Group();
  const glass = new Mesh(lathe([[0, 0], [0.24, 0], [0.25, 0.04], [0.3, 0.95], [0.305, 0.97]], 48), M.glass);
  glass.renderOrder = 2;
  const liquid = new Mesh(lathe([[0, 0.03], [0.235, 0.03], [0.24, 0.05], [0.282, 0.78], [0, 0.78]], 40),
    new MeshPhysicalMaterial({ color: 0xc8283e, roughness: 0.15, transparent: true, opacity: 0.88, clearcoat: 1 }));
  liquid.renderOrder = 1;
  const ice = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.55, clearcoat: 1 });
  const cube = new RoundedBoxGeometry(0.15, 0.15, 0.15, 2, 0.03);
  [[0.05, 0.72, 0.06, 0.3], [-0.1, 0.74, -0.04, 0.9], [0.1, 0.7, -0.1, 1.6]].forEach(([x, y, z, r]) => {
    const c = new Mesh(cube, ice); c.position.set(x, y, z); c.rotation.set(r, r * 1.3, r * 0.4); c.renderOrder = 3; g.add(c);
  });
  const straw = new Mesh(new CylinderGeometry(0.018, 0.018, 1.2, 12),
    new MeshStandardMaterial({ map: tex(32, 256, (c, w, h) => { for (let y = 0; y < h; y += 32) { c.fillStyle = '#6e1e2e'; c.fillRect(0, y, w, 16); c.fillStyle = '#f7eedd'; c.fillRect(0, y + 16, w, 16); } }), roughness: 0.5 }));
  straw.position.set(0.1, 0.85, 0.02); straw.rotation.z = -0.32;
  const mint = scatter(new SphereGeometry(1, 10, 8), new MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.5 }), 3, (o, i) => {
    o.position.set(-0.05 + i * 0.06, 0.81, 0.08 - i * 0.05); o.scale.set(0.06, 0.008, 0.035); o.rotation.set(0.3, i * 1.7, 0.2);
  });
  g.add(liquid, glass, straw, mint);
  return { group: g, rot: 0 };
}

/* ---------- chocolates ---------- */

function chocBar(M) {
  const g = new Group();
  const bar = new Group();
  const slab = new Mesh(new RoundedBoxGeometry(0.62, 0.035, 1.02, 2, 0.012), M.choc);
  slab.position.y = 0.018;
  bar.add(slab);
  const seg = new RoundedBoxGeometry(0.18, 0.05, 0.18, 2, 0.02);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) {
    const s = new Mesh(seg, M.choc);
    s.position.set(-0.2 + i * 0.2, 0.055, -0.4 + j * 0.2);
    bar.add(s);
  }
  // Gold foil and a wine sleeve over the back half.
  const foilGeo = lumpy(new BoxGeometry(0.66, 0.1, 0.5, 12, 3, 10), 0.006, 30);
  const foil = new Mesh(foilGeo, M.gold); foil.position.set(0, 0.05, 0.3);
  const sleeve = new Mesh(new RoundedBoxGeometry(0.7, 0.13, 0.42, 2, 0.015),
    new MeshPhysicalMaterial({ map: label(512, 320, { bg: WINE, fg: CREAM, sub: 'Chocolate', motif: true }), roughness: 0.45, clearcoat: 0.3 }));
  sleeve.position.set(0, 0.065, 0.34);
  bar.add(foil, sleeve);
  bar.rotation.set(-0.08, 0, 0);
  const piece = new Mesh(seg, M.choc); piece.position.set(0.5, 0.025, -0.5); piece.rotation.y = 0.6;
  g.add(bar, piece);
  return { group: g, rot: -0.7, elev: 0.6 };
}

function chocBox(M) {
  const g = new Group();
  const base = new Mesh(new RoundedBoxGeometry(1.0, 0.16, 1.0, 2, 0.02), M.wine);
  base.position.y = 0.08;
  const tray = new Mesh(new BoxGeometry(0.9, 0.02, 0.9), M.gold);
  tray.position.y = 0.155;
  g.add(base, tray);
  const finishes = [M.choc, M.chocMilk, new MeshStandardMaterial({ color: 0x5a3220, roughness: 0.95 }), new MeshPhysicalMaterial({ color: 0xf2e6cc, roughness: 0.4, clearcoat: 0.5 })];
  const sph = new SphereGeometry(0.11, 24, 18);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const cup = new Mesh(new CylinderGeometry(0.135, 0.12, 0.06, 20, 1, true), M.gold);
    cup.position.set(-0.29 + i * 0.29, 0.19, -0.29 + j * 0.29);
    const tr = new Mesh(sph, finishes[(i * 3 + j) % 4]);
    tr.scale.y = 0.85; tr.position.set(cup.position.x, 0.25, cup.position.z);
    g.add(cup, tr);
    if ((i + j) % 2 === 0) { const leaf = new Mesh(new BoxGeometry(0.04, 0.008, 0.03), M.gold); leaf.position.set(cup.position.x, 0.345, cup.position.z); leaf.rotation.y = i + j; g.add(leaf); }
  }
  const lid = new Mesh(new RoundedBoxGeometry(1.04, 0.08, 1.04, 2, 0.02),
    new MeshPhysicalMaterial({ map: label(512, 512, { bg: WINE, fg: CREAM, sub: 'Collection', motif: true }), roughness: 0.45, clearcoat: 0.35 }));
  lid.position.set(0, 0.55, -0.62); lid.rotation.x = 1.15;
  g.add(lid);
  return { group: g, rot: 0.3, elev: 0.55 };
}

/* ---------- frozen ---------- */

function frozenBox(M) {
  const g = new Group();
  const front = label(512, 600, { bg: '#f4f1ea', fg: WINE, sub: 'Ready to cook', small: 'Keep frozen', accent: '#3d6f8a', line: '#3d6f8a' });
  const side = new MeshStandardMaterial({ color: 0x5e1424, roughness: 0.5 });
  const mats = [side, side, new MeshStandardMaterial({ color: 0xe8eef0, roughness: 0.6 }), side, new MeshStandardMaterial({ map: front, roughness: 0.5 }), side];
  const box = new Mesh(new RoundedBoxGeometry(0.78, 0.92, 0.26, 2, 0.015), mats);
  box.position.y = 0.46;
  g.add(box);
  const r = rng(81);
  const frost = scatter(new IcosahedronGeometry(1, 0), new MeshPhysicalMaterial({ color: 0xeef6ff, roughness: 0.1, transparent: true, opacity: 0.8 }), 40, (o) => {
    o.position.set((r() - 0.5) * 1.3, r() * 1.1, (r() - 0.5) * 0.7 + 0.1);
    o.scale.setScalar(0.008 + r() * 0.018);
  });
  g.add(frost);
  const sam = samosaPiece(M); sam.scale.setScalar(0.7); sam.position.set(0.55, 0, 0.32); sam.rotation.y = 0.5;
  g.add(sam);
  return {
    group: g, rot: -0.3,
    update(t, dt, v, reduced) { if (!reduced) frost.rotation.y = t * 0.15; },
  };
}

let samosaG;
function samosaPiece(M) {
  if (!samosaG) {
    const geo = new ConeGeometry(0.22, 0.34, 3, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      const k = 1 + 0.12 * (1 - Math.abs(y) / 0.17) * (r > 0.01 ? 1 : 0);
      p.setXYZ(i, x * k + n3(x * 9, y * 9, z * 9) * 0.006, y, z * k);
    }
    geo.computeVertexNormals();
    geo.translate(0, 0.17, 0);
    const map = grain('#d99a48', ['rgba(250,210,140,0.7)', 'rgba(160,90,30,0.45)'], 91, 128, 500, 2.5);
    samosaG = { geo, mat: new MeshPhysicalMaterial({ map, bumpMap: map, bumpScale: 2, roughness: 0.55, clearcoat: 0.25 }) };
  }
  return new Mesh(samosaG.geo, samosaG.mat);
}
function samosa(M) {
  const g = new Group();
  const tray = new Mesh(new RoundedBoxGeometry(1.1, 0.04, 0.7, 2, 0.02), M.paper);
  tray.position.y = 0.02;
  g.add(tray);
  [[-0.3, 0.12, 0.2], [0.05, -0.1, -0.6], [0.36, 0.1, 0.9], [0.0, 0.2, 2.2]].forEach(([x, z, ry]) => {
    const s = samosaPiece(M); s.position.set(x, 0.04, z); s.rotation.y = ry; g.add(s);
  });
  const cb = bowl(M, M.clay, 0.13, 0.08); cb.position.set(-0.38, 0.04, -0.16);
  const ch = new Mesh(new CircleGeometry(0.115, 24), new MeshStandardMaterial({ color: 0x4f8a2a, roughness: 0.4 }));
  ch.rotation.x = -Math.PI / 2; ch.position.set(-0.38, 0.105, -0.16);
  g.add(cb, ch);
  return { group: g, rot: 0.2, elev: 0.5 };
}

/* ---------- the model list used by cards and the viewer ---------- */

const BUILD = {
  laddu: (M) => { const a = laddu(M, 1, 0.5); const b = laddu(M, 7, 0.34); b.group.position.set(0.62, -0.16, 0.25); a.group.add(b.group); return { group: a.group, rot: 0 }; },
  kalakand, halwa, kova, barfi, katli,
  mixture: (M) => mixture(M, false),
  spicy: (M) => mixture(M, true),
  chakli, biscuit: biscuits, cookie, savoury,
  pickle: (M) => jar(M, PICKLE.mango, 1),
  pickleRegional: (M) => jar(M, PICKLE.lemon, 2),
  pickleTrio,
  beverage: (M) => bottle(M),
  drink, chocolate: chocBar, chocBox,
  frozen: frozenBox, samosa,
};

/* ---------- heritage: the brass kadhai ---------- */

function kadhai(M) {
  const g = new Group();
  const stand = new Mesh(new TorusGeometry(0.5, 0.05, 10, 48), M.brassPlain);
  stand.rotation.x = Math.PI / 2; stand.position.y = 0.05;
  const glow = new Mesh(new CircleGeometry(0.42, 40), new MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false, transparent: true, opacity: 0.7 }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
  const wok = new Mesh(lathe([[0, 0.1], [0.3, 0.12], [0.55, 0.2], [0.75, 0.36], [0.86, 0.52], [0.9, 0.6], [0.93, 0.62], [0.9, 0.62], [0.85, 0.55], [0.72, 0.4], [0.52, 0.25], [0.28, 0.17], [0, 0.15]], 72), M.brass);
  const handles = [-1, 1].map((s) => { const h = new Mesh(new TorusGeometry(0.12, 0.025, 8, 24), M.brassPlain); h.position.set(s * 0.98, 0.62, 0); h.rotation.set(Math.PI / 2, 0, 0); h.scale.y = 0.7; return h; });
  const milkMap = tex(512, 512, (c, w, h) => {
    const grd = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    grd.addColorStop(0, '#f4dfae'); grd.addColorStop(0.7, '#e6c27a'); grd.addColorStop(1, '#b8823a');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,248,225,0.6)'; c.lineWidth = 5;
    for (let i = 0; i < 7; i++) { c.beginPath(); for (let a = 0; a < 12; a += 0.1) { const rr = 20 + a * 15 + i * 6; c.lineTo(w / 2 + Math.cos(a + i) * rr, h / 2 + Math.sin(a + i) * rr); } c.stroke(); }
  });
  milkMap.center.set(0.5, 0.5);
  const milk = new Mesh(new CircleGeometry(0.78, 64), new MeshPhysicalMaterial({ map: milkMap, roughness: 0.3, clearcoat: 0.6 }));
  milk.rotation.x = -Math.PI / 2; milk.position.y = 0.46;
  const ladle = new Group();
  const handle = new Mesh(new CylinderGeometry(0.022, 0.028, 1.1, 12), M.brassPlain);
  handle.position.set(0, 0.55, 0);
  const cup = new Mesh(new SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.brassPlain);
  cup.scale.set(1, 0.6, 1);
  ladle.add(handle, cup);
  ladle.rotation.z = 0.5;
  const arm = new Group(); arm.add(ladle); ladle.position.set(0.32, 0.42, 0);
  const r = rng(101);
  const motes = scatter(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: 0xffd98a, toneMapped: false, transparent: true, opacity: 0.8 }), 24, (o) => {
    o.position.set((r() - 0.5) * 1.2, 0.6 + r() * 1.0, (r() - 0.5) * 1.2); o.scale.setScalar(0.008 + r() * 0.012);
  });
  const moteY = Array.from({ length: 24 }, () => r());
  g.add(stand, glow, wok, ...handles, milk, arm, motes);
  const tmp = new Object3D();
  return {
    group: g, rot: 0.2, spin: 0.1, elev: 0.5, margin: 1.05,
    update(t, dt, v, reduced) {
      if (reduced) return;
      arm.rotation.y = t * 0.7;
      milkMap.rotation = t * 0.25;
      glow.material.opacity = 0.55 + 0.15 * Math.sin(t * 5) * Math.sin(t * 2.3);
      for (let i = 0; i < 24; i++) {
        motes.getMatrixAt(i, tmp.matrix); tmp.matrix.decompose(tmp.position, tmp.quaternion, tmp.scale);
        tmp.position.y = 0.55 + ((moteY[i] + t * 0.08) % 1) * 1.1;
        tmp.updateMatrix(); motes.setMatrixAt(i, tmp.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- festival: gift box, diyas, petals ---------- */

let glowTex;
function glowSprite(size, color = 0xffc46a) {
  glowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,230,170,1)'); grd.addColorStop(0.3, 'rgba(255,180,80,0.5)'); grd.addColorStop(1, 'rgba(255,150,50,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const s = new Sprite(new SpriteMaterial({ map: glowTex, color, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
}
function diya(M) {
  const g = new Group();
  g.add(new Mesh(lathe([[0, 0], [0.1, 0], [0.14, 0.02], [0.2, 0.07], [0.23, 0.11], [0.21, 0.12], [0.16, 0.09], [0, 0.08]], 32), M.clay));
  const oil = new Mesh(new CircleGeometry(0.17, 24), new MeshPhysicalMaterial({ color: 0xc89020, roughness: 0.1, clearcoat: 1 }));
  oil.rotation.x = -Math.PI / 2; oil.position.y = 0.095;
  const flame = new Mesh(new SphereGeometry(0.035, 16, 12), M.flame);
  flame.scale.set(1, 2.2, 1); flame.position.set(0.12, 0.19, 0);
  const halo = glowSprite(0.42); halo.position.copy(flame.position);
  g.add(oil, flame, halo);
  g.userData = { flame, halo };
  return g;
}
function giftScene(M) {
  const g = new Group();
  const S = 1.1, H = 0.36, T = 0.04;
  const box = new Group();
  const bottom = new Mesh(new BoxGeometry(S, T, S), M.winePlain); bottom.position.y = T / 2;
  box.add(bottom);
  [[0, S / 2], [0, -S / 2], [S / 2, 0], [-S / 2, 0]].forEach(([x, z]) => {
    const w = new Mesh(new BoxGeometry(x ? T : S, H, z ? T : S), M.wine);
    w.position.set(x, H / 2, z); box.add(w);
  });
  const rim = new Mesh(new BoxGeometry(S + 0.02, 0.025, S + 0.02), M.gold); rim.position.y = H;
  const rimHole = new Mesh(new BoxGeometry(S - T * 2, 0.03, S - T * 2), M.winePlain); rimHole.position.y = H + 0.001;
  box.add(rim, rimHole);
  // Gold paper cups with one sweet in each.
  const cupGeo = new CylinderGeometry(0.16, 0.13, 0.12, 24, 1, true);
  const cupBase = new CircleGeometry(0.13, 24);
  const kinds = ['laddu', 'katli', 'barfi', 'peda', 'laddu', 'katli', 'barfi', 'peda', 'laddu'];
  const pg = pedaGeo();
  kinds.forEach((k, i) => {
    const x = -0.34 + (i % 3) * 0.34, z = -0.34 + Math.floor(i / 3) * 0.34;
    const cup = new Mesh(cupGeo, M.gold); cup.position.set(x, H - 0.06, z);
    const cb = new Mesh(cupBase, M.gold); cb.rotation.x = -Math.PI / 2; cb.position.set(x, H - 0.119, z);
    box.add(cup, cb);
    let s;
    if (k === 'laddu') { s = laddu(M, 20 + i, 0.12, true).group; s.position.set(x, H + 0.0, z); }
    else if (k === 'katli') { s = katliPiece(M); s.scale.setScalar(0.42); s.position.set(x, H - 0.05, z); s.rotation.y = 0.8; }
    else if (k === 'barfi') { s = barfiPiece(M, i); s.scale.setScalar(0.38); s.position.set(x, H - 0.07, z); s.rotation.y = 0.3; }
    else { s = new Mesh(pg, M.kova); s.scale.setScalar(0.9); s.position.set(x, H - 0.07, z); }
    box.add(s);
  });
  g.add(box);
  // The lid, floating up and open, with a gold ribbon and bow.
  const lid = new Group();
  const top = new Mesh(new RoundedBoxGeometry(S + 0.08, 0.1, S + 0.08, 2, 0.02), M.wine);
  const rb1 = new Mesh(new BoxGeometry(S + 0.1, 0.105, 0.12), M.gold);
  const rb2 = new Mesh(new BoxGeometry(0.12, 0.105, S + 0.1), M.gold);
  const bowL = new Mesh(new TorusGeometry(0.12, 0.035, 10, 32), M.gold); bowL.position.set(-0.11, 0.1, 0); bowL.rotation.set(0, 0.4, 0.3); bowL.scale.set(1.2, 0.8, 1);
  const bowR = bowL.clone(); bowR.position.x = 0.11; bowR.rotation.set(0, -0.4, -0.3);
  const knot = new Mesh(new SphereGeometry(0.05, 16, 12), M.gold); knot.position.y = 0.08;
  lid.add(top, rb1, rb2, bowL, bowR, knot);
  lid.position.set(0, H + 0.5, -0.35); lid.rotation.x = -0.55;
  g.add(lid);
  // Diyas around the box.
  const diyas = [[-0.9, 0.55], [0.92, 0.45], [0.55, 0.95], [-0.5, 0.95]].map(([x, z]) => { const d = diya(M); d.scale.setScalar(0.78); d.position.set(x, 0, z); g.add(d); return d; });
  // Marigold petals drifting down.
  const r = rng(121);
  const nP = low ? 26 : 60;
  const petals = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: DoubleSide }), nP);
  const P = Array.from({ length: nP }, () => ({ x: (r() - 0.5) * 2.6, y: r(), z: (r() - 0.5) * 1.8, sp: 0.06 + r() * 0.08, ph: r() * 6.28, s: 0.03 + r() * 0.025 }));
  const c = new Color();
  P.forEach((p, i) => { c.set(r() > 0.4 ? 0xf28a1a : 0xf6c21c); petals.setColorAt(i, c); });
  const tmp = new Object3D();
  const placePetals = (t) => {
    P.forEach((p, i) => {
      const y = 1.9 - ((p.y + t * p.sp) % 1) * 1.95;
      tmp.position.set(p.x + Math.sin(t * 0.8 + p.ph) * 0.08, y, p.z);
      tmp.rotation.set(t * 1.2 + p.ph, t * 0.7 + p.ph, p.ph);
      tmp.scale.set(p.s, p.s * 0.25, p.s * 0.7);
      tmp.updateMatrix(); petals.setMatrixAt(i, tmp.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
  };
  placePetals(0);
  g.add(petals);
  const warm = new PointLight(0xffa850, 1.6, 4, 1.6); warm.position.set(0, 0.7, 0.9);
  g.add(warm);
  return {
    group: g, size: { w: 2.5, h: 1.75 }, rot: 0.25, spin: 0.12, elev: 0.42, margin: 1.02, dark: true,
    update(t, dt, v, reduced) {
      if (reduced) return;
      lid.position.y = H + 0.5 + Math.sin(t * 1.1) * 0.05;
      lid.rotation.x = -0.55 + Math.sin(t * 0.9) * 0.04;
      diyas.forEach((d, i) => {
        const f = 1 + 0.12 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3 + i);
        d.userData.flame.scale.set(1, 2.2 * f, 1);
        d.userData.halo.scale.setScalar(0.42 * f);
      });
      placePetals(t);
    },
  };
}

/* ---------- hero: floating sweets, ghee stream, nuts ---------- */

function almondGeo() {
  const g = lathe([[0, -0.5], [0.22, -0.38], [0.32, -0.1], [0.3, 0.15], [0.18, 0.38], [0, 0.5]], 16);
  g.scale(1, 1, 0.55);
  return g;
}
function hero(M) {
  const g = new Group();
  const items = [];
  const add = (obj, pos, depth, spin, bob = 0.06) => {
    obj.position.copy(pos);
    g.add(obj);
    items.push({ obj, base: pos.clone(), depth, spin, bob, ph: Math.random() * 6.28, r0: obj.rotation.clone() });
    return obj;
  };

  // Thali with kalakand and barfi.
  const plate = new Group();
  plate.add(thali(M, 1.05));
  const kk = kalakandPiece(M, 2); kk.scale.setScalar(0.62); kk.position.set(-0.36, 0.035, 0.08); kk.rotation.y = 0.35;
  const bf = barfiPiece(M, 4); bf.scale.setScalar(0.58); bf.position.set(0.36, 0.035, -0.08); bf.rotation.y = -0.3;
  const bf2 = barfiPiece(M, 7); bf2.scale.setScalar(0.5); bf2.position.set(0.12, 0.035, 0.5); bf2.rotation.y = 0.6;
  const kk2 = kalakandPiece(M, 9); kk2.scale.setScalar(0.48); kk2.position.set(-0.08, 0.035, -0.5); kk2.rotation.y = -0.6;
  plate.add(kk, bf, bf2, kk2);
  plate.rotation.x = 0.12;
  add(plate, new Vector3(0, 0.2, 0.15), 0.25, 0, 0.03);

  // Laddus.
  const L = [[-1.12, 1.45, 0.45, 0.44, 1], [0.95, 2.0, 0.05, 0.4, 5], [-0.15, 2.72, -0.55, 0.32, 9]].map(([x, y, z, R, s]) => {
    const l = laddu(M, s, R).group;
    return add(l, new Vector3(x, y, z), 0.9, 0.25 + R * 0.3, 0.08);
  });

  // Kaju katli pieces.
  [[-1.62, 2.5, -0.3, 0.6, 0.4], [1.62, 1.15, 0.35, 0.55, -0.5], [0.58, 1.18, 0.95, 0.5, 1.1], [-0.62, 0.95, 1.1, 0.45, -1], [1.5, 2.95, -0.75, 0.5, 2]].forEach(([x, y, z, s, ry]) => {
    const k = katliPiece(M); k.scale.setScalar(s); k.rotation.set(0.5 + ry * 0.2, ry, 0.3);
    add(k, new Vector3(x, y, z), 1.2, 0.35, 0.1);
  });

  // The ghee stream: a glossy tube landing on the right laddu, with drops running down it.
  const top = L[1].position;
  const curve = new CatmullRomCurve3([
    new Vector3(1.4, 4.4, -0.35), new Vector3(1.22, 3.6, -0.15), new Vector3(1.04, 2.95, 0.0), new Vector3(top.x, top.y + 0.4, top.z + 0.05),
  ]);
  const streamGeo = new TubeGeometry(curve, 64, 0.04, 12, false);
  const sp = streamGeo.attributes.position;
  for (let i = 0; i <= 64; i++) {
    const p0 = curve.getPointAt(i / 64);
    const k = 0.55 + 0.45 * (i / 64);
    for (let j = 0; j <= 12; j++) {
      const idx = i * 13 + j;
      sp.setXYZ(idx, p0.x + (sp.getX(idx) - p0.x) * k, p0.y + (sp.getY(idx) - p0.y) * k, p0.z + (sp.getZ(idx) - p0.z) * k);
    }
  }
  streamGeo.computeVertexNormals();
  const flowMap = tex(64, 256, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#f6c24e'); grd.addColorStop(0.5, '#e39a28'); grd.addColorStop(1, '#f6c24e');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { c.fillStyle = 'rgba(255,240,190,0.35)'; c.fillRect(0, y, w, 8); }
  });
  flowMap.wrapS = flowMap.wrapT = RepeatWrapping; flowMap.repeat.set(3, 1);
  const stream = new Mesh(streamGeo, new MeshPhysicalMaterial({ map: flowMap, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x6a3a00, emissiveIntensity: 0.25 }));
  g.add(stream);
  const pool = new Mesh(new SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), stream.material);
  pool.position.set(top.x, top.y + 0.33, top.z);
  g.add(pool);
  const drops = scatter(new SphereGeometry(1, 12, 8), stream.material, 6, (o) => o.scale.setScalar(0.045));
  g.add(drops);

  // Nuts and saffron strands orbiting the scene.
  const r = rng(77);
  const aGeo = almondGeo();
  const cGeo = new TorusGeometry(0.075, 0.042, 10, 18, 3.6);
  const pGeo = new SphereGeometry(0.06, 14, 10);
  const nN = low ? 16 : 30;
  const nuts = [];
  for (let i = 0; i < nN; i++) {
    const kind = i % 3;
    const m = kind === 0 ? new Mesh(aGeo, M.almond) : kind === 1 ? new Mesh(cGeo, M.cashew) : new Mesh(pGeo, M.pista);
    if (kind === 0) m.scale.setScalar(0.2 + r() * 0.05);
    if (kind === 2) m.scale.set(1, 0.7, 1.5);
    nuts.push({ m, a: r() * 6.28, rad: 1.55 + r() * 0.75, y: 0.6 + r() * 2.6, sp: (0.08 + r() * 0.1) * (r() > 0.5 ? 1 : -1), ph: r() * 6.28, rs: 0.5 + r() });
    g.add(m);
  }
  const sGeo = new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.1, 0, 0), new Vector3(-0.03, 0.02, 0.01), new Vector3(0.04, -0.01, 0), new Vector3(0.1, 0.015, -0.01)]), 8, 0.006, 4);
  for (let i = 0; i < (low ? 8 : 18); i++) {
    const m = new Mesh(sGeo, M.saffron);
    nuts.push({ m, a: r() * 6.28, rad: 1.2 + r() * 1.1, y: 0.4 + r() * 2.9, sp: (0.05 + r() * 0.08) * (r() > 0.5 ? 1 : -1), ph: r() * 6.28, rs: 0.8 + r() });
    g.add(m);
  }

  // Fine gold dust.
  const nD = low ? 120 : 260;
  const dpos = new Float32Array(nD * 3);
  for (let i = 0; i < nD; i++) { dpos[i * 3] = (r() - 0.5) * 4.4; dpos[i * 3 + 1] = r() * 3.8; dpos[i * 3 + 2] = (r() - 0.5) * 2.6; }
  const dGeo = new BufferGeometry(); dGeo.setAttribute('position', new Float32BufferAttribute(dpos, 3));
  const dust = new Points(dGeo, new PointsMaterial({ color: 0xffd27a, size: 0.025, transparent: true, opacity: 0.75, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
  g.add(dust);
  const halo = glowSprite(4.2, 0xffc87a); halo.position.set(0.1, 1.9, -1.6); halo.material.opacity = 0.35;
  g.add(halo);

  let spin = 0, spread = 0;
  const place = (t, reduced, pointer) => {
    items.forEach((it) => {
      const bob = reduced ? 0 : Math.sin(t * 1.1 + it.ph) * it.bob;
      const px = reduced ? 0 : pointer.x * 0.12 * it.depth, py = reduced ? 0 : -pointer.y * 0.08 * it.depth;
      it.obj.position.set(it.base.x * (1 + spread * 0.35) + px, it.base.y + bob + py + spread * (it.base.y - 1.4) * 0.25, it.base.z);
      if (it.spin && !reduced) it.obj.rotation.set(it.r0.x + Math.sin(t * 0.4 + it.ph) * 0.15, it.r0.y + t * it.spin, it.r0.z);
    });
    nuts.forEach((n) => {
      const a = n.a + t * n.sp;
      n.m.position.set(Math.cos(a) * n.rad * (1 + spread * 0.4), n.y + Math.sin(t * 0.7 + n.ph) * 0.12, Math.sin(a) * n.rad * 0.6);
      n.m.rotation.set(t * n.rs + n.ph, t * n.rs * 0.7, n.ph);
    });
    const k = (t * 0.45) % 1;
    for (let i = 0; i < 6; i++) {
      const u = ((i / 6) + k) % 1;
      const p = curve.getPointAt(u);
      const m = new Object3D(); m.position.copy(p); m.scale.setScalar(0.03 + 0.025 * u); m.scale.y *= 1.5; m.updateMatrix();
      drops.setMatrixAt(i, m.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    flowMap.offset.y = -t * 0.9;
    dust.rotation.y = t * 0.03;
  };
  place(0, true, { x: 0, y: 0 });

  return {
    group: g, noShadow: true, full: true, fov: 32, margin: 1.0, elev: 0.12, size: { w: 3.8, h: 3.5 },
    update(t, dt, v, reduced, pointer) {
      const rect = v.rect;
      const pr = MathUtils.clamp(-rect.top / Math.max(1, rect.height), 0, 1);
      const target = (reduced ? 0 : Math.sin(t * 0.15) * 0.12) + pr * 0.9 + (reduced ? 0 : pointer.x * 0.12);
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 3));
      spread += (pr - spread) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.set(reduced ? 0 : pointer.y * 0.05, spin, 0);
      halo.position.x = 0.1 - Math.sin(spin) * 0.8;
      place(t, reduced, pointer);
      return Math.abs(target - spin) > 0.001 || Math.abs(pr - spread) > 0.001;
    },
  };
}
