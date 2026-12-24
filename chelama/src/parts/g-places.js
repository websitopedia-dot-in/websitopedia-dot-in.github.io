
/* ---------- a turntable with four corners: home, office, tiffin centre, function ---------- */

const jarLathe = (segs) => lathe(JAR, segs);
function labelTex(big) {
  const w = big ? 1024 : 256, h = big ? 700 : 160, k = w / 1024;
  return tex(w, h, (g) => {
    g.fillStyle = '#fbfaf8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb51f'; g.fillRect(0, 0, w, h * (big ? 0.09 : 0.16)); g.fillStyle = '#2d3148'; g.fillRect(0, h * (big ? 0.88 : 0.8), w, h);
    g.fillStyle = '#2d3148'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (!big) { g.font = `800 62px ${FACE}`; g.fillText('Chelama', w / 2, h * 0.63); return; }
    // the mark: a hollow with water in it
    g.fillStyle = '#c9ae8c'; g.beginPath(); g.ellipse(w / 2, 150, 92, 34, 0, 0, 7); g.fill(); g.fillStyle = WATER; g.beginPath(); g.ellipse(w / 2, 156, 66, 21, 0, 0, 7); g.fill();
    g.fillStyle = '#2d3148'; g.font = `800 150px ${FACE}`; g.fillText('Chelama', w / 2, 330); g.font = `800 62px ${FACE}`; g.fillText('చెలమ', w / 2, 416);
    g.font = `600 40px ${BODY}`; g.fillText('Packaged drinking water', w / 2, 486); g.fillText('20 litres', w / 2, 534);
    g.strokeStyle = '#b9434a'; g.lineWidth = 3; g.setLineDash([12, 9]); g.strokeRect(w / 2 - 330, 552, 660, 54); g.setLineDash([]); g.fillStyle = '#b9434a'; g.font = `600 32px ${BODY}`; g.fillText('FSSAI licence number: yours goes here', w / 2, 590);
    g.fillStyle = '#fff'; g.font = `500 32px ${BODY}`; g.fillText('Bottled in Chittoor, Andhra Pradesh', w / 2, 668 * k);
  });
}

function smallJar(M, lab) {
  const g = new Group();
  g.add(new Mesh(jarLathe(28), M.jar), cyl(0.2, 0.2, 0.16, M.cap, 0, 1.78, 0, 20));
  const l = new Mesh(new CylinderGeometry(0.556, 0.556, 0.44, 28, 1, true), M.jlabel); l.position.y = 0.72; g.add(l);
  return g;
}

const FR = 4.25;
function room(floor, wallA, wallB, extra = {}) {
  const g = new Group(), S = 3.55, H = extra.h || 2.35;
  const q = new Shape(); q.moveTo(0, 0); q.lineTo(FR, 0); q.absarc(0, 0, FR, 0, Math.PI / 2); q.closePath();
  const fg = new ExtrudeGeometry(q, { depth: 0.08, bevelEnabled: false, curveSegments: 40 }), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / S, uv.getY(i) / S);
  if (floor.map) floor.map.wrapS = floor.map.wrapT = RepeatWrapping;
  const f = new Mesh(fg, floor); f.rotation.x = Math.PI / 2; f.position.y = 0.08; g.add(f);
  if (wallA) g.add(box(0.05, H, S, wallA, 0.045, H / 2, S / 2));
  if (wallB) g.add(box(S, H, 0.05, wallB, S / 2, H / 2, 0.045));
  return g;
}
const plank = (g, w, h, d, m, x, y, z, ry = 0) => { const b = box(w, h, d, m, x, y, z); b.rotation.y = ry; g.add(b); return b; };

function homeCorner(M) {
  const muggu = tex(512, 512, (g) => {
    g.fillStyle = '#9c3d2c'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(60,18,12,.35)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(-1, i * 128, 514, 0.1); g.strokeRect(i * 128, -1, 0.1, 514); }
    g.translate(140, 372); g.strokeStyle = g.fillStyle = '#fbf6ee'; g.lineWidth = 4;
    for (let k = 0; k < 8; k++) { g.save(); g.rotate(k * Math.PI / 4); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, -44, 0, -84); g.quadraticCurveTo(-26, -44, 0, 0); g.stroke(); g.beginPath(); g.arc(0, -98, 5, 0, 7); g.fill(); g.rotate(Math.PI / 8); g.beginPath(); g.arc(0, -56, 4, 0, 7); g.fill(); g.restore(); }
  });
  const wall = std('#a9cbb4', 0.95), g = room(std('#ffffff', 0.55, 0, { map: muggu }), wall, wall);
  const band = std('#f4f1ea', 0.9); g.add(box(0.03, 0.34, 3.5, std('#8f3a2a', 0.9), 0.085, 0.25, 1.78), box(3.5, 0.34, 0.03, std('#8f3a2a', 0.9), 1.78, 0.25, 0.085), box(0.032, 0.03, 3.5, band, 0.086, 0.43, 1.78), box(3.5, 0.03, 0.032, band, 1.78, 0.43, 0.086));
  // the front door with a string of mango leaves over it
  g.add(box(0.08, 1.86, 1.02, M.woodDk, 0.09, 1.0, 2.25), box(0.05, 1.72, 0.42, M.wood, 0.125, 0.95, 2.02), box(0.05, 1.72, 0.42, M.wood, 0.125, 0.95, 2.48)); for (const z of [2.02, 2.48]) for (const y of [0.5, 0.95, 1.4]) g.add(box(0.02, 0.3, 0.28, M.woodDk, 0.155, y, z)); g.add(ball(0.03, M.brass, 0.17, 0.95, 2.27));
  const leaf = []; for (let i = 0; i < 17; i++) { const z = 1.72 + i * 0.066; leaf.push({ p: [0.19, 1.8 - Math.sin(i / 16 * Math.PI) * 0.07, z], s: [0.03, 0.11, 0.012], c: i % 2 ? '#3f8a3c' : '#5a9e3f' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.7), leaf));
  g.add(box(0.5, 0.09, 1.2, M.concrete, 0.33, 0.12, 2.25));
  // steel vessels on a wall shelf
  g.add(box(1.7, 0.05, 0.34, M.wood, 2.2, 1.45, 0.24)); [[1.55, 0.16], [1.95, 0.13], [2.3, 0.15], [2.62, 0.11], [2.9, 0.09]].forEach(([x, r]) => { g.add(cyl(r, r * 0.9, r * 1.7, M.steel, x, 1.48 + r * 0.85, 0.26, 28), cyl(r * 1.08, r * 1.08, 0.02, M.steel, x, 1.48 + r * 1.72, 0.26, 28), ball(r * 0.14, M.steel, x, 1.5 + r * 1.8, 0.26, 8)); });
  // clay pot on a ring stand, and a stool
  const pot = new Mesh(lathe([[0, 0], [0.16, 0.02], [0.3, 0.16], [0.34, 0.32], [0.28, 0.48], [0.15, 0.57], [0.14, 0.62], [0.2, 0.67], [0.18, 0.68], [0.12, 0.62]], 36), std('#a5502f', 0.85)); pot.position.set(0.62, 0.36, 0.95); g.add(pot); [0, 2.1, 4.2].forEach((a) => g.add(beam(V(0.62 + Math.cos(a) * 0.2, 0.38, 0.95 + Math.sin(a) * 0.2), V(0.62 + Math.cos(a) * 0.28, 0.08, 0.95 + Math.sin(a) * 0.28), 0.018, M.dark))); g.add(cyl(0.075, 0.06, 0.13, M.brass, 0.62, 1.1, 0.95, 20));
  return g;
}
function officeCorner(M) {
  const tile = tex(256, 256, (g) => { g.fillStyle = '#d8d7de'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b9b8c4'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); } });
  const g = room(std('#ffffff', 0.35, 0, { map: tile }), std('#f1f0f4', 0.95), std('#5a6288', 0.95));
  g.add(box(0.05, 0.95, 1.5, std('#bfe3ea', 0.15, 0, { emissive: '#bfe3ea', emissiveIntensity: 0.35 }), 0.08, 1.45, 1.9)); for (let i = 0; i < 9; i++) g.add(box(0.05, 0.03, 1.56, M.white, 0.12, 1.92 - i * 0.075, 1.9)); [[0.94, 1.6], [1.96, 1.6]].forEach(([y]) => g.add(box(0.07, 0.05, 1.62, M.white, 0.1, y, 1.9)));
  // desk, screen, chair
  g.add(box(0.8, 0.05, 1.5, M.wood, 0.6, 0.78, 1.9)); [[0.26, 1.2], [0.94, 1.2], [0.26, 2.6], [0.94, 2.6]].forEach(([x, z]) => g.add(box(0.05, 0.7, 0.05, M.dark, x, 0.43, z)));
  g.add(box(0.03, 0.42, 0.7, M.dark, 0.36, 1.1, 1.9), box(0.01, 0.37, 0.65, std('#7fd3c4', 0.4, 0, { emissive: '#3aa794', emissiveIntensity: 0.5 }), 0.378, 1.1, 1.9), box(0.05, 0.12, 0.08, M.dark, 0.36, 0.85, 1.9), box(0.2, 0.015, 0.5, M.white, 0.72, 0.815, 1.9), cyl(0.04, 0.032, 0.11, M.steel, 0.75, 0.86, 1.4));
  const ch = new Group(); ch.add(box(0.46, 0.07, 0.46, std('#d8443c', 0.8), 0, 0.5, 0), box(0.06, 0.5, 0.42, std('#d8443c', 0.8), 0.22, 0.82, 0), cyl(0.03, 0.03, 0.35, M.steelDk, 0, 0.3, 0)); for (let i = 0; i < 5; i++) { const a = i * 1.257; ch.add(beam(V(0, 0.14, 0), V(Math.cos(a) * 0.26, 0.1, Math.sin(a) * 0.26), 0.02, M.dark)); } ch.position.set(1.42, 0.02, 2.25); ch.rotation.y = -0.4; g.add(ch);
  // dispenser with a jar on top
  g.add(box(0.42, 0.95, 0.42, M.white, 0.5, 0.56, 0.5), box(0.3, 0.3, 0.03, M.dark, 0.5, 0.76, 0.715), cyl(0.02, 0.02, 0.08, std('#2d7fc4', 0.4), 0.43, 0.86, 0.75), cyl(0.02, 0.02, 0.08, std('#d8443c', 0.4), 0.57, 0.86, 0.75)); const j = smallJar(M); j.scale.setScalar(0.36); j.rotation.x = Math.PI; j.position.set(0.5, 1.68, 0.5); g.add(j);
  // clock and a plant
  const clk = cyl(0.2, 0.2, 0.03, M.white, 2.2, 1.85, 0.09, 36); clk.rotation.x = Math.PI / 2; g.add(clk, box(0.014, 0.12, 0.01, M.dark, 2.2, 1.9, 0.112), box(0.09, 0.014, 0.01, M.dark, 2.24, 1.85, 0.112));
  g.add(cyl(0.16, 0.12, 0.28, M.white, 0.42, 0.22, 3.15)); const lv = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, e = 0.5 + (i % 3) * 0.3; lv.push({ p: [0.42 + Math.cos(a) * 0.13, 0.55 + e * 0.22, 3.15 + Math.sin(a) * 0.13], s: [0.045, 0.28, 0.014], r: [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5], c: i % 2 ? '#3d7f45' : '#5a9c4c' }); } g.add(inst(new SphereGeometry(1, 8, 6), std('#ffffff', 0.6), lv));
  return g;
}
function tiffinCorner(M) {
  const chk = tex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f6f1ea' : '#3a3346'; g.fillRect(x * 32, y * 32, 32, 32); } });
  const wt = tex(256, 256, (g) => { g.fillStyle = '#f7c344'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e0a51f'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); } });
  const w = std('#ffffff', 0.5, 0, { map: wt }), g = room(std('#ffffff', 0.45, 0, { map: chk }), w, w);
  const sign = tex(1024, 200, (c) => { c.fillStyle = '#c4312c'; c.fillRect(0, 0, 1024, 200); c.strokeStyle = '#ffe9b8'; c.lineWidth = 8; c.strokeRect(14, 14, 996, 172); c.fillStyle = '#fff6de'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 96px ${FACE}`; c.fillText('Tiffin Centre', 512, 108); });
  g.add(box(3.0, 0.58, 0.08, [M.dark, M.dark, M.dark, M.dark, new MeshStandardMaterial({ map: sign, roughness: 0.6 }), M.dark], 1.85, 1.92, 0.14));
  const menu = tex(256, 340, (c) => { c.fillStyle = '#26322e'; c.fillRect(0, 0, 256, 340); c.fillStyle = '#fdf6e4'; c.textAlign = 'center'; c.font = `800 36px ${FACE}`; c.fillText('Today', 128, 52); c.font = `500 30px ${BODY}`; ['Idli', 'Dosa', 'Pesarattu', 'Vada', 'Pongal'].forEach((s, i) => c.fillText(s, 128, 108 + i * 48)); });
  g.add(box(0.05, 1.0, 0.76, M.wood, 0.09, 1.55, 2.6)); const mb = new Mesh(new PlaneGeometry(0.68, 0.92), new MeshStandardMaterial({ map: menu, roughness: 0.8 })); mb.rotation.y = Math.PI / 2; mb.position.set(0.12, 1.55, 2.6); g.add(mb);
  // counter with a hot plate, a dosa and an idli steamer
  g.add(box(0.8, 0.85, 2.3, std('#8d2f2a', 0.7), 0.72, 0.5, 1.55), box(0.94, 0.06, 2.44, M.steel, 0.72, 0.95, 1.55));
  g.add(box(0.66, 0.05, 0.86, M.dark, 0.72, 1.0, 1.35)); const dosa = cyl(0.27, 0.27, 0.012, std('#d8953f', 0.8), 0.72, 1.035, 1.35, 40); g.add(dosa); const roll = cyl(0.06, 0.06, 0.46, std('#c9832f', 0.75), 0.72, 1.09, 1.35, 20); roll.rotation.z = 1.45; roll.rotation.y = 0.5; g.add(roll);
  g.add(cyl(0.2, 0.2, 0.36, M.steel, 0.72, 1.16, 2.3, 32), new Mesh(new SphereGeometry(0.2, 28, 10, 0, 6.3, 0, 1.57), M.steel)); g.children[g.children.length - 1].position.set(0.72, 1.34, 2.3); g.children[g.children.length - 1].scale.y = 0.45; g.add(ball(0.03, M.dark, 0.72, 1.45, 2.3, 8));
  for (let i = 0; i < 6; i++) g.add(cyl(0.055, 0.045, 0.1, M.steel, 0.92, 1.03 + (i % 3) * 0.055, 0.68 + (i / 3 | 0) * 0.16, 18));
  [[1.85, 2.5], [2.5, 2.9]].forEach(([x, z]) => { g.add(cyl(0.2, 0.2, 0.05, std('#2f7f78', 0.6), x, 0.6, z, 28)); [0.4, 2.0, 3.5, 5.1].forEach((a) => g.add(beam(V(x + Math.cos(a) * 0.13, 0.58, z + Math.sin(a) * 0.13), V(x + Math.cos(a) * 0.2, 0.08, z + Math.sin(a) * 0.2), 0.014, M.steelDk))); });
  return g;
}
function functionCorner(M) {
  const g = room(std('#4d7a45', 0.95), null, null), S = 3.5;
  // cloth walls in deep folds
  const cloth = (rot) => {
    const p = new PlaneGeometry(S, 2.5, 140, 8), a = p.attributes.position, c = new Float32Array(a.count * 3), A = col('#d02a6b'), B = col('#ffb51f'), W = col('#fff2df'), q = new Color();
    for (let i = 0; i < a.count; i++) { const x = a.getX(i) + S / 2, f = Math.sin(x * 21) * 0.05; a.setZ(i, f); a.setX(i, x); a.setY(i, a.getY(i) + 1.3); const n = Math.floor(x / 0.584) % 3; q.copy([A, W, B][n]).multiplyScalar(0.8 + f * 4); c.set([q.r, q.g, q.b], i * 3); }
    p.setAttribute('color', new BufferAttribute(c, 3)); p.computeVertexNormals(); const m = new Mesh(p, std('#ffffff', 0.85, 0, { vertexColors: true, side: DoubleSide })); if (rot) { m.rotation.y = -Math.PI / 2; m.position.x = 0.12; } else m.position.z = 0.12; return m;
  };
  g.add(cloth(false), cloth(true));
  [[0.12, 0.12], [3.42, 0.12], [0.12, 3.42]].forEach(([x, z]) => g.add(cyl(0.04, 0.04, 2.6, M.brass, x, 1.35, z)));
  const mar = []; const swag = (f, n) => { for (let k = 0; k < n; k++) for (let i = 0; i < 26; i++) { const u = (k + i / 26) / n; const d = Math.sin(i / 26 * Math.PI); mar.push({ p: f(u, 2.45 - d * 0.32), s: 0.05, c: (i >> 2) % 2 ? '#ff9a1f' : '#ffd23c' }); } }; swag((u, y) => [0.15 + u * 3.25, y, 0.24], 4); swag((u, y) => [0.24, y, 0.15 + u * 3.25], 4);
  for (let k = 0; k <= 4; k++) for (let i = 0; i < 9; i++) { mar.push({ p: [0.15 + k * 0.81, 2.4 - i * 0.085, 0.25], s: 0.045, c: i > 6 ? '#d8443c' : '#ff9a1f' }, { p: [0.25, 2.4 - i * 0.085, 0.15 + k * 0.81], s: 0.045, c: i > 6 ? '#d8443c' : '#ff9a1f' }); }
  g.add(inst(new IcosahedronGeometry(1, 1), std('#ffffff', 0.8), mar));
  // a table laid with steel tumblers, and chairs in covers
  const tx = 1.05, tz = 2.35; g.add(new Mesh(lathe([[0.72, 0.1], [0.66, 0.5], [0.64, 0.78], [0.62, 0.8], [0, 0.8]], 48), std('#fffaf2', 0.9))); g.children[g.children.length - 1].position.set(tx, 0, tz);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; g.add(cyl(0.05, 0.04, 0.13, M.steel, tx + Math.cos(a) * 0.44, 0.87, tz + Math.sin(a) * 0.44, 16)); } g.add(new Mesh(new SphereGeometry(0.13, 16, 12), std('#ff9a1f', 0.9))); g.children[g.children.length - 1].position.set(tx, 0.88, tz);
  [[2.1, 2.55, 0.1], [1.75, 3.15, -0.7], [0.75, 1.35, 3.6]].forEach(([x, z, r]) => { const c = new Group(), m = std('#fffaf2', 0.9), s = std('#d02a6b', 0.6); c.add(box(0.42, 0.46, 0.42, m, 0, 0.31, 0), box(0.08, 0.62, 0.42, m, 0.18, 0.82, 0), box(0.1, 0.12, 0.44, s, 0.18, 0.74, 0)); c.position.set(x, 0, z); c.rotation.y = r; g.add(c); });
  return g;
}

const PLACE = { home: 0, office: 1, tiffin: 2, function: 3 };
function placesView(M, el) {
  const g = new Group(), wheel = new Group(); g.add(wheel);
  M.jar = std('#8fd0de', 0.16, 0, { transparent: true, opacity: 0.88 }); M.cap = std('#2d3148', 0.5); M.jlabel = new MeshStandardMaterial({ map: labelTex(false), roughness: 0.6 }); M.jlabel.map.wrapS = RepeatWrapping; M.jlabel.map.repeat.set(3, 1);
  wheel.add(cyl(4.42, 4.55, 0.3, std('#a89c9e', 0.9), 0, -0.13, 0, 128));
  [homeCorner, officeCorner, tiffinCorner, functionCorner].forEach((f, q) => { const r = shade(f(M)); r.position.y = 0.02; const h = new Group(); h.rotation.y = q * Math.PI / 2; h.add(r); wheel.add(h); });
  // the jars of the order: five along, four deep, two high
  const J = 0.36, spots = []; for (let n = 0; n < 40; n++) { const l = n / 20 | 0, k = n % 20; spots.push([3.2 - (k % 5) * 0.42, 0.06 + l * 0.655, 0.42 + (k / 5 | 0) * 0.42]); }
  const hold = new Group(), parts = [[jarLathe(24), M.jar, 0], [new CylinderGeometry(0.2, 0.2, 0.16, 18), M.cap, 1.78], [new CylinderGeometry(0.556, 0.556, 0.44, 24, 1, true), M.jlabel, 0.72]].map(([geo, mat, y]) => { const m = new InstancedMesh(geo, mat, 40); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.y = y; hold.add(m); return m; }); wheel.add(hold);
  const drop = new Float32Array(40); let rot = null, home = 0, first = true;
  return {
    group: g, raw: true, spin: 0, still: true, clamp: 0.45, rot: 0, sun: [-3.5, 8, 6.5], cast: 6.5, envI: 0.7, fov: 26,
    fit(camera, aspect) { camera.fov = 26; const bleed = innerWidth > 860, d = bleed ? Math.max(13.2, 3.95 / Math.tan(MathUtils.degToRad(13)) / aspect) : 13.4 / Math.min(1, aspect), x = bleed ? 0.62 : 0; camera.position.set(x, d * 0.44, d); camera.lookAt(x, 0.95, 0.9); },
    update(t, dt, v, reduce) {
      const q = PLACE[el.dataset.place] ?? 0, want = -Math.PI / 4 - q * Math.PI / 2, n = clamp(parseInt(el.dataset.jars || '5', 10), 0, 40);
      if (rot === null || reduce) rot = want; let d = want - rot; d = Math.atan2(Math.sin(d), Math.cos(d)); rot += d * Math.min(1, dt * 3.4); if (Math.abs(d) < 0.001) rot = want;
      wheel.rotation.y = rot; if (Math.abs(d) < 0.9) home = q; hold.rotation.y = home * Math.PI / 2;
      let busy = Math.abs(d) > 0.002;
      for (let i = 0; i < 40; i++) {
        const w = i < n && (Math.abs(d) < 0.9 || home === q) ? 1 : 0; drop[i] = first || reduce ? w : clamp(drop[i] + (w ? dt * 2.6 : -dt * 4) , 0, 1); if (drop[i] !== w) busy = true;
        const k = drop[i], y = w ? (1 - backOut(k) * 1) * 1.1 : 0, s = tiny(J * (w ? Math.min(1, k * 3) : k));
        parts.forEach((m) => { tmp.position.set(spots[i][0], spots[i][1] + Math.max(-0.02, y) + m.userData.y * s, spots[i][2]); tmp.rotation.set(0, hash2(i, 5) * 0.8 - 0.4, 0); tmp.scale.setScalar(s); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); });
      }
      tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); parts.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
      if (busy || first) v.key.shadow.needsUpdate = true; first = false;
      return busy;
    },
  };
}
