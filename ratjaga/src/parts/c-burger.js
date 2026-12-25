/* ---------- burger parts. One unit is the radius of a bun, 5.5 cm. ---------- */

const CM = 5.5;
function paint(g, c, f) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, q = new Color(), b = col(c);
  for (let i = 0; i < n; i++) { q.copy(b); if (f) f(q, p.getX(i), p.getY(i), p.getZ(i), i); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new BufferAttribute(a, 3)); return g;
}
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t, f = (c) => L(L(h3(i, j, c), h3(i + 1, j, c), u), L(h3(i, j + 1, c), h3(i + 1, j + 1, c), u), v); return L(f(k), f(k + 1), w);
}
// Distance to the nearest of some scattered points: this gives the craggy lumps of a fried crust.
function cells(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = i + a, q = j + b, r = k + c, dx = p + h3(p, q, r) - x, dy = q + h3(q + 9, r, p) - y, dz = r + h3(r, p + 5, q) - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; }
  return Math.sqrt(m);
}
const unitG = {};
const unit = (d) => (unitG[d] ||= (() => { const g = new IcosahedronGeometry(1, d); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return mergeVertices(g, 1e-5); })());

// A patty. The vertex colour holds height (r) and patchiness (g); the shader turns them into colour.
function pattyGeo({ R = 1.08, T = 0.4, seed = 1, amp = 0.12, fine = 0.05, f1 = 3.1, f2 = 8, square = 0, wob = 0.07, detail }) {
  const g = unit(detail).clone(), p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), o = seed * 11.3;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const nn = Math.pow(r ** 4 + y ** 4, 0.25); let k = 1 + wob * (noise2(Math.cos(a) * 1.6 + o, Math.sin(a) * 1.6 + o) - 0.5) * 2;
    if (square) k *= lerp(1, 0.86 / Math.pow(Math.abs(Math.cos(a)) ** 7 + Math.abs(Math.sin(a)) ** 7, 1 / 7), square);
    const px = x / nn * R * k, py = y / nn * T / 2, pz = z / nn * R * k;
    let nx = x * r * r, ny = y * y * y * (R / T) * 1.2, nz = z * r * r; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const wx = (noise3(px * 2.4 + o, py * 2.4, pz * 2.4) - 0.5) * 0.5, b1 = clamp(1 - cells(px * f1 + o + wx, py * f1 * 1.15 + wx, pz * f1), 0, 1), b2 = clamp(1 - cells(px * f2 + wx * 2, py * f2 + o, pz * f2 + wx * 2), 0, 1), b3 = noise3(px * 21 + o, py * 21, pz * 21);
    const h = b1 * 0.55 + b2 * 0.32 * (0.5 + b1 * 0.7) + b3 * 0.13, d = (b1 - 0.55) * amp + (b2 - 0.5) * fine + (b3 - 0.5) * fine * 0.55;
    p.setXYZ(i, px + nx * d, py + ny * d * 0.8 + T / 2, pz + nz * d);
    c[i * 3] = clamp((h - 0.28) * 1.75, 0, 1) * (0.72 + 0.28 * smooth(-0.2, 0.5, y)); c[i * 3 + 1] = noise3(px * 2.3 + 4 + o, py * 2 + 3, pz * 2.3); c[i * 3 + 2] = 1;
  }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
const GOLD = { lo: '#6a2606', mid: '#c5741c', hi: '#fbcb6c', spot: '#a04a0c' }, TIKKI = { lo: '#8d3a07', mid: '#df8317', hi: '#ffc04a', spot: '#b7550c' }, SMASH = { lo: '#1d0a05', mid: '#5b2612', hi: '#9b5530', spot: '#331209' };
// cook: 0 floured and raw, 1 golden, 1.5 dark, 2 burnt
function crustMat(c, rough = 0.62, coat = 0.18) {
  const m = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.45 }), U = { cook: { value: 1 }, grit: { value: low ? 0 : 0.05 }, lo: { value: col(c.lo) }, mid: { value: col(c.mid) }, hi: { value: col(c.hi) }, spot: { value: col(c.spot) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float cook,grit;uniform vec3 lo,mid,hi,spot;varying vec3 vO;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\nfloat vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\nfloat crumb(vec3 p){float a=vn(p*15.),b=vn(p*31.+5.),c=vn(p*62.+9.);return smoothstep(.18,.82,a*.45+b*.35+c*.2);}')
      .replace('#include <color_fragment>', `{float n=vColor.g,q=crumb(vO),h=clamp(vColor.r+(q-.42)*.62,0.,1.);
      vec3 g=mix(lo,mid,smoothstep(0.,.42,h));g=mix(g,hi,smoothstep(.45,.98,h));g=mix(g,spot,.75*smoothstep(.55,.78,n)*(1.-.55*h));
      vec3 raw=mix(vec3(.72,.42,.24),vec3(.95,.82,.6),smoothstep(0.,.45,h));
      float k=cook+(h-.5)*.22+(n-.5)*.3;
      vec3 c=mix(raw,g*1.12,smoothstep(.08,.86,k));c=mix(c,g*vec3(.42,.3,.24),smoothstep(1.12,1.55,k));c=mix(c,vec3(.018,.013,.011),smoothstep(1.55,2.,k));
      diffuseColor.rgb=c;}`)
      .replace('#include <normal_fragment_maps>', `{float b=crumb(vO)*grit;vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(b)*r1+dFdy(b)*r2);normal=normalize(abs(dt)*normal-gr);}`);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
  };
  m.userData.cook = U.cook; return m;
}
function flakes(geo, n, seed, cols, size = 0.045) { // loose bits of batter that stuck to the crust
  const R = rng(seed), p = geo.attributes.position, q = geo.attributes.normal, l = [];
  for (let i = 0; i < n; i++) { const k = (R() * p.count) | 0; if (Math.abs(q.getY(k)) > 0.9 && R() < 0.4) continue; const s = size * (0.5 + R() * 0.9); l.push({ p: [p.getX(k) + q.getX(k) * s * 0.3, p.getY(k) + q.getY(k) * s * 0.3, p.getZ(k) + q.getZ(k) * s * 0.3], r: [R() * 6, R() * 6, R() * 6], s: [s * (0.8 + R()), s * 0.55, s], c: tint(cols[(R() * cols.length) | 0], 0.1, R) }); }
  return inst(flakeGeo(), M0.flake, l);
}
let flakeG; const flakeGeo = () => (flakeG ||= (() => { const g = blobGeo(1, 0.9, 4, 0.75); return g; })());
const M0 = { flake: std('#ffffff', 0.62, 0, { vertexColors: true }) };

/* ---- buns ---- */
const crownPts = new SplineCurve([[0.0, 0.03], [0.55, 0.02], [0.93, 0.0], [1.045, 0.075], [1.075, 0.2], [1.02, 0.38], [0.86, 0.56], [0.6, 0.695], [0.3, 0.765], [0, 0.785]].map(([x, y]) => new Vector2(x, y)));
function turned(curve, n, segs, wob, seed) {
  const pts = curve.getPoints(n); pts[0].x = 0; pts[n].x = 0; const g0 = new LatheGeometry(pts, segs); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0, 1e-5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + wob * (noise3(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.5) * 2 + 0.006 * (noise3(x * 9, y * 9 + seed, z * 9) - 0.5); p.setXYZ(i, x * k, y * (0.98 + 0.02 * k), z * k); }
  g.computeVertexNormals(); return g;
}
const crumbC = (q, x, y, z) => { const r = Math.hypot(x, z), n = noise2(x * 7 + 3, z * 7 + 5), m = noise2(x * 24, z * 24); q.set('#f6dda6').lerp(col('#c67a2c'), clamp(smooth(0.35, 0.8, n) * 0.75 + smooth(0.78, 1, r) * 0.6, 0, 0.95)); q.multiplyScalar(0.84 + m * 0.2); };
function crownGeo() {
  return paint(turned(crownPts, low ? 34 : 60, low ? 48 : 96, 0.022, 3), '#c96d1d', (q, x, y, z) => {
    const r = Math.hypot(x, z); if (y < 0.05 && r < 0.98) { crumbC(q, x, y, z); return; }
    const n = noise3(x * 2.2 + 7, y * 2.2, z * 2.2), f = noise3(x * 13, y * 13, z * 13); q.set('#f3cf8c').lerp(col('#de9134'), smooth(0.05, 0.22, y + (n - 0.5) * 0.1)); q.lerp(col('#b4570f'), smooth(0.2, 0.66, y + (n - 0.5) * 0.3)); q.lerp(col('#8f3d08'), 0.6 * smooth(0.6, 0.84, y + (n - 0.5) * 0.3)); q.multiplyScalar(0.94 + f * 0.12);
  });
}
function heelGeo() {
  const c = new SplineCurve([[0, 0], [0.6, 0], [0.95, 0.015], [1.05, 0.1], [1.045, 0.2], [0.985, 0.285], [0.6, 0.29], [0, 0.28]].map(([x, y]) => new Vector2(x, y)));
  return paint(turned(c, 40, low ? 48 : 96, 0.018, 8), '#d98a34', (q, x, y, z) => { const r = Math.hypot(x, z); if (y > 0.262 && r < 1.0) { crumbC(q, x, y, z); return; } const n = noise3(x * 2, y * 2, z * 2); q.set('#b8611a').lerp(col('#e6a54d'), smooth(0.03, 0.17, y + (n - 0.5) * 0.08)); q.lerp(col('#f4d190'), smooth(0.17, 0.26, y)); });
}
function seedGeo() { const g = new SphereGeometry(1, 10, 8); g.deleteAttribute('uv'); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - 0.42 * smooth(-0.1, 1, x); p.setXYZ(i, x * 0.052, p.getY(i) * 0.016 * k, p.getZ(i) * 0.031 * k); } g.computeVertexNormals(); return g; }
function onDome(u) { // point and normal at a distance u (0 rim, 1 top) up the crown
  const t = lerp(0.36, 1, u), a = crownPts.getPoint(t), b = crownPts.getTangent(Math.min(t, 0.999)); return { r: a.x, y: a.y, nr: b.y, ny: -b.x };
}
function seeds(n, seed, ring) {
  const R = rng(seed), l = [], q = [], o = new Object3D();
  for (let tries = 0; l.length < n && tries < n * 30; tries++) {
    const u = ring ? 0.42 : 0.12 + Math.sqrt(R()) * 0.86, a = ring ? l.length / n * 6.2832 : R() * 6.283, d = onDome(u); if (!ring && (R() > (0.25 + d.r) || R() > smooth(0.05, 0.45, u) + 0.15)) continue;
    const s = Math.abs(d.nr) < 0 ? 1 : 1, P = V(Math.cos(a) * d.r, d.y, Math.sin(a) * d.r); if (q.some((k) => k.distanceToSquared(P) < 0.0075)) { if (!ring) continue; } q.push(P);
    const N = V(Math.cos(a) * d.nr * s, d.ny, Math.sin(a) * d.nr * s).normalize(); if (N.y < 0) N.negate(); o.quaternion.setFromUnitVectors(UP, N); if (ring) { o.rotation.set(0, 0, 0); const X = V(Math.cos(a), 0, Math.sin(a)); X.addScaledVector(N, -X.dot(N)).normalize(); const Z = X.clone().cross(N); o.matrix.makeBasis(X, N, Z); o.quaternion.setFromRotationMatrix(o.matrix); } else o.rotateY(R() * 6.283);
    const e = o.rotation; l.push({ p: [P.x + N.x * 0.008, P.y + N.y * 0.008, P.z + N.z * 0.008], r: [e.x, e.y, e.z], s: ring ? (l.length % 6 ? 1.35 : 2.2) : 0.85 + R() * 0.35, c: tint(R() < 0.14 ? '#dca45c' : '#fbe8bf', 0.07, R) });
  }
  return inst(seedGeo(), std('#ffffff', 0.42), l);
}

/* ---- the soft things ---- */
function lettuceGeo(seed, R0 = 1.24) {
  const nr = 16, na = low ? 180 : 360, pos = [], cl = [], ix = [], q = new Color();
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const u = i / nr, a = j / na * 6.28319, big = noise2(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + seed), R1 = R0 * (0.9 + big * 0.24), k = smooth(0.62, 1, u);
    const w = Math.sin(a * 11 + seed + big * 5) * 0.6 + Math.sin(a * 19 + seed * 2 + u * 2) * 0.45 + Math.sin(a * 33 + big * 9) * 0.14 * k, r = u * R1 + k * 0.05 * Math.cos(a * 19 + seed * 2);
    pos.push(Math.cos(a) * r, 0.05 + 0.03 * smooth(0.5, 0.85, u) + 0.11 * k * w - 0.13 * smooth(0.8, 1, u) * (0.4 + big) + 0.012 * Math.sin(a * 11), Math.sin(a) * r);
    const v = Math.abs(((a * 7 + seed + Math.sin(u * 6) * 0.3) % 1 + 1) % 1 - 0.5); q.set('#eef3bd').lerp(col('#a5d143'), smooth(0.35, 0.75, u)); q.lerp(col('#4f9f1d'), smooth(0.76, 1, u) * (0.6 + big * 0.5)); q.lerp(col('#f0f6cf'), 0.45 * smooth(0.07, 0, v) * (1 - u)); q.multiplyScalar(0.8 + 0.2 * (w + 1)); cl.push(q.r, q.g, q.b);
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cl), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function cheeseGeo(S = 1.94, on = 1.16, seed = 1) {
  const n = low ? 24 : 44, g = new BoxGeometry(S, 0.05, S, n, 2, n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-5), p = m.attributes.position, H = S / 2;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), z = p.getZ(i); const y = p.getY(i), ax = Math.abs(x) / H, az = Math.abs(z) / H, e = Math.max(0, ax + az - 1.86) * 0.5; x *= 1 - e * 0.5; z *= 1 - e * 0.5; const r = Math.hypot(x, z), a = Math.atan2(z, x), o = Math.max(0, r - on * 0.97), dr = 1.9 * o * (0.85 + 0.5 * noise2(a * 1.7 + seed, 3)), k = o > 0 ? 1 - 0.2 * o / r * (1 + o) : 1; p.setXYZ(i, x * k, y + 0.028 - dr + 0.008 * noise2(x * 4, z * 4), z * k); }
  m.computeVertexNormals(); return m;
}
function sauceGeo(seed, drips = 6, len = 1, R0 = 0.9) {
  const nr = 22, na = 170, R = rng(seed), D = [...Array(drips)].map((_, i) => ({ a: (i + R() * 0.7) / drips * 6.283, l: (0.1 + R() * 0.3) * len, w: 0.1 + R() * 0.07 })), pos = [], ix = [];
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const u = i / nr, a = j / na * 6.28319; let e = 0; D.forEach((d) => { let x = Math.abs(a - d.a); x = Math.min(x, 6.28319 - x); e = Math.max(e, d.l * Math.exp(-((x / d.w) ** 4))); });
    const R1 = R0 + 0.1 * noise2(Math.cos(a) * 2 + seed, Math.sin(a) * 2) + 0.05 * Math.sin(a * 7 + seed), arc = u * (R1 + e + 0.12), lip = 1.03, r = arc < lip ? arc : lip + 0.075 * Math.sin(Math.min(1.57, (arc - lip) * 9)), y = arc < lip ? 0 : -(arc - lip) * 0.96, t = 0.05 * Math.pow(Math.max(0, 1 - Math.pow(u, 9)), 0.5) + (e > 0.05 ? 0.045 * Math.exp(-(((u - 0.93) / 0.05) ** 2)) * e * 4 : 0);
    const out = smooth(lip - 0.05, lip + 0.12, arc); pos.push(Math.cos(a) * (r + t * out), y + t * (1 - out) + 0.012 * noise2(Math.cos(a) * r * 6 + seed, Math.sin(a) * r * 6), Math.sin(a) * (r + t * out));
  }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const gloss = (c, r = 0.16, o = {}) => new MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.8, clearcoatRoughness: 0.12, side: DoubleSide, ...o });
function sliceMat(kind) { // the cut face of a tomato or a pickle
  return gloss('#ffffff', 0.2, { map: tex(256, 256, (g) => {
    const T = kind === 'tomato', c = 128; g.fillStyle = T ? '#c8150c' : '#5d7a1c'; g.fillRect(0, 0, 256, 256); g.fillStyle = T ? '#e8371f' : '#a9b944'; g.beginPath(); g.arc(c, c, 119, 0, 7); g.fill();
    if (T) { g.fillStyle = '#f2694a'; g.beginPath(); g.arc(c, c, 34, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { g.save(); g.translate(c, c); g.rotate(i / 6 * 6.283 + 0.2); g.fillStyle = '#b3140a'; g.beginPath(); g.ellipse(70, 0, 34, 27, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(240,120,40,.65)'; g.beginPath(); g.ellipse(70, 0, 27, 20, 0, 0, 7); g.fill(); g.fillStyle = '#fbe3a0'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(52 + (k % 4) * 12, (k % 2 ? 9 : -9) + hash2(i, k) * 5, 5, 3, hash2(k, i) * 6, 0, 7); g.fill(); } g.restore(); } }
    else { g.fillStyle = '#c6cf6a'; g.beginPath(); g.arc(c, c, 74, 0, 7); g.fill(); g.fillStyle = '#eef0b8'; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.save(); g.translate(c + Math.cos(a) * 46, c + Math.sin(a) * 46); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); } }
  }) });
}
function discs(kind, list) {
  const T = kind === 'tomato', h = T ? 0.085 : 0.05, g = new CylinderGeometry(1, 1, 1, 48, 1), p = g.attributes.position; if (!T) for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? 1 + 0.035 * Math.sin(a * 24) : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const face = sliceMat(kind), m = new InstancedMesh(g, [gloss(T ? '#cf1a0d' : '#55731a', 0.18), face, face], list.length); list.forEach(([x, y, z, r, a = 0, b = 0], i) => { tmp.position.set(x, y + h / 2, z); tmp.rotation.set(a, i * 1.3, b); tmp.scale.set(r, h, r); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}
function rings(list, out, inn, thick, flat) { // onion or green chilli rings
  const g = new Group(); list.forEach(([x, y, z, r, a = 0, b = 0]) => { const t = new TorusGeometry(r, thick, 10, 44); t.deleteAttribute('uv'); t.rotateX(Math.PI / 2); t.scale(1, flat, 1); paint(t, inn, (q, X, Y, Z) => q.lerp(col(out), smooth(r - thick * 0.1, r + thick * 0.75, Math.hypot(X, Z)))); const m = new Mesh(t, M1.ring); m.position.set(x, y + thick * flat, z); m.rotation.set(a, 0, b); g.add(m); }); return g;
}
const M1 = { ring: new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.15 }) };
function eggGeo() {
  const nr = 18, na = 90, pos = [], ix = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const u = i / nr, a = j / na * 6.28319, r = u * (0.98 + 0.3 * (noise2(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8 + 2) - 0.35)); pos.push(Math.cos(a) * r, 0.075 * Math.pow(1 - Math.pow(u, 7), 0.5) + 0.012 * noise2(Math.cos(a) * r * 5, Math.sin(a) * r * 5) - 0.2 * Math.max(0, r - 0.98), Math.sin(a) * r); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return paint(g, '#fffaf0', (q, x, y, z) => q.lerp(col('#d99a4a'), 0.8 * smooth(0.86, 1.1, Math.hypot(x, z) + 0.12 * noise2(x * 8, z * 8))));
}
function noodleGeo() { // a crisp cake of noodles
  const R = rng(5), gs = []; const n = low ? 60 : 110;
  for (let k = 0; k < n; k++) { let a = R() * 6.283, r = Math.sqrt(R()) * 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, d = R() * 6.283; const y = 0.05 + R() * 0.26, pts = []; for (let i = 0; i < 16; i++) { pts.push(V(x, y + 0.03 * Math.sin(i * 1.5 + k), z)); d += (R() - 0.5) * 1.1; let nx = x + Math.cos(d) * 0.12, nz = z + Math.sin(d) * 0.12; if (Math.hypot(nx, nz) > 1.06) { d = Math.atan2(-z, -x) + (R() - 0.5) * 1.6; nx = x + Math.cos(d) * 0.1; nz = z + Math.sin(d) * 0.1; } x = nx; z = nz; } const g = new TubeGeometry(new CatmullRomCurve3(pts), 34, 0.026, 6); g.deleteAttribute('uv'); const c = tint(['#f0bd52', '#e6a53a', '#f7d07a', '#cf7f22'][(R() * 4) | 0], 0.08, R); gs.push(paint(g, c)); }
  return mergeGeometries(gs);
}
function slaw(seed) {
  const R = rng(seed), l = [], g = new BoxGeometry(1, 0.05, 0.12, 6, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.35 * (0.25 - p.getX(i) ** 2)); g.computeVertexNormals();
  for (let i = 0; i < 230; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 1.02; l.push({ p: [Math.cos(a) * r, 0.03 + R() * 0.11 * (1.15 - r), Math.sin(a) * r], r: [(R() - 0.5) * 0.7, R() * 6.3, (R() - 0.5) * 0.7], s: 0.22 + R() * 0.14, c: tint(['#f2f0d2', '#dfeab0', '#b35a94', '#f58a2c', '#eef2cf'][(R() * 5) | 0], 0.06, R) }); }
  return inst(g, std('#ffffff', 0.35), l);
}

/* ---- one layer of a burger: { g, h (thickness), sq (how much it gives when pressed) } ---- */
const LAYER = {}, SAUCE = { mayo: '#fff3d4', chilli: '#d92a08', chutney: '#5f9a1c', smoky: '#e8742a' };
const crustOf = {};
function layer(M, kind, lod = 0) {
  const key = kind + lod, D = low ? [22, 13][lod] : [44, 18][lod]; const hit = LAYER[key]; if (hit) return { ...hit, g: hit.g.clone() };
  const g = new Group(); let h = 0.06, sq = 0.3; const [k, o] = kind.split(':');
  const crisp = (id, opt, pal, rough, coat, cols) => { const ge = pattyGeo({ ...opt, detail: D }), m = crustOf[id] ||= crustMat(pal, rough, coat); g.add(new Mesh(ge, m)); if (cols) g.add(flakes(ge, lod ? 70 : 420, 5, cols, lod ? 0.045 : 0.03)); };
  if (k === 'crown') { g.add(new Mesh(crownGeo(), M.bun), seeds(lod ? 70 : 150, 4)); h = 0.785; sq = 0.36; }
  else if (k === 'heel') { g.add(new Mesh(heelGeo(), M.bun)); h = 0.275; sq = 0.3; }
  else if (k === 'crisp') { crisp('crisp', { R: 1.13, T: 0.42, seed: 2, amp: 0.2, fine: 0.09, f1: 3.0, f2: 7.5, wob: 0.09 }, GOLD, 0.58, 0.22, ['#f2ac42', '#d97f22', '#ffc765', '#b85c14']); h = 0.42; sq = 0.14; }
  else if (k === 'aloo') { crisp('aloo', { R: 1.04, T: 0.36, seed: 5, amp: 0.05, fine: 0.055, f1: 5, f2: 13, wob: 0.03 }, TIKKI, 0.7, 0.05, ['#ffc04a', '#e58c1f', '#f6aa38']); h = 0.35; sq = 0.24; }
  else if (k === 'paneer') { crisp('paneer', { R: 1.12, T: 0.34, seed: 7, amp: 0.1, fine: 0.06, f1: 4, f2: 9, square: 1, wob: 0.03 }, TIKKI, 0.64, 0.12, ['#ffc04a', '#e58c1f', '#ffd27a']); h = 0.34; sq = 0.16; }
  else if (k === 'mutton') { crisp('mutton', { R: 1.13, T: 0.2, seed: 9, amp: 0.09, fine: 0.06, f1: 4.4, f2: 10, wob: 0.1 }, SMASH, 0.42, 0.4); h = 0.2; sq = 0.2; }
  else if (k === 'noodle') { g.add(new Mesh(noodleGeo(), M.wet)); h = 0.33; sq = 0.3; }
  else if (k === 'lettuce') { const a = new Mesh(lettuceGeo(3), M.leaf), b = new Mesh(lettuceGeo(8, 1.18), M.leaf); b.position.y = 0.035; b.rotation.y = 1.1; g.add(a, b); h = 0.085; sq = 0.5; }
  else if (k === 'cheese') { const m = new Mesh(o === 'soft' ? cheeseGeo(1.76, 1.04) : cheeseGeo(), crustOf.cheese ||= new MeshPhysicalMaterial({ color: '#ffad14', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25, emissive: '#c85a00', emissiveIntensity: 0.16 })); m.rotation.y = 0.5; g.add(m); h = 0.052; sq = 0.1; }
  else if (k === 'tomato') { g.add(discs('tomato', [[0.5, 0, 0.12, 0.56, 0.02], [-0.32, 0.03, 0.46, 0.55, -0.05, 0.03], [-0.28, 0.015, -0.46, 0.57, 0.04, 0.04]])); h = 0.1; sq = 0.2; }
  else if (k === 'pickle') { g.add(discs('pickle', [[0.78, 0, 0.1, 0.27], [0.25, 0.01, 0.74, 0.28, 0.04], [-0.52, 0, 0.6, 0.27], [-0.8, 0.01, -0.16, 0.28], [-0.28, 0, -0.76, 0.27], [0.5, 0.01, -0.62, 0.28], [0, 0.01, 0, 0.3]])); h = 0.06; sq = 0.1; }
  else if (k === 'onion') { g.add(rings([[0.36, 0, 0.3, 0.52], [-0.4, 0.01, 0.34, 0.46, 0.05], [-0.1, 0.02, -0.42, 0.56, 0, 0.05], [0.5, 0.05, -0.32, 0.36, 0.08], [-0.38, 0.06, 0.32, 0.3, 0.05], [0.05, 0.03, 0.02, 0.24]], '#a5246f', '#fbe9f2', 0.045, 0.95)); h = 0.1; sq = 0.3; }
  else if (k === 'mirchi') { g.add(rings([[0.8, 0, 0.2, 0.13], [0.45, 0, 0.72, 0.12], [-0.3, 0, 0.82, 0.13], [-0.84, 0, 0.3, 0.12], [-0.7, 0, -0.5, 0.13], [0.1, 0, -0.84, 0.13], [0.68, 0, -0.5, 0.12], [0.1, 0, 0.15, 0.13]], '#3f8a14', '#d9ec9c', 0.035, 0.8)); h = 0.05; sq = 0.1; }
  else if (k === 'egg') { const y = new Mesh(new SphereGeometry(0.33, 32, 16), crustOf.yolk ||= gloss('#ff9a06', 0.12, { emissive: '#b34a00', emissiveIntensity: 0.2 })); y.scale.y = 0.5; y.position.set(0.63, 0.055, 0.6); g.add(new Mesh(eggGeo(), M.wet), y); h = 0.13; sq = 0.45; }
  else if (k === 'slaw') { g.add(slaw(4)); h = 0.13; sq = 0.45; }
  else if (k === 'sauce') { const m = new Mesh(sauceGeo({ mayo: 3, chilli: 11, chutney: 6, smoky: 14 }[o], 6, o === 'smoky' ? 1 : 0.42, o === 'smoky' ? 0.9 : 0.8), gloss(SAUCE[o], o === 'mayo' ? 0.24 : 0.14)); g.add(m); h = 0.035; sq = 0.1; }
  shade(g); LAYER[key] = { g, h, sq }; return { g: g.clone(), h, sq };
}

// Cheese hangs wider over a thick patty than over a bun or an egg.
const drape = (l, i) => l[i] === 'cheese' && !/crisp|paneer|aloo|mutton/.test(l[i - 1]) ? 'cheese:soft' : l[i];

/* ---- a pile of layers that can drop, wobble and be pressed ---- */
function pile(M, root, lod = 0) {
  const it = []; let wob = 0, wv = 0, hNow = 0; const gone = [];
  const api = {
    it, get height() { return hNow; }, tall: 0,
    set(list, still, lift = 1.5) {
      const count = {}, old = new Map(it.map((x) => [x.id, x])), next = [];
      list.forEach((kind, i) => { const n = (count[kind] = (count[kind] || 0) + 1), id = kind + '#' + n; let x = old.get(id); if (x) old.delete(id); else { const L = layer(M, drape(list, i), lod); x = { id, kind, ...L, y: null, v: 0, spin: hash2(i, n * 3.1) * 6.28 }; if (kind !== 'paneer') L.g.rotation.y = x.spin; root.add(L.g); } next.push(x); });
      old.forEach((x) => { gone.push({ x, t: 0, d: hash2(x.y, 3) > 0.5 ? 1 : -1 }); });
      it.length = 0; it.push(...next); let y = 0, k = 0; it.forEach((x) => { if (x.y === null) { x.y = still ? y : Math.max(hNow, y) + lift + k++ * 0.85; } y += x.h; }); api.tall = y;
    },
    kick(f) { wv += f; },
    update(dt, press, still) {
      let y = 0, busy = false; const p = clamp(press + wob, -0.25, 1.25);
      wv += (-wob * 210 - wv * 13) * dt; wob += wv * dt; if (still || (Math.abs(wv) < 0.002 && Math.abs(wob) < 0.0005)) { wob = 0; wv = 0; } else busy = true;
      it.forEach((x) => { const s = 1 - p * x.sq; if (still) x.y = y; else if (x.y > y + 0.002) { x.v -= 15 * dt; x.y += x.v * dt; busy = true; if (x.y <= y) { x.y = y; wv += Math.min(3.4, -x.v * 0.55); x.v = 0; api.land?.(x); } } else { x.y = y; x.v = 0; } x.g.position.y = x.y; x.g.scale.set(1 + p * x.sq * 0.16, s, 1 + p * x.sq * 0.16); y += x.h * s; });
      hNow = y; for (let i = gone.length - 1; i >= 0; i--) { const q = gone[i]; q.t += dt * 3.2; if (q.t >= 1 || still) { root.remove(q.x.g); gone.splice(i, 1); } else { q.x.g.position.x = q.d * q.t * 3.2; q.x.g.position.y = q.x.y + q.t * 0.4; q.x.g.scale.setScalar(tiny(1 - q.t)); } busy = true; }
      return busy;
    },
  };
  return api;
}
// Crumbs that jump out of the crust.
function crumbs(root, n = 110) {
  const m = inst(flakeGeo(), M0.flake, [...Array(n)].map((_, i) => ({ p: [0, -9, 0], s: 0.0001, c: ['#f2ac42', '#d97f22', '#ffc765', '#fbe8bf'][i % 4] }))); m.castShadow = false; root.add(m);
  const P = [...Array(n)].map(() => ({ l: 0 })); let k = 0;
  return {
    burst(c, y, r = 1.05, f = 1) { for (let i = 0; i < c; i++) { const p = P[k++ % n], a = Math.random() * 6.283, s = (1 + Math.random() * 2.6) * f; Object.assign(p, { x: Math.cos(a) * r, y: y + (Math.random() - 0.5) * 0.25, z: Math.sin(a) * r, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 1.2 + Math.random() * 3 * f, l: 1, s: 0.012 + Math.random() * 0.03, a }); } },
    update(dt) { let busy = false; P.forEach((p, i) => { if (p.l <= 0) return; busy = true; p.vy -= 10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.5; p.vz *= 0.5; p.l -= 0.12; } p.l -= dt * 0.55; tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.a + p.l * 9, p.l * 6, 0); tmp.scale.setScalar(tiny(p.s * clamp(p.l * 3, 0, 1))); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); if (busy) m.instanceMatrix.needsUpdate = true; return busy; },
  };
}
// A sheet of greaseproof paper with the name printed over it.
function paper(M, S = 3.4) {
  const g = new PlaneGeometry(S, S, 40, 40), p = g.attributes.position; g.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.max(Math.abs(x), Math.abs(z)); p.setY(i, 0.004 + smooth(0.95, S / 2, r) * (0.03 + 0.14 * noise2(x * 1.6 + 4, z * 1.6 + 7)) + 0.02 * noise2(x * 6, z * 6) * smooth(0.8, 1.3, r)); } g.computeVertexNormals();
  const t = tex(1024, 1024, (c) => { c.fillStyle = '#fffaf3'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#d5286c'; c.font = '400 104px ' + FACE; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) c.fillText('रतजगा', q * 330 + (r % 2 ? 165 : 0) - 30, r * 165 + 24); });
  const m = new Mesh(g, std('#ffffff', 0.62, 0, { map: t, side: DoubleSide })); m.receiveShadow = true; m.castShadow = true; return m;
}
