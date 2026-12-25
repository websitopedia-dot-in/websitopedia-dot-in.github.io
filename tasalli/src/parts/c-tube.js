/* ---------- a blood tube: glass, cap, liquid that stays level, a label ---------- */

const CAP = { lav: '#7d59cf', gold: '#f0b021', grey: '#878e9d', blue: '#7fc4ee' };
const BLOOD = '#74101f', TOP = '#a52c3f';
const TR = 0.5, TL = 5.4, IR = 0.45; // outer radius, length to the rim, inner radius

// The cap: a ribbed skirt with a recessed top.
function capMesh(c) {
  const g = new Group(), m = new MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const geo = lathe([[0.5, -0.02], [0.61, 0], [0.635, 0.04], [0.65, 0.95], [0.63, 1.04], [0.58, 1.08], [0.4, 1.08], [0.36, 1.03], [0.34, 0.86], [0, 0.84]], 72), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { // ribs down the side
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.6 || y < 0.03 || y > 1) continue;
    const k = 1 + (Math.round(Math.atan2(z, x) / 6.28319 * 72) % 2 ? 0.022 : -0.012); p.setX(i, x * k); p.setZ(i, z * k);
  }
  geo.computeVertexNormals(); geo.rotateY(Math.PI); g.add(new Mesh(geo, m)); return g; // the seam faces away
}
// The label is a sheet wrapped round the glass. Text runs along the tube.
function wrapGeo(y0, y1, half, r = TR + 0.012, up = false) {
  const A = 40, B = 2, pos = [], uv = [], idx = [];
  for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) {
    const s = b / B, th = lerp(-half, half, a / A); pos.push(Math.sin(th) * r, lerp(y0, y1, s), Math.cos(th) * r); if (up) uv.push(a / A, s); else uv.push(s, 1 - a / A);
    if (a < A && b < B) { const i = b * (A + 1) + a; idx.push(i, i + 1, i + A + 2, i, i + A + 2, i + A + 1); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bars(g, x, y, w, h, seed, vertical) {
  const R = rng(seed); let q = 0; g.fillStyle = '#241340'; const len = vertical ? h : w;
  while (q < len) { const t = 2 + ((R() * 3) | 0) * 2.4; if (vertical) g.fillRect(x, y + q, w, t); else g.fillRect(x + q, y, t, h); q += t + 2.5 + ((R() * 3) | 0) * 2.2; }
}
// Points spread evenly through the inside, to work out how high the liquid stands at any tilt.
const PTS = (() => { const R = rng(4), l = []; while (l.length < 1400) { const x = (R() * 2 - 1) * IR, z = (R() * 2 - 1) * IR, y = R() * (TL - 0.38); if (x * x + z * z > IR * IR) continue; if (y < IR && x * x + z * z + (y - IR) ** 2 > IR * IR) continue; l.push(V(x, y, z)); } return l; })();
const hs = new Float32Array(PTS.length);

/* A tube standing on y = 0 with its cap at the top. fill is 0 to 1.
   level(slosh) must run after the tube has moved: the liquid is cut by a flat world plane. */
function tube(M, { cap = 'lav', fill = 0.55, map = null, rim = true } = {}) {
  const g = new Group();
  const inner = lathe([[0, 0], ...Array.from({ length: 9 }, (_, i) => { const a = (i + 1) / 9 * Math.PI / 2; return [Math.sin(a) * IR, IR - Math.cos(a) * IR]; }), [IR, TL]], 48);
  { const p = inner.attributes.position, u = inner.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5, p.getY(i) / TL); }
  const plane = new Plane(V(0, -1, 0), 0);
  const body = new MeshPhysicalMaterial({ color: map ? '#ffffff' : BLOOD, map, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.1, clippingPlanes: [plane] });
  const top = new MeshBasicMaterial({ color: TOP, side: BackSide, clippingPlanes: [plane] });
  const liq = new Group(); liq.add(new Mesh(inner, body), new Mesh(inner, top)); g.add(liq);
  const shell = lathe([[0, 0], ...Array.from({ length: 10 }, (_, i) => { const a = (i + 1) / 10 * Math.PI / 2; return [Math.sin(a) * TR, TR - Math.cos(a) * TR]; }), [TR, TL + 0.02]], 56); shell.translate(0, -0.05, 0);
  const s1 = new Mesh(shell, M.glassIn), s2 = new Mesh(shell, M.glass); s1.renderOrder = 1; s2.renderOrder = 3; g.add(s1, s2);
  if (rim) { // two soft window streaks on the glass
    const st = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
    const a = new Mesh(wrapGeo(0.5, TL - 0.1, 0.05, TR + 0.02), st); a.rotation.y = -0.98; a.renderOrder = 4; const b = new Mesh(wrapGeo(0.7, TL - 0.3, 0.022, TR + 0.02), st.clone()); b.material.opacity = 0.3; b.rotation.y = 0.98; b.renderOrder = 4; g.add(a, b);
  }
  const c = capMesh(CAP[cap]); c.position.y = TL - 0.14; g.add(c); g.add(cyl(IR - 0.005, IR - 0.03, 0.42, std('#3a3148', 0.7), 0, TL - 0.17, 0, 40)); // the rubber stopper
  const w = new Vector3(), T = { g, liq, plane, fill, body, top, cap: c, h: null };
  T.level = (sx = 0, sz = 0) => {
    if (T.fill < 0.004) { liq.visible = false; return; } liq.visible = true;
    g.updateWorldMatrix(true, false); const e = g.matrixWorld.elements, n = V(sx, 1, sz).normalize();
    for (let i = 0; i < PTS.length; i++) { const p = PTS[i]; w.set(e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]); hs[i] = w.dot(n); }
    hs.sort(); const q = clamp(T.fill, 0, 1) * (hs.length - 1), i = Math.floor(q), h = lerp(hs[i], hs[Math.min(hs.length - 1, i + 1)], q - i);
    plane.normal.copy(n).negate(); plane.constant = h;
  };
  return T;
}
