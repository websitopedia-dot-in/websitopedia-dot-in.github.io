/* ---------- hero: the gullak on a potter's wheel, and the window that sees inside ---------- */

const spline = (pts, n) => new CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), false, 'centripetal').getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
const POT_OUT = [[0, 0], [0.4, 0], [0.5, 0.03], [0.74, 0.22], [0.91, 0.5], [0.97, 0.82], [0.91, 1.13], [0.71, 1.4], [0.43, 1.57], [0.24, 1.65], [0.16, 1.72], [0.2, 1.81], [0.15, 1.91], [0, 1.94]];
const POT_IN = [[0, 0.09], [0.36, 0.09], [0.62, 0.25], [0.81, 0.52], [0.87, 0.82], [0.81, 1.09], [0.62, 1.33], [0.36, 1.48], [0, 1.54]];
// seven coins: where each lies, how it leans, how big it is, how many sides
const COINS = [
  [[-0.47, 0.33, 0.12], [0.25, 0.5, 0.35], 0.155, 48], [[-0.17, 0.262, 0.33], [-0.28, 0.08, 0.1], 0.17, 48], [[-0.165, 0.168, -0.3], [-0.42, 0.04, 0], 0.158, 48],
  [[0.2, 0.258, 0.31], [-0.3, -0.12, 0.2], 0.166, 48], [[0.204, 0.165, -0.3], [-0.42, -0.06, 0], 0.154, 11], [[0.5, 0.34, -0.06], [0.2, -0.6, -0.4], 0.16, 48], [[0.02, 0.112, 0.02], [Math.PI / 2, 0, 0], 0.165, 48],
];
function coinGeos(r, sides) { // a flat disc with a raised rim, facing +z
  const a = new CylinderGeometry(r, r, 0.017, sides); a.rotateX(Math.PI / 2);
  return [a, new TorusGeometry(r * 0.94, r * 0.055, 6, sides)];
}
function potPaint(g, w, h) { // lime-white bands, as painted for a village fair
  const line = (y, t, c = '#fbeedd') => { g.fillStyle = c; g.fillRect(0, h * (1 - y) - t / 2, w, t); };
  line(0.40, 7); line(0.64, 7); line(0.70, 4, '#f6b73c'); line(0.345, 4, '#f6b73c');
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * w, y = h * 0.48;
    g.save(); g.translate(x, y); g.scale(0.62, 1); g.fillStyle = '#fbeedd';
    for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -23, 8, 17, 0, 0, 7); g.fill(); }
    g.fillStyle = '#f6b73c'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fbeedd'; for (const q of [-26, 0, 26]) { g.beginPath(); g.ellipse(i / n * w, y + q, 3.4, 5.5, 0, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 44; i++) { g.fillStyle = '#fbeedd'; g.beginPath(); g.ellipse((i + 0.5) / 44 * w, h * (1 - 0.735), 4, 6, 0, 0, 7); g.fill(); }
}
function wheel(M, r = 1.28) { // a potter's wheel, top at y = 0
  const g = new Group();
  g.add(new Mesh(lathe([[0, -0.2], [r * 0.93, -0.2], [r, -0.16], [r, -0.05], [r * 0.97, 0], [0, 0]], 72), M.wood));
  for (const k of [0.5, 0.72, 0.9]) { const t = new Mesh(new TorusGeometry(r * k, 0.008, 6, 72), M.dark); t.rotation.x = Math.PI / 2; t.position.y = 0.001; g.add(t); }
  return g;
}
function hammer(M, x) { // the other way to find out
  const real = new Group(), ghost = new Group();
  const both = (geo, m, k, f) => { const a = new Mesh(geo, m); f(a); real.add(a); f(x.add(geo, k, ghost)); };
  both(new CylinderGeometry(0.055, 0.075, 1.7, 20), M.wood, 0.75, (o) => { o.rotation.z = Math.PI / 2; });
  both(new RoundedBoxGeometry(0.2, 0.2, 0.62, 3, 0.03), M.steelDk, 14, (o) => { o.position.x = -0.82; });
  return [real, ghost];
}

function potView(M, el) {
  const group = new Group(), x = new XRay(null, 9), turnR = new Group(), turnX = new Group();
  const outer = lathe(spline(POT_OUT, 70), 96), inner = lathe(spline(POT_IN, 50), 72);
  const clay = std('#ffffff', 0.86, 0, { map: clayTex(potPaint) }); clay.map.wrapS = RepeatWrapping;
  const pot = new Mesh(outer, clay); turnR.add(pot); x.scene.add(turnX);
  const CLAY = 1.15; x.add(outer, CLAY, turnX); x.add(inner, -CLAY, turnX);
  // the slot you push coins through
  const slot = (o, d) => { o.position.set(Math.sin(0.35) * 0.79 * d, 1.335, Math.cos(0.35) * 0.79 * d); o.rotation.set(-0.72, 0.35, 0, 'YXZ'); return o; };
  const lip = new Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.05, 3, 0.02), M.clay); turnR.add(slot(lip, 1)); const hole = box(0.36, 0.035, 0.055, M.black); turnR.add(slot(hole, 1.004));
  slot(x.add(new BoxGeometry(0.36, 0.035, 0.1), -CLAY, turnX), 0.97);
  const things = new Group(); turnX.add(things);
  for (const [p, r, s, n] of COINS) { const c = new Group(); coinGeos(s, n).forEach((g, i) => x.add(g, i ? 26 : 52, c)); c.position.set(...p); c.rotation.set(r[0], r[1], r[2]); things.add(c); }
  // a key, and a rolled note that hardly shows
  const key = new Group(); x.add(new TorusGeometry(0.085, 0.02, 8, 32), 24, key);
  const sh = x.add(new CylinderGeometry(0.017, 0.017, 0.34, 10), 30, key); sh.position.y = -0.27;
  for (const y of [-0.36, -0.42]) x.add(new BoxGeometry(0.08, 0.028, 0.022), 30, key).position.set(0.045, y, 0);
  key.position.set(0.02, 0.56, 0.02); key.rotation.set(0.25, 0.5, 0.9); things.add(key);
  const note = x.add(new BoxGeometry(0.62, 0.27, 0.012), 3.2, things); note.position.set(-0.08, 0.58, -0.2); note.rotation.set(-0.5, 0.35, 0.28);

  const w = wheel(M); w.position.y = 0; turnR.add(w);
  const shelfM = std('#7285e6', 0.7); const shelf = box(40, 0.5, 5.2, shelfM, 0, -0.52, 0.6); group.add(shelf);
  const pin = cyl(0.3, 0.36, 0.1, M.steelDk, 0, -0.23, 0); group.add(pin);
  const [hr, hx] = hammer(M, x); x.scene.add(hx);
  const seat = (o) => { o.position.set(2.15, -0.17, 0.9); o.rotation.set(0, 0.42, 0); }; seat(hr); seat(hx); group.add(hr);
  const wall = catcher(40, 16, 0.2); wall.position.set(0, 3, -2); group.add(wall);
  group.add(turnR); shade(group); wall.castShadow = false;

  // the window: a sheet over the slot that shows the X-ray inside one rectangle
  const lens = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { map: { value: null }, px: { value: new Vector2(0.002, 0.002) }, gain: { value: 1.25 }, win: { value: [0, 0, 1, 1] }, size: { value: new Vector2(100, 100) }, flash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec4 win; uniform vec2 size; uniform float flash; ${FILM}
      void main() {
        vec2 c = (win.xy + win.zw) * 0.5, hs = (win.zw - win.xy) * 0.5 * size, p = (vUv - c) * size;
        vec2 q = abs(p) - hs + 12.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 12.;
        if (d > 1.) discard;
        vec3 col = film(vUv);
        vec2 a = abs(p); float cross_ = max(smoothstep(1.6, 0.6, a.x) * step(hs.y - 26., a.y), smoothstep(1.6, 0.6, a.y) * step(hs.x - 26., a.x));
        vec3 beam = vec3(1., 0.80, 0.30);
        col = mix(col, beam, cross_);
        col = mix(col, beam, smoothstep(-5., -4., d));
        gl_FragColor = vec4(col, smoothstep(1., 0., d)); }`,
    transparent: true, depthTest: false, depthWrite: false,
  }));
  lens.frustumCulled = false; lens.renderOrder = 999; group.add(lens);

  let turn = +el.dataset.turn || 0, want = turn, dirty = true;
  const target = V(0, 0.72, 0);
  eventful(() => { dirty = true; });
  return {
    group, raw: true, noDrag: true, still: true, spin: 0, sun: [-4.2, 6.2, 5], cast: 5.2, live: true, keyI: 2.5, envI: 0.75, hemi: 0.5,
    fit(cam, aspect, v) {
      cam.fov = 24; const tan = Math.tan(MathUtils.degToRad(12)), full = innerWidth > 860;
      const hgt = full ? 3.02 : Math.max(2.5, 2.75 / aspect), d = hgt / 2 / tan, vis = hgt * aspect;
      const sx = full ? -vis * 0.185 : 0, ty = full ? 0.83 : 0.8;
      cam.position.set(sx, ty + d * 0.16, d); cam.lookAt(sx, ty, 0);
      hr.visible = hx.visible = !full || vis > 5.4; const hxp = full ? Math.min(2.2, sx + vis / 2 - 0.65) : 2.15; hr.position.x = hx.position.x = hxp;
      x.cam = cam; x.ref.value = cam.position.length(); cam.updateMatrixWorld(); dirty = true;
    },
    update(t, dt, v, still) {
      want = +el.dataset.turn || 0;
      const before = turn; turn = still ? want : ease(turn, want, dt, 12); if (Math.abs(turn - want) < 0.05) turn = want;
      if (turn !== before) dirty = true;
      turnR.rotation.y = turnX.rotation.y = MathUtils.degToRad(turn);
      const [a, b, c, d] = (el.dataset.win || '0.6,0.2,0.2,0.4').split(',').map(Number);
      lens.material.uniforms.win.value = [a, 1 - b - d, a + c, 1 - b];
      return turn !== want;
    },
    pre(renderer, v) {
      const pr = Math.min(renderer.getPixelRatio(), 1.5), w = v.rect.width * pr, h = v.rect.height * pr, u = lens.material.uniforms;
      if (dirty || !u.map.value || Math.round(w) !== x.rt.width) { u.map.value = x.shoot(renderer, w, h); dirty = false; }
      u.px.value.set(1 / w, 1 / h); u.size.value.set(v.rect.width, v.rect.height);
    },
  };
}
