/* ---------- people, from the saree to the kurta ---------- */

// Faces +z. o: { h, skin, top, bot, trim, kind, hair, hairC, legs }
function person(o) {
  const g = new Group(), sk = std(o.skin || '#a06a48', 0.65), top = std(o.top, 0.75), bot = std(o.bot || o.top, 0.8), trim = std(o.trim || '#f3b61f', 0.4, 0.3), hc = std(o.hairC || '#1c1416', 0.45);
  const body = new Group(); g.add(body);
  const flat = (geo, m, z = 0.72) => { const x = new Mesh(geo, m); x.scale.z = z; body.add(x); return x; };
  const legs = [];
  if (o.kind === 'saree') {
    const sg = lathe([[0.31, 0.02], [0.3, 0.12], [0.265, 0.45], [0.235, 0.75], [0.225, 0.92], [0.185, 1.03]], 72), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.05 * Math.sin(a * 13 + y * 2.4) * smooth(1.05, 0.1, y); p.setX(i, x * k); p.setZ(i, z * k); } sg.computeVertexNormals();
    flat(sg, bot, 0.82); flat(lathe([[0.314, 0.0], [0.322, 0.03], [0.316, 0.09], [0.305, 0.1]], 48), trim, 0.82);
    flat(lathe([[0.18, 1.0], [0.186, 1.12], [0.215, 1.27], [0.2, 1.38], [0.11, 1.44], [0.06, 1.47]], 32), top);
    // the pallu goes over the left shoulder and hangs down the back
    const cloth = tex(256, 512, (c) => { c.fillStyle = o.bot; c.fillRect(0, 0, 256, 512); c.fillStyle = o.trim; c.fillRect(0, 0, 30, 512); c.fillRect(226, 0, 30, 512); c.fillRect(0, 430, 256, 82); c.fillStyle = o.bot; for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(16 + i * 32, 452 + j * 36, 9, 0, 7); c.fill(); } c.fillStyle = o.trim; for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) { c.beginPath(); c.arc(56 + i * 36, 24 + j * 46 + (i % 2) * 22, 5, 0, 7); c.fill(); } });
    const path = new CatmullRomCurve3([V(-0.1, 1.02, 0.2), V(0.02, 1.22, 0.2), V(0.13, 1.4, 0.1), V(0.14, 1.47, -0.02), V(0.12, 1.36, -0.16), V(0.09, 1.0, -0.21), V(0.08, 0.6, -0.27), V(0.08, 0.34, -0.29)]);
    const N = 40, W = 8, pos = [], uv = [], ix = [], q = new Vector3();
    for (let i = 0; i <= N; i++) { path.getPoint(i / N, q); for (let j = 0; j <= W; j++) { const e = j / W - 0.5, wide = lerp(0.2, 0.36, smooth(0.5, 1, i / N)); pos.push(q.x + e * wide, q.y - Math.abs(e) * 0.05 * smooth(0.6, 0.2, Math.abs(i / N - 0.5)), q.z + 0.018 * Math.sin(j * 1.9 + i * 0.12)); uv.push(j / W, 1 - i / N); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j; ix.push(a, a + 1, a + W + 1, a + 1, a + W + 2, a + W + 1); }
    const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); pg.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); pg.setIndex(ix); pg.computeVertexNormals();
    body.add(new Mesh(pg, std('#ffffff', 0.6, 0, { map: cloth, side: DoubleSide })));
  } else {
    if (o.kind === 'kurta') flat(lathe([[0.27, 0.52], [0.25, 0.7], [0.205, 0.92], [0.185, 1.05], [0.21, 1.25], [0.2, 1.37], [0.11, 1.44], [0.06, 1.47]], 36), top); else flat(lathe([[0.0, 0.84], [0.185, 0.85], [0.2, 0.95], [0.21, 1.1], [0.235, 1.28], [0.22, 1.38], [0.12, 1.45], [0.07, 1.48]], 32), top);
    if (o.kind === 'kurta') { flat(lathe([[0.272, 0.5], [0.28, 0.53], [0.268, 0.57]], 36), trim); if (o.dup) { const d = new Mesh(new TorusGeometry(0.16, 0.035, 8, 30, 4.4), std(o.dup, 0.7)); d.rotation.set(1.25, 0, -0.6); d.position.set(0, 1.4, -0.02); body.add(d); for (const s of [-1, 1]) body.add(beam(V(s * 0.13, 1.38, -0.12), V(s * 0.15, 0.7, -0.2), 0.035, std(o.dup, 0.7), 8)); } }
    for (const s of [-1, 1]) {
      const hip = new Group(); hip.position.set(s * 0.1, 0.88, 0); const th = cyl(0.095, 0.075, 0.44, bot, 0, -0.22, 0, 14); hip.add(th, ball(0.077, bot, 0, -0.44, 0, 12));
      const kn = new Group(); kn.position.y = -0.44; kn.add(cyl(0.076, 0.062, 0.4, bot, 0, -0.2, 0, 14)); const sh = ball(0.07, std(o.shoe || '#2a2124', 0.5), 0, -0.41, 0.05, 12); sh.scale.set(0.85, 0.6, 1.7); kn.add(sh); hip.add(kn); body.add(hip); legs.push([hip, kn]);
    }
  }
  body.add(cyl(0.052, 0.06, 0.12, sk, 0, 1.49, 0, 14));
  const head = new Group(); head.position.y = 1.62; body.add(head);
  const H = ball(0.135, sk, 0, 0, 0, 24); H.scale.set(0.92, 1.1, 0.98); head.add(H); for (const s of [-1, 1]) head.add(ball(0.03, sk, s * 0.125, -0.01, 0, 8)); head.add(ball(0.018, sk, 0, -0.02, 0.135, 8));
  const cap = new Mesh(new SphereGeometry(0.146, 24, 16, 0, 6.3, 0, 1.75), hc); cap.scale.set(0.95, 1.1, 1.0); cap.rotation.x = -0.55; cap.position.set(0, 0.008, -0.012); head.add(cap);
  if (o.hair === 'bun') {
    const b = ball(0.082, hc, 0, -0.03, -0.17, 18); b.scale.set(1.15, 0.95, 0.8); head.add(b); const fl = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; for (const k of [0, 1]) fl.push({ p: [Math.cos(a + k * 0.12) * (0.092 - k * 0.012), -0.03 + Math.sin(a + k * 0.12) * (0.082 - k * 0.01), -0.165 - k * 0.022], s: 0.0145 + (i % 3) * 0.002 }); } head.add(inst(new SphereGeometry(1, 8, 6), std('#fffdf6', 0.7, 0, { emissive: '#fff6e8', emissiveIntensity: 0.12 }), fl));
  }
  if (o.hair === 'plait') { for (let i = 0; i < 9; i++) { const b = ball(0.052 - i * 0.0028, hc, Math.sin(i * 1.5) * 0.008, -0.1 - i * 0.068, -0.135 - Math.min(i, 3) * 0.012, 12); b.scale.set(1.1, 0.95, 0.8); head.add(b); } head.add(ball(0.03, trim, 0, -0.72, -0.165, 10)); }
  if (o.hair === 'long') { const l = new Mesh(new CapsuleGeometry(0.115, 0.26, 6, 18), hc); l.scale.z = 0.5; l.position.set(0, -0.15, -0.085); head.add(l); }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new Group(); sh.position.set(s * 0.215, 1.35, 0); const sl = o.sleeve ?? 0.6; sh.add(ball(0.066, top, 0, 0, 0, 14)); sh.add(cyl(0.062, 0.052, 0.27, sl >= 0.5 ? top : sk, 0, -0.135, 0, 14)); if (sl < 0.5) sh.add(cyl(0.069, 0.066, 0.13, top, 0, -0.06, 0, 14));
    const el = new Group(); el.position.y = -0.27; el.add(ball(0.05, sl >= 1 ? top : sk, 0, 0, 0, 12), cyl(0.047, 0.036, 0.24, sl >= 1 ? top : sk, 0, -0.12, 0, 12)); const hd = ball(0.047, sk, 0, -0.275, 0, 12); hd.scale.set(0.75, 1.25, 0.95); el.add(hd);
    if (o.bangles) for (let i = 0; i < 5; i++) { const b = new Mesh(new TorusGeometry(0.043, 0.0085, 8, 20), [std('#d9005f', 0.3), std('#f3b61f', 0.25, 0.7), std('#0a7a63', 0.3)][i % 3]); b.rotation.x = Math.PI / 2; b.position.y = -0.165 - i * 0.018; el.add(b); }
    sh.add(el); body.add(sh); arms.push([sh, el]);
  }
  g.scale.setScalar((o.h || 1.65) / 1.77); if (o.big) head.scale.setScalar(o.big);
  // pose: [left shoulder x, z, elbow x, right shoulder x, z, elbow x, head x, body y]
  const set = (p) => { arms[0][0].rotation.set(p[0], 0, -p[1]); arms[0][1].rotation.set(p[2], 0, p[8] || 0); arms[1][0].rotation.set(p[3], 0, p[4]); arms[1][1].rotation.set(p[5], 0, -(p[9] || 0)); head.rotation.x = p[6]; body.position.y = p[7]; };
  return { g, body, head, arms, legs, set };
}
const mixPose = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
