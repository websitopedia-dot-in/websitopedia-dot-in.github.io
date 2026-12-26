/* ---------- the stone, its flour, and the hills behind ---------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; }

// pitted basalt, tileable: used as relief
const pits = canvasTex(512, 512, (g, S) => {
  const R = rng(4); g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { const x = R() * S, y = R() * S, r = 0.6 + Math.pow(R(), 5) * 7, k = R(); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox < -9 || x + ox > S + 9 || y + oy < -9 || y + oy > S + 9) continue; g.fillStyle = k < 0.62 ? `rgba(20,20,20,${0.25 + R() * 0.3})` : `rgba(235,235,235,${0.1 + R() * 0.18})`; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.6 + k * 0.4), k * 6, 0, TAU); g.fill(); } }
}, false);
pits.wrapS = pits.wrapT = RepeatWrapping;
const relief = (n, m = n) => { const t = pits.clone(); t.repeat.set(n, m); t.needsUpdate = true; return t; };

// the face of a millstone: rows of chisel pecks, flour caught in them
function faceTex(S, rad, inner, flour) {
  return canvasTex(S, S, (g) => {
    const R = rng(9), k = S / 2 / rad, c = S / 2; g.fillStyle = '#383d45'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const a = R() * TAU, r = Math.sqrt(R()) * c, z = (10 + R() * 60) * S / 2048; g.fillStyle = R() < 0.5 ? 'rgba(18,20,26,.12)' : 'rgba(120,130,145,.07)'; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, z, 0, TAU); g.fill(); }
    for (let r = inner; r < rad - 0.18; r += 0.26) { const n = Math.round(TAU * r / 0.23); for (let i = 0; i < n; i++) { const a = (i + (Math.round(r / 0.26) % 2) * 0.5 + (R() - 0.5) * 0.25) / n * TAU, rr = r + (R() - 0.5) * 0.05, near = flour * Math.exp(-Math.max(0, r - inner) / 1.5) * (0.5 + R() * 0.7) + (R() < 0.035 ? 0.5 : 0); g.save(); g.translate(c + Math.cos(a) * rr * k, c + Math.sin(a) * rr * k); g.rotate(a); g.fillStyle = 'rgba(12,13,17,.75)'; g.beginPath(); g.ellipse(0, 0, 0.085 * k, 0.036 * k, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,158,170,.32)'; g.beginPath(); g.ellipse(0.012 * k, 0.03 * k, 0.075 * k, 0.012 * k, 0, 0, TAU); g.fill(); if (near > 0.12) { g.fillStyle = `rgba(247,239,223,${Math.min(0.92, near)})`; g.beginPath(); g.ellipse(0, 0, 0.07 * k, 0.028 * k, 0, 0, TAU); g.fill(); } g.restore(); } }
  });
}
// a flat ring or disc with uv from above
function disc(r0, r1, seg = 128) { const g = r0 ? new RingGeometry(r0, r1, seg, 3) : new CircleGeometry(r1, seg); g.rotateX(-PI / 2); return g; }
const discUV = (g, r) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / r / 2, 0.5 + p.getZ(i) / r / 2); return g; };

const uCut = { value: 0 }, uAim = { value: 0 }; // how far the upper stone is opened, and towards whom
function cutaway(m) { // hides a slice of the upper stone, fixed in space while the stone turns under it
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = uCut; s.uniforms.uAim = uAim; s.vertexShader = `varying vec3 vWd;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWd = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = `varying vec3 vWd; uniform float uCut, uAim;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat aa = atan(vWd.x, vWd.z) - uAim; aa = atan(sin(aa), cos(aa)); if (uCut > .001 && abs(aa) < uCut) discard;');
  };
  return m;
}

// a heap that lies in a ring round the upper stone
function ringHeap(r0, r1, h, seg = Q(72, 110, 160)) {
  const g = new BufferGeometry(), M = 9, p = [], ix = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, nx = Math.cos(a), nz = Math.sin(a), w = 0.75 + noise(nx * 3 + 9, nz * 3 + 9, 1) * 0.5; for (let j = 0; j <= M; j++) { const t = j / M, r = lerp(r0, r0 + (r1 - r0) * w, t), y = h * w * Math.pow(Math.sin(PI * Math.pow(t, 0.75)), 1.15) * (0.86 + noise(nx * 14 + 4, nz * 14, t * 5) * 0.28); p.push(nx * r, y, nz * r); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// a heap on a plate
function heap(r, h, seed = 1, seg = 48) { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(new Vector2(Math.max(0.0001, r * t), h * Math.pow(Math.cos(t * PI / 2), 1.25))); } const g = new LatheGeometry(pts.reverse(), seg); return warp(g, (x, y, z) => { const n = noise(x * 5 + seed * 7, y * 5, z * 5 + seed); return [x * (0.93 + n * 0.14), y * (0.9 + n * 0.2), z * (0.93 + n * 0.14)]; }); }

function world(scene) {
  const base = new Group(); scene.add(base); // everything that turns
  const R = 10, S = Q(1024, 2048, 2048), top = std('#ffffff', 0.86, 0, { map: faceTex(S, R, 3.2, 0.95), bumpMap: relief(26), bumpScale: 1.3 }), side = std('#40454e', 0.9, 0, { bumpMap: relief(40, 3), bumpScale: 2.2 });
  const face = mesh(discUV(disc(0, R - 0.16, 160), R), top, base); face.castShadow = false;
  const prof = [[R - 0.16, 0], [R - 0.05, -0.04], [R, -0.16], [R + 0.03, -0.8], [R - 0.02, -1.9], [R + 0.05, -3.2], [R, -6]].map((q) => new Vector2(...q)); const rim = new LatheGeometry(prof.reverse(), 200); warp(rim, (x, y, z) => { const n = (noise(x * 2.4 + 20, y * 2.4, z * 2.4 + 20) - 0.5) * 0.09 * (y < -0.1 ? 1 : 0.3); const k = 1 + n / R; return [x * k, y, z * k]; }); const wall = mesh(rim, side, base); wall.castShadow = false;
  // loose grain that never made it to the eye of the stone
  const R2 = rng(77), nG = Q(90, 170, 300), gr = many(grainGeo(6, 5), std('#d89a3c', 0.55), nG, base); gr.castShadow = false; const clear = (x, z) => { for (let k = 1; k < N; k++) if (k !== 3 && Math.hypot(x - Math.sin(k * STEP) * RS, z - Math.cos(k * STEP) * RS) < 2.25) return false; return true; }; for (let i = 0; i < nG; i++) { let x, z; do { const a = R2() * TAU, r = 4.2 + R2() * 5.4; x = Math.sin(a) * r; z = Math.cos(a) * r; } while (!clear(x, z)); put(gr, i, x, 0.035, z, 0, R2() * TAU, (R2() - 0.5) * 0.3, 0.085 + R2() * 0.03); }

  // the upper stone
  const hub = new Group(); base.add(hub); const upper = new Group(); hub.add(upper); const H = 0.95, eye = 0.52;
  const um = cutaway(std('#4a505a', 0.88, 0, { bumpMap: relief(9), bumpScale: 2, side: DoubleSide })), us = cutaway(std('#454a54', 0.9, 0, { bumpMap: relief(14, 1), bumpScale: 2.4 }));
  const domed = [[eye, H - 0.1], [eye + 0.14, H + 0.02], [1.3, H + 0.09], [2.3, H + 0.06], [HUB - 0.16, H - 0.05], [HUB - 0.02, H - 0.2]].map((q) => new Vector2(...q)); mesh(new LatheGeometry(domed, 96), um, upper);
  mesh(new LatheGeometry([[HUB - 0.02, H - 0.2], [HUB + 0.02, H * 0.5], [HUB - 0.02, 0.05]].reverse().map((q) => new Vector2(...q)), 120), us, upper); mesh(new LatheGeometry([[eye, 0.03], [eye, H - 0.1]].reverse().map((q) => new Vector2(...q)), 40), cutaway(std('#2b2f36', 0.95, 0, { side: DoubleSide })), upper);
  // two carved rings on top, filled with flour
  for (const r of [1.15, 2.62]) { const m = mesh(new TorusGeometry(r, 0.022, 6, 100), cutaway(std('#cfc7b6', 0.95)), upper, 0, H + (r < 2 ? 0.085 : 0.012), 0); m.rotation.x = PI / 2; m.castShadow = false; }
  const wood = std('#a5642f', 0.6), peg = mesh(new LatheGeometry([[0.001, 1.32], [0.1, 1.3], [0.17, 1.2], [0.13, 1.02], [0.12, 0.3], [0.15, 0], [0.15, -0.2]].map((q) => new Vector2(...q)), 20), wood, upper, 0, H, -2.05); const band = mesh(new CylinderGeometry(0.165, 0.175, 0.1, 20), std(COPPER, 0.3, 0.9), upper, 0, H + 0.08, -2.05); band.castShadow = false;
  const pile = mesh(at(heap(0.46, 0.34, 3), 0, 0, 0), std('#d89a3c', 0.6), hub, 0, H - 0.14, 0); const pg = many(grainGeo(7, 5), std('#e2a545', 0.5), 60, hub); for (let i = 0; i < 60; i++) { const a = R2() * TAU, r = Math.sqrt(R2()) * 0.42; put(pg, i, Math.sin(a) * r, H - 0.12 + 0.34 * Math.cos(r / 0.46 * 1.5), Math.cos(a) * r, R2(), R2() * TAU, R2(), 0.1); }
  const flour = mesh(ringHeap(HUB - 0.12, HUB + 0.95, 0.34), std(FLOUR, 0.95), hub);

  // the ground and the flat-topped hills west of Nashik
  const land = new Mesh(new CircleGeometry(160, 48), new MeshBasicMaterial({ color: 0x888888 })); land.rotation.x = -PI / 2; land.position.y = -6; scene.add(land);
  const hills = [ // each hill: where, half width, height, how wide the foot spreads
    [66, 0.8, [[-0.62, 0.13, 10, 0.2], [-0.2, 0.04, 11.4, 0.16], [0.24, 0.07, 10.6, 0.2], [0.62, 0.16, 9.4, 0.2]]], [92, 0.42, [[-0.78, 0.2, 11.6, 0.2], [-0.06, 0.07, 12.8, 0.18], [0.1, 0.02, 14.8, 0.1], [0.42, 0.1, 12.4, 0.2]]]].map(([r, k, L], q) => {
    const n = 420, p = [], ix = [], a0 = 1.35, rise = (a) => { let y = 4 + noise(a * 9, q) * 1.6; for (const [c, w, h, foot] of L) { const d = Math.abs(a - c) - w * (0.93 + noise(a * 40, q) * 0.14); y = Math.max(y, d < 0 ? h - noise(a * 26 + 3, q) * 0.7 : d < 0.012 ? lerp(h, h * 0.8, d / 0.012) : h * 0.8 * Math.pow(Math.max(0, 1 - (d - 0.012) / foot), 1.5)); } return y + noise(a * 60, q + 4) * 0.35; };
    for (let i = 0; i <= n; i++) { const a = lerp(-a0, a0, i / n), y = -6 + rise(a); p.push(Math.sin(a) * r, -7, -Math.cos(a) * r, Math.sin(a) * r, y, -Math.cos(a) * r); if (i < n) { const b = i * 2; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); const m = new Mesh(g, new MeshBasicMaterial({ color: 0x888888, fog: false, side: DoubleSide })); m.k = k; scene.add(m); return m;
  });
  // the other stars, seen only at night
  const sp = [], R3 = rng(31); for (let i = 0; i < 420; i++) { const a = (R3() - 0.5) * 2.6, e = 0.03 + R3() * 0.75; sp.push(Math.sin(a) * Math.cos(e) * 130, Math.sin(e) * 130 - 6, -Math.cos(a) * Math.cos(e) * 130); } const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); const stars = new Points(sg, new PointsMaterial({ color: 0xdfeaff, size: 2.1, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); scene.add(stars);
  const dark = col('#04151a'), c = new Color(); return { base, hub, upper, flour, face, pile: [pile, pg], H,
    tick(sky, night) { land.material.color.copy(sky).lerp(dark, 0.34); hills.forEach((m) => m.material.color.copy(c.copy(sky).lerp(dark, 0.42 * m.k))); stars.material.opacity = night; stars.visible = night > 0.01; } };
}
