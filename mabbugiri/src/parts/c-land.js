
/* ---------- small helpers ---------- */

const std = (color, rough = 0.7, metal = 0, extra = {}) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const lerp = MathUtils.lerp, clamp = MathUtils.clamp;
const seg01 = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const tiny = (s) => Math.max(0.0001, s);
const col = (c) => new Color(c);
const LEAF = '#2f7a45', LEAFDK = '#1c5231', CHERRY = '#c61f35', NIGER = '#f3b800', LATERITE = '#a8432c', JUTE = '#c79a5e';

function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + noise2(x * 4.3 + 3, y * 4.3 + 8) * 0.15;

const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, s = 20) => { const o = new Mesh(new CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); return o; };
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

// A lumpy ball of leaves, darker underneath.
function blobGeo(detail = 2, lump = 0.28, seed = 1, floor = 0.42) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise2(x * 2.6 + seed * 7 + z * 1.7, y * 2.6 + seed * 3 - z * 1.3), n2 = detail > 2 ? noise2(x * 8 + z * 5 + seed, y * 8 - z * 6) - 0.5 : 0;
    const k = 1 - lump / 2 + lump * n + n2 * 0.16;
    p.setXYZ(i, x * k, y * k, z * k);
    const s = (floor + (1 - floor) * smooth(-0.9, 0.7, y)) * (0.8 + 0.3 * n + n2 * 0.7);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = s;
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

function materials() {
  return {
    leaves: std('#ffffff', 0.85, 0, { vertexColors: true }),
    bark: std('#6b5140', 0.95),
    barkDk: std('#4d3a2e', 0.95),
    cherry: std(CHERRY, 0.35),
    white: std('#f4f2ec', 0.7),
    concrete: std('#d9d6cd', 0.9),
    concreteDk: std('#b9b5aa', 0.9),
    tile: std('#b4533a', 0.85),
    tileDk: std('#8f3d2a', 0.9),
    steel: std('#c3c9cc', 0.32, 0.85),
    steelDk: std('#79828a', 0.4, 0.8),
    wood: std('#9a7048', 0.85),
    woodDk: std('#6d4c30', 0.9),
    jute: std('#ffffff', 0.95, 0, { map: juteTex() }),
    dark: std('#22302f', 0.7),
    rail: std('#5b5f63', 0.5, 0.6),
    water: std('#7cc4d4', 0.12, 0, { transparent: true, opacity: 0.82 }),
  };
}
function juteTex() {
  const t = tex(128, 128, (g, w, h) => {
    g.fillStyle = JUTE; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      g.fillStyle = ((x + y) / 4) % 2 ? 'rgba(90,58,24,.22)' : 'rgba(255,232,190,.2)';
      g.fillRect(x, y, 4, 4);
    }
  });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(3, 3);
  return t;
}

/* ---------- the valley: hills, a sea of clouds, coffee rows, a hill train ---------- */

const bump = (x, z, cx, cz, rx, rz, h) => { const a = (x - cx) / rx, b = (z - cz) / rz; return h * Math.exp(-(a * a + b * b)); };
const HILL = { x: 6.6, z: 2.6 };
function landH(x, z) {
  let y = 0.1 + fbm(x * 0.35 + 5, z * 0.35 + 2) * 0.35;
  y += bump(x, z, HILL.x, HILL.z, 4.3, 5.2, 4.3) * (0.86 + 0.28 * fbm(x * 0.5, z * 0.5));
  y += bump(x, z, -10.5, 4.5, 4.2, 4.5, 2.7);
  y += bump(x, z, -14, -8.5, 5.2, 4.5, 4.6) * (0.8 + 0.4 * fbm(x * 0.45 + 3, z * 0.45));
  y += bump(x, z, 11.5, -9.5, 5.4, 4.5, 4.6) * (0.8 + 0.4 * fbm(x * 0.45 + 8, z * 0.45));
  // the ranges behind, one after another
  const far = smooth(-10, -15, z);
  if (far > 0) {
    const r1 = Math.exp(-Math.pow((z + 17 + Math.sin(x * 0.2) * 1.5) / 2.6, 2)) * (2.0 + 3.2 * fbm(x * 0.2 + 20, 3));
    const r2 = Math.exp(-Math.pow((z + 26 + Math.sin(x * 0.15 + 2) * 2) / 3.6, 2)) * (3.2 + 5.2 * fbm(x * 0.13 + 41, 9));
    const r3 = Math.exp(-Math.pow((z + 38) / 4.5, 2)) * (5.0 + 7.5 * fbm(x * 0.09 + 77, 5));
    y += far * (r1 + r2 + r3) * (0.9 + 0.2 * fbm(x * 0.8, z * 0.8));
  }
  return y;
}
const TRACK_Y = 2.35;
const trackZ = (x) => -7.2 - 0.012 * (x + 1) * (x + 1);

// hour of the day -> light. ui.js holds the matching sky colours.
const DAY = [
  { h: 5.0, sun: '#9fb2e8', k: 0.35, hemi: 0.85, dir: [0, 3, -8], cloud: '#98a0c0', amt: 1.0, lift: 0.0, env: 0.35, sy: 3, glow: 0.4, lamp: 1 },
  { h: 6.2, sun: '#ffb273', k: 2.6, hemi: 0.95, dir: [0.5, 3.6, -7], cloud: '#ffdcc4', amt: 1.0, lift: 0.05, env: 0.5, sy: 11.4, glow: 1, lamp: 0.5 },
  { h: 8.0, sun: '#fff0d2', k: 2.7, hemi: 1.0, dir: [-8, 7, 1], cloud: '#ffffff', amt: 0.72, lift: 0.35, env: 0.7, sy: 31, glow: 0.7, lamp: 0 },
  { h: 10.5, sun: '#fffaf0', k: 2.6, hemi: 1.05, dir: [-4, 9, 5], cloud: '#ffffff', amt: 0.16, lift: 1.5, env: 0.8, sy: 30, glow: 0, lamp: 0 },
  { h: 15.0, sun: '#fff6e2', k: 2.6, hemi: 1.0, dir: [4, 8, 6], cloud: '#ffffff', amt: 0.08, lift: 1.7, env: 0.8, sy: 30, glow: 0, lamp: 0 },
  { h: 17.6, sun: '#ff9f62', k: 2.5, hemi: 0.85, dir: [-2, 2.6, 9], cloud: '#ffc7a8', amt: 0.22, lift: 0.7, env: 0.5, sy: 30, glow: 0, lamp: 0.6 },
  { h: 18.5, sun: '#b99ad8', k: 0.6, hemi: 0.8, dir: [-3, 3, 8], cloud: '#a193bd', amt: 0.45, lift: 0.2, env: 0.32, sy: 30, glow: 0, lamp: 1 },
].map((d) => ({ ...d, sunC: col(d.sun), cloudC: col(d.cloud) }));
function daylight(h, out) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1].h) i++;
  const a = DAY[i], b = DAY[i + 1], t = seg01(h, a.h, b.h);
  for (const k of ['k', 'hemi', 'amt', 'lift', 'env', 'sy', 'glow', 'lamp']) out[k] = lerp(a[k], b[k], t);
  out.dir.set(lerp(a.dir[0], b.dir[0], t), lerp(a.dir[1], b.dir[1], t), lerp(a.dir[2], b.dir[2], t));
  out.sunC.lerpColors(a.sunC, b.sunC, t); out.cloudC.lerpColors(a.cloudC, b.cloudC, t);
  return out;
}

function puffTex(seed) {
  return tex(256, 256, (g, w) => {
    const R = rng(seed);
    for (let i = 0; i < 34; i++) {
      const a = R() * 6.28, d = R() * 62, x = 128 + Math.cos(a) * d * 1.05, y = 134 + Math.sin(a) * d * 0.7, r = 26 + R() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.3)'); gr.addColorStop(0.5, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }
  });
}
function glowTex() {
  return tex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,248,225,1)'); gr.addColorStop(0.1, 'rgba(255,240,205,1)'); gr.addColorStop(0.125, 'rgba(255,205,140,.5)');
    gr.addColorStop(0.4, 'rgba(255,170,100,.17)'); gr.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}

function landMesh() {
  const nx = low ? 150 : 270, nz = low ? 130 : 240;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), cc = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  const forest = col('#24573a'), forest2 = col('#3b7a45'), soil = col('#a4553a'), grass = col('#6f9a4e'), blue = col('#3b6670');
  const fields = [NIGER, NIGER, '#f7cf3a', '#8fb04d', '#c9b06a', '#5d9148', NIGER].map(col), edge = col('#5c6b3a'), c = new Color();
  let k = 0;
  for (let j = 0; j <= nz; j++) {
    const v = j / nz, z = 13 - 58 * Math.pow(v, 1.7);
    for (let i = 0; i <= nx; i++, k++) {
      const u = i / nx * 2 - 1, x = Math.sign(u) * Math.pow(Math.abs(u), 1.35) * (24 + v * 22);
      const y = landH(x, z);
      pos.set([x, y, z], k * 3);
      const n = fbm(x * 1.3 + 30, z * 1.3), n2 = noise2(x * 5, z * 5);
      c.lerpColors(forest, forest2, clamp(n * 1.5 - 0.2 + n2 * 0.3, 0, 1));
      if (y < 0.75 && z > -14) {
        // the valley floor: small fields, many of them yellow with niger flowers
        const a = x * 0.92 + z * 0.39, b = -x * 0.39 + z * 0.92;
        const ga = a / 1.5 + noise2(b * 0.5, 3) * 0.8, gb = b / 1.05, ia = Math.floor(ga), ib = Math.floor(gb);
        const f = fields[(hash2(ia, ib) * fields.length) | 0], ea = Math.min(ga - ia, 1 - ga + ia) * 1.5, eb = Math.min(gb - ib, 1 - gb + ib) * 1.05;
        const w = smooth(0.75, 0.5, y);
        c.lerp(f, w * 0.95); if (Math.min(ea, eb) < 0.07) c.lerp(edge, w * 0.8);
      } else if (z > -5) {
        c.lerp(grass, 0.35 * n2);
        // red soil shows between the coffee rows
        const dx = x - HILL.x, dz = z - HILL.z;
        if (dx * dx + dz * dz < 30 && x > -1) c.lerp(soil, 0.55 * (0.5 + 0.5 * Math.sin(y * 28.5)) * smooth(0.8, 1.2, y));
      }
      c.lerp(blue, smooth(-14, -34, z) * 0.75);
      cc.set([c.r, c.g, c.b], k * 3);
    }
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cc, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  const m = new Mesh(g, std('#ffffff', 0.95, 0, { vertexColors: true, side: DoubleSide }));
  m.receiveShadow = true; m.castShadow = !low;
  return m;
}

// A small hill house: a deep tiled roof over a coloured mud wall.
function house(M, wall, band, w = 0.42, d = 0.3) {
  const g = new Group(), h = 0.2;
  g.add(box(w, h, d, std(wall, 0.9), 0, h / 2, 0));
  g.add(box(w * 1.01, 0.05, d * 1.01, std(band, 0.9), 0, 0.025, 0));
  const s = new Shape(); const rw = d / 2 + 0.07; s.moveTo(-rw, 0); s.lineTo(0, 0.17); s.lineTo(rw, 0); s.lineTo(rw - 0.02, -0.012); s.lineTo(0, 0.145); s.lineTo(-rw + 0.02, -0.012); s.closePath();
  const roof = new Mesh(new ExtrudeGeometry(s, { depth: w + 0.12, bevelEnabled: false }), M.tile); roof.rotation.y = Math.PI / 2; roof.position.set(-(w + 0.12) / 2, h - 0.02, 0); g.add(roof);
  const gable = new Shape(); gable.moveTo(-d / 2, 0); gable.lineTo(0, 0.14); gable.lineTo(d / 2, 0); gable.closePath();
  const gb = new Mesh(new ExtrudeGeometry(gable, { depth: w, bevelEnabled: false }), std(wall, 0.9)); gb.rotation.y = Math.PI / 2; gb.position.set(-w / 2, h, 0); g.add(gb);
  g.add(box(0.08, 0.13, 0.012, M.woodDk, -0.05, 0.065, d / 2));
  const lamp = new MeshStandardMaterial({ color: '#4a3a28', emissive: '#ffb347', emissiveIntensity: 0, roughness: 0.6 });
  g.add(box(0.06, 0.06, 0.012, lamp, 0.09, 0.12, d / 2)); g.userData.lamp = lamp;
  return g;
}

function trainCars(M) {
  const cars = [], blue = std('#2c62ad', 0.45), stripe = std('#d9e4ee', 0.5), glass = new MeshStandardMaterial({ color: '#1a2733', emissive: '#ffd27a', emissiveIntensity: 0, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const g = new Group(), eng = i === 0;
    g.add(box(0.86, 0.22, 0.17, eng ? std('#b3322b', 0.45) : blue, 0, 0.16, 0));
    g.add(box(0.862, 0.025, 0.172, eng ? std('#f0c64a', 0.5) : stripe, 0, 0.1, 0));
    g.add(box(0.8, 0.03, 0.14, M.steelDk, 0, 0.285, 0));
    if (!eng) for (let w = 0; w < 7; w++) g.add(box(0.07, 0.065, 0.174, glass, -0.33 + w * 0.11, 0.19, 0));
    else g.add(box(0.1, 0.07, 0.174, glass, 0.32, 0.2, 0));
    g.add(box(0.7, 0.04, 0.12, M.dark, 0, 0.03, 0));
    cars.push(g);
  }
  cars.glass = glass;
  return cars;
}

function valleyView(M, el) {
  const g = new Group(), R = rng(77);
  const land = landMesh(); g.add(land);

  // coffee in rows along the contours of the near hill
  const bushes = [], cherries = [], trunks = [], crowns = [], oaks = [];
  const onHill = (a, lvl) => { for (let r = 0.4; r < 8; r += 0.05) { const x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r * 1.15; if (landH(x, z) < lvl) return [x, z]; } return null; };
  const homes = [[3.55, 5.0], [2.95, 4.15], [4.25, 5.75], [3.35, 3.2], [2.2, 4.9]];
  const nearHome = (x, z, d = 0.5) => homes.some(([a, b]) => Math.hypot(a - x, b - z) < d);
  for (let lvl = 1.15; lvl < 4.2; lvl += 0.22) {
    for (let a = 1.0; a < 4.9;) {
      const q = onHill(a, lvl); if (!q) { a += 0.1; continue; }
      const rad = Math.hypot(q[0] - HILL.x, q[1] - HILL.z);
      a += 0.21 / Math.max(0.6, rad);
      if (nearHome(q[0], q[1]) || R() < 0.06) continue;
      const s = 0.105 + R() * 0.045, x = q[0] + (R() - 0.5) * 0.05, z = q[1] + (R() - 0.5) * 0.05, y = landH(x, z);
      bushes.push({ p: [x, y + s * 0.75, z], s: [s, s * 1.05, s], r: [0, R() * 6, 0], c: tint('#2f7d46', 0.08, R) });
      if (z > 0.5 && !low) for (let c = 0; c < 4; c++) { const t = R() * 6.28, h = R() * 0.9; cherries.push({ p: [x + Math.cos(t) * s * 0.93, y + s * (0.5 + h), z + Math.sin(t) * s * 0.93], s: 0.013 + R() * 0.006 }); }
    }
  }
  const addTree = (x, z, s, oak) => {
    const y = landH(x, z), h = (oak ? 1.05 : 0.62) * s;
    trunks.push({ p: [x, y + h / 2, z], s: [s, h, s] });
    if (oak) for (let i = 0; i < 4; i++) oaks.push({ p: [x + (R() - 0.5) * 0.06, y + h * (0.42 + i * 0.22), z], s: [s * (0.24 - i * 0.045), s * 0.2, s * (0.24 - i * 0.045)], r: [0, R() * 6, 0], c: tint('#6d9a6a', 0.07, R) });
    else { const n = 7 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), d = i ? 0.27 : 0; crowns.push({ p: [x + Math.cos(a) * d * s, y + h + ((i ? 0 : 0.12) + R() * 0.12) * s, z + Math.sin(a) * d * s], s: [s * (0.17 + R() * 0.07), s * (0.12 + R() * 0.05), s * (0.17 + R() * 0.07)], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f8a4a' : '#2f6f3f', 0.08, R) }); } }
  };
  for (let i = 0; i < 54; i++) {
    const q = onHill(1.0 + R() * 3.9, 1.25 + R() * 3.0); if (!q || nearHome(q[0], q[1], 0.6) || q[1] > 6.2) continue;
    addTree(q[0], q[1], 0.62 + R() * 0.38, R() < 0.4);
  }
  // wild forest on the other slopes
  const wild = [];
  for (let i = 0; i < (low ? 900 : coarse ? 1900 : 3400); i++) {
    const x = -24 + R() * 48, z = 6 - Math.pow(R(), 0.8) * 26, y = landH(x, z);
    if (y < 1.0 || Math.hypot((x - HILL.x) / 4.6, (z - HILL.z) / 5.4) < 1 || Math.abs(z - trackZ(x)) < 0.5 && y < TRACK_Y + 0.4) continue;
    const s = 0.1 + R() * 0.15, c = tint(R() < 0.6 ? '#2d6a42' : '#46804a', 0.08, R); c.lerp(col('#3b6670'), smooth(-8, -22, z) * 0.6);
    wild.push({ p: [x, y + s * 0.6, z], s: [s * 1.15, s * (0.75 + R() * 0.4), s * 1.15], r: [0, R() * 6, 0], c });
  }
  const b1 = blobGeo(2, 0.34, 2), b0 = blobGeo(low || coarse ? 1 : 2, 0.4, 5);
  g.add(inst(b0, M.leaves, bushes), inst(b1, M.leaves, crowns), inst(b1, M.leaves, oaks), inst(blobGeo(1, 0.4, 7, 0.78), M.leaves, wild, false));
  g.add(inst(new CylinderGeometry(0.022, 0.034, 1, 6), M.bark, trunks), inst(new SphereGeometry(1, 6, 5), M.cherry, cherries, false));

  // a hamlet on the shoulder of the hill
  const lamps = [];
  [['#e9dcc0', '#3c6f9c'], ['#7fa7b8', '#f0ece0'], ['#efe7d6', '#a8432c'], ['#d98f5c', '#f0ece0'], ['#e9dcc0', '#2f6b4a']].forEach(([w, b], i) => {
    const [x, z] = homes[i], H = house(M, w, b); H.scale.setScalar(1.15);
    H.position.set(x, landH(x, z) - 0.03, z); H.rotation.y = [0.5, -0.4, 0.15, 0.8, -0.2][i];
    shade(H); g.add(H); lamps.push(H.userData.lamp);
  });
  // raised drying beds beside the houses
  for (let i = 0; i < 3; i++) {
    const x = 2.55 + i * 0.12, z = 5.9 + i * 0.32, y = landH(x, z) + 0.12, bed = new Group();
    bed.add(box(0.75, 0.012, 0.2, std(i === 1 ? '#c98a4b' : '#b3283a', 0.8), 0, 0, 0));
    [-0.33, 0, 0.33].forEach((k) => [-0.08, 0.08].forEach((q) => bed.add(cyl(0.008, 0.008, 0.2, M.woodDk, k, -0.1, q, 5))));
    bed.position.set(x, y, z); bed.rotation.y = 0.3; shade(bed); g.add(bed);
  }

  // the hill railway: tunnel, viaduct over the clouds, tunnel
  const sleepers = [], piers = [];
  for (let x = -17; x < 14; x += 0.16) { const z = trackZ(x); if (landH(x, z) < TRACK_Y + 0.1) sleepers.push({ p: [x, TRACK_Y - 0.02, z], s: 1, r: [0, 0.024 * (x + 1), 0] }); }
  g.add(inst(new BoxGeometry(0.17, 0.05, 0.3), M.concreteDk, sleepers));
  for (let x = -16.4; x < 14; x += 0.95) { const z = trackZ(x), y = landH(x, z); if (y < TRACK_Y - 0.25) { const h = TRACK_Y - y; piers.push({ p: [x, y + h / 2 - 0.05, z], s: [1, h, 1] }); } }
  g.add(inst(new BoxGeometry(0.13, 1, 0.2), M.concrete, piers));
  const cars = trainCars(M); cars.forEach((c) => g.add(c));

  // clouds that lie in the valley
  const pt = [puffTex(3), puffTex(8), puffTex(21)];
  const mats = pt.map((map) => new SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 1, fog: true }));
  const puffs = [], N = low ? 100 : 270;
  for (let i = 0; i < N; i++) {
    const s = new Sprite(mats[i % 3]), k = i / N;
    const z = 7.5 - Math.pow(k, 0.85) * 21, x = -16 + ((i * 0.618034) % 1) * 29 + (R() - 0.5), big = 2.4 + R() * 2.6 + (6 - z) * 0.09;
    s.userData = { x, z, y: 0.75 + R() * 0.75 + (z < -6 ? 0.25 : 0), w: big, h: big * (0.34 + R() * 0.14), o: R() * 6.28, v: 0.04 + R() * 0.08, rank: R() };
    puffs.push(s); g.add(s);
  }
  const wispMat = new SpriteMaterial({ map: pt[1], transparent: true, depthWrite: false, opacity: 0.35, fog: false });
  const wisps = [];
  for (let i = 0; i < 7; i++) { const s = new Sprite(wispMat); s.userData = { x: -22 + i * 7.5, y: 8 + R() * 6, z: -34, w: 9 + R() * 8 }; s.scale.set(s.userData.w, 1.5 + R(), 1); wisps.push(s); g.add(s); }

  const sunMat = new SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false });
  const sun = new Sprite(sunMat); sun.scale.setScalar(22); sun.renderOrder = -2; g.add(sun);

  // a few birds
  const birdG = new BufferGeometry(); birdG.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.03, 0, 0, 0.05, 0.2, 0, 0]), 3));
  const birdM = new MeshBasicMaterial({ color: '#23303c', side: DoubleSide }), birds = [];
  for (let i = 0; i < 6; i++) { const b = new Group(), l = new Mesh(birdG, birdM), r = new Mesh(birdG, birdM); r.scale.x = -1; b.add(l, r); b.userData = { l, r, o: R() * 6, dx: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, dz: Math.ceil(i / 2) * 0.3 }; g.add(b); birds.push(b); }

  const L = { dir: V(0, 1, 0), sunC: new Color(), cloudC: new Color() };
  let hourNow = -1, stale = false, drawn = -9;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.12, rot: 0, sun: [-8, 3, -7], cast: 11, fog: ['#ffb27a', 9, 58], envI: 0.5,
    fit(camera, aspect) {
      const wide = smooth(0.6, 1.5, aspect);
      camera.fov = lerp(48, 34, wide);
      camera.position.set(lerp(2.0, 0, wide), 3.5, lerp(12.6, 12.2, wide));
      camera.aspect = aspect;
      camera.lookAt(lerp(2.35, 0, wide), lerp(4.5, 3.95, wide), 0);
    },
    update(t, dt, v, reduce) {
      const hour = parseFloat(el.dataset.hour || '6.2');
      if (hour !== hourNow) {
        hourNow = hour; daylight(hour, L);
        v.key.color.copy(L.sunC); v.key.intensity = L.k; v.key.position.copy(L.dir).multiplyScalar(2.2).add(V(3, 1, 0)); v.key.target.position.set(3, 1, 0);
        stale = true;
        v.hemi.intensity = L.hemi; v.scene.environmentIntensity = L.env;
        v.hemi.color.set(el.dataset.mid || '#cfe0ea').lerp(col('#ffffff'), 0.35);
        v.scene.fog.color.set(el.dataset.hz || '#ffb27a');
        v.scene.fog.near = lerp(13, 16, 1 - L.amt); v.scene.fog.far = lerp(74, 110, 1 - L.amt);
        mats.forEach((m) => { m.color.copy(L.cloudC); });
        wispMat.color.copy(L.cloudC); 
        sun.position.set(10.5, L.sy, -46); sunMat.opacity = L.glow; sun.visible = L.glow > 0.01 && L.sy < 27;
        lamps.forEach((m) => { m.emissiveIntensity = L.lamp * 2.2; }); cars.glass.emissiveIntensity = L.lamp * 1.6;
      }
      // while the sun moves, redraw its shadow only a few times a second
      if (stale && v.key.castShadow && (reduce || t - drawn > 0.14)) { v.key.shadow.needsUpdate = true; stale = false; drawn = t; }
      const T = reduce ? 0 : t;
      puffs.forEach((s) => {
        const u = s.userData, on = smooth(u.rank - 0.12, u.rank + 0.1, L.amt * 1.1);
        s.visible = on > 0.02; if (!s.visible) return;
        s.position.set(u.x + Math.sin(T * u.v + u.o) * 0.7, u.y + L.lift * (0.6 + u.rank) + Math.sin(T * 0.3 + u.o) * 0.04, u.z);
        s.scale.set(u.w * (0.6 + 0.4 * on), u.h * (0.4 + 0.6 * on), 1);
      });
      wisps.forEach((s) => { const u = s.userData; s.position.set(((u.x + 30 + T * 0.12) % 60) - 30, u.y, u.z); });
      const run = reduce ? 9 : (T * 0.75 + 9) % 46;
      cars.forEach((c, i) => { const x = -17 + run - i * 0.92; c.visible = x > -16 && x < 13; c.position.set(x, TRACK_Y, trackZ(x)); c.rotation.y = 0.024 * (x + 1); });
      const bx = reduce ? 14 : (T * 0.5 + 10) % 40;
      birds.forEach((b) => { const u = b.userData, f = Math.sin(T * 7 + u.o) * 0.5; b.position.set(-4 + bx * 0.6 - Math.abs(u.dx), 6.3 + Math.sin(T * 0.6) * 0.2 + u.dx * 0.12, -6 + u.dz); u.l.rotation.z = f; u.r.rotation.z = -f; });
      return !reduce;
    },
  };
}
