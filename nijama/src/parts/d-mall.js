/* ---------- the mall: an ordinary evening, until the big screen changes ---------- */

const SHOPS = [
  ['Irani Chai', '#7a2f1d', '#ffe9c4', 'cup'], ['Bangles', '#0a7a63', '#ffd976', 'bangle'], ['Pearls', '#3b3f58', '#f6f1ee', 'pearl'],
  ['Biscuits', '#e0a02a', '#3a1c08', 'tin'], ['Kurtas', '#b8325e', '#ffe7ee', 'cloth'], ['Toys', '#2f7fa8', '#fff3b8', 'ball'],
];
function shopTex([name, bg, fg, kind], i) {
  return tex(512, 512, (g, w, h) => {
    const R = rng(i * 17 + 3); g.fillStyle = '#efe7e4'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(14, 10, w - 28, 112); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 76px ${FACE}`; g.fillText(name, w / 2, 70, w - 60);
    const gr = g.createLinearGradient(0, 140, 0, h); gr.addColorStop(0, '#fff3d8'); gr.addColorStop(1, '#e9bf8c'); g.fillStyle = gr; g.fillRect(20, 136, w - 40, h - 150);
    const cs = ['#d9005f', '#ffb21a', '#0a7a63', '#3f6f93', '#e2672f', '#8c3a56'];
    for (let r = 0; r < 3; r++) { const y = 230 + r * 98; g.fillStyle = '#b98a5c'; g.fillRect(30, y, w - 200, 8); for (let k = 0; k < 7; k++) { const x = 52 + k * 42; g.fillStyle = g.strokeStyle = cs[(R() * 6) | 0]; g.lineWidth = 6;
      if (kind === 'bangle') { g.beginPath(); g.arc(x, y - 22, 16, 0, 7); g.stroke(); } else if (kind === 'pearl') { g.fillStyle = '#fff'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 0.8) * 14, y - 40 + Math.sin(q * 0.8) * 20, 5, 0, 7); g.fill(); } } else if (kind === 'cup') { g.fillStyle = '#fffaf2'; g.fillRect(x - 13, y - 26, 26, 24); g.fillStyle = '#a65b2a'; g.fillRect(x - 13, y - 26, 26, 6); } else if (kind === 'cloth') { g.fillRect(x - 15, y - 66, 30, 60); g.fillRect(x - 22, y - 66, 44, 16); } else if (kind === 'ball') { g.beginPath(); g.arc(x, y - 18, 17, 0, 7); g.fill(); } else g.fillRect(x - 16, y - 40, 32, 38); } }
    g.fillStyle = 'rgba(70,45,40,.72)'; g.fillRect(w - 150, 190, 116, h - 190); g.fillStyle = 'rgba(255,240,210,.55)'; g.fillRect(w - 142, 198, 100, h - 198); g.strokeStyle = '#8c8486'; g.lineWidth = 8; g.strokeRect(20, 136, w - 40, h - 140);
  });
}
function marble(size, tint1, tint2) {
  const t = tex(512, 512, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? tint1 : tint2; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(120,100,100,.25)'; g.lineWidth = 2; g.strokeRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(120,105,110,.14)'; g.beginPath(); g.moveTo(i * 128 + hash2(i, j) * 100, j * 128); g.bezierCurveTo(i * 128 + 60, j * 128 + 40, i * 128 + 20, j * 128 + 90, i * 128 + hash2(j, i) * 128, j * 128 + 128); g.stroke(); } });
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(size, size); return t;
}

function mallView(M, el) {
  const g = new Group(), wall = std('#efe8e6', 0.8), slab = std('#f5f0ef', 0.55), under = std('#e6dcda', 0.85);
  const floor = new Mesh(new PlaneGeometry(26, 12), std('#ffffff', 0.32, 0, { map: marble(5, '#e9dfdc', '#f6f0ee') })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 4.9); g.add(floor);
  const LV = -4.4, BZ = -14, X = 7.2;
  const ground = new Mesh(new PlaneGeometry(30, 26), std('#ffffff', 0.3, 0, { map: marble(8, '#dcd0ce', '#f3ecea') })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, LV, -8); g.add(ground);
  // a rangoli of bangle rings in the ground floor
  [2.6, 2.1, 1.6, 1.1, 0.6].forEach((r, i) => { const d = new Mesh(CircleGeo(r), std(['#0a7a63', '#ffd976', '#d9005f', '#fff3f6', '#ffb21a'][i], 0.4)); d.rotation.x = -Math.PI / 2; d.position.set(0.4, LV + 0.02 + i * 0.012, -8.4); g.add(d); });

  // shop fronts on both sides and at the far end, over three floors
  const sm = SHOPS.map((s, i) => { const t = shopTex(s, i); return std('#ffffff', 0.7, 0, { map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.32 }); });
  const shop = (x, y, z, ry, i) => { const m = new Mesh(new PlaneGeometry(3.3, 3.3), sm[((i % 6) + 6) % 6]); m.position.set(x, y + 1.68, z); m.rotation.y = ry; g.add(m); };
  for (const y of [LV, 0, 4.4]) { for (let k = 0; k < 6; k++) { shop(-10.4, y, 2.2 - k * 3.6, Math.PI / 2, k + (y > 0 ? 2 : y < 0 ? 4 : 0)); shop(10.4, y, 2.2 - k * 3.6, -Math.PI / 2, k + (y > 0 ? 5 : y < 0 ? 1 : 3)); } }
  for (const y of [LV, 0]) for (let k = 0; k < 6; k++) shop(-9 + k * 3.6, y, -17.4, 0, k + (y < 0 ? 2 : 0));
  g.add(box(0.2, 16, 26, wall, -10.6, 2.5, -7), box(0.2, 16, 26, wall, 10.6, 2.5, -7), box(22, 6, 0.2, wall, 0, 8, BZ - 0.5), box(22, 10, 0.2, wall, 0, 0, -17.6));

  // galleries, their parapets and the running LED band
  const T = 0.42; const slabs = [[-8.9, 0, -6.6, 3.4, 15], [8.9, 0, -6.6, 3.4, 15], [-8.9, 4.4, -6.6, 3.4, 26], [8.9, 4.4, -6.6, 3.4, 26]];
  slabs.forEach(([x, y, z, w, d]) => { g.add(box(w, T, d, slab, x, y - T / 2, z)); g.add(box(w, 0.02, d, under, x, y - T - 0.012, z)); });
  g.add(box(21.4, T, 3.6, slab, 0, -T / 2, BZ - 1.8), box(21.4, T, 0.5, slab, 0, -T / 2, -0.9), box(21.4, 0.4, 0.9, slab, 0, 6.45, BZ - 0.3));
  const band = tex(2048, 64, () => {}); band.wrapS = RepeatWrapping; const bandB = tex(2048, 64, () => {}); bandB.wrapS = RepeatWrapping;
  const bands = [];
  const strip = (len, x, y, z, ry, rep) => { const m = ledMaterial(Math.round(len * 26), 11, band, bandB, { k: 1.0, rep }); const s = new Mesh(new PlaneGeometry(len, 0.4), m); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); bands.push([m, ry]); };
  strip(12.9, -X + 0.03, -0.21, -7.6, Math.PI / 2, 1); strip(12.9, X - 0.03, -0.21, -7.6, -Math.PI / 2, 1); strip(12.9, -X + 0.03, 4.19, -7.6, Math.PI / 2, 1); strip(12.9, X - 0.03, 4.19, -7.6, -Math.PI / 2, 1); strip(14.4, 0, -0.21, BZ + 0.02, 0, 1.1);
  const rail = (a, b, y) => { const L = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5), ry = Math.atan2(-(b.z - a.z), b.x - a.x); const r = cyl(0.04, 0.04, L, M.steel, mid.x, y + 1.06, mid.z, 12); r.rotation.set(0, 0, Math.PI / 2); const w = new Group(); w.position.set(mid.x, y, mid.z); w.rotation.y = ry; r.position.set(0, 1.06, 0); w.add(r); const p = box(L, 0.92, 0.02, M.glass, 0, 0.5, 0); w.add(p); const n = Math.round(L / 1.6); for (let i = 0; i <= n; i++) w.add(cyl(0.022, 0.022, 1.06, M.steel, -L / 2 + (i / n) * L, 0.53, 0, 10)); g.add(w); };
  for (const y of [0, 4.4]) { rail(V(-X, 0, -1.1), V(-X, 0, BZ), y); rail(V(X, 0, -1.1), V(X, 0, BZ), y); } rail(V(-X, 0, BZ), V(X, 0, BZ), 0); rail(V(-10, 0, -1.05), V(10, 0, -1.05), 0);
  for (const x of [-X - 0.35, X + 0.35]) for (const z of [-1.4, BZ - 0.3]) { g.add(cyl(0.34, 0.34, 15, std('#f3eceb', 0.35), x, 2.6, z, 28)); for (const y of [LV + 0.1, 3.86]) g.add(cyl(0.4, 0.4, 0.14, M.brass, x, y, z, 28)); }

  // the big screen
  const BW = 11.6, BH = 3.9, BY = 3.95, CW = 1536, CH = 516;
  const mk = () => { const t = tex(CW, CH, () => {}); return t; }; const A = mk(), B = mk();
  const led = ledMaterial(264, 89, A, B, { k: 1.18 }), scr = new Mesh(new PlaneGeometry(BW, BH), led); scr.position.set(0, BY, BZ + 0.2); g.add(scr, box(BW + 0.34, BH + 0.34, 0.24, std('#2a2527', 0.5, 0.3), 0, BY, BZ + 0.06));
  const halo = new Mesh(new PlaneGeometry(BW * 2.1, BH * 3.0), new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0, map: tex(256, 128, (c, w, h) => { const q = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.5); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.45, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); halo.position.set(0, BY, BZ + 0.6); g.add(halo);

  // skylight at dusk, with strings of pearls hanging under it
  const sky = new Mesh(new PlaneGeometry(16, 18), new MeshBasicMaterial({ toneMapped: false, map: tex(8, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f39a72'); q.addColorStop(0.5, '#a9608a'); q.addColorStop(1, '#3f4d78'); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); sky.rotation.x = Math.PI / 2; sky.position.set(0, 10.4, -7); g.add(sky);
  for (let i = 0; i < 9; i++) g.add(box(0.12, 0.3, 18, slab, -8 + i * 2, 10.2, -7)); for (let i = 0; i < 8; i++) g.add(box(16, 0.2, 0.1, slab, 0, 10.2, -15 + i * 2.4)); g.add(box(3.4, 0.4, 26, slab, -9.4, 10.0, -7), box(3.4, 0.4, 26, slab, 9.4, 10.0, -7), box(22, 0.3, 7, slab, 0, 10.0, 5.4));
  const pearls = [], big = []; const strand = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const u = i / n; pearls.push({ p: [lerp(a.x, b.x, u), lerp(a.y, b.y, u) - sag * 4 * u * (1 - u), lerp(a.z, b.z, u)], s: 0.066 }); } };
  for (const [z, y, k] of [[-12.6, 9.0, 1.5], [-8.4, 7.5, 0.8]]) for (let i = 0; i < 4; i++) { const x0 = -7 + i * 3.5; for (const q of [1, 0.55]) strand(V(x0, y, z), V(x0 + 3.5, y, z), k * q, 30); }
  for (const [x, z, r] of [[-3.5, -9.4, 0.55], [3.5, -9.4, 0.55]]) for (let k = 0; k < 4; k++) { const q = r * (1 - k * 0.24), n = Math.round(q * 26); for (let i = 0; i < n; i++) { const a = i / n * 6.283; for (let d = 0; d < 6 + k * 3; d++) pearls.push({ p: [x + Math.cos(a) * q, 8.3 - d * 0.14 - k * 0.05, z + Math.sin(a) * q], s: 0.05 }); big.push({ p: [x + Math.cos(a) * q, 8.3 - (6 + k * 3) * 0.14 - k * 0.05, z + Math.sin(a) * q], s: 0.085 }); } }
  // cusped arches above the screen, open to the evening sky
  const arch = tex(2048, 640, (c, w, h) => { c.fillStyle = '#efe6e4'; c.fillRect(0, 0, w, h); const n = 7, W = w / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * W, r = W * 0.36; const cusp = (k) => { c.beginPath(); c.moveTo(x - r * k, h); c.lineTo(x - r * k, h * 0.52); const pts = [[-1, 0.52], [-0.86, 0.36], [-0.56, 0.24], [-0.24, 0.17], [0, 0.07], [0.24, 0.17], [0.56, 0.24], [0.86, 0.36], [1, 0.52]]; for (let j = 1; j < pts.length; j++) { const [ax, ay] = pts[j - 1], [bx, by] = pts[j]; c.quadraticCurveTo(x + (ax + bx) / 2 * r * k * 0.86, h * ((ay + by) / 2 + 0.045), x + bx * r * k, h * (by - (k - 1) * 0.1)); } c.lineTo(x + r * k, h); c.closePath(); }; c.fillStyle = '#d8c6c6'; cusp(1.16); c.fill(); const q = c.createLinearGradient(0, h * 0.05, 0, h); q.addColorStop(0, '#4c4f80'); q.addColorStop(0.45, '#b8638c'); q.addColorStop(1, '#ffb37a'); c.fillStyle = q; cusp(1); c.fill(); c.strokeStyle = 'rgba(255,244,240,.85)'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, h * 0.1); c.lineTo(x, h); c.moveTo(x - r, h * 0.56); c.lineTo(x + r, h * 0.56); c.stroke(); } });
  const am = std('#ffffff', 0.8, 0, { map: arch, emissiveMap: arch, emissive: '#ffffff', emissiveIntensity: 0.25 }), ap = new Mesh(new PlaneGeometry(13.9, 4.1), am); ap.position.set(0, 8.7, BZ - 0.38); g.add(ap);
  const pm = std('#fff4f2', 0.25, 0.05, { emissive: '#ffdcd2', emissiveIntensity: 0.25 }); g.add(inst(new SphereGeometry(1, low ? 6 : 10, low ? 5 : 8), pm, pearls.filter((_, i) => !low || i % 2), false), inst(new SphereGeometry(1, 12, 10), pm, big, false));
  const spots = [], lamp = std('#ffffff', 0.4, 0, { emissive: '#fff0d6', emissiveIntensity: 1.5 }); for (const y of [0, 4.4]) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) spots.push({ p: [s * 8.6, y - T - 0.03, -1.5 - k * 2.1], s: [0.13, 0.02, 0.13] }); for (let k = 0; k < 9; k++) spots.push({ p: [-6.4 + k * 1.6, 6.38, BZ - 1.2], s: [0.13, 0.02, 0.13] }); g.add(inst(new CylinderGeometry(1, 1, 1, 14), lamp, spots, false));

  // an escalator that never stops
  const eg = new Group(), a0 = V(0, LV, 0), len = 7.4, rise = 4.4; for (const s of [-0.55, 0.55]) { const p = new Shape(); p.moveTo(0, 0); p.lineTo(len, rise); p.lineTo(len, rise + 0.95); p.lineTo(0, 0.95); p.closePath(); const m = new Mesh(new ShapeGeometry(p), std('#cfe6e2', 0.1, 0, { transparent: true, opacity: 0.25, side: DoubleSide, depthWrite: false })); m.position.z = s; eg.add(m); eg.add(beam(V(0, 0.98, s), V(len, rise + 0.98, s), 0.045, std('#a59a9d', 0.5)), beam(V(0, 0, s), V(len, rise, s), 0.14, M.steel)); }
  const steps = inst(new BoxGeometry(0.44, 0.16, 1.0), std('#5a5557', 0.5, 0.5), Array.from({ length: 18 }, () => ({ p: [0, 0, 0] })), false); eg.add(steps); eg.position.set(-6.4, LV, -5.2); eg.rotation.y = 0.62; eg.position.copy(V(-5.6, LV, -4.6)); g.add(eg); void a0;

  // people minding their own business
  const far = []; const R = rng(5); for (let i = 0; i < 13; i++) far.push([-6.6 + i * 1.05 + R() * 0.5, 0, BZ - 0.55 - R() * 0.6, 1.05]); for (let i = 0; i < 6; i++) { far.push([-7.7 - R() * 0.7, 0, -3 - i * 1.7 - R(), 1.0], [7.7 + R() * 0.7, 0, -2.6 - i * 1.8 - R(), 1.0]); if (i % 2) far.push([-7.7, 4.4, -4 - i * 1.6, 1], [7.7, 4.4, -5 - i * 1.4, 1]); } for (let i = 0; i < 14; i++) far.push([-5.5 + R() * 11, LV, -4 - R() * 9, 1]);
  g.add(crowd(far));
  const kiosk = new Group(); kiosk.add(cyl(1.0, 1.0, 1, M.pink, 0, 0.5, 0, 28), cyl(1.05, 1.05, 0.08, M.gold, 0, 1.03, 0, 28), cyl(0.05, 0.05, 2.4, M.steel, 0, 1.2, 0)); const um = new Mesh(lathe([[1.6, 0], [1.1, 0.35], [0.4, 0.62], [0, 0.7]], 16), std('#ffd976', 0.7, 0, { side: DoubleSide, flatShading: true })); um.position.y = 2.2; kiosk.add(um); kiosk.position.set(3.6, LV, -6.4); g.add(kiosk);

  // the family, or the couple, at the rail
  const fam = new Group(), duo = new Group(); g.add(fam, duo);
  const amma = person({ kind: 'saree', h: 1.62, top: '#ffb21a', bot: '#0a7a63', trim: '#ffcf5e', hair: 'bun', skin: '#a06a48', bangles: 1, sleeve: 0.3, big: 1.1 });
  const dad = person({ kind: 'shirt', h: 1.76, top: '#eef2f4', bot: '#4a4550', hair: 'short', hairC: '#6d6668', skin: '#936041', sleeve: 0.6, big: 1.06 });
  const girl = person({ kind: 'kurta', h: 1.64, top: '#d9005f', bot: '#fff1f5', trim: '#ffcf5e', hair: 'plait', skin: '#a87350', sleeve: 1, dup: '#ffd976', big: 1.08 });
  const kid = person({ kind: 'shirt', h: 1.12, top: '#ff7a2f', bot: '#3f6f93', hair: 'short', skin: '#a06a48', sleeve: 0.3, big: 1.42 });
  const put = (p, G, x, z, ry) => { p.g.position.set(x, 0, z); p.g.rotation.y = Math.PI + ry; G.add(p.g); };
  put(dad, fam, -1.15, -0.45, -0.15); put(amma, fam, -0.32, -0.5, 0.05); put(kid, fam, 0.36, -0.62, 0.1); put(girl, fam, 1.12, -0.1, 0.42);
  const P = { rest: [-0.75, 0.12, -0.75, -0.75, 0.12, -0.75, 0.12, 0, 0.3, 0.3], cheeks: [-1.05, 0.42, -2.05, -1.05, 0.42, -2.05, -0.3, 0, 0.75, 0.75], cheer: [-2.75, 0.35, -0.35, -2.75, 0.35, -0.35, -0.25, 0.05, 0, 0], side: [-0.2, 0.1, -0.3, -0.6, 0.5, -0.9, 0, 0, 0.2, 0], point: [-0.4, 0.15, -0.5, -2.2, 0.1, -0.1, -0.22, 0, 0.2, 0], phone0: [-0.5, 0.1, -1.6, -0.55, 0.1, -1.6, 0.1, 0, 0.35, 0.35], phone1: [-1.35, 0.1, -0.7, -1.35, 0.1, -0.7, -0.12, 0, 0.45, 0.45], kneel: [-0.9, 0.05, -0.9, -0.95, 0.05, -0.9, -0.35, -0.42, 0.4, 0.4], heart: [-0.75, 0.2, -2.0, -0.75, 0.2, -2.0, 0.28, 0, 0.75, 0.75] };
  // she started filming early; nobody noticed
  const phone = new Group(), pt = tex(64, 128, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 128); }), pmat = new MeshBasicMaterial({ color: '#cfdcdd', toneMapped: false, map: pt }); phone.add(box(0.1, 0.19, 0.012, M.dark)); const ps = new Mesh(new PlaneGeometry(0.088, 0.175), pmat); ps.position.z = -0.008; ps.rotation.y = Math.PI; phone.add(ps); girl.body.add(phone);
  const he = person({ kind: 'kurta', h: 1.74, top: '#fff1f5', bot: '#4a4550', trim: '#ffcf5e', hair: 'short', skin: '#936041', sleeve: 1, big: 1.06 }), she = person({ kind: 'saree', h: 1.64, top: '#0a7a63', bot: '#d9005f', trim: '#ffcf5e', hair: 'long', skin: '#a87350', bangles: 1, sleeve: 0.3, big: 1.08 });
  put(he, duo, -0.62, -0.42, -0.1); put(she, duo, 0.3, -0.45, 0.08); const ring = new Group(); ring.add(box(0.07, 0.045, 0.07, M.pink), ball(0.02, std('#ffffff', 0.05, 0.2, { emissive: '#ffffff', emissiveIntensity: 0.8 }), 0, 0.045, 0, 10)); ring.position.set(0, 1.12, 0.5); he.body.add(ring);

  // confetti: marigold petals, pearls of paper, lac-pink squares
  const NC = low ? 130 : 340, conf = inst(new PlaneGeometry(0.085, 0.13), std('#ffffff', 0.6, 0, { side: DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12 }), Array.from({ length: NC }, (_, i) => ({ p: [0, -50, 0], c: ['#d9005f', '#ffb21a', '#fff3f6', '#ffd976', '#19a184'][i % 5] })), false); g.add(conf);
  const cs = Array.from({ length: NC }, (_, i) => ({ x: (hash2(i, 1) - 0.5) * 13, z: -1.8 - hash2(i, 2) * 11 + (i % 7 === 0 ? 3 : 0), d: hash2(i, 3) * 5.5, v: 1.25 + hash2(i, 4) * 0.8, a: hash2(i, 5) * 6 }));

  const sun = new DirectionalLight('#ffffff', 0); sun.position.set(0, 5, -10); g.add(sun, sun.target); sun.target.position.set(0, 1.2, 0);
  const pl = new PointLight('#ffffff', 0, 16, 1.2); pl.position.set(0, 3.6, -5); g.add(pl);
  let sig = null, on = 0, mood = 0, prog = 1, joy = 0, fall = 99, cur = null;
  const paint = (t, o) => { const c = t.image, q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); if (o && o.on) wishCanvas(q, c.width, c.height, o); else shoeAd(q, c.width, c.height); t.needsUpdate = true; };
  const paintBand = (t, o) => { const c = t.image, q = c.getContext('2d'), w = c.width, h = c.height; const col0 = o && o.on ? WISH[o.occ] : ['#3a3f45', '', '#dfe9ea', '#dfe9ea', '#dfe9ea']; q.fillStyle = col0[0]; q.fillRect(0, 0, w, h); q.fillStyle = col0[3]; q.textBaseline = 'middle'; q.textAlign = 'left'; const s = o && o.on ? `${o.top}  ${o.name}` : 'Level 2   Shoes   Bangles   Food court on 4'; q.font = `700 44px ${LEDFONT[o?.lang] || LEDFONT.en}, "Rowdies", "Baloo Tammudu 2", "Baloo 2", "Noto Nastaliq Urdu", sans-serif`; const n = Math.max(1, Math.floor(w / (q.measureText(s).width + 110))), step = w / n; for (let i = 0; i < n; i++) { q.fillText(s, i * step + 40, h / 2 + 3, step - 60); q.beginPath(); q.arc(i * step + 14, h / 2, 9, 0, 7); q.fill(); } t.needsUpdate = true; };
  paint(A, null); paint(B, null); paintBand(band, null); paintBand(bandB, null);
  return {
    group: g, raw: true, still: true, spin: 0, clamp: 0.1, sun: [3, 9, 6], envI: 0.8,
    fit(camera, aspect) {
      const th = clamp(0.435 / aspect, 0.3, 0.62); camera.fov = MathUtils.radToDeg(2 * Math.atan(th)); camera.position.set(0.15, 1.95, 5.3);
      // keep the screen high and the people low in the frame
      camera.lookAt(0, 1.95 + 0.04 * 18 + (aspect < 1 ? 0.3 : 0), -13); camera.far = 80;
    },
    update(t, dt, v, still) {
      const s = el.dataset.wish;
      if (s !== sig) {
        const o = JSON.parse(s), was = cur; if (sig !== null) { paint(A, was); paintBand(band, was); } paint(B, o); paintBand(bandB, o); cur = o; prog = still ? 1 : 0; sig = s; if (o.on && (!was || !was.on || was.n !== o.n)) fall = 0; on = o.on ? 1 : 0;
        fam.visible = o.occ !== 'prop'; duo.visible = !fam.visible; const c = WISH[o.occ][0]; sun.color.set(c).lerp(col('#ffffff'), 0.25); pl.color.copy(sun.color); halo.material.color.set(c);
      }
      if (prog < 1) prog = Math.min(1, prog + dt / 1.15);
      mood = still ? on : ease(mood, on, dt, 3.2); joy = still ? on : ease(joy, prog > 0.55 ? on : 0, dt, 5); if (Math.abs(mood - on) < 0.002) mood = on; if (Math.abs(joy - on) < 0.002 && prog >= 1) joy = on;
      led.uniforms.p.value = prog; led.uniforms.t.value = t; led.uniforms.tw.value = still ? 0 : mood; bands.forEach(([m]) => { m.uniforms.p.value = prog; m.uniforms.t.value = t; m.uniforms.slide.value = still ? 0 : (t * 0.035) % 1; });
      v.hemi.intensity = lerp(1.0, 0.42, mood); v.key.intensity = lerp(1.15, 0.22, mood); v.scene.environmentIntensity = lerp(0.8, 0.34, mood); sm.forEach((m) => { m.emissiveIntensity = lerp(0.34, 0.16, mood); }); lamp.emissiveIntensity = lerp(1.5, 0.35, mood); pm.emissiveIntensity = lerp(0.2, 1.0, mood);
      sun.intensity = 2.4 * mood; pl.intensity = 26 * mood; halo.material.opacity = 0.34 * mood;
      const b = still ? 0 : Math.sin(t * 2.2), j = joy, hop = still ? 0 : Math.abs(Math.sin(t * 6.2)) * 0.09 * j;
      amma.set(mixPose(P.rest, P.cheeks, j)); amma.body.rotation.x = -0.05 * j + 0.008 * b; amma.head.rotation.y = still ? 0 : 0.12 * Math.sin(t * 0.7) * (1 - j);
      dad.set(mixPose(P.side, P.point, j)); dad.head.rotation.y = lerp(0.5, -0.1, j); kid.set(mixPose(P.rest, P.cheer, j)); kid.body.position.y += hop; if (!still) { kid.arms[0][0].rotation.z -= 0.15 * Math.sin(t * 9) * j; kid.arms[1][0].rotation.z += 0.15 * Math.sin(t * 9) * j; }
      girl.set(mixPose(P.phone0, P.phone1, j)); girl.head.rotation.y = lerp(0.25, 0, j); phone.position.set(0, lerp(1.12, 1.52, j), lerp(0.36, 0.56, j)); phone.rotation.set(lerp(0.7, 0.0, j), 0, Math.PI / 2 * j); pmat.color.set('#cfdcdd').lerp(col(WISH[cur.occ][0]).multiplyScalar(1.3), j);
      he.set(mixPose(P.rest, P.kneel, j)); he.g.rotation.y = Math.PI + lerp(-0.1, -1.45, j); he.g.position.x = lerp(-0.62, -0.95, j); ring.visible = j > 0.5; const [l, r] = he.legs; l[0].rotation.x = -1.5 * j; l[1].rotation.x = 1.5 * j; r[0].rotation.x = 0.05 * j; r[1].rotation.x = 1.6 * j;
      she.set(mixPose(P.rest, P.heart, j)); she.g.rotation.y = Math.PI + lerp(0.08, 1.2, j);
      if (fall < 9 && !still) { fall += dt; cs.forEach((c, i) => { const q = fall - c.d * 0.45 - 0.5, y = 10 - q * c.v * (1 + q * 0.08); tmp.position.set(c.x + Math.sin(t * 1.6 + c.a) * 0.3, q < 0 || y < LV ? -50 : y, c.z); tmp.rotation.set(t * 2.4 + c.a, c.a, t * 1.7 + c.a); tmp.updateMatrix(); conf.setMatrixAt(i, tmp.matrix); }); conf.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); }
      else if (still) { cs.forEach((c, i) => { tmp.position.set(c.x, on ? 0.2 + ((c.d * 1.7) % 8.6) : -50, c.z - 1); tmp.rotation.set(c.a, c.a * 2, c.a); tmp.updateMatrix(); conf.setMatrixAt(i, tmp.matrix); }); conf.instanceMatrix.needsUpdate = true; tmp.rotation.set(0, 0, 0); }
      for (let i = 0; i < 18; i++) { const u = ((i + (still ? 0 : t * 1.1)) % 18) / 18; tmp.position.set(u * len, u * rise + 0.05, 0); tmp.updateMatrix(); steps.setMatrixAt(i, tmp.matrix); } steps.instanceMatrix.needsUpdate = true;
      return prog < 1 || mood !== on || joy !== on;
    },
  };
}
