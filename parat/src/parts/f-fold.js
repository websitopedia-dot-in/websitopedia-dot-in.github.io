
/* ---------- three-fold dough: 1, 3, 9, 27 ... layers of butter ---------- */

function foldView(M, el) {
  const g = new Group(), TW = 3.9, TD = 2.1, TH = 0.3, P = TW / 3;
  // the slab's side: dough, butter, dough, repeated
  const side = (n) => tex(1024, 128, (c, w, h) => {
    const L = Math.min(Math.pow(3, n), 34), lh = h / L; c.fillStyle = '#e6cf9d'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < L; i++) { c.beginPath(); const y = (i + 0.5) * lh, a = L > 3 ? lh * 0.18 : 2; for (let x = 0; x <= w; x += 16) { const yy = y + (noise2(x * 0.012, i * 3.3 + n) - 0.5) * a * 2; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.strokeStyle = n > 6 ? 'rgba(255,213,92,.55)' : '#ffd24a'; c.lineWidth = Math.max(1.6, lh * 0.42); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, w, 3);
  });
  const sides = {}, sideOf = (n) => (sides[n] ||= std('#ffffff', 0.6, 0, { map: side(n) }));
  const top = std('#ffffff', 0.75, 0, { map: tex(512, 512, (c) => { c.fillStyle = '#f7e8c4'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 500; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,255,.35)' : 'rgba(255,214,110,.22)'; c.beginPath(); c.ellipse(hash2(i, 1) * 512, hash2(i, 2) * 512, 2 + hash2(i, 3) * 16, 2 + hash2(i, 4) * 6, 0, 0, 7); c.fill(); } }) });
  // three panels, two of them on hinges; the hinge sits on the slab's top edge
  const mats = (n) => [sideOf(n), sideOf(n), top, top, sideOf(n), sideOf(n)];
  const slab = () => new Mesh(new BoxGeometry(P, TH, TD, 1, 1, 1), mats(0));
  const mid = slab(); mid.position.y = TH / 2; const L = new Group(), R = new Group(), lp = slab(), rp = slab();
  lp.position.set(-P / 2, -TH / 2, 0); rp.position.set(P / 2, -TH / 2, 0); L.add(lp); R.add(rp); L.position.set(-P / 2, TH, 0); R.position.set(P / 2, TH, 0);
  const dough = new Group(); dough.add(mid, L, R); g.add(dough);
  const whole = new Mesh(new BoxGeometry(1, 1, 1), mats(0)); g.add(whole);
  const setN = (n) => { const m = mats(n); [mid, lp, rp, whole].forEach((o) => { o.material = m; }); };
  // the paraat, a rolling pin, butter and a drift of flour
  const wood = std('#ffffff', 0.7, 0, { map: tex(512, 512, (c) => { c.fillStyle = '#b98a55'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(90,54,22,${0.05 + hash2(i, 1) * 0.12})`; c.fillRect(0, hash2(i, 2) * 512, 512, 1 + hash2(i, 3) * 5); } }) });
  const board = box(6.4, 0.16, 3.7, wood, 0, -0.08, 0); g.add(board);
  const pin = new Group(), pm = std('#a56a35', 0.5); const pr = cyl(0.21, 0.21, 2.7, pm, 0, 0, 0, 28); pin.add(pr); for (const s of [-1, 1]) { pin.add(cyl(0.085, 0.085, 0.5, std('#c4281a', 0.5), 0, s * 1.62, 0, 16)); } pin.rotation.x = Math.PI / 2; const pinG = new Group(); pinG.add(pin); g.add(pinG);
  const par = new Mesh(lathe([[0, 0.03], [0.62, 0.03], [0.82, 0.24], [0.88, 0.25], [0.88, 0.28], [0.8, 0.27], [0.61, 0.06], [0, 0.06]], 48), M.brass); par.position.set(-2.45, 0, -1.25); par.visible = true; g.add(par); const fl = ball(0.55, std('#fffaf0', 1), -2.45, 0.06, -1.25, 24); fl.scale.y = 0.42; g.add(fl);
  const bt = new Group(); bt.add(box(0.75, 0.3, 0.46, std('#ffd95e', 0.45), 0, 0.17, 0), box(0.95, 0.03, 0.62, std('#f3f0e2', 0.8), 0, 0.02, 0)); bt.position.set(2.5, 0, -1.3); bt.rotation.y = -0.35; g.add(bt);
  const fd = []; for (let i = 0; i < 160; i++) { const a = hash2(i, 1) * 6.28, q = 1.3 + hash2(i, 2) * 1.6; fd.push({ p: [Math.cos(a) * q * 1.25, 0.004, Math.sin(a) * q * 0.75], s: [0.012 + hash2(i, 3) * 0.05, 0.004, 0.01 + hash2(i, 4) * 0.03] }); } g.add(inst(new SphereGeometry(1, 6, 4), std('#fffaf0', 1), fd, false));
  // the baked patty: 18 leaves that lift apart
  const N = 18, bake = new Group(), leaves = []; for (let i = 0; i < N; i++) { const k = i / (N - 1), m = new Mesh(leafGeo(2.7 * (1 - 0.05 * Math.abs(k - 0.4) - 0.02 * hash2(i, 9)), 1.95 * (1 - 0.05 * Math.abs(k - 0.4)), 0.055, k, i + 2), std('#ffffff', 0.55, 0, { vertexColors: true })); m.rotation.y = (hash2(i, 6) - 0.5) * 0.03; bake.add(m); leaves.push(m); } bake.visible = false; g.add(bake);
  const fill = new Mesh(new SphereGeometry(1, 28, 16), std('#e9c06a', 0.8)); fill.scale.set(0.95, 0.12, 0.66); bake.add(fill);
  shade(g); const st = steam(8, 0.9, 0.3); g.add(st.g); [board].forEach((o) => { o.castShadow = false; });

  // how high it rises: too few folds is a biscuit, too many and the butter melts into the dough
  const RISE = [0.1, 0.2, 0.36, 0.58, 0.82, 1, 0.94, 0.5, 0.26];
  let n = +el.dataset.folds, q = 0, busy = 0, b = 0, pinX = 2.75;
  setN(n);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.5, sun: [-3.5, 6, 3.5], cast: 4.5, envI: 0.75,
    fit(camera, aspect) { camera.fov = 27; const d = Math.max(9.2, 11.2 / Math.min(aspect, 1.5)); camera.position.set(d * 0.16, d * 0.47, d * 0.9); camera.lookAt(0, 0.38, 0); },
    update(t, dt, v, still) {
      const want = +el.dataset.folds, bk = el.dataset.bake === '1';
      if (want < n) { n = want; busy = 0; q = 0; setN(n); }
      if (want > n && !busy) { if (still) { n = want; setN(n); } else { busy = 1; q = 0; } }
      const goal = bk ? 1 : 0; b = still ? goal : clamp(b + Math.sign(goal - b) * dt * (goal ? 0.55 : 2), 0, 1); if (Math.abs(b - goal) < 0.01) b = goal;
      let roll = 0;
      if (busy) {
        q += dt / 1.9 * (want - n > 1 ? 2.2 : 1);
        if (q >= 1) { busy = 0; q = 0; n += 1; setN(n); }
      }
      const f1 = smooth(0, 0.27, q), f2 = smooth(0.24, 0.52, q); roll = seg01(q, 0.56, 1);
      const folded = q > 0.54;
      dough.visible = !folded && b < 0.5; whole.visible = folded && b < 0.5;
      L.rotation.z = -f1 * Math.PI; L.position.y = TH; R.rotation.z = f2 * Math.PI; R.position.y = TH + f2 * TH; 
      // while the panel swings over, its hinge rises so it lands on top
      L.position.y = TH + 0.0; if (f1 > 0) L.position.y = lerp(TH, TH * 1.0, f1);
      const e = roll * roll * (3 - 2 * roll), sx = lerp(P, TW, e), sy = lerp(TH * 3, TH, e); whole.scale.set(sx, sy, TD); whole.position.y = sy / 2;
      if (folded && roll > 0.5 && whole.userData.n !== n + 1) { whole.userData.n = n + 1; whole.material = mats(n + 1); }
      const px = folded ? Math.sin(roll * Math.PI * 3) * sx * 0.48 : 2.75, on = folded ? 1 : 0; pinX = still ? 2.95 : ease(pinX, on ? px : 2.95, dt, 9); const near = Math.abs(pinX) < sx / 2 + 0.1 && folded; pinG.position.set(pinX, (near ? sy : 0) + 0.21, 0); pin.rotation.y = 0; pinG.rotation.z = -pinX * 3; pinG.visible = b < 0.4;
      // bake
      bake.visible = b >= 0.5;
      if (bake.visible) {
        const u = smooth(0.5, 1, b), rise = RISE[n], gap = 0.045 * (0.3 + rise * 1.15), h = lerp(0.02, gap, backOut(u) * 0.98);
        const seen = Math.min(N, Math.max(3, n === 0 ? 3 : n === 1 ? 5 : n === 2 ? 9 : N));
        leaves.forEach((m, i) => { m.visible = i < seen; const k = i / (seen - 1), wob = n > 0 && n < 3 ? Math.sin(i * 2.3) * 0.025 * u : 0; m.position.set(0, 0.06 + i * h * (N / seen) * (n < 3 ? 0.55 : 1) + (i > seen / 2 && n < 7 ? 0.1 * rise * u : 0), 0); m.rotation.x = wob; m.scale.y = lerp(0.8, n > 7 ? 0.85 : 1, u); m.material.color.set('#fff2c8').lerp(col('#ffffff'), u); });
        fill.position.y = 0.06 + seen * 0.5 * h * (N / seen) * (n < 3 ? 0.55 : 1) + 0.04; fill.visible = n > 2;
      }
      st.g.position.set(0, 0.5 + RISE[n] * 1.1, 0); st.tick(t, still, b > 0.7 ? 1 : 0);
      if (busy || b !== goal || b > 0) v.key.shadow.needsUpdate = true;
      return busy || b !== goal || want !== n;
    },
  };
}
