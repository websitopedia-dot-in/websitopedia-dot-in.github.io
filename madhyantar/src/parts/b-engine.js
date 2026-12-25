const html = document.documentElement;
const canvas = document.getElementById('gl');
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = rmq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 400);

const FACE = '"Yatra One", Georgia, serif';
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
    ? Promise.all([document.fonts.load('400 64px "Yatra One"', 'Aम'), document.fonts.load('600 40px "Anek Devanagari"', 'Aम'), document.fonts.load('700 60px "Anek Devanagari"', 'Aम')]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1800))]).then(start);
}

// A basement room: daylight from the stairs on the left, tube lights overhead.
function studioEnv(renderer) {
  const s = new Scene();
  s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0x86978c, side: BackSide })));
  const panel = (w, h, pos, c, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(7, 5, [-7, 7, 4], 0xffffff, 5.5);
  panel(9, 6, [2, 10, -1], 0xffffff, 2.2);
  panel(1.6, 8, [9, 3, 3], 0xfff0e4, 4.2);
  panel(8, 2.4, [0, 3, -10], 0xe6fff2, 2.6);
  const floor = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x7d8f84 }));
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
  const hemi = new HemisphereLight(0xffffff, 0x6f8f80, model.hemi ?? 0.55);
  scene.add(hemi);
  const key = new DirectionalLight(0xfffaf2, model.keyI ?? 2.1);
  const rim = new DirectionalLight(0xe8fff4, model.rimI ?? 1.5); rim.position.set(-3.5, 2.4, -4); scene.add(rim);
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
    grd.addColorStop(0, 'rgba(8,38,32,0.38)');
    grd.addColorStop(0.45, 'rgba(8,38,32,0.13)');
    grd.addColorStop(1, 'rgba(8,38,32,0)');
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

const BODY = '"Anek Devanagari", system-ui, sans-serif';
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
function woodTex() { // beech: pale, with fine grain along the limb
  const t = tex(128, 256, (g) => { g.fillStyle = '#e3b98a'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(140,84,40,${0.03 + hash2(i, 3) * 0.1})`; g.fillRect(hash2(i, 7) * 128, 0, 0.8 + hash2(i, 1) * 1.8, 256); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
function materials() {
  const velvet = new MeshPhysicalMaterial({ color: '#c2301f', roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new Color('#ff9a7a') });
  return {
    white: std('#f5f7f2', 0.45), steel: std('#d3d9d6', 0.26, 0.9), steelDk: std('#66736e', 0.4, 0.8), dark: std('#1c2b28', 0.55),
    iron: std('#24443d', 0.5, 0.35), velvet, wood: std('#ffffff', 0.5, 0, { map: woodTex() }), joint: std('#c98f5c', 0.5), pink: std('#f0b3ba', 0.7), red: std('#d23c25', 0.45),
    leaf: std('#5f9a4c', 0.65, 0, { side: DoubleSide }), glass: new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1 }),
  };
}
