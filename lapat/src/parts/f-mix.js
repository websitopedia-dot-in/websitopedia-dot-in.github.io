
/* ---------- rice, noodles, or both on one plate ---------- */

function mixView(M, el) {
  const g = new Group(), R = rng(21), p = plate(M); p.scale.setScalar(4.1); g.add(p);
  const RR = 1.62, H = 0.78, Y = 0.13, NS = low ? 130 : 270, NG = low ? 1500 : 3000;
  const nm = std('#ffffff', 0.32, 0, { vertexColors: true }), sg = strands(NS, RR, H, Y, 3, NOOD, 0.029, 22, 32, 5), noodles = new Mesh(sg, nm); g.add(noodles);
  const gm = std('#ffffff', 0.5), G0 = grainGeo().clone().scale(3.1, 3.1, 3.1), rnd = rng(5), l = [];
  for (let i = 0; i < NG; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * RR * 0.99, x = Math.cos(a) * r, z = Math.sin(a) * r; l.push({ p: [x, Y + mound(x, z, RR, H) + rnd() * 0.07, z], r: [(rnd() - 0.5) * 0.8, rnd() * 6.3, 1.57 + (rnd() - 0.5) * 0.8], s: 1, c: tint(pick(FRICE, rnd), 0.06, rnd) }); }
  const rice = inst(G0, gm, l); g.add(rice);
  const under = new Mesh(new SphereGeometry(1, 40, 14, 0, 6.3, 0, 1.57), std('#d9b063', 0.85)); under.scale.set(RR * 0.87, H * 0.74, RR * 0.87); under.position.y = Y - 0.03; g.add(under);

  const lay = (geo, n, s, up, mat = M.wet, spread = 0.9, lie = 0.8) => { const q = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * RR * spread, x = Math.cos(a) * r, z = Math.sin(a) * r; q.push({ p: [x, Y + mound(x, z, RR, H) + up + R() * 0.06, z], r: [(R() - 0.5) * lie, R() * 6.3, (R() - 0.5) * lie], s: s * (0.8 + R() * 0.4) }); } const m = inst(geo, mat, q); m.userData = { q, k: 0, to: 0 }; g.add(m); return m; };
  const veg = [lay(bits.carrot(), 34, 3, 0.05), lay(bits.cabbage(), 30, 3, 0.03), lay(bits.capsi(), 26, 3, 0.04), lay(bits.spring().clone().rotateX(1.57), 54, 3.4, 0.09, M.food)];
  const piece = (a, b, sd, s, sq = 1) => { const e = paint(lump(sd).clone(), a, (q, x, y, z) => q.lerp(col(b), smooth(0.4, 0.72, noise2(x * 3 + sd, z * 3 + y * 2)))); e.scale(s, s * sq, s); return e; };
  const extra = {
    none: [], paneer: [lay(cubeGeo('#f8dc9c', '#d98a34', 0.5).scale(0.25, 0.25, 0.25), 17, 1, 0.09)], egg: [lay(piece('#ffd75a', '#fff6d8', 1, 0.17, 0.55), 22, 1, 0.07, M.food), lay(piece('#ffe07a', '#fffaf0', 2, 0.13, 0.55), 16, 1, 0.07, M.food)],
    chicken: [lay(piece('#e2ad6e', '#98531f', 2, 0.19), 13, 1, 0.09), lay(piece('#dca25f', '#a8602a', 3, 0.16), 11, 1, 0.09)],
    prawn: [lay(prawnGeo().scale(0.3, 0.3, 0.3), 9, 1, 0.13, M.wet, 0.78, 0.6)],
  };
  const hot = [lay(bits.garlic(), 90, 3, 0.05, M.food), lay(bits.flake(), 110, 2.6, 0.06, M.food), lay(bits.chilli().clone().rotateX(1.57), 40, 3.2, 0.09, M.wet)];
  // chopsticks resting on the rim, and a fork for everybody else
  const cs = new Group(); for (const z of [-0.09, 0.09]) { const s = cyl(0.026, 0.045, 2.8, M.dado, 0, 0, z, 10); s.rotation.z = Math.PI / 2; s.rotation.y = z * 0.35; cs.add(s); } cs.position.set(0.95, 0.45, 1.74); cs.rotation.set(0, 0.3, 0.03); g.add(cs);
  const fk = new Group(); { const s = new Shape(); s.moveTo(-0.045, 0); s.lineTo(0.045, 0); s.lineTo(0.035, 1.3); s.quadraticCurveTo(0.17, 1.42, 0.17, 1.62); s.lineTo(0.16, 2.05); s.lineTo(0.12, 2.05); s.lineTo(0.11, 1.68); for (const x of [0.05, -0.05]) { s.lineTo(x + 0.02, 1.68); s.lineTo(x + 0.02, 2.05); s.lineTo(x - 0.02, 2.05); s.lineTo(x - 0.02, 1.68); } s.lineTo(-0.11, 1.68); s.lineTo(-0.12, 2.05); s.lineTo(-0.16, 2.05); s.lineTo(-0.17, 1.62); s.quadraticCurveTo(-0.17, 1.42, -0.035, 1.3); s.closePath(); const f = new Mesh(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), M.steel); f.rotation.x = -Math.PI / 2; fk.add(f); } fk.position.set(-2.55, 0.02, 1.15); fk.rotation.y = 0.08; g.add(fk);
  const st = steam(9, 1.15, 0.24, 0.72); st.g.position.set(0, 0.8, 0); g.add(st.g);
  shade(g);
  let mix = -1, heat = -1; const cold = col('#ffffff'), warm = [col('#ffffff'), col('#ffeace'), col('#ffbd86'), col('#ff8a55')];
  const grow = (m, dt, still) => { const u = m.userData; if (u.k === u.to) { m.visible = u.k > 0; return false; } u.k = still ? u.to : u.to > u.k ? Math.min(u.to, u.k + dt * 2.1) : Math.max(u.to, u.k - dt * 3.4); m.visible = u.k > 0; const n = u.q.length; u.q.forEach((it, i) => { const k = clamp(u.k * 1.9 - (i / n) * 0.9, 0, 1), e = 1 - (1 - k) ** 3; tmp.position.set(it.p[0], it.p[1] + (1 - e) * 1.7, it.p[2]); tmp.rotation.set(it.r[0] + (1 - e) * 5, it.r[1], it.r[2]); tmp.scale.setScalar(tiny(it.s * smooth(0, 0.25, k))); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); m.instanceMatrix.needsUpdate = true; return true; };
  veg.forEach((m) => { m.userData.to = 1; });
  let first = true;
  return {
    group: g, raw: true, fov: 26, rot: 0, spin: 0, clamp: 3.2, still: true, sun: [-2.4, 5, 1.6], cast: 3.2, envI: 0.78,
    fit(cam, a) { fk.visible = a > 1.42; const w = a > 1.42 ? 5.3 : 5.0, h = 3.9, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan) + 0.7; cam.position.set(0, d * 0.62, d * 0.78); cam.lookAt(0, 0.24, 0); },
    update(t, dt, v, still) {
      const m = +(el.dataset.mix ?? 50) / 100, h = +(el.dataset.hot ?? 1), add = el.dataset.add || 'none', q = still || first; let busy = false;
      if (mix < 0) { mix = m; heat = h; } if (Math.abs(mix - m) > 0.002) { mix = still ? m : ease(mix, m, dt, 9); busy = true; } if (Math.abs(heat - h) > 0.01) { heat = still ? h : ease(heat, h, dt, 4); busy = true; }
      const nk = smooth(0, 0.62, mix), rk = smooth(1, 0.42, mix); sg.setDrawRange(0, Math.round(NS * nk) * sg.userData.per); noodles.visible = nk > 0.001; rice.count = Math.round(NG * rk);
      const i0 = Math.min(2, heat | 0); cold.lerpColors(warm[i0], warm[i0 + 1], heat - i0); nm.color.copy(cold); gm.color.copy(cold); under.material.color.set('#d9b063').multiply(cold);
      for (const k in extra) extra[k].forEach((x) => { x.userData.to = k === add ? 1 : 0; }); hot.forEach((x, i) => { x.userData.to = h > i ? Math.min(1, 0.35 + (h - i) * 0.33) : 0; });
      for (const x of [...veg, ...hot, ...Object.values(extra).flat()]) if (grow(x, dt, q)) busy = true; first = false;
      st.tick(t, still); return busy;
    },
  };
}
