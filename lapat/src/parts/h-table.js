
/* ---------- the table: what you order lands on it ---------- */

function tableView(M, el) {
  const g = new Group(), R = rng(9), W = 7.0, D = 4.5;
  const top = tex(1024, 640, (c) => { c.fillStyle = '#7fb3a6'; c.fillRect(0, 0, 1024, 640); for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(255,255,255,.5)', 'rgba(20,60,56,.35)', 'rgba(240,215,150,.5)'][i % 3]; const s = 1 + hash2(i, 3) * 3.4; c.fillRect(hash2(i, 1) * 1024, hash2(i, 2) * 640, s, s); } });
  const rr = (w, d, r) => { const s = new Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  top.wrapS = top.wrapT = RepeatWrapping; top.repeat.set(1 / W, 1 / D); top.offset.set(0.5, 0.5);
  const slab = new Mesh(new ExtrudeGeometry(rr(W, D, 0.35), { depth: 0.1, bevelEnabled: false }), [std('#ffffff', 0.28, 0, { map: top }), M.steel]); slab.rotation.x = -Math.PI / 2; slab.position.y = -0.1; g.add(slab);
  // stools appear with the people
  const seats = [[-1.7, 1], [1.7, -1], [0, 1], [0, -1], [1.7, 1], [-1.7, -1], [1, 0], [-1, 0]].map(([x, s]) => { const st = new Group(); st.add(cyl(0.52, 0.52, 0.12, M.chilli, 0, 0, 0, 40), cyl(0.54, 0.54, 0.05, M.steel, 0, -0.07, 0, 40)); if (s) st.position.set(x, -0.75, s * (D / 2 + 0.38)); else st.position.set(x * (W / 2 + 0.4), -0.75, 0); g.add(st); return st; });
  const glasses = seats.map((s, i) => { const o = new Group(); o.add(new Mesh(lathe([[0, 0], [0.12, 0], [0.155, 0.4], [0.165, 0.41], [0.15, 0.4], [0.115, 0.03], [0, 0.03]], 26), M.steel)); const w = new Mesh(new CircleGeometry(0.14, 24), std('#cfe6ee', 0.05)); w.rotation.x = -Math.PI / 2; w.position.y = 0.33; o.add(w); const p = s.position; o.position.set(clamp(p.x, -W / 2 + 0.3, W / 2 - 0.3) + (Math.abs(p.z) > 1 ? 0.62 : 0), 0, clamp(p.z, -D / 2 + 0.28, D / 2 - 0.28) + (Math.abs(p.z) > 1 ? 0 : 0.6)); g.add(o); return o; });
  // the caddy: red sauce, green chillies in vinegar, soy
  const cad = new Group(); cad.add(box(0.86, 0.05, 0.36, M.steel, 0, 0.03, 0)); [['#b51d10', -0.27], ['#8aa83a', 0], ['#2a1512', 0.27]].forEach(([c, x]) => { cad.add(new Mesh(lathe([[0, 0.05], [0.105, 0.05], [0.115, 0.3], [0.08, 0.36], [0, 0.36]], 22), std(c, 0.15)).translateX(x), cyl(0.085, 0.085, 0.06, M.white, x, 0.39, 0, 18)); }); cad.add(beam(V(-0.42, 0.05, 0), V(-0.42, 0.5, 0), 0.015, M.steel), beam(V(0.42, 0.05, 0), V(0.42, 0.5, 0), 0.015, M.steel), beam(V(-0.42, 0.5, 0), V(0.42, 0.5, 0), 0.015, M.steel)); g.add(cad);

  const made = new Map(), SEEN = new Map(); let key = '', sun = null;
  // places for n dishes: neat rows, larger when there are few
  const lay = (n) => { const rows = n <= 3 ? 1 : n <= 8 ? 2 : 3, per = Math.ceil(n / rows), out = [], s = Math.min(1.95, 6.1 / per / 1.12, (rows === 1 ? 2.3 : rows === 2 ? 1.78 : 1.24)); let k = 0; for (let r = 0; r < rows; r++) { const c = Math.min(per, n - k); for (let i = 0; i < c; i++, k++) out.push([(i - (c - 1) / 2) * s * 1.14, (r - (rows - 1) / 2) * (rows === 3 ? 1.32 : 1.98) + (rows === 1 ? 0.1 : 0), s]); } return out; };
  shade(g);
  return {
    group: g, raw: true, fov: 26, rot: 0, spin: 0, clamp: 0.7, still: true, sun: [-2.6, 6, 1.4], cast: 5, envI: 0.78,
    fit(cam, a, v) { const sm = v.rect.height < 270, w = sm ? 7.6 : 8.6, h = sm ? 4.5 : 5.7, tan = Math.tan(MathUtils.degToRad(13)), d = Math.max(w / 2 / (tan * a), h / 2 / tan); cam.position.set(0, d * 0.8, d * 0.6); cam.lookAt(0, 0, 0.12); },
    update(t, dt, v, still) {
      sun ||= v.key; const src = (el.dataset.items || '') + '|' + (el.dataset.n || 2); let busy = false;
      if (src !== key) {
        key = src; const items = (el.dataset.items || '').split(',').filter(Boolean).slice(0, 12), P = lay(items.length || 1), count = {}, live = new Set();
        items.forEach((it, i) => { const [kind, size] = it.split('@'), n = (count[it] = (count[it] || 0) + 1), id = it + '#' + n; live.add(id); let d = made.get(id); if (!d) { const proto = SEEN.get(it) || dish(M, kind, size === 'half' ? 3 : 2); if (!SEEN.has(it)) SEEN.set(it, proto); d = { g: proto.parent ? proto.clone() : proto, k: 0, x: P[i][0], z: P[i][1], s: P[i][2] }; g.add(d.g); made.set(id, d); } d.to = 1; d.tx = P[i][0]; d.tz = P[i][1]; d.ts = P[i][2] * (size === 'half' ? 0.78 : 0.96); });
        for (const [id, d] of made) if (!live.has(id)) d.to = 0;
        const n = +(el.dataset.n || 2); seats.forEach((s, i) => { s.userData.to = i < n ? 1 : 0; s.userData.k ??= s.userData.to; });
        cad.position.set(items.length ? W / 2 - 0.62 : 0, 0, items.length ? -D / 2 + 0.34 : 0); if (still || t < 0.2) for (const d of made.values()) d.k = d.to;
        busy = true;
      }
      for (const [id, d] of made) { const k = still ? 1 : Math.min(1, dt * 6); d.k = still ? d.to : d.to > d.k ? Math.min(1, d.k + dt * 2.2) : Math.max(0, d.k - dt * 4); d.x += (d.tx - d.x) * k; d.z += (d.tz - d.z) * k; d.s += (d.ts - d.s) * k; if (d.k === 0 && d.to === 0) { g.remove(d.g); made.delete(id); busy = true; continue; } const e = d.to ? backOut(d.k) : d.k; d.g.visible = d.k > 0.01; d.g.position.set(d.x, 0.005 + (d.to ? (1 - d.k) ** 2 * 1.3 : 0), d.z); d.g.scale.setScalar(tiny(d.s * clamp(e, 0, 1.1))); if (d.k !== d.to || Math.abs(d.tx - d.x) > 0.004 || Math.abs(d.ts - d.s) > 0.004) busy = true; }
      seats.forEach((s, i) => { const u = s.userData; u.k = still ? u.to : ease(u.k, u.to, dt, 7); if (Math.abs(u.k - u.to) > 0.01) busy = true; glasses[i].visible = u.k > 0.02; s.visible = u.k > 0.02 && v.rect.height >= 270; s.scale.setScalar(tiny(u.k)); glasses[i].scale.setScalar(tiny(u.k)); });
      if (busy) sun.shadow.needsUpdate = true; return busy;
    },
  };
}
