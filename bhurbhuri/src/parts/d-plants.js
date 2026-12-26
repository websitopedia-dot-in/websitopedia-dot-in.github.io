/* ---------- plants ---------- */

const uTime = { value: 0 };
// leaves and roots are lit the same from both sides
const oneSided = (f) => f.replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
class Plant {
  constructor(seed = 1, far = false) { this.far = far; this.R = rng(seed); this.p = []; this.n = []; this.c = []; this.i = []; }
  v(x, y, z, c, k = 1, up = 0.7) {
    this.p.push(x, y, z); const l = Math.hypot(x, z) || 1, a = x / l * 0.6, b = z / l * 0.6, m = Math.hypot(a, up, b);
    this.n.push(a / m, up / m, b / m); this.c.push(c.r * k, c.g * k, c.b * k); return this.p.length / 3 - 1;
  }
  // a long blade: leaves (x,y,z) towards angle a, rises, then bends over
  blade(x, y, z, a, L, w, rise, droop, c0, c1, S = 5, twist = 0.6) {
    if (this.far) S = 2;
    const dx = Math.cos(a), dz = Math.sin(a); let q = -1;
    for (let s = 0; s <= S; s++) {
      const t = s / S, h = y + L * (rise * t - droop * t * t), r = L * t * (1.05 - 0.35 * rise * (1 - t)), k = w * Math.sin(Math.PI * (0.16 + 0.82 * t)) * (s === S ? 0.1 : 1), tw = twist * t, px = -dz * Math.cos(tw), pz = dx * Math.cos(tw), py = Math.sin(tw), c = c0.clone().lerp(c1, t);
      const A = this.v(x + dx * r - px * k, h - py * k, z + dz * r - pz * k, c, 0.86), M = this.v(x + dx * r, h - k * 0.22, z + dz * r, c, 1.08), C = this.v(x + dx * r + px * k, h + py * k, z + dz * r + pz * k, c, 0.96);
      if (q >= 0) this.i.push(q, q + 1, A, q + 1, M, A, q + 1, q + 2, M, q + 2, C, M); q = A;
    }
    return this;
  }
  stem(pts, r0, r1, c0, c1) {
    let q = -1; pts.forEach(([x, y, z], k) => { const t = k / (pts.length - 1), r = lerp(r0, r1, t), c = c0.clone().lerp(c1, t), b = this.p.length / 3; for (let s = 0; s < 4; s++) { const g = s * 1.571; this.p.push(x + Math.cos(g) * r, y, z + Math.sin(g) * r); this.n.push(Math.cos(g) * 0.9, 0.3, Math.sin(g) * 0.9); this.c.push(c.r, c.g, c.b); } if (q >= 0) for (let s = 0; s < 4; s++) { const n = (s + 1) % 4; this.i.push(q + s, b + s, q + n, q + n, b + s, b + n); } q = b; });
    return this;
  }
  // a solid grain, bud, pod or cob: from a to b, thickest r
  grain(a, b, r, c, k = 1, S = 5, rings = 4) {
    if (this.far) { S = 4; rings = 2; }
    const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), X = V(0.31, 0.2, 0.93).cross(d).normalize(), Z = d.clone().normalize().cross(X); let q = -1;
    for (let i = 0; i <= rings; i++) { const t = i / rings, e = r * Math.pow(Math.sin(Math.PI * (0.06 + t * 0.88)), 0.8), base = this.p.length / 3; for (let s = 0; s < S; s++) { const g = s / S * 6.283, ca = Math.cos(g), sa = Math.sin(g), nx = X.x * ca + Z.x * sa, ny = X.y * ca + Z.y * sa, nz = X.z * ca + Z.z * sa; this.p.push(a[0] + d.x * t + nx * e, a[1] + d.y * t + ny * e, a[2] + d.z * t + nz * e); this.n.push(nx, ny + 0.25, nz); const m = k * (0.82 + 0.25 * t); this.c.push(c.r * m, c.g * m, c.b * m); } if (q >= 0) for (let s = 0; s < S; s++) { const n = (s + 1) % S; this.i.push(q + s, q + n, base + s, q + n, base + n, base + s); } q = base; }
    return this;
  }
  // an open flower with n petals facing n = [x,y,z]
  flower(x, y, z, r, n, c, eye, tilt = [0, 1, 0]) {
    const Nn = V(...tilt).normalize(), X = V(0.3, 0.1, 0.95).cross(Nn).normalize(), Z = Nn.clone().cross(X), at = (a, q, up) => [x + (X.x * Math.cos(a) + Z.x * Math.sin(a)) * q + Nn.x * up, y + (X.y * Math.cos(a) + Z.y * Math.sin(a)) * q + Nn.y * up, z + (X.z * Math.cos(a) + Z.z * Math.sin(a)) * q + Nn.z * up];
    const m = this.v(x, y, z, eye, 1, 2);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 2.5 / n, A = this.v(...at(a - w, r * 0.72, r * 0.2), c, 0.86, 2), T = this.v(...at(a, r, r * 0.26), c, 1.08, 2), C = this.v(...at(a + w, r * 0.72, r * 0.2), c, 0.95, 2); this.i.push(m, A, T, m, T, C); }
    return this;
  }
  done() { const g = new BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), 3)); g.setIndex(this.i); return g; }
}
const G = { leaf: col('#4f9a3a'), leaf2: col('#86b94d'), dark: col('#2f7a3b'), gold: col('#e6b045'), gold2: col('#ffd573'), straw: col('#cfae5e'), green: col('#6fae45') };

/* far = the light version for the 64 small fields */
const SPECIES = {
  wheat: { h: 0.92, gap: [0.212, 0.115], root: { kind: 'fine', n: 9, spread: 0.55, r: 0.0052, twigs: 5, twigL: 0.13 },
    make(p, far) {
      for (let i = 0; i < (far ? 5 : 7); i++) {
        const a = i * 2.4, r = (far ? 0.03 : 0.012) + p.R() * (far ? 0.06 : 0.022), x = Math.cos(a) * r, z = Math.sin(a) * r, lean = 0.05 + p.R() * 0.05, h = 0.72 + p.R() * 0.12, tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, w = far ? 1.7 : 1;
        p.stem([[x, 0, z], [lerp(x, tx, 0.35), h * 0.5, lerp(z, tz, 0.35)], [tx, h, tz]], 0.0042 * w, 0.0026 * w, G.green, G.gold);
        for (let k = 0; k < (far ? 1 : 3); k++) p.blade(lerp(x, tx, k * 0.25), h * (0.06 + k * 0.22 + p.R() * 0.17), lerp(z, tz, k * 0.25), a + k * 2.2 + p.R(), 0.24 + p.R() * 0.12, 0.0085 * w, 1.15, 1.0, G.leaf, k > 1 ? G.gold : G.leaf2, far ? 3 : 6);
        const e = [Math.cos(a) * 0.022, 0.1, Math.sin(a) * 0.022], n = far ? 1 : 9;
        if (far) p.grain([tx, h, tz], [tx + e[0], h + 0.12, tz + e[2]], 0.0145, G.gold2, 1, 4, 3);
        else for (let k = 0; k < n; k++) { const t = k / n, s = k % 2 ? 1 : -1, cx = tx + e[0] * t, cy = h + e[1] * t, cz = tz + e[2] * t, ox = -Math.sin(a) * 0.0075 * s, oz = Math.cos(a) * 0.0075 * s; p.grain([cx + ox * 0.4, cy, cz + oz * 0.4], [cx + ox * 1.7, cy + 0.024, cz + oz * 1.7], 0.0068, G.gold2, 0.92 + p.R() * 0.16, 4, 3); if (k % 2 === 0 || k > 5) p.stem([[cx + ox * 1.5, cy + 0.02, cz + oz * 1.5], [cx + ox * 4, cy + 0.085, cz + oz * 4]], 0.0009, 0.0004, G.gold2, G.gold2); }
      }
    } },
  chickpea: { h: 0.45, gap: [0.3, 0.2], root: { kind: 'tap', n: 13, r: 0.0105, side: 0.3, knots: true },
    make(p, far) { const stems = far ? 4 : 8; for (let i = 0; i < stems; i++) { const a = i * 2.4, sp = 0.1 + p.R() * 0.05, h = 0.3 + p.R() * 0.12, x = Math.cos(a) * sp, z = Math.sin(a) * sp; p.stem([[0, 0, 0], [x * 0.5, h * 0.5, z * 0.5], [x, h, z]], 0.004, 0.002, G.dark, G.leaf);
      const fr = far ? 3 : 7; for (let k = 0; k < fr; k++) { const t = 0.2 + k / fr * 0.8, bx = x * t, by = h * t, bz = z * t, b = a + k * 2.1, L = 0.075; for (let j = 0; j < (far ? 1 : 6); j++) { const q = (j + 1) / 6, s = j % 2 ? 1 : -1; if (far) p.blade(bx, by, bz, b, 0.09, 0.03, 0.5, 0.4, G.dark, G.leaf2, 2); else p.blade(bx + Math.cos(b) * L * q, by + 0.02 * q, bz + Math.sin(b) * L * q, b + s * 1.1, 0.026, 0.008, 0.5, 0.4, G.dark, G.leaf2, 2, 0); }
        if (!far && k % 3 === 1) { const o = [bx + Math.cos(b + 1) * 0.03, by + 0.015, bz + Math.sin(b + 1) * 0.03]; if (i % 2) p.grain(o, [o[0] + 0.004, o[1] - 0.032, o[2]], 0.0115, col('#a9cf6b'), 1, 6, 4); else p.flower(...o, 0.017, 5, col('#d987c4'), col('#8d3f86'), [Math.cos(b + 1), 0.4, Math.sin(b + 1)]); } } } } },
  lentil: { h: 0.36, gap: [0.24, 0.15], root: { kind: 'tap', n: 14, r: 0.0075, side: 0.2, knots: true },
    make(p, far) { const stems = far ? 4 : 9; for (let i = 0; i < stems; i++) { const a = i * 2.4, sp = 0.09 + p.R() * 0.05, h = 0.22 + p.R() * 0.13, x = Math.cos(a) * sp, z = Math.sin(a) * sp; p.stem([[0, 0, 0], [x * 0.6, h * 0.5, z * 0.6], [x, h, z]], 0.003, 0.0014, G.leaf, G.leaf2);
      const fr = far ? 3 : 7; for (let k = 0; k < fr; k++) { const t = 0.18 + k / fr * 0.82, bx = x * t, by = h * t, bz = z * t, b = a + k * 2.4; for (let j = 0; j < (far ? 1 : 5); j++) { const q = (j + 1) / 5 * 0.06, s = j % 2 ? 1 : -1; p.blade(bx + Math.cos(b) * q, by + q * 0.3, bz + Math.sin(b) * q, b + s, far ? 0.08 : 0.024, far ? 0.022 : 0.0042, 0.6, 0.3, col('#7fae62'), col('#a9cb7e'), 2, 0); }
        if (!far && k % 3 === 2) { const o = [bx + Math.cos(b + 2) * 0.02, by, bz + Math.sin(b + 2) * 0.02]; if (i % 3) p.grain(o, [o[0], o[1] - 0.018, o[2] + 0.004], 0.0075, col('#c5b46a'), 1, 5, 3); else p.flower(...o, 0.01, 4, col('#ece6ff'), col('#8f86d6'), [Math.cos(b), 0.5, Math.sin(b)]); } } } } },
  mustard: { h: 1.3, gap: [0.34, 0.24], root: { kind: 'tap', n: 16, r: 0.0125, side: 0.27 },
    make(p, far) { p.stem([[0, 0, 0], [0.01, 0.5, 0], [0, 1.12, 0.01]], 0.008, 0.004, G.dark, G.leaf2); for (let i = 0; i < (far ? 4 : 9); i++) p.blade(0, 0.05 + i * (far ? 0.13 : 0.06), 0, i * 2.4, 0.27 - i * 0.012, 0.042, 0.8, 0.95, G.dark, G.leaf, far ? 3 : 5, 0.3);
      const tops = [[0, 1.12, 0.01]]; for (let i = 0; i < (far ? 4 : 8); i++) { const a = i * 2.4 + 0.5, h0 = 0.45 + i * 0.06, r = 0.13 + p.R() * 0.06, e = [Math.cos(a) * r, h0 + 0.38 + p.R() * 0.1, Math.sin(a) * r]; p.stem([[0, h0, 0], [e[0] * 0.75, h0 + 0.16, e[2] * 0.75], e], 0.004, 0.0024, G.leaf, G.leaf2); tops.push(e); }
      const Y = col('#ffd813'), Y2 = col('#f0b400'); tops.forEach((t) => { if (far) { for (let k = 0; k < 4; k++) p.flower(t[0] + Math.cos(k * 2.4) * 0.05, t[1] - 0.04 + k * 0.03, t[2] + Math.sin(k * 2.4) * 0.05, 0.062, 4, Y, Y2, [Math.cos(k * 2.4) * 0.7, 1, Math.sin(k * 2.4) * 0.7]); return; } for (let k = 0; k < 15; k++) { const a = k * 2.4, y = t[1] - 0.05 + k * 0.0085, r = 0.036 - k * 0.0012; p.flower(t[0] + Math.cos(a) * r, y, t[2] + Math.sin(a) * r, 0.0195, 4, Y, Y2, [Math.cos(a), 0.9, Math.sin(a)]); } for (let k = 0; k < 5; k++) { const a = k * 1.9, y = t[1] - 0.1 - k * 0.03; p.stem([[t[0] * 0.97, y, t[2] * 0.97], [t[0] * 0.97 + Math.cos(a) * 0.04, y + 0.045, t[2] * 0.97 + Math.sin(a) * 0.04]], 0.0032, 0.0012, G.leaf2, G.leaf2); } }); } },
  linseed: { h: 0.66, gap: [0.24, 0.09], root: { kind: 'tap', n: 18, r: 0.007, side: 0.17 },
    make(p, far) { const F = col('#3558e0'), F2 = col('#dfe7ff'); for (let i = 0; i < (far ? 3 : 5); i++) { const a = i * 2.4, r = 0.012 + p.R() * 0.02, h = 0.46 + p.R() * 0.1, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = x * 3, tz = z * 3; p.stem([[x, 0, z], [lerp(x, tx, 0.5), h * 0.6, lerp(z, tz, 0.5)], [tx, h, tz]], 0.0028, 0.0018, G.leaf, G.leaf2);
      for (let k = 0; k < (far ? 3 : 16); k++) { const t = 0.05 + k / 16 * 0.85, b = k * 2.4; p.blade(lerp(x, tx, t), h * t * (far ? 5 : 1), lerp(z, tz, t), b, far ? 0.08 : 0.042, far ? 0.014 : 0.0036, 1.0, 0.2, col('#5d9c5a'), col('#8cbf76'), 2, 0); }
      for (let k = 0; k < (far ? 2 : 5); k++) { const b = k * 1.257 + i, e = [tx + Math.cos(b) * 0.05, h + 0.05 + p.R() * 0.05, tz + Math.sin(b) * 0.05]; p.stem([[tx, h - 0.03, tz], e], 0.0016, 0.001, G.leaf2, G.leaf2); if (k % 4 === 3) p.grain(e, [e[0], e[1] + 0.02, e[2]], 0.0085, col('#c9b46a'), 1, 5, 3); else p.flower(...e, far ? 0.045 : 0.023, 5, F, F2, [Math.cos(b) * 0.5, 1, Math.sin(b) * 0.5]); } } } },
  kodo: { h: 0.62, gap: [0.24, 0.13], root: { kind: 'fine', n: 11, spread: 1.0, r: 0.0046, twigs: 4, twigL: 0.07 },
    make(p, far) { const w = far ? 2.4 : 1; for (let i = 0; i < (far ? 4 : 10); i++) { const a = i * 2.4, h = 0.36 + p.R() * 0.12, r = 0.02 + p.R() * 0.02, x = Math.cos(a) * r, z = Math.sin(a) * r, tx = Math.cos(a) * (0.08 + p.R() * 0.05), tz = Math.sin(a) * (0.08 + p.R() * 0.05); p.stem([[x, 0, z], [lerp(x, tx, 0.4), h * 0.55, lerp(z, tz, 0.4)], [tx, h, tz]], 0.0036 * w, 0.0022 * w, col('#8a6b8f'), G.green); p.blade(x, 0.02, z, a + 0.7, 0.36, 0.0085 * w, 1.1, 0.95, G.leaf, G.leaf2, far ? 3 : 6); if (!far) p.blade(tx * 0.6, h * 0.55, tz * 0.6, a - 1, 0.24, 0.0075, 1.0, 1.0, G.leaf, G.leaf2, 5);
      for (let j = 0; j < (far ? 1 : 3); j++) { const b = a + (j - 1) * 0.75, L = 0.085, y0 = h + j * 0.018; if (far) { p.grain([tx, h, tz], [tx + Math.cos(b) * 0.05, h + 0.1, tz + Math.sin(b) * 0.05], 0.017, col('#b9743f'), 1, 3, 2); continue; } for (let k = 0; k < 9; k++) { const t = k / 9, cx = tx + Math.cos(b) * L * t, cy = y0 + 0.075 * t - 0.035 * t * t, cz = tz + Math.sin(b) * L * t, s = k % 2 ? 1 : -1; p.grain([cx, cy, cz], [cx - Math.sin(b) * 0.007 * s, cy + 0.008, cz + Math.cos(b) * 0.007 * s], 0.0056, k % 3 ? col('#a8683a') : col('#c58c4e'), 1, 4, 2); } } } } },
  paddy: { h: 0.95, gap: [0.24, 0.17], root: { kind: 'fine', n: 14, spread: 0.85, r: 0.005, twigs: 4, twigL: 0.1 },
    make(p, far) { const w = far ? 2.4 : 1; for (let i = 0; i < (far ? 5 : 10); i++) { const a = i * 2.4, r = 0.01 + p.R() * 0.025, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.62 + p.R() * 0.1; p.blade(x, 0, z, a, 0.8 + p.R() * 0.15, 0.0095 * w, 1.25, 0.55, G.leaf, G.leaf2, far ? 3 : 7, 0.4); const tx = x + Math.cos(a + 0.5) * 0.06, tz = z + Math.sin(a + 0.5) * 0.06; p.stem([[x, 0, z], [tx, h, tz]], 0.0034 * w, 0.002 * w, G.green, G.leaf2);
      const sp = far ? 1 : 3; for (let j = 0; j < sp; j++) { const b = a + 0.5 + (j - 1) * 0.3, L = 0.17 + j * 0.015; const n = far ? 3 : 11; for (let k = 0; k < n; k++) { const t = (k + 1) / n, cx = tx + Math.cos(b) * L * t, cy = h + 0.13 * t - 0.24 * t * t, cz = tz + Math.sin(b) * L * t; p.grain([cx, cy, cz], [cx + Math.cos(b) * 0.004, cy - (far ? 0.05 : 0.02), cz + Math.sin(b) * 0.004], far ? 0.018 : 0.0056, G.gold2, 0.9 + p.R() * 0.15, 4, 3); } } } } },
  maize: { h: 1.85, gap: [0.52, 0.3], root: { kind: 'fine', n: 16, spread: 0.95, r: 0.0082, twigs: 7, twigL: 0.18 },
    make(p, far) { p.stem([[0, 0, 0], [0.005, 0.8, 0], [0, 1.6, 0]], 0.0155, 0.007, G.leaf, G.leaf2); for (let i = 0; i < (far ? 6 : 11); i++) { const a = (i % 2) * 3.14 + 0.6 + (p.R() - 0.5) * 0.7; p.blade(0, 0.18 + i * (far ? 0.23 : 0.125), 0, a, 0.56 - Math.abs(i - 4.5) * 0.03, 0.038, 1.0, 1.05, G.dark, G.leaf2, far ? 3 : 8, 0.5); }
      for (let i = 0; i < 8; i++) { const a = i * 0.785; p.stem([[0, 1.58, 0], [Math.cos(a) * 0.05, 1.74, Math.sin(a) * 0.05], [Math.cos(a) * 0.1, 1.78 + (i % 2) * 0.04, Math.sin(a) * 0.1]], 0.004, 0.0024, G.gold, G.gold2); }
      for (const [s, y] of [[1, 0.78], [-1, 0.94]]) { p.grain([0.018 * s, y, 0.012], [0.075 * s, y + 0.23, 0.05], 0.031, col('#a9cc62'), 1, 8, 6); p.grain([0.055 * s, y + 0.13, 0.034], [0.083 * s, y + 0.262, 0.055], 0.0235, col('#f6b71d'), 1, 9, 6); for (let k = 0; k < 4; k++) p.stem([[0.08 * s, y + 0.255, 0.053], [0.1 * s + (k - 1.5) * 0.012, y + 0.29 - k * 0.01, 0.07]], 0.002, 0.001, col('#8d4a2a'), col('#c07a48')); } } },
};
const geoOf = {}; const plantGeo = (k, far) => (geoOf[k + (far ? 1 : 0)] ||= (() => { const p = new Plant(k.length * 7 + 3, far); SPECIES[k].make(p, far); return p.done(); })());

// plants that lean in the wind and grow by one number
function plantMat(up, size = { value: 1 }) {
  const m = std('#ffffff', 0.72, 0, { vertexColors: true, side: DoubleSide, emissive: '#3a2f10', emissiveIntensity: 0.35 });
  const patch = (s) => { s.uniforms.uTime = uTime; s.uniforms.uUp = up; s.uniforms.uSize = size; s.vertexShader = `uniform float uTime, uUp, uSize;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position * uSize;
    { float ph = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7, k = clamp(uUp * 1.5 - fract(ph * 3.7) * 0.5, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); transformed.xz *= mix(0.25, 1.0, k); transformed.y *= k;
      float hh = transformed.y; transformed.xz += vec2(sin(uTime * 1.5 + ph), cos(uTime * 1.15 + ph * 1.3)) * 0.03 * hh * hh; if (k < 0.002) transformed = vec3(0.0, -0.3, 0.0); }`); s.fragmentShader = oneSided(s.fragmentShader); };
  m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'plant'; return m;
}
