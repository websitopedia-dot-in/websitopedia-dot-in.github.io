/* ---------- the stage ---------- */

function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch (e) { return false; } }

function skyEnv(renderer) {
  const s = new Scene(); s.add(new Mesh(new SphereGeometry(18, 32, 16), new MeshBasicMaterial({ color: 0xb8ccea, side: BackSide })));
  const panel = (w, h, pos, c, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); };
  panel(14, 8, [0, 9, 0], 0xffffff, 1.7); panel(4, 4, [-7, 6, 6], 0xfff0d0, 6); panel(9, 3, [8, 2, 4], 0xffe2b8, 1.6);
  const f = new Mesh(new PlaneGeometry(36, 36), new MeshBasicMaterial({ color: 0x6f6660 })); f.rotation.x = -Math.PI / 2; f.position.y = -2; s.add(f);
  const p = new PMREMGenerator(renderer), e = p.fromScene(s, 0.03).texture; p.dispose(); return e;
}

if (canvas && stage && B && hasGL()) { try { start(); } catch (e) { html.classList.remove('gl-on'); console.warn('3D could not start', e); } }

function start() {
  performance.mark('bhu-start');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.06; renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.environment = skyEnv(renderer); scene.environmentIntensity = 0.62;
  const hemi = new HemisphereLight(0xdfeaff, 0x7a6250, 0.75); scene.add(hemi);
  const sun = new DirectionalLight(0xfff3dc, 2.5); sun.position.set(-2.4, 4.4, 5.4); scene.add(sun, sun.target); sun.target.position.set(0, -0.3, 0);
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; }
  const shadowBox = (s) => { const c = sun.shadow.camera; Object.assign(c, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: 14 + s * 3 }); c.updateProjectionMatrix(); };
  const land = new Group(); scene.add(land);
  earthBlock(land);

  const uWorm = { value: 0 }, worm = ease(0.4); worm.rate = 0.45; land.add(worms(uWorm));
  const straw = makeStraw(), sA = ease(0); sA.rate = 0.8; land.add(straw.mesh);
  const rain = makeRain(), rA = ease(0, 5), run = ease(0); run.rate = 0.55; land.add(rain.mesh, rain.trick);
  const thermo = makeThermo(), hot = ease(0.3, 1.8), tA = ease(0, 5); land.add(thermo.g);
  const clods = makeClods(), cA = ease(0, 6); land.add(clods.g);
  const drum = makeDrum(); land.add(drum.g);
  const fields = makeFields(); land.add(fields.g);
  const E = { rock: ease(1.72, 2.4), wet: ease(0), dry: ease(0, 2), life: ease(0.75, 1.6), brew: ease(0, 1.5), mud: ease(0, 2.5), young: ease(0, 3), noon: ease(0, 3), grey: ease(0, 3) }; E.wet.rate = 0.28;

  // the yellow line that follows the deepest root
  const lineM = new MeshBasicMaterial({ color: '#ffd21f', toneMapped: false }), mkLine = () => { const g = new Group(), a = new Mesh(new BoxGeometry(W + 0.12, 0.013, 0.013), lineM), b = new Mesh(new BoxGeometry(0.013, 0.013, D + 0.06), lineM); a.position.set(0, 0, FZ + 0.04); b.position.set(FX + 0.055, 0, 0.012); g.add(a, b); land.add(g); return g; };
  const lines = [mkLine(), mkLine()], depth = [ease(1.5, 3), ease(1, 3)], marks = stage.querySelector('.marks');
  const el = (c) => { const e = document.createElement('span'); e.className = c; marks.append(e); return e; };
  const ticks = [0.5, 1, 1.5].map((d) => ({ d, e: el('tick') })), flags = [0, 1].map(() => el('flag')), wetFlag = el('flag wet'), metre = el('tick');

  const stands = {}, stand = (k) => { if (!stands[k]) { stands[k] = k.startsWith('+') ? paired(k.slice(1)) : single(k); land.add(stands[k].g); } return stands[k]; };
  let active = null; const only = (k, deep = 1) => { if (k !== active && active) stands[active].on(0); active = k; if (k) stand(k).on(deep); };

  /* ---------- what each part of the page shows ---------- */
  const cam = { yaw: -0.52, pitch: 0.2, box: [-FX, FX, -H, 1, -FZ, FZ], pad: [0.08, 0.05] }; let refit = true, prevDrop = 0, order = 1;
  function apply() {
    const s = B.state, v = s.view, C = B.crops, set = (yaw, pitch, box, pad = [0.08, 0.05]) => { Object.assign(cam, { yaw, pitch, box, pad }); refit = true; };
    const full = (top, bot = H) => [-FX, FX, -bot, top, -FZ, FZ];
    E.rock.to = v === 'roots' && s.field === 'shallow' ? 0.42 : 1.72;
    E.young.to = v === 'cover' || v === 'drum' ? 1 : 0; E.wet.to = 0; E.dry.to = 0; E.brew.to = 0; E.mud.to = 0; E.life.to = 0.8; E.noon.to = 0; E.grey.to = 0; worm.to = 0.4; sA.to = 0; rA.to = 0; run.to = 0; tA.to = 0; cA.to = 0; drum.show.to = 0; fields.want(0); hot.to = 0.3;
    let k = 'wheat', sz = 1;
    if (v === 'hero') { set(-0.52, 0.17, full(0.96)); worm.to = 0.7; }
    if (v === 'clod') { k = null; cA.to = 1; set(-0.3, 0.2, [-0.84, 0.84, -0.5, 1.3, -0.3, FZ], [0.06, 0]); }
    if (v === 'roots') { k = s.crop; const c = C[k], d = c.root[c.root.length - 1]; depth[0].to = Math.min(d, s.field === 'shallow' ? 0.4 : 9); set(-0.5, 0.15, full(Math.max(0.62, c.h + 0.04), s.field === 'shallow' ? 1.0 : Math.max(1.1, d + 0.12)), [0.06, 0]); worm.to = 0.3; }
    if (v === 'pair') { k = s.pair === 'none' ? 'wheat' : `+${s.pair}`; depth[0].to = 1.5; depth[1].to = s.pair === 'none' ? 1.5 : C[s.pair].root.at(-1); set(-0.42, 0.15, full(s.pair === 'mustard' ? 1.42 : 0.96, 1.62), [0.06, 0]); worm.to = 0.3; }
    if (v === 'cover') {
      const c = s.cover === 'straw', r = s.sky === 'rain'; sz = 0.5; sA.to = c ? 1 : 0; rA.to = r ? 1 : 0; E.noon.to = r ? 0 : 1; E.grey.to = r ? 1 : 0; E.wet.to = r ? (c ? 0.62 : 0.15) : c ? 0.4 : 0.004; E.dry.to = r ? 0 : c ? 0.05 : 1; E.mud.to = r && !c ? 1 : 0; run.to = r && !c ? 1 : 0; tA.to = r ? 0 : 1; hot.to = c ? 0.42 : 0.94; E.life.to = c ? 0.8 : 0.35; worm.to = c ? 0.62 : 0.06;
      set(-0.46, 0.24, full(0.86, 0.95), [0.06, 0]);
    }
    if (v === 'drum') {
      sz = 0.36; drum.show.to = 1; const I = s.drum, n = B.mix.filter((q) => I[q]).length, w = !!I.water; B.mix.forEach((q) => { const e = drum.things[q].e; if (I[q]) e.to = 1; else { e.v = e.to = 0; } });
      drum.level.to = s.poured ? 0.02 : 0.03 + (w ? 0.6 : 0) + (n - (w ? 1 : 0)) * 0.055; drum.level.k = s.poured ? 1 : 2.2; drum.tone.to = I.dung ? 1 : n > (w ? 1 : 0) ? 0.45 : 0; drum.flowing.to = s.poured ? 1 : 0;
      E.life.to = s.poured ? 1 : 0.35; E.brew.to = s.poured ? 1 : 0; E.wet.to = s.poured ? 0.5 : 0; worm.to = s.poured ? 1 : 0.06; set(-0.42, 0.33, full(1.12, 0.92), [0.06, 0]);
    }
    if (v === 'order') { k = s.order.crop; order = B.acres(); fields.crop(k); fields.want(order - 1); const [x, z] = fields.extent(Math.min(73, order)); set(-0.6, 0.52, [x - FX, FX, order < 6 ? -H : -0.9, C[k].h * 0.9, z - FZ, FZ], [0.07, 0.03]); }
    if (s.drop.n !== prevDrop) { prevDrop = s.drop.n; if (s.drop.n) clods.drop(s.drop.k); else clods.reset(); }
    only(k, v === 'cover' || v === 'drum' ? 0.5 : 1); if (k) stands[k].size.to = sz;
    const span = v === 'order' ? Math.max(1.8, Math.hypot(cam.box[1] - cam.box[0], cam.box[5] - cam.box[4]) * 0.62) : 1.9; if (!low) { sun.target.position.set((cam.box[0] + cam.box[1]) / 2, -0.3, (cam.box[4] + cam.box[5]) / 2); sun.position.copy(sun.target.position).add(V(-2.4, 4.4, 5.4).multiplyScalar(Math.max(1, span / 3))); shadowBox(span); }
    request();
  }

  /* ---------- camera: fits a box into the stage, whatever its shape ---------- */
  const camera = new PerspectiveCamera(24, 1, 0.1, 160), goal = { p: V(0, 0, 8), t: V(0, 0, 0) }, now = { p: null, t: V(0, 0, 0) }; let CW = 0, CH = 0, turn = 0, vel = 0, drag = null;
  function fit() {
    const [x0, x1, y0, y1, z0, z1] = cam.box, tgt = V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), yaw = -cam.yaw, dir = V(Math.sin(yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(yaw) * Math.cos(cam.pitch)); let dist = 8; const pt = V(0, 0, 0), right = V(0, 0, 0), up = V(0, 0, 0), aspect = CW / CH;
    camera.aspect = aspect; camera.updateProjectionMatrix(); const th = Math.tan(MathUtils.degToRad(camera.fov / 2)), mx = CW < 620 ? 0.06 : 0.09, sideL = clamp(74 / CW, 0.04, 0.2);
    for (let it = 0; it < 14; it++) {
      camera.position.copy(tgt).addScaledVector(dir, dist); camera.lookAt(tgt); camera.updateMatrixWorld(); let l = 9, r = -9, b = 9, t = -9;
      for (let i = 0; i < 8; i++) { pt.set(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0).project(camera); l = Math.min(l, pt.x); r = Math.max(r, pt.x); b = Math.min(b, pt.y); t = Math.max(t, pt.y); }
      const L = -1 + 2 * sideL, Rr = 1 - 2 * mx, To = 1 - 2 * cam.pad[0], Bo = -1 + 2 * cam.pad[1], k = Math.max((r - l) / (Rr - L), (t - b) / (To - Bo));
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      const cx = (l + r) / 2 - (L + Rr) / 2, cy = (t + b) / 2 - (To + Bo) / 2; tgt.addScaledVector(right, cx * dist * th * aspect * 0.9).addScaledVector(up, cy * dist * th * 0.9); dist *= lerp(1, k, 0.85);
    }
    goal.p.copy(tgt).addScaledVector(dir, dist); goal.t.copy(tgt); if (!now.p) { now.p = goal.p.clone(); now.t.copy(goal.t); }
  }

  const Q = V(0, 0, 0), put = (e, x, y, z, on, text) => { if (!on) { e.style.opacity = 0; return; } Q.set(x, y, z).applyMatrix4(land.matrixWorld).project(camera); const X = (Q.x + 1) / 2 * CW, Y = (1 - Q.y) / 2 * CH; if (text !== undefined && e.textContent !== text) { e.textContent = text; e._w = e.offsetWidth; } e.style.opacity = Y > 8 && Y < CH - 8 ? 1 : 0; e.style.transform = `translate(${Math.max(X, e._w + 3).toFixed(1)}px,${Y.toFixed(1)}px) translate(-100%,-50%)`; e._y = Y; };
  function labels() {
    const s = B.state, v = s.view, ruler = v === 'hero' || v === 'roots' || v === 'pair' || v === 'cover', st = active && stands[active], gr = st ? Math.min(1, st.grow.v * 1.04) : 0, X = -FX - 0.045, Z = FZ;
    const two = v === 'pair' && s.pair !== 'none', f0 = v === 'roots' || v === 'pair';
    lines[0].visible = f0 && gr > 0.05; lines[0].position.y = -depth[0].v * Math.pow(gr, 1.25); lines[1].visible = two && gr > 0.05; lines[1].position.y = -Math.min(depth[1].v, depth[1].v * Math.pow(Math.min(1, gr * 1.02), 1.25));
    put(flags[0], X - 0.02, lines[0].position.y, Z, lines[0].visible, B.metres(depth[0].v)); put(flags[1], X - 0.02, lines[1].position.y, Z, lines[1].visible, B.metres(depth[1].v));
    if (two && lines[1].visible && Math.abs(depth[0].v - depth[1].v) < 0.03) flags[1].style.opacity = 0;
    put(wetFlag, X - 0.02, -E.wet.v, Z, v === 'cover' && E.wet.v > 0.06, B.words.wet());
    const taken = [flags[0], flags[1], wetFlag].filter((e) => e.style.opacity === '1').map((e) => e._y);
    ticks.forEach(({ d, e }) => { put(e, X, -d, Z, ruler && d < (v === 'cover' ? 0.9 : 9), B.metres(d)); if (taken.some((y) => Math.abs(y - e._y) < 21)) e.style.opacity = 0; });
    put(metre, -0.66, 0.99, 0.14, v === 'clod', B.metres(1));
  }

  /* ---------- the loop ---------- */
  let raf = 0, last = 0, t = 0, dead = false, seen = true, shown = false;
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (w !== CW || h !== CH) { CW = w; CH = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : coarse ? 2 : 1.75)); renderer.setSize(w, h, false); refit = true; now.p = null; } }
  const base = { sun: col('#fff3dc'), noon: col('#ffe3a6'), rain: col('#c9d6e6') };
  function frame(ms) {
    raf = 0; if (dead || document.hidden || !seen) return; if (low && !reduce && ms - last < 30) { request(); return; }
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; if (!reduce) t += dt; uTime.value = t; resize(); if (refit) { refit = false; fit(); }
    let busy = runEased(dt); if (clods.tick(dt)) busy = true;
    for (const k in stands) stands[k].tick(); fields.tick(B.state.order.crop); drum.tick(t);
    soil.uRock.value = E.rock.v; soil.uWet.value = E.wet.v; soil.uDry.value = E.dry.v; soil.uLife.value = E.life.v; soil.uBrew.value = E.brew.v; soil.uMud.value = E.mud.v; young.value = E.young.v; uWorm.value = worm.v; straw.u.value = sA.v; straw.mesh.visible = sA.v > 0.002; rain.u.value = rA.v; rain.mesh.visible = rA.v > 0.02; rain.run.value = run.v; rain.trick.visible = run.v > 0.002;
    thermo.g.visible = tA.v > 0.01; thermo.g.scale.setScalar(Math.max(0.001, tA.v)); thermo.bar.scale.y = 0.5 * hot.v; clods.g.visible = cA.v > 0.01; clods.g.scale.set(1, Math.max(0.001, cA.v), 1); drum.g.visible = drum.show.v > 0.01; drum.g.scale.setScalar(Math.max(0.001, drum.show.v));
    sun.intensity = 2.5 + E.noon.v * 1.5 - E.grey.v * 1.35; sun.color.copy(base.sun).lerp(base.noon, E.noon.v).lerp(base.rain, E.grey.v); hemi.intensity = 0.75 + E.grey.v * 0.35;
    if (!drag) { turn += vel * dt; vel *= Math.pow(0.02, dt); turn += (0 - turn) * Math.min(1, dt * 0.9); } turn = clamp(turn, -0.55, 0.75);
    land.rotation.y = B.state.view === 'order' ? turn * 0.4 : turn + (reduce ? 0 : Math.sin(t * 0.35) * 0.045);
    const k = reduce ? 1 : 1 - Math.exp(-dt * 4.2); now.p ||= goal.p.clone(); now.p.lerp(goal.p, k); now.t.lerp(goal.t, k); if (now.p.distanceTo(goal.p) > 0.004) busy = true;
    camera.position.copy(now.p); camera.lookAt(now.t); camera.updateMatrixWorld(); land.updateMatrixWorld(); labels();
    renderer.render(scene, camera); window.BHU.frames = (window.BHU.frames || 0) + 1; window.BHU.busy = busy; window.BHU.tris = renderer.info.render.triangles;
    if (!shown) { shown = true; html.classList.add('gl-on'); }
    if (!reduce || busy || drag) request();
  }
  function request() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  document.addEventListener('bhu', apply); addEventListener('resize', request); document.addEventListener('visibilitychange', () => { last = 0; request(); });
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = 0; if (seen) request(); }).observe(stage);
  rmq.addEventListener?.('change', (e) => { reduce = e.matches; request(); });
  // drag sideways to turn the block; up and down still scrolls the page
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { x: e.clientX, t: performance.now(), v: 0 }; vel = 0; canvas.setPointerCapture?.(e.pointerId); request(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const n = performance.now(), d = (e.clientX - drag.x) * 0.007; turn += d; drag.v = d / Math.max(0.008, (n - drag.t) / 1000); drag.x = e.clientX; drag.t = n; });
  const end = () => { if (drag) { vel = clamp(drag.v, -3, 3); drag = null; } }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; html.classList.remove('gl-on'); });
  performance.mark('bhu-ready');
  apply();
}
