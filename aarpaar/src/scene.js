/*
 * Aarpaar (sample brand) 3D scenes (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page and below the
 * navigation. Each element with a data-view attribute is a "slot": every frame
 * the renderer draws that slot's own scene into the slot's rectangle with a
 * scissor viewport. A slot's model is built when it comes near the screen.
 * Everything is made in code. No image or model files.
 *
 * The X-ray pictures are worked out, not painted. See c-xray.js: every closed
 * shape adds the distance a ray travels inside it, times how strongly its
 * material stops X-rays, and the film is white where the total is high.
 *
 * ui.js sends 'viewchange' after it changes data-turn / data-win (pot),
 * data-turn (hand), data-off (chest), data-tear (calendar) or the data-* of
 * the envelope, and 'take' (with a canvas) when a picture is taken.
 *
 * Fallbacks: no WebGL 2, no float targets, or a lost context, keeps the flat
 * SVG drawings in each slot. Reduced motion stops the loops. Low-power devices
 * get pixel ratio 1, no antialiasing, no shadows and ~30 fps.
 *
 * Build: see README.md.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, InstancedMesh, Object3D, BufferGeometry,
  Float32BufferAttribute, InstancedBufferAttribute, LatheGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry,
  BoxGeometry, TorusGeometry, CircleGeometry, CatmullRomCurve3, Shape, Path, ExtrudeGeometry, RepeatWrapping,
  Vector2, Vector3, Matrix4, Box3, Color, MathUtils, Fog, PCFShadowMap,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, ShadowMaterial, BackSide, DoubleSide,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight, NeutralToneMapping,
  WebGLRenderTarget, HalfFloatType, LinearFilter, CustomBlending, AddEquation, OneFactor,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const FACE = 'Teko, "Arial Narrow", sans-serif';
const UP = new Vector3(0, 1, 0);
const CircleGeo = (r) => new CircleGeometry(r, 64);

function hasGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2')));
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
    ? Promise.all([document.fonts.load('600 64px Teko', 'Aआ'), document.fonts.load('500 40px Teko', 'Aआ'), document.fonts.load('500 30px "IBM Plex Sans Devanagari"', 'Aआ')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A lime-washed blue room with a big window on the left.
function studioEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x8d95bd, side: BackSide })));
  const panel = (w, h, pos, c, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(8, 7, [-8, 6, 4], 0xfff8ec, 5);
  panel(9, 5, [2, 10, 1], 0xffffff, 2);
  panel(2, 8, [9, 3, 1], 0xdfe6ff, 3.4);
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x5b64a0 }));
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
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) return;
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
      if (v.model.pre) { v.model.pre(renderer, v); renderer.setRenderTarget(null); }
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
  const hemi = new HemisphereLight(0xffffff, 0x7a80b8, model.hemi ?? 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, model.keyI ?? 2.1);
  const rim = new DirectionalLight(0xe6ebff, model.rimI ?? 1.5); rim.position.set(-3.5, 2.4, -4); scene.add(rim);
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
    grd.addColorStop(0, 'rgba(18,18,66,0.38)');
    grd.addColorStop(0.45, 'rgba(18,18,66,0.13)');
    grd.addColorStop(1, 'rgba(18,18,66,0)');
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

const BODY = '"IBM Plex Sans Devanagari", system-ui, sans-serif';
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
function woodTex(base = '#a9713f') {
  const t = tex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(60,28,10,${0.03 + hash2(i, 3) * 0.12})`; g.fillRect(0, hash2(i, 7) * 256, 256, 0.8 + hash2(i, 1) * 2); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
// fired clay: warm, speckled, a little uneven
function clayTex(paint) {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = '#c1582c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const a = hash2(i, 1); g.fillStyle = a > 0.5 ? `rgba(120,42,16,${0.05 + hash2(i, 2) * 0.12})` : `rgba(244,160,104,${0.05 + hash2(i, 4) * 0.1})`; const r = 0.6 + hash2(i, 5) * 2.4; g.fillRect(hash2(i, 6) * w, hash2(i, 8) * h, r * 5, r); }
    if (paint) paint(g, w, h);
  });
}
function materials() {
  return {
    white: std('#f6f7ff', 0.5), steel: std('#cfd6e6', 0.24, 0.92), steelDk: std('#5d6684', 0.4, 0.8), dark: std('#191b3a', 0.5),
    clay: std('#c1582c', 0.88), wood: std('#ffffff', 0.62, 0, { map: woodTex() }), stone: std('#8d8ba6', 0.9),
    gold: std('#e8a92e', 0.24, 0.95), coin: std('#d9dbe2', 0.3, 0.9), enamel: std('#eef1fb', 0.32), yellow: std('#f6b73c', 0.75),
    black: std('#0a0c18', 0.25), rubber: std('#23264a', 0.8),
  };
}
// takes a shadow and nothing else, so the page colour shows through
const catcher = (w, h, o = 0.26) => { const m = new Mesh(new PlaneGeometry(w, h), new ShadowMaterial({ color: 0x12123f, opacity: o })); m.receiveShadow = true; return m; };
const eventful = (f) => document.addEventListener('viewchange', f);
/* ---------- X-rays: add up how far each ray travels inside each thing ---------- */

// A second scene that is never shown directly. Each closed shape is drawn with
// both faces and no depth test: a back face adds its distance from the camera,
// a front face takes it away, so what is left is the length of the ray inside.
class XRay {
  constructor(cam, ref) {
    this.scene = new Scene(); this.cam = cam; this.ref = { value: ref }; this.rt = null; this.mats = {};
  }
  // k: how strongly it stops X-rays, per unit of length. Negative carves a hole.
  mat(k) {
    return this.mats[k] ||= new ShaderMaterial({
      uniforms: { k: { value: k }, ref: this.ref },
      vertexShader: `centroid varying vec3 q; void main() { vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        p = modelViewMatrix * p; q = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'uniform float k, ref; centroid varying vec3 q; void main() { gl_FragColor = vec4((length(q) - ref) * (gl_FrontFacing ? -k : k), 0., 0., 1.); }',
      side: DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    });
  }
  add(geo, k, parent = this.scene) { const m = new Mesh(geo, this.mat(k)); m.frustumCulled = false; parent.add(m); return m; }
  shoot(renderer, w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (!this.rt) this.rt = new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, samples: low ? 0 : 4 });
    else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
    return this.rt.texture;
  }
}

// The film: clear black where rays got through, white where they were stopped,
// with the gentle sharpening a digital plate does.
const FILM = `
  uniform sampler2D map; uniform vec2 px; uniform float gain;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 film(vec2 uv) {
    float a = texture2D(map, uv).r;
    float b = (texture2D(map, uv + vec2(px.x, 0.)).r + texture2D(map, uv - vec2(px.x, 0.)).r + texture2D(map, uv + vec2(0., px.y)).r + texture2D(map, uv - vec2(0., px.y)).r) * 0.25;
    a = max(0., a + (a - b) * 0.9) * gain;
    float x = 1. - exp(-a);
    x = pow(x, 1.12) + (hash(floor(uv / px * 1.4)) - 0.5) * 0.022;
    return mix(vec3(0.016, 0.026, 0.066), vec3(0.93, 0.965, 1.), clamp(x, 0., 1.));
  }`;
function filmMat(extra = {}) {
  return new ShaderMaterial({
    uniforms: { map: { value: null }, px: { value: new Vector2(1 / 512, 1 / 512) }, gain: { value: 1 }, glow: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float glow; ${FILM} void main() { gl_FragColor = vec4(film(vUv) * glow, 1.); }`,
    ...extra,
  });
}
// Prints an X-ray into an ordinary canvas on the page.
let printer;
function print(renderer, x, w, h, gain, canvas2d) {
  const map = x.shoot(renderer, w, h);
  if (!printer) {
    printer = { scene: new Scene(), cam: new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 2), mat: filmMat({ depthTest: false }) };
    const q = new Mesh(new PlaneGeometry(1, 1), printer.mat); q.position.z = -1; printer.scene.add(q);
  }
  const u = printer.mat.uniforms; u.map.value = map; u.px.value.set(1 / w, 1 / h); u.gain.value = gain;
  const rt = new WebGLRenderTarget(w, h, { depthBuffer: false });
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(printer.scene, printer.cam);
  const buf = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  renderer.setRenderTarget(null); rt.dispose();
  canvas2d.width = w; canvas2d.height = h;
  const g = canvas2d.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
  g.putImageData(im, 0, 0);
}

/* ---------- closed shapes ---------- */

// A closed, tapering tube along a curve. r(t) is the radius; the ends close to a point.
function sweep(pts, r, segs = 24, rad = 12, flat = 1) {
  const curve = new CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p)))), fr = curve.computeFrenetFrames(segs, false);
  const pos = [], idx = [], n = rad;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, c = curve.getPointAt(t), end = i === 0 || i === segs, R = end ? 0 : r(t);
    for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, u = Math.cos(a) * R, w = Math.sin(a) * R * flat; pos.push(c.x + fr.normals[i].x * u + fr.binormals[i].x * w, c.y + fr.normals[i].y * u + fr.binormals[i].y * w, c.z + fr.normals[i].z * u + fr.binormals[i].z * w); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
// distance to a capsule whose radius runs from ra to rb
function cap(px, py, pz, a, b, ra, rb) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = px - a[0], y = py - a[1], z = pz - a[2];
  const t = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(x - bx * t, y - by * t, z - bz * t) - (ra + (rb - ra) * t);
}
const ell = (x, y, z, a, b, c) => { const k = Math.hypot(x / a, y / b, z / c); return (k - 1) * Math.min(a, b, c); };
// Naive surface nets: turns a distance function into one closed skin.
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function nets(f, lo, hi, n) {
  const span = [0, 1, 2].map((i) => hi[i] - lo[i]), h = Math.max(...span) / n, [X, Y, Z] = span.map((s) => Math.ceil(s / h) + 2);
  const val = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), at = (x, y, z) => x + X * (y + Y * z), pos = [], idx = [];
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) val[at(x, y, z)] = f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  const c = new Float32Array(8);
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    let inside = 0;
    for (let i = 0; i < 8; i++) { c[i] = val[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]; if (c[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, k = 0;
    for (const [a, b] of EDGES) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; k++; }
    id[at(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + sx / k) * h, lo[1] + (y + sy / k) * h, lo[2] + (z + sz / k) * h);
  }
  const quad = (a, b, d, e, flip) => { if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
    const v = val[at(x, y, z)] < 0;
    if (v !== val[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !v);
    if (v !== val[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !v);
    if (v !== val[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !v);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- bones ---------- */

const BONE = 5.2; // per unit, where one unit is ten centimetres
// A long bone from a to b: thick walls, a hollow shaft, wider ends.
function longBone(x, parent, a, b, r0, rm, r1, bend = [0, 0, 0], k = BONE) {
  const A = V(...a), B = V(...b), mid = A.clone().lerp(B, 0.5).add(V(...bend));
  const prof = (t) => { const e0 = Math.pow(clamp(1 - t / 0.34, 0, 1), 1.6), e1 = Math.pow(clamp((t - 0.7) / 0.3, 0, 1), 1.5), round = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(t, 1 - t) / 0.075, 2)))); return (rm + (r0 - rm) * e0 + (r1 - rm) * e1) * (Math.min(t, 1 - t) < 0.075 ? round : 1); };
  x.add(sweep([A, mid, B], prof, 32, 14), k, parent);
  const i0 = A.clone().lerp(mid, 0.3), i1 = B.clone().lerp(mid, 0.3), ir = rm * 0.62;
  x.add(sweep([i0, mid, i1], (t) => ir * Math.min(1, Math.sin(t * Math.PI) * 2.2), 16, 10), -k * 0.72, parent);
  return prof;
}
/* ---------- hero: the gullak on a potter's wheel, and the window that sees inside ---------- */

const spline = (pts, n) => new CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
const POT_OUT = [[0, 0], [0.4, 0], [0.5, 0.03], [0.74, 0.22], [0.91, 0.5], [0.97, 0.82], [0.91, 1.13], [0.71, 1.4], [0.43, 1.57], [0.24, 1.65], [0.16, 1.72], [0.2, 1.81], [0.15, 1.91], [0, 1.94]];
const POT_IN = [[0, 0.09], [0.36, 0.09], [0.62, 0.25], [0.81, 0.52], [0.87, 0.82], [0.81, 1.09], [0.62, 1.33], [0.36, 1.48], [0, 1.54]];
// seven coins: where each lies, how it leans, how big it is, how many sides
const COINS = [
  [[-0.47, 0.33, 0.12], [0.25, 0.5, 0.35], 0.155, 48], [[-0.17, 0.262, 0.33], [-0.28, 0.08, 0.1], 0.17, 48], [[-0.165, 0.168, -0.3], [-0.42, 0.04, 0], 0.158, 48],
  [[0.2, 0.258, 0.31], [-0.3, -0.12, 0.2], 0.166, 48], [[0.204, 0.165, -0.3], [-0.42, -0.06, 0], 0.154, 11], [[0.5, 0.34, -0.06], [0.2, -0.6, -0.4], 0.16, 48], [[0.02, 0.112, 0.02], [Math.PI / 2, 0, 0], 0.165, 48],
];
function coinGeos(r, sides) { // a flat disc with a raised rim, facing +z
  const a = new CylinderGeometry(r, r, 0.017, sides); a.rotateX(Math.PI / 2);
  return [a, new TorusGeometry(r * 0.94, r * 0.055, 6, sides)];
}
function potPaint(g, w, h) { // lime-white bands, as painted for a village fair
  const line = (y, t, c = '#fbeedd') => { g.fillStyle = c; g.fillRect(0, h * (1 - y) - t / 2, w, t); };
  line(0.40, 7); line(0.64, 7); line(0.70, 4, '#f6b73c'); line(0.345, 4, '#f6b73c');
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * w, y = h * 0.48;
    g.save(); g.translate(x, y); g.scale(0.62, 1); g.fillStyle = '#fbeedd';
    for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -23, 8, 17, 0, 0, 7); g.fill(); }
    g.fillStyle = '#f6b73c'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fbeedd'; for (const q of [-26, 0, 26]) { g.beginPath(); g.ellipse(i / n * w, y + q, 3.4, 5.5, 0, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 44; i++) { g.fillStyle = '#fbeedd'; g.beginPath(); g.ellipse((i + 0.5) / 44 * w, h * (1 - 0.735), 4, 6, 0, 0, 7); g.fill(); }
}
function wheel(M, r = 1.28) { // a potter's wheel, top at y = 0
  const g = new Group();
  g.add(new Mesh(lathe([[0, -0.2], [r * 0.93, -0.2], [r, -0.16], [r, -0.05], [r * 0.97, 0], [0, 0]], 72), M.wood));
  for (const k of [0.5, 0.72, 0.9]) { const t = new Mesh(new TorusGeometry(r * k, 0.008, 6, 72), M.dark); t.rotation.x = Math.PI / 2; t.position.y = 0.001; g.add(t); }
  return g;
}
function hammer(M, x) { // the other way to find out
  const real = new Group(), ghost = new Group();
  const both = (geo, m, k, f) => { const a = new Mesh(geo, m); f(a); real.add(a); f(x.add(geo, k, ghost)); };
  both(new CylinderGeometry(0.055, 0.075, 1.7, 20), M.wood, 0.75, (o) => { o.rotation.z = Math.PI / 2; });
  both(new RoundedBoxGeometry(0.2, 0.2, 0.62, 3, 0.03), M.steelDk, 14, (o) => { o.position.x = -0.82; });
  return [real, ghost];
}

function potView(M, el) {
  const group = new Group(), x = new XRay(null, 9), turnR = new Group(), turnX = new Group();
  const outer = lathe(spline(POT_OUT, 70), 96), inner = lathe(spline(POT_IN, 50), 72);
  const clay = std('#ffffff', 0.86, 0, { map: clayTex(potPaint) }); clay.map.wrapS = RepeatWrapping;
  const pot = new Mesh(outer, clay); turnR.add(pot); x.scene.add(turnX);
  const CLAY = 1.15; x.add(outer, CLAY, turnX); x.add(inner, -CLAY, turnX);
  // the slot you push coins through
  const slot = (o, d) => { o.position.set(Math.sin(0.35) * 0.79 * d, 1.335, Math.cos(0.35) * 0.79 * d); o.rotation.set(-0.72, 0.35, 0, 'YXZ'); return o; };
  const lip = new Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.05, 3, 0.02), M.clay); turnR.add(slot(lip, 1)); const hole = box(0.36, 0.035, 0.055, M.black); turnR.add(slot(hole, 1.004));
  slot(x.add(new BoxGeometry(0.36, 0.035, 0.1), -CLAY, turnX), 0.97);
  const things = new Group(); turnX.add(things);
  for (const [p, r, s, n] of COINS) { const c = new Group(); coinGeos(s, n).forEach((g, i) => x.add(g, i ? 26 : 52, c)); c.position.set(...p); c.rotation.set(r[0], r[1], r[2]); things.add(c); }
  // a key, and a rolled note that hardly shows
  const key = new Group(); x.add(new TorusGeometry(0.085, 0.02, 8, 32), 24, key);
  const sh = x.add(new CylinderGeometry(0.017, 0.017, 0.34, 10), 30, key); sh.position.y = -0.27;
  for (const y of [-0.36, -0.42]) x.add(new BoxGeometry(0.08, 0.028, 0.022), 30, key).position.set(0.045, y, 0);
  key.position.set(0.02, 0.56, 0.02); key.rotation.set(0.25, 0.5, 0.9); things.add(key);
  const note = x.add(new BoxGeometry(0.62, 0.27, 0.012), 3.2, things); note.position.set(-0.08, 0.58, -0.2); note.rotation.set(-0.5, 0.35, 0.28);

  const w = wheel(M); w.position.y = 0; turnR.add(w);
  const shelfM = std('#7285e6', 0.7); const shelf = box(40, 0.5, 5.2, shelfM, 0, -0.52, 0.6); group.add(shelf);
  const pin = cyl(0.3, 0.36, 0.1, M.steelDk, 0, -0.23, 0); group.add(pin);
  const [hr, hx] = hammer(M, x); x.scene.add(hx);
  const seat = (o) => { o.position.set(2.15, -0.17, 0.9); o.rotation.set(0, 0.42, 0); }; seat(hr); seat(hx); group.add(hr);
  const wall = catcher(40, 16, 0.2); wall.position.set(0, 3, -2); group.add(wall);
  group.add(turnR); shade(group); wall.castShadow = false;

  // the window: a sheet over the slot that shows the X-ray inside one rectangle
  const lens = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { map: { value: null }, px: { value: new Vector2(0.002, 0.002) }, gain: { value: 1.25 }, win: { value: [0, 0, 1, 1] }, size: { value: new Vector2(100, 100) }, flash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec4 win; uniform vec2 size; uniform float flash; ${FILM}
      void main() {
        vec2 c = (win.xy + win.zw) * 0.5, hs = (win.zw - win.xy) * 0.5 * size, p = (vUv - c) * size;
        vec2 q = abs(p) - hs + 12.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 12.;
        if (d > 1.) discard;
        vec3 col = film(vUv);
        vec2 a = abs(p); float cross_ = max(smoothstep(1.6, 0.6, a.x) * step(hs.y - 26., a.y), smoothstep(1.6, 0.6, a.y) * step(hs.x - 26., a.x));
        vec3 beam = vec3(1., 0.80, 0.30);
        col = mix(col, beam, cross_);
        col = mix(col, beam, smoothstep(-5., -4., d));
        gl_FragColor = vec4(col, smoothstep(1., 0., d)); }`,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  lens.frustumCulled = false; lens.renderOrder = 999; group.add(lens);

  let turn = +el.dataset.turn || 0, want = turn, dirty = true;
  const target = V(0, 0.72, 0);
  eventful(() => { dirty = true; });
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-4.2, 6.2, 5], cast: 5.2, live: true, keyI: 2.5, envI: 0.75, hemi: 0.5,
    fit(cam, aspect, v) {
      cam.fov = 24; const tan = Math.tan(MathUtils.degToRad(12)), full = innerWidth > 860;
      const hgt = full ? 3.02 : Math.max(2.5, 2.75 / aspect), d = hgt / 2 / tan, vis = hgt * aspect;
      const sx = full ? -vis * 0.185 : 0, ty = full ? 0.83 : 0.8;
      cam.position.set(sx, ty + d * 0.16, d); cam.lookAt(sx, ty, 0);
      hr.visible = hx.visible = !full || vis > 5.4; const hxp = full ? Math.min(2.2, sx + vis / 2 - 0.65) : 2.15; hr.position.x = hx.position.x = hxp;
      x.cam = cam; x.ref.value = cam.position.length(); cam.updateMatrixWorld(); dirty = true;
    },
    update(t, dt, v, still) {
      want = +el.dataset.turn || 0;
      const before = turn; turn = still ? want : ease(turn, want, dt, 12); if (Math.abs(turn - want) < 0.05) turn = want;
      if (turn !== before) dirty = true;
      turnR.rotation.y = turnX.rotation.y = MathUtils.degToRad(turn);
      const [a, b, c, d] = (el.dataset.win || '0.6,0.2,0.2,0.4').split(',').map(Number);
      lens.material.uniforms.win.value = [a, 1 - b - d, a + c, 1 - b];
      return turn !== want;
    },
    pre(renderer, v) {
      const pr = Math.min(renderer.getPixelRatio(), 1.5), w = v.rect.width * pr, h = v.rect.height * pr, u = lens.material.uniforms;
      if (dirty || !u.map.value || Math.round(w) !== x.rt.width) { u.map.value = x.shoot(renderer, w, h); dirty = false; }
      u.px.value.set(1 / w, 1 / h); u.size.value.set(v.rect.width, v.rect.height);
    },
  };
}
/* ---------- the hand: turn it, take a picture, find the crack ---------- */

// Metacarpal foot and head, finger-bone lengths, sideways splay and curl (degrees) at each joint.
const FINGERS = [
  { b: [-0.17, 0.33], h: [-0.27, 0.98], l: [0.43, 0.26, 0.18], s: -7, f: [3, 5, 4] },
  { b: [-0.055, 0.36], h: [-0.07, 1.01], l: [0.47, 0.3, 0.19], s: -1.5, f: [14, 9, 6] },
  { b: [0.06, 0.34], h: [0.125, 0.94], l: [0.43, 0.28, 0.19], s: 6, f: [27, 12, 8] },
  { b: [0.155, 0.31], h: [0.3, 0.84], l: [0.35, 0.2, 0.17], s: 17, f: [42, 14, 8] },
];
const THUMB = [[-0.2, 0.2, 0.03], [-0.47, 0.52, 0.1], [-0.67, 0.8, 0.13], [-0.79, 1.02, 0.13]];
const CARP = [[-0.21, 0.2, 0.085], [-0.1, 0.24, 0.08], [0.0, 0.23, 0.1], [0.12, 0.2, 0.09], [-0.15, 0.08, 0.1], [-0.02, 0.07, 0.095], [0.1, 0.07, 0.085], [0.17, 0.11, 0.06]];
const D = MathUtils.degToRad;
function handJoints() {
  return FINGERS.map((q) => {
    const s = D(q.s); let p = V(q.h[0], q.h[1], 0), f = 0; const out = [p.clone()];
    q.l.forEach((len, i) => { f += D(q.f[i]); p = p.clone().add(V(Math.sin(s) * Math.cos(f), Math.cos(s) * Math.cos(f), -Math.sin(f)).multiplyScalar(len)); out.push(p); });
    return out;
  });
}
let handParts;
function handGeo() {
  if (handParts) return handParts;
  const J = handJoints(), caps = [], palm = [];
  J.forEach((j, i) => { const r = [0.105, 0.108, 0.103, 0.09][i]; for (let k = 0; k < 3; k++) caps.push([j[k].toArray(), j[k + 1].toArray(), r - k * 0.009, r - (k + 1) * 0.011]); palm.push([[FINGERS[i].b[0] * 1.05, 0.2, 0], j[0].toArray(), 0.14, 0.125]); });
  const T = THUMB; caps.push([T[1], T[2], 0.135, 0.11], [T[2], T[3], 0.108, 0.085]); palm.push([[-0.13, 0.1, 0.03], T[1], 0.16, 0.145]);
  palm.push([[-0.09, -0.62, 0], [-0.08, 0.1, 0], 0.17, 0.15], [[0.1, -0.62, 0], [0.09, 0.1, 0], 0.165, 0.145]);
  const f = (x, y, z) => {
    let a = 9; for (const c of palm) a = smin(a, cap(x, y, z, c[0], c[1], c[2], c[3]), 0.14);
    let b = 9; for (const c of caps) b = Math.min(b, cap(x, y, z, c[0], c[1], c[2], c[3]));
    // keep the fingers apart from each other, but blend each into the palm
    return Math.max(smin(a, b, 0.09), -(y + 0.5));
  };
  return (handParts = { skin: nets(f, [-1.02, -0.56, -0.86], [0.72, 2.14, 0.32], low ? 76 : 112), J });
}
function handBones(x, g) {
  const { skin, J } = handGeo(); x.add(skin, 0.5, g);
  FINGERS.forEach((q, i) => {
    const j = J[i]; longBone(x, g, [q.b[0], q.b[1], 0], j[0].clone().lerp(V(q.b[0], q.b[1], 0), 0.035).toArray(), 0.075, 0.04, 0.074, [0, 0, 0.02]);
    const R = [[0.07, 0.044, 0.056], [0.054, 0.034, 0.043], [0.044, 0.022, 0.034]];
    for (let k = 0; k < 3; k++) { const a = j[k], b = j[k + 1], d = b.clone().sub(a); longBone(x, g, a.clone().addScaledVector(d, 0.055).toArray(), b.clone().addScaledVector(d, k === 2 ? -0.2 : -0.04).toArray(), R[k][0], R[k][1] * (i === 3 ? 0.9 : 1), R[k][2] * (i === 3 ? 0.92 : 1), [0, 0, 0.008]); }
  });
  const T = THUMB.map((p) => V(...p)); [[0.08, 0.05, 0.075], [0.074, 0.044, 0.058], [0.054, 0.03, 0.042]].forEach((r, k) => { const d = T[k + 1].clone().sub(T[k]); longBone(x, g, T[k].clone().addScaledVector(d, 0.05).toArray(), T[k + 1].clone().addScaledVector(d, k === 2 ? -0.18 : -0.05).toArray(), ...r); });
  CARP.forEach(([a, b, r], i) => { const s = (k, m) => { const o = x.add(new SphereGeometry(r * m, 18, 12), k, g); o.position.set(a, b, (i % 2) * 0.03 - 0.01); o.scale.set(1, 0.92 + (i % 3) * 0.1, 0.95); }; s(3.6, 0.98); s(-1.5, 0.78); });
  longBone(x, g, [-0.1, -0.49, 0], [-0.1, -0.03, 0], 0.09, 0.085, 0.185); longBone(x, g, [0.14, -0.49, -0.02], [0.13, -0.02, -0.02], 0.065, 0.06, 0.085);
}
// A thin slanting gap. Seen from the front the ray crosses it flat and hardly
// notices; seen from the side the ray runs along it and it shows as a dark line.
const CRACK = { finger: 2, bone: 1, at: 0.5, slant: -0.6, gap: 0.021 };
function addCrack(x, g) {
  const { J } = handGeo(), a = J[CRACK.finger][CRACK.bone], b = J[CRACK.finger][CRACK.bone + 1], y = b.clone().sub(a).normalize(), s = D(FINGERS[CRACK.finger].s);
  const X = V(Math.cos(s), -Math.sin(s), 0), Z = X.clone().cross(y).normalize(), n = y.clone().multiplyScalar(Math.cos(CRACK.slant)).addScaledVector(Z, Math.sin(CRACK.slant)), u = X.clone().cross(n);
  const c = a.clone().lerp(b, CRACK.at).add(V(0, 0, 0.008));
  for (const [r, k] of [[0.036, -BONE], [0.021, BONE * 0.72]]) {
    const m = x.add(new CylinderGeometry(1, 1, 1, 24), k, g); m.matrixAutoUpdate = false;
    m.matrix.makeBasis(X.clone().multiplyScalar(r), n.clone().multiplyScalar(CRACK.gap), u.clone().multiplyScalar(r / Math.cos(CRACK.slant))).setPosition(c);
  }
  return c;
}
const HAND_GAIN = 2.7, FILM_H = 2.72, FILM_W = 2.1, SOURCE = 9;
function filmCam(w, h, dist, cx, cy) { const c = new PerspectiveCamera(MathUtils.radToDeg(2 * Math.atan(h / 2 / dist)), w / h, 1, 40); c.position.set(cx, cy, dist); c.lookAt(cx, cy, 0); c.updateMatrixWorld(); return c; }

function handView(M, el) {
  const group = new Group(), x = new XRay(filmCam(FILM_W, FILM_H, SOURCE, 0, 1.3), SOURCE), gx = new Group(), gr = new Group();
  handBones(x, gx); const spot = addCrack(x, gx); x.scene.add(gx); gx.position.y = 0.5;
  const skin = new Mesh(handGeo().skin, std('#c4602f', 0.82)); skin.position.y = 0.5; gr.add(skin);
  // rings of white paint at the wrist, as on the gullak
  for (const y of [0.13, 0.21]) { const t = new Mesh(new TorusGeometry(0.262, 0.012, 8, 48), std(y > 0.2 ? '#fbeedd' : '#f6b73c', 0.8)); t.rotation.x = Math.PI / 2; t.scale.set(1.02, 0.665, 1); t.position.set(0.002, y, 0); gr.add(t); }
  gr.add(wheel(M, 0.92)); group.add(gr);
  // the plate behind it, on a stand, with the lamp's square of light
  const plate = new Group(); plate.position.set(0, 1.3, -1.2);
  plate.add(rbox(2.72, 3.3, 0.14, 0.06, M.steelDk, 0, 0, -0.08), rbox(2.6, 3.18, 0.06, 0.03, std('#e9ecfb', 0.75), 0, 0, 0));
  const light = tex(420, 544, (g, w, h) => { g.fillStyle = '#ffd877'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,40,0,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); for (let i = -5; i <= 5; i++) { g.fillStyle = 'rgba(60,40,0,0.55)'; g.fillRect(w / 2 - 7, h / 2 + i * 48 - 1, 14, 2.5); g.fillRect(w / 2 + i * 48 - 1, h / 2 - 7, 2.5, 14); } });
  const lit = new MeshStandardMaterial({ map: light, roughness: 0.9, emissive: new Color('#ffb52e'), emissiveIntensity: 0.12 });
  const field = new Mesh(new PlaneGeometry(FILM_W * 1.09, FILM_H * 1.09), lit); field.position.z = 0.034; plate.add(field); group.add(plate);
  group.add(cyl(0.07, 0.07, 1.4, M.steel, 0, -0.5, -1.36), rbox(1.5, 0.12, 0.7, 0.05, M.steelDk, 0, -1.02, -1.3), cyl(0.13, 0.13, 0.8, M.steelDk, 0, -0.6, 0), cyl(0.5, 0.56, 0.1, M.steelDk, 0, -1.04, 0));
  // the X-ray lamp
  const lamp = new Group(), can = new Mesh(new CylinderGeometry(0.4, 0.4, 1.3, 40), M.enamel); can.rotation.z = Math.PI / 2; can.position.set(0, 0.1, 0.3); lamp.add(can);
  for (const s of [-1, 1]) { const e = new Mesh(new SphereGeometry(0.4, 32, 16), M.enamel); e.scale.x = 0.4; e.position.set(s * 0.65, 0.1, 0.3); lamp.add(e); const b = new Mesh(new TorusGeometry(0.405, 0.025, 8, 40), M.yellow); b.rotation.y = Math.PI / 2; b.position.set(s * 0.5, 0.1, 0.3); lamp.add(b); }
  lamp.add(rbox(0.74, 0.7, 0.42, 0.06, M.dark, 0, 0.02, -0.18)); const eye = box(0.42, 0.44, 0.02, new MeshBasicMaterial({ color: '#ffe9a8' }), 0, 0.02, -0.4); lamp.add(eye);
  for (const s of [-1, 1]) lamp.add(cyl(0.05, 0.05, 0.1, M.yellow, s * 0.2, 0.42, -0.2)); lamp.add(cyl(0.09, 0.09, 3, M.steel, 0, 1.9, 0.3));
  lamp.scale.setScalar(0.86); lamp.position.set(0, 1.3, 2.75); group.add(lamp);
  const floor = catcher(30, 14, 0.2); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.09; group.add(floor);
  shade(group); floor.castShadow = false; lamp.traverse((o) => { o.castShadow = false; });

  let turn = 0, flash = 0; const jobs = [];
  document.addEventListener('take', (e) => { jobs.push(e.detail); flash = 1; });
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [0, 1.75, 9], cast: 4, live: true, keyI: 2.6, envI: 0.8, hemi: 0.65,
    fit(cam, aspect, v) {
      v.key.target.position.set(0, 1.3, 0); cam.fov = 26; const tan = Math.tan(D(13));
      const d = Math.max(4.3 / 2 / tan, 5.55 / 2 / (tan * aspect)), a = D(46); const c = V(-0.12, 0.85, 0.85);
      cam.position.set(c.x + Math.sin(a) * d, c.y + d * 0.13, c.z + Math.cos(a) * d); cam.lookAt(c);
    },
    update(t, dt, v, still) {
      const want = +el.dataset.turn || 0; turn = still ? want : ease(turn, want, dt, 11); if (Math.abs(want - turn) < 0.05) turn = want;
      gr.rotation.y = D(turn); flash = Math.max(0, flash - dt * 2.4); lit.emissiveIntensity = 0.12 + flash * 1.6; eye.material.color.setRGB(1, 0.9 - flash * 0.1, 0.64 - flash * 0.3);
      return turn !== want || flash > 0 || jobs.length > 0;
    },
    pre(renderer) {
      while (jobs.length) {
        const j = jobs.shift(); gx.rotation.y = D(j.turn); gx.updateMatrixWorld(true);
        print(renderer, x, 420, 544, HAND_GAIN, j.canvas);
        const p = spot.clone().applyMatrix4(gx.matrixWorld).project(x.cam);
        j.done({ x: p.x * 0.5 + 0.5, y: 0.5 - p.y * 0.5 });
      }
    },
  };
}
/* ---------- the chest film, and what was left in the pockets ---------- */

const SPINE = (x, g, n, top, step, z, r, k) => { // a stack of vertebrae
  for (let i = 0; i < n; i++) {
    const y = top - i * step, s = 1 + i * 0.03;
    const b = x.add(new RoundedBoxGeometry(r * 2 * s, step * 0.78, r * 1.5, 3, r * 0.22), k, g); b.position.set(0, y, z);
    for (const q of [-1, 1]) { const p = x.add(new SphereGeometry(r * 0.24, 10, 8), k * 1.5, g); p.scale.y = 1.4; p.position.set(q * r * 0.62 * s, y + step * 0.1, z - r); const w = x.add(sweep([[q * r * 0.7, y + step * 0.05, z - r * 1.1], [q * r * 1.3, y + step * 0.12, z - r * 1.4], [q * r * 1.75 * s, y + step * 0.16, z - r * 1.5]], (t) => r * 0.17 * (1 - t * 0.3), 8, 8), k * 1.4, g); w.userData = {}; }
    const sp = x.add(new SphereGeometry(r * 0.2, 10, 8), k * 1.4, g); sp.scale.set(0.7, 1.7, 1); sp.position.set(0, y - step * 0.25, z - r * 1.9);
  }
};
function chestBody(x, g) {
  const SOFT = 0.56, box3 = low ? 48 : 70;
  const torso = nets((a, y, z) => {
    let d = ell(a, y + 0.6, z, 1.72, 3.1, 1.12); d = smin(d, cap(a, y, z, [-1.35, 1.35, -0.1], [1.35, 1.35, -0.1], 0.42, 0.42), 0.5);
    d = smin(d, cap(a, y, z, [0, 1.6, -0.1], [0, 2.7, 0], 0.55, 0.52), 0.35);
    for (const q of [-1, 1]) d = smin(d, cap(a, y, z, [q * 1.75, 1.3, -0.1], [q * 2.05, -1.2, 0], 0.42, 0.36), 0.12);
    return Math.max(d, y - 2.5, -y - 2.5);
  }, [-2.6, -2.56, -1.3], [2.6, 2.56, 1.3], box3);
  x.add(torso, SOFT, g);
  // the lungs are air, so they are carved out of the body
  const lung = (q) => nets((a, y, z) => {
    let d = ell(a - q * 0.74, y - 0.15, z + 0.02, 0.66, 1.62, 0.86);
    d = Math.max(d, -ell(a - q * 0.78, y + (q > 0 ? 1.72 : 1.6), z, 0.95, 0.86, 1.3)); // the dome of the diaphragm
    d = Math.max(d, 0.2 + 0.05 * Math.sin(y * 3) - a * q);
    if (q > 0) d = Math.max(d, -ell(a - 0.3, y + 0.5, z - 0.25, 0.68, 0.74, 0.72)); // room for the heart
    else d = Math.max(d, -ell(a - 0.05, y + 0.45, z - 0.25, 0.42, 0.7, 0.6));
    return d;
  }, [q > 0 ? 0 : -1.6, -1.6, -1.1], [q > 0 ? 1.6 : 0, 1.95, 1.1], box3);
  x.add(lung(1), -SOFT * 0.98, g); x.add(lung(-1), -SOFT * 0.98, g);
  const heart = x.add(new SphereGeometry(1, 40, 24), 0.42, g); heart.scale.set(0.62, 0.5, 0.42); heart.position.set(0.32, -0.62, 0.25); heart.rotation.z = -0.5;
  // vessels fanning out from the middle
  const R = rng(5);
  for (const q of [-1, 1]) for (let i = 0; i < 15; i++) {
    const a = lerp(-1.25, 1.2, i / 14) + (R() - 0.5) * 0.2, L = 0.55 + R() * 0.45, y0 = 0.05 + (R() - 0.5) * 0.3, zz = (R() - 0.5) * 0.7;
    x.add(sweep([[q * 0.3, y0, zz * 0.3], [q * (0.3 + L * 0.5 * Math.cos(a)), y0 + L * 0.42 * Math.sin(a), zz * 0.7], [q * (0.32 + L * Math.cos(a)), y0 + L * 1.1 * Math.sin(a), zz]], (t) => 0.05 * Math.pow(1 - t, 1.2) + 0.008, 14, 7), 0.85, g);
  }
  x.add(sweep([[0, 2.45, 0.1], [0.02, 1.7, 0.05], [0.0, 0.72, -0.02]], () => 0.095, 14, 14), -SOFT, g); // windpipe
  SPINE(x, g, 15, 2.3, 0.335, -0.72, 0.19, 1.5);
  // ten pairs of ribs, sweeping from the spine round to the front
  for (let i = 0; i < 10; i++) {
    const t = i / 9, a = 0.62 + 0.86 * Math.sin(t * Math.PI * 0.56), b = 0.5 + 0.5 * Math.sin(t * Math.PI * 0.6), y0 = 1.62 - i * 0.285, drop = 0.42 + t * 0.55, end = i < 7 ? 2.55 : 2.35 - (i - 7) * 0.32;
    for (const q of [-1, 1]) {
      const pts = []; for (let j = 0; j <= 9; j++) { const w = j / 9 * end; pts.push([q * (0.13 + (a - 0.13) * Math.sin(w) * (w > Math.PI / 2 ? 0.96 : 1)), y0 + 0.1 * Math.sin(w * 1.6) - drop * Math.pow(w / Math.PI, 1.35), -0.08 - b * Math.cos(w)]); }
      const r = 0.052 + t * 0.012, soft = (s) => (u) => s * Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22)) * (1 - 0.45 * smooth(0.72, 1, u));
      x.add(sweep(pts, soft(r), 44, 10), BONE * 1.05, g, ); x.add(sweep(pts, soft(r * 0.6), 44, 8), -BONE * 0.7, g);
    }
  }
  for (const q of [-1, 1]) {
    const c = [[q * 0.17, 1.42, 0.55], [q * 0.55, 1.5, 0.62], [q * 1.0, 1.66, 0.35], [q * 1.42, 1.7, 0.1]]; x.add(sweep(c, (t) => 0.072 + 0.03 * Math.pow(Math.abs(t * 2 - 1), 3), 30, 12), BONE * 0.9, g); x.add(sweep(c, () => 0.045, 24, 10), -BONE * 0.68, g);
    // shoulder blade: a thin sheet with a thick edge
    const bl = new Shape(); bl.moveTo(0, 0); bl.quadraticCurveTo(0.18, -0.9, 0.12, -1.45); bl.quadraticCurveTo(-0.3, -1.1, -0.52, 0.02); bl.quadraticCurveTo(-0.25, 0.2, 0, 0);
    const m = x.add(new ExtrudeGeometry(bl, { depth: 0.035, bevelEnabled: false, curveSegments: 16 }), 2.4, g); m.scale.x = q; m.position.set(q * 1.5, 1.35, -0.75); m.rotation.y = q * 0.35;
    x.add(sweep([[q * 1.5, 1.35, -0.72], [q * 1.56, 0.7, -0.7], [q * 1.48, -0.08, -0.62]], () => 0.045, 16, 8), 2.6, g);
    x.add(new SphereGeometry(0.25, 24, 16), 1.9, g).position.set(q * 1.76, 1.36, -0.05); longBone(x, g, [q * 1.8, 1.42, -0.05], [q * 2.12, -1.9, 0], 0.2, 0.125, 0.16);
  }
}
// What people forget: [real thing, its X-ray, where it sits on the chest, where it lands on the tray]
function pocketThings(M, x) {
  const out = {};
  const make = (id, at, tray, build) => {
    const real = new Group(), ghost = new Group(), mats = new Map(); x.scene.add(ghost);
    const add = (geo, m, k, f = () => {}) => {
      if (m) { const a = new Mesh(geo, m); f(a); real.add(a); }
      if (k) { let mm = mats.get(k); if (!mm) { mm = x.mat(k).clone(); mm.uniforms.ref = x.ref; mm.userData.k = k; mats.set(k, mm); } const b = new Mesh(geo, mm); b.frustumCulled = false; f(b); ghost.add(b); }
    };
    build(add, real, ghost); ghost.position.set(...at); out[id] = { real, ghost, at, tray, fade(p) { mats.forEach((mm) => { mm.uniforms.k.value = mm.userData.k * p; }); ghost.visible = p > 0.002; } };
  };
  make('chain', [0, 0, 0.95], [-0.42, 0.02, 0.0], (add, real, ghost) => {
    const c = new CatmullRomCurve3([V(-0.47, 1.98, -0.3), V(-0.45, 1.55, 0), V(-0.27, 1.05, 0.1), V(0, 0.8, 0.12), V(0.27, 1.05, 0.1), V(0.45, 1.55, 0), V(0.47, 1.98, -0.3)]), n = 84, geo = new TorusGeometry(0.031, 0.0095, 6, 12), list = [];
    for (let i = 0; i < n; i++) { const p = c.getPointAt(i / (n - 1)), t = c.getTangentAt(i / (n - 1)); list.push({ p: p.toArray(), r: [i % 2 ? 1.2 : 0, 0, Math.atan2(t.y, t.x)], s: [1.35, 1, 1] }); }
    const g = inst(geo, M.gold, list); real.add(g); let mm = x.mat(34).clone(); mm.uniforms.ref = x.ref; mm.userData.k = 34; const b = inst(geo, mm, list, false); ghost.add(b); ghost.userData.mm = mm;
    add(new CylinderGeometry(0.1, 0.1, 0.03, 24), M.gold, 38, (o) => { o.rotation.x = Math.PI / 2; o.position.set(0, 0.69, 0.13); }); add(new TorusGeometry(0.1, 0.017, 8, 28), M.gold, 30, (o) => { o.position.set(0, 0.69, 0.13); });
  });
  const cf = out.chain.fade; out.chain.fade = (p) => { cf(p); const mm = out.chain.ghost.userData.mm; mm.uniforms.k.value = mm.userData.k * p; };
  make('phone', [0.82, -0.12, 1.0], [0.47, 0.06, 0.02], (add) => {
    const at = (a, y, z = 0) => (o) => { o.position.set(a, y, z); };
    add(new RoundedBoxGeometry(0.74, 1.52, 0.085, 4, 0.04), M.black, 2.2); add(new RoundedBoxGeometry(0.68, 1.44, 0.07, 3, 0.03), null, -1.4);
    add(new PlaneGeometry(0.68, 1.42), new MeshBasicMaterial({ map: tex(170, 356, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#f6b73c'); q.addColorStop(1, '#d9512c'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `600 62px ${FACE}`; g.textAlign = 'center'; g.fillText('9:41', w / 2, 98); }), toneMapped: false }), 0, at(0, 0, 0.044));
    add(new BoxGeometry(0.44, 0.7, 0.045), null, 16, at(-0.07, -0.18)); add(new BoxGeometry(0.6, 0.26, 0.012), null, 34, at(0, 0.52)); add(new BoxGeometry(0.13, 0.62, 0.012), null, 30, at(0.25, -0.15));
    for (const [a, y, s] of [[0.14, 0.56, 0.11], [-0.04, 0.5, 0.07], [0.25, 0.05, 0.08], [0.25, -0.2, 0.06], [0.03, 0.6, 0.05], [0.24, 0.47, 0.06]]) add(new BoxGeometry(s, s, 0.03), null, 40, at(a, y));
    for (const y of [0.63, 0.43]) add(new TorusGeometry(0.065, 0.014, 8, 24), null, 50, at(-0.22, y)); add(new CylinderGeometry(0.045, 0.045, 0.05, 16), null, 45, (o) => { o.rotation.x = Math.PI / 2; o.position.set(-0.22, 0.53, 0); });
    add(new BoxGeometry(0.3, 0.09, 0.04), null, 24, at(-0.1, -0.67)); for (const [a, y] of [[-0.31, 0.7], [0.31, 0.7], [-0.31, -0.7], [0.31, -0.7]]) add(new SphereGeometry(0.018, 8, 6), null, 60, at(a, y));
  });
  make('coins', [-0.82, -0.55, 1.0], [-0.1, 0.03, 0.62], (add) => { [[-0.1, 0.02, 0, 0.125, 48], [0.09, -0.06, 0.03, 0.135, 11], [0.02, 0.14, 0.06, 0.115, 48]].forEach(([a, y, z, r, n], i) => coinGeos(r, n).forEach((geo, k) => add(geo, i === 1 ? M.gold : M.coin, k ? 24 : 58, (o) => { o.position.set(a, y, z); }))); });
  make('pin', [-1.0, 1.15, 0.9], [-0.02, 0.02, -0.74], (add) => {
    const wire = (pts, r = 0.0125) => sweep(pts, () => r, 30, 8);
    add(wire([[-0.25, 0.05, 0], [0, 0.062, 0], [0.24, 0.045, 0]]), M.steel, 60); add(wire([[-0.25, -0.05, 0], [0, -0.055, 0], [0.24, -0.04, 0]]), M.steel, 60);
    add(new TorusGeometry(0.05, 0.014, 8, 24), M.steel, 60, (o) => { o.position.set(-0.27, 0, 0); }); add(new RoundedBoxGeometry(0.1, 0.17, 0.05, 3, 0.022), M.steel, 26, (o) => { o.position.set(0.26, 0, 0); });
    add(wire([[-0.25, 0.05, 0], [-0.25, 0, 0.004], [-0.25, -0.05, 0]]), M.steel, 0);
  });
  return out;
}
const CHEST_GAIN = 1.12, CW = 3.75, CH = 4.35;

function chestView(M, el) {
  const group = new Group(), x = new XRay(filmCam(CW, CH, 14, 0, 0), 14), gx = new Group(); chestBody(x, gx); x.scene.add(gx);
  const things = pocketThings(M, x), ids = Object.keys(things), p = Object.fromEntries(ids.map((k) => [k, 0]));
  // the light box
  const lb = new Group(); group.add(lb);
  const glow = tex(256, 296, (g, w, h) => { g.fillStyle = '#f3f7ff'; g.fillRect(0, 0, w, h); for (const q of [0.24, 0.5, 0.76]) { const l = g.createLinearGradient(w * q - 40, 0, w * q + 40, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(w * q - 40, 0, 80, h); } });
  lb.add(rbox(CW + 0.62, CH + 0.82, 0.3, 0.08, std('#c9d0ea', 0.4, 0.5), 0, 0.02, -0.2)); const lamp = new Mesh(new PlaneGeometry(CW + 0.36, CH + 0.44), new MeshBasicMaterial({ map: glow, toneMapped: false })); lamp.position.set(0, -0.06, -0.045); lb.add(lamp);
  const fm = filmMat(); fm.uniforms.gain.value = CHEST_GAIN; const sheet = new Mesh(new PlaneGeometry(CW, CH), fm); sheet.position.z = 0; lb.add(sheet);
  lb.add(rbox(CW + 0.5, 0.24, 0.16, 0.05, M.steel, 0, CH / 2 + 0.17, 0.03));
  const mark = new Mesh(new PlaneGeometry(0.34, 0.34), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: tex(128, 128, (g) => { g.fillStyle = '#fff'; g.font = `600 128px ${FACE}`; g.textAlign = 'center'; g.fillText('L', 64, 108); }) })); mark.position.set(1.62, 1.9, 0.01); lb.add(mark);
  // the steel plate for pocket things
  const tray = new Group(); group.add(tray); tray.add(new Mesh(lathe([[0, 0], [0.98, 0], [1.06, 0.03], [1.13, 0.17], [1.19, 0.19], [1.19, 0.17], [1.15, 0.14], [1.08, -0.01], [0.98, -0.04], [0, -0.04]], 80), M.steel));
  ids.forEach((k) => { group.add(things[k].real); }); shade(group); sheet.castShadow = lamp.castShadow = false;
  const from = new Object3D(), to = new Object3D(); let shot = false, was = '';
  eventful(() => { shot = false; });
  const flat = { chain: [-Math.PI / 2, 0, 0.25, 0.72], phone: [-Math.PI / 2, 0, -0.35, 0.8], coins: [-Math.PI / 2, 0, 0.2, 1.1], pin: [-Math.PI / 2, 0, 0.12, 1.15] };
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [2.2, 5, 5.5], cast: 5, live: true, keyI: 1.4, envI: 0.55, hemi: 0.35, rimI: 0.6,
    fit(cam, aspect) {
      cam.fov = 22; const tan = Math.tan(D(11)), wide = aspect > 1.05; let w, h;
      if (wide) { lb.position.set(-1.2, 0, 0); tray.position.set(2.0, -1.5, 1.0); w = 7.25; h = 5.35; } else { lb.position.set(0, 1.15, 0); tray.position.set(0, -2.45, 1.1); w = 4.7; h = 7.7; }
      const s = wide ? 1.06 : 1.18; tray.scale.setScalar(s); tray.rotation.x = 0.85;
      const d = Math.max(h / 2 / tan, w / 2 / (tan * aspect)), cx = wide ? 0.05 : 0, cy = wide ? 0 : 0.0; cam.position.set(cx, cy, d); cam.lookAt(cx, cy, 0); tray.updateMatrixWorld();
    },
    update(t, dt, v, still) {
      const off = (el.dataset.off || '').split(','); let busy = false;
      ids.forEach((k) => {
        const q = things[k], want = off.includes(k) ? 1 : 0, b = p[k]; p[k] = still ? want : clamp(b + Math.sign(want - b) * dt * 1.35, 0, 1); if (p[k] !== want) busy = true;
        if (p[k] !== b) shot = false;
        q.fade(1 - smooth(0, 0.3, p[k]));
        const e = smooth(0.05, 1, p[k]), f = flat[k]; q.real.visible = p[k] > 0.02;
        from.position.set(lb.position.x + q.at[0], lb.position.y + q.at[1], 0.12); from.rotation.set(0, 0, 0); from.updateMatrix();
        to.position.set(...q.tray); to.rotation.set(f[0], 0, 0); to.rotateZ(f[2]); to.scale.setScalar(f[3]);
        if (k === 'chain') { to.position.x += 0; to.translateY(-1.0); }
        to.updateMatrix(); const m = to.matrix.clone().premultiply(tray.matrixWorld), o = q.real, tp = V(0, 0, 0), ts = V(1, 1, 1); m.decompose(tp, o.quaternion, ts);
        o.quaternion.slerp(from.quaternion, 1 - e); o.position.copy(from.position).lerp(tp, e); o.position.z += Math.sin(e * Math.PI) * 1.4; o.scale.copy(ts).lerp(V(1, 1, 1), 1 - e);
      });
      return busy;
    },
    pre(renderer, v) { if (shot && fm.uniforms.map.value) return; const h = low ? 700 : 1100, w = Math.round(h * CW / CH); fm.uniforms.map.value = x.shoot(renderer, w, h); fm.uniforms.px.value.set(1.2 / w, 1.2 / h); shot = true; },
  };
}
/* ---------- the tear-off calendar: one leaf is one ordinary day ---------- */

const LEAVES = 200, LW = 2.15, LH = 2.7, THICK = 0.0026;
const HDAY = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'], EMON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function calendarView(M, el) {
  const group = new Group(), day0 = new Date(+el.dataset.now || Date.now()), dayAt = (i) => new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + i);
  const cv = document.createElement('canvas'); cv.width = 688; cv.height = 864; const face = new CanvasTexture(cv); face.colorSpace = SRGBColorSpace; face.anisotropy = 4;
  let drawn = -1;
  function draw(i) {
    if (i === drawn) return; drawn = i; const g = cv.getContext('2d'), d = dayAt(i), sun = d.getDay() === 0, ink = sun ? '#c03a1c' : '#1b1d4a';
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 688, 864); g.textAlign = 'center'; g.fillStyle = ink; g.fillRect(0, 0, 688, 118); g.fillStyle = '#fff'; g.font = `500 82px ${FACE}`; g.fillText(`${EMON[d.getMonth()]} ${d.getFullYear()}`, 344, 86);
    g.fillStyle = ink; g.font = `600 560px ${FACE}`; g.fillText(d.getDate(), 344, 606); g.font = `500 104px ${FACE}`; g.fillText(HDAY[d.getDay()], 344, 724);
    g.strokeStyle = 'rgba(27,29,74,0.25)'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(24, 756); g.lineTo(664, 756); g.stroke(); g.setLineDash([]); g.font = `500 44px ${BODY}`; g.fillStyle = '#5b5e8c'; g.fillText('9 PM to midnight', 344, 824);
    face.needsUpdate = true;
  }
  // backing card
  const back = tex(560, 860, (g, w, h) => {
    g.fillStyle = '#2b2f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6b73c'; g.fillRect(18, 18, w - 36, h - 36); g.fillStyle = '#2b2f86'; g.fillRect(26, 26, w - 52, h - 52);
    g.textAlign = 'center'; g.fillStyle = '#f6b73c'; g.font = `600 150px ${FACE}`; g.fillText('आरपार', w / 2, 148); g.fillStyle = '#dfe4ff'; g.font = `500 28px ${BODY}`; g.fillText('X-ray Lab, New Delhi', w / 2, 190);
  });
  const card = new Mesh(new BoxGeometry(2.75, 4.2, 0.05), [M.dark, M.dark, M.dark, M.dark, std('#ffffff', 0.6, 0, { map: back }), M.dark]); card.position.set(0, 0.38, -0.03); group.add(card);
  const edge = tex(16, 256, (g) => { for (let i = 0; i < 128; i++) { g.fillStyle = i % 2 ? '#d9d2bd' : '#fffaf0'; g.fillRect(0, i * 2, 16, 2); } });
  const eM = std('#ffffff', 0.9, 0, { map: edge }), pad = new Mesh(new BoxGeometry(LW, LH, 1), eM); group.add(pad);
  const PY = -0.27, bar = rbox(LW + 0.12, 0.2, 0.66, 0.05, M.gold, 0, PY + LH / 2 + 0.04, 0.28); group.add(bar); const nail = ball(0.07, M.steel, 0, 2.36, 0.05); group.add(nail);
  const paper = std('#ffffff', 0.85, 0, { map: face, side: DoubleSide });
  const cut = LH / 8, top = new Mesh(new PlaneGeometry(LW, LH - cut), paper), strip = new Mesh(new PlaneGeometry(LW, cut, 10, 1), paper.clone()), next = new Mesh(new PlaneGeometry(LW, LH), std('#fffaf0', 0.85));
  { const a = top.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, 0.125 + a.getY(i) * 0.875); const b = strip.geometry.attributes.uv; for (let i = 0; i < b.count; i++) b.setY(i, b.getY(i) * 0.125); }
  group.add(top, strip, next);
  // loose leaves, each with its own day number
  const atlas = tex(2048, 1280, (g) => { g.textAlign = 'center'; for (let i = 0; i < 32; i++) { const a = (i % 8) * 256, b = (i >> 3) * 320; g.fillStyle = '#fffdf6'; g.fillRect(a, b, 256, 320); g.fillStyle = '#1b1d4a'; g.fillRect(a, b, 256, 42); g.font = `600 200px ${FACE}`; g.fillText(i || 31, a + 128, b + 226); } });
  const leafG = new PlaneGeometry(LW, LH, 6, 6); { const a = leafG.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.pow(a.getX(i) / LW * 2, 2) * 0.07 + Math.pow((a.getY(i) / LH + 0.5), 2) * 0.12); leafG.computeVertexNormals(); }
  const cells = new Float32Array(LEAVES); for (let i = 0; i < LEAVES; i++) cells[i] = dayAt(i).getDate(); leafG.setAttribute('aCell', new InstancedBufferAttribute(cells, 1));
  const leafM = std('#ffffff', 0.85, 0, { map: atlas, side: DoubleSide });
  leafM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (vec2(mod(aCell, 8.), 3. - floor(aCell / 8.)) + clamp(uv, 0.01, 0.99)) / vec2(8., 4.);'); };
  const loose = new InstancedMesh(leafG, leafM, LEAVES); loose.frustumCulled = false; loose.count = 0; group.add(loose);
  const FLOOR = -2.72, R = rng(21), fall = Array.from({ length: LEAVES }, () => ({ x: (R() - 0.5), z: R(), yaw: R() * 6.28, n: Math.floor(R() * 2) + 1, s: (R() - 0.5) * 2, w: R() * 6.28 }));
  const wall = catcher(30, 14, 0.3); wall.position.z = -0.06; const floor = catcher(30, 8, 0.3); floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 3.9); group.add(wall, floor);
  shade(group); wall.castShadow = floor.castShadow = false; loose.castShadow = !low;
  let kind = '', clock = 99, spread = 2.4;
  const N = { hand: 0, chest: 10, back: 182 };
  function pose(n, now, still) {
    const gapT = n > 20 ? 0.016 : 0.13, dur = 1.5; let gone = 0; loose.count = n;
    for (let i = 0; i < n; i++) {
      const f = fall[i], u = still ? 1 : clamp((now - i * gapT) / dur, 0, 1); if (u > 0) gone++;
      const e = u * u * (1.6 - 0.6 * u), side = Math.sin(u * 5 + f.w) * (1 - u) * u * 1.3; const big = n > 20 ? 1 : 0.72;
      tmp.position.set(lerp(0, f.x * spread * 2 * big, u) + side, lerp(PY, FLOOR + 0.03 + i * 0.0035, e) + Math.sin(u * Math.PI) * 0.35, lerp((LEAVES - i) * THICK + 0.02, 0.9 + f.z * 2.1, Math.sqrt(u)));
      tmp.rotation.set(lerp(0, -Math.PI / 2 + (f.n % 2 ? 0 : 0) - Math.PI * 2 * (f.n - 1), smooth(0, 1, u)), Math.sin(u * 7 + f.w) * 0.7 * (1 - u) * smooth(0, 0.2, u), f.yaw * smooth(0.1, 1, u) * (1), 'XYZ'); tmp.scale.setScalar(lerp(1, 0.62, smooth(0, 0.8, u))); tmp.updateMatrix(); loose.setMatrixAt(i, tmp.matrix);
    }
    tmp.rotation.set(0, 0, 0, 'XYZ'); tmp.scale.setScalar(1); loose.instanceMatrix.needsUpdate = true; return gone;
  }
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-3.2, 4.4, 6], cast: 5.4, live: true, keyI: 2.3, envI: 0.7, hemi: 0.6,
    fit(cam, aspect) { cam.fov = 24; const tan = Math.tan(D(12)), d = Math.max(6.5 / 2 / tan, 4.6 / 2 / (tan * aspect)); spread = clamp(d * tan * aspect / 1.28 - 0.85, 0.5, 3.4); cam.position.set(0, -0.5 + d * 0.09, d + 0.4); cam.lookAt(0, -0.62, 0); clock = Math.min(clock, 98); },
    update(t, dt, v, still) {
      const k = el.dataset.tear || ''; if (k !== kind) { kind = k; clock = 0; }
      const n = N[kind] || 0, total = n * (n > 20 ? 0.016 : 0.13) + 1.8, run = clock < total; if (run) clock += dt;
      const gone = pose(n, clock, still); draw(gone);
      const h = (LEAVES - gone) * THICK; pad.scale.z = Math.max(0.01, h); pad.position.set(0, PY, h / 2); next.position.set(0, PY, h + 0.001); top.position.set(0, PY + cut / 2, h + 0.004);
      const u = kind === 'hand' ? (still ? 1 : clamp(clock / 1.6, 0, 1)) : 0, e = u * u;
      strip.position.set(Math.sin(u * 4) * 0.35, lerp(PY - LH / 2 + cut / 2, FLOOR + 0.03, e), h + 0.004 + Math.sqrt(u) * 1.5); strip.rotation.set(-Math.PI / 2 * smooth(0.2, 1, u) - u * (1 - u) * 5, u * (1 - u) * 2.5, 0.35 * u);
      return run && !still;
    },
  };
}
/* ---------- the yellow envelope your film goes home in ---------- */

// Knee and lower back, only for the films in the envelope.
function kneeBody(x, g) {
  const b = (f, lo, hi, n, k) => x.add(nets(f, lo, hi, n), k, g), n = low ? 36 : 52;
  b((a, y, z) => Math.max(smin(cap(a, y, z, [0, -2.3, 0], [0, 0, 0], 0.5, 0.6), cap(a, y, z, [0, 0, 0], [0, 2.3, 0], 0.6, 0.78), 0.3), Math.abs(y) - 1.9), [-1, -1.96, -1], [1, 1.96, 1], n, 0.4);
  const femur = (s) => (a, y, z) => { let d = cap(a, y, z, [0.03, 2, 0], [0, 0.55, 0], 0.15, 0.17); d = smin(d, ell(a + 0.23, y - 0.27, z, 0.25, 0.25, 0.32), 0.22); d = smin(d, ell(a - 0.23, y - 0.29, z, 0.25, 0.25, 0.32), 0.22); return Math.max(d, y - 1.85) + s; };
  const tibia = (s) => (a, y, z) => { let d = cap(a, y, z, [0.0, -0.5, 0], [0.02, -2, 0], 0.18, 0.13); d = smin(d, Math.max(ell(a, y + 0.18, z, 0.47, 0.3, 0.34), y + 0.05), 0.2); return Math.max(d, -1.85 - y) + s; };
  for (const f of [femur, tibia]) { b(f(0), [-0.6, -1.9, -0.45], [0.6, 1.9, 0.45], n, 2.5); b(f(0.055), [-0.6, -1.9, -0.45], [0.6, 1.9, 0.45], n, -1.5); }
  b((a, y, z) => Math.max(smin(cap(a, y, z, [0.42, -0.42, -0.1], [0.4, -2, -0.1], 0.07, 0.055), ell(a - 0.41, y + 0.36, z + 0.1, 0.1, 0.13, 0.1), 0.1), -1.85 - y), [0.2, -1.9, -0.3], [0.62, -0.1, 0.1], n, 2.6);
  x.add(new SphereGeometry(0.23, 24, 16), 0.9, g).position.set(0, 0.42, 0.42);
}
function backBody(x, g) {
  const n = low ? 40 : 60;
  x.add(nets((a, y, z) => Math.max(ell(a, y + 0.4, z, 1.75, 4.2, 1.05), Math.abs(y) - 2.3), [-1.85, -2.36, -1.15], [1.85, 2.36, 1.15], n), 0.34, g);
  SPINE(x, g, 7, 1.95, 0.44, -0.3, 0.25, 1.7);
  const wing = (s) => (a, y, z) => { const q = Math.abs(a); let d = Math.max(ell(q - 0.88, y + 1.35, z + 0.15, 0.72, 0.72, 0.3), -ell(q - 0.75, y + 1.3, z - 0.32, 0.66, 0.66, 0.36)); d = smin(d, cap(q, y, z, [0.4, -1.2, -0.3], [0.95, -2.0, 0.05], 0.14, 0.24), 0.12); return d + s; };
  x.add(nets(wing(0), [-1.75, -2.4, -0.7], [1.75, -0.4, 0.5], n), 2.4, g);
  x.add(nets((a, y, z) => ell(a, y + 1.55, z + 0.35, 0.4 - (y + 1.55) * -0.12, 0.5, 0.16), [-0.7, -2.2, -0.6], [0.7, -0.9, 0], n >> 1), 2.6, g);
  for (const q of [-1, 1]) { x.add(sweep([[q * 0.25, 1.9, -0.5], [q * 0.8, 1.75, -0.65], [q * 1.25, 1.3, -0.4]], (t) => 0.06 * Math.min(1, Math.sqrt((1 - t) * 14)), 20, 9), 3.2, g); }
}
const PARTS = {
  hand: { gain: 2.7, cam: () => filmCam(FILM_W, FILM_W * 1.24, 9, -0.03, 0.82), ref: 9, make: handBones, side: true }, chest: { gain: 1.12, cam: () => filmCam(3.6, 3.6 * 1.24, 14, 0, 0), ref: 14, make: chestBody },
  knee: { gain: 1.05, cam: () => filmCam(2.6, 2.6 * 1.24, 10, 0, 0), ref: 10, make: kneeBody, side: true }, back: { gain: 1.1, cam: () => filmCam(3.35, 3.35 * 1.24, 13, 0, -0.1), ref: 13, make: backBody },
};
function envelopeView(M, el) {
  const group = new Group(), W = 3.5, H = 4.5, all = new Group(); group.add(all);
  const paper = std('#f6b73c', 0.86), cv = document.createElement('canvas'); cv.width = 1050; cv.height = 1350; const label = new CanvasTexture(cv); label.colorSpace = SRGBColorSpace; label.anisotropy = 8;
  let said = null;
  function draw() {
    const d = el.dataset, sig = [d.name, d.what, d.side, d.when].join('|'); if (sig === said) return; said = sig;
    const g = cv.getContext('2d'); g.fillStyle = '#f6b73c'; g.fillRect(0, 0, 1050, 1350);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(140,84,0,${hash2(i, 2) * 0.09})`; g.fillRect(hash2(i, 5) * 1050, hash2(i, 9) * 1350, 2 + hash2(i, 1) * 9, 1.4); }
    const ink = '#1b1d4a'; g.fillStyle = ink; g.textAlign = 'left'; g.font = `600 250px ${FACE}`; g.fillText('आरपार', 70, 420); g.font = `500 42px ${BODY}`; g.fillText('Aarpaar X-ray Lab, New Delhi', 74, 490);
    g.fillStyle = '#c03a1c'; g.fillRect(70, 530, 910, 82); g.fillStyle = '#fff'; g.font = `600 64px ${FACE}`; g.fillText('X-RAY FILM. DO NOT FOLD.', 96, 592);
    const row = (y, a, b) => { g.fillStyle = ink; g.font = `500 38px ${BODY}`; g.fillText(a, 74, y); g.fillRect(230, y + 12, 750, 3); if (b) { let s = 86; g.font = `600 ${s}px ${FACE}`; while (g.measureText(b).width > 730 && s > 40) g.font = `600 ${--s}px ${FACE}`; g.fillText(b, 240, y); } };
    row(730, 'Name', d.name); row(850, 'Film of', d.what); row(970, 'Side', d.side); row(1090, 'Date', d.when);
    g.font = `500 34px ${BODY}`; g.fillStyle = '#5a3a05'; g.fillText('Bring this with you when you see your doctor.', 74, 1240); label.needsUpdate = true;
  }
  const front = new Mesh(new PlaneGeometry(W, H), std('#ffffff', 0.86, 0, { map: label })), bk = box(W, H, 0.02, paper, 0, 0, -0.08); front.position.z = 0.03; all.add(front, bk);
  for (const s of [-1, 1]) all.add(box(0.03, H, 0.11, paper, s * (W / 2 - 0.015), 0, -0.025)); all.add(box(W, 0.03, 0.11, paper, 0, -H / 2 + 0.015, -0.025));
  const fl = new Shape(); fl.moveTo(-W / 2, 0); fl.lineTo(W / 2, 0); fl.lineTo(W / 2 - 0.35, 0.8); fl.quadraticCurveTo(0, 0.95, -W / 2 + 0.35, 0.8); fl.closePath(); const flap = new Mesh(new ExtrudeGeometry(fl, { depth: 0.014, bevelEnabled: false }), std('#dc9a22', 0.88)); flap.position.set(0, H / 2, -0.09); flap.rotation.x = -0.35; all.add(flap);
  const FW = 3.1, FH = FW * 1.24, fm = filmMat(), film = new Group(), sheet = new Mesh(new PlaneGeometry(FW, FH), fm); film.add(sheet); const rimG = new Mesh(new PlaneGeometry(FW + 0.05, FH + 0.05), std('#0a0e22', 0.3)); rimG.position.z = -0.004; film.add(rimG); all.add(film);
  const letters = {}; for (const c of ['L', 'R']) { const m = new Mesh(new PlaneGeometry(0.42, 0.42), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: tex(128, 128, (g) => { g.fillStyle = '#fff'; g.font = `600 132px ${FACE}`; g.textAlign = 'center'; g.fillText(c, 64, 110); }) })); m.position.set(-FW / 2 + 0.34, FH / 2 - 0.34, 0.004); film.add(m); letters[c] = m; }
  const wall = catcher(20, 14, 0.42); wall.position.z = -0.5; group.add(wall); shade(group); wall.castShadow = false;
  const made = {}; let cur = '', p = 0, need = '';
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-2.8, 4.6, 7], cast: 4.6, live: true, keyI: 2.2, envI: 0.72, hemi: 0.6,
    fit(cam, aspect) { cam.fov = 24; const tan = Math.tan(D(12)), d = Math.max(7.55 / 2 / tan, 4.4 / 2 / (tan * aspect)); cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); all.position.y = -1.32; },
    update(t, dt, v, still) {
      draw(); const want = el.dataset.part || 'hand';
      if (want !== cur) { p = still ? 0 : Math.max(0, p - dt * 3.2); if (p <= 0) { cur = want; need = cur; } } else p = still ? 1 : Math.min(1, p + dt * 1.3);
      film.position.set(0, lerp(0.1, 3.2, backOut(clamp(p, 0, 1)) * 0.94), -0.02); const q = PARTS[cur || want], s = el.dataset.side; const mirror = q.side && s === 'Left' ? -1 : 1; sheet.scale.x = mirror;
      letters.L.visible = q.side ? s === 'Left' : false; letters.R.visible = !letters.L.visible; all.rotation.set(0.0, still ? -0.1 : -0.1 + Math.sin(t * 0.5) * 0.06, -0.035); sheet.material.side = DoubleSide;
      return p < 1 || cur !== want || !!need;
    },
    pre(renderer) {
      if (!need) return; const q = PARTS[need];
      if (!made[need]) { const x = new XRay(q.cam(), q.ref), g = new Group(); q.make(x, g); x.scene.add(g); made[need] = x.shoot(renderer, 640, 794); }
      fm.uniforms.map.value = made[need]; fm.uniforms.gain.value = q.gain; fm.uniforms.px.value.set(1.2 / 640, 1.2 / 794); need = '';
    },
  };
}
const BUILD = (M) => ({ pot: (el) => potView(M, el), hand: (el) => handView(M, el), chest: (el) => chestView(M, el), calendar: (el) => calendarView(M, el), envelope: (el) => envelopeView(M, el) });
