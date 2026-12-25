/* ---------- the chest film, and what was left in the pockets ---------- */

const SPINE = (x, g, n, top, step, z, r, k) => { // a stack of vertebrae
  for (let i = 0; i < n; i++) {
    const y = top - i * step, s = 1 + i * 0.03;
    const b = x.add(new RoundedBoxGeometry(r * 2 * s, step * 0.78, r * 1.5, 3, r * 0.22), k, g); b.position.set(0, y, z);
    for (const q of [-1, 1]) { const p = x.add(new SphereGeometry(r * 0.24, 10, 8), k * 1.5, g); p.scale.y = 1.4; p.position.set(q * r * 0.62 * s, y + step * 0.1, z - r); const w = x.add(sweep([[q * r * 0.7, y + step * 0.05, z - r * 1.1], [q * r * 1.3, y + step * 0.12, z - r * 1.4], [q * r * 1.75 * s, y + step * 0.16, z - r * 1.5]], (t) => r * 0.17 * (1 - t * 0.3), 8, 8), k * 1.4, g); w.userData = {}; }
    const sp = x.add(new SphereGeometry(r * 0.2, 10, 8), k * 1.4, g); sp.scale.set(0.7, 1.7, 1); sp.position.set(0, y - step * 0.25, z - r * 1.9);
  }
};
function chestBody(x, g) {
  const SOFT = 0.56, box3 = low ? 48 : 70;
  const torso = nets((a, y, z) => {
    let d = ell(a, y + 0.6, z, 1.72, 3.1, 1.12); d = smin(d, cap(a, y, z, [-1.35, 1.35, -0.1], [1.35, 1.35, -0.1], 0.42, 0.42), 0.5);
    d = smin(d, cap(a, y, z, [0, 1.6, -0.1], [0, 2.7, 0], 0.55, 0.52), 0.35);
    for (const q of [-1, 1]) d = smin(d, cap(a, y, z, [q * 1.75, 1.3, -0.1], [q * 2.05, -1.2, 0], 0.42, 0.36), 0.12);
    return Math.max(d, y - 2.5, -y - 2.5);
  }, [-2.6, -2.56, -1.3], [2.6, 2.56, 1.3], box3);
  x.add(torso, SOFT, g);
  // the lungs are air, so they are carved out of the body
  const lung = (q) => nets((a, y, z) => {
    let d = ell(a - q * 0.74, y - 0.15, z + 0.02, 0.66, 1.62, 0.86);
    d = Math.max(d, -ell(a - q * 0.78, y + (q > 0 ? 1.72 : 1.6), z, 0.95, 0.86, 1.3)); // the dome of the diaphragm
    d = Math.max(d, 0.2 + 0.05 * Math.sin(y * 3) - a * q);
    if (q > 0) d = Math.max(d, -ell(a - 0.3, y + 0.5, z - 0.25, 0.68, 0.74, 0.72)); // room for the heart
    else d = Math.max(d, -ell(a - 0.05, y + 0.45, z - 0.25, 0.42, 0.7, 0.6));
    return d;
  }, [q > 0 ? 0 : -1.6, -1.6, -1.1], [q > 0 ? 1.6 : 0, 1.95, 1.1], box3);
  x.add(lung(1), -SOFT * 0.98, g); x.add(lung(-1), -SOFT * 0.98, g);
  const heart = x.add(new SphereGeometry(1, 40, 24), 0.42, g); heart.scale.set(0.62, 0.5, 0.42); heart.position.set(0.32, -0.62, 0.25); heart.rotation.z = -0.5;
  // vessels fanning out from the middle
  const R = rng(5);
  for (const q of [-1, 1]) for (let i = 0; i < 15; i++) {
    const a = lerp(-1.25, 1.2, i / 14) + (R() - 0.5) * 0.2, L = 0.55 + R() * 0.45, y0 = 0.05 + (R() - 0.5) * 0.3, zz = (R() - 0.5) * 0.7;
    x.add(sweep([[q * 0.3, y0, zz * 0.3], [q * (0.3 + L * 0.5 * Math.cos(a)), y0 + L * 0.42 * Math.sin(a), zz * 0.7], [q * (0.32 + L * Math.cos(a)), y0 + L * 1.1 * Math.sin(a), zz]], (t) => 0.05 * Math.pow(1 - t, 1.2) + 0.008, 14, 7), 0.85, g);
  }
  x.add(sweep([[0, 2.45, 0.1], [0.02, 1.7, 0.05], [0.0, 0.72, -0.02]], () => 0.095, 14, 14), -SOFT, g); // windpipe
  SPINE(x, g, 15, 2.3, 0.335, -0.72, 0.19, 1.5);
  // ten pairs of ribs, sweeping from the spine round to the front
  for (let i = 0; i < 10; i++) {
    const t = i / 9, a = 0.62 + 0.86 * Math.sin(t * Math.PI * 0.56), b = 0.5 + 0.5 * Math.sin(t * Math.PI * 0.6), y0 = 1.62 - i * 0.285, drop = 0.42 + t * 0.55, end = i < 7 ? 2.55 : 2.35 - (i - 7) * 0.32;
    for (const q of [-1, 1]) {
      const pts = []; for (let j = 0; j <= 9; j++) { const w = j / 9 * end; pts.push([q * (0.13 + (a - 0.13) * Math.sin(w) * (w > Math.PI / 2 ? 0.96 : 1)), y0 + 0.1 * Math.sin(w * 1.6) - drop * Math.pow(w / Math.PI, 1.35), -0.08 - b * Math.cos(w)]); }
      const r = 0.052 + t * 0.012, soft = (s) => (u) => s * Math.min(1, Math.sqrt(Math.min(u, 1 - u) * 22)) * (1 - 0.45 * smooth(0.72, 1, u));
      x.add(sweep(pts, soft(r), 44, 10), BONE * 1.05, g, ); x.add(sweep(pts, soft(r * 0.6), 44, 8), -BONE * 0.7, g);
    }
  }
  for (const q of [-1, 1]) {
    const c = [[q * 0.17, 1.42, 0.55], [q * 0.55, 1.5, 0.62], [q * 1.0, 1.66, 0.35], [q * 1.42, 1.7, 0.1]]; x.add(sweep(c, (t) => 0.072 + 0.03 * Math.pow(Math.abs(t * 2 - 1), 3), 30, 12), BONE * 0.9, g); x.add(sweep(c, () => 0.045, 24, 10), -BONE * 0.68, g);
    // shoulder blade: a thin sheet with a thick edge
    const bl = new Shape(); bl.moveTo(0, 0); bl.quadraticCurveTo(0.18, -0.9, 0.12, -1.45); bl.quadraticCurveTo(-0.3, -1.1, -0.52, 0.02); bl.quadraticCurveTo(-0.25, 0.2, 0, 0);
    const m = x.add(new ExtrudeGeometry(bl, { depth: 0.035, bevelEnabled: false, curveSegments: 16 }), 2.4, g); m.scale.x = q; m.position.set(q * 1.5, 1.35, -0.75); m.rotation.y = q * 0.35;
    x.add(sweep([[q * 1.5, 1.35, -0.72], [q * 1.56, 0.7, -0.7], [q * 1.48, -0.08, -0.62]], () => 0.045, 16, 8), 2.6, g);
    x.add(new SphereGeometry(0.25, 24, 16), 1.9, g).position.set(q * 1.76, 1.36, -0.05); longBone(x, g, [q * 1.8, 1.42, -0.05], [q * 2.12, -1.9, 0], 0.2, 0.125, 0.16);
  }
}
// What people forget: [real thing, its X-ray, where it sits on the chest, where it lands on the tray]
function pocketThings(M, x) {
  const out = {};
  const make = (id, at, tray, build) => {
    const real = new Group(), ghost = new Group(), mats = new Map(); x.scene.add(ghost);
    const add = (geo, m, k, f = () => {}) => {
      if (m) { const a = new Mesh(geo, m); f(a); real.add(a); }
      if (k) { let mm = mats.get(k); if (!mm) { mm = x.mat(k).clone(); mm.uniforms.ref = x.ref; mm.userData.k = k; mats.set(k, mm); } const b = new Mesh(geo, mm); b.frustumCulled = false; f(b); ghost.add(b); }
    };
    build(add, real, ghost); ghost.position.set(...at); out[id] = { real, ghost, at, tray, fade(p) { mats.forEach((mm) => { mm.uniforms.k.value = mm.userData.k * p; }); ghost.visible = p > 0.002; } };
  };
  make('chain', [0, 0, 0.95], [-0.42, 0.02, 0.0], (add, real, ghost) => {
    const c = new CatmullRomCurve3([V(-0.47, 1.98, -0.3), V(-0.45, 1.55, 0), V(-0.27, 1.05, 0.1), V(0, 0.8, 0.12), V(0.27, 1.05, 0.1), V(0.45, 1.55, 0), V(0.47, 1.98, -0.3)]), n = 84, geo = new TorusGeometry(0.031, 0.0095, 6, 12), list = [];
    for (let i = 0; i < n; i++) { const p = c.getPointAt(i / (n - 1)), t = c.getTangentAt(i / (n - 1)); list.push({ p: p.toArray(), r: [i % 2 ? 1.2 : 0, 0, Math.atan2(t.y, t.x)], s: [1.35, 1, 1] }); }
    const g = inst(geo, M.gold, list); real.add(g); let mm = x.mat(34).clone(); mm.uniforms.ref = x.ref; mm.userData.k = 34; const b = inst(geo, mm, list, false); ghost.add(b); ghost.userData.mm = mm;
    add(new CylinderGeometry(0.1, 0.1, 0.03, 24), M.gold, 38, (o) => { o.rotation.x = Math.PI / 2; o.position.set(0, 0.69, 0.13); }); add(new TorusGeometry(0.1, 0.017, 8, 28), M.gold, 30, (o) => { o.position.set(0, 0.69, 0.13); });
  });
  const cf = out.chain.fade; out.chain.fade = (p) => { cf(p); const mm = out.chain.ghost.userData.mm; mm.uniforms.k.value = mm.userData.k * p; };
  make('phone', [0.82, -0.12, 1.0], [0.47, 0.06, 0.02], (add) => {
    const at = (a, y, z = 0) => (o) => { o.position.set(a, y, z); };
    add(new RoundedBoxGeometry(0.74, 1.52, 0.085, 4, 0.04), M.black, 2.2); add(new RoundedBoxGeometry(0.68, 1.44, 0.07, 3, 0.03), null, -1.4);
    add(new PlaneGeometry(0.68, 1.42), new MeshBasicMaterial({ map: tex(170, 356, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#f6b73c'); q.addColorStop(1, '#d9512c'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `600 62px ${FACE}`; g.textAlign = 'center'; g.fillText('9:41', w / 2, 98); }), toneMapped: false }), 0, at(0, 0, 0.044));
    add(new BoxGeometry(0.44, 0.7, 0.045), null, 16, at(-0.07, -0.18)); add(new BoxGeometry(0.6, 0.26, 0.012), null, 34, at(0, 0.52)); add(new BoxGeometry(0.13, 0.62, 0.012), null, 30, at(0.25, -0.15));
    for (const [a, y, s] of [[0.14, 0.56, 0.11], [-0.04, 0.5, 0.07], [0.25, 0.05, 0.08], [0.25, -0.2, 0.06], [0.03, 0.6, 0.05], [0.24, 0.47, 0.06]]) add(new BoxGeometry(s, s, 0.03), null, 40, at(a, y));
    for (const y of [0.63, 0.43]) add(new TorusGeometry(0.065, 0.014, 8, 24), null, 50, at(-0.22, y)); add(new CylinderGeometry(0.045, 0.045, 0.05, 16), null, 45, (o) => { o.rotation.x = Math.PI / 2; o.position.set(-0.22, 0.53, 0); });
    add(new BoxGeometry(0.3, 0.09, 0.04), null, 24, at(-0.1, -0.67)); for (const [a, y] of [[-0.31, 0.7], [0.31, 0.7], [-0.31, -0.7], [0.31, -0.7]]) add(new SphereGeometry(0.018, 8, 6), null, 60, at(a, y));
  });
  make('coins', [-0.82, -0.55, 1.0], [-0.1, 0.03, 0.62], (add) => { [[-0.1, 0.02, 0, 0.125, 48], [0.09, -0.06, 0.03, 0.135, 11], [0.02, 0.14, 0.06, 0.115, 48]].forEach(([a, y, z, r, n], i) => coinGeos(r, n).forEach((geo, k) => add(geo, i === 1 ? M.gold : M.coin, k ? 24 : 58, (o) => { o.position.set(a, y, z); }))); });
  make('pin', [-1.0, 1.15, 0.9], [-0.02, 0.02, -0.74], (add) => {
    const wire = (pts, r = 0.0125) => sweep(pts, () => r, 30, 8);
    add(wire([[-0.25, 0.05, 0], [0, 0.062, 0], [0.24, 0.045, 0]]), M.steel, 60); add(wire([[-0.25, -0.05, 0], [0, -0.055, 0], [0.24, -0.04, 0]]), M.steel, 60);
    add(new TorusGeometry(0.05, 0.014, 8, 24), M.steel, 60, (o) => { o.position.set(-0.27, 0, 0); }); add(new RoundedBoxGeometry(0.1, 0.17, 0.05, 3, 0.022), M.steel, 26, (o) => { o.position.set(0.26, 0, 0); });
    add(wire([[-0.25, 0.05, 0], [-0.25, 0, 0.004], [-0.25, -0.05, 0]]), M.steel, 0);
  });
  return out;
}
const CHEST_GAIN = 1.12, CW = 3.75, CH = 4.35;

function chestView(M, el) {
  const group = new Group(), x = new XRay(filmCam(CW, CH, 14, 0, 0), 14), gx = new Group(); chestBody(x, gx); x.scene.add(gx);
  const things = pocketThings(M, x), ids = Object.keys(things), p = Object.fromEntries(ids.map((k) => [k, 0]));
  // the light box
  const lb = new Group(); group.add(lb);
  const glow = tex(256, 296, (g, w, h) => { g.fillStyle = '#f3f7ff'; g.fillRect(0, 0, w, h); for (const q of [0.24, 0.5, 0.76]) { const l = g.createLinearGradient(w * q - 40, 0, w * q + 40, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.9)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(w * q - 40, 0, 80, h); } });
  lb.add(rbox(CW + 0.62, CH + 0.82, 0.3, 0.08, std('#c9d0ea', 0.4, 0.5), 0, 0.02, -0.2)); const lamp = new Mesh(new PlaneGeometry(CW + 0.36, CH + 0.44), new MeshBasicMaterial({ map: glow, toneMapped: false })); lamp.position.set(0, -0.06, -0.045); lb.add(lamp);
  const fm = filmMat(); fm.uniforms.gain.value = CHEST_GAIN; const sheet = new Mesh(new PlaneGeometry(CW, CH), fm); sheet.position.z = 0; lb.add(sheet);
  lb.add(rbox(CW + 0.5, 0.24, 0.16, 0.05, M.steel, 0, CH / 2 + 0.17, 0.03));
  const mark = new Mesh(new PlaneGeometry(0.34, 0.34), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: tex(128, 128, (g) => { g.fillStyle = '#fff'; g.font = `600 128px ${FACE}`; g.textAlign = 'center'; g.fillText('L', 64, 108); }) })); mark.position.set(1.62, 1.9, 0.01); lb.add(mark);
  // the steel plate for pocket things
  const tray = new Group(); group.add(tray); tray.add(new Mesh(lathe([[0, 0], [0.98, 0], [1.06, 0.03], [1.13, 0.17], [1.19, 0.19], [1.19, 0.17], [1.15, 0.14], [1.08, -0.01], [0.98, -0.04], [0, -0.04]], 80), M.steel));
  ids.forEach((k) => { group.add(things[k].real); }); shade(group); sheet.castShadow = lamp.castShadow = false;
  const from = new Object3D(), to = new Object3D(); let shot = false, was = '';
  eventful(() => { shot = false; });
  const flat = { chain: [-Math.PI / 2, 0, 0.25, 0.72], phone: [-Math.PI / 2, 0, -0.35, 0.8], coins: [-Math.PI / 2, 0, 0.2, 1.1], pin: [-Math.PI / 2, 0, 0.12, 1.15] };
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [2.2, 5, 5.5], cast: 5, live: true, keyI: 1.4, envI: 0.55, hemi: 0.35, rimI: 0.6,
    fit(cam, aspect) {
      cam.fov = 22; const tan = Math.tan(D(11)), wide = aspect > 1.05; let w, h;
      if (wide) { lb.position.set(-1.2, 0, 0); tray.position.set(2.0, -1.5, 1.0); w = 7.25; h = 5.35; } else { lb.position.set(0, 1.15, 0); tray.position.set(0, -2.45, 1.1); w = 4.7; h = 7.7; }
      const s = wide ? 1.06 : 1.18; tray.scale.setScalar(s); tray.rotation.x = 0.85;
      const d = Math.max(h / 2 / tan, w / 2 / (tan * aspect)), cx = wide ? 0.05 : 0, cy = wide ? 0 : 0.0; cam.position.set(cx, cy, d); cam.lookAt(cx, cy, 0); tray.updateMatrixWorld();
    },
    update(t, dt, v, still) {
      const off = (el.dataset.off || '').split(','); let busy = false;
      ids.forEach((k) => {
        const q = things[k], want = off.includes(k) ? 1 : 0, b = p[k]; p[k] = still ? want : clamp(b + Math.sign(want - b) * dt * 1.35, 0, 1); if (p[k] !== want) busy = true;
        if (p[k] !== b) shot = false;
        q.fade(1 - smooth(0, 0.3, p[k]));
        const e = smooth(0.05, 1, p[k]), f = flat[k]; q.real.visible = p[k] > 0.02;
        from.position.set(lb.position.x + q.at[0], lb.position.y + q.at[1], 0.12); from.rotation.set(0, 0, 0); from.updateMatrix();
        to.position.set(...q.tray); to.rotation.set(f[0], 0, 0); to.rotateZ(f[2]); to.scale.setScalar(f[3]);
        if (k === 'chain') { to.position.x += 0; to.translateY(-1.0); }
        to.updateMatrix(); const m = to.matrix.clone().premultiply(tray.matrixWorld), o = q.real, tp = V(0, 0, 0), ts = V(1, 1, 1); m.decompose(tp, o.quaternion, ts);
        o.quaternion.slerp(from.quaternion, 1 - e); o.position.copy(from.position).lerp(tp, e); o.position.z += Math.sin(e * Math.PI) * 1.4; o.scale.copy(ts).lerp(V(1, 1, 1), 1 - e);
      });
      return busy;
    },
    pre(renderer, v) { if (shot && fm.uniforms.map.value) return; const h = low ? 700 : 1100, w = Math.round(h * CW / CH); fm.uniforms.map.value = x.shoot(renderer, w, h); fm.uniforms.px.value.set(1.2 / w, 1.2 / h); shot = true; },
  };
}
