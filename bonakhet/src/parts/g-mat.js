/* ---------- a cane mat that weaves itself, week by week ---------- */

function matView(M, el) {
  const NF = 156, NW = 54, FX = 0.052, WZ = 0.056, X0 = -NF * FX / 2, Z0 = -NW * WZ / 2, A = 0.012, g = new Group(), R = rng(3);
  // which strip shows on top: the picture is drawn small and read as over or under
  const cv = document.createElement('canvas'); cv.width = NF; cv.height = NW; const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, NF, NW); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 31px ${BODY}`; c.fillText('বোনাখেত', NF / 2, NW / 2 + 2);
  const pic = c.getImageData(0, 0, NF, NW).data, dye = (i, j) => { const e = Math.min(j, NW - 1 - j), x = Math.min(i, NF - 1 - i); if (e === 1 || e === 9 || x === 1) return true; if (e > 1 && e < 9) { const d = Math.abs(((i + 6) % 12) - 6) + Math.abs(e - 5); return d === 4 || d <= 1; } if (x > 3 && x < 16 && e > 10) { const d = Math.abs(((j + 1) % 14) - 7) + Math.abs(x - 10); return d === 5 || d === 2; } return pic[(j * NF + i) * 4] > 110; };
  const over = new Uint8Array(NF * NW); for (let i = 0; i < NF; i++) for (let j = 0; j < NW; j++) { const tie = (i * 3 + j) % 8 === 0; over[i * NW + j] = dye(i, j) ? +!tie : +tie; }
  const at = (i, j) => (over[clamp(i, 0, NF - 1) * NW + clamp(j, 0, NW - 1)] ? 1 : -1);
  // strips are three points wide, so they catch light like split cane
  function strips(n, len, seg) { const p = new Float32Array(n * (seg + 1) * 9), nn = new Float32Array(p.length), cl = new Float32Array(p.length), ix = []; for (let s = 0; s < n; s++) for (let k = 0; k < seg; k++) { const a = (s * (seg + 1) + k) * 3; for (const q of [0, 1]) ix.push(a + q, a + q + 1, a + q + 3, a + q + 1, a + q + 4, a + q + 3); } const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(p, 3)); o.setAttribute('normal', new BufferAttribute(nn, 3)); o.setAttribute('color', new BufferAttribute(cl, 3)); o.setIndex(ix); return { o, p, nn, cl }; }
  const cane = std('#ffffff', 0.42, 0, { vertexColors: true, side: DoubleSide });
  const SF = NW * 2, SW = NF * 2, F = strips(NF, NW, SF), W = strips(NW, NF, SW), cc = new Color();
  for (let i = 0; i < NF; i++) { cc.set('#8c0e24').multiplyScalar(0.85 + R() * 0.3); for (let k = 0; k <= SF; k++) { const j = k / 2 - 0.5, y = (k % 2 ? at(i, Math.floor(j) + 0) : (at(i, Math.floor(j)) + at(i, Math.floor(j) + 1)) / 2) * A, sl = k % 2 ? 0 : (at(i, Math.floor(j) + 1) - at(i, Math.floor(j))) * A / WZ; for (const e of [-1, 0, 1]) { const q = ((i * (SF + 1) + k) * 3 + e + 1) * 3; F.p[q] = X0 + (i + 0.5 + e * 0.46) * FX; F.p[q + 1] = y - Math.abs(e) * 0.004; F.p[q + 2] = Z0 + k / 2 * WZ; const m = Math.hypot(e * 0.55, 1, sl); F.nn[q] = e * 0.55 / m; F.nn[q + 1] = 1 / m; F.nn[q + 2] = -sl / m; F.cl[q] = cc.r; F.cl[q + 1] = cc.g; F.cl[q + 2] = cc.b; } } }
  const weft = new Mesh(F.o, cane), warp = new Mesh(W.o, cane); weft.frustumCulled = warp.frustumCulled = false; weft.castShadow = warp.castShadow = weft.receiveShadow = warp.receiveShadow = true; g.add(weft, warp);
  const LAND = [9, 21, 33, 45], shade0 = Array.from({ length: NW }, () => 0.9 + R() * 0.18), loose = Array.from({ length: NW }, () => [R() * 0.5 + 0.5, (R() - 0.5) * 0.5]);
  const COL = { join: '#f7f1de', seed: '#2f7ba0', weigh: '#6b1022', pay: '#f2b80f' }, lift = [0, 0, 0, 0], pins = new Group(); g.add(pins);
  const pinG = new SphereGeometry(0.075, 20, 14), pinM = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, std(v, 0.35)]));
  const arc = (x, m) => { const u = clamp((x - X0) / (NF * FX), 0, 1); return lift[m] * 0.62 * Math.pow(Math.sin(Math.PI * u), 0.8); };
  function redraw(wk) {
    const f = wk / 52 * NF; W.o.attributes.position.needsUpdate = W.o.attributes.normal.needsUpdate = W.o.attributes.color.needsUpdate = true;
    const natural = col('#e9cd8b'), pickC = col('#ffe08a'), leaf = col('#6fa436');
    for (let j = 0; j < NW; j++) {
      const m = LAND.indexOf(j), l = m >= 0 ? lift[m] : 0; cc.copy(natural).multiplyScalar(shade0[j]); if (m >= 0) cc.lerp(leaf, 0.35 + 0.65 * l);
      for (let k = 0; k <= SW; k++) {
        const i = k / 2 - 0.5, i0 = Math.floor(i), wov = smooth(f + 5, f - 1, i), b = k % 2 ? -at(i0, j) : -(at(i0, j) + at(i0 + 1, j)) / 2, sl = k % 2 ? 0 : -(at(i0 + 1, j) - at(i0, j)) * A / FX, x = X0 + k / 2 * FX, away = Math.max(0, i - f) * FX, z = Z0 + (j + 0.5) * WZ + loose[j][1] * 0.09 * away, y = b * A * wov * (1 - l) + (1 - wov) * (0.02 + loose[j][0] * 0.07 * away) + (m >= 0 ? arc(x, m) : 0);
        for (const e of [-1, 0, 1]) { const q = ((j * (SW + 1) + k) * 3 + e + 1) * 3; W.p[q] = x; W.p[q + 1] = y - Math.abs(e) * 0.004; W.p[q + 2] = z + e * 0.46 * WZ * (1 + l * 0.55); const s2 = sl * wov * (1 - l), mm = Math.hypot(s2, 1, e * 0.55); W.nn[q] = -s2 / mm; W.nn[q + 1] = 1 / mm; W.nn[q + 2] = e * 0.55 / mm; W.cl[q] = cc.r; W.cl[q + 1] = cc.g; W.cl[q + 2] = cc.b; }
      }
    }
    F.o.setDrawRange(0, Math.floor(clamp(f, 0, NF) * SF) * 12); weft.visible = f > 0.02;
    pins.children.forEach((p) => { const { w, m, dy } = p.userData, x = X0 + w / 52 * NF * FX; p.visible = w <= wk + 0.01 && lift[m] > 0.02; const s = lift[m] * backOut(clamp((wk - w) / 0.8, 0.02, 1)); p.scale.setScalar(tiny(s)); p.position.set(x, arc(x, m) + 0.09 + dy, Z0 + (LAND[m] + 0.5) * WZ); });
  }
  B.members.forEach((p, m) => { const seenW = {}; p.ev.forEach((e) => { const n = (seenW[e.w] = (seenW[e.w] || 0) + 1); const s = new Mesh(pinG, pinM[e.k]); s.castShadow = true; s.userData = { w: e.w, m, dy: (n - 1) * 0.15 }; pins.add(s); }); });
  const low2 = new Mesh(new PlaneGeometry(9.6, 4.6), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: tex(256, 128, (q) => { q.filter = 'blur(12px)'; q.fillStyle = 'rgba(16,34,20,.55)'; q.fillRect(28, 26, 200, 76); }) })); low2.rotation.x = -Math.PI / 2; low2.position.y = -0.05; low2.renderOrder = -1; g.add(low2);
  let wk = +el.dataset.week, lastW = -1, lastL = '';
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.5, still: true, fov: 26, far: 60, cast: 5.5, sun: [-4, 7, 3.5], envI: 0.85,
    fit(camera, aspect) { const tan = Math.tan(MathUtils.degToRad(camera.fov / 2)), n = aspect < 1.1, d = Math.max(4.25 / (tan * aspect), 1.6 / tan) + 0.9; camera.aspect = aspect; camera.position.set(0, d * (n ? 0.8 : 0.66), d * (n ? 0.62 : 0.76)); camera.lookAt(0, 0.12, 0); camera.updateProjectionMatrix(); },
    update(t, dt, v, still) {
      const want = +el.dataset.week, me = +el.dataset.m; wk = still ? want : ease(wk, want, dt, 9); if (Math.abs(wk - want) < 0.02) wk = want; let busy = wk !== want; for (let i = 0; i < 4; i++) { const k = +(i === me); lift[i] = still ? k : ease(lift[i], k, dt, 5); if (Math.abs(lift[i] - k) < 0.004) lift[i] = k; else busy = true; }
      const L = lift.join(); if (wk !== lastW || L !== lastL) { redraw(wk); lastW = wk; lastL = L; model.dirty = true; } return busy;
    },
  };
  return model;
}
