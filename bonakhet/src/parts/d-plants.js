/* ---------- plants ---------- */

/* Builds one soft plant out of leaves and thin stalks. Vertex colours are grey
   (light and dark only); the green, gold or yellow comes from the instance. */
class Plant {
  constructor(seed = 1) { this.R = rng(seed); this.p = []; this.n = []; this.c = []; this.i = []; }
  v(x, y, z, k, up = 0.6) {
    this.p.push(x, y, z);
    const l = Math.hypot(x, z) || 1, a = x / l * 0.7, b = z / l * 0.7, m = Math.hypot(a, up, b);
    this.n.push(a / m, up / m, b / m); this.c.push(k, k, k); return this.p.length / 3 - 1;
  }
  // a blade that leaves (x,y,z) along angle a, rises then droops
  leaf(x, y, z, a, L, W, rise, droop, k0, k1, S = 3) {
    const dx = Math.cos(a), dz = Math.sin(a); let q = -1;
    for (let s = 0; s <= S; s++) {
      const t = s / S, w = W * (s === S ? 0.08 : Math.sin(Math.PI * (0.22 + t * 0.7))), h = y + L * (rise * t - droop * t * t), r = L * t * (1 - 0.25 * rise * t), k = lerp(k0, k1, t);
      const A = this.v(x + dx * r - dz * w / 2, h, z + dz * r + dx * w / 2, k), B = this.v(x + dx * r + dz * w / 2, h, z + dz * r - dx * w / 2, k * 0.9);
      if (q >= 0) this.i.push(q, q + 1, A, q + 1, B, A); q = A;
    }
    return this;
  }
  stalk(a, b, w, k0 = 0.5, k1 = 0.8) {
    for (const [ox, oz] of [[1, 0], [0, 1]]) {
      const A = this.v(a[0] - ox * w, a[1], a[2] - oz * w, k0), B = this.v(a[0] + ox * w, a[1], a[2] + oz * w, k0), C = this.v(b[0] - ox * w * 0.6, b[1], b[2] - oz * w * 0.6, k1), D = this.v(b[0] + ox * w * 0.6, b[1], b[2] + oz * w * 0.6, k1);
      this.i.push(A, B, C, B, D, C);
    }
    return this;
  }
  // a small faceted grain, bud, pod or cob
  bead(x, y, z, r, h, k = 0.9, tilt = 0) {
    const T = this.v(x + tilt, y + h, z, k * 1.08, 1), S = []; for (let i = 0; i < 4; i++) S.push(this.v(x + Math.cos(i * 1.571) * r + tilt * 0.4, y + h * 0.35, z + Math.sin(i * 1.571) * r, k * (i % 2 ? 0.88 : 1))); const B = this.v(x, y, z, k * 0.7);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; this.i.push(S[i], T, S[n], B, S[i], S[n]); } return this;
  }
  done() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(this.c), 3)); g.setIndex(this.i); return g;
  }
}
// where the side shoots of a branching plant end
function shoots(R, n, r, h0, h1) { return Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + R() * 0.7, k = 0.45 + R() * 0.55; return [Math.cos(a) * r * k, lerp(h0, h1, R()), Math.sin(a) * r * k, a]; }); }

/* Every crop: gap across and along the row, a near and a far plant, and the part
   that flowers and ripens (head). body and head colours, sizes: [share of life, value]. */
const CROPS = {
  mustard: {
    gap: [0.42, 0.4], h: [[0, 0.06], [0.2, 0.22], [0.45, 0.85], [0.6, 1.05], [1, 1.08]], hh: [[0.4, 0], [0.5, 0.8], [0.6, 1], [0.8, 1], [0.95, 0.85], [1, 0.8]],
    body: [[0, '#7db04a'], [0.35, '#4f8f3a'], [0.75, '#6a9a3f'], [0.92, '#b5a24d'], [1, '#c9ad5e']], head: [[0, '#ffd400'], [0.8, '#ffd400'], [0.88, '#b9b23a'], [1, '#c2a254']],
    make(far) {
      const p = new Plant(3), h = new Plant(4), S = shoots(p.R, far ? 5 : 8, 0.26, 0.78, 1.06);
      p.stalk([0, 0, 0], [0, 0.8, 0], 0.014);
      for (let i = 0; i < (far ? 4 : 9); i++) p.leaf(0, 0.06 + i * (far ? 0.14 : 0.07), 0, i * 2.4, 0.34 - i * 0.02, 0.13, 0.75, 0.75, 0.42 + i * 0.03, 0.95, far ? 2 : 3);
      S.forEach((s) => { p.stalk([0, 0.42, 0], [s[0], s[1], s[2]], 0.009, 0.6, 0.95); for (let k = 0; k < (far ? 2 : 7); k++) { const a = p.R() * 6.283, r = far ? 0.035 : 0.05 * p.R(); h.bead(s[0] + Math.cos(a) * r, s[1] - 0.05 + p.R() * 0.12, s[2] + Math.sin(a) * r, far ? 0.055 : 0.03, far ? 0.07 : 0.034, 0.82 + p.R() * 0.3); } });
      return [p.done(), h.done()];
    },
  },
  wheat: {
    gap: [0.3, 0.24], h: [[0, 0.06], [0.25, 0.28], [0.5, 0.6], [0.7, 0.92], [1, 0.9]], hh: [[0.6, 0], [0.72, 1], [1, 1]],
    body: [[0, '#86bb52'], [0.5, '#4f9440'], [0.75, '#86a34a'], [0.9, '#d3ab4e'], [1, '#dcb35a']], head: [[0, '#9ab25a'], [0.78, '#a9b558'], [0.92, '#e0b24a'], [1, '#e3b453']],
    make(far) {
      const p = new Plant(5), h = new Plant(6), N = far ? 5 : 11;
      for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.03 + p.R() * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, H = 0.76 + p.R() * 0.2; p.leaf(x, 0, z, a, H * 0.72, 0.03 * (far ? 1.7 : 1), 1.25, 0.6, 0.45, 1, far ? 2 : 3); if (i % 2 === 0 || !far) { p.stalk([x, 0, z], [x * 1.7, H, z * 1.7], 0.006 * (far ? 1.6 : 1), 0.55, 0.9); for (let k = 0; k < (far ? 1 : 3); k++) h.bead(x * 1.7, H - 0.02 + k * 0.045, z * 1.7, far ? 0.024 : 0.018, far ? 0.15 : 0.065, 0.85 + k * 0.06); } }
      return [p.done(), h.done()];
    },
  },
  paddy: {
    gap: [0.34, 0.3], h: [[0, 0.2], [0.2, 0.42], [0.55, 0.85], [1, 0.95]], hh: [[0.62, 0], [0.74, 1], [1, 1]],
    body: [[0, '#8fc850'], [0.35, '#5fa63c'], [0.7, '#77a83f'], [0.9, '#c3ab45'], [1, '#d6b255']], head: [[0, '#a8bc58'], [0.8, '#cdb548'], [1, '#e2ad3a']],
    make(far) {
      const p = new Plant(7), h = new Plant(8), N = far ? 6 : 13;
      for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.02 + p.R() * 0.05; p.leaf(Math.cos(a) * r, 0, Math.sin(a) * r, a, 0.95 + p.R() * 0.2, 0.024 * (far ? 1.8 : 1), 1.15, 0.45, 0.42, 1.02, far ? 2 : 4); if (i % (far ? 3 : 2) === 0) { const e = a + 0.4; for (let k = 0; k < (far ? 2 : 4); k++) { const t = k / 4; h.bead(Math.cos(e) * (0.2 + t * 0.2), 0.86 - t * t * 0.42, Math.sin(e) * (0.2 + t * 0.2), far ? 0.03 : 0.02, far ? 0.09 : 0.05, 0.85 + t * 0.2); } } }
      return [p.done(), h.done()];
    },
  },
  maize: {
    gap: [0.62, 0.42], h: [[0, 0.05], [0.25, 0.32], [0.45, 0.85], [0.62, 1.95], [1, 2.05]], hh: [[0.55, 0], [0.68, 1], [1, 1]],
    body: [[0, '#83bd4c'], [0.4, '#3f8f38'], [0.75, '#5c963a'], [0.92, '#c2a452'], [1, '#d0b06a']], head: [[0, '#c7c25a'], [0.75, '#d9b354'], [1, '#d59a35']],
    make(far) {
      const p = new Plant(9), h = new Plant(10);
      p.stalk([0, 0, 0], [0, 0.94, 0], 0.011, 0.6, 0.9);
      for (let i = 0; i < (far ? 6 : 10); i++) { const a = (i % 2) * 3.14 + p.R() * 0.8 - 0.4, y = 0.1 + i * (far ? 0.13 : 0.078); p.leaf(0, y, 0, a, 0.42 - Math.abs(i - 4) * 0.02, 0.052, 0.95, 1.05, 0.5, 1, far ? 2 : 4); }
      for (let i = 0; i < 5; i++) { const a = i * 1.26; h.stalk([0, 0.93, 0], [Math.cos(a) * 0.05, 1.08, Math.sin(a) * 0.05], 0.007, 0.8, 1); }
      h.bead(0.035, 0.42, 0.01, 0.026, 0.15, 0.95, 0.03); if (!far) h.bead(-0.035, 0.5, -0.01, 0.024, 0.13, 0.9, -0.03);
      return [p.done(), h.done()];
    },
  },
  lentil: {
    gap: [0.3, 0.27], h: [[0, 0.05], [0.3, 0.16], [0.6, 0.34], [1, 0.36]], hh: [[0.5, 0], [0.6, 1], [1, 1]],
    body: [[0, '#8fbf66'], [0.5, '#62a05a'], [0.8, '#8c9c55'], [1, '#c4a261']], head: [[0, '#d9d3f2'], [0.75, '#cfc6ea'], [0.85, '#b89a55'], [1, '#b58c4a']],
    make(far) { return bushy(11, far, { n: 34, r: 0.5, leaf: 0.2, wide: 0.24, head: 12, hr: 0.045 }); },
  },
  gram: {
    gap: [0.42, 0.36], h: [[0, 0.06], [0.35, 0.28], [0.65, 0.48], [1, 0.48]], hh: [[0.45, 0], [0.55, 1], [1, 1]],
    body: [[0, '#7db554'], [0.5, '#3f7f39'], [0.85, '#7c8a3c'], [1, '#b2974f']], head: [[0, '#ffe04a'], [0.65, '#f4d63f'], [0.8, '#4a3a26'], [1, '#2b211a']],
    make(far) { return bushy(13, far, { n: 26, r: 0.62, leaf: 0.38, wide: 0.6, head: 11, hr: 0.05 }); },
  },
  moong: {
    gap: [0.42, 0.36], h: [[0, 0.06], [0.35, 0.3], [0.65, 0.52], [1, 0.54]], hh: [[0.45, 0], [0.55, 1], [1, 1]],
    body: [[0, '#8cc255'], [0.5, '#569a3c'], [0.85, '#8ea142'], [1, '#c0a553']], head: [[0, '#ffe766'], [0.65, '#f1dd55'], [0.8, '#5d4a25'], [1, '#3a2c1a']],
    make(far) { return bushy(17, far, { n: 24, r: 0.55, leaf: 0.36, wide: 0.55, head: 12, hr: 0.045 }); },
  },
  til: {
    gap: [0.36, 0.34], h: [[0, 0.05], [0.3, 0.35], [0.6, 1.0], [1, 1.12]], hh: [[0.4, 0], [0.52, 1], [1, 1]],
    body: [[0, '#8cc060'], [0.5, '#4f9345'], [0.85, '#94a04a'], [1, '#c5a45a']], head: [[0, '#ffffff'], [0.72, '#f6e3ee'], [0.86, '#a4934a'], [1, '#b7924a']],
    make(far) {
      const p = new Plant(19), h = new Plant(20); p.stalk([0, 0, 0], [0, 1, 0], 0.013, 0.55, 0.95);
      for (let i = 0; i < (far ? 6 : 13); i++) p.leaf(0, 0.08 + i * (far ? 0.15 : 0.07), 0, i * 1.571 + (i % 2) * 0.6, 0.27 - i * 0.012, 0.07, 0.7, 0.8, 0.5, 1, 2);
      for (let i = 0; i < (far ? 6 : 14); i++) { const a = i * 2.1, y = 0.34 + i * (far ? 0.1 : 0.045); h.bead(Math.cos(a) * 0.055, y, Math.sin(a) * 0.055, far ? 0.036 : 0.024, 0.055, 0.95); }
      return [p.done(), h.done()];
    },
  },
  jute: {
    gap: [0.34, 0.32], h: [[0, 0.05], [0.25, 0.5], [0.6, 2.0], [1, 2.9]], hh: [[0, 0], [1, 0]],
    body: [[0, '#86c057'], [0.5, '#3d8a38'], [1, '#5f9a3a']], head: [[0, '#ffffff'], [1, '#ffffff']],
    make(far) { const p = new Plant(21); p.stalk([0, 0, 0], [0, 0.96, 0], 0.012, 0.6, 0.85); for (let i = 0; i < (far ? 6 : 14); i++) p.leaf(0, 0.36 + i * (far ? 0.1 : 0.044), 0, i * 2.4, 0.17, 0.05, 0.6, 0.9, 0.55, 1, 2); return [p.done(), null]; },
  },
};
function bushy(seed, far, o) {
  const p = new Plant(seed), h = new Plant(seed + 1), n = far ? Math.round(o.n * 0.4) : o.n;
  for (let i = 0; i < n; i++) { const a = i * 2.4, v = i / n, y = 0.12 + v * 0.78, r = o.r * (0.25 + 0.5 * Math.sin(Math.PI * (0.25 + v * 0.65)) * p.R()); p.leaf(Math.cos(a) * r, y, Math.sin(a) * r, a + p.R() - 0.5, o.leaf * (far ? 1.35 : 1), o.leaf * o.wide * (far ? 1.35 : 1), 0.55, 0.7, 0.5 + v * 0.25, 0.8 + v * 0.3, 2); }
  for (let i = 0; i < 4; i++) p.stalk([0, 0, 0], [Math.cos(i * 1.6) * o.r * 0.5, 0.75, Math.sin(i * 1.6) * o.r * 0.5], 0.012);
  for (let i = 0; i < (far ? 5 : o.head); i++) { const a = i * 2.1 + 1, r = o.r * (0.45 + p.R() * 0.4); h.bead(Math.cos(a) * r, 0.62 + p.R() * 0.36, Math.sin(a) * r, o.hr * (far ? 1.4 : 1), o.hr * 2.2, 0.95); }
  return [p.done(), h.done()];
}

const uTime = { value: 0 };
// grey plants that take the instance colour and lean in the wind
function swayMat(k = 1) {
  const m = std('#ffffff', 0.75, 0, { vertexColors: true, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position;
      { float hh = position.y, ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.55;
        transformed.xz += vec2(sin(uTime * 1.5 + ph), cos(uTime * 1.2 + ph * 1.3)) * ${(0.035 * k).toFixed(3)} * hh * hh; }`);
  };
  m.customProgramCacheKey = () => `sway${k}`;
  return m;
}
const plants = {};
const plantOf = (c, far) => (plants[c + (far ? 1 : 0)] ||= CROPS[c].make(far));

// value or colour of a list of [x, value] points
function track(pts, d) {
  if (d <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i]; return lerp(x, y, (d - a) / (b - a || 1)); }
  return pts[pts.length - 1][1];
}
const parsed = new Map();
function trackC(pts, d, out) {
  let q = parsed.get(pts); if (!q) parsed.set(pts, q = pts.map(([x, c]) => [x, col(c)]));
  if (d <= q[0][0]) return out.copy(q[0][1]);
  for (let i = 1; i < q.length; i++) if (d <= q[i][0]) return out.copy(q[i - 1][1]).lerp(q[i][1], (d - q[i - 1][0]) / (q[i][0] - q[i - 1][0] || 1));
  return out.copy(q[q.length - 1][1]);
}

/* Melts a group of small meshes into one mesh with vertex colours. */
function bake(group, mat) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), list = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = o.material.color, vc = g.attributes.color; for (let i = 0; i < n; i++) { c[i * 3] = k.r * (vc ? vc.getX(i) : 1); c[i * 3 + 1] = k.g * (vc ? vc.getY(i) : 1); c[i * 3 + 2] = k.b * (vc ? vc.getZ(i) : 1); }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
    g.setAttribute('color', new BufferAttribute(c, 3)); list.push(g);
  });
  const m = new Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; return m;
}
