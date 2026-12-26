/* ---------- roots and worms, drawn on the two cut faces ---------- */

const faceOff = (w, u, y) => (relief(u * 2.2 + w, (y + H / 2) * 2.2) - 0.5) * 0.05 * smooth(0, 0.08, w / 2 - Math.abs(u)) * smooth(0, 0.06, H / 2 - Math.abs(y + H / 2));
// a point on a face: u along it, y down, o out of it
const onFace = (f, u, y, o) => (f === 'front' ? V(u, y, FZ + o) : V(FX + o, y, -u));

/* Tubes that share one mesh. aT says when each point appears (0 to 1). */
class Threads {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; }
  // pts: [u, y, t]; r0 to r1 thickness; bury: 0 lies on the face, 1 half inside
  tube(f, pts, r0, r1, c0, c1, bury = 0.3) {
    const w = f === 'front' ? W : D, S = 5, m = pts.length; let q = -1;
    for (let k = 0; k < m; k++) {
      const [u, y, t] = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(m - 1, k + 1)], e = k / (m - 1);
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const r = lerp(r0, r1, e), o = faceOff(w, u, y) + r * (0.6 - bury), base = this.p.length / 3, c = c0.clone().lerp(c1, e);
      for (let s = 0; s < S; s++) {
        const g = s / S * 6.283, ca = Math.cos(g), sa = Math.sin(g), P = onFace(f, u - ty * ca * r, y + tx * ca * r, o + sa * r), Nn = onFace(f, -ty * ca, tx * ca, sa).sub(onFace(f, 0, 0, 0));
        this.p.push(P.x, P.y, P.z); this.n.push(Nn.x, Nn.y, Nn.z); this.c.push(c.r, c.g, c.b); this.t.push(t);
      }
      if (q >= 0) for (let s = 0; s < S; s++) { const n = (s + 1) % S; f === 'front' ? this.i.push(q + s, base + s, q + n, q + n, base + s, base + n) : this.i.push(q + s, q + n, base + s, q + n, base + n, base + s); }
      q = base;
    }
  }
  knot(f, u, y, r, t, c) {
    const w = f === 'front' ? W : D, g = KNOT, o = faceOff(w, u, y) + r * 0.6, C = onFace(f, u, y, o), b = this.p.length / 3, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { this.p.push(C.x + p.getX(i) * r, C.y + p.getY(i) * r, C.z + p.getZ(i) * r); this.n.push(p.getX(i), p.getY(i), p.getZ(i)); this.c.push(c.r, c.g, c.b); this.t.push(t); }
    for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i));
  }
  done(mat) {
    const g = new BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aT', this.t, 1]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), s));
    g.setIndex(this.i); const m = new Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; return m;
  }
}
const KNOT = (() => { const g = new IcosahedronGeometry(1, 1); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-4); })();

function threadMat(grow, extra = '') {
  const m = std('#ffffff', 0.62, 0, { vertexColors: true, emissive: '#d9b98a', emissiveIntensity: 0.2, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrow = grow; s.uniforms.uRock = soil.uRock; s.uniforms.uTime = uTime;
    s.vertexShader = `attribute float aT; varying float vT; uniform float uRock, uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; vT = aT; ${extra || `
      { float fl = -uRock + 0.05 + 0.035 * sin(position.x * 23.0 + position.z * 31.0) + 0.03 * sin(aT * 40.0 + position.x * 7.0); if (position.y < fl) transformed.y = fl + (position.y - fl) * 0.05; }`}`);
    s.fragmentShader = `varying float vT; uniform float uGrow;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vT > uGrow) discard;'); s.fragmentShader = oneSided(s.fragmentShader);
  };
  m.customProgramCacheKey = () => `thread${extra.length}`;
  return m;
}

const PALE = col('#fdf1d2'), PALE2 = col('#d9b985'), TAN = col('#efd3a0'), KNOTC = col('#e88f86');

/* One root system. kind: 'fine' (grasses: many equal roots) or 'tap' (one main root). */
function rootSystem(T, f, u0, o, R) {
  const w = (f === 'front' ? W : D) / 2 - 0.03, dmax = o.deep, walk = (u, y, ang, len, r, t0, t1, wob, pull) => {
    const n = Math.max(5, Math.round(len / 0.05)), pts = [[u, y, t0]]; let a = ang;
    for (let i = 1; i <= n; i++) { a += (R() - 0.5) * wob; a = lerp(a, 0, pull); u = clamp(u + Math.sin(a) * len / n, -w, w); y -= Math.cos(a) * len / n; if (y < -dmax) { y = -dmax + (R() - 0.5) * 0.01; } if (y > -0.012) y = -0.012; pts.push([u, y, lerp(t0, t1, i / n)]); }
    return pts;
  };
  const T1 = (y) => 0.96 * Math.pow(clamp(-y / dmax, 0, 1), 0.8);
  const twigs = (pts, n, l0, r, from) => { for (let i = 0; i < n; i++) { const k = 1 + Math.floor((from + (1 - from) * R()) * (pts.length - 2)), [u, y, t] = pts[k], s = R() < 0.5 ? -1 : 1, L = l0 * (0.4 + R() * 0.8); T.tube(f, walk(u, y, s * (0.9 + R() * 0.6), L, r, t + 0.02, Math.min(1, t + 0.02 + L * 0.5), 0.9, 0.06), r, r * 0.45, TAN, PALE2, 0.45); } };
  if (o.kind === 'fine') {
    for (let i = 0; i < o.n; i++) {
      const e = (i + 0.5) / o.n - 0.5, reach = i % 3 === 0 ? 1 : 0.45 + R() * 0.5, len = dmax * reach * 1.04, pts = walk(u0 + e * 0.05, -0.005, e * o.spread * 2 + (R() - 0.5) * 0.25, len, 0, 0, T1(-dmax * reach), 0.42, 0.07);
      T.tube(f, pts, o.r, o.r * 0.42, PALE, TAN, 0.35); twigs(pts, low ? 3 : o.twigs, o.twigL, o.r * 0.5, 0.05);
    }
  } else {
    const pts = walk(u0, 0, 0, dmax * 1.02, 0, 0, 0.96, 0.3, 0.16); T.tube(f, pts, o.r, o.r * 0.2, PALE, TAN, 0.25);
    for (let i = 0; i < o.n; i++) {
      const v = Math.pow((i + 0.3) / o.n, 1.35) * 0.85, k = 1 + Math.floor(v * (pts.length - 3)), [u, y, t] = pts[k], s = i % 2 ? 1 : -1, L = o.side * (1 - v * 0.75) * (0.6 + R() * 0.6), q = walk(u, y, s * (1.15 + R() * 0.25), L, 0, t + 0.01, Math.min(1, t + L * 0.6), 0.5, 0.045);
      T.tube(f, q, o.r * 0.42, o.r * 0.16, PALE, PALE2, 0.4); twigs(q, low ? 1 : 3, 0.12, o.r * 0.2, 0.2);
      if (o.knots && v < 0.45) for (let j = 0; j < 2; j++) { const p = q[Math.min(q.length - 1, 1 + Math.floor(R() * q.length * 0.7))]; T.knot(f, p[0] + (R() - 0.5) * 0.012, p[1] - 0.006, 0.0065 + R() * 0.0055, Math.min(0.95, p[2] + 0.25), KNOTC); }
    }
    if (o.knots) for (let j = 0; j < 5; j++) T.knot(f, u0 + (R() - 0.5) * 0.03, -0.04 - j * 0.035, 0.0085 + R() * 0.005, 0.35 + j * 0.03, KNOTC);
  }
}

/* Earthworms and their burrows. Each worm waits for its turn (aT) and then wriggles. */
function worms(grow) {
  const T = new Threads(), R = rng(77), pink = col('#ff8f86'), band = col('#ffc4b3'), tail = col('#e0675f'), dark = col('#1c120e');
  const spots = [['front', -0.62, -0.17], ['front', 0.3, -0.12], ['front', -0.2, -0.3], ['front', 0.62, -0.33], ['side', 0.2, -0.2], ['front', -0.55, -0.5], ['front', 0.06, -0.55], ['side', -0.3, -0.4], ['front', 0.45, -0.62], ['front', -0.3, -0.1], ['front', -0.72, -0.72], ['side', 0.3, -0.6], ['front', 0.2, -0.82], ['front', 0.7, -0.14], ['side', -0.1, -0.1], ['front', -0.42, -0.9]];
  spots.forEach(([f, u, y], k) => {
    const t = (k + 0.5) / spots.length, n = 18, L = 0.17 + R() * 0.07, a0 = R() * 6.28; let a = a0, U = u, Y = y; const pts = [];
    for (let i = 0; i <= n; i++) { pts.push([U, Math.min(-0.03, Y), t]); a += Math.sin(i * 0.55 + k) * 0.32; U = clamp(U + Math.cos(a) * L / n, -(f === 'front' ? FX : FZ) + 0.03, (f === 'front' ? FX : FZ) - 0.03); Y += Math.sin(a) * L / n * 0.8; }
    T.tube(f, pts, 0.024, 0.022, dark, dark, 0.95);
    const mid = Math.floor(n * 0.3); T.tube(f, pts.slice(0, mid + 1), 0.008, 0.0145, pink, pink, 0); T.tube(f, pts.slice(mid, mid + 4), 0.0168, 0.0168, band, band, 0); T.tube(f, pts.slice(mid + 3), 0.0145, 0.005, pink, tail, 0);
  });
  return T.done(threadMat(grow, `if (color.r > 0.1) { float w = sin(uTime * 2.2 + aT * 60.0 + (position.x + position.z) * 34.0) * 0.006; transformed.y += w; } if (position.y < -uRock + 0.04) vT = 9.0;`));
}
