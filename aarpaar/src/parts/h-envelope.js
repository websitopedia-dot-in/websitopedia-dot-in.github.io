/* ---------- the yellow envelope your film goes home in ---------- */

// Knee and lower back, only for the films in the envelope.
function kneeBody(x, g) {
  const b = (f, lo, hi, n, k) => x.add(nets(f, lo, hi, n), k, g), n = low ? 36 : 52;
  b((a, y, z) => Math.max(smin(cap(a, y, z, [0, -2.3, 0], [0, 0, 0], 0.5, 0.6), cap(a, y, z, [0, 0, 0], [0, 2.3, 0], 0.6, 0.78), 0.3), Math.abs(y) - 1.9), [-1, -1.96, -1], [1, 1.96, 1], n, 0.4);
  const femur = (s) => (a, y, z) => { let d = cap(a, y, z, [0.03, 2, 0], [0, 0.55, 0], 0.15, 0.17); d = smin(d, ell(a + 0.23, y - 0.27, z, 0.25, 0.25, 0.32), 0.22); d = smin(d, ell(a - 0.23, y - 0.29, z, 0.25, 0.25, 0.32), 0.22); return Math.max(d, y - 1.85) + s; };
  const tibia = (s) => (a, y, z) => { let d = cap(a, y, z, [0.0, -0.5, 0], [0.02, -2, 0], 0.18, 0.13); d = smin(d, Math.max(ell(a, y + 0.18, z, 0.47, 0.3, 0.34), y + 0.05), 0.2); return Math.max(d, -1.85 - y) + s; };
  for (const f of [femur, tibia]) { b(f(0), [-0.6, -1.9, -0.45], [0.6, 1.9, 0.45], n, 2.5); b(f(0.055), [-0.6, -1.9, -0.45], [0.6, 1.9, 0.45], n, -1.5); }
  b((a, y, z) => Math.max(smin(cap(a, y, z, [0.42, -0.42, -0.1], [0.4, -2, -0.1], 0.07, 0.055), ell(a - 0.41, y + 0.36, z + 0.1, 0.1, 0.13, 0.1), 0.1), -1.85 - y), [0.2, -1.9, -0.3], [0.62, -0.1, 0.1], n, 2.6);
  x.add(new SphereGeometry(0.23, 24, 16), 0.9, g).position.set(0, 0.42, 0.42);
}
function backBody(x, g) {
  const n = low ? 40 : 60;
  x.add(nets((a, y, z) => Math.max(ell(a, y + 0.4, z, 1.75, 4.2, 1.05), Math.abs(y) - 2.3), [-1.85, -2.36, -1.15], [1.85, 2.36, 1.15], n), 0.34, g);
  SPINE(x, g, 7, 1.95, 0.44, -0.3, 0.25, 1.7);
  const wing = (s) => (a, y, z) => { const q = Math.abs(a); let d = Math.max(ell(q - 0.88, y + 1.35, z + 0.15, 0.72, 0.72, 0.3), -ell(q - 0.75, y + 1.3, z - 0.32, 0.66, 0.66, 0.36)); d = smin(d, cap(q, y, z, [0.4, -1.2, -0.3], [0.95, -2.0, 0.05], 0.14, 0.24), 0.12); return d + s; };
  x.add(nets(wing(0), [-1.75, -2.4, -0.7], [1.75, -0.4, 0.5], n), 2.4, g);
  x.add(nets((a, y, z) => ell(a, y + 1.55, z + 0.35, 0.4 - (y + 1.55) * -0.12, 0.5, 0.16), [-0.7, -2.2, -0.6], [0.7, -0.9, 0], n >> 1), 2.6, g);
  for (const q of [-1, 1]) { x.add(sweep([[q * 0.25, 1.9, -0.5], [q * 0.8, 1.75, -0.65], [q * 1.25, 1.3, -0.4]], (t) => 0.06 * Math.min(1, Math.sqrt((1 - t) * 14)), 20, 9), 3.2, g); }
}
const PARTS = {
  hand: { gain: 2.7, cam: () => filmCam(FILM_W, FILM_W * 1.24, 9, -0.03, 0.82), ref: 9, make: handBones, side: true }, chest: { gain: 1.12, cam: () => filmCam(3.6, 3.6 * 1.24, 14, 0, 0), ref: 14, make: chestBody },
  knee: { gain: 1.05, cam: () => filmCam(2.6, 2.6 * 1.24, 10, 0, 0), ref: 10, make: kneeBody, side: true }, back: { gain: 1.1, cam: () => filmCam(3.35, 3.35 * 1.24, 13, 0, -0.1), ref: 13, make: backBody },
};
function envelopeView(M, el) {
  const group = new Group(), W = 3.5, H = 4.5, all = new Group(); group.add(all);
  const paper = std('#f6b73c', 0.86), cv = document.createElement('canvas'); cv.width = 1050; cv.height = 1350; const label = new CanvasTexture(cv); label.colorSpace = SRGBColorSpace; label.anisotropy = 8;
  let said = null;
  function draw() {
    const d = el.dataset, sig = [d.name, d.what, d.side, d.when].join('|'); if (sig === said) return; said = sig;
    const g = cv.getContext('2d'); g.fillStyle = '#f6b73c'; g.fillRect(0, 0, 1050, 1350);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(140,84,0,${hash2(i, 2) * 0.09})`; g.fillRect(hash2(i, 5) * 1050, hash2(i, 9) * 1350, 2 + hash2(i, 1) * 9, 1.4); }
    const ink = '#1b1d4a'; g.fillStyle = ink; g.textAlign = 'left'; g.font = `600 250px ${FACE}`; g.fillText('आरपार', 70, 420); g.font = `500 42px ${BODY}`; g.fillText('Aarpaar X-ray Lab, New Delhi', 74, 490);
    g.fillStyle = '#c03a1c'; g.fillRect(70, 530, 910, 82); g.fillStyle = '#fff'; g.font = `600 64px ${FACE}`; g.fillText('X-RAY FILM. DO NOT FOLD.', 96, 592);
    const row = (y, a, b) => { g.fillStyle = ink; g.font = `500 38px ${BODY}`; g.fillText(a, 74, y); g.fillRect(230, y + 12, 750, 3); if (b) { let s = 86; g.font = `600 ${s}px ${FACE}`; while (g.measureText(b).width > 730 && s > 40) g.font = `600 ${--s}px ${FACE}`; g.fillText(b, 240, y); } };
    row(730, 'Name', d.name); row(850, 'Film of', d.what); row(970, 'Side', d.side); row(1090, 'Date', d.when);
    g.font = `500 34px ${BODY}`; g.fillStyle = '#5a3a05'; g.fillText('Bring this with you when you see your doctor.', 74, 1240); label.needsUpdate = true;
  }
  const front = new Mesh(new PlaneGeometry(W, H), std('#ffffff', 0.86, 0, { map: label })), bk = box(W, H, 0.02, paper, 0, 0, -0.08); front.position.z = 0.03; all.add(front, bk);
  for (const s of [-1, 1]) all.add(box(0.03, H, 0.11, paper, s * (W / 2 - 0.015), 0, -0.025)); all.add(box(W, 0.03, 0.11, paper, 0, -H / 2 + 0.015, -0.025));
  const fl = new Shape(); fl.moveTo(-W / 2, 0); fl.lineTo(W / 2, 0); fl.lineTo(W / 2 - 0.35, 0.8); fl.quadraticCurveTo(0, 0.95, -W / 2 + 0.35, 0.8); fl.closePath(); const flap = new Mesh(new ExtrudeGeometry(fl, { depth: 0.014, bevelEnabled: false }), std('#dc9a22', 0.88)); flap.position.set(0, H / 2, -0.09); flap.rotation.x = -0.35; all.add(flap);
  const FW = 3.1, FH = FW * 1.24, fm = filmMat(), film = new Group(), sheet = new Mesh(new PlaneGeometry(FW, FH), fm); film.add(sheet); const rimG = new Mesh(new PlaneGeometry(FW + 0.05, FH + 0.05), std('#0a0e22', 0.3)); rimG.position.z = -0.004; film.add(rimG); all.add(film);
  const letters = {}; for (const c of ['L', 'R']) { const m = new Mesh(new PlaneGeometry(0.42, 0.42), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: tex(128, 128, (g) => { g.fillStyle = '#fff'; g.font = `600 132px ${FACE}`; g.textAlign = 'center'; g.fillText(c, 64, 110); }) })); m.position.set(-FW / 2 + 0.34, FH / 2 - 0.34, 0.004); film.add(m); letters[c] = m; }
  const wall = catcher(20, 14, 0.42); wall.position.z = -0.5; group.add(wall); shade(group); wall.castShadow = false;
  const made = {}; let cur = '', p = 0, need = '';
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-2.8, 4.6, 7], cast: 4.6, live: true, keyI: 2.2, envI: 0.72, hemi: 0.6,
    fit(cam, aspect) { cam.fov = 24; const tan = Math.tan(D(12)), d = Math.max(7.55 / 2 / tan, 4.4 / 2 / (tan * aspect)); cam.position.set(0, 0, d); cam.lookAt(0, 0, 0); all.position.y = -1.32; },
    update(t, dt, v, still) {
      draw(); const want = el.dataset.part || 'hand';
      if (want !== cur) { p = still ? 0 : Math.max(0, p - dt * 3.2); if (p <= 0) { cur = want; need = cur; } } else p = still ? 1 : Math.min(1, p + dt * 1.3);
      film.position.set(0, lerp(0.1, 3.2, backOut(clamp(p, 0, 1)) * 0.94), -0.02); const q = PARTS[cur || want], s = el.dataset.side; const mirror = q.side && s === 'Left' ? -1 : 1; sheet.scale.x = mirror;
      letters.L.visible = q.side ? s === 'Left' : false; letters.R.visible = !letters.L.visible; all.rotation.set(0.0, still ? -0.1 : -0.1 + Math.sin(t * 0.5) * 0.06, -0.035); sheet.material.side = DoubleSide;
      return p < 1 || cur !== want || !!need;
    },
    pre(renderer) {
      if (!need) return; const q = PARTS[need];
      if (!made[need]) { const x = new XRay(q.cam(), q.ref), g = new Group(); q.make(x, g); x.scene.add(g); made[need] = x.shoot(renderer, 640, 794); }
      fm.uniforms.map.value = made[need]; fm.uniforms.gain.value = q.gain; fm.uniforms.px.value.set(1.2 / 640, 1.2 / 794); need = '';
    },
  };
}
