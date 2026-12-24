
/* ---------- the cleaning column: five steps, one glass ---------- */

const ROW = 1.7, chY = (i) => ROW * (2.5 - i);   // six rows, the glass is row 5
function cleanView(M, el) {
  const g = new Group(), R = rng(23), CR = 0.62, CH = 1.24;
  const glass = std('#dff1f1', 0.06, 0, { transparent: true, opacity: 0.16, envMapIntensity: 0.5, depthWrite: false, side: DoubleSide });
  const water = std('#8edccd', 0.1, 0, { transparent: true, opacity: 0.2, depthWrite: false });
  const beds = [];
  for (let i = 0; i < 5; i++) {
    const y = chY(i), c = new Group(); c.position.y = y; g.add(c);
    const tube = cyl(CR, CR, CH, glass, 0, 0, 0, 48); tube.renderOrder = 5; c.add(tube);
    const w = cyl(CR * 0.95, CR * 0.95, CH - 0.06, water.clone(), 0, 0, 0, 40); w.renderOrder = 3; c.add(w);
    [CH / 2, -CH / 2].forEach((q) => { c.add(cyl(CR + 0.05, CR + 0.05, 0.075, M.steel, 0, q, 0, 48)); });
    [0.5, 2.6, 4.7].forEach((a) => c.add(cyl(0.018, 0.018, CH, M.steelDk, Math.cos(a) * (CR + 0.035), 0, Math.sin(a) * (CR + 0.035), 8)));
    c.add(cyl(0.15, 0.15, ROW - CH + 0.02, M.steelDk, 0, -ROW / 2, 0, 20));
    const bed = new Group(); c.add(bed); beds.push(bed);
  }
  g.add(cyl(0.15, 0.15, 0.9, M.steelDk, 0, chY(0) + CH / 2 + 0.45, 0, 20));
  const mats = [];
  // 1 sand
  { const l = []; for (let i = 0; i < 900; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * CR * 0.9, y = -0.58 + R() * 0.72, big = y < -0.36; l.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], s: big ? 0.055 + R() * 0.03 : 0.026 + R() * 0.018, c: tint(big ? '#a58f86' : '#d9b27a', 0.2, R) }); }
    const m = std('#ffffff', 0.9, 0, { transparent: true }); mats[0] = [m]; beds[0].add(inst(new IcosahedronGeometry(1, 1), m, l)); }
  // 2 carbon
  { const l = []; for (let i = 0; i < 420; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * CR * 0.88, y = -0.56 + R() * 0.72; l.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], s: [0.05 + R() * 0.03, 0.035 + R() * 0.03, 0.05 + R() * 0.03], r: [R() * 6, R() * 6, R() * 6], c: tint('#35303a', 0.14, R) }); }
    const m = std('#ffffff', 0.55, 0.1, { transparent: true }); mats[1] = [m]; beds[1].add(inst(new IcosahedronGeometry(1, 0), m, l)); }
  // 3 membrane: tight sheets, wound round and stacked
  { const mt = tex(256, 256, (c) => { c.fillStyle = '#f4f7f6'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(40,110,110,.6)'; for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { c.beginPath(); c.arc(x * 8 + (y % 2) * 4, y * 8 + 4, 1.5, 0, 7); c.fill(); } });
    const m = std('#ffffff', 0.5, 0, { map: mt, transparent: true, side: DoubleSide }); mats[2] = [m];
    [-0.42, -0.24, -0.06, 0.12].forEach((y) => { const d = cyl(CR * 0.92, CR * 0.92, 0.035, m, 0, y, 0, 48); beds[2].add(d); }); const e = std('#2f8f88', 0.5, 0, { transparent: true }); mats[2].push(e); [-0.42, -0.24, -0.06, 0.12].forEach((y) => { const o = new Mesh(new TorusGeometry(CR * 0.92, 0.024, 8, 48), e); o.rotation.x = Math.PI / 2; o.position.y = y; beds[2].add(o); }); }
  // 4 UV lamp
  const uv = new MeshStandardMaterial({ color: '#e6d9ff', emissive: '#8a5cff', emissiveIntensity: 2.2, transparent: true }); mats[3] = [uv];
  { beds[3].add(cyl(0.085, 0.085, 0.95, uv, 0, 0, 0, 20)); const cap = M.steel; [0.5, -0.5].forEach((y) => beds[3].add(cyl(0.11, 0.11, 0.08, cap, 0, y, 0))); }
  const glow = new Sprite(new SpriteMaterial({ map: tex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(150,110,255,.85)'); q.addColorStop(0.5, 'rgba(130,90,255,.32)'); q.addColorStop(1, 'rgba(120,80,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false })); glow.scale.set(1.5, 1.7, 1); glow.position.set(0, chY(3), 0); glow.renderOrder = 4; g.add(glow);
  // 5 ozone: fine bubbles from a small stone
  const bub = new InstancedMesh(new SphereGeometry(1, 10, 8), std('#ffffff', 0.1, 0, { transparent: true, opacity: 0.85, emissive: '#9fdcff', emissiveIntensity: 0.35 }), 90); bub.frustumCulled = false; g.add(bub); beds[4].add(cyl(0.2, 0.24, 0.09, M.steelDk, 0, -0.53, 0));

  // the glass at the end
  const gy = chY(5) - 0.02, gl = new Group(); gl.position.y = gy; g.add(gl);
  const tumbler = new Mesh(lathe([[0, -0.66], [0.4, -0.66], [0.43, -0.63], [0.53, 0.5], [0.5, 0.5], [0.405, -0.58], [0, -0.58]], 48), std('#e6f4f4', 0.05, 0, { transparent: true, opacity: 0.17, envMapIntensity: 0.45, depthWrite: false, side: DoubleSide })); tumbler.renderOrder = 6; gl.add(tumbler);
  const gw = std('#8fe0d2', 0.3, 0, { transparent: true, opacity: 0.42, envMapIntensity: 0.25, depthWrite: false }), gwm = new Mesh(lathe([[0, -0.57], [0.402, -0.57], [0.482, 0.28], [0, 0.28]], 40), gw); gwm.renderOrder = 3; gl.add(gwm);
  const stream = cyl(0.045, 0.035, 0.62, std('#a9e8dc', 0.05, 0, { transparent: true, opacity: 0.65 }), 0, 0.55, 0, 14); gl.add(stream);

  // what travels with the water: mud, smell, salt, germs, and germs that arrive at the end
  const T = [
    { geo: blobGeo(1, 0.5, 3, 0.7), mat: std('#8a5230', 0.95), n: 34, s: 0.052 },
    { geo: new SphereGeometry(1, 10, 8), mat: std('#c7c23a', 0.5, 0, { transparent: true, opacity: 0.75 }), n: 30, s: 0.048 },
    { geo: new BoxGeometry(1.5, 1.5, 1.5), mat: std('#ffffff', 0.35), n: 40, s: 0.03 },
    { geo: new CapsuleGeometry(0.55, 1.5, 4, 10), mat: std('#e0357f', 0.45), n: 24, s: 0.042 },
    { geo: new CapsuleGeometry(0.55, 1.1, 4, 10), mat: std('#6c9a1f', 0.5), n: 12, s: 0.04 },
  ];
  const top = chY(0) + 0.9, stopY = (k) => chY(k) + 0.12, bottom = gy - 0.4;
  T.forEach((k, i) => {
    k.mesh = new InstancedMesh(k.geo, k.mat, k.n + 16); k.mesh.frustumCulled = false; g.add(k.mesh); k.on = 0; k.am = 0;
    k.p = Array.from({ length: k.n }, () => ({ y: lerp(bottom, top, R()), a: R() * 6.28, q: Math.sqrt(R()), v: 0.55 + R() * 0.3, o: R() * 6 }));
    k.g = Array.from({ length: 16 }, () => ({ a: R() * 6.28, q: Math.sqrt(R()) * 0.36, y: -0.48 + R() * 0.7, o: R() * 6 }));
    k.pass = false;
  });
  const open = [1, 1, 1, 1, 1], clear = col('#5fcbb8'), c2 = new Color();
  const radius = (y) => { const f = (chY(0) + ROW / 2 - y) / ROW, k = Math.abs((f - Math.floor(f)) - 0.5); return y > chY(0) + ROW / 2 || k > 0.36 ? 0.09 : lerp(0.52, 0.09, smooth(0.27, 0.37, k)); };
  let started = false;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.6, sway: 0.12, rot: 0.2, sun: [3, 5, 6], envI: 0.95, fov: 11,
    fit(camera, aspect) {
      camera.fov = 11; const h = ROW * 6, d = (h / 2) / Math.tan(MathUtils.degToRad(5.5)); camera.far = 90;
      camera.position.set(0, 1.2, d); camera.lookAt(0, 0, 0);
      const k = Math.min(1, h * aspect / 1.52); g.scale.set(k, 1, k);   // a narrow slot gets a slimmer column
    },
    update(t, dt, v, reduce) {
      const off = (el.dataset.off || '').split(',').filter(Boolean).map(Number);
      for (let i = 0; i < 5; i++) { const w = off.includes(i) ? 0 : 1; open[i] = reduce || !started ? w : ease(open[i], w, dt, 4); }
      [0, 1, 2].forEach((i) => mats[i].forEach((m) => { m.opacity = lerp(0.07, 1, open[i]); m.depthWrite = open[i] > 0.9; }));
      uv.emissiveIntensity = lerp(0.0, 2.2, open[3]) * (reduce ? 1 : 0.94 + 0.06 * Math.sin(t * 9)); glow.material.opacity = open[3];
      for (let i = 0; i < 90; i++) { const k = (hash2(i, 1) + t * (0.35 + hash2(i, 2) * 0.3)) % 1, a = hash2(i, 3) * 6.28 + t * 0.4, r = (0.12 + hash2(i, 4) * 0.36 * k ** 0.5); tmp.position.set(Math.cos(a) * r, chY(4) - 0.46 + k * 1.0, Math.sin(a) * r); tmp.scale.setScalar(tiny((0.014 + hash2(i, 5) * 0.016) * open[4])); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); }
      bub.instanceMatrix.needsUpdate = true;
      const D = reduce ? 0 : dt;
      T.forEach((k, i) => {
        const passes = i === 4 ? off.includes(4) : off.includes(i), end = passes ? bottom : stopY(i);
        k.am = reduce || !started ? (passes ? 1 : 0) : ease(k.am, passes ? 1 : 0, dt, passes ? 0.55 : 1.6);
        k.p.forEach((p, n) => {
          p.y -= p.v * D * (radius(p.y) < 0.2 ? 1.8 : 1);
          if (p.y < end || (!started && p.y < end)) { if (!passes && p.y < end - 0.5 && started) p.y -= 0; else p.y = started ? top + R() * 0.8 : lerp(end, top, R()); }
          if (!passes && p.y < end - 0.5) p.y = top + R() * 2;
          const r = radius(p.y) * p.q, a = p.a + Math.sin(t * 0.6 + p.o) * 0.25, fade = passes ? 1 : smooth(end - 0.02, end + 0.3, p.y);
          tmp.position.set(Math.cos(a) * r, p.y, Math.sin(a) * r); tmp.rotation.set(t * 0.5 + p.o, p.o, t * 0.3 + p.o);
          tmp.scale.setScalar(tiny(k.s * fade * (i === 4 ? 0 : 1) * (p.y > top ? 0 : 1))); tmp.updateMatrix(); k.mesh.setMatrixAt(n, tmp.matrix);
        });
        k.g.forEach((p, n) => { const a = p.a + t * 0.12; tmp.position.set(Math.cos(a) * p.q, gy + p.y + Math.sin(t * 0.7 + p.o) * 0.04, Math.sin(a) * p.q); tmp.rotation.set(p.o + t * 0.2, p.o, 0); tmp.scale.setScalar(tiny(k.s * 1.15 * smooth(n / 16 * 0.8, n / 16 * 0.8 + 0.2, k.am))); tmp.updateMatrix(); k.mesh.setMatrixAt(k.n + n, tmp.matrix); });
        k.mesh.instanceMatrix.needsUpdate = true;
      });
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); started = true;
      c2.copy(clear).lerp(col('#7a4d2c'), T[0].am * 0.85).lerp(col('#b9a92e'), T[1].am * 0.4); gw.color.copy(c2); gw.opacity = 0.42 + T[0].am * 0.32 + T[1].am * 0.14;
      return open.some((o, i) => Math.abs(o - (off.includes(i) ? 0 : 1)) > 0.01);
    },
  };
}
