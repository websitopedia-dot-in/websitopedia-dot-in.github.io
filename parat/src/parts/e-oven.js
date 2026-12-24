
/* ---------- the deck oven: six batches a day ---------- */

function ovenView(M, el) {
  const g = new Group(), body = std('#a9b4b0', 0.42, 0.35), trim = std('#c9cfcc', 0.25, 0.9);
  const inside = new MeshBasicMaterial({ color: '#ff8a2b' });
  const W = 3.5, H = 2.1, D = 1.9, oy = 0.95, oh = 0.86, ow = 2.9;            // opening
  // the body, built round the opening
  g.add(box(W, oy - oh / 2 - 0.1, D, body, 0, (oy - oh / 2 - 0.1) / 2 + 0.1, -D / 2), box(W, H - oy - oh / 2, D, body, 0, (H + oy + oh / 2) / 2, -D / 2), box((W - ow) / 2, oh, D, body, -(W + ow) / 4, oy, -D / 2), box((W - ow) / 2, oh, D, body, (W + ow) / 4, oy, -D / 2));
  const back = new Mesh(new PlaneGeometry(ow, oh), inside); back.position.set(0, oy, -D + 0.05); g.add(back);
  const wallM = std('#5b2c12', 0.8, 0, { emissive: '#ff6a12', emissiveIntensity: 0.55 }); g.add(box(ow, 0.03, D, wallM, 0, oy - oh / 2 + 0.015, -D / 2), box(ow, 0.03, D, wallM, 0, oy + oh / 2 - 0.015, -D / 2), box(0.03, oh, D, wallM, -ow / 2, oy, -D / 2), box(0.03, oh, D, wallM, ow / 2, oy, -D / 2));
  const rods = std('#ff9a3c', 0.4, 0, { emissive: '#ff7a1a', emissiveIntensity: 2.2 }); for (let i = 0; i < 3; i++) { const r = cyl(0.03, 0.03, ow - 0.1, rods, 0, oy + oh / 2 - 0.09, -0.35 - i * 0.55, 10); r.rotation.z = Math.PI / 2; g.add(r); }
  g.add(box(W + 0.1, 0.09, D + 0.08, trim, 0, H + 0.04, -D / 2), box(W + 0.04, 0.1, 0.05, trim, 0, 0.36, 0.02)); for (const x of [-1.55, 1.55]) for (const z of [-0.15, -1.7]) g.add(cyl(0.06, 0.05, 0.14, M.iron, x, 0.06, z, 12));
  // the panel: a dial, three knobs and a name plate
  const dial = tex(256, 256, (c) => { c.fillStyle = '#fbfaf2'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = '#24201d'; c.lineWidth = 5; for (let i = 0; i <= 10; i++) { const a = 2.36 + i * 0.471; c.beginPath(); c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); c.stroke(); } c.strokeStyle = '#c4281a'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 104, 5.4, 6.7); c.stroke(); c.fillStyle = '#24201d'; c.font = `700 40px ${BODY}`; c.textAlign = 'center'; c.fillText('°C', 128, 205); });
  const dm = new Mesh(CircleGeo(0.17), std('#ffffff', 0.4, 0, { map: dial })); dm.position.set(-1.35, 1.75, 0.021); const rim = new Mesh(new TorusGeometry(0.175, 0.022, 10, 36), trim); rim.position.set(-1.35, 1.75, 0.02); const needle = box(0.012, 0.13, 0.01, M.red, 0, 0.05, 0); const np = new Group(); np.add(needle); np.position.set(-1.35, 1.75, 0.035); g.add(dm, rim, np);
  const knobs = [0.75, 1.1, 1.45].map((x) => { const k = new Group(), c = cyl(0.085, 0.1, 0.08, M.dark, 0, 0, 0, 24); c.rotation.x = Math.PI / 2; k.add(c, box(0.018, 0.09, 0.02, M.butter, 0, 0.03, 0.05)); k.position.set(x, 1.75, 0.05); g.add(k); return k; });
  const plate = tex(512, 128, (c) => { c.fillStyle = '#c4281a'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#ffdf86'; c.lineWidth = 5; c.strokeRect(9, 9, 494, 110); c.fillStyle = '#ffdf86'; c.textAlign = 'center'; c.font = `400 84px ${FACE}`; c.fillText('Parat  परत', 256, 95); }); const pl = new Mesh(new PlaneGeometry(1.0, 0.25), std('#ffffff', 0.4, 0, { map: plate })); pl.position.set(-0.32, 1.75, 0.022); g.add(pl);
  // the door drops down on its hinge
  const door = new Group(), dw = ow + 0.12, dh = oh + 0.06; door.add(box(dw, 0.16, 0.08, body, 0, 0.08, 0), box(dw, 0.16, 0.08, body, 0, dh - 0.08, 0), box(0.22, dh, 0.08, body, -dw / 2 + 0.11, dh / 2, 0), box(0.22, dh, 0.08, body, dw / 2 - 0.11, dh / 2, 0), box(dw - 0.4, dh - 0.3, 0.02, std('#ffb46a', 0.08, 0.1, { transparent: true, opacity: 0.25 }), 0, dh / 2, 0)); const hd = cyl(0.03, 0.03, dw * 0.7, trim, 0, dh - 0.08, 0.12, 12); hd.rotation.z = Math.PI / 2; door.add(hd); for (const x of [-0.95, 0.95]) door.add(box(0.05, 0.05, 0.1, trim, x, dh - 0.08, 0.07)); door.position.set(0, oy - oh / 2 - 0.03, 0.05); g.add(door);
  // bench under the open door
  g.add(box(4.6, 0.12, 2.6, std('#3a3f3b', 0.35, 0.05), 0, -0.06, -0.1));

  const tray = new Group(); tray.add(box(2.5, 0.03, 1.36, M.iron, 0, 0, 0), box(2.5, 0.07, 0.03, M.iron, 0, 0.03, 0.68), box(2.5, 0.07, 0.03, M.iron, 0, 0.03, -0.68), box(0.03, 0.07, 1.36, M.iron, -1.25, 0.03, 0), box(0.03, 0.07, 1.36, M.iron, 1.25, 0.03, 0)); g.add(tray);
  const rows = (geo, nx, nz, s, dx, dz, ry = 0, mat = M.food) => { const l = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) l.push({ p: [(i - (nx - 1) / 2) * dx, 0.02, (j - (nz - 1) / 2) * dz], s: s * (0.96 + 0.08 * hash2(i, j)), r: [0, ry + (hash2(i, j + 5) - 0.5) * 0.12, 0] }); return inst(geo, mat, l); };
  const grp = (...o) => { const q = new Group(); q.add(...o); return q; }, shift = (o, x, z = 0) => { o.position.set(x, 0, z); return o; };
  const LOADS = {
    bread: () => grp(shift(rows(loafGeo(1.05), 1, 3, 0.92, 1, 0.42), -0.66), shift(rows(pavGeo(3, 3), 1, 1, 0.82, 1, 1), 0.62)),
    rusk: () => grp(shift(rows(rusk(), 3, 6, 0.95, 0.37, 0.205), -0.62), shift(rows(biscuitGeo(0.135), 4, 4, 1, 0.3, 0.31), 0.6)),
    patty: () => rows(puffGeo(1, 0.8, 0.4, 9, 2), 5, 3, 0.41, 0.475, 0.42),
    roll: () => grp(shift(rows(puffGeo(1, 0.8, 0.4, 9, 6), 3, 3, 0.41, 0.46, 0.42), -0.68), shift(rows(creamRollGeo(), 4, 2, 0.5, 0.29, 0.62, 1.57), 0.62)),
    nan: () => grp(shift(rows(nanGeo(0.14), 4, 4, 1, 0.3, 0.31), -0.62), shift(rows(biscuitGeo(0.13, '#6b3d25', '#3a2016'), 4, 4, 1, 0.3, 0.31), 0.6)),
    tin: () => { const q = new Group(), names = ['Nani', 'Block C-12', 'D’Souza', 'Mrs Gill', 'Rehan', 'Flat 204']; names.forEach((n, i) => { const o = new Group(), r = 0.26; const t = new Mesh(lathe([[0, 0], [r, 0], [r + 0.03, 0.24], [r + 0.05, 0.25], [r + 0.02, 0.25], [r, 0.02]], 32), M.steel); const ck = new Mesh(paint(at(new SphereGeometry(r + 0.01, 28, 12, 0, 6.3, 0, 1.6), 0, 0.2, 0, 0, 0, 0, [1, 0.42, 1]), (x, y, z) => mix('#7a3d16', '#3f1f0c', noise2(x * 12 + i, z * 12))), M.food); const bits = []; for (let k = 0; k < 16; k++) { const a = hash2(k, i) * 6.28, u = Math.sqrt(hash2(k, i + 4)) * 0.2; bits.push({ p: [Math.cos(a) * u, 0.2 + 0.42 * Math.sqrt(0.0725 - u * u), Math.sin(a) * u], s: [0.03, 0.016, 0.022], r: [0, k, 0], c: ['#c4281a', '#f0c050', '#e9cfa0', '#5d8430'][k % 4] }); } const lb = tex(256, 128, (c) => { c.fillStyle = '#fffdf2'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#24201d'; c.textAlign = 'center'; c.font = `700 ${n.length > 7 ? 46 : 58}px ${BODY}`; c.fillText(n, 128, 82); }); const f = new Mesh(new CylinderGeometry(r + 0.032, r + 0.012, 0.17, 24, 1, true, -0.62, 1.24), std('#ffffff', 0.8, 0, { map: lb })); f.position.y = 0.125; o.add(t, ck, inst(new SphereGeometry(1, 7, 5), std('#ffffff', 0.4), bits), f); o.position.set((i % 3 - 1) * 0.76, 0.02, i < 3 ? 0.32 : -0.34); q.add(o); }); return q; },
  };
  const made = {}, load = (k) => (made[k] ||= shade(LOADS[k]()));
  // the time card that travels with the tray
  const card = document.createElement('canvas'); card.width = 512; card.height = 256; const cg = card.getContext('2d'), ct = new CanvasTexture(card); ct.colorSpace = SRGBColorSpace; ct.anisotropy = 4;
  const drawCard = () => { cg.fillStyle = '#ffdf86'; cg.fillRect(0, 0, 512, 256); cg.strokeStyle = '#c4281a'; cg.lineWidth = 10; cg.strokeRect(14, 14, 484, 228); cg.fillStyle = '#24201d'; cg.textAlign = 'center'; cg.font = `700 40px ${BODY}`; cg.fillText('OUT OF THE OVEN', 256, 74); cg.fillStyle = '#b3200f'; cg.font = '400 112px "Bagel Fat One", "Palanquin", sans-serif'; cg.fillText(el.dataset.time || '', 256, 196); ct.needsUpdate = true; };
  const tag = new Mesh(new PlaneGeometry(0.72, 0.36), std('#ffffff', 0.8, 0, { map: ct, side: DoubleSide })); tag.position.set(0, -0.17, 0.73); tag.rotation.x = -0.08; tray.add(tag);

  const heat = new PointLight('#ff8a30', 9, 5, 1.6); heat.position.set(0, oy + 0.1, -0.3); g.add(heat);
  shade(g); const st = steam(9, 0.85, 0.22); g.add(st.g);

  let cur = null, now = el.dataset.batch, p = 1, dir = 1;
  const put = (k) => { if (cur) tray.remove(cur); cur = load(k); tray.add(cur); drawCard(); };
  put(now);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.55, sun: [-3, 6, 5], cast: 4, envI: 0.55,
    fit(camera, aspect) { camera.fov = 28; const d = Math.max(8.3, 7.9 / Math.min(aspect, 1.35)); camera.position.set(0, 1.25 + d * 0.34, d); camera.lookAt(0, 0.86, 0.2); },
    update(t, dt, v, still) {
      v.key.intensity = 1.5; v.hemi.intensity = 0.45;
      const want = el.dataset.batch;
      if (want !== now && dir > 0) dir = -1;
      if (still) { if (want !== now) { now = want; put(now); } p = 1; dir = 1; }
      else p = clamp(p + dir * dt * (dir > 0 ? 0.75 : 1.5), 0, 1);
      if (p === 0 && dir < 0) { now = want; put(now); dir = 1; }
      const o = smooth(0, 0.42, p), s = smooth(0.3, 1, p);
      door.rotation.x = o * 1.5; tray.position.set(0, oy - 0.24 + 0, lerp(-0.95, 0.78, s)); tray.rotation.x = 0;
      inside.color.set('#ff8a2b').multiplyScalar(still ? 1 : 0.95 + 0.05 * Math.sin(t * 7)); heat.intensity = lerp(4, 10, o); np.rotation.z = -0.5 + 0.35 * (1 - o); knobs[0].rotation.z = -0.6 + (1 - o);
      st.g.position.set(0, tray.position.y + 0.3, tray.position.z); st.tick(t, still, s);
      if (dt && p < 1) v.key.shadow.needsUpdate = true;
      return p < 1 || want !== now;
    },
  };
}
