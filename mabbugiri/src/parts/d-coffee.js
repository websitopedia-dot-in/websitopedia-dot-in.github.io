
/* ---------- leaves ---------- */

// A pointed leaf along +x, folded a little at the midrib and curved down.
function leafGeo(len = 1, wid = 0.36, fold = 0.25, droop = 0.25, nx = 10) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, w = wid * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.85) * 0.5;
    for (let j = -2; j <= 2; j++) {
      const k = j / 2, wav = Math.sin(u * 22) * 0.012 * Math.abs(k) * len;
      pos.push(u * len, Math.abs(k) * w * fold * len * 2 - droop * u * u * len + wav, k * w * len);
      uv.push(u, k * 0.5 + 0.5);
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function leafTex(base, vein, dark) {
  return tex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, dark); gr.addColorStop(0.5, base); gr.addColorStop(1, dark);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = vein; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.lineWidth = 1.6;
    for (let x = 14; x < w; x += 22) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 14, h / 2 + s * 34, x + 30, h / 2 + s * 58); g.stroke(); }
  });
}
const leafMat = (base, vein, dark, rough = 0.45) => std('#ffffff', rough, 0, { map: leafTex(base, vein, dark), side: DoubleSide });

/* ---------- the shade garden: a cut block of hillside, four layers ---------- */

const gardenTop = (x, z) => 0.16 * x + 0.05 * Math.sin(x * 2.3 + z) + 0.04 * Math.sin(z * 3.1 + 1);
function soilTex() {
  return tex(1024, 256, (g, w, h) => {
    const R = rng(9);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#4a2c1e'); gr.addColorStop(0.14, '#5d3323'); gr.addColorStop(0.24, '#a2452b'); gr.addColorStop(0.62, '#bb5a35'); gr.addColorStop(0.8, '#c98457'); gr.addColorStop(1, '#a98d74');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = R() * h; g.fillStyle = `rgba(${R() < 0.5 ? '60,25,12' : '240,180,140'},${0.05 + R() * 0.14})`; g.beginPath(); g.ellipse(R() * w, y, 1 + R() * 6, 1 + R() * 3, 0, 0, 6.29); g.fill(); }
    for (let i = 0; i < 46; i++) { const y = h * (0.7 + R() * 0.3), r = 5 + R() * 15; g.fillStyle = ['#b7a08a', '#9b8570', '#c9b6a2'][(R() * 3) | 0]; g.beginPath(); g.ellipse(R() * w, y, r * 1.4, r, R(), 0, 6.29); g.fill(); }
    // fine roots
    g.strokeStyle = 'rgba(235,205,170,.55)';
    for (let i = 0; i < 60; i++) { let x = R() * w, y = 14; g.lineWidth = 0.7 + R() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 34; y += 8 + R() * 16; g.lineTo(x, y); } g.stroke(); }
  });
}
function gardenBlock(W, D, H) {
  const g = new Group(), n = 48, m = 24;
  const top = new PlaneGeometry(W, D, n, m); top.rotateX(-Math.PI / 2);
  const p = top.attributes.position, cc = new Float32Array(p.count * 3), a = col('#5f3b26'), b = col('#4f7a3c'), c = new Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, gardenTop(x, z)); c.lerpColors(a, b, smooth(0.42, 0.68, fbm(x * 2.4 + 4, z * 2.4))); cc.set([c.r, c.g, c.b], i * 3); }
  top.setAttribute('color', new BufferAttribute(cc, 3)); top.computeVertexNormals();
  const tm = new Mesh(top, std('#ffffff', 0.95, 0, { vertexColors: true })); tm.receiveShadow = true; g.add(tm);
  const mat = std('#ffffff', 0.95, 0, { map: soilTex() });
  const side = (x0, z0, x1, z1) => {
    const pos = [], uv = [], idx = [], N = 40, len = Math.hypot(x1 - x0, z1 - z0);
    for (let i = 0; i <= N; i++) { const t = i / N, x = lerp(x0, x1, t), z = lerp(z0, z1, t); pos.push(x, gardenTop(x, z), z, x, -H, z); uv.push(t * len / W, 1, t * len / W, 0); if (i < N) { const a0 = i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3); } }
    const q = new BufferGeometry(); q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); q.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); q.setIndex(idx); q.computeVertexNormals();
    const o = new Mesh(q, mat); o.receiveShadow = true; g.add(o);
  };
  const w = W / 2, d = D / 2;
  side(-w, d, w, d); side(w, d, w, -d); side(w, -d, -w, -d); side(-w, -d, -w, d);
  return g;
}

// Fades a layer towards the section's dark green, so the chosen layer stands out.
function ghostable(mats) {
  const u = { value: 0 }, c = { value: col('#1d4a42') };
  mats.forEach((m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGhost = u; s.uniforms.uGhostC = c;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGhost; uniform vec3 uGhostC;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uGhostC * (0.45 + 0.9 * dot(outgoingLight, vec3(0.33))), uGhost);\n#include <opaque_fragment>');
    };
  });
  return u;
}

function gardenView(M, el) {
  const g = new Group(), R = rng(31), W = 4.2, D = 2.1, H = 0.75;
  g.add(gardenBlock(W, D, H));
  const layers = { canopy: new Group(), pepper: new Group(), coffee: new Group(), ground: new Group() };
  Object.values(layers).forEach((l) => g.add(l));
  const lm = () => std('#ffffff', 0.85, 0, { vertexColors: true });
  const m = {
    crown: lm(), bark: std('#7a604c', 0.95), oakBark: std('#8d8576', 0.95), fruit: std('#a9b04a', 0.8),
    pepLeaf: leafMat('#3f9a4c', 'rgba(210,240,180,.8)', '#2a7a3c'), pepVine: std('#5d7a3a', 0.8), corn: std('#ffffff', 0.5),
    cofLeaf: leafMat('#25663a', 'rgba(170,215,150,.7)', '#174c2a', 0.35), cofWood: std('#7a6550', 0.9), cherry: std('#ffffff', 0.32),
    turLeaf: leafMat('#7dbb4e', 'rgba(230,250,190,.8)', '#5ea23f'), rhizome: std('#e08a24', 0.7), litter: std('#ffffff', 0.95, 0, { side: DoubleSide }),
  };
  const ghosts = {
    canopy: ghostable([m.crown, m.bark, m.oakBark, m.fruit]), pepper: ghostable([m.pepLeaf, m.pepVine, m.corn]),
    coffee: ghostable([m.cofLeaf, m.cofWood, m.cherry]), ground: ghostable([m.turLeaf, m.rhizome, m.litter]),
  };

  // 1. shade trees: a jackfruit, a mango and two silver oaks behind
  const crowns = [], blob = blobGeo(2, 0.42, 4);
  const trunk = (pts, r0, r1, mat) => { const c = new CatmullRomCurve3(pts.map((p) => V(...p))), geo = new TubeGeometry(c, 24, 1, 10, false), p = geo.attributes.position; const cen = new Vector3(); for (let i = 0; i <= 24; i++) { c.getPoint(i / 24, cen); const r = lerp(r0, r1, i / 24) * (i === 0 ? 1.5 : 1); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; p.setXYZ(k, cen.x + (p.getX(k) - cen.x) * r, cen.y + (p.getY(k) - cen.y) * r, cen.z + (p.getZ(k) - cen.z) * r); } } geo.computeVertexNormals(); layers.canopy.add(new Mesh(geo, mat)); return c; };
  const T1 = [-1.15, -0.35], T2 = [1.25, -0.45];
  const y1 = gardenTop(...T1), y2 = gardenTop(...T2);
  const c1 = trunk([[T1[0], y1 - 0.05, T1[1]], [T1[0] + 0.03, y1 + 0.8, T1[1]], [T1[0] - 0.02, y1 + 1.6, T1[1]], [T1[0] + 0.05, y1 + 2.3, T1[1]]], 0.1, 0.05, m.bark);
  const c2 = trunk([[T2[0], y2 - 0.05, T2[1]], [T2[0] - 0.04, y2 + 0.8, T2[1] + 0.02], [T2[0] + 0.02, y2 + 1.6, T2[1]], [T2[0] - 0.05, y2 + 2.4, T2[1]]], 0.09, 0.045, m.bark);
  const crown = (x, y, z, r, n, base) => { for (let i = 0; i < n * 5; i++) { const a = i * 2.4, d = r * 0.92 * Math.sqrt((i + 0.5) / (n * 5)); crowns.push({ p: [x + Math.cos(a) * d, y + (0.34 * (1 - d * d / r / r) + (R() - 0.55) * 0.42) * r, z + Math.sin(a) * d * 0.8], s: [r * (0.24 + R() * 0.12), r * (0.17 + R() * 0.08), r * (0.24 + R() * 0.12)], r: [0, R() * 6, 0], c: tint(base, 0.07, R) }); } };
  crown(T1[0] + 0.05, y1 + 2.45, T1[1], 0.72, 9, '#3f8f4b'); crown(T2[0] - 0.05, y2 + 2.5, T2[1], 0.66, 8, '#2f7a45');
  [[-0.1, -0.85, 2.9], [0.45, -0.75, 2.6]].forEach(([x, z, h]) => { const y = gardenTop(x, z); trunk([[x, y - 0.05, z], [x, y + h * 0.5, z], [x, y + h, z]], 0.05, 0.02, m.oakBark); for (let i = 0; i < 26; i++) { const u = i / 26, a = i * 2.4, w = 0.27 * (1 - u * 0.75); crowns.push({ p: [x + Math.cos(a) * w * 0.7, y + h * (0.42 + u * 0.6), z + Math.sin(a) * w * 0.6], s: [0.15 - u * 0.06, 0.085, 0.15 - u * 0.06], r: [0, R() * 6, 0], c: tint('#7fa87c', 0.09, R) }); } });
  layers.canopy.add(inst(blob, m.crown, crowns));
  // branches into the crowns, and jackfruit on the trunk
  for (let i = 0; i < 5; i++) { const a = i * 1.3; layers.canopy.add(beam(V(T1[0] + 0.02, y1 + 1.9, T1[1]), V(T1[0] + Math.cos(a) * 0.42, y1 + 2.35, T1[1] + Math.sin(a) * 0.35), 0.022, m.bark), beam(V(T2[0], y2 + 1.95, T2[1]), V(T2[0] + Math.cos(a) * 0.4, y2 + 2.4, T2[1] + Math.sin(a) * 0.32), 0.02, m.bark)); }
  const jack = blobGeo(3, 0.12, 9);
  layers.canopy.add(inst(jack, m.fruit, [{ p: [T1[0] + 0.16, y1 + 1.5, T1[1] + 0.05], s: [0.085, 0.14, 0.085] }, { p: [T1[0] - 0.15, y1 + 1.72, T1[1] + 0.06], s: [0.075, 0.12, 0.075] }, { p: [T1[0] + 0.05, y1 + 1.8, T1[1] + 0.15], s: [0.065, 0.1, 0.065] }]));

  // 2. pepper vines up both trunks
  const pl = leafGeo(0.17, 0.75, 0.2, 0.3, 6), pLeaves = [], corns = [];
  [[c1, 0.1, 0.05], [c2, 0.09, 0.045]].forEach(([c, r0, r1], q) => {
    for (let s = 0; s < 2; s++) {
      const pts = []; for (let i = 0; i <= 60; i++) { const t = i / 60 * 0.8, a = i * 0.33 + s * 3.1 + q, p = c.getPoint(t), r = lerp(r0, r1, t) + 0.016; pts.push(V(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r)); }
      layers.pepper.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 120, 0.009, 5, false), m.pepVine));
      for (let i = 3; i < 60; i++) {
        const p = pts[i], t = i / 60 * 0.8, o = c.getPoint(t), a = Math.atan2(p.z - o.z, p.x - o.x) + (R() - 0.5) * 1.1;
        pLeaves.push({ p: [p.x, p.y, p.z], s: 0.75 + R() * 0.45, r: [(R() - 0.5) * 0.7, -a, 0.35 - R() * 0.5], c: tint('#ffffff', 0.12, R) });
        if (i % 4 === 1) { const rr = lerp(r0, r1, t) + 0.09; for (let k = 0; k < 9; k++) corns.push({ p: [o.x + Math.cos(a + 0.4) * rr + (k % 2 ? 0.007 : -0.007), p.y - 0.02 - k * 0.0135, o.z + Math.sin(a + 0.4) * rr + (k % 3 - 1) * 0.006], s: 0.0105, c: R() < 0.2 ? '#c8432d' : '#5d8f3a' }); }
      }
    }
  });
  layers.pepper.add(inst(pl, m.pepLeaf, pLeaves), inst(new SphereGeometry(1, 8, 6), m.corn, corns, false));

  // 3. coffee bushes under the trees
  const cl = leafGeo(0.2, 0.42, 0.22, 0.35, 7), cLeaves = [], cher = [];
  const bushes = [[-1.7, 0.45, 0.95], [-0.72, 0.55, 1.1], [-0.35, -0.2, 0.95], [0.35, 0.5, 1.15], [0.75, -0.2, 0.95], [1.65, 0.35, 1.0], [-1.75, -0.6, 0.85]];
  bushes.forEach(([x, z, s]) => {
    const y = gardenTop(x, z);
    layers.coffee.add(cyl(0.012, 0.022, 0.72 * s, m.cofWood, x, y + 0.36 * s, z, 7));
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4 + R(), h = y + (0.12 + k * 0.058) * s, len = (0.36 - k * 0.022) * s;
      const tipX = x + Math.cos(a) * len, tipZ = z + Math.sin(a) * len, tipY = h - 0.06 * s + k * 0.004;
      layers.coffee.add(beam(V(x, h, z), V(tipX, tipY, tipZ), 0.005, m.cofWood, 5));
      for (let i = 1; i <= 4; i++) {
        const t = i / 4, px = lerp(x, tipX, t), py = lerp(h, tipY, t), pz = lerp(z, tipZ, t);
        for (const sd of [-1, 1]) cLeaves.push({ p: [px, py, pz], s: (0.8 + R() * 0.35) * s, r: [sd * -0.25, -(a + sd * (0.95 + R() * 0.3)), 0.12 + (R() - 0.5) * 0.3], c: tint('#ffffff', 0.16, R) });
        if (i < 4) for (let b = 0; b < 5; b++) { const q = b * 1.256 + R(); cher.push({ p: [px + Math.cos(q) * 0.021, py - 0.008 + Math.sin(q) * 0.012, pz + Math.sin(q) * 0.021], s: 0.0165, c: ['#c61f35', '#d6303a', '#a3152c', '#e07a2a', '#c61f35', '#7f9a3a'][(R() * 6) | 0] }); }
      }
    }
    for (let q = 0; q < 6; q++) cLeaves.push({ p: [x, y + 0.72 * s, z], s: 0.85 * s, r: [0, q * 1.05, 0.55], c: tint('#ffffff', 0.12, R) });
  });
  layers.coffee.add(inst(cl, m.cofLeaf, cLeaves), inst(new SphereGeometry(1, 10, 8), m.cherry, cher));

  // 4. the ground: turmeric and ginger, fallen leaves, roots in the cut face
  const tl = leafGeo(0.4, 0.3, 0.3, 0.3, 8), tLeaves = [], rhi = [], lit = [];
  [[-1.25, 0.82], [-0.98, 0.88], [-0.15, 0.86], [0.12, 0.9], [0.85, 0.86], [1.12, 0.84], [1.38, 0.88], [1.9, 0.8], [-1.95, 0.86]].forEach(([x, z]) => {
    const y = gardenTop(x, z);
    for (let k = 0; k < 6; k++) tLeaves.push({ p: [x, y, z], s: 0.75 + R() * 0.4, r: [0, k * 1.05 + R() * 0.5, 1.05 + R() * 0.3], c: tint('#ffffff', 0.1, R) });
    for (let k = 0; k < 6; k++) rhi.push({ p: [x + (k - 2.5) * 0.035, y - 0.09 - (k % 3) * 0.03, D / 2 + 0.002], s: [0.032, 0.021, 0.02], r: [0, 0, (R() - 0.5) * 1.6] });
  });
  const litG = leafGeo(0.11, 0.42, 0.3, 0.15, 5);
  for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * W * 0.98, z = (R() - 0.5) * D * 0.97; lit.push({ p: [x, gardenTop(x, z) + 0.008 + R() * 0.012, z], s: 0.6 + R() * 0.7, r: [(R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.4], c: tint(['#8d5a34', '#a8743f', '#6e4227', '#b98a4a'][(R() * 4) | 0], 0.08, R) }); }
  layers.ground.add(inst(tl, m.turLeaf, tLeaves), inst(new SphereGeometry(1, 10, 8), m.rhizome, rhi), inst(litG, m.litter, lit));

  // sun flecks through the leaves
  const beamMat = new MeshBasicMaterial({ color: '#ffe3a1', transparent: true, opacity: 0.05, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  const rays = []; for (let i = 0; i < 5; i++) { const q = new Mesh(new CylinderGeometry(0.05, 0.16, 2.9, 12, 1, true), beamMat); q.position.set(-1.3 + i * 0.62, 1.35, 0.25 + (i % 2) * 0.25); q.rotation.z = -0.42; g.add(q); rays.push(q); }

  shade(g);
  const cur = { canopy: 0, pepper: 0, coffee: 0, ground: 0 };
  return {
    group: g, spin: 0.08, still: true, rot: -0.32, clamp: 0.55, sway: 0.1, elev: 0.2, look: 0.98, back: 0.08, margin: 1.0, fov: 27,
    size: { w: 4.7, h: 4.3 }, center: { x: 0, z: 0 }, sun: [-3, 6, 3.4], cast: 4, envI: 0.7,
    update(t, dt, v, reduce) {
      const want = el.dataset.layer || 'all'; let busy = false;
      for (const k in cur) {
        const to = want === 'all' || want === k ? 0 : 0.9;
        cur[k] = reduce ? to : cur[k] + (to - cur[k]) * Math.min(1, dt * 5);
        if (Math.abs(cur[k] - to) > 0.004) busy = true;
        ghosts[k].value = cur[k];
      }
      beamMat.opacity = (want === 'all' || want === 'canopy' ? 0.055 : 0.015) + (reduce ? 0 : Math.sin(t * 0.7) * 0.01);
      if (!reduce) layers.canopy.rotation.z = Math.sin(t * 0.6) * 0.003;
      return !reduce || busy;
    },
  };
}

/* ---------- one branch through the year ---------- */

function flowerGeo() {
  const s = new Shape();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283, p = (r, b) => [Math.cos(a + b) * r, Math.sin(a + b) * r];
    if (i === 0) s.moveTo(...p(0.16, -0.6));
    s.bezierCurveTo(...p(0.5, -0.34), ...p(0.85, -0.24), ...p(1, 0)); s.bezierCurveTo(...p(0.85, 0.24), ...p(0.5, 0.34), ...p(0.16, 0.6));
  }
  const g = new ShapeGeometry(s, 6), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const r = Math.hypot(q.getX(i), q.getY(i)); q.setZ(i, r * r * 0.28); }
  g.computeVertexNormals(); return g;
}
// per month: flower 0-1, fruit size 0-1, ripeness 0-1 (green, yellow, red), share picked 0-1, rain 0-1
const YEAR = [
  null,
  { fl: 0, fr: 1, ripe: 1, pick: 0.86, rain: 0 }, { fl: 0.0, fr: 0, ripe: 0, pick: 1, rain: 0 },
  { fl: 0.75, fr: 0, ripe: 0, pick: 0, rain: 0.25 }, { fl: 1, fr: 0, ripe: 0, pick: 0, rain: 0.2 },
  { fl: 0.12, fr: 0.3, ripe: 0, pick: 0, rain: 0.1 }, { fl: 0, fr: 0.45, ripe: 0, pick: 0, rain: 0.7 },
  { fl: 0, fr: 0.62, ripe: 0, pick: 0, rain: 1 }, { fl: 0, fr: 0.76, ripe: 0.04, pick: 0, rain: 1 },
  { fl: 0, fr: 0.88, ripe: 0.16, pick: 0, rain: 0.8 }, { fl: 0, fr: 0.96, ripe: 0.52, pick: 0, rain: 0.3 },
  { fl: 0, fr: 1, ripe: 0.86, pick: 0.2, rain: 0 }, { fl: 0, fr: 1, ripe: 1, pick: 0.55, rain: 0 },
];
function basketGeo(M) {
  const g = new Group(), weave = tex(256, 128, (c, w, h) => {
    c.fillStyle = '#b98a4a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) for (let x = 0; x < w; x += 16) { const o = (y / 12) % 2 ? 8 : 0; c.fillStyle = '#d8ae6a'; c.fillRect(x + o + 1, y + 1, 13, 9); c.fillStyle = 'rgba(80,45,15,.35)'; c.fillRect(x + o + 1, y + 9, 13, 2); }
  });
  weave.wrapS = weave.wrapT = RepeatWrapping; weave.repeat.set(4, 1);
  const wall = std('#ffffff', 0.85, 0, { map: weave, side: DoubleSide });
  g.add(new Mesh(lathe([[0.0, 0], [0.42, 0], [0.5, 0.1], [0.62, 0.46]], 48), wall));
  const rim = new Mesh(new TorusGeometry(0.62, 0.032, 10, 48), std('#8d6230', 0.8)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.46; g.add(rim);
  const rim2 = rim.clone(); rim2.scale.setScalar(0.86); rim2.position.y = 0.2; rim2.material = rim.material; g.add(rim2);
  return g;
}
function branchView(M, el) {
  const g = new Group(), R = rng(14);
  const curve = new CatmullRomCurve3([V(-2.7, 1.3, -0.25), V(-1.6, 1.62, 0), V(-0.4, 1.74, 0.08), V(0.9, 1.6, 0.05), V(2.0, 1.2, 0), V(2.6, 0.86, 0)]);
  const wood = new TubeGeometry(curve, 90, 0.05, 10, false); { const p = wood.attributes.position, c = new Vector3(); for (let i = 0; i <= 90; i++) { curve.getPointAt(i / 90, c); const r = lerp(1.15, 0.35, i / 90) * (1 + 0.22 * Math.pow(Math.max(0, Math.cos(i / 90 * 6.283 * 7)), 12)); for (let j = 0; j <= 10; j++) { const k = i * 11 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); } } wood.computeVertexNormals(); }
  g.add(new Mesh(wood, std('#7d6a50', 0.9)));

  const lm = leafMat('#2c7a43', 'rgba(185,225,160,.75)', '#1a5a30', 0.3), lg = leafGeo(1.05, 0.4, 0.2, 0.38, 14), leaves = [], NODES = 7;
  const fruits = [], flowers = [];
  for (let n = 0; n < NODES; n++) {
    const t = (n + 0.55) / NODES * 0.97, p = curve.getPointAt(t), s = lerp(1, 0.62, n / NODES);
    for (const sd of [-1, 1]) leaves.push({ p: [p.x, p.y + 0.03, p.z + sd * 0.03], s: s * (0.92 + R() * 0.16), r: [sd * 0.35, -sd * (1.0 + R() * 0.25), 0.28 + R() * 0.12] });
    const count = 11 - (n >> 1);
    for (let i = 0; i < count; i++) {
      const a = i / count * 6.283 + n, ring = i % 2, off = 0.07 + ring * 0.03;
      const pos = V(p.x + (ring ? 0.075 : -0.055) + (R() - 0.5) * 0.05, p.y + Math.cos(a) * (off + 0.05) - 0.01, p.z + Math.sin(a) * (off + 0.06));
      fruits.push({ pos, s: 0.088 * (0.9 + R() * 0.2) * lerp(1, 0.82, n / NODES), a, rank: R(), ripe: (R() - 0.5) * 0.34 });
    }
    for (let i = 0; i < 15; i++) {
      const a = i / 15 * 6.283 + R() * 0.3, el2 = (R() - 0.5) * 1.5, d = V(Math.sin(el2), Math.cos(a) * Math.cos(el2), Math.sin(a) * Math.cos(el2));
      flowers.push({ pos: p.clone().addScaledVector(d, 0.14 + R() * 0.05), d, s: 0.13 * (0.8 + R() * 0.4), rank: R(), spin: R() * 6 });
    }
  }
  const leafI = inst(lg, lm, leaves); g.add(leafI);
  const top = new Group(); for (let i = 0; i < 2; i++) { const l = new Mesh(lg, lm); l.scale.setScalar(0.5); l.rotation.set(0, i ? 0.5 : -0.5, 0.1); top.add(l); } top.position.copy(curve.getPointAt(1)); g.add(top);

  const fMat = std('#ffffff', 0.28), fI = new InstancedMesh(new SphereGeometry(1, 20, 14), fMat, fruits.length);
  fI.instanceColor = new InstancedBufferAttribute(new Float32Array(fruits.length * 3), 3); fI.frustumCulled = false; fI.castShadow = true; g.add(fI);
  const tipI = new InstancedMesh(new SphereGeometry(1, 8, 6), std('#5a4a2c', 0.8), fruits.length); tipI.frustumCulled = false; g.add(tipI);
  const flI = new InstancedMesh(flowerGeo(), std('#ffffff', 0.55, 0, { side: DoubleSide, emissive: '#fff6ea', emissiveIntensity: 0.12 }), flowers.length); flI.frustumCulled = false; g.add(flI);
  const stI = new InstancedMesh(new SphereGeometry(1, 6, 5), std('#e3c25a', 0.6), flowers.length); stI.frustumCulled = false; g.add(stI);

  // the picking basket and its heap of cherries
  const basket = basketGeo(M); basket.position.set(0.25, 0, 0.55); g.add(basket);
  const heap = [], cr = [col(CHERRY), col('#a3152c'), col('#d6343c')];
  for (let i = 0; i < 190; i++) { const lay = i / 190, r = Math.sqrt(R()) * (0.34 + lay * 0.17), a = R() * 6.283; heap.push({ p: [Math.cos(a) * r, 0.1 + lay * 0.36 + (0.5 - r) * 0.22 * lay, Math.sin(a) * r], s: [0.062, 0.068, 0.062], c: cr[(R() * 3) | 0] }); }
  const heapI = inst(new SphereGeometry(1, 12, 9), std('#ffffff', 0.3), heap); basket.add(heapI);
  const core = new Mesh(new CylinderGeometry(0.5, 0.42, 0.02, 32), std('#8d1226', 0.6)); basket.add(core);

  // rain
  const NR = 90, rp = new Float32Array(NR * 6), rain = []; for (let i = 0; i < NR; i++) rain.push([-3.4 + R() * 6.8, R() * 3, -1 + R() * 2.2, 0.8 + R() * 0.5]);
  const rg = new BufferGeometry(); rg.setAttribute('position', new BufferAttribute(rp, 3));
  const rm = new LineBasicMaterial({ color: '#4f8fae', transparent: true, opacity: 0 }), rl = new LineSegments(rg, rm); rl.frustumCulled = false; g.add(rl);
  shade(g);

  const st = { ...YEAR[parseInt(el.dataset.month || '12', 10)] }, c = new Color(), G1 = col('#4f9a45'), G2 = col('#8db544'), YE = col('#f0a52a'), RE = col(CHERRY), RD = col('#96112a'), z = V(0, 0, 1);
  function paint() {
    fruits.forEach((f, i) => {
      const gone = f.rank < st.pick ? 1 : 0, s = gone ? 0 : f.s * smooth(0, 1, 0.12 + st.fr * 0.88) * (st.fr > 0.02 ? 1 : 0);
      const drop = f.pos;
      tmp.position.copy(drop); tmp.rotation.set(f.a, 0, 0); tmp.scale.set(tiny(s * 0.94), tiny(s * 1.12), tiny(s * 0.94)); tmp.updateMatrix(); fI.setMatrixAt(i, tmp.matrix);
      const d = V(0, Math.cos(f.a), Math.sin(f.a)).multiplyScalar(s * 1.08);
      tmp.position.copy(drop).add(d); tmp.scale.setScalar(tiny(s * 0.17)); tmp.updateMatrix(); tipI.setMatrixAt(i, tmp.matrix);
      const r = clamp(st.ripe + f.ripe * (1 - Math.abs(st.ripe * 2 - 1) * 0.6) * (st.ripe > 0.03 ? 1 : 0.2), 0, 1);
      if (r < 0.35) c.lerpColors(G1, G2, r / 0.35); else if (r < 0.6) c.lerpColors(G2, YE, (r - 0.35) / 0.25); else if (r < 0.82) c.lerpColors(YE, RE, (r - 0.6) / 0.22); else c.lerpColors(RE, RD, (r - 0.82) / 0.18 * 0.7);
      fI.setColorAt(i, c);
    });
    flowers.forEach((f, i) => {
      const s = f.s * smooth(f.rank * 0.6, f.rank * 0.6 + 0.35, st.fl);
      tmp.position.copy(f.pos); tmp.quaternion.setFromUnitVectors(z, f.d); tmp.rotateZ(f.spin); tmp.scale.setScalar(tiny(s)); tmp.updateMatrix(); flI.setMatrixAt(i, tmp.matrix);
      tmp.position.addScaledVector(f.d, 0.03); tmp.scale.setScalar(tiny(s * 0.17)); tmp.updateMatrix(); stI.setMatrixAt(i, tmp.matrix);
    });
    tmp.rotation.set(0, 0, 0);
    [fI, tipI, flI, stI].forEach((m) => { m.instanceMatrix.needsUpdate = true; }); fI.instanceColor.needsUpdate = true;
    const fill = st.fr > 0.98 ? st.pick : 0; heapI.count = Math.floor(fill / 0.86 * heap.length); heapI.visible = heapI.count > 0;
    core.visible = fill > 0.05; core.position.y = 0.05 + fill * 0.33; core.scale.set(1 + fill * 0.12, 1, 1 + fill * 0.12);
  }
  paint();
  return {
    group: g, spin: 0, still: true, sway: 0.09, rot: 0.05, clamp: 0.6, elev: 0.1, look: 0.82, back: 0.05, margin: 1.06, fov: 28,
    size: { w: 5.6, h: 2.4 }, center: { x: 0, z: 0 }, sun: [2.5, 5, 4], envI: 0.95, shadow: true,
    update(t, dt, v, reduce) {
      const to = YEAR[clamp(parseInt(el.dataset.month || '12', 10), 1, 12)]; let d = 0;
      for (const k in to) { const e = to[k] - st[k]; d = Math.max(d, Math.abs(e)); st[k] = reduce || Math.abs(e) < 0.003 ? to[k] : st[k] + e * Math.min(1, dt * 4.5); }
      if (d > 0.0001) paint();
      const wet = st.rain; rm.opacity = wet * 0.55; rl.visible = wet > 0.05;
      if (rl.visible) { rain.forEach(([x, y, zz, s], i) => { const yy = 3 - ((3 - y + (reduce ? 0 : t * 3.4 * s)) % 3); const on = i / NR < wet; rp.set(on ? [x + yy * 0.08, yy, zz, x + yy * 0.08 + 0.012, yy + 0.16, zz] : [0, -9, 0, 0, -9, 0], i * 6); }); rg.attributes.position.needsUpdate = true; }
      return !reduce || d > 0.003;
    },
  };
}
