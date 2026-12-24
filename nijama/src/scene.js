/*
 * Nijama (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. The mall, the city, the gift box and the face are built in
 * code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-wish (atrium, JSON),
 * data-t (city, 0 to 1), data-kind (box) or data-s / data-cam (face).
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
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, BufferGeometry, BufferAttribute,
  LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry, BoxGeometry, TorusGeometry, IcosahedronGeometry,
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, LineSegments, LineBasicMaterial,
  Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial, AdditiveBlending,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial, QuadraticBezierCurve3, InstancedBufferGeometry,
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

const FACE = '"Rowdies", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('700 64px "Rowdies"', 'A₹'), document.fonts.load('600 40px "Reddit Sans"', 'A')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Soft shop light from above, a pink glow from the front.
function studioEnv(renderer) {
  const s = new Scene();
  const room = new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xcfd2c4, side: BackSide }));
  s.add(room);
  const panel = (w, h, pos, look, col, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(col).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m); return m;
  };
  panel(14, 6, [0, 9, 0], [0, 0, 0], 0xf4f8ff, 2.4);          // sky dome
  panel(3, 3, [-7, 5, 5], [0, 0, 0], 0xfff1d6, 6.0);           // sun
  panel(8, 2, [0, 1.5, -10], [0, 0, 0], 0xdfe9f2, 1.6);        // far horizon
  panel(6, 2, [9, 1, 2], [0, 0, 0], 0xffc98a, 2.2);            // warm side
  panel(5, 2, [-9, 1, -3], [0, 0, 0], 0xdcefd8, 1.5);          // cool side
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x9a8f7c }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1; s.add(floor);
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
    if (b) views.push(makeView(el, b(el), env));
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
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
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
  scene.environmentIntensity = model.envI ?? 0.9;
  const hemi = new HemisphereLight(0xeef3f8, 0x6b5a44, 0.75);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, 1.55);
  key.position.set(...(model.sun || [2.5, 4, 3]));
  scene.add(key, key.target);
  if (model.cast && !low) {
    // the scenery stands still, so the shadow is drawn once and kept
    const c = model.cast;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -c, right: c, top: c, bottom: -c, near: 0.1, far: 60 });
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    key.shadow.autoUpdate = false; key.shadow.needsUpdate = true;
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
    el, scene, camera, pivot, model, hemi, key, rect: null,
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

const BODY = '"Reddit Sans", system-ui, sans-serif';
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
    vc: std('#ffffff', 0.8, 0, { vertexColors: true }),
    pearl: std('#f4eef0', 0.32),
    white: std('#f7f4f5', 0.6),
    steel: std('#d3d6d6', 0.24, 0.9),
    dark: std('#201a1e', 0.65),
    brass: std('#e0a93a', 0.28, 0.9),
    pink: std('#d9005f', 0.5),
    green: std('#0b5a4c', 0.6),
    gold: std('#ffb21a', 0.5),
    wood: std('#8f5f3e', 0.8),
    skin: std('#a86f4c', 0.62),
    glass: std('#dff3ee', 0.05, 0, { transparent: true, opacity: 0.13, depthWrite: false }),
  };
}
/* ---------- LED walls ---------- */

// One plane that behaves like a wall of LEDs: `a` changes to `b` lamp by lamp.
function ledMaterial(cols, rows, a, b, o = {}) {
  return new ShaderMaterial({
    uniforms: { a: { value: a }, b: { value: b }, p: { value: 1 }, t: { value: 0 }, k: { value: o.k ?? 1.15 }, n: { value: new Vector2(cols, rows) }, slide: { value: 0 }, rep: { value: o.rep ?? 1 }, tw: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D a, b; uniform float p, t, k, slide, rep, tw; uniform vec2 n; varying vec2 u;
      float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 g = u * n, c = floor(g), f = fract(g) - 0.5;
        vec2 m = (c + 0.5) / n;
        float px = max(fwidth(g.x), fwidth(g.y));            // lamps per screen pixel
        float far = smoothstep(0.24, 0.5, px);
        vec2 s = mix(m, u, far); s.x = s.x * rep + slide;
        float r = h(c), w = p * 1.5 - (m.x * 0.35 + r * 0.65) * 1.0;
        vec3 A = texture2D(a, s).rgb, B = texture2D(b, s).rgb;
        vec3 col = mix(A, B, step(0.0, w));
        float flash = smoothstep(-0.02, 0.0, w) * (1.0 - smoothstep(0.0, 0.14, w)) * step(p, 0.999);
        col += flash * vec3(1.0, 0.82, 0.55);
        col *= 1.0 + tw * 0.55 * step(0.965, h(c + floor(t * 2.6))) ;
        float dot_ = mix(1.0 - smoothstep(0.34, 0.5, length(f)), 0.72, far);
        gl_FragColor = vec4(col * k * (0.16 + 1.06 * dot_), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
// The colours a wish is lit in: field, small line, name, trim.
const WISH = {
  bday: ['#d9005f', '#a30047', '#ffd976', '#ffffff', '#ffb21a'],
  anni: ['#0a7a63', '#045040', '#ffd976', '#ffffff', '#ffb21a'],
  prop: ['#c21236', '#7d061f', '#ffe3ea', '#ffffff', '#ff8fb0'],
  thank: ['#ffb21a', '#f08a00', '#7a0036', '#3a0019', '#d9005f'],
};
const LEDFONT = { en: '"Rowdies"', te: '"Baloo Tammudu 2"', hi: '"Baloo 2"', ur: '"Noto Nastaliq Urdu"' };
function wishCanvas(g, w, h, o) {
  const [bg, bg2, c1, c2, trim] = WISH[o.occ] || WISH.bday;
  const gr = g.createRadialGradient(w / 2, h * 0.5, 20, w / 2, h * 0.5, w * 0.6); gr.addColorStop(0, bg); gr.addColorStop(1, bg2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // rings of lac bangles in the corners
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) for (let i = 0; i < 4; i++) { const r = h * (0.17 + i * 0.075); g.strokeStyle = i % 2 ? c2 : trim; g.globalAlpha = 0.85 - i * 0.15; g.lineWidth = h * 0.022; g.setLineDash(i % 2 ? [h * 0.022, h * 0.04] : []); g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
  g.fillStyle = trim; for (let i = 0; i < 40; i++) { const x = (i + 0.5) / 40 * w; if (x > h * 0.45 && x < w - h * 0.45) for (const y of [h * 0.05, h * 0.95]) { g.beginPath(); g.arc(x, y, h * 0.016, 0, 7); g.fill(); } }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = 'ltr';
  const fam = `${LEDFONT[o.lang] || LEDFONT.en}, "Rowdies", "Reddit Sans", sans-serif`, hasName = !!o.name;
  const put = (s, size, y, max, col, f, tall) => { let fs = size; g.font = `700 ${fs}px ${f}`; const m = g.measureText(s).width; if (m > max) { fs = fs * max / m; g.font = `700 ${fs}px ${f}`; } const m0 = g.measureText(s), hh = m0.actualBoundingBoxAscent + m0.actualBoundingBoxDescent; if (hh > tall) { fs *= tall / hh; g.font = `700 ${fs}px ${f}`; } const mm = g.measureText(s), mid = (mm.actualBoundingBoxAscent - mm.actualBoundingBoxDescent) / 2; g.fillStyle = 'rgba(40,0,20,.35)'; g.fillText(s, w / 2 + 4, y + mid + 6); g.fillStyle = col; g.fillText(s, w / 2, y + mid); };
  const k = o.lang === 'ur' ? 0.2 : o.lang === 'en' ? 0.225 : 0.27;
  put(o.top, h * (hasName ? k : k * 1.7), h * (hasName ? 0.27 : 0.5), w - h * 0.62, c1, fam, h * (hasName ? 0.29 : 0.6));
  if (hasName) put(o.name, h * 0.44, h * 0.66, w - h * 0.34, c2, `"Rowdies", "Baloo Tammudu 2", "Baloo 2", "Noto Nastaliq Urdu", sans-serif`, h * 0.42);
}
function shoeAd(g, w, h) {
  g.fillStyle = '#dfe9ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9d8da'; g.beginPath(); g.moveTo(w * 0.52, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.42, h); g.fill();
  g.fillStyle = '#34474c'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `700 ${h * 0.24}px ${FACE}`; g.fillText('Office shoes', h * 0.22, h * 0.46); g.font = `600 ${h * 0.13}px ${BODY}`; g.fillText('Sensible. Black. Level 1.', h * 0.22, h * 0.68);
  g.save(); g.translate(w * 0.69, h * 0.24); const s = h / 360; g.scale(s, s); g.fillStyle = '#23282b'; g.beginPath(); g.moveTo(0, 150); g.quadraticCurveTo(6, 60, 20, 22); g.quadraticCurveTo(66, 40, 108, 18); g.quadraticCurveTo(150, 80, 240, 100); g.quadraticCurveTo(300, 116, 304, 158); g.lineTo(304, 172); g.lineTo(0, 172); g.fill(); g.fillStyle = '#6b4a35'; g.fillRect(-4, 172, 312, 18); g.fillRect(-4, 188, 78, 16); g.strokeStyle = '#8d999c'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(112 + i * 24, 40 + i * 13); g.lineTo(140 + i * 22, 24 + i * 16); g.stroke(); } g.restore();
}

/* ---------- people, mostly seen from behind ---------- */

// Faces +z. o: { h, skin, top, bot, trim, kind, hair, hairC, legs }
function person(o) {
  const g = new Group(), sk = std(o.skin || '#a06a48', 0.65), top = std(o.top, 0.75), bot = std(o.bot || o.top, 0.8), trim = std(o.trim || '#ffb21a', 0.4, 0.3), hc = std(o.hairC || '#1c1416', 0.45);
  const body = new Group(); g.add(body);
  const flat = (geo, m, z = 0.72) => { const x = new Mesh(geo, m); x.scale.z = z; body.add(x); return x; };
  const legs = [];
  if (o.kind === 'saree') {
    const sg = lathe([[0.31, 0.02], [0.3, 0.12], [0.265, 0.45], [0.235, 0.75], [0.225, 0.92], [0.185, 1.03]], 72), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.05 * Math.sin(a * 13 + y * 2.4) * smooth(1.05, 0.1, y); p.setX(i, x * k); p.setZ(i, z * k); } sg.computeVertexNormals();
    flat(sg, bot, 0.82); flat(lathe([[0.314, 0.0], [0.322, 0.03], [0.316, 0.09], [0.305, 0.1]], 48), trim, 0.82);
    flat(lathe([[0.18, 1.0], [0.186, 1.12], [0.215, 1.27], [0.2, 1.38], [0.11, 1.44], [0.06, 1.47]], 32), top);
    // the pallu goes over the left shoulder and hangs down the back
    const cloth = tex(256, 512, (c) => { c.fillStyle = o.bot; c.fillRect(0, 0, 256, 512); c.fillStyle = o.trim; c.fillRect(0, 0, 30, 512); c.fillRect(226, 0, 30, 512); c.fillRect(0, 430, 256, 82); c.fillStyle = o.bot; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(16 + i * 32, 452 + j * 36, 9, 0, 7); c.fill(); } c.fillStyle = o.trim; for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) { c.beginPath(); c.arc(56 + i * 36, 24 + j * 46 + (i % 2) * 22, 5, 0, 7); c.fill(); } });
    const path = new CatmullRomCurve3([V(-0.1, 1.02, 0.2), V(0.02, 1.22, 0.2), V(0.13, 1.4, 0.1), V(0.14, 1.47, -0.02), V(0.12, 1.36, -0.16), V(0.09, 1.0, -0.21), V(0.08, 0.6, -0.27), V(0.08, 0.34, -0.29)]);
    const N = 40, W = 8, pos = [], uv = [], ix = [], q = new Vector3();
    for (let i = 0; i <= N; i++) { path.getPoint(i / N, q); for (let j = 0; j <= W; j++) { const e = j / W - 0.5, wide = lerp(0.2, 0.36, smooth(0.5, 1, i / N)); pos.push(q.x + e * wide, q.y - Math.abs(e) * 0.05 * smooth(0.6, 0.2, Math.abs(i / N - 0.5)), q.z + 0.018 * Math.sin(j * 1.9 + i * 0.12)); uv.push(j / W, 1 - i / N); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j; ix.push(a, a + 1, a + W + 1, a + 1, a + W + 2, a + W + 1); }
    const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); pg.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); pg.setIndex(ix); pg.computeVertexNormals();
    body.add(new Mesh(pg, std('#ffffff', 0.6, 0, { map: cloth, side: DoubleSide })));
  } else {
    if (o.kind === 'kurta') flat(lathe([[0.27, 0.52], [0.25, 0.7], [0.205, 0.92], [0.185, 1.05], [0.21, 1.25], [0.2, 1.37], [0.11, 1.44], [0.06, 1.47]], 36), top); else flat(lathe([[0.0, 0.84], [0.185, 0.85], [0.2, 0.95], [0.21, 1.1], [0.235, 1.28], [0.22, 1.38], [0.12, 1.45], [0.07, 1.48]], 32), top);
    if (o.kind === 'kurta') { flat(lathe([[0.272, 0.5], [0.28, 0.53], [0.268, 0.57]], 36), trim); if (o.dup) { const d = new Mesh(new TorusGeometry(0.16, 0.035, 8, 30, 4.4), std(o.dup, 0.7)); d.rotation.set(1.25, 0, -0.6); d.position.set(0, 1.4, -0.02); body.add(d); for (const s of [-1, 1]) body.add(beam(V(s * 0.13, 1.38, -0.12), V(s * 0.15, 0.7, -0.2), 0.035, std(o.dup, 0.7), 8)); } }
    for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(s * 0.1, 0.88, 0); const th = cyl(0.095, 0.075, 0.44, bot, 0, -0.22, 0, 14); hip.add(th, ball(0.077, bot, 0, -0.44, 0, 12));
      const kn = new Group(); kn.position.y = -0.44; kn.add(cyl(0.076, 0.062, 0.4, bot, 0, -0.2, 0, 14)); const sh = ball(0.07, std(o.shoe || '#2a2124', 0.5), 0, -0.41, 0.05, 12); sh.scale.set(0.85, 0.6, 1.7); kn.add(sh); hip.add(kn); body.add(hip); legs.push([hip, kn]);
    }
  }
  body.add(cyl(0.052, 0.06, 0.12, sk, 0, 1.49, 0, 14));
  const head = new Group(); head.position.y = 1.62; body.add(head);
  const H = ball(0.135, sk, 0, 0, 0, 24); H.scale.set(0.92, 1.1, 0.98); head.add(H); for (const s of [-1, 1]) head.add(ball(0.03, sk, s * 0.125, -0.01, 0, 8)); head.add(ball(0.018, sk, 0, -0.02, 0.135, 8));
  const cap = new Mesh(new SphereGeometry(0.146, 24, 16, 0, 6.3, 0, 1.75), hc); cap.scale.set(0.95, 1.1, 1.0); cap.rotation.x = -0.55; cap.position.set(0, 0.008, -0.012); head.add(cap);
  if (o.hair === 'bun') {
    const b = ball(0.082, hc, 0, -0.03, -0.17, 18); b.scale.set(1.15, 0.95, 0.8); head.add(b); const fl = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; for (const k of [0, 1]) fl.push({ p: [Math.cos(a + k * 0.12) * (0.092 - k * 0.012), -0.03 + Math.sin(a + k * 0.12) * (0.082 - k * 0.01), -0.165 - k * 0.022], s: 0.0145 + (i % 3) * 0.002 }); } head.add(inst(new SphereGeometry(1, 8, 6), std('#fffdf6', 0.7, 0, { emissive: '#fff6e8', emissiveIntensity: 0.12 }), fl));
  }
  if (o.hair === 'plait') { for (let i = 0; i < 9; i++) { const b = ball(0.052 - i * 0.0028, hc, Math.sin(i * 1.5) * 0.008, -0.1 - i * 0.068, -0.135 - Math.min(i, 3) * 0.012, 12); b.scale.set(1.1, 0.95, 0.8); head.add(b); } head.add(ball(0.03, trim, 0, -0.72, -0.165, 10)); }
  if (o.hair === 'long') { const l = new Mesh(new CapsuleGeometry(0.115, 0.26, 6, 18), hc); l.scale.z = 0.5; l.position.set(0, -0.15, -0.085); head.add(l); }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new Group(); sh.position.set(s * 0.215, 1.35, 0); const sl = o.sleeve ?? 0.6; sh.add(ball(0.066, top, 0, 0, 0, 14)); sh.add(cyl(0.062, 0.052, 0.27, sl >= 0.5 ? top : sk, 0, -0.135, 0, 14)); if (sl < 0.5) sh.add(cyl(0.069, 0.066, 0.13, top, 0, -0.06, 0, 14));
    const el = new Group(); el.position.y = -0.27; el.add(ball(0.05, sl >= 1 ? top : sk, 0, 0, 0, 12), cyl(0.047, 0.036, 0.24, sl >= 1 ? top : sk, 0, -0.12, 0, 12)); const hd = ball(0.047, sk, 0, -0.275, 0, 12); hd.scale.set(0.75, 1.25, 0.95); el.add(hd);
    if (o.bangles) for (let i = 0; i < 5; i++) { const b = new Mesh(new TorusGeometry(0.043, 0.0085, 8, 20), [std('#d9005f', 0.3), std('#ffb21a', 0.25, 0.7), std('#0a7a63', 0.3)][i % 3]); b.rotation.x = Math.PI / 2; b.position.y = -0.165 - i * 0.018; el.add(b); }
    sh.add(el); body.add(sh); arms.push([sh, el]);
  }
  g.scale.setScalar((o.h || 1.65) / 1.77); if (o.big) head.scale.setScalar(o.big);
  // pose: [left shoulder x, z, elbow x, right shoulder x, z, elbow x, head x, body y]
  const set = (p) => { arms[0][0].rotation.set(p[0], 0, -p[1]); arms[0][1].rotation.set(p[2], 0, p[8] || 0); arms[1][0].rotation.set(p[3], 0, p[4]); arms[1][1].rotation.set(p[5], 0, -(p[9] || 0)); head.rotation.x = p[6]; body.position.y = p[7]; };
  return { g, body, head, arms, legs, set };
}
const mixPose = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
// far-away people: a coloured body and a head
function crowd(list) {
  const g = new Group(), R = rng(31), cl = ['#d9005f', '#ffb21a', '#0a7a63', '#f4eef0', '#3f6f93', '#8c3a56', '#e2672f', '#59616b'], sk = ['#a06a48', '#8a5638', '#b98260', '#754a32'];
  const bd = [], hd = [], hr = [], lg = []; list.forEach(([x, y, z, s = 1]) => { const h = s * (0.92 + R() * 0.14); bd.push({ p: [x, y + 1.05 * h, z], s: [0.25 * h, 0.34 * h, 0.18 * h], c: cl[(R() * 8) | 0] }); lg.push({ p: [x, y + 0.42 * h, z], s: [0.2 * h, 0.84 * h, 0.17 * h], c: cl[(R() * 8) | 0] }); hd.push({ p: [x, y + 1.55 * h, z], s: 0.125 * h, c: sk[(R() * 4) | 0] }); hr.push({ p: [x, y + 1.6 * h, z - 0.02], s: [0.132 * h, 0.11 * h, 0.132 * h], c: '#1c1416' }); });
  const m = std('#ffffff', 0.8); g.add(inst(new SphereGeometry(1, 14, 10), m, bd, false), inst(new SphereGeometry(1, 12, 8), m, hd, false), inst(new SphereGeometry(1, 12, 8), m, hr, false), inst(new CylinderGeometry(1, 0.7, 1, 10), m, lg.map((o) => ({ ...o, s: [o.s[0], o.s[1], o.s[2]] })), false)); return g;
}
/* ---------- the mall: an ordinary evening, until the big screen changes ---------- */

const SHOPS = [
  ['Irani Chai', '#7a2f1d', '#ffe9c4', 'cup'], ['Bangles', '#0a7a63', '#ffd976', 'bangle'], ['Pearls', '#3b3f58', '#f6f1ee', 'pearl'],
  ['Biscuits', '#e0a02a', '#3a1c08', 'tin'], ['Kurtas', '#b8325e', '#ffe7ee', 'cloth'], ['Toys', '#2f7fa8', '#fff3b8', 'ball'],
];
function shopTex([name, bg, fg, kind], i) {
  return tex(512, 512, (g, w, h) => {
    const R = rng(i * 17 + 3); g.fillStyle = '#efe7e4'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(14, 10, w - 28, 112); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 76px ${FACE}`; g.fillText(name, w / 2, 70, w - 60);
    const gr = g.createLinearGradient(0, 140, 0, h); gr.addColorStop(0, '#fff3d8'); gr.addColorStop(1, '#e9bf8c'); g.fillStyle = gr; g.fillRect(20, 136, w - 40, h - 150);
    const cs = ['#d9005f', '#ffb21a', '#0a7a63', '#3f6f93', '#e2672f', '#8c3a56'];
    for (let r = 0; r < 3; r++) { const y = 230 + r * 98; g.fillStyle = '#b98a5c'; g.fillRect(30, y, w - 200, 8); for (let k = 0; k < 7; k++) { const x = 52 + k * 42; g.fillStyle = g.strokeStyle = cs[(R() * 6) | 0]; g.lineWidth = 6;
      if (kind === 'bangle') { g.beginPath(); g.arc(x, y - 22, 16, 0, 7); g.stroke(); } else if (kind === 'pearl') { g.fillStyle = '#fff'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 0.8) * 14, y - 40 + Math.sin(q * 0.8) * 20, 5, 0, 7); g.fill(); } } else if (kind === 'cup') { g.fillStyle = '#fffaf2'; g.fillRect(x - 13, y - 26, 26, 24); g.fillStyle = '#a65b2a'; g.fillRect(x - 13, y - 26, 26, 6); } else if (kind === 'cloth') { g.fillRect(x - 15, y - 66, 30, 60); g.fillRect(x - 22, y - 66, 44, 16); } else if (kind === 'ball') { g.beginPath(); g.arc(x, y - 18, 17, 0, 7); g.fill(); } else g.fillRect(x - 16, y - 40, 32, 38); } }
    g.fillStyle = 'rgba(70,45,40,.72)'; g.fillRect(w - 150, 190, 116, h - 190); g.fillStyle = 'rgba(255,240,210,.55)'; g.fillRect(w - 142, 198, 100, h - 198); g.strokeStyle = '#8c8486'; g.lineWidth = 8; g.strokeRect(20, 136, w - 40, h - 140);
  });
}
function marble(size, tint1, tint2) {
  const t = tex(512, 512, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? tint1 : tint2; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(120,100,100,.25)'; g.lineWidth = 2; g.strokeRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(120,105,110,.14)'; g.beginPath(); g.moveTo(i * 128 + hash2(i, j) * 100, j * 128); g.bezierCurveTo(i * 128 + 60, j * 128 + 40, i * 128 + 20, j * 128 + 90, i * 128 + hash2(j, i) * 128, j * 128 + 128); g.stroke(); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(size, size); return t;
}

function mallView(M, el) {
  const g = new Group(), wall = std('#efe8e6', 0.8), slab = std('#f5f0ef', 0.55), under = std('#e6dcda', 0.85);
  const floor = new Mesh(new PlaneGeometry(26, 12), std('#ffffff', 0.32, 0, { map: marble(5, '#e9dfdc', '#f6f0ee') })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 4.9); g.add(floor);
  const LV = -4.4, BZ = -14, X = 7.2;
  const ground = new Mesh(new PlaneGeometry(30, 26), std('#ffffff', 0.3, 0, { map: marble(8, '#dcd0ce', '#f3ecea') })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, LV, -8); g.add(ground);
  // a rangoli of bangle rings in the ground floor
  [2.6, 2.1, 1.6, 1.1, 0.6].forEach((r, i) => { const d = new Mesh(CircleGeo(r), std(['#0a7a63', '#ffd976', '#d9005f', '#fff3f6', '#ffb21a'][i], 0.4)); d.rotation.x = -Math.PI / 2; d.position.set(0.4, LV + 0.02 + i * 0.012, -8.4); g.add(d); });

  // shop fronts on both sides and at the far end, over three floors
  const sm = SHOPS.map((s, i) => { const t = shopTex(s, i); return std('#ffffff', 0.7, 0, { map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.32 }); });
  const shop = (x, y, z, ry, i) => { const m = new Mesh(new PlaneGeometry(3.3, 3.3), sm[((i % 6) + 6) % 6]); m.position.set(x, y + 1.68, z); m.rotation.y = ry; g.add(m); };
  for (const y of [LV, 0, 4.4]) { for (let k = 0; k < 6; k++) { shop(-10.4, y, 2.2 - k * 3.6, Math.PI / 2, k + (y > 0 ? 2 : y < 0 ? 4 : 0)); shop(10.4, y, 2.2 - k * 3.6, -Math.PI / 2, k + (y > 0 ? 5 : y < 0 ? 1 : 3)); } }
  for (const y of [LV, 0]) for (let k = 0; k < 6; k++) shop(-9 + k * 3.6, y, -17.4, 0, k + (y < 0 ? 2 : 0));
  g.add(box(0.2, 16, 26, wall, -10.6, 2.5, -7), box(0.2, 16, 26, wall, 10.6, 2.5, -7), box(22, 6, 0.2, wall, 0, 8, BZ - 0.5), box(22, 10, 0.2, wall, 0, 0, -17.6));

  // galleries, their parapets and the running LED band
  const T = 0.42; const slabs = [[-8.9, 0, -6.6, 3.4, 15], [8.9, 0, -6.6, 3.4, 15], [-8.9, 4.4, -6.6, 3.4, 26], [8.9, 4.4, -6.6, 3.4, 26]];
  slabs.forEach(([x, y, z, w, d]) => { g.add(box(w, T, d, slab, x, y - T / 2, z)); g.add(box(w, 0.02, d, under, x, y - T - 0.012, z)); });
  g.add(box(21.4, T, 3.6, slab, 0, -T / 2, BZ - 1.8), box(21.4, T, 0.5, slab, 0, -T / 2, -0.9), box(21.4, 0.4, 0.9, slab, 0, 6.45, BZ - 0.3));
  const band = tex(2048, 64, () => {}); band.wrapS = RepeatWrapping; const bandB = tex(2048, 64, () => {}); bandB.wrapS = RepeatWrapping;
  const bands = [];
  const strip = (len, x, y, z, ry, rep) => { const m = ledMaterial(Math.round(len * 26), 11, band, bandB, { k: 1.0, rep }); const s = new Mesh(new PlaneGeometry(len, 0.4), m); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); bands.push([m, ry]); };
  strip(12.9, -X + 0.03, -0.21, -7.6, Math.PI / 2, 1); strip(12.9, X - 0.03, -0.21, -7.6, -Math.PI / 2, 1); strip(12.9, -X + 0.03, 4.19, -7.6, Math.PI / 2, 1); strip(12.9, X - 0.03, 4.19, -7.6, -Math.PI / 2, 1); strip(14.4, 0, -0.21, BZ + 0.02, 0, 1.1);
  const rail = (a, b, y) => { const L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5), ry = Math.atan2(-(b.z - a.z), b.x - a.x); const r = cyl(0.04, 0.04, L, M.steel, mid.x, y + 1.06, mid.z, 12); r.rotation.set(0, 0, Math.PI / 2); const w = new Group(); w.position.set(mid.x, y, mid.z); w.rotation.y = ry; r.position.set(0, 1.06, 0); w.add(r); const p = box(L, 0.92, 0.02, M.glass, 0, 0.5, 0); w.add(p); const n = Math.round(L / 1.6); for (let i = 0; i <= n; i++) w.add(cyl(0.022, 0.022, 1.06, M.steel, -L / 2 + (i / n) * L, 0.53, 0, 10)); g.add(w); };
  for (const y of [0, 4.4]) { rail(V(-X, 0, -1.1), V(-X, 0, BZ), y); rail(V(X, 0, -1.1), V(X, 0, BZ), y); } rail(V(-X, 0, BZ), V(X, 0, BZ), 0); rail(V(-10, 0, -1.05), V(10, 0, -1.05), 0);
  for (const x of [-X - 0.35, X + 0.35]) for (const z of [-1.4, BZ - 0.3]) { g.add(cyl(0.34, 0.34, 15, std('#f3eceb', 0.35), x, 2.6, z, 28)); for (const y of [LV + 0.1, 3.86]) g.add(cyl(0.4, 0.4, 0.14, M.brass, x, y, z, 28)); }

  // the big screen
  const BW = 11.6, BH = 3.9, BY = 3.95, CW = 1536, CH = 516;
  const mk = () => { const t = tex(CW, CH, () => {}); return t; }; const A = mk(), B = mk();
  const led = ledMaterial(264, 89, A, B, { k: 1.18 }), scr = new Mesh(new PlaneGeometry(BW, BH), led); scr.position.set(0, BY, BZ + 0.2); g.add(scr, box(BW + 0.34, BH + 0.34, 0.24, std('#2a2527', 0.5, 0.3), 0, BY, BZ + 0.06));
  const halo = new Mesh(new PlaneGeometry(BW * 2.1, BH * 3.0), new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0, map: tex(256, 128, (c, w, h) => { const q = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.5); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.45, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); halo.position.set(0, BY, BZ + 0.6); g.add(halo);

  // skylight at dusk, with strings of pearls hanging under it
  const sky = new Mesh(new PlaneGeometry(16, 18), new MeshBasicMaterial({ toneMapped: false, map: tex(8, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f39a72'); q.addColorStop(0.5, '#a9608a'); q.addColorStop(1, '#3f4d78'); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); sky.rotation.x = Math.PI / 2; sky.position.set(0, 10.4, -7); g.add(sky);
  for (let i = 0; i < 9; i++) g.add(box(0.12, 0.3, 18, slab, -8 + i * 2, 10.2, -7)); for (let i = 0; i < 8; i++) g.add(box(16, 0.2, 0.1, slab, 0, 10.2, -15 + i * 2.4)); g.add(box(3.4, 0.4, 26, slab, -9.4, 10.0, -7), box(3.4, 0.4, 26, slab, 9.4, 10.0, -7), box(22, 0.3, 7, slab, 0, 10.0, 5.4));
  const pearls = [], big = []; const strand = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const u = i / n; pearls.push({ p: [lerp(a.x, b.x, u), lerp(a.y, b.y, u) - sag * 4 * u * (1 - u), lerp(a.z, b.z, u)], s: 0.066 }); } };
  for (const [z, y, k] of [[-12.6, 9.0, 1.5], [-8.4, 7.5, 0.8]]) for (let i = 0; i < 4; i++) { const x0 = -7 + i * 3.5; for (const q of [1, 0.55]) strand(V(x0, y, z), V(x0 + 3.5, y, z), k * q, 30); }
  for (const [x, z, r] of [[-3.5, -9.4, 0.55], [3.5, -9.4, 0.55]]) for (let k = 0; k < 4; k++) { const q = r * (1 - k * 0.24), n = Math.round(q * 26); for (let i = 0; i < n; i++) { const a = i / n * 6.283; for (let d = 0; d < 6 + k * 3; d++) pearls.push({ p: [x + Math.cos(a) * q, 8.3 - d * 0.14 - k * 0.05, z + Math.sin(a) * q], s: 0.05 }); big.push({ p: [x + Math.cos(a) * q, 8.3 - (6 + k * 3) * 0.14 - k * 0.05, z + Math.sin(a) * q], s: 0.085 }); } }
  // cusped arches above the screen, open to the evening sky
  const arch = tex(2048, 640, (c, w, h) => { c.fillStyle = '#efe6e4'; c.fillRect(0, 0, w, h); const n = 7, W = w / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * W, r = W * 0.36; const cusp = (k) => { c.beginPath(); c.moveTo(x - r * k, h); c.lineTo(x - r * k, h * 0.52); const pts = [[-1, 0.52], [-0.86, 0.36], [-0.56, 0.24], [-0.24, 0.17], [0, 0.07], [0.24, 0.17], [0.56, 0.24], [0.86, 0.36], [1, 0.52]]; for (let j = 1; j < pts.length; j++) { const [ax, ay] = pts[j - 1], [bx, by] = pts[j]; c.quadraticCurveTo(x + (ax + bx) / 2 * r * k * 0.86, h * ((ay + by) / 2 + 0.045), x + bx * r * k, h * (by - (k - 1) * 0.1)); } c.lineTo(x + r * k, h); c.closePath(); }; c.fillStyle = '#d8c6c6'; cusp(1.16); c.fill(); const q = c.createLinearGradient(0, h * 0.05, 0, h); q.addColorStop(0, '#4c4f80'); q.addColorStop(0.45, '#b8638c'); q.addColorStop(1, '#ffb37a'); c.fillStyle = q; cusp(1); c.fill(); c.strokeStyle = 'rgba(255,244,240,.85)'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, h * 0.1); c.lineTo(x, h); c.moveTo(x - r, h * 0.56); c.lineTo(x + r, h * 0.56); c.stroke(); } });
  const am = std('#ffffff', 0.8, 0, { map: arch, emissiveMap: arch, emissive: '#ffffff', emissiveIntensity: 0.25 }), ap = new Mesh(new PlaneGeometry(13.9, 4.1), am); ap.position.set(0, 8.7, BZ - 0.38); g.add(ap);
  const pm = std('#fff4f2', 0.25, 0.05, { emissive: '#ffdcd2', emissiveIntensity: 0.25 }); g.add(inst(new SphereGeometry(1, low ? 6 : 10, low ? 5 : 8), pm, pearls.filter((_, i) => !low || i % 2), false), inst(new SphereGeometry(1, 12, 10), pm, big, false));
  const spots = [], lamp = std('#ffffff', 0.4, 0, { emissive: '#fff0d6', emissiveIntensity: 1.5 }); for (const y of [0, 4.4]) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) spots.push({ p: [s * 8.6, y - T - 0.03, -1.5 - k * 2.1], s: [0.13, 0.02, 0.13] }); for (let k = 0; k < 9; k++) spots.push({ p: [-6.4 + k * 1.6, 6.38, BZ - 1.2], s: [0.13, 0.02, 0.13] }); g.add(inst(new CylinderGeometry(1, 1, 1, 14), lamp, spots, false));

  // an escalator that never stops
  const eg = new Group(), a0 = V(0, LV, 0), len = 7.4, rise = 4.4; for (const s of [-0.55, 0.55]) { const p = new Shape(); p.moveTo(0, 0); p.lineTo(len, rise); p.lineTo(len, rise + 0.95); p.lineTo(0, 0.95); p.closePath(); const m = new Mesh(new ShapeGeometry(p), std('#cfe6e2', 0.1, 0, { transparent: true, opacity: 0.25, side: DoubleSide, depthWrite: false })); m.position.z = s; eg.add(m); eg.add(beam(V(0, 0.98, s), V(len, rise + 0.98, s), 0.045, std('#a59a9d', 0.5)), beam(V(0, 0, s), V(len, rise, s), 0.14, M.steel)); }
  const steps = inst(new BoxGeometry(0.44, 0.16, 1.0), std('#5a5557', 0.5, 0.5), Array.from({ length: 18 }, () => ({ p: [0, 0, 0] })), false); eg.add(steps); eg.position.set(-6.4, LV, -5.2); eg.rotation.y = 0.62; eg.position.copy(V(-5.6, LV, -4.6)); g.add(eg); void a0;

  // people minding their own business
  const far = []; const R = rng(5); for (let i = 0; i < 13; i++) far.push([-6.6 + i * 1.05 + R() * 0.5, 0, BZ - 0.55 - R() * 0.6, 1.05]); for (let i = 0; i < 6; i++) { far.push([-7.7 - R() * 0.7, 0, -3 - i * 1.7 - R(), 1.0], [7.7 + R() * 0.7, 0, -2.6 - i * 1.8 - R(), 1.0]); if (i % 2) far.push([-7.7, 4.4, -4 - i * 1.6, 1], [7.7, 4.4, -5 - i * 1.4, 1]); } for (let i = 0; i < 14; i++) far.push([-5.5 + R() * 11, LV, -4 - R() * 9, 1]);
  g.add(crowd(far));
  const kiosk = new Group(); kiosk.add(cyl(1.0, 1.0, 1, M.pink, 0, 0.5, 0, 28), cyl(1.05, 1.05, 0.08, M.gold, 0, 1.03, 0, 28), cyl(0.05, 0.05, 2.4, M.steel, 0, 1.2, 0)); const um = new Mesh(lathe([[1.6, 0], [1.1, 0.35], [0.4, 0.62], [0, 0.7]], 16), std('#ffd976', 0.7, 0, { side: DoubleSide, flatShading: true })); um.position.y = 2.2; kiosk.add(um); kiosk.position.set(3.6, LV, -6.4); g.add(kiosk);

  // the family, or the couple, at the rail
  const fam = new Group(), duo = new Group(); g.add(fam, duo);
  const amma = person({ kind: 'saree', h: 1.62, top: '#ffb21a', bot: '#0a7a63', trim: '#ffcf5e', hair: 'bun', skin: '#a06a48', bangles: 1, sleeve: 0.3, big: 1.1 });
  const dad = person({ kind: 'shirt', h: 1.76, top: '#eef2f4', bot: '#4a4550', hair: 'short', hairC: '#6d6668', skin: '#936041', sleeve: 0.6, big: 1.06 });
  const girl = person({ kind: 'kurta', h: 1.64, top: '#d9005f', bot: '#fff1f5', trim: '#ffcf5e', hair: 'plait', skin: '#a87350', sleeve: 1, dup: '#ffd976', big: 1.08 });
  const kid = person({ kind: 'shirt', h: 1.12, top: '#ff7a2f', bot: '#3f6f93', hair: 'short', skin: '#a06a48', sleeve: 0.3, big: 1.42 });
  const put = (p, G, x, z, ry) => { p.g.position.set(x, 0, z); p.g.rotation.y = Math.PI + ry; G.add(p.g); };
  put(dad, fam, -1.15, -0.45, -0.15); put(amma, fam, -0.32, -0.5, 0.05); put(kid, fam, 0.36, -0.62, 0.1); put(girl, fam, 1.12, -0.1, 0.42);
  const P = { rest: [-0.75, 0.12, -0.75, -0.75, 0.12, -0.75, 0.12, 0, 0.3, 0.3], cheeks: [-1.05, 0.42, -2.05, -1.05, 0.42, -2.05, -0.3, 0, 0.75, 0.75], cheer: [-2.75, 0.35, -0.35, -2.75, 0.35, -0.35, -0.25, 0.05, 0, 0], side: [-0.2, 0.1, -0.3, -0.6, 0.5, -0.9, 0, 0, 0.2, 0], point: [-0.4, 0.15, -0.5, -2.2, 0.1, -0.1, -0.22, 0, 0.2, 0], phone0: [-0.5, 0.1, -1.6, -0.55, 0.1, -1.6, 0.1, 0, 0.35, 0.35], phone1: [-1.35, 0.1, -0.7, -1.35, 0.1, -0.7, -0.12, 0, 0.45, 0.45], kneel: [-0.9, 0.05, -0.9, -0.95, 0.05, -0.9, -0.35, -0.42, 0.4, 0.4], heart: [-0.75, 0.2, -2.0, -0.75, 0.2, -2.0, 0.28, 0, 0.75, 0.75] };
  // she started filming early; nobody noticed
  const phone = new Group(), pt = tex(64, 128, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 128); }), pmat = new MeshBasicMaterial({ color: '#cfdcdd', toneMapped: false, map: pt }); phone.add(box(0.1, 0.19, 0.012, M.dark)); const ps = new Mesh(new PlaneGeometry(0.088, 0.175), pmat); ps.position.z = -0.008; ps.rotation.y = Math.PI; phone.add(ps); girl.body.add(phone);
  const he = person({ kind: 'kurta', h: 1.74, top: '#fff1f5', bot: '#4a4550', trim: '#ffcf5e', hair: 'short', skin: '#936041', sleeve: 1, big: 1.06 }), she = person({ kind: 'saree', h: 1.64, top: '#0a7a63', bot: '#d9005f', trim: '#ffcf5e', hair: 'long', skin: '#a87350', bangles: 1, sleeve: 0.3, big: 1.08 });
  put(he, duo, -0.62, -0.42, -0.1); put(she, duo, 0.3, -0.45, 0.08); const ring = new Group(); ring.add(box(0.07, 0.045, 0.07, M.pink), ball(0.02, std('#ffffff', 0.05, 0.2, { emissive: '#ffffff', emissiveIntensity: 0.8 }), 0, 0.045, 0, 10)); ring.position.set(0, 1.12, 0.5); he.body.add(ring);

  // confetti: marigold petals, pearls of paper, lac-pink squares
  const NC = low ? 130 : 340, conf = inst(new PlaneGeometry(0.085, 0.13), std('#ffffff', 0.6, 0, { side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), Array.from({ length: NC }, (_, i) => ({ p: [0, -50, 0], c: ['#d9005f', '#ffb21a', '#fff3f6', '#ffd976', '#19a184'][i % 5] })), false); g.add(conf);
  const cs = Array.from({ length: NC }, (_, i) => ({ x: (hash2(i, 1) - 0.5) * 13, z: -1.8 - hash2(i, 2) * 11 + (i % 7 === 0 ? 3 : 0), d: hash2(i, 3) * 5.5, v: 1.25 + hash2(i, 4) * 0.8, a: hash2(i, 5) * 6 }));

  const sun = new DirectionalLight('#ffffff', 0); sun.position.set(0, 5, -10); g.add(sun, sun.target); sun.target.position.set(0, 1.2, 0);
  const pl = new PointLight('#ffffff', 0, 16, 1.2); pl.position.set(0, 3.6, -5); g.add(pl);
  let sig = null, on = 0, mood = 0, prog = 1, joy = 0, fall = 99, cur = null;
  const paint = (t, o) => { const c = t.image, q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); if (o && o.on) wishCanvas(q, c.width, c.height, o); else shoeAd(q, c.width, c.height); t.needsUpdate = true; };
  const paintBand = (t, o) => { const c = t.image, q = c.getContext('2d'), w = c.width, h = c.height; const col0 = o && o.on ? WISH[o.occ] : ['#3a3f45', '', '#dfe9ea', '#dfe9ea', '#dfe9ea']; q.fillStyle = col0[0]; q.fillRect(0, 0, w, h); q.fillStyle = col0[3]; q.textBaseline = 'middle'; q.textAlign = 'left'; const s = o && o.on ? `${o.top}  ${o.name}` : 'Level 2   Shoes   Bangles   Food court on 4'; q.font = `700 44px ${LEDFONT[o?.lang] || LEDFONT.en}, "Rowdies", "Baloo Tammudu 2", "Baloo 2", "Noto Nastaliq Urdu", sans-serif`; const n = Math.max(1, Math.floor(w / (q.measureText(s).width + 110))), step = w / n; for (let i = 0; i < n; i++) { q.fillText(s, i * step + 40, h / 2 + 3, step - 60); q.beginPath(); q.arc(i * step + 14, h / 2, 9, 0, 7); q.fill(); } t.needsUpdate = true; };
  paint(A, null); paint(B, null); paintBand(band, null); paintBand(bandB, null);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.1, sun: [3, 9, 6], envI: 0.8,
    fit(camera, aspect) {
      const th = clamp(0.435 / aspect, 0.3, 0.62); camera.fov = MathUtils.radToDeg(2 * Math.atan(th)); camera.position.set(0.15, 1.95, 5.3);
      // keep the screen high and the people low in the frame
      camera.lookAt(0, 1.95 + 0.04 * 18 + (aspect < 1 ? 0.3 : 0), -13); camera.far = 80;
    },
    update(t, dt, v, still) {
      const s = el.dataset.wish;
      if (s !== sig) {
        const o = JSON.parse(s), was = cur; if (sig !== null) { paint(A, was); paintBand(band, was); } paint(B, o); paintBand(bandB, o); cur = o; prog = still ? 1 : 0; sig = s; if (o.on && (!was || !was.on || was.n !== o.n)) fall = 0; on = o.on ? 1 : 0;
        fam.visible = o.occ !== 'prop'; duo.visible = !fam.visible; const c = WISH[o.occ][0]; sun.color.set(c).lerp(col('#ffffff'), 0.25); pl.color.copy(sun.color); halo.material.color.set(c);
      }
      if (prog < 1) prog = Math.min(1, prog + dt / 1.15);
      mood = still ? on : ease(mood, on, dt, 3.2); joy = still ? on : ease(joy, prog > 0.55 ? on : 0, dt, 5); if (Math.abs(mood - on) < 0.002) mood = on; if (Math.abs(joy - on) < 0.002 && prog >= 1) joy = on;
      led.uniforms.p.value = prog; led.uniforms.t.value = t; led.uniforms.tw.value = still ? 0 : mood; bands.forEach(([m]) => { m.uniforms.p.value = prog; m.uniforms.t.value = t; m.uniforms.slide.value = still ? 0 : (t * 0.035) % 1; });
      v.hemi.intensity = lerp(1.0, 0.42, mood); v.key.intensity = lerp(1.15, 0.22, mood); v.scene.environmentIntensity = lerp(0.8, 0.34, mood); sm.forEach((m) => { m.emissiveIntensity = lerp(0.34, 0.16, mood); }); lamp.emissiveIntensity = lerp(1.5, 0.35, mood); pm.emissiveIntensity = lerp(0.2, 1.0, mood);
      sun.intensity = 2.4 * mood; pl.intensity = 26 * mood; halo.material.opacity = 0.34 * mood;
      const b = still ? 0 : Math.sin(t * 2.2), j = joy, hop = still ? 0 : Math.abs(Math.sin(t * 6.2)) * 0.09 * j;
      amma.set(mixPose(P.rest, P.cheeks, j)); amma.body.rotation.x = -0.05 * j + 0.008 * b; amma.head.rotation.y = still ? 0 : 0.12 * Math.sin(t * 0.7) * (1 - j);
      dad.set(mixPose(P.side, P.point, j)); dad.head.rotation.y = lerp(0.5, -0.1, j); kid.set(mixPose(P.rest, P.cheer, j)); kid.body.position.y += hop; if (!still) { kid.arms[0][0].rotation.z -= 0.15 * Math.sin(t * 9) * j; kid.arms[1][0].rotation.z += 0.15 * Math.sin(t * 9) * j; }
      girl.set(mixPose(P.phone0, P.phone1, j)); girl.head.rotation.y = lerp(0.25, 0, j); phone.position.set(0, lerp(1.12, 1.52, j), lerp(0.36, 0.56, j)); phone.rotation.set(lerp(0.7, 0.0, j), 0, Math.PI / 2 * j); pmat.color.set('#cfdcdd').lerp(col(WISH[cur.occ][0]).multiplyScalar(1.3), j);
      he.set(mixPose(P.rest, P.kneel, j)); he.g.rotation.y = Math.PI + lerp(-0.1, -1.45, j); he.g.position.x = lerp(-0.62, -0.95, j); ring.visible = j > 0.5; const [l, r] = he.legs; l[0].rotation.x = -1.5 * j; l[1].rotation.x = 1.5 * j; r[0].rotation.x = 0.05 * j; r[1].rotation.x = 1.6 * j;
      she.set(mixPose(P.rest, P.heart, j)); she.g.rotation.y = Math.PI + lerp(0.08, 1.2, j);
      if (fall < 9 && !still) { fall += dt; cs.forEach((c, i) => { const q = fall - c.d * 0.45 - 0.5, y = 10 - q * c.v * (1 + q * 0.08); tmp.position.set(c.x + Math.sin(t * 1.6 + c.a) * 0.3, q < 0 || y < LV ? -50 : y, c.z); tmp.rotation.set(t * 2.4 + c.a, c.a, t * 1.7 + c.a); tmp.updateMatrix(); conf.setMatrixAt(i, tmp.matrix); }); conf.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); }
      else if (still) { cs.forEach((c, i) => { tmp.position.set(c.x, on ? 0.2 + ((c.d * 1.7) % 8.6) : -50, c.z - 1); tmp.rotation.set(c.a, c.a * 2, c.a); tmp.updateMatrix(); conf.setMatrixAt(i, tmp.matrix); }); conf.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); }
      for (let i = 0; i < 18; i++) { const u = ((i + (still ? 0 : t * 1.1)) % 18) / 18; tmp.position.set(u * len, u * rise + 0.05, 0); tmp.updateMatrix(); steps.setMatrixAt(i, tmp.matrix); } steps.instanceMatrix.needsUpdate = true;
      return prog < 1 || mood !== on || joy !== on;
    },
  };
}
/* ---------- the drive: a small Hyderabad on a table, at dusk ---------- */

function cityView(M, el) {
  const g = new Group(), R = rng(11);
  const W = 17.4, D = 6.6;
  const land = std('#c39a78', 0.95), earth = std('#0a4a3f', 0.8);
  { const s = new Shape(), r = 0.5, w = W / 2, d = D / 2; s.moveTo(-w + r, -d); s.lineTo(w - r, -d); s.quadraticCurveTo(w, -d, w, -d + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(-w + r, d); s.quadraticCurveTo(-w, d, -w, d - r); s.lineTo(-w, -d + r); s.quadraticCurveTo(-w, -d, -w + r, -d);
    const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 }), [land, earth]); m.rotation.x = Math.PI / 2; m.position.y = -0.06; g.add(m); const e = m.clone(); e.material = [M.gold, M.gold]; e.scale.set(1.012, 1.03, 0.16); e.position.y = -0.42; g.add(e); }

  // the road, from home to the mall
  const pts = [[-7.7, 1.9], [-6.3, 1.75], [-5.0, 0.9], [-3.6, 1.15], [-2.0, 2.0], [-0.2, 2.1], [1.3, 1.5], [2.6, 0.65], [4.4, 0.45], [5.7, 1.1], [6.7, 1.65]].map(([x, z]) => V(x, 0.02, z));
  const road = new CatmullRomCurve3(pts, false, 'centripetal'), LEN = road.getLength();
  const deck = (u) => 0.02 + 0.3 * smooth(0.6, 0.665, u) * smooth(0.83, 0.765, u); // it climbs onto the bridge
  const at = (u, side, out) => { const p = road.getPointAt(clamp(u, 0, 1)), d = road.getTangentAt(clamp(u, 0, 1)); out.position.set(p.x - d.z * side, deck(u), p.z + d.x * side); const d2 = (deck(Math.min(1, u + 0.01)) - deck(Math.max(0, u - 0.01))) / (LEN * 0.02); out.rotation.set(0, Math.atan2(-d.z, d.x), 0); out.rotateZ(Math.atan(d2)); return out; };
  const ribbon = (half, y, mat, off = 0) => { const n = 160, pos = [], ix = []; for (let i = 0; i <= n; i++) { const u = i / n, p = road.getPointAt(u), d = road.getTangentAt(u); for (const s of [-1, 1]) pos.push(p.x - d.z * (off + s * half), deck(u) + y, p.z + d.x * (off + s * half)); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setIndex(ix); b.computeVertexNormals(); const m = new Mesh(b, mat); m.receiveShadow = true; g.add(m); };
  ribbon(0.38, -0.012, std('#cfc6bd', 0.9, 0, { side: DoubleSide })); ribbon(0.32, 0, std('#3b3a40', 0.9, 0, { side: DoubleSide }));
  const dash = []; for (let i = 0; i < 62; i++) { at((i + 0.5) / 62, 0, tmp); dash.push({ p: [tmp.position.x, tmp.position.y + 0.004, tmp.position.z], r: [0, tmp.rotation.y, 0], s: [0.13, 0.004, 0.018] }); } tmp.rotation.set(0, 0, 0); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffe9b8', 0.8), dash, false));

  // Charminar
  const lime = std('#ead9b8', 0.8), lime2 = std('#d8c199', 0.85), warm = std('#ffcf7a', 0.6, 0, { emissive: '#ffb04a', emissiveIntensity: 0.9 });
  const ch = new Group(), S = 0.62; { const f = new Shape(); f.moveTo(-S, 0); f.lineTo(-S, 1.35); f.lineTo(S, 1.35); f.lineTo(S, 0); f.lineTo(0.37, 0); f.lineTo(0.37, 0.5); f.quadraticCurveTo(0.35, 0.82, 0, 0.98); f.quadraticCurveTo(-0.35, 0.82, -0.37, 0.5); f.lineTo(-0.37, 0); f.closePath();
    const fg = new ExtrudeGeometry(f, { depth: 0.14, bevelEnabled: false, curveSegments: 10 }); for (let i = 0; i < 4; i++) { const q = new Group(); const m = new Mesh(fg, lime); m.position.z = S - 0.14; q.add(m); q.rotation.y = i * Math.PI / 2; ch.add(q); const a = []; for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) a.push({ p: [-0.45 + k * 0.15, 1.44 + r * 0.17, S + 0.012], s: [0.045, r ? 0.05 : 0.06, 0.01] }); const w = inst(new CylinderGeometry(1, 1, 1, 10), warm, a.map((o) => ({ p: o.p, s: [o.s[0], 0.02, o.s[1]], r: [Math.PI / 2, 0, 0] })), false); q.add(w); const c = cyl(0.09, 0.09, 0.02, M.white, 0, 1.17, S + 0.01, 20); c.rotation.x = Math.PI / 2; q.add(c); }
    ch.add(box(S * 2 + 0.06, 0.05, S * 2 + 0.06, lime2, 0, 1.36, 0), box(S * 2, 0.34, S * 2, lime, 0, 1.54, 0), box(S * 2 + 0.08, 0.05, S * 2 + 0.08, lime2, 0, 1.73, 0), box(S * 1.9, 0.02, S * 1.9, lime2, 0, 0.99, 0));
    const mn = lathe([[0.14, 0], [0.135, 0.5], [0.13, 1.0], [0.125, 1.32], [0.17, 1.36], [0.17, 1.42], [0.115, 1.44], [0.11, 1.85], [0.155, 1.9], [0.155, 1.95], [0.1, 1.97], [0.095, 2.25], [0.14, 2.3], [0.14, 2.34], [0.085, 2.37], [0.08, 2.52], [0.11, 2.55], [0.075, 2.58], [0.105, 2.66], [0.095, 2.75], [0.045, 2.84], [0.012, 2.9], [0.01, 3.02], [0, 3.03]], 18);
    for (const x of [-S, S]) for (const z of [-S, S]) { const m = new Mesh(mn, lime); m.position.set(x, 0, z); ch.add(m); for (const y of [1.6, 2.1]) { const b = cyl(0.118, 0.118, 0.12, warm, x, y, z, 10); b.scale.setScalar(0.99); ch.add(b); } } ch.position.set(-4.75, 0, -0.72); ch.rotation.y = 0.35; ch.scale.setScalar(0.92); g.add(ch); g.add(cyl(1.25, 1.3, 0.04, std('#c9bda9', 0.9), -4.75, 0.0, -0.72, 40)); }
  // Laad Bazaar stalls beside it
  for (let i = 0; i < 6; i++) { const a = 2.6 + i * 0.42, x = -4.75 + Math.cos(a) * 1.62, z = -0.72 - Math.abs(Math.sin(a)) * 1.35; const s = new Group(), cl = ['#d9005f', '#ffb21a', '#19a184'][i % 3]; s.add(box(0.36, 0.22, 0.24, M.wood, 0, 0.11, 0)); const tp = box(0.44, 0.025, 0.36, std(cl, 0.7), 0, 0.42, 0.04); tp.rotation.x = 0.22; s.add(tp, box(0.02, 0.4, 0.02, M.dark, -0.18, 0.2, -0.1), box(0.02, 0.4, 0.02, M.dark, 0.18, 0.2, -0.1)); const bn = []; for (let k = 0; k < 8; k++) bn.push({ p: [-0.14 + (k % 4) * 0.093, 0.26, -0.05 + ((k / 4) | 0) * 0.1], s: 0.034, r: [Math.PI / 2, 0, 0], c: ['#d9005f', '#ffb21a', '#19a184', '#ffffff'][(k + i) % 4] }); s.add(inst(new TorusGeometry(1, 0.3, 6, 14), std('#ffffff', 0.3, 0.2), bn, false)); s.position.set(x, 0, z); g.add(s); }

  // houses: every town block is a few boxes with lit windows
  const winT = (c1, seed) => { const t = tex(128, 128, (c) => { c.fillStyle = c1; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const on = hash2(i + seed, j) > 0.42; c.fillStyle = on ? ['#ffd98a', '#ffe9bd', '#ffc36b'][(hash2(j, i + seed) * 3) | 0] : 'rgba(40,50,60,.55)'; c.fillRect(8 + i * 31, 8 + j * 31, 17, 19); } }); const e = tex(128, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (hash2(i + seed, j) > 0.42) { c.fillStyle = '#ffc97a'; c.fillRect(8 + i * 31, 8 + j * 31, 17, 19); } }); return std('#ffffff', 0.8, 0, { map: t, emissiveMap: e, emissive: '#ffffff', emissiveIntensity: 0.85 }); };
  const hm = ['#e8c8a4', '#d99a86', '#b9cbb8', '#efe2c6', '#a9bccb'].map((c, i) => winT(c, i * 7 + 1)), roof = std('#c9b7a6', 0.9);
  const house = (x, z, w, h, d, i, ry = 0) => { const q = new Group(); const b = new Mesh(new BoxGeometry(w, h, d), [hm[i % 5], hm[i % 5], roof, roof, hm[i % 5], hm[i % 5]]); b.position.y = h / 2; q.add(b, box(w + 0.05, 0.05, d + 0.05, roof, 0, h + 0.02, 0)); if (i % 2) q.add(cyl(0.07, 0.07, 0.12, M.dark, w * 0.2, h + 0.12, -d * 0.2, 12)); q.position.set(x, 0, z); q.rotation.y = ry; g.add(q); };
  [[-7.9, 0.5, 0.7, 0.9, 0.6], [-7.0, 0.35, 0.6, 0.65, 0.6], [-7.6, -0.6, 0.8, 0.75, 0.7], [-6.6, -0.75, 0.6, 1.05, 0.6], [-7.7, -1.8, 0.8, 1.1, 0.7], [-6.6, -2.0, 0.7, 0.7, 0.7], [-5.6, -2.6, 0.7, 0.85, 0.5], [-3.6, -2.6, 0.7, 0.75, 0.5], [-3.2, -1.7, 0.5, 0.6, 0.5], [-6.9, 2.75, 0.7, 0.6, 0.45], [-5.5, 2.6, 0.7, 0.8, 0.5], [-4.4, 2.7, 0.6, 0.55, 0.5], [2.0, 2.75, 0.7, 0.7, 0.5], [3.3, 2.7, 0.6, 1.0, 0.5], [4.4, 2.5, 0.7, 0.8, 0.6], [5.2, 2.75, 0.5, 0.6, 0.45]].forEach(([x, z, w, h, d], i) => house(x, z, w, h, d, i, (hash2(i, 3) - 0.5) * 0.2));
  // home, with the one lit door
  const home = new Group(); home.add(box(0.8, 0.78, 0.6, std('#ffd976', 0.75), 0, 0.39, 0), box(0.9, 0.06, 0.7, std('#d9005f', 0.6), 0, 0.8, 0), box(0.18, 0.36, 0.02, warm, 0, 0.18, 0.305), box(0.14, 0.14, 0.02, warm, -0.25, 0.5, 0.305), box(0.14, 0.14, 0.02, warm, 0.25, 0.5, 0.305)); home.position.set(-7.75, 0, 1.25); g.add(home);

  // Hussain Sagar and the promenade that lights up like a necklace
  const water = std('#2f6f86', 0.12, 0.25); const lake = new Mesh(CircleGeo(1), water); lake.rotation.x = -Math.PI / 2; lake.scale.set(2.05, 1.5, 1); lake.position.set(-0.75, 0.012, -0.75); g.add(lake); const shore = new Mesh(CircleGeo(1), std('#cfc6bd', 0.9)); shore.rotation.x = -Math.PI / 2; shore.scale.set(2.2, 1.65, 1); shore.position.set(-0.75, 0.006, -0.75); g.add(shore);
  const neck = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; neck.push({ p: [-0.75 + Math.cos(a) * 2.13, 0.2, -0.75 + Math.sin(a) * 1.58], s: 0.036 }); } const nm = std('#ffffff', 0.4, 0, { emissive: '#ffe6b0', emissiveIntensity: 1.7 }); g.add(inst(new SphereGeometry(1, 8, 6), nm, neck, false), inst(new CylinderGeometry(0.008, 0.008, 0.2, 5), M.dark, neck.map((o) => ({ p: [o.p[0], 0.1, o.p[2]] })), false));
  // the standing Buddha on his rock in the middle of the lake
  const bu = new Group(), st = std('#f1ece4', 0.7); bu.add(cyl(0.34, 0.4, 0.1, std('#b7a998', 0.9), 0, 0.05, 0, 24), cyl(0.2, 0.24, 0.14, st, 0, 0.17, 0, 20)); const rb = new Mesh(lathe([[0.15, 0], [0.13, 0.2], [0.125, 0.45], [0.15, 0.7], [0.145, 0.8], [0.06, 0.88], [0.04, 0.92]], 24), st); rb.scale.z = 0.72; rb.position.y = 0.24; bu.add(rb, ball(0.075, st, 0, 1.22, 0, 16), ball(0.032, st, 0, 1.3, 0, 10), beam(V(0.14, 1.02, 0), V(0.18, 0.86, 0.06), 0.032, st), beam(V(0.18, 0.86, 0.06), V(0.13, 1.0, 0.12), 0.028, st), beam(V(-0.14, 1.02, 0), V(-0.17, 0.72, 0.03), 0.032, st)); bu.position.set(-0.85, 0, -0.85); bu.rotation.y = 0.15; g.add(bu);
  const boats = [0, 1].map((i) => { const b = new Group(); const hull = ball(0.12, M.white, 0, 0.03, 0, 12); hull.scale.set(1.5, 0.4, 0.7); b.add(hull, box(0.16, 0.06, 0.1, i ? M.pink : M.gold, 0, 0.09, 0)); g.add(b); return b; });

  // granite boulders, balanced the way only the Deccan does it
  const bl = [], bg = blobGeo(3, 0.22, 4, 0.55, 0.25); const heap = (x, z, k) => { [[0, 0.2, 0, 0.42], [0.42, 0.16, 0.1, 0.3], [-0.38, 0.15, 0.12, 0.28], [0.1, 0.62, 0, 0.3], [0.05, 0.98, 0.02, 0.2], [-0.2, 0.12, 0.42, 0.18]].forEach(([a, y, b, s], i) => bl.push({ p: [x + a * k, y * k, z + b * k], s: [s * k * 1.15, s * k * 0.86, s * k], r: [hash2(i, x), hash2(i, z) * 6, 0.2], c: tint('#b9a797', 0.12, R) })); }; heap(2.1, -2.35, 1.15); heap(-2.3, 2.95, 0.55); heap(0.9, 2.85, 0.6); heap(7.9, -2.4, 0.95); heap(2.3, 1.95, 0.4); g.add(inst(bg, M.vc, bl));

  // the cable bridge over the second lake
  const l2 = new Mesh(CircleGeo(1), water); l2.rotation.x = -Math.PI / 2; l2.scale.set(1.15, 1.9, 1); l2.position.set(3.45, 0.012, -0.55); g.add(l2);
  const blue = std('#bfe6ff', 0.3, 0, { emissive: '#4fb4ff', emissiveIntensity: 1.3 }), pyl = std('#f1f3f5', 0.4), P1 = [3.05, 3.95]; for (const x of P1) { const u0 = (() => { let b = 0, bd = 9; for (let i = 0; i <= 200; i++) { const p = road.getPointAt(i / 200); if (Math.abs(p.x - x) < bd) { bd = Math.abs(p.x - x); b = i / 200; } } return b; })(); at(u0, 0, tmp); const base = tmp.position.clone(); tmp.rotation.set(0, 0, 0); for (const s of [-1, 1]) g.add(beam(V(base.x, 0, base.z + s * 0.46), V(base.x, 1.95, base.z + s * 0.1), 0.045, pyl)); g.add(beam(V(base.x, 1.9, base.z), V(base.x, 2.25, base.z), 0.06, pyl)); for (let k = 1; k <= 6; k++) for (const dir of [-1, 1]) for (const s of [-1, 1]) { const u = clamp(u0 + dir * k * 0.0108, 0, 1); at(u, s * 0.37, tmp); g.add(beam(V(base.x, 2.2 - k * 0.12, base.z + s * 0.06), tmp.position.clone(), 0.008, blue, 4)); tmp.rotation.set(0, 0, 0); } }

  // glass towers on the far side
  const tw = (c, n) => { const t = tex(128, 256, (q) => { q.fillStyle = c; q.fillRect(0, 0, 128, 256); for (let j = 0; j < n; j++) for (let i = 0; i < 8; i++) { const v = hash2(i + n, j); q.fillStyle = v > 0.45 ? `rgba(255,${216 + v * 30},${150 + v * 60},.95)` : 'rgba(20,40,60,.35)'; q.fillRect(4 + i * 15.6, 4 + j * (256 / n), 12, 256 / n - 4); } }); return std('#ffffff', 0.25, 0.25, { map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.55 }); };
  [[5.0, -2.2, 0.75, 2.5, 0.7, '#466a86'], [5.95, -2.5, 0.65, 3.3, 0.65, '#3c5f70'], [6.85, -2.2, 0.8, 2.1, 0.7, '#5a6f8e'], [5.4, -1.1, 0.6, 1.6, 0.6, '#4f7d86'], [7.8, -1.2, 0.6, 1.9, 0.6, '#466a86']].forEach(([x, z, w, h, d, c], i) => { const b = new Mesh(new BoxGeometry(w, h, d), tw(c, 12 + i * 2)); b.position.set(x, h / 2, z); b.rotation.y = 0.1 * (i - 2); g.add(b); g.add(cyl(0.012, 0.012, 0.4, M.steel, x, h + 0.2, z, 6)); });

  // Irani cafe with a cup on the roof
  const caf = new Group(); caf.add(box(0.95, 0.55, 0.6, std('#f3e2c2', 0.8), 0, 0.28, 0), box(0.8, 0.34, 0.02, warm, 0, 0.22, 0.305)); const cs = new Mesh(new PlaneGeometry(0.95, 0.22), std('#ffffff', 0.9, 0, { map: tex(512, 118, (c) => { c.fillStyle = '#7a2f1d'; c.fillRect(0, 0, 512, 118); c.fillStyle = '#ffe9c4'; c.font = `700 78px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Irani Chai', 256, 64); }) })); cs.position.set(0, 0.6, 0.33); caf.add(cs); caf.add(new Mesh(lathe([[0, 0], [0.13, 0], [0.17, 0.04], [0.22, 0.2], [0.23, 0.26], [0.205, 0.26], [0.18, 0.12], [0, 0.1]], 28), M.white)); caf.children[3].position.set(0, 0.78, -0.02); caf.add(cyl(0.2, 0.18, 0.02, std('#b0682f', 0.35), 0, 0.99, -0.02, 24), cyl(0.3, 0.3, 0.02, M.white, 0, 0.77, -0.02, 28)); const hd = new Mesh(new TorusGeometry(0.07, 0.022, 8, 18), M.white); hd.position.set(0.25, 0.92, -0.02); caf.add(hd); caf.position.set(-0.9, 0, 1.42); g.add(caf);

  // metro on its viaduct along the back
  const mz = -2.86; for (let i = 0; i < 9; i++) { const x = -8 + i * 2; g.add(cyl(0.07, 0.09, 0.62, std('#cfcac6', 0.8), x, 0.31, mz, 12)); } g.add(box(W - 0.3, 0.09, 0.3, std('#ded8d3', 0.8), 0, 0.66, mz)); const train = new Group(); for (let i = 0; i < 3; i++) { train.add(box(0.95, 0.24, 0.2, std('#e9eef0', 0.3, 0.3), i * 1.0, 0.84, 0), box(0.86, 0.08, 0.21, std('#3b5560', 0.2, 0.2, { emissive: '#ffe9b8', emissiveIntensity: 0.7 }), i * 1.0, 0.88, 0), box(0.95, 0.035, 0.212, std('#19a184', 0.4), i * 1.0, 0.77, 0)); } train.position.z = mz; g.add(train);

  // the mall, whose screen changes at the end
  const mall = new Group(), mw = std('#f3eceb', 0.5); mall.add(box(1.9, 1.0, 0.95, mw, 0, 0.5, 0), box(1.96, 0.05, 1.0, M.brass, 0, 1.02, 0)); const dm = new Mesh(new SphereGeometry(0.42, 28, 12, 0, 6.3, 0, Math.PI / 2), std('#bfe0da', 0.1, 0.1, { transparent: true, opacity: 0.75, emissive: '#ffd9a0', emissiveIntensity: 0.35 })); dm.position.y = 1.03; dm.scale.y = 0.75; mall.add(dm); mall.add(box(0.6, 0.36, 0.03, warm, 0, 0.18, 0.48), box(1.5, 0.04, 0.12, M.pink, 0, 0.4, 0.5));
  const ta = tex(512, 170, (c, w, h) => shoeAd(c, w, h)), tb = tex(512, 170, (c, w, h) => wishCanvas(c, w, h, { occ: 'bday', top: 'Happy Birthday', name: 'Amma', lang: 'en' })); const lm = ledMaterial(160, 53, ta, tb, { k: 1.2 }); lm.uniforms.p.value = 0; const ls = new Mesh(new PlaneGeometry(1.62, 0.54), lm); ls.position.set(0, 0.7, 0.485); mall.add(ls, box(1.7, 0.6, 0.02, M.dark, 0, 0.7, 0.472)); mall.position.set(7.25, 0, 0.42); mall.rotation.y = -0.22; g.add(mall); const glow = new PointLight('#ff4f9a', 0, 4, 1.4); glow.position.set(7.1, 0.9, 1.7); g.add(glow);

  // trees
  const lf = [], tk = []; for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 16.4, z = (R() - 0.5) * 5.9; let ok = true; for (let k = 0; k <= 60; k++) { const p = pts[0]; void p; const q = road.getPointAt(k / 60); if (Math.hypot(q.x - x, q.z - z) < 0.55) { ok = false; break; } } if (!ok || Math.hypot((x + 0.75) / 2.35, (z + 0.75) / 1.8) < 1 || Math.hypot((x - 3.45) / 1.3, (z + 0.55) / 2.05) < 1 || Math.hypot(x + 4.75, z + 0.72) < 1.9 || (x > 5.9 && z > -0.3 && z < 1.1) || z < -2.5 || (Math.abs(x + 0.9) < 0.8 && Math.abs(z - 1.42) < 0.6) || (x < -6.2 && z > -2.4 && z < 1.6) || (x > 4.4 && z < -0.8 && z > -2.9)) continue; const s = 0.13 + R() * 0.1; tk.push({ p: [x, s, z], s: [1, s * 2, 1] }); for (let k = 0; k < 3; k++) lf.push({ p: [x + (R() - 0.5) * s, s * 2.1 + k * s * 0.4, z + (R() - 0.5) * s], s: s * (1.05 - k * 0.18), c: tint('#3f8a55', 0.16, R) }); } g.add(inst(blobGeo(2, 0.4, 3, 0.5), M.vc, lf), inst(new CylinderGeometry(0.02, 0.03, 1, 6), M.wood, tk, false));
  shade(g);

  // cars: theirs is orange, ours is the pink van
  const car = (c, van) => { const q = new Group(), m = std(c, 0.35, 0.1), gl = std('#22333a', 0.1, 0.3); q.add(box(van ? 0.5 : 0.42, van ? 0.17 : 0.1, 0.2, m, 0, van ? 0.17 : 0.12, 0)); if (van) q.add(box(0.16, 0.1, 0.19, gl, 0.18, 0.2, 0), box(0.52, 0.03, 0.205, M.gold, 0, 0.13, 0)); else { const cab = box(0.24, 0.09, 0.175, gl, -0.02, 0.21, 0); q.add(cab, box(0.2, 0.02, 0.17, m, -0.02, 0.262, 0)); } const w = []; for (const x of [-0.13, 0.14]) for (const z of [-0.095, 0.095]) w.push({ p: [x, 0.05, z], r: [Math.PI / 2, 0, 0] }); q.add(inst(new CylinderGeometry(0.05, 0.05, 0.03, 14), M.dark, w, false)); const hl = std('#fff6d8', 0.4, 0, { emissive: '#fff0c0', emissiveIntensity: 1.8 }); q.add(ball(0.018, hl, van ? 0.25 : 0.21, 0.13, 0.065, 8), ball(0.018, hl, van ? 0.25 : 0.21, 0.13, -0.065, 8)); g.add(q); return q; };
  const them = car('#ff7a2f'), us = car('#d9005f', true); them.scale.setScalar(1.5); us.scale.setScalar(1.5);
  const pin = (c) => { const q = new Group(), m = new MeshBasicMaterial({ color: c, toneMapped: false }); const cn = new Mesh(new ConeGeometry(0.11, 0.22, 20), m); cn.rotation.x = Math.PI; cn.position.y = 0.11; q.add(cn, ball(0.15, m, 0, 0.3, 0, 18)); q.children[1].scale.y = 0.95; q.add(ball(0.06, new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), 0, 0.3, 0.11, 12)); g.add(q); return q; };
  const p1 = pin('#ff7a2f'), p2 = pin('#ff3d8e');
  const other = ['#e9eef0', '#3f6f93', '#19a184', '#f7c62f', '#8c8f96', '#f7c62f'].map((c, i) => { const q = car(c); q.scale.setScalar(1.15); return [q, i / 6 + 0.05, i % 2 ? -1 : 1]; });
  let u = null, lit = 0, look = null, asp = 2;
  const cam = (camera, x) => { const k = clamp(asp / 2.5, 0, 1), fov = 24; camera.fov = fov; const tan = Math.tan(MathUtils.degToRad(fov / 2)), half = lerp(2.75, 8.9, smooth(0.35, 1, k)), d = half / (tan * asp) + 2.2, lim = Math.max(0, 8.6 - half); const cx = clamp(x, -lim, lim); camera.position.set(cx, 0.35 + d * 0.5, 0.1 + d * 0.866); camera.lookAt(cx, 0.55, 0.1); };
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.14, sun: [-7, 5, 4.5], cast: 9.5, envI: 0.55,
    fit(camera, aspect) { asp = aspect; cam(camera, look ?? -7); },
    update(t, dt, v, still) {
      const go = clamp(+el.dataset.t || 0, 0, 1); if (u === null || still) u = go; else u += clamp(go - u, -dt * 0.5, dt * 0.5); if (Math.abs(u - go) < 0.0005) u = go;
      v.hemi.intensity = 0.7; v.key.intensity = 1.5; v.key.color.set('#ffc49a');
      // we leave earlier and are parked behind the mall long before they arrive
      const a = clamp(u / 0.96, 0, 1) * 0.985, b = clamp(0.2 + u * 1.75, 0, 0.885); at(a, 0.14, them); at(b, 0.14 + 0.34 * smooth(0.83, 0.885, b), us); const bob = still ? 0 : Math.sin(t * 2.6) * 0.03;
      p1.position.set(them.position.x, them.position.y + 0.5 + bob, them.position.z); p2.position.set(us.position.x, us.position.y + 0.56 - bob, us.position.z);
      other.forEach(([q, o, s]) => { const w = (o + (still ? 0 : t * 0.018)) % 1; at(s > 0 ? w : 1 - w, 0.14, q); if (s < 0) { at(1 - w, -0.14, q); q.rotateY(Math.PI); } q.visible = Math.abs((s > 0 ? w : 1 - w) - a) > 0.035 || s < 0; });
      train.position.x = still ? 1.5 : ((t * 1.1 + 6) % 24) - 13; train.visible = train.position.x > -8.3 && train.position.x < 5.9; boats.forEach((o, i) => { const w = (still ? 0 : t * 0.08) + i * 2.6; o.position.set(-0.75 + Math.cos(w) * 1.35, 0.01, -0.75 + Math.sin(w) * 0.95); o.rotation.y = -w - Math.PI / 2; });
      const L = u > 0.965 ? 1 : 0; lit = still ? L : ease(lit, L, dt, 3); if (Math.abs(lit - L) < 0.01) lit = L; lm.uniforms.p.value = lit; glow.intensity = 9 * lit;
      const want = lerp(-7, 7.2, u); look = look === null || still ? want : ease(look, want, dt, 3.5); cam(v.camera, look); v.camera.updateProjectionMatrix();
      return u !== go || lit !== L || Math.abs(look - want) > 0.01;
    },
  };
}
/* ---------- the gift box: four walls fall open on a small room ---------- */

function foilLetters(text, h, c1, c2, M) {
  // big foil letters: a stack of outlines gives them a round, balloon edge
  const w = 1024, t = (fill, grow) => tex(w, 256, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 220; g.font = `700 ${fs}px ${FACE}`; while (g.measureText(text).width > w - 70) { fs -= 6; g.font = `700 ${fs}px ${FACE}`; } g.lineJoin = 'round'; g.letterSpacing = '8px'; g.lineWidth = grow; g.strokeStyle = g.fillStyle = fill; g.strokeText(text, w / 2, 136); g.fillText(text, w / 2, 136); });
  const G = new Group(), a = t(c2, 16), b = t(c1, 1), geo = new PlaneGeometry(h * 4, h);
  for (let i = 0; i < 7; i++) { const m = new Mesh(geo, new MeshStandardMaterial({ map: i < 5 ? a : b, transparent: true, alphaTest: 0.5, roughness: 0.3, side: DoubleSide })); m.position.z = i * 0.012; G.add(m); } void M; return G;
}
function balloons(list) {
  const geo = lathe([[0, -0.62], [0.05, -0.6], [0.03, -0.55], [0.12, -0.46], [0.3, -0.25], [0.42, 0.02], [0.4, 0.25], [0.26, 0.45], [0.1, 0.52], [0, 0.53]], 20);
  return inst(geo, std('#ffffff', 0.16, 0.05), list);
}
const petalsOn = (n, r0, r1, y, cols, seed, sx = 1) => { const R = rng(seed); return inst(new SphereGeometry(1, 6, 5), std('#ffffff', 0.7), Array.from({ length: n }, () => { const a = R() * 6.283, q = lerp(r0, r1, Math.sqrt(R())); return { p: [Math.cos(a) * q * sx, y, Math.sin(a) * q], s: [0.035, 0.008, 0.026], r: [0, R() * 6, 0], c: cols[(R() * cols.length) | 0] }; }), false); };
function cakeSmall(M, c = '#fff3f6', t = '#d9005f') {
  const g = new Group(); g.add(cyl(0.2, 0.2, 0.02, M.brass, 0, 0.01, 0, 28), cyl(0.165, 0.165, 0.13, std(c, 0.4), 0, 0.085, 0, 30), cyl(0.115, 0.115, 0.11, std(t, 0.4), 0, 0.2, 0, 28)); const p = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; p.push({ p: [Math.cos(a) * 0.165, 0.15, Math.sin(a) * 0.165], s: 0.016 }); } g.add(inst(new SphereGeometry(1, 8, 6), M.pearl, p, false)); g.add(cyl(0.01, 0.01, 0.09, M.gold, 0, 0.3, 0, 8)); const f = ball(0.018, new MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }), 0, 0.365, 0, 10); f.scale.y = 1.7; g.add(f); return g;
}

function setTheatre(M) {
  const g = new Group(), vel = std('#7d1030', 0.85), dark = std('#2b2230', 0.9);
  const scr = new Mesh(new PlaneGeometry(1.75, 0.82), new MeshBasicMaterial({ toneMapped: false, map: tex(1024, 480, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#ff8a5c'); q.addColorStop(1, '#d9005f'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(hash2(i, 1) * w, hash2(i, 2) * h, 20 + hash2(i, 3) * 60, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 92px ${FACE}`; c.fillText('25 years', w / 2, 210); c.font = `700 70px ${FACE}`; c.fillStyle = '#ffe9a8'; c.fillText('and one more film', w / 2, 320); }) })); scr.position.set(0, 0.98, -0.93); g.add(scr, box(1.9, 0.95, 0.04, dark, 0, 0.98, -0.96), box(2.2, 1.7, 0.05, vel, 0, 0.85, -1.0));
  const fold = []; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) fold.push({ p: [s * (0.98 + i * 0.045), 0.85, -0.88 + (i % 2) * 0.035], s: [0.034, 1.68, 0.034] }); g.add(inst(new CylinderGeometry(1, 1, 1, 10), vel, fold));
  const sofa = new Group(), sf = std('#0a7a63', 0.8); sofa.add(box(1.05, 0.2, 0.5, sf, 0, 0.2, 0), box(1.05, 0.42, 0.14, sf, 0, 0.38, 0.27), box(0.13, 0.32, 0.52, sf, -0.55, 0.28, 0), box(0.13, 0.32, 0.52, sf, 0.55, 0.28, 0)); for (const x of [-0.24, 0.24]) { const c = ball(0.17, std(x < 0 ? '#ffb21a' : '#ff8fb0', 0.8), x, 0.4, 0.12, 14); c.scale.set(1, 0.8, 0.45); sofa.add(c); } sofa.position.set(0, 0, 0.42); g.add(sofa);
  // the two of them, who came for a film
  const a = person({ kind: 'saree', h: 1.06, top: '#ffb21a', bot: '#d9005f', trim: '#ffcf5e', hair: 'bun', hairC: '#4a4346', skin: '#a06a48', sleeve: 0.3, big: 1.15 }), b = person({ kind: 'shirt', h: 1.12, top: '#fff3f6', bot: '#4a4550', hair: 'short', hairC: '#8b8688', skin: '#936041', big: 1.12 }); a.g.position.set(-0.2, -0.17, 0.36); b.g.position.set(0.2, -0.2, 0.36); a.g.rotation.y = b.g.rotation.y = Math.PI; a.set([-0.5, 0, -0.8, -0.5, 0, -0.8, 0, 0, 0, 0]); b.set([-0.5, 0, -0.8, -0.5, 0, -0.8, 0, 0, 0, 0]); a.head.rotation.z = -0.22; b.head.rotation.z = 0.2; g.add(a.g, b.g);
  const tb = new Group(); tb.add(cyl(0.22, 0.22, 0.03, M.brass, 0, 0.26, 0, 26), cyl(0.02, 0.02, 0.26, M.brass, 0, 0.13, 0)); const pc = new Mesh(lathe([[0.05, 0], [0.075, 0.13]], 18), std('#ffffff', 0.7, 0, { side: DoubleSide, map: tex(64, 16, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#d9005f'; c.fillRect(i * 8, 0, 8, 16); } }) })); pc.position.set(0.09, 0.275, 0); tb.add(pc); const pop = []; for (let i = 0; i < 16; i++) pop.push({ p: [0.09 + (hash2(i, 1) - 0.5) * 0.1, 0.41 + hash2(i, 2) * 0.03, (hash2(i, 3) - 0.5) * 0.1], s: 0.02 }); tb.add(inst(blobGeo(1, 0.5, 2, 0.8), std('#fff3cf', 0.8), pop)); const k = cakeSmall(M); k.scale.setScalar(0.55); k.position.set(-0.08, 0.275, 0.02); tb.add(k); tb.position.set(0, 0, -0.22); g.add(tb);
  g.add(petalsOn(110, 0.3, 0.95, 0.01, ['#d9005f', '#ff8fb0', '#b30047'], 3));
  g.add(balloons([[-0.85, 1.05, -0.1, '#d9005f'], [-0.98, 0.72, 0.1, '#ffb21a'], [-0.72, 0.78, 0.18, '#fff3f6'], [0.86, 1.0, -0.05, '#ffb21a'], [0.98, 0.7, 0.12, '#d9005f'], [0.74, 0.74, 0.2, '#19a184']].map(([x, y, z, c]) => ({ p: [x, y, z], s: 0.32, c })))); for (const x of [-0.85, 0.85]) g.add(cyl(0.004, 0.004, 0.6, M.white, x, 0.4, 0.05, 5)); return g;
}
function setHome(M) {
  const g = new Group(), wall = std('#bfe0d5', 0.85); g.add(box(2.1, 1.7, 0.05, wall, 0, 0.85, -0.95), box(0.05, 1.7, 0.9, wall, -1.03, 0.85, -0.5)); g.add(box(0.62, 1.2, 0.05, M.wood, 0.62, 0.6, -0.91), ball(0.03, M.brass, 0.4, 0.6, -0.87, 12)); const mat = box(0.6, 0.015, 0.3, std('#d9005f', 0.95), 0.62, 0.01, -0.66); g.add(mat);
  const b = [], R = rng(12), cl = ['#d9005f', '#ff8fb0', '#fff3f6', '#ffb21a', '#ffd976']; for (let i = 0; i < 46; i++) { const a = Math.PI * (1.02 - i / 45 * 1.0), r = 0.74 + (R() - 0.5) * 0.12; b.push({ p: [-0.28 + Math.cos(a) * r, 0.42 + Math.sin(a) * r * 1.2, -0.72 + (R() - 0.5) * 0.2], s: 0.17 + R() * 0.15, r: [R(), R() * 3, R()], c: cl[(R() * 5) | 0] }); } g.add(balloons(b));
  const L = foilLetters('Mummy', 0.27, '#ffe9a8', '#d98a12', M); L.position.set(-0.28, 0.88, -0.62); g.add(L); const T = new Group(); T.add(box(0.85, 0.05, 0.45, M.white, 0, 0.42, 0)); const cloth = new Mesh(grid2(0.85, 0.45, 0.38), std('#d9005f', 0.8, 0, { side: DoubleSide })); cloth.position.y = 0.41; T.add(cloth); const ck = cakeSmall(M, '#ffe9a8', '#fff3f6'); ck.position.set(0, 0.445, 0); ck.scale.setScalar(1.15); T.add(ck); for (const x of [-0.32, 0.32]) { T.add(cyl(0.012, 0.012, 0.16, M.brass, x, 0.52, 0.02, 8)); const f = ball(0.018, new MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }), x, 0.625, 0.02, 8); f.scale.y = 1.7; T.add(f); } T.position.set(-0.28, 0, -0.12); g.add(T);
  // a string of photographs
  for (let i = 0; i < 6; i++) { const p = new Group(), y = 1.55 - 0.1 * Math.sin((i + 0.5) / 6 * Math.PI); p.add(box(0.17, 0.2, 0.008, M.white)); p.add(box(0.14, 0.13, 0.01, std(['#ffb27a', '#8fc7d6', '#ff8fb0', '#a8cf9a', '#ffd976', '#c7a6d8'][i], 0.7), 0, 0.02, 0.002)); p.position.set(-0.85 + i * 0.34, y, -0.88); p.rotation.z = (hash2(i, 8) - 0.5) * 0.25; g.add(p); } g.add(petalsOn(60, 0.2, 0.9, 0.01, ['#ffb21a', '#d9005f', '#fff3f6'], 8)); const gb = new Group(); gb.add(box(0.26, 0.22, 0.26, std('#0a7a63', 0.6), 0, 0.11, 0), box(0.27, 0.225, 0.05, M.gold, 0, 0.112, 0), box(0.05, 0.225, 0.27, M.gold, 0, 0.112, 0)); gb.position.set(0.55, 0, 0.2); gb.rotation.y = 0.4; g.add(gb); return g;
}
function grid2(w, d, h) { // a tablecloth: four pleated sides
  const pos = [], ix = [], n = 40, c = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]; let k = 0; for (let s = 0; s < 4; s++) { const a = c[s], b = c[(s + 1) % 4], nx = (b[1] - a[1]), nz = -(b[0] - a[0]), l = Math.hypot(nx, nz); for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(a[0], b[0], u), z = lerp(a[1], b[1], u), q = 0.02 + 0.014 * Math.sin(u * l * 60); pos.push(x, 0, z, x - nx / l * q, -h, z - nz / l * q); if (i < n) { const o = k + i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } k += (n + 1) * 2; } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function setRoof(M) {
  const g = new Group(), warmB = new MeshBasicMaterial({ color: '#ffd38a', toneMapped: false }); g.add(box(2.1, 0.34, 0.08, std('#e8dcd6', 0.8), 0, 0.17, -0.95), box(0.08, 0.34, 1.0, std('#e8dcd6', 0.8), -1.02, 0.17, -0.45));
  // the city across the parapet
  const sk = new Mesh(new PlaneGeometry(2.3, 1.35), std('#ffffff', 0.9, 0, { emissive: '#ffffff', emissiveIntensity: 0.55, map: null })); const st = tex(1024, 600, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2b3566'); q.addColorStop(0.55, '#a5527f'); q.addColorStop(1, '#ff9d6c'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#fff7df'; c.beginPath(); c.arc(790, 130, 44, 0, 7); c.fill(); for (let i = 0; i < 26; i++) { c.globalAlpha = 0.8; c.beginPath(); c.arc(hash2(i, 5) * w, hash2(i, 6) * 220, 2.5, 0, 7); c.fill(); } c.globalAlpha = 1; for (let i = 0; i < 18; i++) { const x = i * 60 - 10, H = 90 + hash2(i, 9) * 210; c.fillStyle = i % 2 ? '#33264f' : '#432c57'; c.fillRect(x, h - H, 56, H); c.fillStyle = '#ffd98a'; for (let a = 0; a < 3; a++) for (let b = 0; b < H / 26 - 1; b++) if (hash2(i * 3 + a, b) > 0.5) c.fillRect(x + 8 + a * 16, h - H + 12 + b * 26, 8, 12); } const x = 430; c.fillStyle = '#5b3a52'; c.fillRect(x, h - 190, 110, 190); for (const d of [-8, 98]) { c.fillRect(x + d, h - 290, 20, 290); c.beginPath(); c.arc(x + d + 10, h - 292, 14, 0, 7); c.fill(); c.fillRect(x + d - 5, h - 200, 30, 8); } c.fillStyle = '#ff9d6c'; c.beginPath(); c.moveTo(x + 28, h); c.lineTo(x + 28, h - 70); c.quadraticCurveTo(x + 55, h - 130, x + 82, h - 70); c.lineTo(x + 82, h); c.fill(); }); sk.material.map = st; sk.material.emissiveMap = st; sk.position.set(0, 0.98, -1.04); g.add(sk);
  // the flower arch
  const R = rng(4), fl = []; for (let i = 0; i < 230; i++) { const a = Math.PI * R(), r = 0.72 + (R() - 0.5) * 0.14; fl.push({ p: [Math.cos(a) * r, 0.42 + Math.sin(a) * r * 1.12, -0.62 + (R() - 0.5) * 0.16], s: 0.04 + R() * 0.03, r: [R() * 3, R() * 3, 0], c: ['#fff3f6', '#ff8fb0', '#d9005f', '#ffd9e6', '#4f9a63'][(R() * 5) | 0] }); } for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; fl.push({ p: [s * (0.72 + (R() - 0.5) * 0.12), R() * 0.45, -0.62 + (R() - 0.5) * 0.16], s: 0.04 + R() * 0.03, r: [R() * 3, R() * 3, 0], c: ['#fff3f6', '#ff8fb0', '#d9005f', '#4f9a63'][(R() * 4) | 0] }); } g.add(inst(blobGeo(1, 0.5, 6, 0.6), M.vc, fl));
  const L = foilLetters('Marry me?', 0.42, '#fffaf0', '#ffb21a', M); L.traverse((o) => { if (o.isMesh) { o.material.emissive = col('#ffdf9a'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.65; } }); L.position.set(0, 0.24, -0.4); g.add(L);
  // candles in a heart
  const cd = [], fm = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = 16 * Math.pow(Math.sin(a), 3) / 16 * 0.62, z = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 * 0.55 + 0.32; cd.push({ p: [x, 0.03, z], c: i % 2 ? '#fff3f6' : '#ffb7cd' }); fm.push({ p: [x, 0.085, z], s: [0.013, 0.024, 0.013] }); } g.add(inst(new CylinderGeometry(0.026, 0.026, 0.06, 12), std('#ffffff', 0.5), cd), inst(new SphereGeometry(1, 8, 6), warmB, fm, false), petalsOn(120, 0, 0.42, 0.01, ['#d9005f', '#b30047', '#ff5c93'], 21));
  g.children[g.children.length - 1].position.z = 0.32; for (let i = 0; i < 16; i++) { const u = (i + 0.5) / 16; g.add(ball(0.022, warmB, -1.0 + u * 2, 1.62 - 0.14 * Math.sin(((u * 3) % 1) * Math.PI), -0.92, 8)); } return g;
}
function setBoot(M) {
  const g = new Group(), pt = std('#ff7a2f', 0.28, 0.15), blk = M.dark, gl = std('#1f2c33', 0.08, 0.4);
  // the back half of a hatchback, boot up
  const s = new Shape(); s.moveTo(-1.0, 0.26); s.lineTo(0.42, 0.26); s.quadraticCurveTo(0.56, 0.28, 0.56, 0.42); s.lineTo(0.52, 0.66); s.lineTo(0.34, 0.72); s.lineTo(0.02, 1.17); s.quadraticCurveTo(-0.05, 1.24, -0.3, 1.24); s.lineTo(-1.0, 1.24); s.closePath(); const side = new ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 });
  const C = new Group(); for (const z of [-0.63, 0.57]) { const m = new Mesh(side, pt); m.position.z = z; C.add(m); const w = new Shape(); w.moveTo(-0.95, 0.78); w.lineTo(0.2, 0.78); w.lineTo(-0.06, 1.1); w.lineTo(-0.95, 1.12); const wm = new Mesh(new ShapeGeometry(w), std('#1f2c33', 0.08, 0.4, { side: DoubleSide })); wm.position.z = z + (z > 0 ? 0.1 : -0.04); C.add(wm); const t = new Mesh(new TorusGeometry(0.17, 0.075, 12, 28), blk); t.position.set(-0.12, 0.24, z + (z > 0 ? 0.08 : -0.02)); C.add(t); const hb = cyl(0.1, 0.1, 0.1, M.steel, -0.12, 0.24, z + (z > 0 ? 0.09 : -0.03), 18); hb.rotation.x = Math.PI / 2; C.add(hb); }
  C.add(box(1.0, 0.05, 1.2, pt, -0.52, 1.26, 0), box(1.45, 0.05, 1.18, blk, -0.28, 0.3, 0), box(0.05, 0.75, 1.15, std('#4a4550', 0.9), -0.55, 0.65, 0), box(0.1, 0.16, 1.24, pt, 0.55, 0.36, 0), box(0.02, 0.09, 0.36, M.white, 0.612, 0.38, 0)); for (const z of [-0.52, 0.52]) C.add(box(0.05, 0.16, 0.13, std('#ff2d3f', 0.2, 0, { emissive: '#ff2d3f', emissiveIntensity: 0.6 }), 0.56, 0.58, z));
  const lid = new Group(); lid.add(box(0.72, 0.05, 1.2, pt, 0.36, 0, 0), box(0.5, 0.055, 0.98, gl, 0.3, 0.004, 0)); lid.position.set(0.0, 1.24, 0); lid.rotation.z = 0.42; C.add(lid);
  const bl = [], R = rng(6), cl = ['#d9005f', '#ffb21a', '#fff3f6', '#19a184', '#ff8fb0']; for (let i = 0; i < 24; i++) bl.push({ p: [lerp(-0.4, 0.62, R()), 0.55 + R() * 0.55, (R() - 0.5) * 0.95], s: 0.2 + R() * 0.13, r: [R(), R() * 3, R()], c: cl[(R() * 5) | 0] }); for (const [x, y, z, c] of [[0.75, 1.5, -0.3, 0], [0.6, 1.72, 0.05, 1], [0.8, 1.42, 0.38, 3]]) bl.push({ p: [x, y, z], s: 0.36, c: cl[c] }); C.add(balloons(bl)); for (const [x, y, z] of [[0.75, 1.0, -0.3], [0.6, 1.2, 0.05], [0.8, 0.95, 0.38]]) C.add(cyl(0.004, 0.004, 0.65, M.white, x, y, z, 5));
  const L = foilLetters('Open slowly', 0.27, '#fff3f6', '#d9005f', M); L.rotation.y = Math.PI / 2; L.position.set(0.63, 0.52, 0); C.add(L); C.rotation.y = -Math.PI / 2 + 0.55; C.position.set(-0.08, 0, -0.32); C.scale.setScalar(0.95); g.add(C); const gb = new Group(); gb.add(box(0.28, 0.2, 0.28, std('#0a7a63', 0.6), 0, 0.1, 0), box(0.29, 0.205, 0.05, M.gold, 0, 0.102, 0), box(0.05, 0.205, 0.29, M.gold, 0, 0.102, 0)); gb.position.set(0.78, 0, 0.3); gb.rotation.y = 0.5; g.add(gb, petalsOn(90, 0.2, 0.95, 0.01, ['#ffb21a', '#ff8a2f', '#fff3f6'], 14)); return g;
}

function giftView(M, el) {
  const g = new Group(), S = 2.3, H = 1.15, paper = (c, d) => { const t = tex(512, 412, (q) => { q.fillStyle = c; q.fillRect(0, 0, 512, 412); for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) { const x = 40 + i * 74 + (j % 2) * 36, y = 36 + j * 72; q.strokeStyle = d; q.lineWidth = 6; q.beginPath(); q.arc(x, y, 19, 0, 7); q.stroke(); q.fillStyle = d; q.beginPath(); q.arc(x, y, 6, 0, 7); q.fill(); } }); return std('#ffffff', 0.5, 0, { map: t }); };
  const out = paper('#d9005f', '#ff5c97'), inn = paper('#ffc23f', '#ffd98a'), base = std('#ffd3e1', 0.8), rib = std('#ffb21a', 0.35, 0.25);
  const floor = box(S, 0.06, S, base, 0, 0.03, 0); g.add(floor);
  const walls = [0, 1, 2, 3].map((i) => { const q = new Group(); q.rotation.y = i * Math.PI / 2; const h = new Group(); h.position.set(0, 0.05, S / 2); const w = new Mesh(new BoxGeometry(S, H, 0.04), [inn, inn, inn, inn, out, inn]); w.position.set(0, H / 2, 0); h.add(w, box(0.24, H + 0.01, 0.012, rib, 0, H / 2, 0.024)); q.add(h); g.add(q); return h; });
  const lid = new Group(); lid.add(new Mesh(new BoxGeometry(S + 0.12, 0.26, S + 0.12), [out, out, out, inn, out, out]), box(0.25, 0.262, S + 0.13, rib), box(S + 0.13, 0.262, 0.25, rib)); for (const s of [-1, 1]) for (const k of [0, 1]) { const lp = new Mesh(new TorusGeometry(0.24, 0.05, 10, 30), rib); lp.scale.set(1.25, 0.8, 1.6); lp.position.set(s * 0.26, 0.28 + k * 0.05, k ? 0.04 : 0); lp.rotation.set(k ? 1.2 : 0.3, k ? s * 0.8 : 0, s * -0.35); lid.add(lp); } lid.add(ball(0.12, rib, 0, 0.24, 0, 18)); g.add(lid);
  const make = { theatre: setTheatre, home: setHome, roof: setRoof, boot: setBoot }, made = {}; const stage = new Group(); stage.position.y = 0.07; g.add(stage);
  const ground = new Mesh(CircleGeo(2.75), new MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(256, 256, (c) => { const q = c.createRadialGradient(128, 128, 20, 128, 128, 128); q.addColorStop(0, 'rgba(60,20,40,.30)'); q.addColorStop(0.6, 'rgba(60,20,40,.12)'); q.addColorStop(1, 'rgba(60,20,40,0)'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); }) })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.005; g.add(ground); shade(floor); walls.forEach(shade); shade(lid);
  const R = rng(2), NC = 70, conf = inst(new PlaneGeometry(0.05, 0.08), std('#ffffff', 0.6, 0, { side: DoubleSide }), Array.from({ length: NC }, (_, i) => ({ p: [0, -9, 0], c: ['#d9005f', '#ffb21a', '#fff3f6', '#19a184'][i % 4] })), false); g.add(conf); const cs = Array.from({ length: NC }, () => [(R() - 0.5) * 3.4, 2.4 + R() * 2.2, (R() - 0.5) * 3.4, R() * 6]);
  let shown = null, o = 0, burst = 9;
  const show = (k) => { Object.values(made).forEach((m) => { m.visible = false; }); if (!made[k]) { made[k] = shade(make[k](M)); stage.add(made[k]); } made[k].visible = true; shown = k; };
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.6, rot: -0.32, sun: [-3, 6, 4], cast: 4, envI: 0.75,
    fit(camera, aspect) { camera.fov = 26; const tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(1.62 / tan, 2.42 / (tan * aspect)) + 0.6; camera.position.set(0, 0.6 + d * 0.36, d * 0.93); camera.lookAt(0, 0.62, 0.12); },
    update(t, dt, v, still) {
      const k = el.dataset.kind || 'theatre', seen = v.rect.top < innerHeight * 0.72 || still || v.rect.top < 0;
      if (shown === null) { show(k); if (still) o = 1; }
      if (k !== shown) { o -= dt * 1.7; if (o <= 0 || still) { show(k); o = still ? 1 : 0; burst = 0; v.key.shadow.needsUpdate = true; } } else if (o < 1 && seen) { if (o === 0) burst = 0; o = Math.min(1, o + dt * 0.75); }
      const up = smooth(0, 0.3, o), fall = smooth(0.2, 0.62, o), grow = clamp((o - 0.32) / 0.6, 0, 1);
      lid.position.set(up * 0.4, H + 0.16 + up * 1.9, -up * 1.2); lid.rotation.set(-up * 0.5, up * 0.7, up * 0.3); lid.scale.setScalar(tiny(1 - smooth(0.25, 0.5, o)));
      walls.forEach((w, i) => { const f = clamp(fall * 1.25 - i * 0.07, 0, 1); w.rotation.x = Math.PI / 2 * (f < 1 ? f * f * (3 - 2 * f) : 1) * 0.995; });
      const q = grow <= 0 ? 0.0001 : backOut(grow); stage.scale.set(lerp(0.6, 1.06, Math.min(1, q)), tiny(q * 1.06), lerp(0.6, 1.06, Math.min(1, q)));
      if (burst < 4 && !still) { burst += dt; cs.forEach(([x, y, z, a], i) => { const w = Math.max(0, burst - 0.35), yy = 0.6 + y * w * 1.5 - 2.3 * w * w; tmp.position.set(x * Math.min(1, w * 0.9), burst < 0.35 || yy < 0.02 ? (burst > 0.6 && Math.hypot(x, z) > 1.4 ? 0.02 : -9) : yy, z * Math.min(1, w * 0.9)); tmp.rotation.set(t * 3 + a, a, t * 2); tmp.updateMatrix(); conf.setMatrixAt(i, tmp.matrix); }); conf.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); }
      const moving = o < 1 && (seen || k !== shown); if (moving || (o === 1 && !v.sh)) { v.key.shadow.needsUpdate = true; v.sh = o === 1; } if (o < 1) v.sh = false;
      return moving;
    },
  };
}
/* ---------- eight seconds: one face, from bored to laughing ---------- */

// s, lid, gaze x, gaze y, eye size, brow, brow slant, mouth open, mouth width, smile, blush, tears, hands, pitch, yaw, roll
const MOOD = [
  [-3, 0.42, 0.5, 0.75, 0.94, -0.1, 0.05, 0, 0.62, -0.18, 0.1, 0, 0, 0.16, 0.34, 0.05],
  [-1.2, 0.2, -0.6, 0.1, 1, 0, 0, 0, 0.6, 0.05, 0.1, 0, 0, 0.05, -0.3, -0.03],
  [0, 0.02, 0, -0.7, 1.06, 0.45, 0.1, 0.1, 0.5, 0.05, 0.15, 0, 0, -0.16, 0, 0],
  [1, -0.05, 0, -0.75, 1.16, 1, 0.2, 0.72, 0.5, 0, 0.35, 0, 0.25, -0.2, 0, 0.02],
  [2.4, -0.04, 0, -0.55, 1.14, 0.95, 0.55, 0.85, 0.62, 0.25, 0.7, 0.15, 1, -0.14, 0.03, -0.04],
  [4, 0.1, 0.55, 0.05, 1.04, 0.6, 0.75, 0.45, 0.95, 0.85, 0.95, 0.55, 1, 0.0, 0.32, 0.08],
  [6, 0.96, 0, 0.1, 1, 0.55, 0.5, 0.95, 1.12, 1, 1, 0.9, 0.86, -0.12, -0.1, -0.1],
  [8, 0.16, 0, 0, 1.03, 0.35, 0.65, 0.3, 1.05, 1, 0.9, 1, 1.6, 0.04, 0, 0.1],
];
function moodAt(s) { let i = 0; while (i < MOOD.length - 2 && MOOD[i + 1][0] <= s) i++; const a = MOOD[i], b = MOOD[i + 1], k = smooth(0, 1, clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); return a.map((v, j) => lerp(v, b[j], k)); }

function faceView(M, el) {
  const g = new Group(), SK = '#bd8660', skin = std(SK, 0.62), hairM = std('#1d1517', 0.4), gold = std('#ffc23f', 0.25, 0.75), pinkM = std('#e0066a', 0.55), greenM = std('#0a7a63', 0.6);
  const head = new Group(); head.position.y = 0.12; g.add(head);
  // one shape for the skull and for the face that is painted on it
  const form = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low_ = smooth(0.1, -1, y), front = smooth(-0.2, 0.9, z); x *= 0.87 - 0.1 * low_ * low_ + 0.05 * smooth(-0.45, 0.0, y) * smooth(0.35, 0.0, y); y *= y > 0 ? 1.08 : 0.98; z *= 0.92 - 0.03 * low_; z += 0.05 * front * smooth(-0.35, -0.75, y); p.setXYZ(i, x, y, z); } geo.computeVertexNormals(); return geo; };
  const skull = new Mesh(form(new SphereGeometry(1, 72, 54)), skin); head.add(skull);
  const RES = low ? 768 : 1280, ft = tex(RES, RES, () => {}); ft.anisotropy = 8; const fa = 1.05, fh = 0.98; // half angles of the painted patch
  const patch = new Mesh(form(new SphereGeometry(1.002, 64, 64, Math.PI / 2 - fa, fa * 2, Math.PI / 2 - fh, fh * 2)), std('#ffffff', 0.55, 0, { map: ft })); head.add(patch);
  // nose, ears, jewellery
  const nose = new Mesh(new SphereGeometry(0.1, 24, 18), skin); nose.scale.set(0.95, 0.8, 0.95); nose.position.set(0, -0.2, 0.93); head.add(nose); const br = new Mesh(new CapsuleGeometry(0.045, 0.26, 6, 14), skin); br.position.set(0, -0.04, 0.9); br.rotation.x = -0.17; head.add(br); for (const s of [-1, 1]) { const n = ball(0.055, skin, s * 0.075, -0.22, 0.9, 14); n.scale.set(1, 0.8, 1); head.add(n); } head.add(ball(0.024, gold, 0.125, -0.21, 0.935, 12));
  const drops = []; for (const s of [-1, 1]) { const e = ball(0.17, skin, s * 0.84, -0.06, -0.05, 18); e.scale.set(0.4, 1.15, 0.7); head.add(e); const j = new Group(); j.position.set(s * 0.88, -0.24, 0.0); j.add(ball(0.045, gold, 0, 0, 0, 14)); const bell = new Mesh(lathe([[0.012, 0], [0.05, -0.03], [0.085, -0.1], [0.1, -0.15], [0.09, -0.152], [0, -0.12]], 24), gold); bell.position.y = -0.05; j.add(bell); const p = []; for (let i = 0; i < 12; i++) p.push({ p: [Math.cos(i / 12 * 6.283) * 0.094, -0.225, Math.sin(i / 12 * 6.283) * 0.094], s: 0.019 }); j.add(inst(new SphereGeometry(1, 10, 8), M.pearl, p, false), ball(0.026, pinkM, 0, -0.235, 0, 10)); head.add(j); drops.push(j); }
  // hair with a parting, a bun, and a string of jasmine
  const hg = new SphereGeometry(1.04, 64, 48), hp = hg.attributes.position, keep = []; form(hg); for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const line = 0.66 - 0.62 * Math.pow(Math.abs(x) / 0.88, 1.7) - 0.1 * smooth(0.1, 0, Math.abs(x)); keep.push(z < -0.02 ? y > -0.62 - z * 0.2 : y > line); const w = 1 + 0.006 * Math.sin(Math.atan2(y - 0.9, x) * 60); hp.setXYZ(i, x * w, y * w, z); }
  { const a = hg.index.array, ix = []; for (let i = 0; i < a.length; i += 3) if (keep[a[i]] && keep[a[i + 1]] && keep[a[i + 2]]) ix.push(a[i], a[i + 1], a[i + 2]); hg.setIndex(ix); hg.computeVertexNormals(); } hairM.side = DoubleSide; head.add(new Mesh(hg, hairM));
  // two smooth waves that hide the hairline
  for (const s of [-1, 1]) { const c = new CatmullRomCurve3([V(s * 0.015, 0.76, 0.72), V(s * 0.26, 0.69, 0.74), V(s * 0.53, 0.46, 0.68), V(s * 0.73, 0.16, 0.45), V(s * 0.82, -0.02, 0.12), V(s * 0.74, -0.2, -0.3)]); const tg = new TubeGeometry(c, 48, 0.1, 12), p = tg.attributes.position; void p; const m = new Mesh(tg, hairM); head.add(m); }
  const bun = ball(0.5, hairM, 0, -0.12, -1.06, 30); bun.scale.set(1.12, 0.95, 0.7); head.add(bun); const jas = [], R = rng(9); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, k = i % 3; jas.push({ p: [Math.cos(a) * (0.62 + k * 0.05), -0.1 + Math.sin(a) * (0.54 + k * 0.045), -0.98 + (k - 1) * 0.09], s: 0.055 + R() * 0.02 }); } for (const q of [-1, 1]) for (let i = 0; i < 34; i++) { const u = i / 33, k = i % 2; jas.push({ p: [q * (0.72 + 0.12 * Math.sin(u * 3) + k * 0.05), -0.32 - u * 1.05, -0.62 + u * 0.5 + (k - 0.5) * 0.07], s: 0.058 + R() * 0.018 }); } head.add(inst(blobGeo(1, 0.3, 3, 0.85), std('#fffdf4', 0.7, 0, { vertexColors: true, emissive: '#fff8e8', emissiveIntensity: 0.12 }), jas));
  // neck, shoulders, a saree and a string of Hyderabad pearls
  const bust = new Group(); bust.position.y = 0.2; g.add(bust); bust.add(cyl(0.31, 0.38, 0.7, skin, 0, -1.12, -0.14, 32)); const sh = new Mesh(lathe([[0.36, -1.28], [0.5, -1.4], [0.86, -1.52], [1.16, -1.72], [1.3, -2.1], [1.32, -3]], 60), greenM); sh.scale.z = 0.66; sh.position.z = -0.12; bust.add(sh); const yoke = new Mesh(lathe([[0.3, -1.3], [0.52, -1.42], [0.72, -1.5]], 48), skin); yoke.scale.z = 0.7; yoke.position.set(0, 0.03, -0.1); bust.add(yoke);
  const cl = tex(256, 512, (c) => { c.fillStyle = '#e0066a'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#ffc23f'; c.fillRect(0, 0, 34, 512); c.fillStyle = '#b30050'; for (let i = 0; i < 5; i++) for (let j = 0; j < 11; j++) { c.beginPath(); c.arc(70 + i * 40, 24 + j * 46 + (i % 2) * 22, 8, 0, 7); c.fill(); } c.fillStyle = '#e0066a'; for (let j = 0; j < 16; j++) { c.beginPath(); c.arc(17, 16 + j * 32, 7, 0, 7); c.fill(); } });
  { const pos = [], uv = [], ix = [], n = 40, w = 16; for (let i = 0; i <= n; i++) { const u = i / n; for (let j = 0; j <= w; j++) { const k = j / w, a = lerp(-0.9, 1.1, u); const x = lerp(-0.95, 0.72, u) + k * 0.62, y = -2.55 + smooth(0, 0.82, u) * 1.05 + 0.2 * k * (0.4 - u) - 0.24 * smooth(0.35, 1, k) * smooth(0.5, 1, u), z = 0.78 * Math.cos(a * 0.62) - 0.12 - 0.55 * smooth(0.62, 1, u) + 0.03 * Math.sin(k * 26); pos.push(x, y, z); uv.push(k, u); if (i < n && j < w) { const q = i * (w + 1) + j; ix.push(q, q + 1, q + w + 1, q + 1, q + w + 2, q + w + 1); } } } const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); b.setIndex(ix); b.computeVertexNormals(); bust.add(new Mesh(b, std('#ffffff', 0.6, 0, { map: cl, side: DoubleSide }))); }
  const pr = []; for (const [r, d, s] of [[0.47, 0.1, 0.042], [0.56, 0.28, 0.05]]) for (let i = 0; i <= 34; i++) { const a = lerp(-0.15, Math.PI + 0.15, i / 34); pr.push({ p: [Math.cos(a) * r, -1.36 - Math.sin(a) * d, -0.06 + Math.sin(a) * (0.42 + d * 0.5)], s }); } bust.add(inst(new SphereGeometry(1, 14, 10), M.pearl, pr)); bust.add(ball(0.075, pinkM, 0, -1.72, 0.52, 16));
  // hands, with a wristful of lac bangles
  const hands = []; for (const s of [-1, 1]) { const h = new Group(); const palm = new Mesh(new CapsuleGeometry(0.15, 0.16, 8, 20), skin); palm.scale.set(1, 1, 0.55); h.add(palm); for (let i = 0; i < 4; i++) { const f = new Mesh(new CapsuleGeometry(0.048, 0.24 - Math.abs(i - 1.4) * 0.035, 6, 14), skin); f.position.set(-0.115 + i * 0.077, 0.33 - Math.abs(i - 1.4) * 0.025, 0.03); f.rotation.x = 0.28; h.add(f); const nl = ball(0.032, pinkM, -0.115 + i * 0.077, 0.44 - Math.abs(i - 1.4) * 0.04, 0.025, 10); nl.scale.set(0.8, 1.2, 0.5); nl.position.z = -0.0; h.add(nl); } const th = new Mesh(new CapsuleGeometry(0.052, 0.17, 6, 14), skin); th.position.set(s * -0.19, 0.08, 0.05); th.rotation.z = s * 0.7; h.add(th); const arm = cyl(0.115, 0.17, 1.3, skin, 0, -0.85, 0, 22); h.add(arm); const ct = ['#e0066a', '#ffc23f', '#0a7a63', '#ff8fb0', '#ffc23f', '#e0066a', '#0a7a63']; ct.forEach((c, i) => { const b = new Mesh(new TorusGeometry(0.152 + i * 0.003, 0.024, 10, 36), std(c, 0.22, c === '#ffc23f' ? 0.7 : 0.05)); b.rotation.x = Math.PI / 2 + (i % 2 ? 0.05 : -0.04); b.position.y = -0.34 - i * 0.054; h.add(b); }); g.add(h); hands.push([h, s]); }

  /* the painted face */
  const Q = ft.image.getContext('2d'); let drawn = '';
  function paint(m) {
    const [, lid, gx, gy, es, brow, slant, mo, mw, sm, blush, tears] = m, c = Q, U = RES / 1000; c.setTransform(U, 0, 0, U, 0, 0); c.fillStyle = SK; c.fillRect(0, 0, 1000, 1000);
    const soft = (x, y, r, col0, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col0 + a + ')'); q.addColorStop(1, col0 + '0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const s of [-1, 1]) { soft(500 + s * 215, 620, 150, 'rgba(224,60,80,', 0.1 + 0.2 * blush); soft(500 + s * 180, 440, 120, 'rgba(110,50,40,', 0.2); }
    // bindi
    c.fillStyle = '#c8102e'; c.beginPath(); c.arc(500, 292 - brow * 6, 21, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(494, 286 - brow * 6, 6, 0, 7); c.fill();
    for (const s of [-1, 1]) {
      const X = 500 + s * 178, Y = 452, W = 98 * es, Hh = 62 * es; c.save(); c.translate(X, Y); c.scale(s, 1);
      const open = clamp(1 - lid, 0, 1.06), closed = lid > 0.8, sq = smooth(0.35, 1, sm) * (closed ? 0 : 0.35);
      // brow
      const by = -104 - brow * 36, inn = -slant * 22; c.strokeStyle = '#241719'; c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.moveTo(-88, by + 20 + inn); c.quadraticCurveTo(-5, by - 24 + inn * 0.3, 104, by + 22); c.stroke();
      if (closed) { // laughing: the eye is an arch
        c.strokeStyle = '#1a1012'; c.lineWidth = 15; c.beginPath(); c.moveTo(-W * 0.92, 22); c.quadraticCurveTo(0, -48, W * 1.05, 16); c.stroke(); c.lineWidth = 9; for (const [a, b, d, e] of [[W * 0.86, 6, W * 1.18, -6], [W * 0.7, -8, W * 0.98, -30]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
      } else {
        const up = -Hh * open * 1.05, dn = Hh * (0.72 - sq * 0.9); const eye = () => { c.beginPath(); c.moveTo(-W, 12); c.bezierCurveTo(-W * 0.62, up * 1.15 + 6, W * 0.5, up * 1.32, W * 1.04, -4); c.bezierCurveTo(W * 0.62, dn * 1.12, -W * 0.5, dn * 1.22, -W, 12); c.closePath(); };
        c.fillStyle = '#fffaf6'; eye(); c.fill(); c.save(); eye(); c.clip(); const ix = gx * 30 * s, iy = gy * 20 + 2; const q = c.createRadialGradient(ix, iy + 10, 6, ix, iy, 52); q.addColorStop(0, '#6d3a1e'); q.addColorStop(0.75, '#3a1c10'); q.addColorStop(1, '#1c0d08'); c.fillStyle = q; c.beginPath(); c.arc(ix, iy, 51, 0, 7); c.fill(); c.fillStyle = '#0d0605'; c.beginPath(); c.arc(ix, iy, 25, 0, 7); c.fill(); const lit = smooth(-0.4, 0.4, m[0]); c.fillStyle = lit > 0.5 ? '#ffd3e6' : '#ffffff'; c.beginPath(); c.ellipse(ix + 17 * s, iy - 19, 14 + lit * 8, 11 + lit * 2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(ix - 16 * s, iy + 18, 6 + tears * 4, 0, 7); c.fill(); c.fillStyle = 'rgba(60,20,20,.22)'; c.beginPath(); c.moveTo(-W * 1.1, 14); c.bezierCurveTo(-W * 0.62, up * 1.15 + 24, W * 0.5, up * 1.32 + 24, W * 1.1, 6); c.lineTo(W * 1.1, -120); c.lineTo(-W * 1.1, -120); c.fill(); if (tears > 0.3) { c.fillStyle = `rgba(215,240,255,${0.75 * tears})`; c.beginPath(); c.ellipse(8, dn * 0.82, W * 0.75, 9, 0, 0, 7); c.fill(); } c.restore();
        c.strokeStyle = '#1a1012'; c.lineWidth = 13; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-W - 2, 14); c.bezierCurveTo(-W * 0.62, up * 1.15 + 4, W * 0.5, up * 1.32 - 2, W * 1.04, -4); c.lineTo(W * 1.24, -18); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(W * 1.0, 0); c.bezierCurveTo(W * 0.62, dn * 1.12, -W * 0.5, dn * 1.22, -W, 12); c.stroke(); c.strokeStyle = 'rgba(70,30,25,.5)'; c.lineWidth = 6; c.beginPath(); c.moveTo(-W * 0.8, up * 0.8 - 16); c.bezierCurveTo(-W * 0.4, up * 1.2 - 24, W * 0.5, up * 1.35 - 22, W * 0.95, -34); c.stroke();
      }
      if (sm > 0.4) { c.strokeStyle = `rgba(110,50,40,${0.4 * sm})`; c.lineWidth = 6; c.beginPath(); c.moveTo(W * 1.12, 26); c.lineTo(W * 1.4, 36); c.moveTo(W * 1.14, 8); c.lineTo(W * 1.44, 6); c.stroke(); }
      if (tears > 0.4) { const k = (tears - 0.4) / 0.6; c.fillStyle = 'rgba(214,240,255,.8)'; c.beginPath(); const ty = 52 + k * 96, tx = W * 0.62; c.moveTo(tx, ty - 34); c.bezierCurveTo(tx + 20, ty - 4, tx + 18, ty + 18, tx, ty + 18); c.bezierCurveTo(tx - 18, ty + 18, tx - 20, ty - 4, tx, ty - 34); c.fill(); c.strokeStyle = 'rgba(214,240,255,.35)'; c.lineWidth = 9; c.beginPath(); c.moveTo(tx, 40); c.lineTo(tx, ty - 10); c.stroke(); }
      c.restore();
    }
    // mouth
    const mx = 500, my = 742, w = 104 * mw, lift = sm * 34, lipT = '#a8324a', lipB = '#c04a5e'; const op = mo * 118;
    if (op < 9) { c.strokeStyle = '#8d2f42'; c.lineCap = 'round'; c.lineWidth = 26; c.beginPath(); c.moveTo(mx - w * 0.8, my - lift * 0.8); c.quadraticCurveTo(mx, my + lift * 1.2 + 4, mx + w * 0.8, my - lift * 0.8); c.stroke(); c.strokeStyle = lipB; c.lineWidth = 16; c.beginPath(); c.moveTo(mx - w * 0.6, my + 6 - lift * 0.4); c.quadraticCurveTo(mx, my + lift * 1.2 + 16, mx + w * 0.6, my + 6 - lift * 0.4); c.stroke(); c.strokeStyle = '#5e1626'; c.lineWidth = 5; c.beginPath(); c.moveTo(mx - w * 0.86, my - lift * 0.86); c.quadraticCurveTo(mx, my + lift * 1.1 + 2, mx + w * 0.86, my - lift * 0.86); c.stroke(); }
    else { const L = mx - w, Rr = mx + w, yc = my - lift, top = my - 24 - (1 - sm) * op * 0.36 + sm * 12, bot = my + op * (0.62 + sm * 0.12); const shape = () => { c.beginPath(); c.moveTo(L, yc); c.bezierCurveTo(L + w * 0.45, top - 4, Rr - w * 0.45, top - 4, Rr, yc); c.bezierCurveTo(Rr - w * 0.12, bot + 14, L + w * 0.12, bot + 14, L, yc); c.closePath(); }; c.lineJoin = 'round'; c.strokeStyle = lipB; c.lineWidth = 26; shape(); c.stroke(); c.save(); c.beginPath(); c.rect(0, 0, 1000, (yc + top) / 2 + 14); c.clip(); c.strokeStyle = lipT; shape(); c.stroke(); c.restore(); c.fillStyle = '#4a0d1a'; shape(); c.fill(); c.save(); shape(); c.clip(); c.fillStyle = '#e0637a'; c.beginPath(); c.ellipse(mx, bot + 6, w * 0.62, op * 0.34, 0, 0, 7); c.fill(); c.fillStyle = '#fffdf8'; c.beginPath(); c.moveTo(L, yc - 40); c.lineTo(Rr, yc - 40); c.lineTo(Rr, yc + 6); c.quadraticCurveTo(mx, top + 16 + op * 0.3 + sm * 22, L, yc + 6); c.fill(); c.restore(); }
    if (sm > 0.3) { c.strokeStyle = `rgba(120,55,42,${0.5 * sm})`; c.lineWidth = 7; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(mx + s * (w + 34), my - lift - 44); c.quadraticCurveTo(mx + s * (w + 58), my - lift, mx + s * (w + 30), my - lift + 34); c.stroke(); } }
    ft.needsUpdate = true;
  }

  const pinkL = new DirectionalLight('#ff5c9d', 0); pinkL.position.set(0.5, 4, 5); g.add(pinkL); shade(g);
  let s = null, yaw = null; const POS = { rail: [0, 0.02], tourist: [0.72, 0.12], phone: [-0.42, -0.5] };
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.7, sun: [2.5, 4.5, 5], cast: 3.2, envI: 0.7,
    fit(camera, aspect, v) { v.asp = aspect; yaw = yaw || [...POS[el.dataset.cam || 'rail']]; view(camera, aspect); },
    update(t, dt, v, still) {
      const go = +el.dataset.s || 0; if (s === null || still) s = go; else s = ease(s, go, dt, 9); if (Math.abs(s - go) < 0.004) s = go;
      const m = moodAt(s), blink = !still && m[1] < 0.5 && (t % 3.7) < 0.13; if (blink) m[1] = 0.79; const sig = m.map((x) => x.toFixed(2)).join() + LEDsig(); if (sig !== drawn) { drawn = sig; paint(m); }
      const k = smooth(-0.35, 0.5, s); v.hemi.intensity = lerp(0.95, 0.6, k); v.key.intensity = lerp(1.5, 0.75, k); pinkL.intensity = 1.15 * k; const laugh = still ? 0 : smooth(4.8, 6, s) * smooth(7.8, 6.6, s), sway = still ? 0 : Math.sin(t * 0.9) * 0.02;
      head.rotation.set(m[13] + laugh * Math.sin(t * 13) * 0.025, m[14] + sway, m[15]); head.position.y = 0.12 + laugh * Math.sin(t * 13) * 0.025; drops.forEach((d, i) => { d.rotation.z = -m[15] + (still ? 0 : Math.sin(t * 2.6 + i) * (0.05 + laugh * 0.2)); d.rotation.x = -m[13]; });
      // 0 out of frame, 1 on the cheeks, beyond 1 folded under the chin
      const h = m[12]; hands.forEach(([q, side]) => { const a = clamp(h, 0, 1), b = clamp((h - 1) / 0.6, 0, 1); q.position.set(side * lerp(lerp(0.95, 0.74, a), 0.13, b), lerp(lerp(-2.6, -0.5, a), -1.2, b), lerp(lerp(0.9, 0.74, a), 1.0, b)); q.rotation.set(lerp(-0.35, -0.1, a), side * lerp(0.2, lerp(-0.75, -1.35, b), a), side * lerp(-0.05, lerp(0.34, 0.12, b), a)); q.position.y += laugh * Math.sin(t * 13) * 0.02; });
      const w = POS[el.dataset.cam || 'rail']; yaw = yaw || [...w]; for (let i = 0; i < 2; i++) yaw[i] = still ? w[i] : ease(yaw[i], w[i], dt, 5); view(v.camera, v.asp || v.aspect); v.camera.updateProjectionMatrix();
      if (s !== go) v.key.shadow.needsUpdate = true; return s !== go || Math.abs(yaw[0] - w[0]) > 0.003;
    },
  };
  function LEDsig() { return ''; }
  function view(camera, aspect) { camera.fov = 24; const tan = Math.tan(MathUtils.degToRad(12)), d = Math.max(1.72 / tan, 1.45 / (tan * aspect)); const [a, e] = yaw; camera.position.set(Math.sin(a) * d * Math.cos(e), -0.2 + Math.sin(e) * d, Math.cos(a) * d * Math.cos(e)); camera.lookAt(0, -0.26, 0); }
}

const BUILD = (M) => ({
  mall: (el) => mallView(M, el), city: (el) => cityView(M, el), box: (el) => giftView(M, el), face: (el) => faceView(M, el),
});
