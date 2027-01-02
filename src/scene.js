/*
 * Websitopedia 3D scene (Three.js r187).
 *
 * Two transparent canvases sit on the page:
 *   #bg3d  behind the content: particles, the hero browser + phone, and slow
 *          shapes that drift with each section as you scroll.
 *   #fg3d  above the content (below the navbar): one renderer draws a small
 *          3D icon into each [data-3d] slot using scissor viewports.
 * Every object is built in code from primitives; there are no image or model
 * files. If WebGL is missing the page keeps its flat icons and CSS mock-up.
 *
 * Build (from a folder with `npm i three@0.187.0 esbuild`):
 *   npx esbuild src/scene.js --bundle --minify --format=esm --target=es2020 \
 *       --outfile=assets/js/scene.min.js
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const root = document.documentElement;
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = reduceMQ.matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const low = (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4 ||
  (coarse && Math.min(screen.width, screen.height) < 480);

const COL = {
  teal: 0x0e7490, tealMid: 0x14a3c4, tealLight: 0x22c3e6, tealDeep: 0x0b5568,
  amber: 0xf59e0b, night: 0x0b1d24, white: 0xeaf6f9, gold: 0xf5b316,
};

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

/* ---------- small helpers ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* A tiny website layout, drawn on a canvas and used as a screen texture */
function pageTexture(accent, ground, variant = 0) {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = ground; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.92)'; rr(g, 24, 18, 110, 16, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 4; i++) { rr(g, w - 230 + i * 52, 21, 40, 10, 5); g.fill(); }
    const grad = g.createLinearGradient(0, 50, w, 170);
    grad.addColorStop(0, accent[0]); grad.addColorStop(1, accent[1]);
    g.fillStyle = grad; rr(g, 24, 50, w - 48, 128, 14); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 48, 78, variant ? 180 : 250, 18, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; rr(g, 48, 106, 200, 10, 5); g.fill(); rr(g, 48, 124, 150, 10, 5); g.fill();
    g.fillStyle = '#f59e0b'; rr(g, 48, 146, 86, 20, 8); g.fill();
    if (variant === 0) { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(w - 110, 114, 46, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 3; i++) {
      const x = 24 + i * ((w - 48 + 16) / 3);
      const cw = (w - 48 - 32) / 3;
      g.fillStyle = 'rgba(255,255,255,.1)'; rr(g, x, 196, cw, 100, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x + 14, 212, 34, 34, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; rr(g, x + 14, 256, cw - 40, 8, 4); g.fill(); rr(g, x + 14, 272, cw - 70, 8, 4); g.fill();
    }
  });
}

function phoneTexture() {
  return canvasTex(200, 400, (g, w, h) => {
    g.fillStyle = '#062f3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.9)'; rr(g, 16, 22, 70, 12, 5); g.fill();
    const grad = g.createLinearGradient(0, 50, w, 200);
    grad.addColorStop(0, '#0b5568'); grad.addColorStop(1, '#14a3c4');
    g.fillStyle = grad; rr(g, 14, 50, w - 28, 150, 14); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 30, 76, 120, 14, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,.65)'; rr(g, 30, 100, 100, 8, 4); g.fill();
    g.fillStyle = '#f59e0b'; rr(g, 30, 160, 70, 22, 8); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, 14, 214 + i * 60, w - 28, 48, 10); g.fill(); }
    g.fillStyle = '#25d366'; g.beginPath(); g.arc(w - 30, h - 30, 14, 0, Math.PI * 2); g.fill();
  });
}

/* ---------- object builders (all from primitives) ---------- */
function std(color, o = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.38, metalness: 0.15 }, o));
}

function browserWindow(w, h, tex) {
  const g = new THREE.Group();
  const d = 0.1;
  g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, 0.08), std(COL.night, { roughness: 0.3, metalness: 0.45 })));
  const barH = h * 0.12;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.12, h - barH - 0.1),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
  );
  screen.position.set(0, -barH / 2 + 0.01, d / 2 + 0.002);
  g.add(screen);
  const dotGeo = new THREE.CircleGeometry(h * 0.025, 20);
  [0xff5f57, 0xfebc2e, 0x28c840].forEach((c, i) => {
    const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(-w / 2 + 0.14 + i * h * 0.07, h / 2 - barH / 2 - 0.01, d / 2 + 0.003);
    g.add(m);
  });
  const addr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, barH * 0.42), new THREE.MeshBasicMaterial({ color: 0x1b3a44 }));
  addr.position.set(0.05, h / 2 - barH / 2 - 0.01, d / 2 + 0.003);
  g.add(addr);
  return g;
}

function phone() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new RoundedBoxGeometry(0.95, 1.9, 0.1, 4, 0.12), std(0x0a1418, { roughness: 0.25, metalness: 0.6 })));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.72), new THREE.MeshBasicMaterial({ map: phoneTexture(), toneMapped: false }));
  s.position.z = 0.052;
  g.add(s);
  return g;
}

function monitor() {
  const g = new THREE.Group();
  const scr = browserWindow(2.0, 1.3, pageTexture(['#0b5568', '#14a3c4'], '#062f3a', 1));
  scr.position.y = 0.3;
  g.add(scr);
  const metal = std(0xcfe3e8, { metalness: 0.7, roughness: 0.25 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 16), metal);
  neck.position.set(0, -0.55, -0.08);
  g.add(neck);
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.06, 0.45, 2, 0.03), metal);
  base.position.set(0, -0.8, -0.05);
  g.add(base);
  return g;
}

function codeBrackets() {
  const g = new THREE.Group();
  const teal = std(COL.tealLight, { metalness: 0.3, roughness: 0.25 });
  const amber = std(COL.amber, { metalness: 0.3, roughness: 0.3 });
  const bar = (len) => new RoundedBoxGeometry(len, 0.2, 0.2, 3, 0.07);
  const chev = (dir) => {
    const c = new THREE.Group();
    const a = new THREE.Mesh(bar(0.72), teal); a.rotation.z = dir * 0.62; a.position.set(0, 0.2, 0);
    const b = new THREE.Mesh(bar(0.72), teal); b.rotation.z = -dir * 0.62; b.position.set(0, -0.2, 0);
    c.add(a, b);
    return c;
  };
  const l = chev(1); l.position.x = -0.78;
  const r = chev(-1); r.position.x = 0.78;
  const s = new THREE.Mesh(bar(1.25), amber); s.rotation.z = 1.2;
  g.add(l, r, s);
  return g;
}

function serverStack(leds) {
  const g = new THREE.Group();
  const body = std(0x123842, { metalness: 0.55, roughness: 0.3 });
  const slot = new THREE.MeshBasicMaterial({ color: 0x06171c });
  for (let i = 0; i < 3; i++) {
    const y = (i - 1) * 0.52;
    const u = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.42, 1.0, 3, 0.06), body);
    u.position.y = y;
    g.add(u);
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.05), slot);
      s.position.set(-0.3, y + 0.1 - k * 0.1, 0.502);
      g.add(s);
    }
    [0x22c55e, COL.amber].forEach((c, k) => {
      const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1 });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), m);
      led.position.set(0.55 + k * 0.2, y, 0.5);
      g.add(led);
      leds.push(m);
    });
  }
  return g;
}

function megaphone() {
  const g = new THREE.Group();
  const amber = std(COL.amber, { metalness: 0.25, roughness: 0.35, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.16, 1.1, 32, 1, true), amber);
  cone.rotation.z = -Math.PI / 2;
  g.add(cone);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 10, 40), std(0xfde68a));
  rim.rotation.y = Math.PI / 2; rim.position.x = 0.55;
  g.add(rim);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 20), std(COL.white));
  back.rotation.z = Math.PI / 2; back.position.x = -0.68;
  g.add(back);
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.5, 0.18, 2, 0.06), std(COL.tealDeep));
  handle.position.set(-0.3, -0.38, 0); handle.rotation.z = 0.2;
  g.add(handle);
  const wave = std(COL.tealLight, { emissive: COL.tealMid, emissiveIntensity: 0.4 });
  [0.38, 0.62].forEach((r, i) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 8, 30, Math.PI * 0.6), wave);
    t.rotation.z = -Math.PI * 0.3; t.position.x = 0.75 + i * 0.05;
    g.add(t);
  });
  g.position.x = -0.15;
  return g;
}

function taxi(wheels) {
  const g = new THREE.Group();
  const paint = std(0xfbbf24, { metalness: 0.35, roughness: 0.3 });
  const glass = std(0x0b1d24, { metalness: 0.6, roughness: 0.15 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.5, 1.0, 4, 0.14), paint);
  body.position.y = 0.05;
  g.add(body);
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.45, 0.88, 4, 0.14), glass);
  cabin.position.set(-0.1, 0.45, 0);
  g.add(cabin);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.06, 0.8, 2, 0.03), paint);
  roof.position.set(-0.1, 0.68, 0);
  g.add(roof);
  const sign = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.16, 0.22, 2, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.6 }));
  sign.position.set(-0.1, 0.79, 0);
  g.add(sign);
  const checker = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.07, 1.02), std(0x111111));
  checker.position.y = 0.0;
  g.add(checker);
  const tyre = std(0x111827, { roughness: 0.8 });
  const hub = std(0xd1d5db, { metalness: 0.8, roughness: 0.25 });
  [[-0.65, 0.5], [0.65, 0.5], [-0.65, -0.5], [0.65, -0.5]].forEach(([x, z]) => {
    const w = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.16, 24), tyre);
    t.rotation.x = Math.PI / 2;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 12), hub);
    h.rotation.x = Math.PI / 2;
    w.add(t, h);
    w.position.set(x, -0.2, z);
    g.add(w);
    wheels.push(w);
  });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7d6, emissiveIntensity: 1.2 });
  [0.3, -0.3].forEach((z) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), lamp);
    l.position.set(1.05, 0.08, z);
    g.add(l);
  });
  g.scale.setScalar(0.92);
  return g;
}

function gallery() {
  const g = new THREE.Group();
  const looks = [
    [['#b45309', '#f59e0b'], '#1f1206'],
    [['#0b5568', '#14a3c4'], '#062f3a'],
    [['#334155', '#64748b'], '#0f172a'],
  ];
  looks.forEach((l, i) => {
    const w = browserWindow(1.55, 1.0, pageTexture(l[0], l[1], i % 2));
    w.position.set((i - 1) * 0.5, (1 - i) * 0.22, (i - 1) * 0.35);
    w.rotation.y = -0.25;
    g.add(w);
  });
  return g;
}

function serumBottle() {
  const g = new THREE.Group();
  const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0], [0.36, 0], [0.41, 0.03], [0.42, 0.1], [0.42, 0.92], [0.4, 1.03], [0.33, 1.13], [0.22, 1.2], [0.165, 1.25], [0.165, 1.4]]), 48),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }));
  glass.renderOrder = 2;
  const liquid = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0.04], [0.37, 0.04], [0.395, 0.07], [0.395, 0.78], [0, 0.78]]), 48),
    new THREE.MeshPhysicalMaterial({ color: 0xe58a95, roughness: 0.15, clearcoat: 0.8 }));
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 40), std(0xd8ac5c, { metalness: 1, roughness: 0.28 }));
  collar.position.y = 1.48;
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 1.58], [0.17, 1.58], [0.185, 1.64], [0.19, 1.74], [0.17, 1.84], [0.12, 1.92], [0, 1.96]]), 32),
    std(0x5a2236, { roughness: 0.55, metalness: 0 }));
  // A label on one side, so the bottle visibly turns when it spins.
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.46, 48, 1, true, -1.1, 2.2),
    std(0xffffff, { roughness: 0.6, metalness: 0, map: canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#f8ece7'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c99a4a'; c.lineWidth = 8; c.strokeRect(40, 30, w - 80, h - 60);
      c.fillStyle = '#3b1827'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '600 120px Poppins, Georgia, serif';
      c.fillText('MIRASA', w / 2, h * 0.42);
      c.font = '500 48px Poppins, sans-serif';
      c.fillText('Rose Dew Serum', w / 2, h * 0.7);
    }) }));
  label.position.y = 0.48;
  g.add(liquid, glass, collar, bulb, label);
  g.position.y = -0.98;
  g.rotation.z = 0.12;
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(0.95);
  return holder;
}

function wheatSheaf() {
  // A tied bundle of wheat stalks that lean apart, so the hover spin shows.
  const g = new THREE.Group();
  const stem = std(0xc9b25a, { roughness: 0.6, metalness: 0 });
  const grainM = std(0xe0ad4a, { roughness: 0.45, metalness: 0.05 });
  const awnM = std(0xf0d083, { roughness: 0.6, metalness: 0 });
  const grainGeo = new THREE.SphereGeometry(0.055, 8, 6);
  const awnGeo = new THREE.CylinderGeometry(0.003, 0.007, 0.32, 3);
  awnGeo.translate(0, 0.16, 0);
  const stalk = () => {
    const s = new THREE.Group();
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.15, 6), stem);
    st.position.y = 0.575;
    s.add(st);
    for (let i = 0; i < 7; i++) {
      [-1, 1].forEach((side) => {
        const gr = new THREE.Mesh(grainGeo, grainM);
        const k = 1 - i * 0.06;
        gr.scale.set(0.9 * k, 1.7 * k, 0.85 * k);
        gr.position.set(side * 0.04 * k, 1.17 + i * 0.085, 0);
        gr.rotation.z = -side * 0.4;
        const holder = new THREE.Group();
        holder.rotation.y = (i % 2) * Math.PI / 2;
        holder.add(gr);
        const aw = new THREE.Mesh(awnGeo, awnM);
        aw.position.set(side * 0.06 * k, 1.21 + i * 0.085, 0);
        aw.rotation.z = -side * 0.28;
        holder.add(aw);
        s.add(holder);
      });
    }
    return s;
  };
  const lean = [[0, 0, 0], [0.38, 0.4, 0.08], [-0.36, 1.2, -0.06], [0.16, 2.2, 0.3], [-0.14, 4.1, 0.28], [0.3, 3.3, -0.26]];
  lean.forEach(([rz, ry, rx], i) => {
    const s = stalk();
    s.rotation.set(rx, ry, rz);
    s.scale.setScalar(i === 0 ? 1.05 : 0.9 + (i % 3) * 0.04);
    g.add(s);
  });
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 24), std(0x9a4a22, { roughness: 0.8, metalness: 0 }));
  tie.rotation.x = Math.PI / 2; tie.position.y = 0.32;
  g.add(tie);
  g.position.y = -0.92;
  g.rotation.z = 0.12;
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(0.92);
  return holder;
}

function ladduThali() {
  // A brass plate with a small pyramid of ghee laddus and two kaju katli, so the hover spin shows.
  const g = new THREE.Group();
  const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const brass = std(0xd9a944, { metalness: 1, roughness: 0.3 });
  const plate = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0], [0.86, 0], [0.95, 0.02], [1.02, 0.07], [1.04, 0.09], [1.0, 0.085], [0.92, 0.045], [0.6, 0.032], [0, 0.03]]), 64), brass);
  g.add(plate);
  const pearlGeo = new THREE.SphereGeometry(1, 6, 5);
  const pearlM = std(0xf2a640, { roughness: 0.5, metalness: 0 });
  const coreM = std(0xe8892a, { roughness: 0.6, metalness: 0 });
  const laddu = (r) => {
    const l = new THREE.Group();
    l.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.94, 24, 16), coreM));
    const n = 110;
    const inst = new THREE.InstancedMesh(pearlGeo, pearlM, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, rad = Math.sqrt(1 - y * y), a = i * 2.39996;
      o.position.set(Math.cos(a) * rad * r, y * r, Math.sin(a) * rad * r);
      o.scale.setScalar(r * (0.13 + ((i * 37) % 7) * 0.008));
      o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    }
    l.add(inst);
    return l;
  };
  const r = 0.3;
  [[0, 0.36], [2.09, 0.36], [4.19, 0.36]].forEach(([a, d]) => {
    const l = laddu(r); l.position.set(Math.cos(a) * d, r + 0.035, Math.sin(a) * d); g.add(l);
  });
  const top = laddu(r); top.position.set(0, r * 2.3, 0); g.add(top);
  const katliM = std(0xe3c99a, { roughness: 0.7, metalness: 0 });
  const varqM = std(0xdedede, { roughness: 0.3, metalness: 1 });
  const shape = new THREE.Shape([new THREE.Vector2(0, 0.26), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, -0.26), new THREE.Vector2(-0.17, 0)]);
  const kGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2 });
  kGeo.rotateX(-Math.PI / 2);
  [[0.75, 0.2, 0.4], [0.62, -0.42, -0.5]].forEach(([x, z, ry], i) => {
    const k = new THREE.Group();
    k.add(new THREE.Mesh(kGeo, katliM));
    const top2 = new THREE.Mesh(new THREE.ShapeGeometry(shape), varqM);
    top2.rotation.x = -Math.PI / 2; top2.position.y = 0.075;
    k.add(top2);
    k.position.set(x, 0.04 + i * 0.01, z); k.rotation.y = ry;
    g.add(k);
  });
  g.position.y = -0.38;
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.x = 0.32;
  holder.scale.setScalar(1.2);
  return holder;
}

function diya() {
  // A brass deepam (oil lamp) on a short stand with a lit wick, for the devotional site card.
  const g = new THREE.Group();
  const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const brass = std(0xd9a944, { metalness: 1, roughness: 0.28 });
  const stand = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0], [0.62, 0], [0.64, 0.05], [0.5, 0.1], [0.2, 0.18], [0.14, 0.42], [0.2, 0.5], [0.14, 0.56], [0, 0.56]]), 48), brass);
  g.add(stand);
  // the bowl, drawn a little long on one side to make the spout
  const bowlGeo = new THREE.LatheGeometry(v2([[0, 0.54], [0.18, 0.55], [0.42, 0.62], [0.62, 0.76], [0.66, 0.8], [0.6, 0.79], [0.4, 0.68], [0, 0.64]]), 64);
  const pos = bowlGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    if (r > 0.3 && x > 0) { const k = Math.pow(Math.max(0, x / r), 6) * (r / 0.66); pos.setX(i, x * (1 + 0.45 * k)); pos.setY(i, pos.getY(i) + 0.06 * k); }
  }
  bowlGeo.computeVertexNormals();
  g.add(new THREE.Mesh(bowlGeo, brass));
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), std(0x8a5a14, { metalness: 0.2, roughness: 0.15 }));
  oil.rotation.x = -Math.PI / 2; oil.position.y = 0.72; g.add(oil);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 8), std(0xf1e6cf, { roughness: 0.9, metalness: 0 }));
  wick.position.set(0.82, 0.86, 0); wick.rotation.z = -0.5; g.add(wick);
  const flameGeo = new THREE.SphereGeometry(0.1, 20, 14);
  const fp = flameGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i); if (y > 0) { const t = y / 0.1; fp.setX(i, fp.getX(i) * (1 - t * 0.85)); fp.setZ(i, fp.getZ(i) * (1 - t * 0.85)); fp.setY(i, y * 3.2); } }
  const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xffb43a }));
  flame.position.set(0.87, 1.0, 0); g.add(flame);
  const core = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xfff4cf }));
  core.scale.setScalar(0.5); core.position.set(0.87, 0.97, 0); g.add(core);
  const glow = new THREE.PointLight(0xffb84d, 2.2, 3, 2); glow.position.set(0.87, 1.1, 0.2); g.add(glow);
  g.position.set(-0.18, -0.62, 0);
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.x = 0.18;
  holder.scale.setScalar(1.25);
  return holder;
}

function peaPod() {
  // An open pea pod with its peas, tilted so the hover spin shows, for the pulses site card.
  const g = new THREE.Group();
  const L = 2.1, R = 0.27;
  const podM = std(0x74a536, { roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  const peaM = std(0x8cc243, { roughness: 0.35, metalness: 0 });
  const half = new THREE.SphereGeometry(R, 32, 12, 0, Math.PI, 0, Math.PI);
  half.scale(L / (2 * R), 1, 1);
  const p = half.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (L / 2), taper = Math.pow(Math.max(0, 1 - x * x), 0.18);
    p.setY(i, p.getY(i) * taper + 0.14 * (1 - x * x));
    p.setZ(i, p.getZ(i) * taper * 0.85);
  }
  half.computeVertexNormals();
  half.translate(0, R, 0);
  const front = new THREE.Mesh(half, podM); front.rotation.x = 0.95;
  const back = new THREE.Mesh(half, podM); back.scale.z = -1; back.rotation.x = -0.7;
  g.add(front, back);
  const peaGeo = new THREE.SphereGeometry(0.16, 20, 14);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.27;
    const pea = new THREE.Mesh(peaGeo, peaM);
    pea.position.set(x, R + 0.14 * (1 - (2 * x / L) ** 2) - 0.03, 0);
    g.add(pea);
  }
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.4, 8), std(0x6f8f3a, { roughness: 0.7, metalness: 0 }));
  stalk.rotation.z = Math.PI / 2 + 0.5; stalk.position.set(-L / 2 - 0.15, R + 0.2, 0);
  g.add(stalk);
  g.position.set(0, -0.3, 0);
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.5, 0, 0.16);
  holder.scale.setScalar(1.3);
  return holder;
}

function chilliPair() {
  // Two curved red chillies with green caps, for the spices site card.
  const g = new THREE.Group();
  const redM = std(0xc8261d, { roughness: 0.28, metalness: 0.05 });
  const red2 = std(0xa81c16, { roughness: 0.3, metalness: 0.05 });
  const capM = std(0x4f7a2a, { roughness: 0.6, metalness: 0 });
  function chilli(len, rad, bend, mat) {
    // straight body along -y from the cap, then bent along an arc of total angle `bend`
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const r = rad * Math.pow(Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI / 2), 0.6) * (1 - Math.pow(t, 1.8) * 0.97);
      pts.push(new THREE.Vector2(Math.max(0.006, r), -t * len));
    }
    const geo = new THREE.LatheGeometry(pts, 28);
    const p = geo.attributes.position, R = len / bend;
    for (let i = 0; i < p.count; i++) {
      const d = -p.getY(i), x = p.getX(i), th = d / R;
      p.setX(i, R * (1 - Math.cos(th)) + x * Math.cos(th));
      p.setY(i, -R * Math.sin(th) + x * Math.sin(th));
    }
    geo.computeVertexNormals();
    const m = new THREE.Group();
    m.add(new THREE.Mesh(geo, mat));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.06, 20, 12), capM);
    cap.scale.y = 0.42; cap.position.y = -0.04;
    m.add(cap);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.42, 8), capM);
    stalk.position.set(-0.06, 0.2, 0); stalk.rotation.z = 0.35;
    m.add(stalk);
    return m;
  }
  const a = chilli(2.2, 0.28, 1.1, redM);
  a.rotation.z = 0.55; a.position.set(-0.75, 0.95, 0.2);
  const b = chilli(1.9, 0.24, 1.0, red2);
  b.rotation.set(0, Math.PI, 0.5); b.position.set(0.7, 0.85, -0.25);
  g.add(a, b);
  g.position.set(0.05, -0.6, 0);
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.35, 0, 0);
  return holder;
}

function maizeCob() {
  // A maize cob in its opened husk, with golden kernels, for the cereals site card.
  const g = new THREE.Group();
  const L = 2.0, R = 0.36;
  const kernM = std(0xf7c843, { roughness: 0.35, metalness: 0 });
  const huskM = std(0xc9d77a, { roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const silkM = std(0xb5743a, { roughness: 0.8, metalness: 0 });
  // cob core
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.82, R * 0.75, L, 16), std(0xd79a2a, { roughness: 0.5, metalness: 0 }));
  g.add(core);
  // kernels in rows, as one instanced mesh
  const rows = 14, rings = 22;
  const kGeo = new THREE.SphereGeometry(0.085, 10, 8); kGeo.scale(1, 0.85, 0.75);
  const kern = new THREE.InstancedMesh(kGeo, kernM, rows * rings);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const tint = new THREE.Color();
  let n = 0;
  for (let j = 0; j < rings; j++) {
    const t = j / (rings - 1), y = (t - 0.5) * L * 0.94;
    const taper = 1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 1.6) * 0.45 - Math.pow(Math.max(0, 0.12 - t) / 0.12, 2) * 0.2;
    for (let i = 0; i < rows; i++) {
      const a = (i + (j % 2) * 0.5) / rows * Math.PI * 2;
      const r = R * 0.86 * taper;
      v.set(Math.cos(a) * r, y, Math.sin(a) * r);
      e.set(0, -a, 0); q.setFromEuler(e);
      const s = 0.8 + taper * 0.25; sc.set(s, s, s);
      m4.compose(v, q, sc);
      kern.setMatrixAt(n, m4);
      tint.setHex(0xf7c843).offsetHSL((Math.sin(i * 3.1 + j * 1.7) * 0.02), 0, Math.sin(i * 5.3 + j) * 0.04);
      kern.setColorAt(n, tint);
      n++;
    }
  }
  g.add(kern);
  // husk leaves, hinged at the bottom and peeled open
  function leaf(w, len, curl) {
    const geo = new THREE.PlaneGeometry(w, len, 6, 16);
    geo.translate(0, len / 2, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), t = y / len;
      p.setX(i, x * Math.pow(1 - t, 0.7) * (1 - t * 0.2));
      p.setZ(i, -Math.abs(x) * 0.9 + curl * t * t * len);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, huskM);
  }
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 + 0.4;
    const h = new THREE.Group();
    const lf = leaf(0.62, L * 0.95, 0.35);
    lf.position.z = R * 0.85;
    h.add(lf);
    h.rotation.set(0.55 + (k % 2) * 0.15, 0, 0);
    const outer = new THREE.Group(); outer.add(h); outer.rotation.y = a;
    outer.position.y = -L / 2;
    g.add(outer);
  }
  // silk tuft at the tip
  for (let k = 0; k < 9; k++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.45, 4), silkM);
    const a = k / 9 * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.05, L / 2 + 0.16, Math.sin(a) * 0.05);
    s.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
    g.add(s);
  }
  // stalk
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.4, 10), std(0x8a9a4a, { roughness: 0.7, metalness: 0 }));
  stalk.position.y = -L / 2 - 0.15;
  g.add(stalk);
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.25, 0, -0.5);
  holder.scale.setScalar(0.95);
  return holder;
}

function legumeJar() {
  // A glass jar of layered peas, beans and pulses with a wooden lid, for the legumes site card.
  const g = new THREE.Group();
  const R = 0.62, H = 1.5;
  const layers = [
    [0x2b2530, 0.30], // urad
    [0xe9cf9a, 0.28], // kabuli
    [0x9b6a3c, 0.26], // kulthi
    [0xf2e6cf, 0.24], // lobia
    [0x8cc63f, 0.28], // peas
  ];
  let y = -H / 2 + 0.06;
  const bGeo = new THREE.SphereGeometry(0.075, 8, 6);
  layers.forEach(([c, h], k) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, h, 28), std(c, { roughness: 0.55, metalness: 0 }));
    band.position.y = y + h / 2; band.rotation.y = k * 0.7;
    g.add(band);
    const n = 26;
    const beans = new THREE.InstancedMesh(bGeo, std(c, { roughness: 0.4, metalness: 0 }), n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 0.8, 1.15);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + k;
      v.set(Math.cos(a) * R * 0.9, y + h * (0.25 + 0.5 * ((i * 7) % 5) / 4), Math.sin(a) * R * 0.9);
      q.setFromEuler(new THREE.Euler(i * 1.3, -a, i * 0.7));
      m4.compose(v, q, sc); beans.setMatrixAt(i, m4);
    }
    g.add(beans);
    y += h;
  });
  // peas heaped on top
  const top = new THREE.Mesh(new THREE.SphereGeometry(R * 0.88, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x9ccf4a, { roughness: 0.45, metalness: 0 }));
  top.scale.y = 0.22; top.position.y = y; g.add(top);
  // glass
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 36, 1, true), new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.05, metalness: 0, transmission: 0.6, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false,
  }));
  g.add(glass);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.06, 36), std(0xdfe8ea, { transparent: true, opacity: 0.5, roughness: 0.1 }));
  base.position.y = -H / 2 + 0.03; g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 8, 48), std(0xeaf2f4, { transparent: true, opacity: 0.7, roughness: 0.1 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = H / 2; g.add(rim);
  // wooden lid with a brass band and knob
  const wood = std(0x7a4a2a, { roughness: 0.6, metalness: 0 });
  const lid = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, 0.18, 36), wood);
  const band = new THREE.Mesh(new THREE.TorusGeometry(R * 1.06, 0.03, 8, 48), std(0xf2b544, { metalness: 0.8, roughness: 0.25 }));
  band.rotation.x = Math.PI / 2; band.position.y = -0.05;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), wood);
  knob.position.y = 0.15;
  lid.add(disc, band, knob);
  lid.position.set(-0.18, H / 2 + 0.16, 0); lid.rotation.set(0, 0, 0.3);
  g.add(lid);
  // a few beans tumbling out of the open mouth
  [[0.1, 0.95, 0x8cc63f], [0.32, 1.15, 0xe9cf9a], [0.05, 1.38, 0x2b2530]].forEach(([x, yy, c]) => {
    const b = new THREE.Mesh(bGeo, std(c, { roughness: 0.4, metalness: 0 }));
    b.scale.set(1.3, 1.05, 1.5); b.position.set(x, yy, 0.15); g.add(b);
  });
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = -0.2;
  holder.rotation.set(0.22, 0, 0);
  holder.scale.setScalar(0.8);
  return holder;
}

function teeShirt() {
  // A puffy rainbow-striped T-shirt on a hanger, for the garments site card.
  const right = [[0, -0.08], [0.06, -0.06], [0.11, -0.03], [0.16, 0], [0.34, -0.05], [0.62, -0.24], [0.52, -0.44], [0.38, -0.36], [0.38, -0.7], [0.39, -1.0], [0, -1.0]];
  const shape = new THREE.Shape();
  shape.moveTo(right[0][0], right[0][1]);
  for (let i = 1; i < right.length; i++) shape.lineTo(right[i][0], right[i][1]);
  for (let i = right.length - 2; i >= 1; i--) shape.lineTo(-right[i][0], right[i][1]);
  shape.closePath();
  const stripes = canvasTex(64, 256, (g, w, h) => {
    ['#ff2e88', '#ff8c1a', '#ffd23f', '#7ccf2a', '#18c3b0', '#3ab6ff', '#7b3ff2'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 7, w, h / 7 + 1); });
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(1, 1);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 5, curveSegments: 12 });
  geo.translate(0, 0, -0.07);
  const g = new THREE.Group();
  const tee = new THREE.Mesh(geo, std(0xffffff, { map: stripes, roughness: 0.75, metalness: 0 }));
  g.add(tee);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 28, Math.PI), std(0xffffff, { roughness: 0.7, metalness: 0 }));
  collar.rotation.z = Math.PI; collar.position.set(0, 0.0, 0.17); collar.scale.y = 0.55;
  g.add(collar);
  const wood = std(0xd9a35c, { roughness: 0.5, metalness: 0 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.86, 12), wood);
  bar.rotation.z = Math.PI / 2; bar.position.y = 0.0;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 24, Math.PI * 1.3), std(0xdfe3ea, { metalness: 0.9, roughness: 0.2 }));
  hook.position.set(-0.04, 0.17, 0); hook.rotation.z = -0.9;
  g.add(bar, hook);
  g.position.y = 0.42;
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.12, 0, 0);
  holder.scale.setScalar(1.3);
  return holder;
}

function sodaCan() {
  // A fizzy drinks can with a few bubbles, for the aerated drinks site card.
  const label = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#ff5a36'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffc21a';
    g.beginPath(); g.moveTo(0, h * 0.58);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.58 + Math.sin((x / w) * Math.PI * 6) * 12);
    g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
    [[60, 40, 14], [150, 70, 8], [400, 50, 12], [460, 100, 7], [300, 30, 9], [220, 110, 6]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); });
    g.fillStyle = '#ffffff'; g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center';
    g.fillText('Fizz', w / 2, h * 0.5);
  });
  const g = new THREE.Group();
  const alu = std(0xdfe4ea, { metalness: 1, roughness: 0.22 });
  const R = 0.36;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.1, 48, 1, true, -Math.PI, Math.PI * 2), std(0xffffff, { map: label, metalness: 0.25, roughness: 0.3 }));
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  const top = new THREE.Mesh(lathe([[R, 0.55], [0.34, 0.63], [0.3, 0.68], [0.305, 0.705], [0.29, 0.715], [0, 0.69]]), alu);
  const bot = new THREE.Mesh(lathe([[0, -0.6], [0.24, -0.63], [0.31, -0.62], [R, -0.55]]), alu);
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 20), alu);
  tab.rotation.x = Math.PI / 2; tab.position.set(0, 0.705, -0.04);
  g.add(body, top, bot, tab);
  const bub = std(0xffffff, { transparent: true, opacity: 0.6, metalness: 0, roughness: 0.1 });
  [[0.55, 0.5, 0.2, 0.07], [0.7, 0.85, -0.1, 0.05], [-0.6, 0.7, 0.1, 0.06], [0.45, 1.05, 0.15, 0.04], [-0.5, 1.0, -0.1, 0.035]].forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), bub); m.position.set(x, y - 0.25, z); g.add(m);
  });
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.15, 0, -0.18);
  holder.scale.setScalar(1.25);
  return holder;
}

function diamondRing() {
  // A gold solitaire ring with a faceted diamond, for the jeweller site card.
  const g = new THREE.Group();
  const gold = std(0xf1c46c, { metalness: 1, roughness: 0.15 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 20, 80), gold);
  band.scale.z = 1.8;
  g.add(band);
  const pts = [[0.001, -0.25], [0.2, -0.02], [0.2, 0.0], [0.13, 0.08], [0.001, 0.08]];
  const gem = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 8),
    std(0xffffff, { metalness: 1, roughness: 0, flatShading: true }));
  gem.position.y = 0.86;
  const basket = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 24), gold);
  basket.rotation.x = Math.PI / 2; basket.position.y = 0.74;
  g.add(gem, basket);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 6), gold);
    p.position.set(Math.cos(a) * 0.15, 0.76, Math.sin(a) * 0.15);
    p.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
    g.add(p);
  }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = -0.35;
  holder.rotation.set(0.1, 0, 0);
  holder.scale.setScalar(1.3);
  return holder;
}

function castingTree() {
  // A gold casting tree with rings and a small stone, for the jewellery maker site card.
  const g = new THREE.Group();
  const gold = std(0xefbf5a, { metalness: 1, roughness: 0.15 });
  const rubber = std(0x1d2b4a, { roughness: 0.5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.08, 40), rubber);
  base.position.y = 0.04;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.3, 0.2, 32), gold);
  cone.position.y = 0.18;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.4, 16), gold);
  stem.position.y = 0.98;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), gold);
  cap.position.y = 1.68;
  g.add(base, cone, stem, cap);
  const up = new THREE.Vector3(0, 1, 0), zA = new THREE.Vector3(0, 0, 1);
  for (let t = 0; t < 4; t++) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + t * 0.6, e = 0.55;
      const d = new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const L = 0.3 - t * 0.03;
      const s = new THREE.Vector3(0, 0.45 + t * 0.3, 0);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, L, 8), gold);
      br.position.copy(s).addScaledVector(d, L / 2);
      br.quaternion.setFromUnitVectors(up, d);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 10, 28), gold);
      ring.position.copy(s).addScaledVector(d, L + 0.07);
      ring.quaternion.setFromUnitVectors(zA, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)));
      g.add(br, ring);
    }
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), std(0xe8f0ff, { metalness: 1, roughness: 0, flatShading: true }));
  gem.position.y = 1.8;
  g.add(gem);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.y = -0.9;
  holder.scale.setScalar(1.05);
  return holder;
}

function gymDumbbell() {
  // A hex dumbbell with a lime band and a small bumper plate, for the gym site card.
  const g = new THREE.Group();
  const chrome = std(0xeef0f2, { metalness: 1, roughness: 0.1 });
  const rubber = std(0x1a1c1f, { roughness: 0.7 });
  const lime = std(0xc6f432, { roughness: 0.4 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 20), chrome);
  handle.rotation.z = Math.PI / 2;
  g.add(handle);
  for (const s of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 6), rubber);
    head.rotation.z = Math.PI / 2;
    head.rotation.x = Math.PI / 6;
    head.position.x = s * 0.52;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 32), lime);
    band.rotation.z = Math.PI / 2;
    band.position.x = s * 0.34;
    g.add(head, band);
  }
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.35, 0, 0.32);
  holder.scale.setScalar(1.15);
  return holder;
}

function towerCrane() {
  // A small apartment tower with amber fins and a tower crane beside it, for the developer site card.
  const g = new THREE.Group();
  const wall = std(0xefe6d6, { roughness: 0.8 });
  const glass = std(0x34515c, { roughness: 0.15, metalness: 0.3 });
  const amber = std(0xe8902c, { roughness: 0.5 });
  const yellow = std(0xf2b705, { roughness: 0.45 });
  const slab = std(0xd9cdb8, { roughness: 0.8 });
  const F = 5, FH = 0.22, W = 0.9, D = 0.62;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, F * FH, D), wall);
  body.position.y = F * FH / 2;
  g.add(body);
  for (let f = 0; f < F; f++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(W + 0.05, 0.025, D + 0.05), slab);
    s.position.y = FH * (f + 1);
    g.add(s);
    for (const x of [-0.27, 0, 0.27]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.02), glass);
      w.position.set(x, FH * f + 0.11, D / 2 + 0.005);
      g.add(w);
    }
  }
  for (const x of [-W / 2, W / 2]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, F * FH, 0.1), amber);
    fin.position.set(x, F * FH / 2, D / 2 - 0.02);
    g.add(fin);
  }
  const H = 1.6, cx = 0.78, cz = 0.05;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.07, H, 0.07), yellow);
  mast.position.set(cx, H / 2, cz);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), yellow);
  jib.position.set(cx - 0.5, H + 0.03, cz);
  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.11), slab);
  weight.position.set(cx + 0.18, H - 0.03, cz);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), std(0x24343b));
  cable.position.set(cx - 0.85, H - 0.15, cz);
  const load = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), amber);
  load.position.set(cx - 0.85, H - 0.32, cz);
  g.add(mast, jib, weight, cable, load);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(-0.12, -0.85, 0);
  holder.scale.setScalar(1.05);
  return holder;
}

function containerShip() {
  // A small container ship with stacked boxes and a bridge at the stern, for the trading site card.
  const g = new THREE.Group();
  const navy = std(0x17324a, { roughness: 0.45 });
  const red = std(0x8f2d24, { roughness: 0.6 });
  const white = std(0xf3f1ec, { roughness: 0.5 });
  const L = 2.2, B = 0.56;
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -B / 2); s.lineTo(L / 2 - 0.4, -B / 2);
  s.quadraticCurveTo(L / 2 - 0.08, -B / 2, L / 2, 0);
  s.quadraticCurveTo(L / 2 - 0.08, B / 2, L / 2 - 0.4, B / 2);
  s.lineTo(-L / 2, B / 2); s.lineTo(-L / 2, -B / 2);
  const hull = (d, mat, y) => {
    const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m);
  };
  hull(0.1, red, 0);
  hull(0.24, navy, 0.1);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.5), white);
  bridge.position.set(-0.92, 0.52, 0); g.add(bridge);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.44), std(0x23404f, { roughness: 0.1, metalness: 0.3 }));
  win.position.set(-0.78, 0.62, 0); g.add(win);
  const funnel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.14), std(0xd24e2a, { roughness: 0.45 }));
  funnel.position.set(-0.98, 0.78, 0); g.add(funnel);
  const cols = [0xc4522b, 0x2c5d8a, 0x3f7d4e, 0x1f7a8c, 0xd9a636, 0x8d9399, 0xe4e1da, 0x7b2e3b];
  let k = 0;
  for (let tier = 0; tier < 2; tier++) for (const x of [-0.5, -0.1, 0.3]) for (const z of [-0.13, 0.13]) {
    if (tier === 1 && x > 0.2 && z > 0) continue;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.24), std(cols[(k++ * 3) % cols.length], { roughness: 0.6, metalness: 0.2 }));
    c.position.set(x, 0.34 + 0.085 + tier * 0.17, z); g.add(c);
  }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0.05, -0.45, 0);
  holder.scale.setScalar(1.25);
  return holder;
}

function beachHut() {
  // A thatched beach cottage with a palm on a sand island and a ring of surf, for the beach resort card.
  const g = new THREE.Group();
  const sand = std(0xecd5a4, { roughness: 0.95 });
  const sea = std(0x1fa4b3, { roughness: 0.15, metalness: 0.05 });
  const foam = std(0xffffff, { roughness: 0.5 });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 48), sea);
  water.position.y = 0.04; g.add(water);
  const surf = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.025, 8, 48), foam);
  surf.rotation.x = -Math.PI / 2; surf.position.y = 0.09; g.add(surf);
  const isle = new THREE.Mesh(new THREE.SphereGeometry(0.85, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), sand);
  isle.scale.y = 0.2; isle.position.y = 0.06; g.add(isle);
  const hut = new THREE.Group(); hut.position.set(-0.12, 0.2, 0.05); g.add(hut);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.5), std(0xf7f1e3, { roughness: 0.85 }));
  wall.position.y = 0.18; hut.add(wall);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.02), std(0x5e3a22, { roughness: 0.7 }));
  door.position.set(0, 0.12, 0.255); hut.add(door);
  const roofGeo = new THREE.ConeGeometry(0.58, 0.42, 4, 1); roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, std(0xb8894c, { roughness: 0.95 }));
  roof.scale.set(1, 1, 0.85); roof.position.y = 0.57; hut.add(roof);
  const trunkCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.08, 0.45, 0), new THREE.Vector3(0.22, 0.9, 0.02)]);
  const palm = new THREE.Group(); palm.position.set(0.48, 0.18, -0.12); g.add(palm);
  palm.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.035, 8, false), std(0x8f6c48, { roughness: 0.9 })));
  const frondGeo = new THREE.PlaneGeometry(0.7, 0.16, 8, 1);
  frondGeo.translate(0.35, 0, 0);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fp.setXYZ(i, x, -0.5 * x * x, y * Math.sin(Math.PI * (0.1 + x / 0.7 * 0.9))); }
  frondGeo.computeVertexNormals();
  const leaf = std(0x3e9a4a, { roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(frondGeo, leaf);
    f.position.set(0.22, 0.9, 0.02); f.rotation.set(0, (i / 7) * Math.PI * 2, 0.2);
    palm.add(f);
  }
  const umb = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.1, 12, 1, true), std(0xff7b54, { roughness: 0.6, side: THREE.DoubleSide }));
  umb.position.set(0.32, 0.5, 0.48); g.add(umb);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 6), std(0xc99a66));
  pole.position.set(0.32, 0.3, 0.48); g.add(pole);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.55, 0);
  holder.rotation.set(0.3, 0, 0);
  holder.scale.setScalar(1.2);
  return holder;
}

function plotFlag() {
  // A plot of red soil with chalk lines, corner stones and a survey flag, for the plots and lease real estate card.
  const g = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.5), std(0x7ea24a, { roughness: 0.92 }));
  grass.position.y = 0.04; g.add(grass);
  const plot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.0), std(0xb5643c, { roughness: 0.95 }));
  plot.position.y = 0.09; g.add(plot);
  const chalk = std(0xfbf6ea, { roughness: 0.8 });
  for (const [w, d, x, z] of [[1.22, 0.025, 0, 0.46], [1.22, 0.025, 0, -0.46], [0.025, 0.94, 0.6, 0], [0.025, 0.94, -0.6, 0]]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), chalk); l.position.set(x, 0.135, z); g.add(l);
  }
  const stone = std(0xe8e2d4, { roughness: 0.8 });
  for (const [x, z] of [[-0.6, -0.46], [0.6, -0.46], [-0.6, 0.46], [0.6, 0.46]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), stone); s.position.set(x, 0.18, z); g.add(s);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 8), std(0xd4d8dc, { metalness: 0.6, roughness: 0.3 }));
  pole.position.set(0.1, 0.6, 0); g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.24, 6, 1), std(0xd99a2b, { roughness: 0.7, side: THREE.DoubleSide }));
  const fp = flag.geometry.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin((fp.getX(i) + 0.21) * 9) * 0.025);
  flag.geometry.computeVertexNormals();
  flag.position.set(0.31, 0.95, 0); g.add(flag);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 7), std(0x6e4f36, { roughness: 0.9 }));
  trunk.position.set(-0.78, 0.23, -0.55); g.add(trunk);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), std(0x3f7a34, { roughness: 0.75 }));
  crown.position.set(-0.78, 0.47, -0.55); g.add(crown);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.45, 0);
  holder.rotation.set(0.5, 0, 0);
  holder.scale.setScalar(1.3);
  return holder;
}

function bookSprout() {
  // An open book with a seedling growing from its pages, for the learning centre card.
  const g = new THREE.Group();
  const cover = std(0x1d3fa8, { roughness: 0.6 });
  const paper = std(0xfbf8f0, { roughness: 0.85 });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 1.1), cover);
    c.position.set(s * 0.41, 0.025, 0); c.rotation.z = s * 0.08; g.add(c);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.02), paper);
    p.position.set(s * 0.4, 0.1, 0); p.rotation.z = s * 0.1; g.add(p);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.005, 0.02), std(0x7aa0e0, { roughness: 0.8 }));
      l.position.set(s * 0.42, 0.15 + s * 0, -0.3 + i * 0.18); l.rotation.z = s * 0.1; g.add(l);
    }
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 8), std(0x4c9a4f, { roughness: 0.6 }));
  stem.position.set(0, 0.4, 0); g.add(stem);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.12, 0.08, 0.3, 0.1, 0.45, 0); leafShape.bezierCurveTo(0.3, -0.1, 0.12, -0.08, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  leafGeo.scale(1.3, 1.6, 1);
  for (const [s, y, col, r] of [[1, 0.55, 0x3aa76d, 0.5], [-1, 0.66, 0x7ccf8f, 0.45]]) {
    const lf = new THREE.Mesh(leafGeo, std(col, { roughness: 0.6, side: THREE.DoubleSide }));
    lf.position.set(0, y, 0); lf.rotation.set(0, s > 0 ? 0 : Math.PI, r); g.add(lf);
  }
  const bud = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), std(0xffd23f, { roughness: 0.5 }));
  bud.position.set(0, 0.7, 0); g.add(bud);
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), std(0xffd23f, { roughness: 0.5 }));
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = 0.3; pencil.position.set(0.15, 0.05, 0.7); g.add(pencil);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), std(0xe7c69a, { roughness: 0.8 }));
  tip.rotation.z = -Math.PI / 2; tip.rotation.y = 0.3; tip.position.set(0.15 + Math.cos(0.3) * 0.46, 0.05, 0.7 - Math.sin(0.3) * 0.46); g.add(tip);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.5, 0);
  holder.rotation.set(0.45, 0, 0);
  holder.scale.setScalar(1.45);
  return holder;
}

function cloudHill() {
  // A green hill with coffee rows and red cherries above a ring of clouds, the sun behind, for the coffee growers card.
  const g = new THREE.Group();
  const top = (r) => 0.95 * Math.exp(-r * r * 2.6);
  const pts = [];
  for (let i = 0; i <= 24; i++) { const r = i / 24 * 1.05; pts.push(new THREE.Vector2(r, top(r))); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), std(0x9a5a3a, { roughness: 0.95, side: THREE.DoubleSide })));
  const bush = new THREE.SphereGeometry(0.066, 10, 8), berry = new THREE.SphereGeometry(0.019, 8, 6);
  const greens = [std(0x2f7a45, { roughness: 0.8 }), std(0x3f9150, { roughness: 0.8 })], red = std(0xd6243a, { roughness: 0.35 });
  [0.13, 0.27, 0.41, 0.55, 0.69].forEach((r, k) => {
    const n = Math.round(r * 46);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + k, x = Math.cos(a) * r, z = Math.sin(a) * r, y = top(r) + 0.035;
      const b = new THREE.Mesh(bush, greens[(i + k) % 2]); b.position.set(x, y, z); g.add(b);
      if (i % 2 === 0) { const c = new THREE.Mesh(berry, red); c.position.set(x * 1.09 + 0.01, y + 0.035, z * 1.09 + 0.03); g.add(c); }
    }
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.3, 7), std(0x6b5140, { roughness: 0.9 }));
  trunk.position.set(0, top(0) + 0.13, 0); g.add(trunk);
  for (const [x, y, z, s] of [[0, 0.36, 0, 0.17], [0.13, 0.3, 0.04, 0.12], [-0.13, 0.31, -0.03, 0.125]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), greens[1]); c.scale.y = 0.72; c.position.set(x, top(0) + y, z); g.add(c);
  }
  const cloud = std(0xffffff, { roughness: 0.95 });
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2, r = 0.93 + (i % 3) * 0.08, s = 0.17 + ((i * 7) % 5) * 0.022;
    const c = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), cloud); c.scale.set(1.25, 0.62, 1.1);
    c.position.set(Math.cos(a) * r, 0.09 + ((i * 3) % 4) * 0.02, Math.sin(a) * r); g.add(c);
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), std(0xff9e5e, { roughness: 0.5, emissive: 0xff8a3c, emissiveIntensity: 0.55 }));
  sun.position.set(0.62, 0.92, -0.55); g.add(sun);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.47, 0);
  holder.rotation.set(0.28, 0, 0);
  holder.scale.setScalar(0.98);
  return holder;
}

function waterJar() {
  // A 20 litre water jar on red ground, drops around it, for the drinking water card.
  const g = new THREE.Group();
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const water = std(0x3fb3c4, { roughness: 0.12, envMapIntensity: 1.3 }), cap = std(0xffb51f, { roughness: 0.45 });
  g.add(new THREE.Mesh(lathe([[0.001, 0], [0.42, 0], [0.47, 0.05], [0.47, 0.26], [0.44, 0.31], [0.47, 0.36], [0.47, 0.82], [0.44, 0.87], [0.47, 0.92], [0.46, 1.02], [0.38, 1.16], [0.24, 1.26], [0.15, 1.31], [0.145, 1.4], [0.001, 1.4]], 56), water));
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.476, 0.476, 0.36, 56, 1, true), std(0xfbfaf8, { roughness: 0.6 })); label.position.y = 0.59; g.add(label);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.479, 0.479, 0.05, 56, 1, true), cap); band.position.y = 0.745; g.add(band);
  const drop = lathe([[0.001, -0.1], [0.05, -0.088], [0.085, -0.05], [0.095, 0], [0.08, 0.05], [0.045, 0.11], [0.001, 0.2]], 28);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, m = new THREE.Mesh(drop, std(0x46b9a6, { roughness: 0.15 })); m.scale.set(1, 1, 0.25); m.position.set(Math.sin(a) * 0.478, 0.56, Math.cos(a) * 0.478); m.rotation.y = a; g.add(m); }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.15, 40), cap); lid.position.y = 1.42; g.add(lid);
  const soil = new THREE.Mesh(lathe([[0.001, 0], [0.98, 0], [0.92, -0.12], [0.6, -0.24], [0.001, -0.3]], 40), std(0xa8452c, { roughness: 0.95 })); soil.position.y = -0.005; g.add(soil);
  const stone = std(0xc4ada3, { roughness: 0.92 });
  for (const [x, z, s] of [[0.72, 0.2, 0.17], [0.62, -0.42, 0.13], [-0.7, 0.3, 0.14], [-0.66, -0.36, 0.19], [0.1, 0.78, 0.1]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), stone); m.scale.y = 0.72; m.position.set(x, s * 0.45, z); g.add(m); }
  for (const [x, y, z, s] of [[0.68, 1.0, 0.1, 1], [-0.7, 1.22, 0, 0.8], [0.52, 1.42, -0.2, 0.62]]) { const m = new THREE.Mesh(drop, std(0x8fe6da, { roughness: 0.08 })); m.scale.setScalar(s); m.position.set(x, y, z); g.add(m); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.62, 0);
  holder.rotation.set(0.16, 0, 0);
  holder.scale.setScalar(1.0);
  return holder;
}

function cutCake() {
  // A cream cake with cherries and a slice pulled out, for the bakery card.
  const g = new THREE.Group();
  const cream = std(0xfff8ea, { roughness: 0.45 }), sponge = std(0xf0c878, { roughness: 0.9 }), red = std(0xc4281a, { roughness: 0.3 });
  const part = (from, len) => {
    const p = new THREE.Group();
    [[0, 0.17, sponge], [0.17, 0.05, cream], [0.22, 0.17, sponge], [0.39, 0.05, cream], [0.44, 0.15, sponge]].forEach(([y, h, m]) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, h, 48, 1, false, from, len), m); c.position.y = y + h / 2; p.add(c); });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 48, 1, false, from, len), cream); top.position.y = 0.63; p.add(top);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.6, 48, 1, true, from, len), std(0xfff8ea, { roughness: 0.45, side: THREE.DoubleSide })); wall.position.y = 0.3; p.add(wall);
    // the two cut faces show the layers
    for (const a of [from, from + len]) [[0, 0.17, sponge], [0.17, 0.05, cream], [0.22, 0.17, sponge], [0.39, 0.05, cream], [0.44, 0.15, sponge]].forEach(([y, h, m]) => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.008, h, 0.78), m); f.position.set(Math.sin(a) * 0.39, y + h / 2, Math.cos(a) * 0.39); f.rotation.y = a; p.add(f); });
    const n = Math.max(1, Math.round(len / 0.62));
    for (let i = 0; i < n; i++) {
      const a = from + (i + 0.5) / n * len, x = Math.sin(a) * 0.61, z = Math.cos(a) * 0.61;
      const swirl = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.15, 7), cream); swirl.position.set(x, 0.74, z);
      const ch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), red); ch.position.set(x, 0.85, z);
      p.add(swirl, ch);
    }
    return p;
  };
  const from = 0.25, cut = 0.72;
  g.add(part(from + cut, Math.PI * 2 - cut));
  const slice = part(from, cut), mid = from + cut / 2; slice.position.set(Math.sin(mid) * 0.34, 0, Math.cos(mid) * 0.34); g.add(slice);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.06, 0.06, 64), std(0xd9a23c, { metalness: 0.7, roughness: 0.3 })); plate.position.y = -0.035; g.add(plate);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 14), std(0xc4281a, { roughness: 0.4 })); wax.position.set(0, 0.85, 0);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), std(0xffc13d, { emissive: 0xff9a1f, emissiveIntensity: 1.4 })); flame.scale.y = 1.8; flame.position.set(0, 1.12, 0); g.add(wax, flame);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.42, 0);
  holder.rotation.set(0.34, 0, 0);
  holder.scale.setScalar(0.94);
  return holder;
}

function giftScreen() {
  // An open gift box with a lit-up screen rising out of it, for the surprise planner card.
  const g = new THREE.Group();
  const pink = std(0xd9005f, { roughness: 0.4 }), gold = std(0xffb52b, { roughness: 0.3, metalness: 0.3 }), inner = std(0x93003f, { roughness: 0.8 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  const W = 1.12, H = 0.6;
  for (const s of [-1, 1]) { box(W, H, 0.05, pink, 0, H / 2, s * (W / 2 - 0.025)); box(0.05, H, W, pink, s * (W / 2 - 0.025), H / 2, 0); box(0.17, H + 0.004, 0.02, gold, 0, H / 2, s * (W / 2 + 0.005)); box(0.02, H + 0.004, 0.17, gold, s * (W / 2 + 0.005), H / 2, 0); }
  box(W - 0.06, 0.04, W - 0.06, inner, 0, 0.1, 0);
  const lid = new THREE.Group(); lid.add(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 1.22), pink), new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.146, 1.23), gold), new THREE.Mesh(new THREE.BoxGeometry(1.23, 0.146, 0.18), gold));
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.036, 10, 26), gold); b.position.set(s * 0.14, 0.16, 0); b.scale.set(1.2, 0.8, 1.4); b.rotation.z = s * -0.35; lid.add(b); }
  lid.position.set(0.86, 0.44, -0.34); lid.rotation.set(0.1, 0.3, -1.12); g.add(lid);
  const wish = canvasTex(512, 300, (c, w, h) => {
    c.fillStyle = '#ff1f7d'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd976';
    for (let i = 0; i < 17; i++) for (const y of [20, h - 20]) { c.beginPath(); c.arc(16 + i * 30, y, 7, 0, 7); c.fill(); }
    c.textAlign = 'center'; c.font = '800 54px system-ui, sans-serif'; c.fillText('Happy Birthday', w / 2, 112, w - 50); c.fillStyle = '#fff'; c.font = '900 120px system-ui, sans-serif'; c.fillText('Amma', w / 2, 232, w - 60);
  });
  const lit = std(0xffffff, { map: wish, emissiveMap: wish, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.5 });
  box(1.36, 0.84, 0.07, std(0x2a1420, { roughness: 0.4 }), 0, 1.02, 0);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.75), lit); f.position.set(0, 1.02, s * 0.037); if (s < 0) f.rotation.y = Math.PI; g.add(f); box(0.05, 0.5, 0.05, gold, s * 0.36, 0.38, 0); }
  const cols = [gold, std(0xfff3f6, { roughness: 0.4 }), std(0x19a184, { roughness: 0.4 }), pink];
  for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 0.7 + ((i * 7) % 5) * 0.07, p = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.012), cols[i % 4]); p.position.set(Math.cos(a) * r, 0.72 + ((i * 5) % 9) * 0.105, Math.sin(a) * r * 0.75); p.rotation.set(i, i * 1.7, i * 0.6); g.add(p); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.66, 0);
  holder.rotation.set(0.2, 0, 0);
  holder.scale.setScalar(0.98);
  return holder;
}

function netHouse() {
  // A small net house over crop beds, inside a year ring with a marker, for the 4D farm card.
  const g = new THREE.Group();
  const soil = std(0x8b4a2b, { roughness: 1 }), bed = std(0xb0643a, { roughness: 1 }), steel = std(0xdfe5e3, { roughness: 0.3, metalness: 0.7 }), leaf = std(0x4f9a35, { roughness: 0.7 }), red = std(0xd8310f, { roughness: 0.3 }), gold = std(0xffc53d, { roughness: 0.35, metalness: 0.3 });
  const net = std(0x1fa878, { roughness: 0.8, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new RoundedBoxGeometry(1.7, 0.16, 1.24, 2, 0.04), soil, 0, 0.08, 0);
  for (let i = 0; i < 5; i++) {
    const x = -0.62 + i * 0.31; add(new THREE.BoxGeometry(0.2, 0.06, 1.1), bed, x, 0.18, 0);
    for (let k = 0; k < 5; k++) { const z = -0.44 + k * 0.22, h = i > 2 ? 0.12 : 0.1; const b = add(new THREE.IcosahedronGeometry(h, 1), leaf, x, 0.26, z); b.scale.y = 1.15; b.rotation.y = i + k; for (let q = 0; q < 3; q++) { const a = q * 2.1 + i + k; add(new THREE.SphereGeometry(0.026, 10, 8), red, x + Math.cos(a) * h * 0.92, 0.27 + (q - 1) * 0.045, z + Math.sin(a) * h * 0.92); } }
  }
  const W = 1.0, H = 0.5;
  for (const z of [-0.56, 0, 0.56]) {
    for (const x of [-0.78, 0.22]) add(new THREE.CylinderGeometry(0.018, 0.018, H, 8), steel, x, 0.16 + H / 2, z);
    const arch = add(new THREE.TorusGeometry(W / 2, 0.018, 8, 28, Math.PI), steel, -0.28, 0.16 + H, z); arch.scale.y = 0.55;
  }
  const roof = new THREE.CylinderGeometry(W / 2, W / 2, 1.12, 26, 1, true, -Math.PI / 2, Math.PI); roof.rotateX(-Math.PI / 2);
  const r = add(roof, net, -0.28, 0.16 + H, 0); r.scale.y = 0.55;
  for (const x of [-0.78, 0.22]) add(new THREE.PlaneGeometry(1.12, H), net, x, 0.16 + H / 2, 0).rotation.y = Math.PI / 2;
  // the year ring: twelve months, one marked
  const ring = new THREE.Group(); ring.add(new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.024, 10, 72), gold));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(i === 1 ? 0.1 : 0.045, 16, 12), i === 1 ? red : gold); m.position.set(Math.cos(a) * 1.14, Math.sin(a) * 1.14, 0); ring.add(m); }
  ring.position.set(0, 0.42, 0); ring.rotation.set(1.25, 0.16, 0); g.add(ring);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.42, 0);
  holder.rotation.set(0.3, 0, 0);
  holder.scale.setScalar(0.98);
  return holder;
}

function wokFlame() {
  // A wok of noodles over a high flame, some of them in the air, for the restaurant card.
  const g = new THREE.Group();
  const iron = std(0x2f2a29, { roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), wood = std(0x9a6238, { roughness: 0.7 }), blue = std(0x2f6bff, { roughness: 0.4, emissive: 0x1238ff, emissiveIntensity: 0.6 });
  const hot = std(0xff7a1c, { roughness: 0.5, emissive: 0xff4a08, emissiveIntensity: 0.55 }), core = std(0xffd35a, { roughness: 0.5, emissive: 0xffb020, emissiveIntensity: 0.6 });
  const nood = [0xf2bf5c, 0xe5a640, 0xf7d07c].map((c) => std(c, { roughness: 0.4 })), veg = [std(0x4f9a35, { roughness: 0.5 }), std(0xf07818, { roughness: 0.5 }), std(0xd92c1a, { roughness: 0.5 })];
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  // the flame
  const tongue = (h, r) => lathe([[0.001, 0], [r * 0.7, h * 0.07], [r, h * 0.24], [r * 0.78, h * 0.46], [r * 0.4, h * 0.7], [r * 0.12, h * 0.9], [0.001, h]], 20);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, h = 0.5 + ((i * 5) % 4) * 0.1; const f = new THREE.Mesh(tongue(h, 0.14), hot); f.position.set(Math.cos(a) * 0.44, 0.02, Math.sin(a) * 0.44); f.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42); g.add(f); const c = new THREE.Mesh(tongue(h * 0.55, 0.09), core); c.position.set(Math.cos(a) * 0.33, 0.02, Math.sin(a) * 0.33); g.add(c); }
  const burner = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 12, 40), blue); burner.rotation.x = Math.PI / 2; g.add(burner);
  // the wok, tipped towards you
  const wok = new THREE.Group(), R = 0.86, pts = []; for (let i = 0; i <= 12; i++) pts.push([Math.max(0.001, i / 12 * R), 0.42 * (i / 12) ** 2]);
  wok.add(new THREE.Mesh(lathe(pts, 56), iron)); const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.025, 10, 56), iron); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; wok.add(rim);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 14), wood); handle.position.set(-R - 0.26, 0.5, 0); handle.rotation.z = Math.PI / 2 - 0.25; wok.add(handle);
  const strand = (cx, cy, cz, sp, n, seed) => { const p = []; let a = seed * 1.7; let x = cx, y = cy, z = cz; for (let i = 0; i < n; i++) { p.push(new THREE.Vector3(x, y + 0.025 * Math.sin(i * 1.3 + seed), z)); a += 0.45 + 0.35 * Math.sin(seed * 3.1 + i); x += Math.cos(a) * sp; z += Math.sin(a) * sp; } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 26, 0.026, 6), nood[seed % 3]); };
  const fill = new THREE.Mesh(new THREE.SphereGeometry(0.55, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), nood[1]); fill.scale.y = 0.22; fill.position.y = 0.17; wok.add(fill);
  for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 0.46 * Math.sqrt((i + 0.5) / 24); wok.add(strand(Math.cos(a) * r, 0.3 - r * 0.12, Math.sin(a) * r, 0.085, 10, i)); }
  wok.position.set(0.1, 0.42, 0); wok.rotation.set(0.34, 0, 0.14); g.add(wok);
  // in the air
  for (let i = 0; i < 11; i++) { const u = i / 10, s = strand(0, 0, 0, 0.07, 9, i + 30); s.position.set(0.62 - u * 0.86, 1.06 + Math.sin(u * Math.PI) * 0.5, 0.12 * Math.sin(i * 2.1)); s.rotation.set(i * 0.9, i, i * 1.4); g.add(s); }
  for (let i = 0; i < 12; i++) { const u = ((i * 7) % 12) / 11, b = new THREE.Mesh(i % 3 ? new THREE.BoxGeometry(0.1, 0.03, 0.04) : new THREE.TorusGeometry(0.04, 0.014, 6, 14), veg[i % 3 ? 1 + (i % 2) : 0]); b.position.set(0.7 - u * 1.02, 1.0 + Math.sin(u * Math.PI) * 0.62 + (i % 2) * 0.09, 0.2 * Math.cos(i * 1.9)); b.rotation.set(i, i * 1.3, i * 0.7); g.add(b); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0.1, -0.7, 0);
  holder.rotation.set(0.14, 0, 0);
  holder.scale.setScalar(0.82);
  return holder;
}

function crispBurger() {
  // A tall crisp burger with melted cheese, for the burger shop card.
  const g = new THREE.Group();
  const lathe = (pts, seg = 56) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(28).map((p) => new THREE.Vector2(Math.max(0.0001, p.x), p.y)), seg);
  const bun = std(0xc06a1c, { roughness: 0.42 }), base = std(0xdb9440, { roughness: 0.55 }), seed = std(0xfbe8bf, { roughness: 0.5 }), crust = [0xc9701a, 0xe79a34, 0xa9540f].map((c) => std(c, { roughness: 0.6 }));
  const leaf = std(0x7cc234, { roughness: 0.45, side: THREE.DoubleSide }), cheese = std(0xffb01c, { roughness: 0.35, side: THREE.DoubleSide }), tomato = std(0xd6301a, { roughness: 0.25 }), onion = std(0xa5246f, { roughness: 0.3 });
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(lathe([[0, 0], [0.7, 0], [0.93, 0.04], [0.97, 0.15], [0.9, 0.25], [0.5, 0.26], [0, 0.26]]), base);
  // lettuce: a ruffled ring
  const lg = new THREE.RingGeometry(0.4, 1.12, 120, 8); lg.rotateX(-Math.PI / 2);
  { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = Math.max(0, (r - 0.7) / 0.42); p.setY(i, 0.09 * k * (Math.sin(a * 9) + 0.6 * Math.sin(a * 16 + 1)) - 0.07 * k); } lg.computeVertexNormals(); }
  add(lg, leaf, 0, 0.32, 0);
  [[0.36, 0.2], [-0.4, 0.3], [0.02, -0.42]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.52, 0.52, 0.07, 40), tomato, x, 0.39, z));
  // the patty: a disc covered in lumps of batter
  add(new THREE.CylinderGeometry(0.93, 0.93, 0.27, 48), crust[2], 0, 0.58, 0);
  const lumpG = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 230; i++) { const a = i * 2.39996, y = 0.45 + ((i * 7) % 11) / 11 * 0.27, s = 0.04 + ((i * 5) % 7) * 0.009, m = add(lumpG, crust[i % 3], Math.cos(a) * 0.95, y, Math.sin(a) * 0.95); m.scale.set(s * 1.2, s, s); m.rotation.set(i, i * 1.7, i * 0.6); }
  // a slice of cheese, its corners hanging down
  const cg = new THREE.PlaneGeometry(1.66, 1.66, 24, 24); cg.rotateX(-Math.PI / 2);
  { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const o = Math.max(0, Math.hypot(p.getX(i), p.getZ(i)) - 0.96); p.setY(i, -1.7 * o); if (o) { p.setX(i, p.getX(i) * (1 + o * 0.08)); p.setZ(i, p.getZ(i) * (1 + o * 0.08)); } } cg.computeVertexNormals(); }
  add(cg, cheese, 0, 0.75, 0).rotation.y = 0.62;
  [[0.3, 0.32], [-0.36, 0.26], [0, -0.38]].forEach(([x, z]) => { const m = add(new THREE.TorusGeometry(0.47, 0.045, 10, 40), onion, x, 0.8, z); m.rotation.x = Math.PI / 2; });
  // the crown and its sesame
  const top = [[0, 0.02], [0.6, 0], [0.92, 0.03], [1.0, 0.17], [0.93, 0.37], [0.7, 0.55], [0.36, 0.66], [0, 0.69]]; add(lathe(top, 64), bun, 0, 0.85, 0);
  const sg = new THREE.SphereGeometry(1, 8, 6), up = new THREE.Vector3(0, 1, 0);
  const dome = new THREE.SplineCurve(top.map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 64; i++) { const t = 0.5 + 0.49 * Math.sqrt((i + 0.5) / 64), a = i * 2.39996, q = dome.getPoint(t), d = dome.getTangent(t), n = new THREE.Vector3(Math.cos(a) * d.y, -d.x, Math.sin(a) * d.y).normalize(), m = add(sg, seed, Math.cos(a) * q.x + n.x * 0.012, 0.85 + q.y + n.y * 0.012, Math.sin(a) * q.x + n.z * 0.012); m.scale.set(0.058, 0.02, 0.034); m.quaternion.setFromUnitVectors(up, n); m.rotateY(i * 1.3); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.72, 0);
  holder.rotation.set(0.16, 0, 0);
  holder.scale.setScalar(0.94);
  return holder;
}

function bloodTubes() {
  // Three capped blood tubes, the middle one labelled, for the blood test lab card.
  const g = new THREE.Group();
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const round = (r, h) => [[0.001, 0], ...[1, 2, 3, 4, 5, 6].map((i) => [Math.sin(i / 12 * Math.PI) * r, r - Math.cos(i / 12 * Math.PI) * r]), [r, h]];
  const glass = std(0xffffff, { roughness: 0.05, transparent: true, opacity: 0.32, depthWrite: false }), blood = std(0x8a1a2c, { roughness: 0.25 }), serum = std(0xf2b52c, { roughness: 0.25 }), gel = std(0xf3efe2, { roughness: 0.6 }), paper = std(0xfffefb, { roughness: 0.6 }), ink = std(0x2a1650, { roughness: 0.6 });
  const tube = (cap, x, z, lean, layered) => {
    const t = new THREE.Group(), add = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; t.add(m); return m; };
    add(lathe([...round(0.2, layered ? 0.62 : 0.95), [0.001, layered ? 0.62 : 0.95]]), blood, 0.03);
    if (layered) { add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 40), gel, 0.7); add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 40), serum, 1.0); }
    add(lathe(round(0.23, 1.62)), glass).renderOrder = 2;
    const c = std(cap, { roughness: 0.4 }); add(lathe([[0.001, 0], [0.28, 0], [0.3, 0.03], [0.305, 0.4], [0.28, 0.46], [0.19, 0.46], [0.17, 0.38], [0.001, 0.37]]), c, 1.52);
    for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, r = add(new THREE.BoxGeometry(0.014, 0.34, 0.03), c, 1.73); r.position.x = Math.sin(a) * 0.3; r.position.z = Math.cos(a) * 0.3; r.rotation.y = a; }
    t.position.set(x, 0, z); t.rotation.z = lean; g.add(t); return t;
  };
  tube(0xf0b021, -0.62, -0.1, 0.13, true); tube(0x7fc4ee, 0.62, -0.1, -0.13, false);
  const mid = tube(0x7d59cf, 0, 0.16, 0, false), lab = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.236, 0.86, 40, 1, true, -1.1, 2.2), paper); lab.position.y = 1.0; mid.add(lab);
  const bar = (y, w, h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.239, 0.239, h, 24, 1, true, -w, w * 2), ink); m.position.y = y; mid.add(m); };
  bar(1.28, 0.7, 0.05); bar(1.17, 0.5, 0.03); for (let i = 0; i < 9; i++) bar(0.94 - i * 0.034, 0.62, i % 3 ? 0.012 : 0.02);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.96, 0);
  holder.rotation.set(0.1, 0, 0);
  holder.scale.setScalar(0.98);
  return holder;
}

function cinemaSeat() {
  // A red folding cinema seat with a blood tube resting on it, for the collection centre card.
  const g = new THREE.Group();
  const velvet = std(0xc93620, { roughness: 0.75 }), wood = std(0xe0b07c, { roughness: 0.5 }), iron = std(0x1f5a4e, { roughness: 0.45, metalness: 0.2 });
  const put = (w, h, d, r, m, x, y, z, rx = 0, par = g) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m); o.position.set(x, y, z); o.rotation.x = rx; par.add(o); return o; };
  const back = new THREE.Group(); back.position.set(0, 0.72, -0.3); back.rotation.x = -0.15; g.add(back);
  put(0.98, 1.06, 0.07, 0.03, wood, 0, 0.5, -0.06, 0, back); put(0.86, 0.92, 0.18, 0.085, velvet, 0, 0.51, 0.03, 0, back);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 32), std(0xf6efe0, { roughness: 0.5 })); disc.rotation.x = Math.PI / 2; disc.position.set(0, 0.82, 0.125); back.add(disc);
  put(0.94, 0.07, 0.8, 0.03, wood, 0, 0.6, 0.1); put(0.9, 0.18, 0.78, 0.085, velvet, 0, 0.71, 0.11);
  for (const s of [-1, 1]) { put(0.07, 1.0, 0.13, 0.03, iron, s * 0.55, 0.5, -0.02); put(0.08, 0.06, 0.66, 0.028, iron, s * 0.55, 0.03, 0.02); put(0.13, 0.07, 0.76, 0.033, wood, s * 0.55, 1.03, 0.04); }
  const tube = new THREE.Group(), cyl = (r, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), m); o.position.y = y; tube.add(o); };
  cyl(0.075, 0.26, std(0x7a1420, { roughness: 0.25 }), 0.14); cyl(0.076, 0.2, std(0xfffefb, { roughness: 0.6 }), 0.33); cyl(0.095, 0.17, std(0x7d59cf, { roughness: 0.4 }), 0.5);
  tube.position.set(0.02, 0.8, 0.12); tube.rotation.z = -0.12; g.add(tube);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.88, 0);
  holder.rotation.set(0.12, 0, 0);
  holder.scale.setScalar(1.05);
  return holder;
}

function clayGullak() {
  // A clay money box with a black X-ray window showing the coins inside, for the X-ray lab card.
  const g = new THREE.Group();
  const clay = std(0xc1582c, { roughness: 0.85 }), lime = std(0xfbeedd, { roughness: 0.8 }), sun = std(0xf6b73c, { roughness: 0.5 });
  const pts = [[0.001, 0], [0.42, 0], [0.62, 0.12], [0.8, 0.4], [0.86, 0.72], [0.8, 1.02], [0.6, 1.26], [0.34, 1.4], [0.18, 1.47], [0.14, 1.53], [0.18, 1.61], [0.13, 1.7], [0.001, 1.72]];
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  g.add(new THREE.Mesh(new THREE.LatheGeometry(curve.getPoints(60).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y)), 64), clay));
  const ring = (r, y, t, m) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 72), m); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); };
  ring(0.71, 1.14, 0.022, lime); ring(0.52, 1.315, 0.016, sun);
  const slot = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.05, 0.08, 3, 0.02), std(0x191b3a, { roughness: 0.6 })); slot.position.set(0, 1.23, 0.63); slot.rotation.x = -0.7; g.add(slot);
  const put = (w, h, d, r, m, z) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m); o.position.set(0, 0.56, z); g.add(o); };
  put(1.04, 0.92, 0.06, 0.03, sun, 0.92); put(0.94, 0.82, 0.06, 0.02, new THREE.MeshBasicMaterial({ color: 0x070b16 }), 0.93);
  for (const [x, y, r, c] of [[-0.29, 0.4, 0.13, 0xdfe8fb], [-0.08, 0.33, 0.14, 0xc3cfe8], [0.03, 0.38, 0.13, 0xf4f8ff], [0.27, 0.36, 0.13, 0xdfe8fb], [0.1, 0.66, 0.1, 0xb4c1de]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 36), new THREE.MeshBasicMaterial({ color: c })); o.rotation.x = Math.PI / 2; o.position.set(x, y, 0.968 + (x + 0.3) * 0.02); g.add(o); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.76, 0);
  holder.rotation.set(0.1, 0, 0);
  holder.scale.setScalar(0.92);
  return holder;
}

function bambooGola() {
  // A woven bamboo granary cut open to show the maize inside, for the growers' company card.
  const g = new THREE.Group(), OPEN = 1.5, A0 = OPEN / 2, LEN = Math.PI * 2 - OPEN;
  const cane = std(0xc9a04a, { roughness: 0.8, side: THREE.DoubleSide }), dark = std(0x8a5a1e, { roughness: 0.8 }), thatch = std(0x8c5218, { roughness: 1, side: THREE.DoubleSide }), dye = std(0x7a1226, { roughness: 0.6 }), corn = std(0xd97a06, { roughness: 0.6 });
  const lathe = (pts, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48, a, l), add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; };
  for (let i = 0; i < 6; i++) { const o = add(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 8), dark, 0.11); o.position.x = Math.cos(i * 1.047 + 0.5) * 0.52; o.position.z = Math.sin(i * 1.047 + 0.5) * 0.52; }
  add(new THREE.CylinderGeometry(0.76, 0.76, 0.06, 40), dark, 0.24);
  add(lathe([[0.62, 0], [0.68, 0.3], [0.7, 0.55], [0.66, 0.86]], A0, LEN), cane, 0.27);
  // the weave: short raised strips, two over and two under
  const strip = new THREE.InstancedMesh(new RoundedBoxGeometry(0.15, 0.062, 0.03, 2, 0.012), dark, 240), d = new THREE.Object3D(); let n = 0;
  for (let r = 0; r < 11; r++) for (let k = 0; k < 20; k++) { const a = A0 + (k + (r % 4) * 0.25 + 0.4) / 20.6 * LEN; if (a > A0 + LEN - 0.1) continue; const y = 0.05 + r * 0.076, R = y < 0.55 ? 0.625 + 0.08 * Math.sin(Math.min(1, y / 0.55) * 1.5708) : 0.705 - (y - 0.55) * 0.13; d.position.set(Math.sin(a) * R, 0.27 + y, Math.cos(a) * R); d.rotation.set(0, a, 0); d.updateMatrix(); strip.setMatrixAt(n++, d.matrix); }
  strip.count = n; g.add(strip);
  for (const [y, r] of [[0.3, 0.64], [0.68, 0.72], [1.1, 0.68]]) { const o = add(new THREE.TorusGeometry(r, 0.028, 8, 56, LEN), dye, y); o.rotation.set(Math.PI / 2, 0, Math.PI / 2 + A0); }
  add(new THREE.CylinderGeometry(0.63, 0.6, 0.48, 40), corn, 0.52); add(lathe([[0.63, 0], [0.45, 0.06], [0.2, 0.13], [0.001, 0.15]]), corn, 0.755);
  const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 10, 8), std(0xffb21e, { roughness: 0.45 }), 150); for (let i = 0; i < 150; i++) { const top = i > 104, a = top ? i * 2.4 : -0.72 + ((i * 0.618) % 1) * 1.44, r = top ? 0.56 * Math.sqrt((i - 104) / 46) : 0.615; d.position.set(Math.sin(a) * r, top ? 0.765 + 0.15 * (1 - r / 0.6) : 0.31 + ((i * 0.7549) % 1) * 0.44, Math.cos(a) * r); d.rotation.set(0, 0, 0); d.scale.set(1, 1.2, 0.7); d.updateMatrix(); grains.setMatrixAt(i, d.matrix); } g.add(grains);
  const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([Math.max(0.001, 0.98 * (1 - t) * (1 + (i % 2) * 0.04)), Math.pow(t, 0.92) * 0.72 + (i % 2) * 0.014]); }
  add(lathe(pts), thatch, 1.16); add(new THREE.ConeGeometry(0.09, 0.2, 14), dye, 1.92);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.9, 0);
  holder.rotation.set(0.1, 0, 0);
  holder.scale.setScalar(0.92);
  return holder;
}

function earthBlock() {
  // A block of earth cut out of a field, wheat on top and roots below, for the natural farming card.
  const g = new THREE.Group(), W = 1.15, D = 0.8, m = (c, r = 0.95) => std(c, { roughness: r });
  const layer = (y, h, c, k = 1) => { const o = new THREE.Mesh(new RoundedBoxGeometry(W * k, h, D * k, 3, 0.018), m(c)); o.position.y = y + h / 2; g.add(o); };
  layer(0, 0.2, 0x3d434d, 0.985); layer(0.19, 0.16, 0xb98a4c); layer(0.34, 0.5, 0x5a4234, 0.99); layer(0.83, 0.13, 0x33241c);
  const root = m(0xfbe9c0, 0.6), tube = (pts, r) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 6), root));
  for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.28, z = D / 2 + 0.006; tube([[x, 0.95, z], [x + 0.03, 0.65, z], [x - 0.02, 0.36, z]], 0.017); for (const s of [-1, 1]) tube([[x, 0.93, z], [x + s * 0.07, 0.74, z], [x + s * 0.1, 0.5 + s * 0.05, z]], 0.012); }
  for (let i = 0; i < 3; i++) { const z = 0.27 - i * 0.26, x = W / 2 + 0.006; tube([[x, 0.95, z], [x, 0.66, z - 0.02], [x, 0.38, z + 0.01]], 0.016); for (const s of [-1, 1]) tube([[x, 0.93, z], [x, 0.75, z + s * 0.06], [x, 0.54, z + s * 0.09]], 0.011); }
  const worm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.33, 0.56, 0.42], [-0.27, 0.61, 0.425], [-0.2, 0.55, 0.425], [-0.13, 0.6, 0.42]].map((p) => new THREE.Vector3(...p))), 24, 0.026, 8), m(0xff8f86, 0.5)); g.add(worm);
  const stalk = m(0x5faa3e, 0.7), leaf = m(0x3f9138, 0.7), ear = m(0xffc531, 0.5), P = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) P.push([-0.44 + i * 0.22 + (j % 2) * 0.05, 0.28 - j * 0.27, 0.62 + ((i * 7 + j * 5) % 4) * 0.05]);
  const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.016, 1, 6), stalk, P.length), er = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), ear, P.length * 7), lf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.028, 0.36, 4), leaf, P.length * 2), d = new THREE.Object3D(); let n = 0;
  P.forEach(([x, z, h], i) => { d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); d.position.set(x, 0.95 + h / 2, z); d.updateMatrix(); st.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 7; k++) { d.scale.set(0.036, 0.056, 0.036); d.position.set(x + (k % 2 ? 0.026 : -0.026) * (k < 6 ? 1 : 0), 0.95 + h - 0.05 + k * 0.042, z); d.rotation.set(0, 0, k % 2 ? -0.35 : 0.35); d.updateMatrix(); er.setMatrixAt(n++, d.matrix); }
    for (const s of [0, 1]) { d.scale.set(1, 1, 0.3); d.rotation.set(0, i * 1.3 + s * 3, s ? 0.75 : -0.75); d.position.set(x + (s ? -0.12 : 0.12), 1.13 + s * 0.12, z); d.updateMatrix(); lf.setMatrixAt(i * 2 + s, d.matrix); } });
  g.add(st, er, lf);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.88, 0);
  holder.rotation.set(0.12, 0, 0);
  holder.scale.setScalar(0.94);
  return holder;
}

function millStone() {
  // A stone hand mill with a wooden peg, wheat in its eye and flour round its foot, for the Nashik wheat card.
  const g = new THREE.Group(), lathe = (p, m, y = 0, seg = 64) => { const o = new THREE.Mesh(new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), seg), m); o.position.y = y; g.add(o); return o; }, stone = std(0x59626f, { roughness: 0.92, metalness: 0 }), low = std(0x454c57, { roughness: 0.95, metalness: 0 }), flour = std(0xfff0d0, { roughness: 1, metalness: 0 }), line = std(0xfbe6bd, { roughness: 0.9, metalness: 0 }), d = new THREE.Object3D();
  lathe([[0.001, 0], [1.02, 0], [1.05, 0.05], [1.05, 0.24], [1.0, 0.3], [0.001, 0.3]], low);
  lathe([[0.99, 0], [0.96, 0.05], [0.86, 0.13], [0.74, 0.15], [0.6, 0.02]], flour, 0.295);
  lathe([[0.74, 0], [0.78, 0.04], [0.78, 0.36], [0.72, 0.43], [0.3, 0.46], [0.2, 0.44], [0.17, 0.36], [0.17, 0.1]], stone, 0.33);
  for (const r of [0.3, 0.64]) { const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 60), line); o.rotation.x = Math.PI / 2; o.position.y = 0.79 - (r > 0.5 ? 0.012 : 0); g.add(o); }
  const wheat = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), std(0xffb52e, { roughness: 0.45, metalness: 0 }), 74);
  for (let i = 0; i < 74; i++) { const eye = i < 46, a = i * 2.4, r = eye ? 0.17 * Math.sqrt((i + 0.5) / 46) : 0.88 + ((i * 0.618) % 1) * 0.13; d.position.set(Math.cos(a) * r, eye ? 0.76 + 0.13 * (1 - r / 0.18) : 0.33 + 0.1 * Math.max(0, 1 - (r - 0.84) / 0.12), Math.sin(a) * r); d.rotation.set(i, a, i * 0.7); d.scale.set(0.05, 0.027, 0.027); d.updateMatrix(); wheat.setMatrixAt(i, d.matrix); } g.add(wheat);
  const peg = lathe([[0.001, 0.56], [0.05, 0.55], [0.075, 0.48], [0.055, 0.38], [0.05, 0.08], [0.065, 0], [0.001, 0]].reverse(), std(0xb8702f, { roughness: 0.55, metalness: 0 }), 0.77, 24); peg.position.x = 0.48; peg.position.z = 0.12;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.05, 20), std(0xe08a4f, { metalness: 0.8, roughness: 0.3 })); band.position.set(0.48, 0.82, 0.12); g.add(band);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.42, 0);
  holder.rotation.set(0.42, 0, 0);
  holder.scale.setScalar(0.98);
  return holder;
}

function grainLion() {
  // A lion's face laid in wheat grains, its mane made of wheat and bajra ears, for the Gir grain card.
  const g = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Object3D(), v = new THREE.Vector3(), c = new THREE.Color(), L = [];
  const put = (x, y, z, dx, dy, dz, l, w, col) => L.push([x, y, z, dx, dy, dz, l, w, col]);
  for (let i = 0; i < 420; i++) { // the face, combed away from the nose
    const y = 1 - (i + 0.5) / 420 * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z < -0.25) continue;
    put(x * 0.56, y * 0.6 + 0.04, z * 0.46, x, y + 0.25, -0.35 * z, 0.074, 0.034, i % 6 === 0 ? 0xa8602a : i % 4 === 0 ? 0xffcf45 : 0xeca534);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 70; i++) { const y = 1 - (i + 0.5) / 70 * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > -0.3) put(s * 0.14 + x * 0.19, -0.2 + y * 0.15, 0.44 + z * 0.14, x + s * 0.4, y, 0, 0.056, 0.027, 0xfff0d2); }
    for (let i = 0; i < 26; i++) { const a = i * 0.2417 * 2, k = i % 2; put(s * 0.45 + Math.cos(a) * (0.13 - k * 0.05), 0.56 + Math.sin(a) * (0.13 - k * 0.05), 0.05 + k * 0.02, -Math.sin(a), Math.cos(a), 0, 0.075, 0.038, k ? 0x5a2c16 : 0xe09a30); }
    put(s * 0.215, 0.16, 0.43, 1, 0, 0, 0.082, 0.07, 0xffb400); put(s * 0.205, 0.163, 0.492, 0, 1, 0, 0.038, 0.034, 0x180d0a);
    for (let i = 0; i < 5; i++) put(s * (0.12 + i * 0.05), 0.235 - (i - 2) * (i - 2) * 0.008, 0.475 - i * 0.012, s, 0.1 - i * 0.08, 0, 0.05, 0.02, 0x2a1712);
    for (let i = 0; i < 5; i++) put(s * (0.03 + i * 0.055), -0.335 - Math.sin(i * 0.7) * 0.025, 0.53 - i * 0.022, s, 0.15 * (i - 2), 0, 0.045, 0.02, 0x2a1712);
  }
  for (let i = 0; i < 9; i++) put((i % 3 - 1) * 0.055, -0.045 - (i / 3 | 0) * 0.036, 0.575 - (i / 3 | 0) * 0.004, 1, 0, 0, 0.042, 0.022, 0x2a1712);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) { // the mane, two rings of ears
    const a = (i + k * 0.5) / 26 * 6.2832, x = Math.sin(a), y = Math.cos(a), n = k ? 9 : 7, q = k ? 0.6 : 0.52; if (!k && y > 0.4 && Math.abs(x) > 0.35) continue;
    for (let j = 0; j < n * 2; j++) { const t = (j / 2 | 0) / n, o = j % 2 ? 1 : -1, r = q + t * (k ? 0.52 : 0.44) * (y < 0 ? 1 - y * 0.22 : 1); put(x * r + y * o * 0.032, y * r + 0.04 - x * o * 0.032, (k ? -0.12 : 0.08) - t * 0.1, x + y * o * 0.45, y - x * o * 0.45, 0.1, 0.075, 0.034, k ? 0x8f8d78 : 0xe5a23a); }
  }
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), std(0xffffff, { roughness: 0.5, metalness: 0 }), L.length);
  L.forEach(([x, y, z, dx, dy, dz, l, w, col], i) => { d.position.set(x, y, z); d.quaternion.setFromUnitVectors(up, v.set(dx, dy, dz).normalize()); d.scale.set(w, l, w); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(col)); }); g.add(m);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), std(0xb97a24, { roughness: 0.9, metalness: 0 })); core.scale.set(0.535, 0.575, 0.435); core.position.y = 0.04; g.add(core);
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(1.02);
  return holder;
}

function riceLand() {
  // A tilted piece of rice terraces with RUA planted in dark rice, for the Kendujhar rice card.
  const g = new THREE.Group(), d = new THREE.Object3D(), c = new THREE.Color(), tufts = [];
  const W = 2.5, edge = (k, x) => [-0.98, -0.42, 0.44, 0.98][k] + (k % 3 ? 0.055 * Math.sin(x * 2.3 + k * 1.4) : 0), top = [0.2, 0.1, 0];
  // each step: red earth below, a green field on it, the edge between two fields wavy
  const step = (k, y0, y1, inset, mat) => {
    const s = new THREE.Shape(), n = 24; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (W - inset * 2); s[i ? 'lineTo' : 'moveTo'](x, -(edge(k, x) + inset)); } for (let i = n; i >= 0; i--) { const x = (i / n - 0.5) * (W - inset * 2); s.lineTo(x, -(edge(k + 1, x) - inset)); }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }), mat); m.rotation.x = -Math.PI / 2; m.position.y = y0; g.add(m);
  };
  const earth = std(0xa8481f, { roughness: 0.95, metalness: 0 }), field = [0x4c8f2c, 0x86bb3c, 0x5a9c30].map((h) => std(h, { roughness: 0.95, metalness: 0 }));
  for (let k = 0; k < 3; k++) { step(k, -0.24, top[k], 0, earth); step(k, top[k], top[k] + 0.02, 0.035, field[k]); }
  // the letters as strokes; a tuft near a stroke is dark rice
  const arc = (x, z, r, q, from, to) => Array.from({ length: 9 }, (_, i) => { const t = from + (to - from) * i / 8; return [x + Math.cos(t) * r, z + Math.sin(t) * q]; });
  const lines = [[[-0.92, 0.27], [-0.92, -0.27], ...arc(-0.72, -0.13, 0.19, 0.14, -Math.PI / 2, Math.PI / 2), [-0.92, 0.01]], [[-0.74, 0.02], [-0.5, 0.27]], [[-0.24, -0.27], ...arc(0, 0.06, 0.24, 0.21, Math.PI, 0), [0.24, -0.27]], [[0.46, 0.27], [0.72, -0.27], [0.98, 0.27]], [[0.56, 0.1], [0.88, 0.1]]];
  const near = (x, z) => { let m = 9; for (const l of lines) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], ux = l[i][0] - ax, uz = l[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
  const rnd = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }, gap = low ? 0.052 : 0.04; let n = 0;
  for (let z = -0.93; z < 0.95; z += gap) for (let x = -1.2; x < 1.2; x += gap) {
    n++; const px = x + (rnd(n) - 0.5) * gap * 0.7, pz = z + (rnd(n + 0.5) - 0.5) * gap * 0.7, k = pz < edge(1, px) ? 0 : pz < edge(2, px) ? 1 : 2;
    if (pz < edge(k, px) + 0.05 || pz > edge(k + 1, px) - 0.05) continue;
    const dark = k === 1 && near(px, pz) < 0.078, v = rnd(n + 0.25);
    tufts.push([px, top[k] + 0.02, pz, dark ? 0.1 : 0.07, dark ? (v < 0.5 ? 0x43184f : 0x5a2468) : k === 1 ? (v < 0.5 ? 0x8fbb45 : 0x7ba638) : k ? (v < 0.5 ? 0x4f8f2e : 0x3f7a26) : (v < 0.5 ? 0xe0b23c : 0xc99a2e), v]);
  }
  const geo = new THREE.ConeGeometry(0.5, 1, 5); geo.translate(0, 0.5, 0);
  const m = new THREE.InstancedMesh(geo, std(0xffffff, { roughness: 0.85, metalness: 0 }), tufts.length);
  tufts.forEach(([x, y, z, h, col, v], i) => { d.position.set(x, y, z); d.rotation.set((v - 0.5) * 0.7, v * 6, (rnd(i) - 0.5) * 0.7); d.scale.set(gap * 1.15, h * (0.8 + v * 0.4), gap * 1.15); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(col)); }); g.add(m);
  const leaf = std(0x2f7a34, { roughness: 0.9, metalness: 0 }), wood = std(0x7a4a26, { roughness: 0.9, metalness: 0 });
  for (const [x, z, k, r] of [[1.08, -0.72, 0, 0.13], [-1.1, 0.72, 2, 0.12], [1.02, 0.76, 2, 0.09]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.16, 6), wood); t.position.set(x, top[k] + 0.08, z); const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf); o.position.set(x, top[k] + 0.14 + r * 0.7, z); g.add(t, o); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.x = 0.88;
  holder.scale.setScalar(0.98);
  return holder;
}

function sarusCrane() {
  // A sarus crane in a round of tank water with a lotus beside it, for the Gondia rice and guava card.
  const g = new THREE.Group(), S1 = new THREE.SphereGeometry(1, 20, 14), m = (h) => std(h, { roughness: 0.8, metalness: 0 }), grey = m(0x8d99a3), pale = m(0xb4bdc4), dark = m(0x4b525d), red = m(0xc5281a), leg = m(0xcf6a63), up = new THREE.Vector3(0, 1, 0);
  const ball = (mat, x, y, z, sx, sy, sz, rz = 0, ry = 0) => { const e = new THREE.Mesh(S1, mat); e.position.set(x, y, z); e.scale.set(sx, sy, sz); e.rotation.set(0, ry, rz); g.add(e); return e; };
  const rod = (mat, a, b, r, r2 = r) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), e = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, p.distanceTo(q), 10), mat); e.position.copy(p).lerp(q, 0.5); e.quaternion.setFromUnitVectors(up, q.sub(p).normalize()); g.add(e); };
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.05, 48), std(0x5f8fa8, { roughness: 0.12, metalness: 0.3 }))); g.children[0].position.y = -1.0;
  ball(grey, 0, 0.02, 0, 0.44, 0.22, 0.19, 0.14); for (const s of [1, -1]) ball(pale, -0.08, 0.05, s * 0.15, 0.37, 0.15, 0.055, 0.18);
  for (let i = 0; i < 9; i++) { const a = i / 4 - 1; ball(i % 3 ? (i % 2 ? grey : pale) : dark, -0.42 - (1 - a * a) * 0.07, -0.1 - Math.abs(a) * 0.03, a * 0.13, 0.19, 0.034, 0.042, 0.95, a * 0.35); }
  for (const s of [1, -1]) { rod(leg, [-0.04, -0.1, s * 0.07], [-0.02, -0.56, s * 0.07], 0.022); ball(leg, -0.02, -0.56, s * 0.07, 0.034, 0.042, 0.034); rod(leg, [-0.02, -0.56, s * 0.07], [0, -0.99, s * 0.07], 0.021); }
  const path = new THREE.CatmullRomCurve3([[0.28, 0.08, 0], [0.45, 0.24, 0], [0.42, 0.52, 0], [0.34, 0.78, 0], [0.4, 0.98, 0]].map((p) => new THREE.Vector3(...p))), tube = new THREE.TubeGeometry(path, 36, 0.062, 12), p = tube.attributes.position, n = tube.attributes.normal, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 36, f = Math.max(0, 1 - t * 2.4) * 0.075; p.setXYZ(i, p.getX(i) + n.getX(i) * f, p.getY(i) + n.getY(i) * f, p.getZ(i) + n.getZ(i) * f); c.set(t > 0.62 ? 0xc5281a : t > 0.4 ? 0xdfe3e2 : 0x98a3ac); col.push(c.r, c.g, c.b); } tube.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.add(new THREE.Mesh(tube, std(0xffffff, { vertexColors: true, roughness: 0.75, metalness: 0 })));
  ball(red, 0.42, 1.0, 0, 0.105, 0.08, 0.068); ball(m(0xc4ccc6), 0.42, 1.045, 0, 0.085, 0.042, 0.048); const beak = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.38, 10), m(0x7d8a78)); beak.rotation.z = -Math.PI / 2; beak.position.set(0.68, 1.0, 0); g.add(beak); for (const s of [1, -1]) { ball(m(0xe87a1c), 0.465, 1.015, s * 0.056, 0.019, 0.019, 0.012); ball(m(0x120c12), 0.47, 1.015, s * 0.065, 0.01, 0.01, 0.007); }
  const pet = [m(0xe8769c), m(0xf4a3bd), m(0xfbd0da)]; for (let k = 0; k < 18; k++) { const q = Math.floor(k / 6), h = new THREE.Group(), e = new THREE.Mesh(S1, pet[q]); h.position.set(0.52, -0.95, 0.42); h.rotation.y = k * 1.0472 + q * 0.5; const t = [1.05, 0.65, 0.28][q]; e.scale.set(0.055, 0.13, 0.018); e.position.set(0, Math.cos(t) * 0.13, Math.sin(t) * 0.13); e.rotation.x = t; h.add(e); g.add(h); }
  ball(m(0x4f8f55), -0.55, -0.965, 0.45, 0.24, 0.012, 0.24);
  const holder = new THREE.Group(); holder.add(g); return holder;
}

function cottonBoll() {
  // An open cotton boll on its stem, five puffy locks in a brown bur, for the organic cotton card.
  const g = new THREE.Group(), white = std(0xfffaf0, { roughness: 1 }), bur = std(0x8a5530, { roughness: 0.9, side: THREE.DoubleSide }), green = std(0x4f9a3a, { roughness: 0.8, side: THREE.DoubleSide }), d = new THREE.Object3D();
  const N = 5, K = 46, puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), white, N * K + 14); let n = 0;
  for (let l = 0; l < N; l++) { const a = l / N * Math.PI * 2 + 0.32; for (let k = 0; k < K; k++) { const t = 1 - (k + 0.5) / K * 2, r = Math.sqrt(1 - t * t), b = k * 2.4; const x = 0.34 + 0.24 * r * Math.cos(b) + 0.1 * t, y = 0.34 * t, z = 0.21 * r * Math.sin(b); d.position.set(x * Math.cos(a) - z * Math.sin(a), 0.42 + y, x * Math.sin(a) + z * Math.cos(a)); d.scale.setScalar(0.082 + ((k * 7 + l * 3) % 5) * 0.011); d.updateMatrix(); puffs.setMatrixAt(n++, d.matrix); } }
  for (let k = 0; k < 14; k++) { const a = k * 2.4, r = Math.sqrt(k / 14) * 0.26; d.position.set(Math.cos(a) * r, 0.66 + (k % 3) * 0.03, Math.sin(a) * r); d.scale.setScalar(0.13); d.updateMatrix(); puffs.setMatrixAt(n++, d.matrix); }
  g.add(puffs);
  const blade = (len, wide, prof, mat) => { const p = [], ix = []; for (let s = 0; s <= 10; s++) for (let u = 0; u <= 4; u++) { const t = s / 10, q = u / 2 - 1, w = wide * Math.sin(Math.PI * (0.14 + 0.86 * t)), [x, y] = prof(t); p.push(x * len - 0.3 * q * q * w, y + 0.12 * q * q * w, q * w); if (s < 10 && u < 4) { const i = s * 5 + u; ix.push(i, i + 1, i + 5, i + 1, i + 6, i + 5); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setIndex(ix); o.computeVertexNormals(); return new THREE.Mesh(o, mat); };
  for (let l = 0; l < N; l++) { const b = blade(1, 0.27, (t) => [0.05 + 0.74 * Math.sin(t * 1.5), -0.06 + 0.42 * Math.sin(t * 2.2) - 0.16 * t * t * t], bur); b.rotation.y = -(l / N * Math.PI * 2 + 0.32); g.add(b); }
  const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.04, -0.35, 0], [-0.05, -0.85, 0]].map((p) => new THREE.Vector3(...p))), 16, 0.05, 8), std(0x6d3b2c, { roughness: 0.85 })); g.add(stem);
  for (const [a, y] of [[0.5, -0.3], [2.7, -0.45], [4.4, -0.38]]) { const h = new THREE.Group(); h.position.y = y; h.rotation.y = a; for (const [q, k] of [[0, 1], [0.75, 0.78], [-0.75, 0.78]]) { const f = blade(0.62 * k, 0.15, (t) => [0.1 + t, 0.12 * Math.sin(t * 2.6) - 0.16 * t * t], green); f.rotation.y = q; h.add(f); } g.add(h); }
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(0, -0.12, 0);
  holder.rotation.set(0.16, 0, 0);
  holder.scale.setScalar(1.02);
  return holder;
}

/* ---------- card objects with their own small movement ----------
 * A builder may set userData.move = (t) => {...} on the group it returns; the
 * loop calls it while the card is on screen. t stays at 0 under reduced motion.
 * userData.tilt leans the object toward the viewer whichever way it is turned.
 * weld() joins the still parts of each group that share a colour, so a card made
 * of many small shapes costs the graphics chip only a few draws. Mark a mesh that
 * moves on its own with userData.free = true, or put it in its own group. */
const matte = (h, r = 0.8, o = {}) => std(h, { roughness: r, metalness: 0, ...o });
const BALL = new THREE.SphereGeometry(1, 20, 14), UP = new THREE.Vector3(0, 1, 0);
const V3 = (p) => new THREE.Vector3(...p);
function ball(g, mat, [x, y, z], [sx, sy, sz], rz = 0, ry = 0, rx = 0) {
  const e = new THREE.Mesh(BALL, mat); e.position.set(x, y, z); e.scale.set(sx, sy, sz); e.rotation.set(rx, ry, rz); g.add(e); return e;
}
function rod(g, mat, a, b, r, r2 = r, seg = 10) {
  const p = V3(a), q = V3(b), e = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, p.distanceTo(q), seg), mat);
  e.position.copy(p).lerp(q, 0.5); e.quaternion.setFromUnitVectors(UP, q.sub(p).normalize()); g.add(e); return e;
}
function tube(g, mat, pts, r, n = 20) {
  const e = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), n, r, 8), mat); g.add(e); return e;
}
function turned(g, mat, pts, y = 0, seg = 36) {
  const e = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg), mat); e.position.y = y; g.add(e); return e;
}
/* a long leaf that leaves the stem, rises and falls over; turned by a about the stem */
function longLeaf(g, mat, y, a, len, wide, rise = 0.3, drop = 0.55) {
  const p = [], ix = [], S = 12;
  for (let s = 0; s <= S; s++) for (let u = 0; u < 3; u++) {
    const t = s / S, w = wide * Math.sin(Math.PI * Math.pow(0.12 + 0.88 * t, 0.8)), q = u - 1;
    p.push(t * len, rise * Math.sin(t * 2) - drop * t * t * t + Math.abs(q) * w * 0.45, q * w);
    if (s < S && u < 2) { const i = s * 3 + u; ix.push(i, i + 1, i + 3, i + 1, i + 4, i + 3); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setIndex(ix); o.computeVertexNormals();
  const e = new THREE.Mesh(o, mat); e.position.y = y; e.rotation.y = a; g.add(e); return e;
}
function weld(root) {
  const groups = []; root.traverse((o) => { if (!o.isMesh) groups.push(o); });
  for (const o of groups) {
    const sets = new Map();
    for (const e of o.children) {
      if (!e.isMesh || e.isInstancedMesh || e.userData.free || e.children.length) continue;
      const m = e.material, k = [m.type, m.color.getHex(), m.roughness, m.metalness, m.side, m.map ? m.map.uuid : '', !!e.geometry.index, Object.keys(e.geometry.attributes).sort()].join();
      if (!sets.has(k)) sets.set(k, []); sets.get(k).push(e);
    }
    for (const list of sets.values()) {
      if (list.length < 2) continue;
      const geo = mergeGeometries(list.map((e) => { e.updateMatrix(); return e.geometry.clone().applyMatrix4(e.matrix); }));
      if (!geo) continue;
      o.remove(...list); o.add(new THREE.Mesh(geo, list[0].material));
    }
  }
  return root;
}
function maizePlant(h, k = 1) {
  const g = new THREE.Group(), stem = matte(0x3c9440), dark = matte(0x1f6a35, 0.75, { side: THREE.DoubleSide }), light = matte(0x3c9440, 0.75, { side: THREE.DoubleSide }), silk = matte(0xe8c15a);
  rod(g, stem, [0, 0, 0], [0, h, 0], 0.036 * k, 0.022 * k);
  for (let i = 0; i < 6; i++) longLeaf(g, i % 2 ? dark : light, h * (0.14 + i * 0.13), i * 2.6 + 0.3, 0.56 * k * (1 - i * 0.05), 0.055 * k, 0.26 * k, 0.4 * k);
  ball(g, matte(0xffc83a, 0.5), [0.075 * k, h * 0.56, 0.05 * k], [0.055 * k, 0.15 * k, 0.055 * k], -0.25);
  ball(g, matte(0x7ab83f), [0.07 * k, h * 0.5, 0.045 * k], [0.066 * k, 0.12 * k, 0.066 * k], -0.25);
  for (let i = 0; i < 7; i++) { const a = i * 0.9; rod(g, silk, [0, h - 0.01, 0], [Math.cos(a) * 0.1 * k, h + (i ? 0.17 : 0.22) * k, Math.sin(a) * 0.1 * k], 0.012 * k, 0.007 * k, 6); }
  return g;
}

function fodderCow() {
  // A white and beet-red cow on a cut of black soil, a beetroot in the ground and maize to eat, for the Jalna fodder card.
  const g = new THREE.Group(), white = matte(0xffffff, 0.75), beet = matte(0x99154b, 0.6), pink = matte(0xf2a6b4), black = matte(0x1c1613), horn = matte(0xcdb98f, 0.5), shade = matte(0xe2dcd6);
  const soil = new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.36, 1.02, 3, 0.05), matte(0x2a201b, 0.95)); soil.position.y = -0.95; g.add(soil);
  const G0 = -0.77;
  // the body, a soft box with beet patches
  const bg = new THREE.SphereGeometry(1, 48, 32), p = bg.attributes.position, sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, sq(p.getX(i), 0.72) * 0.56, sq(p.getY(i), 0.8) * 0.27, sq(p.getZ(i), 0.8) * 0.235);
  bg.computeVertexNormals();
  const hide = canvasTex(1024, 512, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#99154b'; for (const [x, y, rx, ry, a] of [[330, 185, 62, 58, 0.2], [165, 285, 52, 52, 0], [690, 200, 70, 62, 0.3], [850, 300, 50, 48, 0]]) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); c.fill(); } });
  const body = new THREE.Mesh(bg, matte(0xffffff, 0.75, { map: hide })); body.position.set(-0.2, G0 + 0.72, 0); g.add(body);
  for (const [x, s] of [[-0.58, 1], [-0.6, -1], [0.16, 1], [0.14, -1]]) { rod(g, s > 0 ? white : shade, [x, G0 + 0.03, s * 0.125], [x, G0 + 0.58, s * 0.105], 0.052, 0.09, 16); rod(g, black, [x, G0, s * 0.125], [x, G0 + 0.07, s * 0.125], 0.061, 0.057, 16); }
  ball(g, pink, [-0.38, G0 + 0.44, 0], [0.13, 0.08, 0.1]);
  const tail = new THREE.Group(); tail.position.set(-0.75, G0 + 0.86, 0); tube(tail, white, [[0, 0, 0], [-0.13, -0.02, 0], [-0.17, -0.2, 0], [-0.15, -0.42, 0]], 0.022); ball(tail, beet, [-0.15, -0.49, 0], [0.045, 0.1, 0.045]); g.add(tail);
  const head = new THREE.Group(); head.position.set(0.22, G0 + 0.82, 0);
  rod(head, white, [-0.02, -0.03, 0], [0.3, 0.24, 0], 0.18, 0.12, 20);
  ball(head, white, [0.36, 0.3, 0], [0.15, 0.125, 0.115], -0.35); rod(head, white, [0.38, 0.28, 0], [0.55, 0.14, 0], 0.1, 0.078, 18); ball(head, pink, [0.565, 0.125, 0], [0.075, 0.08, 0.087], -0.6);
  ball(head, beet, [0.31, 0.35, 0], [0.1, 0.09, 0.105], -0.35);
  for (const s of [1, -1]) {
    ball(head, beet, [0.24, 0.35, s * 0.19], [0.045, 0.055, 0.11], 0, 0, s * 0.35); ball(head, black, [0.45, 0.315, s * 0.095], [0.023, 0.026, 0.018]); ball(head, black, [0.62, 0.14, s * 0.035], [0.012, 0.014, 0.012]);
    tube(head, horn, [[0.29, 0.4, s * 0.06], [0.27, 0.5, s * 0.15], [0.3, 0.6, s * 0.16], [0.35, 0.65, s * 0.12]], 0.022);
  }
  g.add(head);
  const plants = [[1.1, 0.02, 1.42, 1], [-1.14, -0.24, 1.2, 0.85]].map(([x, z, h, k]) => { const m = maizePlant(h, k); m.position.set(x, G0, z); g.add(m); return m; });
  // the beetroot, half in the soil at the front edge
  const root = new THREE.Group(); root.position.set(-0.86, G0 - 0.03, 0.47); turned(root, beet, [[0.001, -0.3], [0.014, -0.25], [0.05, -0.19], [0.14, -0.1], [0.17, 0.0], [0.13, 0.1], [0.04, 0.14], [0.001, 0.14]], 0, 28);
  for (let i = 0; i < 6; i++) { const a = i * 1.05, l = ball(root, matte(i % 2 ? 0x1f6a35 : 0x3c9440), [Math.cos(a) * 0.09, 0.32, Math.sin(a) * 0.09], [0.075, 0.2, 0.02], 0, 0); l.rotation.set(Math.sin(a) * 0.35, -a + Math.PI / 2, -Math.cos(a) * 0.35, 'XZY'); }
  g.add(root);
  const fine = matte(0xe0b982); for (const [x0, z] of [[0.98, 0.514], [0.28, 0.514]]) for (let i = 0; i < 5; i++) { const q = i - 2; tube(g, fine, [[x0 + q * 0.01, G0 - 0.045, z], [x0 + q * 0.05, G0 - 0.14, z + 0.004], [x0 + q * 0.085, G0 - 0.29 + Math.abs(q) * 0.03, z]], 0.009, 8); }
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = 0.16; holder.scale.setScalar(0.86);
  holder.userData.move = (t) => { head.rotation.z = -0.1 + Math.sin(t * 1.1) * 0.1; tail.rotation.x = Math.sin(t * 2.1) * 0.4; plants.forEach((m, i) => { m.rotation.z = Math.sin(t * 1.3 + i * 2) * 0.04; }); };
  return holder;
}

function cashewBranch() {
  // Cashew apples with the nut hanging outside, a flower and a parrot, cream-lined like painted Machilipatnam cloth, for the Krishna cashew card.
  const g = new THREE.Group(), cream = new THREE.MeshBasicMaterial({ color: 0xf3e3bd, side: THREE.BackSide }), line = matte(0xf3e3bd), red = matte(0xc0382c, 0.5), gold = matte(0xd9951c, 0.5), olive = matte(0x72802a, 0.65), navy = matte(0x1d2c66, 0.6), white = matte(0xfffaf0), brown = matte(0x7a3d1f);
  // the same shape again, a little larger and seen from inside, makes the cream line round it
  const lined = (to, geo, mat, w = 0.018) => { const h = new THREE.Group(), s = geo.clone(), p = s.attributes.position, n = s.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w); h.add(new THREE.Mesh(geo, mat), new THREE.Mesh(s, cream)); to.add(h); return h; };
  const oval = (sx, sy, sz) => { const o = new THREE.SphereGeometry(1, 20, 14); o.scale(sx, sy, sz); return o; };
  const path = new THREE.CatmullRomCurve3([[-1.35, 0.42, 0], [-0.7, 0.74, 0.03], [0, 0.82, -0.02], [0.7, 0.7, 0.02], [1.35, 0.92, 0]].map(V3)); lined(g, new THREE.TubeGeometry(path, 40, 0.05, 10), brown, 0.016);
  const fruitG = new THREE.LatheGeometry(new THREE.SplineCurve([[0.001, -0.42], [0.12, -0.405], [0.215, -0.335], [0.245, -0.21], [0.215, -0.05], [0.155, 0.1], [0.12, 0.2], [0.07, 0.265], [0.001, 0.28]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(36), 36);
  // the nut: a bent, tapering bean
  const nutG = (() => { const cv = new THREE.CatmullRomCurve3([[-0.165, 0.1, 0], [-0.15, -0.03, 0], [0, -0.115, 0], [0.15, -0.03, 0], [0.165, 0.1, 0]].map(V3)), o = new THREE.TubeGeometry(cv, 30, 1, 14), p = o.attributes.position, n = o.attributes.normal; for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 15) / 30, r = 0.084 * Math.pow(Math.sin(Math.PI * (0.02 + 0.96 * k)), 0.42); p.setXYZ(i, p.getX(i) + n.getX(i) * (r - 1), p.getY(i) + n.getY(i) * (r - 1), p.getZ(i) + n.getZ(i) * (r - 1)); } return o; })();
  const hang = [[-0.72, 0.68, 0.04, red, 0.88], [0.04, 0.77, 0.06, gold, 1.12], [0.78, 0.66, 0.04, red, 0.94]].map(([x, y, z, mat, k]) => { const f = new THREE.Group(); f.position.set(x, y, z); f.scale.setScalar(k); rod(f, line, [0, 0, 0], [0, -0.24, 0], 0.018); const b = lined(f, fruitG, mat); b.position.y = -0.48; const n = lined(f, nutG, olive); n.position.y = -0.985; for (const s of [1, -1]) tube(f, line, [[-0.07, -0.36, s * 0.125], [-0.115, -0.52, s * 0.182], [-0.13, -0.68, s * 0.203]], 0.009, 10); g.add(f); return f; });
  const leaf = (x, y, z, rz, ry, k, mat) => { const h = lined(g, oval(0.09 * k, 0.24 * k, 0.018), mat, 0.014); h.position.set(x, y, z); h.rotation.set(0, ry, rz); for (const s of [1, -1]) rod(h, line, [0, -0.2 * k, s * 0.022], [0, 0.17 * k, s * 0.022], 0.007); };
  [[-1.18, 0.75, 0.05, 0.5, 0.3, 1, olive], [-1.12, 0.26, 0, 2.3, -0.3, 0.95, gold], [-0.36, 0.45, 0.1, 2.75, 0.4, 0.95, olive], [0.4, 0.46, -0.05, -2.7, -0.4, 0.95, navy], [0.42, 1.02, 0, -0.35, 0.2, 0.95, olive], [1.22, 0.62, 0.05, -2.3, 0.3, 1, olive], [1.4, 1.14, 0, -0.45, -0.3, 0.8, navy]].forEach((a) => leaf(...a));
  const flower = (x, y, z, k) => { const f = new THREE.Group(); f.position.set(x, y, z); f.scale.setScalar(k); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, o = lined(f, oval(0.075, 0.125, 0.03), i % 2 ? red : white, 0.013); o.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0); o.rotation.z = a - Math.PI / 2; } lined(f, oval(0.105, 0.105, 0.05), gold, 0.013); for (const s of [1, -1]) ball(f, navy, [0, 0, s * 0.045], [0.05, 0.05, 0.025]); g.add(f); return f; };
  const flowers = [flower(0.98, 1.02, 0.08, 1), flower(-1.36, 0.42, 0.06, 0.8)];
  // the parrot on the branch
  const bird = new THREE.Group(); bird.position.set(-0.32, 0.86, 0.02); const bd = lined(bird, oval(0.125, 0.23, 0.115), olive); bd.position.set(0, 0.16, 0); bd.rotation.z = 0.35; const tl = lined(bird, oval(0.05, 0.24, 0.035), olive); tl.position.set(0.17, -0.12, 0); tl.rotation.z = 0.35;
  for (const s of [1, -1]) { const w = lined(bird, oval(0.075, 0.17, 0.03), navy, 0.013); w.position.set(0.035, 0.12, s * 0.105); w.rotation.z = 0.45; }
  const hd = new THREE.Group(); hd.position.set(-0.085, 0.37, 0); lined(hd, oval(0.105, 0.1, 0.095), olive); ball(hd, red, [-0.11, -0.015, 0], [0.05, 0.055, 0.035], 0.5); for (const s of [1, -1]) { ball(hd, white, [-0.035, 0.03, s * 0.085], [0.028, 0.028, 0.016]); ball(hd, matte(0x1b1210), [-0.038, 0.03, s * 0.098], [0.014, 0.014, 0.01]); } bird.add(hd); g.add(bird);
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = -0.36; holder.scale.setScalar(0.97);
  holder.userData.move = (t) => { hang.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.5 + i * 1.3) * 0.11; f.rotation.x = Math.sin(t * 1.1 + i) * 0.06; }); flowers.forEach((f, i) => { f.rotation.z = t * (i ? -0.25 : 0.25); }); hd.rotation.z = Math.sin(t * 1.7) * 0.16; };
  return holder;
}

function akhraCircle() {
  // Women walking in a ring round maize and madua on the village ground, baskets on their heads, for the Patratu card.
  const g = new THREE.Group(), M = { white: matte(0xffffff), corn: matte(0xffc83a), mint: matte(0xd3ebde), peach: matte(0xf7a88b), fire: matte(0xf0602a), teal: matte(0x0d3b3e), wine: matte(0x7c1d3f), plum: matte(0x521b3f), green: matte(0x3c9440), hair: matte(0x1a1214, 0.6), wood: matte(0x7b4a2a), steel: matte(0x6f828c, 0.4) };
  turned(g, matte(0x3b2b47, 0.95), [[0.001, -0.14], [1.2, -0.14], [1.27, -0.06], [1.22, 0], [0.001, 0]], 0, 64); const path = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 64), matte(0xc05a45, 0.95)); path.rotation.x = Math.PI / 2; path.scale.z = 0.08; path.position.y = 0.002; g.add(path);
  const crop = new THREE.Group(); [[0.1, 0.05, 1.12, 0.8], [-0.14, -0.1, 0.98, 0.72]].forEach(([x, z, h, k]) => { const m = maizePlant(h, k); m.position.set(x, 0, z); crop.add(m); });
  for (const [x, z, h] of [[-0.08, 0.22, 0.62], [0.24, -0.16, 0.58], [-0.3, 0.1, 0.5]]) { const s = new THREE.Group(); s.position.set(x, 0, z); rod(s, M.green, [0, 0, 0], [0, h, 0], 0.016); for (let i = 0; i < 5; i++) { const a = i * 1.257; tube(s, matte(0xa4552c), [[0, h, 0], [Math.cos(a) * 0.07, h + 0.06, Math.sin(a) * 0.07], [Math.cos(a) * 0.05, h + 0.13, Math.sin(a) * 0.05]], 0.022, 8); } longLeaf(s, matte(0x7ab83f, 0.8, { side: THREE.DoubleSide }), 0.1, x * 9, 0.3, 0.025, 0.2, 0.2); crop.add(s); } g.add(crop);
  const woman = (sari, edge, blouse, load, sk) => { // faces +x
    const w = new THREE.Group(), skin = matte(sk, 0.65), sm = M[sari], em = M[edge];
    turned(w, sm, [[0.165, 0.05], [0.15, 0.2], [0.115, 0.36], [0.1, 0.44], [0.001, 0.46]], 0, 28); turned(w, em, [[0.16, 0.04], [0.176, 0.05], [0.168, 0.115], [0.155, 0.12]], 0, 28);
    turned(w, M[blouse], [[0.098, 0.42], [0.105, 0.52], [0.098, 0.6], [0.05, 0.655], [0.001, 0.66]], 0, 24);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.034, 8, 30), sm); sash.position.y = 0.535; sash.scale.set(0.95, 1.1, 1.9); sash.rotation.set(Math.PI / 2 - 0.75, 0, 0); w.add(sash); const trim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.011, 6, 30), em); trim.position.y = 0.565; trim.rotation.set(Math.PI / 2 - 0.75, 0, 0); w.add(trim);
    rod(w, skin, [0, 0.63, 0], [0.005, 0.72, 0], 0.034); ball(w, skin, [0.015, 0.785, 0], [0.078, 0.092, 0.075]); ball(w, skin, [0.092, 0.775, 0], [0.014, 0.018, 0.013]); ball(w, M.hair, [-0.018, 0.812, 0], [0.084, 0.085, 0.084]); ball(w, M.hair, [-0.1, 0.775, 0], [0.05, 0.05, 0.05]); ball(w, load === 'hoe' ? M.fire : M.white, [-0.12, 0.81, 0.02], [0.026, 0.026, 0.026]);
    const arm = (s, el, hand) => { rod(w, skin, [0, 0.6, s * 0.1], el, 0.028, 0.025); rod(w, skin, el, hand, 0.025, 0.02); ball(w, skin, hand, [0.027, 0.027, 0.027]); ball(w, skin, el, [0.026, 0.026, 0.026]); };
    if (load === 'hoe') { arm(1, [0.12, 0.56, 0.17], [0.17, 0.68, 0.12]); arm(-1, [0.0, 0.46, -0.17], [0.07, 0.36, -0.15]); rod(w, M.wood, [0.27, 0.62, 0.13], [-0.36, 0.9, 0.13], 0.015); const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.1), M.steel); b.position.set(-0.34, 0.83, 0.13); b.rotation.z = -0.42; w.add(b); }
    else { arm(1, [0.03, 0.75, 0.2], [0.02, 0.93, 0.13]); arm(-1, [-0.03, 0.46, -0.17], [0.04, 0.35, -0.15]); turned(w, M.corn, [[0.001, 0.895], [0.1, 0.9], [0.165, 1.0], [0.15, 1.0], [0.001, 0.97]], 0, 24); for (let i = 0; i < 7; i++) { const a = i * 0.9; ball(w, i % 3 ? matte(0x4f9a3a) : matte(0xffd75a, 0.5), [i ? Math.cos(a) * 0.09 : 0, 1.02 + (i ? 0 : 0.03), i ? Math.sin(a) * 0.09 : 0], [0.036, 0.075, 0.036], Math.cos(a) * -0.4, 0, Math.sin(a) * 0.4); } }
    const feet = [1, -1].map((s) => ball(w, skin, [0.05, 0.022, s * 0.06], [0.07, 0.024, 0.032])); feet.forEach((f) => { f.userData.free = true; }); w.userData.feet = feet; return w; };
  const ring = new THREE.Group(), who = [['white', 'fire', 'wine', 'head', 0x8a5232], ['corn', 'wine', 'green', 'hoe', 0x6f3f26], ['mint', 'teal', 'fire', 'head', 0x9a6039], ['peach', 'plum', 'teal', 'hoe', 0x7a4629], ['white', 'green', 'plum', 'head', 0x6f3f26]].map((a, i, l) => { const w = woman(...a), q = i / l.length * Math.PI * 2; w.position.set(Math.cos(q) * 0.9, 0, Math.sin(q) * 0.9); w.rotation.y = -q - Math.PI / 2; w.userData.r = w.rotation.y; w.scale.setScalar(1.02); ring.add(w); return w; }); g.add(ring);
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = -0.52; holder.userData.tilt = 0.17; holder.scale.setScalar(0.96);
  holder.userData.move = (t) => { ring.rotation.y = -0.3 + t * 0.32; crop.rotation.z = Math.sin(t * 1.2) * 0.03; who.forEach((w, i) => { const s = Math.sin(t * 5 + i * 1.7); w.position.y = Math.abs(s) * 0.022; w.rotation.x = s * 0.035; w.userData.feet.forEach((f, k) => { f.position.x = 0.05 + (k ? -s : s) * 0.07; }); }); };
  return holder;
}

function farmSquares() {
  // Four coloured squares, straw stack, cow, pond and palms, each giving to the next, for the Kamrup mixed farm card.
  const g = new THREE.Group(), S = 1.04, P = 0.56, tile = (x, z, c) => { const h = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(S, 0.2, S, 4, 0.06), matte(c, 0.6)); b.position.y = -0.1; h.add(b); h.position.set(x, 0, z); g.add(h); return h; };
  const stack = tile(-P, -P, 0xb79df2), barn = tile(P, -P, 0xffcf2e), pond = tile(P, P, 0x3fb3ee), grove = tile(-P, P, 0xff8fb4);
  const straw = matte(0xf0c04a), straw2 = matte(0xd79f31), wood = matte(0x7b4a2a), green = matte(0x2f9147), rnd = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
  // straw stack and a row of ripe rice
  turned(stack, straw, [[0.2, 0], [0.29, 0.1], [0.31, 0.24], [0.24, 0.42], [0.11, 0.6], [0.03, 0.68], [0.001, 0.69]], 0, 28).position.set(-0.14, 0, -0.14); rod(stack, wood, [-0.14, 0.6, -0.14], [-0.14, 0.82, -0.14], 0.018);
  for (let i = 0; i < 26; i++) { const a = i * 0.7, y = 0.06 + rnd(i) * 0.4, r = 0.31 - Math.max(0, y - 0.24) * 0.62; rod(stack, straw2, [-0.14 + Math.cos(a) * r, y + 0.09, -0.14 + Math.sin(a) * r], [-0.14 + Math.cos(a) * (r + 0.025), y - 0.05, -0.14 + Math.sin(a) * (r + 0.025)], 0.008, 0.008, 4); }
  for (let i = 0; i < 16; i++) { const along = i < 8, u = -0.4 + (i % 8) * 0.105, x = along ? u : 0.34 + (i % 2) * 0.06, z = along ? 0.34 + (i % 2) * 0.07 : u; rod(stack, green, [x, 0, z], [x, 0.17, z], 0.012, 0.012, 5); ball(stack, straw, [x + 0.02, 0.21, z], [0.022, 0.06, 0.022], -0.35); }
  // the small brown cow of Assam
  const coat = matte(0xa8562b), dark = matte(0x4a2718), pale = matte(0xf1d9bd), cow = new THREE.Group(); ball(cow, coat, [-0.02, 0.37, 0], [0.29, 0.155, 0.14]); ball(cow, coat, [0.15, 0.4, 0], [0.13, 0.15, 0.12]); for (const [x, s] of [[-0.21, 1], [-0.22, -1], [0.17, 1], [0.16, -1]]) { rod(cow, coat, [x, 0.03, s * 0.075], [x, 0.3, s * 0.075], 0.028, 0.045); rod(cow, dark, [x, 0, s * 0.075], [x, 0.045, s * 0.075], 0.034); }
  const neck = new THREE.Group(); neck.position.set(0.2, 0.43, 0); rod(neck, coat, [0, 0, 0], [0.13, 0.13, 0], 0.09, 0.062, 14); ball(neck, coat, [0.17, 0.16, 0], [0.08, 0.068, 0.064]); rod(neck, coat, [0.18, 0.15, 0], [0.27, 0.08, 0], 0.055, 0.042, 14); ball(neck, pale, [0.275, 0.077, 0], [0.042, 0.043, 0.048]); for (const s of [1, -1]) { ball(neck, dark, [0.115, 0.185, s * 0.1], [0.025, 0.03, 0.062]); rod(neck, pale, [0.14, 0.215, s * 0.03], [0.135, 0.3, s * 0.065], 0.017, 0.007, 8); ball(neck, matte(0x120c0a), [0.215, 0.175, s * 0.054], [0.012, 0.013, 0.01]); } cow.add(neck);
  const tail = new THREE.Group(); tail.position.set(-0.29, 0.45, 0); rod(tail, coat, [0, 0, 0], [-0.05, -0.2, 0], 0.014); ball(tail, dark, [-0.052, -0.24, 0], [0.024, 0.055, 0.024]); cow.add(tail); cow.position.set(0.0, 0, 0.02); cow.rotation.y = -0.15; cow.scale.setScalar(1.12); barn.add(cow); for (let i = 0; i < 9; i++) ball(barn, i % 2 ? straw : straw2, [0.37 + rnd(i) * 0.08, 0.02, -0.2 + rnd(i + 9) * 0.4], [0.05, 0.02, 0.018], 0, i);
  // pond with two ducks
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 40), matte(0x9fe0ff, 0.12)); water.position.y = 0.005; pond.add(water); const ducks = [0, 1].map((k) => { const d = new THREE.Group(), b = new THREE.Group(), body = matte(k ? 0xffffff : 0xa9713f), hc = matte(k ? 0xffffff : 0x1f6a4a), bill = matte(0xffa21f); ball(b, body, [0, 0.07, 0], [0.145, 0.078, 0.088]); ball(b, body, [-0.13, 0.12, 0], [0.06, 0.03, 0.045], -0.6); rod(b, hc, [0.09, 0.1, 0], [0.11, 0.21, 0], 0.036, 0.03); ball(b, hc, [0.125, 0.235, 0], [0.052, 0.048, 0.044]); ball(b, bill, [0.185, 0.225, 0], [0.038, 0.014, 0.026]); for (const s of [1, -1]) { ball(b, matte(k ? 0xe9eef0 : 0x7c4c29), [-0.02, 0.09, s * 0.075], [0.1, 0.045, 0.025], 0.12); ball(b, matte(0x120c0a), [0.145, 0.25, s * 0.04], [0.009, 0.009, 0.006]); } b.scale.setScalar(1.12); b.position.z = 0.24; d.add(b); d.position.y = 0.01; pond.add(d); return d; });
  for (let i = 0; i < 6; i++) rod(pond, green, [0.38 + rnd(i) * 0.07, 0, 0.36 + rnd(i + 3) * 0.08], [0.38 + rnd(i) * 0.12, 0.22 + rnd(i + 5) * 0.12, 0.38], 0.012, 0.004, 5);
  // betel nut palms with cabbages below
  const frond = matte(0x2f9147, 0.8, { side: THREE.DoubleSide }), palms = [[-0.2, -0.18, 0.82], [0.2, -0.24, 0.68], [0.02, 0.1, 0.56]].map(([x, z, h]) => { const q = new THREE.Group(); q.position.set(x, 0, z); rod(q, matte(0xcfc6ae), [0, 0, 0], [0, h, 0], 0.026, 0.02); rod(q, matte(0x6fb84a), [0, h, 0], [0, h + 0.09, 0], 0.028, 0.02); for (let i = 0; i < 7; i++) longLeaf(q, frond, h + 0.08, i * 0.9, 0.3, 0.05, 0.13, 0.2); for (let i = 0; i < 5; i++) ball(q, matte(0xff7a1f, 0.5), [Math.cos(i * 1.3) * 0.045, h - 0.03 - (i % 2) * 0.04, Math.sin(i * 1.3) * 0.045], [0.026, 0.03, 0.026]); grove.add(q); return q; });
  for (let i = 0; i < 5; i++) { ball(grove, matte(0x6fb84a), [-0.38 + i * 0.19, 0.035, 0.36], [0.075, 0.05, 0.075]); ball(grove, matte(0xb9dd84), [-0.38 + i * 0.19, 0.06, 0.36], [0.045, 0.045, 0.045]); }
  // what one square gives crosses to the next: straw, dung, water, leaves
  const L = [stack, barn, pond, grove], give = L.map((a, i) => { const m = matte([0xf0c04a, 0x4a2f1c, 0x8fd4f5, 0x2f9147][i]); return [0, 1, 2].map((k) => { const e = ball(g, m, [0, 0, 0], i % 3 ? [0.035, 0.035, 0.035] : [0.07, 0.014, 0.02]); e.userData.free = true; return e; }); });
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = -0.12; holder.userData.tilt = 0.36; holder.scale.setScalar(0.93);
  holder.userData.move = (t) => {
    L.forEach((h, i) => { h.position.y = Math.sin(t * 1.4 - i * 1.57) * 0.05; });
    give.forEach((bits, i) => { const a = L[i].position, b = L[(i + 1) % 4].position; bits.forEach((e, k) => { const q = (t * 0.28 + k / 3 + i * 0.09) % 1; e.position.set(a.x + (b.x - a.x) * (0.18 + q * 0.64), 0.12 + Math.sin(q * Math.PI) * 0.42, a.z + (b.z - a.z) * (0.18 + q * 0.64)); e.rotation.z = q * 9 + k; e.visible = q > 0.04 && q < 0.96; }); });
    neck.rotation.z = -0.15 + Math.sin(t * 1.2) * 0.18; tail.rotation.x = Math.sin(t * 2.3) * 0.5; ducks.forEach((d, k) => { d.rotation.y = -t * 0.55 + k * Math.PI; }); palms.forEach((q, i) => { q.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
  };
  return holder;
}

function leafScale() {
  // A round weighing dial with a woven basket of tea leaf on its hook, for the small tea growers card.
  const g = new THREE.Group(), ink = matte(0x12271b, 0.45), red = matte(0xd42c17, 0.45), steel = std(0xcfd6d8, { metalness: 0.9, roughness: 0.25 }), Y = 0.6, R = 0.56;
  const face = canvasTex(512, 512, (c, w) => { c.fillStyle = '#fffdf5'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); c.strokeStyle = c.fillStyle = '#12271b'; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, big = i % 5 === 0; c.lineWidth = big ? 13 : 6; c.beginPath(); c.moveTo(Math.sin(a) * 238, -Math.cos(a) * 238); c.lineTo(Math.sin(a) * (big ? 192 : 212), -Math.cos(a) * (big ? 192 : 212)); c.stroke(); } c.font = '700 62px Poppins, "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['0', '5', '10', '15'].forEach((s, i) => { const a = i / 4 * Math.PI * 2; c.fillText(s, Math.sin(a) * 146, -Math.cos(a) * 146); }); });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.2, 56), ink); rim.rotation.x = Math.PI / 2; rim.position.y = Y; g.add(rim); const lip = [], needles = [];
  for (const s of [1, -1]) {
    const f = new THREE.Group(); f.position.set(0, Y, s * 0.101); f.rotation.y = s > 0 ? 0 : Math.PI; g.add(f);
    const d = new THREE.Mesh(new THREE.CircleGeometry(R * 0.86, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })); d.position.z = 0.002; f.add(d); const l = new THREE.Mesh(new THREE.TorusGeometry(R * 0.93, R * 0.075, 10, 56), ink); f.add(l); lip.push(l);
    const n = new THREE.Group(); n.position.z = 0.03; const pt = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.42, 4), red); pt.scale.z = 0.3; pt.position.y = 0.16; n.add(pt); f.add(n); needles.push(n); ball(f, ink, [0, 0, 0.035], [0.06, 0.06, 0.03]);
  }
  const hang = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 24), steel); hang.position.y = Y + R + 0.05; g.add(hang); const tag = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.13, 0.27, 3, 0.03), red); tag.position.y = Y - R + 0.02; g.add(tag);
  // the hook and basket swing together below the dial
  const sw = new THREE.Group(); sw.position.y = Y - R - 0.03; rod(sw, steel, [0, 0, 0], [0, -0.09, 0], 0.03); tube(sw, steel, [[0, -0.08, 0], [0.05, -0.12, 0], [0.045, -0.19, 0], [-0.01, -0.215, 0], [-0.05, -0.18, 0]], 0.016, 24);
  const weave = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#c98a35'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32 + y / 16) % 2 ? '#b57324' : '#dda24a'; c.fillRect(x, y, 30, 13); } c.fillStyle = '#8c1f22'; c.fillRect(0, 22, w, 104); c.fillStyle = '#f2c230'; c.fillRect(0, 18, w, 9); c.fillRect(0, 121, w, 9); for (let i = 0; i < 16; i++) { const x = (i + 0.5) * 64; for (const [q, col] of [[30, '#f2c230'], [17, '#12271b'], [8, '#fff3d0']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x, 74 - q * 1.25); c.lineTo(x + q * 0.85, 74); c.lineTo(x, 74 + q * 1.25); c.lineTo(x - q * 0.85, 74); c.fill(); } } });
  weave.wrapS = THREE.RepeatWrapping; const top = -0.62, rad = 0.58, prof = Array.from({ length: 15 }, (_, i) => { const a = (1 - i / 14) * Math.PI / 2; return [Math.max(0.001, Math.cos(a) * rad), top - Math.sin(a) * 0.46]; });
  turned(sw, matte(0xffffff, 0.8, { map: weave, side: THREE.DoubleSide }), prof, 0, 48); const edge = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.032, 8, 48), matte(0x8a5320)); edge.rotation.x = Math.PI / 2; edge.position.y = top; sw.add(edge);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78, b = rod(sw, matte(0xf2700f), [0, -0.2, 0], [Math.cos(a) * rad, top + 0.01, Math.sin(a) * rad], 0.05, 0.018, 8); b.scale.x = 0.9; }
  turned(sw, matte(0x3f7d24, 0.9), [[0.55, top - 0.02], [0.42, top + 0.09], [0.18, top + 0.16], [0.001, top + 0.18]], 0, 30);
  const N = low ? 150 : 240, geo = new THREE.SphereGeometry(1, 6, 5), leaves = new THREE.InstancedMesh(geo, matte(0xffffff, 0.55), N), d = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < N; i++) { const q = Math.sqrt((i + 0.5) / N), a = i * 2.39996, v = (i * 0.618) % 1; d.position.set(Math.cos(a) * q * 0.52, top + 0.05 + 0.17 * (1 - q * q) + v * 0.04, Math.sin(a) * q * 0.52); d.rotation.set((v - 0.5) * 1.5 + Math.sin(a) * q * 0.7, a, ((i * 0.37) % 1 - 0.5) * 1.5 - Math.cos(a) * q * 0.7); d.scale.set(0.028, 0.085 + v * 0.03, 0.01); d.updateMatrix(); leaves.setMatrixAt(i, d.matrix); leaves.setColorAt(i, c.set([0x4f9a2a, 0x79bd35, 0xa8d84a, 0x3f7d24][i % 4])); } sw.add(leaves); g.add(sw);
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = -0.0; holder.scale.setScalar(0.94);
  holder.userData.move = (t) => { sw.rotation.z = Math.sin(t * 1.6) * 0.13; sw.rotation.x = Math.sin(t * 1.25 + 1) * 0.06; const a = -2.1 - Math.sin(t * 1.6) * 0.28 - Math.sin(t * 4.3) * 0.05; needles.forEach((n) => { n.rotation.z = a; }); };
  return holder;
}

function openCap() {
  // A milky mushroom that opens and folds like an umbrella while drops run off its rim, for the mushroom growers card.
  const g = new THREE.Group(), milk = matte(0xf6f2ff, 0.6), stem = matte(0xf4f0ff, 0.8), soil = matte(0x0b2380, 1), NF = 60, NT = 18, NB = low ? 48 : 72, M = 9, H = 0.42, R = 1.12;
  const cap = new THREE.BufferGeometry(), cp = new Float32Array(NF * (NT + 1) * 3), ci = [];
  for (let i = 0; i < NT; i++) for (let j = 0; j < NF; j++) { const k = (j + 1) % NF, a = i * NF + j, c = i * NF + k; ci.push(a, c, a + NF, c, c + NF, a + NF); }
  cap.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cap.setIndex(ci);
  const gill = new THREE.BufferGeometry(), gp = new Float32Array(NB * (M + 1) * 6), gc = new Float32Array(NB * (M + 1) * 6), gi = [], hi = new THREE.Color(0xfffdf2), lo = new THREE.Color(0x7f96ee);
  for (let b = 0; b < NB; b++) for (let i = 0; i <= M; i++) { const o = (b * (M + 1) + i) * 2; gc.set([lo.r, lo.g, lo.b, hi.r, hi.g, hi.b], o * 3); if (i < M) gi.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  gill.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gill.setAttribute('color', new THREE.BufferAttribute(gc, 3)); gill.setIndex(gi);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x8fa3ee, side: THREE.DoubleSide })); plate.rotation.x = Math.PI / 2;
  const top = new THREE.Group(); top.position.y = H; top.add(new THREE.Mesh(cap, milk), new THREE.Mesh(gill, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), plate); g.add(top);
  let rim = R;
  const shape = (p) => {
    const e = Math.pow(p, 1.2), a = 0.3 + (R - 0.3) * e, h = 0.34 + 0.06 * p, tm = 2.4 - 0.62 * p, y0 = -h * Math.cos(tm), r1 = a * Math.sin(tm); rim = r1;
    for (let i = 0, k = 0; i <= NT; i++) { const t = tm * i / NT, r = a * Math.sin(t), y = h * Math.cos(t) + y0; for (let j = 0; j < NF; j++) { const f = j / NF * Math.PI * 2, w = 1 + 0.025 * Math.sin(3 * f + 1); cp[k++] = Math.cos(f) * r * w; cp[k++] = y; cp[k++] = Math.sin(f) * r * w; } }
    for (let b = 0, k = 0; b < NB; b++) { const f = b / NB * Math.PI * 2, w = 1 + 0.025 * Math.sin(3 * f + 1); for (let i = 0; i <= M; i++) { const x = i / M, r = (0.13 + (r1 * 0.985 - 0.13) * x) * (1 + (w - 1) * x), y = 0.1 * p * (1 - x * x) + 0.02, d = (0.03 + 0.14 * p) * Math.pow(Math.sin(Math.PI * (0.05 + 0.945 * Math.pow(x, 0.75))), 0.6); gp[k++] = Math.cos(f) * r; gp[k++] = y; gp[k++] = Math.sin(f) * r; gp[k++] = Math.cos(f) * r; gp[k++] = y - d; gp[k++] = Math.sin(f) * r; } }
    cap.attributes.position.needsUpdate = gill.attributes.position.needsUpdate = true; cap.computeVertexNormals(); plate.scale.setScalar(r1 * 0.97); plate.position.y = 0.03;
  };
  shape(1); cap.computeBoundingSphere(); gill.computeBoundingSphere();
  turned(g, stem, [[0.001, -0.98], [0.3, -0.98], [0.27, -0.86], [0.18, -0.55], [0.15, -0.1], [0.155, 0.3], [0.17, H + 0.08]], 0, 32);
  // two buds beside it, in a round of casing soil
  for (const [x, z, k] of [[-0.42, 0.22, 1], [0.44, 0.1, 0.8], [0.1, 0.46, 0.62]]) { rod(g, stem, [x, -0.98, z], [x, -0.98 + 0.26 * k, z], 0.075 * k, 0.06 * k, 16); ball(g, milk, [x, -0.98 + 0.34 * k, z], [0.14 * k, 0.125 * k, 0.14 * k]); }
  turned(g, soil, [[0.001, -1.12], [0.72, -1.12], [0.74, -1.02], [0.66, -0.96], [0.001, -0.94]], 0, 44); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.2 + 0.46 * Math.sqrt(((i * 0.618) % 1)), k = 0.03 + 0.03 * ((i * 0.37) % 1); ball(g, soil, [Math.cos(a) * r, -0.95, Math.sin(a) * r], [k, k * 0.8, k]); }
  const wet = matte(0xbcd2ff, 0.12), drops = Array.from({ length: 12 }, (_, i) => { const e = ball(g, wet, [0, 0, 0], [0.026, 0.04, 0.026]); e.userData.free = true; e.userData.a = i / 12 * Math.PI * 2 + 0.2; return e; });
  const holder = new THREE.Group(); holder.add(weld(g)); holder.position.y = 0.1; holder.userData.tilt = -0.42; holder.scale.setScalar(0.92);
  const run = (t) => drops.forEach((e, i) => { const q = (t * 0.45 + (i * 0.618) % 1) % 1, f = Math.max(0, q - 0.3) / 0.7, a = e.userData.a; e.position.set(Math.cos(a) * rim, H - 0.03 - f * f * 1.35, Math.sin(a) * rim); });
  run(0); holder.userData.move = (t) => { shape(0.66 + 0.34 * Math.cos(t * 0.85)); run(t); };
  return holder;
}

function gymDoor() {
  // A small yellow gym whose shutter rolls up to show the lane and the rack inside, for the walk-in gym card.
  const g = new THREE.Group(), wall = matte(0xf0ae2e, 0.8), dado = matte(0x0f5563, 0.7), cream = matte(0xfbf3df, 0.8), steel = matte(0x12707f, 0.5), floor = matte(0x24282b, 0.95), lane = matte(0x2b97a6, 0.9), red = matte(0xd6402c, 0.5), path = matte(0xd9c7a6, 0.95), leaf = matte(0x3f8a35, 0.7), pot = matte(0xc9623a, 0.8), dark = matte(0x1a1c1e, 0.7);
  const box = (m, x, y, z, a, b, c, to = g) => { const e = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); e.position.set(x, y, z); to.add(e); return e; };
  const B = -1.02, F = 0.55, K = -0.75, DH = 1.12, DW = 1.16, W = 2.3, H = 1.95;        // ground, front, back, door height and width, building width and height
  box(path, 0, B - 0.05, 0.12, 2.62, 0.1, 2.0);
  const side = (W - DW) / 2;
  for (const s of [-1, 1]) {
    const x = s * (DW + side) / 2;
    box(dado, x, B + 0.2, F, side, 0.4, 0.08); box(wall, x, B + 0.4 + (H - 0.4) / 2, F, side, H - 0.4, 0.08); box(cream, x, B + 0.41, F + 0.045, side, 0.03, 0.03);
    box(dado, s * W / 2, B + 0.2, (F + K) / 2, 0.08, 0.4, F - K); box(wall, s * W / 2, B + 0.4 + (H - 0.4) / 2, (F + K) / 2, 0.08, H - 0.4, F - K); box(cream, s * (W / 2 + 0.045), B + 0.41, (F + K) / 2, 0.03, 0.03, F - K);
    box(cream, s * (DW / 2 + 0.02), B + DH / 2, F + 0.04, 0.07, DH, 0.07);
    turned(g, pot, [[0.001, 0], [0.07, 0], [0.1, 0.15], [0.1, 0.18], [0.001, 0.18]], 0, 20).position.set(s * 0.88, B, F + 0.3);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + 0.06 * (i % 3), y = B + 0.36 + 0.05 * (i % 4); const e = ball(g, leaf, [s * 0.88 + Math.cos(a) * r * 0.6, y, F + 0.3 + Math.sin(a) * r * 0.6], [0.035, 0.17, 0.014]); e.rotation.set(Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5); }
  }
  box(wall, 0, B + DH + (H - DH) / 2, F, DW, H - DH, 0.08); box(cream, 0, B + DH + 0.03, F + 0.09, DW + 0.24, 0.05, 0.16);
  box(dado, 0, B + 0.2, K, W, 0.4, 0.08); box(wall, 0, B + 0.4 + (H - 0.4) / 2, K, W, H - 0.4, 0.08); box(steel, 0, B + 0.52, K - 0.03, 0.62, 1.04, 0.06); box(cream, 0, B + 1.07, K - 0.05, 0.76, 0.05, 0.08);
  box(cream, 0, B + H + 0.03, (F + K) / 2, W + 0.16, 0.07, F - K + 0.16);
  for (const x of [-0.75, 0, 0.75]) for (const z of [F + 0.045, K - 0.045]) { box(steel, x, B + 1.72, z, 0.28, 0.24, 0.02); box(cream, x, B + 1.58, z, 0.34, 0.03, 0.06); }
  // inside: floor, lane, rack with a loaded bar
  box(floor, 0, B + 0.012, (F + K) / 2, W - 0.1, 0.02, F - K); box(lane, 0, B + 0.028, (F + K) / 2 + 0.02, 0.4, 0.012, F - K);
  for (const x of [-0.42, 0.42]) { box(steel, x, B + 0.45, -0.3, 0.045, 0.9, 0.045); box(steel, x, B + 0.45, 0.02, 0.045, 0.9, 0.045); box(steel, x, B + 0.88, -0.14, 0.045, 0.04, 0.34); }
  box(steel, 0, B + 0.88, -0.3, 0.86, 0.04, 0.04); rod(g, cream, [-0.55, B + 0.62, 0.07], [0.55, B + 0.62, 0.07], 0.014);
  for (const s of [-1, 1]) { rod(g, red, [s * 0.46, B + 0.62, 0.07], [s * 0.5, B + 0.62, 0.07], 0.15, 0.15, 28); rod(g, dark, [s * 0.505, B + 0.62, 0.07], [s * 0.53, B + 0.62, 0.07], 0.11, 0.11, 28); }
  // sign
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 160; const c = cv.getContext('2d'); c.fillStyle = '#fbf3df'; c.fillRect(0, 0, 768, 160); c.strokeStyle = '#d6402c'; c.lineWidth = 16; c.strokeRect(8, 8, 752, 144); c.fillStyle = '#0d4a57'; c.font = '700 104px Poppins, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('DEHLEEZ', 384, 88);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.3125), new THREE.MeshBasicMaterial({ map: tx })); sign.position.set(0, B + 1.36, F + 0.125); sign.userData.free = true; g.add(sign); box(red, 0, B + 1.36, F + 0.09, 1.54, 0.35, 0.05);
  // shutter: rises behind the wall above the door
  const sh = new THREE.Group(), N = 14; for (let i = 0; i < N; i++) rod(sh, steel, [-DW / 2, (i + 0.5) * DH / N, 0], [DW / 2, (i + 0.5) * DH / N, 0], DH / N * 0.56, DH / N * 0.56, 8); box(red, 0, 0.02, 0.01, DW, 0.05, 0.07, sh);
  sh.position.set(0, B, F - 0.1); g.add(weld(sh));
  const holder = new THREE.Group(); holder.add(weld(g)); holder.scale.setScalar(0.84); holder.position.y = 0.13; holder.userData.tilt = 0.06;
  const run = (t) => { const w = 0.5 - 0.5 * Math.cos(t * 0.75 + 2.1); sh.position.y = B + 0.06 + 0.72 * w * w * (3 - 2 * w); };
  run(0); holder.userData.move = run;
  return holder;
}

function houseKey() {
  // The Adyanta card: the end of the walk. A brass house key on a ring with a teak tag and a vermilion tassel hangs from a peg on a lime-plaster wall, beside a small teak door that stands ajar. The key swings slowly; every few seconds the door swings open and shut.
  const g = new THREE.Group(), brass = std(0xc99a3b, { roughness: 0.25, metalness: 1 }), teak = matte(0x8f5a34, 0.55), teakD = matte(0x5e361b, 0.5), lime = matte(0xefe8dc, 0.95), ver = matte(0xc4462f, 0.8), tur = matte(0xe0a526, 0.7), kohl = matte(0x2a211d, 0.6);
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const still = new THREE.Group(); g.add(still);
  box(still, lime, 2.6, 2.4, 0.08, 0, 0, -0.5); box(still, kohl, 2.6, 0.08, 0.1, 0, -1.2, -0.45);
  // the door in its frame, on the left
  box(still, teakD, 0.08, 1.9, 0.14, -1.15, -0.2, -0.42); box(still, teakD, 0.08, 1.9, 0.14, -0.35, -0.2, -0.42); box(still, teakD, 0.88, 0.08, 0.14, -0.75, 0.79, -0.42);
  box(still, kohl, 0.72, 1.8, 0.02, -0.75, -0.25, -0.455);
  // the peg on the right
  rod(still, teakD, [0.55, 0.7, -0.46], [0.55, 0.7, -0.3], 0.035);
  weld(still);
  const door = new THREE.Group(); door.position.set(-1.11, 0, -0.42); door.userData.free = true; g.add(door);
  box(door, teak, 0.72, 1.82, 0.05, 0.36, -0.24, 0);
  [[0.2, 0.25], [0.52, 0.25], [0.2, -0.55], [0.52, -0.55]].forEach(([x, y]) => box(door, teakD, 0.24, 0.6, 0.02, x, y, 0.03));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) ball(door, brass, [0.1 + i * 0.26, -1.0 + j * 0.42, 0.035], [0.018, 0.018, 0.018]);
  ball(door, brass, [0.64, -0.2, 0.05], [0.035, 0.035, 0.035]);
  // the key: ring, bow, blade and teeth, a teak tag and a tassel, all swinging from the peg
  const swing = new THREE.Group(); swing.position.set(0.55, 0.7, -0.32); g.add(swing);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 10, 40), brass); ring.position.y = -0.14; swing.add(ring);
  const key = new THREE.Group(); key.position.y = -0.3; swing.add(key); key.rotation.z = 0.05;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 12, 36), brass); bow.position.y = -0.1; key.add(bow);
  rod(key, brass, [0, -0.2, 0], [0, -0.95, 0], 0.03, 0.03, 12);
  [[-0.72, 0.09], [-0.8, 0.06], [-0.88, 0.1]].forEach(([y, w]) => box(key, brass, w, 0.05, 0.04, w / 2 + 0.02, y, 0));
  const tag = new THREE.Group(); tag.position.set(-0.08, -0.26, 0.02); tag.rotation.z = 0.5; swing.add(tag);
  box(tag, teak, 0.2, 0.34, 0.03, 0, -0.18, 0); box(tag, tur, 0.12, 0.03, 0.035, 0, -0.1, 0); box(tag, ver, 0.12, 0.03, 0.035, 0, -0.26, 0);
  const tas = new THREE.Group(); tas.position.set(0.1, -0.2, 0.03); swing.add(tas);
  rod(tas, ver, [0, 0, 0], [0, -0.18, 0], 0.012); turned(tas, ver, [[0.001, -0.5], [0.06, -0.48], [0.05, -0.3], [0.02, -0.2], [0.001, -0.18]], 0, 16);
  const holder = new THREE.Group(); holder.add(g); g.position.y = 0.05;
  const move = (t) => {
    swing.rotation.z = Math.sin(t * 1.6) * 0.16; swing.rotation.x = Math.sin(t * 1.1) * 0.05; tas.rotation.z = Math.sin(t * 1.6 - 0.6) * 0.2;
    const u = t % 6, o = u < 2 ? 0 : u < 3 ? (1 - Math.cos((u - 2) * Math.PI)) / 2 : u < 4.2 ? 1 : u < 5.2 ? (1 + Math.cos((u - 4.2) * Math.PI)) / 2 : 0;
    door.rotation.y = -0.25 - o * 0.9;
  };
  move(0); holder.userData.move = move; return holder;
}

function jointCabinet() {
  // A kitchen cabinet for the Sandhi card: a plywood box with sage doors, steel handles and a grey stone top, under a wall cabinet. Every few seconds it comes apart at its joints, holds, and snaps back together with a small bounce.
  const g = new THREE.Group(), ply = matte(0xe0b36c, 0.75), sage = matte(0x9fb39a, 0.6), stone = matte(0x70747c, 0.5), steel = std(0xc3c9cf, { roughness: 0.35, metalness: 0.5 }), dark = matte(0x36404f, 0.6), wall = matte(0xe7e1d6, 0.9), floor = matte(0xd9c4a0, 0.85), tile = matte(0xeeebe4, 0.9), teal = matte(0x23907f, 0.5);
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const W = 1.6, Y = -1.1, still = new THREE.Group(); g.add(still);
  box(still, floor, 2.5, 0.06, 1.5, 0, Y - 0.03, 0.15); box(still, wall, 2.5, 2.35, 0.08, 0, Y + 1.15, -0.62); box(still, tile, W, 0.45, 0.01, 0, Y + 1.15, -0.575);
  box(still, dark, W - 0.02, 0.1, 0.5, 0, Y + 0.05, -0.29); // plinth
  box(still, ply, W, 0.76, 0.56, 0, Y + 0.48, -0.3); box(still, ply, W, 0.6, 0.34, 0, Y + 1.72, -0.41); // the plywood boxes stay
  weld(still);
  const part = (fn) => { const p = new THREE.Group(); p.userData.free = true; fn(p); g.add(p); return p; };
  const top = part((p) => box(p, stone, W + 0.04, 0.05, 0.62, 0, Y + 0.885, -0.27));
  const doors = [-1, 1].map((s) => part((p) => { box(p, sage, W / 2 - 0.012, 0.74, 0.03, s * W / 4, Y + 0.48, 0.0); }));
  const upper = [-1, 1].map((s) => part((p) => { box(p, sage, W / 2 - 0.012, 0.58, 0.03, s * W / 4, Y + 1.72, -0.225); }));
  const handles = part((p) => { for (const s of [-1, 1]) { box(p, steel, 0.03, 0.28, 0.03, s * 0.07, Y + 0.65, 0.04); box(p, steel, 0.03, 0.2, 0.03, s * 0.07, Y + 1.52, -0.19); } });
  const joint = part((p) => { for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) box(p, teal, 0.06, 0.06, 0.06, x, Y + 0.87, 0.02); });
  const holder = new THREE.Group(); g.position.y = 0.05; holder.add(g);
  const ez = (x) => x * x * (3 - 2 * x), back = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
  const move = (t) => {
    // 5.2 s: together, apart (0.7 s), hold, back together (0.7 s, overshoot)
    const u = (t % 5.2), o = u < 1.6 ? 0 : u < 2.3 ? ez((u - 1.6) / 0.7) : u < 3.8 ? 1 : u < 4.5 ? 1 - back((u - 3.8) / 0.7) : 0;
    top.position.y = o * 0.55; doors.forEach((d, i) => { d.position.z = o * 0.45; d.position.x = (i ? 1 : -1) * o * 0.06; }); upper.forEach((d, i) => { d.position.z = o * 0.4; d.position.x = (i ? 1 : -1) * o * 0.05; });
    handles.position.z = o * 0.8; joint.scale.setScalar(0.001 + Math.max(0, 1 - Math.abs(u - 4.55) * 4) * 1.6); joint.visible = joint.scale.x > 0.05;
  };
  move(0); holder.userData.move = move; return holder;
}

function bidriVase() {
  // A bidri vase for the Rajata card: black metal with silver bands and flowers laid into it. A shine of silver climbs the bands one after another, as the inlay is laid in line by line. A pointed arch of ivory stands behind it.
  const g = new THREE.Group(), black = matte(0x161615, 0.38, { metalness: 0.5 }), ivory = matte(0xf1ebdf, 0.85), brass = matte(0xb38a4c, 0.35, { metalness: 0.6 }), plinth = matte(0x2a2927, 0.6);
  const P = [[0, -1.0], [0.3, -1.0], [0.42, -0.86], [0.58, -0.5], [0.62, -0.25], [0.55, 0.05], [0.34, 0.36], [0.2, 0.55], [0.17, 0.78], [0.22, 0.92], [0.26, 0.98], [0.2, 1.0], [0, 0.98]];
  const r = (y) => { for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const [a, b] = [P[i - 1], P[i]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return 0.2; };
  turned(g, black, P, 0, 48);
  // the silver: five bands round the body, and flowers between two of them
  const bands = [-0.86, -0.5, 0.05, 0.55, 0.92], mats = [];
  bands.forEach((y, i) => { const m = matte(0xdfe1e2, 0.22, { metalness: 0.85, emissive: 0xffffff, emissiveIntensity: 0 }); mats.push(m); const t = new THREE.Mesh(new THREE.TorusGeometry(r(y) + 0.004, 0.011, 6, 64), m); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); });
  const fm = matte(0xdfe1e2, 0.22, { metalness: 0.85, emissive: 0xffffff, emissiveIntensity: 0 }); mats.splice(2, 0, fm);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, y = -0.24, rr = r(y) + 0.006, f = new THREE.Group(); f.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); f.lookAt(Math.cos(a) * 3, y, Math.sin(a) * 3);
    for (let k = 0; k < 6; k++) { const a2 = k * Math.PI / 3, p = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), fm); p.scale.set(0.017, 0.045, 0.006); p.rotation.z = -a2; p.position.set(Math.sin(a2) * 0.05, Math.cos(a2) * 0.05, 0); f.add(p); }
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), fm); f.add(c); g.add(f);
  }
  // plinth and the arch behind
  turned(g, plinth, [[0, -1.18], [0.75, -1.18], [0.75, -1.02], [0, -1.02]], 0, 6).rotation.y = Math.PI / 6;
  const back = new THREE.Group(); back.position.z = -0.55; g.add(back); const sh = new THREE.Shape(); const W = 0.95, Hs = 0.35;
  sh.moveTo(-W, -1.18); sh.lineTo(-W, Hs); sh.quadraticCurveTo(-W, 1.0, 0, 1.38); sh.quadraticCurveTo(W, 1.0, W, Hs); sh.lineTo(W, -1.18); sh.lineTo(-W, -1.18);
  const ho = new THREE.Path(); const w2 = 0.8; ho.moveTo(-w2, -1.18); ho.lineTo(-w2, Hs); ho.quadraticCurveTo(-w2, 0.9, 0, 1.22); ho.quadraticCurveTo(w2, 0.9, w2, Hs); ho.lineTo(w2, -1.18); ho.lineTo(-w2, -1.18); sh.holes.push(ho);
  const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 16 }), ivory); back.add(fr);
  const inner = new THREE.Shape(ho.getPoints(16)); const pn = new THREE.Mesh(new THREE.ShapeGeometry(inner), matte(0x23302b, 0.9)); pn.position.z = 0.01; back.add(pn);
  const line = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }), brass); line.scale.set(1.02, 1.0, 1); line.position.z = -0.01; back.add(line);
  const holder = new THREE.Group(); holder.add(g); holder.userData.tilt = 0.12;
  const move = (t) => { const s = (t * 0.55) % 1.6; mats.forEach((m, i) => { const d = s - i * 0.22; m.emissiveIntensity = d > 0 && d < 0.4 ? 0.55 * Math.sin(d / 0.4 * Math.PI) : 0; }); };
  move(0); holder.userData.move = move; return holder;
}

function turningStage() {
  // Two round floors with crossed walls and four small rooms on each, turning opposite ways, for the Chaumukha card. A four-wick lamp stands on top.
  const g = new THREE.Group(), brass = matte(0xd9a441, 0.35), plum = matte(0x5b2247, 0.7), white = matte(0xf7f1e8, 0.7), teak = matte(0x8a5630, 0.6), walnut = matte(0x5b3a27, 0.6), teal = matte(0x1f6a6e, 0.8), blue = matte(0x2f549f, 0.6), coral = matte(0xe8704f, 0.7), butter = matte(0xf3bf45, 0.7), green = matte(0x2f6f5b, 0.6), lilac = matte(0x9a96cc, 0.8), orange = matte(0xef7d3c, 0.7), leaf = matte(0x3f7040, 0.7), red = matte(0x9f2f3f, 0.7);
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const R = 1.18, H = 0.72;
  // one quarter: corner at 0,0, walls along +x (at the back) and +z (at the left); things stand in x > 0, z > 0
  const wall = (p, c1, c2, fl) => { const a = matte(c1, 0.85), b = matte(c2, 0.85); box(p, a, R - 0.04, H, 0.02, R / 2, H / 2, 0.016); box(p, b, 0.02, H, R - 0.04, 0.016, H / 2, R / 2); const f = new THREE.Mesh(new THREE.CircleGeometry(R + 0.005, 20, -Math.PI / 2, Math.PI / 2), matte(fl, 0.8)); f.rotation.x = -Math.PI / 2; f.position.y = 0.004; p.add(f); };
  const plant = (p, x, z) => { rod(p, white, [x, 0, z], [x, 0.09, z], 0.035, 0.045, 12); for (let i = 0; i < 6; i++) { const a = i * 1.9; const l = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), leaf); l.scale.set(0.022, 0.06, 0.012); l.position.set(x + Math.cos(a) * 0.035, 0.15 + i * 0.026, z + Math.sin(a) * 0.035); l.rotation.set(0.4 * Math.sin(a), a, 0.6 * Math.cos(a)); p.add(l); } };
  const Q = [
    (p) => { wall(p, 0xdf9a80, 0xe6b19b, 0xd9b184); box(p, walnut, 0.46, 0.64, 0.12, 0.58, 0.32, 0.09); box(p, teal, 0.56, 0.1, 0.24, 0.58, 0.1, 0.27); box(p, teal, 0.56, 0.16, 0.06, 0.58, 0.19, 0.18); box(p, walnut, 0.12, 0.13, 0.5, 0.09, 0.1, 0.62); rod(p, walnut, [0.62, 0.1, 0.56], [0.62, 0.115, 0.56], 0.11, 0.11, 20); rod(p, brass, [0.62, 0.0, 0.56], [0.62, 0.1, 0.56], 0.012); rod(p, brass, [0.2, 0, 0.16], [0.2, 0.42, 0.16], 0.008); rod(p, white, [0.2, 0.4, 0.16], [0.2, 0.5, 0.16], 0.065, 0.045, 16); box(p, coral, 0.02, 0.22, 0.17, 0.035, 0.45, 0.55); plant(p, 1.0, 0.28); },
    (p) => { wall(p, 0xf0bf4b, 0xf4cd66, 0xefe9df); box(p, blue, 0.74, 0.23, 0.16, 0.62, 0.115, 0.11); box(p, white, 0.76, 0.02, 0.18, 0.62, 0.24, 0.115); box(p, blue, 0.16, 0.6, 0.5, 0.11, 0.3, 0.4); box(p, white, 0.02, 0.52, 0.2, 0.2, 0.32, 0.52); rod(p, white, [0.82, 0.44, 0.1], [0.82, 0.52, 0.1], 0.1, 0.03, 18); box(p, teak, 0.36, 0.015, 0.07, 0.5, 0.45, 0.06); box(p, teak, 0.2, 0.02, 0.26, 0.6, 0.2, 0.3); for (const x of [0.45, 0.76]) { rod(p, coral, [x, 0.12, 0.38], [x, 0.14, 0.38], 0.045, 0.045, 14); rod(p, brass, [x, 0, 0.38], [x, 0.12, 0.38], 0.01); } },
    (p) => { wall(p, 0x8fcac3, 0xf4dcae, 0xe6cda9); box(p, teak, 0.56, 0.13, 0.27, 0.68, 0.075, 0.17); box(p, coral, 0.36, 0.05, 0.27, 0.77, 0.16, 0.172); box(p, white, 0.18, 0.045, 0.25, 0.49, 0.157, 0.17); box(p, teak, 0.05, 0.38, 0.52, 0.045, 0.3, 0.6); box(p, coral, 0.2, 0.015, 0.22, 0.14, 0.17, 0.48); box(p, blue, 0.2, 0.015, 0.22, 0.14, 0.17, 0.74); rod(p, butter, [0.68, 0.006, 0.68], [0.68, 0.012, 0.68], 0.2, 0.2, 28); rod(p, butter, [0.4, 0.55, 0.03], [0.4, 0.55, 0.035], 0.08, 0.08, 24); },
    (p) => { wall(p, 0xf0e2ca, 0xe9d8ba, 0xb8483a); box(p, teak, 0.5, 0.62, 0.14, 0.6, 0.31, 0.1); box(p, coral, 0.4, 0.44, 0.02, 0.6, 0.36, 0.172); for (const s of [-1, 1]) box(p, walnut, 0.012, 0.5, 0.14, 0.6 + s * 0.22, 0.36, 0.24); rod(p, brass, [0.6, 0.18, 0.2], [0.6, 0.4, 0.2], 0.015); rod(p, brass, [0.6, 0.4, 0.2], [0.6, 0.42, 0.2], 0.05, 0.05, 14); rod(p, teak, [0.42, 0.2, 0.7], [0.42, 0.22, 0.7], 0.17, 0.17, 24); rod(p, teak, [0.42, 0, 0.7], [0.42, 0.2, 0.7], 0.03); for (const a of [0.4, 1.97, 3.54, 5.1]) box(p, green, 0.09, 0.02, 0.09, 0.42 + Math.cos(a) * 0.23, 0.12, 0.7 + Math.sin(a) * 0.23); },
    (p) => { wall(p, 0xf1cfc2, 0xefc8ba, 0xe9e2d4); box(p, green, R - 0.06, 0.3, 0.02, R / 2, 0.15, 0.026); box(p, green, 0.02, 0.3, R - 0.06, 0.026, 0.15, R / 2); box(p, coral, 0.62, 0.1, 0.12, 0.72, 0.07, 0.1); box(p, coral, 0.62, 0.14, 0.03, 0.72, 0.19, 0.05); for (const x of [0.52, 0.74, 0.95]) { box(p, white, 0.15, 0.012, 0.15, x, 0.2, 0.25); rod(p, walnut, [x, 0, 0.25], [x, 0.2, 0.25], 0.01); } box(p, coral, 0.15, 0.26, 0.52, 0.3, 0.13, 0.62); box(p, white, 0.18, 0.018, 0.55, 0.3, 0.27, 0.62); box(p, walnut, 0.02, 0.2, 0.4, 0.035, 0.52, 0.6); },
    (p) => { wall(p, 0xeef3ee, 0xa9d3d2, 0xdfe9e6); box(p, teak, 0.6, 0.6, 0.02, 0.68, 0.32, 0.03); box(p, white, 0.4, 0.02, 0.18, 0.66, 0.2, 0.36); box(p, teak, 0.36, 0.18, 0.15, 0.66, 0.1, 0.36); box(p, blue, 0.18, 0.05, 0.5, 0.14, 0.19, 0.6); box(p, white, 0.05, 0.16, 0.54, 0.05, 0.08, 0.6); for (const x of [0.54, 0.78]) box(p, coral, 0.1, 0.16, 0.1, x, 0.09, 0.6); plant(p, 0.18, 0.18); },
    (p) => { wall(p, 0xf5e3d4, 0xf0d5c6, 0xa9452f); box(p, teak, 0.56, 0.64, 0.12, 0.62, 0.32, 0.09); const c = [red, butter, green, blue, coral, lilac]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(p, c[(i * 5 + j * 3) % 6], 0.115, 0.1, 0.02, 0.435 + j * 0.124, 0.1 + i * 0.15, 0.155); box(p, teak, 0.26, 0.08, 0.6, 0.17, 0.04, 0.62); box(p, white, 0.25, 0.04, 0.58, 0.17, 0.1, 0.62); for (let i = 0; i < 6; i++) box(p, c[i], 0.02, 0.22, 0.05, 0.05, 0.45, 0.42 + i * 0.075); rod(p, butter, [0.68, 0, 0.5], [0.68, 0.035, 0.5], 0.15, 0.15, 24); },
    (p) => { wall(p, 0xb9b4d8, 0x8f8cc0, 0x6f7396); box(p, teak, 0.66, 0.3, 0.015, 0.66, 0.46, 0.03); [[0.45, butter], [0.6, white], [0.75, coral], [0.88, white]].forEach(([x, m]) => box(p, m, 0.08, 0.1, 0.01, x, 0.47, 0.04)); box(p, teak, 0.74, 0.1, 0.12, 0.64, 0.05, 0.09); box(p, butter, 0.74, 0.03, 0.12, 0.64, 0.115, 0.09); box(p, white, 0.52, 0.018, 0.24, 0.56, 0.2, 0.42); for (const x of [0.38, 0.74]) rod(p, walnut, [x, 0, 0.42], [x, 0.2, 0.42], 0.012); for (const [x, m] of [[0.4, orange], [0.56, lilac], [0.72, orange]]) { box(p, m, 0.09, 0.015, 0.09, x, 0.12, 0.63); box(p, m, 0.09, 0.1, 0.015, x, 0.17, 0.675); rod(p, teak, [x, 0, 0.63], [x, 0.12, 0.63], 0.01); } plant(p, 0.95, 0.32); }];
  const tiers = [0, 1].map((n) => {
    const s = new THREE.Group(); s.userData.free = true; s.position.y = -1.06 + n * 0.98; g.add(s);
    turned(s, plum, [[0, -0.13], [R + 0.06, -0.13], [R + 0.075, -0.115], [R + 0.075, -0.012]], 0, 56); turned(s, brass, [[R + 0.08, -0.03], [R + 0.08, 0.004], [R, 0.006]], 0, 56);
    for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2; Q[n * 4 + i](p); box(p, brass, R, 0.018, 0.045, R / 2, H + 0.009, 0); box(p, brass, 0.014, H + 0.018, 0.045, R + 0.004, H / 2, 0); weld(p); s.add(p); }
    if (n) { turned(s, brass, [[0, 0], [0.06, 0], [0.012, 0.03], [0.012, 0.13], [0.03, 0.15], [0.075, 0.18], [0.07, 0.185], [0, 0.17]], H + 0.018, 20); const fl = new THREE.MeshBasicMaterial({ color: 0xffd46b }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, f = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), fl); f.scale.y = 1.9; f.position.set(Math.cos(a) * 0.075, H + 0.225, Math.sin(a) * 0.075); s.add(f); } } else turned(s, plum, [[0.03, -0.17], [R - 0.2, -0.17], [R - 0.12, -0.13]], 0, 48);
    return s;
  });
  g.scale.setScalar(0.94); g.position.y = 0.2; const holder = new THREE.Group(); holder.add(g); holder.userData.tilt = 0.14; const move = (t) => { tiers[0].rotation.y = -0.785 + t * 0.32; tiers[1].rotation.y = 2.36 - t * 0.38; }; move(0); holder.userData.move = move; return holder;
}

function wakefulHospital() {
  // A small hospital for the Melakuva card. The sun and the moon go round it; windows light up at dusk and go dark one by one, but one yellow window, the red emergency door and the shop never do.
  const g = new THREE.Group(), wall = matte(0xf8efe2, 0.75), slab = matte(0xffffff, 0.7), base = matte(0xc65a3c, 0.8), sign = matte(0x2b2f7a, 0.6), glass = matte(0x39426f, 0.35), road = matte(0x8f88a8, 0.9), leaf = matte(0x3f9a5a, 0.8), bark = matte(0x6b4a3a, 0.9), red = matte(0xd8322a, 0.6), green = matte(0x2f8a5f, 0.7), tank = matte(0x33365c, 0.7);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffd24d }), warm = new THREE.MeshBasicMaterial({ color: 0xffe9ad }), cream = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const Y = -0.86, still = new THREE.Group(); g.add(still);
  box(still, road, 2.5, 0.06, 1.5, 0, Y - 0.03, 0.12); box(still, wall, 1.7, 1.42, 0.8, 0.14, Y + 0.71, -0.12); box(still, base, 1.72, 0.09, 0.82, 0.14, Y + 0.045, -0.12);
  for (const y of [0.47, 0.94]) box(still, slab, 1.76, 0.045, 0.86, 0.14, Y + y, -0.12); box(still, slab, 1.8, 0.07, 0.9, 0.14, Y + 1.44, -0.12);
  box(still, sign, 0.2, 1.84, 0.26, -0.83, Y + 0.92, 0.22); for (let i = 0; i < 4; i++) box(still, lamp, 0.1, 0.13, 0.02, -0.83, Y + 1.62 - i * 0.26, 0.356);
  rod(still, tank, [0.62, Y + 1.6, -0.2], [0.62, Y + 1.8, -0.2], 0.13, 0.13, 20); for (const a of [-0.09, 0.09]) for (const b of [-0.09, 0.09]) rod(still, slab, [0.62 + a, Y + 1.46, -0.2 + b], [0.62 + a, Y + 1.6, -0.2 + b], 0.012, 0.012, 6);
  const col = [0xf2a541, 0xf2a541, 0xe2513f, 0xe8829b, 0x4f7fd0, 0x4f7fd0, 0x4f7fd0, 0x3aa27c], win = [];
  for (let f = 0; f < 2; f++) for (let i = 0; i < 4; i++) { const x = -0.47 + i * 0.41, y = Y + (f ? 0.68 : 1.15), k = f * 4 + i; box(still, slab, 0.3, 0.27, 0.02, x, y, 0.285); box(still, glass, 0.25, 0.22, 0.02, x, y, 0.292); box(still, matte(col[k], 0.6), 0.33, 0.03, 0.1, x, y + 0.165, 0.33); const o = box(g, k === 2 ? lamp : warm, 0.25, 0.22, 0.012, x, y, 0.302); o.userData.free = true; win.push(o); }
  box(still, slab, 0.36, 0.36, 0.02, 0.68, Y + 0.18, 0.285); box(still, cream, 0.31, 0.33, 0.02, 0.68, Y + 0.165, 0.292); box(still, red, 0.42, 0.085, 0.08, 0.68, Y + 0.405, 0.32);
  box(still, slab, 0.5, 0.36, 0.02, 0.06, Y + 0.18, 0.285); box(still, matte(0xbfe3f4, 0.3), 0.45, 0.33, 0.02, 0.06, Y + 0.165, 0.292); box(still, slab, 0.56, 0.035, 0.2, 0.06, Y + 0.385, 0.37);
  box(still, cream, 0.24, 0.26, 0.02, -0.5, Y + 0.2, 0.292); box(still, green, 0.28, 0.07, 0.04, -0.5, Y + 0.37, 0.3); box(still, green, 0.24, 0.1, 0.05, -0.5, Y + 0.12, 0.31);
  rod(still, bark, [-1.08, Y, 0.5], [-1.08, Y + 0.32, 0.5], 0.025, 0.03, 8); for (const [x, y, z, r] of [[-1.08, 0.44, 0.5, 0.15], [-1.17, 0.38, 0.52, 0.1], [-0.99, 0.38, 0.5, 0.1]]) ball(still, leaf, [x, Y + y, z], [r, r, r]);
  weld(still);
  const van = new THREE.Group(); van.userData.free = true; box(van, slab, 0.34, 0.15, 0.17, 0, 0.12, 0); box(van, slab, 0.09, 0.09, 0.16, 0.2, 0.09, 0); box(van, red, 0.345, 0.03, 0.175, 0, 0.1, 0); box(van, glass, 0.012, 0.07, 0.14, 0.172, 0.155, 0); box(van, lamp, 0.05, 0.025, 0.1, 0, 0.207, 0); for (const x of [-0.1, 0.14]) for (const z of [-0.085, 0.085]) rod(van, tank, [x, 0.035, z - 0.012], [x, 0.035, z + 0.012], 0.036, 0.036, 14); weld(van); g.add(van);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffc52e })), moon = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), new THREE.MeshBasicMaterial({ color: 0xfdf6d8 })); sun.userData.free = moon.userData.free = true; g.add(sun, moon);
  // when each window's light is on, in parts of a day: dusk to its own bedtime
  const till = [0.86, 0.92, 9, 0.8, 0.7, 0.74, 0.78, 0.83];
  const move = (t) => { const d = (t / 12 + 0.36) % 1, a = (d - 0.25) * Math.PI * 2; for (const [o, q] of [[sun, 0], [moon, Math.PI]]) { o.position.set(-Math.cos(a + q) * 1.2, Y + 0.72 + Math.sin(a + q) * 1.28, -0.62); o.visible = Math.sin(a + q) > -0.42; } win.forEach((o, i) => { o.visible = i === 2 || (d > 0.68 + (i % 3) * 0.012 && d < till[i] + 0.1) || (d > 0.24 + i * 0.006 && d < 0.29); }); const v = (d + 0.1) % 1, w = v < 0.12 ? v / 0.12 : v < 0.3 ? 1 : v < 0.42 ? 1 - (v - 0.3) / 0.12 : 0; van.position.set(-1.0 + w * 1.55, Y, 0.62); };
  move(0); g.scale.setScalar(0.92); g.position.y = 0.02; const holder = new THREE.Group(); holder.add(g); holder.userData.move = move; return holder;
}

function litJar() {
  // Rasadeepa's card: a jar of jam in a lime arch. The sun goes across behind it, and the jar takes its turn as mango, apricot, guava, grape and battayi.
  const g = new THREE.Group(), lime = matte(0xfffaf2, 0.8), edge = matte(0xe2d2b6, 0.8), gold = matte(0xc9a869, 0.45), cream = matte(0xfff8e9, 0.6), still = new THREE.Group(); g.add(still);
  const arc = (s, w, h, y) => { s.moveTo(-w, y); s.lineTo(-w, y + h * 0.58); s.bezierCurveTo(-w, y + h * 0.8, -w * 0.4, y + h * 0.87, 0, y + h); s.bezierCurveTo(w * 0.4, y + h * 0.87, w, y + h * 0.8, w, y + h * 0.58); s.lineTo(w, y); s.closePath(); return s; };
  const out = arc(new THREE.Shape(), 1.12, 2.3, -1.1); out.holes.push(arc(new THREE.Path(), 0.93, 2.06, -1.1)); const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: 0.2, bevelEnabled: false, curveSegments: 20 }), lime); frame.position.z = -0.42; still.add(frame);
  const box = (m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); still.add(o); }; box(lime, 2.5, 0.1, 1.15, 0, -1.13, 0.02); box(edge, 2.5, 0.07, 1.16, 0, -1.215, 0.02);
  const lathe = (m, pts, free) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), m); if (free) o.userData.free = true; return o; };
  const fill = new THREE.MeshStandardMaterial({ color: 0xf7a51f, emissive: 0xf7a51f, emissiveIntensity: 0.1, roughness: 0.45 }), glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.08, depthWrite: false });
  const jar = new THREE.Group(); jar.position.set(0, -1.08, 0.12); g.add(jar);
  jar.add(lathe(fill, [[0, 0.05], [0.5, 0.05], [0.56, 0.1], [0.57, 0.9], [0.5, 1.05], [0.42, 1.1], [0, 1.1]], true), lathe(glass, [[0, 0.005], [0.56, 0.005], [0.62, 0.07], [0.63, 0.92], [0.56, 1.1], [0.47, 1.17], [0.46, 1.26]], true));
  const lid = new THREE.Group(); lid.add(lathe(cream, [[0, 1.48], [0.49, 1.48], [0.52, 1.45], [0.52, 1.3], [0, 1.3]]), lathe(gold, [[0.53, 1.33], [0.53, 1.22], [0, 1.22]])); jar.add(lid);
  // the label, with the drop that is also a flame, follows the round of the jar
  const lab = (w, h, y, r, m) => { const a = w / r, q = new THREE.CylinderGeometry(r, r, 1, 28, 1, true, -a, a * 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs(Math.atan2(p.getX(i), p.getZ(i))) / a; p.setY(i, p.getY(i) > 0 ? y + h * (0.58 + 0.42 * Math.max(0, 1 - u) ** 0.75) : y); } q.computeVertexNormals(); return new THREE.Mesh(q, m); };
  const paper = matte(0xfffaf0, 0.8); paper.side = THREE.DoubleSide; const a1 = lab(0.34, 0.66, 0.1, 0.645, paper); jar.add(a1); const a2 = a1.clone(); a2.rotation.y = Math.PI; jar.add(a2);
  const ds = new THREE.Shape(); ds.moveTo(0, 0.19); ds.bezierCurveTo(0.055, 0.1, 0.09, 0.05, 0.09, -0.01); ds.bezierCurveTo(0.09, -0.12, -0.09, -0.12, -0.09, -0.01); ds.bezierCurveTo(-0.09, 0.05, -0.055, 0.1, 0, 0.19); for (const r of [0, Math.PI]) { const k = new THREE.Group(), o = new THREE.Mesh(new THREE.ExtrudeGeometry(ds, { depth: 0.012, bevelEnabled: false }), fill); o.position.set(0, 0.37, 0.65); o.userData.free = true; k.add(o); k.rotation.y = r; k.userData.free = true; jar.add(k); }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20), new THREE.MeshBasicMaterial({ color: 0xfff6cf })); sun.userData.free = true; g.add(sun); weld(still);
  const C = [0xf08c00, 0xc8420c, 0xe23f60, 0x5c1f8c, 0xf0b400].map((c) => new THREE.Color(c));
  const move = (t) => { const k = (t / 3.2) % 5, i = Math.floor(k), f = Math.min(1, Math.max(0, (k - i - 0.72) / 0.28)); fill.color.copy(C[i]).lerp(C[(i + 1) % 5], f); fill.emissive.copy(fill.color); const x = Math.sin(t * 0.42 + 0.5); sun.position.set(x * 0.62, 0.5 - x * x * 0.3, -0.72); fill.emissiveIntensity = 0.02 + 0.16 * (1 - Math.abs(x)); };
  move(0); g.scale.setScalar(0.98); const holder = new THREE.Group(); holder.add(g); holder.userData.move = move; return holder;
}

function sitarStrings() {
  // Phalashruti's card: a sitar lies on its back, turned to us. Its bowl holds the drink, the four strings tremble in turn, and the drink changes from grape to pomegranate, lime, mango and raw mango.
  const g = new THREE.Group(), lac = matte(0x7a2318, 0.4), dark = matte(0x4a120d, 0.5), bone = matte(0xfff6e0, 0.6), brass = new THREE.MeshStandardMaterial({ color: 0xe0a83c, roughness: 0.3, metalness: 0.5 }), still = new THREE.Group(); g.add(still);
  const box = (m, w, h, d, x, y, z, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.z = rz; still.add(o); return o; }, cyl = (m, r1, r2, h, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 40), m); o.position.set(x, y, z); o.rotation.x = rx; still.add(o); return o; };
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.78, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), lac); bowl.rotation.x = -Math.PI / 2; bowl.scale.set(1, 1, 0.8); bowl.position.set(0, -0.72, 0); still.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.075, 14, 56), lac); rim.position.set(0, -0.72, 0.02); still.add(rim);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, o = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), bone); o.scale.set(1.5, 0.8, 0.6); o.position.set(Math.cos(a) * 0.73, -0.72 + Math.sin(a) * 0.73, 0.09); o.rotation.z = a + 0.9; still.add(o); }
  box(lac, 0.52, 1.75, 0.2, 0, 0.84, -0.02); box(bone, 0.025, 1.75, 0.22, -0.265, 0.84, -0.02); box(bone, 0.025, 1.75, 0.22, 0.265, 0.84, -0.02); box(dark, 0.52, 0.34, 0.22, 0, 1.6, -0.03); box(bone, 0.54, 0.045, 0.28, 0, 1.4, 0);
  for (let i = 0; i < 5; i++) box(brass, 0.56, 0.032, 0.05, 0, 1.16 - i * 0.235, 0.1); for (const [x, y] of [[-0.38, 1.52], [-0.38, 1.7], [0.38, 1.52], [0.38, 1.7]]) { box(dark, 0.2, 0.05, 0.05, x * 0.85, y, 0); const k = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), bone); k.scale.set(1.2, 0.8, 0.8); k.position.set(x * 1.18, y, 0); still.add(k); }
  box(bone, 0.5, 0.05, 0.12, 0, -0.5, 0.12); box(dark, 0.5, 0.05, 0.1, 0, -0.52, 0.05); weld(still);
  const C = [0x7a3a8c, 0xc9213f, 0xdfe06f, 0xf7a823, 0xa9b53a].map((c) => new THREE.Color(c)), juice = new THREE.MeshStandardMaterial({ color: 0x7a3a8c, roughness: 0.25 }), pane = new THREE.Mesh(new THREE.CircleGeometry(0.68, 48), matte(0xf3f8ee, 0.7)); pane.position.set(0, -0.72, 0.03); pane.userData.free = true; g.add(pane);
  const pool = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape()), juice); pool.position.set(0, -0.72, 0.045); pool.userData.free = true; g.add(pool);
  const wave = (t) => { const s = new THREE.Shape(), a0 = 0.12; for (let i = 0; i <= 14; i++) { const x = -0.675 + i / 14 * 1.35, y = 0.05 + Math.sin(x * 6 + t * 3) * 0.028; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.absarc(0, 0, 0.68, a0 - 0.05, -Math.PI - a0 + 0.05, true); s.closePath(); pool.geometry.dispose(); pool.geometry = new THREE.ShapeGeometry(s, 24); };
  const N = 18, str = [-0.18, -0.06, 0.06, 0.18].map((x, k) => { const p = new Float32Array((N + 1) * 3), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); const tube = new THREE.Group(); for (let i = 0; i < N; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 1.9 / N + 0.006, 6), brass); o.userData.free = true; tube.add(o); } tube.userData.free = true; g.add(tube); return { x, tube, k }; });
  const move = (t) => { const c = (t / 2.4) % 5, i = Math.floor(c), f = Math.min(1, Math.max(0, (c - i - 0.8) / 0.2)); juice.color.copy(C[i]).lerp(C[(i + 1) % 5], f); wave(t); str.forEach(({ x, tube, k }) => { const u = ((t / 2.4 - k * 0.25) % 1 + 1) % 1 * 2.4, a = 0.035 * Math.exp(-u * 2.2); tube.children.forEach((o, j) => { const m = (j + 0.5) / N; o.position.set(x + a * Math.sin(Math.PI * m) * Math.cos(u * 40), 1.4 - m * 1.9, 0.155); o.rotation.z = a * Math.PI * Math.cos(Math.PI * m) * Math.cos(u * 40) * 0.5; }); }); };
  move(0); g.scale.setScalar(0.74); g.rotation.z = -0.62; g.position.set(-0.06, -0.12, 0); const holder = new THREE.Group(); holder.add(g); holder.userData.move = move; return holder;
}

function zeroMilePillar() {
  // Unmesha's card: the sandstone Zero Mile pillar of Nagpur on its six-sided base, and beside it a clear glass on a red popper. Popped jowar leaps up the glass to the 15 mark, then sinks and starts again.
  const g = new THREE.Group(), still = new THREE.Group(); g.add(still); const S = [0xc98a48, 0xbd7d3c, 0xd1965a, 0xb97636].map((c) => matte(c, 0.85)), red = matte(0xe8401c, 0.45), black = matte(0x201a22, 0.5), blue = matte(0x2450c8, 0.5), white = matte(0xffffff, 0.6), gold = matte(0xffb81c, 0.5);
  const put = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; still.add(o); return o; };
  const n = 11, H = 2.02, r = (k) => 0.3 - 0.11 * k; for (let i = 0; i < n; i++) put(new THREE.CylinderGeometry(r((i + 1) / n), r(i / n), H / n - 0.008, 4), S[(i * 3) % 4], 0.42, -0.86 + (i + 0.5) * H / n, 0, Math.PI / 4);
  put(new THREE.CylinderGeometry(0.44, 0.5, 0.2, 6), S[2], 0.42, -0.96, 0, Math.PI / 6); put(new THREE.CylinderGeometry(1.2, 1.2, 0.06, 56), matte(0xdd9a3e, 0.9), 0, -1.09, 0);
  put(new THREE.CylinderGeometry(0.36, 0.38, 0.2, 40), red, -0.46, -0.96, 0); put(new THREE.CylinderGeometry(0.37, 0.37, 0.04, 40), black, -0.46, -0.84, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, f = put(new THREE.ConeGeometry(0.035, 0.11, 8), gold, -0.46 + Math.cos(a) * 0.372, -0.965, Math.sin(a) * 0.372); f.scale.z = 0.5; }
  for (let k = 1; k <= 6; k++) put(new THREE.BoxGeometry(0.17, 0.085, 0.1), k === 3 ? gold : white, 0.07, -0.8 + k * 0.31, 0), put(new THREE.BoxGeometry(0.3, 0.014, 0.014), blue, 0.05, -0.8 + k * 0.31, 0);
  weld(still);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.98, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })); glass.position.set(-0.46, 0.17, 0); glass.userData.free = true; glass.renderOrder = 2; g.add(glass); const lip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.016, 10, 48), white); lip.rotation.x = Math.PI / 2; lip.position.set(-0.46, 1.16, 0); lip.userData.free = true; g.add(lip);
  // one popped grain is five small balls; all of them together are one draw
  const N = 120, pop = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.046, 1), matte(0xfffaf0, 0.9), N * 5); pop.userData.free = true; pop.frustumCulled = false; g.add(pop); const M4 = new THREE.Matrix4(), P = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 0.215; P.push([Math.cos(a) * d, 0.05 + (i + rnd() * 3) / (N + 2) * 0.9, Math.sin(a) * d, rnd() * 6.28]); }
  const move = (t) => { const u = t % 7.5; for (let i = 0; i < N; i++) { const p = P[i], a = 3.4 + i / N * 2.6, sink = u < 2.6 ? 0 : Math.min(1, (u - 2.6) / 0.55) ** 2, q = u < 3.3 ? 1 : Math.max(0, Math.min(1, (u - a) / 0.4)), b = 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2, y = u < 3.3 ? p[1] - sink * 1.1 : p[1] * b, k = u < 3.3 ? (y < 0 ? 0 : 1) : Math.min(1, q * 1.6); for (let j = 0; j < 5; j++) { const c = j * 1.2566 + p[3] + q * 2, e = j ? 0.04 * k : 0; M4.makeScale(k || 1e-4, k || 1e-4, k || 1e-4); M4.setPosition(-0.46 + p[0] + Math.cos(c) * e, -0.82 + Math.max(0, y) + Math.sin(c) * e, p[2] + (j % 2 ? 0.02 : -0.02) * k); pop.setMatrixAt(i * 5 + j, M4); } } pop.instanceMatrix.needsUpdate = true; };
  move(0); g.scale.setScalar(0.93); g.position.set(0, 0.02, 0); const holder = new THREE.Group(); holder.add(g); holder.userData.move = move; holder.userData.tilt = 0.06; return holder;
}

function liftDoors() {
  // A hospital lift for the Chentha card: the steel doors shut, and open on another floor each time (red emergency, blue ward, pink baby room). A turned wooden doll stands inside.
  const g = new THREE.Group(), steel = std(0xd5dde0, { roughness: 0.42, metalness: 0.35 }), dark = matte(0x8b979c, 0.5), white = matte(0xf6f7f6, 0.7), black = matte(0x1a2023, 0.4), skin = matte(0xb9774a, 0.5), hair = matte(0x241712, 0.5), gold = matte(0xf0b93a, 0.5), amber = new THREE.MeshBasicMaterial({ color: 0xffb63d });
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const W = 1.5, H = 1.56, D = 0.95, Y = -1.08; // the opening and the depth of the room
  const shell = new THREE.Group(); g.add(shell);
  for (const s of [-1, 1]) box(shell, steel, 0.42, 2.3, 0.1, s * (W / 2 + 0.21), 0.02, 0.5); box(shell, steel, W, 0.64, 0.1, 0, 0.85, 0.5); box(shell, dark, W + 0.92, 0.1, D + 0.34, 0, Y - 0.08, 0.08); box(shell, dark, W + 0.92, 0.06, D + 0.3, 0, 1.2, 0.06);
  for (const s of [-1, 1]) { box(shell, steel, 0.05, 2.3, D + 0.12, s * (W / 2 + 0.395), 0.02, 0.02); box(shell, dark, 0.035, H + 0.02, 0.13, s * (W / 2 - 0.0), Y + H / 2, 0.5); } box(shell, steel, W + 0.84, 2.3, 0.05, 0, 0.02, -0.5);
  box(shell, dark, W + 0.04, 0.035, 0.13, 0, Y + H + 0.01, 0.5); box(shell, black, 0.44, 0.2, 0.03, 0, 0.82, 0.56); for (let i = 0; i < 6; i++) turned2(i); weld(shell);
  function turned2(i) { const k = [0xd8402f, 0xf7b722, 0x24775b, 0x2d62c4, 0xdd6089, 0xb9572a][i], o = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.03, 20), matte(k, 0.4)); o.rotation.x = Math.PI / 2; o.position.set(W / 2 + 0.21, -0.5 + i * 0.17, 0.56); shell.add(o); }
  const sign = [0, 1, 2].map((n) => { const s = new THREE.Group(); s.userData.free = true; const bar = (x, y, w, h) => box(s, amber, w, h, 0.01, x, 0.82 + y, 0.58); if (n === 0) { bar(-0.03, 0, 0.02, 0.12); bar(0, 0.05, 0.07, 0.02); bar(0, -0.05, 0.07, 0.02); bar(0.035, -0.025, 0.02, 0.06); bar(0.02, 0, 0.035, 0.02); } if (n === 1) { bar(0.03, 0, 0.02, 0.12); for (const y of [-0.05, 0, 0.05]) bar(0, y, 0.07, 0.02); } if (n === 2) { bar(0.03, 0, 0.02, 0.12); bar(-0.03, 0.03, 0.02, 0.06); bar(0, 0, 0.07, 0.02); } g.add(s); return s; });
  const doll = (p, c1, c2, x, z, s = 1) => { const b = new THREE.Group(), a = matte(c1, 0.5), c = matte(c2, 0.5); turned(b, a, [[0, 0], [0.15, 0], [0.16, 0.03], [0.105, 0.44], [0.125, 0.66], [0.1, 0.76], [0.035, 0.82], [0.035, 0.86]], 0, 28); turned(b, c, [[0.163, 0.035], [0.153, 0.1]], 0, 28); turned(b, c, [[0.118, 0.48], [0.119, 0.52]], 0, 28); ball(b, skin, [0, 0.94, 0], [0.095, 0.1, 0.095]); ball(b, hair, [0, 0.965, -0.018], [0.1, 0.095, 0.095]); ball(b, hair, [0, 0.95, -0.11], [0.045, 0.045, 0.04]); for (const q of [-1, 1]) { ball(b, black, [q * 0.034, 0.945, 0.089], [0.011, 0.014, 0.008]); rod(b, skin, [q * 0.115, 0.7, 0], [q * 0.12, 0.52, 0.09], 0.026, 0.022); } b.position.set(x, 0, z); b.scale.setScalar(s); p.add(b); };
  const bed = (p, c, x) => { const m = matte(c, 0.7); box(p, white, 0.44, 0.05, 0.62, x, 0.36, -0.12); box(p, m, 0.42, 0.08, 0.6, x, 0.42, -0.12); box(p, white, 0.36, 0.09, 0.36, x, 0.49, -0.04); box(p, white, 0.46, 0.34, 0.03, x, 0.44, -0.44); box(p, white, 0.46, 0.2, 0.03, x, 0.42, 0.2); for (const a of [-0.18, 0.18]) for (const b of [-0.38, 0.14]) rod(p, dark, [x + a, 0.03, b], [x + a, 0.36, b], 0.014); ball(p, skin, [x, 0.54, -0.3], [0.075, 0.07, 0.08]); ball(p, hair, [x, 0.555, -0.335], [0.078, 0.07, 0.07]); };
  const rooms = [[0xd8402f, 0xfdeee6], [0x2d62c4, 0xe8effb], [0xdd6089, 0xfff0f2]].map(([c, u], n) => {
    const p = new THREE.Group(); p.userData.free = true; p.position.y = Y - 0.02; const m = matte(c, 0.6), t = matte(u, 0.9); box(p, m, W + 0.02, 0.66, 0.02, 0, 0.33, -0.45); box(p, white, W + 0.02, 0.025, 0.024, 0, 0.67, -0.448); box(p, t, W + 0.02, 0.94, 0.02, 0, 1.15, -0.45); for (const s of [-1, 1]) { box(p, m, 0.02, 0.66, 0.9, s * W / 2, 0.33, 0); box(p, t, 0.02, 0.94, 0.9, s * W / 2, 1.15, 0); } box(p, matte(0xd9d5cf, 0.7), W, 0.02, 1.0, 0, 0, 0.03); box(p, white, W, 0.02, 0.9, 0, 1.6, 0);
    if (n === 0) { bed(p, c, 0.34); box(p, m, 0.7, 0.2, 0.03, 0, 1.3, -0.42); for (let i = 0; i < 5; i++) box(p, white, 0.07, 0.06, 0.02, -0.2 + i * 0.1, 1.3, -0.4); doll(p, 0x2e8a6b, 0xf0b93a, -0.32, 0.05); }
    if (n === 1) { bed(p, 0x8fb4ea, 0.34); box(p, matte(0xa9d2f5, 0.9), 0.5, 0.44, 0.02, -0.36, 1.06, -0.43); ball(p, matte(0x46805c, 0.9), [-0.36, 0.88, -0.42], [0.24, 0.16, 0.01]); for (const s of [-1, 1]) box(p, gold, 0.1, 0.6, 0.05, -0.36 + s * 0.29, 1.02, -0.41); doll(p, 0xc22f4e, 0xf0b93a, -0.26, 0.05); }
    if (n === 2) { box(p, white, 0.4, 0.03, 0.3, 0.3, 0.5, -0.05); box(p, gold, 0.34, 0.05, 0.26, 0.3, 0.54, -0.05); ball(p, matte(0xf7b722, 0.7), [0.28, 0.6, -0.05], [0.11, 0.055, 0.06]); ball(p, skin, [0.41, 0.61, -0.05], [0.045, 0.045, 0.045]); for (const a of [0.14, 0.46]) for (const b of [-0.17, 0.07]) rod(p, dark, [a, 0.02, b], [a, 0.5, b], 0.013); ball(p, gold, [0.4, 1.18, -0.43], [0.13, 0.13, 0.01]); for (let i = 0; i < 4; i++) ball(p, matte([0x5b8fd6, 0x7fa9e0][i % 2], 0.9), [-0.5 + i * 0.22, 0.72, -0.42 + i * 0.004], [0.17, 0.2, 0.01]); doll(p, 0xfbfcfd, 0xdd6089, -0.3, 0.05); }
    weld(p); g.add(p); return p;
  });
  const leaf = [-1, 1].map((s) => { const p = new THREE.Group(); p.userData.free = true; box(p, steel, W / 2 + 0.004, H, 0.03, s * W / 4, Y + H / 2 - 0.01, 0.452); box(p, dark, 0.09, 0.62, 0.034, s * W / 4, Y + 0.98, 0.452); g.add(p); return p; });
  const holder = new THREE.Group(); g.scale.setScalar(0.9); g.position.y = 0.08; holder.add(g); const ez = (x) => x * x * (3 - 2 * x);
  const move = (t) => { const k = (t + 1.6) / 4.6, n = Math.floor(k) % 3, u = (k - Math.floor(k)) * 4.6, o = u < 0.8 ? ez(u / 0.8) : u > 3.7 ? ez((4.6 - u) / 0.9) : 1; rooms.forEach((r, i) => { r.visible = i === n; sign[i].visible = i === n; }); leaf.forEach((l, i) => { l.scale.x = 1 - 0.9 * o; l.position.x = (i ? 1 : -1) * 0.9 * o * W / 2; }); };
  move(0); holder.userData.move = move; return holder;
}

function linedDoor() {
  // A white wall whose two doors swing open on a red room, for the Astar card. The doors are white outside and red inside, like a lined coat.
  const g = new THREE.Group(), white = matte(0xf4f3f0, 0.7), rim = matte(0xdddbd5, 0.8), red = matte(0xb4482f, 0.75), red2 = matte(0xc4583d, 0.7), deep = matte(0x7f3321, 0.8), sofaM = matte(0x8f331d, 0.85), oat = matte(0xeee2cf, 0.9), ochre = matte(0xd9952f, 0.85), teak = matte(0x7a4a28, 0.6), brass = matte(0xc39a4a, 0.35), leaf = matte(0x3f7040, 0.7), rug = matte(0xdcc9a8, 0.95);
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const W = 1.24, H = 1.86, Y = -1.0, D = 0.95, T = 0.12, still = new THREE.Group(); g.add(still);
  // wall with the opening, and the room behind it as a box
  const ww = 2.5, wh = 2.2; for (const s of [-1, 1]) box(still, white, (ww - W) / 2, wh, T, s * (ww + W) / 4, Y + wh / 2, 0); box(still, white, W, wh - H, T, 0, Y + H + (wh - H) / 2, 0);
  box(still, rim, ww + 0.06, 0.05, T + 0.5, 0, Y - 0.025, 0.19);
  const zb = -T / 2 - D; for (const s of [-1, 1]) { box(still, red, 0.03, H, D, s * (W / 2 + 0.015), Y + H / 2, -T / 2 - D / 2); box(still, white, 0.03, H + 0.06, D + 0.03, s * (W / 2 + 0.045), Y + H / 2, -T / 2 - D / 2 - 0.015); box(still, red2, 0.035, H, T + 0.02, s * (W / 2 - 0.012), Y + H / 2, 0); }
  box(still, red, W, H, 0.03, 0, Y + H / 2, zb - 0.015); box(still, white, W + 0.12, H + 0.06, 0.03, 0, Y + H / 2, zb - 0.045); box(still, red, W, 0.03, D, 0, Y + H - 0.015, -T / 2 - D / 2); box(still, white, W + 0.12, 0.03, D + 0.06, 0, Y + H + 0.015, -T / 2 - D / 2 - 0.03); box(still, deep, W, 0.03, D, 0, Y + 0.015, -T / 2 - D / 2); box(still, red2, W, 0.035, T + 0.02, 0, Y + H - 0.017, 0);
  // the room: rug, sofa, cushions, picture, table, lamp, plant
  box(still, rug, 0.98, 0.012, 0.56, 0, Y + 0.036, zb + 0.55); { const z = zb + 0.22; box(still, sofaM, 0.94, 0.16, 0.34, 0, Y + 0.16, z); box(still, sofaM, 0.94, 0.34, 0.1, 0, Y + 0.32, z - 0.13); for (const s of [-1, 1]) box(still, sofaM, 0.08, 0.28, 0.34, s * 0.46, Y + 0.2, z); for (const [x, m, r] of [[-0.3, oat, 0.12], [-0.12, ochre, -0.12], [0.29, deep, -0.1]]) { const o = box(still, m, 0.19, 0.19, 0.06, x, Y + 0.35, z - 0.02); o.rotation.z = r; o.rotation.x = -0.2; } }
  rod(still, teak, [0, Y + 0.17, zb + 0.6], [0, Y + 0.195, zb + 0.6], 0.2, 0.2, 28); for (const a of [0.5, 2.6, 4.7]) rod(still, teak, [Math.cos(a) * 0.13, Y + 0.18, zb + 0.6 + Math.sin(a) * 0.13], [Math.cos(a) * 0.16, Y + 0.03, zb + 0.6 + Math.sin(a) * 0.16], 0.012, 0.012, 8);
  for (const [x, z] of [[-0.04, 0], [0.04, 0.01], [0, 0.05]]) ball(still, ochre, [x, Y + 0.225, zb + 0.6 + z], [0.03, 0.03, 0.03]);
  box(still, teak, 0.52, 0.38, 0.02, 0, Y + 1.12, zb + 0.012); box(still, oat, 0.48, 0.34, 0.02, 0, Y + 1.12, zb + 0.017); rod(still, red, [-0.08, Y + 1.15, zb + 0.02], [-0.08, Y + 1.15, zb + 0.032], 0.09, 0.09, 28); box(still, ochre, 0.15, 0.13, 0.02, 0.09, Y + 1.11, zb + 0.02); box(still, deep, 0.48, 0.09, 0.02, 0, Y + 0.995, zb + 0.021);
  rod(still, brass, [0.53, Y + 0.03, zb + 0.16], [0.53, Y + 0.84, zb + 0.16], 0.01, 0.01, 8); rod(still, oat, [0.53, Y + 0.8, zb + 0.16], [0.53, Y + 0.98, zb + 0.16], 0.085, 0.055, 20);
  rod(still, oat, [-0.52, Y + 0.03, zb + 0.6], [-0.52, Y + 0.17, zb + 0.6], 0.055, 0.075, 18); for (let i = 0; i < 9; i++) { const a = i * 2.4, h = 0.28 + i * 0.045; ball(still, leaf, [-0.52 + Math.cos(a) * 0.06, Y + h, zb + 0.6 + Math.sin(a) * 0.06], [0.035, 0.075, 0.014], Math.cos(a) * 0.7, a); }
  weld(still);
  // the doors: white outside, red inside
  const doors = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * W / 2, Y, T / 2 + 0.01); p.userData.free = true; g.add(p); const w = W / 2 - 0.006, c = -s * w / 2; box(p, white, w, H - 0.03, 0.028, c, H / 2 + 0.005, 0.016); box(p, red2, w - 0.012, H - 0.042, 0.012, c, H / 2 + 0.005, 0.0); for (const [y, h] of [[0.46, 0.66], [1.32, 0.86]]) { box(p, red, w - 0.16, h, 0.012, c, y, -0.004); box(p, rim, w - 0.16, h, 0.012, c, y, 0.026); } box(p, brass, 0.022, 0.13, 0.075, -s * (w - 0.05), 0.92, 0.012); weld(p); return [p, s]; });
  const e = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const pose = (t) => { const c = t % 8, k = c < 4.6 ? 1 : c < 5.8 ? 1 - e((c - 4.6) / 1.2) : e((c - 6.3) / 1.4); doors.forEach(([p, s]) => { p.rotation.y = s * (0.02 + k * 2.05); }); };
  g.scale.setScalar(0.98); g.position.y = 0.06; const holder = new THREE.Group(); holder.add(g); holder.userData.tilt = 0.12; pose(0); holder.userData.move = pose; return holder;
}

function planRoom() {
  // An interior design plan that stands up into a room: walls, sofa, bookcase and lamp grow out of the drawing and settle back, for the Guniya card.
  const g = new THREE.Group(), ink = matte(0x16211c, 0.7), mauve = matte(0xb7989f, 0.85), floorM = matte(0xc3b6ab, 0.8), back = matte(0x8a6b74, 0.85), green = matte(0x1f4d3d, 0.7), green2 = matte(0x2c6350, 0.7), rust = matte(0xcf5a33, 0.7), wood = matte(0x6f4531, 0.6), brass = matte(0xc39a4a, 0.35), white = matte(0xf6f2ec, 0.6), rug = matte(0xefe6dc, 0.9), leaf = matte(0x4d7450, 0.7), sky = matte(0xa9cfe2, 0.4), W = 2.5, D = 1.7, H = 1.42;
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const Y = -0.72; box(g, ink, W + 0.16, 0.1, D + 0.16, 0, Y - 0.05, 0); box(g, floorM, W, 0.02, D, 0, Y + 0.005, 0); box(g, rug, 1.3, 0.014, 0.86, 0.06, Y + 0.022, 0.12); box(g, green, 1.18, 0.004, 0.04, 0.06, Y + 0.031, -0.24); box(g, green, 1.18, 0.004, 0.04, 0.06, Y + 0.031, 0.48);
  const up = (z) => { const p = new THREE.Group(); p.position.set(0, Y + 0.012, 0); p.userData.free = true; g.add(p); p.userData.lag = z; return p; };
  const wall = up(0), side = up(0.06), sofa = up(0.22), shelf = up(0.14), lamp = up(0.3), table = up(0.36), chair = up(0.42);
  // back wall with a window hole, seen from both sides
  const wx = -0.82, ww = 0.52, wy = 0.52, wh = 0.62; for (const [m, z, t] of [[back, -D / 2 - 0.05, 0.05], [mauve, -D / 2 - 0.01, 0.04]]) { box(wall, m, W / 2 + wx - ww / 2, H, t, (-W / 2 + wx - ww / 2) / 2, H / 2, z); box(wall, m, W / 2 - wx - ww / 2, H, t, (W / 2 + wx + ww / 2) / 2, H / 2, z); box(wall, m, ww, wy, t, wx, wy / 2, z); box(wall, m, ww, H - wy - wh, t, wx, H - (H - wy - wh) / 2, z); }
  box(wall, sky, ww, wh, 0.02, wx, wy + wh / 2, -D / 2 - 0.03); for (const x of [-ww / 2, 0, ww / 2]) box(wall, white, 0.035, wh + 0.04, 0.08, wx + x, wy + wh / 2, -D / 2 - 0.02); for (const y of [0, wh]) box(wall, white, ww + 0.06, 0.035, 0.09, wx, wy + y, -D / 2 - 0.02);
  for (const [x, a, b] of [[0.0, rust, brass], [0.36, green, rust]]) { box(wall, wood, 0.28, 0.36, 0.03, x, 0.98, -D / 2 + 0.02); box(wall, white, 0.24, 0.32, 0.03, x, 0.98, -D / 2 + 0.026); box(wall, a, 0.11, 0.16, 0.03, x - 0.03, 0.94, -D / 2 + 0.031); ball(wall, b, [x + 0.05, 1.07, -D / 2 + 0.04], [0.045, 0.045, 0.012]); }
  box(side, back, 0.05, H, D, -W / 2 - 0.05, H / 2, 0); box(side, mauve, 0.04, H, D, -W / 2 - 0.01, H / 2, 0);
  // sofa, bookcase, lamp, table, armchair
  { const z = -0.52; box(sofa, green, 0.98, 0.2, 0.36, 0.06, 0.16, z); box(sofa, green, 0.98, 0.42, 0.12, 0.06, 0.24, z - 0.17); for (const s of [-1, 1]) { box(sofa, green, 0.1, 0.32, 0.38, 0.06 + s * 0.52, 0.19, z); box(sofa, wood, 0.03, 0.07, 0.03, 0.06 + s * 0.48, 0.035, z + 0.14); } for (const x of [-0.31, 0, 0.31]) box(sofa, green2, 0.29, 0.07, 0.3, 0.06 + x, 0.29, z + 0.02); for (const [x, m, r] of [[-0.3, rust, 0.12], [-0.12, white, -0.1], [0.38, rust, -0.12]]) { const o = box(sofa, m, 0.19, 0.19, 0.07, x + 0.02, 0.42, z - 0.05); o.rotation.z = r; o.rotation.x = -0.2; } }
  { const x = 0.98, z = -0.7; box(shelf, wood, 0.46, 1.2, 0.03, x, 0.6, z - 0.1); for (const s of [-1, 1]) box(shelf, wood, 0.03, 1.2, 0.22, x + s * 0.23, 0.6, z); for (let i = 0; i < 6; i++) box(shelf, wood, 0.46, 0.025, 0.22, x, 0.02 + i * 0.235, z); box(shelf, wood, 0.44, 0.22, 0.2, x, 0.13, z + 0.005); const cs = [rust, green, white, brass, green2]; for (let r = 1; r < 5; r++) for (let i = 0; i < 6; i++) { if ((r * 5 + i) % 7 === 3) continue; const h = 0.12 + ((i * 7 + r * 3) % 4) * 0.02; box(shelf, cs[(i * 2 + r) % 5], 0.05, h, 0.13, x - 0.175 + i * 0.066, 0.035 + r * 0.235 + h / 2, z + 0.01); } }
  { const x = -0.66, z = -0.55; rod(lamp, brass, [x, 0, z], [x, 0.03, z], 0.1, 0.1, 20); rod(lamp, brass, [x, 0, z], [x, 0.72, z], 0.014, 0.014, 8); rod(lamp, white, [x, 0.7, z], [x, 0.9, z], 0.15, 0.09, 24); }
  { box(table, wood, 0.56, 0.035, 0.3, 0.06, 0.2, 0.08); for (const s of [-1, 1]) for (const q of [-1, 1]) box(table, wood, 0.03, 0.19, 0.03, 0.06 + s * 0.24, 0.095, 0.08 + q * 0.11); rod(table, brass, [0.16, 0.21, 0.08], [0.16, 0.31, 0.08], 0.03, 0.02, 14); for (let i = 0; i < 5; i++) { const a = i * 1.26; ball(table, leaf, [0.16 + Math.cos(a) * 0.05, 0.37 + (i % 2) * 0.05, 0.08 + Math.sin(a) * 0.05], [0.035, 0.065, 0.02], 0, a); } box(table, rust, 0.14, 0.02, 0.1, -0.08, 0.228, 0.08); }
  { const p = new THREE.Group(); p.position.set(0.86, 0, 0.3); p.rotation.y = -0.5; chair.add(p); box(p, rust, 0.32, 0.08, 0.32, 0, 0.2, 0); const b = box(p, rust, 0.07, 0.34, 0.32, 0.17, 0.36, 0); b.rotation.z = -0.22; for (const s of [-1, 1]) { box(p, wood, 0.3, 0.025, 0.03, -0.01, 0.32, s * 0.17); for (const x of [-0.13, 0.14]) box(p, wood, 0.03, 0.32, 0.03, x, 0.16, s * 0.17); } }
  const parts = [wall, side, sofa, shelf, lamp, table, chair]; parts.forEach((p) => weld(p)); g.scale.setScalar(0.96); g.position.y = 0.16; const holder = new THREE.Group(); holder.add(g); holder.userData.tilt = 0.3;
  const s = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const pose = (t) => { const c = t % 7.5; parts.forEach((p) => { const l = p.userData.lag, k = c < 4.2 ? 1 : c < 5.4 ? 1 - s((c - 4.2 - (0.42 - l) * 0.6) / 0.8) : s((c - 5.7 - l) / 0.9); p.scale.y = Math.max(0.012, k); }); };
  pose(0); holder.userData.move = pose; return holder;
}

function kitchenPantry() {
  // A painted kitchen cupboard whose mesh doors swing while a pack hops on its shelf, for the Beejbani food products card.
  const g = new THREE.Group(), mint = matte(0xa6dcc8, 0.6), dark = matte(0x0e3d36, 0.85), ink = matte(0x1b0f24, 0.5), gold = matte(0xffc60a, 0.4), red = matte(0xc1121f, 0.5), leaf = matte(0x0b6e48, 0.6), oil = matte(0xeda412, 0.3), amber = matte(0xb8631b, 0.3), blue = matte(0x2a35b8, 0.5), W = 1.86, H = 2.06, D = 0.62;
  const box = (p, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
  const paint = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; f(c); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  box(g, dark, W, H, 0.04, 0, 0.06, -D / 2); for (const s of [-1, 1]) box(g, mint, 0.09, H, D, s * W / 2, 0.06, 0); for (const y of [H / 2 + 0.06, 0.2, -0.62, -H / 2 + 0.06]) box(g, mint, W + 0.08, 0.08, D, 0, y, 0);
  box(g, mint, W + 0.24, 0.1, D + 0.12, 0, H / 2 + 0.14, 0); box(g, mint, W + 0.04, 0.36, D - 0.04, 0, -0.8, 0); for (const x of [-1, 0, 1]) { box(g, ink, 0.56, 0.27, 0.02, x * 0.62, -0.8, D / 2 - 0.02); box(g, mint, 0.52, 0.23, 0.03, x * 0.62, -0.8, D / 2 - 0.005); ball(g, gold, [x * 0.62, -0.79, D / 2 + 0.03], [0.045, 0.045, 0.035]); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, ink, 0.12, 0.16, 0.12, x * (W / 2 - 0.05), -H / 2 - 0.02, z * (D / 2 - 0.07));
  for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.13, 4), i % 2 ? gold : red); o.rotation.x = Math.PI; o.position.set(-0.84 + i * 0.21, H / 2 - 0.05, D / 2 - 0.03); o.scale.z = 0.3; g.add(o); }
  const label = (bg, band, k) => new THREE.MeshStandardMaterial({ roughness: 0.6, map: paint(256, 256, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 256, 256); c.fillStyle = band; c.fillRect(0, 206, 256, 50); c.fillStyle = '#c1121f'; c.fillRect(48, 22, 160, 20); c.strokeStyle = '#1b0f24'; c.lineWidth = 9;
    const el = (x, y, a, b, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); c.stroke(); };
    if (k === 'fish') { for (const [y, f, s] of [[92, '#ee3524', 1], [158, '#1ea55b', -1]]) { c.fillStyle = '#ff8420'; c.beginPath(); c.moveTo(128 - s * 44, y); c.lineTo(128 - s * 96, y - 26); c.lineTo(128 - s * 96, y + 26); c.closePath(); c.fill(); c.stroke(); el(140, y, 66, 27, f); el(128 + s * 46, y - 4, 8, 8, '#fffaf2'); } }
    if (k === 'bird') for (const s of [-1, 1]) { el(128 + s * 52, 142, 30, 48, '#1ea55b', s * 0.2); el(128 + s * 48, 86, 24, 23, '#1ea55b'); el(128 + s * 50, 84, 7, 7, '#fffaf2'); el(128 + s * 56, 146, 13, 28, '#ffc60a', s * 0.2); }
    if (k === 'tail') { for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); el(128 + Math.cos(a) * 74, 182 + Math.sin(a) * 92, 19, 34, i % 2 ? '#1ea55b' : '#0b6e48', a + Math.PI / 2); el(128 + Math.cos(a) * 82, 182 + Math.sin(a) * 102, 7, 9, '#5668f2'); } el(128, 152, 17, 46, '#5668f2'); }
    if (k === 'shell') { el(128, 172, 82, 74, '#ffc60a'); c.fillStyle = bg; c.fillRect(30, 178, 196, 28); el(128, 162, 50, 40, '#fffaf2'); el(38, 142, 24, 18, '#1ea55b'); for (const x of [108, 148]) el(x, 164, 15, 15, '#f3b54a'); c.fillStyle = band; c.fillRect(0, 206, 256, 50); } }) });
  const front = (p, m, w, h, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(0, y, z); o.userData.free = true; p.add(o); };
  const stand = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0.04); g.add(p); return p; }, up = 0.24, dn = -0.58, packs = [];
  const bottle = (x, y, r, h, m, cap, l) => { const p = stand(x, y); turned(p, m, [[0, 0], [r, 0], [r, h * 0.58], [r * 0.45, h * 0.78], [r * 0.4, h * 0.88], [0, h * 0.88]], 0, 30); rod(p, cap, [0, h * 0.87, 0], [0, h, 0], r * 0.5, r * 0.5, 18); const o = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.46, 30, 1, true, -0.95, 1.9), l); o.position.y = h * 0.3; o.userData.free = true; p.add(o); packs.push(p); return p; };
  bottle(-0.6, up, 0.2, 0.76, oil, leaf, label('#fff6df', '#0b6e48', 'bird')); bottle(0, up, 0.22, 0.62, amber, red, label('#c9eee4', '#c1121f', 'bird'));
  { const p = stand(0.59, up); box(p, gold, 0.44, 0.58, 0.13, 0, 0.29, 0); box(p, red, 0.46, 0.04, 0.05, 0, 0.6, 0); front(p, label('#ffc60a', '#c1121f', 'fish'), 0.42, 0.54, 0.29, 0.07); packs.push(p); }
  { const p = stand(-0.6, dn); rod(p, amber, [0, 0, 0], [0, 0.44, 0], 0.21, 0.21, 30); rod(p, blue, [0, 0.43, 0], [0, 0.54, 0], 0.215, 0.215, 30); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.214, 0.36, 30, 1, true, -1, 2), label('#d8deff', '#2a35b8', 'tail')); o.position.y = 0.21; o.userData.free = true; p.add(o); packs.push(p); }
  { const p = stand(0.02, dn); box(p, matte(0xffcfe0, 0.6), 0.5, 0.38, 0.34, 0, 0.19, 0); box(p, red, 0.54, 0.11, 0.38, 0, 0.43, 0); front(p, label('#ffcfe0', '#0b6e48', 'shell'), 0.48, 0.36, 0.19, 0.175); packs.push(p); }
  { const p = stand(0.61, dn); for (const [x, y, z] of [[-0.12, 0.1, 0.06], [0.12, 0.1, 0.06], [0, 0.1, -0.12], [0, 0.27, 0]]) ball(p, matte(0xf3b54a, 0.8), [x, y, z], [0.12, 0.12, 0.12]); packs.push(p); }
  const net = paint(256, 512, (c) => { c.strokeStyle = '#1b0f24'; c.lineWidth = 6; c.beginPath(); for (let i = -512; i < 768; i += 40) { c.moveTo(i, 0); c.lineTo(i + 512, 512); c.moveTo(i + 512, 0); c.lineTo(i, 512); } c.stroke(); }), netM = new THREE.MeshStandardMaterial({ map: net, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6 });
  const dw = W / 2 + 0.02, dh = 1.62, doors = [-1, 1].map((s) => { const d = new THREE.Group(); d.position.set(s * (W / 2 + 0.03), 0.24, D / 2 + 0.03); g.add(d); for (const x of [0.05, dw - 0.05]) box(d, mint, 0.1, dh, 0.05, -s * x, 0, 0); for (const y of [-1, 1]) box(d, mint, dw, 0.1, 0.05, -s * dw / 2, y * (dh / 2 - 0.05), 0); const o = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.16, dh - 0.16), netM); o.position.x = -s * dw / 2; o.userData.free = true; d.add(o); ball(d, gold, [-s * (dw - 0.05), 0, 0.045], [0.045, 0.045, 0.045]); return d; });
  weld(g); g.scale.setScalar(0.94); g.position.y = -0.03; const holder = new THREE.Group(); holder.add(g); holder.userData.tilt = 0.08;
  const base = packs.map((p) => p.position.y), pose = (t) => { const a = 1.95 - 1.45 * Math.max(0, Math.cos(t * 0.7 + Math.PI)) ** 2; doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * a; }); packs.forEach((p, i) => { const q = ((t * 0.55 - i * 0.42) % 2.6 + 2.6) % 2.6, h = t && q < 0.34 ? Math.sin(q / 0.34 * Math.PI) : 0; p.position.y = base[i] + h * 0.12; p.rotation.z = h * 0.16 * (i % 2 ? 1 : -1); }); };
  pose(0); holder.userData.move = pose; return holder;
}

function oilPour() {
  // A mustard oil bottle tipped over a glass funnel; the oil runs down a coil of glass pipe and drips into a little kadhai, for the Peelabad mustard oil card.
  const g = new THREE.Group(), oil = matte(0xf09a00, 0.5, { toneMapped: false }), pale = matte(0xffd03a, 0.5, { toneMapped: false }), dark = matte(0x3a1238, 0.55), red = matte(0xe23a24, 0.45), steel = matte(0xdfe7ea, 0.3), iron = matte(0x2a2730, 0.45), rim = matte(0x4b4554, 0.4);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xfff1c8, roughness: 0.12, transparent: true, opacity: 0.1, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }), clear = (e) => { e.userData.free = true; e.renderOrder = 2; return e; };
  // the bottle, built standing with its mouth at the origin, then tipped
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#3a1238'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#ffb70a'; c.fillRect(0, 10, 1024, 10); c.fillStyle = '#e23a24'; c.fillRect(0, 206, 1024, 50); c.fillStyle = '#ffd95c'; c.font = '800 112px "Baloo 2", Poppins, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [256, 768]) c.fillText('PEELABAD', x, 118, 440);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const b = new THREE.Group(), H = 1.12; turned(b, oil, [[0, -H + 0.03], [0.27, -H + 0.03], [0.285, -H + 0.07], [0.285, -0.55], [0.24, -0.4], [0.1, -0.22], [0.075, -0.16], [0.075, -0.02], [0, -0.02]]); clear(turned(b, glass, [[0, -H], [0.29, -H], [0.315, -H + 0.05], [0.315, -0.55], [0.265, -0.38], [0.115, -0.2], [0.095, -0.15], [0.095, 0], [0.12, 0]]));
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55 })); lab.position.y = -0.77; lab.rotation.y = Math.PI / 2; lab.userData.free = true; b.add(lab); b.position.set(-0.5, 0.78, 0); b.rotation.z = 1.98;
  // funnel, coil and spout
  const fx = -0.5; clear(turned(g, glass, [[0.34, 0.5], [0.07, 0.2], [0.07, 0.02]])).position.x = fx; turned(g, oil, [[0, 0.36], [0.2, 0.36], [0.055, 0.19], [0.055, 0.02], [0, 0.02]]).position.x = fx; turned(g, steel, [[0.33, 0.49], [0.355, 0.5], [0.33, 0.51]]).position.x = fx;
  const pts = [[fx, 0.1, 0], [fx, 0, 0]], N = 60; for (let i = 0; i <= N; i++) { const a = Math.PI + i / N * Math.PI * 5; pts.push([Math.cos(a) * 0.5, -0.1 - i / N * 0.5, Math.sin(a) * 0.5]); } pts.push([0.52, -0.66, 0.06], [0.52, -0.72, 0.06]);
  const curve = new THREE.CatmullRomCurve3(pts.map(V3)); g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.05, 10), oil)); g.add(clear(new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.075, 12), glass)));
  for (const y of [-0.28, -0.48]) for (const s of [-1, 1]) rod(g, steel, [0, y - 0.02, s * 0.44], [0, y - 0.02, s * 0.6], 0.012); rod(g, steel, [0, -1.12, -0.6], [0, -0.2, -0.6], 0.02); rod(g, steel, [0, -1.12, 0.6], [0, -0.2, 0.6], 0.02); rod(g, dark, [0, -1.16, 0], [0, -1.1, 0], 1.02, 1.02, 48);
  // kadhai under the spout
  const k = new THREE.Group(); turned(k, iron, [[0, 0], [0.12, 0.005], [0.24, 0.06], [0.33, 0.17], [0.36, 0.25], [0.335, 0.25], [0.3, 0.17], [0, 0.14]]); turned(k, rim, [[0.335, 0.245], [0.365, 0.25], [0.335, 0.262]]); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 18), rim); h.position.set(0, 0.22, s * 0.38); h.rotation.x = Math.PI / 2; k.add(h); } k.position.set(0.52, -1.1, 0.06); k.scale.setScalar(1.05); const top = turned(k, pale, [[0, 0.2], [0.31, 0.2]]); top.material.side = THREE.DoubleSide; g.add(weld(k));
  // moving parts: the stream, bubbles in the pipe and drops
  const mv = new THREE.Group(), st = rod(mv, oil, [fx, 0.36, 0], [fx, 0.8, 0], 0.03, 0.045, 14), bub = [], drops = []; for (let i = 0; i < 9; i++) bub.push(ball(mv, pale, [0, 0, 0], [0.056, 0.056, 0.056])); for (let i = 0; i < 2; i++) drops.push(ball(mv, oil, [0.52, -0.8, 0.06], [0.032, 0.05, 0.032]));
  const holder = new THREE.Group(); holder.add(weld(g), weld(b), mv); holder.scale.setScalar(0.88); holder.position.set(-0.06, -0.14, 0); holder.userData.tilt = 0.14;
  const at = new THREE.Vector3(), run = (t) => { bub.forEach((e, i) => { curve.getPointAt((i / 9 + t * 0.07) % 1, at); e.position.copy(at); }); drops.forEach((e, i) => { const q = (t * 1.1 + i / 2 + 0.3) % 1; e.position.y = -0.74 - q * q * 0.16; }); const w = 1 + Math.sin(t * 5) * 0.1; st.scale.x = st.scale.z = w; b.rotation.z = 1.98 + Math.sin(t * 0.9) * 0.03; };
  run(0); holder.userData.move = run;
  return holder;
}

function sandCrab() {
  // The red crab from the sand letters game, waving on a round of beach with letter blocks and a shell, for the kids' game card.
  const g = new THREE.Group(), red = matte(0xf02c12, 0.5), deep = matte(0xc02010, 0.5), belly = matte(0xffb08a, 0.6), white = matte(0xffffff, 0.25), black = matte(0x15122b, 0.2), sand = matte(0xf2cf92, 0.95), wet = matte(0xd9a968, 0.95), shell = matte(0xfffaf0, 0.35), B = -1.0;
  turned(g, wet, [[0.001, B - 0.14], [1.2, B - 0.14], [1.3, B - 0.06], [1.24, B], [0.001, B]], 0, 48); turned(g, sand, [[0.001, B + 0.03], [0.8, B + 0.02], [1.16, B - 0.01]], 0, 48);
  // letter blocks behind and beside it
  const block = (ch, col, x, z, s, turn) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = col; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff'; c.fillRect(14, 14, 100, 100); c.fillStyle = '#1d1a3a'; c.font = '700 84px "Baloo Tammudu 2", "Noto Sans Telugu", "Baloo 2", "Noto Sans Devanagari", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(ch); c.fillText(ch, 64, 64 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const e = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), matte(0xffffff, 0.55, { map: tx })); e.position.set(x, B + s / 2 + 0.02, z); e.rotation.y = turn; g.add(e); return e;
  };
  block('A', '#1f9fff', -0.62, -0.42, 0.62, 0.3); block('3', '#ffb31a', 0.64, -0.46, 0.62, -0.25); block('B', '#e8125f', 0.02, -0.55, 0.62, 0.05).position.y += 0.6;
  for (const [x, z, a] of [[-0.85, 0.42, 0.6], [0.92, 0.4, -0.5], [0.72, 0.68, 1.1]]) { const e = ball(g, shell, [x, B + 0.06, z], [0.13, 0.08, 0.09]); e.rotation.y = a; const q = ball(g, deep, [x, B + 0.13, z], [0.09, 0.016, 0.014]); q.rotation.y = a; }
  // the crab
  const crab = new THREE.Group(), body = new THREE.Group(), claws = []; ball(body, red, [0, 0.36, 0], [0.56, 0.32, 0.4]); ball(body, belly, [0, 0.29, 0.1], [0.42, 0.22, 0.34]);
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 20, 2.5), black); grin.position.set(0, 0.42, 0.42); grin.rotation.z = Math.PI + 0.32; body.add(grin);
  for (const s of [-1, 1]) {
    rod(body, red, [s * 0.17, 0.58, 0.12], [s * 0.2, 0.86, 0.17], 0.045); ball(body, white, [s * 0.21, 0.94, 0.18], [0.15, 0.15, 0.15]); ball(body, black, [s * 0.2, 0.95, 0.3], [0.075, 0.08, 0.05]);
    const c = new THREE.Group(); rod(c, red, [0, 0, 0], [s * 0.28, 0.2, 0.1], 0.08); ball(c, red, [s * 0.38, 0.36, 0.12], [0.2, 0.22, 0.13]); const f = new THREE.ConeGeometry(0.1, 0.32, 12); for (const [x, m, r] of [[0.3, red, 0.3], [0.5, deep, -0.35]]) { const e = new THREE.Mesh(f, m); e.position.set(s * x, 0.62, 0.12); e.rotation.z = s * r; c.add(e); }
    c.position.set(s * 0.48, 0.36, 0.14); claws.push(c);
    for (let i = 0; i < 3; i++) { const z = 0.18 - i * 0.2; rod(body, red, [s * 0.42, 0.28, z], [s * 0.74, 0.38, z * 1.6], 0.05); rod(body, deep, [s * 0.74, 0.38, z * 1.6], [s * 0.9, 0.02, z * 2.1], 0.045, 0.02); }
  }
  crab.add(weld(body)); claws.forEach((c) => crab.add(weld(c))); crab.position.set(0, B + 0.03, 0.42); crab.scale.setScalar(0.98);
  const holder = new THREE.Group(); holder.add(weld(g), crab); holder.scale.setScalar(0.88); holder.position.y = 0.2; holder.userData.tilt = 0.24;
  const run = (t) => { claws.forEach((c, i) => { c.rotation.z = (i ? 1 : -1) * 0.12 * (1 - Math.cos(t * 5 + i * 1.6)); }); crab.position.y = B + 0.03 + 0.05 * Math.abs(Math.sin(t * 2.5)); crab.rotation.z = 0.05 * Math.sin(t * 2.5); };
  run(0); holder.userData.move = run;
  return holder;
}

function hotelBell() {
  // A brass reception bell with a key card beside it, for the hotel site card.
  const g = new THREE.Group();
  const brass = std(0xd4a24c, { metalness: 1, roughness: 0.22 });
  const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const base = new THREE.Mesh(lathe([[0.001, 0], [0.62, 0], [0.64, 0.05], [0.62, 0.14], [0.46, 0.17], [0.001, 0.17]]), std(0x2b2622, { roughness: 0.4 }));
  const dome = new THREE.Mesh(lathe([[0.5, 0], [0.49, 0.1], [0.45, 0.25], [0.35, 0.4], [0.2, 0.49], [0.001, 0.52]]), brass);
  dome.position.y = 0.17;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), brass);
  stem.position.y = 0.74;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 12), brass);
  knob.position.y = 0.83;
  g.add(base, dome, stem, knob);
  const card = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.4, 0.03, 2, 0.02), std(0xb9532f, { roughness: 0.35 }));
  card.position.set(0.62, 0.22, 0.25); card.rotation.set(-0.25, -0.5, 0.12);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.035), std(0xffe4ad, { roughness: 0.4 }));
  stripe.position.copy(card.position); stripe.rotation.copy(card.rotation); stripe.translateY(0.08);
  g.add(card, stripe);
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(-0.15, -0.4, 0);
  holder.rotation.set(0.25, 0, 0);
  holder.scale.setScalar(1.25);
  return holder;
}

function clinicHeart() {
  // A glossy red heart with a teal stethoscope looped round it, for the clinic site card.
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.62);
  sh.bezierCurveTo(-0.25, -0.38, -0.7, -0.12, -0.7, 0.22);
  sh.bezierCurveTo(-0.7, 0.5, -0.48, 0.66, -0.3, 0.66);
  sh.bezierCurveTo(-0.14, 0.66, -0.04, 0.56, 0, 0.44);
  sh.bezierCurveTo(0.04, 0.56, 0.14, 0.66, 0.3, 0.66);
  sh.bezierCurveTo(0.48, 0.66, 0.7, 0.5, 0.7, 0.22);
  sh.bezierCurveTo(0.7, -0.12, 0.25, -0.38, 0, -0.62);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 6, curveSegments: 24 });
  geo.center();
  const heart = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xe0464c, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }));
  g.add(heart);
  const tealM = std(0x0e8a7e, { roughness: 0.35 });
  const steel = std(0xe6ecef, { metalness: 1, roughness: 0.15 });
  const curve = new THREE.CatmullRomCurve3([[-0.32, 1.0, 0.1], [-0.6, 0.85, 0.25], [-0.85, 0.3, 0.3], [-0.75, -0.35, 0.3], [-0.3, -0.75, 0.32], [0.25, -0.78, 0.32], [0.62, -0.55, 0.3], [0.78, -0.2, 0.32]].map((p) => new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.045, 10, false), tealM));
  [[-0.32, 1.0, 0.1, -0.55, 1.15], [-0.32, 1.0, 0.1, -0.1, 1.15]].forEach(([x, y, z, x2, y2]) => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3((x + x2) / 2, y + 0.12, z), new THREE.Vector3(x2, y2 + 0.05, z)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.025, 8, false), steel));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), std(0x24333a, { roughness: 0.5 }));
    tip.position.set(x2, y2 + 0.06, z); g.add(tip);
  });
  const chest = new THREE.Group();
  chest.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 32), steel));
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.075, 32), std(0x24333a, { roughness: 0.4 }));
  chest.add(face);
  chest.rotation.x = Math.PI / 2; chest.position.set(0.82, -0.12, 0.34);
  g.add(chest);
  g.scale.setScalar(0.8);
  g.position.y = -0.1;
  return g;
}

function coffeeCup() {
  // A cup of filter coffee with crema on a saucer and two roasted beans, for the coffee works site card.
  const g = new THREE.Group();
  const cer = std(0xfbf6ee, { roughness: 0.25 });
  const pts = [[0, 0], [0.3, 0], [0.33, 0.03], [0.44, 0.55], [0.46, 0.6], [0.43, 0.6], [0.41, 0.55], [0.3, 0.07], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), cer);
  cup.position.y = 0.06;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.415, 40), std(0x9a5a30, { roughness: 0.6 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.6;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), std(0xd9a877, { roughness: 0.7 }));
  dot.rotation.x = -Math.PI / 2; dot.position.y = 0.603;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 12, 28, Math.PI * 1.25), cer);
  handle.position.set(0.44, 0.38, 0); handle.rotation.z = -Math.PI * 0.62;
  const saucer = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.62, 0.06], [0.66, 0.1], [0.62, 0.09], [0.4, 0.04], [0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 48), cer);
  g.add(cup, coffee, dot, handle, saucer);
  const beanGeo = new THREE.SphereGeometry(0.1, 20, 14);
  beanGeo.scale(0.75, 0.5, 1.05);
  const beanM = std(0x4a2614, { roughness: 0.35 });
  const lineM = std(0x1e0e07, { roughness: 0.6 });
  [[-0.55, 0.06, 0.42, 0.5], [-0.32, 0.06, 0.58, -0.3]].forEach(([x, y, z, r]) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(beanGeo, beanM));
    const groove = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.17), lineM);
    groove.position.y = 0.05; b.add(groove);
    b.position.set(x, y, z); b.rotation.y = r; g.add(b);
  });
  const holder = new THREE.Group();
  g.position.y = -0.33;
  holder.add(g);
  holder.scale.setScalar(1.75);
  holder.position.y = -0.1;
  return holder;
}

function combineHarvester() {
  // A small red combine harvester with its wide header and reel, for the wheat growers site card.
  const g = new THREE.Group();
  const red = std(0xd8323c, { roughness: 0.35 });
  const yellow = std(0xffc83d, { roughness: 0.4 });
  const dark = std(0x2a2735, { roughness: 0.5 });
  const tyre = std(0x1f1d24, { roughness: 0.85 });
  const glass = std(0xbfe6ff, { transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.5, 0.62, 3, 0.07), red);
  body.position.set(-0.05, 0.52, 0);
  const tank = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.26, 0.58, 2, 0.04), red);
  tank.position.set(-0.2, 0.88, 0);
  const grain = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xe9b949, { roughness: 0.45 }));
  grain.scale.set(0.95, 0.45, 1.1); grain.position.set(-0.2, 1.0, 0);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.44), glass);
  cab.position.set(0.32, 0.93, 0);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.06, 0.52, 2, 0.02), std(0xfdfbf7));
  roof.position.set(0.32, 1.13, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.64), yellow);
  stripe.position.set(-0.05, 0.45, 0);
  const feeder = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.36), red);
  feeder.position.set(0.58, 0.34, 0); feeder.rotation.z = -0.38;
  g.add(body, tank, grain, cab, roof, stripe, feeder);
  [[0.2, 0.27, 0.36, 0.16], [-0.4, 0.18, 0.3, 0.12]].forEach(([x, r, z, w]) => {
    [-1, 1].forEach((sd) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), tyre);
      t.rotation.x = Math.PI / 2; t.position.set(x, r, z * sd);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w * 1.05, 16), yellow);
      h.rotation.x = Math.PI / 2; h.position.set(x, r, z * sd);
      g.add(t, h);
    });
  });
  const head = new THREE.Group();
  head.position.set(0.86, 0, 0);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 1.6), yellow);
  floor.position.y = 0.08;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 1.6), red);
  back.position.set(-0.15, 0.2, 0);
  head.add(floor, back);
  [-1, 1].forEach((sd) => {
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.04), red);
    end.position.set(0, 0.19, sd * 0.8);
    head.add(end);
  });
  const reel = new THREE.Group();
  reel.position.set(0.05, 0.42, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.52, 6), yellow);
    bat.rotation.x = Math.PI / 2; bat.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0);
    reel.add(bat);
  }
  [-1, 1].forEach((sd) => {
    const hub = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 24), red);
    hub.position.z = sd * 0.76; reel.add(hub);
  });
  head.add(reel);
  g.add(head);
  // A few golden wheat ears in front of the header.
  const ear = std(0xe2a443, { roughness: 0.5 });
  [-0.55, -0.2, 0.15, 0.5].forEach((z, i) => {
    const e = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.16, 4, 8), ear);
    e.position.set(1.22 + (i % 2) * 0.06, 0.2, z);
    e.rotation.z = -0.15;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 5), std(0xd9ba62));
    st.position.set(1.22 + (i % 2) * 0.06, 0.04, z);
    g.add(e, st);
  });
  g.position.set(-0.25, -0.55, 0);
  const holder = new THREE.Group();
  holder.add(g);
  holder.rotation.set(0.18, 0, 0);
  holder.scale.setScalar(1.05);
  return holder;
}

function plusSign() {
  const g = new THREE.Group();
  const m = std(0xe2f1f5, { metalness: 0.2, roughness: 0.3 });
  const a = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.4, 0.4, 3, 0.12), m);
  const b = new THREE.Mesh(new RoundedBoxGeometry(0.4, 1.4, 0.4, 3, 0.12), m);
  g.add(a, b);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.035, 8, 60), std(COL.tealLight, { emissive: COL.tealMid, emissiveIntensity: 0.5 }));
  g.add(ring);
  return g;
}

function rupeeCoin() {
  const face = canvasTex(512, 512, (g, w, h) => {
    const grad = g.createRadialGradient(w * 0.4, h * 0.35, 20, w / 2, h / 2, w / 2);
    grad.addColorStop(0, '#fde68a'); grad.addColorStop(0.6, '#f5b316'); grad.addColorStop(1, '#b7791f');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,70,10,.55)'; g.lineWidth = 14;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#7c4a03';
    g.font = `700 ${Math.round(w * 0.5)}px Poppins, "Noto Sans", "Segoe UI", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // cylinder caps map the texture turned a quarter, so draw the glyph turned back
    g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    g.fillText('\u20B9', 0, w * 0.02);
  });
  const side = std(COL.gold, { metalness: 0.85, roughness: 0.3 });
  const cap = std(0xffffff, { map: face, metalness: 0.55, roughness: 0.35 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.16, 64), [side, cap, cap]);
  coin.rotation.x = Math.PI / 2;
  const g = new THREE.Group();
  g.add(coin);
  return g;
}

function paperPlane() {
  const geo = new THREE.BufferGeometry();
  const v = new Float32Array([
    1.2, 0, 0, -0.7, 0.05, 0, -0.8, 0, 0.75, // left wing
    1.2, 0, 0, -0.8, 0, -0.75, -0.7, 0.05, 0, // right wing
    1.2, 0, 0, -0.75, -0.35, 0, -0.7, 0.05, 0, // keel
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, std(0xf8fafc, { side: THREE.DoubleSide, flatShading: true, roughness: 0.6 }));
}

function dotSprite() {
  return canvasTex(64, 64, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
}

/* ---------- main ---------- */
function start() {
  const bgCanvas = document.getElementById('bg3d');
  const fgCanvas = document.getElementById('fg3d');
  if (!bgCanvas || !fgCanvas) return;

  const bg = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: true, antialias: !low, powerPreference: 'low-power' });
  const fg = new THREE.WebGLRenderer({ canvas: fgCanvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  bg.setClearColor(0x000000, 0);
  fg.setClearColor(0x000000, 0);
  fg.autoClear = false;
  bg.toneMapping = fg.toneMapping = THREE.NeutralToneMapping;
  bg.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.5));
  fg.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2));

  const pmrem = new THREE.PMREMGenerator(fg);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  /* ----- background scene ----- */
  const scene = new THREE.Scene();
  const FOV = 35, CAMZ = 12;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.z = CAMZ;
  scene.add(new THREE.HemisphereLight(0xbff3ff, 0x06222b, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 6, 8);
  scene.add(key);
  const warm = new THREE.PointLight(COL.amber, 30, 20, 2);
  warm.position.set(4, -2, 4);
  scene.add(warm);

  // hero: browser + phone + orbiting shapes
  const hero = new THREE.Group();
  const heroInner = new THREE.Group();
  hero.add(heroInner);
  const bw = browserWindow(3.4, 2.2, pageTexture(['#0b5568', '#14a3c4'], '#062f3a', 0));
  heroInner.add(bw);
  const ph = phone();
  ph.position.set(1.75, -0.55, 0.55);
  ph.rotation.y = -0.25;
  heroInner.add(ph);
  const orbiters = [];
  const orbitDefs = [
    [new THREE.IcosahedronGeometry(0.28, 0), std(COL.amber, { flatShading: true }), 2.4, 0.0, 0.5],
    [new THREE.OctahedronGeometry(0.24, 0), std(COL.tealLight, { flatShading: true }), 2.7, 2.1, -0.35],
    [new RoundedBoxGeometry(0.34, 0.34, 0.34, 2, 0.06), std(COL.white), 2.2, 4.2, 0.2],
    [new THREE.TorusGeometry(0.2, 0.08, 12, 28), std(0x25d366), 2.9, 5.3, -0.1],
  ];
  orbitDefs.forEach(([geo, mat, r, a, tilt]) => {
    const m = new THREE.Mesh(geo, mat);
    m.userData = { r, a, tilt };
    heroInner.add(m);
    orbiters.push(m);
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.012, 6, 120),
    new THREE.MeshBasicMaterial({ color: COL.tealLight, transparent: true, opacity: 0.35 }));
  ring.rotation.x = Math.PI / 2.3;
  heroInner.add(ring);
  scene.add(hero);
  const HERO_W = 4.6, HERO_H = 3.1; // rough native size used to fit the slot

  // drifting section shapes (parallax)
  const wire = (geo, color, op) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: op }));
  const drifters = [
    { sel: '#services', side: 1, z: -6, p: 0.6, obj: new THREE.Mesh(new THREE.TorusKnotGeometry(1.1, 0.32, 140, 18), std(COL.teal, { metalness: 0.5, roughness: 0.25 })) },
    { sel: '#work', side: -1, z: -7, p: 0.5, obj: wire(new THREE.IcosahedronGeometry(2.2, 1), COL.tealLight, 0.35) },
    { sel: '#why', side: 1, z: -6, p: 0.55, obj: new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), std(COL.amber, { flatShading: true, metalness: 0.3 })) },
    { sel: '#pricing', side: -1, z: -6, p: 0.6, obj: wire(new THREE.TorusGeometry(1.6, 0.5, 12, 36), COL.amber, 0.3) },
    { sel: '#contact', side: 1, z: -2, p: 0.85, obj: paperPlane(), plane: true },
  ];
  drifters.forEach((d) => { d.el = document.querySelector(d.sel); scene.add(d.obj); });

  // particles
  const sprite = dotSprite();
  const pCount = low ? 450 : 1100;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  const pRnd = new Float32Array(pCount * 3).map(() => Math.random()); // fixed, so resizes stretch instead of jumping
  const palette = [new THREE.Color(COL.tealLight), new THREE.Color(0xffffff), new THREE.Color(COL.amber), new THREE.Color(COL.tealMid)];
  for (let i = 0; i < pCount; i++) {
    const c = palette[i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : i % 2 ? 0 : 3];
    pCol.set([c.r, c.g, c.b], i * 3);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.07, map: sprite, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(points);
  const P_PARALLAX = 0.35;

  /* ----- foreground icon slots ----- */
  const leds = [];
  const wheels = [];
  const builders = {
    monitor, code: codeBrackets, server: () => serverStack(leds), megaphone,
    taxi: () => taxi(wheels), gallery, plus: plusSign, coin: rupeeCoin, bottle: serumBottle, wheat: wheatSheaf, laddu: ladduThali, diya, pod: peaPod, chilli: chilliPair, maize: maizeCob, jar: legumeJar, tee: teeShirt, can: sodaCan, combine: combineHarvester, ring: diamondRing, bell: hotelBell, heart: clinicHeart, cup: coffeeCup, tree: castingTree, dumbbell: gymDumbbell, crane: towerCrane, ship: containerShip, hut: beachHut, plot: plotFlag, sprout: bookSprout, hill: cloudHill, waterjar: waterJar, cake: cutCake, gift: giftScreen, nethouse: netHouse, wok: wokFlame, burger: crispBurger, tubes: bloodTubes, seat: cinemaSeat, gullak: clayGullak, gola: bambooGola, earth: earthBlock, cotton: cottonBoll, mill: millStone, lion: grainLion, paddy: riceLand, sarus: sarusCrane, cattle: fodderCow, cashew: cashewBranch, akhra: akhraCircle, squares: farmSquares, scale: leafScale, mushroom: openCap, gymdoor: gymDoor, crab: sandCrab, oilpour: oilPour, pantry: kitchenPantry, room: planRoom, lined: linedDoor, lift: liftDoors, zeromile: zeroMilePillar, sitarstrings: sitarStrings, litjar: litJar, awake: wakefulHospital, stage: turningStage, bidri: bidriVase, joint: jointCabinet, housekey: houseKey,
  };
  const baseTurn = { monitor: -0.35, code: 0.3, server: -0.5, megaphone: -0.4, taxi: -0.6, gallery: 0.25, plus: 0.5, coin: -0.45, bottle: -0.4, wheat: -0.3, laddu: -0.4, diya: -0.5, pod: -0.4, chilli: -0.4, maize: -0.4, jar: -0.4, tee: -0.4, can: -0.4, combine: -0.55, ring: -0.3, bell: -0.35, heart: -0.3, cup: -0.3, tree: -0.3, dumbbell: -0.4, crane: -0.45, ship: -0.55, hut: -0.5, plot: -0.5, sprout: -0.4, hill: -0.4, waterjar: -0.4, cake: -0.35, gift: -0.35, nethouse: -0.45, wok: 0.35, burger: -0.35, tubes: -0.3, seat: -0.45, gullak: -0.3, gola: -0.35, earth: -0.5, cotton: -0.35, mill: -0.5, lion: -0.3, paddy: -0.3, sarus: -0.35, cattle: -0.35, cashew: -0.3, akhra: -0.3, squares: -0.65, scale: -0.35, mushroom: -0.3, gymdoor: -0.4, crab: -0.25, oilpour: -0.42, pantry: -0.42, room: -0.3, lined: -0.32, lift: -0.32, zeromile: 0.3, sitarstrings: 0.25, litjar: -0.3, awake: -0.3, stage: 0, bidri: -0.2, joint: -0.55, housekey: -0.35 };
  const slots = [];
  document.querySelectorAll('[data-3d]').forEach((el, i) => {
    const kind = el.getAttribute('data-3d');
    const make = builders[kind];
    if (!make) return;
    const s = new THREE.Scene();
    s.environment = envTex;
    const dl = new THREE.DirectionalLight(0xffffff, 1.6);
    dl.position.set(3, 4, 5);
    s.add(dl);
    const obj = make();
    const pivot = new THREE.Group();
    pivot.add(obj);
    s.add(pivot);
    const dist = { monitor: 4.8, code: 4.6, server: 4.9, megaphone: 4.7, taxi: 4.3, gallery: 4.7, plus: 5.0, coin: 5.0, bottle: 4.9, wheat: 5.0, laddu: 5.0, diya: 5.0, pod: 5.0, chilli: 5.0, maize: 5.0, jar: 5.0, tee: 5.0, can: 5.0, combine: 5.0, ring: 5.0, bell: 5.0, heart: 5.0, cup: 5.0, tree: 5.0, dumbbell: 5.0, crane: 5.0, ship: 5.0, hut: 5.0, plot: 5.0, sprout: 5.0, hill: 5.0, waterjar: 5.0, cake: 5.0, gift: 5.0, nethouse: 5.0, wok: 5.0, burger: 5.0, tubes: 5.0, seat: 5.0, gullak: 5.0, gola: 5.0, earth: 5.0, cotton: 5.0, mill: 5.0, lion: 5.0, paddy: 5.0, sarus: 5.5, cattle: 5.0, cashew: 5.0, akhra: 5.0, squares: 5.0, scale: 5.0, mushroom: 5.0, gymdoor: 5.0, crab: 5.0, oilpour: 5.0, pantry: 5.2, room: 5.7, lined: 5.8, lift: 5.6, zeromile: 5.0, sitarstrings: 5.0, litjar: 5.2, awake: 5.5, stage: 5.6, bidri: 5.8, joint: 5.4, housekey: 5.4 }[kind];
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    cam.position.set(0, dist * 0.12, dist);
    cam.lookAt(0, kind === 'taxi' ? 0.15 : 0, 0);
    if (kind === 'cup') { cam.position.set(0, dist * 0.42, dist * 0.92); cam.lookAt(0, 0, 0); }
    const host = el.closest('.card, .price-card') || el;
    const slot = { el, kind, scene: s, cam, pivot, move: obj.userData.move, tilt: obj.userData.tilt || 0, phase: i * 1.7, spin: 0, spinTarget: 0, seen: false, top: 0, left: 0, w: 0, h: 0, aspect: 0 };
    host.addEventListener('pointerenter', () => { if (!reduce) slot.spinTarget += Math.PI * 2; });
    slots.push(slot);
  });

  /* ----- layout cache (document coordinates, refreshed on resize) ----- */
  let vw = 1, vh = 1, docH = 1;
  const heroArt = document.getElementById('hero-art');
  const box = { hero: { top: 0, left: 0, w: 0, h: 0 } };
  function measureEl(el, o) {
    const r = el.getBoundingClientRect();
    o.top = r.top + scrollY; o.left = r.left; o.w = r.width; o.h = r.height;
  }
  function measure() {
    vw = fgCanvas.clientWidth || innerWidth;
    vh = fgCanvas.clientHeight || innerHeight;
    docH = document.documentElement.scrollHeight;
    bg.setSize(vw, vh, false);
    fg.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    if (heroArt) measureEl(heroArt, box.hero);
    drifters.forEach((d) => { d.box = d.box || {}; if (d.el) measureEl(d.el, d.box); });
    slots.forEach((s) => measureEl(s.el, s));
    seedParticles();
    invalidate();
  }

  const halfH = (z) => Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (CAMZ - z);
  function seedParticles() {
    const k = (2 * halfH(0)) / vh;
    const span = docH * k * P_PARALLAX + 2 * halfH(0) + 2;
    for (let i = 0; i < pCount; i++) {
      const z = -10 + pRnd[i * 3 + 2] * 12;
      const hw = halfH(z) * (vw / vh) * 1.1;
      pPos[i * 3] = (pRnd[i * 3] * 2 - 1) * hw;
      pPos[i * 3 + 1] = halfH(z) + 1 - pRnd[i * 3 + 1] * span * (CAMZ - z) / CAMZ;
      pPos[i * 3 + 2] = z;
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.computeBoundingSphere();
  }

  // place an object over a page box (viewport centre -> world at depth z)
  function anchor(o, z, p, out) {
    const hh = halfH(z);
    const k = (2 * hh) / vh;
    const cy = o.top - scrollY + o.h / 2;
    out.x = (o.left + o.w / 2 - vw / 2) * k;
    out.y = -(cy - vh / 2) * k * p;
    out.k = k; out.hh = hh;
    return out;
  }

  /* ----- pointer ----- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / vw) * 2 - 1;
    pointer.ty = (e.clientY / vh) * 2 - 1;
  }, { passive: true });

  /* ----- update + render ----- */
  let t = 0;
  const tmp = {};
  function update(dt) {
    const moving = !reduce;
    if (moving) t += dt;
    pointer.x = moving ? damp(pointer.x, pointer.tx, 3, dt) : 0;
    pointer.y = moving ? damp(pointer.y, pointer.ty, 3, dt) : 0;

    // hero
    const hb = box.hero;
    anchor(hb, 0, 1, tmp);
    const scale = Math.min((hb.h * tmp.k) / HERO_H, (hb.w * tmp.k) / HERO_W) * 1.0;
    hero.position.set(tmp.x, tmp.y, 0);
    hero.scale.setScalar(Math.max(scale, 0.01));
    const prog = clamp((scrollY - (hb.top - vh * 0.3)) / vh, 0, 1.5);
    hero.visible = hb.top - scrollY + hb.h > -vh * 0.5;
    heroInner.rotation.y = -0.38 + pointer.x * 0.28 + (moving ? Math.sin(t * 0.4) * 0.06 : 0) + prog * 0.5;
    heroInner.rotation.x = 0.1 + pointer.y * 0.12 + prog * 0.15;
    heroInner.position.y = moving ? Math.sin(t * 0.9) * 0.06 : 0;
    ph.position.y = -0.55 + (moving ? Math.sin(t * 1.1 + 1) * 0.08 : 0);
    orbiters.forEach((m) => {
      const { r, a, tilt } = m.userData;
      const ang = a + t * 0.45;
      m.position.set(Math.cos(ang) * r, Math.sin(ang * 1.3) * 0.5 + tilt, Math.sin(ang) * r * 0.55);
      m.rotation.x = t * 0.8 + a; m.rotation.y = t * 0.6;
    });

    // drifting shapes
    drifters.forEach((d, i) => {
      if (!d.box) return;
      anchor(d.box, d.z, reduce ? 1 : d.p, tmp);
      const edge = tmp.hh * (vw / vh);
      let x = d.side * edge * (vw < 768 ? 0.82 : 0.78);
      let y = tmp.y + (d.box.h * tmp.k * 0.15);
      d.obj.visible = Math.abs(y) < tmp.hh + 3;
      if (d.plane) {
        const a = t * 0.5;
        x += Math.sin(a) * 1.4; y += Math.sin(a * 2) * 0.5;
        const dx = Math.cos(a) * 1.4 * 0.5, dy = Math.cos(a * 2) * 0.5;
        d.obj.rotation.set(0.2, dx >= 0 ? 0.3 : Math.PI - 0.3, Math.atan2(dy, Math.abs(dx) + 0.4));
        d.obj.scale.setScalar(vw < 768 ? 0.45 : 0.6);
      } else {
        d.obj.rotation.x = t * 0.15 + i + scrollY * 0.0006;
        d.obj.rotation.y = t * 0.2 + i * 2 + scrollY * 0.0008;
        d.obj.scale.setScalar(vw < 768 ? 0.7 : 1);
      }
      d.obj.position.set(x, y, d.z);
    });

    // particles
    const k0 = (2 * halfH(0)) / vh;
    points.position.y = reduce ? 0 : scrollY * k0 * P_PARALLAX;
    points.position.x = moving ? Math.sin(t * 0.07) * 0.4 : 0;
    points.rotation.y = moving ? Math.sin(t * 0.05) * 0.05 : 0;

    // icons
    slots.forEach((s) => {
      const top = s.top - scrollY;
      s.onScreen = top + s.h > 0 && top < vh && s.w > 0;
      if (s.onScreen && !s.seen) { s.seen = true; if (moving) s.spinTarget += Math.PI * 2; }
      s.spin = moving ? damp(s.spin, s.spinTarget, 2.2, dt) : s.spinTarget;
      const sway = moving ? Math.sin(t * 0.8 + s.phase) * 0.3 : 0;
      if (s.kind === 'coin') {
        s.pivot.rotation.y = baseTurn.coin + (moving ? t * 0.9 : 0) + s.spin;
      } else {
        s.pivot.rotation.y = baseTurn[s.kind] + sway + s.spin;
      }
      s.pivot.rotation.x = s.kind === 'coin' ? 0 : 0.12 + s.tilt;
      s.pivot.position.y = moving ? Math.sin(t * 1.2 + s.phase) * 0.05 : 0;
      if (s.move && s.onScreen) s.move(t);
    });
    leds.forEach((m, i) => { m.emissiveIntensity = moving ? (Math.sin(t * (3 + i * 0.7) + i) > -0.2 ? 1.4 : 0.15) : 1; });
    wheels.forEach((w) => { w.rotation.z = -t * 3; });
  }

  function render() {
    bg.render(scene, camera);
    fg.setScissorTest(false);
    fg.clear();
    fg.setScissorTest(true);
    for (const s of slots) {
      if (!s.onScreen) continue;
      const top = s.top - scrollY;
      const x = s.left, y = vh - (top + s.h);
      fg.setViewport(x, y, s.w, s.h);
      fg.setScissor(x, y, s.w, s.h);
      const aspect = s.w / s.h;
      if (aspect !== s.aspect) {
        s.aspect = aspect;
        s.cam.aspect = aspect;
        // keep the object fully in view in tall, narrow slots
        s.cam.zoom = aspect < 1 ? aspect : 1;
        s.cam.updateProjectionMatrix();
      }
      fg.render(s.scene, s.cam);
    }
  }

  /* ----- loop: continuous when motion is allowed, on demand otherwise ----- */
  let raf = 0, last = 0, pending = false, frameSkip = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    if (low && (frameSkip++ & 1)) return; // ~30 fps on low-power devices
    last = now;
    update(dt);
    render();
  }
  function invalidate() {
    if (!reduce || pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; update(0); render(); });
  }
  function setMode() {
    cancelAnimationFrame(raf);
    if (reduce) { invalidate(); } else { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  addEventListener('scroll', invalidate, { passive: true });
  addEventListener('resize', measure);
  if (window.ResizeObserver) new ResizeObserver(() => measure()).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  const onReduce = (e) => { reduce = e.matches; setMode(); };
  if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onReduce);

  const lost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); root.classList.remove('has-3d'); bgCanvas.style.display = fgCanvas.style.display = 'none'; };
  bgCanvas.addEventListener('webglcontextlost', lost);
  fgCanvas.addEventListener('webglcontextlost', lost);

  measure();
  update(0);
  render();
  root.classList.add('has-3d');
  setMode();
}

if (webglOK()) {
  try { start(); } catch (err) {
    root.classList.remove('has-3d');
    console.warn('3D scene disabled:', err);
  }
}
