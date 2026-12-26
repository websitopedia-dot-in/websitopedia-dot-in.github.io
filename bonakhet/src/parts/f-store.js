/* ---------- seven golas in a yard: how full each one is on a day ---------- */

const GRAIN = { mustard: ['#4a1f14', '#7a3216', '#2f1510'], til: ['#efe2c2', '#d9c08c', '#fff6df'], maize: ['#f2a818', '#f7c545', '#d9820f'], wheat: ['#d9a35a', '#e8bd78', '#b97f3a'], gram: ['#2a2626', '#453d38', '#161313'], lentil: ['#b3603a', '#d8835a', '#8f4527'], moong: ['#6d8f35', '#93b352', '#4c6b22'] };
const seen = {};
function grainTex(k) {
  return (seen[k] ||= (() => { const t = tex(256, 256, (g) => { const R = rng(k.length * 7 + 3), c = GRAIN[k]; g.fillStyle = c[2]; g.fillRect(0, 0, 256, 256); const s = { maize: 8, gram: 5, moong: 4.6, lentil: 5, wheat: 5, til: 3.4, mustard: 3 }[k]; for (let i = 0; i < 5200 / (s / 4); i++) { const x = R() * 256, y = R() * 256; g.fillStyle = c[Math.floor(R() * 2.4) % 3]; g.beginPath(); g.ellipse(x, y, s, s * (k === 'wheat' || k === 'til' ? 0.5 : 0.8), R() * 3, 0, 7); g.fill(); } }); t.wrapS = t.wrapT = RepeatWrapping; return t; })());
}
// woven bamboo, over and under
function matTex(a, b, line) {
  const t = tex(256, 256, (g) => { const n = 8, s = 32; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const over = (i + j) % 4 < 2, k = 0.88 + hash2(over ? i : j + 20, 3) * 0.2; const c = col(over ? a : b).multiplyScalar(k); g.fillStyle = `#${c.getHexString()}`; g.fillRect(i * s, j * s, s, s); const gr = over ? g.createLinearGradient(i * s, 0, i * s + s, 0) : g.createLinearGradient(0, j * s, 0, j * s + s); gr.addColorStop(0, line); gr.addColorStop(0.18, 'rgba(255,240,200,.12)'); gr.addColorStop(0.8, 'rgba(255,240,200,0)'); gr.addColorStop(1, line); g.fillStyle = gr; g.fillRect(i * s, j * s, s, s); } });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
}
// lines of rice paste on the ground round each gola
function alpona(r) {
  const t = tex(512, 512, (g) => { g.translate(256, 256); g.strokeStyle = g.fillStyle = 'rgba(255,248,226,.92)'; g.lineWidth = 5; for (const q of [178, 236]) { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); } for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * 0.2618); g.beginPath(); g.moveTo(0, 184); g.quadraticCurveTo(22, 206, 0, 230); g.quadraticCurveTo(-22, 206, 0, 184); g.stroke(); g.beginPath(); g.arc(0, 206, 5, 0, 7); g.fill(); g.rotate(0.1309); g.beginPath(); g.arc(0, 246, 5, 0, 7); g.fill(); g.restore(); } });
  const m = new Mesh(new PlaneGeometry(r * 2, r * 2), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; return m;
}

function storeView(M, el) {
  const g = new Group(), R = rng(5), keys = Object.keys(B.crops), OPEN = 1.5, bins = {}, weave = matTex('#dcb866', '#c39a45', 'rgba(70,32,8,.55)'); weave.repeat.set(9, 3.5);
  const wall = std('#ffffff', 0.75, 0, { map: weave, side: DoubleSide }), roofT = canvasNoise(128, 120, 255, 22, 6); roofT.repeat.set(10, 1); const thatch = std('#c98f3a', 1, 0, { map: roofT, side: DoubleSide });
  const yard = new Mesh(CircleGeo(1), std('#8f4a34', 1, 0, { map: canvasNoise(128, 200, 255, 9, 2) })); yard.rotation.x = -Math.PI / 2; yard.receiveShadow = true; g.add(yard);
  keys.forEach((k) => {
    const C = B.crops[k], q = Math.pow(C.t / 60, 0.27), r = 1.12 * q, h = 2.05 * q, base = 0.42, o = new Group(), a0 = OPEN / 2, len = Math.PI * 2 - OPEN; g.add(o);
    const prof = [[r * 0.93, 0], [r * 1.02, h * 0.3], [r * 1.05, h * 0.62], [r, h]].map(([x, y]) => new Vector2(x, y)); const body = new Mesh(new LatheGeometry(prof, 48, a0, len), wall); body.position.y = base; o.add(body);
    const st = new Group(); for (let i = 0; i < 7; i++) { const a = i * 0.898; st.add(cyl(0.05, 0.06, base, M.wood, Math.cos(a) * r * 0.82, base / 2, Math.sin(a) * r * 0.82, 7)); } st.add(cyl(r * 1.12, r * 1.12, 0.08, M.bamboo, 0, base - 0.03, 0, 36)); o.add(bake(st, M.vc));
    for (const y of [0.05, 0.36, 0.7, 0.97]) { const x = track([[0, r * 0.95], [0.3, r * 1.03], [0.62, r * 1.06], [1, r * 1.01]], y), t = new Mesh(new TorusGeometry(x, 0.035, 6, 48, len), y === 0.36 || y === 0.7 ? M.maroon : M.bamboo); t.rotation.set(Math.PI / 2, 0, 0); t.rotation.z = Math.PI / 2 + a0; t.position.y = base + h * y; t.scale.z = 1; o.add(t); }
    for (const s of [-1, 1]) o.add(beam(V(Math.sin(a0) * r * 0.95 * s, base, Math.cos(a0) * r * 0.95), V(Math.sin(a0) * r * 1.02 * s, base + h, Math.cos(a0) * r * 1.02), 0.04, M.bamboo, 7));
    const roof = new Group(), rp = []; for (let i = 0; i <= 14; i++) { const t = i / 14, w = r * 1.42 * (1 - t) + 0.05; rp.push([w * (1 + (i % 2) * 0.035), Math.pow(t, 0.92) * r * 1.12 + (i % 2) * 0.012]); } const cone = new Mesh(new LatheGeometry(rp.map(([x, y]) => new Vector2(x, y)), 40), thatch); roof.add(cone, cyl(0.03, 0.11, 0.24, M.maroon, 0, r * 1.2, 0, 10)); roof.position.y = base + h * 0.98; o.add(roof);
    // the grain, with a heap on top
    const gt = grainTex(k).clone(); gt.needsUpdate = true; gt.repeat.set(7 * r, 3 * h / 2); const gm = std('#ffffff', 0.7, 0, { map: gt }), pile = new Mesh(new CylinderGeometry(r * 0.93, r * 0.9, 1, 40, 1, true), gm); o.add(pile);
    const ct = grainTex(k).clone(); ct.needsUpdate = true; ct.repeat.set(3 * r, 3 * r); const hp = []; for (let i = 0; i <= 8; i++) { const t = i / 8; hp.push(new Vector2(r * 0.93 * (1 - t), 0.2 * r * smooth(0, 1, t))); } const cg = new LatheGeometry(hp, 40), cp = cg.attributes.position, cu = cg.attributes.uv; for (let i = 0; i < cp.count; i++) cu.setXY(i, cp.getX(i) / r / 2, cp.getZ(i) / r / 2); const cap = new Mesh(cg, std('#ffffff', 0.7, 0, { map: ct })); o.add(cap);
    // grain falling in while the crop comes home
    const fall = inst(new SphereGeometry(0.026, 6, 4), std(GRAIN[k][1], 0.6), Array.from({ length: 60 }, () => ({ p: [0, 0, 0] })), false), fr = Array.from({ length: 60 }, () => [R(), (R() - 0.5) * 0.16, (R() - 0.5) * 0.16]); o.add(fall);
    const tag = clothBoard([[C.bn, 0.33, 0.42, 700], [C.en, 0.73, 0.3, 700]], 1.15 * Math.max(q, 0.72), 0.52 * Math.max(q, 0.72), '#fbf3d9', '#6b1022'); tag.position.set(0, 0.32 * Math.max(q, 0.8), r * 1.16 + 0.12); tag.rotation.x = -0.18; o.add(tag); const al = alpona(r * 1.75); g.add(al);
    // on phones a yellow ring marks the chosen gola, since an empty one looks the same as its neighbours
    const ring = new Mesh(new CircleGeometry(r * 1.62, 56), new MeshBasicMaterial({ color: '#f2c11f', toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; g.add(ring);
    shade(o); tag.castShadow = false; bins[k] = { o, r, h, base, roof, pile, cap, fall, fr, gm, al, tag, ring, lv: -1, pick: 0, q };
  });
  const a = bake(folk(0, 'carry'), M.vc), b = bake(folk(2, 'stand'), M.vc), sk = bake(sacks(M, 6, R), M.vc); g.add(a, b, sk);
  const PLACE = { wide: [[-6.5, -0.8], [-4.5, 0.7], [-2.25, -0.9], [0, 0.45], [2.35, -0.9], [4.5, 0.7], [6.45, -0.8]], phone: [[-2.5, -2.3], [0, -2.6], [2.5, -2.3], [-3.05, 2.0], [-1.02, 2.35], [1.02, 2.35], [3.05, 2.0]] };
  const ORDER = { wide: ['til', 'wheat', 'gram', 'maize', 'moong', 'mustard', 'lentil'], phone: ['wheat', 'maize', 'mustard', 'gram', 'lentil', 'moong', 'til'] };
  let phone = null, day = +el.dataset.day, last = null;
  const model = {
    group: g, raw: true, spin: 0, clamp: 0.4, still: true, fov: 30, far: 90, cast: 11, sun: [-5, 9, 7], envI: 0.8,
    fit(camera, aspect) {
      const n = el.clientWidth <= 640; if (n !== phone) { phone = n; const P = PLACE[n ? 'phone' : 'wide']; ORDER[n ? 'phone' : 'wide'].forEach((k, i) => { const v = bins[k]; v.x = P[i][0]; v.z = P[i][1]; v.al.position.x = v.x; v.al.position.z = v.z; v.tag.scale.setScalar(n ? 1.55 : 1); v.tag.position.z = v.r * 1.16 + (n ? 0.2 : 0.12); }); yard.scale.set(n ? 5.3 : 8.6, n ? 4.5 : 3.9, 1); a.visible = b.visible = sk.visible = !n; a.position.set(-2.6, 0, 2.15); a.rotation.y = 0.7; b.position.set(3.0, 0, 2.0); b.rotation.y = -0.6; sk.position.set(1.35, 0, 2.3); model.dirty = true; }
      camera.aspect = aspect; const tan = Math.tan(MathUtils.degToRad(camera.fov / 2)), d = Math.max((n ? 4.45 : 8.2) / (tan * aspect), (n ? 3.55 : 2.75) / tan) + 1; camera.position.set(0, d * (n ? 0.68 : 0.33), d * (n ? 0.74 : 0.95)); camera.lookAt(0, n ? 0.75 : 1.3, n ? 0.1 : 0); camera.updateProjectionMatrix();
    },
    update(t, dt, v, still) {
      const want = +el.dataset.day, sel = el.dataset.sel; day = still ? want : ease(day, want, dt, 7); if (Math.abs(day - want) < 0.05) day = want; let busy = day !== want;
      for (const k of keys) {
        const q = bins[k], lv = clamp(B.stock(k, day) / B.crops[k].t, 0, 1), p = still ? +(sel === k) : ease(q.pick, +(sel === k), dt, 6); if (Math.abs(p - (sel === k)) > 0.004) busy = true; q.pick = p; q.o.position.set(q.x, 0, q.z + p * 0.35); q.o.scale.setScalar(1 + p * (phone ? 0.16 : 0.07)); q.roof.position.y = q.base + q.h * 0.98 + p * 0.42; q.ring.visible = phone && p > 0.02; q.ring.position.set(q.x, 0.02, q.z + p * 0.35); q.ring.scale.setScalar(tiny(p)); q.roof.rotation.z = p * 0.12;
        if (lv !== q.lv || busy) { const H = Math.max(0.001, lv * q.h * 0.86); q.pile.visible = q.cap.visible = lv > 0.004; q.pile.scale.y = H; q.pile.position.y = q.base + H / 2 + 0.02; q.cap.position.y = q.base + H + 0.02; q.gm.map.repeat.y = 3 * H / 2; q.lv = lv; model.dirty = true; }
        const inn = B.filling(k, day) && !still; q.fall.visible = inn; if (inn) { const top = q.base + q.h * 1.02, bot = q.base + lv * q.h * 0.86 + 0.15; q.fr.forEach(([f, x, z], i) => { const s = (f + t * 1.4) % 1, y = lerp(top, bot, s * s); tmp.position.set(x * (1 + s), y, z * (1 + s)); tmp.updateMatrix(); q.fall.setMatrixAt(i, tmp.matrix); }); q.fall.instanceMatrix.needsUpdate = true; }
      }
      return busy;
    },
  };
  return model;
}
