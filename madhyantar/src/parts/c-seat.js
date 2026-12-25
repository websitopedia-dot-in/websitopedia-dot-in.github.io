/* ---------- an old cinema seat: cast sides, velvet back, a pan that folds up ---------- */

const PAN = 0.92, STEP = 1.24; // height of the pan, distance between seats

function seatSide(M) { // cast iron stand with an armrest
  const g = new Group(), s = new Shape();
  s.moveTo(-0.34, 0); s.lineTo(0.36, 0); s.lineTo(0.3, 0.07); s.quadraticCurveTo(0.1, 0.12, 0.1, 0.4); s.quadraticCurveTo(0.12, 0.9, 0.4, 1.24); s.lineTo(0.4, 1.34); s.lineTo(-0.42, 1.34); s.quadraticCurveTo(-0.2, 0.8, -0.14, 0.4); s.quadraticCurveTo(-0.14, 0.12, -0.34, 0.07); s.closePath();
  const h = new Path(); h.moveTo(-0.12, 1.2); h.quadraticCurveTo(0.0, 0.95, -0.01, 0.72); h.quadraticCurveTo(0.08, 1.02, 0.2, 1.2); h.closePath(); s.holes.push(h);
  const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 14 }), M.iron); m.rotation.y = -Math.PI / 2; m.position.x = 0.025; g.add(m);
  g.add(rbox(0.15, 0.08, 0.86, 0.04, M.wood, 0, 1.38, 0.0));
  return g;
}
function seatBack(M, label) {
  const g = new Group(), s = new Shape(), w = 0.52;
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 1.12); s.quadraticCurveTo(w, 1.34, w - 0.2, 1.36); s.quadraticCurveTo(0, 1.46, -w + 0.2, 1.36); s.quadraticCurveTo(-w, 1.34, -w, 1.12); s.closePath();
  const shell = new Mesh(new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 16 }), M.wood); shell.position.z = -0.1; g.add(shell);
  const c = new Mesh(new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 16 }), M.velvet); c.scale.set(0.86, 0.86, 1); c.position.set(0, 0.09, 0.05); g.add(c);
  for (const x of [-0.17, 0.17]) { const r = rbox(0.016, 0.96, 0.02, 0.008, std('#8f1f14', 0.9), x, 0.66, 0.2); g.add(r); } // stitched channels
  if (label) {
    const t = tex(128, 128, (k) => { k.fillStyle = '#f6efe0'; k.fillRect(0, 0, 128, 128); k.fillStyle = '#12362f'; k.font = '700 86px ' + BODY; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(label, 64, 71); });
    const d = new Mesh(CircleGeo(0.105), std('#ffffff', 0.5, 0, { map: t })); d.position.set(0, 1.17, 0.213); g.add(d); const ring = new Mesh(new TorusGeometry(0.107, 0.012, 8, 40), std('#caa25a', 0.3, 0.9)); ring.position.copy(d.position); g.add(ring);
  }
  g.rotation.x = -0.16; g.position.set(0, PAN + 0.02, -0.4); return g;
}
function seatPan(M) { // hinge at the back edge; rotation.x = 0 is down
  const h = new Group(); h.add(rbox(1.04, 0.1, 0.92, 0.05, M.wood, 0, -0.07, 0.46), rbox(0.98, 0.2, 0.9, 0.1, M.velvet, 0, 0.05, 0.47)); h.position.set(0, PAN, -0.36); return h;
}

/* ---------- a jointed wooden figure, the kind artists keep on a desk ---------- */

function limb(M, len, a, b, c) { // hangs down from its joint: a, b, c are the radii at the top, belly and end
  const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, r = t < 0.36 ? lerp(a, b, smooth(0, 0.36, t)) : lerp(b, c, smooth(0.36, 1, t)); p.push([r * Math.sqrt(Math.max(0, Math.min(1, t * 9, (1 - t) * 9))), -0.06 - t * (len - 0.12)]); }
  p[0][0] = 0; p[14][0] = 0; const g = lathe(p.reverse(), 28); return new Mesh(g, M.wood);
}
function figure(M) {
  const J = {}, node = (par, x, y, z, order = 'YXZ') => { const o = new Group(); o.position.set(x, y, z); o.rotation.order = order; par.add(o); return o; }, root = new Group(), jb = (par, r) => par.add(ball(r, M.joint, 0, 0, 0, 20));
  J.pelvis = node(root, 0, 0, 0); const pv = ball(0.27, M.wood, 0, 0.02, 0, 28); pv.scale.set(1.05, 0.72, 0.8); J.pelvis.add(pv);
  J.torso = node(J.pelvis, 0, 0.16, 0); jb(J.torso, 0.13);
  const belly = ball(0.25, M.wood, 0, 0.18, 0, 28); belly.scale.set(1, 0.8, 0.78); const chest = new Mesh(lathe([[0, -0.36], [0.16, -0.34], [0.26, -0.2], [0.34, 0.04], [0.33, 0.22], [0.22, 0.33], [0.1, 0.36], [0, 0.36]], 36), M.wood); chest.scale.set(1.08, 1, 0.7); chest.position.y = 0.67; J.torso.add(belly, chest);
  J.neck = node(J.torso, 0, 1.02, 0.01); J.neck.add(cyl(0.075, 0.085, 0.2, M.joint, 0, 0.06, 0, 20)); J.head = node(J.neck, 0, 0.17, 0.02);
  const hd = new Mesh(lathe([[0, 0], [0.09, 0.01], [0.15, 0.07], [0.195, 0.2], [0.21, 0.32], [0.18, 0.45], [0.1, 0.53], [0, 0.55]], 36), M.wood); hd.scale.z = 1.08; const nose = ball(0.036, M.wood, 0, 0.23, 0.205, 14); nose.scale.set(0.8, 1.5, 1); J.head.add(hd, nose);
  for (const [k, s] of [['L', 1], ['R', -1]]) { // the figure faces +z, so its left is +x
    const sh = J['arm' + k] = node(J.torso, s * 0.42, 0.86, 0); jb(sh, 0.115); sh.add(limb(M, 0.62, 0.09, 0.115, 0.07));
    const el = J['elb' + k] = node(sh, 0, -0.62, 0); jb(el, 0.078); el.add(limb(M, 0.56, 0.07, 0.088, 0.05)); const wr = J['hand' + k] = node(el, 0, -0.56, 0); jb(wr, 0.052);
    const pm = ball(0.085, M.wood, 0, -0.12, 0, 18); pm.scale.set(0.95, 1.25, 0.48); const fg = rbox(0.13, 0.17, 0.05, 0.025, M.wood, 0, -0.26, 0.012), th = rbox(0.04, 0.13, 0.042, 0.02, M.wood, -s * 0.085, -0.13, 0.03); th.rotation.z = -s * 0.5; wr.add(pm, fg, th);
    const hp = J['leg' + k] = node(J.pelvis, s * 0.19, -0.04, 0.02); jb(hp, 0.145); hp.add(limb(M, 0.92, 0.12, 0.165, 0.095));
    const kn = J['knee' + k] = node(hp, 0, -0.92, 0); jb(kn, 0.108); kn.add(limb(M, 0.86, 0.09, 0.122, 0.055)); const an = J['foot' + k] = node(kn, 0, -0.86, 0); jb(an, 0.066);
    const ft = ball(0.11, M.wood, 0, -0.06, 0.12, 24); ft.scale.set(0.9, 0.55, 2); an.add(ft);
  }
  return { root, J };
}
// Move every joint a little towards a pose: { joint: [x, y, z] } in radians.
function pose(F, P, k) { for (const n in P) { const r = F.J[n].rotation, p = P[n]; r.x += (p[0] - r.x) * k; r.y += ((p[1] || 0) - r.y) * k; r.z += ((p[2] || 0) - r.z) * k; } }
