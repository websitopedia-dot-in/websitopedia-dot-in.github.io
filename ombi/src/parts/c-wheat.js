/* ---------- wheat: one grain, one ear, one plant ---------- */
function grainGeo(a = 12, b = 9) { const g = new SphereGeometry(1, a, b); return warp(g, (x, y, z) => { const t = 1 - Math.pow(Math.abs(x), 3) * 0.12, cr = z > 0 ? 0.34 * Math.exp(-(y * y) / 0.05) * (1 - x * x) : 0; return [x * 1, y * 0.48 * t, (z - cr) * 0.44 * t]; }); }

// a pointed husk, base at 0, along +y
const huskGeo = (a, b) => { const g = new SphereGeometry(1, a, b); return warp(g, (x, y, z) => { const t = (y + 1) / 2, w = Math.pow(Math.sin(PI * Math.pow(clamp(t, 0.0001, 0.9999), 0.72)), 0.85) * (1 - t * 0.12), l = Math.hypot(x, z) || 1; return [x / l * w * 0.3 * (l > 0.001 ? 1 : 0), t, z / l * w * 0.23 * (l > 0.001 ? 1 : 0)]; }); };

/* An ear of wheat along +y, `len` long. Bread wheat is looser; durum is dense with long dark awns. */
function earGeo({ nodes = 18, len = 2.4, awn = 1, durum = false, a = 9, b = 7, bend = 0.25, base = '#e3a63f', tip = '#f3cf78', beard = '#eec06a', aw = 3, seed = 5 } = {}) {
  const R = rng(seed), parts = [], H = huskGeo(a, b), B = col(base), T = col(tip), gap = len / nodes; parts.push(paint(at(new CylinderGeometry(0.018 * len, 0.03 * len, len, 6, 6), 0, len / 2 - 0.02, 0), '#c98f35'));
  for (let i = 0; i < nodes; i++) {
    const t = i / (nodes - 1), y = i * gap, side = i % 2 ? 1 : -1, s = gap * (durum ? 3.1 : 3.25) * (0.72 + 0.42 * Math.sin(PI * clamp(t * 0.82 + 0.16, 0, 1))), wide = durum ? 0.95 : 0.78;
    for (const f of i === nodes - 1 ? [0] : [-1, 1, 0]) {
      const out = side * (f ? 0.36 : 0.5) * (durum ? 0.78 : 1), sw = f * 0.4 + (R() - 0.5) * 0.08, sx = side * (f ? 0.1 : 0.17) * s * 0.62, sz = f * 0.13 * s; const rx = sw, rz = -out + (R() - 0.5) * 0.06;
      const h = paint(H.clone(), '#ffffff', (x, q, z) => 1), cc = h.attributes.color, pp = h.attributes.position, m = 0.9 + R() * 0.16; for (let v = 0; v < cc.count; v++) { const q = pp.getY(v), k = B.clone().lerp(T, smooth(0.1, 0.95, q)).multiplyScalar(m * (0.62 + 0.42 * smooth(0, 0.35, q))); cc.setXYZ(v, k.r, k.g, k.b); }
      parts.push(at(h, sx, y, sz, rx, 0, rz, [s * wide, s, s * wide]));
      if (awn && (f || R() < 0.75)) { const l = awn * len * (0.36 + R() * 0.12) * (0.7 + 0.45 * t), g = new CylinderGeometry(0.0012 * len, 0.0052 * len, l, aw, 4, true); g.translate(0, l / 2, 0); warp(g, (x, yy, z) => [x - side * 0.07 * l * Math.pow(yy / l, 2), yy, z]); paint(g, beard, (x, yy) => 0.8 + 0.35 * yy / l); tmp.position.set(0, s * 0.93, 0); const e = at(g, 0, s * 0.93, 0, f * 0.1, 0, side * 0.16); parts.push(at(e, sx, y, sz, rx * 0.75, 0, rz * 0.72)); }
    }
  }
  const g = join(parts); return bend ? bent(g, bend / len) : g;
}
// lean the whole thing over, more towards the tip
function bent(g, k) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.max(0, y) * k, r = 1 / k, c = Math.cos(a), s = Math.sin(a); p.setXY(i, r - (r - x) * c, y > 0 ? (r - x) * s : y); const nx = n.getX(i), ny = n.getY(i); n.setXY(i, nx * c + ny * s, -nx * s + ny * c); } return g; }
const earMat = () => std('#ffffff', 0.55, 0, { vertexColors: true, envMapIntensity: 0.9 });

// a long leaf that rises and hangs over
function leafGeo(l, w, droop, seg = 7) { const p = [], ix = []; for (let i = 0; i <= seg; i++) { const t = i / seg, a = t * droop, x = l * (Math.sin(a) / droop * 0.9), y = l * (droop > 0.01 ? (1 - Math.cos(a)) / -droop + t * 0.95 : t), q = w * Math.sin(PI * Math.pow(clamp(t * 0.94 + 0.06, 0, 1), 0.6)); p.push(x, y, -q, x, y + q * 0.25, 0, x, y, q); if (i < seg) { const b = i * 3; ix.push(b, b + 1, b + 3, b + 3, b + 1, b + 4, b + 1, b + 2, b + 4, b + 4, b + 2, b + 5); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
