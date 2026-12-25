/* ---------- the rack: one hole for each tube, in the order they are drawn ---------- */

function roundRect(w, h, r) { const s = new Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function rackView(M, el) {
  const g = new Group(), N = 5, P = 1.62, W = N * P + 0.7, D = 2.1;
  const plate = (y, holes) => { const s = roundRect(W, D, 0.34); if (holes) for (let i = 0; i < N; i++) { const h = new Path(); h.absarc((i - (N - 1) / 2) * P, 0, 0.57, 0, 6.2832, true); s.holes.push(h); } const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 36 }), M.enamel); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  g.add(plate(0.06, false), plate(1.5, true), plate(3.1, true));
  for (const s of [-1, 1]) for (const z of [-0.72, 0.72]) g.add(cyl(0.09, 0.09, 3.2, M.steel, s * (W / 2 - 0.28), 1.65, z, 20));
  const spots = Array.from({ length: N }, (_, i) => { const o = new Group(); o.position.x = (i - (N - 1) / 2) * P; g.add(o); return { o, key: '', T: null, drop: 1, out: 0, dead: [] }; });
  const floor = contactShadow(W * 1.12); floor.position.y = 0.0; floor.scale.y = 0.62; g.add(floor);
  const lab = (kind, codes, name) => tex(512, 768, (x, w, h) => {
    x.fillStyle = '#fffefb'; x.fillRect(0, 0, w, h); x.fillStyle = CAP[kind]; x.fillRect(0, 0, w, 60); x.fillStyle = '#26348f'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 104; do { f -= 4; x.font = `400 ${f}px ${HAND}`; } while (x.measureText(name).width > w - 200 && f > 30); x.fillText(name, w / 2, 140);
    x.fillStyle = '#241340'; const n = codes.length, fs = n > 4 ? 62 : 82; x.font = `600 ${fs}px ${BODY}`; codes.forEach((c, i) => x.fillText(c, w / 2, 256 + i * fs * 1.12)); bars(x, 70, h - 118, w - 140, 84, codes.join('').length * 7 + 3, false);
  });
  const make = (s, kind, codes, name) => {
    const T = tube(M, { cap: kind, fill: 0, rim: false }), m = new Mesh(wrapGeo(2.0 + 1.45, 5.05, 1.15, TR + 0.012, true), std('#ffffff', 0.62, 0, { map: lab(kind, codes, name) })); m.renderOrder = 2; T.g.add(m); T.lab = m; T.full = kind === 'gold' ? 0.62 : 0.5; T.g.position.y = 0.32; s.o.add(T.g); shade(T.cap); return T;
  };
  let raw = null; shade(g);
  return {
    group: g, raw: true, fov: 24, rot: -0.22, spin: 0, sway: 0.05, still: true, clamp: 0.7, sun: [-3.4, 8, 5], cast: 6, live: true, envI: 0.85,
    fit(cam, a) { const t = Math.tan(MathUtils.degToRad(12)), w = 10.1, h = 8.4, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, 3.2 + d * 0.27, d * 0.965); cam.lookAt(0, 3.18, 0); },
    update(t, dt, v, still) {
      const key = (el.dataset.tubes || '[]') + el.dataset.name; let busy = false;
      if (key !== raw) {
        raw = key; const list = JSON.parse(el.dataset.tubes || '[]'), nm = el.dataset.name || '';
        spots.forEach((s, i) => {
          const q = list[i], k = q ? q.k + q.c.join() + nm : ''; if (k === s.key) return; s.key = k;
          if (s.T && q && s.T.kind === q.k) { s.T.lab.material.map.dispose(); s.T.lab.material.map = lab(q.k, q.c, nm); s.T.full = q.k === 'gold' ? 0.62 : 0.5; return; }
          if (s.T) s.dead.push(s.T); s.T = null; if (q) { s.T = make(s, q.k, q.c, nm); s.T.kind = q.k; s.drop = still ? 1 : -0.08 * i; }
        });
      }
      spots.forEach((s) => {
        if (s.T) { if (s.drop < 1) { s.drop = Math.min(1, s.drop + dt * 1.7); busy = true; } const k = clamp(s.drop / 0.6, 0, 1); s.T.g.position.y = 0.32 + (1 - backOut(k) * 0.999) * 3.4; const f = s.T.full * smooth(0.5, 1, s.drop); s.T.fill = f; s.T.level(); s.T.g.scale.setScalar(tiny(smooth(-0.05, 0.12, s.drop))); }
        s.dead = s.dead.filter((T) => { T.out = (T.out || 0) + dt * 3; if (T.out >= 1 || still) { s.o.remove(T.g); return false; } T.g.position.y = 0.32 + T.out * 3.2; T.g.scale.setScalar(tiny(1 - T.out)); T.level(); busy = true; return true; });
      });
      return busy;
    },
  };
}
