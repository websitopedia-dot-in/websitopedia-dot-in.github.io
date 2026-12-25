/* ---------- the clock: a bun for a dial and eight plates around it ---------- */

function fries(M) {
  const g = new Group(), R = rng(6), l = []; const s = new Mesh(new CylinderGeometry(0.4, 0.3, 0.72, 4, 1, true), std('#d5286c', 0.6, 0, { side: DoubleSide })); s.rotation.y = Math.PI / 4; s.scale.z = 0.62; s.position.y = 0.36; const o = new Group(); o.add(s); g.add(o);
  for (let i = 0; i < 34; i++) l.push({ p: [(R() - 0.5) * 0.46, 0.55 + R() * 0.28, (R() - 0.5) * 0.24], r: [(R() - 0.5) * 0.35, R() * 3, (R() - 0.5) * 0.5], s: [0.062, 0.75 + R() * 0.25, 0.062], c: tint(['#ffc94a', '#f4ae2e', '#ffd873'][(R() * 3) | 0], 0.06, R) }); g.add(inst(new BoxGeometry(1, 1, 1), std('#ffffff', 0.55), l)); return g;
}
function chai(M, c = '#b9713a', h = 0.6, foam) {
  const g = new Group(), gl = new Mesh(lathe([[0, 0], [0.19, 0], [0.2, 0.06], [0.24, h], [0.225, h], [0.185, 0.07], [0, 0.06]], 12), M.glass), liq = cyl(0.218, 0.18, h * 0.82, std(c, 0.2), 0, 0.05 + h * 0.41, 0, 24); g.add(liq); if (foam) g.add(cyl(0.225, 0.22, 0.1, std('#f7e3c4', 0.7), 0, h * 0.86, 0, 24), beam(V(0.05, h * 0.5, 0), V(0.2, h + 0.35, 0.05), 0.025, std('#d5286c', 0.4))); g.add(gl); return g;
}
const HOURS = [ // one plate for every three hours, from midnight
  ['heel', 'sauce:chilli', 'noodle', 'cheese', 'mirchi', 'crown'], 'fries+chai', ['heel', 'sauce:mayo', 'cheese', 'egg', 'crown', '+chai'], ['heel', 'sauce:chutney', 'lettuce', 'paneer', 'onion', 'crown', '+cold'],
  ['heel', 'sauce:mayo', 'lettuce', 'crisp', 'cheese', 'crisp', 'cheese', 'slaw', 'crown'], ['heel', 'sauce:chutney', 'aloo', 'tomato', 'onion', 'crown', '+chai'], ['heel', 'sauce:mayo', 'lettuce', 'crisp', 'cheese', 'pickle', 'sauce:smoky', 'crown', '+fries'], ['heel', 'mutton', 'cheese', 'mutton', 'cheese', 'onion', 'sauce:smoky', 'crown', '+fries'],
];
function clockView(M, el) {
  const g = new Group(), w = new Group(); g.add(w);
  const top = new Mesh(new CylinderGeometry(3.95, 3.95, 0.16, 120), [std('#7a1d4e', 0.4), std('#ffffff', 0.42, 0, { map: tex(1024, 1024, (c) => { c.fillStyle = '#8f2159'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); c.strokeStyle = '#ffd6e6'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 500, 0, 7); c.stroke(); c.fillStyle = '#ffd6e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 38px ' + FACE; for (let h = 0; h < 24; h++) { c.save(); c.rotate(-h / 24 * 6.28319); c.translate(0, 192); if (h % 3 === 0) c.fillText(String(h % 12 || 12), 0, 0); else { c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); } c.restore(); } }) }), M.beet]); top.position.y = -0.08; w.add(top); top.rotation.y = -Math.PI / 2;
  // the dial: 24 sesame seeds
  const dial = new Group(); dial.add(new Mesh(crownGeo(), M.bun), seeds(24, 3, true)); dial.scale.set(1.12, 1.0, 1.12); w.add(dial);
  const spots = HOURS.map((h, i) => {
    const o = new Group(), a = -((i * 3 + 1.5) / 24) * 6.28319; o.position.set(Math.sin(-a) * 2.86, 0, Math.cos(a) * 2.86); o.rotation.y = -a;
    const pl = new Mesh(lathe([[0, 0], [0.7, 0], [0.86, 0.05], [0.9, 0.075], [0.86, 0.085], [0.68, 0.03], [0, 0.03]], 60), M.white); o.add(pl); const inner = new Group(); inner.position.y = 0.03; o.add(inner);
    const side = Array.isArray(h) ? h.filter((x) => x[0] === '+') : ['+fries', '+chai'], layers = Array.isArray(h) ? h.filter((x) => x[0] !== '+') : [];
    if (layers.length) { const b = new Group(); let y = 0; layers.forEach((k, j) => { const L = layer(M, drape(layers, j), 1); L.g.position.y = y; if (k !== 'paneer') L.g.rotation.y = j * 1.7 + i; b.add(L.g); y += L.h; }); const s = side.length ? 0.5 : 0.56; b.scale.setScalar(s); b.position.x = side.length ? -0.2 : 0; inner.add(b); }
    side.forEach((x, j) => { const p = x === '+fries' ? fries(M) : x === '+chai' ? chai(M) : chai(M, '#8a5a36', 0.8, true); p.scale.setScalar(x === '+fries' ? 0.86 : 0.85); p.position.set(layers.length ? 0.5 : j ? 0.38 : -0.22, 0, layers.length ? -0.12 : j * 0.15); inner.add(p); });
    w.add(o); return { o, inner };
  });
  shade(g); const lamp = new PointLight('#ffd9ac', 0, 9, 1.4); lamp.position.set(0.6, 2.9, 4.6); g.add(lamp);
  let ang = null; const warm = col('#ff9a52'), noon = col('#fff6e6'), moon = col('#8fa4ff');
  return {
    group: g, raw: true, fov: 25, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 6, 3], cast: 5, live: true, envI: 0.7,
    fit(cam, a) { const sm = a < 1.25, w0 = sm ? 4.7 : 8.6, h = sm ? 4.4 : 4.75, t = Math.tan(MathUtils.degToRad(12.5)), d = Math.max(w0 / 2 / (t * a), h / 2 / t); const z = sm ? 1.35 : 0.8; cam.position.set(0, d * 0.5 + 0.3, d * 0.86 + z); cam.lookAt(0, sm ? 0.3 : 0.36, z); },
    update(t, dt, v, still) {
      const m = +(el.dataset.min || 0), h = m / 60, to = -(m / 1440) * 6.28319; if (ang === null || still) ang = to; let d = to - ang; d -= Math.round(d / 6.28319) * 6.28319; ang += d * Math.min(1, dt * 7); w.rotation.y = ang;
      const day = smooth(5.2, 7.6, h) * (1 - smooth(17.2, 19.4, h)), low2 = Math.max(0, 1 - Math.abs(h - 6.6) / 1.8, 1 - Math.abs(h - 17.9) / 1.9), sx = Math.cos((h - 6) / 12 * 3.1416);
      v.key.color.copy(moon).lerp(noon, day).lerp(warm, clamp(low2, 0, 1) * 0.75); v.key.intensity = lerp(1.1, 2.3, day); v.key.position.set(sx * 5, 5.4, 3.2); v.hemi.intensity = lerp(0.35, 0.65, day); v.scene.environmentIntensity = lerp(0.42, 0.74, day); lamp.intensity = lerp(17, 0, day);
      const f = m / 180 - 0.5; spots.forEach((s, i) => { let q = i - f; q -= Math.round(q / 8) * 8; const k = 1 + 0.34 * smooth(0.75, 0.1, Math.abs(q)); s.inner.scale.setScalar(k); });
      return Math.abs(d) > 0.002;
    },
  };
}
