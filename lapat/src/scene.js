/*
 * Lapat (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. The kitchen, the momos, the plate, the table and the lane
 * are built in code. No image or model files.
 *
 * ui.js sends 'viewchange' after it changes data-st (line), data-fire /
 * data-fill / data-pleat (momo), data-mix / data-hot / data-add (mix),
 * data-items / data-n (table) or data-t (lane).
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
  CircleGeometry, TubeGeometry, CatmullRomCurve3, ConeGeometry, Shape, ShapeGeometry, ExtrudeGeometry, RepeatWrapping, Sprite, SpriteMaterial,
  Vector2, Vector3, Box3, Color, MathUtils, Fog, PCFShadowMap,
  Plane, MeshStandardMaterial, MeshBasicMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  NeutralToneMapping, CapsuleGeometry, PointLight, ShaderMaterial,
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

const FACE = '"Tillana", system-ui, sans-serif';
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
    ? Promise.all([document.fonts.load('700 64px "Tillana"', 'Aल'), document.fonts.load('600 40px "Khand"', 'Aल')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// Soft shop light from above, a warm glow from the side.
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

const BODY = '"Khand", system-ui, sans-serif';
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
    food: std('#ffffff', 0.5, 0, { vertexColors: true }),
    wet: std('#ffffff', 0.2, 0, { vertexColors: true }),
    enamel: std('#f7f8f5', 0.22),
    rim: std('#1f49c9', 0.3),
    steel: std('#cfd3d4', 0.27, 0.9),
    alu: std('#e2e5e5', 0.4, 0.42),
    iron: std('#2a2524', 0.5, 0.45),
    dark: std('#201619', 0.65),
    brass: std('#d79a3a', 0.28, 0.9),
    copper: std('#c4703f', 0.3, 0.85),
    dado: std('#5a1021', 0.45),
    haldi: std('#ffc02e', 0.6),
    chilli: std('#d92c1a', 0.45),
    white: std('#f6f3ec', 0.7),
    wood: std('#8a5a38', 0.75),
    clay: std('#b9683f', 0.95),
    glass: std('#e4f0f4', 0.05, 0, { transparent: true, opacity: 0.22, depthWrite: false }),
  };
}

/* ---------- fire, coals and steam ---------- */

const clock = { value: 0 };
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3+7.)*.15;}';

// One tongue of flame on a card. k is its height and strength, 0 to 1.
function flame(w, h, seed, blue = 0) {
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, premultipliedAlpha: true,
    uniforms: { t: clock, k: { value: 1 }, seed: { value: seed }, blue: { value: blue } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,k,seed,blue;${NOISE}
    void main(){float y=u.y/max(.05,k);float sway=(fb(vec2(y*1.4-t*1.5,seed*3.))-.5)*.7*y;float x=(u.x-.5+sway)*2.;
    float w=pow(max(0.,1.-y),.75)*(.45+.55*smoothstep(0.,.25,y));
    float q=1.-abs(x)/max(.03,w)+(fb(vec2(u.x*4.+seed*7.,y*2.2-t*2.6))-.5)*1.5*(.25+y)-y*.25;
    float a=smoothstep(.02,.3,q)*smoothstep(1.,.8,y)*smoothstep(0.,.06,u.y);
    vec3 c=mix(vec3(.84,.13,.02),vec3(1.,.45,.05),smoothstep(.05,.45,q));c=mix(c,vec3(1.,.84,.33),smoothstep(.45,1.05,q));
    c=mix(c,vec3(.22,.46,1.),smoothstep(blue+.02,blue-.1,y));
    gl_FragColor=vec4(c*a,a*.9);}`,
  });
  const g = new PlaneGeometry(w, h); g.translate(0, h / 2, 0);
  const m = new Mesh(g, mat); m.renderOrder = 4; m.userData.k = (v) => { mat.uniforms.k.value = v; m.visible = v > 0.04; };
  return m;
}

// A ring of small blue gas flames.
let jetGeo;
function gasRing(r, n = 26, rows = 2) {
  if (!jetGeo) {
    jetGeo = new ConeGeometry(0.038, 0.2, 8, 4, true); jetGeo.translate(0, 0.1, 0);
    const p = jetGeo.attributes.position, c = new Float32Array(p.count * 3), a = col('#1238ff'), b = col('#8fd2ff'), q = new Color();
    for (let i = 0; i < p.count; i++) { q.lerpColors(a, b, Math.pow(p.getY(i) / 0.2, 0.8)); c.set([q.r, q.g, q.b], i * 3); }
    jetGeo.setAttribute('color', new BufferAttribute(c, 3));
  }
  const list = []; for (let k = 0; k < rows; k++) { const nn = k ? Math.round(n * 0.6) : n, rr = k ? r * 0.58 : r; for (let i = 0; i < nn; i++) { const a = i / nn * 6.283; list.push({ p: [Math.cos(a) * rr, 0, Math.sin(a) * rr], r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], s: [1, 0.8 + hash2(i, k) * 0.45, 1] }); } }
  const m = inst(jetGeo, new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.86, depthWrite: false, toneMapped: false }), list, false);
  m.receiveShadow = false; m.renderOrder = 3; return m;
}

// A bed of coals; it breathes when tick() is called.
function coalBed(n, w, d, R) {
  const mat = std('#ffffff', 0.9, 0, { emissive: '#ff4a10', emissiveIntensity: 0.9 });
  const list = []; for (let i = 0; i < n; i++) { const u = R(); list.push({ p: [(R() - 0.5) * w, R() * 0.05, (R() - 0.5) * d], s: [0.07 + R() * 0.05, 0.05 + R() * 0.04, 0.06 + R() * 0.05], r: [R() * 3, R() * 3, 0], c: u < 0.35 ? '#2b2020' : u < 0.7 ? '#a8a09a' : '#ff8a3c' }); }
  // grey ash on top, fire showing in between
  const under = new Mesh(new PlaneGeometry(w * 1.02, d * 1.03), new MeshBasicMaterial({ color: '#d8430c', toneMapped: false })); under.rotation.x = -Math.PI / 2; under.position.y = 0.012;
  const g = new Group(), ash = inst(blobGeo(1, 0.6, 3, 0.7), std('#ffffff', 0.95, 0, { emissive: '#ff3a08', emissiveIntensity: 0.28 }), list); g.add(under, ash);
  return { g, tick: (t) => { ash.material.emissiveIntensity = 0.26 + 0.1 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 5.1); under.material.color.setRGB(0.72, 0.1 + 0.03 * Math.sin(t * 2.3), 0.01); } };
}

let steamTex;
function steam(n, w, op = 0.28, tall = 1.7) {
  steamTex ||= tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const g = new Group(), sp = Array.from({ length: n }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 5; g.add(s); return s; });
  return { g, tick(t, still, k = 1) { sp.forEach((s, i) => { const u = still ? (i + 0.5) / n : (t * 0.26 + i / n) % 1; s.position.set((hash2(i, 1) - 0.5) * w * 1.6 + Math.sin(t * 0.8 + i) * 0.08 * w, u * w * tall, (hash2(i, 2) - 0.5) * w * 0.5); s.scale.setScalar(w * (0.4 + u * 0.9)); s.material.opacity = Math.sin(u * Math.PI) * op * k; }); } };
}

/* ---------- food ---------- */

function paint(g, c, f) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, q = new Color(), b = col(c);
  for (let i = 0; i < n; i++) { q.copy(b); if (f) f(q, p.getX(i), p.getY(i), p.getZ(i), i); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new BufferAttribute(a, 3)); return g;
}
const pick = (arr, R) => arr[(R() * arr.length) | 0];
const mound = (x, z, R, h) => h * Math.pow(Math.max(0, 1 - (x * x + z * z) / (R * R)), 0.72) * (0.82 + 0.36 * noise2(x * 5 + 3, z * 5 + 8));

// Noodles lying over a mound. All strands sit in one geometry, in order, so a
// draw range can show the first few or all of them.
function strands(n, R, h, y0, seed, cols, rad = 0.0125, len = 20, seg = 26, side = 5) {
  const rnd = rng(seed), gs = [];
  for (let k = 0; k < n; k++) {
    let a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.86, x = Math.cos(a) * r, z = Math.sin(a) * r, d = rnd() * 6.283, w = (rnd() - 0.5) * 0.5;
    const pts = [], lift = 0.01 + rnd() * h * 0.22, ph = rnd() * 6;
    for (let i = 0; i < len; i++) {
      pts.push(V(x, y0 + mound(x, z, R, h) + lift + 0.014 * Math.sin(i * 0.8 + ph), z));
      w = clamp(w + (rnd() - 0.5) * 0.4, -0.55, 0.55); d += w; let nx = x + Math.cos(d) * R * 0.115, nz = z + Math.sin(d) * R * 0.115;
      if (Math.hypot(nx, nz) > R * 0.95) { d = Math.atan2(-z, -x) + (rnd() - 0.5); nx = x + Math.cos(d) * R * 0.1; nz = z + Math.sin(d) * R * 0.1; }
      x = nx; z = nz;
    }
    const g = new TubeGeometry(new CatmullRomCurve3(pts), seg, rad * (0.9 + rnd() * 0.25), side); g.deleteAttribute('uv');
    const c = tint(pick(cols, rnd), 0.07, rnd); gs.push(paint(g, c));
  }
  const m = mergeGeometries(gs); m.userData.per = m.index.count / n; return m;
}
let grainG; const grainGeo = () => (grainG ||= new CapsuleGeometry(0.0105, 0.038, 2, 6));
function grains(n, R, h, y0, seed, cols, mat, size = low ? 1.25 : 1) {
  if (low) n = Math.round(n * 0.6);
  const rnd = rng(seed), l = [];
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.98, x = Math.cos(a) * r, z = Math.sin(a) * r; l.push({ p: [x, y0 + mound(x, z, R, h) + rnd() * 0.022, z], r: [(rnd() - 0.5) * 0.8, rnd() * 6.3, 1.57 + (rnd() - 0.5) * 0.8], s: size, c: tint(pick(cols, rnd), 0.06, rnd) }); }
  return inst(grainGeo(), mat, l);
}

// Small cut vegetables and garnish, one geometry each.
const G = {};
const bits = {
  carrot: () => (G.carrot ||= paint(new BoxGeometry(0.12, 0.016, 0.018), '#f07818')),
  cabbage: () => (G.cabbage ||= paint(bent(0.13, 0.03, 0.4), '#d8e8a4', (q, x) => q.offsetHSL(0, 0, x * 0.6))),
  capsi: () => (G.capsi ||= paint(bent(0.13, 0.034, 0.9), '#3f8f2a')),
  capsiSq: () => (G.capsiSq ||= paint(bent(0.13, 0.11, 0.6), '#3c8a29', (q, x, y, z) => q.offsetHSL(0, 0, Math.abs(z) * 0.5))),
  redSq: () => (G.redSq ||= paint(bent(0.12, 0.1, 0.6), '#d1261a')),
  onion: () => (G.onion ||= paint(bent(0.13, 0.1, 0.9), '#f1d6dc', (q, x, y, z) => { if (Math.abs(z) > 0.04) q.set('#b04f7c'); })),
  spring: () => (G.spring ||= paint(new TorusGeometry(0.019, 0.007, 5, 10), '#5fae34')),
  chilli: () => (G.chilli ||= paint(new TorusGeometry(0.018, 0.008, 5, 9), '#d61f12')),
  flake: () => (G.flake ||= paint(new BoxGeometry(0.018, 0.004, 0.014), '#c22312')),
  garlic: () => (G.garlic ||= paint(blobGeo(1, 0.5, 5, 0.9).scale(0.016, 0.012, 0.014), '#e6b765')),
  leaf: () => (G.leaf ||= paint(new SphereGeometry(1, 7, 4).scale(0.03, 0.005, 0.019), '#3f8d2f')),
  seed: () => (G.seed ||= paint(new SphereGeometry(1, 6, 4).scale(0.011, 0.005, 0.007), '#fbf0d2')),
};
function bent(l, w, k) { // a strip with a curl
  const g = new PlaneGeometry(l, w, 6, 2), h = [g]; g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, k * 3 * (l * l / 4 - p.getX(i) ** 2));
  const b = g.clone(); b.translate(0, -0.012, 0); b.index.array.reverse(); h.push(b); const m = mergeGeometries(h); m.deleteAttribute('uv'); m.computeVertexNormals(); return m;
}
function scatter(kind, n, R, h, y0, rnd, M, mat, up = 0.02, s = 1) {
  const l = []; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r; const flat = kind === 'spring' || kind === 'chilli'; l.push({ p: [x, y0 + mound(x, z, R, h) + up + rnd() * 0.02, z], r: [(flat ? 1.57 : 0) + (rnd() - 0.5) * 0.9, rnd() * 6.3, (rnd() - 0.5) * 0.9], s: s * (0.8 + rnd() * 0.45) }); }
  return inst(bits[kind](), mat || M.food, l);
}

// Pieces
const lump = (() => { const c = {}; return (s) => (c[s] ||= (() => { const g = blobGeo(3, 0.55, s, 0.62); g.scale(1, 0.72, 0.85); return g; })()); })();
function cubeGeo(base, top, char = 0.5) { // paneer: a soft cube, toasted on its edges
  const g = new BoxGeometry(1, 0.82, 1, 5, 5, 5); g.deleteAttribute('uv'); const p = g.attributes.position, q = new Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const l = q.length(), k = lerp(1, 0.66 / l, 0.28); p.setXYZ(i, q.x * k, q.y * k, q.z * k); }
  g.computeVertexNormals();
  const t = col(top), b = col('#2b130b'); return paint(g, base, (c, x, y, z) => { const n = noise2(x * 5 + z * 3 + 2, y * 5 - z * 4 + 5); c.lerp(t, smooth(0.35, 0.75, n)); const e = smooth(0.62, 0.86, Math.hypot(x, y, z)); c.lerp(b, char * e * smooth(0.45, 0.7, noise2(x * 7 + 9, z * 7 + y * 6))); });
}
function chaapGeo() { // soya chaap: wound layers on a stick
  const g = new CylinderGeometry(0.5, 0.44, 2.1, 20, 26); g.deleteAttribute('uv'); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.13 * Math.sin(y * 13 + a * 1.4) - 0.35 * smooth(0.75, 1.05, Math.abs(y)); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals(); const b = col('#5a2a10'); return paint(g, '#e9b566', (c, x, y, z) => { c.lerp(b, 0.75 * smooth(0.4, 0.66, noise2(x * 5 + y * 2, z * 5 + y * 3 + 4))); });
}
function mushGeo() { const g = lathe([[0, -0.55], [0.2, -0.55], [0.18, -0.15], [0.5, -0.1], [0.56, 0.1], [0.42, 0.36], [0.18, 0.48], [0, 0.5]], 20); g.deleteAttribute('uv'); const b = col('#4d1c0b'); return paint(g, '#d9803a', (c, x, y, z) => { c.lerp(b, 0.7 * smooth(0.5, 0.72, noise2(x * 6 + 1, z * 6 + y * 5))); }); }
function prawnGeo() {
  const pts = [], N = 16; for (let i = 0; i <= N; i++) { const a = -0.6 + i / N * 4.1; pts.push(V(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42)); }
  const cv = new CatmullRomCurve3(pts), g = new TubeGeometry(cv, 36, 0.2, 10), p = g.attributes.position; g.deleteAttribute('uv');
  const c0 = new Vector3(); for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 11) / 36; cv.getPoint(u, c0); const k = (0.95 - 0.62 * u) * (1 + 0.12 * Math.cos(u * 44)); p.setXYZ(i, c0.x + (p.getX(i) - c0.x) * k, (p.getY(i)) * k, c0.z + (p.getZ(i) - c0.z) * k); }
  g.computeVertexNormals(); const t = new ConeGeometry(0.17, 0.34, 6); t.deleteAttribute('uv'); t.scale(1, 1, 0.35); t.rotateX(Math.PI / 2); t.rotateY(-0.5); t.translate(-0.42, 0, -0.2);
  return paint(mergeGeometries([g, t]), '#f7a06a', (c, x, y, z, i) => { const u = Math.floor(i / 11) / 36; c.lerp(col('#e2451c'), 0.75 * smooth(0.1, 0.9, Math.cos(u * 44) * 0.5 + 0.5) * smooth(0, 1, u + 0.3)); });
}
function lolliGeo() { // a chicken lollipop
  const b = blobGeo(3, 0.42, 9, 0.6); b.scale(0.5, 0.46, 0.5); paint(b, '#c5341a', (c, x, y, z) => c.lerp(col('#5e1208'), smooth(0.45, 0.75, noise2(x * 6 + 3, z * 6 + y * 5))));
  const s = new CylinderGeometry(0.075, 0.09, 0.85, 10); s.translate(0, 0.72, 0); s.deleteAttribute('uv'); const e = new SphereGeometry(0.12, 10, 8); e.translate(0, 1.14, 0); e.deleteAttribute('uv');
  return mergeGeometries([b.index ? b.toNonIndexed() : b, paint(s, '#f3e6cd').toNonIndexed(), paint(e, '#f3e6cd').toNonIndexed()]);
}

// Crockery
const plateGeo = () => (G.plate ||= lathe([[0, 0], [0.3, 0], [0.31, 0.012], [0.42, 0.035], [0.515, 0.085], [0.525, 0.098], [0.508, 0.1], [0.41, 0.052], [0.3, 0.03], [0, 0.03]], 72));
const bowlGeo = () => (G.bowl ||= lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.33, 0.12], [0.42, 0.27], [0.435, 0.3], [0.418, 0.302], [0.32, 0.14], [0.15, 0.05], [0, 0.05]], 72));
function plate(M) { const g = new Group(); g.add(new Mesh(plateGeo(), M.enamel)); const r = new Mesh(new TorusGeometry(0.518, 0.0125, 8, 72), M.rim); r.rotation.x = Math.PI / 2; r.position.y = 0.097; g.add(r); return g; }
function bowl(M, s = 1) { const g = new Group(); g.add(new Mesh(bowlGeo(), M.enamel)); const r = new Mesh(new TorusGeometry(0.428, 0.0125, 8, 72), M.rim); r.rotation.x = Math.PI / 2; r.position.y = 0.302; g.add(r); g.scale.setScalar(s); return g; }
// A round of liquid with a slightly uneven top.
function pool(r, y, c, rough = 0.18, swirl) {
  const g = new Mesh(new CircleGeometry(r, 48), std('#ffffff', rough, 0, { map: tex(256, 256, (k) => {
    k.fillStyle = c; k.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) { const a = hash2(i, 1) * 6.28, q = Math.sqrt(hash2(i, 2)) * 124; k.fillStyle = i % 3 ? 'rgba(255,190,110,.10)' : 'rgba(40,5,0,.12)'; k.beginPath(); k.ellipse(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 3 + hash2(i, 3) * 11, 2 + hash2(i, 4) * 6, a, 0, 7); k.fill(); }
    if (swirl) { k.strokeStyle = swirl; k.lineCap = 'round'; k.lineWidth = 7; k.beginPath(); for (let i = 0; i < 130; i++) { const a = i * 0.13, q = 8 + i * 0.66; k.lineTo(128 + Math.cos(a) * q, 128 + Math.sin(a) * q); } k.stroke(); }
  }) }));
  g.rotation.x = -Math.PI / 2; g.position.y = y; return g;
}

const NOOD = ['#e9b75a', '#e0a546', '#f0c673', '#d99a3c'], RICE = ['#f7ecd0', '#f1dfb4', '#fbf5e4'], FRICE = ['#edcf92', '#e6bd74', '#f4e0b0'];

// Everything the kitchen sends out. Each dish is about one unit across.
function dish(M, kind, seed = 3) {
  const R = rng(seed * 31 + 7), g = new Group(), [base, opt] = kind.split(':');
  const add = (...x) => g.add(...x);
  const veg = (h, r, y, k = 1) => add(scatter('carrot', 9 * k, r, h, y, R, M), scatter('cabbage', 10 * k, r, h, y, R, M), scatter('capsi', 8 * k, r, h, y, R, M), scatter('spring', 14 * k, r, h, y, R, M, null, 0.03));
  const chunks = (n, r, h, y, c, c2, s = 0.085, mat = M.wet) => { const ge = [1, 2, 3].map((i) => paint(lump(i).clone(), c, (q, x, yy, z) => q.lerp(col(c2), smooth(0.4, 0.75, noise2(x * 3 + i, z * 3 + yy * 2))))); ge.forEach((gg, j) => { const l = []; for (let i = j; i < n; i += 3) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * r; l.push({ p: [Math.cos(a) * q, y + mound(Math.cos(a) * q, Math.sin(a) * q, r * 1.15, h) + s * 0.4, Math.sin(a) * q], s: s * (0.85 + R() * 0.4), r: [R() * 6, R() * 6, R() * 6] }); } add(inst(gg, mat, l)); }); };
  const cubes = (geo, n, r, h, y, s, mat = M.wet) => { const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, q = Math.sqrt((i + 0.4) / n) * r; l.push({ p: [Math.cos(a) * q, y + mound(Math.cos(a) * q, Math.sin(a) * q, r * 1.2, h) + s * 0.35, Math.sin(a) * q], s: s * (0.9 + R() * 0.25), r: [R() * 0.7, R() * 6, R() * 0.7] }); } add(inst(geo, mat, l)); };
  const rings = () => { const l = []; for (let i = 0; i < 4; i++) l.push({ p: [0.27 + (i % 2) * 0.06, 0.05 + i * 0.013, -0.18 + i * 0.1], r: [1.57 + (R() - 0.5) * 0.3, 0, 0], s: [1, 1, 1.3] }); add(inst(paint(new TorusGeometry(0.075, 0.011, 6, 26), '#b34a86', (q, x, y, z) => { if (z > 0) q.set('#f4dfe8'); }), M.food, l)); const w = new Mesh(new SphereGeometry(0.08, 14, 8, 0, 3.14), M.lime || (M.lime = std('#9cc93a', 0.45, 0, { side: DoubleSide }))); w.scale.set(1, 1, 0.55); w.position.set(-0.32, 0.075, 0.2); w.rotation.set(-1.2, 0.4, 0); add(w); };

  if (base === 'momo') {
    add(plate(M)); if (opt === 'chilli') add(pool(0.36, 0.045, '#a51d0c', 0.12));
    const full = seed % 2 === 0, n = opt === 'coal' || opt === 'chilli' ? 6 : full ? 9 : 5, l = [];
    for (let i = 0; i < n; i++) { const c = i === 0 && n > 5, a = i / (c || n > 5 ? n - 1 : n) * 6.283 + 0.4, q = c ? 0 : n > 5 ? 0.275 : 0.215; l.push({ p: [Math.cos(a) * q, 0.035, Math.sin(a) * q], s: n > 6 ? 0.225 : 0.29, r: [0, R() * 6, 0] }); }
    add(inst(momoSmall(opt), opt === 'chilli' ? M.wet : M.food, l));
    if (opt === 'chilli') add(scatter('capsiSq', 8, 0.36, 0.1, 0.05, R, M, M.wet), scatter('onion', 7, 0.36, 0.1, 0.05, R, M, M.wet), scatter('spring', 20, 0.36, 0.13, 0.06, R, M)); else { const p = new Mesh(lathe([[0, 0], [0.08, 0], [0.1, 0.06], [0.09, 0.06], [0.075, 0.03], [0, 0.03]], 24), M.enamel), s = pool(0.082, 0.045, '#c31f0e', 0.15); const b = new Group(); b.add(p, s); b.position.set(0.39, 0.06, 0.3); add(b); }
  } else if (base === 'soup' || base === 'thukpa') {
    add(bowl(M, 1.12)); const y = 0.27; add(pool(0.44, y, opt === 'dark' ? '#8a3d12' : base === 'thukpa' ? '#dd9a35' : '#c9782a', 0.08));
    if (base === 'thukpa') { const s = new Mesh(strands(26, 0.33, 0.07, y - 0.02, 5, NOOD, 0.014), M.wet); add(s); veg(0.07, 0.33, y, 1); add(scatter('leaf', 12, 0.24, 0.09, y, R, M, null, 0.05)); if (opt === 'chicken') chunks(7, 0.2, 0.06, y, '#e8c79a', '#b9793d', 0.055); }
    else { add(scatter('carrot', 6, 0.36, 0, y, R, M, null, 0.004), scatter('spring', 26, 0.38, 0, y, R, M, null, 0.006), scatter('cabbage', 6, 0.34, 0, y, R, M, null, 0)); if (opt === 'dark') { const cr = strands(9, 0.17, 0.1, y, 8, ['#d58b2b', '#c4761f'], 0.009, 8, 12); add(new Mesh(cr, M.food)); } }
  } else if (base === 'nood' || base === 'rice' || base === 'chow') {
    add(plate(M)); const h = 0.2, r = 0.4, y = 0.035;
    const hot = opt === 'chilli' || opt === 'hot';
    if (base !== 'nood') add(grains(base === 'chow' ? 560 : 1050, r, h * (base === 'chow' ? 0.9 : 1), y, seed, hot ? ['#e79a4a', '#dd7f35'] : opt === 'jeera' ? RICE : FRICE, M.white2 || (M.white2 = std('#ffffff', 0.55))), new Mesh(new SphereGeometry(1, 28, 12, 0, 6.3, 0, 1.57).scale(r * 0.9, h * 0.72, r * 0.9).translate(0, y, 0), std(hot ? '#cf6a2a' : '#d9b36c', 0.8)));
    if (base !== 'rice') { const s = new Mesh(strands(base === 'chow' ? 38 : 72, r, h, y, seed + 4, hot ? ['#dd8433', '#cf6d27', '#e79a45'] : NOOD, 0.0125), M.wet); add(s); }
    if (opt === 'jeera') add(scatter('leaf', 14, r * 0.6, h, y, R, M, null, 0.03), scatter('seed', 60, r, h, y, R, M, std('#5a3a1c', 0.8), 0.02, 0.9)); else veg(h, r, y, 1);
    if (hot) add(scatter('chilli', 22, r, h, y, R, M, null, 0.035), scatter('garlic', 50, r, h, y, R, M, null, 0.025));
    if (opt === 'chicken') chunks(11, r * 0.8, h, y, '#e0ab6c', '#a5602a', 0.055);
    if (opt === 'egg') chunks(14, r * 0.85, h, y, '#ffd85c', '#fbf3d6', 0.05, M.food);
  } else if (base === 'dry') { // starters tossed in sauce
    add(plate(M)); const S = { potato: ['#d9702a', '#8c2a0c'], manch: ['#7b3518', '#3f150a'], paneer: ['#c23a16', '#7a1a0a'], chicken: ['#b22a12', '#6a1207'] }[opt] || ['#b22a12', '#6a1207'];
    add(pool(0.35, 0.04, S[1], 0.12));
    if (opt === 'potato') { const l = []; for (let i = 0; i < 74; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.34, x = Math.cos(a) * q, z = Math.sin(a) * q; l.push({ p: [x, 0.05 + mound(x, z, 0.38, 0.17) * (0.3 + R() * 0.75), z], r: [(R() - 0.5) * 0.9, R() * 6, (R() - 0.5) * 0.9], s: [0.21, 0.034, 0.034] }); } add(inst(paint(new CapsuleGeometry(0.5, 0.0, 3, 8).rotateZ(Math.PI / 2), S[0], (q, x, y, z) => q.lerp(col(S[1]), 0.5 * smooth(0.3, 0.8, noise2(x * 4, z * 4 + y)))), M.wet, l), scatter('seed', 90, 0.33, 0.17, 0.06, R, M, null, 0.03)); }
    else if (opt === 'paneer') cubes(cubeGeo('#d8562a', '#a8240e', 0.4), 15, 0.29, 0.13, 0.05, 0.12);
    else if (opt === 'lolli') { const l = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; l.push({ p: [Math.cos(a) * 0.23, 0.12, Math.sin(a) * 0.23], s: 0.21, r: [Math.sin(a) * -0.65, 0, Math.cos(a) * 0.65] }); } add(inst(lolliGeo(), M.wet, l)); }
    else if (opt === 'prawn') { const l = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / 8) * 0.29; l.push({ p: [Math.cos(a) * q, 0.09 + (i < 3 ? 0.05 : 0), Math.sin(a) * q], s: 0.17, r: [(R() - 0.5) * 0.6, R() * 6, (R() - 0.5) * 0.6] }); } add(inst(prawnGeo(), M.wet, l)); }
    else chunks(opt === 'manch' ? 13 : 17, 0.3, 0.13, 0.05, S[0], S[1], opt === 'manch' ? 0.1 : 0.088);
    if (opt !== 'potato' && opt !== 'lolli') add(scatter('capsiSq', opt === 'prawn' ? 3 : 8, 0.32, 0.12, 0.06, R, M, M.wet, 0.05), scatter('onion', opt === 'prawn' ? 3 : 7, 0.32, 0.12, 0.06, R, M, M.wet, 0.05));
    add(scatter('spring', 30, 0.32, 0.15, 0.07, R, M, null, 0.07));
  } else if (base === 'tikka') {
    add(plate(M)); rings();
    const ge = opt === 'paneer' ? cubeGeo('#e8842c', '#d5521a', 0.9) : opt === 'chaap' ? chaapGeo() : mushGeo(), l = [], pp = [], rods = [];
    for (let k = 0; k < 2; k++) { const z = -0.13 + k * 0.17; rods.push({ p: [-0.09, 0.115, z], r: [0, 0, 1.57], s: [1, 1, 1] }); for (let i = 0; i < (opt === 'chaap' ? 3 : 4); i++) { if (opt === 'chaap') l.push({ p: [-0.31 + i * 0.2, 0.115, z], s: 0.105, r: [0, 0, 1.57] }); else { l.push({ p: [-0.34 + i * 0.155, 0.115, z], s: opt === 'paneer' ? 0.14 : 0.18, r: [k * 0.4, (R() - 0.5) * 0.3, opt === 'paneer' ? 0 : 1.57] }); if (i < 3) pp.push({ p: [-0.34 + (i + 0.5) * 0.155, 0.115, z], r: [0, 0, 1.4], s: 0.8 }); } } }
    add(inst(ge, M.food, l), inst(new CylinderGeometry(0.007, 0.007, 0.84, 6), M.wood, rods)); if (pp.length) add(inst(bits.capsiSq(), M.food, pp.filter((_, i) => i % 2)), inst(bits.redSq(), M.food, pp.filter((_, i) => i % 2 === 0)));
    add(scatter('leaf', 14, 0.34, 0.06, 0.06, R, M, null, 0.05));
  } else if (base === 'curry') {
    add(bowl(M, 1.06)); const y = 0.255, C = { dal: ['#4e2212', '#fff3dc'], shahi: ['#dd7422', '#ffe9c4'], rajma: ['#8e2d14', null], palak: ['#48702a', '#f4ead0'] }[opt];
    add(pool(0.415, y, C[0], 0.14, C[1]));
    if (opt === 'shahi' || opt === 'palak') cubes(cubeGeo('#fff2d2', '#f7dda6', 0.05), 8, 0.27, 0.02, y - 0.025, 0.115, M.food);
    if (opt === 'rajma' || opt === 'dal') { const l = []; for (let i = 0; i < (opt === 'dal' ? 70 : 34); i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.37; l.push({ p: [Math.cos(a) * q, y, Math.sin(a) * q], s: opt === 'dal' ? [0.02, 0.011, 0.015] : [0.044, 0.024, 0.027], r: [0, R() * 6, 0], c: opt === 'dal' ? '#32140b' : '#7a1f12' }); } add(inst(new SphereGeometry(1, 10, 7), M.white3 || (M.white3 = std('#ffffff', 0.2)), l)); }
    add(scatter('leaf', 9, 0.16, 0, y, R, M, null, 0.015)); if (opt === 'dal') { const b = new Mesh(blobGeo(2, 0.2, 2, 0.9), std('#ffe27a', 0.25)); b.scale.set(0.055, 0.03, 0.05); b.position.set(0.1, y + 0.01, -0.06); add(b); }
  }
  return shade(g);
}

/* ---------- the momo: a round of dough, closed pleat by pleat ---------- */

const PLEATS = 18;
const PROF = [[0, 0], [0.2, 0], [0.38, 0.012], [0.49, 0.09], [0.505, 0.21], [0.42, 0.335], [0.28, 0.42], [0.15, 0.475], [0.085, 0.53], [0.105, 0.6]];
const profCurve = new CatmullRomCurve3(PROF.map(([x, y]) => new Vector3(x, y, 0)));
const profAt = (() => { const q = new Vector3(), T = Array.from({ length: 65 }, (_, i) => profCurve.getPoint(i / 64).clone()); return (u) => { const f = clamp(u, 0, 1) * 64, i = Math.min(63, f | 0); return q.lerpVectors(T[i], T[i + 1], f - i); }; })();

// q pleats are done (0 = flat round, 18 = closed). Writes positions into g.
function momoShape(g, q, Mx, L) {
  const p = g.attributes.position;
  for (let j = 0; j <= L; j++) {
    const v = j / L, pr = profAt(v), cr = pr.x, cy = pr.y;
    for (let i = 0; i < Mx; i++) {
      const u = i / Mx, th = u * 6.28319, done = q >= PLEATS ? 1 : smooth(0, 1, clamp((q - u * PLEATS) * 0.6 + 0.4, 0, 1));
      // closed: folds lean over one another towards the top
      const s = (u * PLEATS + 0.9 * smooth(0.35, 1, v)) % 1, fold = s < 0.72 ? s / 0.72 : (1 - s) / 0.28, amp = 0.23 * smooth(0.36, 0.72, v);
      const r1 = cr * (1 + amp * (fold - 0.55)), y1 = cy + 0.012 * amp * fold;
      const r0 = v * 0.93 * (1 + 0.02 * Math.sin(th * 5 + 1)), y0 = 0.012 + 0.1 * smooth(0.35, 1, v) * (0.8 + 0.35 * Math.sin(th * 7)) * (q > 0 ? 1.7 : 1);
      const r = lerp(r0, r1, done), y = lerp(y0, y1, done), t2 = th + 0.32 * smooth(0.55, 1, v) * done;
      p.setXYZ(j * Mx + i, Math.cos(t2) * r, y, Math.sin(t2) * r);
    }
  }
  p.needsUpdate = true; g.computeVertexNormals(); g.attributes.normal.needsUpdate = true;
}
function momoGeo(Mx = 216, L = 40) {
  const g = new BufferGeometry(), ix = []; g.setAttribute('position', new BufferAttribute(new Float32Array((L + 1) * Mx * 3), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array((L + 1) * Mx * 3).fill(1), 3));
  for (let j = 0; j < L; j++) for (let i = 0; i < Mx; i++) { const a = j * Mx + i, b = j * Mx + (i + 1) % Mx, c = a + Mx, d = b + Mx; ix.push(a, c, b, b, c, d); }
  g.setIndex(ix); momoShape(g, PLEATS, Mx, L); g.userData = { Mx, L }; return g;
}
const COOKED = {
  raw: { a: '#f6ecd2', b: '#efe0bd', c: '#fff8e6', r: 0.75 },
  steam: { a: '#f4e8cb', b: '#e2cd9c', c: '#fffaf0', r: 0.28 },
  oil: { a: '#e0a04a', b: '#a8581c', c: '#f3c676', r: 0.36 },
  coal: { a: '#d2421a', b: '#2c100a', c: '#ee7a2c', r: 0.5 },
  chilli: { a: '#a8240e', b: '#5a0f06', c: '#d8501f', r: 0.14 },
};
// Colour by fire: pale and wet, golden and blistered, charred, or lacquered.
function momoColour(g, mode, seed = 1) {
  const C = COOKED[mode], a = col(C.a), b = col(C.b), hi = col(C.c), q = new Color(), p = g.attributes.position, c = g.attributes.color, { Mx, L } = g.userData;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = ((i / Mx) | 0) / L, u = (i % Mx) / Mx, s = (u * PLEATS + 0.9 * smooth(0.35, 1, v)) % 1, crest = smooth(0.4, 0.75, s) * smooth(1, 0.86, s) * smooth(0.4, 0.75, v), valley = smooth(0.8, 1, s) * smooth(0.4, 0.8, v);
    const n = noise2(x * 4 + seed * 5, z * 4 + y * 5 + seed), n2 = noise2(x * 11 + seed, z * 11 - y * 9);
    q.copy(a).lerp(hi, crest * 0.75);
    if (mode === 'steam') q.lerp(b, 0.35 * valley + 0.4 * smooth(0.12, 0, y));
    else if (mode === 'oil') q.lerp(b, 0.25 * valley + 0.65 * smooth(0.5, 0.8, n) + 0.5 * smooth(0.12, 0, y) + 0.35 * smooth(0.62, 0.75, n2));
    else if (mode === 'coal') q.lerp(b, clamp(0.35 * valley + 0.95 * smooth(0.55, 0.78, n) * (0.4 + 0.6 * smooth(0.1, 0.4, y)) + 0.7 * crest * smooth(0.45, 0.62, n2), 0, 0.95));
    else if (mode === 'chilli') q.lerp(b, 0.5 * valley + 0.35 * smooth(0.45, 0.8, n));
    else q.lerp(b, 0.4 * valley);
    c.setXYZ(i, q.r, q.g, q.b);
  }
  c.needsUpdate = true;
}
const smallM = {};
function momoSmall(mode) { if (smallM[mode]) return smallM[mode]; const g = momoGeo(72, 14); momoColour(g, mode, 2); return (smallM[mode] = g); }

const FILL = { veg: ['#e3e2b8', ['#e08a3c', '#a9bf6a', '#f1ead0', '#6f9a4a', '#efe6c0']], paneer: ['#fbf3dc', ['#fffaf0', '#f4e6c2', '#6aa03e', '#fff4d8']], chicken: ['#d9b18e', ['#e6c6a4', '#c4906a', '#6aa03e', '#dcb08a']] };

function momoView(M, el) {
  const g = new Group(), R = rng(12);
  const mk = std('#ffffff', 0.3, 0, { vertexColors: true, side: DoubleSide }), geo = momoGeo(), G2 = momoGeo();
  // where the six sit
  const spots = [[0, 0.52], [-1.18, 0.46], [1.18, 0.46], [-1.16, -0.62], [0, -0.66], [1.16, -0.62]];
  const main = new Mesh(geo, mk); main.position.set(0, 0, 0.52); main.rotation.y = Math.PI; g.add(main);
  const sibs = spots.slice(1).map(([x, z], i) => { const m = new Mesh(G2, mk); m.position.set(x, 0, z); m.rotation.y = i * 1.7 + 0.6; m.userData.s = 0.95; g.add(m); return m; });

  // one is cut in half, so the filling shows
  const cut = new Group(), plane = new Plane(new Vector3(0, 0, -1), 0), half = new Mesh(G2, mk.clone()); half.material.clippingPlanes = [plane]; half.rotation.y = 0.5; cut.add(half);
  const sh = new Shape(), inn = new Shape(); PROF.forEach(([x, y], i) => { i ? sh.lineTo(x, y) : sh.moveTo(x, y); }); [...PROF].reverse().forEach(([x, y]) => sh.lineTo(-x, y));
  const IN = [[0, 0.055], [0.3, 0.06], [0.42, 0.12], [0.43, 0.21], [0.35, 0.3], [0.2, 0.37], [0, 0.4]]; IN.forEach(([x, y], i) => { i ? inn.lineTo(x, y) : inn.moveTo(x, y); }); [...IN].reverse().forEach(([x, y]) => inn.lineTo(-x, y));
  const rindM = std('#f3e6c6', 0.5), rind = new Mesh(new ShapeGeometry(sh), rindM); rind.position.z = 0.001; const fillG = new Group(); fillG.position.z = 0.006; cut.add(rind, fillG);
  const inside = {}; for (const k in FILL) { const gr = new Group(), base = new Mesh(new ShapeGeometry(inn), std(FILL[k][0], 0.6)); gr.add(base); const l = [], r = rng(5); for (let i = 0; i < 120; i++) { const x = (r() - 0.5) * 0.8, y = 0.08 + r() * 0.29; if (Math.abs(x) > 0.41 - Math.max(0, y - 0.2) * 1.3) continue; const s = k === 'chicken' ? 0.03 : 0.024; l.push({ p: [x, y, 0.004], s: [s * (0.7 + r()), s * (0.6 + r() * 0.8), 0.02], r: [0, 0, r() * 6], c: pick(FILL[k][1], r) }); } gr.add(inst(blobGeo(1, 0.4, 3, 0.85), std('#ffffff', 0.5), l)); fillG.add(gr); inside[k] = gr; }
  cut.position.set(1.18, 0, 0.62); cut.rotation.y = -0.18; g.add(cut);

  // the filling of the one you pleat
  const heap = {}; for (const k in FILL) { const l = [], r = rng(8); for (let i = 0; i < 150; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 0.33; l.push({ p: [Math.cos(a) * q, 0.03 + mound(Math.cos(a) * q, Math.sin(a) * q, 0.36, 0.27) * (0.5 + 0.5 * r()), Math.sin(a) * q], s: 0.034 + r() * 0.03, r: [r() * 6, r() * 6, 0], c: pick(FILL[k][1], r) }); } heap[k] = inst(blobGeo(1, 0.4, 3, 0.75), std('#ffffff', 0.55), l); heap[k].position.z = 0.52; g.add(heap[k]); }

  // the four places
  const set = {}; const st = steam(12, 1.5, 0.34, 1.25); st.g.position.set(0, 0.35, -0.1);
  { const s = new Group(); // aluminium steamer tier with holes
    s.add(new Mesh(lathe([[0, -0.03], [2.02, -0.03], [2.02, 0.4], [2.12, 0.4], [2.12, -0.42], [1.95, -0.42], [1.95, -0.06], [0, -0.06]], 96), M.alu)); const h = []; for (let i = 0; i < 240; i++) { const a = i * 2.39996, q = Math.sqrt(i / 240) * 1.93; h.push({ p: [Math.cos(a) * q, -0.026, Math.sin(a) * q], r: [-1.5708, 0, 0] }); } s.add(inst(new CircleGeometry(0.036, 12), std('#4c4d50', 0.6), h, false)); for (const x of [-2.12, 2.12]) { const k = new Mesh(new TorusGeometry(0.2, 0.035, 8, 20, 3.14), M.alu); k.position.set(x, 0.1, 0); k.rotation.set(Math.PI / 2, 0, x > 0 ? -1.57 : 1.57); s.add(k); }
    s.add(st.g); set.steam = s; }
  const bub = []; let oilB;
  { const s = new Group(); s.add(new Mesh(lathe([[0, -0.5], [1.2, -0.42], [1.8, -0.1], [2.12, 0.3], [2.2, 0.34], [2.18, 0.38], [2.06, 0.33], [1.76, -0.02], [1.2, -0.34], [0, -0.42]], 96), M.iron)); const o = new Mesh(new CircleGeometry(1.93, 72), std('#c9851f', 0.06, 0, { transparent: true, opacity: 0.86 })); o.rotation.x = -Math.PI / 2; o.position.y = 0.13; o.renderOrder = 1; s.add(o);
    for (let i = 0; i < 150; i++) { const k = spots[i % 6], a = R() * 6.283, q = 0.47 + R() * R() * 0.22; bub.push([k[0] + Math.cos(a) * q, k[1] + Math.sin(a) * q, R(), 0.018 + R() * 0.036]); } oilB = inst(new SphereGeometry(1, 10, 6, 0, 6.3, 0, 1.57), std('#ffe2a0', 0.08, 0, { transparent: true, opacity: 0.72 }), bub.map((b) => ({ p: [b[0], 0.13, b[1]], s: b[3] })), false); oilB.renderOrder = 2; s.add(oilB);
    for (const x of [-1, 1]) { const k = new Mesh(new TorusGeometry(0.26, 0.05, 10, 24), M.iron); k.position.set(x * 2.36, 0.36, 0); k.rotation.x = 1.3; s.add(k); } set.oil = s; }
  const bed = coalBed(low ? 260 : 520, 4.1, 2.5, R), heat = new PointLight('#ff5a1a', 0, 6, 1.4); heat.position.set(0, -0.1, 0.2);
  { const s = new Group(); bed.g.position.y = -0.42; s.add(bed.g, heat); for (const [w, d, x, z] of [[4.3, 0.12, 0, 1.28], [4.3, 0.12, 0, -1.36], [0.12, 2.76, -2.15, -0.04], [0.12, 2.76, 2.15, -0.04]]) s.add(box(w, 0.62, d, M.iron, x, -0.24, z)); for (const z of [0.5, -0.64]) { const r = cyl(0.022, 0.022, 5.1, M.steel, 0.25, 0.24, z, 10); r.rotation.z = Math.PI / 2; s.add(r); const k = new Mesh(new TorusGeometry(0.085, 0.02, 8, 20), M.steel); k.position.set(2.88, 0.24, z); s.add(k); } set.coal = s; }
  { const s = new Group(), p = plate(M); p.scale.setScalar(4.15); p.position.y = -0.16; s.add(p); const cg = new CircleGeometry(1, 120); cg.rotateX(-Math.PI / 2); { const q = cg.attributes.position; for (let i = 1; i < q.count; i++) { const a = i / 120 * 6.283, k = 1 + 0.05 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 9); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } cg.deleteAttribute('uv'); } const sauce = new Mesh(cg, M.wet.clone()); paint(sauce.geometry, '#96180a', (q, x, y, z) => q.lerp(col('#c93a12'), smooth(0.45, 0.8, noise2(x * 6, z * 6)))); sauce.scale.set(1.62, 1, 1.24); sauce.position.set(0, 0.03, -0.02); s.add(sauce);
    const l1 = [], l2 = [], l3 = []; for (let i = 0; i < 17; i++) { const a = i * 2.4 + 0.3, q = 0.35 + (i / 17) * 1.35, it = { p: [Math.cos(a) * q, 0.1 + R() * 0.05, Math.sin(a) * q * 0.82], r: [(R() - 0.5) * 0.7, R() * 6, (R() - 0.5) * 0.7], s: 1.7 + R() * 0.8 }; (i % 3 === 0 ? l1 : i % 3 === 1 ? l2 : l3).push(it); } s.add(inst(bits.capsiSq(), M.wet, l1), inst(bits.redSq(), M.wet, l2), inst(bits.onion(), M.wet, l3));
    const sp = [], se = []; for (let i = 0; i < 90; i++) { const k = spots[i % 6], a = R() * 6.283, q = R() * 0.42; const y = q < 0.12 ? 0.56 : 0.5 - q * 0.42; (i % 2 ? sp : se).push({ p: [k[0] + Math.cos(a) * q, y - 0.0, k[1] + Math.sin(a) * q], r: [i % 2 ? 1.2 + R() * 0.6 : 0, R() * 6, 0], s: i % 2 ? 2.4 : 2.6 }); } s.add(inst(bits.spring(), M.food, sp), inst(bits.seed(), M.food, se)); set.chilli = s; }
  { const s = new Group(); const b = box(4.6, 0.16, 3.1, M.wood, 0, -0.085, -0.05); s.add(b); const fl = new Mesh(new CircleGeometry(1.25, 40), std('#ffffff', 1, 0, { transparent: true, opacity: 0.5, map: tex(256, 256, (k) => { k.clearRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { const a = hash2(i, 1) * 6.28, q = Math.pow(hash2(i, 2), 0.7) * 126; k.fillStyle = `rgba(255,252,240,${0.5 * (1 - q / 130)})`; k.beginPath(); k.arc(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, 1 + hash2(i, 3) * 6, 0, 7); k.fill(); } }) })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.002, 0.45); s.add(fl);
    const pin = new Group(); const pr = cyl(0.1, 0.1, 1.15, M.white, 0, 0, 0, 20); pr.material = std('#d9b483', 0.6); pin.add(pr, cyl(0.045, 0.055, 0.32, pr.material, 0, 0.72, 0, 14), cyl(0.055, 0.045, 0.32, pr.material, 0, -0.72, 0, 14)); pin.rotation.set(Math.PI / 2, 0, 1.15); pin.position.set(-1.35, 0.1, -0.75); s.add(pin); for (const [x, z] of [[1.25, -0.8], [1.5, -0.3], [0.8, -1.0]]) { const d = ball(0.2, std('#f3e7ca', 0.8), x, 0.13, z, 20); d.scale.y = 0.72; s.add(d); } set.raw = s; }
  for (const k in set) { shade(set[k]); g.add(set[k]); }
  oilB.castShadow = false;

  let shown = '', mode = '', q = PLEATS, pop = 1, fillK = '', close = 1;
  const settle = (raw) => { sibs.forEach((m, i) => { m.visible = !raw && i !== 1; }); cut.visible = !raw; };
  function apply() {
    const pl = +(el.dataset.pleat ?? PLEATS), fire = el.dataset.fire || 'steam', f = el.dataset.fill || 'veg', want = pl >= PLEATS ? fire : 'raw';
    if (f !== fillK) { fillK = f; for (const k in heap) heap[k].visible = false; for (const k in inside) inside[k].visible = k === f; }
    if (want !== mode) { mode = want; for (const k in set) set[k].visible = k === mode; momoColour(geo, mode, 1); momoColour(G2, mode, 4); mk.roughness = half.material.roughness = COOKED[mode].r; rindM.color.set(mode === 'steam' || mode === 'raw' ? '#f3e6c6' : COOKED[mode].a); settle(mode === 'raw'); heat.intensity = mode === 'coal' ? 3 : 0; if (shown) pop = 0; shown = mode; const up = mode === 'coal' ? 0.08 : mode === 'oil' ? -0.02 : 0; [main, ...sibs, cut].forEach((m) => { m.position.y = up; }); for (const k in heap) heap[k].position.y = up; }
    return pl;
  }
  apply();
  shade(g);
  return {
    group: g, raw: true, fov: 26, rot: 0, clamp: 0.6, spin: 0, still: true, sun: [-2.6, 5, 2.4], cast: 3.4, envI: 0.8,
    fit(cam, a) { const w = 5.0, h = 3.5, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan) + 0.8; cam.position.set(0, d * 0.56 + 0.1, d * 0.83); cam.lookAt(0, 0.06, 0); },
    update(t, dt, v, still) {
      clock.value = still ? 1.4 : t; const target = apply(); let busy = false;
      if (Math.abs(q - target) > 0.01) { q = still ? target : q + (target - q) * Math.min(1, dt * (target >= PLEATS || target === 0 ? 7 : 9)); if (Math.abs(q - target) < 0.02) q = target; momoShape(geo, q, geo.userData.Mx, geo.userData.L); busy = true; }
      heap[fillK].visible = q < PLEATS - 0.5; heap[fillK].scale.setScalar(lerp(1, 0.86, clamp(q / PLEATS, 0, 1)));
      if (pop < 1) { pop = still ? 1 : Math.min(1, pop + dt * 1.7); busy = true; }
      [main, sibs[0], sibs[2], sibs[3], sibs[4], cut].forEach((m, i) => { const k = mode === 'raw' ? 1 : backOut(seg01(pop, i * 0.08, 0.6 + i * 0.08)), b = i ? 0.95 : 1; m.scale.set(b, b * tiny(k), b); });
      if (mode === 'steam') st.tick(t, still); if (mode === 'coal') bed.tick(still ? 0 : t);
      if (mode === 'oil') { bub.forEach((b, i) => { const u = (still ? b[2] : t * 1.6 + b[2] * 9) % 1; tmp.position.set(b[0], 0.13, b[1]); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(tiny(b[3] * Math.sin(u * Math.PI))); tmp.updateMatrix(); oilB.setMatrixAt(i, tmp.matrix); }); oilB.instanceMatrix.needsUpdate = true; }
      // the half that is cut always faces the camera's side
      cut.updateWorldMatrix(true, false); plane.normal.set(0, 0, -1).transformDirection(cut.matrixWorld); plane.constant = -plane.normal.dot(tmpV.setFromMatrixPosition(cut.matrixWorld));
      return busy;
    },
  };
}
const tmpV = new Vector3();

/* ---------- rice, noodles, or both on one plate ---------- */

function mixView(M, el) {
  const g = new Group(), R = rng(21), p = plate(M); p.scale.setScalar(4.1); g.add(p);
  const RR = 1.62, H = 0.78, Y = 0.13, NS = low ? 130 : 270, NG = low ? 1500 : 3000;
  const nm = std('#ffffff', 0.32, 0, { vertexColors: true }), sg = strands(NS, RR, H, Y, 3, NOOD, 0.029, 22, 32, 5), noodles = new Mesh(sg, nm); g.add(noodles);
  const gm = std('#ffffff', 0.5), G0 = grainGeo().clone().scale(3.1, 3.1, 3.1), rnd = rng(5), l = [];
  for (let i = 0; i < NG; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * RR * 0.99, x = Math.cos(a) * r, z = Math.sin(a) * r; l.push({ p: [x, Y + mound(x, z, RR, H) + rnd() * 0.07, z], r: [(rnd() - 0.5) * 0.8, rnd() * 6.3, 1.57 + (rnd() - 0.5) * 0.8], s: 1, c: tint(pick(FRICE, rnd), 0.06, rnd) }); }
  const rice = inst(G0, gm, l); g.add(rice);
  const under = new Mesh(new SphereGeometry(1, 40, 14, 0, 6.3, 0, 1.57), std('#d9b063', 0.85)); under.scale.set(RR * 0.87, H * 0.74, RR * 0.87); under.position.y = Y - 0.03; g.add(under);

  const lay = (geo, n, s, up, mat = M.wet, spread = 0.9, lie = 0.8) => { const q = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * RR * spread, x = Math.cos(a) * r, z = Math.sin(a) * r; q.push({ p: [x, Y + mound(x, z, RR, H) + up + R() * 0.06, z], r: [(R() - 0.5) * lie, R() * 6.3, (R() - 0.5) * lie], s: s * (0.8 + R() * 0.4) }); } const m = inst(geo, mat, q); m.userData = { q, k: 0, to: 0 }; g.add(m); return m; };
  const veg = [lay(bits.carrot(), 34, 3, 0.05), lay(bits.cabbage(), 30, 3, 0.03), lay(bits.capsi(), 26, 3, 0.04), lay(bits.spring().clone().rotateX(1.57), 54, 3.4, 0.09, M.food)];
  const piece = (a, b, sd, s, sq = 1) => { const e = paint(lump(sd).clone(), a, (q, x, y, z) => q.lerp(col(b), smooth(0.4, 0.72, noise2(x * 3 + sd, z * 3 + y * 2)))); e.scale(s, s * sq, s); return e; };
  const extra = {
    none: [], paneer: [lay(cubeGeo('#f8dc9c', '#d98a34', 0.5).scale(0.25, 0.25, 0.25), 17, 1, 0.09)], egg: [lay(piece('#ffd75a', '#fff6d8', 1, 0.17, 0.55), 22, 1, 0.07, M.food), lay(piece('#ffe07a', '#fffaf0', 2, 0.13, 0.55), 16, 1, 0.07, M.food)],
    chicken: [lay(piece('#e2ad6e', '#98531f', 2, 0.19), 13, 1, 0.09), lay(piece('#dca25f', '#a8602a', 3, 0.16), 11, 1, 0.09)],
    prawn: [lay(prawnGeo().scale(0.3, 0.3, 0.3), 9, 1, 0.13, M.wet, 0.78, 0.6)],
  };
  const hot = [lay(bits.garlic(), 90, 3, 0.05, M.food), lay(bits.flake(), 110, 2.6, 0.06, M.food), lay(bits.chilli().clone().rotateX(1.57), 40, 3.2, 0.09, M.wet)];
  // chopsticks resting on the rim, and a fork for everybody else
  const cs = new Group(); for (const z of [-0.09, 0.09]) { const s = cyl(0.026, 0.045, 2.8, M.dado, 0, 0, z, 10); s.rotation.z = Math.PI / 2; s.rotation.y = z * 0.35; cs.add(s); } cs.position.set(0.95, 0.45, 1.74); cs.rotation.set(0, 0.3, 0.03); g.add(cs);
  const fk = new Group(); { const s = new Shape(); s.moveTo(-0.045, 0); s.lineTo(0.045, 0); s.lineTo(0.035, 1.3); s.quadraticCurveTo(0.17, 1.42, 0.17, 1.62); s.lineTo(0.16, 2.05); s.lineTo(0.12, 2.05); s.lineTo(0.11, 1.68); for (const x of [0.05, -0.05]) { s.lineTo(x + 0.02, 1.68); s.lineTo(x + 0.02, 2.05); s.lineTo(x - 0.02, 2.05); s.lineTo(x - 0.02, 1.68); } s.lineTo(-0.11, 1.68); s.lineTo(-0.12, 2.05); s.lineTo(-0.16, 2.05); s.lineTo(-0.17, 1.62); s.quadraticCurveTo(-0.17, 1.42, -0.035, 1.3); s.closePath(); const f = new Mesh(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), M.steel); f.rotation.x = -Math.PI / 2; fk.add(f); } fk.position.set(-2.55, 0.02, 1.15); fk.rotation.y = 0.08; g.add(fk);
  const st = steam(9, 1.15, 0.24, 0.72); st.g.position.set(0, 0.8, 0); g.add(st.g);
  shade(g);
  let mix = -1, heat = -1; const cold = col('#ffffff'), warm = [col('#ffffff'), col('#ffeace'), col('#ffbd86'), col('#ff8a55')];
  const grow = (m, dt, still) => { const u = m.userData; if (u.k === u.to) { m.visible = u.k > 0; return false; } u.k = still ? u.to : u.to > u.k ? Math.min(u.to, u.k + dt * 2.1) : Math.max(u.to, u.k - dt * 3.4); m.visible = u.k > 0; const n = u.q.length; u.q.forEach((it, i) => { const k = clamp(u.k * 1.9 - (i / n) * 0.9, 0, 1), e = 1 - (1 - k) ** 3; tmp.position.set(it.p[0], it.p[1] + (1 - e) * 1.7, it.p[2]); tmp.rotation.set(it.r[0] + (1 - e) * 5, it.r[1], it.r[2]); tmp.scale.setScalar(tiny(it.s * smooth(0, 0.25, k))); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); m.instanceMatrix.needsUpdate = true; return true; };
  veg.forEach((m) => { m.userData.to = 1; });
  let first = true;
  return {
    group: g, raw: true, fov: 26, rot: 0, spin: 0, clamp: 3.2, still: true, sun: [-2.4, 5, 1.6], cast: 3.2, envI: 0.78,
    fit(cam, a) { fk.visible = a > 1.42; const w = a > 1.42 ? 5.3 : 5.0, h = 3.9, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan) + 0.7; cam.position.set(0, d * 0.62, d * 0.78); cam.lookAt(0, 0.24, 0); },
    update(t, dt, v, still) {
      const m = +(el.dataset.mix ?? 50) / 100, h = +(el.dataset.hot ?? 1), add = el.dataset.add || 'none', q = still || first; let busy = false;
      if (mix < 0) { mix = m; heat = h; } if (Math.abs(mix - m) > 0.002) { mix = still ? m : ease(mix, m, dt, 9); busy = true; } if (Math.abs(heat - h) > 0.01) { heat = still ? h : ease(heat, h, dt, 4); busy = true; }
      const nk = smooth(0, 0.62, mix), rk = smooth(1, 0.42, mix); sg.setDrawRange(0, Math.round(NS * nk) * sg.userData.per); noodles.visible = nk > 0.001; rice.count = Math.round(NG * rk);
      const i0 = Math.min(2, heat | 0); cold.lerpColors(warm[i0], warm[i0 + 1], heat - i0); nm.color.copy(cold); gm.color.copy(cold); under.material.color.set('#d9b063').multiply(cold);
      for (const k in extra) extra[k].forEach((x) => { x.userData.to = k === add ? 1 : 0; }); hot.forEach((x, i) => { x.userData.to = h > i ? Math.min(1, 0.35 + (h - i) * 0.33) : 0; });
      for (const x of [...veg, ...hot, ...Object.values(extra).flat()]) if (grow(x, dt, q)) busy = true; first = false;
      st.tick(t, still); return busy;
    },
  };
}

/* ---------- the kitchen: four fires in one row ---------- */

// An arm in two pieces that bends at the elbow.
function arm(sleeve, skin, r = 0.1) {
  const A = 0.46, B = 0.5, up = new Mesh(new CylinderGeometry(r * 0.86, r, 1, 14), sleeve), lo = new Mesh(new CylinderGeometry(r * 0.56, r * 0.72, 1, 14), skin), el = ball(r * 0.86, sleeve, 0, 0, 0, 14), hand = ball(r * 0.82, skin, 0, 0, 0, 14), g = new Group(); g.add(up, lo, el, hand);
  const d = new Vector3(), e = new Vector3(), bend = new Vector3();
  const put = (m, a, b) => { d.copy(b).sub(a); const l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); };
  g.set = (s, h, out) => { d.copy(h).sub(s); const l = Math.min(d.length(), A + B - 0.01), k = (A * A - B * B + l * l) / (2 * l), q = Math.sqrt(Math.max(0, A * A - k * k)); d.normalize(); bend.copy(out).addScaledVector(d, -out.dot(d)).normalize(); e.copy(s).addScaledVector(d, k).addScaledVector(bend, q); el.position.copy(e); hand.position.copy(h); put(up, s, e); put(lo, e, h); };
  return g;
}
function cook(M, o) { // from the waist up; the range hides the rest
  const g = new Group(), coat = std(o.coat, 0.8), ap = std(o.apron, 0.75), sk = std(o.skin, 0.62), hair = std('#1d1514', 0.6);
  const body = new Mesh(lathe([[0.36, 0.7], [0.35, 1.2], [0.39, 1.62], [0.37, 1.9], [0.24, 2.06], [0.12, 2.12], [0.1, 2.24]], 40), coat); body.scale.z = 0.7; g.add(body);
  const a = new Mesh(new LatheGeometry([[0.385, 0.7], [0.375, 1.2], [0.4, 1.58], [0.396, 1.72]].map(([x, y]) => new Vector2(x, y)), 30, -1.05, 2.1), ap); a.scale.z = 0.74; a.material.side = DoubleSide; g.add(a);
  for (const s of [-1, 1]) g.add(beam(V(s * 0.24, 1.7, 0.225), V(s * 0.13, 2.05, 0.1), 0.02, ap));
  const sc = new Mesh(new TorusGeometry(0.135, 0.042, 10, 26), std(o.scarf, 0.7)); sc.rotation.x = Math.PI / 2 - 0.15; sc.position.set(0, 2.1, 0.01); g.add(sc, cyl(0.095, 0.1, 0.2, sk, 0, 2.18, 0, 16));
  const head = new Group(); head.position.set(0, 2.46, 0.02); g.add(head);
  const f = ball(0.225, sk, 0, 0, 0, 30); f.scale.set(0.94, 1.12, 0.96); head.add(f); const jaw = ball(0.17, sk, 0, -0.1, 0.03, 22); jaw.scale.set(1, 0.85, 1); head.add(jaw);
  for (const s of [-1, 1]) { const e = ball(0.052, sk, s * 0.21, -0.01, -0.01, 12); e.scale.x = 0.5; head.add(e); head.add(ball(0.0215, hair, s * 0.078, 0.022, 0.2, 10)); const b = beam(V(s * 0.045, 0.1, 0.208), V(s * 0.12, 0.09 - (o.brow || 0), 0.187), 0.0105, hair, 6); head.add(b); }
  const nose = ball(0.034, sk, 0, -0.035, 0.225, 12); nose.scale.set(0.95, 1.05, 1); head.add(nose);
  if (o.tache) for (const s of [-1, 1]) { const m = beam(V(s * 0.004, -0.085, 0.222), V(s * 0.085, -0.108, 0.19), 0.017, hair, 8); head.add(m); }
  const smile = new Mesh(new TorusGeometry(0.052, 0.0085, 6, 16, 2.2), std('#7d2c26', 0.6)); smile.rotation.z = Math.PI + 0.47; smile.position.set(0, -0.095, 0.2); smile.rotation.x = 0.2; head.add(smile);
  const h2 = new Mesh(new SphereGeometry(0.232, 24, 12, 0, 6.3, 0, 1.45), hair); h2.scale.set(0.96, 1.1, 1); h2.position.set(0, 0.03, -0.03); h2.rotation.x = -0.3; head.add(h2);
  const cap = std(o.cap, 0.8); if (o.topi) { const c = new Mesh(lathe([[0.215, 0], [0.2, 0.13], [0.13, 0.2], [0, 0.215]], 26), cap); c.position.set(0, 0.11, 0); c.scale.z = 1.04; head.add(c); } else { head.add(cyl(0.225, 0.216, 0.11, cap, 0, 0.15, 0.005, 26)); const t = ball(0.228, cap, 0, 0.21, 0, 22); t.scale.y = 0.5; head.add(t); }
  const la = arm(coat, sk), ra = arm(coat, sk); g.add(la, ra);
  return { g, head, la, ra, SL: V(-0.35, 1.9, 0.02), SR: V(0.35, 1.9, 0.02) };
}

const STN = { steam: -3.35, wok: -1.05, coal: 1.35, slow: 3.5 };
function lineView(M, el) {
  const g = new Group(), R = rng(4), TOP = 0.98;

  // the wall: oil-painted up to the shoulder; above it the page's own yellow shows
  const wall = tex(512, 256, (c) => { c.fillStyle = '#5a1021'; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(${i % 2 ? '255,170,150' : '20,0,5'},${0.02 + hash2(i, 1) * 0.035})`; c.fillRect(hash2(i, 2) * 512, hash2(i, 3) * 256, 2 + hash2(i, 4) * 6, 20 + hash2(i, 5) * 90); } }); wall.wrapS = wall.wrapT = RepeatWrapping; wall.repeat.set(12, 1);
  const Z = -1.75, WH = 2.36; g.add(box(60, WH, 0.1, std('#ffffff', 0.42, 0, { map: wall }), 0, WH / 2, Z), box(60, 0.07, 0.12, M.white, 0, WH + 0.035, Z), box(60, 0.05, 0.125, M.chilli, 0, WH + 0.095, Z));
  // the name on the wall, and each fire's dish beside its knob
  { const t = tex(1024, 400, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 300px ${FACE}`; c.fillStyle = '#2d0610'; c.fillText('लपट', 520, 222); c.fillStyle = '#ffc02e'; c.fillText('लपट', 508, 210); }); const m = new Mesh(new PlaneGeometry(2.0, 0.78), std('#ffffff', 0.5, 0, { map: t, transparent: true })); m.position.set(0.3, 1.82, Z + 0.06); g.add(m); }
  const words = [['steam', 'मोमो'], ['wok', 'चाउमीन'], ['coal', 'तंदूरी'], ['slow', 'दाल मखनी']];
  words.forEach(([k, w]) => { const t = tex(512, 160, (c) => { c.clearRect(0, 0, 512, 160); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 104px ${FACE}`; c.fillStyle = '#5a1021'; c.fillText(w, 256, 86); }); const m = new Mesh(new PlaneGeometry(1.1, 0.344), std('#ffffff', 0.5, 0, { map: t, transparent: true })); m.position.set(STN[k] + (k === 'slow' ? 0.82 : 0.76), 0.6, 0.594); g.add(m); });

  // counters
  const X0 = -4.45, X1 = 4.45; g.add(box(X1 - X0, 0.1, 1.5, M.steel, 0, TOP - 0.05, -0.1), box(X1 - X0, 0.9, 1.4, std('#e3e6e6', 0.42, 0.3), 0, 0.45, -0.12));
  for (const s of [-1, 1]) { g.add(box(14, 0.09, 1.4, M.steel, s * (X1 + 7.06), 0.9, -0.12), box(14, 0.84, 1.3, std('#d9dcdc', 0.45, 0.3), s * (X1 + 7.06), 0.42, -0.14)); }
  const nl = []; for (let i = 0; i < 34; i++) nl.push({ p: [-16.75 + i * 1.12, 0.46, 0.585], s: [0.012, 0.74, 0.01] }); g.add(inst(new BoxGeometry(1, 1, 1), std('#6e7476', 0.5, 0.5), nl));
  const knobs = {}; for (const k in STN) { const kn = new Group(); kn.add(cyl(0.135, 0.155, 0.1, M.chilli, 0, 0.05, 0, 30), box(0.035, 0.05, 0.2, M.white, 0, 0.11, -0.01)); kn.rotation.x = Math.PI / 2; const h = new Group(); h.add(kn); h.position.set(STN[k], 0.62, 0.59); g.add(h); const ring = cyl(0.21, 0.21, 0.012, M.enamel, 0, 0, 0, 30); ring.rotation.x = Math.PI / 2; h.add(ring); knobs[k] = h; }

  const burner = (x, r) => { const b = new Group(); b.add(cyl(r * 0.6, r * 0.75, 0.05, M.iron, 0, 0.02, 0, 26)); const t = new Mesh(new TorusGeometry(r * 1.05, 0.028, 8, 36), M.iron); t.rotation.x = Math.PI / 2; t.position.y = 0.2; b.add(t); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; b.add(beam(V(Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 1.05), V(Math.cos(a) * r * 1.05, 0.21, Math.sin(a) * r * 1.05), 0.026, M.iron), beam(V(Math.cos(a) * r * 1.05, 0.2, Math.sin(a) * r * 1.05), V(Math.cos(a) * r * 0.55, 0.2, Math.sin(a) * r * 0.55), 0.022, M.iron)); } b.position.set(x, TOP, 0); g.add(b); return b; };

  /* steam: an aluminium momo steamer, four tiers and a lid */
  const sx = STN.steam; burner(sx, 0.5); const fs = gasRing(0.36, 26); fs.position.set(sx, TOP + 0.03, 0); g.add(fs);
  const tier = lathe([[0, 0], [0.6, 0], [0.62, 0.02], [0.62, 0.25], [0.645, 0.262], [0.645, 0.29], [0.6, 0.29], [0.6, 0.03], [0, 0.03]], 64);
  const potS = new Mesh(lathe([[0, 0], [0.5, 0], [0.58, 0.05], [0.6, 0.36], [0.63, 0.38], [0.6, 0.4]], 64), M.alu); potS.position.set(sx, TOP + 0.22, 0); g.add(potS);
  const tiers = new Group(); for (let i = 0; i < 3; i++) { const t = new Mesh(tier, M.alu); t.position.y = i * 0.29; tiers.add(t); for (const s of [-1, 1]) { const h = new Mesh(new TorusGeometry(0.075, 0.014, 6, 14, 3.14), M.alu); h.position.set(s * 0.625, i * 0.29 + 0.14, 0); h.rotation.set(0, 0, s > 0 ? -1.57 : 1.57); tiers.add(h); } } tiers.position.set(sx, TOP + 0.6, 0); g.add(tiers);
  const mo = []; for (let i = 0; i < 9; i++) { const c = i === 0, a = i * 0.785; mo.push({ p: [sx + (c ? 0 : Math.cos(a) * 0.4), TOP + 1.38, c ? 0 : Math.sin(a) * 0.4], s: 0.33, r: [0, i * 1.3, 0] }); } g.add(inst(momoSmall('steam'), std('#ffffff', 0.3, 0, { vertexColors: true }), mo));
  const lid = new Group(); lid.add(new Mesh(lathe([[0.65, 0], [0.64, 0.05], [0.45, 0.17], [0.2, 0.23], [0, 0.24]], 56), std('#d9dcdc', 0.4, 0.75, { side: DoubleSide })), ball(0.06, M.iron, 0, 0.28, 0, 14)); g.add(lid);
  const s1 = steam(12, 0.85, 0.34, 0.85); s1.g.position.set(sx, TOP + 1.5, 0); g.add(s1.g);

  /* high flame: the wok */
  const wx = STN.wok, WR = 0.72; burner(wx, 0.42); const fw = gasRing(0.3, 30, 2); fw.position.set(wx, TOP + 0.04, 0); g.add(fw);
  const flares = [[-0.34, -0.3, 0.85, 1.35, 1], [0.05, -0.48, 1.0, 1.62, 2], [0.42, -0.34, 0.9, 1.45, 3], [0.62, -0.02, 0.6, 1.05, 4], [-0.6, -0.04, 0.5, 0.85, 5]].map(([x, z, w, h, s]) => { const f = flame(w, h, s, 0.1); f.position.set(wx + x, TOP + 0.12, z); g.add(f); return f; });
  const lick = [[-0.3, 0.34], [0, 0.42], [0.32, 0.32]].map(([x, z], i) => { const f = flame(0.42, 0.42, 7 + i, 0.42); f.position.set(wx + x, TOP + 0.05, z); g.add(f); return f; });
  const wok = new Group(); g.add(wok); const wm = std('#3a3433', 0.34, 0.7, { side: DoubleSide });
  const bowlY = (r) => 0.42 * (r / WR) ** 2; const wp = []; for (let i = 0; i <= 14; i++) wp.push([i / 14 * WR, bowlY(i / 14 * WR)]); wp.push([WR + 0.02, 0.43], [WR + 0.02, 0.45]); wok.add(new Mesh(lathe(wp, 64), wm)); const wr = new Mesh(new TorusGeometry(WR + 0.012, 0.018, 8, 64), wm); wr.rotation.x = Math.PI / 2; wr.position.y = 0.44; wok.add(wr);
  wok.add(beam(V(-WR, 0.4, -0.16), V(-WR - 0.42, 0.56, -0.38), 0.036, wm, 12), beam(V(-WR - 0.3, 0.51, -0.315), V(-WR - 0.62, 0.64, -0.485), 0.046, M.wood, 12));
  const heapN = new Mesh(strands(low ? 34 : 62, 0.5, 0.17, 0.17, 9, NOOD, 0.017, 18, 22), M.wet); wok.add(heapN); const under = new Mesh(new SphereGeometry(1, 24, 10, 0, 6.3, 0, 1.57), std('#b97f35', 0.6)); under.scale.set(0.46, 0.05, 0.46); under.position.y = 0.17; wok.add(under);
  const rv = rng(3); [['carrot', 14], ['cabbage', 12], ['capsi', 12], ['spring', 18]].forEach(([k, n]) => heapN.add(scatter(k, n, 0.46, 0.17, 0.17, rv, M, null, 0.03, 1.15)));
  // what is in the air during a toss
  const air = []; const NT = low ? 34 : 60; const loop = (s) => { const r = rng(s), pts = []; let a = r() * 6; let x = 0, y = 0, z = 0; for (let i = 0; i < 9; i++) { pts.push(V(x, y, z)); a += 0.5 + r() * 0.5; x += Math.cos(a) * 0.06; y += Math.sin(a) * 0.05; z += (r() - 0.5) * 0.05; } const t = new TubeGeometry(new CatmullRomCurve3(pts), 20, 0.0165, 5); t.deleteAttribute('uv'); t.center(); return paint(t, NOOD[s % 4]); };
  [loop(1), loop(2), loop(3), loop(6)].forEach((ge, k) => { const n = (NT / 4) | 0; air.push({ m: inst(ge, M.wet, Array.from({ length: n }, () => ({ p: [0, 0, 0], s: 0.001 }))), n, k, s: 1.25 }); });
  ['carrot', 'capsi', 'cabbage', 'spring'].forEach((b, k) => { const n = low ? 7 : 12; air.push({ m: inst(bits[b](), M.food, Array.from({ length: n }, () => ({ p: [0, 0, 0], s: 0.001 }))), n, k: k + 4, s: b === 'spring' ? 1.5 : 1.15 }); });
  air.forEach((a) => g.add(a.m));
  const ladle = new Group(); ladle.add(beam(V(0, 0, 0), V(0, 0.95, 0), 0.018, M.steel), (() => { const b = new Mesh(new SphereGeometry(0.115, 20, 10, 0, 6.3, 1.57, 1.57), std('#cfd3d4', 0.3, 0.9, { side: DoubleSide })); b.position.y = -0.0; return b; })()); g.add(ladle);
  const chef = cook(M, { coat: '#f4f1ea', apron: '#1f49c9', skin: '#b57d55', scarf: '#d92c1a', cap: '#f4f1ea', tache: false }); chef.g.position.set(wx - 0.72, 0.0, -0.98); chef.g.rotation.y = 0.22; g.add(chef.g);
  const s2 = steam(7, 0.7, 0.14, 1.2); s2.g.position.set(wx, TOP + 0.8, -0.1); g.add(s2.g);

  /* coals: the tandoor */
  const cx = STN.coal; const tH = 0.42; g.add(box(1.5, tH, 1.36, M.steel, cx, TOP + tH / 2, -0.1), box(1.54, 0.05, 1.4, M.steel, cx, TOP + tH, -0.1));
  const mouth = new Mesh(lathe([[0.4, -0.5], [0.42, -0.02], [0.44, 0.03], [0.55, 0.055], [0.6, 0.02], [0.61, -0.02]], 56), std('#b9683f', 0.95, 0, { side: DoubleSide })); mouth.position.set(cx, TOP + tH + 0.03, -0.1); g.add(mouth);
  const lidhole = new Mesh(new CircleGeometry(0.41, 40), new MeshBasicMaterial({ color: '#ff6a1c', toneMapped: false })); lidhole.rotation.x = -Math.PI / 2; lidhole.position.set(cx, TOP + tH + 0.034, -0.1); // the glow of the pit
  const pit = tex(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, '#fff0a8'); r.addColorStop(0.35, '#ff9a2e'); r.addColorStop(0.75, '#d63a0c'); r.addColorStop(1, '#4a1006'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); }); lidhole.material.map = pit; lidhole.material.color.set('#ffffff'); g.add(lidhole);
  const ember = new PointLight('#ff6a24', 4, 3.2, 1.6); ember.position.set(cx, TOP + tH + 0.35, 0.0); g.add(ember);
  const fc = [flame(0.55, 0.6, 11), flame(0.4, 0.42, 13)]; fc[0].position.set(cx + 0.06, TOP + tH + 0.02, -0.2); fc[1].position.set(cx - 0.16, TOP + tH + 0.02, -0.05); fc.forEach((f) => g.add(f));
  const seekh = (kind) => { const k = new Group(); k.add(cyl(0.012, 0.012, 1.5, M.steel, 0, 0.75, 0, 8)); const ring = new Mesh(new TorusGeometry(0.05, 0.012, 6, 16), M.steel); ring.position.y = 1.55; k.add(ring); const l = [], a = [], b = []; for (let i = 0; i < 6; i++) { l.push({ p: [0, 0.16 + i * 0.165, 0], s: kind === 'paneer' ? 0.15 : 0.19, r: [0, i * 0.5, 0] }); if (i < 5) (i % 2 ? a : b).push({ p: [0, 0.243 + i * 0.165, 0], s: 1.15, r: [0, i, 0] }); } k.add(inst(kind === 'paneer' ? cubeGeo('#e8842c', '#d5521a', 0.9) : mushGeo(), M.food, l)); if (kind === 'paneer') k.add(inst(bits.capsiSq(), M.food, a), inst(bits.redSq(), M.food, b)); return k; };
  const sk1 = seekh('paneer'), sk2 = seekh('mush'); const still2 = []; [[-0.22, -0.28, 0.16], [0.24, -0.24, -0.2], [0.2, 0.08, -0.1]].forEach(([x, z, r]) => { const s = new Group(); s.add(cyl(0.012, 0.012, 0.75, M.steel, 0, 0.3, 0, 8)); const ring = new Mesh(new TorusGeometry(0.05, 0.012, 6, 16), M.steel); ring.position.y = 0.72; s.add(ring); s.position.set(cx + x, TOP + tH, z); s.rotation.z = r; still2.push(s); }); g.add(sk1, ...still2); void sk2;
  const chef2 = cook(M, { coat: '#3f5a3c', apron: '#f4f1ea', skin: '#8f5b3c', scarf: '#ffc02e', cap: '#f4f1ea', topi: true, tache: true, brow: 0.01 }); chef2.g.position.set(cx + 0.72, 0.0, -1.0); chef2.g.rotation.y = -0.3; g.add(chef2.g);

  /* low flame: the dal */
  const dx = STN.slow; burner(dx, 0.5); const fd = gasRing(0.34, 24, 1); fd.scale.set(1, 0.55, 1); fd.position.set(dx, TOP + 0.03, 0); g.add(fd);
  const degh = new Mesh(lathe([[0, 0], [0.45, 0.01], [0.66, 0.16], [0.72, 0.4], [0.64, 0.64], [0.56, 0.72], [0.66, 0.79], [0.67, 0.81], [0.6, 0.8], [0.53, 0.72], [0.52, 0.68]], 72), M.copper); degh.position.set(dx, TOP + 0.21, 0); g.add(degh);
  const dal = pool(0.545, TOP + 0.9, '#7a3a1e', 0.4, '#fbe7c6'); dal.position.x = dx; g.add(dal); const bl = []; for (let i = 0; i < 46; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.5; bl.push({ p: [dx + Math.cos(a) * q, TOP + 0.9, Math.sin(a) * q], s: [0.024, 0.012, 0.017], r: [0, R() * 6, 0], c: '#4a2010' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.2), bl));
  const bubs = Array.from({ length: 12 }, (_, i) => { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 12) * 0.46, b = ball(1, std('#5e2a16', 0.1), dx + Math.cos(a) * q, TOP + 0.895, Math.sin(a) * q, 14); g.add(b); return b; });
  const spoon = new Group(); spoon.add(beam(V(0, 0, 0), V(0.42, 1.0, -0.1), 0.021, M.steel), ball(0.1, M.steel, 0, 0, 0, 16)); spoon.position.set(dx + 0.12, TOP + 0.86, 0.02); g.add(spoon);
  const s3 = steam(8, 0.75, 0.2, 1.3); s3.g.position.set(dx, TOP + 1.0, 0); g.add(s3.g);

  /* the pass and the odds and ends of a kitchen */
  const small = (d, x, z, s, y = TOP) => { d.position.set(x, y, z); d.scale.multiplyScalar(s); g.add(d); };
  small(dish(M, 'momo:steam', 3), -2.2, 0.36, 0.62); small(dish(M, 'nood:veg', 2), 0.17, 0.36, 0.62); small(dish(M, 'curry:dal', 2), 2.5, 0.3, 0.6);
  // a rail with ladles, plates, bottles of sauce, spring onions
  const rail = cyl(0.018, 0.018, 1.6, M.steel, 2.55, 2.12, Z + 0.16, 10); rail.rotation.z = Math.PI / 2; void rail;
  const stack = (x, n) => { for (let i = 0; i < n; i++) { const p = plate(M); p.position.set(x, 0.95 + i * 0.045, -0.1); p.scale.setScalar(0.95); g.add(p); } }; stack(5.45, 9); stack(-5.6, 7);
  [[-6.6, '#b51d10'], [-6.32, '#2f7d32'], [-6.04, '#2a1512'], [6.5, '#b51d10'], [6.78, '#e8a21c']].forEach(([x, c]) => { const b = new Mesh(lathe([[0, 0], [0.1, 0], [0.1, 0.36], [0.04, 0.48], [0.035, 0.58], [0, 0.58]], 22), std(c, 0.2)); b.position.set(x, 0.95, -0.05); g.add(b, cyl(0.045, 0.045, 0.07, M.white, x, 1.56, -0.05, 16), cyl(0.102, 0.102, 0.15, M.haldi, x, 1.12, -0.05, 22)); });
  { const st2 = [], wh = []; for (let i = 0; i < 22; i++) { const z = -0.35 + (i % 6) * 0.05, y = 0.98 + ((i / 6) | 0) * 0.04; st2.push({ p: [7.9, y, z], r: [0, 0, 1.57 + (R() - 0.5) * 0.06], s: 1 }); wh.push({ p: [7.28, y, z], r: [0, 0, 1.57], s: 1 }); } g.add(inst(new CylinderGeometry(0.018, 0.014, 1.0, 7), std('#4d9a2e', 0.6), st2), inst(new CylinderGeometry(0.02, 0.024, 0.28, 7), std('#f4f3e4', 0.6), wh)); }
  for (const [x, c, n] of [[-7.7, '#e8842c', 9], [-8.9, '#4d9a2e', 7], [8.9, '#d92c1a', 9]]) { const b = new Mesh(lathe([[0, 0], [0.34, 0], [0.46, 0.24], [0.48, 0.25], [0.44, 0.25], [0.32, 0.04], [0, 0.04]], 40), M.steel); b.position.set(x, 0.95, -0.1); g.add(b); const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4, q = i ? 0.22 : 0; l.push({ p: [x + Math.cos(a) * q, 1.13 + (i < 4 ? 0.12 : 0), -0.1 + Math.sin(a) * q], s: [0.15, 0.14, 0.15], r: [R(), R() * 6, R()], c: tint(c, 0.08, R) }); } g.add(inst(blobGeo(2, 0.22, 4, 0.7), std('#ffffff', 0.35), l)); }
  shade(g); [lidhole, dal].forEach((o) => { o.castShadow = false; }); [...flares, ...lick, ...fc].forEach((f) => { f.castShadow = false; });

  const q = new Vector3(), a0 = new Vector3(), a1 = new Vector3(), out1 = V(-0.7, -0.5, 0.2), out2 = V(0.8, -0.5, 0.1);
  const cam0 = { x: 0, w: 8.9, y: 0 }; let first = true, level = { steam: 1, wok: 1, coal: 1, slow: 1 };
  const T = 2.5;
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, clamp: 0.32, still: true, sun: [-3, 5.5, 5], cast: 9, envI: 0.72,
    fit() {},
    update(t, dt, v, still) {
      clock.value = still ? 2.2 : t; const s = el.dataset.st || 'all', a = v.camera.aspect, narrow = v.rect.width < 700;
      // the camera: the whole row, or one fire close up
      const at = s === 'all' ? (narrow ? STN.wok + 0.1 : 0) : STN[s] + (s === 'wok' ? -0.1 : s === 'coal' ? 0.15 : 0);
      const H = 3.62, wide = s === 'all' ? (narrow ? 3.3 : 9.0) : (narrow ? 2.9 : 5.6), need = Math.max(wide, (s === 'all' ? H : 3.12) * a), low0 = s === 'all' ? 0.3 : 0.4;
      const k = first || still ? 1 : Math.min(1, dt * 3.2); cam0.x += (at - cam0.x) * k; cam0.w += (need - cam0.w) * k; cam0.y = first || still ? low0 : cam0.y + (low0 - cam0.y) * k; const moving = Math.abs(at - cam0.x) + Math.abs(need - cam0.w) > 0.01;
      const tan = Math.tan(MathUtils.degToRad(11)), d = cam0.w / a / 2 / tan, hh = cam0.w / a; v.camera.position.set(cam0.x, 1.7 + d * 0.23, d * 0.97 + 0.2); const mid = cam0.y + hh * 0.5; v.camera.lookAt(cam0.x, mid - 0.03 * hh, 0); // the front of the range sits on the bottom edge

      for (const n in level) { const to = s === 'all' || s === n ? 1 : 0.42; level[n] = first || still ? to : ease(level[n], to, dt, 3); knobs[n].rotation.z = lerp(0.9, n === 'slow' ? 0.5 : -1.1, level[n]); }
      first = false;
      const flick = still ? 0 : Math.sin(t * 23) * 0.06 + Math.sin(t * 37) * 0.04;
      fs.scale.y = 0.95 * level.steam + flick; fw.scale.y = 1.15 * level.wok + flick; fd.scale.y = 0.55 + flick * 0.5;
      // steamer: the lid lifts now and then
      const lu = still ? 0.5 : (t * 0.16) % 1, up = smooth(0.3, 0.42, lu) * smooth(0.86, 0.72, lu); lid.position.set(sx + up * 0.5, TOP + 1.47 + up * 0.42, -up * 0.1); lid.rotation.z = -up * 0.75; s1.tick(t, still, 0.45 + 0.75 * up);
      s3.tick(t, still); s2.tick(t, still);

      // the toss
      const u = still ? 0.5 : (t / T) % 1, push = smooth(0.0, 0.16, u) * smooth(0.34, 0.2, u), pull = smooth(0.2, 0.32, u) * smooth(0.78, 0.5, u);
      wok.position.set(wx + 0.14 * push - 0.12 * pull, TOP + 0.24 + 0.15 * pull, 0.02); wok.rotation.set(0.3, 0, -0.2 * push + 0.26 * pull); const away = smooth(0.24, 0.36, u) * smooth(0.86, 0.72, u); heapN.scale.set(1 - away * 0.12, 1 - away * 0.3, 1 - away * 0.12); under.scale.y = 0.05;
      wok.updateMatrixWorld(true);
      air.forEach((o) => { for (let i = 0; i < o.n; i++) { const r1 = hash2(i, o.k), r2 = hash2(i + 9, o.k * 3 + 1), r3 = hash2(i * 3, o.k + 7), w = (u - 0.24 - r1 * 0.1) / (0.42 + r2 * 0.1), on = w > 0 && w < 1; if (!on) { tmp.scale.setScalar(0.0001); tmp.position.set(0, -5, 0); } else { tmp.position.set(wx + lerp(0.62 + r3 * 0.12, -0.38 + r3 * 0.62, w), TOP + 0.62 + 4 * (0.62 + r2 * 0.72) * w * (1 - w), (r3 - 0.5) * 0.62 * (1 - w * 0.4)); tmp.rotation.set(w * (3 + r1 * 6), r2 * 6 + w * 3, w * (4 - r3 * 8)); tmp.scale.setScalar(o.s * smooth(0, 0.12, w) * smooth(1, 0.93, w)); } tmp.updateMatrix(); o.m.setMatrixAt(i, tmp.matrix); } o.m.instanceMatrix.needsUpdate = true; }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1);
      const burst = level.wok * (0.36 + 0.64 * smooth(0.18, 0.4, u) * smooth(0.95, 0.6, u)); flares.forEach((f, i) => f.userData.k(clamp(burst * (0.92 + 0.12 * Math.sin(t * 7 + i * 2)), 0, 1))); lick.forEach((f, i) => f.userData.k(level.wok * (0.75 + 0.2 * Math.sin(t * 9 + i * 2.2))));
      // left hand on the wok, right hand with the ladle
      g.updateMatrixWorld(true); q.set(-WR - 0.52, 0.61, -0.44).applyMatrix4(wok.matrixWorld); chef.la.set(chef.SL, inv2(chef, q, a0), out1);
      const lx = wx + 0.32 - away * 0.05, ly = TOP + 1.16 + away * 0.1, lz = -0.42; q.set(lx - 0.17, ly - 0.02, lz).applyMatrix4(g.matrixWorld); chef.ra.set(chef.SR, inv2(chef, q, a1), out2); ladle.position.set(lx + 0.12, TOP + 0.66 + away * 0.12, 0.05); aim(ladle, V(lx - 0.17, ly, lz)); chef.head.rotation.set(0.18 - pull * 0.16, 0.28, pull * 0.05);

      // the skewer comes up, is looked at, and goes back
      const su = still ? 0.5 : (t * 0.13 + 0.42) % 1, rise = smooth(0.12, 0.3, su) * smooth(0.92, 0.76, su); sk1.position.set(cx + 0.05 + rise * 0.06, TOP + tH - 0.92 + rise * 0.9, -0.12 + rise * 0.2); sk1.rotation.set(0, rise * 2.2 + (still ? 0 : t * 0.4 * rise), -0.1 * rise);
      sk1.updateMatrixWorld(true); q.set(0, 1.3, 0).applyMatrix4(sk1.matrixWorld); chef2.la.set(chef2.SL, inv2(chef2, q, a0), out1); q.set(cx + 0.66, TOP + tH + 0.1, 0.12).applyMatrix4(g.matrixWorld); chef2.ra.set(chef2.SR, inv2(chef2, q, a1), out2); chef2.head.rotation.set(0.24 - rise * 0.2, -0.34, 0);
      fc.forEach((f, i) => f.userData.k(level.coal * (0.62 + 0.18 * Math.sin(t * 5 + i * 3)))); ember.intensity = level.coal * (4 + 0.7 * Math.sin(t * 6));
      bubs.forEach((b, i) => { const w = still ? 0.4 : (t * 0.5 + i * 0.37) % 1; b.scale.setScalar(tiny(0.05 * smooth(0, 0.8, w) * smooth(1, 0.93, w))); b.scale.y *= 0.6; }); spoon.rotation.y = still ? 0 : Math.sin(t * 0.7) * 0.5;
      return moving;
    },
  };
}
const inv2 = (c, p, o) => c.g.worldToLocal(o.copy(p));
const aimV = new Vector3();
function aim(o, to) { aimV.copy(to).sub(o.position).normalize(); o.quaternion.setFromUnitVectors(UP, aimV); }

/* ---------- the table: what you order lands on it ---------- */

function tableView(M, el) {
  const g = new Group(), R = rng(9), W = 7.0, D = 4.5;
  const top = tex(1024, 640, (c) => { c.fillStyle = '#7fb3a6'; c.fillRect(0, 0, 1024, 640); for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(255,255,255,.5)', 'rgba(20,60,56,.35)', 'rgba(240,215,150,.5)'][i % 3]; const s = 1 + hash2(i, 3) * 3.4; c.fillRect(hash2(i, 1) * 1024, hash2(i, 2) * 640, s, s); } });
  const rr = (w, d, r) => { const s = new Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  top.wrapS = top.wrapT = RepeatWrapping; top.repeat.set(1 / W, 1 / D); top.offset.set(0.5, 0.5);
  const slab = new Mesh(new ExtrudeGeometry(rr(W, D, 0.35), { depth: 0.1, bevelEnabled: false }), [std('#ffffff', 0.28, 0, { map: top }), M.steel]); slab.rotation.x = -Math.PI / 2; slab.position.y = -0.1; g.add(slab);
  // stools appear with the people
  const seats = [[-1.7, 1], [1.7, -1], [0, 1], [0, -1], [1.7, 1], [-1.7, -1], [1, 0], [-1, 0]].map(([x, s]) => { const st = new Group(); st.add(cyl(0.52, 0.52, 0.12, M.chilli, 0, 0, 0, 40), cyl(0.54, 0.54, 0.05, M.steel, 0, -0.07, 0, 40)); if (s) st.position.set(x, -0.75, s * (D / 2 + 0.38)); else st.position.set(x * (W / 2 + 0.4), -0.75, 0); g.add(st); return st; });
  const glasses = seats.map((s, i) => { const o = new Group(); o.add(new Mesh(lathe([[0, 0], [0.12, 0], [0.155, 0.4], [0.165, 0.41], [0.15, 0.4], [0.115, 0.03], [0, 0.03]], 26), M.steel)); const w = new Mesh(new CircleGeometry(0.14, 24), std('#cfe6ee', 0.05)); w.rotation.x = -Math.PI / 2; w.position.y = 0.33; o.add(w); const p = s.position; o.position.set(clamp(p.x, -W / 2 + 0.3, W / 2 - 0.3) + (Math.abs(p.z) > 1 ? 0.62 : 0), 0, clamp(p.z, -D / 2 + 0.28, D / 2 - 0.28) + (Math.abs(p.z) > 1 ? 0 : 0.6)); g.add(o); return o; });
  // the caddy: red sauce, green chillies in vinegar, soy
  const cad = new Group(); cad.add(box(0.86, 0.05, 0.36, M.steel, 0, 0.03, 0)); [['#b51d10', -0.27], ['#8aa83a', 0], ['#2a1512', 0.27]].forEach(([c, x]) => { cad.add(new Mesh(lathe([[0, 0.05], [0.105, 0.05], [0.115, 0.3], [0.08, 0.36], [0, 0.36]], 22), std(c, 0.15)).translateX(x), cyl(0.085, 0.085, 0.06, M.white, x, 0.39, 0, 18)); }); cad.add(beam(V(-0.42, 0.05, 0), V(-0.42, 0.5, 0), 0.015, M.steel), beam(V(0.42, 0.05, 0), V(0.42, 0.5, 0), 0.015, M.steel), beam(V(-0.42, 0.5, 0), V(0.42, 0.5, 0), 0.015, M.steel)); g.add(cad);

  const made = new Map(), SEEN = new Map(); let key = '', sun = null;
  // places for n dishes: neat rows, larger when there are few
  const lay = (n) => { const rows = n <= 3 ? 1 : n <= 8 ? 2 : 3, per = Math.ceil(n / rows), out = [], s = Math.min(1.95, 6.1 / per / 1.12, (rows === 1 ? 2.3 : rows === 2 ? 1.78 : 1.24)); let k = 0; for (let r = 0; r < rows; r++) { const c = Math.min(per, n - k); for (let i = 0; i < c; i++, k++) out.push([(i - (c - 1) / 2) * s * 1.14, (r - (rows - 1) / 2) * (rows === 3 ? 1.32 : 1.98) + (rows === 1 ? 0.1 : 0), s]); } return out; };
  shade(g);
  return {
    group: g, raw: true, fov: 26, rot: 0, spin: 0, clamp: 0.7, still: true, sun: [-2.6, 6, 1.4], cast: 5, envI: 0.78,
    fit(cam, a, v) { const sm = v.rect.height < 270, w = sm ? 7.6 : 8.6, h = sm ? 4.5 : 5.7, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan); cam.position.set(0, d * 0.8, d * 0.6); cam.lookAt(0, 0, 0.12); },
    update(t, dt, v, still) {
      sun ||= v.key; const src = (el.dataset.items || '') + '|' + (el.dataset.n || 2); let busy = false;
      if (src !== key) {
        key = src; const items = (el.dataset.items || '').split(',').filter(Boolean).slice(0, 12), P = lay(items.length || 1), count = {}, live = new Set();
        items.forEach((it, i) => { const [kind, size] = it.split('@'), n = (count[it] = (count[it] || 0) + 1), id = it + '#' + n; live.add(id); let d = made.get(id); if (!d) { const proto = SEEN.get(it) || dish(M, kind, size === 'half' ? 3 : 2); if (!SEEN.has(it)) SEEN.set(it, proto); d = { g: proto.parent ? proto.clone() : proto, k: 0, x: P[i][0], z: P[i][1], s: P[i][2] }; g.add(d.g); made.set(id, d); } d.to = 1; d.tx = P[i][0]; d.tz = P[i][1]; d.ts = P[i][2] * (size === 'half' ? 0.78 : 0.96); });
        for (const [id, d] of made) if (!live.has(id)) d.to = 0;
        const n = +(el.dataset.n || 2); seats.forEach((s, i) => { s.userData.to = i < n ? 1 : 0; s.userData.k ??= s.userData.to; });
        cad.position.set(items.length ? W / 2 - 0.62 : 0, 0, items.length ? -D / 2 + 0.34 : 0); if (still || t < 0.2) for (const d of made.values()) d.k = d.to;
        busy = true;
      }
      for (const [id, d] of made) { const k = still ? 1 : Math.min(1, dt * 6); d.k = still ? d.to : d.to > d.k ? Math.min(1, d.k + dt * 2.2) : Math.max(0, d.k - dt * 4); d.x += (d.tx - d.x) * k; d.z += (d.tz - d.z) * k; d.s += (d.ts - d.s) * k; if (d.k === 0 && d.to === 0) { g.remove(d.g); made.delete(id); busy = true; continue; } const e = d.to ? backOut(d.k) : d.k; d.g.visible = d.k > 0.01; d.g.position.set(d.x, 0.005 + (d.to ? (1 - d.k) ** 2 * 1.3 : 0), d.z); d.g.scale.setScalar(tiny(d.s * clamp(e, 0, 1.1))); if (d.k !== d.to || Math.abs(d.tx - d.x) > 0.004 || Math.abs(d.ts - d.s) > 0.004) busy = true; }
      seats.forEach((s, i) => { const u = s.userData; u.k = still ? u.to : ease(u.k, u.to, dt, 7); if (Math.abs(u.k - u.to) > 0.01) busy = true; glasses[i].visible = u.k > 0.02; s.visible = u.k > 0.02 && v.rect.height >= 270; s.scale.setScalar(tiny(u.k)); glasses[i].scale.setScalar(tiny(u.k)); });
      if (busy) sun.shadow.needsUpdate = true; return busy;
    },
  };
}

/* ---------- the lane, served on a steel tray ---------- */

function laneView(M, el) {
  const g = new Group(), R = rng(17), W = 17.4, D = 8.7;
  const rr = (w, d, r) => { const s = new Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const rim = rr(W + 0.9, D + 0.9, 1.5); rim.holes.push(rr(W, D, 1.2)); const e = { bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 3 };
  const tray = new Mesh(new ExtrudeGeometry(rim, { depth: 0.24, ...e }), M.steel); tray.rotation.x = -Math.PI / 2; tray.position.y = -0.2; g.add(tray);
  const base = new Mesh(new ExtrudeGeometry(rr(W, D, 1.2), { depth: 0.1, bevelEnabled: false }), std('#a08678', 0.95)); base.rotation.x = -Math.PI / 2; base.position.y = -0.1; g.add(base);

  const path = new CatmullRomCurve3([[-7.6, 2.1], [-5.6, 1.9], [-4.5, 0.4], [-2.4, -0.5], [-0.6, 0.3], [0.5, 1.7], [2.5, 1.9], [3.8, 0.7], [5.2, 0.15], [6.4, 0.1]].map(([x, z]) => V(x, 0, z)));
  const P = path.getSpacedPoints(120), near = (x, z) => { let m = 1e9; for (const p of P) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const zAt = (x) => { let b = P[0], m = 1e9; for (const p of P) { const d = Math.abs(p.x - x); if (d < m) { m = d; b = p; } } return b.z; };
  { const pos = [], ix = [], q = new Vector3(), n = 120; for (let i = 0; i <= n; i++) { path.getPointAt(i / n, q); const t = path.getTangentAt(i / n), w = 0.52 + 0.05 * Math.sin(i * 0.4); pos.push(q.x - t.z * w, 0.012, q.z + t.x * w, q.x + t.z * w, 0.012, q.z - t.x * w); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); lg.setIndex(ix); lg.computeVertexNormals(); const m = new Mesh(lg, std('#d8c7ae', 0.95, 0, { side: DoubleSide })); m.receiveShadow = true; g.add(m); }
  const road = box(1.15, 0.02, D - 0.3, std('#59565a', 0.95), -8.0, 0.006, 0); g.add(road); { const l = []; for (let i = 0; i < 9; i++) l.push({ p: [-8.0, 0.022, -3.9 + i], s: [0.05, 0.01, 0.45] }); g.add(inst(new BoxGeometry(1, 1, 1), M.white, l)); }

  // houses: low in front of the lane, tall behind it
  const REST = V(6.55, 0, -1.25), TREE = V(-1.0, 0, 1.75), body = [], par = [], win = [], dark = [], shut = [], awn = [], tank = [], leg = [], bal = [], CO = ['#e8a9a0', '#a9cdbb', '#f0dfb8', '#d8b48c', '#9fb9cf', '#c97a5c', '#efe6d6', '#d9c06a'];
  for (let i = 0; i < 15; i++) for (let j = 0; j < 8; j++) {
    const x = -6.9 + i * 1.08 + (R() - 0.5) * 0.1, z = -4.0 + j * 1.12 + (R() - 0.5) * 0.1, dn = near(x, z); if (x > 8.2 || dn < 0.98 || Math.hypot(x - REST.x, z - REST.z) < 1.55 || Math.hypot(x - TREE.x, z - TREE.z) < 0.95 || (x < -6.4 && z > 0.6) || (z > 3.6)) continue;
    const front = z > zAt(x), h = front ? 0.42 + R() * 0.38 : 0.95 + R() * 0.95 + Math.min(1.1, dn * 0.28), w = 0.94 + R() * 0.1, c = tint(pick(CO, R), 0.06, R);
    body.push({ p: [x, h / 2, z], s: [w, h, w], c }); par.push({ p: [x, h + 0.03, z], s: [w * 1.04, 0.06, w * 1.04], c: tint(c, 0.12, R) }, { p: [x, h + 0.062, z], s: [w * 0.9, 0.012, w * 0.9], c: '#b9a99c' });
    const fl = Math.max(1, Math.round((h - 0.1) / 0.48)); for (let f = front ? 0 : 1; f < fl; f++) for (const s of [-0.24, 0.24]) (R() < 0.62 ? win : dark).push({ p: [x + s, 0.27 + f * 0.48, z + w / 2 + 0.004], s: [0.17, 0.23, 0.02] });
    if (!front) { shut.push({ p: [x, 0.19, z + w / 2 + 0.006], s: [0.66, 0.34, 0.02], c: pick(['#5f8aa0', '#8a9aa0', '#ffdc93', '#ffdc93', '#7a8f76'], R) }); awn.push({ p: [x, 0.41, z + w / 2 + 0.12], r: [0.42, 0, 0], s: [0.86, 0.025, 0.3], c: pick(['#d92c1a', '#1f49c9', '#4d9a2e', '#ffc02e', '#f6f3ec'], R) }); if (fl > 1 && R() < 0.7) bal.push({ p: [x, 0.6, z + w / 2 + 0.09], s: [w * 0.86, 0.13, 0.16], c: tint(c, 0.16, R) }); }
    if (R() < 0.45) { tank.push({ p: [x + (R() - 0.5) * 0.4, h + 0.2, z - 0.15], s: 1 }); leg.push({ p: [tank[tank.length - 1].p[0], h + 0.07, z - 0.15], s: [0.2, 0.1, 0.2] }); }
  }
  const B = new BoxGeometry(1, 1, 1), lit = std('#ffe2a0', 0.5, 0, { emissive: '#ffb648', emissiveIntensity: 0.85 });
  g.add(inst(B, std('#ffffff', 0.9), body), inst(B, std('#ffffff', 0.9), par), inst(B, lit, win, false), inst(B, std('#4b4a57', 0.4), dark, false), inst(B, std('#ffffff', 0.7), shut, false), inst(B, std('#ffffff', 0.8), awn), inst(B, std('#ffffff', 0.9), bal), inst(new CylinderGeometry(0.13, 0.13, 0.2, 14), std('#26282a', 0.5), tank), inst(B, std('#a24a33', 0.9), leg));

  const label = (txt, w, h, bg, fg, fam = BODY, px = 0.62) => { const t = tex(512, Math.round(512 * h / w), (c, a, b) => { c.fillStyle = bg; c.fillRect(0, 0, a, b); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let f = b * px; do { f -= 2; c.font = `700 ${f}px ${fam}`; } while (c.measureText(txt).width > a * 0.9); c.fillText(txt, a / 2, b * 0.54); }); return new Mesh(new PlaneGeometry(w, h), std('#ffffff', 0.5, 0, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35, side: DoubleSide })); };
  // 1. the metro gate
  { const m = new Group(); m.add(box(1.1, 0.72, 0.8, std('#d5d9dc', 0.4, 0.2), 0, 0.36, 0), box(1.3, 0.09, 1.0, std('#1f49c9', 0.5), 0, 0.78, 0), box(0.62, 0.5, 0.03, std('#2c2f3a', 0.3), 0, 0.27, 0.41), box(0.09, 1.7, 0.09, M.steel, 0.85, 0.85, 0.3)); const s = label('METRO', 0.86, 0.3, '#1f49c9', '#ffffff'); s.position.set(0.85, 1.6, 0.36); m.add(s, box(0.92, 0.36, 0.05, M.white, 0.85, 1.6, 0.32)); m.position.set(-7.15, 0, 3.2); m.rotation.y = 0.1; g.add(m); }
  // 2. the market arch
  { const m = new Group(), s = new Shape(); s.moveTo(-0.85, 0); s.lineTo(-0.85, 1.2); s.lineTo(0.85, 1.2); s.lineTo(0.85, 0); s.lineTo(0.58, 0); s.lineTo(0.58, 0.5); s.absarc(0, 0.5, 0.58, 0, Math.PI, false); s.lineTo(-0.58, 0); s.closePath(); const a = new Mesh(new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), std('#f3ead8', 0.8)); a.position.z = -0.1; m.add(a, box(1.86, 0.09, 0.3, M.chilli, 0, 1.24, 0)); const l = label('बाज़ार', 0.7, 0.26, '#d92c1a', '#fff3cf', FACE, 0.8); l.position.set(0, 1.42, 0.06); m.add(l, box(0.76, 0.32, 0.05, M.white, 0, 1.42, 0.03)); m.position.set(-5.35, 0, 1.72); m.rotation.y = 0.95; g.add(m); }
  // 3. the peepal tree with its platform
  { const m = new Group(); m.add(cyl(0.6, 0.62, 0.17, std('#f3efe4', 0.9), 0, 0.085, 0, 28), cyl(0.56, 0.56, 0.02, std('#a4402a', 0.9), 0, 0.18, 0, 28), cyl(0.09, 0.15, 0.95, std('#6b5240', 0.95), 0, 0.6, 0, 12)); const l = [], f = []; for (let i = 0; i < 24; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * 0.72; l.push({ p: [Math.cos(a) * q, 1.32 + (R() - 0.35) * 0.62 * (1 - q), Math.sin(a) * q], s: 0.2 + R() * 0.2, r: [R() * 3, R() * 3, 0], c: tint('#4f8a35', 0.12, R) }); } for (let i = 0; i < 240; i++) { const b = l[(R() * 24) | 0], a = R() * 6.283, k = Math.acos(2 * R() - 1), q = b.s * 1.08; f.push({ p: [b.p[0] + Math.sin(k) * Math.cos(a) * q, b.p[1] + Math.cos(k) * q, b.p[2] + Math.sin(k) * Math.sin(a) * q], s: [0.05, 0.014, 0.036], r: [R() * 3, R() * 3, 0], c: tint('#69a83f', 0.18, R) }); } m.add(inst(blobGeo(2, 0.5, 2, 0.45), M.vc, l), inst(new SphereGeometry(1, 5, 4), std('#ffffff', 0.8), f)); m.position.copy(TREE); g.add(m); }
  // 4. us
  const smokeAt = V(REST.x + 0.55, 1.85, REST.z - 0.25);
  { const m = new Group(), yel = std('#ffc02e', 0.7); m.add(box(1.9, 1.3, 1.5, yel, 0, 0.65, 0), box(1.93, 0.42, 1.53, M.dado, 0, 0.21, 0), box(1.98, 0.08, 1.58, M.white, 0, 1.33, 0), box(1.42, 0.62, 0.03, std('#fff0c4', 0.4, 0, { emissive: '#ffb648', emissiveIntensity: 0.7 }), 0, 0.42, 0.76), box(0.3, 0.86, 0.3, M.steel, 0.55, 1.55, -0.25), cyl(0.2, 0.2, 0.05, M.steel, 0.55, 2.02, -0.25, 16)); const s = label('लपट  Lapat', 1.76, 0.44, '#5a1021', '#ffc02e', FACE, 0.86); s.position.set(0, 1.04, 0.82); m.add(box(1.84, 0.5, 0.06, M.white, 0, 1.04, 0.78), s); for (const x of [-0.45, 0.1, 0.48]) { const p = new Group(); p.add(cyl(0.07, 0.09, 0.32, pick([M.chilli, M.rim, M.white], R), 0, 0.16, 0, 12), ball(0.065, std('#8f5b3c', 0.7), 0, 0.39, 0, 12)); p.position.set(x, 0.02, 0.98); m.add(p); } m.position.copy(REST); g.add(m); }
  const lamp = new PointLight('#ffb65c', 3.2, 3.6, 1.6); lamp.position.set(REST.x, 0.9, REST.z + 1.4); g.add(lamp);
  // people in the lane, and you
  { const a = [], b = []; for (let i = 0; i < 16; i++) { const q = path.getPointAt(0.05 + i * 0.058), s = (R() - 0.5) * 0.7; a.push({ p: [q.x + s * 0.4, 0.13, q.z + s], s: 1, c: pick(['#1f49c9', '#f6f3ec', '#4d9a2e', '#7a4a8c', '#e88a2c', '#46505c'], R) }); b.push({ p: [q.x + s * 0.4, 0.31, q.z + s], s: 1, c: pick(['#8f5b3c', '#b57d55', '#6e452c'], R) }); } g.add(inst(new CylinderGeometry(0.045, 0.065, 0.25, 10), std('#ffffff', 0.8), a), inst(new SphereGeometry(0.048, 10, 8), std('#ffffff', 0.7), b)); }
  const you = new Group(); you.add(cyl(0.09, 0.12, 0.42, M.chilli, 0, 0.22, 0, 16), ball(0.095, std('#b57d55', 0.65), 0, 0.53, 0, 18), ball(0.098, M.dark, 0, 0.555, -0.02, 18)); const halo = new Mesh(new TorusGeometry(0.27, 0.03, 8, 40), new MeshBasicMaterial({ color: '#ffc02e', toneMapped: false })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.04; you.add(halo); const pin = new Mesh(new ConeGeometry(0.11, 0.2, 4), new MeshBasicMaterial({ color: '#ffc02e', toneMapped: false })); pin.rotation.x = Math.PI; you.add(pin); g.add(you);
  // the smell: puffs that leave the chimney and go down the lane
  steam(1, 1); const N = low ? 40 : 80, puffs = Array.from({ length: N }, () => { const s = new Sprite(new SpriteMaterial({ map: steamTex, color: '#ffc964', transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); s.renderOrder = 6; g.add(s); return s; });
  shade(g); base.castShadow = false; halo.castShadow = pin.castShadow = false;
  let u = -1; const q = new Vector3(), q2 = new Vector3(); let camX = null;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, clamp: 0.5, still: true, sun: [-4.5, 4.6, 4], cast: 10.5, envI: 0.55,
    fit() {},
    update(t, dt, v, still) {
      const to = +(el.dataset.t ?? 0), a = v.camera.aspect; let busy = false; if (u < 0) u = to; if (Math.abs(u - to) > 0.0005) { u = still ? to : ease(u, to, dt, 9); busy = true; }
      v.key.color.set('#ffd7a8'); v.key.intensity = 1.35; v.hemi.color.set('#cfc4ea'); v.hemi.intensity = 0.55;
      path.getPointAt(clamp(u, 0, 1), q); you.position.set(q.x, 0.01, q.z); const st = Math.min(1, Math.abs(u - to) * 60); you.position.y = 0.01 + (still ? 0 : Math.abs(Math.sin(t * 9)) * 0.05 * st); pin.position.y = 0.92 + (still ? 0 : Math.sin(t * 3) * 0.05); pin.rotation.y = still ? 0 : t;
      const wide = a > 1.5, w = wide ? 19.4 : a > 1 ? 13 : 9.2, tan = Math.tan(MathUtils.degToRad(12)), d = wide ? Math.max(w / 2 / (tan * a), 11.4 / 2 / tan) : w / 2 / (tan * a) , lim = Math.max(0, 9.2 - w / 2), cx = wide ? 0 : clamp(q.x, -lim, lim); camX = camX === null || still ? cx : ease(camX, cx, dt, 5); if (Math.abs(camX - cx) > 0.01) busy = true;
      v.camera.position.set(camX, d * 0.7, d * 0.72); v.camera.lookAt(camX, 0.3, 0.1);
      puffs.forEach((s, i) => { const k = still ? i / N : (t * 0.035 + i / N) % 1; if (k < 0.1) { const m = k / 0.1; q2.set(smokeAt.x - 0.2 * m, smokeAt.y + 0.55 * Math.sin(m * 3.14) - m * 0.95 + 0.15, smokeAt.z + m * 1.6); path.getPointAt(1, q); q2.lerp(q.setY(0.85), smooth(0.4, 1, m)); } else { path.getPointAt(1 - (k - 0.1) / 0.9, q2); q2.y = 0.8 + 0.12 * Math.sin(k * 40 + i) - 0.2 * k; q2.x += (hash2(i, 3) - 0.5) * 0.3; q2.z += (hash2(i, 4) - 0.5) * 0.3; } s.position.copy(q2); s.scale.setScalar(0.75 + 0.75 * k + 0.15 * hash2(i, 5)); s.material.opacity = (0.95 - 0.55 * k) * smooth(0, 0.03, k) * smooth(1, 0.94, k); });
      lamp.intensity = 3 + (still ? 0 : 0.3 * Math.sin(t * 5)); return busy;
    },
  };
}

const BUILD = (M) => ({
  line: (el) => lineView(M, el), momo: (el) => momoView(M, el), mix: (el) => mixView(M, el), table: (el) => tableView(M, el), lane: (el) => laneView(M, el),
});
