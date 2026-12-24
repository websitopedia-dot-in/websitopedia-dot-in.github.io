/* ---------- eight seconds: one face, from bored to laughing ---------- */

// s, lid, gaze x, gaze y, eye size, brow, brow slant, mouth open, mouth width, smile, blush, tears, hands, pitch, yaw, roll
const MOOD = [
  [-3, 0.42, 0.5, 0.75, 0.94, -0.1, 0.05, 0, 0.62, -0.18, 0.1, 0, 0, 0.16, 0.34, 0.05],
  [-1.2, 0.2, -0.6, 0.1, 1, 0, 0, 0, 0.6, 0.05, 0.1, 0, 0, 0.05, -0.3, -0.03],
  [0, 0.02, 0, -0.7, 1.06, 0.45, 0.1, 0.1, 0.5, 0.05, 0.15, 0, 0, -0.16, 0, 0],
  [1, -0.05, 0, -0.75, 1.16, 1, 0.2, 0.72, 0.5, 0, 0.35, 0, 0.25, -0.2, 0, 0.02],
  [2.4, -0.04, 0, -0.55, 1.14, 0.95, 0.55, 0.85, 0.62, 0.25, 0.7, 0.15, 1, -0.14, 0.03, -0.04],
  [4, 0.1, 0.55, 0.05, 1.04, 0.6, 0.75, 0.45, 0.95, 0.85, 0.95, 0.55, 1, 0.0, 0.32, 0.08],
  [6, 0.96, 0, 0.1, 1, 0.55, 0.5, 0.95, 1.12, 1, 1, 0.9, 0.86, -0.12, -0.1, -0.1],
  [8, 0.16, 0, 0, 1.03, 0.35, 0.65, 0.3, 1.05, 1, 0.9, 1, 1.6, 0.04, 0, 0.1],
];
function moodAt(s) { let i = 0; while (i < MOOD.length - 2 && MOOD[i + 1][0] <= s) i++; const a = MOOD[i], b = MOOD[i + 1], k = smooth(0, 1, clamp((s - a[0]) / (b[0] - a[0]), 0, 1)); return a.map((v, j) => lerp(v, b[j], k)); }

function faceView(M, el) {
  const g = new Group(), SK = '#bd8660', skin = std(SK, 0.62), hairM = std('#1d1517', 0.4), gold = std('#ffc23f', 0.25, 0.75), pinkM = std('#e0066a', 0.55), greenM = std('#0a7a63', 0.6);
  const head = new Group(); head.position.y = 0.12; g.add(head);
  // one shape for the skull and for the face that is painted on it
  const form = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low_ = smooth(0.1, -1, y), front = smooth(-0.2, 0.9, z); x *= 0.87 - 0.1 * low_ * low_ + 0.05 * smooth(-0.45, 0.0, y) * smooth(0.35, 0.0, y); y *= y > 0 ? 1.08 : 0.98; z *= 0.92 - 0.03 * low_; z += 0.05 * front * smooth(-0.35, -0.75, y); p.setXYZ(i, x, y, z); } geo.computeVertexNormals(); return geo; };
  const skull = new Mesh(form(new SphereGeometry(1, 72, 54)), skin); head.add(skull);
  const RES = low ? 768 : 1280, ft = tex(RES, RES, () => {}); ft.anisotropy = 8; const fa = 1.05, fh = 0.98; // half angles of the painted patch
  const patch = new Mesh(form(new SphereGeometry(1.002, 64, 64, Math.PI / 2 - fa, fa * 2, Math.PI / 2 - fh, fh * 2)), std('#ffffff', 0.55, 0, { map: ft })); head.add(patch);
  // nose, ears, jewellery
  const nose = new Mesh(new SphereGeometry(0.1, 24, 18), skin); nose.scale.set(0.95, 0.8, 0.95); nose.position.set(0, -0.2, 0.93); head.add(nose); const br = new Mesh(new CapsuleGeometry(0.045, 0.26, 6, 14), skin); br.position.set(0, -0.04, 0.9); br.rotation.x = -0.17; head.add(br); for (const s of [-1, 1]) { const n = ball(0.055, skin, s * 0.075, -0.22, 0.9, 14); n.scale.set(1, 0.8, 1); head.add(n); } head.add(ball(0.024, gold, 0.125, -0.21, 0.935, 12));
  const drops = []; for (const s of [-1, 1]) { const e = ball(0.17, skin, s * 0.84, -0.06, -0.05, 18); e.scale.set(0.4, 1.15, 0.7); head.add(e); const j = new Group(); j.position.set(s * 0.88, -0.24, 0.0); j.add(ball(0.045, gold, 0, 0, 0, 14)); const bell = new Mesh(lathe([[0.012, 0], [0.05, -0.03], [0.085, -0.1], [0.1, -0.15], [0.09, -0.152], [0, -0.12]], 24), gold); bell.position.y = -0.05; j.add(bell); const p = []; for (let i = 0; i < 12; i++) p.push({ p: [Math.cos(i / 12 * 6.283) * 0.094, -0.225, Math.sin(i / 12 * 6.283) * 0.094], s: 0.019 }); j.add(inst(new SphereGeometry(1, 10, 8), M.pearl, p, false), ball(0.026, pinkM, 0, -0.235, 0, 10)); head.add(j); drops.push(j); }
  // hair with a parting, a bun, and a string of jasmine
  const hg = new SphereGeometry(1.04, 64, 48), hp = hg.attributes.position, keep = []; form(hg); for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const line = 0.66 - 0.62 * Math.pow(Math.abs(x) / 0.88, 1.7) - 0.1 * smooth(0.1, 0, Math.abs(x)); keep.push(z < -0.02 ? y > -0.62 - z * 0.2 : y > line); const w = 1 + 0.006 * Math.sin(Math.atan2(y - 0.9, x) * 60); hp.setXYZ(i, x * w, y * w, z); }
  { const a = hg.index.array, ix = []; for (let i = 0; i < a.length; i += 3) if (keep[a[i]] && keep[a[i + 1]] && keep[a[i + 2]]) ix.push(a[i], a[i + 1], a[i + 2]); hg.setIndex(ix); hg.computeVertexNormals(); } hairM.side = DoubleSide; head.add(new Mesh(hg, hairM));
  // two smooth waves that hide the hairline
  for (const s of [-1, 1]) { const c = new CatmullRomCurve3([V(s * 0.015, 0.76, 0.72), V(s * 0.26, 0.69, 0.74), V(s * 0.53, 0.46, 0.68), V(s * 0.73, 0.16, 0.45), V(s * 0.82, -0.02, 0.12), V(s * 0.74, -0.2, -0.3)]); const tg = new TubeGeometry(c, 48, 0.1, 12), p = tg.attributes.position; void p; const m = new Mesh(tg, hairM); head.add(m); }
  const bun = ball(0.5, hairM, 0, -0.12, -1.06, 30); bun.scale.set(1.12, 0.95, 0.7); head.add(bun); const jas = [], R = rng(9); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, k = i % 3; jas.push({ p: [Math.cos(a) * (0.62 + k * 0.05), -0.1 + Math.sin(a) * (0.54 + k * 0.045), -0.98 + (k - 1) * 0.09], s: 0.055 + R() * 0.02 }); } for (const q of [-1, 1]) for (let i = 0; i < 34; i++) { const u = i / 33, k = i % 2; jas.push({ p: [q * (0.72 + 0.12 * Math.sin(u * 3) + k * 0.05), -0.32 - u * 1.05, -0.62 + u * 0.5 + (k - 0.5) * 0.07], s: 0.058 + R() * 0.018 }); } head.add(inst(blobGeo(1, 0.3, 3, 0.85), std('#fffdf4', 0.7, 0, { vertexColors: true, emissive: '#fff8e8', emissiveIntensity: 0.12 }), jas));
  // neck, shoulders, a saree and a string of Hyderabad pearls
  const bust = new Group(); bust.position.y = 0.2; g.add(bust); bust.add(cyl(0.31, 0.38, 0.7, skin, 0, -1.12, -0.14, 32)); const sh = new Mesh(lathe([[0.36, -1.28], [0.5, -1.4], [0.86, -1.52], [1.16, -1.72], [1.3, -2.1], [1.32, -3]], 60), greenM); sh.scale.z = 0.66; sh.position.z = -0.12; bust.add(sh); const yoke = new Mesh(lathe([[0.3, -1.3], [0.52, -1.42], [0.72, -1.5]], 48), skin); yoke.scale.z = 0.7; yoke.position.set(0, 0.03, -0.1); bust.add(yoke);
  const cl = tex(256, 512, (c) => { c.fillStyle = '#e0066a'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#ffc23f'; c.fillRect(0, 0, 34, 512); c.fillStyle = '#b30050'; for (let i = 0; i < 5; i++) for (let j = 0; j < 11; j++) { c.beginPath(); c.arc(70 + i * 40, 24 + j * 46 + (i % 2) * 22, 8, 0, 7); c.fill(); } c.fillStyle = '#e0066a'; for (let j = 0; j < 16; j++) { c.beginPath(); c.arc(17, 16 + j * 32, 7, 0, 7); c.fill(); } });
  { const pos = [], uv = [], ix = [], n = 40, w = 16; for (let i = 0; i <= n; i++) { const u = i / n; for (let j = 0; j <= w; j++) { const k = j / w, a = lerp(-0.9, 1.1, u); const x = lerp(-0.95, 0.72, u) + k * 0.62, y = -2.55 + smooth(0, 0.82, u) * 1.05 + 0.2 * k * (0.4 - u) - 0.24 * smooth(0.35, 1, k) * smooth(0.5, 1, u), z = 0.78 * Math.cos(a * 0.62) - 0.12 - 0.55 * smooth(0.62, 1, u) + 0.03 * Math.sin(k * 26); pos.push(x, y, z); uv.push(k, u); if (i < n && j < w) { const q = i * (w + 1) + j; ix.push(q, q + 1, q + w + 1, q + 1, q + w + 2, q + w + 1); } } } const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); b.setIndex(ix); b.computeVertexNormals(); bust.add(new Mesh(b, std('#ffffff', 0.6, 0, { map: cl, side: DoubleSide }))); }
  const pr = []; for (const [r, d, s] of [[0.47, 0.1, 0.042], [0.56, 0.28, 0.05]]) for (let i = 0; i <= 34; i++) { const a = lerp(-0.15, Math.PI + 0.15, i / 34); pr.push({ p: [Math.cos(a) * r, -1.36 - Math.sin(a) * d, -0.06 + Math.sin(a) * (0.42 + d * 0.5)], s }); } bust.add(inst(new SphereGeometry(1, 14, 10), M.pearl, pr)); bust.add(ball(0.075, pinkM, 0, -1.72, 0.52, 16));
  // hands, with a wristful of lac bangles
  const hands = []; for (const s of [-1, 1]) { const h = new Group(); const palm = new Mesh(new CapsuleGeometry(0.15, 0.16, 8, 20), skin); palm.scale.set(1, 1, 0.55); h.add(palm); for (let i = 0; i < 4; i++) { const f = new Mesh(new CapsuleGeometry(0.048, 0.24 - Math.abs(i - 1.4) * 0.035, 6, 14), skin); f.position.set(-0.115 + i * 0.077, 0.33 - Math.abs(i - 1.4) * 0.025, 0.03); f.rotation.x = 0.28; h.add(f); const nl = ball(0.032, pinkM, -0.115 + i * 0.077, 0.44 - Math.abs(i - 1.4) * 0.04, 0.025, 10); nl.scale.set(0.8, 1.2, 0.5); nl.position.z = -0.0; h.add(nl); } const th = new Mesh(new CapsuleGeometry(0.052, 0.17, 6, 14), skin); th.position.set(s * -0.19, 0.08, 0.05); th.rotation.z = s * 0.7; h.add(th); const arm = cyl(0.115, 0.17, 1.3, skin, 0, -0.85, 0, 22); h.add(arm); const ct = ['#e0066a', '#ffc23f', '#0a7a63', '#ff8fb0', '#ffc23f', '#e0066a', '#0a7a63']; ct.forEach((c, i) => { const b = new Mesh(new TorusGeometry(0.152 + i * 0.003, 0.024, 10, 36), std(c, 0.22, c === '#ffc23f' ? 0.7 : 0.05)); b.rotation.x = Math.PI / 2 + (i % 2 ? 0.05 : -0.04); b.position.y = -0.34 - i * 0.054; h.add(b); }); g.add(h); hands.push([h, s]); }

  /* the painted face */
  const Q = ft.image.getContext('2d'); let drawn = '';
  function paint(m) {
    const [, lid, gx, gy, es, brow, slant, mo, mw, sm, blush, tears] = m, c = Q, U = RES / 1000; c.setTransform(U, 0, 0, U, 0, 0); c.fillStyle = SK; c.fillRect(0, 0, 1000, 1000);
    const soft = (x, y, r, col0, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col0 + a + ')'); q.addColorStop(1, col0 + '0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const s of [-1, 1]) { soft(500 + s * 215, 620, 150, 'rgba(224,60,80,', 0.1 + 0.2 * blush); soft(500 + s * 180, 440, 120, 'rgba(110,50,40,', 0.2); }
    // bindi
    c.fillStyle = '#c8102e'; c.beginPath(); c.arc(500, 292 - brow * 6, 21, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(494, 286 - brow * 6, 6, 0, 7); c.fill();
    for (const s of [-1, 1]) {
      const X = 500 + s * 178, Y = 452, W = 98 * es, Hh = 62 * es; c.save(); c.translate(X, Y); c.scale(s, 1);
      const open = clamp(1 - lid, 0, 1.06), closed = lid > 0.8, sq = smooth(0.35, 1, sm) * (closed ? 0 : 0.35);
      // brow
      const by = -104 - brow * 36, inn = -slant * 22; c.strokeStyle = '#241719'; c.lineWidth = 17; c.lineCap = 'round'; c.beginPath(); c.moveTo(-88, by + 20 + inn); c.quadraticCurveTo(-5, by - 24 + inn * 0.3, 104, by + 22); c.stroke();
      if (closed) { // laughing: the eye is an arch
        c.strokeStyle = '#1a1012'; c.lineWidth = 15; c.beginPath(); c.moveTo(-W * 0.92, 22); c.quadraticCurveTo(0, -48, W * 1.05, 16); c.stroke(); c.lineWidth = 9; for (const [a, b, d, e] of [[W * 0.86, 6, W * 1.18, -6], [W * 0.7, -8, W * 0.98, -30]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
      } else {
        const up = -Hh * open * 1.05, dn = Hh * (0.72 - sq * 0.9); const eye = () => { c.beginPath(); c.moveTo(-W, 12); c.bezierCurveTo(-W * 0.62, up * 1.15 + 6, W * 0.5, up * 1.32, W * 1.04, -4); c.bezierCurveTo(W * 0.62, dn * 1.12, -W * 0.5, dn * 1.22, -W, 12); c.closePath(); };
        c.fillStyle = '#fffaf6'; eye(); c.fill(); c.save(); eye(); c.clip(); const ix = gx * 30 * s, iy = gy * 20 + 2; const q = c.createRadialGradient(ix, iy + 10, 6, ix, iy, 52); q.addColorStop(0, '#6d3a1e'); q.addColorStop(0.75, '#3a1c10'); q.addColorStop(1, '#1c0d08'); c.fillStyle = q; c.beginPath(); c.arc(ix, iy, 51, 0, 7); c.fill(); c.fillStyle = '#0d0605'; c.beginPath(); c.arc(ix, iy, 25, 0, 7); c.fill(); const lit = smooth(-0.4, 0.4, m[0]); c.fillStyle = lit > 0.5 ? '#ffd3e6' : '#ffffff'; c.beginPath(); c.ellipse(ix + 17 * s, iy - 19, 14 + lit * 8, 11 + lit * 2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(ix - 16 * s, iy + 18, 6 + tears * 4, 0, 7); c.fill(); c.fillStyle = 'rgba(60,20,20,.22)'; c.beginPath(); c.moveTo(-W * 1.1, 14); c.bezierCurveTo(-W * 0.62, up * 1.15 + 24, W * 0.5, up * 1.32 + 24, W * 1.1, 6); c.lineTo(W * 1.1, -120); c.lineTo(-W * 1.1, -120); c.fill(); if (tears > 0.3) { c.fillStyle = `rgba(215,240,255,${0.75 * tears})`; c.beginPath(); c.ellipse(8, dn * 0.82, W * 0.75, 9, 0, 0, 7); c.fill(); } c.restore();
        c.strokeStyle = '#1a1012'; c.lineWidth = 13; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-W - 2, 14); c.bezierCurveTo(-W * 0.62, up * 1.15 + 4, W * 0.5, up * 1.32 - 2, W * 1.04, -4); c.lineTo(W * 1.24, -18); c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(W * 1.0, 0); c.bezierCurveTo(W * 0.62, dn * 1.12, -W * 0.5, dn * 1.22, -W, 12); c.stroke(); c.strokeStyle = 'rgba(70,30,25,.5)'; c.lineWidth = 6; c.beginPath(); c.moveTo(-W * 0.8, up * 0.8 - 16); c.bezierCurveTo(-W * 0.4, up * 1.2 - 24, W * 0.5, up * 1.35 - 22, W * 0.95, -34); c.stroke();
      }
      if (sm > 0.4) { c.strokeStyle = `rgba(110,50,40,${0.4 * sm})`; c.lineWidth = 6; c.beginPath(); c.moveTo(W * 1.12, 26); c.lineTo(W * 1.4, 36); c.moveTo(W * 1.14, 8); c.lineTo(W * 1.44, 6); c.stroke(); }
      if (tears > 0.4) { const k = (tears - 0.4) / 0.6; c.fillStyle = 'rgba(214,240,255,.8)'; c.beginPath(); const ty = 52 + k * 96, tx = W * 0.62; c.moveTo(tx, ty - 34); c.bezierCurveTo(tx + 20, ty - 4, tx + 18, ty + 18, tx, ty + 18); c.bezierCurveTo(tx - 18, ty + 18, tx - 20, ty - 4, tx, ty - 34); c.fill(); c.strokeStyle = 'rgba(214,240,255,.35)'; c.lineWidth = 9; c.beginPath(); c.moveTo(tx, 40); c.lineTo(tx, ty - 10); c.stroke(); }
      c.restore();
    }
    // mouth
    const mx = 500, my = 742, w = 104 * mw, lift = sm * 34, lipT = '#a8324a', lipB = '#c04a5e'; const op = mo * 118;
    if (op < 9) { c.strokeStyle = '#8d2f42'; c.lineCap = 'round'; c.lineWidth = 26; c.beginPath(); c.moveTo(mx - w * 0.8, my - lift * 0.8); c.quadraticCurveTo(mx, my + lift * 1.2 + 4, mx + w * 0.8, my - lift * 0.8); c.stroke(); c.strokeStyle = lipB; c.lineWidth = 16; c.beginPath(); c.moveTo(mx - w * 0.6, my + 6 - lift * 0.4); c.quadraticCurveTo(mx, my + lift * 1.2 + 16, mx + w * 0.6, my + 6 - lift * 0.4); c.stroke(); c.strokeStyle = '#5e1626'; c.lineWidth = 5; c.beginPath(); c.moveTo(mx - w * 0.86, my - lift * 0.86); c.quadraticCurveTo(mx, my + lift * 1.1 + 2, mx + w * 0.86, my - lift * 0.86); c.stroke(); }
    else { const L = mx - w, Rr = mx + w, yc = my - lift, top = my - 24 - (1 - sm) * op * 0.36 + sm * 12, bot = my + op * (0.62 + sm * 0.12); const shape = () => { c.beginPath(); c.moveTo(L, yc); c.bezierCurveTo(L + w * 0.45, top - 4, Rr - w * 0.45, top - 4, Rr, yc); c.bezierCurveTo(Rr - w * 0.12, bot + 14, L + w * 0.12, bot + 14, L, yc); c.closePath(); }; c.lineJoin = 'round'; c.strokeStyle = lipB; c.lineWidth = 26; shape(); c.stroke(); c.save(); c.beginPath(); c.rect(0, 0, 1000, (yc + top) / 2 + 14); c.clip(); c.strokeStyle = lipT; shape(); c.stroke(); c.restore(); c.fillStyle = '#4a0d1a'; shape(); c.fill(); c.save(); shape(); c.clip(); c.fillStyle = '#e0637a'; c.beginPath(); c.ellipse(mx, bot + 6, w * 0.62, op * 0.34, 0, 0, 7); c.fill(); c.fillStyle = '#fffdf8'; c.beginPath(); c.moveTo(L, yc - 40); c.lineTo(Rr, yc - 40); c.lineTo(Rr, yc + 6); c.quadraticCurveTo(mx, top + 16 + op * 0.3 + sm * 22, L, yc + 6); c.fill(); c.restore(); }
    if (sm > 0.3) { c.strokeStyle = `rgba(120,55,42,${0.5 * sm})`; c.lineWidth = 7; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(mx + s * (w + 34), my - lift - 44); c.quadraticCurveTo(mx + s * (w + 58), my - lift, mx + s * (w + 30), my - lift + 34); c.stroke(); } }
    ft.needsUpdate = true;
  }

  const pinkL = new DirectionalLight('#ff5c9d', 0); pinkL.position.set(0.5, 4, 5); g.add(pinkL); shade(g);
  let s = null, yaw = null; const POS = { rail: [0, 0.02], tourist: [0.72, 0.12], phone: [-0.42, -0.5] };
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.7, sun: [2.5, 4.5, 5], cast: 3.2, envI: 0.7,
    fit(camera, aspect, v) { v.asp = aspect; yaw = yaw || [...POS[el.dataset.cam || 'rail']]; view(camera, aspect); },
    update(t, dt, v, still) {
      const go = +el.dataset.s || 0; if (s === null || still) s = go; else s = ease(s, go, dt, 9); if (Math.abs(s - go) < 0.004) s = go;
      const m = moodAt(s), blink = !still && m[1] < 0.5 && (t % 3.7) < 0.13; if (blink) m[1] = 0.79; const sig = m.map((x) => x.toFixed(2)).join() + LEDsig(); if (sig !== drawn) { drawn = sig; paint(m); }
      const k = smooth(-0.35, 0.5, s); v.hemi.intensity = lerp(0.95, 0.6, k); v.key.intensity = lerp(1.5, 0.75, k); pinkL.intensity = 1.15 * k; const laugh = still ? 0 : smooth(4.8, 6, s) * smooth(7.8, 6.6, s), sway = still ? 0 : Math.sin(t * 0.9) * 0.02;
      head.rotation.set(m[13] + laugh * Math.sin(t * 13) * 0.025, m[14] + sway, m[15]); head.position.y = 0.12 + laugh * Math.sin(t * 13) * 0.025; drops.forEach((d, i) => { d.rotation.z = -m[15] + (still ? 0 : Math.sin(t * 2.6 + i) * (0.05 + laugh * 0.2)); d.rotation.x = -m[13]; });
      // 0 out of frame, 1 on the cheeks, beyond 1 folded under the chin
      const h = m[12]; hands.forEach(([q, side]) => { const a = clamp(h, 0, 1), b = clamp((h - 1) / 0.6, 0, 1); q.position.set(side * lerp(lerp(0.95, 0.74, a), 0.13, b), lerp(lerp(-2.6, -0.5, a), -1.2, b), lerp(lerp(0.9, 0.74, a), 1.0, b)); q.rotation.set(lerp(-0.35, -0.1, a), side * lerp(0.2, lerp(-0.75, -1.35, b), a), side * lerp(-0.05, lerp(0.34, 0.12, b), a)); q.position.y += laugh * Math.sin(t * 13) * 0.02; });
      const w = POS[el.dataset.cam || 'rail']; yaw = yaw || [...w]; for (let i = 0; i < 2; i++) yaw[i] = still ? w[i] : ease(yaw[i], w[i], dt, 5); view(v.camera, v.asp || v.aspect); v.camera.updateProjectionMatrix();
      if (s !== go) v.key.shadow.needsUpdate = true; return s !== go || Math.abs(yaw[0] - w[0]) > 0.003;
    },
  };
  function LEDsig() { return ''; }
  function view(camera, aspect) { camera.fov = 24; const tan = Math.tan(MathUtils.degToRad(12)), d = Math.max(1.72 / tan, 1.45 / (tan * aspect)); const [a, e] = yaw; camera.position.set(Math.sin(a) * d * Math.cos(e), -0.2 + Math.sin(e) * d, Math.cos(a) * d * Math.cos(e)); camera.lookAt(0, -0.26, 0); }
}
