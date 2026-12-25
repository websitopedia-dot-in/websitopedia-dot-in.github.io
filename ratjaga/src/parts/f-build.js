/* ---------- the pile you build, beside a school ruler ---------- */

function buildView(M, el) {
  const g = new Group(), top = new Group(); g.add(top);
  const pl = new Mesh(lathe([[0, 0], [1.3, 0], [1.34, 0.02], [1.62, 0.1], [1.66, 0.13], [1.62, 0.14], [1.32, 0.05], [0, 0.04]], 80), M.white); pl.receiveShadow = true; top.position.y = 0.045; g.add(pl);
  // school rulers of 15, 20, 25 ... cm: the shortest one that is taller than the burger
  const RU = {}, rg = new Group(); g.add(rg); let rl = 15;
  const ruler = (n) => (RU[n] ||= (() => {
    const t = tex(160, n * 64 + 32, (c, w, h) => { c.fillStyle = '#f2b43f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(150,80,10,.10)'; c.fillRect(hash2(i, 1) * w, 0, 1 + hash2(i, 2) * 5, h); } c.fillStyle = '#3a0c26'; for (let m = 0; m <= n * 10; m++) c.fillRect(0, h - m * 6.4 - (m % 10 ? 1 : 2), m % 10 ? (m % 5 ? 22 : 36) : 56, m % 10 ? 2 : 4); c.font = '800 46px ' + BODY; c.textBaseline = 'middle'; for (let i = 1; i <= n; i++) c.fillText(String(i), 70, h - i * 64 + (i === n ? 4 : 0)); });
    const L = (n + 0.5) / CM, m = new Mesh(new BoxGeometry(0.42, L, 0.05), [M.wood, M.wood, M.wood, M.wood, std('#ffffff', 0.45, 0, { map: t }), M.wood]); m.position.set(1.72, L / 2 + 0.045, 0.25); m.rotation.y = -0.16; m.castShadow = true; rg.add(m); return m;
  })());
  const mk = new Mesh(new BoxGeometry(1.1, 0.018, 0.02), std('#d5286c', 0.5)); mk.position.set(1.28, 1, 0.42); rg.add(mk);
  const P = pile(M, top), C = crumbs(top, 70); let key = null, press = 0, seen = 2.85, last = +(el.dataset.crunch || 0);
  P.land = (x) => { if (/crisp|aloo|paneer/.test(x.kind)) C.burst(16, x.y + 0.2, 1.05, 0.5); };
  const cam0 = { d: 9, a: 1 };
  const place = (cam) => { const h = seen + 0.22, t = Math.tan(MathUtils.degToRad(12)), d = Math.max(4.1 / 2 / (t * cam0.a), h / 2 / t * 1.08) + 1; cam.position.set(0.22, h * 0.5 + d * 0.13, d); cam.lookAt(0.22, h * 0.485, 0); cam.updateProjectionMatrix(); };
  return {
    group: g, raw: true, fov: 24, rot: 0, spin: 0, still: true, sun: [-2.8, 6, 3.6], cast: 4.2, live: true, envI: 0.72,
    fit(cam, a) { cam0.a = a; place(cam); },
    update(t, dt, v, still) {
      const s = el.dataset.items || ''; let busy = false; if (s !== key) { const f = key === null; key = s; P.set(s.split(','), still || f, 1.1); busy = true; }
      const to = el.dataset.press === '1' ? 1 : 0; press = still ? to : ease(press, to, dt, to ? 20 : 8); const n = +(el.dataset.crunch || 0); if (n !== last) { last = n; if (!still) C.burst(30, P.height * 0.4); }
      if (P.update(dt, press, still)) busy = true; if (!still && C.update(dt)) busy = true;
      const cm = P.tall * CM; rl = Math.max(15, Math.ceil((cm + 0.4) / 5) * 5); ruler(rl); Object.entries(RU).forEach(([n, m]) => { m.visible = +n === rl; }); const want = (rl + 0.5) / CM, was = seen; seen = still ? want : ease(seen, want, dt, 3.5); if (Math.abs(seen - was) > 1e-5) { place(v.camera); busy = true; }
      top.rotation.y = v.rot; v.pivot.rotation.y = 0; if (!still) v.rot += dt * 0.12; mk.position.y = still ? P.height + 0.045 : ease(mk.position.y, P.height + 0.045, dt, 9);
      return busy || Math.abs(press - to) > 0.004;
    },
  };
}
