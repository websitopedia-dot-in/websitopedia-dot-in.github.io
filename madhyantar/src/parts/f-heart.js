/* ---------- the ECG: a wooden patient, ten wires, and a strip that prints ---------- */

const beat = (p) => { const G = (m, w, a) => a * Math.exp(-((p - m) ** 2) / (2 * w * w)); return G(0.17, 0.024, 0.13) - G(0.268, 0.008, 0.12) + G(0.288, 0.0095, 1) - G(0.312, 0.01, 0.26) + G(0.52, 0.042, 0.27); };
const RATE = 0.833; // seconds between beats: 72 a minute

// ECG paper with film perforations. sq = one 5 mm square in pixels; f(x) gives the trace in millivolts.
function paper(k, w, h, sq, shift, f, from = 0) {
  k.fillStyle = '#fff3f1'; k.fillRect(0, 0, w, h); const s = sq / 5, o = ((shift % sq) + sq) % sq; k.fillStyle = 'rgba(226,110,104,0.22)'; if (s > 4) { for (let x = -o; x < w; x += s) k.fillRect(x, 0, 1, h); for (let y = h / 2 % s; y < h; y += s) k.fillRect(0, y, w, 1); }
  k.fillStyle = 'rgba(214,82,74,0.55)'; for (let x = -o; x < w; x += sq) k.fillRect(x, 0, 2, h); for (let y = (h / 2) % sq; y < h; y += sq) k.fillRect(0, y, w, 2);
  const b = h * 0.115; k.fillStyle = '#1c2b28'; k.fillRect(0, 0, w, b); k.fillRect(0, h - b, w, b); k.fillStyle = '#fff3f1'; const o2 = ((shift % (sq * 0.6)) + sq * 0.6) % (sq * 0.6); for (let x = -o2; x < w; x += sq * 0.6) { k.fillRect(x, b * 0.24, sq * 0.3, b * 0.52); k.fillRect(x, h - b * 0.76, sq * 0.3, b * 0.52); }
  k.strokeStyle = '#17211f'; k.lineWidth = Math.max(2, h / 72); k.lineJoin = 'round'; k.beginPath(); for (let x = from; x <= w; x += 1.5) { const y = h * 0.66 - f(x) * sq * 2; if (x === from) k.moveTo(x, y); else k.lineTo(x, y); } k.stroke();
}
function heartView(M, el) {
  const g = new Group(), back = new Group(); g.add(back);
  // couch, raised at the head end
  const sheet = std('#f2b9bf', 0.85), fr = M.steel; back.add(rbox(3.1, 0.26, 1.5, 0.1, sheet, 0.95, 1.12, 0)); const hd = rbox(2.0, 0.26, 1.5, 0.1, sheet, -0.92, 0, 0), hp = new Group(); hp.position.set(-0.55, 1.12, 0); hd.position.set(-0.9, 0, 0); hp.add(hd); const pil = rbox(0.6, 0.2, 1.1, 0.1, M.white, -1.5, 0.2, 0); hp.add(pil); hp.rotation.z = -0.72; back.add(hp);
  for (const x of [-0.3, 2.3]) for (const z of [-0.6, 0.6]) back.add(cyl(0.04, 0.04, 1.0, fr, x, 0.5, z, 12)); back.add(box(2.8, 0.05, 0.05, fr, 1, 0.35, 0.6), box(2.8, 0.05, 0.05, fr, 1, 0.35, -0.6));
  const F = figure(M), hold = new Group(); hold.position.set(-0.35, 1.45, 0.0); hold.rotation.y = Math.PI / 2; hold.add(F.root); back.add(hold);
  const LIE = { pelvis: [-0.42, 0, 0], torso: [-0.42, 0, 0], neck: [-0.02, 0, 0], head: [0.05, 0, 0], legL: [-1.1, 0.06, 0], kneeL: [0.03, 0, 0], footL: [-0.9, 0, 0], legR: [-1.1, -0.06, 0], kneeR: [0.03, 0, 0], footR: [-0.9, 0, 0], armL: [-0.02, 0, 0.14], elbL: [-0.2, 0, 0], armR: [-0.02, 0, -0.14], elbR: [-0.2, 0, 0] }; pose(F, LIE, 1);
  // ten stickers: six across the chest, four on the arms and legs
  const dots = [], cols = ['#d23c25', '#e8b32c', '#3f8f5c', '#7a4a2c', '#1c2b28', '#7d59cf'], put = (par, x, y, z, c) => { const o = new Group(); o.position.set(x, y, z); o.add(ball(0.045, M.white, 0, 0, 0, 14), ball(0.026, std(c, 0.4), 0, 0, 0.034, 10)); par.add(o); dots.push([o, c]); };
  [[-0.07, 0.75, 0.25], [0.07, 0.75, 0.25], [0.14, 0.68, 0.25], [0.21, 0.62, 0.23], [0.29, 0.61, 0.17], [0.34, 0.6, 0.08]].forEach((p, i) => put(F.J.torso, ...p, cols[i])); put(F.J.elbR, 0, -0.44, 0.075, '#d23c25'); put(F.J.elbL, 0, -0.44, 0.075, '#e8b32c'); put(F.J.kneeR, 0, -0.7, 0.085, '#1c2b28'); put(F.J.kneeL, 0, -0.7, 0.085, '#3f8f5c');
  // the machine, at the right end of the strip
  const mc = new Group(); mc.position.set(3.15, 0, 1.75); g.add(mc); mc.add(rbox(1.25, 0.95, 1.3, 0.12, M.white, 0, 1.02, 0), rbox(1.05, 0.05, 1.0, 0.02, M.iron, 0, 1.5, 0)); const scr = document.createElement('canvas'); scr.width = 256; scr.height = 160; const sk = scr.getContext('2d'), sMap = new CanvasTexture(scr); sMap.colorSpace = SRGBColorSpace; const sf = new Mesh(new PlaneGeometry(0.82, 0.5), new MeshBasicMaterial({ map: sMap, toneMapped: false })); sf.rotation.x = -0.62; sf.position.set(0, 1.78, 0.02); const sb = rbox(0.95, 0.62, 0.07, 0.03, M.dark, 0, 1.76, -0.02); sb.rotation.x = -0.62; mc.add(sb, sf); for (const [x, z] of [[-0.5, -0.45], [0.5, -0.45], [-0.5, 0.45], [0.5, 0.45]]) mc.add(cyl(0.035, 0.035, 0.6, M.steel, x, 0.3, z, 10));
  mc.add(rbox(0.05, 1.12, 0.2, 0.02, M.dark, -0.63, 0.98, 0.35));
  // the strip: a ribbon of paper that waves, then rolls up at the left end
  const PH = 1.04, L = 10.6, N = 170, pt = (s) => { if (s < 8.2) { const w = smooth(0, 1, s); return [2.52 - s * 0.955, Math.sin(s * 1.15) * 0.17 * w, s]; } const e = s - 8.2, th = e / 0.46, r = 0.46 * (1 - e * 0.13); const cx = 2.52 - 8.2 * 0.955, z0 = Math.sin(8.2 * 1.15) * 0.17; return [cx - Math.sin(th) * r, z0 - 0.46 + Math.cos(th) * r, s]; };
  const pos = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const s = i / N * L, [x, z] = pt(s); for (let j = 0; j < 2; j++) { pos.push(x, j * PH, z - j * 0.1); uv.push(1 - s / L, j); } if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); geo.setIndex(ix); geo.computeVertexNormals();
  const CW = low ? 2048 : 3072, CH = Math.round(CW * PH / L), pc = document.createElement('canvas'); pc.width = CW; pc.height = CH; const pk = pc.getContext('2d'), pm = new CanvasTexture(pc); pm.colorSpace = SRGBColorSpace; pm.anisotropy = 8; const strip = new Mesh(geo, std('#ffffff', 0.75, 0, { map: pm, side: DoubleSide })); strip.position.set(0, 0.5, 2.1); g.add(strip);
  const fl = new Mesh(new PlaneGeometry(30, 14), std('#f3c5c8', 0.95)); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.001; fl.visible = false; g.add(fl);
  back.position.set(-0.55, 0, -0.5); shade(g);
  // wires hang from the machine to each sticker
  const a3 = new Vector3(), wires = new Group(); g.add(wires); const wire = () => { wires.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); wires.clear(); g.updateMatrixWorld(true); dots.forEach(([o, c], i) => { g.worldToLocal(o.getWorldPosition(a3)); const e = V(2.75 + (i % 5) * 0.12, 1.55, 1.35 - (i > 4 ? 0.12 : 0)), m = a3.clone().lerp(e, 0.55); m.y = Math.min(a3.y, e.y) + 0.12 - Math.abs(i - 4.5) * 0.02; const m0 = a3.clone().lerp(e, 0.12); m0.y += 0.16; m0.z += 0.12; wires.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([a3.clone(), m0, m, e]), 30, 0.013, 6), std(c, 0.5))); }); };
  // the trace is kept as millivolts, one sample per pixel and a half
  const sq = CW / L * 0.26, pps = sq * 5, S = new Float32Array(CW + 4); let T = 0; for (let i = 0; i < S.length; i++) S[i] = beat(((i / pps) % RATE) / RATE); T = S.length / pps; let shift = 0, noise = 0, dirty = true, nx = 0, wall = 0, was = false; const moves = [];
  el.addEventListener('fidget', (e) => moves.push([performance.now(), e.detail])); const jolt = (w) => { let s = 0; for (const [m, k] of moves) if (w > m) s += k * Math.exp((m - w) / 330); return Math.min(1, s); };
  const show = (x) => S[Math.min(S.length - 1, Math.round(x))];
  const screen = (on) => { sk.fillStyle = '#0d2a25'; sk.fillRect(0, 0, 256, 160); sk.strokeStyle = on && noise > 0.2 ? '#ff8a72' : '#8ff0b4'; sk.lineWidth = 4; sk.beginPath(); for (let x = 0; x < 256; x += 2) { const i = S.length - 1 - (256 - x) * 2.2, y = 104 - S[Math.max(0, i | 0)] * 62; if (x) sk.lineTo(x, y); else sk.moveTo(x, y); } sk.stroke(); sk.fillStyle = '#eafff2'; sk.font = '700 30px ' + BODY; sk.fillText(on ? (noise > 0.2 ? 'MOVING' : 'RECORDING') : 'READY', 14, 34); sMap.needsUpdate = true; };
  return {
    group: g, raw: true, fov: 20, rot: 0, spin: 0, still: true, clamp: 0.16, sun: [-4, 7, 6], cast: 6, live: true, envI: 0.78, keyI: 2,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(10)), tall = a < 1.6, w = tall ? 5.7 : 9.6, h = tall ? 3.9 : 4.15, d = Math.max(w / 2 / (t * a), h / 2 / t) + 1.6, cx = tall ? 1.0 : -0.65; back.position.x = tall ? 0.42 : -0.55; wire(); cam.position.set(cx, 1.6 + d * 0.2, d); cam.lookAt(cx, 1.42, 0.4); },
    update(t, dt, v, still) {
      const on = el.dataset.hold === '1', now = performance.now(); if (on && !was) { wall = now; moves.length = 0; } noise = on ? jolt(now) : ease(noise, 0, dt, 5);
      // the strip runs by the clock, so a slow phone prints the same length
      if (on || was) { const n = Math.min(S.length, Math.floor((now - wall) / 1000 * pps)), w0 = wall; wall += n / pps * 1000; if (n > 0) { S.copyWithin(0, n); for (let i = S.length - n; i < S.length; i++) { T += 1 / pps; const q = jolt(w0 + (i - S.length + n) / pps * 1000); nx = nx * 0.93 + (Math.random() - 0.5) * 0.36; S[i] = beat((T % RATE) / RATE) + q * (nx + Math.sin(T * 9) * 0.25 + (Math.random() - 0.5) * 0.22); } shift += n; dirty = true; } }
      was = on; if (dirty) { paper(pk, CW, CH, sq, shift, show); pm.needsUpdate = true; screen(on); dirty = on; }
      const f = still ? 0 : noise; F.J.armL.rotation.x = LIE.armL[0] - f * (0.22 + Math.sin(t * 11) * 0.12); F.J.head.rotation.y = f * Math.sin(t * 6) * 0.35; F.J.legR.rotation.x = LIE.legR[0] - f * (0.12 + Math.sin(t * 9) * 0.08); F.J.kneeR.rotation.x = 0.03 + f * 0.3; F.J.torso.rotation.x = LIE.torso[0] + (still ? 0 : Math.sin(t * 1.4) * 0.01);
      return on || noise > 0.01;
    },
  };
}
