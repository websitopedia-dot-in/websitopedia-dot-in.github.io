
/* ---------- the cake you order: size, shape, flavour, a name, candles, and a cut ---------- */

const SHAPES = {
  round: () => 1,
  square: (a) => 0.94 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 9) + Math.pow(Math.abs(Math.sin(a)), 9), 1 / 9),
  heart: (a) => { // a = 0 is the front point; measured from a centre inside the heart
    const N = SHAPES.tab ||= (() => { const pts = []; for (let i = 0; i <= 720; i++) { const s = i / 720 * Math.PI * 2, x = 16 * Math.pow(Math.sin(s), 3), y = 13 * Math.cos(s) - 5 * Math.cos(2 * s) - 2 * Math.cos(3 * s) - Math.cos(4 * s); pts.push([Math.atan2(x, -(y - 1.5)), Math.hypot(x, y - 1.5) / 14.6]); } const tab = new Float32Array(361); for (let i = 0; i <= 360; i++) { const A = -Math.PI + i / 360 * Math.PI * 2; let best = 9, r = 1; for (const [b, q] of pts) { const d = Math.abs(b - A); if (d < best) { best = d; r = q; } } tab[i] = r; } for (let k = 0; k < 3; k++) for (let i = 1; i < 360; i++) if (Math.abs(i - 180) > 3) tab[i] = (tab[i - 1] + tab[i] * 2 + tab[i + 1]) / 4; return tab; })();
    let b = a % (Math.PI * 2); if (b > Math.PI) b -= Math.PI * 2; if (b < -Math.PI) b += Math.PI * 2; const f = (b + Math.PI) / (Math.PI * 2) * 360, i = Math.min(359, f | 0); return lerp(N[i], N[i + 1], f - i);
  },
};
const CAKES = {
  pine: { ice: '#fff8ea', sponge: '#f5d88a', cream: '#fffaf0', pipe: '#fffaf0', text: '#c4281a', glaze: '#ffcb2e', extra: 'pine', cherry: 1 },
  butter: { ice: '#f7d49a', sponge: '#f1d08d', cream: '#fbe3b6', pipe: '#fff0d2', text: '#7a3d16', extra: 'nuts' },
  forest: { ice: '#fff8ea', sponge: '#43241a', cream: '#fffaf0', pipe: '#fffaf0', text: '#5a2413', extra: 'shave', cherry: 1 },
  truffle: { ice: '#4b2716', sponge: '#3a1e13', cream: '#6b3b22', pipe: '#7a4629', text: '#ffe9b8', drip: '#2a140b', extra: 'none' },
  ras: { ice: '#ffe59a', sponge: '#f7e2a0', cream: '#fff3cd', pipe: '#fff6da', text: '#a51e52', extra: 'petals' },
};

// Part of the cake between two angles; angle 0 faces the camera.
function wedge(R, a0, a1, H, C, cutFaces) {
  const n = Math.max(8, Math.round((a1 - a0) * 26)), prof = [[1, 0], [1, 0.3], [1, 0.6], [1, 0.9], [0.985, 0.965], [0.94, 1], [0.7, 1], [0.35, 1], [0, 1]];
  const skin = grid(prof.length - 1, n, (u, v) => { const i = Math.round(u * (prof.length - 1)), a = lerp(a0, a1, v), r = R(a) * prof[i][0]; return [Math.sin(a) * r, prof[i][1] * H, Math.cos(a) * r]; }, (u, v) => { const y = prof[Math.round(u * (prof.length - 1))][1]; return mix(C.ice, '#c79b62', y < 0.99 ? 0.1 * (0.5 + 0.5 * Math.sin(v * 90)) * 0.3 : 0.02); });
  // the piping comb leaves fine ridges on the side
  const list = [skin]; if (!cutFaces) return list;
  const bands = [[0, 0.24, C.sponge], [0.24, 0.31, C.cream], [0.31, 0.55, C.sponge], [0.55, 0.62, C.cream], [0.62, 0.9, C.sponge], [0.9, 1, C.ice]];
  [a0, a1].forEach((a, s) => { const r = R(a); bands.forEach(([y0, y1, c], bi) => list.push(grid(bi % 2 ? 1 : 3, 14, (u, v) => { const q = v * r * (y1 > 0.95 ? 0.97 : 1), y = lerp(y0, y1, s ? 1 - u : u) * H; return [Math.sin(a) * q, y, Math.cos(a) * q]; }, (u, v) => v > 0.93 ? col(C.ice) : mix(c, '#8a5a2a', bi % 2 || bi > 4 ? 0 : 0.28 * hash2(Math.round(v * 14) + bi, Math.round(u * 3) + s))))); });
  return list;
}

function cakeView(M, el) {
  const g = new Group(), table = new Group(), cake = new Group(); g.add(table, cake);
  // a steel turntable with a gold board
  table.add(cyl(1.75, 1.75, 0.07, M.steel, 0, 0.32, 0, 64), cyl(0.28, 0.75, 0.28, M.steelDk, 0, 0.14, 0, 40), new Mesh(new TorusGeometry(1.75, 0.035, 8, 72), M.steel)); table.children[2].rotation.x = Math.PI / 2; table.children[2].position.y = 0.32;
  const goldB = cyl(1, 1, 0.03, std('#e2b04a', 0.32, 0.7), 0, 0.37, 0, 64); table.add(goldB); shade(table);
  const CUT = 0.36, off = -0.42;                                              // half-angle of the slice, and where it is taken from
  const ca = new Plane(), cb = new Plane(), txMat = [];
  let slice = null, flames = [], sig = '', open = 0, pop = 1, lit = 1, HH = 0.8, glow = null, smoke = null;
  const T4 = new Vector3(), Q = new Vector3();

  function build(o) {
    cake.traverse((x) => { if (x.isMesh) { if (x.userData.own) x.geometry.dispose(); } }); cake.clear(); flames = []; txMat.length = 0;
    const C = CAKES[o.flav], k = { half: 0.98, one: 1.2, two: 1.42 }[o.size], H = HH = { half: 0.68, one: 0.86, two: 1.06 }[o.size], shape = SHAPES[o.shape], R = (a) => shape(a) * k;
    const a0 = off - CUT, a1 = off + CUT, main = [], sl = [];
    main.push(...wedge(R, a1, a0 + Math.PI * 2, H, C, true)); sl.push(...wedge(R, a0, a1, H, C, true));
    const inCut = (a) => { let d = a - off; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return Math.abs(d) < CUT; };
    const add = (geo, a) => (inCut(a) ? sl : main).push(geo);
    // piping round the rim and beads at the foot, spaced evenly along the edge
    const pts = [], m = 720; let L = 0; for (let i = 0; i <= m; i++) { const a = off - CUT + i / m * Math.PI * 2, r = R(a); const p = [Math.sin(a) * r, Math.cos(a) * r, a]; if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); p.push(L); pts.push(p); }
    const along = (cnt, f) => { let j = 0; for (let i = 0; i < cnt; i++) { const s = (i + 0.5) / cnt * L; while (pts[j][3] < s) j++; f(pts[j][2], i); } };
    const ros = rosetteGeo(0.125, 0.15, C.pipe, 7, 4), bead = rosetteGeo(0.075, 0.085, C.pipe, 6, 3), nR = Math.round(L / 0.29), inn = (a, d) => Math.max(0.1, R(a) - d);
    along(nR, (a, i) => { const r = inn(a, 0.16); add(at(ros.clone(), Math.sin(a) * r, H - 0.005, Math.cos(a) * r, 0, i, 0), a); if (C.cherry && i % 3 === 1) add(at(cherryGeo(0.07), Math.sin(a) * r, H + 0.17, Math.cos(a) * r, 0, i * 2, 0), a); });
    along(Math.round(L / 0.15), (a, i) => { const r = R(a) + 0.02; add(at(bead.clone(), Math.sin(a) * r, 0, Math.cos(a) * r, 0, i, 0), a); });
    if (C.glaze) { const gl = (b0, b1) => paint(grid(1, 80, (u, v) => { const a = lerp(b0, b1, v), r = inn(a, 0.3) * u; return [Math.sin(a) * r, H + 0.012, Math.cos(a) * r]; }), (x, y, z) => mix(C.glaze, '#ffe07a', noise2(x * 3, z * 3))); main.push(gl(a1, a0 + 6.2832)); sl.push(gl(a0, a1)); }
    if (C.drip) for (let i = 0; i < 46; i++) { const a = off + (i + 0.5) / 46 * 6.2832, len = 0.14 + hash2(i, 3) * 0.32 * H, r = R(a) + 0.008; add(paint(at(new CapsuleGeometry(0.045, len, 4, 8), Math.sin(a) * r, H - len / 2 - 0.02, Math.cos(a) * r, 0, a, 0, [1.15, 1, 0.55]), C.drip), a); }
    if (C.drip) { const dr = (b0, b1) => paint(grid(3, 80, (u, v) => { const a = lerp(b0, b1, v), r = R(a) * (u > 0.9 ? 1.012 : u), y = u > 0.9 ? H - 0.05 : u > 0.6 ? H + 0.004 : H + 0.012; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), C.drip); main.push(dr(a1, a0 + 6.2832)); sl.push(dr(a0, a1)); }
    for (let i = 0; i < 90; i++) {
      const a = hash2(i, 21) * 6.2832, side = i % 2, r = R(a);
      if (C.extra === 'nuts') add(paint(at(new IcosahedronGeometry(0.02 + 0.018 * hash2(i, 2), 0), Math.sin(a) * (side ? r : r - 0.36), side ? 0.06 + hash2(i, 5) * H * 0.3 : H + 0.01, Math.cos(a) * (side ? r : r - 0.36), i, i, 0), i % 3 ? '#c27a2a' : '#e2a94e'), a);
      if (C.extra === 'shave') add(paint(at(new BoxGeometry(0.13, 0.01, 0.03), Math.sin(a) * (side ? r + 0.01 : r - 0.35 + hash2(i, 9) * 0.08), side ? 0.05 + hash2(i, 5) * H * 0.42 : H + 0.02, Math.cos(a) * (side ? r + 0.01 : r - 0.35), side ? 1.4 : hash2(i, 6), a + hash2(i, 7), hash2(i, 8)), i % 4 ? '#3a2016' : '#6b4028'), a);
      if (C.extra === 'petals' && i < 60) add(paint(at(new SphereGeometry(0.04, 7, 5), Math.sin(a) * (r - 0.34), H + 0.012, Math.cos(a) * (r - 0.34), 0, i, 0, i % 3 ? [1, 0.2, 0.62] : [0.45, 0.3, 0.3]), ['#6f9a3a', '#d95577', '#e88aa2'][i % 3]), a);
      if (C.extra === 'pine' && i < 12) { const b = off + CUT + 0.25 + i / 12 * (6.2832 - 2 * CUT - 0.1), q = R(b) - 0.4; add(paint(at(new CylinderGeometry(0.11, 0.11, 0.035, 10, 1, false, 0, 1.3), Math.sin(b) * q, H + 0.03, Math.cos(b) * q, 0, b + 2.6, 0.12), (x, y, z) => mix('#f3b51d', '#ffd955', noise2(x * 20, z * 20))), b); }
    }
    const body = new Mesh(join(main), M.cream), piece = new Mesh(join(sl), M.cream); body.userData.own = piece.userData.own = true; slice = new Group(); slice.add(piece); cake.add(body, slice);
    // the name, piped: the same lettering stacked a few times so it stands up off the icing
    const text = (o.msg || '').trim();
    if (text) {
      const w = 1024, h = 640, words = text.split(/\s+/); let lines = [text]; if (text.length > 9 && words.length > 1) { let best = 99; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), d = Math.max(a.length, b.length); if (d < best) { best = d; lines = [a, b]; } } }
      const mk = (c, sh) => tex(w, h, (q) => { q.textAlign = 'center'; q.textBaseline = 'middle'; let fs = 230; do { fs -= 8; q.font = `700 ${fs}px ${BODY}`; } while (Math.max(...lines.map((s) => q.measureText(s).width)) > w - 90 || fs * lines.length * 1.24 > h - 20); q.lineJoin = q.lineCap = 'round'; lines.forEach((s, i) => { const y = h / 2 + (i - (lines.length - 1) / 2) * fs * 1.22; q.strokeStyle = q.fillStyle = c; q.lineWidth = fs * (sh ? 0.075 : 0.03); q.strokeText(s, w / 2, y); q.fillText(s, w / 2, y); }); });
      const dark = mk(col(C.text).multiplyScalar(0.55).getStyle(), 1), hi = mk(C.text, 0), pw = k * 1.14, z = o.shape === 'heart' ? k * 0.02 : -k * 0.05;
      for (let i = 0; i < 6; i++) { const mt = new MeshStandardMaterial({ map: i < 4 ? dark : hi, transparent: true, alphaTest: 0.4, roughness: 0.35, clippingPlanes: [ca, cb], clipIntersection: true }); txMat.push(mt); const p = new Mesh(new PlaneGeometry(pw, pw * h / w), mt); p.userData.own = true; p.rotation.x = -Math.PI / 2; p.position.set(0, H + 0.018 + i * 0.0075, z); p.renderOrder = i; cake.add(p); }
    }
    // candles stand in an arc behind the name
    const n = o.cand, wax = ['#c4281a', '#ffdf86', '#7fb573', '#f39ab5']; for (let i = 0; i < n; i++) { const a = Math.PI + (n > 1 ? (i / (n - 1) - 0.5) * Math.min(2.5, n * 0.34) : 0), r = Math.min(R(a) - 0.33, k * 0.74), row = o.shape === 'heart', x = row ? (n > 1 ? i / (n - 1) - 0.5 : 0) * k * Math.min(1.3, n * 0.2) : Math.sin(a) * r, z = row ? -k * 0.43 : Math.cos(a) * r; const c = cyl(0.026, 0.026, 0.42, std(wax[i % 4], 0.45), x, H + 0.2, z, 10); c.castShadow = true; c.userData.own = true; const f = new Mesh(new SphereGeometry(0.035, 10, 10), new MeshBasicMaterial({ color: '#ffd873' })); f.scale.y = 2.1; f.position.set(x, H + 0.5, z); f.userData.own = true; const ha = new Sprite(new SpriteMaterial({ map: steamTex || (steam(0, 1), steamTex), color: '#ffae42', transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })); ha.scale.setScalar(0.42); ha.position.copy(f.position); cake.add(c, f, ha); flames.push([f, ha]); }
    glow = new PointLight('#ffb04a', 0, 4, 1.8); glow.position.set(0, H + 0.75, -0.3); cake.add(glow); smoke = steam(Math.min(8, n * 2), 0.5, 0.35); smoke.g.position.set(0, H + 0.45, -k * 0.55); cake.add(smoke.g);
    body.castShadow = piece.castShadow = body.receiveShadow = piece.receiveShadow = true;
    cake.position.y = 0.385; goldB.scale.set(k * 1.13, 1, k * 1.13);
  }
  let puff = 0;
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 1.1, sun: [-3, 6, 3.4], cast: 3, envI: 0.75,
    fit(camera, aspect) { camera.fov = 25; const d = Math.max(8.0, 8.3 / Math.min(aspect, 1.05)); camera.position.set(0, 0.9 + d * 0.56, d * 0.84); camera.lookAt(0, 0.86, 0.05); },
    update(t, dt, v, still) {
      const o = JSON.parse(el.dataset.cake), s = [o.size, o.shape, o.flav, o.msg, o.cand].join('|');
      if (s !== sig) { const big = sig.split('|').slice(0, 3).join() !== s.split('|').slice(0, 3).join(); build(o); sig = s; pop = still || !big ? 1 : 0; v.key.shadow.needsUpdate = true; }
      if (pop < 1) { pop = Math.min(1, pop + dt * 2.4); const q = backOut(pop); cake.scale.set(lerp(0.86, 1, q), lerp(0.6, 1, q), lerp(0.86, 1, q)); } else cake.scale.setScalar(1);
      const go = o.cut ? 1 : 0; open = still ? go : ease(open, go, dt, 4); if (Math.abs(open - go) < 0.004) open = go;
      slice.position.set(Math.sin(off) * open * 0.72, 0, Math.cos(off) * open * 0.72); slice.rotation.y = -open * 0.32;
      // keep the lettering off the piece that has been cut away
      pivotY(v.pivot.rotation.y);
      const gl = o.lit ? 1 : 0; if (lit && !gl) puff = 1; lit = gl; puff = Math.max(0, puff - dt * 0.45);
      flames.forEach(([f, h], i) => { f.visible = h.visible = !!lit; if (lit && !still) { f.scale.set(1 + 0.12 * Math.sin(t * 11 + i), 2.1 + 0.3 * Math.sin(t * 9 + i * 2), 1); h.material.opacity = 0.5 + 0.12 * Math.sin(t * 13 + i * 3); } });
      glow.intensity = lit && flames.length ? 0.9 + (still ? 0 : 0.15 * Math.sin(t * 10)) : 0; smoke.tick(t, still, still ? 0 : puff);
      if (pop < 1 || open !== go) v.key.shadow.needsUpdate = true;
      return pop < 1 || open !== go || puff > 0;
    },
  };
  function pivotY(r) {
    const e = open > 0.02 ? 0 : 99; // whole cake: push the planes away so nothing is clipped
    Q.set(Math.cos(off - CUT + r), 0, -Math.sin(off - CUT + r)); ca.normal.copy(Q).negate(); ca.constant = e;
    T4.set(-Math.cos(off + CUT + r), 0, Math.sin(off + CUT + r)); cb.normal.copy(T4).negate(); cb.constant = e;
  }
}

const BUILD = (M) => ({
  market: (el) => marketView(M, el), oven: (el) => ovenView(M, el), fold: (el) => foldView(M, el), box: (el) => boxView(M, el), cake: (el) => cakeView(M, el),
});
