/* ---------- the burger you can press ---------- */

function heroView(M, el) {
  const g = new Group(), top = new Group(); g.add(top);
  const sh = paper(M, 2.75); sh.rotation.y = 0.5; g.add(sh);
  const P = pile(M, top), C = crumbs(top); let press = 0, last = +(el.dataset.crunch || 0), first = true, tilt = 0;
  P.set(['heel', 'sauce:mayo', 'lettuce', 'tomato', 'crisp', 'cheese', 'pickle', 'onion', 'sauce:smoky', 'crown'], reduce, 1.2);
  P.land = (x) => { if (x.kind === 'crisp') C.burst(26, 0.6, 1.05, 0.55); };
  return {
    group: g, raw: true, fov: 23, rot: 0.3, spin: 0.16, still: true, sun: [-2.8, 5.2, 3.4], cast: 2.6, live: true, envI: 0.72,
    fit(cam, a) { const w = 3.25, h = 2.72, t = Math.tan(MathUtils.degToRad(11.5)), d = Math.max(w / 2 / (t * a), h / 2 / t) + 0.9; cam.position.set(0, 0.98 + d * 0.27, d * 0.97); cam.lookAt(0, 0.88, 0); },
    update(t, dt, v, still) {
      const to = el.dataset.press === '1' ? 1 : 0; press = still ? to : ease(press, to, dt, to ? 22 : 9);
      const n = +(el.dataset.crunch || 0); if (n !== last) { last = n; if (!still) C.burst(38, 0.75); if (!to) P.kick(9); }
      const busy = P.update(dt, press, still); tilt = still ? 0 : Math.sin(t * 0.8) * 0.012; top.rotation.z = tilt; first = false;
      const c = still ? false : C.update(dt); return busy || c || Math.abs(press - to) > 0.004;
    },
  };
}
