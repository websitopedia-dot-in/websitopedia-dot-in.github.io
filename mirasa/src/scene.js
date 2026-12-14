/*
 * Mirasa Botanics 3D scene (Three.js r187).
 *
 * One transparent, fixed canvas (#gl) sits above the page content and below
 * the navigation. Each element with a data-view attribute is a "slot": every
 * frame the renderer draws that slot's own small scene into the slot's
 * rectangle with a scissor viewport. Every product and ingredient is built in
 * code from lathes, cylinders, spheres and tubes; there are no image or model
 * files. Labels are drawn on a 2D canvas and used as textures.
 *
 * Fallbacks: no WebGL, or a lost context, keeps the flat SVG drawings in each
 * slot. Reduced motion turns off idle spin, floating and parallax; the scene
 * then redraws only on scroll, resize, drag or a shade change. Low-power
 * devices get pixel ratio 1, no antialiasing, fewer particles and ~30 fps.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  LatheGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, PlaneGeometry,
  TubeGeometry, ConeGeometry, TorusGeometry, CatmullRomCurve3, Curve,
  Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, PMREMGenerator, DirectionalLight, HemisphereLight,
  DoubleSide, NeutralToneMapping,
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

const BRAND = 'MIRASA';
const SERIF = '"Marcellus", Georgia, serif';
const SANS = '"Manrope", system-ui, sans-serif';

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

/* ---------- start ---------- */

if (canvas && hasGL()) {
  const fonts = document.fonts
    ? Promise.all([document.fonts.load(`64px ${SERIF}`), document.fonts.load(`600 32px ${SANS}`)]).catch(() => {})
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
    serum: () => serum(M),
    jar: () => jar(M, false),
    'jar-open': () => jar(M, true),
    pump: () => pump(M),
    tube: () => tube(M),
    balm: () => balm(M),
    rose: () => rose(M),
    saffron: () => saffron(M),
    aloe: () => aloe(M),
    orange: () => orange(M),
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

  // Lip balm shade buttons (see ui.js).
  document.addEventListener('shade', (e) => {
    M.balm.color.set(e.detail);
    request();
  });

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
  scene.add(new HemisphereLight(0xfff3ee, 0x6b3a4a, 0.55));
  const key = new DirectionalLight(0xffffff, 1.4);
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
    if (model.update) {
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
    return Math.abs(v.vel) > 0.01 || !!v.drag;
  };

  // Drag to turn (horizontal); vertical swipes still scroll the page.
  if (!model.update) {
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
    const card = el.closest('.card') || el;
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { v.hoverT = 1; v.request(); } });
    card.addEventListener('pointerleave', () => { v.hoverT = 0; v.request(); });
  }
  return v;
}

let shadowTex;
function contactShadow(size) {
  shadowTex ||= tex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(47,21,33,0.42)');
    grd.addColorStop(0.45, 'rgba(47,21,33,0.16)');
    grd.addColorStop(1, 'rgba(47,21,33,0)');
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
  const phys = (o) => new MeshPhysicalMaterial(o);
  return {
    glass: phys({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.24, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false }),
    serum: phys({ color: 0xe58a95, roughness: 0.12, clearcoat: 0.8, envMapIntensity: 1.1 }),
    gold: new MeshStandardMaterial({ color: 0xd8ac5c, metalness: 1, roughness: 0.26 }),
    goldDark: new MeshStandardMaterial({ color: 0xa97e3a, metalness: 1, roughness: 0.34 }),
    rubber: phys({ color: 0x5a2236, roughness: 0.55, clearcoat: 0.25 }),
    jar: phys({ color: 0xf1c6c4, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2, side: DoubleSide }),
    cream: phys({ color: 0xfff4e6, roughness: 0.55, sheen: 0.6, sheenColor: new Color(0xffffff) }),
    pump: phys({ color: 0x93ad8f, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    ivory: phys({ color: 0xf6efe6, roughness: 0.32, clearcoat: 0.5 }),
    plum: phys({ color: 0x3b1827, roughness: 0.28, clearcoat: 0.8 }),
    balm: phys({ color: 0xb8405e, roughness: 0.3, clearcoat: 0.6 }),
    stone: new MeshStandardMaterial({ color: 0xf6e7e1, roughness: 0.65 }),
    bubble: phys({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.32, clearcoat: 1, envMapIntensity: 2, depthWrite: false }),
    petal: phys({ color: 0xe9909a, roughness: 0.55, side: DoubleSide, sheen: 0.8, sheenColor: new Color(0xffd6dc) }),
    leaf: phys({ color: 0x6f9a5c, roughness: 0.5, clearcoat: 0.3, side: DoubleSide }),
  };
}

/* ---------- products ---------- */

function labelTex(name, size, bg) {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(201,154,74,0.9)'; g.lineWidth = 6;
    g.strokeRect(40, 30, w - 80, h - 60);
    g.fillStyle = '#3b1827';
    g.font = `92px ${SERIF}`; g.textBaseline = 'middle';
    spaced(g, BRAND, w / 2, h * 0.36, 26);
    g.font = `600 44px ${SANS}`; g.textAlign = 'center';
    g.fillText(name, w / 2, h * 0.6);
    g.fillStyle = '#9a5a6a'; g.font = `500 32px ${SANS}`;
    g.fillText(size, w / 2, h * 0.76);
  });
}

function serum(M) {
  const g = new Group();
  const glass = new Mesh(lathe([[0, 0], [0.36, 0], [0.41, 0.03], [0.42, 0.1], [0.42, 0.92], [0.4, 1.03], [0.33, 1.13], [0.22, 1.2], [0.165, 1.25], [0.165, 1.4]]), M.glass);
  glass.renderOrder = 2;
  const liquid = new Mesh(lathe([[0, 0.04], [0.37, 0.04], [0.395, 0.07], [0.395, 0.78], [0, 0.78]]), M.serum);
  const pipette = new Mesh(new CylinderGeometry(0.035, 0.03, 1.3, 16), M.glass);
  pipette.position.y = 0.88; pipette.renderOrder = 1;
  const collar = new Mesh(new CylinderGeometry(0.2, 0.2, 0.22, 48), M.gold);
  collar.position.y = 1.48;
  const rim = new Mesh(new TorusGeometry(0.2, 0.018, 10, 48), M.gold);
  rim.rotation.x = Math.PI / 2; rim.position.y = 1.38;
  const bulb = new Mesh(lathe([[0, 1.58], [0.17, 1.58], [0.185, 1.64], [0.19, 1.74], [0.17, 1.84], [0.12, 1.92], [0, 1.96]], 40), M.rubber);
  const label = new Mesh(new CylinderGeometry(0.425, 0.425, 0.46, 64, 1, true, -1.1, 2.2),
    new MeshStandardMaterial({ map: labelTex('Rose Dew Serum', '30 ml', '#f8ece7'), roughness: 0.6 }));
  label.position.y = 0.48;
  g.add(liquid, pipette, glass, collar, rim, bulb, label);
  return { group: g };
}

function jar(M, open) {
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.6, 0], [0.66, 0.04], [0.69, 0.12], [0.69, 0.5], [0.66, 0.57], [0.62, 0.6], [0.62, 0.68]]), M.jar);
  const band = new Mesh(new CylinderGeometry(0.695, 0.695, 0.24, 64, 1, true, -1.0, 2.0),
    new MeshStandardMaterial({
      transparent: true, roughness: 0.5,
      map: tex(1280, 256, (c, w, h) => {
        c.fillStyle = '#3b1827'; c.textBaseline = 'middle';
        c.font = `120px ${SERIF}`;
        spaced(c, BRAND, w / 2, h * 0.42, 34);
        c.font = `600 40px ${SANS}`; c.textAlign = 'center';
        c.fillStyle = '#7d3a4d';
        c.fillText('Saffron Cloud Cream · 50 g', w / 2, h * 0.86);
      }),
    }));
  band.position.y = 0.32;
  const lid = new Group();
  const cap = new Mesh(lathe([[0, 0.25], [0.6, 0.25], [0.66, 0.22], [0.69, 0.17], [0.69, 0], [0.64, 0]]), M.gold);
  const disc = new Mesh(new CircleGeometry(0.56, 64), new MeshStandardMaterial({
    metalness: 0.85, roughness: 0.3,
    map: tex(512, 512, (c, w, h) => {
      const grd = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      grd.addColorStop(0, '#e6c17a'); grd.addColorStop(1, '#c99a4a');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(59,24,39,0.5)'; c.lineWidth = 5;
      c.beginPath(); c.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#3b1827'; c.textBaseline = 'middle';
      c.font = `78px ${SERIF}`;
      spaced(c, BRAND, w / 2, h * 0.47, 16);
      c.font = `600 26px ${SANS}`; c.textAlign = 'center';
      c.fillText('botanics', w / 2, h * 0.62);
    }),
  }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.252;
  lid.add(cap, disc);
  g.add(body, band, lid);
  if (open) {
    const cream = new Mesh(lathe([[0.615, 0.55], [0.55, 0.6], [0.35, 0.63], [0.12, 0.64], [0, 0.65]]), M.cream);
    class Swirl extends Curve {
      getPoint(t, target = new Vector3()) {
        const a = t * Math.PI * 2 * 2.4;
        const r = 0.34 * (1 - t) + 0.03;
        return target.set(Math.cos(a) * r, 0.66 + t * 0.26, Math.sin(a) * r);
      }
    }
    const swirl = new Mesh(new TubeGeometry(new Swirl(), 160, 0.075, 14, false), M.cream);
    const tip = new Mesh(new SphereGeometry(0.075, 16, 12), M.cream);
    tip.position.set(0.03, 0.92, 0);
    g.add(cream, swirl, tip);
    lid.position.set(0.55, 1.15, -0.35);
    lid.rotation.set(-0.5, 0, -0.35);
    return {
      group: g, rot: -0.4, spin: 0.25, elev: 0.35,
    };
  }
  lid.position.y = 0.66;
  return { group: g };
}

function pump(M) {
  const g = new Group();
  const body = new Mesh(lathe([[0, 0], [0.34, 0], [0.39, 0.04], [0.4, 0.12], [0.4, 1.08], [0.37, 1.2], [0.28, 1.3], [0.16, 1.36], [0.15, 1.42]]), M.pump);
  const band = new Mesh(new CylinderGeometry(0.405, 0.405, 0.56, 64, 1, true, -1.0, 2.0),
    new MeshStandardMaterial({
      transparent: true, roughness: 0.5,
      map: tex(832, 512, (c, w, h) => {
        c.fillStyle = '#fbf3ea'; c.textBaseline = 'middle';
        c.font = `100px ${SERIF}`;
        spaced(c, BRAND, w / 2, h * 0.3, 22);
        c.font = `600 46px ${SANS}`; c.textAlign = 'center';
        c.fillText('Aloe Clear', w / 2, h * 0.55);
        c.fillText('Gel Cleanser', w / 2, h * 0.67);
        c.font = `500 34px ${SANS}`;
        c.fillText('150 ml', w / 2, h * 0.84);
      }),
    }));
  band.position.y = 0.6;
  const collar = new Mesh(new CylinderGeometry(0.17, 0.17, 0.16, 48), M.gold);
  collar.position.y = 1.5;
  const stem = new Mesh(new CylinderGeometry(0.045, 0.045, 0.24, 16), M.ivory);
  stem.position.y = 1.68;
  const head = new Mesh(new RoundedBoxGeometry(0.46, 0.15, 0.28, 3, 0.05), M.ivory);
  head.position.set(0.07, 1.84, 0);
  const nozzle = new Mesh(new CylinderGeometry(0.035, 0.035, 0.22, 16), M.ivory);
  nozzle.rotation.z = Math.PI / 2; nozzle.position.set(0.38, 1.86, 0);
  g.add(body, band, collar, stem, head, nozzle);
  return { group: g, rot: 0.3 };
}

function tube(M) {
  const g = new Group();
  const H = 1.45, R = 0.3, CAP = 0.32;
  const geo = new CylinderGeometry(R, R, H, 56, 32, true, -Math.PI, Math.PI * 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + H / 2) / H;
    const f = smooth(0.2, 1, t);
    p.setX(i, p.getX(i) * (1 + 0.32 * f));
    p.setZ(i, p.getZ(i) * (1 - 0.93 * f));
  }
  geo.computeVertexNormals();
  const map = tex(1024, 1024, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#f9d3ae'); grd.addColorStop(1, '#f2a979');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h * 0.5); c.rotate(-Math.PI / 2);
    c.fillStyle = '#3b1827'; c.textBaseline = 'middle';
    c.font = `120px ${SERIF}`;
    spaced(c, BRAND, 0, -46, 30);
    c.font = `600 52px ${SANS}`; c.textAlign = 'center';
    c.fillText('Citrus Day Lotion', 0, 64);
    c.font = `500 38px ${SANS}`; c.fillStyle = '#8a4a3a';
    c.fillText('75 ml', 0, 128);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(0, h - 60, w, 14);
  });
  const body = new Mesh(geo, new MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.4, side: DoubleSide }));
  body.position.y = CAP + H / 2;
  const cap = new Mesh(new CylinderGeometry(0.31, 0.34, CAP, 48), M.plum);
  cap.position.y = CAP / 2;
  const crimp = new Mesh(new RoundedBoxGeometry(R * 2 * 1.36, 0.1, 0.06, 2, 0.02), new MeshPhysicalMaterial({ color: 0xf2b083, roughness: 0.5 }));
  crimp.position.y = CAP + H + 0.02;
  g.add(body, cap, crimp);
  return { group: g, rot: 0.2 };
}

function balm(M) {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(0.2, 0.2, 0.62, 48), M.gold);
  base.position.y = 0.31;
  const ring = new Mesh(new CylinderGeometry(0.178, 0.178, 0.08, 48), M.goldDark);
  ring.position.y = 0.66;
  const geo = new CylinderGeometry(0.15, 0.15, 0.5, 40, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.2) p.setY(i, 0.25 - 0.17 * (p.getX(i) / 0.15 + 1) / 2);
  }
  geo.computeVertexNormals();
  const bullet = new Mesh(geo, M.balm);
  bullet.position.y = 0.7 + 0.25;
  const cap = new Mesh(new CylinderGeometry(0.205, 0.205, 0.56, 48), M.gold);
  cap.rotation.z = Math.PI / 2; cap.rotation.y = 0.5;
  cap.position.set(0.5, 0.205, 0.2);
  g.add(base, ring, bullet, cap);
  return { group: g, rot: -0.3 };
}

/* ---------- ingredients ---------- */

function rose(M) {
  const g = new Group();
  const shades = [0x9e3550, 0xb84560, 0xc95a6e, 0xd9707f, 0xe58a95];
  const mats = shades.map((c) => { const m = M.petal.clone(); m.color.set(c); return m; });
  const geo = new SphereGeometry(0.5, 22, 14, Math.PI / 2 - 0.95, 1.9, 0.12, Math.PI * 0.6);
  const layers = [[3, 0.32, 0.05], [4, 0.45, 0.3], [5, 0.58, 0.55], [6, 0.72, 0.85], [7, 0.86, 1.12]];
  layers.forEach(([n, s, open], L) => {
    for (let i = 0; i < n; i++) {
      const piv = new Group();
      piv.rotation.y = (i / n) * Math.PI * 2 + L * 0.7;
      const m = new Mesh(geo, mats[L]);
      m.scale.set(s, s * 1.05, s * 0.9);
      m.rotation.x = open;
      piv.add(m);
      g.add(piv);
    }
  });
  g.position.y = 0.25;
  const whole = new Group();
  whole.add(g);
  const leafGeo = new SphereGeometry(0.3, 16, 10);
  [[-0.48, 0.4], [0.5, -0.5]].forEach(([x, r]) => {
    const l = new Mesh(leafGeo, M.leaf);
    l.scale.set(0.95, 0.1, 0.42);
    l.position.set(x, 0.08, 0.1);
    l.rotation.y = r;
    whole.add(l);
  });
  return { group: whole, elev: 0.45, rot: 0.2, spin: 0.25 };
}

function saffron(M) {
  const g = new Group();
  const dish = new Mesh(lathe([[0, 0], [0.5, 0], [0.62, 0.05], [0.78, 0.2], [0.8, 0.23], [0.74, 0.22], [0.6, 0.1], [0, 0.08]]), M.gold);
  g.add(dish);
  const r = rng(7);
  const thread = new MeshPhysicalMaterial({ color: 0xc8321e, roughness: 0.5, clearcoat: 0.3 });
  const tipM = new MeshPhysicalMaterial({ color: 0xe9772b, roughness: 0.5 });
  for (let i = 0; i < 16; i++) {
    const floating = i > 10;
    const a = r() * Math.PI * 2, d = r() * 0.45;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = floating ? 0.45 + r() * 0.55 : 0.1 + r() * 0.04;
    const dir = new Vector3(r() - 0.5, floating ? r() * 0.6 - 0.3 : 0.05, r() - 0.5).normalize();
    const len = 0.45 + r() * 0.25;
    const pts = [0, 1, 2, 3].map((k) => new Vector3(
      x + dir.x * len * k / 3 + (r() - 0.5) * 0.05,
      y + dir.y * len * k / 3 + (k === 1 || k === 2 ? 0.03 : 0),
      z + dir.z * len * k / 3 + (r() - 0.5) * 0.05));
    const curve = new CatmullRomCurve3(pts);
    g.add(new Mesh(new TubeGeometry(curve, 24, 0.016, 6, false), thread));
    const end = curve.getPoint(1);
    const tip = new Mesh(new ConeGeometry(0.035, 0.09, 10), tipM);
    tip.position.copy(end);
    tip.lookAt(end.clone().add(curve.getTangent(1)));
    tip.rotateX(Math.PI / 2);
    g.add(tip);
  }
  return { group: g, elev: 0.55, spin: 0.2 };
}

function aloe(M) {
  const g = new Group();
  const pot = new Mesh(lathe([[0, 0], [0.4, 0], [0.44, 0.05], [0.54, 0.55], [0.6, 0.58], [0.6, 0.7], [0.53, 0.7], [0.5, 0.6]]),
    new MeshPhysicalMaterial({ color: 0xc97a52, roughness: 0.75, side: DoubleSide }));
  const soil = new Mesh(new CircleGeometry(0.52, 40), new MeshStandardMaterial({ color: 0x4a2f22, roughness: 1 }));
  soil.rotation.x = -Math.PI / 2; soil.position.y = 0.62;
  g.add(pot, soil);
  const base = new ConeGeometry(0.13, 1.3, 10, 10);
  base.translate(0, 0.65, 0);
  const p = base.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 1.3;
    p.setZ(i, p.getZ(i) * 0.4 + 0.45 * t * t);
  }
  base.computeVertexNormals();
  const r = rng(3);
  const ring = (n, tilt, s, off) => {
    for (let i = 0; i < n; i++) {
      const piv = new Group();
      piv.rotation.y = (i / n) * Math.PI * 2 + off;
      piv.position.y = 0.6;
      const m = new Mesh(base, M.leaf);
      const k = s * (0.85 + r() * 0.3);
      m.scale.set(k, k, k);
      m.rotation.x = tilt + (r() - 0.5) * 0.15;
      piv.add(m);
      g.add(piv);
    }
  };
  ring(7, 0.55, 1, 0);
  ring(4, 0.18, 0.8, 0.4);
  return { group: g, elev: 0.3, spin: 0.22 };
}

function orange(M) {
  const g = new Group();
  const peel = new MeshPhysicalMaterial({ color: 0xee8a1f, roughness: 0.55, clearcoat: 0.25 });
  const whole = new Mesh(new SphereGeometry(0.42, 48, 32), peel);
  whole.scale.set(1, 0.94, 1);
  whole.position.set(-0.42, 0.4, -0.15);
  const stalk = new Mesh(new CylinderGeometry(0.02, 0.03, 0.08, 8), new MeshStandardMaterial({ color: 0x5b6b3a }));
  stalk.position.set(-0.42, 0.82, -0.15);
  const leaf = new Mesh(new SphereGeometry(0.22, 16, 10), M.leaf);
  leaf.scale.set(1.3, 0.12, 0.5); leaf.position.set(-0.28, 0.84, -0.12); leaf.rotation.z = 0.4;
  const half = new Group();
  const dome = new Mesh(new SphereGeometry(0.4, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), peel);
  dome.rotation.x = -Math.PI / 2;
  const face = new Mesh(new CircleGeometry(0.4, 64), new MeshPhysicalMaterial({
    roughness: 0.45, clearcoat: 0.6,
    map: tex(512, 512, (c, w, h) => {
      const cx = w / 2, cy = h / 2, R = w / 2;
      c.fillStyle = '#ee8a1f'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fdf0d8'; c.beginPath(); c.arc(cx, cy, R * 0.93, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 10; i++) {
        const a0 = (i / 10) * Math.PI * 2 + 0.05, a1 = ((i + 1) / 10) * Math.PI * 2 - 0.05;
        const grd = c.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 0.85);
        grd.addColorStop(0, '#fbc66a'); grd.addColorStop(1, '#f39a2c');
        c.fillStyle = grd;
        c.beginPath(); c.moveTo(cx + Math.cos((a0 + a1) / 2) * R * 0.1, cy + Math.sin((a0 + a1) / 2) * R * 0.1);
        c.arc(cx, cy, R * 0.84, a0, a1); c.closePath(); c.fill();
      }
    }),
  }));
  half.add(dome, face);
  half.rotation.x = -0.55;
  half.rotation.y = -0.35;
  half.position.set(0.45, 0.36, 0.25);
  g.add(whole, stalk, leaf, half);
  return { group: g, elev: 0.3, spin: 0.18, rot: 0.2 };
}

/* ---------- hero ---------- */

function hero(M) {
  const g = new Group();
  const stage = new Mesh(new CylinderGeometry(1.95, 2.0, 0.26, 96), M.stone);
  stage.position.y = -0.13;
  const trim = new Mesh(new TorusGeometry(1.95, 0.014, 8, 120), M.gold);
  trim.rotation.x = Math.PI / 2; trim.position.y = 0.002;
  g.add(stage, trim);

  const items = [];
  const place = (model, x, z, s, ry) => {
    const o = model.group;
    const box = new Box3().setFromObject(o);
    const holder = new Group();
    o.position.y -= box.min.y;
    holder.add(o);
    holder.scale.setScalar(s);
    holder.position.set(x, 0, z);
    holder.rotation.y = ry;
    const sh = contactShadow(Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * s * 1.25);
    sh.position.set(x, 0.003, z);
    g.add(holder, sh);
    items.push(holder);
    return holder;
  };
  const jarH = place(jar(M, false), -1.12, -0.15, 0.85, 0.5);
  const serumH = place(serum(M), 0.02, 0.3, 1.2, 0.12);
  const pumpH = place(pump(M), 1.12, -0.3, 0.9, -0.5);
  const roseH = place(rose(M), -0.62, 0.95, 0.42, 0.3);
  const balmH = place(balm(M), 0.86, 0.95, 0.7, -0.9);

  // Floating petals and bubbles.
  const r = rng(11);
  const nP = low ? 10 : 22, nB = low ? 8 : 18;
  const petalGeo = new SphereGeometry(0.12, 10, 6, 0, 1.6, 0.3, 1.1);
  const petals = new InstancedMesh(petalGeo, M.petal, nP);
  const bubbles = new InstancedMesh(new SphereGeometry(0.055, 16, 10), M.bubble, nB);
  bubbles.renderOrder = 3;
  const P = Array.from({ length: nP }, () => ({ a: r() * 6.28, rad: 1.3 + r() * 0.8, y: 0.4 + r() * 2.0, sp: 0.05 + r() * 0.08, rx: r() * 6, rz: r() * 6, s: 0.7 + r() * 0.6 }));
  const B = Array.from({ length: nB }, () => ({ a: r() * 6.28, rad: 0.4 + r() * 1.5, y: r() * 2.8, sp: 0.12 + r() * 0.18, s: 0.5 + r() * 1.1 }));
  g.add(petals, bubbles);
  const tmp = new Object3D();
  const placeParticles = (t) => {
    P.forEach((p, i) => {
      const a = p.a + t * p.sp;
      tmp.position.set(Math.cos(a) * p.rad, p.y + Math.sin(t * 0.6 + p.a) * 0.15, Math.sin(a) * p.rad * 0.7);
      tmp.rotation.set(p.rx + t * 0.4, a, p.rz + t * 0.3);
      tmp.scale.setScalar(p.s);
      tmp.updateMatrix();
      petals.setMatrixAt(i, tmp.matrix);
    });
    B.forEach((b, i) => {
      const y = (b.y + t * b.sp) % 2.9;
      tmp.position.set(Math.cos(b.a) * b.rad, 0.15 + y, Math.sin(b.a) * b.rad * 0.6 + 0.2);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(b.s * smooth(0, 0.3, y) * (1 - smooth(2.4, 2.9, y)));
      tmp.updateMatrix();
      bubbles.setMatrixAt(i, tmp.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;
    bubbles.instanceMatrix.needsUpdate = true;
  };
  placeParticles(0);

  let spin = 0;
  return {
    group: g, noShadow: true, fov: 30, margin: 1.04, elev: 0.3, size: { w: 4.1, h: 2.7 },
    update(t, dt, v, reduced) {
      const rect = v.rect;
      const p = MathUtils.clamp(-rect.top / rect.height, 0, 1);
      const target = (reduced ? 0 : Math.sin(t * 0.22) * 0.22) + p * 1.2;
      spin += (target - spin) * (reduced ? 1 : Math.min(1, dt * 4));
      v.pivot.rotation.y = spin;
      serumH.position.y = reduced ? 0.04 : 0.06 + Math.sin(t * 1.4) * 0.05;
      serumH.rotation.y = 0.12 + (reduced ? 0 : t * 0.35);
      balmH.rotation.y = -0.9 + (reduced ? 0 : Math.sin(t * 0.7) * 0.3);
      jarH.rotation.y = 0.5 + p * 0.6;
      pumpH.rotation.y = -0.5 - p * 0.6;
      roseH.rotation.y = 0.3 + (reduced ? 0 : t * 0.2);
      if (!reduced) placeParticles(t);
      return Math.abs(target - spin) > 0.001;
    },
  };
}
