/* ---------- the kadhai: you fry one ---------- */

function fryView(M, el) {
  const g = new Group(), k = new Group(); g.add(k);
  // an iron kadhai with two loop handles, on a ring of flame
  const bowl = new Mesh(lathe([[0, -1.05], [0.8, -1.0], [1.5, -0.72], [1.95, -0.28], [2.18, 0.12], [2.22, 0.22], [2.34, 0.25], [2.34, 0.3], [2.18, 0.3], [2.1, 0.2], [1.86, -0.24], [1.42, -0.62], [0, -0.92]], 90), M.iron); k.add(bowl);
  [-1, 1].forEach((s) => { const h = new Mesh(new TorusGeometry(0.34, 0.06, 10, 30, 3.5), M.iron); h.position.set(s * 2.36, 0.3, 0); h.rotation.set(-0.45, 0, s > 0 ? -1.75 : 1.4); k.add(h); });
  const oilM = new MeshPhysicalMaterial({ color: '#a85206', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#a84a00', emissiveIntensity: 0.22, transparent: true, opacity: 0.88 });
  const og = new CircleGeometry(2.09, 72, 0, 6.2832), oil = new Mesh(new PlaneGeometry(4.2, 4.2, 70, 70), oilM); og.dispose(); oil.geometry.rotateX(-Math.PI / 2); oil.position.y = 0.14; k.add(oil);
  { // trim the square to a disc
    const p = oil.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), m = Math.max(Math.abs(x), Math.abs(z)), r = Math.hypot(x, z) || 1, s = m / r * (2.08 / 2.1); p.setX(i, x * s); p.setZ(i, z * s); }
  }
  shade(k); oil.castShadow = false;
  // the piece
  const ge = pattyGeo({ R: 1.13, T: 0.46, seed: 2, amp: 0.2, fine: 0.09, f1: 3.0, f2: 7.5, wob: 0.09, detail: low ? 22 : 44 }), mat = crustMat(GOLD, 0.58, 0.22), piece = new Group(), body = new Mesh(ge, mat); body.castShadow = body.receiveShadow = true; piece.add(body); g.add(piece);
  // the jhara that lifts it
  const jh = new Group(), disc = new Mesh(new CylinderGeometry(1.24, 1.16, 0.05, 60), [M.steel, std('#cfd3d3', 0.3, 0.85, { map: tex(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#4a4340'; for (let r = 1; r < 7; r++) for (let i = 0; i < r * 7; i++) { const a = i / (r * 7) * 6.283; c.beginPath(); c.arc(128 + Math.cos(a) * r * 18, 128 + Math.sin(a) * r * 18, 4.4, 0, 7); c.fill(); } }) }), M.steel]); jh.add(disc, beam(V(1.15, 0, -0.1), V(4.6, 1.9, -1.1), 0.055, M.steel)); shade(jh); g.add(jh);
  // bubbles
  const N = low ? 150 : 420, bg = new SphereGeometry(1, 10, 8), bm = new MeshPhysicalMaterial({ color: '#fff0c8', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.62, emissive: '#ffb84a', emissiveIntensity: 0.75 }), bub = new InstancedMesh(bg, bm, N); bub.frustumCulled = false; g.add(bub);
  const B = [...Array(N)].map((_, i) => ({ t: hash2(i, 1), sp: 0.9 + hash2(i, 2) * 1.8, a: hash2(i, 3) * 6.283, r: 1.06 + Math.pow(hash2(i, 4), 2.4) * 0.8, s: 0.02 + Math.pow(hash2(i, 5), 2) * 0.075 }));
  const steam = []; if (!low) { const st = tex(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }); for (let i = 0; i < 9; i++) { const s = new Sprite(new SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0 })); s.userData.o = i / 9; steam.push(s); g.add(s); } }
  let lift = 1, act = 0, spin = 0.2, C = crumbs(g, 60), was = 'idle';
  return {
    group: g, raw: true, fov: 25, rot: 0, spin: 0, clamp: 0.5, still: true, sun: [-3, 6, 2.6], cast: 3.4, live: true, envI: 0.7,
    fit(cam, a) { const w = 5.62, h = 4.1, t = Math.tan(MathUtils.degToRad(12.5)), d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, d * 0.62 + 0.4, d * 0.8); cam.lookAt(0, 0.4, 0); },
    update(t, dt, v, still) {
      const st = el.dataset.state || 'idle', cook = +(el.dataset.cook || 0), inn = st === 'in', out = st === 'out'; mat.userData.cook.value = cook;
      if (st !== was) { if (st === 'in') act = 1.4; if (was === 'in' && !still) { v.key.shadow.needsUpdate = true; C.burst(24, 1.5, 0.9, 0.5); } was = st; }
      lift = still ? (inn ? 0 : 1) : ease(lift, inn ? 0 : 1, dt, inn ? 9 : 5);
      const wet = inn ? clamp(1.25 - cook * 0.72, 0.16, 1) : 0; act = still ? wet : ease(act, wet, dt, 2.5);
      const bob = still ? 0 : Math.sin(t * 5) * 0.018 * act; if (!still && !inn) spin += dt * 0.35; else if (!still) spin += dt * 0.12 * act;
      piece.position.y = lerp(-0.12 + bob, 1.05, lift); piece.rotation.set(lerp(Math.sin(t * 3.1) * 0.02 * act, 0.32, lift), spin, 0);
      jh.position.set(lerp(0.4, 0, lift), lerp(-0.5, 0.92, lift), 0); jh.rotation.x = lerp(0, 0.32, lift); jh.visible = lift > 0.05 || out;
      const p = oil.geometry.attributes.position; if (!still) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, (0.009 + 0.02 * act) * (Math.sin(x * 7 + t * 5) + Math.sin(z * 8 - t * 6.1) + Math.sin(r * 11 - t * 9)) * smooth(2.08, 1.7, r)); } p.needsUpdate = true; oil.geometry.computeVertexNormals(); }
      B.forEach((b, i) => { if (!still) { b.t += dt * b.sp; if (b.t > 1) { b.t -= 1; b.a = Math.random() * 6.283; } } const on = i / N < act, s = on ? b.s * Math.sin(Math.min(1, b.t) * 2.6) : 0, r = b.r + b.t * 0.12; tmp.position.set(Math.cos(b.a) * r, 0.16 + s * 0.3, Math.sin(b.a) * r); tmp.scale.set(tiny(s), tiny(s * 0.75), tiny(s)); tmp.updateMatrix(); bub.setMatrixAt(i, tmp.matrix); }); tmp.scale.setScalar(1); bub.instanceMatrix.needsUpdate = true;
      const hot = inn ? act * 0.5 : out ? 0.55 : 0; steam.forEach((s, i) => { const u = (t * 0.32 + s.userData.o) % 1; s.position.set(Math.sin(i * 2.4 + t * 0.4) * 0.7, 1.1 + u * 1.9, Math.cos(i * 2.4) * 0.5); s.scale.setScalar(0.7 + u * 1.5); s.material.opacity = still ? 0 : hot * Math.sin(u * 3.14); });
      const c = still ? false : C.update(dt); return !still || c;
    },
  };
}
