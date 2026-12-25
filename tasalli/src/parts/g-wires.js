/* ---------- the report as beads on wires ---------- */

function wiresView(M, el) {
  const S = JSON.parse(el.dataset.scale), N = S.length, g = new Group(), G = 1.34, X0 = -3.5, X1 = 3.5, H = N * G + 0.3, wood = std('#ffffff', 0.55, 0, { map: tex(256, 64, (c) => { c.fillStyle = '#e2ae6c'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(130,74,24,${0.04 + hash2(i, 2) * 0.13})`; c.fillRect(0, hash2(i, 5) * 64, 256, 0.6 + hash2(i, 9) * 1.6); } }) });
  const side = (x) => { const s = roundRect(0.5, H + 0.9, 0.2), m = new Mesh(new ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 }), wood); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.12, uv.getX(i) * 0.9); m.position.set(x, 0, -0.3); return m; };
  const bar = (y) => { const m = box(X1 - X0 + 0.2, 0.36, 0.42, wood, 0, y, 0); return m; };
  g.add(side(X0 - 0.42), side(X1 + 0.42), bar(H / 2 + 0.2), bar(-H / 2 - 0.2));
  const okM = std('#5fb58a', 0.42), rows = S.map((s, i) => {
    const y = H / 2 - 0.15 - (i + 0.66) * G, o = new Group(); o.position.y = y; g.add(o); const w = cyl(0.045, 0.045, X1 - X0 + 0.5, M.steel, 0, 0, 0, 12); w.rotation.z = Math.PI / 2; o.add(w);
    const band = cyl(0.115, 0.115, 1, okM, 0, 0, 0, 24); band.rotation.z = Math.PI / 2; o.add(band);
    const strip = new Mesh(new PlaneGeometry(X1 - X0, 0.56), new MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false })); strip.position.set(0, 0.56, -0.18); o.add(strip);
    const bm = new MeshPhysicalMaterial({ color: '#f0b021', roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12 }), bead = new Mesh(lathe([[0.05, -0.27], [0.2, -0.26], [0.35, -0.14], [0.4, 0], [0.35, 0.14], [0.2, 0.26], [0.05, 0.27]], 44), bm); bead.rotation.z = Math.PI / 2; const bg = new Group(); bg.add(bead); o.add(bg);
    const old = new Mesh(lathe([[0.05, -0.09], [0.16, -0.08], [0.21, 0], [0.16, 0.08], [0.05, 0.09]], 28), std('#cfc7df', 0.5)); old.rotation.z = Math.PI / 2; o.add(old);
    return { s, y, o, band, strip, bg, bead, bm, old, x: null, lang: '' };
  });
  const at = (s, v) => lerp(X0 + 0.45, X1 - 0.45, clamp((v - s.min) / (s.max - s.min), 0, 1));
  shade(g); rows.forEach((r) => { r.strip.castShadow = r.strip.receiveShadow = false; });
  const inC = col('#f0b021'), outC = col('#e0573e'); let key = '';
  // pick the nearest wire and slide its bead
  let cam0 = null, dragR = null; const v3 = new Vector3();
  const where = (e) => { const b = el.getBoundingClientRect(), nx = (e.clientX - b.left) / b.width * 2 - 1, ny = 1 - (e.clientY - b.top) / b.height * 2; v3.set(nx, ny, 0.5).unproject(cam0).sub(cam0.position).normalize(); const d = -cam0.position.z / v3.z; return [cam0.position.x + v3.x * d, cam0.position.y + v3.y * d]; };
  const send = (i, x) => { const s = S[i], v = s.min + (s.max - s.min) * clamp((x - X0 - 0.45) / (X1 - X0 - 0.9), 0, 1); el.dispatchEvent(new CustomEvent('bead', { detail: { i, v } })); };
  el.addEventListener('pointerdown', (e) => { if (e.button || !cam0) return; const [x, y] = where(e); let b = 0, bd = 9; rows.forEach((r, i) => { const d = Math.abs(r.y + 0.12 - y); if (d < bd) { bd = d; b = i; } }); if (bd > 0.8) return; dragR = { i: b, x0: x, on: Math.abs(rows[b].x - x) < 0.75, far: rows[b].x - x }; el.dispatchEvent(new CustomEvent('wire', { detail: b })); if (dragR.on) el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (dragR && dragR.on) send(dragR.i, where(e)[0] + dragR.far); });
  ['pointerup', 'pointercancel'].forEach((k) => el.addEventListener(k, () => { dragR = null; }));
  el.dataset.drag = '';
  return {
    group: g, raw: true, fov: 16, rot: 0, spin: 0, still: true, noDrag: true, sun: [-3, 5, 6], cast: 6.4, live: true, envI: 0.8,
    fit(cam, a) { cam0 = cam; const t = Math.tan(MathUtils.degToRad(8)), w = X1 - X0 + 1.75, h = H + 1.35, d = Math.max(w / 2 / (t * a), h / 2 / t); cam.position.set(0, d * 0.1, d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); },
    update(t, dt, v, still) {
      const D = JSON.parse(el.dataset.beads), on = +el.dataset.on; let busy = false; const k = el.dataset.beads + on;
      rows.forEach((r, i) => {
        const d = D[i], id = d.n + d.r + (on === i); if (r.lang !== id) { r.lang = id; r.strip.material.map?.dispose(); r.strip.material.map = tex(1400, 112, (c, w, h) => { c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = on === i ? '#241340' : '#54467a'; c.font = `${on === i ? 700 : 600} 72px ${BODY}`; c.fillText(d.n, 4, 62); c.textAlign = 'right'; c.font = `500 60px ${BODY}`; c.fillStyle = '#1f6b47'; c.fillText(d.r, w - 4, 62); }); r.strip.material.needsUpdate = true; const a = at(r.s, d.lo), b = at(r.s, d.hi); r.band.scale.y = b - a; r.band.position.x = (a + b) / 2; }
        const x = at(r.s, d.v); if (r.x === null || still || (dragR && dragR.i === i)) r.x = x; r.x = ease(r.x, x, dt, 8); if (Math.abs(r.x - x) > 0.004) busy = true; r.bg.position.x = r.x; r.bead.rotation.x = r.x * 1.6; r.old.position.x = at(r.s, d.p); r.old.visible = Math.abs(r.old.position.x - r.x) > 0.5;
        r.bm.color.copy(d.v < d.lo || d.v > d.hi ? outC : inC); const z = on === i ? 1.22 : 1; const q = r.bg.scale.x; r.bg.scale.setScalar(still ? z : ease(q, z, dt, 10)); if (Math.abs(q - z) > 0.01) busy = true;
      });
      const c = k !== key; key = k; return busy || c;
    },
  };
}
