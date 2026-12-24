
/* ---------- a cut through the ground: one unit is five metres ---------- */

const BORE = { x: 2.2, r: 0.17, bottom: -23.6, enter: -17.8, level: -13.2 };
const MAIN = [[-2.5, 0.05], [-2.42, -0.5], [-2.12, -1.35], [-2.3, -2.5], [-1.3, -3.9], [-0.35, -5.1], [-0.85, -7.3], [0.15, -9.1], [1.0, -10.6], [0.35, -12.7], [-0.75, -14.5], [0.35, -16.3], [1.45, -17.25], [2.2, -17.8]];
const CRACKS = [
  [[-2.3, -2.5], [-3.6, -3.7], [-5.2, -4.4], [-8.8, -5.0]], [[-0.35, -5.1], [1.2, -5.7], [3.3, -5.5], [6.2, -6.6], [9, -6.7]],
  [[-0.85, -7.3], [-2.6, -8.5], [-4.6, -8.7], [-9, -10.4]], [[1.0, -10.6], [2.9, -10.1], [5.4, -11.2], [9, -11.0]],
  [[-0.75, -14.5], [-2.5, -14.9], [-4.4, -16.4], [-9, -16.6]], [[2.2, -17.8], [4.1, -18.5], [6.4, -18.1], [9, -19.4]], [[-3.6, -3.7], [-4.0, -5.8], [-5.9, -7.2], [-6.4, -9.4]], [[5.4, -11.2], [5.0, -13.2], [6.3, -15.0], [6.0, -18.1]],
];
const crackCurve = (pts, z = 0) => new CatmullRomCurve3(pts.map(([x, y]) => V(x, y, z)), false, 'centripetal');

function rockFace() {
  const W = 10, D = 27, nx = low ? 170 : 300, ny = low ? 400 : 720, N = (nx + 1) * (ny + 1);
  // how far each spot is from a crack, drawn once on a grid
  const lines = [MAIN.slice(3), ...CRACKS].map((l, i) => ({ pts: crackCurve(l).getPoints(70), w: i ? 0.1 : 0.17 }));
  const near = new Float32Array(N).fill(9), dx = W * 2 / nx, dy = D / ny;
  lines.forEach(({ pts, w }) => pts.forEach((p, q) => {
    const b = pts[Math.min(q + 1, pts.length - 1)];
    for (let s = 0; s < 3; s++) {
      const px = lerp(p.x, b.x, s / 3), py = lerp(p.y, b.y, s / 3), ci = Math.round((px + W) / dx), cj = Math.round(-py / dy), ri = Math.ceil(0.5 / dx), rj = Math.ceil(0.5 / dy);
      for (let j = Math.max(0, cj - rj); j <= Math.min(ny, cj + rj); j++) for (let i = Math.max(0, ci - ri); i <= Math.min(nx, ci + ri); i++) {
        const d = Math.hypot(i * dx - W - px, -j * dy - py) / (w * (0.7 + 0.6 * noise2(px * 2, py * 2))); const k = j * (nx + 1) + i; if (d < near[k]) near[k] = d;
      }
    }
  }));
  const pos = new Float32Array(N * 3), cc = new Float32Array(N * 3), uv = new Float32Array(N * 2), idx = [], c = new Color();
  const top = col('#6d3524'), red = col('#b4532f'), gravel = col('#c08a5e'), pale = col('#c9b7ad'), pink = col('#b8928a'), grey = col('#8d8589'), dark = col('#4c4650'), wet = col('#24474c');
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = -W + i * dx, y = -j * dy, n = fbm(x * 1.2 + 11, y * 1.2 + 5), n2 = noise2(x * 7, y * 7), e = near[k];
    const s1 = -0.42 + (n - 0.5) * 0.35, s2 = -2.6 + (fbm(x * 0.7, 3) - 0.5) * 2.2;     // foot of the soil, foot of the weathered rock
    const inSoil = smooth(s1 - 0.08, s1 + 0.08, y), solid = smooth(s2 + 0.3, s2 - 0.3, y);
    // gneiss: thin light and dark bands that bend
    const band = Math.sin((y * 3.4 + x * 0.9 + fbm(x * 0.55, y * 0.5) * 9) * 2.1), b2 = Math.sin((y * 9 + x * 2.1 + fbm(x * 0.6, y * 0.5) * 22) * 1.7);
    c.lerpColors(gravel, red, clamp(n * 1.4 - 0.1, 0, 1)); c.lerp(pale, 0.5 * smooth(0.6, 0.72, noise2(x * 15, y * 15)) * (1 - inSoil));
    const r = col('#a99a98').lerp(pink, smooth(0.1, 0.9, band)).lerp(grey, smooth(0.2, 1, -band) * 0.8).lerp(dark, smooth(0.75, 1, b2) * 0.4);
    c.lerp(r, solid); c.lerp(red, inSoil * 0.8); c.lerp(top, smooth(-0.2, -0.02, y) * 0.9);
    c.lerp(wet, solid * smooth(2.1, 0.8, e) * 0.85);
    c.multiplyScalar((0.82 + n2 * 0.3) * lerp(1, 0.74, smooth(-3, -24, y)));
    let z = (n - 0.5) * 0.5 * lerp(0.6, 1, solid) + (n2 - 0.5) * 0.06 + band * 0.02 * solid - (1 - solid) * (1 - inSoil) * 0.05;
    z -= 0.55 * smooth(1.35, 0.35, e) * solid + 0.12 * smooth(1.35, 0.35, e) * (1 - solid);
    z -= 0.55 * smooth(BORE.r + 0.14, BORE.r + 0.02, Math.abs(x - BORE.x)) * (y > BORE.bottom ? 1 : 0);
    pos.set([x, y, z], k * 3); uv.set([x * 0.5, y * 0.5], k * 2); cc.set([c.r, c.g, c.b], k * 3);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, d = a + nx + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('color', new BufferAttribute(cc, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new Mesh(g, std('#ffffff', 0.9, 0, { vertexColors: true, map: canvasNoise(256, 170, 265, 7, 11) }));
}

// Water lying in a crack: a flat ribbon with moving light.
function ribbon(curve, w, mat, seg = 90) {
  const pts = curve.getPoints(seg), pos = [], uv = [], idx = []; let len = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(seg, i + 1)], t = b.clone().sub(a).normalize(), k = w * (0.55 + 0.7 * noise2(p.x * 2, p.y * 2)); if (i) len += p.distanceTo(pts[i - 1]);
    pos.push(p.x - t.y * k, p.y + t.x * k, -0.24, p.x + t.y * k, p.y - t.x * k, -0.24); uv.push(0, len, 1, len);
    if (i < seg) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
  return new Mesh(g, mat);
}

function groundView(M, el) {
  const g = new Group(), R = rng(9), out = document.getElementById('depth-out');
  g.add(rockFace());

  // the land on top
  const lawn = new PlaneGeometry(24, 14, 90, 50); lawn.rotateX(-Math.PI / 2); const lp = lawn.attributes.position, lc = new Float32Array(lp.count * 3), ca = new Color();
  const tankAt = (x, z) => Math.hypot((x + 4.6) / 3.4, (z + 4.2) / 2.6);
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), z = lp.getZ(i) - 7.0, q = tankAt(x, z), n = fbm(x * 1.2, z * 1.2);
    lp.setZ(i, z); lp.setY(i, (z > -0.06 ? 0 : (n - 0.4) * 0.16) - 0.5 * smooth(1.05, 0.7, q) + 0.32 * Math.exp(-Math.pow((q - 1.22) / 0.14, 2)));
    ca.set('#7da04a').lerp(col('#a65a36'), smooth(0.5, 0.72, n) * 0.8 + 0.5 * Math.exp(-Math.pow((q - 1.2) / 0.16, 2))); lc.set([ca.r, ca.g, ca.b], i * 3);
  }
  lawn.setAttribute('color', new BufferAttribute(lc, 3)); lawn.computeVertexNormals(); g.add(new Mesh(lawn, M.rock));
  const pond = new Mesh(new CircleGeometry(1, 48), std('#3f8f86', 0.08, 0, { normalMap: M.wave, normalScale: new Vector2(0.2, 0.2) })); pond.rotation.x = -Math.PI / 2; pond.scale.set(3.4, 2.6, 1); pond.position.set(-4.6, -0.1, -4.2); g.add(pond);
  const stones = []; for (let i = 0; i < 60; i++) { const x = -9 + R() * 18, z = -0.6 - R() * 11, s = 0.08 + Math.pow(R(), 3) * 0.75; if (tankAt(x, z) < 1.25 || Math.hypot(x - 3.2, z + 1) < 1.9) continue; stones.push({ p: [x, s * 0.3, z], s: [s * 1.2, s * 0.8, s], r: [0, R() * 6, 0], c: tint('#bfa9a2', 0.1, R) }); }
  g.add(inst(blobGeo(3, 0.32, 5, 0.5, 0.4), M.rock, stones));
  const cr = [], tr = []; [[-0.6, -2.6, 1.0], [0.9, -5.2, 1.2], [6.6, -3.4, 1.1], [-8.4, -1.8, 1.0], [5.2, -7, 1.2]].forEach(([x, z, s]) => { tr.push({ p: [x, 0.45 * s, z], s: [s, s, s] }); for (let i = 0; i < 11; i++) { const a = i * 2.4, d = i ? 0.55 * s : 0; cr.push({ p: [x + Math.cos(a) * d, 1.25 * s + R() * 0.2 + (i ? 0 : 0.2), z + Math.sin(a) * d], s: [0.5 * s, 0.4 * s, 0.5 * s], r: [0, R() * 6, 0], c: tint(R() < 0.5 ? '#3f7a3c' : '#2f6636', 0.08, R) }); } });
  g.add(inst(blobGeo(3, 0.42, 4), M.leaves, cr), inst(new CylinderGeometry(0.07, 0.1, 1, 8), M.bark, tr));
  const gr = []; for (let i = 0; i < 260; i++) { const x = -9.5 + R() * 19; if (Math.abs(x - BORE.x) < 0.45) continue; gr.push({ p: [x, 0.05, -0.03 - R() * 0.5], s: [0.022, 0.12 + R() * 0.16, 0.022], r: [(R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5], c: tint('#86ab4c', 0.16, R) }); }
  g.add(inst(new ConeGeometry(1, 1, 4), std('#ffffff', 0.85), gr, false));
  // pump room and the raised tank
  const ph = new Group(); ph.add(box(1.5, 1.0, 1.1, std('#e9e4e2', 0.9), 0, 0.5, 0), box(1.75, 0.08, 1.35, M.concrete, 0, 1.03, 0), box(0.34, 0.66, 0.03, std('#2f7f78', 0.6), -0.36, 0.34, 0.56), box(0.36, 0.26, 0.03, M.dark, 0.34, 0.58, 0.56));
  [-0.55, 0.55].forEach((x) => [-0.4, 0.4].forEach((z) => ph.add(cyl(0.035, 0.035, 0.5, M.steelDk, x * 0.6, 1.3, z * 0.7, 8))));
  ph.add(cyl(0.46, 0.46, 0.75, std('#2b2a33', 0.6), 0, 1.93, 0, 32), cyl(0.2, 0.46, 0.14, std('#2b2a33', 0.6), 0, 2.37, 0, 32)); ph.position.set(4.0, 0, -1.5); g.add(ph);
  // the bore: casing in the loose ground, a rising pipe and the pump
  const half = (r, h, m, y, z = 0) => { const o = new Mesh(new CylinderGeometry(r, r, h, 28, 1, true, Math.PI / 2, Math.PI), m); o.position.set(BORE.x, y, z); return o; };
  g.add(half(BORE.r, 3.6, std('#a9b1b5', 0.35, 0.7, { side: DoubleSide }), -1.6, -0.12), half(BORE.r - 0.01, 20.4, std('#57505a', 0.9, 0, { side: DoubleSide }), -13.4, -0.14));
  const bw = std('#5fd0c0', 0.1, 0, { transparent: true, opacity: 0.45 }); const bh = BORE.level - BORE.bottom; g.add(cyl(BORE.r * 0.9, BORE.r * 0.9, bh, bw, BORE.x, BORE.bottom + bh / 2, -0.16));
  const pipe = std('#3f7fb8', 0.35, 0, { transparent: true, opacity: 0.55 });
  g.add(cyl(0.062, 0.062, 21.9, pipe, BORE.x, -10.4, -0.06, 16));
  g.add(cyl(0.1, 0.1, 1.3, M.steel, BORE.x, -21.9, -0.06), cyl(0.085, 0.085, 0.35, M.steelDk, BORE.x, -21.1, -0.06), cyl(0.02, 0.1, 0.12, M.steelDk, BORE.x, -22.6, -0.06));
  g.add(cyl(0.2, 0.2, 0.1, M.steelDk, BORE.x, 0.05, -0.05), beam(V(BORE.x, 0.5, -0.05), V(3.1, 0.5, -0.05), 0.062, pipe), ball(0.075, M.steelDk, BORE.x, 0.5, -0.05), beam(V(3.1, 0.5, -0.05), V(3.1, 0.5, -1.0), 0.062, pipe), ball(0.075, M.steelDk, 3.1, 0.5, -0.05));

  // water in the cracks
  const ft = tex(64, 256, (c, w, h) => { const q = rng(4); c.fillStyle = '#2f9f92'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(190,255,240,${0.08 + q() * 0.3})`; const y = q() * h, l = 20 + q() * 60, x = q() * w; [0, h, -h].forEach((o) => c.fillRect(x, y + o, 1 + q() * 3, l)); } });
  ft.wrapS = ft.wrapT = RepeatWrapping; ft.repeat.set(1, 0.35);
  const wm = new MeshStandardMaterial({ color: '#ffffff', map: ft, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.5, roughness: 0.15, side: DoubleSide });
  [MAIN.slice(3), ...CRACKS].forEach((l, i) => g.add(ribbon(crackCurve(l), i ? 0.055 : 0.1, wm)));

  // the drop we follow, and the ones behind it
  const down = new CatmullRomCurve3([V(-2.5, 3.0, 0.2), ...MAIN.map(([x, y], i) => V(x, y, i < 4 ? 0.16 : 0.02))], false, 'centripetal');
  const up = new CatmullRomCurve3([V(2.2, -17.8, 0.05), V(2.2, -19, 0.08), V(2.2, -21, 0.1), V(2.2, -12, 0.1), V(2.2, 0.5, 0.1), V(3.1, 0.5, 0.1)], false, 'catmullrom', 0.1);
  const at = (p, o) => (p < 0.76 ? down.getPointAt(clamp(p / 0.76, 0, 1), o) : up.getPointAt(clamp((p - 0.76) / 0.24, 0, 1), o));
  const dm = std('#8fdccf', 0.05, 0.1, { emissive: '#3fae9c', emissiveIntensity: 0.4 });
  const drop = new Mesh(lathe([[0, -0.15], [0.07, -0.135], [0.125, -0.085], [0.145, -0.015], [0.125, 0.06], [0.08, 0.13], [0.035, 0.2], [0, 0.27]], 28), dm); g.add(drop);
  const halo = new Sprite(new SpriteMaterial({ map: tex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(150,255,232,.42)'); q.addColorStop(1, 'rgba(110,235,210,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending })); halo.scale.setScalar(1.15); g.add(halo);
  const NB = 70, beads = new InstancedMesh(new SphereGeometry(0.045, 10, 8), dm, NB); beads.frustumCulled = false; g.add(beads);
  const lamp = new Mesh(); const P = new Vector3(), Q = new Vector3(), look = new Vector3(), T = new Vector3();
  let pp = -1, last = '';
  const camTo = (p, v) => {
    const wide = smooth(0.7, 1.4, v.aspect || 1.6), dist = lerp(8.4, 6.6, wide), air = smooth(-1.2, 1.2, P.y);
    T.set(P.x * 0.65 - lerp(0.0, 1.5, wide), P.y + lerp(-1.35, 0.1, wide) + air * 0.35, 0);
    look.copy(T); v.camera.position.set(T.x + 0.35, T.y + 0.5 + air * 0.7, dist); v.camera.lookAt(look);
  };
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.08, rot: 0, sun: [-3, 5, 7], envI: 0.55, fov: 42,
    fit(camera) { camera.fov = 42; },
    update(t, dt, v, reduce) {
      const want = clamp(parseFloat(el.dataset.p || '0'), 0, 1);
      if (pp < 0 || reduce) pp = want; else pp = ease(pp, want, dt, 7);
      at(pp, P); drop.position.copy(P); halo.position.copy(P).setZ(P.z + 0.1);
      const falling = smooth(0.2, 0.9, P.y); drop.scale.set(1, lerp(0.86, 1.1, falling), 1); drop.visible = halo.visible = pp < 0.995;
      const tt = reduce ? 0 : t * 0.016;
      for (let i = 0; i < NB; i++) { at((i / NB + tt) % 1, Q); tmp.position.copy(Q); tmp.scale.setScalar(Q.y > 0.6 && Q.x < 0 ? 0.6 : 0.8 + 0.4 * hash2(i, 2)); tmp.updateMatrix(); beads.setMatrixAt(i, tmp.matrix); }
      beads.instanceMatrix.needsUpdate = true; tmp.scale.setScalar(1);
      if (!reduce) ft.offset.y = t * 0.12;
      camTo(pp, v);
      const deep = smooth(0.5, -6, P.y); v.key.intensity = lerp(2.8, 1.7, deep); v.hemi.intensity = lerp(1.0, 0.7, deep);
      const m = P.y > 0.02 ? 0 : Math.round(-P.y * 5), s = m ? `${m} m` : 'Ground level';
      if (out && s !== last) { out.textContent = last = s; document.documentElement.style.setProperty('--depth', clamp(m / 105, 0, 1).toFixed(3)); }
      return Math.abs(pp - want) > 0.0005;
    },
  };
}
