/* ---------- the hand: turn it, take a picture, find the crack ---------- */

// Metacarpal foot and head, finger-bone lengths, sideways splay and curl (degrees) at each joint.
const FINGERS = [
  { b: [-0.17, 0.33], h: [-0.27, 0.98], l: [0.43, 0.26, 0.18], s: -7, f: [3, 5, 4] },
  { b: [-0.055, 0.36], h: [-0.07, 1.01], l: [0.47, 0.3, 0.19], s: -1.5, f: [14, 9, 6] },
  { b: [0.06, 0.34], h: [0.125, 0.94], l: [0.43, 0.28, 0.19], s: 6, f: [27, 12, 8] },
  { b: [0.155, 0.31], h: [0.3, 0.84], l: [0.35, 0.2, 0.17], s: 17, f: [42, 14, 8] },
];
const THUMB = [[-0.2, 0.2, 0.03], [-0.47, 0.52, 0.1], [-0.67, 0.8, 0.13], [-0.79, 1.02, 0.13]];
const CARP = [[-0.21, 0.2, 0.085], [-0.1, 0.24, 0.08], [0.0, 0.23, 0.1], [0.12, 0.2, 0.09], [-0.15, 0.08, 0.1], [-0.02, 0.07, 0.095], [0.1, 0.07, 0.085], [0.17, 0.11, 0.06]];
const D = MathUtils.degToRad;
function handJoints() {
  return FINGERS.map((q) => {
    const s = D(q.s); let p = V(q.h[0], q.h[1], 0), f = 0; const out = [p.clone()];
    q.l.forEach((len, i) => { f += D(q.f[i]); p = p.clone().add(V(Math.sin(s) * Math.cos(f), Math.cos(s) * Math.cos(f), -Math.sin(f)).multiplyScalar(len)); out.push(p); });
    return out;
  });
}
let handParts;
function handGeo() {
  if (handParts) return handParts;
  const J = handJoints(), caps = [], palm = [];
  J.forEach((j, i) => { const r = [0.105, 0.108, 0.103, 0.09][i]; for (let k = 0; k < 3; k++) caps.push([j[k].toArray(), j[k + 1].toArray(), r - k * 0.009, r - (k + 1) * 0.011]); palm.push([[FINGERS[i].b[0] * 1.05, 0.2, 0], j[0].toArray(), 0.14, 0.125]); });
  const T = THUMB; caps.push([T[1], T[2], 0.135, 0.11], [T[2], T[3], 0.108, 0.085]); palm.push([[-0.13, 0.1, 0.03], T[1], 0.16, 0.145]);
  palm.push([[-0.09, -0.62, 0], [-0.08, 0.1, 0], 0.17, 0.15], [[0.1, -0.62, 0], [0.09, 0.1, 0], 0.165, 0.145]);
  const f = (x, y, z) => {
    let a = 9; for (const c of palm) a = smin(a, cap(x, y, z, c[0], c[1], c[2], c[3]), 0.14);
    let b = 9; for (const c of caps) b = Math.min(b, cap(x, y, z, c[0], c[1], c[2], c[3]));
    // keep the fingers apart from each other, but blend each into the palm
    return Math.max(smin(a, b, 0.09), -(y + 0.5));
  };
  return (handParts = { skin: nets(f, [-1.02, -0.56, -0.86], [0.72, 2.14, 0.32], low ? 76 : 112), J });
}
function handBones(x, g) {
  const { skin, J } = handGeo(); x.add(skin, 0.5, g);
  FINGERS.forEach((q, i) => {
    const j = J[i]; longBone(x, g, [q.b[0], q.b[1], 0], j[0].clone().lerp(V(q.b[0], q.b[1], 0), 0.035).toArray(), 0.075, 0.04, 0.074, [0, 0, 0.02]);
    const R = [[0.07, 0.044, 0.056], [0.054, 0.034, 0.043], [0.044, 0.022, 0.034]];
    for (let k = 0; k < 3; k++) { const a = j[k], b = j[k + 1], d = b.clone().sub(a); longBone(x, g, a.clone().addScaledVector(d, 0.055).toArray(), b.clone().addScaledVector(d, k === 2 ? -0.2 : -0.04).toArray(), R[k][0], R[k][1] * (i === 3 ? 0.9 : 1), R[k][2] * (i === 3 ? 0.92 : 1), [0, 0, 0.008]); }
  });
  const T = THUMB.map((p) => V(...p)); [[0.08, 0.05, 0.075], [0.074, 0.044, 0.058], [0.054, 0.03, 0.042]].forEach((r, k) => { const d = T[k + 1].clone().sub(T[k]); longBone(x, g, T[k].clone().addScaledVector(d, 0.05).toArray(), T[k + 1].clone().addScaledVector(d, k === 2 ? -0.18 : -0.05).toArray(), ...r); });
  CARP.forEach(([a, b, r], i) => { const s = (k, m) => { const o = x.add(new SphereGeometry(r * m, 18, 12), k, g); o.position.set(a, b, (i % 2) * 0.03 - 0.01); o.scale.set(1, 0.92 + (i % 3) * 0.1, 0.95); }; s(3.6, 0.98); s(-1.5, 0.78); });
  longBone(x, g, [-0.1, -0.49, 0], [-0.1, -0.03, 0], 0.09, 0.085, 0.185); longBone(x, g, [0.14, -0.49, -0.02], [0.13, -0.02, -0.02], 0.065, 0.06, 0.085);
}
// A thin slanting gap. Seen from the front the ray crosses it flat and hardly
// notices; seen from the side the ray runs along it and it shows as a dark line.
const CRACK = { finger: 2, bone: 1, at: 0.5, slant: -0.6, gap: 0.021 };
function addCrack(x, g) {
  const { J } = handGeo(), a = J[CRACK.finger][CRACK.bone], b = J[CRACK.finger][CRACK.bone + 1], y = b.clone().sub(a).normalize(), s = D(FINGERS[CRACK.finger].s);
  const X = V(Math.cos(s), -Math.sin(s), 0), Z = X.clone().cross(y).normalize(), n = y.clone().multiplyScalar(Math.cos(CRACK.slant)).addScaledVector(Z, Math.sin(CRACK.slant)), u = X.clone().cross(n);
  const c = a.clone().lerp(b, CRACK.at).add(V(0, 0, 0.008));
  for (const [r, k] of [[0.036, -BONE], [0.021, BONE * 0.72]]) {
    const m = x.add(new CylinderGeometry(1, 1, 1, 24), k, g); m.matrixAutoUpdate = false;
    m.matrix.makeBasis(X.clone().multiplyScalar(r), n.clone().multiplyScalar(CRACK.gap), u.clone().multiplyScalar(r / Math.cos(CRACK.slant))).setPosition(c);
  }
  return c;
}
const HAND_GAIN = 2.7, FILM_H = 2.72, FILM_W = 2.1, SOURCE = 9;
function filmCam(w, h, dist, cx, cy) { const c = new PerspectiveCamera(MathUtils.radToDeg(2 * Math.atan(h / 2 / dist)), w / h, 1, 40); c.position.set(cx, cy, dist); c.lookAt(cx, cy, 0); c.updateMatrixWorld(); return c; }

function handView(M, el) {
  const group = new Group(), x = new XRay(filmCam(FILM_W, FILM_H, SOURCE, 0, 1.3), SOURCE), gx = new Group(), gr = new Group();
  handBones(x, gx); const spot = addCrack(x, gx); x.scene.add(gx); gx.position.y = 0.5;
  const skin = new Mesh(handGeo().skin, std('#c4602f', 0.82)); skin.position.y = 0.5; gr.add(skin);
  // rings of white paint at the wrist, as on the gullak
  for (const y of [0.13, 0.21]) { const t = new Mesh(new TorusGeometry(0.262, 0.012, 8, 48), std(y > 0.2 ? '#fbeedd' : '#f6b73c', 0.8)); t.rotation.x = Math.PI / 2; t.scale.set(1.02, 0.665, 1); t.position.set(0.002, y, 0); gr.add(t); }
  gr.add(wheel(M, 0.92)); group.add(gr);
  // the plate behind it, on a stand, with the lamp's square of light
  const plate = new Group(); plate.position.set(0, 1.3, -1.2);
  plate.add(rbox(2.72, 3.3, 0.14, 0.06, M.steelDk, 0, 0, -0.08), rbox(2.6, 3.18, 0.06, 0.03, std('#e9ecfb', 0.75), 0, 0, 0));
  const light = tex(420, 544, (g, w, h) => { g.fillStyle = '#ffd877'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,40,0,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); for (let i = -5; i <= 5; i++) { g.fillStyle = 'rgba(60,40,0,0.55)'; g.fillRect(w / 2 - 7, h / 2 + i * 48 - 1, 14, 2.5); g.fillRect(w / 2 + i * 48 - 1, h / 2 - 7, 2.5, 14); } });
  const lit = new MeshStandardMaterial({ map: light, roughness: 0.9, emissive: new Color('#ffb52e'), emissiveIntensity: 0.12 });
  const field = new Mesh(new PlaneGeometry(FILM_W * 1.09, FILM_H * 1.09), lit); field.position.z = 0.034; plate.add(field); group.add(plate);
  group.add(cyl(0.07, 0.07, 1.4, M.steel, 0, -0.5, -1.36), rbox(1.5, 0.12, 0.7, 0.05, M.steelDk, 0, -1.02, -1.3), cyl(0.13, 0.13, 0.8, M.steelDk, 0, -0.6, 0), cyl(0.5, 0.56, 0.1, M.steelDk, 0, -1.04, 0));
  // the X-ray lamp
  const lamp = new Group(), can = new Mesh(new CylinderGeometry(0.4, 0.4, 1.3, 40), M.enamel); can.rotation.z = Math.PI / 2; can.position.set(0, 0.1, 0.3); lamp.add(can);
  for (const s of [-1, 1]) { const e = new Mesh(new SphereGeometry(0.4, 32, 16), M.enamel); e.scale.x = 0.4; e.position.set(s * 0.65, 0.1, 0.3); lamp.add(e); const b = new Mesh(new TorusGeometry(0.405, 0.025, 8, 40), M.yellow); b.rotation.y = Math.PI / 2; b.position.set(s * 0.5, 0.1, 0.3); lamp.add(b); }
  lamp.add(rbox(0.74, 0.7, 0.42, 0.06, M.dark, 0, 0.02, -0.18)); const eye = box(0.42, 0.44, 0.02, new MeshBasicMaterial({ color: '#ffe9a8' }), 0, 0.02, -0.4); lamp.add(eye);
  for (const s of [-1, 1]) lamp.add(cyl(0.05, 0.05, 0.1, M.yellow, s * 0.2, 0.42, -0.2)); lamp.add(cyl(0.09, 0.09, 3, M.steel, 0, 1.9, 0.3));
  lamp.scale.setScalar(0.86); lamp.position.set(0, 1.3, 2.75); group.add(lamp);
  const floor = catcher(30, 14, 0.2); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.09; group.add(floor);
  shade(group); floor.castShadow = false; lamp.traverse((o) => { o.castShadow = false; });

  let turn = 0, flash = 0; const jobs = [];
  document.addEventListener('take', (e) => { jobs.push(e.detail); flash = 1; });
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [0, 1.75, 9], cast: 4, live: true, keyI: 2.6, envI: 0.8, hemi: 0.65,
    fit(cam, aspect, v) {
      v.key.target.position.set(0, 1.3, 0); cam.fov = 26; const tan = Math.tan(D(13));
      const d = Math.max(4.3 / 2 / tan, 5.55 / 2 / (tan * aspect)), a = D(46); const c = V(-0.12, 0.85, 0.85);
      cam.position.set(c.x + Math.sin(a) * d, c.y + d * 0.13, c.z + Math.cos(a) * d); cam.lookAt(c);
    },
    update(t, dt, v, still) {
      const want = +el.dataset.turn || 0; turn = still ? want : ease(turn, want, dt, 11); if (Math.abs(want - turn) < 0.05) turn = want;
      gr.rotation.y = D(turn); flash = Math.max(0, flash - dt * 2.4); lit.emissiveIntensity = 0.12 + flash * 1.6; eye.material.color.setRGB(1, 0.9 - flash * 0.1, 0.64 - flash * 0.3);
      return turn !== want || flash > 0 || jobs.length > 0;
    },
    pre(renderer) {
      while (jobs.length) {
        const j = jobs.shift(); gx.rotation.y = D(j.turn); gx.updateMatrixWorld(true);
        print(renderer, x, 420, 544, HAND_GAIN, j.canvas);
        const p = spot.clone().applyMatrix4(gx.matrixWorld).project(x.cam);
        j.done({ x: p.x * 0.5 + 0.5, y: 0.5 - p.y * 0.5 });
      }
    },
  };
}
