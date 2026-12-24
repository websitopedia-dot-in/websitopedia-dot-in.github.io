
/* ---------- a box of twelve, tied with string ---------- */

const ITEM = {
  pp: () => [puffGeo(1, 0.8, 0.42, 9, 2), 'food', 0.5], vp: () => [puffGeo(0.9, 0.9, 0.36, 8, 8), 'food', 0.48], cp: () => [puffGeo(1, 0.74, 0.46, 10, 5), 'food', 0.5],
  cr: () => [creamRollGeo(), 'food', 0.56, 0.7], pine: () => [pastryGeo('pine'), 'cream', 1.02], forest: () => [pastryGeo('forest'), 'cream', 1.02], ras: () => [pastryGeo('rasmalai'), 'cream', 1.02],
  bro: () => [brownieGeo(), 'food', 1.05], muf: () => [muffinGeo(), 'food', 1],
};
function boxView(M, el) {
  const g = new Group(), NX = 4, NZ = 3, S = 0.6, W = NX * S + 0.12, D = NZ * S + 0.12, Hh = 0.66;
  const print = tex(1024, 768, (c, w, h) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4281a'; c.lineWidth = 14; c.strokeRect(36, 36, w - 72, h - 72); c.lineWidth = 4; c.strokeRect(60, 60, w - 120, h - 120); c.textAlign = 'center'; c.font = `400 210px ${FACE}`; ['#8fbf86', '#b9d8b0', '#ffdf86'].forEach((k, i) => { c.fillStyle = k; c.fillText('Parat', w / 2, 356 + 24 - i * 8); }); c.fillStyle = '#c4281a'; c.fillText('Parat', w / 2, 350); c.font = `400 120px ${FACE}`; c.fillText('परत', w / 2, 500); c.fillStyle = '#24201d'; c.font = `700 40px ${BODY}`; c.fillText('Best eaten before you reach home', w / 2, 610); });
  const card = std('#fdfcf5', 0.85), inner = std('#efe9d8', 0.95), T = 0.03;
  g.add(box(W, T, D, card, 0, T / 2, 0), box(W, Hh, T, card, 0, Hh / 2, D / 2), box(W, Hh, T, card, 0, Hh / 2, -D / 2), box(T, Hh, D, card, -W / 2, Hh / 2, 0), box(T, Hh, D, card, W / 2, Hh / 2, 0));
  const strip = tex(1024, 200, (c, w, h) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4281a'; c.fillRect(0, h - 46, w, 46); c.fillStyle = '#b9d8b0'; c.fillRect(0, h - 62, w, 12); c.font = `400 96px ${FACE}`; c.textAlign = 'center'; c.fillStyle = '#c4281a'; c.fillText('Parat Bakers', w / 2, 108); }); const sf = new Mesh(new PlaneGeometry(W, Hh), std('#ffffff', 0.85, 0, { map: strip })); sf.position.set(0, Hh / 2, D / 2 + T / 2 + 0.002); g.add(sf);
  for (let i = 1; i < NX; i++) g.add(box(0.012, 0.16, D - 0.05, inner, -W / 2 + 0.06 + i * S, 0.11, 0)); for (let j = 1; j < NZ; j++) g.add(box(W - 0.05, 0.16, 0.012, inner, 0, 0.11, -D / 2 + 0.06 + j * S)); g.add(box(W - 0.05, 0.005, D - 0.05, std('#cfe6c8', 0.9), 0, T + 0.004, 0));
  const lid = new Group(), lt = box(W + 0.06, 0.03, D + 0.06, card, 0, 0, (D + 0.06) / 2), face = new Mesh(new PlaneGeometry(W + 0.04, D + 0.04), std('#ffffff', 0.8, 0, { map: print })); face.rotation.x = -Math.PI / 2; face.position.set(0, 0.017, (D + 0.06) / 2); lid.add(lt, face, box(W + 0.06, 0.16, 0.025, card, 0, -0.08, D + 0.05), box(0.025, 0.16, D + 0.06, card, -W / 2 - 0.02, -0.08, D / 2 + 0.03), box(0.025, 0.16, D + 0.06, card, W / 2 + 0.02, -0.08, D / 2 + 0.03)); const inn = new Mesh(new PlaneGeometry(W, D), std('#ffffff', 0.9, 0, { map: tex(512, 384, (c, w, h) => { c.fillStyle = '#ffe9a6'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(196,40,26,.9)'; c.textAlign = 'center'; c.translate(w / 2, h / 2); c.font = `400 84px ${FACE}`; c.fillText('Still warm?', 0, 4); c.font = `700 32px ${BODY}`; c.fillText('Eat the patty first.', 0, 62); }) })); inn.rotation.x = Math.PI / 2; inn.position.set(0, -0.018, D / 2 + 0.03); lid.add(inn); lid.position.set(0, Hh + 0.02, -D / 2 - 0.03); g.add(lid);
  // twine in red and white
  const tw = tex(64, 64, (c) => { c.fillStyle = '#fdfcf5'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#c4281a'; c.lineWidth = 16; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 32, 64); c.lineTo(i * 32 + 32, 0); c.stroke(); } }); tw.wrapS = tw.wrapT = RepeatWrapping; tw.repeat.set(46, 1);
  const tm = std('#ffffff', 0.8, 0, { map: tw }), twine = new Group(), Y = Hh + 0.055, hw = W / 2 + 0.06, hd = D / 2 + 0.07;
  const loop = (pts) => new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, false, 'catmullrom', 0.02), 80, 0.022, 7), tm);
  twine.add(loop([V(-hw, 0, 0), V(-hw, Y - 0.02, 0), V(-hw + 0.03, Y, 0), V(0, Y + 0.01, 0), V(hw - 0.03, Y, 0), V(hw, Y - 0.02, 0), V(hw, 0, 0)]), loop([V(0, 0, hd), V(0, Y - 0.02, hd), V(0, Y, hd - 0.03), V(0, Y + 0.01, 0), V(0, Y, -hd + 0.03), V(0, 0, -hd)]), ball(0.055, tm, 0, Y + 0.03, 0, 10));
  for (const s of [-1, 1]) twine.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, Y + 0.03, 0), V(s * 0.2, Y + 0.2, 0.05), V(s * 0.36, Y + 0.12, 0.08), V(s * 0.2, Y + 0.03, 0.06), V(0, Y + 0.03, 0)]), 40, 0.02, 7), tm), new Mesh(new TubeGeometry(new CatmullRomCurve3([V(0, Y + 0.03, 0), V(s * 0.14, Y + 0.05, 0.18), V(s * 0.24, Y + 0.02, 0.34)]), 20, 0.018, 7), tm)); g.add(twine);
  shade(g); twine.visible = false;
  const geo = {}, items = new Group(); g.add(items); const slots = Array(12).fill(null);
  const make = (k) => { const [ge, mt, s, ry] = (geo[k] ||= ITEM[k]()); const m = new Mesh(ge, M[mt]); m.scale.setScalar(s); m.userData = { k, y: 2.4, v: 0, s }; m.rotation.y = ry || 0; m.castShadow = m.receiveShadow = true; return m; };
  let c = 0, first = true;
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.7, sun: [-2.5, 6, 3.5], cast: 3, envI: 1.05,
    fit(camera, aspect) { camera.fov = 26; const d = Math.max(8.8, 8.2 / Math.min(aspect, 1.1)); camera.position.set(-d * 0.12, d * 0.8, d * 0.64); camera.lookAt(0, 0.72, -0.3); },
    update(t, dt, v, still) {
      const want = (el.dataset.items || '').split(','); let move = false, wait = 0;
      for (let i = 0; i < 12; i++) {
        const k = want[i] || null, s = slots[i];
        if (s && s.userData.k !== k) { items.remove(s); slots[i] = null; move = true; }
        if (k && !slots[i]) { const m = make(k); m.position.set((i % NX - (NX - 1) / 2) * S, 0, (((i / NX) | 0) - (NZ - 1) / 2) * S); m.userData.y = still || first ? 0.04 : 2.2 + wait++ * 0.45; items.add(m); slots[i] = m; move = true; }
        const m = slots[i]; if (m) { const u = m.userData; if (u.y > 0.04 || Math.abs(u.v) > 0.05) { u.v -= 16 * dt; u.y += u.v * dt; if (u.y <= 0.04) { u.y = 0.04; u.v = Math.abs(u.v) > 1.2 ? -u.v * 0.24 : 0; } move = true; } m.position.y = u.y; m.scale.set(u.s, u.s * (u.v > 0.2 ? 0.94 : 1), u.s); }
      }
      first = false;
      const goal = el.dataset.shut === '1' ? 1 : 0; c = still ? goal : clamp(c + Math.sign(goal - c) * dt * 0.95, 0, 1); if (Math.abs(c - goal) < 0.012) c = goal;
      const l = smooth(0, 0.6, c); lid.rotation.x = lerp(-1.92, 0, l); twine.visible = c > 0.62; const w = backOut(smooth(0.62, 1, c)); twine.scale.set(lerp(1.12, 1, w), lerp(1.25, 1, w), lerp(1.12, 1, w));
      if (move || c !== goal) v.key.shadow.needsUpdate = true;
      return move || c !== goal;
    },
  };
}
