/* ---------- straw, rain, noon, the drum, two clods, and the neighbours' fields ---------- */

function blob(detail, lump, seed) {
  let g = new IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = N16(x * 0.12 + z * 0.09 + seed * 0.31, y * 0.12 - z * 0.07 + seed * 0.17), f = N64(x * 0.11 + z * 0.13 + seed, y * 0.11 + z * 0.05), k = 1 - lump / 2 + lump * n + (f - 0.5) * lump * 0.45; p.setXYZ(i, x * k, y * k, z * k); c.fill(0.62 + 0.55 * f, i * 3, i * 3 + 3); }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

function makeStraw() {
  const u = { value: 0 }, R = rng(8), parts = [];
  for (let i = 0; i < 7; i++) { const L = 0.1 + R() * 0.12, b = new BoxGeometry(L, 0.0035, 0.007 + R() * 0.004); b.deleteAttribute('uv'); b.rotateZ((R() - 0.5) * 0.25); b.rotateY(R() * 3.14); b.translate((R() - 0.5) * 0.12, 0.006 + i * 0.0035, (R() - 0.5) * 0.12); const n = b.attributes.position.count, c = new Float32Array(n * 3), k = col(['#e6c876', '#cfa850', '#f0dc9c', '#b98f44'][i % 4]); for (let j = 0; j < n; j++) c.set([k.r, k.g, k.b], j * 3); b.setAttribute('color', new BufferAttribute(c, 3)); parts.push(b); }
  const list = []; for (let i = 0; i < (low ? 340 : 620); i++) { const x = (R() - 0.5) * (W - 0.1), z = (R() - 0.5) * (D - 0.1); list.push({ p: [x, topY(x, z) + R() * 0.014, z], r: [(R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3], s: 0.85 + R() * 0.4 }); }
  const m = std('#ffffff', 0.85, 0, { vertexColors: true });
  m.onBeforeCompile = (s) => { s.uniforms.uS = u; s.vertexShader = `uniform float uS;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; { float ph = fract(instanceMatrix[3].x * 7.13 + instanceMatrix[3].z * 5.71), k = clamp(uS * 1.7 - ph * 0.7, 0.0, 1.0); transformed *= step(0.001, k); transformed.y += (1.0 - k) * (1.0 - k) * 0.9; }`); };
  const mesh = inst(mergeGeometries(parts), m, list); return { mesh, u };
}

function makeRain() {
  const R = rng(14), list = []; for (let i = 0; i < 190; i++) list.push({ p: [(R() - 0.5) * W * 1.02, 0, (R() - 0.5) * D * 1.05], s: [1, 0.7 + R() * 0.6, 1] });
  const u = { value: 0 }, m = new MeshBasicMaterial({ color: '#f3f8ff', transparent: true, opacity: 0.75, depthWrite: false });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = uTime; s.uniforms.uS = u; s.vertexShader = `uniform float uTime, uS;\n${s.vertexShader}`.replace('#include <begin_vertex>', `vec3 transformed = position; { float ph = fract(instanceMatrix[3].x * 9.7 + instanceMatrix[3].z * 13.3), f = fract(uTime * 1.35 + ph); transformed *= step(ph * 0.999, uS); transformed.y += (1.0 - f) * 1.35 / instanceMatrix[1].y; }`); };
  const mesh = inst(new CylinderGeometry(0.0022, 0.0022, 0.1, 4), m, list, false); mesh.receiveShadow = false; mesh.visible = false;
  // muddy water over the edge
  const T = new Threads(), mud = col('#9a6a40'), mud2 = col('#7b5030');
  for (let i = 0; i < 17; i++) { const f = i % 4 === 3 ? 'side' : 'front', w = (f === 'front' ? FX : FZ) - 0.06; let x = (R() - 0.5) * 2 * w, y = 0.006; const L = 0.28 + R() * 0.55, pts = []; for (let k = 0; k <= 16; k++) { pts.push([x, y, k / 16 * 0.9 + R() * 0.02]); y -= L / 16; x += (R() - 0.5) * 0.022; } const r = 0.007 + R() * 0.011; T.tube(f, pts, r, r * 0.7, mud, mud2, 0.35); T.knot(f, x, y, r * 1.2, 0.93, mud2); }
  const run = { value: 0 }, tm = threadMat(run, 'vT = aT + 0.0;'); tm.roughness = 0.12; tm.emissiveIntensity = 0; const trick = T.done(tm); return { mesh, u, trick, run };
}

function makeThermo() {
  const g = new Group(), glass = std('#eef4f6', 0.15, 0, { transparent: true, opacity: 0.55 }), red = std('#d8261c', 0.4, 0, { emissive: '#d8261c', emissiveIntensity: 0.35 }), plate = std('#fbf6e6', 0.6);
  const p = new Mesh(new BoxGeometry(0.15, 0.62, 0.018), plate); p.position.y = 0.36; g.add(p);
  const marks = []; for (let i = 0; i <= 10; i++) { const b = new BoxGeometry(i % 5 ? 0.028 : 0.05, 0.007, 0.004); b.translate(0.045, 0.13 + i * 0.046, 0.011); marks.push(b); } g.add(new Mesh(mergeGeometries(marks), std('#231c1a', 0.8)));
  const tube = new Mesh(new CylinderGeometry(0.021, 0.021, 0.54, 16), glass); tube.position.set(-0.02, 0.37, 0.022); g.add(tube);
  const bulb = new Mesh(new SphereGeometry(0.036, 20, 14), red); bulb.position.set(-0.02, 0.09, 0.024); g.add(bulb);
  const bar = new Mesh(new CylinderGeometry(0.0145, 0.0145, 1, 14).translate(0, 0.5, 0), red); bar.position.set(-0.02, 0.1, 0.022); g.add(bar);
  const stake = new Mesh(new CylinderGeometry(0.014, 0.004, 0.3, 10), std('#8d949c', 0.35, 0.8)); stake.position.y = -0.06; g.add(stake);
  g.traverse((o) => { if (o.isMesh && o !== tube) o.castShadow = true; }); g.position.set(0.56, 0, FZ - 0.17); g.rotation.set(-0.07, 0.25, 0.04); return { g, bar };
}

/* The 200 litre drum. Its wall lets the level show through. */
const DR = 0.28, DH = 0.82, DX = 0.3, DZ = -0.02;
function makeDrum() {
  const g = new Group(); g.position.set(DX, 0.015, DZ);
  const wall = std('#2b5fd0', 0.32, 0, { transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false }), solid = std('#2456c4', 0.4);
  const w = new Mesh(new CylinderGeometry(DR, DR * 0.98, DH, 48, 1, true), wall); w.position.y = DH / 2; w.renderOrder = 3; g.add(w);
  for (const [y, r] of [[0.012, 0.016], [DH * 0.33, 0.011], [DH * 0.66, 0.011], [DH, 0.017]]) { const t = new Mesh(new TorusGeometry(DR, r, 10, 56), solid); t.rotation.x = Math.PI / 2; t.position.y = y; t.castShadow = true; g.add(t); }
  const wood = std('#7a5636', 0.9), liqM = std('#5a7ea0', 0.18), liq = new Mesh(new CylinderGeometry(DR * 0.965, DR * 0.95, 1, 48).translate(0, 0.5, 0), liqM); liq.position.y = 0.012; g.add(liq);
  const foam = inst(new SphereGeometry(1, 10, 6), std('#e9dcae', 0.5), Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, r = DR * 0.9 * Math.sqrt((i + 0.5) / 34), s = 0.007 + (i % 5) * 0.003; return { p: [Math.cos(a) * r, 0, Math.sin(a) * r], s: [s, s * 0.5, s] }; }), false); g.add(foam);
  const stick = new Group(), st = new Mesh(new CylinderGeometry(0.013, 0.016, 1.12, 10), wood); st.position.y = 0.52; st.rotation.z = 0.2; st.castShadow = true; stick.add(st); g.add(stick);
  // a tap near the ground, and what runs from it
  const tap = new Mesh(new CylinderGeometry(0.018, 0.018, 0.09, 12), std('#c9a24a', 0.3, 0.8)); tap.rotation.x = Math.PI / 2; tap.position.set(-0.07, 0.09, DR + 0.03); g.add(tap);
  const flow = new Group(), fm = std('#6d6a2c', 0.14); const curve = new CatmullRomCurve3([V(-0.07, 0.085, DR + 0.07), V(-0.07, 0.07, DR + 0.12), V(-0.07, 0.0, DR + 0.145)]); const fp = curve.getPoints(12), fl = new Plant(2); fl.stem(fp.map((v) => [v.x, v.y, v.z]), 0.012, 0.016, col('#6d6a2c'), col('#6d6a2c')); flow.add(new Mesh(fl.done(), fm)); const pud = new Mesh(new CylinderGeometry(0.16, 0.18, 0.012, 32), fm); pud.position.set(-0.09, 0.012, DR + 0.16); pud.scale.set(1.5, 1, 0.7); flow.add(pud); g.add(flow);

  // what goes in: each one starts in the air above the drum
  const Rg = rng(6), things = {}, add = (k, o) => { o.traverse((x) => { if (x.isMesh) x.castShadow = true; }); const h = new Group(); h.add(o); h.visible = false; g.add(h); const e = ease(0); e.rate = 1.15; things[k] = { h, e }; };
  const dung = new Group(), dm = std('#6b5a2b', 0.95, 0, { vertexColors: true }); for (let i = 0; i < 6; i++) { const b = new Mesh(blob(2, 0.4, i), dm); b.scale.set(0.07, 0.045, 0.07); b.position.set((Rg() - 0.5) * 0.2, i * 0.05, (Rg() - 0.5) * 0.2); dung.add(b); } add('dung', dung);
  const pour = (c, r) => { const o = new Group(), m = std(c, 0.15, 0, { transparent: true, opacity: 0.88 }); const b = new Mesh(new CylinderGeometry(r, r * 0.6, 0.7, 14), m); b.position.y = 0.2; o.add(b); return o; };
  add('urine', pour('#e8b93a', 0.022)); add('water', pour('#cfe6ff', 0.06));
  const jag = new Group(), jm = std('#8a4a16', 0.45, 0, { vertexColors: true }); for (let i = 0; i < 2; i++) { const b = new Mesh(blob(2, 0.22, i + 9), jm); b.scale.set(0.075, 0.05, 0.075); b.position.set(i * 0.1 - 0.05, i * 0.07, 0); jag.add(b); } add('jaggery', jag);
  add('flour', new Group().add(inst(new IcosahedronGeometry(1, 0), std('#f6e3ad', 1), Array.from({ length: 130 }, () => { const a = Rg() * 6.28, r = Rg() * 0.07; return { p: [Math.cos(a) * r, Rg() * 0.5, Math.sin(a) * r], s: 0.006 + Rg() * 0.009 }; }))));
  add('soil', new Group().add(inst(new IcosahedronGeometry(1, 0), std('#4a3024', 1), Array.from({ length: 60 }, () => { const a = Rg() * 6.28, r = Rg() * 0.06; return { p: [Math.cos(a) * r, Rg() * 0.3, Math.sin(a) * r], s: 0.009 + Rg() * 0.014 }; }))));
  const level = ease(0.03, 2.2), tone = ease(0, 2), flowing = ease(0, 4), clear = col('#8fb9dc'), brew = col('#6d6a2c');
  return { g, things, level, tone, flowing, show: ease(0, 5),
    tick(t) {
      for (const k in things) { const { h, e } = things[k]; h.visible = e.v > 0.001 && e.v < 1; const f = e.v; h.position.y = lerp(1.25, 0.12 + level.v * DH, f * f); h.scale.setScalar(smooth(0, 0.15, f) * (1 - smooth(0.93, 1, f) * 0.9)); }
      liq.scale.y = Math.max(0.004, level.v * (DH - 0.05)); liqM.color.copy(clear).lerp(brew, tone.v); foam.position.y = 0.014 + liq.scale.y; foam.visible = tone.v > 0.45 && level.v > 0.4; foam.rotation.y = -t * 0.5; stick.rotation.y = reduce ? 0.6 : t * 1.1; flow.visible = flowing.v > 0.4 && level.v > 0.04; fm.color.copy(brew);
    } };
}

/* The drop test. One tired clod, one living clod, a plank, one metre of air. */
function makeClods() {
  const g = new Group(), R = rng(41), wood = std('#a9794a', 0.85);
  const plank = new Mesh(new BoxGeometry(1.5, 0.045, 0.56), wood); plank.position.set(0, 0.05, 0.14); plank.castShadow = plank.receiveShadow = true; g.add(plank);
  const grain = []; for (let i = 0; i < 6; i++) { const b = new BoxGeometry(1.5, 0.002, 0.004); b.translate(0, 0.0735, -0.1 + i * 0.095); grain.push(b); } g.add(new Mesh(mergeGeometries(grain), std('#7d5631', 0.9)));
  const Y = 0.075, pz = 0.14, clodT = std('#8d7a69', 1, 0, { vertexColors: true }), clodL = std('#4a3227', 1, 0, { vertexColors: true });
  const tired = { x: -0.4, t: 0, parts: [], state: 0 }, living = { x: 0.4, t: 0, state: 0 };
  [[-0.05, 0.13, 0.03, 0.15, -0.06, 0.02], [0.09, 0.12, 0.05, 0.12, 0.09, 0.06], [0.01, 0.2, -0.06, 0.105, 0.02, -0.17]].forEach(([x, y, z, r, ex, ez], i) => { const m = new Mesh(blob(4, 0.5, i + 3), clodT); m.scale.set(r, r * 0.92, r); m.castShadow = m.receiveShadow = true; g.add(m); tired.parts.push({ m, a: [x, y, z], b: [x + ex, r * 0.82, z + ez], r: (i - 1) * 0.5 }); });
  const core = new Mesh(blob(4, 0.42, 15), clodL); core.scale.set(0.165, 0.16, 0.165); core.castShadow = true; g.add(core);
  const N = low ? 260 : 520, bits = []; const crumbs = inst(new IcosahedronGeometry(1, 1), std('#ffffff', 1), Array.from({ length: N }, (_, i) => { const r = i < 26 ? 0.024 + R() * 0.018 : 0.006 + Math.pow(R(), 2) * 0.016; return { p: [0, 0, 0], s: r, c: col('#4f362a').multiplyScalar(0.7 + R() * 0.75) }; })); g.add(crumbs);
  for (let i = 0; i < N; i++) { const a = R() * 6.283, u = R() * 2 - 1, q = Math.cbrt(R()) * 0.15, s = Math.sqrt(1 - u * u), r = i < 26 ? 0.03 : 0.012, fr = 0.03 + Math.pow(R(), 0.75) * (i < 26 ? 0.15 : 0.31), fx = Math.cos(a) * fr * 1.05, fz = Math.sin(a) * fr * 0.78; bits.push({ p: [Math.cos(a) * s * q, 0.15 + u * q, Math.sin(a) * s * q], f: [fx, r * 0.6 + Math.max(0, 0.085 - fr * 0.36) * R(), fz], h: 0.05 + R() * 0.17, d: R() * 0.12, r: r / 1, s: (i < 26 ? 0.024 : 0.007) + R() * (i < 26 ? 0.02 : 0.011), w: R() * 9 }); }
  // each drop: 0..LIFT back up, then the fall, then the landing
  const LIFT = 0.4, FALL = 0.45, END = 1.7, HOLD = 0.92;
  const h = (c) => { if (c.state === 0) return HOLD; if (c.t < LIFT) return HOLD; const f = clamp((c.t - LIFT) / FALL, 0, 1); return HOLD * (1 - f * f); };
  function pose() {
    const k = (c) => (c.state === 0 ? 0 : clamp((c.t - LIFT - FALL) / 0.85, 0, 1));
    const a = k(tired), ha = h(tired), e = 1 - Math.pow(1 - clamp(a * 2.2, 0, 1), 3), hop = a > 0 && a < 0.5 ? Math.sin(a * 2 * Math.PI) * 0.045 : 0;
    tired.parts.forEach(({ m, a: p, b, r }) => { m.position.set(tired.x + lerp(p[0], b[0], e), Y + ha + lerp(p[1], b[1], e) + hop, pz + lerp(p[2], b[2], e)); m.rotation.set(e * r * 0.6, r + e * r, e * r); });
    const l = k(living), hl = h(living); core.visible = l === 0; core.position.set(living.x, Y + hl + 0.155, pz);
    bits.forEach((b, i) => { const s = clamp((l - b.d) / (1 - b.d) * 1.5, 0, 1), q = 1 - Math.pow(1 - s, 2.2); tmp.position.set(living.x + lerp(b.p[0], b.f[0], q), Y + hl + lerp(b.p[1], b.f[1], q) + b.h * 4 * q * (1 - q) * (l > 0 ? 1 : 0), pz + lerp(b.p[2], b.f[2], q)); tmp.rotation.set(b.w * q, b.w, 0); tmp.scale.setScalar(b.s); tmp.updateMatrix(); crumbs.setMatrixAt(i, tmp.matrix); }); tmp.rotation.set(0, 0, 0); crumbs.instanceMatrix.needsUpdate = true;
  }
  pose();
  return { g, drop(k) { const c = k === 'living' ? living : tired; c.t = c.state ? 0 : LIFT * 0.6; c.state = 1; if (reduce) c.t = END; }, reset() { tired.state = living.state = 0; pose(); }, tick(dt) { let b = false; for (const c of [tired, living]) if (c.state && c.t < END) { c.t += dt; b = true; } if (b || reduce) pose(); return b; } };
}

/* One block is one acre. Neighbouring blocks rise until there are enough for the order. */
function makeFields() {
  const g = new Group(), GAP = 0.13, cells = []; for (let c = 0; c < 9; c++) for (let r = 0; r < 9; r++) cells.push([c, r]); cells.sort((a, b) => Math.max(a[0] * 0.92, a[1] * 0.68) - Math.max(b[0] * 0.92, b[1] * 0.68) || a[0] + a[1] - b[0] - b[1]); cells.shift();
  const MAX = 72, body = inst(new BoxGeometry(W, H, D).translate(0, -H / 2, 0), soilMat(false), Array.from({ length: MAX }, () => ({ p: [0, -9, 0] }))), top = inst(new PlaneGeometry(W, D).rotateX(-Math.PI / 2), soilMat(true), Array.from({ length: MAX }, () => ({ p: [0, -9, 0] })), false); g.add(body, top);
  const n = ease(0); n.rate = 22; let need = 0; const PX = 7, PZ = low ? 3 : 4, uUp = { value: 1 }, sets = {}; let cur = null, last = -1, lastK = '';
  const at = (i) => [-cells[i][0] * (W + GAP), -cells[i][1] * (D + GAP)];
  function crop(k) { if (!sets[k]) { const m = inst(plantGeo(k, true), plantMat(uUp), Array.from({ length: MAX * PX * PZ }, () => ({ p: [0, -9, 0] }))); m.castShadow = !low && !coarse; sets[k] = m; g.add(m); } for (const q in sets) sets[q].visible = q === k; cur = sets[k]; }
  return { g, n, crop, want(c) { need = Math.min(MAX, c); n.to = need ? need + 5 : 0; last = -1; }, extent: (N) => { let x = 0, z = 0; for (let i = 0; i < N - 1; i++) { const [a, b] = at(i); x = Math.min(x, a); z = Math.min(z, b); } return [x, z]; },
    tick(k) {
      if (!cur || (n.v === last && k === lastK)) return; last = n.v; lastK = k; const R = rng(3); g.visible = n.v > 0.01;
      for (let i = 0; i < Math.min(need, Math.ceil(n.v)); i++) {
        const q = smooth(0, 5, n.v - i), [x, z] = at(i); tmp.position.set(x, q > 0 ? -(1 - q) * 1.4 : -9, z); tmp.scale.set(q > 0 ? 1 : 0, Math.max(0.001, q), q > 0 ? 1 : 0); tmp.updateMatrix(); body.setMatrixAt(i, tmp.matrix); top.setMatrixAt(i, tmp.matrix);
        for (let a = 0; a < PX; a++) for (let b = 0; b < PZ; b++) { const e = i * PX * PZ + a * PZ + b, s = smooth(0.6, 1, q); tmp.position.set(x + ((a + 0.5) / PX - 0.5) * W + (R() - 0.5) * 0.12, s > 0 ? -(1 - q) * 1.4 : -9, z + ((b + 0.5) / PZ - 0.5) * D + (R() - 0.5) * 0.1); tmp.rotation.y = R() * 6; tmp.scale.setScalar(s * (SPECIES[k].h < 0.7 ? 1.55 : 1.06)); tmp.updateMatrix(); cur.setMatrixAt(e, tmp.matrix); }
        tmp.rotation.y = 0;
      }
      const nn = Math.min(need, Math.ceil(n.v)); body.count = top.count = nn; cur.count = nn * PX * PZ;
      tmp.scale.setScalar(1); body.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = cur.instanceMatrix.needsUpdate = true;
    } };
}
