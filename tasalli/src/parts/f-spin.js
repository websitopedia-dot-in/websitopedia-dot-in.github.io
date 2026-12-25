/* ---------- the centrifuge, and what it does to the gold-cap tube ---------- */

function layerTex() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 512; const x = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  const A = [col('#7c1424'), col('#4f0915'), col('#f3efe2'), col('#f2b52c')].map((k) => k.getHexString ? k : k);
  t.paint = (p) => { // y runs from the bottom of the tube; the liquid fills 0 to F
    const F = 0.86, s = smooth(0.12, 0.96, p), gelY = lerp(0.075, 0.44, smooth(0.35, 0.85, p)), gelH = 0.075, soft = lerp(0.3, 0.012, s), out = col('#000');
    for (let i = 0; i < 512; i++) {
      const y = (1 - i / 511) / F; const up = smooth(gelY + gelH / 2 - soft * 0.5, gelY + gelH / 2 + soft, y) * s;
      out.copy(A[0]).lerp(A[1], (1 - smooth(0, gelY + 0.02, y)) * s).lerp(A[3], up); const ge = smooth(gelY - gelH / 2 - 0.008, gelY - gelH / 2 + 0.004, y) * (1 - smooth(gelY + gelH / 2 - 0.004, gelY + gelH / 2 + 0.008, y)); out.lerp(A[2], ge);
      x.fillStyle = '#' + out.getHexString(); x.fillRect(0, i, 8, 1);
    }
    t.needsUpdate = true;
  };
  t.paint(0); return t;
}
function spinView(M, el) {
  const g = new Group(), mac = new Group(), rotor = new Group(); g.add(mac);
  // the drum, open at the top, with its lid tipped back
  const shellM = new MeshPhysicalMaterial({ color: '#efeaf9', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 }), well = std('#4a3f63', 0.5, 0.5, { side: DoubleSide });
  mac.add(new Mesh(lathe([[0, 0], [2.5, 0], [2.66, 0.12], [2.7, 0.4], [2.62, 1.9], [2.5, 2.12], [2.3, 2.2], [2.12, 2.16], [2.08, 2.0]], 80), shellM), new Mesh(lathe([[2.08, 2.05], [2.04, 0.5], [0, 0.4]], 64), well));
  const lid = new Group(); lid.position.set(0, 2.2, -2.35); const ld = new Mesh(lathe([[0, 0.42], [1.4, 0.36], [2.3, 0.1], [2.42, 0], [2.36, -0.04], [2.2, 0.02], [1.3, 0.26], [0, 0.32]], 72), shellM); ld.position.z = 2.35; lid.add(ld); lid.rotation.x = -1.32; mac.add(lid);
  const lampM = std('#6bd08f', 0.4, 0, { emissive: '#4fd07f', emissiveIntensity: 0.4 }); const lamp = ball(0.11, lampM, 0.62, 1.0, 2.64, 16); const dial = new Mesh(new CylinderGeometry(0.34, 0.36, 0.2, 40), std('#7d59cf', 0.4)); dial.rotation.x = Math.PI / 2; dial.position.set(-0.3, 1.02, 2.66); const mark = box(0.05, 0.24, 0.04, M.white, -0.3, 1.14, 2.78); mac.add(lamp, dial, mark);
  rotor.position.y = 1.42; mac.add(rotor); rotor.add(new Mesh(lathe([[0, 0.34], [0.3, 0.34], [0.42, 0.24], [0.5, 0.05], [1.5, -0.16], [1.72, -0.3], [1.6, -0.5], [0, -0.5]], 60), M.steelDk), cyl(0.2, 0.26, 0.26, M.steel, 0, 0.44, 0, 28));
  const caps = [], sl = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28319, o = new Group(); o.rotation.y = a; const T = capMesh(i % 4 === 2 ? CAP.blue : CAP.gold); T.scale.setScalar(0.42); T.position.set(0, 0.12, 1.22); T.rotation.x = 0.62; o.add(T); const s = cyl(0.27, 0.27, 0.5, M.steel, 0, -0.05, 1.12, 24); s.rotation.x = 0.62; o.add(s); rotor.add(o); caps.push(T); }
  const blur = new Mesh(new RingGeometry(0.86, 1.62, 72), new MeshBasicMaterial({ color: '#f0b021', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide })); blur.rotation.x = -Math.PI / 2; blur.position.y = 1.86; mac.add(blur);
  // the tube we watch
  const map = layerTex(), T = tube(M, { cap: 'gold', fill: 0.86, map }); T.body.emissive = col('#ffffff'); T.body.emissiveMap = map; T.body.emissiveIntensity = 0.22; const hold = new Group(); hold.add(T.g); g.add(hold);
  const foot = new Mesh(lathe([[0, 0], [0.95, 0], [1.0, 0.06], [0.96, 0.16], [0.68, 0.24], [0.62, 0.62], [0.53, 0.62], [0.52, 0.2], [0, 0.18]], 64), shellM); hold.add(foot); T.g.position.y = 0.24;
  const glow = new PointLight('#ffc24a', 0, 9, 1.6); glow.position.set(0.4, 4.4, 1.6); hold.add(glow);
  const sh1 = contactShadow(8.4), sh2 = contactShadow(3.4); mac.add(sh1); hold.add(sh2);
  shade(mac); ld.receiveShadow = false; let p = 0, sp = 0, painted = -1, fr = 0;
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 7, 5], cast: 6, live: true, envI: 0.55, keyI: 2.0, rimI: 2.2, hemi: 0.35,
    fit(cam, a) {
      const nar = a < 1.15, t = Math.tan(MathUtils.degToRad(12)); if (nar) { hold.position.set(-1.45, 0, 2.6); mac.position.set(1.5, 0, -1.6); } else { hold.position.set(-2.7, 0, 1.6); mac.position.set(1.75, 0, -0.5); }
      const w = nar ? 6.7 : 9.6, h = 8.1, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(nar ? -0.1 : 0, 3.0 + d * 0.26, d * 0.97 + 1); cam.lookAt(nar ? 0 : -0.1, 2.85, 0);
    },
    update(t, dt, v, still) {
      const run = el.dataset.spin === '1', to = +(el.dataset.done || 0); // done: 0 to 1, set by ui.js
      p = still ? to : ease(p, to, dt, 9); sp = still ? 0 : ease(sp, run ? 24 : 0, dt, run ? 1.3 : 1.7); rotor.rotation.y += sp * dt; const f = smooth(7, 20, sp);
      blur.material.opacity = f * 0.55; caps.forEach((c) => { c.visible = f < 0.75 || fr % 2 === 0; }); fr++; mac.position.y = f ? Math.sin(t * 60) * 0.006 * f : 0;
      lampM.emissive.set(run ? '#ffb02e' : '#4fd07f'); lampM.color.set(run ? '#ffb02e' : '#6bd08f'); lampM.emissiveIntensity = 0.7;
      if (Math.abs(p - painted) > 0.002) { painted = p; map.paint(p); T.top.color.set(TOP).lerp(col('#ffd36a'), smooth(0.4, 0.9, p)); } glow.intensity = smooth(0.4, 1, p) * 16; T.level();
      return run || sp > 0.05 || Math.abs(p - to) > 0.003;
    },
  };
}
