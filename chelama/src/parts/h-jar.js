
/* ---------- the 20 litre jar: what to check, and a glass poured from it ---------- */

function jarView(M, el) {
  const g = new Group(), PY = 1.0, C = 0.2;       // pivot height, and how far it sits above the jar's base
  // floor stand: two A-frames and a cradle
  const st = M.steelDk; [-0.7, 0.7].forEach((z) => { g.add(beam(V(0, PY, z), V(-0.62, 0.04, z), 0.032, st), beam(V(0, PY, z), V(0.62, 0.04, z), 0.032, st), beam(V(-0.3, 0.52, z), V(0.3, 0.52, z), 0.022, st), ball(0.055, M.steel, 0, PY, z)); });
  [-0.62, 0.62].forEach((x) => g.add(beam(V(x, 0.05, -0.7), V(x, 0.05, 0.7), 0.026, st)));
  const tilt = new Group(); tilt.position.y = PY; g.add(tilt); const jar = new Group(); jar.position.y = -C; tilt.add(jar);
  [0.1, 0.36].forEach((y) => { const r = new Mesh(new TorusGeometry(0.575, 0.022, 8, 64), M.steel); r.rotation.x = Math.PI / 2; r.position.y = y; jar.add(r); }); [0, Math.PI].forEach((a) => jar.add(beam(V(0, 0.1, Math.cos(a) * 0.58), V(0, 0.36, Math.cos(a) * 0.58), 0.022, M.steel), beam(V(0, C, Math.cos(a) * 0.58), V(0, C, Math.cos(a) * 0.7), 0.026, M.steel)));
  jar.add(cyl(0.42, 0.42, 0.02, M.steelDk, 0, -0.02, 0, 40));
  const plastic = std(JARC, 0.08, 0, { transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
  const shell = new Mesh(jarLathe(72), plastic); shell.renderOrder = 6; jar.add(shell);
  // the water, cut level by a plane that stays flat while the jar tips
  const level = new Plane(V(0, -1, 0), 0), inner = JAR.map(([x, y], i) => [Math.max(0, x - 0.02), i < 3 ? y + 0.02 : y]); inner.push([0, 1.8]);
  const wf = std('#79d3c9', 0.12, 0, { transparent: true, opacity: 0.5, clippingPlanes: [level], depthWrite: false }), wb = new MeshBasicMaterial({ color: '#b9ece2', side: BackSide, transparent: true, opacity: 0.62, clippingPlanes: [level], depthWrite: false });
  const w1 = new Mesh(lathe(inner, 64), wb), w2 = new Mesh(w1.geometry, wf); w1.renderOrder = 3; w2.renderOrder = 4; jar.add(w1, w2);
  // label, batch print, cap, seal
  const lm = new MeshStandardMaterial({ map: labelTex(true), roughness: 0.55, side: DoubleSide }), lab = new Mesh(new CylinderGeometry(0.557, 0.557, 0.55, 64, 1, true, -1.0, 2.0), lm); lab.position.y = 0.7; lab.renderOrder = 7; lab.scale.y = 1.02; jar.add(lab);
  const bt = tex(1024, 150, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#20243a'; c.textAlign = 'center'; c.font = `600 58px "Courier New", monospace`; c.fillText('BATCH 0000   FILLED DD/MM/YY', w / 2, 62); c.fillText('USE BEFORE DD/MM/YY', w / 2, 124); });
  const batch = new Mesh(new CylinderGeometry(0.556, 0.558, 0.115, 64, 1, true, -0.72, 1.44), new MeshStandardMaterial({ map: bt, transparent: true, roughness: 0.6 })); batch.position.y = 1.152; batch.renderOrder = 8; jar.add(batch);
  const cap = new Group(); jar.add(cap); const cm = std('#2d3148', 0.45); cap.add(new Mesh(lathe([[0.2, 1.685], [0.225, 1.69], [0.225, 1.72], [0.21, 1.73], [0.21, 1.82], [0.2, 1.855], [0.15, 1.87], [0, 1.87]], 56), cm));
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283; const r = box(0.012, 0.09, 0.012, cm, Math.cos(a) * 0.212, 1.775, Math.sin(a) * 0.212); r.rotation.y = -a; cap.add(r); }
  const ct = tex(256, 256, (c) => { c.fillStyle = '#ffb51f'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#2d3148'; c.textAlign = 'center'; c.font = `800 54px ${FACE}`; c.fillText('Chelama', 128, 146); }); const disc = new Mesh(new CircleGeometry(0.14, 40), new MeshStandardMaterial({ map: ct, roughness: 0.5, transparent: true })); disc.rotation.x = -Math.PI / 2; disc.position.y = 1.873; cap.add(disc);
  const st2 = tex(1024, 100, (c, w, h) => { c.fillStyle = 'rgba(255,255,255,.93)'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9434a'; c.font = `800 46px ${FACE}`; c.textAlign = 'center'; for (let i = 0; i < 2; i++) c.fillText('SEALED · CHELAMA ·', 256 + i * 512, 68); }); const seal = new Mesh(new CylinderGeometry(0.226, 0.205, 0.15, 48, 1, true, Math.PI / 2), new MeshStandardMaterial({ map: st2, roughness: 0.4, side: DoubleSide })); seal.position.y = 1.618; seal.renderOrder = 8; jar.add(seal);

  // small table and a glass
  const gx = -1.98, ty = 0.5; g.add(cyl(0.46, 0.46, 0.05, M.wood, gx, ty - 0.025, 0, 48)); [0.6, 2.7, 4.8].forEach((a) => g.add(beam(V(gx + Math.cos(a) * 0.3, ty - 0.04, Math.sin(a) * 0.3), V(gx + Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42), 0.026, M.woodDk)));
  const gl = new Group(); gl.position.set(gx, ty, 0); g.add(gl);
  const glm = new Mesh(lathe([[0, 0], [0.19, 0], [0.205, 0.015], [0.25, 0.62], [0.235, 0.62], [0.19, 0.05], [0, 0.05]], 48), std('#cfe6e6', 0.05, 0, { transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false })); glm.renderOrder = 6; gl.add(glm);
  const gwm = new Mesh(new CylinderGeometry(0.228, 0.188, 1, 40), std('#4fbfae', 0.1, 0, { transparent: true, opacity: 0.62, envMapIntensity: 0.5, depthWrite: false })); gwm.renderOrder = 4; gl.add(gwm);
  const sm = std('#6fd0c0', 0.08, 0, { transparent: true, opacity: 0.8, normalMap: M.wave, normalScale: new Vector2(0.4, 0.4) }); let stream = new Mesh(new BufferGeometry(), sm); stream.renderOrder = 5; stream.frustumCulled = false; g.add(stream);
  const bub = new InstancedMesh(new SphereGeometry(1, 12, 9), std('#ffffff', 0.08, 0, { transparent: true, opacity: 0.6 }), 26); bub.frustumCulled = false; bub.renderOrder = 5; jar.add(bub);
  shade(g); const sh = contactShadow(3.4); sh.position.set(0, 0.003, 0); const sh2 = contactShadow(1.5); sh2.position.set(gx, 0.002, 0); g.add(sh, sh2);

  const LOOK = {
    all: { p: [-0.95, 1.32, 0], d: 7.0, y: 0.5, a: 0 }, seal: { p: [0, 2.46, 0], d: 2.2, y: 0.42, a: 0.1 }, batch: { p: [0, 1.95, 0.4], d: 2.5, y: 0.3, a: 0 }, label: { p: [0, 1.5, 0.4], d: 2.75, y: 0.1, a: 0 },
  };
  const MAX = 1.32, T = 7.2; let start = -1, fill = 0, seen = '', now = { p: V(-0.95, 1.32, 0), d: 7.0, y: 0.5, a: 0 }, lastTh = -1, mouth = new Vector3(), narrow = 0, first = true;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.5, rot: 0, sun: [3.5, 6, 5], cast: 4, envI: 1.0, fov: 30,
    fit(camera, aspect) { camera.fov = 30; narrow = aspect; },
    update(t, dt, v, reduce) {
      if ((el.dataset.pour || '') !== seen) { seen = el.dataset.pour || ''; if (seen) { start = 0; fill = 0; } }
      const c = LOOK[el.dataset.look] || LOOK.all, k = first || reduce ? 1 : Math.min(1, dt * 3.6); first = false;
      const f = narrow < 1 ? 1 + (1 - narrow) * (c === LOOK.all ? 0.95 : 0.75) : 1;
      T3.set(...c.p); now.p.lerp(T3, k); now.d = lerp(now.d, c.d * f, k); now.y = lerp(now.y, c.y, k); now.a = lerp(now.a, c.a, k);
      v.camera.position.set(now.p.x + Math.sin(now.a) * now.d, now.p.y + now.y * now.d * 0.45, now.p.z + Math.cos(now.a) * now.d); v.camera.lookAt(now.p);
      let th = 0, run = 0;
      if (start >= 0) { start = reduce ? T : start + dt; const s = start; th = MAX * (smooth(0.7, 2.3, s) - smooth(5.3, 6.8, s)); run = smooth(2.0, 2.3, s) * (1 - smooth(5.35, 5.6, s)); fill = Math.max(fill, reduce ? 1 : seg01(s, 2.4, 5.5)); if (s >= T) { start = -1; th = 0; run = 0; } }
      const lift = start >= 0 ? smooth(0, 0.6, start) * (1 - smooth(6.7, 7.2, start)) : 0;
      cap.position.set(lift * 0.5, lift * 0.55, 0); cap.rotation.z = -lift * 0.9; cap.visible = !(start > 0.55 && start < 6.75); seal.visible = !(start > 0.1 && start < 7.1);
      tilt.rotation.z = th;
      const q = smooth(0, 1.05, th); level.constant = PY + lerp(1.01, 0.3, q);
      // where the lip is, and the arc of water from it to the glass
      mouth.set(-Math.sin(th) * (1.8 - C) - Math.cos(th) * 0.13, PY + Math.cos(th) * (1.8 - C) - Math.sin(th) * 0.13, 0);
      stream.visible = run > 0.02;
      if (stream.visible) {
        const endY = ty + 0.06 + fill * 0.5, pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(V(mouth.x + (gx - mouth.x) * Math.pow(u, 0.62), mouth.y + 0.04 + (endY - mouth.y) * (u * u * 0.85 + u * 0.15), 0)); }
        const tg = new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.058, 12), a = tg.attributes.position; for (let i = 0; i <= 24; i++) { const s = run * (1.15 - i / 24 * 0.5) * (0.92 + 0.08 * Math.sin(i * 1.3 - t * 16)); const cp = new CatmullRomCurve3(pts).getPointAt(i / 24); for (let j = 0; j <= 12; j++) { const o = i * 13 + j; a.setXYZ(o, cp.x + (a.getX(o) - cp.x) * s, cp.y + (a.getY(o) - cp.y) * s, a.getZ(o) * s * 1.2); } }
        stream.geometry.dispose(); stream.geometry = tg;
      }
      gwm.visible = fill > 0.01; gwm.scale.y = tiny(fill * 0.5); gwm.position.y = 0.055 + fill * 0.25;
      for (let i = 0; i < 26; i++) { const u = (t * (0.7 + hash2(i, 1) * 0.5) + hash2(i, 2)) % 1, on = run > 0.3 ? 1 : 0, a = hash2(i, 3) * 6.28, r = 0.16 + u * 0.24; tmp.position.set(Math.cos(a) * r * 0.6 + u * 0.32, 1.55 - u * 0.95, Math.sin(a) * r * 0.7); tmp.scale.setScalar(tiny(on * (0.02 + hash2(i, 4) * 0.05) * Math.sin(u * 3.14))); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); } bub.instanceMatrix.needsUpdate = true; tmp.scale.setScalar(1);
      if (Math.abs(th - lastTh) > 0.002) { v.key.shadow.needsUpdate = true; lastTh = th; }
      return start >= 0 || Math.abs(now.d - c.d * f) > 0.01;
    },
  };
}
const T3 = new Vector3();

const BUILD = (M) => ({
  river: (el) => riverView(M, el), ground: (el) => groundView(M, el), clean: (el) => cleanView(M, el), places: (el) => placesView(M, el), jar: (el) => jarView(M, el),
});
