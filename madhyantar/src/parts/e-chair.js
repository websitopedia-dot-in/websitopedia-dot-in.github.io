/* ---------- how to sit for a BP reading ---------- */

const SAT = { // sitting properly
  torso: [-0.12, 0, 0], neck: [0.08, 0, 0], head: [0.03, 0, 0], legL: [-1.52, 0.1, 0], kneeL: [1.52, 0, 0], footL: [0, 0, 0], legR: [-1.52, -0.1, 0], kneeR: [1.52, 0, 0], footR: [0, 0, 0],
  armL: [-0.55, 0.1, 0.34], elbL: [-0.98, 0, 0], handL: [0, 0, 0], armR: [-0.3, 0, -0.16], elbR: [-0.95, 0.35, 0], handR: [0, 0, 0],
};
function chairView(M, el) {
  const g = new Group(), stage = new Group(); g.add(stage);
  const seat = new Group(); seat.add(seatBack(M, '')); const pan = seatPan(M); seat.add(pan); for (const s of [-1, 1]) { const q = seatSide(M); q.position.x = s * STEP / 2; seat.add(q); } stage.add(seat);
  const F = figure(M); F.root.position.set(0, PAN + 0.33, 0.02); stage.add(F.root); pose(F, SAT, 1);
  // the cuff on the left arm, and its hose to the column
  const cuffM = std('#27566b', 0.85), cuff = new Mesh(lathe([[0.12, -0.17], [0.155, -0.16], [0.165, 0], [0.155, 0.16], [0.12, 0.17]], 36), cuffM); cuff.position.y = -0.32; F.J.armL.add(cuff); F.J.armL.add(rbox(0.09, 0.3, 0.05, 0.02, std('#1b3e4d', 0.9), 0.06, -0.32, 0.145));
  // table
  const tb = new Group(); tb.position.set(1.32, 0, 0.62); tb.add(rbox(1.35, 0.07, 1.3, 0.035, M.white, 0, 1.55, 0)); for (const [x, z] of [[-0.55, -0.5], [0.55, -0.5], [-0.55, 0.5], [0.55, 0.5]]) tb.add(cyl(0.03, 0.03, 1.52, M.steel, x, 0.76, z, 12)); stage.add(tb);
  // the column: a tall scale from 100 to 170
  const cg = new Group(); cg.position.set(1.62, 1.58, 0.3); stage.add(cg); const H = 2.5, LO = 100, HI = 170, yv = (v) => 0.32 + (v - LO) / (HI - LO) * (H - 0.55);
  const scT = tex(384, 1024, (k) => { k.fillStyle = '#fdfbf2'; k.fillRect(0, 0, 384, 1024); k.fillStyle = '#cfe6d3'; k.fillRect(0, 1024 - yv(120) / H * 1024, 384, 1024); k.fillStyle = '#12362f'; k.textBaseline = 'middle'; for (let v = LO; v <= HI; v += 2) { const y = 1024 - yv(v) / H * 1024, L = v % 10 ? 26 : 56; k.fillRect(232, y - 2, L, v % 10 ? 3 : 6); if (v % 10 === 0) { k.font = '700 58px ' + BODY; k.textAlign = 'right'; k.fillText(v, 128, y + 5); k.fillRect(142, y - 3, 20, 6); } } });
  const face = new Mesh(new PlaneGeometry(0.94, H), std('#ffffff', 0.6, 0, { map: scT })); face.position.set(0, H / 2, 0.071); cg.add(rbox(1.04, H + 0.12, 0.12, 0.05, M.iron, 0, H / 2, 0), face, cyl(0.06, 0.06, H - 0.3, M.glass, 0.02, H / 2 + 0.08, 0.13, 24)); const merc = cyl(0.042, 0.042, 1, new MeshPhysicalMaterial({ color: '#d23c25', roughness: 0.25, clearcoat: 1 }), 0.02, 0, 0.13, 20), bulb = ball(0.12, merc.material, 0.02, 0.17, 0.13, 24); cg.add(merc, bulb); cg.rotation.y = -0.16;
  const mark = new Mesh(new ExtrudeGeometry((() => { const s = new Shape(); s.moveTo(0, 0); s.lineTo(0.17, 0.09); s.lineTo(0.17, -0.09); s.closePath(); return s; })(), { depth: 0.03, bevelEnabled: false }), M.dark); mark.position.set(0.25, yv(118), 0.085); cg.add(mark);
  const hoseM = M.dark, hose = new Mesh(new BufferGeometry(), hoseM); g.add(hose);
  // props for the mistakes
  const phone = rbox(0.17, 0.36, 0.035, 0.016, M.dark, 0, -0.2, 0.06); F.J.handR.add(phone); const say = new Group(), dotsM = std('#ffffff', 0.5), bub = (() => { const s = new Shape(); s.absarc(0.2, 0, 0.21, -1.571, 1.571); s.absarc(-0.2, 0, 0.21, 1.571, 4.712); s.closePath(); const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 20 }), M.red); m.position.z = -0.025; return m; })(); { const s = new Shape(); s.moveTo(-0.02, 0); s.lineTo(0.2, 0); s.lineTo(0.27, -0.2); s.closePath(); const q = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), M.red); q.position.set(0, -0.17, -0.025); say.add(bub, q); } const sd = [-0.2, 0, 0.2].map((x) => { const b = ball(0.055, dotsM, x, 0, 0.035, 16); say.add(b); return b; }); say.position.set(-1.42, 3.25, 0.4); g.add(say);
  const btl = new Group(); btl.add(new Mesh(lathe([[0, 0], [0.17, 0], [0.18, 0.03], [0.18, 0.55], [0.07, 0.72], [0.065, 0.8], [0, 0.8]], 32), new MeshPhysicalMaterial({ color: '#d8f0ee', roughness: 0.08, transparent: true, opacity: 0.45, clearcoat: 1 })), cyl(0.08, 0.08, 0.1, M.red, 0, 0.84, 0, 24), cyl(0.165, 0.165, 0.09, std('#8fd0d6', 0.1), 0, 0.06, 0, 28)); btl.position.set(-1.05, 0, 0.55); stage.add(btl);
  const fl = new Mesh(CircleGeo(2.05), std('#7fb394', 0.9)); fl.rotation.x = -Math.PI / 2; fl.position.set(0.2, 0.001, 0.3); g.add(fl);
  shade(g); fl.castShadow = false; stage.rotation.y = -0.42; stage.position.set(-0.45, 0, 0);
  const W = { legs: 0, talk: 0, bladder: 0, arm: 0, back: 0 }, a3 = new Vector3(), b3 = new Vector3(); let val = 151, frame = 0;
  const mix = (n, P, w) => { const o = cur[n]; for (let i = 0; i < 3; i++) o[i] = lerp(o[i], P[i] || 0, w); }; let cur = {};
  return {
    group: g, raw: true, fov: 22, rot: 0, spin: 0, still: true, clamp: 0.6, sun: [-3.5, 6, 5], cast: 4.4, live: true, envI: 0.75, keyI: 2.2,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(11)), w = 4.75, h = 5.0, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0.25, 2.0 + d * 0.15, d); cam.lookAt(0.25, 1.8, 0); },
    update(t, dt, v, still) {
      const bad = (el.dataset.bad || '').split(',').filter(Boolean); let busy = false; for (const n in W) { const goal = bad.includes(n) ? 1 : 0; W[n] = still ? goal : ease(W[n], goal, dt, 6); if (Math.abs(W[n] - goal) > 0.003) busy = true; }
      cur = {}; for (const n in SAT) cur[n] = [SAT[n][0], SAT[n][1] || 0, SAT[n][2] || 0]; const wob = still ? 0 : Math.sin(t * 13) * W.bladder, breathe = still ? 0 : Math.sin(t * 1.5) * 0.012;
      mix('legL', [-1.52, -0.13, 0], W.bladder); mix('legR', [-1.52, 0.13, 0], W.bladder); mix('kneeL', [1.42, 0, 0.2], W.bladder); mix('kneeR', [1.42, 0, -0.2], W.bladder);
      mix('legR', [-1.86, 0.42, 0], W.legs); mix('kneeR', [1.5, 0, 0.12], W.legs); mix('footR', [0.35, 0, 0], W.legs);
      mix('armL', [0.05, 0, 0.3], W.arm); mix('elbL', [-0.22, 0, 0], W.arm);
      mix('armR', [-1.4, 0, -0.4], W.talk); mix('elbR', [-0.071, 1.713, -2.414], W.talk); mix('head', [0, 0.1, 0.16], W.talk);
      mix('torso', [0.36, 0, 0], W.back); mix('neck', [-0.2, 0, 0], W.back); if (W.back > 0.01 && W.arm < 0.99) mix('armL', [-0.92, 0.1, 0.34], W.back * (1 - W.arm)), mix('elbL', [-0.98, 0, 0], W.back * (1 - W.arm)), mix('armR', [-0.62, 0, -0.16], W.back * (1 - W.talk));
      cur.legL[1] += wob * 0.05; cur.legR[1] += wob * 0.05; cur.kneeL[0] += wob * 0.03; cur.torso[0] += breathe; cur.head[0] += still ? 0 : W.talk * Math.sin(t * 5) * 0.05; pose(F, cur, 1);
      phone.scale.setScalar(tiny(W.talk)); phone.visible = W.talk > 0.02; say.visible = W.talk > 0.02; say.scale.setScalar(tiny(W.talk)); sd.forEach((c, i) => c.position.y = still ? 0 : Math.max(0, Math.sin(t * 6 - i * 0.9)) * 0.06); btl.scale.setScalar(tiny(W.bladder)); btl.visible = W.bladder > 0.02;
      const goal = +el.dataset.val || 118; val = still ? goal : ease(val, goal, dt, 3.2); if (Math.abs(val - goal) > 0.1) busy = true; const y = yv(val + (still ? 0 : Math.sin(t * 7) * 0.35)); merc.scale.y = y - 0.17; merc.position.y = (y + 0.17) / 2;
      if (frame++ % 2 === 0 || still) { cuff.getWorldPosition(a3); bulb.getWorldPosition(b3); g.worldToLocal(a3); g.worldToLocal(b3); const m = a3.clone().lerp(b3, 0.5); m.y = Math.min(a3.y, b3.y) - 0.12; m.z += 0.3; hose.geometry.dispose(); hose.geometry = new TubeGeometry(new CatmullRomCurve3([a3.clone().add(V(0.12, -0.08, 0.1)), m, b3.clone().add(V(-0.08, -0.02, 0))]), 20, 0.02, 8); }
      return busy;
    },
  };
}
